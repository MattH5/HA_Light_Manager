"""Distinguish group indicators from trustworthy membership."""

from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.core import State, valid_entity_id


def looks_like_group(state: State | None) -> bool:
    """Exclude even malformed groups from the room's individual bulbs."""
    if state is None:
        return False
    attrs = state.attributes
    return bool(attrs.get("is_hue_group") or "entity_id" in attrs or "lights" in attrs)


def group_members(state: State) -> frozenset[str]:
    """Return the complete membership or none. Hue's lights field can hold names."""
    ids = state.attributes.get("entity_id")
    if state.state not in (STATE_ON, STATE_OFF) or not isinstance(ids, (list, set, frozenset)):
        return frozenset()
    # Dropping even one bad value could make a partial command look complete.
    if any(
        not isinstance(e, str)
        or not e.startswith("light.")
        or e != e.strip()
        or not valid_entity_id(e)
        or e == state.entity_id
        for e in ids
    ):
        return frozenset()
    members = frozenset(ids)
    return members if len(members) == len(ids) else frozenset()
