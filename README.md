# Light Manager for Home Assistant

Pick a scene for a room, or let the lights follow a daily plan. Light Manager runs in Home Assistant and works with the lights you already have there.

<p align="center">
  <a href="docs/images/readme/scenes-and-plans.png"><img src="docs/images/readme/scenes-and-plans.png" width="560" alt="Lounge scenes in dark mode beside the Everyday lighting plan in light mode"></a>
</p>

**1.1.0 beta** · [Install](docs/INSTALL.md) · [Try it in one room](#try-it-in-one-room) · [Release notes](docs/RELEASE_NOTES.md) · [Give feedback](docs/RELEASE_NOTES.md#beta-feedback)

- 🌅 [Seven daily plans that follow the clock and the sun](#automatic-daily-scenes)
- ⭐ [27 scenes to try and favourite by room](#favourite-scenes)
- 🎨 [Scene editor and colour effects](#scene-editor)
- 🎛️ [Switches, remotes and sensors](#switches-and-sensors)
- 📺 [TV and music controls](#tv-and-music)
- 💡 [Hue and Home Assistant scenes](#hue-and-home-assistant-scenes)
- 🔍 [Existing automations](#existing-automations)
- 📱 [Dashboard cards](#light-manager-cards)

## Try it in one room

Back up Home Assistant, then [install the beta](docs/INSTALL.md) on version 2025.1 or later. Choose a room that already has lights assigned to it.

1. Open **Light Manager** in the Home Assistant sidebar. In **Rooms**, find a room under **Your areas** and tap **Set up**.
2. Tick the lights you want to use and choose the suggested plan or pick another one.
3. You can skip switches and sensors for now. Check whether any other automations control those lights, then tap **Done**.
4. Switch the lights on. Tap **All scenes…** and try a few. Star the ones you’d like to keep handy.

**Auto** follows your plan. Pick another scene at any time, then tap **Auto** to go back. If you prefer the same scene every time, choose **Default scene** during setup.

> **Previewing a scene changes the lights in the room.** Rapid changes in brightness or colour can trigger seizures in people with photosensitive epilepsy. Choose a steady scene if that’s a concern.

## Favourite scenes

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/favourites.png"><img src="docs/images/readme/favourites.png" width="225" alt="Lounge favourites with Reading, Golden hour, Relax, Night, Movie night and Aurora"></a>
</td>
<td valign="middle">

Star a scene to keep it handy in one room or across the house.

You can use the same **Reading** scene in the lounge and bedroom without setting it up twice.

</td>
</tr>
</table>

## Automatic daily scenes

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/daily.png"><img src="docs/images/readme/daily.png" width="225" alt="Everyday plan with Golden hour set for 30 minutes before sunset and Relax an hour after sunset"></a>
</td>
<td valign="middle">

A [daily plan](docs/FEATURES.md#daily-plans) changes lights that are already on. If they’re off, the next time you switch them on you get the scene for that time of day.

The **Study** plan keeps your desk bright during work hours. The **Bathroom** plan switches to a low, warm white overnight.

</td>
</tr>
</table>

## Scene editor

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/editor.png"><img src="docs/images/readme/editor.png" width="225" alt="Listening in the scene editor with soft violet lighting"></a>
</td>
<td valign="middle">

Set the ceiling lights and lamps separately. Use **Daylight adjustment** to brighten just this scene during the day.

Try **Listening** for a slow change from indigo to rose, or **Party** for faster colours.

</td>
</tr>
</table>

## Switches and sensors

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/switches.png"><img src="docs/images/readme/switches.png" width="225" alt="Controls for a lounge switch, TV and hall motion sensor"></a>
</td>
<td valign="middle">

Have the hall light come on after sunset and turn off two minutes after the last movement. Set a time limit in case the sensor sticks.

Each control has its own switch you can add to a dashboard.

</td>
</tr>
</table>

## TV and music

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/media.png"><img src="docs/images/readme/media.png" width="225" alt="TV priority, input filter, playback scenes and Auto on stop"></a>
</td>
<td valign="middle">

Choose **Movie night** for play and **Relax** for pause. Pick the inputs that count as music so TV audio doesn’t trigger the music scene.

When the TV stops, **Auto** can bring back the music scene if you’re still listening.

</td>
</tr>
</table>

## Hue and Home Assistant scenes

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/external.png"><img src="docs/images/readme/external.png" width="225" alt="Hue and Home Assistant scenes available to star in the lounge"></a>
</td>
<td valign="middle">

Open **All scenes…** in a room and scroll to **From Hue and Home Assistant**.

Star an existing scene to use it in that room, on its cards or in automations.

</td>
</tr>
</table>

## Existing automations

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/room.png"><img src="docs/images/readme/room.png" width="225" alt="Lounge lights with a Take back button for a light changed by another automation"></a>
</td>
<td valign="middle">

Check **Possible conflicts** for automations or Adaptive Lighting settings that use the same lights.

If another automation takes over a light, tap **Take back** to restore the room’s scene.

</td>
</tr>
</table>

## Light Manager cards

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/cards.png"><img src="docs/images/readme/cards.png" width="225" alt="Dashboard cards for the study, laundry and kitchen with scenes and brightness controls"></a>
</td>
<td valign="middle">

Go to **Rooms → Make a dashboard** to [choose a card for each room](docs/DASHBOARDS.md).

Your own cards and automations can also use the room’s scene selector, including **Auto**.

</td>
</tr>
</table>

[All features](docs/FEATURES.md) · [Settings and automations](docs/REFERENCE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Credits](CREDITS.md) · [MIT licence](LICENSE)
