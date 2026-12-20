# Light Manager features

Light Manager gives every room in Home Assistant a set of lighting scenes and a daily plan that changes them through
the day. It works with the lights, switches and sensors you already have. Everything is set up in its own sidebar
page, with no YAML and no automations to write.

These examples use fictional rooms. Some screenshots omit Home Assistant icons.

[Set up your first room](../README.md#try-it-in-one-room) · [Dashboard examples](DASHBOARDS.md) · [Settings and automations](REFERENCE.md)

## Rooms at a glance

The Rooms page lists your rooms with what each one is doing right now: the scene, the brightness and the plan's next
change. Tap the power button to switch a room, or the palette to pick a scene. When someone changes a light from
outside Light Manager, a small hand marks the room and you can take it back to its scene with one tap.

![Rooms list](images/rooms-phone.png)

## A room's page

Open a room to see its scenes, its brightness and today's plan as a timeline. Below that are the room's controls and
settings: favourite scenes, which lights belong to it, wall switch power and a check for automations that might fight
over the same lights.

![A room's page](images/room-phone.png)

## Scenes

Start with **Bright** for cooking, **Focus** at your desk or **Reading** for a warmer white.
Star the scenes you use most in each room. The daily plans use steady whites throughout the day.
For something different, try one of these scenes yourself or link it to a control.

| Scene | What the lights do |
| --- | --- |
| **Movie night** | White ceiling lights switch off. Colour ceiling lights stay low at 6% and lamps hold a steady warm white at 16%. Try **Relax** on pause. |
| **Listening** | The lamps fade from indigo through violet to rose. They take turns every 30 seconds, with a much slower shift overhead. |
| **Chill** | A steady 26% warm white keeps faces visible. The lamps drift through amber and peach at 54%, changing once a minute. |
| **Dinner** | A steady, warm white over the table with slightly brighter lamps. This also works in a white-only room. |
| **Party** | The lamps take turns changing colour every 1.5 seconds. Colour ceiling lights change every 4.5 seconds. Brightness stays steady. |

Listening and Party run on timers. They don’t follow the beat of the music.
If all your colour bulbs are in the ceiling, set their role to **Main** for the softer overhead settings.
Colour bulbs start as **Accent**, which suits lamps and strips.

![Scenes page](images/scenes-phone.png)

## The scene editor

The editor opens with a picture of a room in the scene, a ceiling light, lamps and a strip, all animated. Tap a part
of the picture to jump to its settings. Scenes have three parts: main lights, colour-capable main lights and accent
lights. Each part can be one colour or a set of changing colours. For white-only main lights you can keep the white setting, dim them or turn them off.

![Scene editor](images/editor-phone.png)

Colours show as large swatches you can tap to change, hold to remove or drag to reorder, with presets like Sunset,
Ocean and Fire. Choose how the colours move across the lights (along the lights, at random or all together) and how
fast, from a slow drift to fast.

Turn on **Breathe** for a slow swell in brightness on top of the colours. A slider sets how deep each breath is and
chips set its speed. The lights can breathe in sync or take turns.

**Preview in** changes real lights temporarily. Cancelling the preview restores the previous look unless
a later room command took over. **Apply to…** sends the scene to the rooms you choose. Fast changes
can trigger seizures in people with photosensitive epilepsy.

## Daily plans

A daily plan changes a room's scene at set times or relative to sunrise and sunset, such as Golden hour 30 minutes
before sunset. Several rooms can share one plan, and each plan shows its day as a coloured timeline. Lights that are
on fade to the new scene. A room that is off stays off until you turn it on.

The last two columns show what each plan requests if you switch the lights on in Auto at 2 am.

| Plan | How the day winds down | Main | Accent |
| --- | --- | ---: | ---: |
| **Everyday** | Golden hour starts half an hour before sunset and Relax an hour after it. Cosy starts at 11.30 pm and Night at 1 am. | 30% | 32% |
| **Living areas** | Bright during the day, warmer from 5.30 pm, then Relax and Cosy. Night starts at 11.30 pm. | 30% | 32% |
| **Bedroom** | Wake up starts at 35% at 6.30 am. Night starts at 9.45 pm and Night light at 10.30 pm. | 25% | 25% |
| **Kitchen** | Bright from 7 am to 7.30 pm, then a warmer 80% white for clearing up. Cosy starts at 11.30 pm. | 35% | 38% |
| **Bathroom** | Night from 10.30 pm until 5.45 am. Wake up and Morning ease into Bright at 7 am. | 30% | 32% |
| **Study** | Focus from 8 am to 6 pm, then Reading for evening work and Relax at 9.30 pm. Evening runs from 11 pm until morning. | 42% | 44% |
| **Kids' room** | Reading at 5.30 pm, Cosy at 7 pm, Night at 8 pm and Night light at 9 pm. | 25% | 25% |

For more light when preparing food or reading, choose **Bright** or **Reading** and tap **Auto** when you’re done.
To adjust just one room, change its **Night** brightness adjustment. Editing a shared scene affects every room that uses it.

Every built-in daily plan starts at 25% or higher on both main and accent lights.
You can still choose dimmer scenes or lower the level with a room adjustment or an individual light trim.
A simple on/off bulb still comes on at full brightness. Leave it out of a room where that would disturb someone.

Times follow Home Assistant’s local clock. On **Everyday**, Evening always starts at 10.30 pm.
If Golden hour or Relax would start at or after 10.30 pm, the plan skips that step for the day.
For example, with sunset at 10 pm, Golden hour starts at 9.30 pm and Evening follows at 10.30 pm.
The editor marks Relax as **Skipped today**. If you edit the plan’s periods, your times take priority.

![Daily plans](images/plans-phone.png)

## Controls

Controls connect your switches, remotes, motion and door sensors and media players to rooms without writing
automations. A button can toggle a room, cycle scenes or dim. A door sensor can turn a room on and off after a delay.
If a door sensor sticks, a maximum on-time can still turn the lights off. You can also have a door turn
the lights on when it closes. Choose sunset to sunrise, a lux limit or both to avoid lighting a bright room.

If your receiver plays both music and TV audio, pick the inputs that should start your music scene.
Set TV to take priority in shared rooms. With Auto selected for when TV stops, your music scene
returns if the music is still playing. For a brighter daytime TV scene, open the scene and set
**Daylight adjustment**. The extra brightness fades out at dusk.

Each control has a switch you can put on a dashboard. Each scene is also an entity, so your own
automations can still use them. See the [control settings](REFERENCE.md#control-settings).

## Settings

Set the default fade for switching on and off; each room can override it. Choose what happens when lights are switched
on from Home Assistant, and separately when they're switched on outside it (for example the Hue app, a remote paired straight to the lights, or a voice
assistant or other service linked to them directly):
give them the room's scene, or leave them as they come on. You can export your configuration, preview an import and undo the last replacement.
Keep a full Home Assistant backup for photos and runtime state.

## Setting up a room

A short guide walks you through each new room: tick the lights Light Manager should control, pick a daily plan (it
suggests one that suits the room), then add controls and check for conflicts.

## Make a dashboard

The dashboard maker builds a page of Light Manager cards in three steps. Pick a card style for each room and drag them
into order, choose where the cards go, then check the preview and create it. Nothing else on your dashboards changes,
and you can undo straight after.

Or add the cards as an **automatic section** ("Light Manager rooms"): it updates by itself when you add, rename or
set up rooms. You can also add it from any dashboard: Add section, then Light Manager rooms under the community
sections (Home Assistant 2026.11 or later), and change its heading, rooms, order and card styles in the section's
settings.

![Dashboard maker, rooms and cards](images/gen1-phone.png)

![Dashboard maker, check and create](images/gen3-phone.png)

## Dashboard cards

Light Manager adds six cards to the dashboard card picker:

- a room button;
- a room button you drag to dim;
- a bulb toggle tile;
- a compact toggle showing the room icon;
- scene buttons;
- full controls with favourite scenes and a brightness bar.

Cards update as soon as a light changes, and they follow your light or dark theme.

![Dashboard cards on a phone](images/cards-phone.png)

Tap a room card’s plus button for its pop-up, with brightness, warmth and the room's favourite scenes. **Auto** hands
the room back to its daily plan or default scene.
