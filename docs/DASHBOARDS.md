# Dashboards and cards

[Back to Light Manager](../README.md) · [Feature tour](FEATURES.md)

## Make a dashboard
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

## Light Manager cards
The integration includes its own cards. No separate download or dashboard resource is needed. Add them from the dashboard card picker
("Light Manager room", "Light Manager room with brightness", "Light Manager toggle", "Light Manager toggle · room icon", "Light Manager scene buttons", "Light Manager controls"); each has an editor with a room picker.
Tap a room icon to toggle it. Use **+** to open scenes, or hold a small toggle. For manual setup, copy one example at a time and replace the example entity with the scene picker for your room.

```yaml
type: custom:light-manager-room-card     # pill: tap toggles, + opens scenes/brightness/warmth
entity: select.study_scene
```

```yaml
type: custom:light-manager-slider-card   # room button you drag sideways to dim; icon toggles, + opens the pop-up
entity: select.study_scene
```

```yaml
type: custom:light-manager-toggle-card   # bulb tile (4 per row): tap toggles, hold opens the pop-up
entity: select.study_scene
```

```yaml
type: custom:light-manager-icon-toggle-card  # the same tile showing the room's icon instead of the bulb and name
entity: select.study_scene
```

```yaml
type: custom:light-manager-scenes-card   # Scene buttons: brightness button on top, Auto + favourites below (swipe for more)
entity: select.study_scene
```

```yaml
type: custom:light-manager-hue-card      # Full controls: icon toggles, + opens the pop-up; Auto + starred scenes
entity: select.study_scene
brightness: true                         # 48px brightness bar; false gives Compact controls (one row)
```

The pop-up offers brightness, warmth, *Auto* and every scene for the room. Turning a room on uses its current
scene. The brightness slider uses Light Manager and keeps the room under management.
The warmth slider calls the lights directly and can mark them as changed by hand.

## Other cards
Light Manager adds entities that work with standard cards — no custom card needed. The examples below were tested with the tile card, Bubble Card 3.2.0, Hue-Like Light Card 1.12.1 and Mushroom 5.2.3:
- `select.<room>_scene`: scene picker for the room. **Auto** hands the room back to its daily plan or default scene; it shows **Manual** after something else changed a light, so picking a scene re-applies it.
- Each control gets a `switch` named **Light Manager** followed by the control name. Search for the name
  in the entity picker and add it to a dashboard. Switching it off disables the control and cancels
  its pending timers. The lights keep their current state.
- `scene.lm_<room>_<scene>`: one per room and scene (the `lm_` prefix avoids clashing with Hue/HA scenes of the same name), with a picture (generated from the scene's colours, or a photo you add in the scene editor). Activating it applies the Light Manager scene with room brightness, main/accent parts and hold rules. Eligible Light Manager scenes are enabled by default. Favourites control their placement in lists and cards.

```yaml
# Built-in tile card with a scene drop-down
type: tile
entity: select.lounge_scene
features:
  - type: select-options
```

```yaml
# Scene button with its picture (tile) — set icon_tap_action too, or tapping the icon does nothing useful
type: tile
entity: scene.lm_lounge_relax
show_entity_picture: true
tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }
icon_tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }
```

```yaml
# Hue-Like Light Card (separate download, tested with v1.12.1). Tap the room title for the Hue-style scene screen.
# Scenes are listed alphabetically unless you set the card's scene order option.
type: custom:hue-like-light-card
title: Study
entities: [light.study_light]
scenes:
  - { entity: scene.lm_study_bright, title: Bright }
  - { entity: scene.lm_study_relax, title: Relax }
  - { entity: scene.lm_study_night, title: Night }
```

```yaml
# Bubble Card: room slider with a scene drop-down sub-button
type: custom:bubble-card
card_type: button
button_type: slider
entity: light.lounge_light
name: Lounge
sub_button:
  - entity: select.lounge_scene   # a select entity becomes a drop-down automatically (Bubble 3.1+)
    show_state: true
```

```yaml
# Bubble Card scene button: tap_action alone only covers the icon; use button_type: state + button_action
type: custom:bubble-card
card_type: button
button_type: state
entity: scene.lm_lounge_relax
show_attribute: false
button_action:
  tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.lm_lounge_relax } }
```

```yaml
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
