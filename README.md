# Light Manager for Home Assistant

**1.0.0 is in preparation.** This snapshot is for testing.

A custom integration that adds a **Light Manager** sidebar panel for configuring lighting without writing automations.

<p><img src="docs/images/rooms-phone.png" width="260" alt="Rooms"> <img src="docs/images/scenes-phone.png" width="260" alt="Scenes"> <img src="docs/images/plans-phone.png" width="260" alt="Plans"></p>

[Feature tour](docs/FEATURES.md) · [Cards](#light-manager-cards) · [Automations](#automation-actions) ·
[Contributing](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md)

## Install
For testing, use a separate Home Assistant instance and first take a backup. Copy the entire
`custom_components/light_manager` directory into your configuration’s `custom_components` folder.
Restart Home Assistant. Under **Settings → Devices & services → Add integration**, choose **Light Manager**.
Open the sidebar panel as an administrator and follow the setup guide. Start with one test room.

To remove it, remove any dashboard cards and automations that depend on Light Manager, remove the
integration under **Devices & services**, then remove its directory and restart. To roll back, restore
your verified backup.

## Try one room

1. In **Rooms**, select **Set up more rooms**. Check the individual lights in one area.
2. Choose a plan or a default scene. A plan changes the active look through the day.
3. Pick a scene and star it. Select **Auto** to hand the room back to its schedule or default.
4. Add a control if you want a switch, sensor or media player to trigger a room action.
5. Open **Make a dashboard** and preview a card for the room before saving.

**Safety** — Scene preview operates real lights. Fast colour and brightness changes can trigger
seizures in people with photosensitive epilepsy. Use static scenes if flicker is a concern.

## What Light Manager does

- **Rooms**: synced from HA areas automatically (new areas/lights appear on their own). Rooms start unmanaged; enable the ones Light Manager should control. All area lights are included by default and can be excluded individually. Custom rooms are also possible.
- **Light groups** — Light Manager can target a Hue, ZHA or Home Assistant group when every member is receiving the same command on one network. Partial selections and different settings, including brightness differences from trims, stay separate. A starred Hue zone must still fit entirely within the room when recalled.
- **Relays**: detachable-relay wall switches are detected; Light Manager can turn the relay on before turning the bulbs on, keep it always on, and keep detached mode enabled.
- **Hands-off detection**: lights changed by another automation or by hand are left alone (no schedule/motion/media changes) until they're turned off or you press "Take back".
  A plain turn-on from elsewhere (dashboard toggle, an automation or script calling `light.turn_on`/`toggle` with no brightness or colour) is *not* an outside change: the light stays on Auto and gets the room's current scene. Only calls that set brightness, colour, effect or apply a scene count. For changes made outside Home Assistant (Hue app, remotes bound to bulbs), a light that comes back looking as it did when it went off counts as a plain turn-on.
- **Main and accent lights**: each light in a room is *main* (ceiling, general) or *accent* (lamps, strips, colour — the default for colour-capable lights). A scene can give accent lights their own white, colour or dynamic look (e.g. Night Music: main 10% warm white, accent Sunset colours). Without an accent part, accent lights follow the main settings.
- **Changing colours**: palettes that move along the lights, pick at random or change all together, at a chosen speed; any part can also **Breathe** (dim to a depth and back), in sync or taking turns across the lights (white-only lights get a fallback white).
- **Flicker** (instead of Breathe): each light picks its own level in a range at irregular moments, Slow, Medium or Fast, for candle and fire looks; a changing palette's next colour goes in the same command. Bulbs whose effect list has a candle or fire effect use their own effect instead.
- **Scenes**: reusable looks (brightness + colour temperature or colour) that can be linked to many rooms.
- **Brightness slider** — Moving the slider while a room is off starts its Light Manager scene at the selected level. Each light keeps its brightness trim. The room’s day or night adjustment resumes with the next scene.
- **Day and night brightness adjustment**: each room has a Day and a Night adjustment, from -50 to +50 (default 0), added to every scene's brightness and kept between 1% and 100% (a scene at 25% with +10 gives 35%; a scene at 3% with -10 stays on at 1%). Rooms upgraded from the earlier multipliers get round((m - 100) / 2). Lights blend between the two through dusk and dawn (civil twilight, so about 25 minutes at mid latitudes and longer in a northern summer), following the sun at your home's location; static scenes are moved along once a minute with a long fade, and changing or breathing scenes pick it up on their next step. Each light also has a brightness trim (25-150%) to balance bulbs.
- **Colour main lights**: a scene can also give main lights that can do colour their own look (`main_colour`); white-only main lights keep the scene's white.
- **White-only bulbs in colour scenes**: Same as the main lights, Dim (their own level, so the colour lights lead; only in scenes without colour main lights, where the main brightness already only reaches white-only bulbs) or Off (switched off while the scene is on; the next scene brings them back).
- **Default scenes** (26): *Everyday* Wake up, Morning, Bright, Focus, Reading, Golden hour, Relax, Evening, Cosy, Night, Night light; *Unwind* Chill, Spa, Romantic, Bedtime; *Entertainment* Movie night, Gaming, Dinner, Party; *Nature* Sunrise, Sunset glow, Ocean, Aurora, Fireplace; *Seasonal* Festive, Halloween. Colour scenes only show in rooms with colour lights. Evenings step down mostly through warmth (Relax 70%, Evening 60%, Night 40%, then Night light 10% only in the small hours); mood scenes let the accents lead, with white-only ceilings low or off; Fireplace, Cosy, Romantic and Halloween flicker. Upgrades update the default scenes and plans you haven't edited.
- **Hue and HA scene colours**: tiles, card buttons and the Auto button show a starred Hue or Home Assistant scene's colours. Home Assistant scenes give them from their own settings; Hue doesn't share a scene's colours with Home Assistant, so Light Manager reads the room's lights a few seconds after the scene is shown (from Light Manager, the Hue app or anywhere else) and keeps the latest look per room. Until then the tile says "Colours show after it's used once".
- **Daily plan or default scene**: a room runs a daily plan, or instead one default scene (a Light Manager, Hue or Home Assistant scene; Hue smart scenes are listed first, as Hue changes them through the day). *Auto* everywhere (cards, pop-up, the select entity, switches, motion sensors, "Back to Auto" after media stops, taking a room back) means what the plan or default scene says now. A Hue or HA default is starred in the room automatically; the room's brightness adjustment doesn't apply to it. The select option is still `Auto` and the service action is still `auto`.
- **Default plans** (6): Everyday, Living areas, Bedroom, Kitchen & bathroom, Study, Kids' room. A room's default favourites are its plan's scenes, plus Movie night, Chill, Dinner and Party in rooms with colour lights. *Settings → Restore defaults* puts all of this back (with Undo) and keeps your rooms and your own scenes and plans.
- **Schedules**: time-of-day periods (fixed time, or sunrise/sunset/dawn/dusk ± offset) that set each room's scene. A room's lights that are already on can fade along to the new scene.
- **Controls** (switches & sensors): link TV/media players (playing/paused/idle/off → scene, Auto or off), and any HA device trigger (Hue, ZHA, Zigbee2MQTT, Z-Wave remotes…), event entities, entity state changes, motion sensors or raw triggers to rooms with preset actions: toggle, on, off, set scene, cycle scenes, brighter/dimmer, Auto. Every scene picker also lists the Hue and Home Assistant scenes starred in the control's room (for a control across several rooms, those starred in all of them; Hue smart scenes first). If one is later unstarred, the Rooms page shows a Fix hint; a room that can't show it is left as it is (On uses the room's own scene instead).
- Each room gets a `select.<room>_scene` entity (Auto + scenes) for dashboards and voice.
- Logbook entries explain why lights changed ("Lounge: Relax (plan: Everyday)", "Study light changed outside Light Manager"), and **Download diagnostics** reports only collection counts. [Read the privacy guidance](SECURITY.md) before sharing information.

## Panel
- **Rooms**: hints for things that need attention, room cards with a one-tap *Auto* and favourite scenes, and a room page with what's on now and next, scenes, the daily plan, linked switches & sensors (with suggestions found in the area) and lights.
- **Favourite scenes**: stars on the Scenes page make a scene a favourite in all rooms (or the rooms you pick). Stars in a room's scene list are just for that room; drag to set the order on cards. There's no limit; cards scroll or page through them. A room with no favourites shows suggestions.
- **Hue and Home Assistant scenes**: a room's scene list also offers the room's Hue scenes (including smart scenes) and HA scenes, under "From Hue and Home Assistant". Starring one adds it to that room only; then it works from the room, its cards, its scene selector and `light_manager.run_action` (`action: external_scene`, `scene_entity: scene.x`).
- **Set up** a room in about a minute: confirm lights → pick a daily plan (the *Everyday* starter or an existing one) or a default scene → tick the switches and sensors found in its area.
- **Press-to-detect** when linking a button: press it and Light Manager picks the device (and press, where it can tell).
- **Possible conflicts**: the room page (and the setup guide) lists automations, scripts, scenes and Adaptive Lighting switches that switch the room's lights or use its switches, with Open and Disable/Enable. When a light is taken over, the card names the automation or script that did it.
- **Live preview** lets one panel at a time try a scene on the room's lights. Cancel or disconnect restores the room. Turning the room off or choosing another scene ends the preview and keeps your new choice. Stop previewing a room before including it in Apply to rooms. Undo applies only to the latest bulk change.
- **Fast-change note** in the scene editor: colours changing every 3 s or less, a Breathe of 6 s or less, or Flicker send a lot of commands, so lights may lag. When the lights concerned are Hue lights, it also suggests a Hue dynamic scene (which runs on the bridge) and links to the room's Hue scenes. Nothing is slowed down automatically.
- **Settings → Network health**: how each light network (each Hue bridge, the Zigbee coordinator, MQTT) keeps up with Light Manager's commands. Changing scenes are slowed only while a network is busy, and the scenes sending the most are noted on their tiles and in the scene editor, which also estimates a scene's commands a second and suggests lighter settings.
- **Settings → Backup** — Export your configuration or select a file to preview it. Compare the room, scene, plan and control counts and review any items that would be skipped. **Skip and replace** imports only the valid entries. Missing sections and sections containing only invalid entries block replacement. Each import or restore of defaults replaces the previous Undo copy, so export first if you want to keep an older setup.

## Dashboards
**Quick start:** Rooms tab → **Make a dashboard** (also in Settings). Pick a card per room, drag to order, choose a
new dashboard or a new tab in an existing one, and create. Undo is offered straight after; other tabs are never changed.

**Automatic section:** on Home Assistant 2026.11+, *Add section* → **Light Manager rooms** (under the community sections)
adds a section that regenerates on load, so new and renamed rooms appear by themselves. Its settings pick a heading,
all rooms or only some, the order and the card style per room. The dashboard maker can write one too (HA 2025.12+).

```yaml
strategy:
  type: custom:light-manager
  title: Lights
  card: room                # default style: room, bri, tog, itog, hue, huec, scenes
  rooms:                    # optional: order and own styles (none = leave out); others follow by name
    - { room: area_study, card: bri }
  only_listed: false        # true = only the rooms listed
```

### Light Manager cards
The integration ships its own cards (no resource to add, no HACS needed). Add them from the dashboard card picker
("Light Manager room", "Light Manager room with brightness", "Light Manager toggle", "Light Manager toggle · room icon", "Light Manager scene buttons", "Light Manager controls"); each has an editor with a room picker.
Tap a room icon to toggle it. Use **+** to open scenes, or hold a small toggle. Each example below is a separate card configuration.

```yaml
type: custom:light-manager-room-card     # pill: tap toggles, + opens scenes/brightness/warmth
entity: select.study_scene

type: custom:light-manager-slider-card   # room button you drag sideways to dim; icon toggles, + opens the pop-up
entity: select.study_scene

type: custom:light-manager-toggle-card   # bulb tile (4 per row): tap toggles, hold opens the pop-up
entity: select.study_scene

type: custom:light-manager-icon-toggle-card  # the same tile showing the room's icon instead of the bulb and name
entity: select.study_scene

type: custom:light-manager-scenes-card   # Scene buttons: brightness button on top, Auto + favourites below (swipe for more)
entity: select.study_scene

type: custom:light-manager-hue-card      # Full controls: icon toggles, + opens the pop-up; Auto + starred scenes
entity: select.study_scene
brightness: true                         # 48px brightness bar; false gives Compact controls (one row)
```

The pop-up offers brightness, warmth, *Auto* and every scene for the room. Turning a room on uses its current
scene. The brightness slider uses Light Manager and keeps the room under management.
The warmth slider calls the lights directly and can mark them as changed by hand.

### Other cards
Light Manager adds entities that work with standard cards — no custom card needed. The examples below were tested with the tile card, Bubble Card 3.2.0, Hue-Like Light Card 1.12.1 and Mushroom 5.2.3:
- `select.<room>_scene`: scene picker for the room. **Auto** hands the room back to its daily plan or default scene; it shows **Manual** after something else changed a light, so picking a scene re-applies it.
- `scene.lm_<room>_<scene>`: one per room and scene (the `lm_` prefix avoids clashing with Hue/HA scenes of the same name), with a picture (generated from the scene's colours, or a photo you add in the scene editor). Activating it applies the Light Manager scene with room brightness, main/accent parts and hold rules. Eligible Light Manager scenes are enabled by default. Favourites control their placement in lists and cards.

```yaml
# Built-in tile card with a scene drop-down
type: tile
entity: select.lounge_scene
features:
  - type: select-options

# Scene button with its picture (tile) — set icon_tap_action too, or tapping the icon does nothing useful
type: tile
entity: scene.lm_lounge_relax
show_entity_picture: true
tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }
icon_tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }

# Hue-Like Light Card (HACS, tested with v1.12.1). Tap the room title for the Hue-style scene screen.
# Scenes are listed alphabetically unless you set the card's scene order option.
type: custom:hue-like-light-card
title: Study
entities: [light.study_light]
scenes:
  - { entity: scene.lm_study_bright, title: Bright }
  - { entity: scene.lm_study_relax, title: Relax }
  - { entity: scene.lm_study_night, title: Night }

# Bubble Card: room slider with a scene drop-down sub-button
type: custom:bubble-card
card_type: button
button_type: slider
entity: light.lounge_light
name: Lounge
sub_button:
  - entity: select.lounge_scene   # a select entity becomes a drop-down automatically (Bubble 3.1+)
    show_state: true

# Bubble Card scene button: tap_action alone only covers the icon; use button_type: state + button_action
type: custom:bubble-card
card_type: button
button_type: state
entity: scene.lm_lounge_relax
show_attribute: false
button_action:
  tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }

# Mushroom (tested with v5.2.3): light card, scene picker and scene chips with pictures
type: vertical-stack
cards:
  - type: custom:mushroom-light-card
    entity: light.study_light
    show_brightness_control: true
  - type: custom:mushroom-select-card
    entity: select.study_scene
  - type: custom:mushroom-chips-card
    chips:
      - type: entity
        entity: scene.lm_study_relax
        use_entity_picture: true
        tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_study_relax } }
```

## Lights switched on elsewhere
When a light in a room is switched on by something other than Light Manager, Light Manager gives it the room's current scene by default. Settings › General has two choices:

- **Switched on from Home Assistant**: dashboards, automations, scripts and voice assistants connected to Home Assistant.
- **Switched on outside Home Assistant**: when lights are turned on from outside Home Assistant, for example the Hue app, a remote paired straight to the lights, or a voice assistant or other service linked to them directly.

Each can be **Give them the room's scene** or **Leave them as they come on**. A light that is left is shown as changed outside Light Manager until it goes off or is taken back, and the room's logbook says why. A Hue app scene is always left alone, and a light coming back after a power cut always gets the room's scene.

## Automation actions
Scenes and rooms are referenced by **name**; targets can be HA areas, lights or Light Manager room names.

```yaml
# Film starts: Cinema until handed back
- action: light_manager.apply_scene
  target: { area_id: lounge }
  data: { scene: Cinema, hold: until_released, transition: 3 }

# Film stops: hand the room back to its plan
- action: light_manager.resume
  target: { area_id: lounge }

# Doorbell flashed a lamp: hand just that light back
- action: light_manager.resume
  target: { entity_id: light.lounge_lamp }

# Bedtime, only if lights are already on, until the next plan change
- action: light_manager.apply_scene
  data: { room: Bedroom, scene: Night, hold: until_next_period, only_if_on: true }
```

`hold`: `until_off` (default), `until_next_period`, `duration` (with `duration:`), `until_released`. `light_manager.run_action` (toggle/on/off/scene/cycle/dim_up/dim_down/brightness with `level:`/auto) accepts the same targets and scene names.

Everything runs inside HA (no add-on container). Config is stored in `.storage/light_manager` and included in HA backups.

## Common questions

**Why did the plan skip a light?** A light changed outside Light Manager can stay under manual
control. Check the room status and use **Take back** when you want the plan to control it again.

**Why did a group receive individual commands?** Group membership must be known and each member
must have the same final settings in the same network batch. Check exclusions, brightness trims
and colour capabilities.

**Does a configuration export include my photos?** It includes rooms, scenes, plans, controls
and settings. Use a full Home Assistant backup for photos and runtime state. Treat exports as private.

## Development

Start with the [contributor guide](CONTRIBUTING.md) for the complete test setup. In a Python 3.13 virtual environment:

```bash
# backend tests
pip install -r requirements_test.txt
pytest

# panel (Lit + TypeScript, bundled to custom_components/light_manager/frontend/)
cd frontend && npm ci && npm run build
```

### Code map
- `custom_components/light_manager/` — the integration: `engine.py` (runtime: rooms, scene apply, actions,
  holds and status), `engine_commands.py` (ordering), `engine_snapshots.py` (preview and Undo),
  `light_groups.py`, `light_logic.py` and `sender.py` (target selection and delivery),
  `engine_dynamic.py`, `engine_controls.py`, `engine_detect.py` and
  `engine_plans.py`, `store.py` (storage and seeded defaults), `websocket_api.py` (panel API), `select.py` /
  `scene.py` (entities), `images.py` (scene pictures), `diagnostics.py`.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, data flows, state and concurrency, with a diagram.
- `frontend/src/panel.ts` — panel entry and page shell. Shared state is `PanelStore` (`store.ts`);
  each screen family is a view class in `frontend/src/views/`: `scenes`, `plans`, `controls`,
  `room-editor`, `conflicts`, `rooms`, `dashboard` (generator), `settings`; styles (design A tokens) in `views/panel-styles.ts`.
- `frontend/src/cards/cards.ts` — dashboard cards. `frontend/src/drag.ts` is the sideways-only slider
  drag shared by the cards and the panel.
- `tests/` — pytest suite using `pytest-homeassistant-custom-component`; `tools/smoke/` renders the panel against a mock hass.
- Contributing (build, test, design rules): [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits
See [CREDITS.md](CREDITS.md).
