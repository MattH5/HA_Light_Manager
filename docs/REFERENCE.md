# Settings and automations

[Back to Light Manager](../README.md) · [Dashboards and cards](DASHBOARDS.md)

[Rooms and lights](#rooms-and-lights) · [Scenes and brightness](#scenes-and-brightness) ·
[Plans and controls](#plans-and-controls) · [TV, music and sensors](#control-settings) · [Panel](#panel) · [Switch-on behaviour](#lights-switched-on-elsewhere) ·
[Automation actions](#automation-actions) · [Common questions](#common-questions)

## Rooms and lights

Light Manager discovers Home Assistant areas and lights automatically. Each room starts unmanaged. Open **Rooms** to set one up, exclude individual lights or create a custom room.

- **Main and Accent** — Choose **Main** for general lighting and **Accent** for lamps and strips. Colour lights start as accents. If the scene has no separate accent settings, accents follow the main settings.
- **Light groups** — Light Manager can use a Hue, ZHA or Home Assistant group when every member gets the same final command on the same network. Missing members, different brightness trims that change the result, or different colour settings can mean separate commands. A starred Hue zone must still fit entirely within the room when recalled.
- **Wall switch power** — With compatible detachable relays, Light Manager can restore power before turning on the bulbs, keep the relay on or keep detached mode enabled.
- **Manual changes** — Lights adjusted by hand or by another automation can be left out of plan, motion and media changes until they switch off or you choose **Take back**. [Plain switch-on commands have separate settings](#lights-switched-on-elsewhere).

## Scenes and brightness

Edit a scene once to change it in every room that uses it. To change a single room or balance one bright lamp, use the adjustments below instead.

### Which brightness setting should I use?

| What you want | What to change |
| --- | --- |
| Change the scene everywhere | Set the brightness of its main and accent lights in the scene editor. |
| Brighten one scene during the day | Set **Daylight adjustment** on the scene. The extra brightness fades out at dusk. |
| Brighten or dim every Light Manager scene in one room | Set the room’s **Day** and **Night** adjustments. Each adds or subtracts up to 50 percentage points. The default is zero. |
| Balance one bulb | Set its **brightness trim** between 25% and 150%. At 100% the level stays the same. |
| Adjust the room for now | Use the brightness slider. If the room is off, moving the slider turns it on. The selected level bypasses the room and daylight adjustments but keeps individual trims. The next scene uses the adjustments again. |

For example, a steady 40% scene with a room adjustment of +10 becomes 50%. A bulb trimmed to 80% then runs at 40%. Light Manager keeps the final level between 1% and 100% for dimmable lights. Switching a light off is a separate action.

Day and night settings blend through civil twilight based on the sun at your location. Static scenes adjust once a minute during the transition. Changing scenes pick up the new level on their next step.

### Colour and movement

- **Main lights** can have a separate colour setting for colour-capable bulbs. For example, **Listening** uses 6% warm white on plain main lights, 12% on colour main lights and 34% on accents.
- **White-only main lights** can follow the main setting, dim to their own level or switch off for the scene. When colour main lights have separate settings, use the main brightness for the white bulbs.
- **Changing colours** can move along the lights, appear at random or change together. Choose a speed. **Breathe** varies the brightness in sync or in turns.
- **Flicker** varies each light’s brightness at irregular intervals instead of using **Breathe**. Choose Slow, Medium or Fast. A compatible bulb can use its own candle or fire effect.

### Built-in scenes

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

### Hue and Home Assistant scene colours

Home Assistant scenes can supply colours from their saved settings. Hue doesn’t share those colours directly. Light Manager reads the lights a few seconds after the scene runs and remembers the latest colours for each room. Until then the tile says **Colours show after it’s used once**.

## Plans and controls

**Auto** follows the room’s daily plan or its single default scene. You can use a Light Manager scene, a Hue scene or a Home Assistant scene as the default. Hue smart scenes appear first because Hue changes them through the day.

Choosing a Hue or Home Assistant default automatically stars it in that room. The room’s brightness adjustment doesn’t apply to these external scenes. Review all their targets, including lights outside the room.

- The [seven plans](FEATURES.md#daily-plans) use steady whites. The setup guide suggests a plan by room name and keeps an existing choice.
- A new room gets its plan scenes as favourites. Extras depend on the plan and available bulbs. For example, a colour Bedroom adds Listening and Bedtime, a colour Bathroom adds Spa and a Kitchen adds Dinner. Party is available separately.
- Upgrades refresh unedited defaults. An assigned **Kitchen & bathroom** plan keeps its rooms and periods. To use the separate plans, open each room and choose **Change** beside its daily plan. A missing scene can prevent an automatic plan update.
- **Settings → Restore defaults** resets built-in scenes, plans and room favourites. It keeps your rooms, assignments and custom presets. You can undo the reset.
- Each period can start at a fixed time or at sunrise, sunset, dawn or dusk with an optional offset. See [Everyday on late summer evenings](FEATURES.md#daily-plans) for how skipped steps appear.
- Each room has a `select.<room>_scene` entity for dashboards and voice. See [dashboard examples](DASHBOARDS.md#other-cards).
- The logbook can explain why lights changed. **Download diagnostics** reports collection counts only. [Read the privacy guidance](../SECURITY.md) before sharing anything.

### Switches and remotes

A button can toggle a room, switch it on or off, set or cycle scenes, adjust brightness or return to **Auto**. You can use device triggers, event entities, entity state changes and raw triggers. When linking a button, press it so Light Manager can identify the device and, where supported, the button press.

A control can use an external scene starred in every room it controls. If you later remove a star, look for **Fix** in **Rooms**. A room that can no longer use the scene stays as it is for a scene action. An **On** action uses the room’s own scene instead.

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

| Where to look | What you can do |
| --- | --- |
| **Rooms** | Check the current scene, upcoming changes and device warnings. Choose **Set up** to select lights, a plan or default scene and optional controls. |
| **Rooms → All scenes…** | Star favourites for this room and drag to reorder them. Scroll to **From Hue and Home Assistant** to add external scenes. Rooms without favourites show suggestions. |
| **Scenes** | Star a scene for all rooms or selected rooms. Open the editor to change the shared scene. |
| **Possible conflicts** | Check for automations, scripts, scenes and Adaptive Lighting switches that use the same lights or switches. Review what else an automation does before disabling it. |
| **Settings → Network health** | Check which bridge or network is busy and which scenes send the most commands. Light Manager can slow changing scenes while a network is busy. |
| **Settings → Backup** | Export settings or preview a replacement. Check the room, scene, plan and control counts before confirming. |

**Preview changes real lights.** Fast changes can trigger seizures in people with photosensitive epilepsy. Only one panel can preview a room at a time. Cancel or disconnect to restore the previous look. Turning the room off or picking another scene ends the preview and keeps that choice. Stop previewing before using **Apply to…**. Undo covers only the latest bulk change.

**If colours lag**, try a slower effect. The editor flags colour changes every three seconds or faster, Breathe cycles of six seconds or less and Flicker. For Hue bulbs, a Hue dynamic scene can run on the bridge.

**Before importing**, export your current settings. **Skip and replace** imports valid entries only. Missing sections or sections containing only invalid entries block replacement. An import or restore of defaults replaces the previous Undo copy. Use a full Home Assistant backup to keep photos and runtime state.

## Lights switched on elsewhere
By default, a plain switch-on or toggle uses the room’s current scene. A command that also sets brightness, colour, an effect or a scene can count as a manual change. When a device switches on outside Home Assistant, Light Manager compares its settings with those it had when it switched off.

In **Settings → General**, choose the behaviour for each source separately.

- **Switched on from Home Assistant**: dashboards, automations, scripts and voice assistants connected to Home Assistant.
- **Switched on outside Home Assistant**: when lights are turned on from outside Home Assistant, for example the Hue app, a remote paired straight to the lights, or a voice assistant or other service linked to them directly.

Each can be **Give them the room's scene** or **Leave them as they come on**. A light that is left is shown as changed outside Light Manager until it goes off or is taken back, and the room's logbook says why. Light Manager treats a recognised Hue scene recall as an outside change. It treats a bulb returning from unavailable as a power return and can reapply the room’s scene.

## Automation actions

> **Check the target before running an action.** For `apply_scene` and `run_action`, a light identifies its room. The command can affect every managed light in every enabled room containing that bulb. To hand back just one light, use `resume` with only its light entity as the target.

| Action | When to use it |
| --- | --- |
| `light_manager.apply_scene` | Set a Light Manager scene and choose how long to hold it. |
| `light_manager.resume` | Release a room’s held scene and outside changes, or return specific lights to management. Set `apply: false` to clear the override without sending an immediate light command. |
| `light_manager.run_action` | Use the same room commands as controls and dashboards, including brightness, Auto and starred external scenes. |

These YAML snippets are entries in a Home Assistant automation’s `actions` list. Replace the example names and IDs with your own. Use a room name under `data.room` or an area ID under `target.area_id`.

### Hold a scene and return to Auto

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

The `only_if_on` check applies to the **room**. It skips an entirely dark room. If one light is on, the scene can turn on other lights in the room.

| `hold` value | When the hold ends |
| --- | --- |
| `until_off` | When the room switches off. This is the default. |
| `until_next_period` | At the next period of the room’s plan, or when the room switches off. |
| `duration` | After the requested interval, or when the room switches off. Include `duration` as shown below. |
| `until_released` | When explicitly released or replaced. This hold survives switching the room off. |

```yaml
# Use Reading for 20 minutes
- action: light_manager.apply_scene
  data:
    room: Study
    scene: Reading
    hold: duration
    duration:
      minutes: 20
```

### Run a room command

```yaml
# Set the room to 60% and keep each light’s trim
- action: light_manager.run_action
  data:
    room: Lounge
    action: brightness
    level: 60
```

```yaml
# Star this external scene in the lounge first
- action: light_manager.run_action
  data:
    room: Lounge
    action: external_scene
    scene_entity: scene.lounge_evening
```

Other `action` values are `toggle`, `"on"`, `"off"`, `scene`, `cycle`, `dim_up`, `dim_down` and `auto`. Quote `"on"` and `"off"` so YAML treats them as text. Use `action: scene` with the scene name in `scene`. For `dim_up` or `dim_down`, `step` sets the relative change. For `brightness`, `level` sets the absolute percentage from 1 to 100.

Settings and runtime state are stored separately. See [where state lives](ARCHITECTURE.md#where-state-lives) for backup and storage details.

## Common questions

**Why can’t I find a colour scene?** Check that the room includes a colour-capable light. For an all-white room, try **Reading**, **Dinner** or one of the other steady white scenes.

**Why didn’t the lights come on when the plan changed?** A plan sets the scene for lights that are already on. To switch a room on, use a control or an automation.

**Why did the plan skip a light?** A light changed outside Light Manager can stay under manual
control. Check the room status and use **Take back** when you want the plan to control it again.

**Why did a group receive individual commands?** Group membership must be known and each member
must have the same final settings in the same network batch. Check exclusions, brightness trims
and colour capabilities.

**Does a configuration export include my photos?** It includes rooms, scenes, plans, controls
and settings. Use a full Home Assistant backup for photos and runtime state. Treat exports as private.
