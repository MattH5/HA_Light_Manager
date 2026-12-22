# Dashboards and cards

[Back to Light Manager](../README.md) · [Feature tour](FEATURES.md)

## Make a dashboard

Light Manager includes its own cards. You don’t need to download them separately, register a resource or write YAML.

1. Open **Light Manager → Rooms → Make a dashboard**. You can also start in **Settings**.
2. Choose a card for each room. Pick **Leave out** for rooms you don’t want and drag the others into order.
3. Choose a new dashboard or a new tab on an existing dashboard.
4. Check the preview and select **Create**. You can use **Undo** straight afterwards. Other tabs stay as they are.

[Compare cards](#light-manager-cards) · [Automatic sections](#automatic-sections) · [Other cards](#other-cards)

## Light Manager cards

To add a single card, edit a Home Assistant dashboard, choose **Add card** and search for **Light Manager**. Pick a room in the card editor.

| In the card picker | In Make a dashboard | How to use it |
| --- | --- | --- |
| Light Manager room | Room button | Tap to switch the room on or off. Tap **+** for scenes, brightness and warmth. |
| Light Manager room with brightness | Room button with brightness | Drag sideways to dim. Tap the icon to switch the room or **+** for more controls. |
| Light Manager toggle | Small toggle | Tap the bulb to switch the room. Hold for scenes. |
| Light Manager toggle · room icon | Small toggle · room icon | Same controls, with the room’s own icon. |
| Light Manager scene buttons | Scene buttons | Adjust brightness above the favourites. Swipe for more scenes. |
| Light Manager controls | Full controls or Compact controls | Show **Auto** and favourites with or without the brightness bar. |

Open **All scenes…** in a room to star favourites and drag them into order. **Auto** returns to the daily plan or default scene. The brightness slider keeps the room under Light Manager control. The warmth slider changes lights directly and can put them in **Manual**.

<p align="center">
  <a href="images/readme/cards.png"><img src="images/readme/cards.png" width="330" alt="Dashboard with favourite scenes, a slider and a compact room button"></a>
</p>

## Automatic sections

Use an automatic section to include new rooms when the dashboard reloads. Choose which rooms to show, their order, the heading and the card style for each room.

- **Home Assistant 2026.11 or later** — Edit a sections dashboard and choose **Add section → Light Manager rooms** under community sections.
- **Home Assistant 2025.12 or later** — Create the section with **Make a dashboard** or use the optional YAML below. The section’s visual editor is available from 2026.10.
- **Earlier versions** — Use individual cards.

### Optional section YAML

Replace `area_study` with your room ID. Find it in the `room_id` attribute of the room’s scene selector under **Developer tools → States**. To show just the rooms you specify, set `only_listed: true`.

```yaml
strategy:
  type: custom:light-manager
  title: Lights
  card: room                # default style: room, bri, tog, itog, hue, huec, scenes
  rooms:                    # optional: order and own styles (none = leave out); others follow by name
    - { room: area_study, card: bri }
  only_listed: false        # true = only the rooms listed
```

## Optional card YAML

Copy one example into the card editor and replace `select.study_scene` with your room’s scene selector. These examples use an entity ID, unlike the room ID in the automatic section above.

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

## Other cards

You can use Light Manager entities in standard Home Assistant cards and third-party cards. Entity IDs can vary. Look yours up under **Developer tools → States** before copying these examples.

| Entity | Use |
| --- | --- |
| `select.<room>_scene` | Choose **Auto**, a Light Manager scene or a starred external scene. **Manual** indicates an outside change. |
| Control switch | Search for **Light Manager** and the control name. Switching it off cancels pending timers and leaves the lights as they are. |
| `scene.lm_<room>_<scene>` | Activate a scene with its room settings and hold rules. Use its generated picture or a photo from the scene editor. |

The examples use the built-in tile card, Hue-Like Light Card 1.12.1, Bubble Card 3.2.0 and Mushroom 5.2.3. Install only the third-party cards you choose. A third-party slider targeting a `light` entity changes it directly and may put it in **Manual**.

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
