"""White-only main lights in colour scenes: Same, Dim or Off."""

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import Context, HomeAssistant

from .test_engine import add, by_light, ents, setup

WHITE = {"supported_color_modes": ["color_temp"]}
RGB = {"supported_color_modes": ["color_temp", "xy"]}


async def _setup(hass, data, mode, **extra):
    hass.states.async_set("light.ceiling", "off", WHITE)  # white-only main
    hass.states.async_set("light.hue_ceiling", "off", RGB)  # colour main
    hass.states.async_set("light.lamp", "off", RGB)  # accent
    hue = {"type": "static", "color_mode": "rgb", "rgb_color": [255, 80, 25], "brightness": 15}
    scene = await add(data, "scenes", {"name": "Movie", "kind": "colour", "brightness": 20, "color_mode": "color_temp",
                                       "color_temp_kelvin": 2200, "main_colour": hue, "accent": {**hue, "brightness": 40},
                                       "white_only": {"mode": mode, **extra}})
    plain = await add(data, "scenes", {"name": "Plain", "brightness": 80, "color_mode": "color_temp", "color_temp_kelvin": 3000})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.ceiling", "light.hue_ceiling", "light.lamp"],
                                     "roles": {"light.ceiling": "main", "light.hue_ceiling": "main", "light.lamp": "accent"}})
    return scene, plain, room


async def test_off_only_white_only_mains_and_next_scene_restores(hass: HomeAssistant):
    data = await setup(hass)
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    scene, plain, room = await _setup(hass, data, "off")
    for e in ("light.ceiling", "light.hue_ceiling", "light.lamp"):
        hass.states.async_set(e, "on", WHITE if e == "light.ceiling" else RGB, context=data.engine._ctx())
    await hass.async_block_till_done()
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert [e for c in off for e in ents(c)] == ["light.ceiling"]
    assert set(by_light(on)) == {"light.hue_ceiling", "light.lamp"}
    # the light reports off: no outside-change flag; the room is still on (accents lit)
    hass.states.async_set("light.ceiling", "off", WHITE, context=Context())
    await hass.async_block_till_done()
    assert "light.ceiling" not in data.engine.external
    assert data.engine.room_is_on(room["id"])
    assert data.engine.status()["rooms"][room["id"]]["on"]
    # the next scene (even a plan change, which only updates lights that are on) brings it back
    on.clear()
    await data.engine.async_apply_scene(room["id"], plain["id"], only_on=True)
    await hass.async_block_till_done()
    assert by_light(on)["light.ceiling"]["brightness_pct"] == 80


async def test_dim_uses_its_level_through_the_pipeline(hass: HomeAssistant):
    data = await setup(hass)
    on = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    scene, _, room = await _setup(hass, data, "dim", brightness=6)
    room["adjust_day"] = room["adjust_night"] = -3
    await add(data, "rooms", room)
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    got = by_light(on)
    assert got["light.ceiling"]["brightness_pct"] == 3  # 6 - 3
    assert got["light.hue_ceiling"]["brightness_pct"] == 12  # colour main untouched: 15 - 3
    assert got["light.lamp"]["brightness_pct"] == 37  # 40 - 3


async def test_same_is_todays_behaviour(hass: HomeAssistant):
    data = await setup(hass)
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    scene, _, room = await _setup(hass, data, "same", brightness=6)
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert not off and by_light(on)["light.ceiling"]["brightness_pct"] == 20


async def test_accent_white_only_not_affected(hass: HomeAssistant):
    data = await setup(hass)
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    scene, _, room = await _setup(hass, data, "off")
    room["roles"]["light.ceiling"] = "accent"
    await add(data, "rooms", room)
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert not off and "light.ceiling" in by_light(on)
