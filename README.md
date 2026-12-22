# Light Manager for Home Assistant

Pick a scene for a room or let the lights follow a daily plan. You can set up your lights, create scenes and choose when they change, all from the Home Assistant sidebar.

**1.1.0 beta** · [Open in Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=MattH5&repository=HA_Light_Manager&category=integration) · [Installation guide](docs/INSTALL.md) · [Try it in one room](#try-it-in-one-room) · [Release notes](docs/RELEASE_NOTES.md) · [Give feedback](docs/RELEASE_NOTES.md#beta-feedback)

<p align="center">
  <a href="docs/images/readme/scenes-and-plans.png"><img src="docs/images/readme/scenes-and-plans.png" width="560" alt="Lounge scenes in dark mode beside the Everyday lighting plan in light mode"></a>
</p>

- 🌅 [Daily lighting plans that follow the clock and sunrise or sunset.](#automatic-daily-scenes)
- ⭐ [27 scenes and room favourites](#favourite-scenes)
- 🎨 [Simple room-agnostic scene editor. Make it once, use it all rooms](#scene-editor)
- 📺 [TV and music controls](#tv-and-music)
- 🎛️ [Easily assign switches, remotes and motion sensors.](#switches-and-sensors)
- 📱 [Dashboard cards included and a helpful "Make a dashboard" feature](#light-manager-cards)
- 💡 [Hue and Home Assistant scenes](#hue-and-home-assistant-scenes)
- 🔍 [Check for automation conflicts](#existing-automations)

## Try it in one room

Make a full Home Assistant backup first. On **2026.11 or later**, go to **Settings → Marketplace → Add from link** and enter `MattH5/HA_Light_Manager`. Choose **Integration** if asked, then open **Light Manager**, select **Install** and follow the setup prompts.

[See the installation guide](docs/INSTALL.md) for help choosing the beta or installing on Home Assistant **2025.1 to 2026.10**.

1. Open **Light Manager** in the sidebar. Go to **Rooms**, find a room under **Your areas** and tap **Set up**.
2. Tick the lights you want to use. Choose a daily plan or select **Default scene** for the same scene every time.
3. Check whether any other automations control those lights, then tap **Done**. You can add switches and sensors later.
4. Turn the lights on, open **All scenes…** and try **Reading**. If you chose a plan, tap **Auto** to return to the scene for this time of day.

> **Previewing a scene changes the lights in the room.** Rapid changes in brightness or colour can trigger seizures in people with photosensitive epilepsy. Choose a steady scene if that’s a concern.

## How it works

### Automatic daily scenes

Set a [daily plan](docs/FEATURES.md#daily-plans) by the clock or around sunrise and sunset. You can have bright, cool light during the day, warmer light in the evening and dimmer lights near bedtime. Lights that are off stay off. When you turn them on, you get the scene for that time of day.

Each room can have its own plan. **Study** keeps your desk bright during work hours. **Bathroom** gives you a dim, warm light if you get up in the middle of the night.

### Favourite scenes

Use the same **Reading** scene in the lounge and bedroom without setting it up twice. Star your favourite scenes in each room and drag them into the order you want on that room’s dashboard card.

<p align="center">
  <a href="docs/images/readme/daily.png"><img src="docs/images/readme/daily.png" width="253" alt="Everyday plan with Golden hour set for 30 minutes before sunset and Relax an hour after sunset"></a>
  &ensp;
  <a href="docs/images/readme/favourites.png"><img src="docs/images/readme/favourites.png" width="233" alt="Lounge favourites with Reading, Golden hour, Relax, Night, Movie night and Aurora"></a>
</p>

### Scene editor

Start with one colour for the whole room, or give your lamps and light strips an accent colour of their own. For tunable white bulbs, choose a shade of white to go with the colours.

Try **Listening** for a slow fade from indigo to rose, or **Party** for faster colour changes. **Daylight adjustment** lets you brighten a scene during the day without changing how it looks at night.

### TV and music

Dim the lights with **Movie night** when you press play and switch to **Relax** when you pause. If you use the same speakers for TV and music, choose which inputs start your music scene.

<p align="center">
  <a href="docs/images/readme/editor.png"><img src="docs/images/readme/editor.png" width="231" alt="Listening in the scene editor with soft violet lighting"></a>
  &ensp;
  <a href="docs/images/readme/media.png"><img src="docs/images/readme/media.png" width="227" alt="TV priority, input filter, playback scenes and Auto on stop"></a>
</p>

### Switches and sensors

Set up wall switches, remotes, motion sensors and door sensors without writing an automation for each one. If a compatible switch has cut power to your smart bulbs, Light Manager can turn the relay back on automatically.

### Light Manager cards

Go to **Rooms → Make a dashboard** to [pick a card for each room](docs/DASHBOARDS.md). Drag the rooms into order, then create a dashboard or add a tab to an existing one. You can also use the room’s scene selector, including **Auto**, in your own cards and automations.

<p align="center">
  <a href="docs/images/readme/switches.png"><img src="docs/images/readme/switches.png" width="275" alt="Controls for a lounge switch, TV and hall motion sensor"></a>
  &ensp;
  <a href="docs/images/readme/cards.png"><img src="docs/images/readme/cards.png" width="303" alt="Dashboard cards for the study, laundry and kitchen with scenes and brightness controls"></a>
</p>

### Hue and Home Assistant scenes

Keep using scenes you’ve already made. Open **All scenes…** in a room, scroll to **From Hue and Home Assistant** and star a scene to use it in that room, on its cards or in automations.

### Existing automations

Check **Possible conflicts** for automations or Adaptive Lighting settings that use the same lights. If another automation takes over a light, tap **Take back** to restore the room’s scene.

<p align="center">
  <a href="docs/images/readme/external.png"><img src="docs/images/readme/external.png" width="262" alt="Hue and Home Assistant scenes available to star in the lounge"></a>
  &ensp;
  <a href="docs/images/readme/room.png"><img src="docs/images/readme/room.png" width="257" alt="Lounge lights with a Take back button for a light changed by another automation"></a>
</p>

---

[All features](docs/FEATURES.md) · [Settings and automations](docs/REFERENCE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Credits](CREDITS.md) · [MIT licence](LICENSE)
