#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Anime Blender 4.2 Sculptor & Homies Engineer
=========================================================================
Rebuilds Awakened Big Mom's Twin Emperor Homies 100% 1:1 faithful to Toei One Piece Anime
(Whole Cake Island & Wano Onigashima Rooftop Ep. 1015+):

1. Prometheus (Heavenly Sun Homie):
   Output: /home/mhai/One piece game/public/models/familiars/prometheus_anime.glb
   - `PromCore`: Opaque glowing smooth UV sphere (r = 0.56m) with 1024x1024 Toei Anime UV Texture:
     * Rich radial anime sun gradient (#ffe135 golden-yellow center -> #ff6a00 fiery tangerine rim)
     * Wide crazed round white anime eyes (#ffffff) outlined in bold charcoal-black manga ink (#1a0500)
       with intense pinpoint black pupils
     * Fierce flame-licked scowling golden eyebrows edged with crimson-black ink
     * Vivid crimson-red circular Oda cheek blushes (#e11d48)
     * Massive ear-to-ear sinister crescent Oda grin with interlocking sharp white-yellow triangular
       anime fangs outlined in crisp black manga ink
   - `PromCoronaInner` & `PromCoronaOuter`: 3D sculpted wavy S-curved One Piece solar flame tongues
     with broad overlapping bases + volumetric 3D crown plumes (counter-rotatable at 60 FPS!)
   - Inverted-hull dark crimson-ink outline shells (`#2a0600`)

2. Zeus (Emperor Thundercloud Homie):
   Output: /home/mhai/One piece game/public/models/familiars/zeus_anime.glb
   - `ZeusCloudBody`: Seamless pillowy cumulus cloud (~1.35m wide x 0.82m tall x 0.95m deep,
     zero sphere-intersection seams!) with 1024x1024 Hand-Painted Toei Anime UV Texture:
     * Fluffy creamy-white cloud base (#f9fbff) + soft cel-shaded periwinkle-lavender underside (#dbe4ff)
     * Cute/cheeky vertical oval black anime eyes with crisp white specular catchlights
     * Tiny cloud button nose, soft rosy-pink cheek blush ovals (#fda4af), cheerful curved Oda smile
   - `ZeusCap`: Jauntily tilted sculpted 6-panel domed baseball cap with alternating berry-crimson
     (#d61f5a) & pure white (#ffffff) vertical panels, top button finial, and curved golden-yellow
     (#facc15) baseball visor brim with dark anime edge ink
   - Inverted-hull dark-navy manga ink outline shells (`#1e1b4b`)

Coordinate Convention (matches all GRAND BATTLE GROUDS GLBs with `export_yup=True`):
  - Forward : -Y in Blender  (+Z in glTF / Three.js)
  - Right/Left : +X / -X
  - Up      : +Z in Blender  (+Y in glTF / Three.js)

Run headless:
  /home/mhai/.local/bin/blender --background --python "/home/mhai/One piece game/scripts/build_bigmom_homies_anime.py" -- --render-preview
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
FAMILIARS_DIR = PROJECT_ROOT / "public/models/familiars"
PROMETHEUS_GLB = FAMILIARS_DIR / "prometheus_anime.glb"
ZEUS_GLB = FAMILIARS_DIR / "zeus_anime.glb"
BIGMOM_AWAKENED_GLB = PROJECT_ROOT / "public/models/heroes/bigmom_awakened.glb"

DEFAULT_CONTACT_SHEET = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/bigmom_homies_anime_v2.png"
)


# ---------------------------------------------------------------------------
# Vectorized NumPy SDF & Color Helpers
# ---------------------------------------------------------------------------
def hex_rgb(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (
        int(h[0:2], 16) / 255.0,
        int(h[2:4], 16) / 255.0,
        int(h[4:6], 16) / 255.0,
    )


def srgb_to_linear_rgb(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    def conv(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (conv(rgb[0]), conv(rgb[1]), conv(rgb[2]))


def smoothstep(edge0: float | np.ndarray, edge1: float | np.ndarray, x: np.ndarray) -> np.ndarray:
    denom = np.asarray(edge1, dtype=np.float32) - np.asarray(edge0, dtype=np.float32)
    safe_denom = np.where(np.abs(denom) < 1e-6, np.where(denom < 0.0, -1e-6, 1e-6), denom)
    t = np.clip((x - edge0) / safe_denom, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blend_layer(
    canvas: np.ndarray,
    color: tuple[float, float, float] | np.ndarray,
    alpha: np.ndarray,
) -> np.ndarray:
    """Alpha-composites `color` (RGB in sRGB 0..1) over `canvas` (H, W, 3) using `alpha` (H, W)."""
    a = np.clip(alpha, 0.0, 1.0)[..., None]
    if isinstance(color, tuple):
        col_arr = np.array(color, dtype=np.float32)[None, None, :]
    else:
        col_arr = color
    return canvas * (1.0 - a) + col_arr * a


def sdf_segment(
    px: np.ndarray,
    py: np.ndarray,
    ax: float,
    ay: float,
    bx: float,
    by: float,
) -> np.ndarray:
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    denom = max(1e-7, vx * vx + vy * vy)
    t = np.clip((wx * vx + wy * vy) / denom, 0.0, 1.0)
    dx = wx - t * vx
    dy = wy - t * vy
    return np.sqrt(dx * dx + dy * dy)


def sdf_polygon(px: np.ndarray, py: np.ndarray, verts: list[tuple[float, float]]) -> np.ndarray:
    """Exact vectorized 2D signed distance field for an arbitrary closed polygon (negative inside)."""
    n = len(verts)
    vx0, vy0 = verts[0]
    d2 = (px - vx0) ** 2 + (py - vy0) ** 2
    inside = np.zeros_like(px, dtype=bool)

    for i in range(n):
        x1, y1 = verts[i]
        x2, y2 = verts[(i + 1) % n]
        ex, ey = x2 - x1, y2 - y1
        wx, wy = px - x1, py - y1
        elen2 = max(1e-8, ex * ex + ey * ey)
        b = np.clip((wx * ex + wy * ey) / elen2, 0.0, 1.0)
        dx = wx - ex * b
        dy = wy - ey * b
        d2 = np.minimum(d2, dx * dx + dy * dy)

        c1 = py >= y1
        c2 = py < y2
        c3 = ex * wy > ey * wx
        flip = (c1 & c2 & c3) | ((~c1) & (~c2) & (~c3))
        inside ^= flip

    sign = np.where(inside, -1.0, 1.0)
    return sign * np.sqrt(d2)


def make_packed_image(name: str, rgba: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    h, w, _ = rgba.shape
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    flat = np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel()
    img.pixels.foreach_set(flat)
    img.pack()
    return img


# ---------------------------------------------------------------------------
# 1. PROMETHEUS 1024x1024 TOEI ANIME UV TEXTURES
# ---------------------------------------------------------------------------
def build_prometheus_textures() -> dict[str, bpy.types.Image]:
    """
    Generates 1024x1024 Toei Anime Prometheus Core UV Texture (Albedo + Self-Masking Emissive)
    and 512x512 Inner/Outer Solar Flame Gradient Textures.

    Azimuthal Spherical Mapping around front pole (0, -1, 0):
      r_uv = 0.48 * (theta / pi), phi = atan2(nz, nx)
      -> recovers exact orthographic unit normal (nx, ny, nz) at every pixel so circles,
         brows, cheeks, and interlocking fangs render with ZERO spherical distortion!
    """
    size = 1024
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (cols + 0.5) / float(size)
    v = (rows + 0.5) / float(size)

    du = u - 0.5
    dv = v - 0.5
    r_uv = np.sqrt(du * du + dv * dv)
    theta = np.clip((r_uv / 0.48) * math.pi, 0.0, math.pi)
    phi = np.arctan2(dv, du)

    sin_t = np.sin(theta)
    nx = sin_t * np.cos(phi)
    ny = -np.cos(theta)  # -1.0 at dead-front center, 0.0 at limb equator, +1.0 at back pole
    nz = sin_t * np.sin(phi)

    front_mask = smoothstep(-0.04, -0.14, ny)  # 1.0 on front hemisphere, 0.0 near rim/back
    aa = 0.0045  # Crisp 1024px anti-aliasing width in orthographic normal space

    # --- A. Rich Radial Anime Sun Gradient (#ffe135 center -> #ff6a00 fiery tangerine rim) ---
    limb = np.clip(1.0 - np.maximum(0.0, -ny), 0.0, 1.0)
    back_blend = smoothstep(-0.05, 0.55, ny)

    c_hot = np.array(hex_rgb("#fff168"), dtype=np.float32)
    c_gold = np.array(hex_rgb("#ffe135"), dtype=np.float32)
    c_amber = np.array(hex_rgb("#ff9505"), dtype=np.float32)
    c_tang = np.array(hex_rgb("#ff6200"), dtype=np.float32)
    c_rim = np.array(hex_rgb("#e63b00"), dtype=np.float32)

    canvas = np.zeros((size, size, 3), dtype=np.float32) + c_gold[None, None, :]
    # Upper-center anime solar core highlight
    hot_dist = np.sqrt((nx + 0.06) ** 2 + (nz - 0.14) ** 2)
    canvas = blend_layer(canvas, c_hot, (1.0 - smoothstep(0.05, 0.46, hot_dist)) * front_mask * 0.65)
    canvas = blend_layer(canvas, c_amber, smoothstep(0.18, 0.62, limb))
    canvas = blend_layer(canvas, c_tang, smoothstep(0.50, 0.88, limb))
    canvas = blend_layer(canvas, c_rim, np.maximum(smoothstep(0.82, 1.0, limb) * 0.72, back_blend * 0.65))

    # Subtle hand-drawn radial solar corona flicker streaks near outer rim
    ray_wave = 0.5 + 0.5 * np.sin(phi * 18.0 + np.sin(phi * 7.0) * 0.8)
    rim_band = smoothstep(0.45, 0.85, limb) * (1.0 - back_blend * 0.6)
    canvas = blend_layer(canvas, hex_rgb("#ffb703"), ray_wave * rim_band * 0.22)

    ink_color = hex_rgb("#1a0500")
    ink_darkness = np.zeros((size, size), dtype=np.float32)

    # --- B. Two Vivid Crimson-Red Circular Oda Cheek Blushes (#e11d48 / #dc2626) ---
    ax = np.abs(nx)
    cheek_dx = (ax - 0.635) / 0.112
    cheek_dy = (nz + 0.025) / 0.104
    cheek_d = np.sqrt(cheek_dx * cheek_dx + cheek_dy * cheek_dy)
    cheek_rim = (1.0 - smoothstep(1.0 - 0.08, 1.0 + 0.05, cheek_d)) * front_mask
    cheek_fill = (1.0 - smoothstep(0.88, 0.96, cheek_d)) * front_mask
    cheek_hi = (1.0 - smoothstep(0.15, 0.65, np.sqrt(((ax - 0.62) / 0.06) ** 2 + ((nz - 0.00) / 0.05) ** 2))) * front_mask
    canvas = blend_layer(canvas, hex_rgb("#7f091d"), cheek_rim * 0.55)
    canvas = blend_layer(canvas, hex_rgb("#e11d48"), cheek_fill * 0.95)
    canvas = blend_layer(canvas, hex_rgb("#ff5c7c"), cheek_hi * 0.42)

    # --- C. Massive Ear-to-Ear Sinister Crescent Oda Grin + Interlocking Sharp Fangs ---
    mouth_w = 0.575
    ux = np.clip(nx / mouth_w, -1.2, 1.2)
    z_top = -0.095 + 0.155 * (ux * ux)
    z_bot = -0.495 + 0.555 * (ux * ux)

    in_x = np.abs(nx) <= mouth_w + 0.03
    # Signed distance approximation to crescent mouth region
    mouth_h = np.maximum(0.001, z_top - z_bot)
    d_mouth_raw = np.maximum(nz - z_top, z_bot - nz)
    corner_dist = np.sqrt((np.abs(nx) - mouth_w) ** 2 + (nz - (-0.095 + 0.155)) ** 2)
    d_mouth = np.where(np.abs(nx) <= mouth_w, d_mouth_raw, corner_dist)

    lip_outer_w = 0.026
    mouth_outer_mask = (1.0 - smoothstep(-aa, aa, d_mouth - lip_outer_w)) * front_mask
    mouth_inner_mask = (1.0 - smoothstep(-aa, aa, d_mouth)) * front_mask * in_x

    # Outer manga ink lip border
    canvas = blend_layer(canvas, ink_color, mouth_outer_mask)
    ink_darkness = np.maximum(ink_darkness, mouth_outer_mask)

    # Deep dark burgundy-black mouth interior (#1f0308 -> #3f0713)
    throat_glow = np.clip(1.0 - np.abs(nx) / 0.52, 0.0, 1.0) * np.clip((z_top - nz) / 0.35, 0.0, 1.0)
    cavity_rgb = (
        np.array(hex_rgb("#1c0206"), dtype=np.float32)[None, None, :] * (1.0 - 0.45 * throat_glow[..., None])
        + np.array(hex_rgb("#450814"), dtype=np.float32)[None, None, :] * (0.45 * throat_glow[..., None])
    )
    canvas = blend_layer(canvas, cavity_rgb, mouth_inner_mask)
    ink_darkness = np.where(mouth_inner_mask > 0.5, 0.72, ink_darkness)

    # Bold Sharp Interlocking White-Yellow Triangular Anime Fangs (Upper & Lower Rows!)
    tooth_fill_mask = np.zeros((size, size), dtype=np.float32)
    tooth_root_tint = np.zeros((size, size), dtype=np.float32)
    tooth_ink_mask = np.zeros((size, size), dtype=np.float32)

    # 7 Upper Fangs pointing DOWN
    n_upper = 7
    u_edges = np.linspace(-0.53, 0.53, n_upper + 1)
    for i in range(n_upper):
        x0, x1 = float(u_edges[i]), float(u_edges[i + 1])
        xm = 0.5 * (x0 + x1)
        ux0, ux1, uxm = x0 / mouth_w, x1 / mouth_w, xm / mouth_w
        zt0 = -0.095 + 0.155 * ux0 * ux0 + 0.012
        zt1 = -0.095 + 0.155 * ux1 * ux1 + 0.012
        ztm = -0.095 + 0.155 * uxm * uxm
        zbm = -0.495 + 0.555 * uxm * uxm
        h_loc = max(0.03, ztm - zbm)
        tip_x = xm * 0.96
        tip_z = ztm - h_loc * 0.60
        sd = sdf_polygon(nx, nz, [(x0, zt0), (x1, zt1), (tip_x, tip_z)])
        t_out = 1.0 - smoothstep(-aa, aa, sd)
        t_in = 1.0 - smoothstep(-aa, aa, sd + 0.014)
        tooth_ink_mask = np.maximum(tooth_ink_mask, t_out)
        tooth_fill_mask = np.maximum(tooth_fill_mask, t_in)
        root_f = np.clip((nz - tip_z) / max(0.02, ztm - tip_z), 0.0, 1.0)
        tooth_root_tint = np.where(t_in > 0.5, root_f, tooth_root_tint)

    # 6 Interlocking Lower Fangs pointing UP into the gaps!
    n_lower = 6
    l_edges = np.linspace(-0.46, 0.46, n_lower + 1)
    for i in range(n_lower):
        x0, x1 = float(l_edges[i]), float(l_edges[i + 1])
        xm = 0.5 * (x0 + x1)
        ux0, ux1, uxm = x0 / mouth_w, x1 / mouth_w, xm / mouth_w
        zb0 = -0.495 + 0.555 * ux0 * ux0 - 0.012
        zb1 = -0.495 + 0.555 * ux1 * ux1 - 0.012
        ztm = -0.095 + 0.155 * uxm * uxm
        zbm = -0.495 + 0.555 * uxm * uxm
        h_loc = max(0.03, ztm - zbm)
        tip_x = xm * 0.97
        tip_z = zbm + h_loc * 0.56
        sd = sdf_polygon(nx, nz, [(x0, zb0), (tip_x, tip_z), (x1, zb1)])
        t_out = 1.0 - smoothstep(-aa, aa, sd)
        t_in = 1.0 - smoothstep(-aa, aa, sd + 0.013)
        tooth_ink_mask = np.maximum(tooth_ink_mask, t_out)
        tooth_fill_mask = np.maximum(tooth_fill_mask, t_in)
        root_f = np.clip((tip_z - nz) / max(0.02, tip_z - zbm), 0.0, 1.0)
        tooth_root_tint = np.where(t_in > 0.5, root_f, tooth_root_tint)

    # Clip teeth strictly inside mouth cavity and re-stroke lip outline for razor crispness
    tooth_ink_clipped = tooth_ink_mask * mouth_inner_mask
    tooth_fill_clipped = tooth_fill_mask * mouth_inner_mask
    canvas = blend_layer(canvas, ink_color, tooth_ink_clipped)
    tooth_rgb = (
        np.array(hex_rgb("#ffffff"), dtype=np.float32)[None, None, :] * (1.0 - 0.25 * tooth_root_tint[..., None])
        + np.array(hex_rgb("#fef08a"), dtype=np.float32)[None, None, :] * (0.25 * tooth_root_tint[..., None])
    )
    canvas = blend_layer(canvas, tooth_rgb, tooth_fill_clipped)
    ink_darkness = np.where(tooth_fill_clipped > 0.5, 0.0, np.maximum(ink_darkness, tooth_ink_clipped))

    # Re-apply crisp outer lip contour ring + sinister Oda grin corner crease ticks
    lip_ring = np.clip(mouth_outer_mask - (1.0 - smoothstep(-aa, aa, d_mouth + 0.004)) * in_x, 0.0, 1.0)
    for sgn in (-1.0, 1.0):
        d_tick = sdf_segment(nx, nz, sgn * 0.555, 0.095, sgn * 0.605, 0.030)
        tick_m = (1.0 - smoothstep(0.010, 0.010 + aa, d_tick)) * front_mask
        lip_ring = np.maximum(lip_ring, tick_m)
    canvas = blend_layer(canvas, ink_color, lip_ring)
    ink_darkness = np.maximum(ink_darkness, lip_ring)

    # --- D. Two Large Wide Crazed Round White Anime Eyes + Pinpoint Black Pupils ---
    for sgn in (-1.0, 1.0):
        ecx = sgn * 0.285
        ecz = 0.175
        ang = -sgn * 0.16
        ca, sa = math.cos(ang), math.sin(ang)
        ex = (nx - ecx) * ca - (nz - ecz) * sa
        ez = (nx - ecx) * sa + (nz - ecz) * ca

        rx, rz = 0.162, 0.148
        ed = (np.sqrt((ex / rx) ** 2 + (ez / rz) ** 2) - 1.0) * min(rx, rz)
        eye_ink = (1.0 - smoothstep(-aa, aa, ed - 0.025)) * front_mask
        eye_white = (1.0 - smoothstep(-aa, aa, ed)) * front_mask

        canvas = blend_layer(canvas, ink_color, eye_ink)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), eye_white)
        # Subtle warm upper-sclera anime shadow right under scowling brow
        sclera_shade = eye_white * smoothstep(0.04, 0.13, ez)
        canvas = blend_layer(canvas, hex_rgb("#fde68a"), sclera_shade * 0.35)
        ink_darkness = np.where(eye_white > 0.5, 0.0, np.maximum(ink_darkness, eye_ink))

        # Tiny intense pinpoint charcoal-black pupil (crazed Oda stare!)
        px_c = sgn * 0.252
        pz_c = 0.162
        pd = np.sqrt(((nx - px_c) / 0.031) ** 2 + ((nz - pz_c) / 0.035) ** 2) - 1.0
        pupil_m = (1.0 - smoothstep(-0.08, 0.08, pd)) * eye_white
        canvas = blend_layer(canvas, hex_rgb("#120200"), pupil_m)
        ink_darkness = np.maximum(ink_darkness, pupil_m)

        # Crazed Oda under-eye wrinkle arc
        ud = np.abs(np.sqrt(((ex) / 0.155) ** 2 + ((ez + 0.035) / 0.155) ** 2) - 1.0)
        under_arc = (1.0 - smoothstep(0.04, 0.07, ud)) * (ez < -0.11) * (np.abs(ex) < 0.12) * front_mask
        canvas = blend_layer(canvas, ink_color, under_arc * 0.85)
        ink_darkness = np.maximum(ink_darkness, under_arc * 0.85)

    # --- E. Fierce Flame-Licked Scowling Golden Eyebrows Edged with Crimson-Black Ink ---
    brow_base_poly = [
        (0.035, 0.225),
        (0.160, 0.275),
        (0.285, 0.340),
        (0.430, 0.425),
        (0.565, 0.525),
        (0.485, 0.530),
        (0.515, 0.585),  # Outer flame lick 3
        (0.395, 0.505),
        (0.410, 0.555),  # Mid flame lick 2
        (0.275, 0.445),
        (0.280, 0.495),  # Inner flame lick 1
        (0.145, 0.375),
        (0.030, 0.290),
    ]
    for sgn in (-1.0, 1.0):
        b_pts = [(sgn * x, z) for (x, z) in brow_base_poly]
        if sgn < 0.0:
            b_pts = list(reversed(b_pts))
        sd_b = sdf_polygon(nx, nz, b_pts)
        b_ink = (1.0 - smoothstep(-aa, aa, sd_b - 0.020)) * front_mask
        b_crimson = (1.0 - smoothstep(-aa, aa, sd_b - 0.007)) * front_mask
        b_gold = (1.0 - smoothstep(-aa, aa, sd_b + 0.005)) * front_mask

        canvas = blend_layer(canvas, ink_color, b_ink)
        canvas = blend_layer(canvas, hex_rgb("#dc2626"), b_crimson)
        canvas = blend_layer(canvas, hex_rgb("#fff04d"), b_gold)
        ink_darkness = np.where(b_gold > 0.5, 0.0, np.maximum(ink_darkness, b_ink * 0.95))

    # Nose-bridge scowl creases between eyebrows
    for sgn in (-1.0, 1.0):
        d_sc = sdf_segment(nx, nz, sgn * 0.022, 0.195, sgn * 0.032, 0.255)
        sc_m = (1.0 - smoothstep(0.008, 0.008 + aa, d_sc)) * front_mask
        canvas = blend_layer(canvas, ink_color, sc_m * 0.85)
        ink_darkness = np.maximum(ink_darkness, sc_m * 0.85)

    alpha_ch = np.ones((size, size, 1), dtype=np.float32)
    prom_albedo = make_packed_image(
        "Tex_Prometheus_Core_Albedo",
        np.concatenate([canvas, alpha_ch], axis=-1),
        "sRGB",
    )
    # Self-masking emissive map so black manga ink lines stay pitch-black (0 emission!) while sun & teeth glow!
    emissive_rgb = canvas * (1.0 - np.clip(ink_darkness, 0.0, 1.0))[..., None]
    prom_emissive = make_packed_image(
        "Tex_Prometheus_Core_Emissive",
        np.concatenate([emissive_rgb, alpha_ch], axis=-1),
        "sRGB",
    )

    # --- F. 512x512 Inner & Outer Solar Corona Flame UV Textures ---
    fsize = 512
    frows, fcols = np.mgrid[0:fsize, 0:fsize].astype(np.float32)
    fu = (fcols + 0.5) / float(fsize)  # 0..1 across flame tongue width
    fv = (frows + 0.5) / float(fsize)  # 0 (root) -> 1 (curled tip)

    center_rib = 1.0 - np.clip(np.abs(fu - 0.5) * 2.0, 0.0, 1.0)
    flame_streak = smoothstep(0.25, 0.85, center_rib * (1.0 - 0.45 * fv))

    # Inner Golden Flame (#fff799 core -> #fde047 body -> #ff7b00 tip/edges)
    in_c = np.zeros((fsize, fsize, 3), dtype=np.float32) + np.array(hex_rgb("#fde047"), dtype=np.float32)
    in_c = blend_layer(in_c, hex_rgb("#ff8800"), smoothstep(0.35, 0.96, fv))
    in_c = blend_layer(in_c, hex_rgb("#fff9a6"), flame_streak * (1.0 - smoothstep(0.45, 0.92, fv)))
    fa = np.ones((fsize, fsize, 1), dtype=np.float32)
    flame_inner_tex = make_packed_image("Tex_Prometheus_FlameInner", np.concatenate([in_c, fa], axis=-1), "sRGB")

    # Outer Blazing Orange-Crimson Flame (#ffb700 root -> #ff5500 mid -> #dc2626 tip & edges)
    out_c = np.zeros((fsize, fsize, 3), dtype=np.float32) + np.array(hex_rgb("#ff6600"), dtype=np.float32)
    out_c = blend_layer(out_c, hex_rgb("#ffb703"), (1.0 - smoothstep(0.0, 0.45, fv)) * 0.88)
    out_c = blend_layer(out_c, hex_rgb("#dc2626"), smoothstep(0.48, 0.95, fv))
    out_c = blend_layer(out_c, hex_rgb("#b91c1c"), smoothstep(0.75, 1.0, 1.0 - center_rib) * 0.45)
    out_c = blend_layer(out_c, hex_rgb("#ffe135"), flame_streak * (1.0 - smoothstep(0.15, 0.65, fv)) * 0.65)
    flame_outer_tex = make_packed_image("Tex_Prometheus_FlameOuter", np.concatenate([out_c, fa], axis=-1), "sRGB")

    return {
        "core_albedo": prom_albedo,
        "core_emissive": prom_emissive,
        "flame_inner": flame_inner_tex,
        "flame_outer": flame_outer_tex,
    }


# ---------------------------------------------------------------------------
# 2. ZEUS 1024x1024 TOEI ANIME CLOUD & CAP UV TEXTURES
# ---------------------------------------------------------------------------
def build_zeus_textures() -> dict[str, bpy.types.Image]:
    """
    Generates:
      1. 1024x1024 Toei Anime Zeus Cumulus Cloud Body Texture:
         - Fluffy creamy-white (#f9fbff) upper dome + soft cel-shaded periwinkle-lavender (#dbe4ff) underside
         - Cute/cheeky vertical oval black anime eyes with crisp white catchlights
         - Tiny cloud button nose, rosy-pink cheek blush ovals (#fda4af), cheerful curved Oda smile
      2. 512x512 Toei Anime Zeus Baseball Cap Texture:
         - Upper half (v in 0.25..1.0): polar 6-panel alternating berry-crimson (#d61f5a) & pure white (#ffffff)
           vertical baseball cap panels with crisp dark manga stitch seams (#1e1b4b)
         - Lower strip (v in 0.0..0.24): vibrant golden-yellow (#facc15) visor brim with dark edge stitch!
    """
    size = 1024
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (cols + 0.5) / float(size)
    v = (rows + 0.5) / float(size)

    du = u - 0.5
    dv = v - 0.5
    r_uv = np.sqrt(du * du + dv * dv)
    theta = np.clip((r_uv / 0.47) * math.pi, 0.0, math.pi)
    phi = np.arctan2(dv, du)

    sin_t = np.sin(theta)
    nx = sin_t * np.cos(phi)  # Normalized ellipsoid X (-1..+1 across 1.35m width)
    ny = -np.cos(theta)       # -1 at front belly, +1 at rear tail
    nz = sin_t * np.sin(phi)  # Normalized ellipsoid Z (-1..+1 across 0.82m height)

    front_mask = smoothstep(-0.08, -0.22, ny)
    aa = 0.0042

    # --- A. Creamy-White Cumulus Base (#f9fbff) + Cel-Shaded Periwinkle-Lavender Underside (#dbe4ff) ---
    c_top_hi = np.array(hex_rgb("#ffffff"), dtype=np.float32)
    c_cream = np.array(hex_rgb("#f9fbff"), dtype=np.float32)
    c_shade1 = np.array(hex_rgb("#e1e9ff"), dtype=np.float32)
    c_shade2 = np.array(hex_rgb("#ccd8ff"), dtype=np.float32)

    canvas = np.zeros((size, size, 3), dtype=np.float32) + c_cream[None, None, :]
    canvas = blend_layer(canvas, c_top_hi, smoothstep(0.15, 0.55, nz) * 0.85)

    # Soft wavy anime cel-shadow line along lower cloud belly
    cel_wave = 0.045 * np.cos(nx * 7.5)
    under_mask1 = smoothstep(-0.14 + cel_wave, -0.28 + cel_wave, nz)
    under_mask2 = smoothstep(-0.48 + cel_wave, -0.68 + cel_wave, nz)
    canvas = blend_layer(canvas, c_shade1, under_mask1 * 0.92)
    canvas = blend_layer(canvas, c_shade2, under_mask2 * 0.75)

    # Delicate Toei cumulus puff contour crescents on outer lower cheeks
    for sgn in (-1.0, 1.0):
        cd = np.abs(np.sqrt(((nx - sgn * 0.52) / 0.18) ** 2 + ((nz + 0.12) / 0.20) ** 2) - 1.0)
        puff_arc = (1.0 - smoothstep(0.03, 0.08, cd)) * (nz < -0.14) * (sgn * nx > 0.44) * front_mask
        canvas = blend_layer(canvas, hex_rgb("#c3d1fa"), puff_arc * 0.55)

    # Outer back-pole seam-free blend
    back_pole = smoothstep(0.41, 0.47, r_uv)
    canvas = blend_layer(canvas, hex_rgb("#eef2ff"), back_pole)

    ink_navy = hex_rgb("#13102b")
    face_ink_mask = np.zeros((size, size), dtype=np.float32)

    # --- B. Soft Rosy-Pink Anime Cheek Blush Ovals (#fda4af) — Bold Oda Mascot Readability ---
    for sgn in (-1.0, 1.0):
        bx = (nx - sgn * 0.385) / 0.105
        bz = (nz + 0.068) / 0.062
        bd = np.sqrt(bx * bx + bz * bz)
        blush_soft = (1.0 - smoothstep(0.42, 1.05, bd)) * front_mask
        blush_core = (1.0 - smoothstep(0.0, 0.74, bd)) * front_mask
        canvas = blend_layer(canvas, hex_rgb("#fda4af"), blush_soft * 0.88)
        canvas = blend_layer(canvas, hex_rgb("#fb7185"), blush_core * 0.52)

        # 3 delicate anime diagonal pink blush ticks inside each cheek oval
        for k in (-1, 0, 1):
            tx = sgn * 0.385 + k * 0.028
            tz = -0.068
            dt = sdf_segment(nx, nz, tx - 0.008, tz - 0.020, tx + 0.008, tz + 0.020)
            tick = (1.0 - smoothstep(0.004, 0.0075, dt)) * (bd < 0.86) * front_mask
            canvas = blend_layer(canvas, hex_rgb("#f43f5e"), tick * 0.62)

    # --- C. Cute / Cheeky Vertical Oval Black Anime Eyes + Crisp White Catchlights ---
    for sgn in (-1.0, 1.0):
        ecx = sgn * 0.215
        ecz = 0.082
        rx, rz = 0.058, 0.106
        ed = (np.sqrt(((nx - ecx) / rx) ** 2 + ((nz - ecz) / rz) ** 2) - 1.0) * rx
        eye_m = (1.0 - smoothstep(-aa, aa, ed)) * front_mask
        canvas = blend_layer(canvas, ink_navy, eye_m)
        face_ink_mask = np.maximum(face_ink_mask, eye_m)

        # Upper-left crisp white specular catchlight oval
        hl_x = ecx - 0.014
        hl_z = ecz + 0.038
        hd = np.sqrt(((nx - hl_x) / 0.020) ** 2 + ((nz - hl_z) / 0.031) ** 2) - 1.0
        hl_m = (1.0 - smoothstep(-0.08, 0.10, hd)) * eye_m
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), hl_m)
        face_ink_mask = np.where(hl_m > 0.5, 0.0, face_ink_mask)

        # Tiny lower-right sparkle dot
        sp_x = ecx + 0.015
        sp_z = ecz - 0.042
        spd = np.sqrt(((nx - sp_x) / 0.010) ** 2 + ((nz - sp_z) / 0.012) ** 2) - 1.0
        sp_m = (1.0 - smoothstep(-0.10, 0.15, spd)) * eye_m
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), sp_m * 0.94)

        # Expressive cute/cheeky curved anime brow ridge above eye
        br_z = 0.235 - 1.05 * (nx - sgn * 0.205) ** 2 + sgn * (nx - sgn * 0.215) * (-sgn * 0.09)
        br_d = np.abs(nz - br_z)
        br_in = (np.abs(nx - sgn * 0.215) < 0.068) & (front_mask > 0.5)
        br_m = (1.0 - smoothstep(0.0075, 0.0075 + aa, br_d)) * smoothstep(0.070, 0.046, np.abs(nx - sgn * 0.215)) * br_in
        canvas = blend_layer(canvas, ink_navy, br_m * 0.88)
        face_ink_mask = np.maximum(face_ink_mask, br_m * 0.88)

    # --- D. Tiny Cloud Button Nose (Right Between / Slightly Below Eyes) ---
    nose_cx, nose_cz = 0.0, -0.004
    nrx, nrz = 0.036, 0.027
    nd = (np.sqrt(((nx - nose_cx) / nrx) ** 2 + ((nz - nose_cz) / nrz) ** 2) - 1.0) * nrz
    nose_ink = (1.0 - smoothstep(-aa, aa, nd - 0.0085)) * (nz > nose_cz - 0.018) * front_mask
    nose_fill = (1.0 - smoothstep(-aa, aa, nd)) * front_mask
    nose_shade = nose_fill * smoothstep(nose_cz + 0.005, nose_cz - 0.022, nz)
    canvas = blend_layer(canvas, ink_navy, nose_ink * 0.92)
    canvas = blend_layer(canvas, hex_rgb("#ffffff"), nose_fill)
    canvas = blend_layer(canvas, hex_rgb("#cdd8fa"), nose_shade * 0.65)
    face_ink_mask = np.maximum(face_ink_mask, np.clip(nose_ink - nose_fill, 0.0, 1.0))

    # --- E. Expressive Cheerful / Smug Curved Oda Smile ---
    smile_w = 0.175
    smile_curve = -0.148 + 2.15 * (nx * nx)
    d_smile = np.abs(nz - smile_curve)
    x_fade = 1.0 - smoothstep(smile_w - 0.014, smile_w + 0.006, np.abs(nx))
    smile_m = (1.0 - smoothstep(0.0105, 0.0105 + aa, d_smile)) * x_fade * front_mask
    # Cute Oda corner cheek-dimple ticks
    for sgn in (-1.0, 1.0):
        cx_end = sgn * smile_w
        cz_end = -0.148 + 2.15 * (smile_w * smile_w)
        d_dimp = sdf_segment(nx, nz, cx_end - sgn * 0.021, cz_end + 0.017, cx_end + sgn * 0.021, cz_end - 0.014)
        dimp_m = (1.0 - smoothstep(0.0085, 0.0085 + aa, d_dimp)) * front_mask
        smile_m = np.maximum(smile_m, dimp_m)

    canvas = blend_layer(canvas, ink_navy, smile_m)
    face_ink_mask = np.maximum(face_ink_mask, smile_m)

    alpha_ch = np.ones((size, size, 1), dtype=np.float32)
    zeus_cloud_tex = make_packed_image(
        "Tex_Zeus_Cloud_Albedo",
        np.concatenate([canvas, alpha_ch], axis=-1),
        "sRGB",
    )

    # --- F. 512x512 Zeus 6-Panel Striped Baseball Cap & Golden-Yellow Visor Brim Texture ---
    csize = 512
    crows, ccols = np.mgrid[0:csize, 0:csize].astype(np.float32)
    cu = (ccols + 0.5) / float(csize)
    cv = (crows + 0.5) / float(csize)

    cap_rgb = np.zeros((csize, csize, 3), dtype=np.float32)

    # Region 1 (cv >= 0.25): Polar 6-panel crown wheel centered at (0.5, 0.625), radius 0.34
    p_du = cu - 0.5
    p_dv = cv - 0.625
    p_rad = np.sqrt(p_du * p_du + p_dv * p_dv) / 0.34
    # Offset by +10 deg so front (-Y) shows crisp alternating berry-crimson & pure white panels!
    p_ang = (np.arctan2(p_dv, p_du) + math.pi + math.radians(12.0)) % math.tau
    sector_f = p_ang / (math.tau / 6.0)
    sector_idx = np.floor(sector_f).astype(np.int32) % 6
    frac_in_sector = sector_f - np.floor(sector_f)

    is_berry = (sector_idx % 2) == 0
    berry_col = np.array(hex_rgb("#d61f5a"), dtype=np.float32)
    berry_shade = np.array(hex_rgb("#a61443"), dtype=np.float32)
    white_col = np.array(hex_rgb("#ffffff"), dtype=np.float32)
    white_shade = np.array(hex_rgb("#dce4f5"), dtype=np.float32)

    crown_c = np.where(is_berry[..., None], berry_col[None, None, :], white_col[None, None, :])
    # Soft cel shading toward lower headband rim (p_rad -> 1.0)
    rim_s = smoothstep(0.66, 0.98, p_rad)
    crown_shade = np.where(is_berry[..., None], berry_shade[None, None, :], white_shade[None, None, :])
    crown_c = crown_c * (1.0 - 0.45 * rim_s[..., None]) + crown_shade * (0.45 * rim_s[..., None])

    # Crisp dark manga ink panel stitch lines + headband rim border + berry-crimson top button center
    seam_dist = np.minimum(frac_in_sector, 1.0 - frac_in_sector) * np.maximum(0.08, p_rad)
    seam_mask = 1.0 - smoothstep(0.010, 0.018, seam_dist)
    band_ink = smoothstep(0.93, 0.97, p_rad)
    crown_c = blend_layer(crown_c, hex_rgb("#1e1b4b"), np.maximum(seam_mask * 0.88, band_ink * 0.92))
    # Center finial button area (p_rad < 0.14): solid berry-crimson with dark ring
    btn_ring = (1.0 - smoothstep(0.13, 0.16, p_rad)) * smoothstep(0.10, 0.13, p_rad)
    btn_fill = 1.0 - smoothstep(0.11, 0.13, p_rad)
    crown_c = blend_layer(crown_c, hex_rgb("#d61f5a"), btn_fill)
    crown_c = blend_layer(crown_c, hex_rgb("#1e1b4b"), btn_ring)

    # Region 2 (cv < 0.25): Golden-Yellow Baseball Visor Brim (#facc15 top, #eab308 underside, dark stitch)
    visor_t = np.clip(cv / 0.25, 0.0, 1.0)  # 0 = outer lip edge, 1 = crown root
    visor_c = (
        np.array(hex_rgb("#facc15"), dtype=np.float32)[None, None, :] * (1.0 - 0.18 * (1.0 - visor_t[..., None]))
        + np.array(hex_rgb("#eab308"), dtype=np.float32)[None, None, :] * (0.18 * (1.0 - visor_t[..., None]))
    )
    # Crisp dark manga stitch line near outer visor lip
    stitch = (1.0 - smoothstep(0.025, 0.045, np.abs(visor_t - 0.16))) * 0.85
    edge_lip = 1.0 - smoothstep(0.04, 0.08, visor_t)
    visor_c = blend_layer(visor_c, hex_rgb("#1e1b4b"), np.maximum(stitch, edge_lip))

    cap_rgb = np.where((cv >= 0.25)[..., None], crown_c, visor_c)
    ca_alpha = np.ones((csize, csize, 1), dtype=np.float32)
    zeus_cap_tex = make_packed_image(
        "Tex_Zeus_Cap_Albedo",
        np.concatenate([cap_rgb, ca_alpha], axis=-1),
        "sRGB",
    )

    return {
        "cloud_albedo": zeus_cloud_tex,
        "cap_albedo": zeus_cap_tex,
    }


# ---------------------------------------------------------------------------
# PBR & Anime Outline Material Builders
# ---------------------------------------------------------------------------
def create_anime_material(
    name: str,
    base_hex: str = "#ffffff",
    roughness: float = 0.45,
    metallic: float = 0.0,
    albedo_tex: bpy.types.Image | None = None,
    emissive_tex: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
    emissive_strength: float = 0.0,
    backface_culling: bool = True,
) -> bpy.types.Material:
    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = backface_culling

    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)

    lin_base = srgb_to_linear_rgb(hex_rgb(base_hex))
    bsdf.inputs["Base Color"].default_value = (*lin_base, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22

    if albedo_tex is not None:
        img = nt.nodes.new("ShaderNodeTexImage")
        img.location = (-280, 160)
        img.image = albedo_tex
        nt.links.new(img.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_tex is not None and emissive_strength > 0.0:
        eimg = nt.nodes.new("ShaderNodeTexImage")
        eimg.location = (-280, -140)
        eimg.image = emissive_tex
        nt.links.new(eimg.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    elif emissive_hex is not None and emissive_strength > 0.0:
        lin_em = srgb_to_linear_rgb(hex_rgb(emissive_hex))
        bsdf.inputs["Emission Color"].default_value = (*lin_em, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_inverted_hull_outline(
    source_obj: bpy.types.Object,
    outline_name: str,
    thickness: float,
    outline_mat: bpy.types.Material,
    parent_to_source: bool = True,
    decimate_ratio: float = 1.0,
) -> bpy.types.Object:
    """
    Creates a lightweight inverted-hull cel-outline shell pushed along smooth vertex normals
    with reversed face winding (`use_backface_culling = True` -> `THREE.FrontSide` in glTF/Three.js).
    """
    bm = bmesh.new()
    bm.from_mesh(source_obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()

    for v in bm.verts:
        n = v.normal
        if n.length > 1e-6:
            v.co = v.co + n.normalized() * thickness

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))

    me = bpy.data.meshes.new(outline_name + "_Mesh")
    bm.to_mesh(me)
    bm.free()

    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(outline_mat)

    obj = bpy.data.objects.new(outline_name, me)
    bpy.context.scene.collection.objects.link(obj)
    if decimate_ratio < 0.999:
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        mod_dec = obj.modifiers.new("OutlineDecimate", type="DECIMATE")
        mod_dec.decimate_type = "COLLAPSE"
        mod_dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=mod_dec.name)
    if parent_to_source:
        obj.parent = source_obj
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)
    else:
        obj.matrix_world = source_obj.matrix_world.copy()
    return obj


# ---------------------------------------------------------------------------
# 3. SCULPT & EXPORT PROMETHEUS (`prometheus_anime.glb`)
# ---------------------------------------------------------------------------
def add_wavy_solar_flame_tongue(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    base_pos: Vector,
    radial_dir: Vector,
    tangent_dir: Vector,
    normal_dir: Vector,
    length: float,
    base_width: float,
    base_thick: float,
    wave_amp: float,
    curl_sign: float,
    rings: int = 8,
    segs: int = 6,
) -> None:
    """
    Appends a sculpted undulating S-curved Toei anime solar flame tongue to `bm`.
    Broad overlapping base merges cleanly into the sun's rim and tapers to a curled fiery tip.
    """
    r_dir = radial_dir.normalized()
    t_dir = (tangent_dir - r_dir * tangent_dir.dot(r_dir)).normalized()
    n_dir = r_dir.cross(t_dir).normalized()

    ring_verts: list[list[bmesh.types.BMVert]] = []
    for i in range(rings):
        t = i / float(rings - 1)
        # Organic Toei S-curve flame wave + dramatic curled hook at the tip
        s_wave = (
            math.sin(t * math.pi * 1.45) * wave_amp * t
            + curl_sign * (t ** 2.3) * wave_amp * 0.95
        )
        n_wave = math.sin(t * math.pi * 1.1) * (base_thick * 0.25) * t
        center = base_pos + r_dir * (t * length) + t_dir * s_wave + n_dir * n_wave

        # Broad flaring base + plump lower belly tapering sharply to a pointed tip
        flare_base = 1.18 * math.exp(-t * 3.8)
        belly = math.sin(min(1.0, t * 1.12) * math.pi * 0.88) * 0.42 + (1.0 - t) * 0.62
        tip_taper = max(0.04, (1.0 - t) / 0.18) if t > 0.82 else 1.0
        w = max(0.008, base_width * (belly + flare_base * 0.48) * tip_taper)
        th = max(0.006, base_thick * (0.35 + 0.65 * (1.0 - t)) * tip_taper)

        v_ring: list[bmesh.types.BMVert] = []
        for j in range(segs):
            ang = (j / float(segs)) * math.tau
            # Lenticular/diamond anime flame cross-section (sharp side ridges!)
            ca = math.cos(ang)
            sa = math.sin(ang)
            sharp_x = math.copysign(abs(ca) ** 0.78, ca)
            pt = center + t_dir * (sharp_x * w) + n_dir * (sa * th)
            v_ring.append(bm.verts.new(pt))
        ring_verts.append(v_ring)

    tip_pt = (
        base_pos
        + r_dir * (length * 1.05)
        + t_dir * (curl_sign * wave_amp * 1.18)
    )
    tip_v = bm.verts.new(tip_pt)

    for i in range(rings - 1):
        t0 = i / float(rings)
        t1 = (i + 1) / float(rings)
        for j in range(segs):
            jn = (j + 1) % segs
            v00 = ring_verts[i][j]
            v01 = ring_verts[i][jn]
            v11 = ring_verts[i + 1][jn]
            v10 = ring_verts[i + 1][j]
            f = bm.faces.new((v00, v01, v11, v10))
            f.smooth = True
            u0 = 0.5 + 0.48 * math.cos((j / float(segs)) * math.tau)
            u1 = 0.5 + 0.48 * math.cos((jn / float(segs)) * math.tau)
            f.loops[0][uv_layer].uv = (u0, t0)
            f.loops[1][uv_layer].uv = (u1, t0)
            f.loops[2][uv_layer].uv = (u1, t1)
            f.loops[3][uv_layer].uv = (u0, t1)

    t_last = (rings - 1) / float(rings)
    for j in range(segs):
        jn = (j + 1) % segs
        f = bm.faces.new((ring_verts[-1][j], ring_verts[-1][jn], tip_v))
        f.smooth = True
        u0 = 0.5 + 0.48 * math.cos((j / float(segs)) * math.tau)
        u1 = 0.5 + 0.48 * math.cos((jn / float(segs)) * math.tau)
        f.loops[0][uv_layer].uv = (u0, t_last)
        f.loops[1][uv_layer].uv = (u1, t_last)
        f.loops[2][uv_layer].uv = (0.5, 0.99)


def build_and_export_prometheus() -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)

    tex = build_prometheus_textures()
    mat_core = create_anime_material(
        "Mat_Prometheus_Core",
        base_hex="#ffffff",
        roughness=0.38,
        metallic=0.0,
        albedo_tex=tex["core_albedo"],
        emissive_tex=tex["core_emissive"],
        emissive_strength=0.68,
        backface_culling=True,
    )
    mat_flame_inner = create_anime_material(
        "Mat_Prometheus_FlameInner",
        base_hex="#ffffff",
        roughness=0.32,
        metallic=0.0,
        albedo_tex=tex["flame_inner"],
        emissive_tex=tex["flame_inner"],
        emissive_strength=0.82,
        backface_culling=True,
    )
    mat_flame_outer = create_anime_material(
        "Mat_Prometheus_FlameOuter",
        base_hex="#ffffff",
        roughness=0.36,
        metallic=0.0,
        albedo_tex=tex["flame_outer"],
        emissive_tex=tex["flame_outer"],
        emissive_strength=0.72,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_Prometheus_Outline",
        base_hex="#2a0600",
        roughness=1.0,
        metallic=0.0,
        backface_culling=True,
    )

    # --- 1. PromCore: Opaque Smooth UV Sphere (radius = 0.56m) ---
    bm_core = bmesh.new()
    bmesh.ops.create_uvsphere(bm_core, u_segments=28, v_segments=18, radius=0.56)
    uv_core = bm_core.loops.layers.uv.new("UVMap")
    for f in bm_core.faces:
        f.smooth = True
        for loop in f.loops:
            n = loop.vert.co.normalized()
            theta = math.acos(max(-1.0, min(1.0, -n.y)))
            phi = math.atan2(n.z, n.x)
            r_uv = 0.48 * (theta / math.pi)
            loop[uv_core].uv = (0.5 + r_uv * math.cos(phi), 0.5 + r_uv * math.sin(phi))

    me_core = bpy.data.meshes.new("PromCore_Mesh")
    bm_core.to_mesh(me_core)
    bm_core.free()
    me_core.materials.append(mat_core)

    prom_core = bpy.data.objects.new("PromCore", me_core)
    bpy.context.scene.collection.objects.link(prom_core)

    # Perfectly smooth undecimated UV-sphere inverted hull around PromCore disc (zero collapse artifacts!)
    bm_co = bmesh.new()
    bmesh.ops.create_uvsphere(bm_co, u_segments=22, v_segments=14, radius=0.56 + 0.015)
    bmesh.ops.reverse_faces(bm_co, faces=list(bm_co.faces))
    for f in bm_co.faces:
        f.smooth = True
    me_co = bpy.data.meshes.new("PromCoreOutline_Mesh")
    bm_co.to_mesh(me_co)
    bm_co.free()
    me_co.materials.append(mat_outline)
    prom_core_outline = bpy.data.objects.new("PromCoreOutline", me_co)
    bpy.context.scene.collection.objects.link(prom_core_outline)
    prom_core_outline.parent = prom_core

    # --- 2. PromCoronaInner: Concentric Inner Golden Wavy S-Curved Solar Flames ---
    # Deeply rooted at r = 0.40m so 3/4 & side angles merge 100% seamlessly into the sun sphere!
    bm_in = bmesh.new()
    uv_in = bm_in.loops.layers.uv.new("UVMap")

    n_in_ring = 13
    for i in range(n_in_ring):
        ang = (i / float(n_in_ring)) * math.tau + 0.11
        r_vec = Vector((math.cos(ang), 0.05, math.sin(ang))).normalized()
        t_vec = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
        n_vec = Vector((0.0, -1.0, 0.0))
        base_pt = Vector((math.cos(ang) * 0.40, 0.035 + (i % 2) * 0.012, math.sin(ang) * 0.40))
        t_len = 0.46 + (i % 2) * 0.055
        add_wavy_solar_flame_tongue(
            bm_in,
            uv_in,
            base_pos=base_pt,
            radial_dir=r_vec,
            tangent_dir=t_vec,
            normal_dir=n_vec,
            length=t_len,
            base_width=0.165,
            base_thick=0.115,
            wave_amp=0.11,
            curl_sign=1.0,
            rings=5,
            segs=5,
        )

    # 4 Angled 3D volumetric inner solar prominences wrapping sides/top/bottom seamlessly!
    for i in range(4):
        ang = (i / 4.0) * math.tau + 0.38
        r_vec = Vector((math.cos(ang) * 0.88, 0.36, math.sin(ang) * 0.88)).normalized()
        t_vec = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
        base_pt = r_vec * 0.39
        add_wavy_solar_flame_tongue(
            bm_in,
            uv_in,
            base_pos=base_pt,
            radial_dir=r_vec,
            tangent_dir=t_vec,
            normal_dir=r_vec.cross(t_vec),
            length=0.47,
            base_width=0.165,
            base_thick=0.115,
            wave_amp=0.105,
            curl_sign=-1.0,
            rings=5,
            segs=5,
        )

    me_in = bpy.data.meshes.new("PromCoronaInner_Mesh")
    bm_in.to_mesh(me_in)
    bm_in.free()
    me_in.materials.append(mat_flame_inner)

    prom_inner = bpy.data.objects.new("PromCoronaInner", me_in)
    bpy.context.scene.collection.objects.link(prom_inner)

    # --- 3. PromCoronaOuter: Grand Blazing Orange-Crimson Wavy S-Curved Corona + 3D Crown ---
    bm_out = bmesh.new()
    uv_out = bm_out.loops.layers.uv.new("UVMap")

    n_out_ring = 14
    for i in range(n_out_ring):
        ang = (i / float(n_out_ring)) * math.tau
        is_major = (i % 2) == 0
        r_vec = Vector((math.cos(ang), 0.09, math.sin(ang))).normalized()
        t_vec = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
        n_vec = Vector((0.0, -1.0, 0.0))
        base_pt = Vector((math.cos(ang) * 0.41, 0.095 + (i % 2) * 0.015, math.sin(ang) * 0.41))
        t_len = 0.63 if is_major else 0.52
        b_wid = 0.215 if is_major else 0.180
        add_wavy_solar_flame_tongue(
            bm_out,
            uv_out,
            base_pos=base_pt,
            radial_dir=r_vec,
            tangent_dir=t_vec,
            normal_dir=n_vec,
            length=t_len,
            base_width=b_wid,
            base_thick=0.125,
            wave_amp=0.15 if is_major else 0.12,
            curl_sign=-1.0,
            rings=6,
            segs=5,
        )

    # 5 Volumetric 3D Rear & Upper Crown Flame Plumes so Prometheus roars from every 3/4 & side angle!
    for i in range(5):
        ang = (i / 5.0) * math.tau + 0.24
        tilt_y = 0.58 if i % 2 == 0 else 0.80
        r_vec = Vector((math.cos(ang) * 0.78, tilt_y, math.sin(ang) * 0.78)).normalized()
        t_vec = Vector((-math.sin(ang), 0.15, math.cos(ang))).normalized()
        base_pt = r_vec * 0.39
        add_wavy_solar_flame_tongue(
            bm_out,
            uv_out,
            base_pos=base_pt,
            radial_dir=r_vec,
            tangent_dir=t_vec,
            normal_dir=r_vec.cross(t_vec),
            length=0.56,
            base_width=0.195,
            base_thick=0.135,
            wave_amp=0.13,
            curl_sign=1.0 if i % 2 == 0 else -1.0,
            rings=5,
            segs=5,
        )

    me_out = bpy.data.meshes.new("PromCoronaOuter_Mesh")
    bm_out.to_mesh(me_out)
    bm_out.free()
    me_out.materials.append(mat_flame_outer)

    prom_outer = bpy.data.objects.new("PromCoronaOuter", me_out)
    bpy.context.scene.collection.objects.link(prom_outer)

    # 100% undecimated 1:1 smooth inverted hull -> razor-clean manga ink flame tips, zero slivers!
    prom_outer_outline = build_inverted_hull_outline(
        prom_outer,
        "PromCoronaOuterOutline",
        thickness=0.011,
        outline_mat=mat_outline,
        parent_to_source=True,
        decimate_ratio=1.0,
    )

    all_objs = [prom_core, prom_core_outline, prom_inner, prom_outer, prom_outer_outline]
    metrics = compute_metrics(all_objs)

    FAMILIARS_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in all_objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(PROMETHEUS_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )

    metrics["size_kb"] = round(PROMETHEUS_GLB.stat().st_size / 1024.0, 1)
    print(
        f"[Prometheus] EXPORTED {PROMETHEUS_GLB.name}: "
        f"tris={metrics['tris']} verts={metrics['verts']} "
        f"dims={metrics['dims']} size={metrics['size_kb']} KB",
        flush=True,
    )
    return metrics


# ---------------------------------------------------------------------------
# 4. SCULPT & EXPORT ZEUS (`zeus_anime.glb`)
# ---------------------------------------------------------------------------
def build_zeus_baseball_cap(mat_cap: bpy.types.Material) -> bpy.types.Object:
    """
    Sculpts Zeus's 100% Canon 6-Panel Domed Baseball Cap + Top Button Finial + Curved Golden-Yellow
    Baseball Visor Brim (`ZeusCap`) mapped cleanly to `Tex_Zeus_Cap_Albedo`.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # A. 6-Panel Domed Baseball Cap Crown (rx=0.268, ry=0.282, rz=0.222)
    rx, ry, rz = 0.268, 0.282, 0.222
    n_az = 30  # Divisible by 6 panels!
    n_el = 9

    crown_rings: list[list[bmesh.types.BMVert]] = []
    for ie in range(n_el):
        # Elevation strictly from z=0.0 headband base (0 deg) to near apex (84 deg) so zero red pokes below visor!
        el = math.radians((ie / float(n_el - 1)) * 84.0)
        cel = math.cos(el)
        sel = math.sin(el)
        ring: list[bmesh.types.BMVert] = []
        for ia in range(n_az):
            az = (ia / float(n_az)) * math.tau
            # Subtle 6-panel stitched pillowing flute!
            panel_groove = 1.0 - 0.022 * (abs(math.cos(3.0 * (az + math.radians(12.0)))) ** 6) * cel
            x = rx * cel * math.cos(az) * panel_groove
            y = ry * cel * math.sin(az) * panel_groove
            z = rz * sel
            ring.append(bm.verts.new(Vector((x, y, z))))
        crown_rings.append(ring)

    apex_v = bm.verts.new(Vector((0.0, 0.0, rz * 1.01)))

    def crown_uv(az: float, rad01: float) -> tuple[float, float]:
        r = 0.34 * max(0.0, min(1.0, rad01))
        return (0.5 + r * math.cos(az), 0.625 + r * math.sin(az))

    for ie in range(n_el - 1):
        r0 = 1.0 - (ie / float(n_el)) * 0.86
        r1 = 1.0 - ((ie + 1) / float(n_el)) * 0.86
        for ia in range(n_az):
            ian = (ia + 1) % n_az
            az0 = (ia / float(n_az)) * math.tau
            az1 = (ian / float(n_az)) * math.tau
            f = bm.faces.new((crown_rings[ie][ia], crown_rings[ie][ian], crown_rings[ie + 1][ian], crown_rings[ie + 1][ia]))
            f.smooth = True
            f.loops[0][uv_layer].uv = crown_uv(az0, r0)
            f.loops[1][uv_layer].uv = crown_uv(az1, r0)
            f.loops[2][uv_layer].uv = crown_uv(az1, r1)
            f.loops[3][uv_layer].uv = crown_uv(az0, r1)

    r_top = 1.0 - ((n_el - 1) / float(n_el)) * 0.86
    for ia in range(n_az):
        ian = (ia + 1) % n_az
        az0 = (ia / float(n_az)) * math.tau
        az1 = (ian / float(n_az)) * math.tau
        f = bm.faces.new((crown_rings[-1][ia], crown_rings[-1][ian], apex_v))
        f.smooth = True
        f.loops[0][uv_layer].uv = crown_uv(az0, r_top)
        f.loops[1][uv_layer].uv = crown_uv(az1, r_top)
        f.loops[2][uv_layer].uv = (0.5, 0.625)

    # Close bottom cap rim cleanly so inverted hull has watertight normals
    bot_center = bm.verts.new(Vector((0.0, 0.0, -0.01)))
    for ia in range(n_az):
        ian = (ia + 1) % n_az
        f = bm.faces.new((crown_rings[0][ian], crown_rings[0][ia], bot_center))
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.625)

    # B. Berry-Crimson Top Button Finial at Crown Apex
    bm_btn = bmesh.new()
    bmesh.ops.create_uvsphere(bm_btn, u_segments=14, v_segments=8, radius=1.0)
    uv_btn = bm_btn.loops.layers.uv.new("UVMap")
    for v in bm_btn.verts:
        v.co = Vector((v.co.x * 0.036, v.co.y * 0.036, rz + 0.012 + v.co.z * 0.020))
    for f in bm_btn.faces:
        f.smooth = True
        for lp in f.loops:
            lp[uv_btn].uv = (0.5, 0.625)  # Center berry-crimson button region!

    # Merge button into cap bmesh
    me_tmp = bpy.data.meshes.new("_TmpBtn")
    bm_btn.to_mesh(me_tmp)
    bm_btn.free()
    bm.from_mesh(me_tmp)
    bpy.data.meshes.remove(me_tmp)
    uv_layer = bm.loops.layers.uv.verify()

    # C. Sculpted Curved Golden-Yellow Baseball Visor Brim Projecting Forward (-Y in Blender = +Z in Three.js!)
    # Anchored flush along the z=0 lower front headband of the cap (zero red crown visible beneath the golden brim!)
    n_vw = 15
    n_vl = 6
    visor_thick = 0.026

    top_grid: list[list[bmesh.types.BMVert]] = []
    bot_grid: list[list[bmesh.types.BMVert]] = []

    for il in range(n_vl):
        tl = il / float(n_vl - 1)  # 0 = headband root, 1 = curved front bill tip
        reach = 0.250 * tl
        t_row: list[bmesh.types.BMVert] = []
        b_row: list[bmesh.types.BMVert] = []
        for iw in range(n_vw):
            u_side = (iw / float(n_vw - 1)) * 2.0 - 1.0  # -1 (left) .. +1 (right)
            # Rounded baseball visor tip narrowing cleanly toward front lip
            max_u = math.sqrt(max(0.14, 1.0 - 0.48 * (tl ** 1.75)))
            su = u_side * max_u
            az = -math.pi * 0.5 + su * math.radians(68.0)

            root_scale = 0.98 + 0.03 * min(1.0, tl * 3.0)
            root_x = (rx * root_scale) * math.cos(az)
            root_y = (ry * root_scale) * math.sin(az)

            px = root_x * (1.0 - 0.11 * tl)
            py = root_y - reach * (1.0 - 0.20 * (su * su))

            # At tl=0: arch_z - 0.5*thick is strictly <= 0.0 across entire arc so golden brim wraps bottom edge cleanly!
            arch_z = 0.011 * (1.0 - 1.45 * (u_side * u_side)) - 0.016 * tl
            thick_here = visor_thick * (1.0 - 0.30 * tl)

            t_row.append(bm.verts.new(Vector((px, py, arch_z + 0.5 * thick_here))))
            b_row.append(bm.verts.new(Vector((px, py, arch_z - 0.5 * thick_here))))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    def visor_uv(u01: float, tl01: float) -> tuple[float, float]:
        # Maps tl01=0 (root) -> v=0.23, tl01=1 (outer lip) -> v=0.02 in Golden-Yellow Visor strip!
        return (0.08 + 0.84 * u01, 0.23 - 0.21 * tl01)

    for il in range(n_vl - 1):
        tl0 = il / float(n_vl - 1)
        tl1 = (il + 1) / float(n_vl - 1)
        for iw in range(n_vw - 1):
            u0 = iw / float(n_vw - 1)
            u1 = (iw + 1) / float(n_vw - 1)
            # Upper visor surface
            ft = bm.faces.new((top_grid[il][iw], top_grid[il][iw + 1], top_grid[il + 1][iw + 1], top_grid[il + 1][iw]))
            ft.smooth = True
            ft.loops[0][uv_layer].uv = visor_uv(u0, tl0)
            ft.loops[1][uv_layer].uv = visor_uv(u1, tl0)
            ft.loops[2][uv_layer].uv = visor_uv(u1, tl1)
            ft.loops[3][uv_layer].uv = visor_uv(u0, tl1)

            # Lower visor surface
            fb = bm.faces.new((bot_grid[il][iw + 1], bot_grid[il][iw], bot_grid[il + 1][iw], bot_grid[il + 1][iw + 1]))
            fb.smooth = True
            fb.loops[0][uv_layer].uv = visor_uv(u1, tl0)
            fb.loops[1][uv_layer].uv = visor_uv(u0, tl0)
            fb.loops[2][uv_layer].uv = visor_uv(u0, tl1)
            fb.loops[3][uv_layer].uv = visor_uv(u1, tl1)

    # Stitch front lip & side edges of visor brim (mapped to dark edge ink v=0.02!)
    for iw in range(n_vw - 1):
        fl = bm.faces.new((top_grid[-1][iw], top_grid[-1][iw + 1], bot_grid[-1][iw + 1], bot_grid[-1][iw]))
        fl.smooth = True
        for lp in fl.loops:
            lp[uv_layer].uv = (0.5, 0.02)

    for il in range(n_vl - 1):
        fs_l = bm.faces.new((top_grid[il + 1][0], bot_grid[il + 1][0], bot_grid[il][0], top_grid[il][0]))
        fs_r = bm.faces.new((top_grid[il][-1], bot_grid[il][-1], bot_grid[il + 1][-1], top_grid[il + 1][-1]))
        fs_l.smooth = True
        fs_r.smooth = True
        for lp in fs_l.loops:
            lp[uv_layer].uv = (0.5, 0.02)
        for lp in fs_r.loops:
            lp[uv_layer].uv = (0.5, 0.02)

    bm.normal_update()
    me = bpy.data.meshes.new("ZeusCap_Mesh")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_cap)

    cap_obj = bpy.data.objects.new("ZeusCap", me)
    bpy.context.scene.collection.objects.link(cap_obj)
    return cap_obj


def build_and_export_zeus() -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)

    tex = build_zeus_textures()
    mat_cloud = create_anime_material(
        "Mat_Zeus_CloudBody",
        base_hex="#ffffff",
        roughness=0.52,
        metallic=0.0,
        albedo_tex=tex["cloud_albedo"],
        emissive_tex=tex["cloud_albedo"],
        emissive_strength=0.34,
        backface_culling=True,
    )
    mat_cap = create_anime_material(
        "Mat_Zeus_Cap",
        base_hex="#ffffff",
        roughness=0.42,
        metallic=0.0,
        albedo_tex=tex["cap_albedo"],
        emissive_tex=tex["cap_albedo"],
        emissive_strength=0.14,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_Zeus_Outline",
        base_hex="#1e1b4b",
        roughness=1.0,
        metallic=0.0,
        backface_culling=True,
    )

    # --- 1. ZeusCloudBody: Seamless Fluffy Cumulus Cloud (~1.35m wide x 0.82m tall x 0.95m deep) ---
    # Build 20 carefully proportioned cumulus cloud puffs -> Voxel Remesh (0.022m) -> Smooth -> Decimate!
    # Preserves crisp curly cumulus valleys while welding 100% seamlessly with ZERO intersection creases!
    puff_specs: list[tuple[tuple[float, float, float], tuple[float, float, float]]] = [
        # (center_x, center_y, center_z), (rx, ry, rz)
        ((0.00, -0.10, -0.01), (0.43, 0.37, 0.31)),   # 0: Plump smooth front belly (Zeus's face!)
        ((0.00, -0.03, 0.19), (0.35, 0.31, 0.23)),    # 1: Upper crown dome (supports baseball cap!)
        ((-0.28, -0.03, 0.13), (0.25, 0.25, 0.21)),   # 2: Upper-left shoulder billow
        ((0.28, -0.03, 0.13), (0.25, 0.25, 0.21)),    # 3: Upper-right shoulder billow
        ((-0.38, -0.06, -0.03), (0.26, 0.28, 0.23)),  # 4: Mid-left cheek puff
        ((0.38, -0.06, -0.03), (0.26, 0.28, 0.23)),   # 5: Mid-right cheek puff
        ((-0.53, -0.02, -0.08), (0.16, 0.19, 0.16)),  # 6: Far-left wing billow
        ((0.53, -0.02, -0.08), (0.16, 0.19, 0.16)),   # 7: Far-right wing billow
        ((-0.61, 0.01, -0.12), (0.095, 0.115, 0.095)),# 8: Outer-left curly cumulus tip (~1.35m span!)
        ((0.61, 0.01, -0.12), (0.095, 0.115, 0.095)), # 9: Outer-right curly cumulus tip
        ((0.00, -0.06, -0.19), (0.35, 0.30, 0.18)),   # 10: Lower central buoyant cushion
        ((-0.27, -0.05, -0.19), (0.23, 0.23, 0.16)),  # 11: Lower-left cushion puff
        ((0.27, -0.05, -0.19), (0.23, 0.23, 0.16)),   # 12: Lower-right cushion puff
        ((-0.45, -0.02, -0.17), (0.16, 0.17, 0.13)),  # 13: Lower-outer-left curl
        ((0.45, -0.02, -0.17), (0.16, 0.17, 0.13)),   # 14: Lower-outer-right curl
        ((0.00, 0.16, 0.01), (0.37, 0.31, 0.26)),     # 15: Rear central cushion
        ((-0.27, 0.15, -0.02), (0.24, 0.24, 0.21)),   # 16: Rear-left billow
        ((0.27, 0.15, -0.02), (0.24, 0.24, 0.21)),    # 17: Rear-right billow
        ((0.00, 0.33, -0.05), (0.23, 0.15, 0.17)),    # 18: Rear tail puff (~0.95m depth!)
        ((-0.18, 0.29, -0.07), (0.16, 0.14, 0.14)),   # 19: Rear-left tail curl
        ((0.18, 0.29, -0.07), (0.16, 0.14, 0.14)),    # 20: Rear-right tail curl
    ]

    bm_raw = bmesh.new()
    for (cx, cy, cz), (sx, sy, sz) in puff_specs:
        ret = bmesh.ops.create_uvsphere(bm_raw, u_segments=24, v_segments=16, radius=1.0)
        for v in ret["verts"]:
            v.co = Vector((cx + v.co.x * sx, cy + v.co.y * sy, cz + v.co.z * sz))

    me_cloud = bpy.data.meshes.new("ZeusCloudBody_Mesh")
    bm_raw.to_mesh(me_cloud)
    bm_raw.free()

    cloud_obj = bpy.data.objects.new("ZeusCloudBody", me_cloud)
    bpy.context.scene.collection.objects.link(cloud_obj)
    bpy.context.view_layer.objects.active = cloud_obj
    cloud_obj.select_set(True)

    # Voxel Remesh -> Smooth -> Clean Decimate (~2,600 tris) for pillowy seamless cumulus cloud!
    mod_remesh = cloud_obj.modifiers.new("CloudRemesh", type="REMESH")
    mod_remesh.mode = "VOXEL"
    mod_remesh.voxel_size = 0.022
    mod_remesh.use_smooth_shade = True

    mod_smooth = cloud_obj.modifiers.new("CloudSmooth", type="SMOOTH")
    mod_smooth.factor = 0.55
    mod_smooth.iterations = 5

    bpy.ops.object.modifier_apply(modifier=mod_remesh.name)
    bpy.ops.object.modifier_apply(modifier=mod_smooth.name)

    cur_tris = sum(max(1, len(p.vertices) - 2) for p in cloud_obj.data.polygons)
    if cur_tris > 1950:
        mod_dec = cloud_obj.modifiers.new("CloudDecimate", type="DECIMATE")
        mod_dec.decimate_type = "COLLAPSE"
        mod_dec.ratio = 1950.0 / float(cur_tris)
        bpy.ops.object.modifier_apply(modifier=mod_dec.name)

    # Apply Ellipsoidal Azimuthal Spherical UV Mapping (zero distortion on front belly, zero back face copy!)
    bm_uv = bmesh.new()
    bm_uv.from_mesh(cloud_obj.data)
    uv_lay = bm_uv.loops.layers.uv.verify()
    for f in bm_uv.faces:
        f.smooth = True
        for lp in f.loops:
            co = lp.vert.co
            dx = co.x / 0.68
            dy = co.y / 0.48
            dz = co.z / 0.41
            ln = max(1e-6, math.sqrt(dx * dx + dy * dy + dz * dz))
            nx_v, ny_v, nz_v = dx / ln, dy / ln, dz / ln
            theta = math.acos(max(-1.0, min(1.0, -ny_v)))
            phi = math.atan2(nz_v, nx_v)
            r_uv = 0.47 * (theta / math.pi)
            lp[uv_lay].uv = (0.5 + r_uv * math.cos(phi), 0.5 + r_uv * math.sin(phi))
    bm_uv.to_mesh(cloud_obj.data)
    bm_uv.free()
    cloud_obj.data.materials.append(mat_cloud)

    cloud_outline = build_inverted_hull_outline(
        cloud_obj,
        "ZeusCloudOutline",
        thickness=0.014,
        outline_mat=mat_outline,
        parent_to_source=True,
        decimate_ratio=0.42,
    )

    # --- 2. ZeusCap: Perched Jauntily Atop Zeus's Upper Cloud Dome ---
    cap_obj = build_zeus_baseball_cap(mat_cap)
    # Prevent harsh visor polygon shadow on Zeus's snowy forehead while keeping crisp anime shading
    cap_obj.visible_shadow = False
    # Slightly tilted sideways (-8.5 deg around Y) and lifted slightly in front (-6 deg around X)
    # so the curved golden-yellow brim frames Zeus's forehead without hiding his cute black eyes!
    cap_obj.location = (0.045, -0.048, 0.352)
    cap_obj.rotation_euler = Euler((math.radians(-6.5), math.radians(-8.5), math.radians(5.0)), "XYZ")

    cap_outline = build_inverted_hull_outline(
        cap_obj,
        "ZeusCapOutline",
        thickness=0.010,
        outline_mat=mat_outline,
        parent_to_source=True,
        decimate_ratio=1.0,
    )

    bpy.context.view_layer.update()
    all_objs = [cloud_obj, cloud_outline, cap_obj, cap_outline]
    metrics = compute_metrics(all_objs)

    FAMILIARS_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in all_objs:
        o.select_set(True)

    # NOTE: export_apply=False preserves ZeusCap's local node transform & pivot so Three.js can bob/tilt ZeusCap!
    bpy.ops.export_scene.gltf(
        filepath=str(ZEUS_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )

    metrics["size_kb"] = round(ZEUS_GLB.stat().st_size / 1024.0, 1)
    print(
        f"[Zeus] EXPORTED {ZEUS_GLB.name}: "
        f"tris={metrics['tris']} verts={metrics['verts']} "
        f"dims={metrics['dims']} size={metrics['size_kb']} KB",
        flush=True,
    )
    return metrics


# ---------------------------------------------------------------------------
# 5. METRICS & 4-PANEL CYCLES VERIFICATION CONTACT SHEET
# ---------------------------------------------------------------------------
def compute_metrics(objs: list[bpy.types.Object]) -> dict:
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    tris = 0
    verts = 0
    for o in objs:
        if o.type != "MESH":
            continue
        me = o.data
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        verts += len(me.vertices)
        for v in me.vertices:
            wc = o.matrix_world @ v.co
            min_co.x = min(min_co.x, wc.x); max_co.x = max(max_co.x, wc.x)
            min_co.y = min(min_co.y, wc.y); max_co.y = max(max_co.y, wc.y)
            min_co.z = min(min_co.z, wc.z); max_co.z = max(max_co.z, wc.z)
    dims = max_co - min_co
    return {
        "meshes": len(objs),
        "verts": verts,
        "tris": tris,
        "dims": (round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)),
    }


def enable_cycles_inverted_hull_outlines() -> None:
    """
    Upgrades any imported `*Outline*` material/object for Cycles CPU rendering so Cycles
    culls the near backface wall (just like WebGL `THREE.FrontSide`) and disables shadow casting!
    """
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "Outline" in obj.name:
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if "Outline" not in mat.name or not mat.use_nodes:
            continue
        nt = mat.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if out is None or bsdf is None:
            continue
        base_col = tuple(bsdf.inputs["Base Color"].default_value)
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = base_col
        em.inputs["Strength"].default_value = 1.0
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        # Front-facing inner wall at far rim -> Backfacing == 0 -> Ink Emission!
        # Back-facing outer wall in front of character -> Backfacing == 1 -> Transparent!
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def setup_preview_lighting_and_camera(bg_rgba: tuple[float, float, float, float]) -> bpy.types.Object:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("HomiePreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = bg_rgba
        bg.inputs[1].default_value = 1.15

    lights = [
        ("KeySun", "SUN", (-0.45, -1.0, 0.85), 2.8, (1.0, 0.98, 0.94)),
        ("FillSun", "SUN", (0.85, -0.85, 0.35), 1.4, (0.88, 0.92, 1.0)),
        ("RimSun", "SUN", (0.15, 1.0, 0.55), 1.8, (1.0, 0.90, 0.96)),
    ]
    for lname, ltype, dir_vec, energy, col in lights:
        ld = bpy.data.lights.new(lname, type=ltype)
        ld.energy = energy
        ld.color = col
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = (-Vector(dir_vec)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 48.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def aim_camera(cam_obj: bpy.types.Object, pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 48.0) -> None:
    cam_obj.data.lens = lens
    cam_obj.location = Vector(pos)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def load_png_rgba(path: Path) -> np.ndarray:
    img = bpy.data.images.load(str(path), check_existing=False)
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape((h, w, 4))


def render_4_panel_contact_sheet(out_path: Path) -> None:
    """
    Renders a crisp 1600x1200 4-panel contact sheet directly from the exported `.glb` assets:
      Panel 1 (Top-Left):     Prometheus Front Close-Up
      Panel 2 (Top-Right):    Prometheus 3/4 View
      Panel 3 (Bottom-Left):  Zeus Front Close-Up (fluffy white cloud, face & striped cap with yellow brim!)
      Panel 4 (Bottom-Right): Zeus 3/4 + Both Homies Flanking Awakened Big Mom (`bigmom_awakened.glb`)
    """
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_dir = out_path.parent
    p_paths = [tmp_dir / f"_tmp_homie_panel_{k}.png" for k in range(1, 5)]

    # --- Panels 1 & 2: Prometheus Close-Up (Front + 3/4) ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(PROMETHEUS_GLB))
    enable_cycles_inverted_hull_outlines()
    cam = setup_preview_lighting_and_camera((0.08, 0.05, 0.14, 1.0))

    aim_camera(cam, (0.0, -3.35, 0.04), (0.0, 0.0, 0.02), lens=50.0)
    bpy.context.scene.render.filepath = str(p_paths[0])
    bpy.ops.render.render(write_still=True)

    aim_camera(cam, (2.15, -2.65, 0.72), (0.0, 0.04, 0.02), lens=50.0)
    bpy.context.scene.render.filepath = str(p_paths[1])
    bpy.ops.render.render(write_still=True)

    # --- Panel 3: Zeus Front / Slight-High Close-Up ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ZEUS_GLB))
    for o in bpy.data.objects:
        if o.type == "MESH" and "ZeusCap" in o.name:
            o.visible_shadow = False
    enable_cycles_inverted_hull_outlines()
    # Vibrant sky-indigo studio backdrop so white cloud & dark-navy cel outline both pop!
    cam = setup_preview_lighting_and_camera((0.16, 0.22, 0.42, 1.0))

    aim_camera(cam, (0.0, -2.55, 0.28), (0.0, 0.0, 0.09), lens=52.0)
    bpy.context.scene.render.filepath = str(p_paths[2])
    bpy.ops.render.render(write_still=True)

    # --- Panel 4: Zeus 3/4 View + Both Homies Flanking Awakened Big Mom ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cam = setup_preview_lighting_and_camera((0.13, 0.16, 0.32, 1.0))
    for lo in bpy.data.objects:
        if lo.type == "LIGHT" and hasattr(lo.data, "angle"):
            lo.data.angle = math.radians(28.0)

    if BIGMOM_AWAKENED_GLB.exists():
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(BIGMOM_AWAKENED_GLB))
        new_all = list(set(bpy.data.objects) - before)
        # Exclude glTF bone-gizmo Icosphere helper meshes when measuring actual character height!
        bm_objs = [
            o for o in new_all
            if o.type == "MESH" and "Icosphere" not in o.name and not o.hide_render
        ]
        if bm_objs:
            bpy.context.view_layer.update()
            depsgraph = bpy.context.evaluated_depsgraph_get()
            min_b = Vector((1e9, 1e9, 1e9))
            max_b = Vector((-1e9, -1e9, -1e9))
            for o in bm_objs:
                eo = o.evaluated_get(depsgraph)
                eme = eo.to_mesh()
                mw = eo.matrix_world
                for v in eme.vertices:
                    wc = mw @ v.co
                    min_b.x = min(min_b.x, wc.x); max_b.x = max(max_b.x, wc.x)
                    min_b.y = min(min_b.y, wc.y); max_b.y = max(max_b.y, wc.y)
                    min_b.z = min(min_b.z, wc.z); max_b.z = max(max_b.z, wc.z)
                eo.to_mesh_clear()
            raw_h = max(0.005, max_b.z - min_b.z)
            sc = 5.45 / raw_h
            cx = 0.5 * (min_b.x + max_b.x)
            cy = 0.5 * (min_b.y + max_b.y)
            for r in [o for o in new_all if o.parent is None]:
                r.scale = (r.scale.x * sc, r.scale.y * sc, r.scale.z * sc)
                r.location = (
                    r.location.x * sc - cx * sc,
                    r.location.y * sc - cy * sc,
                    r.location.z * sc - min_b.z * sc,
                )
            bpy.context.view_layer.update()
            print(f"[Preview] BigMom Awakened placed: raw_h={raw_h:.4f} -> scaled_h=5.45m", flush=True)

    # Import Prometheus at Big Mom's Right-Shoulder Orbit (+X = +1.82m, Z = 4.28m, Y = -0.34m)
    before_p = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(PROMETHEUS_GLB))
    p_new = [o for o in (set(bpy.data.objects) - before_p) if o.parent is None]
    prom_root = bpy.data.objects.new("PromPreviewAnchor", None)
    bpy.context.scene.collection.objects.link(prom_root)
    for o in p_new:
        o.parent = prom_root
    prom_root.location = (1.82, -0.34, 4.28)

    # Import Zeus at Big Mom's Left-Shoulder Orbit (-X = -1.82m, Z = 4.18m, Y = -0.38m) angled 3/4!
    before_z = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ZEUS_GLB))
    z_new = [o for o in (set(bpy.data.objects) - before_z) if o.parent is None]
    zeus_root = bpy.data.objects.new("ZeusPreviewAnchor", None)
    bpy.context.scene.collection.objects.link(zeus_root)
    for o in z_new:
        o.parent = zeus_root
    zeus_root.location = (-1.82, -0.38, 4.18)
    zeus_root.rotation_euler = Euler((0.0, 0.0, math.radians(-24.0)), "XYZ")

    # Also place a dedicated close-up 3/4 Zeus showcase on the left foreground so Zeus's 3/4 cap & cloud volume shine!
    before_z2 = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ZEUS_GLB))
    z2_new = [o for o in (set(bpy.data.objects) - before_z2) if o.parent is None]
    zeus_fg = bpy.data.objects.new("Zeus34ShowcaseAnchor", None)
    bpy.context.scene.collection.objects.link(zeus_fg)
    for o in z2_new:
        o.parent = zeus_fg
    zeus_fg.location = (-1.95, -2.10, 1.55)
    zeus_fg.rotation_euler = Euler((math.radians(4.0), 0.0, math.radians(-34.0)), "XYZ")
    zeus_fg.scale = (1.18, 1.18, 1.18)

    for o in bpy.data.objects:
        if o.type == "MESH" and "ZeusCap" in o.name:
            o.visible_shadow = False

    enable_cycles_inverted_hull_outlines()
    aim_camera(cam, (-0.35, -7.85, 3.25), (-0.10, 0.0, 2.95), lens=38.0)
    bpy.context.scene.render.filepath = str(p_paths[3])
    bpy.ops.render.render(write_still=True)

    # Stitch 2x2 Contact Sheet (1600x1200) via NumPy + Blender Image API
    p1 = load_png_rgba(p_paths[0])  # Top-Left (rows 600..1199, cols 0..799)
    p2 = load_png_rgba(p_paths[1])  # Top-Right (rows 600..1199, cols 800..1599)
    p3 = load_png_rgba(p_paths[2])  # Bottom-Left (rows 0..599, cols 0..799)
    p4 = load_png_rgba(p_paths[3])  # Bottom-Right (rows 0..599, cols 800..1599)

    h, w, _ = p1.shape
    grid = np.zeros((h * 2, w * 2, 4), dtype=np.float32)
    grid[h : h * 2, 0:w] = p1
    grid[h : h * 2, w : w * 2] = p2
    grid[0:h, 0:w] = p3
    grid[0:h, w : w * 2] = p4

    # Crisp 4px white divider border between panels
    grid[h - 2 : h + 2, :, :] = 1.0
    grid[:, w - 2 : w + 2, :] = 1.0

    sheet_img = bpy.data.images.new("HomiesContactSheet", width=w * 2, height=h * 2, alpha=True)
    sheet_img.colorspace_settings.name = "sRGB"
    sheet_img.pixels.foreach_set(grid.ravel())
    sheet_img.filepath_raw = str(out_path)
    sheet_img.file_format = "PNG"
    sheet_img.save()

    for tp in p_paths:
        if tp.exists():
            tp.unlink()

    print(f"[Preview] SAVED 4-PANEL CONTACT SHEET: {out_path} ({w * 2}x{h * 2})", flush=True)


def main() -> None:
    render_preview = "--no-preview" not in sys.argv
    out_sheet = DEFAULT_CONTACT_SHEET
    for idx, arg in enumerate(sys.argv):
        if arg == "--contact-sheet" and idx + 1 < len(sys.argv):
            out_sheet = Path(sys.argv[idx + 1])

    prom_metrics = build_and_export_prometheus()
    zeus_metrics = build_and_export_zeus()

    print(
        f"[Summary] Prometheus={prom_metrics['tris']} tris ({prom_metrics['size_kb']} KB) | "
        f"Zeus={zeus_metrics['tris']} tris ({zeus_metrics['size_kb']} KB)",
        flush=True,
    )

    if render_preview:
        render_4_panel_contact_sheet(out_sheet)


if __name__ == "__main__":
    main()
