# Light Manager features

[Set up your first room](../README.md#try-it-in-one-room) · [Scenes](#scenes) · [Daily plans](#daily-plans) · [Controls](#controls) · [Make a dashboard](#make-a-dashboard) · [Settings and automations](REFERENCE.md)

A **scene** sets the brightness and colour of the lights. A **daily plan** chooses a scene based on the time of day. A **control** tells Light Manager what to do when you press a button, walk into a room or start watching TV.

## Setting up a room

In **Rooms**, choose **Set up** beside a Home Assistant area. Tick the lights you want to manage, then pick a daily plan or a single **Default scene**. You can skip controls and add them later.

Choose **Main** for general lighting and **Accent** for lamps or strips you want to stand out. Colour bulbs start as accents. If your colour bulbs are in the ceiling, change their role to **Main** to use the overhead settings.

The screenshots use example rooms. Some Home Assistant icons are hidden.

## Rooms at a glance

Check which scene is active, dim the room or see when the plan changes next. A hand icon means a light has been adjusted outside Light Manager. Choose **Take back** when you want the room’s scene to control it again.

## A room's page

Open the room for its timeline, favourite scenes and linked controls. Under **Possible conflicts**, check whether another automation uses the same lights or switches.

<p align="center">
  <a href="images/rooms-phone.png"><img src="images/rooms-phone.png" width="244" alt="Rooms list with the lounge on and the living area off"></a>
  &ensp;
  <a href="images/room-phone.png"><img src="images/room-phone.png" width="220" alt="Lounge timeline, controls and light roles"></a>
</p>

## Scenes

Start with **Bright** for cooking, **Focus** at your desk or **Reading** for a warmer white. You can use one scene in several rooms. Editing it changes it everywhere, but each room keeps its own favourites.

Open **All scenes…** in a room to star scenes for its cards. Drag to reorder them. Under **From Hue and Home Assistant**, you can also star scenes you already have. Check which lights they control, as an existing scene may include another room.

For something different, try these scenes yourself or link them to a control. The settings below assume ceiling lights are **Main** and lamps are **Accent**, before any room adjustments or light trims.

| Scene | What the lights do |
| --- | --- |
| **Movie night** | White ceiling lights switch off. Colour ceiling lights stay low at 6% and lamps hold a steady warm white at 16%. Try **Relax** on pause. |
| **Listening** | The lamps fade from indigo through violet to rose. They take turns every 30 seconds, with a much slower shift overhead. |
| **Chill** | A steady 26% warm white keeps faces visible. The lamps drift through amber and peach at 54%, changing once a minute. |
| **Dinner** | A steady, warm white over the table with slightly brighter lamps. This also works in a white-only room. |
| **Party** | The lamps take turns changing colour every 1.5 seconds. Colour ceiling lights change every 4.5 seconds. Brightness stays steady. |

**Listening** and **Party** change colour on a timer. They don’t follow the beat of the music.

## The scene editor

Tap a light in the room illustration to edit its settings. Start with one colour or choose different settings for main lights, colour-capable main lights and accents. You can dim white-only main lights or switch them off while a colour scene runs.

- Pick a palette such as **Sunset**, **Ocean** or **Fire**. Tap a swatch to change it, hold to remove it or drag to reorder it.
- Choose how quickly colours change and whether the lights change together, in sequence or at random.
- Try **Breathe** for a gradual rise and fall in brightness, or **Flicker** for a candle effect.

> **Preview in** changes real lights. Fast changes can trigger seizures in people with photosensitive epilepsy. Choose a steady scene if that’s a concern.

Cancel a preview to restore the previous settings. A newer room command takes priority. Use **Apply to…** to send the scene to the rooms you choose.

<p align="center">
  <a href="images/scenes-phone.png"><img src="images/scenes-phone.png" width="244" alt="Scene library with warm whites and changing colours"></a>
  &ensp;
  <a href="images/readme/editor.png"><img src="images/readme/editor.png" width="252" alt="Editing the Listening scene with violet accent lights"></a>
</p>

[View the full scene editor](images/editor-phone.png)

## Daily plans

In **Auto**, lights that are on can fade to the next scene. Lights that are off stay off until you switch them on. Pick a scene yourself at any time, then tap **Auto** to return to the plan or default scene.

Set changes by the clock or relative to sunrise, sunset, dawn or dusk. Several rooms can share one plan. The timeline shows today’s changes in Home Assistant’s local time.

All seven built-in plans use steady whites. The last two columns show the brightness each plan requests at **2 am**, before any adjustments.

| Plan | How the day winds down | Main | Accent |
| --- | --- | ---: | ---: |
| **Everyday** | Golden hour 30 minutes before sunset, Relax an hour after, Evening at 10.30 pm, Cosy at 11.30 pm and Night at 1 am. | 30% | 32% |
| **Living areas** | Bright during the day, warmer from 5.30 pm, then Relax and Cosy. Night starts at 11.30 pm. | 30% | 32% |
| **Bedroom** | Wake up starts at 35% at 6.30 am. Night starts at 9.45 pm and Night light at 10.30 pm. | 25% | 25% |
| **Kitchen** | Bright from 7 am to 7.30 pm, then a warmer 80% white for clearing up. Cosy starts at 11.30 pm. | 35% | 38% |
| **Bathroom** | Night from 10.30 pm until 5.45 am. Wake up and Morning ease into Bright at 7 am. | 30% | 32% |
| **Study** | Focus from 8 am to 6 pm, then Reading for evening work and Relax at 9.30 pm. Evening runs from 11 pm until morning. | 42% | 44% |
| **Kids' room** | Reading at 5.30 pm, Cosy at 7 pm, Night at 8 pm and Night light at 9 pm. | 25% | 25% |

For more light when preparing food or reading, choose **Bright** or **Reading** and tap **Auto** when you’re done.
To adjust just one room, change its **Night** brightness adjustment. Editing a shared scene affects every room that uses it.

Every step in the built-in plans uses at least 25% brightness for both main and accent lights.
You can still choose dimmer scenes or lower the level with a room adjustment or an individual light trim.
A simple on/off bulb still comes on at full brightness. Leave it out of a room where that would disturb someone.

**Why does Everyday sometimes skip Relax?** Evening always starts at 10.30 pm in the built-in plan.
If Golden hour or Relax would start at or after 10.30 pm, the plan skips that step for the day.
For example, with sunset at 10 pm, Golden hour starts at 9.30 pm and Evening follows at 10.30 pm.
The editor marks Relax as **Skipped today**. If you edit the plan’s periods, your times take priority.

<p align="center">
  <a href="images/plans-phone.png"><img src="images/plans-phone.png" width="238" alt="Everyday and Study plans with their timelines"></a>
  &ensp;
  <a href="images/readme/daily.png"><img src="images/readme/daily.png" width="270" alt="Editing the Everyday plan with two changes tied to sunset"></a>
</p>

## Controls

Open **Controls → Add control** to connect a device to a room. You don’t need to write an automation.

| Device | Example |
| --- | --- |
| Wall switch or remote | Use one button to toggle the room and another to cycle through scenes. |
| Motion sensor | Turn on the hall lights after sunset, then turn them off two minutes after the last movement. |
| Door sensor | Turn the light on when a door opens or closes. Set a maximum on-time in case the sensor sticks. |
| TV | Choose **Movie night** for play, **Relax** for pause and **Auto** when playback stops. Use **Daylight adjustment** in the scene editor to brighten the room during the day. |
| Music player | Choose **Listening** for music. If the receiver also plays TV audio, select the music inputs so TV doesn’t trigger the same scene. |

Each control has a dashboard switch. Turning that switch off cancels its timers and leaves the lights as they are. [See priorities, delays and sensor settings](REFERENCE.md#control-settings).

## Settings

Choose default fades and override them by room. You can also set separate [switch-on rules](REFERENCE.md#lights-switched-on-elsewhere) for Home Assistant and for devices such as a remote paired directly to the bulbs.

Use **Settings → Backup** to export settings or preview an import. Make a full Home Assistant backup to include photos and runtime state.

## Make a dashboard

Open **Rooms → Make a dashboard**, choose the cards you want and drag the rooms into order. Add a new dashboard or a tab on an existing one. Check the preview before creating it. You can undo the change straight away.

<p align="center">
  <a href="images/gen1-phone.png"><img src="images/gen1-phone.png" width="232" alt="Choosing and ordering room cards"></a>
  &ensp;
  <a href="images/gen3-phone.png"><img src="images/gen3-phone.png" width="232" alt="Preview of a dashboard before creating it"></a>
</p>

Want new rooms to appear automatically? See [automatic sections](DASHBOARDS.md#automatic-sections).

## Dashboard cards

Choose a small toggle for a hallway, a brightness slider for the kitchen or full controls for the lounge. Tap **+** on a room button or hold a small toggle to open the room’s controls.

[Compare all six cards](DASHBOARDS.md#light-manager-cards) or [view the full dashboard example](images/cards-phone.png).

<p align="center">
  <a href="images/readme/cards.png"><img src="images/readme/cards.png" width="330" alt="Favourite scenes and brightness controls for three rooms"></a>
</p>
