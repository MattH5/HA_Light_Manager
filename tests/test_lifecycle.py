"""Exercise the HA config entry lifecycle without a real installation."""

from homeassistant.components import frontend

from custom_components.light_manager.const import DOMAIN, PANEL_URL

from .test_engine import setup


async def test_unload_and_set_up_again(hass, hass_ws_client):
    """A second setup must restore services and assets without duplicate registration."""
    first = await setup(hass)
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    services = {"apply_scene", "run_action", "resume"}
    url = hass.data[f"{DOMAIN}_cards_url"]
    assert set(hass.services.async_services()[DOMAIN]) == services
    assert url in hass.data[frontend.DATA_EXTRA_MODULE_URL].urls
    assert PANEL_URL in hass.data[frontend.DATA_PANELS]

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert first.engine._stopped
    assert DOMAIN not in hass.data
    assert not hass.services.async_services().get(DOMAIN)
    assert url not in hass.data[frontend.DATA_EXTRA_MODULE_URL].urls
    assert PANEL_URL not in hass.data[frontend.DATA_PANELS]

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.data[DOMAIN].engine is not first.engine
    assert set(hass.services.async_services()[DOMAIN]) == services
    assert url in hass.data[frontend.DATA_EXTRA_MODULE_URL].urls
    assert PANEL_URL in hass.data[frontend.DATA_PANELS]
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/config"})
    reply = await client.receive_json()
    assert reply["success"] and len(reply["result"]["scenes"]) == 26
