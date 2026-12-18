"""Constants and per-room runtime state shared by the engine modules (engine.py and its engine_*.py mixins)."""

from __future__ import annotations

from homeassistant.core import CALLBACK_TYPE

COLOR_MODES_TEMP = {"color_temp", "hs", "xy", "rgb", "rgbw", "rgbww"}
COLOR_MODES_RGB = {"hs", "xy", "rgb", "rgbw", "rgbww"}
COLOR_MODES_DIM = COLOR_MODES_TEMP | {"brightness", "white"}

# After our own command: during its fade plus EXPECT_SETTLE, any report is tolerated (Hue reports the old look first,
# Zigbee reports intermediate values). After that, until GRACE_SECONDS past the fade, a report is ours only if it
# carries our context or matches what we sent (_matches_expected); anything else is an outside change.
GRACE_SECONDS = 6
EXPECT_SETTLE = 2
RELAY_WAIT_SECONDS = 15
# Service-call keys that don't change how a light looks: a turn-on carrying only these is a
# "plain" turn-on, so the light stays on Auto and gets the room's current scene.
PLAIN_CALL_KEYS = {"entity_id", "area_id", "device_id", "floor_id", "label_id", "transition"}
CALL_MEMORY_SECONDS = 10
# The shortest step of a changing scene: colour steps, Breathe half-periods and Flicker gaps alike. The network
# health monitor handles load separately by throttling changing scenes. No
# setting may go below it. The editor warns about steps under PHOTOSENSITIVE_STEP (3 changes a second), and the
# built-in scenes never go faster than that.
MIN_DYNAMIC_INTERVAL = 0.25
PHOTOSENSITIVE_STEP = 0.35
# Twilight update: while the sun is between +1 and -7 degrees, rooms that show a static scene get the blended
# day/night level once a minute (brightness only), staggered across the minute, each with a long fade.
TWILIGHT_TICK = 60
TWILIGHT_FADE = 55
TWILIGHT_STAGGER = 5  # seconds between rooms, at most (spread over 50 s when there are many)
PLAN_SOON = 120  # a plan change this close sets the level anyway
FADE_GRACE = 5  # after a scene's fade ends, before the twilight update may touch the room
CAPTURE_DELAY = 4  # after a Hue/HA scene recall and its fade, before its colours are read from the lights
EXT_LOOKS_PER_ROOM = 30  # captured Hue/HA scene looks kept per room (the most recent ones)
# Flicker: each light's next change comes after base x random(0.5-1.5) s, fading over 60% of the gap
FLICKER_BASE = {"slow": 3.0, "medium": 1.5, "fast": 0.8}
FLICKER_FADE = 0.6
NOTIFY_DELAY = 0.3  # bursts of changes become one update for entities and open panels
UNDO_SCENE = "light_manager_undo"
# guide_seen: the panel has shown the getting started guide once (per install, not per browser)
# switch_on_ha / switch_on_outside: what lights switched on elsewhere get: the room's "scene" or "leave" them
DEFAULT_SETTINGS = {"fade_on": 1, "fade_off": 1, "guide_seen": False, "switch_on_ha": "scene", "switch_on_outside": "scene"}
ROLE_MAIN = "main"
ROLE_MAIN_COLOUR = "main_colour"  # main lights that can do colour, in a scene with a main_colour part
ROLE_ACCENT = "accent"

PREVIEW_ID = "__preview__"
HOLD_UNTIL_OFF = "until_off"
HOLD_NEXT_PERIOD = "until_next_period"
HOLD_DURATION = "duration"
HOLD_RELEASED = "until_released"
HOLDS = (HOLD_UNTIL_OFF, HOLD_NEXT_PERIOD, HOLD_DURATION, HOLD_RELEASED)

MEDIA_GROUPS = {
    "playing": "playing",
    "buffering": "playing",
    "paused": "paused",
    "idle": "idle",
    "on": "idle",
    "off": "off",
    "standby": "off",
}


class RoomRuntime:
    """Volatile per-room state."""

    def __init__(self) -> None:
        self.override_scene_id: str | None = None  # manual scene, cleared when room goes off
        self.manual_revision = 0
        self.media_owner: str | None = None
        self.motion_request: object | None = None
        self.motion_cleared: float | None = None
        self.motion_binding: str | None = None
        self.motion_deadline: float | None = None  # epoch seconds, survives restarts
        self.motion_limit_cancel: CALLBACK_TYPE | None = None
        self.motion_targets: set[str] | None = None  # None only for legacy runtime snapshots
        self.motion_on = False  # lights were turned on by a motion binding
        self.motion_off_cancel: CALLBACK_TYPE | None = None
        self.last_scene_id: str | None = None
        self.dyn_cancel: CALLBACK_TYPE | None = None
        self.clock_config: tuple | None = None
        self.dyn_step = 0
        self.dyn_steps: dict[str, int] = {}
        self.breath_low: dict[str, bool] = {}  # role -> in the dim half of a breath
        self.dyn_pending: set[CALLBACK_TYPE] = set()  # staggered sends for "take turns", flicker clocks
        self.flicker_colour: dict[str, float] = {}  # light -> when a flicker last changed its colour (monotonic)
        self.dyn_gen = 0  # bumped on every start/stop of the dynamic clocks; stale staggered sends check it
        self.command_generation = 0  # independent of the dynamic clock generation
        self.hold = HOLD_UNTIL_OFF  # how long override_scene_id lasts
        self.hold_until: float | None = None  # epoch seconds for HOLD_DURATION
        self.hold_cancel: CALLBACK_TYPE | None = None
        self.fade_until = 0.0  # monotonic: a scene apply or plan change is still fading in
        self.adjusted = False  # brightness set by hand (slider, dim): not following the scene's level
