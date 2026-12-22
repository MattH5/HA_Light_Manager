# Reporting a security concern

Use **Security → Report a vulnerability** on GitHub when available.
If private reporting is unavailable, ask the maintainer to enable it without posting details publicly.
Share only the affected versions, impact and a minimal example with invented data.

## Who can control a room

The sidebar and configuration commands are for administrators. A user action targeting a room
checks Home Assistant control permissions on its lights and relays before dispatch. A room action
can include several lights even when you selected one light to identify the room. [Check the target rules](docs/REFERENCE.md#automation-actions) before using an action in an automation. Home Assistant
automations and timers can run without a user. Review the targets of linked controls and external
scenes, especially scenes shared across rooms.

## Protect your household data

- Keep Home Assistant backups, Light Manager exports, diagnostic files and logs private.
  Exports can contain custom triggers, names, device identifiers and schedules.
- Treat scene photo URLs as private links. Anyone who has the link may be able to see the photo.
  Replace or remove the photo to invalidate its previous link. This cannot recall saved copies.
  Remove location metadata and identifying details before uploading photos.
- Before sharing a screenshot, check room names, entity IDs, addresses and any links in the browser bar. Use example data wherever possible.
- Only import files you trust. Review controls, room assignments and relay settings before use.
- Review who can access your Home Assistant instance and control its devices.
