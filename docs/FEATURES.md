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

Scenes are lighting styles you can use in any room, from everyday whites to colour scenes like Aurora or Movie night.
Each tile shows the scene's colours and brightness, and the colour tiles drift slowly so you can see how they move.
Star a scene to make it a favourite in every room, or only in the rooms you pick.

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

![Daily plans](images/plans-phone.png)

## Controls

Controls connect your switches, remotes, motion and door sensors and media players to rooms without writing
automations. A button can toggle a room, cycle scenes or dim. A door sensor can turn a room on and off after a delay.
Each scene is also an entity, so your own automations can still use them.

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
