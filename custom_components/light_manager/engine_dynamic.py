"""Changing scenes: colour steps, Breathe and Flicker clocks per room, and staggered "take turns" sends.

Each room's clocks live on its RoomRuntime (dyn_cancel, dyn_pending, dyn_gen). Every start or stop bumps dyn_gen, so a
staggered send or flicker scheduled by an older start never fires.

Mixed into LightManagerEngine (engine.py): it uses the engine's state (hass, store, runtime, external, ...)
and helpers.
"""

from __future__ import annotations

import colorsys
from copy import deepcopy
from datetime import datetime, timedelta
import random
import time
from typing import Any

from homeassistant.const import STATE_ON
from homeassistant.core import CALLBACK_TYPE
from homeassistant.helpers.event import async_call_later, async_track_time_interval

from .engine_shared import (
    COLOR_MODES_RGB,
    COLOR_MODES_DIM,
    MIN_DYNAMIC_INTERVAL,
    FLICKER_BASE,
    FLICKER_FADE,
    ROLE_MAIN,
    ROLE_MAIN_COLOUR,
    ROLE_ACCENT,
    RoomRuntime,
)


class DynamicScenesMixin:
    """Starts, steps and stops the dynamic parts of a room's scene."""

    # ------------------------------------------------------------------ dynamic scenes
    def _stop_dynamic(self, room_id: str) -> None:
        rt = self.runtime.get(room_id)
        if rt is None:
            return
        rt.dyn_gen += 1
        rt.clock_config = None
        if rt.dyn_cancel:
            rt.dyn_cancel()
            rt.dyn_cancel = None

    @classmethod
    def part_breathe(cls, part: dict[str, Any]) -> dict[str, Any] | None:
        """A part's Breathe option when on: {to: dim-to % (5-95), period_s: one breath, down and up (2-120 s)}.
        Flicker and Breathe never run together: Flicker wins."""
        b = part.get("breathe")
        if not isinstance(b, dict) or not b.get("on") or cls.part_flicker(part):
            return None
        return {"to": max(5, min(95, int(b.get("to", 45)))), "period_s": max(2.0, min(120.0, float(b.get("period_s", 10))))}

    @staticmethod
    def part_flicker(part: dict[str, Any] | None) -> dict[str, Any] | None:
        """A part's Flicker option when on: {low, high: % of the part's brightness (5-100), speed, base: seconds}."""
        f = (part or {}).get("flicker")
        if not isinstance(f, dict) or not f.get("on"):
            return None
        try:
            low, high = (max(5, min(100, int(f.get(k, d)))) for k, d in (("low", 55), ("high", 100)))
        except (TypeError, ValueError):
            low, high = 55, 100
        speed = f.get("speed") if f.get("speed") in FLICKER_BASE else "medium"
        return {"low": min(low, high), "high": max(low, high), "speed": speed, "base": FLICKER_BASE[speed]}

    @staticmethod
    def _warm(rgb: list[int], red_only: bool = False) -> bool:
        h, sat, _ = colorsys.rgb_to_hsv(*(c / 255 for c in rgb))
        hue = h * 360
        return sat >= 0.4 and (hue >= 340 or hue <= (45 if red_only else 60))

    def _native_flicker(self, entity_id: str, part: dict[str, Any]) -> str | None:
        """The light's own effect to use for a Flicker part, if its effect_list has one: "fire" for a changing red/orange
        palette, "candle" for warm colours or warm white, at medium or fast speed. Never assumed: only from effect_list."""
        f = self.part_flicker(part)
        st = self.hass.states.get(entity_id)
        if not f or f["speed"] == "slow" or not st:
            return None
        effects = [e for e in st.attributes.get("effect_list") or [] if isinstance(e, str)]
        if not effects:
            return None
        palette = part.get("palette") or [] if part.get("type") == "dynamic" else []
        if palette:
            want = "fire" if all(self._warm(c, True) for c in palette) else "candle" if all(self._warm(c) for c in palette) else None
        elif part.get("color_mode") == "rgb" and part.get("rgb_color"):
            want = "candle" if self._warm(part["rgb_color"]) else None
        else:
            want = "candle" if float(part.get("color_temp_kelvin") or 2700) <= 3000 else None
        if want is None:
            return None
        return next((e for e in effects if want in e.casefold()), None)

    def _effect_off(self, entity_id: str) -> str:
        st = self.hass.states.get(entity_id)
        effects = (st.attributes.get("effect_list") or []) if st else []
        return next((e for e in effects if isinstance(e, str) and e.casefold() in ("off", "none")), "off")

    def _dynamic_parts(self, scene: dict[str, Any]) -> dict[str, dict[str, Any]]:
        """Parts that change over time: changing colours, Breathe or Flicker on."""
        parts = {}
        for role in (ROLE_MAIN, ROLE_ACCENT, ROLE_MAIN_COLOUR):
            if role == ROLE_MAIN_COLOUR and not scene.get("main_colour"):
                continue
            part = self.scene_part(scene, role)
            if (part.get("type") == "dynamic" and part.get("palette")) or self.part_breathe(part) or self.part_flicker(part):
                parts[role] = part
        return parts

    def _clock_config(self, room_id: str, scene: dict[str, Any] | None) -> tuple:
        return scene, self.store.get("rooms", room_id), self.room_lights(room_id)

    def _dynamic_target(self, room_id: str, entity_id: str) -> bool:
        """Recheck the individual bulb at dispatch, even when another bulb is still on."""
        return (self.room_enabled(room_id) and room_id in self._light_rooms.get(entity_id, ())
                and entity_id not in self.external and not self._fading_off(entity_id)
                and (state := self.hass.states.get(entity_id)) is not None and state.state == STATE_ON)

    def _start_dynamic(self, room_id: str, scene: dict[str, Any]) -> None:
        """Start each dynamic part's clocks: colour steps every interval, and Breathe on its own clock (half a breath
        down, half up). With timing "turns", light i starts each change i x (step / number of lights) later."""
        self._stop_dynamic(room_id)
        parts = self._dynamic_parts(scene)
        if not parts:
            return
        rt = self.runtime.setdefault(room_id, RoomRuntime())
        rt.clock_config = deepcopy(self._clock_config(room_id, scene))
        rt.dyn_steps = {}
        rt.flicker_colour = {}
        rt.breath_low = {}
        rt.dyn_pending.clear()
        cancels: list[CALLBACK_TYPE] = []
        sid, generation = scene["id"], rt.dyn_gen
        for role, part in parts.items():
            if self.part_flicker(part):  # each light on its own irregular clock; colour changes ride along
                # every light of the part gets a clock, on or not yet: from off, lights report on a moment after
                # the apply (Hue ~1 s), and a light switched on later joins; a step skips a light that isn't on
                for i, entity_id in enumerate(self._part_lights(room_id, scene, role, rgb=False, on_only=False)):
                    if entity_id not in self._native_fx:
                        self._flicker_next(room_id, sid, role, entity_id, i, random.uniform(0, self.part_flicker(part)["base"]))
                continue
            if part.get("type") == "dynamic" and part.get("palette"):
                interval = max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20)))

                async def colour_tick(_: datetime, role: str = role) -> None:
                    if rt.dyn_gen == generation:
                        await self._dynamic_step(room_id, sid, role)

                cancels.append(async_track_time_interval(self.hass, colour_tick, timedelta(seconds=interval)))
            if b := self.part_breathe(part):
                half = max(MIN_DYNAMIC_INTERVAL, b["period_s"] / 2)

                async def breathe_tick(_: datetime, role: str = role) -> None:
                    if rt.dyn_gen == generation:
                        await self._breathe_step(room_id, sid, role)

                cancels.append(async_track_time_interval(self.hass, breathe_tick, timedelta(seconds=half)))

        def cancel() -> None:
            for c in (*cancels, *rt.dyn_pending):
                c()
            rt.dyn_pending.clear()

        rt.dyn_cancel = cancel

    def _plays_part(self, room_id: str, entity_id: str, scene: dict[str, Any], role: str) -> bool:
        """A dimmed or excluded white-only bulb stays static, even in a changing scene."""
        return (entity_id.startswith("light.") and self.part_role(room_id, entity_id, scene) == role
                and not self.white_only(scene, entity_id, role))

    def _part_lights(self, room_id: str, scene: dict[str, Any], role: str, rgb: bool, on_only: bool = True) -> list[str]:
        """Lights playing a part that are on and ours to change (colour lights only for colour steps). on_only=False:
        every light that plays the part, whatever its state."""
        return [
            e for e in self.room_lights(room_id)
            if self._plays_part(room_id, e, scene, role)
            and (not on_only or (e not in self.external and (s := self.hass.states.get(e)) and s.state == STATE_ON))
            and (not rgb or self._modes(e) & COLOR_MODES_RGB)
        ]

    def _live(self, room_id: str, scene_id: str, *, target_on: bool = False) -> tuple[RoomRuntime, dict[str, Any]] | None:
        """The room's runtime and scene while the scene's clocks should run: it still shows the scene and is on, or
        its lights were just sent on and haven't reported yet. Otherwise the clocks stop."""
        rt = self.runtime.get(room_id)
        scene = self._scene(scene_id)
        if not rt or rt.last_scene_id != scene_id:
            return None
        if self._stopped or not self.room_enabled(room_id) or not scene or not (target_on or self.room_is_on(room_id) or self._turning_on(room_id)):
            self._stop_dynamic(room_id)
            return None
        return rt, scene

    async def _send_part(self, room_id: str, scene_id: str, kind: str, part: dict[str, Any],
                         items: list[tuple[str, dict[str, Any]]], transition: float, step_s: float) -> None:
        """Send a part's step: all at once (sync), or light i after i x step_s / n (turns). Through
        `_send_dynamic`, which may hold it while the light's network is throttled."""
        if not items:
            return
        rt = self.runtime.get(room_id)
        if part.get("timing") != "turns" or len(items) < 2 or rt is None:
            self._send_dynamic(room_id, scene_id, kind, items, transition)
            return
        gap = step_s / len(items)
        gen = rt.dyn_gen
        for i, (entity_id, params) in enumerate(items):
            if i == 0:
                self._send_dynamic(room_id, scene_id, kind, [(entity_id, params)], transition)
                continue
            handle: list[CALLBACK_TYPE] = []

            async def later(_: datetime, entity_id: str = entity_id, params: dict[str, Any] = params,
                            handle: list[CALLBACK_TYPE] = handle) -> None:
                if handle:
                    rt.dyn_pending.discard(handle[0])
                # a send from an older start (scene changed, room off) never fires
                if rt.dyn_gen != gen or rt.dyn_cancel is None or self._stopped or not self._dynamic_target(room_id, entity_id):
                    return
                self._send_dynamic(room_id, scene_id, kind, [(entity_id, params)], transition)

            handle.append(async_call_later(self.hass, i * gap, later))
            rt.dyn_pending.add(handle[0])

    def _flicker_next(self, room_id: str, scene_id: str, role: str, entity_id: str, index: int, delay: float) -> None:
        """Schedule a light's next flicker (cancelled with the room's dynamic clocks)."""
        rt = self.runtime.get(room_id)
        if rt is None:
            return
        gen = rt.dyn_gen
        handle: list[CALLBACK_TYPE] = []

        async def fire(_: datetime) -> None:
            if handle:
                rt.dyn_pending.discard(handle[0])
            if rt.dyn_gen != gen or rt.dyn_cancel is None or self._stopped:
                return
            await self._flicker_step(room_id, scene_id, role, entity_id, index)

        handle.append(async_call_later(self.hass, delay, fire))
        rt.dyn_pending.add(handle[0])

    async def _flicker_step(self, room_id: str, scene_id: str, role: str, entity_id: str, index: int) -> float | None:
        """One flicker of one light: a random level in the range (through the pipeline), fading over 60% of the gap
        to its next flicker; a changing part's next colour goes in the same command once its interval has passed.
        A light that isn't on (yet) or was changed by hand is skipped and tried again after a gap, so it joins when
        it comes on. Returns the gap, or None when the light no longer flickers."""
        # A live target proves that its room is on. Only an idle bulb needs the
        # room-wide fallback to decide whether to retry or stop all clocks.
        if room_id not in self._light_rooms.get(entity_id, ()) or entity_id in self._native_fx:
            return None
        ready = self._dynamic_target(room_id, entity_id)
        live = self._live(room_id, scene_id, target_on=ready)
        if not live:
            return None
        rt, scene = live
        part = self.scene_part(scene, role)
        f = self.part_flicker(part)
        if not f or not self._plays_part(room_id, entity_id, scene, role):
            return None
        gap = max(MIN_DYNAMIC_INTERVAL, f["base"] * random.uniform(0.5, 1.5))
        if not ready:
            self._flicker_next(room_id, scene_id, role, entity_id, index, gap)
            return gap
        share = random.uniform(f["low"], f["high"]) / 100  # of the part's adjusted level
        params: dict[str, Any] = {"brightness_pct": self.level(room_id, float(part.get("brightness", 100)), entity_id, self.scene_adjust(room_id, scene), share)}
        palette = part.get("palette") if part.get("type") == "dynamic" else None
        if palette and self._modes(entity_id) & COLOR_MODES_RGB:
            interval = max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20)))
            now = time.monotonic()
            if now - rt.flicker_colour.get(entity_id, -1e9) >= interval - 0.05:
                rt.flicker_colour[entity_id] = now
                step = int(now / interval)
                effect = part.get("effect", "rotate")
                colour = random.choice(palette) if effect == "random" else palette[step % len(palette)] if effect == "together" \
                    else palette[(index + step) % len(palette)]
                params["rgb_color"] = list(colour)
        transition = round(gap * FLICKER_FADE, 2)
        self._send_dynamic(room_id, scene_id, "flicker", [(entity_id, params)], transition)
        self._flicker_next(room_id, scene_id, role, entity_id, index, gap)
        return gap

    async def _dynamic_step(self, room_id: str, scene_id: str, role: str) -> None:
        """One colour step of a part: rotate shifts the palette along the lights, random picks per light,
        together gives every light the same colour."""
        live = self._live(room_id, scene_id)
        if not live:
            return
        rt, scene = live
        part = self._dynamic_parts(scene).get(role)
        if not part or part.get("type") != "dynamic" or not part.get("palette"):
            return
        step = rt.dyn_steps[role] = rt.dyn_steps.get(role, 0) + 1
        palette = part["palette"]
        effect = part.get("effect", "rotate")
        items = []
        # the step carries the current pipeline level too (so twilight follows), unless Breathe owns brightness
        adjust = None if self.part_breathe(part) else self.scene_adjust(room_id, scene)
        for i, entity_id in enumerate(self._part_lights(room_id, scene, role, rgb=True)):
            if effect == "random":
                colour = random.choice(palette)
            elif effect == "together":
                colour = palette[step % len(palette)]
            else:  # rotate
                colour = palette[(i + step) % len(palette)]
            params: dict[str, Any] = {"rgb_color": list(colour)}
            if adjust is not None:
                params["brightness_pct"] = self.brightness_for(room_id, scene, part, entity_id, adjust)
            items.append((entity_id, params))
        interval = max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20)))
        await self._send_part(room_id, scene_id, "colour", part, items, self.step_transition(part), interval)

    async def _breathe_step(self, room_id: str, scene_id: str, role: str) -> None:
        """Half a breath: dim to the depth, or back to the part's brightness, fading over half a breath."""
        live = self._live(room_id, scene_id)
        if not live:
            return
        rt, scene = live
        part = self._dynamic_parts(scene).get(role)
        b = self.part_breathe(part) if part else None
        if not b:
            return
        low = rt.breath_low[role] = not rt.breath_low.get(role, False)
        half = max(MIN_DYNAMIC_INTERVAL, b["period_s"] / 2)
        items = []
        adjust = self.scene_adjust(room_id, scene)
        base = float(part.get("brightness", 100))
        for entity_id in self._part_lights(room_id, scene, role, rgb=False):
            if not self._modes(entity_id) & COLOR_MODES_DIM and self._modes(entity_id):
                continue
            # the dip is a share of the adjusted level, so it keeps its depth at any adjustment
            items.append((entity_id, {"brightness_pct": self.level(room_id, base, entity_id, adjust, b["to"] / 100 if low else 1.0)}))
        await self._send_part(room_id, scene_id, "breathe", part, items, half, b["period_s"])

    @staticmethod
    def step_transition(part: dict[str, Any]) -> float:
        """Fade between colour changes of a dynamic part: its step_transition, default interval × 0.8, at most the interval."""
        interval = max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20)))
        value = part.get("step_transition")
        return min(float(interval * 0.8 if value in (None, "") else value), interval)
