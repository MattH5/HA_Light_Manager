# Light Manager for Home Assistant

Set up and control your lights from the Home Assistant sidebar, one room at a time. You don’t need to write any automations.

<p align="center">
  <a href="docs/images/readme/scenes-and-plans.png"><img src="docs/images/readme/scenes-and-plans.png" width="560" alt="Lounge scenes in dark mode beside the Everyday lighting plan in light mode"></a>
</p>

[Install](docs/INSTALL.md) · [Try it in one room](#try-it-in-one-room) · [Features](docs/FEATURES.md)

- ⭐ [Favourite scenes for each room](#favourite-scenes)
- 🌅 [Automatic daily scenes](#automatic-daily-scenes)
- 🎨 [Scene editor and colour effects](#scene-editor)
- 🎛️ [Switches, remotes and sensors](#switches-and-sensors)
- 📺 [TV and music controls](#tv-and-music)
- 💡 [Hue and Home Assistant scenes](#hue-and-home-assistant-scenes)
- 🔍 [Existing automations](#existing-automations)
- 📱 [Dashboard cards](#light-manager-cards)

## Try it in one room

Version 1.1.0 is still in testing. Pick a room with lights already assigned to it in Home Assistant.

1. Open **Light Manager** in the Home Assistant sidebar. In **Rooms**, find a room under **Your areas** and tap **Set up**.
2. Tick the lights you want to use and choose the suggested plan or pick another one.
3. You can skip switches and sensors for now. Check whether any other automations control those lights, then tap **Done**.
4. Switch the lights on. Tap **All scenes…** and try a few. Star the ones you’d like to keep handy.

If you’d rather the lights came on the same way every time, choose **Default scene** during setup.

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

Choose from [seven daily plans](docs/FEATURES.md#daily-plans) and adjust the times to suit you.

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

Set the brightness and warmth for the room, then adjust the accent lights separately.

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

Choose what a button press, movement or an open door should do.

For example, have the hall light come on when you walk in and turn off after two minutes without motion.

</td>
</tr>
</table>

## TV and music

<table>
<tr>
<td width="38%" align="center">
  <a href="docs/images/readme/media.png"><img src="docs/images/readme/media.png" width="225" alt="TV settings for playing, paused, stopped and standby"></a>
</td>
<td valign="middle">

Choose a scene for each playback state.

Your TV can switch to **Movie night** when you press play, brighten the room on pause and return to **Auto** when you stop.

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

[Settings and automations](docs/REFERENCE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Credits](CREDITS.md)
