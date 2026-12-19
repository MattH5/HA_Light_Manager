# Install Light Manager

This 1.1.0 build is a private release candidate. Use a test installation of Home Assistant **2025.1 or later**. You’ll need administrator access and a way to copy files into the Home Assistant configuration folder. Ask the person who manages Home Assistant to help with this part if needed.

## Before you start

1. Make a full Home Assistant backup and check that you can restore it.
2. In **Settings → Devices & services**, check that you can already switch at least one light on and off. Assign it to an area, such as Kitchen, so Light Manager can find it.

## Copy the integration

1. For private testing, use the verified **light-manager-1.1.0.zip** for the candidate, or download the matching commit from the [repository](https://github.com/MattH5/HA_Light_Manager). You need repository access. The source archive has one extra folder at the top.
2. Unzip the download. Inside it, open **custom_components** and find the **light_manager** folder.
3. Find the folder containing your Home Assistant **configuration.yaml** file. Open **custom_components** there, or create it if it’s missing.
4. Copy the **light_manager** folder into it. Leave any other integrations in place. Check that the result contains `custom_components/light_manager/manifest.json`. You don’t need to edit any files or install the dashboard cards separately.
5. Restart Home Assistant. Go to **Settings → Devices & services → Add integration**, search for **Light Manager** and follow the prompts.

## Upgrade an existing installation

Back up first. Keep a copy of the old integration folder outside `custom_components`.
Replace the entire `light_manager` folder, including its `frontend/chunks` folder. Leave your other
integrations and Home Assistant storage alone. Restart, refresh the browser and check the version
in Light Manager settings. Check your rooms, plans, favourites and controls before trying a scene.
If you already had a private 1.1.0 build, compare the archive checksum too. The version alone
cannot distinguish two candidates.

## HACS availability

Use the manual steps while the repository is private. HACS requires a public repository.
After publication and a verified HACS test, the [custom repository](https://www.hacs.xyz/docs/faq/custom_repositories/)
type is **Integration** and the repository URL is `https://github.com/MattH5/HA_Light_Manager`.
This is separate from listing in the default HACS catalogue.

## Choose your first room

Open **Light Manager** in the sidebar. [Try the Everyday plan](../README.md#try-it-in-one-room) with one room. You can reopen the guide from **Settings → Getting started** in Light Manager.

- **Can’t find the integration?** Check that the folder is only one level below **custom_components**, then restart Home Assistant and refresh the browser.
- **Already set up a room?** Use **Rooms → Set up more rooms** for the next one.
- **No matching area?** Select **Custom room** and choose individual lights.

## Remove or roll back

Remove dashboard cards and automations that depend on Light Manager. In **Settings → Devices & services**, remove the integration. Remove only its **light_manager** folder and restart Home Assistant.

To return to the previous setup, restore your full backup. A Light Manager settings export alone leaves out scene photos and runtime state.
