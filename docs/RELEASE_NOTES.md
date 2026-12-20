# Light Manager 1.1.0

Private release candidate for Home Assistant 2025.1 and later.

## Start with one room

Choose from 27 scenes and seven daily plans. Put the main lights and accent lights at different
levels, star your favourites and switch between them from the sidebar or a dashboard.
A plan changes the scene as the day goes on. It leaves lights off until you turn them on.

[Install Light Manager](INSTALL.md) · [Try it in one room](../README.md#try-it-in-one-room) · [See the features](FEATURES.md)

## What’s new in 1.1

- **TV and music** can share a room. Choose which inputs count, set a delay for each playback
  state and give TV priority. When the TV stops, Auto resumes an eligible music scene or the
  room’s plan. An optional power sensor can confirm shutdown.
- **Motion and door controls** can wait for sunset, a lux reading or both. A door can turn lights
  on when it closes. Set a maximum on-time independently of the delay after motion clears.
- **Dashboard switches** let you pause individual controls. Disabling one cancels its timers
  and leaves the lights as they are.
- **Daylight adjustment** can make a TV scene brighter in daylight without changing the others.
  The extra brightness fades out at dusk. A manual slider setting still uses your chosen level.
- **Everyday** keeps its 10.30 pm Evening scene even on long summer days. It skips any
  sunset step that would start at or after 10.30 pm. Custom plans and edited periods keep their timings.
- **Grouped lights and startup** get more careful handling of delayed brightness reports and
  incoming attributes for a held scene. A missing report can trigger one state refresh.
  Actual bulb output and timing depend on the devices and bridge.

## Before upgrading

Make a full Home Assistant backup. A settings export leaves out uploaded photos and runtime state.
Follow the [upgrade and rollback steps](INSTALL.md#upgrade-an-existing-installation).

Existing media controls keep their immediate response. Set the TV control to **TV** for priority.
New media controls start immediately on play, wait one second on pause and three seconds on idle
or off. Edited presets are preserved. The 25% minimum applies to built-in daily plan levels
before room adjustments and light trims. Manually chosen scenes can be dimmer.

If a shared dashboard action no longer works, check that the user can control all lights and
relays in that room. Review any linked external scenes for targets outside the room.
The built-in icon is available from Home Assistant 2026.3. Earlier versions may show a placeholder.

**Preview changes real lights.** Choose steady scenes if anyone is sensitive to flashing lights.
Music scenes use timed effects and do not detect the beat.

[Full changelog](../CHANGELOG.md) · [Privacy and security](../SECURITY.md)
