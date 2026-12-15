"""Connection-owned preview and revision-owned bulk Undo share a lock, never a snapshot."""

from __future__ import annotations

import asyncio
import time
from typing import Any

from .engine_shared import GRACE_SECONDS, PREVIEW_ID, UNDO_SCENE


class SnapshotsMixin:
    """Serialise access to HA's two temporary scenes, including first capture."""

    def _init_snapshots(self) -> None:
        self._undo: dict[str, Any] | None = None
        self._snapshot_lock = asyncio.Lock()
        self._preview_owner: object | None = None
        self._preview_snapshot: dict[str, Any] | None = None
        self._preview_revision = 0
        self._preview_starting = False
        self._undo_revision = 0
        self._undo_guard: dict[str, float] = {}
        self._preview: dict[str, Any] | None = None

    def _reconcile_snapshots(self, rooms: dict[str, dict[str, Any]]) -> None:
        if self._preview and not self.room_enabled(self._preview["_room"]):
            self._clear_preview()
        now = time.monotonic()
        self._undo_guard = {r: t for r, t in self._undo_guard.items() if r in rooms and t > now}

    def _restoring_room(self, room_id: str) -> bool:
        return time.monotonic() < self._undo_guard.get(room_id, 0)

    def _previewing_room(self, room_id: str) -> bool:
        return self._preview is not None and self._preview["_room"] == room_id

    def preview_owned_by(self, owner: object | None) -> bool:
        return self._preview is not None and self._preview_owner is owner

    # ------------------------------------------------------------------ live preview
    async def async_preview(
        self, room_id: str, scene: dict[str, Any], owner: object | None = None, *, update: bool = False,
    ) -> bool:
        """Reserve the preview before awaiting HA. A stop can invalidate even the first snapshot."""
        if self._stopped or not self.room_enabled(room_id):
            return False
        if self._preview and (self._preview_owner is not owner or self._preview["_room"] != room_id):
            return False
        first = self._preview is None
        if first and update:
            return False  # an editor's delayed update must never restart a cancelled preview
        revision = self._preview_revision
        self._preview_owner = owner
        self._preview = {**scene, "id": PREVIEW_ID, "_room": room_id}
        if first:
            command = self._capture_command(room_id)
            try:
                async with self._snapshot_lock:
                    if revision != self._preview_revision:
                        return False
                    snapshot = await self._snapshot([room_id], "light_manager_preview")
            except Exception:
                if revision == self._preview_revision:
                    self._clear_preview()
                raise
            if revision != self._preview_revision:
                return False
            if not self._command_current(command):
                self._clear_preview()
                return False
            self._preview_snapshot = snapshot
        elif self._preview_snapshot is None or self._preview_starting:
            return True  # startup reads the latest edit after the snapshot and relay waits
        self._preview_starting = first
        try:
            return await self.async_apply_scene(room_id, PREVIEW_ID, transition=0.3, skip_relays=not first)
        finally:
            if revision == self._preview_revision:
                self._preview_starting = False

    def _abandon_preview(self, room_id: str) -> None:
        """An Off or a new scene replaces the draft. Closing the editor must leave that command intact."""
        if self._previewing_room(room_id):
            self._clear_preview()

    def _clear_preview(self) -> None:
        if self._preview:
            rt = self.runtime.get(self._preview["_room"])
            if rt and rt.last_scene_id == PREVIEW_ID:
                rt.last_scene_id = None
        self._preview_revision += 1
        self._preview_starting = False
        self._preview = self._preview_owner = self._preview_snapshot = None

    async def async_preview_end(self, restore: bool, owner: object | None = None) -> None:
        if not self.preview_owned_by(owner):
            return
        room_id = self._preview["_room"]
        snapshot = self._preview_snapshot
        self._clear_preview()
        if not snapshot or not self.room_enabled(room_id) or self._stopped:
            return
        if room_id not in self.runtime:
            return
        command = self._begin_command(room_id)
        if restore:
            async with self._snapshot_lock:
                if self._command_current(command):
                    await self._restore_snapshot(snapshot)

    # ------------------------------------------------------------------ undo snapshot
    async def _snapshot(self, room_ids: list[str], scene_id: str) -> dict[str, Any]:
        lights = sorted({e for r in room_ids for e in self.room_lights(r) if e.startswith("light.")})
        rooms = {r: (rt.override_scene_id, rt.last_scene_id)
                 for r in room_ids if (rt := self.runtime.get(r))}
        if lights:
            await self.hass.services.async_call(
                "scene", "create", {"scene_id": scene_id, "snapshot_entities": lights}, blocking=True
            )
        return {"lights": lights, "rooms": rooms, "scene": scene_id}

    async def async_snapshot(self, room_ids: list[str]) -> int | None:
        """Reserve a distinct, versioned bulk undo. Never snapshot a room showing a draft."""
        async with self._snapshot_lock:
            if self._preview and self._preview["_room"] in room_ids:
                return None
            self._undo = await self._snapshot(room_ids, UNDO_SCENE)
            self._undo_revision += 1
            return self._undo_revision

    async def async_undo(self, revision: int | None = None) -> bool:
        async with self._snapshot_lock:
            if not self._undo or (revision is not None and revision != self._undo_revision):
                return False
            if self._preview and self._preview["_room"] in self._undo["rooms"]:
                return False
            undo, self._undo = self._undo, None
            return await self._restore_snapshot(undo)

    async def _restore_snapshot(self, undo: dict[str, Any]) -> bool:
        if self._stopped or any(not self.room_enabled(r) for r in undo["rooms"]):
            return False
        for e in undo["lights"]:
            self.sender.expect_any(e, GRACE_SECONDS)
            self.external.discard(e)
        commands = {}
        for r, (override, last) in undo["rooms"].items():
            self._undo_guard[r] = time.monotonic() + 10
            commands[r] = self._begin_command(r)
            rt = commands[r].runtime
            rt.override_scene_id, rt.last_scene_id = override, last
        if undo["lights"]:
            await self.hass.services.async_call(
                "scene", "turn_on", {"entity_id": f"scene.{undo['scene']}"}, blocking=True, context=self._ctx()
            )
        for r, (_, last) in undo["rooms"].items():
            if not self._command_current(commands[r]):
                continue
            scene = self._scene(last)
            if scene and self.scene_dynamic(scene) and self.room_is_on(r):
                self._start_dynamic(r, scene)
        self._notify()
        return True
