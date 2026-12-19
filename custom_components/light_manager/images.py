"""Scene pictures: a generated swatch, or a photo the user uploaded."""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import math
from pathlib import Path
import secrets
from typing import Any

from aiohttp import web

from homeassistant.components.http import KEY_AUTHENTICATED, HomeAssistantView
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .store import valid_id

IMAGE_URL = "/api/light_manager/scene_image/{scene_id}"
# 2.5 MB raw is about 3.4 MB as base64, under the websocket's 4 MiB message limit
MAX_UPLOAD = 2_500_000
TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
TOKENS_KEY = "photo_tokens"  # runtime store: scene id -> access token for its photo


def _sniff(raw: bytes) -> str | None:
    """The image type from the file's first bytes (JPEG, PNG or WebP)."""
    if raw[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    return None
SWATCH_VERSION = "9"  # bump when swatch_svg changes so browsers fetch the new picture


def image_dir(hass: HomeAssistant) -> Path:
    return Path(hass.config.path(".storage", "light_manager_images"))


def _photo_path(hass: HomeAssistant, scene_id: str, ext: str) -> Path:
    """Where a scene's photo lives; refuses ids that would point outside the image folder."""
    folder = image_dir(hass).resolve()
    path = (folder / f"{scene_id}.{ext}").resolve()
    if not valid_id("scenes", scene_id) or path.parent != folder:
        raise ValueError("Invalid scene id")
    return path


def photo_token(hass: HomeAssistant, scene_id: str) -> str | None:
    """The access token for a scene's photo (None when it has none)."""
    data = hass.data.get(DOMAIN)
    return (data.store.cache.get(TOKENS_KEY) or {}).get(scene_id) if data else None


def kelvin_to_rgb(k: float) -> tuple[int, int, int]:
    """Approximate RGB for a colour temperature.

    Algorithm by Tanner Helland, "How to Convert Temperature (K) to RGB" (2012),
    https://tannerhelland.com/2012/09/18/convert-temperature-rgb-algorithm-code.html
    """
    t = k / 100
    if t <= 66:
        r, g = 255.0, 99.47 * math.log(t) - 161.12
        b = 0.0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04
    else:
        r, g, b = 329.7 * (t - 60) ** -0.1332, 288.12 * (t - 60) ** -0.0755, 255.0
    return tuple(max(0, min(255, round(v))) for v in (r, g, b))  # type: ignore[return-value]


def part_rgb(part: dict[str, Any]) -> tuple[int, int, int]:
    """One RGB colour for a scene part: its first palette colour, its colour, or its white as RGB."""
    if part.get("type") == "dynamic" and part.get("palette"):
        return tuple(part["palette"][0])  # type: ignore[return-value]
    if part.get("color_mode") == "rgb" and part.get("rgb_color"):
        return tuple(part["rgb_color"])  # type: ignore[return-value]
    if part.get("color_temp_kelvin"):
        return kelvin_to_rgb(float(part["color_temp_kelvin"]))
    return (255, 214, 160)


def _mix(rgb: tuple[int, int, int] | list[int], weight: float) -> tuple[int, int, int]:
    """Mix a colour into the tiles' paper grey (#e6e6e3), the same soft colours as the panel's tiles."""
    return tuple(round(c * weight + p * (1 - weight)) for c, p in zip(rgb, (230, 230, 227)))  # type: ignore[return-value]


def _layer(part: dict[str, Any] | None, kelvin: float, gid: str) -> tuple[str, str]:
    """(defs, fill) for one half: a dynamic part's palette as a sideways band, else one colour."""
    if part and part.get("type") == "dynamic" and part.get("palette"):
        cols = [_mix(c, 0.72) for c in part["palette"][:5]]
        cols.append(cols[0])
        stops = "".join(f'<stop offset="{i / (len(cols) - 1):.2f}" stop-color="rgb{c}"/>' for i, c in enumerate(cols))
        return f'<linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="0">{stops}</linearGradient>', f"url(#{gid})"
    if part and part.get("color_mode") == "rgb" and part.get("rgb_color"):
        return "", f"rgb{_mix(part['rgb_color'], 0.72)}"
    return "", f"rgb{_mix(kelvin_to_rgb(float((part or {}).get('color_temp_kelvin') or kelvin)), 0.55)}"


def swatch_svg(scene: dict[str, Any]) -> str:
    """Two-tone scene picture: the top half is the main lights (their colour part when the
    scene has one for colour main lights, else the main white), the bottom half the accent lights; the halves
    fade together in the middle. A white arc around the edge shows the main brightness."""
    kelvin = float(scene.get("color_temp_kelvin") or 2700)
    mc = scene.get("main_colour") if isinstance(scene.get("main_colour"), dict) and scene["main_colour"] else None
    main_part = mc or (scene if scene.get("type") == "dynamic" or scene.get("color_mode") == "rgb" else {"color_temp_kelvin": kelvin})
    accent = scene.get("accent") if isinstance(scene.get("accent"), dict) and scene["accent"] else None
    top_defs, top_fill = _layer(main_part, kelvin, "t")
    bot_defs, bot_fill = _layer({**scene, **accent} if accent else main_part, kelvin, "b")
    level = max(0.0, min(1.0, (mc or scene).get("brightness", 100) / 100))
    fade = ('<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0.34" stop-color="#fff"/>'
            '<stop offset="0.66" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect width="256" height="256" fill="url(#f)"/></mask>')
    radius = 112
    circumference = 2 * math.pi * radius
    ring = (
        f'<circle cx="128" cy="128" r="{radius}" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="16"/>'
        f'<circle cx="128" cy="128" r="{radius}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" '
        f'stroke-dasharray="{circumference * level:.1f} {circumference:.1f}" transform="rotate(-90 128 128)"/>'
    )
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs>' + top_defs + bot_defs + fade + "</defs>"
            f'<rect width="256" height="256" fill="{bot_fill}"/><rect width="256" height="256" fill="{top_fill}" mask="url(#m)"/>'
            + ring + "</svg>")


def uploaded(hass: HomeAssistant, scene_id: str) -> Path | None:
    """The scene's uploaded photo file, if it has one (runs in the executor)."""
    for ext in TYPES.values():
        p = _photo_path(hass, scene_id, ext)
        if p.exists():
            return p
    return None


def picture_url(hass: HomeAssistant, scene: dict[str, Any]) -> str:
    """URL with a version so cards refresh when the scene or its photo changes; a photo's URL carries its token.
    Worked out once per scene per update (every room's entities ask for it)."""
    data = hass.data.get(DOMAIN)
    if data is None:
        return _picture_url(hass, scene)
    return data.engine.memoized(("picture_url", scene.get("id")), lambda: _picture_url(hass, scene))


def _picture_url(hass: HomeAssistant, scene: dict[str, Any]) -> str:
    key = repr(sorted((k, repr(v)) for k, v in scene.items() if k not in ("name", "icon")))
    version = hashlib.md5((SWATCH_VERSION + key + str(scene.get("photo") or "")).encode()).hexdigest()[:8]
    url = IMAGE_URL.format(scene_id=scene["id"]) + f"?v={version}"
    if scene.get("photo") and (token := photo_token(hass, scene["id"])):
        url += f"&token={token}"
    return url


class SceneImageView(HomeAssistantView):
    """Scene pictures. Generated swatches are public (cards and dashboards load them as plain <img>); an uploaded
    photo needs a logged-in request or its access token in the URL (?token=), like HA's image entities."""

    url = IMAGE_URL
    name = "api:light_manager:scene_image"
    requires_auth = False

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass

    async def get(self, request: web.Request, scene_id: str) -> web.Response:
        data = self.hass.data.get(DOMAIN)
        scene = data.store.get("scenes", scene_id) if data else None
        if not scene:
            return web.Response(status=404)
        headers = {"Cache-Control": "max-age=86400", "X-Content-Type-Options": "nosniff"}
        path = await self.hass.async_add_executor_job(uploaded, self.hass, scene_id) if valid_id("scenes", scene_id) else None
        if path:
            token = photo_token(self.hass, scene_id)
            given = request.query.get("token", "")
            if not request.get(KEY_AUTHENTICATED) and not (token and given.isascii() and hmac.compare_digest(given, token)):
                return web.Response(status=403)
            body = await self.hass.async_add_executor_job(path.read_bytes)
            ctype = next(t for t, e in TYPES.items() if path.suffix == f".{e}")
            return web.Response(body=body, content_type=ctype, headers={**headers, "Cache-Control": "private, no-store"})
        return web.Response(text=swatch_svg(scene), content_type="image/svg+xml", headers=headers)


def _set_token(hass: HomeAssistant, scene_id: str, token: str | None) -> None:
    store = hass.data[DOMAIN].store
    tokens = store.cache.setdefault(TOKENS_KEY, {})
    if token:
        tokens[scene_id] = token
    else:
        tokens.pop(scene_id, None)
    store.async_delay_save_cache()


async def async_save_upload(hass: HomeAssistant, scene_id: str, content_type: str, data_b64: str) -> None:
    """Store a scene's photo (a new access token each time); the caller saves the store."""
    if content_type not in TYPES:
        raise ValueError("Use a JPEG, PNG or WebP image")
    if len(data_b64) > MAX_UPLOAD * 4 // 3 + 8:
        raise ValueError("Image is larger than 2.5 MB")
    try:
        raw = base64.b64decode(data_b64, validate=True)
    except (binascii.Error, ValueError) as err:
        raise ValueError("The image data isn't valid base64") from err
    if len(raw) > MAX_UPLOAD:
        raise ValueError("Image is larger than 2.5 MB")
    kind = _sniff(raw)
    if kind is None:
        raise ValueError("The file isn't a JPEG, PNG or WebP image")
    if kind != content_type:
        raise ValueError("The file's contents don't match its type (JPEG, PNG or WebP)")
    paths = {ext: _photo_path(hass, scene_id, ext) for ext in TYPES.values()}

    def write() -> None:
        image_dir(hass).mkdir(parents=True, exist_ok=True)
        for p in paths.values():
            p.unlink(missing_ok=True)
        paths[TYPES[content_type]].write_bytes(raw)

    await hass.async_add_executor_job(write)
    _set_token(hass, scene_id, secrets.token_urlsafe(24))


async def async_delete_upload(hass: HomeAssistant, scene_id: str) -> None:
    """Remove a scene's photo and its access token."""
    paths = [_photo_path(hass, scene_id, ext) for ext in TYPES.values()]

    def rm() -> None:
        for p in paths:
            p.unlink(missing_ok=True)

    await hass.async_add_executor_job(rm)
    _set_token(hass, scene_id, None)
