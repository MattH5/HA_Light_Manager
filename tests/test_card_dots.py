"""u5: the cards get each scene's colour temperature (`kelvin`) for whites, so the cards bundle can give it the same
dot colour as the panel (frontend/src/look.ts); colour scenes keep their colour hex."""

from custom_components.light_manager.defaults import SCENES
from custom_components.light_manager.select import _is_white, _shown_part


def test_shown_part_and_whites_for_every_default_scene():
    for name, spec in SCENES.items():
        part = _shown_part(spec)
        if spec.get("main_colour"):
            assert part == {**spec, **spec["main_colour"]}, name
        white = _is_white(part)
        coloured = (part.get("type") == "dynamic" and part.get("palette")) or (part.get("color_mode") == "rgb" and part.get("rgb_color"))
        assert white == (not coloured), name
    assert _is_white(_shown_part(SCENES["Bright"])) and _shown_part(SCENES["Bright"])["color_temp_kelvin"] == 5000
    assert not _is_white(_shown_part(SCENES["Party"]))  # a colour scene: its accent palette
    assert not _is_white(_shown_part(SCENES["Night light"]))  # colour main lights
