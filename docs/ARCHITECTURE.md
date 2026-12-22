# Light Manager architecture

Last updated for 1.1.0 (public beta), defaults v11, Everyday timing correction.

For installation, see [Install Light Manager](INSTALL.md). For local development and tests, start with the [contributor guide](../CONTRIBUTING.md).
Use this map to follow one change from the panel or a control to the lights and back.

[Modules](#modules) · [State](#where-state-lives) · [Flows](#data-flows) ·
[Concurrency](#concurrency-points-and-invariants) · [Change guide](#where-to-change-x) ·
[Tests](#tests-and-checks)

## Trace a room command

For the public action names, target rules and examples, see [Automation actions](REFERENCE.md#automation-actions).
`_rooms_from_call` resolves a light target to all matching enabled rooms through `engine.resolve_rooms`.
`handle_resume` takes a separate path for light-only targets. It checks those entities and calls
`async_resume_lights` without clearing the room’s held scene.

1. A dashboard card calls `light_manager.run_action` through `__init__.py`. The admin panel
   uses `ws_run` in `websocket_api.py`. A linked switch enters through `engine_controls.py`.
2. `engine_commands.async_check_control` checks the user's entity permissions before dispatch.
   `engine_commands.async_run_action` orders the work. A replacement command invalidates
   earlier work for that room. A relay wait must finish with the same command still current.
3. `engine.async_apply_scene` chooses eligible bulbs and roles. `light_logic.py` calculates
   final levels and colour parameters. The engine records per-bulb expectations.
4. `sender.py` splits by network and final parameters. A validated group can replace all its
   matching members in a batch. Each bulb still has its own expectation and confirmation.
5. `engine_detect.py` interprets state reports. A coalesced update reaches room entities and
   panel subscribers. A service response cannot establish when a physical light changed.

For example, if four lights share a group and one has a different final brightness, the
sender must preserve both brightness values. Follow this case in
[`test_light_groups.py`](../tests/test_light_groups.py). Follow a replacement command during
a relay wait in [`test_room_commands.py`](../tests/test_room_commands.py).

## Overview
Light Manager is a Home Assistant custom integration with a sidebar panel and dashboard cards. The **integration**
(`custom_components/light_manager/`, Python) keeps a config (scenes, rooms, daily plans, controls) in HA storage, with
room state and caches in a second store, and
runs an **engine** that applies scenes to rooms, follows plans, reacts to switches and sensors, and leaves lights
alone that someone changed outside Light Manager. The **panel** (`frontend/src/panel.ts`, `store.ts` and `views/`, Lit +
TypeScript) edits the config over a websocket API. The **cards** (`frontend/src/cards/`) are a separate bundle
loaded on every HA page; they read one select entity per room and act through `light_manager.run_action`. Both
bundles are built by esbuild into `custom_components/light_manager/frontend/` and committed. The cards bundle is
code-split: `light-manager-cards.js` (the entry `__init__.py` registers) statically imports a shared chunk
(`chunks/chunk-<hash>.js`: lit, `cardtypes.ts`, `strategy.ts`), and the editors (`chunks/editors-<hash>.js`) load only
when a dashboard editor calls `getConfigElement()`. The static path serves the whole `frontend/` folder, so the
chunks need no extra registration; hashed names keep browser caches right (the entry's `?v=` hash changes with them).

[Open the scalable module diagram](architecture.svg) · [Mermaid source](architecture.mmd)

<details>
<summary>Show the complete dependency diagram</summary>

```mermaid
flowchart TB
  subgraph HA["Home Assistant core"]
    bus["Event bus / state machine<br/>(light states, service calls, registries)"]
    svc["light / switch / scene / hue services"]
    lovelace["Dashboards (Lovelace)"]
  end

  subgraph INT["Integration setup"]
    init["__init__.py<br/>setup, services, panel + cards URL"]
    flow["config_flow.py"]
    consts["const.py<br/>domain, action types, URLs"]
    diag["diagnostics.py"]
    sysh["system_health.py"]
  end

  subgraph STORE["Storage"]
    store["store.py<br/>config store: data + meta (settings, markers)<br/>runtime store: cache (runtime, looks, undo, ...)"]
    mig["migrations.py<br/>migrate_item / migrate_config,<br/>default bookkeeping + upgrades"]
    defaults["defaults.py<br/>scene and plan presets,<br/>room favourites, restore"]
  end

  subgraph ENG["Engine (runtime)"]
    engine["engine.py<br/>lifecycle, rooms, apply,<br/>holds, status"]
    commands["engine_commands.py<br/>control permissions, room ownership,<br/>cancellation and retries"]
    snapshots["engine_snapshots.py<br/>preview owner, Undo revision,<br/>snapshot lock"]
    dyn["engine_dynamic.py<br/>colour / Breathe / Flicker clocks<br/>indexed Flicker targets"]
    ctl["engine_controls.py<br/>bindings, relay listeners<br/>motion targets and deadlines"]
    media["engine_media.py<br/>input filter, stable states,<br/>room priority and handover"]
    det["engine_detect.py<br/>group reports and held scenes<br/>outside-change detection"]
    plans["engine_plans.py<br/>Everyday sunset ordering,<br/>shared timer and twilight tick"]
    shared["engine_shared.py<br/>constants, RoomRuntime"]
    logic["light_logic.py (pure)<br/>brightness pipeline, scene parts,<br/>command parameters"]
    sender["sender.py · Sender<br/>contexts, expectations,<br/>tracked per-network calls,<br/>throttle slots (only when strained)"]
    health["network_health.py<br/>HealthMonitor: per-network stats,<br/>healthy / strained / overloaded,<br/>throttle rate, scene flags"]
    ehealth["engine_health.py<br/>network map, 10 s tick, dropouts,<br/>logbook, Repairs issue"]
    groups["light_groups.py<br/>group detection, validated light IDs"]
    helpers["relays.py · buttons.py"]
    ext["external.py<br/>HA and Hue scene discovery"]
  end

  subgraph API["Panel API and entities"]
    ws["websocket_api.py<br/>light_manager/* commands,<br/>config writer, subscribe payload"]
    switches["switch.py<br/>control enabled flags"]
    sel["select.py<br/>select.&lt;room&gt;_scene"]
    scn["scene.py<br/>scene.lm_&lt;room&gt;_&lt;scene&gt;"]
    img["images.py<br/>swatches, photos"]
  end

  subgraph FE["Frontend (frontend/src)"]
    panel["panel.ts (element, lifecycle)"]
    pstore["store.ts<br/>PanelStore: config, editor, toasts, _ws"]
    views["views/view.ts · rooms.ts · room-editor.ts<br/>scenes.ts · colour.ts · plans.ts<br/>controls.ts · conflicts.ts<br/>dashboard.ts · settings.ts"]
    ui["components.ts · scene-picture.ts<br/>styles.ts · views/panel-styles.ts"]
    cards["cards/cards.ts<br/>dashboard cards + pop-up"]
    strat["cards/strategy.ts<br/>automatic section"]
    editors["cards/editors.ts<br/>card + section editors<br/>(lazy chunk)"]
    sharedfe["drag.ts · sortable.ts · cardtypes.ts<br/>types.ts · util.ts<br/>look.ts (dot colour, on tints, room icons)<br/>health.ts (network health wording)"]
  end

  init --> consts
  init --> store
  init --> engine
  init --> ws
  store --> mig
  mig --> defaults
  ws -- "save / validate detached import<br/>before preview and replacement" --> mig
  ws -- "save recovery copy first<br/>Undo checks copy ID" --> store
  engine --> store
  engine -- "room favourites" --> defaults
  engine --- commands
  engine --- snapshots
  commands --> shared
  snapshots -- "guard each room on restore" --> commands
  engine --- dyn
  engine --- ctl
  ctl --> media
  media --> commands
  engine --- det
  engine --- plans
  dyn & ctl & det & plans --> shared
  engine --> helpers
  engine -- "exclude groups from areas and extras" --> groups
  engine -- "discover scenes and recheck zones" --> ext
  ext -- "check Hue zone members" --> groups
  sender -- "complete matching batches" --> groups
  bus -- "state_changed, call_service,<br/>registry updates" --> engine
  engine --> logic
  engine -- "scene colour + slider level<br/>in the same light command" --> sender
  sender --> logic
  sender -- "turn_on / turn_off<br/>(own context, blocking, in a task)" --> svc
  sender -- "sends, call time + errors" --> health
  det -- "confirmations" --> health
  engine --- ehealth
  ehealth -- "tick, dropouts" --> health
  health -. "throttle rate, busy" .-> sender
  ehealth -- "Repairs issue, logbook" --> bus
  sysh --> health
  switches <-- "save binding / sync on revision" --> engine
  engine -- "revision + changed room attributes" --> sel
  engine -- "revision + active scene changes" --> scn
  engine -- "shared live status + revision" --> ws
  ws -- "serialized edits / ordered runs" --> engine
  engine -- "external scene service returns<br/>before slider adjustment" --> svc
  snapshots -- "capture and restore" --> svc
  ws -- "validate photo uploads" --> img
  img -- "photo tokens" --> store
  sel & scn --> img
  panel --> pstore
  panel --> views
  panel --> ui
  views -- "this.s" --> pstore
  pstore <-- "full snapshot, then live status<br/>save and run" --> ws
  cards -- "reads select attributes" --> sel
  cards -- "run_action" --> init
  cards -- "select_option" --> sel
  cards -- "warmth" --> svc
  strat --> lovelace
  cards --> lovelace
  views --> sharedfe
  cards --> sharedfe
  cards & strat -. "import() on getConfigElement" .-> editors
  store -- "collection counts only" --> diag
```

</details>

## Lifecycle and access

HA sets up one config entry. `async_setup_entry` loads the stores, registers the panel and
card module, starts the engine and forwards the select, scene and switch platforms. WebSocket command
handlers, static paths and the image view are registered once per HA process. On a successful
unload, the engine stops and the services, sidebar panel and extra card module URL are removed.
[`test_lifecycle.py`](../tests/test_lifecycle.py) checks the next setup against the same HA instance.

The sidebar and Light Manager WebSocket commands require an administrator.
Dashboard service calls and native select, scene and control switch actions check the initiating
user's access to room lights, relays and relevant external scene references. Individual resume
checks only the requested lamps. Timers and system calls can have no initiating user. Dashboard cards
read entity attributes and use HA actions. Treat the contents of attributes, including photo
URLs, as visible to users who can read those entities. Generated swatches are public. Uploaded
photos require authentication or the current photo token. Configuration exports contain the
four collections and settings, including user-defined controls. They omit runtime state and
photo files. Light Manager's diagnostics callback returns just four counts. Keep identifiers
and raw state out of diagnostics, including dictionary keys. See [SECURITY.md](../SECURITY.md).

## Modules

### Integration (`custom_components/light_manager/`)
| File | Responsibility | Talks to |
|---|---|---|
| `__init__.py` | `async_setup_entry` / `async_unload_entry`: loads the store, creates the engine (`hass.data[DOMAIN]` = `LightManagerData(store, engine, version)`), registers the websocket API, static path, scene image view, panel, cards URL (`frontend.add_extra_js_url`, content-hashed) and the services `run_action`, `apply_scene`, `resume`. | store, engine, websocket_api, images |
| `config_flow.py` | One-step, single-instance config flow. | - |
| `const.py` | Domain, URLs, `SIGNAL_UPDATED`, collections, action and control kinds, relay modes. | everyone |
| `store.py` | `LightManagerStore`: two HA `Store`s. Config (key `light_manager`): `data` (scenes, rooms, schedules, bindings, by id) and `meta` (settings, migration markers); saved with `async_save` / `async_delay_save`. Runtime (key `light_manager.runtime`): `cache` (below); saved with `async_delay_save_cache` / `async_save_cache`, so room state churn never rewrites the config. Loads both, moves runtime keys out of an older single-file store once (runtime file written first), seeds a fresh install, runs `migrations.migrate_config`; `async_upsert` / `async_delete`, `plan_or_default` (a room runs a plan or a default scene), `valid_id`. | migrations |
| `migrations.py` | The one migration path. `migrate_item(collection, item)` (item shapes: Breathe option, Flicker over Breathe, room favourites, day/night brightness, dropped keys) runs on every item at store load and import and on each saved item; `migrate_config(data, markers)` adds whole-config fixes and, for the store, the one-off steps and default upgrades. Default bookkeeping: `carry_bookkeeping` (save), `mark_defaults` (stores and imports without it), `upgrade_defaults`, fingerprints of earlier default looks (`LEGACY_SCENES` / `LEGACY_PLANS`). | defaults |
| `defaults.py` | The 27 default scenes and 7 plans (`DEFAULTS_VERSION` 11), the bookkeeping helpers (`mark`, `find_default`, `_look`), adding missing defaults, restore defaults, default favourites, and the per-item transforms `migrate_breathe`, `flicker_or_breathe`, `migrate_room_brightness`. | - |
| `engine.py` | `LightManagerEngine`: lifecycle (`async_start`, `async_stop`, `async_reload`, `changing`), coalesced updates (`_notify` / `flush`, `memoized`), rooms and their lights (areas, exclusions, groups, relays, light-to-room index), roles and scene parts and the brightness pipeline (`light_role`, `part_role`, `level`, `light_level`, ...: thin wrappers that pass the room, the light's colour modes and the sun's elevation to `light_logic`), `async_apply_scene`, Hue/HA scenes (`async_apply_external`, look capture), holds and hand-back, `status()`. | store, defaults, mixins below, light_logic, sender, relays, buttons, external |
| `engine_commands.py` | `RoomCommandsMixin` dispatches actions, orders grouped requests and checks which room commands still own their targets. `RoomCommand` captures the room ID, runtime instance and generation. | engine state, engine_shared, external |
| `engine_snapshots.py` | `SnapshotsMixin` reserves previews by connection, stores independent bulk Undo revisions and serialises HA scene capture and restore. | room commands, HA scene services |
| `engine_dynamic.py` | `DynamicScenesMixin`: colour steps, Breathe and Flicker clocks per room, "take turns" staggering, native candle/fire effects. Every step goes out through `engine._send_dynamic` (kind colour / breathe / flicker). | engine state, sender |
| `engine_controls.py` | `ControlsMixin`: attaches controls (device triggers, raw triggers, event entities, state changes, motion, media) and relay listeners (power return, keep on, keep detached). | engine state, HA triggers |
| `engine_media.py` | `MediaMixin` filters player inputs, stabilises state changes, arbitrates per room and hands back to music or Auto. | engine_controls, engine_commands |
| `switch.py` | One `ControlSwitch` per binding ID. Serialised writes update the enabled flag and reload listeners. Config revisions update the entities. | store, engine, dispatcher |
| `engine_detect.py` | `OutsideChangesMixin`: `_on_light_change` (the light state listener), expectations and grace windows, plain switch-on handling, the settle wait for switch-ons with no HA call, Hue scene recalls, power return of a single bulb, logbook lines. | engine state |
| `engine_plans.py` | `PlansMixin`: period start times (fixed or sun-based), the next-boundary timer and `_on_boundary`, the twilight tick. | engine state |
| `engine_shared.py` | Engine constants (timings, colour-mode sets, roles, holds, `DEFAULT_SETTINGS`) and `RoomRuntime`. | engine modules |
| `light_groups.py` | `looks_like_group` identifies groups to exclude from areas and extras. `group_members` validates the complete set of light IDs for the sender and Hue zones. | HA state attributes |
| `light_logic.py` | Pure functions, no HA objects: the brightness pipeline (`night_weight`, `room_adjust`, `light_trim`, `level`), scene-part resolution (`scene_part`, `light_role`, `part_role`, `white_only`, `static_base`), command parameters (`light_params`, `clamp_kelvin`), and the sending helpers (`expectation`, `buckets`, `targets`). Tested directly in `tests/test_light_logic.py`. | engine_shared |
| `sender.py` | `Sender` (`engine.sender`): Light Manager contexts (`ctx`, `is_ours`, last 500 ids), expectations (`expect`, `expect_set`, `expect_any`, `prune`), the last level sent per light (`level`), and `send_on` / `send_off` (one call per network and distinct parameters, light groups where all members match). Every call is a blocking call in its own task (`_fire` / `_call`: timed, errors to the health monitor; the caller never waits) and each light's report is awaited (`_track`, skipped when the light already shows the look). `send_dynamic(items, fade, DynStep)`: changing-scene steps, sent at once on a healthy network, else into the network's per-light slots (newest look only) that `drain` sends at the throttle rate while earlier commands have come back; a held step is re-checked (`DynStep.valid`), gets its expectation and a fade shortened by its lateness (late Flicker dropped) only when it goes out. Other commands drop a light's waiting step. The engine keeps `_ctx`, `_is_ours`, `_expect_set`, `_send_on`, `_send_off`, `_send_dynamic`, `_expect` and `_level` as delegates for the mixins. | light_logic, network_health, HA services |
| `relays.py` | Multi-gang wall switches: numbering gangs and detach switches, pairing them, labels. | entity/device registry |
| `buttons.py` | Which devices are buttons or remotes (event entities, press-type device triggers, Zigbee relay switches). Slow, so the engine caches the result in `button_devices`. | registries, device automation |
| `external.py` | Hue and HA scenes a room can use (`room_scenes`), their description (`describe`), the `entity:` reference helpers, an HA scene's configured look and reading a look from light states. | registries, states |
| `websocket_api.py` | The panel API: `light_manager/config`, `subscribe` (optional compact runtime updates), `save`, `delete`, `run`, `settings`, `snapshot`, `undo`, `export`, `import_preview`, `import`, `preview`, `preview_end`, `scene_image`, `restore_defaults`, `favourite`, `external_scenes`, `scene_load` (a saved or edited scene's estimated commands/s in a room, with suggestions). Schema checks for saved items and imports. | store, engine, images, defaults |
| `select.py` | `RoomSceneSelect` (`select.<room>_scene`): options Auto + scenes + starred Hue/HA scenes (+ Manual). Its attributes are the cards' data source. Platform `sync()` adds/removes entities on config revisions. The select compares its displayed inputs on every dispatch. | engine, images |
| `scene.py` | `RoomScene` (`scene.lm_<room>_<scene>`) per enabled room and usable scene; activating sets a held scene. | engine, images |
| `images.py` | Scene pictures: generated two-tone SVG swatches (public) and uploaded photos (need login or the photo token), `picture_url` (versioned), `SceneImageView`. | store cache |
| `diagnostics.py` | Counts of rooms, scenes, schedules and bindings only. No user-defined fields. | store |
| `network_health.py` | Network health for changing scenes. Pure functions: `window_stats`, `classify` (healthy / strained / overloaded against the network's baseline), `next_throttle` (start at 70% of the rate handled, +10%/min recovery, fast back-off), `top_scenes`, `error_kind`, `part_rate` / `estimate_scene` / `suggestions` (a scene's commands/s in a room and ways to lighten it). `HealthMonitor` (`engine.health`, shared with the Sender): per-network deques of sends, confirmations, misses, call results and dropouts (5 min), pending confirmations per light, baselines, throttle state, scene flags, saved learned rates. `build_network_map` (registries; reload only): light -> network (integration + bridge/coordinator `via_device`, else config entry). | engine_shared |
| `engine_health.py` | `NetworkHealthMixin`: network map on reload, the 10 s decision tick (`_health_tick`), device dropouts (state changes to unavailable), one logbook line when throttling starts and one when it stops, the Repairs issue (`network_overloaded_<net>`, after ~10 min overloaded, cleared when healthy), saving to the runtime store, `scene_load` for the editor. | network_health, issue registry |
| `system_health.py` | HA System Health platform: one "Light networks" line (state, typical delay, slowed since). | engine.health |

### Frontend (`frontend/src/`)
| File | Responsibility |
|---|---|
| `panel.ts` | `light-manager-panel` (the only LitElement of the panel): owns the store and the views, renders the app bar, tabs (Rooms, Scenes, Plans, Controls), settings page, editor page/dialog, confirm sheet and toast, and routes each part to its view. Keeps the Lit lifecycle: `shouldUpdate` (a hass-only change renders only if `PanelStore.needsRender`), the slider touch guard and fill, and `willUpdate`/`updated` forwarded to the views. |
| `store.ts` | `PanelStore` (a Lit `ReactiveController` of the panel): shared reactive state (`_config`, tab, room page, `_sheet`, `_edit`, toasts, `_ask_`, preview room, conflicts cache), the `light_manager/subscribe` subscription and deep links, `_watched`/`needsRender` (hass gating), `_ws` (errors become toasts), save/delete/run/open/patch/close, `_dirty`, preview throttling, data helpers and the small form widgets. Also `reactive()` (makes class fields re-render the panel) and the `Views`/`ViewHooks` types. |
| `views/view.ts` | `View`: base of every view, holding `s` (the store) and `v` (all views); declares the optional hooks (`editorOpened`, `editorClosed`, `liveHass`, `willUpdate`, `updated`, `disconnected`). |
| `views/colour.ts`, `scenes.ts`, `plans.ts`, `controls.ts`, `room-editor.ts`, `conflicts.ts`, `rooms.ts`, `dashboard.ts`, `settings.ts` | One view class each (`this.v.colour`, `.scenes`, `.plans`, `.controls`, `.roomEditor`, `.conflicts`, `.rooms`, `.dashboard`, `.settings`): colour sheet; scene tiles, editor, favourites and Apply; daily plans and the period sheet; controls and press-to-detect; room settings; possible conflicts; rooms home, room page, sheets and setup guide; dashboard maker; settings, import/export and the getting started guide. Each keeps its own screen state; cross-view calls are explicit (`this.v.plans._timeline(...)`). The room page (`rooms.ts`) is the main consumer of the others. |
| `views/panel-styles.ts`, `styles.ts` | Panel styles; design A tokens (`--a-*`) and shared `--lm-*` variables. |
| `components.ts` | `lm-dialog` (bottom sheet on phones, focus in and out, Escape) and `lm-entity-picker`. |
| `scene-picture.ts` | `lm-scene-picture`: the scene editor's animated room, following the engine's dynamic rules at 1x/10x. |
| `drag.ts`, `sortable.ts` | Sideways-only drag sliders (`bindDrag`, `bindRange`) and drag-to-reorder lists, shared by panel and cards. |
| `health.ts` | Network health wording (pure): a network's line for the Settings card (`netLine`, `STATE_WORD`), a scene's flag (`flagLine`, `flagShort`, `FLAG_TAG`) and the scene editor's suggestions (`tipText`). Only our own commands are counted: a network "is busy", a scene never "caused" it. |
| `util.ts`, `types.ts` | Helpers (scene tints and gradients, tile layers with the tile text colour and scrim, names, `errText`) and the payload types. |
| `look.ts` | Shared by panel and cards (kept small): the one scene dot colour (`dotRgb`: whites by colour temperature through the `K_STOPS`, colour scenes by their colour), the "on" tints made from it (`onTints` / `tintVars`: `--dot`, `--tl`/`--tlf` light, `--td`/`--tdf` dark), WCAG contrast maths, and default room icons from the room's name (`roomIcon`). |
| `cardtypes.ts` | Card styles and `roomCard()`, shared by the dashboard maker and the section strategy. |
| `cards/cards.ts` | Cards bundle entry: the six card elements on `LmCardBase` (room icon toggles, + opens the pop-up; the two small toggles tap/hold; Compact controls show whole chips and a "+N"), the shared room pop-up (`lm-room-popup`, one on `document.body`; any card passes it new `hass`, a view change closes it), `window.customCards`. `roomAttrs()` is cached per `hass.states` object. |
| `cards/strategy.ts` | The "Light Manager rooms" automatic section (`ll-strategy-section-light-manager`): `generate`, room order. |
| `cards/editors.ts` | Lazy chunk: the card editor (`light-manager-card-editor`) and the section editor (`light-manager-section-editor`), imported by the `static async getConfigElement()` of the cards and the strategy. |

## Where state lives
- **Config store** (HA storage key `light_manager`, in HA backups): `data` = `scenes`, `rooms`, `schedules`,
  `bindings`, each `{id: item}`. Ids: letters, digits, `_`, `-` (`store.valid_id`). Item shapes are checked by `websocket_api.validate_item`. `meta` = `settings` (global settings over
  `DEFAULT_SETTINGS`) and migration markers (`defaults_version`, `default_flags`, `step_transition`; older stores also
  have `seeded_plans`, `seeded_dynamic`). Export = `data` + `settings`.
- **Default bookkeeping** on seeded scenes and plans: `default` (the default's name), `default_version` (the
  `DEFAULTS_VERSION` whose values it holds), `edited`. Set when seeded, upgraded or restored; `ws_save` carries them
  over from the stored item (the panel can't set them) and sets `edited` when a scene's look (every setting but name,
  icon, group, photo, all-rooms star, fade-in and colour-change fade) or a plan's periods (trigger, time, offset,
  scene, in order) change. `edited` stays until Restore defaults. Upgrades touch only `default` set and not `edited`.
- **Runtime store** (key `light_manager.runtime`, in HA backups): `cache` = `runtime` (per room: held scene, last
  scene, media owner, motion targets, binding ID, clear time and deadline, hold and its end, plus the external lights; written by `engine._persist` on each flush),
  `last_off` (each light's look when it went off), `ext_looks` (captured Hue/HA scene looks per room, 30 per room),
  `photo_tokens`, `pre_import` / `pre_import_kind` (the one undo slot), `relay_gang_fixes`, `network_health`
  (`networks`: per network its name, learned throttle `rate` with its `date`, baseline `delay` and `call` times;
  `flags`: flagged scenes). Losing it loses no config.
- **Engine memory**: `runtime[room_id]` = `RoomRuntime` (held scene, last scene, `gen`, dynamic clock handles and
  `dyn_gen`, hold timer, motion-off timer, `fade_until`, `adjusted`); `external` and `external_cause`; in the
  Sender: `expect` (what we just sent each light, with a grace deadline), the recent context ids (500) and `level`
  (last % sent per light), the throttled networks' waiting steps (`_slots`) and drain timers; `health`
  (`HealthMonitor`: light -> network map, per-network 5-minute measurements and state, pending confirmations); `_calls` (recent HA
  calls by context); `_settling`; `_level` (last % sent per light); `_native_fx`; `_scene_off`; `_room_lights` and
  `_light_rooms` (rebuilt each reload); `_playback`; `_timers` (one-off delayed sends); `button_devices`.
- **Entities**: the select entity's state (Auto, a scene name, Manual) and attributes (room name/icon, lights, on,
  active scene, scenes with colours, `kelvin` for whites, and pictures, favourites first) are derived on each update,
  never stored.
- **Frontend**: the panel's `PanelStore` holds the last pushed payload in `_config` plus shared UI state (tab, room
  page, open editor `_edit` with `orig` for the dirty check, bottom sheet, toasts, confirm sheet, preview room). Each
  view keeps its own screen state (e.g. `views.colour._colour`, `views.plans._period`, `views.rooms._guide`,
  `views.dashboard._gen`); store and view fields made `reactive()` re-render the panel through its `_rev` state
  property. `localStorage` keeps only the last tab, the last "Preview in" room (`lm-preview`, read on each
  use by `PanelStore.lastPreview()`; the store copy is only the fallback without storage) and dismissed hints. Cards keep no
  state beyond their config; the pop-up is a singleton element.

## Data flows
**Config save** (panel Save): `light_manager/save` -> `validate_item` -> `migrations.migrate_item` ->
`carry_bookkeeping` (from the stored item) -> inside `engine.changing()`: `store.async_upsert` (with `plan_or_default`)
-> `engine.async_reload()` -> `flush()` -> `SIGNAL_UPDATED`. Delete, favourite, settings, import, photo and restore
defaults follow the same pattern. Photo changes save both stores because the runtime store owns photo tokens.

**Backup and restore** — `import_preview` runs `_prepare_import` on detached data and returns counts,
skipped item names, ignored settings and whether replacement is possible. `import` repeats validation
and migration inside the config writer. All four collections are required. Empty collections are valid.
A nonempty section with no valid entries blocks replacement. Other omissions require `allow_partial`.
The app keeps settings when an older file omits them and preserves the completed guide flag.

Import and Restore defaults use `_save_replacement`. The runtime store receives a recovery copy and its
unique ID before the new config is saved. A failed config save puts the previous slot back.
The Settings button and toast send the ID they were shown. Undo requires a complete candidate, rejects
stale IDs, and clears the slot after saving the restored config. A failed cleanup schedules another
runtime save. These are two separate store writes. This slot is independent of light scene snapshots.

**Store load** (`store.async_load`): load both stores (fresh install: `migrations.fresh_config()`); move runtime keys
found in the config `meta` to the runtime store, writing it before the config (a copy already there wins, so a move
cut short is finished next time); `migrate_config(data, meta)`: every item, dangling favourites dropped, then identify defaults once
(`default_flags`, current values and historical fingerprints). Stores below v4 get missing defaults.
The v9 migration adds Listening and splits Kitchen and Bathroom. It reuses an unused, unchanged
Kitchen & bathroom plan for Kitchen. Assigned, renamed, disabled and edited copies remain intact.
New plans start unassigned. An existing name takes priority over a new preset. `upgrade_defaults`
refreshes unedited copies and requires a complete set of scene references by default identity before
replacing any periods. The one-off `step_transition` copy runs before saving the config.

**Preset selection.** The room setup guide in `rooms.ts` suggests an enabled plan by room name.
A saved plan or default scene takes priority. `default_favourites` seeds a room's plan scenes once.
Both saved and suggested favourites use `extra_favourite_ids` to match extra scenes to the original
plan identity and the room's colour capabilities. The scheduled presets specify steady, tunable
whites on both light roles because even a room with only colour bulbs may have every bulb set to
accent. Each plan sets its overnight levels by choosing a scene. The 25%
minimum for scheduled presets is tested before room adjustments and trims. The engine still permits
lower user settings and manual mood scenes. `light_params` clamps a part's fallback white to a tunable lamp's limits when it cannot show RGB.

**Reload** (`async_reload`, under `_reload_lock`): seed favourites, tear down listeners, sync `runtime` with the rooms,
recompute room lights and the light-to-room index, prune caches, attach one state listener for all managed lights,
relay listeners, controls, resume dynamic scenes, arm the plan timer and twilight tick, then
`_follow_auto_changes` (rooms on Auto fade to a changed plan or default scene). Registry events trigger
`_resync` (debounced 3 s): area sync, relay gang fixes, reload, button scan.

**Scene apply** (`async_apply_scene`): bump `rt.gen`, stop dynamic clocks, switch on relays and wait for bulbs
(`_ensure_relays`), give up if superseded meanwhile, then per light: role -> scene part -> level through the pipeline
-> params; record expectations, send batched `light.turn_on` (light groups where all members match), switch
white-only lights off, start dynamic clocks, re-send once 5 s later if a relay was switched. Hue/HA scenes go
through `async_apply_external` (`hue.activate_scene` or `scene.turn_on`, then a look capture).

**Light groups** — Room discovery excludes group entities even if only a list of display names or an
unregistered extra identifies the group. The sender and Hue zone checks read `entity_id` as a list, set or
frozenset. They reject unknown or unavailable groups, invalid IDs, self references and duplicates. The
`lights` attribute can contain display names and never supplies targets. Within one network and one set
of final parameters, the sender can replace two or more bulbs with a complete group, largest first.
A Hue zone must have an unambiguous group name and non-empty membership wholly inside the room at
discovery, before recall and again after waiting for relays.

**Slider from off** — For an internal scene or a plain start, `_run_one` passes `slider_level` into
`async_apply_scene`. Apply the light trim to that level with zero room adjustment. Preserve colour,
capability checks and white-only exclusions. Send one initial command per light and carry the same level
through the optional relay retry. A newer adjustment or Off invalidates the retry. For an external scene,
wait for the HA or Hue activation service to return, then check the room generation before applying
brightness. The service response cannot guarantee that the physical transition has finished.

**Runs** (`async_run_action`): waits for config changes in progress (`_wait_settled`), then per room (`_run_one`):
toggle, on, off, scene (held via `async_set_override`), Auto, Hue/HA scene, cycle, brightness, dim up/down. Callers:
controls, the panel (`light_manager/run`), the services, the select entity and scene entities. Controls pass `source`
(their name, else their sensor's): when the room turned on or off or got another scene, `_log_control_change` writes
a logbook line on each of its lights ("Laundry turned on (Relax) by Laundry door (Light Manager)"); motion on/off
does the same. A light we just turned off counts as off while it fades out (`_fading_off`: an off expectation before
its settle), so `room_is_on`, Auto, a plan change or a toggle right after an off don't bring it back.

**Light state change** (`engine_detect._on_light_change`): ours (context), or during our fade plus a 2 s settle (`_in_grace`; not for an outside HA call's
report after the fade), or matching what we sent (`_matches_expected`) -> fine; a bulb
returning from unavailable -> power return; off -> a plain turn-on/toggle HA call gets the room's scene (or is left,
per `switch_on_ha`); a switch-on with no HA call waits to settle (`_settle`) and is compared with `_last_off` (a Hue
scene recall always counts as a change); any other change that doesn't match the expectation marks the light
external. A light going off clears its external flag; the room's last light off ends its session (held scene
cleared unless held until released, `gen` bumped, clocks stopped). Entities and panels are notified only on on/off or
external changes.

**Control ownership.** A media listener reads source attributes as well as player and optional
power state. Each binding has a `Playback` with a stability timer and a separate return timer.
The callback checks its revision and each room's manual revision after waiting for config edits.
Only the owner can release a room. Auto rechecks eligible players, giving TV priority over music.
An unrelated edit keeps the timers. A restart restores owners and evaluates current player states
without replaying a playing scene. Stability timers restart from the next observation.

Motion checks darkness only on start. The successful start records targets and an optional absolute
deadline. The clear delay and the maximum timer both call the same guarded finish path, which
intersects those targets with current membership. External changes and Off retire individual targets.
A manual scene or slider retires the entire run. Unload writes runtime before the next setup reads it.

**Brightness.** `scene_adjust` adds the scene's daylight points weighted by `1 - night_weight`
to the room adjustment. Static commands, twilight, colour steps, Breathe and Flicker use that sum
before effect scaling and per-light trims. Absolute slider starts still use zero adjustment.

**Dynamic clocks** (`engine_dynamic`): per part, a colour-step interval and a Breathe half-period timer; Flicker gives
each light of the part its own random clock, whether or not it is on yet (from off, lights report on about a second
after the apply): a flicker step skips a light that isn't on or was changed by hand and tries again after a gap, so a
light switched on later joins; "take turns" schedules each light's step later. Every start/stop bumps `dyn_gen`;
delayed sends check it and `_live` stops clocks when the room shows another scene or is off (a room whose lights were
just sent on and haven't reported yet, `_turning_on`, counts as on).
A Flicker tick checks the indexed room membership, current part and live state of its target.
An eligible bulb proves the room is on. A skipped bulb can still require a room check before retrying.
The sender discovers groups lazily, once per send and only for a batch of at least two targets.

**Plans.** `engine_plans._period_times` resolves local dates before sorting. For the unedited
Everyday preset, the next fixed step in saved order takes precedence over a sunset step
at or beyond it. A skipped or unavailable sunset step has a null entry in `period_starts`.
The panel omits it from today's timeline and keeps it editable. Unsaved changes to periods
use the editor's local estimates. Other plans retain chronological ordering, including ties.
No stored period changes when the sun times change.

`engine_plans` keeps one timer and the next start for each enabled plan. On a callback it
selects all due plans, including ties, then rearms the timer before waiting for light commands.
Only the room's own active plan can release an until-next-period hold. Rooms that are off or
being restored receive no scene command. **Twilight tick**: every 60 s while the sun is between
+1 and -7 degrees, each room on a static scene gets brightness-only sends at the blended day/night level (staggered,
55 s fade), skipping rooms set by hand, fading, near a plan change, on a Hue/HA scene or previewing.

**Network health** (`network_health`, `engine_health`): every call the Sender makes records a send for the light's
network and runs as a blocking call in a task (call time, error kind); each light whose look changes gets a pending
confirmation until its expectation's `until`. `_on_light_change` checks the context or reported look.
For native grouped starts from Off with a requested brightness, each member must report On
and a level within two units on the 0–255 scale. A still-pending member gets at most one HA
state refresh after settling. The original command must still own the room. A bridge may
return cached data. No light command is repeated by this check. The
10 s tick turns expired ones into misses, decides each network's state from the last minute (errors and dropouts:
two) against the baseline (ordinary commands while no changing scene ran), moves the throttle (`next_throttle`),
flags the top changing scenes while strained (fading after 30 min clean), raises or clears the Repairs issue and
returns events: logbook lines, `_notify`, a runtime-store save. Dropouts: an entity going unavailable whose device
hangs off the same bridge/coordinator while a changing scene runs there (not the scene's own bulbs). The status
payload carries `networks` and `scene_flags`; System Health shows one line. In the panel, Settings has a "Network
health" card (`settings._renderHealth`, one row per network with its flagged scenes), flagged scene tiles get a
"Network busy" tag and the editor a note (`scenes._flagTag`, `_flagOf`), and the editor's fast-change note asks
`light_manager/scene_load` for the Preview room (debounced 300 ms, `scenes._sceneLoad`; its own rough `_cmdRate` only
if that fails) and lists the suggestions for that part.

**WebSocket updates** — Each `light_manager/subscribe` starts with a full snapshot of the store, settings,
status, pictures, undo information, version and button list. The panel opts in with `compact: true`.
It replaces the complete status and button list on runtime updates and replaces its entire snapshot on
a config revision or reconnect. Clients without the option always receive full snapshots.
Status is computed once per dispatch across both subscription types.

**Entity updates** — A runtime flush compares each enabled room's active scene with its previous one.
Only the old and new active scenes need state writes. A changed room set, colour capability or config
revision triggers full reconciliation. Selects compare the fields they display, including external
scene names and captured colours. All rooms are checked because a bulb can belong to several rooms.

**Cards**: each card reads `select.<room>_scene` attributes and its room's light states; it re-renders only when those
change. Scene dots and the "on" tints go through `look.ts`, the same as the panel (a white's `kelvin`, else its
`color`), so a scene has one colour everywhere. Taps call `light_manager.run_action` (toggle, brightness) or `select.select_option` (scenes, Auto); only the
pop-up's warmth slider calls `light.turn_on` directly. The section strategy builds a grid of room cards from the
select entities each time the dashboard loads.

## Concurrency points and invariants
- **Event loop only**: everything runs on HA's loop; "concurrency" means interleaving at `await` points.
- **Reload lock** `_reload_lock`: reloads never overlap; a reload that finds the engine stopped (or is unloaded
  midway) drops what it attached.
- **Config changes** take the writer lock in `changing()` before validation, mutation, persistence and reload.
  Registry resync uses the same lock. When both locks are needed, take the writer lock before the reload lock.
  Queued writers count towards `_changes`. Runs wait for `_settled` for up to 10 seconds, then log and proceed.
- **Room commands** use `RoomCommandsMixin`. Capture each target before the first wait with `current_targets`.
  After a wait, `_command_current` requires a running engine, an enabled room, the same runtime object and an
  unchanged command generation. Deleting and recreating a room under the same ID invalidates its pending work.
  Check after each blocking relay call, while settling and before a retry. An already submitted switch call can
  finish, but an obsolete request must never power the next relay or start the lights.
- **Cancellation** goes through `_invalidate_command`. A slider, dim step or cancelled motion start retires
  pending sends without stopping scene clocks. A whole-room replacement uses `_begin_command` to retire the
  previous scene and clocks. Preview edits keep their snapshot. Off, disable and the last light turning off
  also clear motion ownership through `_end_room_command`. A single bulb reporting Off in a lit room does
  not end the room session or force that bulb back on.
- **Dynamic generation** changes whenever clocks start or stop. Reload cancels clocks for disabled rooms and
  rebuilds clocks when the active scene, room or membership changes. Check the clock generation on ticks.
  Staggered sends and throttled steps also check that the individual light remains on, in the enabled room,
  under management and outside its off fade.
- **Preview and Undo** share the snapshot lock for HA scene operations. They use independent snapshots
  (`scene.light_manager_preview` and `scene.light_manager_undo`). The first preview reserves its room and
  WebSocket connection before snapshot creation. Edits during startup replace the pending draft. Stop or
  disconnect invalidates that session. Off and replacement scenes discard it without restoring the old state.
  Bulk Apply must wait for a preview in its target room to end. The panel sends the snapshot revision with
  Undo so an expired toast cannot restore a different change.
- **Motion and media** timers belong to their initiating control. A door that closes during relay startup
  starts the delay at the close event. Only a successful request can take motion ownership. A new manual
  selection clears media ownership. Changing a control or its enabled targets invalidates its old callbacks.
- **Throttle slots** (Sender, only while a network is strained or overloaded): one waiting step per light, a newer
  step replaces it (keeping its place); `drain` sends one call per 1/rate seconds and only while the network's
  outstanding commands (calls in flight + reports still due) are under a small cap, so nothing piles up in the
  network's own queue. Scene applies, offs, cards, controls, plans and the twilight update never wait, and drop the
  light's waiting step. Its expectation is set when the step is sent, never while it waits.
- **Tracked calls**: light calls run in tasks (`hass.async_create_task`, eager), so a slow bridge or Zigbee retries
  never block the caller; errors are logged (a warning for ordinary commands, debug for changing-scene steps) and
  counted.
- **Coalescing**: `_notify()` schedules one `flush()` 0.3 s later; `flush()` persists runtime (runtime store, delayed
  save) and sends
  `SIGNAL_UPDATED`. During that dispatch `memoized()` shares room scenes, favourites, picture URLs and the panel
  payload between entities and panels. Reloads, settings edits and registry reference edits advance
  `config_revision`. A coalesced runtime notification cannot cancel a pending config update.
  Area membership is cached separately and cleared on area, device or entity registry events.
  Group detection still reads live attributes.
- **Timers**: one-off sends go through `_later()` (tracked in `_timers`, cancelled on stop); hold, motion-off, media
  return, settle and plan timers are cancelled on stop or when their room/control is removed. `_spawn()` drops
  coroutines once stopped. The button scan carries a sequence number so an older scan can't overwrite a newer one.
- **Expectations**: every command records `sender.expect[light]` (`fade_end` = transition, `settle` = transition +
  `EXPECT_SETTLE` 2 s, `until` = transition + 6 s) and uses a Light Manager context (`sender.ctx()`). Until `settle`
  any report is tolerated (late or intermediate values); after it, a report without our context must match what we
  sent, else the light is external. An outside HA call's report after the fade is never tolerated. "Accept anything"
  expectations (`expect_any`: relays, Hue/HA scenes, undo) only have `until`.
- **Frontend**: one LitElement renders everything; store and view state changes bump its `_rev` property, so a
  `hass`-only update (gated by `needsRender`) never hides a state change made in the same frame. Opening an editor
  (`PanelStore._open`) resets each view's per-editor state through `editorOpened`; closing it stops press-to-detect
  through `editorClosed`. The panel subscribes once per connection and unsubscribes on disconnect (also ending a running
  "Preview in" preview). "Preview in" defaults to the room picked in this editor, else the last room previewed in,
  else a room that is off, else the first (`scenes._defaultTryRoom`); preview sends are throttled to 4 a second and the backend's room generation makes the newest
  win. Starting a slider drag cancels a pending keyboard commit. Detached sliders discard pending commits.

## Where to change X
- **A config field on a room/scene/plan/control**: add it to the item in the panel view that edits it, to
  `websocket_api` validation if it needs range checks, and read it in the engine. If old data needs converting,
  add it to `migrations.migrate_item` (it runs on store load, save and import); a one-off over the whole stored
  config goes in `migrate_config` behind a `meta` marker. Keep ids and existing keys.
- **New default values**: change `SCENES` / `PLANS` in `defaults.py` and bump `DEFAULTS_VERSION`; on the next load
  `upgrade_defaults` updates unedited copies. Before changing a look, add its fingerprint to `LEGACY_SCENES` only if
  stores without bookkeeping (before 0.34) must still recognise it.
- **A websocket command**: a `ws_*` function in `websocket_api.py` (decorators: command schema, `require_admin`,
  `async_response`), add it to `async_register`, call it from the panel through `PanelStore._ws` (`this.s._ws` in a view). Wrap config
  writes in `engine.changing()`.
- **A run action** uses a constant in `const.py` (`ACTIONS`), a branch in `engine_commands._run_one`, the service schema in
  `__init__.py` / `services.yaml` / `strings.json`, and the control editor's action list (`views/controls.ts`).
- **A control source (binding kind)**: `const.KIND_*`, an `_attach_*` branch in `engine_controls._attach_binding`
  (append unsubscribers to `self._unsubs`), the editor in `views/controls.ts`, validation in `websocket_api`.
- **A setting**: `DEFAULT_SETTINGS` in `engine_shared.py`, `SETTINGS_FIELDS` in `websocket_api.py` (and whether it
  needs a reload in `ws_settings`), the settings view.
- **A card style**: the element in `cards/cards.ts` (extend `LmCardBase`), its entry in `cardtypes.ts`
  (`CARD_TYPES`, `roomCard`) and `window.customCards`. The section strategy and dashboard maker pick it up from
  `cardtypes.ts`; the maker also needs a preview case in `_genPreview` and `_genMini` (`views/dashboard.ts`).
- **A scene's colour, the "on" look or default room icons** (panel and cards alike): `look.ts`; the tile text colour and
  scrim: `util.tileLayers`.
- **A select attribute for cards**: `RoomSceneSelect.extra_state_attributes`; add large values to
  `_unrecorded_attributes`.
- **How a light's brightness is worked out**: `light_logic` (`level`, `room_adjust`, `static_base`); every sender goes
  through `engine.level` / `light_level`, which call it. Which part a light plays: `light_logic.part_role` /
  `scene_part`. Command parameters: `light_logic.light_params`.
- **How commands are sent** — See `sender.py` for network splitting, expectations and throttle slots, `light_logic.py` for batching and substitution, and `light_groups.py` for membership validation.
- **When a network counts as strained/overloaded, the throttle rates, scene flags**: constants and pure functions at
  the top of `network_health.py` (`classify`, `next_throttle`, `_flag`); what is measured: `Sender._fire` / `_call`,
  `engine_detect._on_light_change` (confirmations), `engine_health._on_dropout`. Payload fields: `HealthMonitor._view`.
- **A scene's estimated load or the editor's suggestions**: `network_health.part_rate` / `suggestions`;
  `engine_health._load_parts` reads the scene and room.
- **Outside-change rules**: `engine_detect._on_light_change` and `_matches_expected`.
- **Timing constants**: `engine_shared.py`.
- **A panel screen or part of one**: render and state in the view it belongs to (`views/*.ts`); route it from
  `panel.ts` (`render`, `_renderTabBody`, `_renderEditPage`) if it is a new top-level page, sheet or dialog.
- **A new view**: a class on `View` in `views/`, added to `Views` in `store.ts` and constructed in the panel's
  constructor; implement the `ViewHooks` it needs.
- **State several views need**: a `declare`d field on `PanelStore` listed in its `reactive(...)` call; state only one
  view needs stays in that view (also listed in its own `reactive(...)` if it should re-render).
- **Something the panel must re-render for on a hass change**: add the entity to `PanelStore._watched`, or return
  true from a view's `liveHass()` while it shows arbitrary entities.
- **Editor behaviour** (open, dirty check, save, close, preview): `PanelStore` `_open`, `_dirty`, `_save`,
  `_closeEditor`, `_queuePreview`; Save/Back and validation in `panel.ts` (`_saveEditor`, `_leaveEditor`, `_editError`).

## Tests and checks
- `test_release_access.py` checks restricted and permitted actions and the private photo response.
  `test_release_metadata.py` checks version, icons, licence copies, layout and links.
  `tools/build_release.py` packages only reviewed files from the committed integration tree.
- `test_control_priorities.py` covers overlapping players, source changes, unavailable states,
  delayed actions, native switches, motion deadlines, restart and daylight offsets.
  `test_member_reports.py` checks synthetic stale and missed reports and a held scene during
  migration. Initial discovery and unchanged attribute updates are distinct from a new power
  return or a manual change to known brightness or colour.
- `tests/` (pytest with `pytest-homeassistant-custom-component`): `test_engine.py` (core flows), `test_storage.py`
  (the two stores, the move from one file, migrations and bookkeeping; `legacy_defaults.py` keeps the old default
  specs the fingerprints come from), `test_network_health.py` (stats, states, throttle and recovery with fake time,
  slots, re-checks, flags, Repairs, and one engine run from healthy to throttled to recovered with late reports and
  "bridge busy" / Zigbee delivery errors), feature tests per area, `test_review_fixes.py`, `test_concurrency.py` and `test_ordering.py` (races and leaks).
  `test_defaults_v9.py` covers defaults through v11 despite its filename. It checks local and sunset
  routines, mixed bulb commands, room favourites, effects and migration collisions. The Everyday
  tests cover a late sunset, a tie with Evening, edited periods and the following day.
  The panel smoke checks use the same presets for setup suggestions and the skipped-period display.
  `test_light_groups.py` covers native On and Off, fallback batches, room discovery and Hue zone safety.
  `test_room_commands.py` covers relay cancellation, a reused room ID, partial group reports, preview retries
  and an Off while restoring a pair of dynamic scenes.
- `tools/smoke/run.cjs`: renders the panel and the cards bundle against a mock hass in Chromium (light and dark),
  with behaviour checks; screenshots in `tools/smoke/out/`. `tools/smoke/cards.html` renders every card style (rooms off, on Bright and on
  Night); the appearance checks use the built-in scenes read from `defaults.py` (tile text contrast, one dot colour in
  both bundles, the "on" look and its contrast, phone widths 360 and 390).
