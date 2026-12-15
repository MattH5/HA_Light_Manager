"""Configuration imports must leave the current setup and its recovery copy usable."""

from copy import deepcopy
from unittest.mock import patch

import pytest

from custom_components.light_manager.const import COLLECTIONS, DOMAIN
from custom_components.light_manager import migrations

from .test_engine import setup


@pytest.fixture
async def backup(hass, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    seq = 0

    async def request(command, **args):
        nonlocal seq
        seq += 1
        await client.send_json({"id": seq, "type": f"{DOMAIN}/{command}", **args})
        return await client.receive_json()

    original = (await request("export"))["result"]
    return data, request, original


@pytest.mark.parametrize("field", [*COLLECTIONS, "settings", "version", "unsupported", "boolean"])
async def test_incomplete_export_keeps_previous_undo(backup, field):
    data, request, original = backup
    assert (await request("restore_defaults"))["success"]
    previous = deepcopy(data.store.cache["pre_import"])
    before = (await request("export"))["result"]
    broken = {**original, "scenes": {}}
    if field == "settings":
        broken["settings"] = []
    elif field in ("unsupported", "boolean"):
        broken["version"] = True if field == "boolean" else 99
    else:
        del broken[field]
    response = await request("import", data=broken)
    assert response["error"]["code"] == "invalid_file"
    assert (await request("export"))["result"] == before
    assert data.store.cache["pre_import"] == previous
    assert data.store.cache["pre_import_kind"] == "restore"


async def test_partial_import_requires_confirmation_and_lists_omissions(backup):
    data, request, original = backup
    file = deepcopy(original)
    file["scenes"]["dim"] = {"name": "Bad brightness", "brightness": 101}
    file["rooms"] = {"valid": {"name": "Valid", "lights": []}, "bad": {"name": "Incorrect", "lights": 5}}
    file["settings"] = {"fade_on": "invalid", "fade_off": 3, "unknown": 12}
    report = (await request("import_preview", data=file))["result"]
    assert report["counts"]["rooms"] == 1 and report["counts"]["scenes"] == len(original["scenes"])
    assert report["skipped"] == 2
    assert {(item["collection"], item["name"]) for item in report["skipped_items"]} == {
        ("scenes", "Bad brightness"), ("rooms", "Incorrect")
    }
    assert set(report["ignored_settings"]) == {"fade_on", "unknown"}
    assert (await request("import", data=file))["error"]["code"] == "confirmation_required"
    assert (await request("export"))["result"] == original and "pre_import" not in data.store.cache
    result = (await request("import", data=file, allow_partial=True))["result"]
    assert result["skipped_items"] == report["skipped_items"]
    assert list(data.store.items("rooms")) == ["valid"] and data.store.meta["settings"] == {"fade_off": 3}
    assert (await request("import", undo=True, undo_id=result["undo_id"]))["result"]["undone"] is True
    assert (await request("export"))["result"] == original


async def test_unusable_collection_cannot_be_emptied_by_partial_import(backup):
    data, request, original = backup
    bad = {**original, "rooms": {"": {"name": "No id"}, "r": {"lights": [None]}}}
    assert not (await request("import_preview", data=bad))["result"]["can_apply"]
    assert (await request("import", data=bad, allow_partial=True))["error"]["code"] == "invalid_file"
    assert (await request("export"))["result"] == original and "pre_import" not in data.store.cache


async def test_stale_restore_toast_cannot_consume_a_newer_import(backup):
    data, request, original = backup
    old = (await request("restore_defaults"))["result"]["undo_id"]
    current = (await request("import", data={**original, "scenes": {}}))["result"]["undo_id"]
    assert current != old
    assert (await request("config"))["result"]["undo_id"] == current
    assert (await request("import", undo=True, undo_id=old))["error"]["code"] == "stale_undo"
    assert not data.store.items("scenes")
    assert (await request("import", undo=True, undo_id=current))["result"]["undone"]
    assert (await request("import", undo=True, undo_id=current))["error"]["code"] == "nothing_to_undo"


async def test_invalid_recovery_copy_is_never_partially_applied(backup):
    data, request, original = backup
    assert (await request("restore_defaults"))["success"]
    saved = data.store.cache["pre_import"]
    saved["scenes"]["broken"] = {"brightness": 300}
    before = deepcopy(saved)
    assert (await request("import", undo=True, allow_partial=True))["error"]["code"] == "invalid_file"
    assert data.store.cache["pre_import"] == before
    assert (await request("export"))["result"]["scenes"] == original["scenes"]


async def test_failed_migration_does_not_publish_half_a_config(backup):
    data, request, original = backup
    with patch.object(migrations, "migrate_config", side_effect=ValueError("bad legacy field")):
        result = await request("import", data={**original, "scenes": {}})
    assert result["error"]["code"] == "invalid_file"
    assert (await request("export"))["result"] == original and "pre_import" not in data.store.cache


async def test_failed_config_save_preserves_the_last_undo(backup, hass_storage):
    data, request, original = backup
    assert (await request("import", data={**original, "scenes": {}}))["success"]
    saved = deepcopy(data.store.cache["pre_import"])
    for args in ({"data": original}, {"undo": True}):
        with patch.object(data.store, "async_save", side_effect=OSError("write failed")):
            assert (await request("import", **args))["error"]["code"] == "save_failed"
        assert not data.store.items("scenes")
        assert data.store.cache["pre_import"] == saved
        assert hass_storage["light_manager.runtime"]["data"]["pre_import"] == saved
    assert (await request("import", undo=True))["success"]
    assert (await request("export"))["result"] == original


async def test_cache_failure_before_import_preserves_setup(backup):
    data, request, original = backup
    with patch.object(data.store, "async_save_cache", side_effect=OSError("write failed")):
        result = await request("import", data={**original, "scenes": {}})
    assert result["error"]["code"] == "save_failed"
    assert "pre_import" not in data.store.cache
    assert (await request("export"))["result"] == original


async def test_cleanup_failure_after_undo_still_reloads_the_restored_config(backup):
    data, request, original = backup
    assert (await request("import", data={**original, "scenes": {}}))["success"]
    revision = data.engine.config_revision
    with (
        patch.object(data.store, "async_save_cache", side_effect=OSError("cleanup failed")),
        patch.object(data.store, "async_delay_save_cache") as retry,
    ):
        assert (await request("import", undo=True))["result"]["undone"]
    assert retry.called and data.engine.config_revision > revision
    assert (await request("export"))["result"] == original
    assert (await request("import", undo=True))["error"]["code"] == "nothing_to_undo"


async def test_old_recovery_copy_without_version_or_id_still_restores(backup):
    data, request, original = backup
    saved = deepcopy(original)
    del saved["version"]
    saved["scenes"] = {}
    data.store.cache["pre_import"] = saved
    assert (await request("import", undo=True, undo_id=None))["result"]["undone"]
    assert not data.store.items("scenes")


async def test_failed_default_restore_keeps_the_previous_recovery_copy(backup):
    data, request, original = backup
    assert (await request("import", data={**original, "scenes": {}}))["success"]
    saved = deepcopy(data.store.cache["pre_import"])
    with patch.object(data.store, "async_save", side_effect=OSError("write failed")):
        assert (await request("restore_defaults"))["error"]["code"] == "save_failed"
    assert not data.store.items("scenes")
    assert data.store.cache["pre_import"] == saved and data.store.cache["pre_import_kind"] == "import"
