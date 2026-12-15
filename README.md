# Light Manager for Home Assistant

Light Manager lets you choose how each room is lit throughout the day. You can set up scenes and schedule them around sunrise, sunset or a time you choose, all from the Home Assistant sidebar.

It comes with 26 scenes and six daily plans. You can use them as they are, change them or make your own.

[Try it in one room](#try-it-in-one-room) · [Take a look around](docs/FEATURES.md)

<p align="center">
  <img src="docs/images/scenes-phone.png" width="320" alt="Lounge favourites including Morning, Golden hour, Movie night and Aurora">
  <img src="docs/images/plans-phone.png" width="320" alt="Daily timelines showing when the lounge and study change scenes">
</p>

## How daily plans work

On the **Everyday** plan, the lights gradually shift to a warmer white half an hour before sunset. An hour after sunset, they dim a little more.

The plan only changes lights that are already on. If the room is dark, it stays dark until you switch the lights on. They’ll come on with the scene scheduled for that time.

You can choose another scene at any point, from **Reading** to the slowly changing colours of **Aurora**. Tap **Auto** to go back to the plan.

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
