"""Constants for Light Manager."""

DOMAIN = "light_manager"
STORAGE_KEY = DOMAIN  # config: scenes, rooms, plans, controls, settings
RUNTIME_STORAGE_KEY = f"{DOMAIN}.runtime"  # room runtime and caches
STORAGE_VERSION = 1

PANEL_URL = "light-manager"
PANEL_TITLE = "Light Manager"
PANEL_ICON = "mdi:lightbulb-group"
PANEL_ELEMENT = "light-manager-panel"
STATIC_URL = "/light_manager_static"

SIGNAL_UPDATED = f"{DOMAIN}_updated"

COLLECTIONS = ("scenes", "rooms", "schedules", "bindings")

# Binding action types
ACTION_TOGGLE = "toggle"
ACTION_ON = "on"
ACTION_OFF = "off"
ACTION_SCENE = "scene"
ACTION_CYCLE = "cycle"
ACTION_DIM_UP = "dim_up"
ACTION_DIM_DOWN = "dim_down"
ACTION_AUTO = "auto"  # clear manual override, return to schedule
ACTION_EXTERNAL = "external_scene"  # a starred Hue or HA scene
ACTION_BRIGHTNESS = "brightness"  # set the room to a brightness level (sliders on the panel and cards)
ACTIONS = (
    ACTION_BRIGHTNESS,
    ACTION_TOGGLE,
    ACTION_ON,
    ACTION_OFF,
    ACTION_SCENE,
    ACTION_CYCLE,
    ACTION_DIM_UP,
    ACTION_DIM_DOWN,
    ACTION_AUTO,
    ACTION_EXTERNAL,
)

# Binding kinds
KIND_DEVICE = "device"  # HA device trigger (remotes, buttons, switches)
KIND_EVENT = "event"  # event entity (event.xxx) with optional event_type filter
KIND_STATE = "state"  # entity state change (switch, input_boolean, etc.)
KIND_MOTION = "motion"  # occupancy sensor: on -> lights on, off(+delay) -> off
KIND_TRIGGER = "trigger"  # raw HA trigger config (advanced)
KIND_MEDIA = "media"  # media_player state -> per-state action
KINDS = (KIND_DEVICE, KIND_EVENT, KIND_STATE, KIND_MOTION, KIND_TRIGGER, KIND_MEDIA)

ACTION_NONE = "none"

# Relay handling modes
RELAY_ENSURE_ON = "ensure_on"  # turn relay on before turning room lights on
RELAY_KEEP_ON = "keep_on"  # additionally turn relay back on whenever it goes off

AUTO = "auto"
