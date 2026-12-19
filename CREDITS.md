# Credits

Light Manager is original code, with these acknowledgements:

- **Colour temperature → RGB approximation** (scene swatches in the panel and the generated
  scene pictures): Tanner Helland, *How to Convert Temperature (K) to RGB: Algorithm and Sample
  Code* (2012), https://tannerhelland.com/2012/09/18/convert-temperature-rgb-algorithm-code.html.
  Used in `frontend/src/util.ts` (`kelvinToRgb`) and `custom_components/light_manager/images.py`
  (`kelvin_to_rgb`).
- **Lit** (BSD-3-Clause), https://lit.dev — the panel's web-component framework, bundled into
  `custom_components/light_manager/frontend/light-manager-panel.js`.
- **Material Design Icons** (Apache-2.0), https://pictogrammers.com — a few icon paths are inlined in the
  dashboard cards (`frontend/src/cards/`); the panel uses Home Assistant's own `ha-icon`.
- **esbuild** (MIT) and **TypeScript** (Apache-2.0) — build tools only, not shipped.
- **Home Assistant** (Apache-2.0) — the integration follows Home Assistant's documented developer
  APIs and patterns (config entries, entity platforms, websocket commands, custom panels); tests use
  `pytest-homeassistant-custom-component` (MIT).
- Dashboard examples target third-party cards by their authors: Hue-Like Light Card (Gh61),
  Bubble Card (Clooos), Mushroom (piitaya). Light Manager does not include their code.

The integration includes the [Lit BSD notice](custom_components/light_manager/licenses/Lit.txt)
for the panel and card bundles and the [Apache licence](custom_components/light_manager/licenses/Material-Design-Icons.txt)
for Material Design Icons. The integration also includes a [copy of its MIT licence](custom_components/light_manager/licenses/Light-Manager.txt).
The [Light Manager icon](tools/brand.svg) is original artwork distributed under the same licence.
The interface screenshots use fictional rooms and controls.
