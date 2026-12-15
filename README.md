# Light Manager for Home Assistant

Switch on the kitchen lights at breakfast and get a bright, fresh white. Come back for a glass of water at 2 am and get a soft night light.

A **scene** sets the brightness and colour of your lights. A **daily plan** changes the scene automatically as the day goes on. Pick from **26 scenes** and **six daily plans**, or create your own without writing automations.

[Get started](#try-it-in-one-room) · [Explore the features](docs/FEATURES.md)

<p align="center">
  <img src="docs/images/scenes-phone.png" width="320" alt="Lounge favourites including Morning, Golden hour, Movie night and Aurora">
  <img src="docs/images/plans-phone.png" width="320" alt="Daily timelines showing when the lounge and study change scenes">
</p>

## Let the lights follow your day

The **Everyday** plan starts with **Morning** at 6:30 am. Half an hour before sunset, it warms the room with **Golden hour**. An hour after sunset, it fades into **Relax**. By 1 am, **Night light** is ready.

**Lights that are off stay off.** When you switch them on, you get the current scene. If they’re already on, they fade into the next one.

With colour bulbs, try **Movie night** for a dim, warm glow or **Aurora** for slowly shifting colours. Tap **Auto** whenever you want to return to the plan.

## Try it in one room

**1.0.0 is a test build.** New here? Follow the [step-by-step installation guide](docs/INSTALL.md).

1. Open **Light Manager → Rooms**. Under **Your areas**, tap **Set up** beside a room.
2. Tick the lights you want to control and choose **Everyday** under **Daily plan**.
3. Skip optional switches and sensors for now. Review any conflicts and tap **Done**.
4. Turn the room on. Open **All scenes…**, choose **Reading**, then tap **Auto** to see which scene the plan picked.

Prefer the same lighting every time? Choose **Default scene** during setup.

## Light Manager cards

Open **Rooms → Make a dashboard** to put your favourite scenes and brightness controls on your Home Assistant dashboard. [See the card options](docs/DASHBOARDS.md).

> Previewing a scene changes your actual lights. Fast colour or brightness changes can trigger seizures in people with photosensitive epilepsy. Choose static scenes if flicker is a concern.

[Settings and automations](docs/REFERENCE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Credits](CREDITS.md)
