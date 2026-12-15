"""Config flow: single instance, no options (everything is configured in the panel)."""

from homeassistant.config_entries import ConfigFlow

from .const import DOMAIN, PANEL_TITLE


class LightManagerConfigFlow(ConfigFlow, domain=DOMAIN):
    """One click to add the integration; a single instance (everything else is set up in the panel)."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title=PANEL_TITLE, data={})
        return self.async_show_form(step_id="user")
