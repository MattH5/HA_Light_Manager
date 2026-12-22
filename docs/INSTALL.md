# Install Light Manager

[Back to Light Manager](../README.md) · [Older versions](#home-assistant-20251-to-202610) · [Manual download](#manual-installation) · [Remove or roll back](#remove-or-roll-back)

On **Home Assistant 2026.11 or later**, add Light Manager directly from GitHub through the built-in [Marketplace](https://www.home-assistant.io/integrations/marketplace/#custom-repositories). The dashboard cards are included.

You’ll need an administrator account. Make a full Home Assistant backup before you start. If you already have Light Manager, [follow the upgrade steps](#upgrade-an-existing-installation).

## Install from the Marketplace

1. [Open Light Manager in the Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=MattH5&repository=HA_Light_Manager&category=integration). Choose your Home Assistant instance and confirm that you want to add the repository.
2. If prompted, connect GitHub and accept the Marketplace warning after reading it. Reopen the link if you’re taken back to the Marketplace.
3. Select **Install** and review the version. If you see a branch name or a different version, [check how to get the 1.1.0 beta](#choosing-the-beta) before confirming.
4. Follow the setup prompts. Restart Home Assistant if asked. If setup doesn’t open, go to **Settings → Devices & services → Add integration** and search for **Light Manager**.

**Prefer to paste the link?** Go to **Settings → Marketplace → Add from link**. Paste this into **GitHub link** and select **Add**.

```text
https://github.com/MattH5/HA_Light_Manager
```

If asked for a type, choose **Integration**. Open **Light Manager** and continue from step 3.

### Choosing the beta

Marketplace normally offers stable releases. On the Light Manager page, open **⋮ → Install another version** to see the available versions. If **1.1.0** isn’t listed, use the [manual download](#manual-installation) for that exact build.

## Choose your first room

Open **Light Manager** in the sidebar and [try it in one room](../README.md#try-it-in-one-room). Choose an area with lights you already control in Home Assistant, or select **Custom room** to pick individual lights.

You can reopen the guide under **Settings → Getting started** in Light Manager. To add another room, go to **Rooms → Set up more rooms**.

### If something is missing

| What you see | What to check |
| --- | --- |
| No Marketplace in Settings | Check that you’re an administrator and that Home Assistant is 2026.11 or later. |
| Light Manager doesn’t appear in search | Use **Add from link** with the GitHub URL above. Custom repositories don’t need a catalogue listing. |
| Repository already added | Open its existing entry in Marketplace and check whether it’s installed. |
| Installed but no sidebar item | Finish adding the integration under **Settings → Devices & services**, then refresh the browser. The Light Manager sidebar is for administrators. Other users can use dashboard cards with the appropriate [control permissions](../SECURITY.md#who-can-control-a-room). |
| No lights to select | Confirm that Home Assistant can switch the individual lights and that they belong to the area. For lights from different areas, use a custom room. |

## Home Assistant 2025.1 to 2026.10

If you already use HACS, open **HACS → ⋮ → Custom repositories**, enter `https://github.com/MattH5/HA_Light_Manager`, choose **Integration** and select **Add**. Open **Light Manager**, choose **Download** and check the version. Restart Home Assistant, then add **Light Manager** under **Settings → Devices & services → Add integration**.

You can also install manually on any supported version.

## Manual installation

1. [Download the 1.1.0 beta source ZIP](https://github.com/MattH5/HA_Light_Manager/archive/504fd16decba78d59a03e5abcfd835b98374fcb1.zip). Unzip it and open the folder inside. If you downloaded **light-manager-1.1.0.zip** from [Releases](https://github.com/MattH5/HA_Light_Manager/releases) instead, you’ll see **custom_components** straight away.
2. Open **custom_components** and copy just the **light_manager** folder.
3. Find the Home Assistant configuration folder containing **configuration.yaml**. Open **custom_components** there, or create it if needed. Paste **light_manager** inside. Check that you have `custom_components/light_manager/manifest.json`.
4. Restart Home Assistant. Go to **Settings → Devices & services → Add integration** and search for **Light Manager**. If it doesn’t appear, check the folder path and refresh your browser.

## Upgrade an existing installation

Make a full backup first. Use the method that currently manages Light Manager. If Home Assistant migrated your HACS installation to Marketplace, use Marketplace for updates.

- **Marketplace** — Open **Settings → Updates**, choose Light Manager and install the update. Restart Home Assistant. For beta updates, follow [Home Assistant’s pre-release instructions](https://www.home-assistant.io/integrations/marketplace/#keeping-installations-up-to-date).
- **HACS on older versions** — Update Light Manager in HACS and restart Home Assistant.
- **Manual installation** — Download the new version. Keep a copy of the old **light_manager** folder outside **custom_components**, then replace the whole folder, including **frontend/chunks**. Leave other integrations and Home Assistant storage alone. Restart Home Assistant.

Refresh the browser and check the version in Light Manager settings. Check your rooms, plans, favourites and controls before trying a scene. If you tried an earlier 1.1.0 build, the version alone may not identify it. Compare checksums only for the same kind of download. The source ZIP and install ZIP differ.

## Remove or roll back

Remove the Light Manager cards you added and update or disable any automations that depend on the integration. In **Settings → Devices & services**, remove the Light Manager integration.

- **Marketplace** — Open Light Manager in Marketplace and choose **⋮ → Uninstall**.
- **HACS on older versions** — Remove Light Manager in HACS only if it still manages the installation.
- **Manual installation** — Delete only the **custom_components/light_manager** folder.

Restart Home Assistant. To return to your previous setup, restore the full backup you made before installing or updating. A Light Manager settings export leaves out scene photos and runtime state.
