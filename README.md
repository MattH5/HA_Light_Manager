# Light Manager for Home Assistant

When you’re cooking dinner, you want plenty of light in the kitchen. At 2 am, you just want to find the tap.

With Light Manager, you can use the same switch for both. Pick a daily plan and the lights come on brighter or softer depending on the time. You don’t need to write any automations.

[Try it in one room](#try-it-in-one-room) · [Take a look around](docs/FEATURES.md)

<p align="center">
  <img src="docs/images/scenes-phone.png" width="320" alt="Lounge favourites including Morning, Golden hour, Movie night and Aurora">
  <img src="docs/images/plans-phone.png" width="320" alt="Daily timelines showing when the lounge and study change scenes">
</p>

## What happens at sunset?

Say you’ve picked the **Everyday** plan for the lounge. Half an hour before sunset, the lights fade to a warmer white. An hour after sunset, they dim a little more.

If the lights are off, they stay off. Switch them on after dinner and you’ll get the evening scene straight away.

Want a bit more light for your book? Tap **Reading**. If you’ve got colour bulbs, try **Aurora** and watch the colours slowly shift. Tap **Auto** to go back to the plan.

You can tweak any of the 26 scenes and six daily plans, or make your own.

## Try it in one room

[Install Light Manager](docs/INSTALL.md) first. Version 1.0.0 is still in testing.

1. Open **Light Manager** in the Home Assistant sidebar. In **Rooms**, find a room under **Your areas** and tap **Set up**.
2. Tick the lights you want to use and choose the **Everyday** plan.
3. You can skip switches and sensors for now. Check whether any other automations control those lights, then tap **Done**.
4. Switch the lights on. Tap **All scenes…** and try a few. Star the ones you’d like to keep handy.

If you’d rather the lights came on the same way every time, choose **Default scene** during setup.

## Light Manager cards

Go to **Rooms → Make a dashboard** to [pick a card for each room](docs/DASHBOARDS.md). You can add the cards to a dashboard you already use.

> **Previewing a scene changes the lights in the room.** Rapid changes in brightness or colour can trigger seizures in people with photosensitive epilepsy. Choose a steady scene if that’s a concern.

[Settings and automations](docs/REFERENCE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Credits](CREDITS.md)
