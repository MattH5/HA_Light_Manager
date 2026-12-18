"""Run targeted mutation checks from the repo root with python tools/check_mutations.py.

Each probe injects one fault into a fresh pytest process. No integration files are
rewritten. Run the unmodified suite first to rule out unrelated baseline failures.
"""

from __future__ import annotations

import argparse
from importlib.machinery import SourceFileLoader
from importlib.util import spec_from_loader
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "custom_components" / "light_manager"

# Module, original expression, faulty expression, test module (optionally one test).
PROBES = {
    "scene-level": ("engine", "if slider_level is not None:", "if False:", "ordering::test_slider_preserves_trim_and_scene_exclusions"),
    "retry-level": ("engine", "slider_level=slider_level,", "slider_level=None,", "ordering"),
    "late-external": ("engine", "blocking=wait_for_completion", "blocking=False", "ordering"),
    "plan-wakes-lights": ("engine_plans", "only_on=True, respect_external=True", "only_on=False, respect_external=True", "engine::test_next_period_releases_hold_and_only_updates_managed_lights"),
    "diagnostic-counts": ("diagnostics", "len(store.items(key))", "store.items(key)", "engine::test_diagnostics"),
    "period-edge": ("engine_plans", "s <= now", "s < now", "engine::test_schedule_active_period_and_toggle_binding"),
    "held-scene": ("engine_plans", "rt.hold == HOLD_NEXT_PERIOD", "True", "engine::test_hold_until_released_survives_off_and_next_period"),
    "next-change": ("engine_plans", "if start > now:", "if start >= now:", "engine::test_schedule_active_period_and_toggle_binding"),
    "network-edge": ("network_health", 's["unconfirmed"] >= 0.25', 's["unconfirmed"] > 0.25', "network_health"),
    "keep-on": ("engine_controls", "self._later(3, restore)", "self._later(30, restore)", "relays"),
    "event-filter": ("engine_controls", "if event_types and", "if False and", "controls_ext"),
    "trigger-entity": ("buttons", 'if trigger.get("entity_id"):', "if False:", "buttons"),
    "default-white": ("defaults", '100, 5000, 2, _white', '99, 5000, 2, _white', "defaults_v9"),
    "white-dot": ("select", 'return {**scene, **scene["main_colour"]}', "return scene", "card_dots"),
    "button-scan": ("engine", "if scan != self._button_scan:", "if False:", "concurrency"),
    "trim": ("light_logic", "(base + adjust) * scale * trim", "(base + adjust) * scale", "daynight"),
    "delete-default": ("store", 'if room.get("default_scene") == item_id:', "if False:", "default_scene"),
    "edited-default": ("migrations", 'bool(stored.get("edited") or changed)', "False", "storage"),
    "outside-colours": ("external", "if e in lights] or", "if True] or", "ext_colours"),
    "flicker-range": ("engine_dynamic", '"low": min(low, high)', '"low": max(low, high)', "flicker"),
    "hue-only": ("engine", 'entry.platform == "hue"', 'entry.platform == "zha"', "hue_lights"),
    "clamp": ("light_logic", "max(1, min(100, round(", "max(0, min(100, round(", "light_logic"),
    "missed-off": ("engine_commands", "if self._command_current(target):", "if True:", "ordering"),
    "overlap": ("engine", "async with self._reload_lock:", "if True:", "review_fixes::test_overlapping_reloads_attach_once"),
    "relay-resend": ("engine", "if not self._command_current(command) or rt.last_scene_id != last:", "if False:", "review_fixes"),
    "replaced-room": ("engine_commands", "and self.runtime.get(command.room_id) is command.runtime", "and True",
                      "room_commands::test_recreated_room_does_not_inherit_pending_action"),
    "second-relay": ("engine", "if not self._command_current(command):\n                    return True",
                     "if False:\n                    return True", "room_commands::test_off_between_relay_calls"),
    "undo-restart": ("engine_snapshots", "if not self._command_current(commands[r]):", "if False:",
                     "room_commands::test_undo_restarts_only_clocks_it_still_owns"),
    "off-log": ("engine_controls", "self._log_control_change(room_id, source, was_on, None)", "pass", "room_actions"),
    "white-off": ("light_logic", 'if wo["mode"] == "off":', "if False:", "white_only"),
}


def replacement(name):
    module, old, new, target = PROBES[name]
    path = PACKAGE / f"{module}.py"
    source = path.read_text(encoding="utf-8")
    if source.count(old) != 1:
        raise ValueError(f"Update the mutation for {name}: expected a single match")
    return path, compile(source.replace(old, new), str(path), "exec", dont_inherit=True), target


def probe(name):
    import pytest

    path, code, target = replacement(name)
    loaded = False
    failures = []

    class MutatedModule(SourceFileLoader):
        def get_code(self, fullname):
            nonlocal loaded
            loaded = True
            return code

    class Finder:
        def find_spec(self, fullname, path=None, target=None):
            if fullname == module:
                return spec_from_loader(fullname, loader)
            return None

    class Results:
        def pytest_runtest_makereport(self, item, call):
            # A timeout or a broken fixture is not evidence that an assertion detected the fault.
            if call.when == "call" and call.excinfo and call.excinfo.errisinstance(AssertionError):
                failures.append(item.nodeid)

    module = f"custom_components.light_manager.{path.stem}"
    loader = MutatedModule(module, str(path))
    sys.meta_path.insert(0, Finder())
    filename, _, test = target.partition("::")
    node = f"tests/test_{filename}.py" + (f"::{test}" if test else "")
    result = pytest.main(["-x", "-q", "--tb=short", "--show-capture=no", node], plugins=[Results()])
    if not loaded:
        return "ERROR module not exercised"
    if result == pytest.ExitCode.OK:
        return "SURVIVED"
    if result == pytest.ExitCode.TESTS_FAILED and failures:
        return f"DETECTED {failures[0]}"
    return f"ERROR pytest exit {result}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("names", nargs="*", help="Probe names (default: all)")
    parser.add_argument("--child", choices=PROBES, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.child:
        sys.path.insert(0, str(ROOT))
        print(probe(args.child))
        return 0
    names = args.names or list(PROBES)
    for name in names:
        if name not in PROBES:
            parser.error(f"Unknown probe {name}")
        replacement(name)
    passed = 0
    for name in names:
        try:
            child = subprocess.run(
                [sys.executable, "-B", __file__, "--child", name], cwd=ROOT,
                capture_output=True, text=True, errors="replace", timeout=120,
            )
            status = child.stdout.strip().splitlines()[-1] if child.stdout.strip() else "ERROR no result"
            if child.returncode or status.startswith("ERROR"):
                print(child.stderr[-800:], child.stdout[-800:])
                status = "ERROR"
        except subprocess.TimeoutExpired:
            status = "ERROR timeout"
        print(f"{name}: {status}", flush=True)
        passed += status.startswith("DETECTED ")
    print(f"{passed}/{len(names)} faults detected by the selected tests")
    return int(passed != len(names))


if __name__ == "__main__":
    sys.exit(main())
