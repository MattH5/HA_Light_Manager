# Changelog

Light Manager follows [semantic versioning](https://semver.org). Each release on GitHub has these notes.

## 1.1.0 (public beta)

[First installation, upgrade notes and limitations](docs/RELEASE_NOTES.md)

- Keep Evening at 10.30 pm in the built-in Everyday plan. Skip late sunset steps in
  both the lighting schedule and today’s timeline. Leave edited and custom plans alone.
- Check the caller’s Home Assistant control permissions for lights and relays before a
  room action starts. Ask browsers to avoid caching private scene photos.
- Resume an eligible music scene when TV returns to Auto. Ignore a missing scene or
  a music control set to turn lights off during handover.

- Choose the inputs that trigger a media scene and set a delay for each player state.
  TV can take priority over music in shared rooms and hand back when it stops.
  An optional power sensor can confirm that the TV switched off.
- Start a motion or door control after sunset, below a lux limit or both. Doors can
  turn lights on when they close. A maximum on-time covers a sensor that stays active.
- Enable or pause each control with a Home Assistant switch. Add a daylight brightness
  adjustment to individual scenes.
- Check each grouped lamp's reported brightness after starting from Off. A missing
  report can prompt one state refresh without repeating the light command.
- Preserve a held scene as light attributes arrive during startup. Save runtime changes
  before reloading the integration. Hand control back when someone changes a scene manually.

## 1.0.0 (unreleased)

Light Manager adds a **Light Manager** panel to Home Assistant's sidebar for setting up lighting room by room,
without writing automations. Everything runs inside Home Assistant: no add-on, no cloud, no extra resources.

### Rooms
- Rooms come from your Home Assistant areas and keep up with new areas and lights. Turn on the rooms Light
  Manager should look after; leave out any light, or make a custom room.
- Each light is a **main** light (ceiling, downlights) or an **accent** light (lamps, strips, colour bulbs).
- **Brightness adjustment, Day and Night** per room: from -50 to +50, added to every scene's brightness (+10 turns
  a 25% scene into 35%). Lights blend between the two through dusk and dawn, following the sun at your home, so
  evenings dim gently without a plan step. Rooms from Home Assistant areas use the area's icon. Each light has a **brightness trim** to balance a
  bright downlight against dim lamps.
- Wall switches with a detachable relay are detected and handled: relay on before the bulbs, always on, or
  detached mode kept on. Each gang of a multi-gang switch is listed by its own name or as Gang 1, 2, 3 and uses its
  own detach switch.
- **Hands-off detection:** a light changed by hand, by another automation or by the Hue app is left alone until
  it's turned off or you take it back. Settings decide whether lights switched on from Home Assistant, or from
  outside it (for example the Hue app, a remote paired straight to the lights, or another service linked to them
  directly), get the room's scene or are left as they come on.
- **Possible conflicts:** each room lists automations, scripts, scenes and Adaptive Lighting switches that also
  control its lights, with Open and Disable.

### Scenes
- 27 scenes in five groups. Focus and Bright use steady white even in rooms with only colour bulbs.
  Every scene in a built-in daily plan starts at 25% or higher on both main and accent lights.
- Listening slowly shifts between indigo and rose. Chill keeps warm light on faces while lamps change colour.
  Party changes faster on lamps than overhead. Movie night stays steady and Fireplace alone uses Flicker.
- Upgrades refresh unedited defaults and preserve room favourites. New favourites suit each plan and its lights.
- A scene sets main lights, colour-capable main lights and accent lights separately. White-only lights always get a
  matching white. In colour scenes, **white-only bulbs** (plain white downlights) can follow the main lights, be dimmed
  further (in scenes without colour main lights), or switch off so the colour lamps lead.
- **Changing colours:** a palette that moves along the lights, picks at random or changes all together, at a speed
  from Slow drift to Fast. **Breathe** dims to a chosen depth and back, on any part. **Flicker** gives each light
  its own irregular level in a range for candle and fire looks, using a bulb's own candle or fire effect where it
  has one. Lights change **in sync** or
  **take turns**, rippling across the room.
- The scene editor notes when fast changes may make lights lag, and for Hue lights points to Hue dynamic scenes.
- **Network health for changing scenes:** Light Manager measures how each light network (each Hue bridge, the
  Zigbee coordinator, MQTT) keeps up with its own commands. Changing scenes run at full speed while a network keeps
  up; only when one gets busy are its changing-scene steps slowed (newest look only, shorter fades so they stay on
  time) and sped up again once it recovers. Scene changes, switches and cards are never held back. The scenes
  sending the most commands are noted, a Repairs message appears if a network stays overloaded for about 10
  minutes, System Health shows each network's state, and the logbook notes when slowing starts and stops. Settings shows a
  Network health card; noted scenes get a "Network busy" tag, and the scene editor's fast-change note gives the
  scene's commands a second in the Preview room with ways to send fewer.
- The scene editor shows the scene as a room at night (at real speed or 10x faster), with big colour swatches,
  presets, and **Try in** to see it on a room's lights while you edit.
- A room's Hue scenes (smart scenes included) and Home Assistant scenes can be starred and used like your own. Their
  tiles and card buttons show their colours: Home Assistant scenes from their settings, Hue scenes once they've been
  used in the room.
- Favourites per room or for all rooms, in your order.

### Daily plans
- Seven plans cover Everyday, Living areas, Bedroom, Kitchen, Bathroom, Study and Kids' room.
  Setup suggests a plan by room name. Existing Kitchen & bathroom assignments stay together until changed.
- Overnight, bedrooms use Night light, bathrooms and living areas use Night, the kitchen uses Cosy
  and the study stays on Evening. These levels apply when the room is on.
- A scene held until the next period follows its own room’s plan changes, even when other rooms change earlier.
- Lights that are already on fade along when the plan moves on.
- A room can run a **default scene** instead of a plan, including a Hue smart scene (listed first), which Hue changes
  through the day by itself. **Auto** on cards, switches and other controls means the room's plan or default scene.

### Controls
- Link remotes and buttons (Hue, ZHA, Zigbee2MQTT, Z-Wave and other device triggers, event entities), switches,
  motion and door sensors, and TV or media players to rooms. Actions: toggle, on, off, a scene, cycle scenes,
  brighter, dimmer, Auto. Starred Hue and Home Assistant scenes can be picked in every control, including
  motion sensors, TV states and cycle lists.
- **Press to detect:** press the button and Light Manager finds the device and the press.
- The button list only shows devices with buttons: remotes with event entities or press triggers (including ZHA Hue
  dimmers), wall switches and the like, not curtain motors, locks or other devices with only settings switches.

### Dashboards
- **Make a dashboard** builds a dashboard (or a new tab) with a card per room in three steps, with Undo.
- **Light Manager rooms**, an automatic section: add it from Home Assistant's Add section dialog (2026.11 or later)
  or from the dashboard maker. It shows a card per room, in your order and styles, and updates by itself when rooms
  are added or changed.
- Six Light Manager cards: room pill, room with brightness, bulb toggle, room-icon toggle, scene buttons, and full
  controls. Tap the room icon to switch the room and use + to open a pop-up with brightness, warmth, Auto and
  the room's scenes (the small toggles: tap to switch, hold for the pop-up). No extra resources to install.
- Each room has a `select.<room>_scene` entity for standard cards, voice assistants and automations.

### Automations
- Actions `light_manager.apply_scene` (with holds: until off, until the next plan change, for a time, until
  released), `light_manager.resume` and `light_manager.run_action`.
- Logbook lines say why lights changed, and **Download diagnostics** reports only counts of rooms, scenes, plans and controls.

### Settings
- Default fade on and off, the two switch-on choices, export and import (with a preview and Undo), Restore defaults
  (with Undo) and a getting started guide.

### Requirements
- Home Assistant 2025.1 or later.
