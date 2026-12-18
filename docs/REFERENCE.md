# Settings and automations

[Back to Light Manager](../README.md) · [Dashboards and cards](DASHBOARDS.md)

[Rooms and lights](#rooms-and-lights) · [Scenes and brightness](#scenes-and-brightness) ·
[Plans and controls](#plans-and-controls) · [Panel](#panel) · [Switch-on behaviour](#lights-switched-on-elsewhere) ·
[Automation actions](#automation-actions) · [Common questions](#common-questions)

## Rooms and lights

- **Rooms**: synced from HA areas automatically (new areas/lights appear on their own). Rooms start unmanaged; enable the ones Light Manager should control. All area lights are included by default and can be excluded individually. Custom rooms are also possible.
- **Light groups** — Light Manager can target a Hue, ZHA or Home Assistant group when every member is receiving the same command on one network. Partial selections and different settings, including brightness differences from trims, stay separate. A starred Hue zone must still fit entirely within the room when recalled.
- **Relays**: detachable-relay wall switches are detected; Light Manager can turn the relay on before turning the bulbs on, keep it always on, and keep detached mode enabled.
- **Hands-off detection**: lights changed by another automation or by hand are left alone (no schedule/motion/media changes) until they're turned off or you press "Take back".
  A plain turn-on from elsewhere (dashboard toggle, an automation or script calling `light.turn_on`/`toggle` with no brightness or colour) is *not* an outside change: the light stays on Auto and gets the room's current scene. Only calls that set brightness, colour, effect or apply a scene count. For changes made outside Home Assistant (Hue app, remotes bound to bulbs), a light that comes back looking as it did when it went off counts as a plain turn-on.
- **Main and accent lights**: each light in a room is *main* (ceiling, general) or *accent* (lamps, strips, colour — the default for colour-capable lights). A scene can give accent lights their own white, colour or dynamic look (for example, Listening uses 6% warm white on plain main lights and 34% indigo to rose on accents). Without an accent part, accent lights follow the main settings.

## Scenes and brightness

- **Changing colours**: palettes that move along the lights, pick at random or change all together, at a chosen speed; any part can also **Breathe** (dim to a depth and back), in sync or taking turns across the lights (white-only lights get a fallback white).
- **Flicker** (instead of Breathe): each light picks its own level in a range at irregular moments, Slow, Medium or Fast, for candle and fire looks; a changing palette's next colour goes in the same command. Bulbs whose effect list has a candle or fire effect use their own effect instead.
- **Scenes**: reusable looks (brightness + colour temperature or colour) that can be linked to many rooms.
- **Brightness slider** — Moving the slider while a room is off starts its Light Manager scene at the selected level. Each light keeps its brightness trim. The room’s day or night adjustment resumes with the next scene.
- **Day and night brightness adjustment**: each room has a Day and a Night adjustment, from -50 to +50 (default 0), added to every scene's brightness and kept between 1% and 100% (a scene at 25% with +10 gives 35%; a scene at 3% with -10 stays on at 1%). Rooms upgraded from the earlier multipliers get round((m - 100) / 2). Lights blend between the two through dusk and dawn (civil twilight, so about 25 minutes at mid latitudes and longer in a northern summer), following the sun at your home's location; static scenes are moved along once a minute with a long fade, and changing or breathing scenes pick it up on their next step. Each light also has a brightness trim (25-150%) to balance bulbs.
- **Colour main lights**: a scene can also give main lights that can do colour their own look (`main_colour`); white-only main lights keep the scene's white.
- **White-only bulbs in colour scenes**: Same as the main lights, Dim (their own level, so the colour lights lead; only in scenes without colour main lights, where the main brightness already only reaches white-only bulbs) or Off (switched off while the scene is on; the next scene brings them back).

The **27 built-in scenes** are grouped by use. Rooms with white lights alone can use the everyday whites and Dinner.

| Group | Scenes |
| --- | --- |
| Everyday | Wake up, Morning, Bright, Focus, Reading, Golden hour, Relax, Evening, Cosy, Night, Night light |
| Unwind | Chill, Listening, Spa, Romantic, Bedtime |
| Entertainment | Movie night, Gaming, Dinner, Party |
| Nature | Sunrise, Sunset glow, Ocean, Aurora, Fireplace |
| Seasonal | Festive, Halloween |

Only Fireplace uses Flicker by default. Movie night, Aurora and Fireplace switch white-only main lights off.
For colour parts that specify a fallback white, tunable lamps use that white within their supported range.

- **Hue and HA scene colours**: tiles, card buttons and the Auto button show a starred Hue or Home Assistant scene's colours. Home Assistant scenes give them from their own settings; Hue doesn't share a scene's colours with Home Assistant, so Light Manager reads the room's lights a few seconds after the scene is shown (from Light Manager, the Hue app or anywhere else) and keeps the latest look per room. Until then the tile says "Colours show after it's used once".

## Plans and controls

- **Daily plan or default scene**: a room runs a daily plan, or instead one default scene (a Light Manager, Hue or Home Assistant scene; Hue smart scenes are listed first, as Hue changes them through the day). *Auto* everywhere (cards, pop-up, the select entity, switches, motion sensors, "Back to Auto" after media stops, taking a room back) means what the plan or default scene says now. A Hue or HA default is starred in the room automatically; the room's brightness adjustment doesn't apply to it. The select option is still `Auto` and the service action is still `auto`.
- The [seven plans](FEATURES.md#daily-plans) use steady whites. The setup guide suggests a plan by room name and keeps an existing choice.
- A new room gets its plan scenes as favourites. Extras depend on the plan and available bulbs. For example, a colour Bedroom adds Listening and Bedtime, a colour Bathroom adds Spa and a Kitchen adds Dinner. Party is available separately.
- Upgrades refresh unedited defaults. An assigned **Kitchen & bathroom** plan keeps its rooms and periods. To use the separate plans, open each room and choose **Change** beside its daily plan. A missing scene can prevent an automatic plan update.
- **Settings → Restore defaults** resets built-in scenes, plans and room favourites. It keeps your rooms, assignments and custom presets. You can undo the reset.
- **Schedules**: time-of-day periods (fixed time, or sunrise/sunset/dawn/dusk ± offset) that set each room's scene. A room's lights that are already on can fade along to the new scene.
- **Controls** (switches & sensors): link TV/media players (playing/paused/idle/off → scene, Auto or off), and any HA device trigger (Hue, ZHA, Zigbee2MQTT, Z-Wave remotes…), event entities, entity state changes, motion sensors or raw triggers to rooms with preset actions: toggle, on, off, set scene, cycle scenes, brighter/dimmer, Auto. Every scene picker also lists the Hue and Home Assistant scenes starred in the control's room (for a control across several rooms, those starred in all of them; Hue smart scenes first). If one is later unstarred, the Rooms page shows a Fix hint; a room that can't show it is left as it is (On uses the room's own scene instead).
- Each room gets a `select.<room>_scene` entity (Auto + scenes) for dashboards and voice.
- Logbook entries explain why lights changed ("Lounge: Relax (plan: Everyday)", "Study light changed outside Light Manager"), and **Download diagnostics** reports only collection counts. [Read the privacy guidance](../SECURITY.md) before sharing information.

### Control settings

**TV and music.** In Controls, choose TV or music for each player. Set the playing action to a scene.
For a receiver, enter the exact input names separated by commas, for example `Radio, Bluetooth`.
Leaving the field empty allows any input. Names ignore case. A missing input cannot match a filter.
Switching inputs during playback updates the scene even when playback continues.

In shared rooms TV takes priority over music. Choose Auto for idle and off to resume eligible music,
or return to the room's plan if nothing else is playing. A manual scene or brightness change takes
priority. Do nothing leaves the current scene alone. Turn off explicitly turns the lights off.
Existing controls keep their immediate response and share the lower priority until you choose TV.

New controls wait one second on pause and three seconds on idle or off. Playing starts immediately.
Change each delay under **Wait for a steady player state**. A new state cancels a pending action.
The separate **Back to Auto** timer starts once a non-playing state is stable. A disconnected player
has an unknown state. An optional power sensor reading off can confirm shutdown if the player is
idle or unavailable. A player reporting on counts as idle. Power alone cannot establish playback.

**Motion and doors.** Choose sunset to sunrise, a lux limit or both. A configured lux sensor must
report a value below the limit. Start conditions never block shutoff, even across sunrise.
For a door that reports open as on, enable **Turn on when a door closes** to reverse the behaviour.
With several sensors, all must clear before the clear delay begins. Maximum on-time runs independently
from the first successful start. Leave it empty to disable it. A manual scene or brightness change
cancels sensor ownership. An individually adjusted lamp is left alone. For external scenes,
automatic shutoff needs identifiable members. Check membership before relying on this feature.

**Scene brightness.** In Scenes, open a Light Manager scene and set **Daylight adjustment**.
For example, +30 takes a 25% scene to 55% during the day before room adjustments and trims.
The extra points fade to zero through civil twilight. An absolute slider level bypasses both adjustments.

## Panel
- **Rooms**: hints for things that need attention, room cards with a one-tap *Auto* and favourite scenes, and a room page with what's on now and next, scenes, the daily plan, linked switches & sensors (with suggestions found in the area) and lights.
- **Favourite scenes**: stars on the Scenes page make a scene a favourite in all rooms (or the rooms you pick). Stars in a room's scene list are just for that room; drag to set the order on cards. There's no limit; cards scroll or page through them. A room with no favourites shows suggestions.
- **Hue and Home Assistant scenes**: a room's scene list also offers the room's Hue scenes (including smart scenes) and HA scenes, under "From Hue and Home Assistant". Starring one adds it to that room only; then it works from the room, its cards, its scene selector and `light_manager.run_action` (`action: external_scene`, `scene_entity: scene.x`).
- **Set up** a room in about a minute: confirm lights → pick a daily plan (the *Everyday* starter or an existing one) or a default scene → tick the switches and sensors found in its area.
- **Press-to-detect** when linking a button: press it and Light Manager picks the device (and press, where it can tell).
- **Possible conflicts**: the room page (and the setup guide) lists automations, scripts, scenes and Adaptive Lighting switches that switch the room's lights or use its switches, with Open and Disable/Enable. When a light is taken over, the card names the automation or script that did it.
- **Live preview** lets one panel at a time try a scene on the room's lights. Cancel or disconnect restores the room. Turning the room off or choosing another scene ends the preview and keeps your new choice. Stop previewing a room before including it in Apply to rooms. Undo applies only to the latest bulk change.
- **Fast-change note** in the scene editor: colours changing every 3 s or less, a Breathe of 6 s or less, or Flicker send a lot of commands, so lights may lag. When the lights concerned are Hue lights, it also suggests a Hue dynamic scene (which runs on the bridge) and links to the room's Hue scenes.
- **Settings → Network health**: how each light network (each Hue bridge, the Zigbee coordinator, MQTT) keeps up with Light Manager's commands. Changing scenes are slowed only while a network is busy, and the scenes sending the most are noted on their tiles and in the scene editor, which also estimates a scene's commands a second and suggests lighter settings.
- **Settings → Backup** — Export your configuration or select a file to preview it. Compare the room, scene, plan and control counts and review any items that would be skipped. **Skip and replace** imports only the valid entries. Missing sections and sections containing only invalid entries block replacement. Each import or restore of defaults replaces the previous Undo copy, so export first if you want to keep an older setup.

## Lights switched on elsewhere
When a light in a room is switched on by something other than Light Manager, Light Manager gives it the room's current scene by default. Settings › General has two choices:

- **Switched on from Home Assistant**: dashboards, automations, scripts and voice assistants connected to Home Assistant.
- **Switched on outside Home Assistant**: when lights are turned on from outside Home Assistant, for example the Hue app, a remote paired straight to the lights, or a voice assistant or other service linked to them directly.

Each can be **Give them the room's scene** or **Leave them as they come on**. A light that is left is shown as changed outside Light Manager until it goes off or is taken back, and the room's logbook says why. A Hue app scene is always left alone, and a light coming back after a power cut always gets the room's scene.

## Automation actions
Choose one example for your automation and replace the example room, area or light with your own. Use the scene name shown in Light Manager.

```yaml
# Film starts: Movie night until handed back
- action: light_manager.apply_scene
  target: { area_id: lounge }
  data: { scene: Movie night, hold: until_released, transition: 3 }
```

```yaml
# Film stops: hand the room back to its plan
- action: light_manager.resume
  target: { area_id: lounge }
```

```yaml
# Doorbell flashed a lamp: hand just that light back
- action: light_manager.resume
  target: { entity_id: light.lounge_lamp }
```

```yaml
# Bedtime, only if lights are already on, until the next plan change
- action: light_manager.apply_scene
  data: { room: Bedroom, scene: Night, hold: until_next_period, only_if_on: true }
```

`hold`: `until_off` (default), `until_next_period`, `duration` (with `duration:`), `until_released`. `light_manager.run_action` (toggle/on/off/scene/cycle/dim_up/dim_down/brightness with `level:`/auto) accepts the same targets and scene names.

Settings and runtime state are stored separately. See [where state lives](ARCHITECTURE.md#where-state-lives) for backup and storage details.

## Common questions

**Why did the plan skip a light?** A light changed outside Light Manager can stay under manual
control. Check the room status and use **Take back** when you want the plan to control it again.

**Why did a group receive individual commands?** Group membership must be known and each member
must have the same final settings in the same network batch. Check exclusions, brightness trims
and colour capabilities.

**Does a configuration export include my photos?** It includes rooms, scenes, plans, controls
and settings. Use a full Home Assistant backup for photos and runtime state. Treat exports as private.
