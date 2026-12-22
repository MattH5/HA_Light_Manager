# Release checks

Work from a clean checkout of the proposed commit. Keep builds for testing separate from
the published release until the maintainer has reviewed the results.

## Verify the tree

1. Match the manifest, frontend package, changelog and architecture versions. Check the
   documentation and issue links. Review the [licence](../LICENSE), [credits](../CREDITS.md)
   and third-party notices distributed with the integration.
2. Follow [CONTRIBUTING.md](../CONTRIBUTING.md) for the isolated tests, frontend build and
   mock browser checks. Verify a fresh build leaves tracked files unchanged and no extra
   chunks appear. Run Home Assistant's hassfest validator on the exact release tree.
3. Scan a complete clone with `gitleaks git --log-opts="--all" --redact=100` and scan
   the unpacked distribution with `gitleaks dir --redact=100 <directory>`.
   Inspect every branch and tag before changing visibility. Review commit identities,
   issue content, images, generated assets, sample data, links and archive contents.
4. Check current distribution requirements against the official documentation for the
   intended installation channel. Validate the actual repository URL, version selection,
   upgrade path and brand assets before advertising availability.

## Build the manual install package

Run `python tools/build_release.py` twice in separate output directories (use
`--output <directory>`). Compare the printed commit and SHA-256 values. The script reads
the committed files in `HEAD`, checks the install paths and bundles the licences. It ignores
working tree edits. Unzip the package into an empty directory and check that it contains
only `custom_components/light_manager/`. Use that copy for the installation test.
Keep the checksum with the test results so you can distinguish builds with the same version.

The manual source link in [the install guide](INSTALL.md#manual-installation) pins a commit.
Before a release, compare the integration in that snapshot with the proposed commit using
`git diff --exit-code <snapshot> HEAD -- custom_components/light_manager`.
If the files differ, point the link at the tested integration commit and check again.
The enclosing ZIPs have different layouts. Compare their extracted integration files.

## Package for Marketplace

Run `python tools/build_release.py --marketplace` in a clean checkout. The result is
`dist/light_manager.zip` with `manifest.json` at its root. Marketplace extracts directly
inside `custom_components/light_manager/`. Keep the manual ZIP separate. Compare the
extracted files, scan them and test setup before publishing.

Once a release and matching tag exist, run **Actions → Attach Marketplace ZIP → Run workflow**
on `main` with the SHA-256 from the tested Marketplace build. It checks that the current
integration and licence match the tag, verifies the build and attaches the ZIP and checksum.
It will not create a release or overwrite an existing asset.

### Enable downloads for a stable release

The 1.1.0 beta uses GitHub source archives. Adding an asset does not change that choice.
When only pre-releases exist, a default install can request a release named `main`.
Keep ZIP mode off on that branch until the stable release and its asset are ready.

1. Include `"zip_release": true` and `"filename": "light_manager.zip"` in the **stable
   tag's** `hacs.json`. Prepare the tag from the reviewed packaging commit before
   advancing `main`. Keep published tags unchanged.
2. Attach the verified package and checksum to the draft release before publishing.
   The workflow checks the integration and licence, so packaging metadata can differ.
3. Verify a clean default installation and an upgrade in Marketplace. Confirm that GitHub
   served `releases/download/vX.Y.Z/light_manager.zip`. Keep the same asset name for
   subsequent releases. Check older pre-releases separately before advertising support.
4. In the GitHub release API read `download_count` on `light_manager.zip` only.
   Record verification downloads. Retries, manual downloads and updates can count too.
   Source downloads are excluded. No tracking is added to the integration.

## Test in an isolated Home Assistant instance

Use an empty test profile with synthetic lights, then a backed-up profile for upgrade testing.
Test the minimum supported Home Assistant version and the latest supported stable version.
Keep a record of exact versions, commit and results. The latest automated test environment
uses Home Assistant 2026.10.4. It predates Marketplace. Record the separate Marketplace
installation check on a current version before inviting testers.

- Copy the entire `custom_components/light_manager/` directory. Restart, add the integration,
  open the sidebar and set up a room. Confirm the six cards appear without extra resources.
- Check a white-only light, a colour light, different brightness trims, a custom room and a
  group. Verify full and partial commands, scene holds, Auto and manual takeover. Check
  actual service targets separately from state reports and physical observations.
- Verify panel reconnect, phone scrolling, sliders, preview cancellation, dashboard creation
  and Undo. Check that diagnostics contain only collection counts from this integration.
- Test upgrade, restart, removal and reinstallation. Confirm services and the sidebar are
  removed on unload and restored once on setup. Check existing dashboard references.
- To roll back, restore the verified pre-upgrade backup, restart and confirm the previous
  version and configuration. A configuration export alone does not include uploaded photos.

## Publish only after review

Confirm the commit and outstanding limitations with the maintainer. Review visibility,
branch protection, private vulnerability reporting, dependency alerts, Actions permissions
and who can push. Set a short description and relevant topics such as `home-assistant`,
`lighting` and `hacs`. Match the installation guide and release notes to the release stage.
Repeat the checks on the final commit. For beta testing, mark the GitHub release as a
pre-release and attach the install ZIP and its checksum. Confirm the published download
matches the tested ZIP before inviting testers.

Tag the approved commit with
`vX.Y.Z`, publish the notes, verified ZIP and checksum and verify a fresh install from the published
version. Keep device testing and publication separate from unattended builds.

## Check Marketplace installation

On Home Assistant 2026.11 or later, test both the README link and
[Add from link](https://www.home-assistant.io/integrations/marketplace/#custom-repositories)
with a fresh profile and the public repository. Record the version or commit offered by default.
Check the pre-release separately. Confirm that the manual source download contains the same
integration files as the packaged ZIP. Check setup, updates and removal.

For Home Assistant 2025.1 to 2026.10, check the manual install and the
[legacy HACS custom repository](https://www.hacs.xyz/docs/faq/custom_repositories/) route.
Catalogue submission is separate. Follow the [Marketplace publishing guide](https://contributors.home-assistant.io/marketplace/)
and run the required catalogue checks and hassfest before submitting.
