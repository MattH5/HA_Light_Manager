/** Shapes of the config and status the backend sends (light_manager/subscribe) and of the items the panel edits. */
export interface Scene {
  /** Original name of a built-in preset, even if renamed. */
  default?: string;
  edited?: boolean;
  id: string;
  name: string;
  type?: "static" | "dynamic";
  group?: string;
  kind?: "colour";
  palette?: [number, number, number][];
  effect?: "rotate" | "random" | "together" | "breathe";
  /** Breathe option: dims to `to`% and back every `period_s` seconds, on its own clock. */
  breathe?: { on?: boolean; to?: number; period_s?: number };
  /** Flicker option (never with Breathe): each light picks its own level between low and high % at irregular moments. */
  flicker?: { on?: boolean; low?: number; high?: number; speed?: "slow" | "medium" | "fast" };
  /** Across the lights: all at once, or one after another. */
  timing?: "sync" | "turns";
  interval?: number;
  /** Set on stand-ins for Hue/HA scenes. */
  ext?: ExternalScene;
  /** Dynamic part: fade between colour changes (s); default interval × 0.8. */
  step_transition?: number;
  icon?: string;
  brightness: number;
  color_mode: "color_temp" | "rgb" | "brightness";
  color_temp_kelvin?: number;
  rgb_color?: [number, number, number];
  transition?: number;
  daylight?: number;
  accent?: Partial<Scene> | null;
  /** What colour-capable MAIN lights show; white-only main lights keep the white main part. */
  main_colour?: Partial<Scene> | null;
  /** In colour scenes: white-only main lights follow the main part (same), get their own level (dim), or go off. */
  white_only?: { mode?: "same" | "dim" | "off"; brightness?: number } | null;
  favourite?: boolean;
  photo?: number;
}

/** A Hue or Home Assistant scene a room offers. */
export interface ExternalScene {
  ref: string;
  entity_id: string;
  name: string;
  source: "hue" | "ha" | "";
  zone?: boolean;
  smart?: boolean;
  dynamic?: boolean;
  brightness?: number | null;
  available?: boolean;
  outside?: number;
  starred?: boolean;
  /** Its colours in the room: from an HA scene's config, or captured when it was last shown there. */
  look?: { colours: number[][]; brightness?: number | null; at?: number } | null;
}

export interface Room {
  id: string;
  name: string;
  icon?: string;
  area_id?: string | null;
  lights: string[];
  enabled?: boolean;
  auto?: boolean;
  area_missing?: boolean;
  exclude?: string[];
  relays?: { entity_id: string; mode?: "ensure_on" | "keep_on"; detach_entity?: string; keep_detached?: boolean; settle?: number }[];
  fade_on?: number;
  fade_off?: number;
  roles?: Record<string, "main" | "accent">;
  /** Stars for this room only, hidden all-rooms favourites, and the order on cards. */
  favorites_add?: string[];
  favorites_hide?: string[];
  favorites_order?: string[];
  /** Brightness adjustment by day and by night (-50..+50 points added to the scene's level, then clamped 1-100);
   *  blended through dusk and dawn by the sun's elevation. */
  adjust_day?: number;
  adjust_night?: number;
  /** What Auto shows when the room has no daily plan: a scene id or a Hue/HA scene ref ("entity:scene.x"). */
  default_scene?: string | null;
  /** Per-light brightness trim (25-150%), on top of everything else. */
  light_trims?: Record<string, number>;
}

export interface Period {
  id: string;
  trigger: "time" | "sunrise" | "sunset" | "dawn" | "dusk";
  time?: string;
  offset?: number;
  scene_id: string;
}

export interface Schedule {
  /** Original name of a built-in preset, even if renamed. */
  default?: string;
  id: string;
  name: string;
  enabled?: boolean;
  rooms: string[];
  periods: Period[];
  transition?: number;
}

export type ActionType = "none" | "toggle" | "on" | "off" | "scene" | "cycle" | "dim_up" | "dim_down" | "auto" | "brightness";
export type BindingKind = "device" | "event" | "state" | "motion" | "trigger" | "media";

export interface Binding {
  id: string;
  name: string;
  enabled?: boolean;
  kind: BindingKind;
  rooms: string[];
  config: Record<string, any>;
  action: { type: ActionType; scene_id?: string | null; scenes?: string[]; step?: number; level?: number; fade?: number; hold?: string };
}

export interface RoomStatus {
  name: string;
  enabled: boolean;
  lights: string[];
  area_lights: string[];
  /** Gang switches with a detach switch; `label` and `gangs` tell the gangs of a multi-gang switch apart. */
  relay_candidates: { entity_id: string; detach_entity?: string; label?: string; gangs?: number; device_id?: string }[];
  /** Labels for saved gang switches of multi-gang devices ("<device> · Gang 2", or the user's own name). */
  relay_labels?: Record<string, string>;
  external: string[];
  dynamic: boolean;
  color_capable: boolean;
  external_causes?: Record<string, string>;
  favourites?: string[];
  favourites_suggested?: boolean;
  /** Starred Hue/HA scenes of this room, by reference ("entity:scene.x"). */
  external_favs?: Record<string, ExternalScene>;
  select_entity?: string | null;
  scene_entities?: string[];
  roles?: Record<string, string>;
  on: boolean;
  override_scene_id: string | null;
  hold?: string | null;
  hold_until?: number | null;
  scheduled_scene_id: string | null;
  current_scene_id: string | null;
  motion_on: boolean;
  /** Lights from the Hue integration (entity registry platform "hue"). */
  hue_lights?: string[];
  /** The room's day/night brightness adjustment now, in points. */
  adjust?: number;
  /** Estimated commands a second of the changing scene it shows (null when none runs). */
  dyn_load?: number | null;
}

/** One light network's health (backend network_health.py: integration + bridge/coordinator, our own commands only). */
export interface NetworkHealth {
  id: string;
  name: string;
  integration: string;
  lights: number;
  state: "healthy" | "strained" | "overloaded";
  reasons: string[];
  /** Typical confirmation time from ordinary commands, and over the last minute (ms). */
  typical_ms: number | null;
  current_ms: number | null;
  median_ms: number | null;
  p90_ms: number | null;
  unconfirmed_pct: number;
  rate: number;
  peak_rate: number;
  errors: number;
  rate_limits: number;
  dropouts: number;
  throttled: boolean;
  throttled_since: string | null;
  throttle_rate: number | null;
  learned_rate: number | null;
  learned_date: string | null;
  issue: boolean;
}

/** A changing scene that sent the most commands while its network was busy (fades after it runs cleanly). */
export interface SceneFlag {
  scene_id: string;
  scene_name?: string | null;
  room_id: string;
  room_name?: string | null;
  network: string;
  network_name: string;
  date: string;
  first?: string;
  at?: number;
  rate: number;
  lights?: number | null;
  state?: string;
}

/** A fix suggestion for a scene's load (light_manager/scene_load). */
export interface SceneLoadTip {
  code: "longer_interval" | "together" | "flicker_fewer_lights" | "flicker_slower";
  role: string;
  interval?: number;
  rate?: number;
  lights?: number;
  speed?: string;
}

/** light_manager/scene_load: estimated commands a second of a scene in a room. */
export interface SceneLoad {
  rate: number;
  parts: Record<string, { rate: number; lights: number }>;
  suggestions: SceneLoadTip[];
}

export interface Config {
  can_undo_import?: boolean;
  undo_id?: string | null;
  undo_kind?: "import" | "restore" | null;
  /** Scene picture URLs (with the access token), by scene id. */
  pictures?: Record<string, string>;
  version?: string;
  /** Device ids of buttons and remotes, worked out by the backend from events and press triggers (null until ready). */
  button_devices?: string[] | null;
  settings?: { fade_on?: number; fade_off?: number; guide_seen?: boolean; switch_on_ha?: "scene" | "leave"; switch_on_outside?: "scene" | "leave"; recent_colours?: [number, number, number][] };
  scenes: Record<string, Scene>;
  rooms: Record<string, Room>;
  schedules: Record<string, Schedule>;
  bindings: Record<string, Binding>;
  status: {
    rooms: Record<string, RoomStatus>;
    schedules: Record<string, { active_period_id: string | null; next_change: string | null; period_starts: Record<string, string | null> }>;
    now: string;
    /** Sun: night weight 0-1, which value is blended towards, which applies now, today's twilight in minutes. */
    daylight?: { weight: number; towards: "day" | "night"; applies: "day" | "night"; elevation: number | null; twilight_minutes: number | null };
    /** Per-network health of Light Manager's own commands, and flagged changing scenes (e1). */
    networks?: NetworkHealth[];
    scene_flags?: SceneFlag[];
  };
}

export type Hass = any;
