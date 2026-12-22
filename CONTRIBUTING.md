# Contributing to Light Manager

Start with a small, reproducible change. For a bug, include the Home Assistant and Light Manager
versions, expected behaviour, actual behaviour and a minimal example with invented names.
Keep diagnostics, logs, configuration files, photo links and household images private.
Follow [SECURITY.md](SECURITY.md) for security concerns.

## Find the right code

Read the [architecture guide](docs/ARCHITECTURE.md) for the command path, state ownership,
cancellation rules and diagram. The integration lives under `custom_components/light_manager/`.
Frontend sources live under `frontend/src/`. The table lists starting points for a first change.

| Change | Start here | Check first |
| --- | --- | --- |
| Brightness, colour or grouping | `light_logic.py`, `light_groups.py`, `sender.py` | `test_light_logic.py`, `test_light_groups.py`, `test_daynight.py` |
| Action, relay or race condition | `engine_commands.py`, `engine_controls.py`, `engine.py` | `test_room_commands.py`, `test_ordering.py`, `test_relays.py` |
| Preview or Undo | `engine_snapshots.py`, `websocket_api.py` | `test_concurrency.py`, `test_imports.py` |
| Media priority, sensor timers or control switches | `engine_media.py`, `engine_controls.py`, `switch.py` | `test_control_priorities.py`, `test_room_actions.py` |
| Group reports or held scenes after restart | `engine_detect.py`, `sender.py` | `test_member_reports.py` |
| Daily plan timing or skipped periods | `engine_plans.py`, `defaults.py`, `views/plans.ts` | `test_defaults_v9.py` and the plan timeline in `tools/smoke/run.cjs` |
| Stored field or default | `store.py`, `migrations.py`, `defaults.py` | `test_storage.py`, `test_defaults_v7.py`, `test_defaults_v9.py` |
| Panel or card | `store.ts`, `views/`, `cards/` | `tools/smoke/run.cjs`, `test_card_dots.py` |
| Setup, unload or services | `__init__.py`, `config_flow.py`, `services.yaml` | `test_lifecycle.py`, `test_engine.py` |

## Run the backend

Use Python 3.13 and a clean virtual environment. The test dependencies include Home Assistant
and its frontend. The tests use synthetic states and mock services. No running server or
access token is needed. Run these commands from the repository root in a POSIX shell.

```sh
python3.13 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements_test.txt
python -m pytest -q tests/test_light_groups.py
python -m pytest -q tests
```

For compatibility checks, use separate environments with Python 3.12 and
`requirements_test_min.txt` (HA 2025.1.0), or Python 3.14 and `requirements_test_recent.txt`
(HA 2026.10.4). The default Python 3.13 environment uses HA 2026.2.3.

For a documentation change, run `python -m pytest -q tests/test_release_metadata.py`.
Check the modified pages at phone and desktop widths. When changing headings, follow links
from other guides and the cards. The cards link directly to [Light Manager cards](README.md#light-manager-cards).
Check action examples against `services.yaml` and the schemas in `__init__.py`.

For an ordering bug, pause a mocked service with an event, issue the competing action, then
release the first one. Assert the actual targets and parameters and check for late sends.
Include a control case where the original command should finish. Avoid timing assertions
based on wall-clock sleeps.

After the unmodified suite passes, optionally run `python tools/check_mutations.py diagnostic-counts`
or omit the name for all probes. Each child process changes one expression in memory. The
probe succeeds when a test assertion detects the injected fault. Update the probe when its
target expression changes.

## Build the panel and cards

Use Node.js 24 and npm. Start at the repository root with the Python environment still active.

```sh
(cd frontend && npm ci && npm run typecheck && npm run build && npm audit)
(cd tools/smoke && npm ci && npx playwright install chromium && npm audit)
node tools/smoke/run.cjs
```

On Linux, Playwright may also need its system dependencies. To use an installed Chromium,
set `LM_BROWSER` to its executable path. Set `LM_PYTHON` if `python3` is unavailable.
The smoke runner serves fictional data on loopback port 8779. Review the light and dark
screenshots in `tools/smoke/out/`. Its Home Assistant icon stub leaves some icons blank.

Commit the TypeScript source, lockfile changes and rebuilt panel, cards and lazy chunks
together. The build replaces the generated chunks directory. Run `git status --short`
to spot missing or stale files. Never edit the minified bundles manually.

## Preserve behaviour and privacy

- Recheck room ownership after waits and before retries. Keep scene clocks independent of
  a slider adjustment. Preserve partial targets and per-bulb trims.
- Reuse the same validation and migration paths for saves and imports. Test old data,
  failed imports and Undo. Keep household identifiers out of diagnostics, including keys.
- Use the room action for brightness controls. A vertical swipe should scroll, a sideways
  drag should adjust and only release should commit. Test keyboard navigation as well.
- Use generic fixtures. Keep screenshots generated during tests out of commits. Review any
  documentation images for private details and embedded metadata.
- Add a regression test, review `git diff --check`, and describe what changed, how to test
  it and any remaining uncertainty in the pull request.

## Maintain the architecture map

For module, data flow or concurrency changes, update [the guide](docs/ARCHITECTURE.md),
its version line, [the Mermaid source](docs/architecture.mmd) and
[the SVG](docs/architecture.svg) together. Keep the embedded Mermaid block identical to
the source. From the repository root, render with a local Chromium installation or the
browser supplied by Mermaid CLI.

```sh
npx --yes @mermaid-js/mermaid-cli@12.2.0 -i docs/architecture.mmd -o docs/architecture.svg
python -m pytest -q tests/test_release_metadata.py
```

The metadata tests check module labels, diagram source agreement, local documentation
links and version consistency. Inspect the rendered layout separately.

## Maintainer checks

Use [the release checklist](docs/RELEASE.md) before tagging a version. A passing test suite
does not establish physical timing or compatibility with every bridge, bulb or dashboard.
