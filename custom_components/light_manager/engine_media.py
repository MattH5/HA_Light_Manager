"""Media controls. Stabilise each player independently and arbitrate each room separately."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any

from homeassistant.core import CALLBACK_TYPE, Event, callback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event

from .const import ACTION_AUTO, ACTION_NONE, ACTION_SCENE, KIND_MEDIA
from .engine_shared import MEDIA_GROUPS


@dataclass
class Playback:
    """Only stable playing controls can take over when another player stops."""

    observed: str | None = None
    stable: str | None = None
    pending: CALLBACK_TYPE | None = None
    release: CALLBACK_TYPE | None = None
    revision: int = 0

    def cancel(self) -> None:
        self.revision += 1
        if self.pending:
            self.pending()
            self.pending = None
        if self.release:
            self.release()
            self.release = None


class MediaMixin:
    def _media_state(self, cfg: dict[str, Any]) -> str | None:
        player = self.hass.states.get(cfg["entity_id"])
        group = MEDIA_GROUPS.get(player.state) if player else None
        power = cfg.get("power_entity")
        if power and group in (None, "idle") and self.hass.states.is_state(power, "off"):
            return "off"
        if group in ("playing", "paused") and (sources := cfg.get("sources")):
            source = str(player.attributes.get("source") or "").strip().casefold()
            if source not in {s.strip().casefold() for s in sources}:
                return "excluded"
        return group

    def _attach_media(self, binding: dict[str, Any], rooms: list[str]) -> None:
        cfg, bid = binding.get("config", {}), binding["id"]
        if not cfg.get("entity_id"):
            return
        initial = self._media_state(cfg)
        # Listener installation alone must not start a scene.
        restored = any(self.runtime[r].media_owner == bid for r in rooms)
        seed = None if restored and initial != "playing" else initial
        playback = self._playback.setdefault(bid, Playback(seed, seed))

        @callback
        def observe(_: Event | None = None) -> None:
            group = self._media_state(cfg)
            if group == playback.observed:
                return
            playback.cancel()
            playback.observed = group
            if group is None:  # a disconnect does not prove playback ended
                return
            revision = playback.revision
            manual = {r: self.runtime[r].manual_revision for r in rooms}

            def dispatch(release: bool = False) -> None:
                for rid in rooms:
                    self._spawn(self._media_action(bid, rid, playback, revision, manual[rid], release))

            @callback
            def release(_: datetime) -> None:
                playback.release = None
                dispatch(True)

            @callback
            def stable(_: datetime | None = None) -> None:
                playback.pending = None
                if playback.revision != revision or self._media_state(cfg) != group:
                    return
                previous = playback.stable
                playback.stable = group
                minutes = float(cfg.get("return_after") or 0)
                if group in ("paused", "idle", "off") and minutes:
                    playback.release = async_call_later(self.hass, minutes * 60, release)
                if group != previous:
                    dispatch()

            delay = float(cfg.get("delays", {}).get(group) or 0)
            if delay:
                playback.pending = async_call_later(self.hass, delay, stable)
            else:
                stable()

        watched = [cfg["entity_id"]]
        if cfg.get("power_entity"):
            watched.append(cfg["power_entity"])
        self._unsubs.append(async_track_state_change_event(self.hass, watched, observe))
        observe()  # catch a state transition during a reload

    def _playing_control(self, rid: str, owner: str | None, *, handover: bool) -> str | None:
        """Prefer TV, retaining the incumbent on ties. Never resume a disconnected player."""
        candidates = []
        room_on = None
        for bid, (control, targets) in self._control_config.items():
            if rid not in targets or control["kind"] != KIND_MEDIA:
                continue
            cfg = control.get("config", {})
            playback = self._playback.get(bid)
            if (not playback or playback.pending or playback.stable != "playing"
                    or self._media_state(cfg) != "playing"):
                continue
            action = cfg.get("states", {}).get("playing", {})
            kind = action.get("type", ACTION_NONE)
            # On handover, resume a scene only. Do not replay another player's
            # one-shot Off or Auto action when the original owner releases.
            if kind == ACTION_NONE or (handover and kind != ACTION_SCENE):
                continue
            if kind == ACTION_SCENE and not self.usable_scene(rid, action.get("scene_id")):
                continue
            if cfg.get("only_if_on", True):
                if room_on is None:
                    room_on = self.room_is_on(rid)
                if not room_on:
                    continue
            candidates.append((cfg.get("priority") == "tv", bid == owner, bid))
        return max(candidates)[2] if candidates else None

    async def _media_action(self, bid: str, rid: str, playback: Playback, revision: int,
                            manual: int, release: bool) -> None:
        await self._wait_settled()
        rt = self.runtime.get(rid)
        if (self._stopped or not rt or self._playback.get(bid) is not playback
                or playback.revision != revision or rt.manual_revision != manual
                or not self.room_enabled(rid) or self._previewing_room(rid)
                or rt.adjusted or (rt.override_scene_id and not rt.media_owner)
                or any(e in self.external for e in self.room_lights(rid))):
            return
        binding, _ = self._control_config[bid]
        cfg = binding["config"]
        group = playback.stable
        owner = rt.media_owner
        if group != self._media_state(cfg):
            return
        winner = self._playing_control(rid, owner, handover=group != "playing")
        if group == "playing":
            if winner != bid:
                return
            if owner and owner != bid:
                other = self._control_config[owner][0]["config"]
                if other.get("priority") == "tv" and cfg.get("priority") != "tv":
                    return  # a paused TV still owns its pause scene
        action = cfg.get("states", {}).get(group, {"type": ACTION_NONE})
        if group != "playing" and owner != bid:
            # A paused-only scene may start in an unclaimed room. Auto and Off
            # always require the same owner, even when configured without delays.
            if owner or winner or release or group == "excluded" or action.get("type") != ACTION_SCENE:
                return
        if release or group == "excluded":
            action = {"type": ACTION_AUTO}
        if action.get("type") == ACTION_AUTO and winner and winner != bid:
            bid = winner
            binding = self._control_config[bid][0]
            cfg = binding["config"]
            action = cfg["states"]["playing"]
        if action.get("type", ACTION_NONE) == ACTION_NONE:
            return
        if (action["type"] == ACTION_SCENE and cfg.get("only_if_on", True)
                and not self.room_is_on(rid)):
            return
        await self.async_run_action([rid], action, explicit=False, reason=binding.get("name") or "media",
                                    source=self._control_source(binding), media_owner=bid)
