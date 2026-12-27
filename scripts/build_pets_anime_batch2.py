#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Master Anime Blender 4.2 Mascot Sculptor
Pets Batch B (5 Mythic & Legendary Companions)
================================================================

Builds, rigs, skins, outlines (#181024 inverted-hull manga ink), animates ('idle' & 'run' NLA),
exports 5 self-contained Toei Anime `.glb` companions, and renders/stitches a 1600x1000 5-panel
Cycles verification contact sheet:

  1. public/models/pets/pet_chopper_chibi.glb   (Chibi Doctor Tony Tony Chopper)
  2. public/models/pets/pet_zeus_cloud.glb      (Emperor Thundercloud Pet Zeus)
  3. public/models/pets/pet_prometheus_sun.glb  (Heavenly Mini-Sun Pet Prometheus)
  4. public/models/pets/pet_ragnir_squirrel.glb (Ratatoskr — Elbaf Yggdrasil Mythic Thunder Squirrel)
  5. public/models/pets/pet_sunny_spirit.glb    (Thousand Sunny Guardian Spirit — Mini Lion-Sun Mascot)

Coordinate, Fit & Animation Convention:
  - `export_yup=True`, character faces `+Z` in Three.js (`-Y` in Blender)
  - Anatomical Left = `+X`, Anatomical Right = `-X` (`yawCorrection = 0` in UniversalAnimeModelLoader)
  - Base resting cleanly at `Z = 0` in Blender (`Y = 0` in Three.js), centered at `(0, 0)`
  - Seamless organic sculpted meshes (`3,500 – 6,500` tris each, ZERO floating parts!)
  - `1024x1024` Toei Anime hand-painted UV textures + `#181024` `*Outline` shells + `idle` & `run` NLA clips

Execution Modes:
  1) Sandboxed Texture Generation (system python3 + numpy + PIL):
       python3 scripts/build_pets_anime_batch2.py --generate-textures --tex-dir /tmp/pets_batch2_anime_tex
  2) Blender 4.2 Sculpt, Rig, Export & Cycles Panel Render:
       /home/mhai/.local/opt/blender/blender --background --python scripts/build_pets_anime_batch2.py -- \\
         --build-all --tex-dir /tmp/pets_batch2_anime_tex --panel-dir /tmp/pets_batch2_anime_panels
  3) Sandboxed 1600x1000 Contact Sheet Stitch (system python3 + PIL):
       python3 scripts/build_pets_anime_batch2.py --stitch-sheet \\
         --panel-dir /tmp/pets_batch2_anime_panels \\
         --out-sheet /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/pets_batch2_anime_preview.png
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
PETS_DIR = PROJECT_ROOT / "public/models/pets"

GLB_CHOPPER = PETS_DIR / "pet_chopper_chibi.glb"
GLB_ZEUS = PETS_DIR / "pet_zeus_cloud.glb"
GLB_PROMETHEUS = PETS_DIR / "pet_prometheus_sun.glb"
GLB_RAGNIR = PETS_DIR / "pet_ragnir_squirrel.glb"
GLB_SUNNY = PETS_DIR / "pet_sunny_spirit.glb"

DEFAULT_TEX_DIR = Path("/tmp/pets_batch2_anime_tex")
DEFAULT_PANEL_DIR = Path("/tmp/pets_batch2_anime_panels")
DEFAULT_CONTACT_SHEET = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/pets_batch2_anime_preview.png"
)

OUTLINE_INK_HEX = "#181024"


# ---------------------------------------------------------------------------
# Vectorized NumPy SDF & Color Helpers (Runs in both System Python3 & Blender)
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
    safe = np.where(np.abs(denom) < 1e-6, np.where(denom < 0.0, -1e-6, 1e-6), denom)
    t = np.clip((x - edge0) / safe, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blend_layer(
    canvas: np.ndarray,
    color: tuple[float, float, float] | np.ndarray,
    alpha: np.ndarray,
) -> np.ndarray:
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


def make_uv_grid(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    """
    Returns `(u, v)` grids of shape `(size, size)` matching PNG top-to-bottom layout:
      - `u`: 0.0 (left, col=0) -> 1.0 (right, col=size-1)
      - `v`: 1.0 (top, row=0)  -> 0.0 (bottom, row=size-1)
    When saved via PIL and loaded in Blender (`bpy.data.images.load`), `(u, v)` matches 1:1!
    """
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (cols + 0.5) / float(size)
    v = 1.0 - (rows + 0.5) / float(size)
    return u, v


def face_quadrant_normals(
    u: np.ndarray,
    v: np.ndarray,
    uc: float = 0.25,
    vc: float = 0.75,
    rad_uv: float = 0.225,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Recovers exact 3D unit normal `(nx, ny, nz)` for the TL azimuthal face quadrant
    centered at `(uc, vc)` with radius `rad_uv` (`ny = -1` at dead front, `+1` at rear pole).
    """
    du = u - uc
    dv = v - vc
    r = np.sqrt(du * du + dv * dv)
    theta = np.clip((r / rad_uv) * math.pi, 0.0, math.pi)
    phi = np.arctan2(dv, du)
    sin_t = np.sin(theta)
    nx = sin_t * np.cos(phi)
    ny = -np.cos(theta)
    nz = sin_t * np.sin(phi)
    in_quad = (u <= 0.50) & (v >= 0.50)
    front_mask = smoothstep(-0.04, -0.18, ny) * in_quad.astype(np.float32)
    return nx, ny, nz, front_mask, in_quad


def paint_rect_tile(
    canvas: np.ndarray,
    u: np.ndarray,
    v: np.ndarray,
    u0: float,
    u1: float,
    v0: float,
    v1: float,
    rgb_or_arr: tuple[float, float, float] | np.ndarray,
) -> np.ndarray:
    m = ((u >= u0) & (u <= u1) & (v >= v0) & (v <= v1)).astype(np.float32)
    return blend_layer(canvas, rgb_or_arr, m)


# ---------------------------------------------------------------------------
# 1024x1024 TOEI ANIME UV TEXTURE GENERATORS FOR ALL 5 PETS
# ---------------------------------------------------------------------------
def generate_chopper_textures(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    u, v = make_uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#d89a64"), dtype=np.float32)
    emissive = np.zeros((size, size, 3), dtype=np.float32)
    ink = hex_rgb(OUTLINE_INK_HEX)
    aa = 0.0055

    # --- QUADRANT TL (u<=0.5, v>=0.5): Chopper Chibi Reindeer Face ---
    nx, ny, nz, front, in_tl = face_quadrant_normals(u, v)
    tl_m = in_tl.astype(np.float32)
    # Warm golden-tan fur + forehead/jaw cel shadow + soft cream-tan muzzle patch
    fur_hi = smoothstep(-0.15, 0.45, nz) * tl_m
    fur_sh = smoothstep(-0.20, -0.58, nz) * tl_m
    canvas = blend_layer(canvas, hex_rgb("#e5ab75"), fur_hi * 0.65)
    canvas = blend_layer(canvas, hex_rgb("#be7d49"), fur_sh * 0.72)

    muzzle_d = np.sqrt((nx / 0.24) ** 2 + ((nz + 0.165) / 0.165) ** 2)
    muzzle_m = (1.0 - smoothstep(0.75, 1.04, muzzle_d)) * front
    canvas = blend_layer(canvas, hex_rgb("#f3d7ba"), muzzle_m * 0.94)

    # Rosy pink cheek blushes + cute anime blush ticks
    for sgn in (-1.0, 1.0):
        bd = np.sqrt(((nx - sgn * 0.425) / 0.115) ** 2 + ((nz + 0.105) / 0.072) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#fda4af"), (1.0 - smoothstep(0.35, 1.05, bd)) * front * 0.85)
        canvas = blend_layer(canvas, hex_rgb("#fb7185"), (1.0 - smoothstep(0.0, 0.68, bd)) * front * 0.50)
        for k in (-1, 1):
            tx = sgn * 0.425 + k * 0.024
            dt = sdf_segment(nx, nz, tx - 0.008, -0.125, tx + 0.008, -0.085)
            canvas = blend_layer(canvas, hex_rgb("#f43f5e"), (1.0 - smoothstep(0.004, 0.009, dt)) * (bd < 0.9) * front * 0.62)

    # Big sparkling dark-brown anime eyes with crisp white catchlights
    for sgn in (-1.0, 1.0):
        ecx, ecz = sgn * 0.275, 0.045
        rx, rz = 0.112, 0.128
        ed = (np.sqrt(((nx - ecx) / rx) ** 2 + ((nz - ecz) / rz) ** 2) - 1.0) * rx
        eye_ink = (1.0 - smoothstep(-aa, aa, ed - 0.016)) * front
        eye_fill = (1.0 - smoothstep(-aa, aa, ed)) * front
        canvas = blend_layer(canvas, ink, eye_ink)
        canvas = blend_layer(canvas, hex_rgb("#1e0f09"), eye_fill)

        # Warm chocolate lower iris crescent
        cres_d = np.sqrt(((nx - ecx) / (rx * 0.78)) ** 2 + ((nz - (ecz - 0.036)) / (rz * 0.56)) ** 2)
        cres_m = (1.0 - smoothstep(0.65, 1.0, cres_d)) * smoothstep(ecz + 0.01, ecz - 0.06, nz) * eye_fill
        canvas = blend_layer(canvas, hex_rgb("#5c2d16"), cres_m * 0.88)

        # Dark center pupil
        pup_d = np.sqrt(((nx - ecx) / 0.052) ** 2 + ((nz - ecz) / 0.062) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#120804"), (1.0 - smoothstep(0.75, 1.0, pup_d)) * eye_fill)

        # Upper-left large white catchlight + lower-right tiny sparkle
        hl1 = np.sqrt(((nx - (ecx - 0.034)) / 0.036) ** 2 + ((nz - (ecz + 0.044)) / 0.044) ** 2)
        hl2 = np.sqrt(((nx - (ecx + 0.036)) / 0.016) ** 2 + ((nz - (ecz - 0.048)) / 0.018) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(0.78, 1.02, hl1)) * eye_fill)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(0.72, 1.05, hl2)) * eye_fill * 0.95)

        # Cute curved anime eyebrow above eye
        bz = 0.228 - 1.45 * (nx - ecx) ** 2
        bd_line = np.abs(nz - bz)
        b_m = (1.0 - smoothstep(0.010, 0.016, bd_line)) * (1.0 - smoothstep(0.075, 0.098, np.abs(nx - ecx))) * front
        canvas = blend_layer(canvas, hex_rgb("#3b1d0e"), b_m * 0.92)

    # Reindeer philtrum + cheerful open chibi doctor smile with happy pink tongue
    phil = sdf_segment(nx, nz, 0.0, -0.085, 0.0, -0.150)
    canvas = blend_layer(canvas, ink, (1.0 - smoothstep(0.008, 0.013, phil)) * front * 0.90)

    mw = 0.125
    z_mtop = -0.150 + 1.10 * (nx * nx)
    z_mbot = -0.255 + 4.80 * (nx * nx)
    dm = np.maximum(nz - z_mtop, z_mbot - nz)
    m_in_x = (np.abs(nx) <= mw).astype(np.float32)
    m_out = (1.0 - smoothstep(-aa, aa, dm - 0.015)) * m_in_x * front
    m_in = (1.0 - smoothstep(-aa, aa, dm)) * m_in_x * front
    canvas = blend_layer(canvas, ink, m_out)
    canvas = blend_layer(canvas, hex_rgb("#59111e"), m_in)
    tongue_d = np.sqrt((nx / 0.095) ** 2 + ((nz + 0.235) / 0.055) ** 2)
    canvas = blend_layer(canvas, hex_rgb("#fb7185"), (1.0 - smoothstep(0.85, 1.02, tongue_d)) * m_in)

    # --- QUADRANT TR (u>=0.5, v>=0.5): Sky-Blue Helmet Cap + Rose-Pink Front 'X' Circle + Pink Brim ---
    # Sub-region TR-Top (u in 0.50..1.00, v in 0.66..1.00): Azimuthal front helmet projection at (0.75, 0.83)
    in_tr_top = ((u >= 0.50) & (v >= 0.66)).astype(np.float32)
    h_du, h_dv = u - 0.75, v - 0.83
    h_r = np.sqrt(h_du * h_du + h_dv * h_dv)
    h_theta = np.clip((h_r / 0.162) * math.pi, 0.0, math.pi)
    h_phi = np.arctan2(h_dv, h_du)
    h_nx = np.sin(h_theta) * np.cos(h_phi)
    h_ny = -np.cos(h_theta)
    h_nz = np.sin(h_theta) * np.sin(h_phi)
    h_front = smoothstep(-0.05, -0.20, h_ny) * in_tr_top

    helm_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#3cc3f2"), dtype=np.float32)
    helm_col = blend_layer(helm_col, hex_rgb("#7ce0ff"), smoothstep(0.20, 0.75, h_nz) * 0.55)
    helm_col = blend_layer(helm_col, hex_rgb("#1f9ac9"), smoothstep(-0.10, -0.65, h_nz) * 0.65)
    # Side vertical seam lines on sky-blue helmet
    seam_x = 1.0 - smoothstep(0.012, 0.022, np.abs(np.abs(h_nx) - 0.62))
    helm_col = blend_layer(helm_col, hex_rgb("#16769c"), seam_x * 0.55)

    # Iconic Rose-Pink Circular Front Medallion Patch + Bold White 'X'
    patch_d = np.sqrt((h_nx / 0.42) ** 2 + ((h_nz + 0.02) / 0.42) ** 2)
    patch_ink = (1.0 - smoothstep(0.98, 1.04, patch_d)) * h_front
    patch_fill = (1.0 - smoothstep(0.91, 0.96, patch_d)) * h_front
    helm_col = blend_layer(helm_col, ink, patch_ink)
    helm_col = blend_layer(helm_col, hex_rgb("#f04d85"), patch_fill)
    helm_col = blend_layer(helm_col, hex_rgb("#ff7aa8"), (1.0 - smoothstep(0.1, 0.7, np.sqrt((h_nx + 0.1) ** 2 + (h_nz - 0.12) ** 2))) * patch_fill * 0.35)

    # Bold White 'X' inside the rose-pink circle
    dx1 = sdf_segment(h_nx, h_nz + 0.02, -0.21, -0.21, 0.21, 0.21)
    dx2 = sdf_segment(h_nx, h_nz + 0.02, -0.21, 0.21, 0.21, -0.21)
    dx_min = np.minimum(dx1, dx2)
    x_ink = (1.0 - smoothstep(0.074, 0.084, dx_min)) * patch_fill
    x_white = (1.0 - smoothstep(0.056, 0.064, dx_min)) * patch_fill
    helm_col = blend_layer(helm_col, ink, x_ink * 0.85)
    helm_col = blend_layer(helm_col, hex_rgb("#ffffff"), x_white)

    canvas = blend_layer(canvas, helm_col, in_tr_top)

    # Sub-region TR-Bot (u in 0.50..1.00, v in 0.50..0.66): Rose-pink inner X-hat brim
    in_tr_bot = ((u >= 0.50) & (v >= 0.50) & (v < 0.66)).astype(np.float32)
    brim_t = np.clip((v - 0.50) / 0.16, 0.0, 1.0)
    brim_c = (
        np.array(hex_rgb("#f2578b"), dtype=np.float32)[None, None, :] * (0.65 + 0.35 * brim_t[..., None])
        + np.array(hex_rgb("#be185d"), dtype=np.float32)[None, None, :] * (0.35 * (1.0 - brim_t[..., None]))
    )
    stitch_b = 1.0 - smoothstep(0.03, 0.06, np.abs(brim_t - 0.22))
    brim_c = blend_layer(brim_c, ink, stitch_b * 0.65)
    canvas = blend_layer(canvas, brim_c, in_tr_bot)

    # --- QUADRANT BL (u<0.5, v<0.5): Yellow & White Vertical Striped Tank Top + Maroon Shorts ---
    # Upper BL (v in 0.25..0.50): Yellow & White Vertical Striped Tank Top
    in_tank = ((u < 0.50) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    stripe_f = (u / 0.50) * 10.0  # 10 crisp vertical stripes around torso
    stripe_idx = np.floor(stripe_f).astype(np.int32) % 2
    stripe_edge = np.minimum(stripe_f - np.floor(stripe_f), 1.0 - (stripe_f - np.floor(stripe_f)))
    tank_c = np.where(
        (stripe_idx == 0)[..., None],
        np.array(hex_rgb("#facc15"), dtype=np.float32)[None, None, :],
        np.array(hex_rgb("#ffffff"), dtype=np.float32)[None, None, :],
    )
    tank_shade = smoothstep(0.32, 0.25, v)
    tank_c = tank_c * (1.0 - 0.18 * tank_shade[..., None])
    tank_c = blend_layer(tank_c, hex_rgb("#b45309"), (1.0 - smoothstep(0.02, 0.05, stripe_edge)) * 0.35)
    collar_ink = (1.0 - smoothstep(0.475, 0.49, v)) * (v > 0.47)
    canvas = blend_layer(canvas, tank_c, in_tank)
    canvas = blend_layer(canvas, ink, collar_ink * in_tank * 0.65)

    # Lower BL (v in 0.00..0.25): Maroon / Burgundy Shorts
    in_shorts = ((u < 0.50) & (v < 0.25)).astype(np.float32)
    sh_t = np.clip(v / 0.25, 0.0, 1.0)
    shorts_c = (
        np.array(hex_rgb("#88182e"), dtype=np.float32)[None, None, :] * (0.65 + 0.35 * sh_t[..., None])
        + np.array(hex_rgb("#540b1a"), dtype=np.float32)[None, None, :] * (0.35 * (1.0 - sh_t[..., None]))
    )
    canvas = blend_layer(canvas, shorts_c, in_shorts)

    # --- QUADRANT BR (u>=0.5, v<0.5): Props (Blue Medical Backpack, Fur, Antlers, Blue Nose, Hooves) ---
    # BR-TL (u in 0.50..0.75, v in 0.25..0.50): Blue Medical Backpack with White Cross/X Circle
    in_bag = ((u >= 0.50) & (u < 0.75) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    bu, bv = (u - 0.625) / 0.125, (v - 0.375) / 0.125
    bag_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#2563eb"), dtype=np.float32)
    bag_c = blend_layer(bag_c, hex_rgb("#38bdf8"), (1.0 - smoothstep(0.1, 0.85, np.sqrt(bu * bu + (bv - 0.2) ** 2))) * 0.55)
    bag_ring = np.sqrt(bu * bu + bv * bv)
    bag_c = blend_layer(bag_c, ink, (1.0 - smoothstep(0.50, 0.55, bag_ring)))
    bag_c = blend_layer(bag_c, hex_rgb("#f43f5e"), (1.0 - smoothstep(0.44, 0.49, bag_ring)))
    bx1 = sdf_segment(bu, bv, -0.22, -0.22, 0.22, 0.22)
    bx2 = sdf_segment(bu, bv, -0.22, 0.22, 0.22, -0.22)
    bag_c = blend_layer(bag_c, hex_rgb("#ffffff"), (1.0 - smoothstep(0.07, 0.09, np.minimum(bx1, bx2))) * (bag_ring < 0.44))
    canvas = blend_layer(canvas, bag_c, in_bag)

    # BR-TR (u in 0.75..1.00, v in 0.25..0.50): Tan Reindeer Limb/Ear Fur + Pink Inner Ear Sub-strip
    canvas = paint_rect_tile(canvas, u, v, 0.75, 0.90, 0.25, 0.50, hex_rgb("#d89a64"))
    canvas = paint_rect_tile(canvas, u, v, 0.90, 1.00, 0.25, 0.50, hex_rgb("#f48fb1"))

    # BR-BL (u in 0.50..0.75, v in 0.00..0.25): Cocoa-Brown Reindeer Antlers + Golden Buckle Sub-strip
    ant_t = np.clip(v / 0.25, 0.0, 1.0)
    ant_c = (
        np.array(hex_rgb("#734228"), dtype=np.float32)[None, None, :] * (0.6 + 0.4 * ant_t[..., None])
        + np.array(hex_rgb("#4a2816"), dtype=np.float32)[None, None, :] * (0.4 * (1.0 - ant_t[..., None]))
    )
    canvas = paint_rect_tile(canvas, u, v, 0.50, 0.68, 0.00, 0.25, ant_c)
    canvas = paint_rect_tile(canvas, u, v, 0.68, 0.75, 0.00, 0.25, hex_rgb("#fbbf24"))

    # BR-BR (u in 0.75..1.00, v in 0.00..0.25): BRIGHT BLUE NOSE (0.75..0.88) & Dark Hooves (0.88..1.00)
    in_nose = ((u >= 0.75) & (u < 0.88) & (v < 0.25)).astype(np.float32)
    nu, nv = (u - 0.815) / 0.065, (v - 0.125) / 0.125
    nose_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#0284c7"), dtype=np.float32)
    nose_c = blend_layer(nose_c, hex_rgb("#22d3ee"), (1.0 - smoothstep(0.0, 0.75, np.sqrt((nu + 0.2) ** 2 + (nv - 0.25) ** 2))) * 0.80)
    nose_c = blend_layer(nose_c, hex_rgb("#ffffff"), (1.0 - smoothstep(0.0, 0.28, np.sqrt((nu + 0.28) ** 2 + (nv - 0.35) ** 2))) * 0.88)
    canvas = blend_layer(canvas, nose_c, in_nose)
    emissive = blend_layer(emissive, nose_c * 0.35, in_nose)

    canvas = paint_rect_tile(canvas, u, v, 0.88, 1.00, 0.00, 0.25, hex_rgb("#2b1710"))

    # Subtle gentle anime self-illumination on white 'X' and eye catchlights
    emissive = np.maximum(emissive, canvas * 0.14)
    return canvas, emissive


def generate_zeus_textures(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    u, v = make_uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f9fbff"), dtype=np.float32)
    ink_mask = np.zeros((size, size), dtype=np.float32)
    ink_navy = hex_rgb(OUTLINE_INK_HEX)
    aa = 0.0050

    # --- QUADRANT TL (u<=0.5, v>=0.5): Toei Zeus Fluffy Cloud Face ---
    nx, ny, nz, front, in_tl = face_quadrant_normals(u, v)
    tl_m = in_tl.astype(np.float32)

    canvas = blend_layer(canvas, hex_rgb("#ffffff"), smoothstep(0.12, 0.55, nz) * tl_m * 0.90)
    cel_wave = 0.045 * np.cos(nx * 7.5)
    canvas = blend_layer(canvas, hex_rgb("#dfe8ff"), smoothstep(-0.12 + cel_wave, -0.28 + cel_wave, nz) * tl_m * 0.92)
    canvas = blend_layer(canvas, hex_rgb("#c7d6ff"), smoothstep(-0.44 + cel_wave, -0.66 + cel_wave, nz) * tl_m * 0.78)

    # Delicate cumulus cheek contour arcs
    for sgn in (-1.0, 1.0):
        cd = np.abs(np.sqrt(((nx - sgn * 0.52) / 0.18) ** 2 + ((nz + 0.12) / 0.20) ** 2) - 1.0)
        puff_arc = (1.0 - smoothstep(0.03, 0.08, cd)) * (nz < -0.14) * (sgn * nx > 0.44) * front
        canvas = blend_layer(canvas, hex_rgb("#bdcdfa"), puff_arc * 0.55)

    # Soft rosy-pink cheek blushes + 3 diagonal anime blush ticks
    for sgn in (-1.0, 1.0):
        bx = (nx - sgn * 0.39) / 0.112
        bz = (nz + 0.068) / 0.065
        bd = np.sqrt(bx * bx + bz * bz)
        canvas = blend_layer(canvas, hex_rgb("#fda4af"), (1.0 - smoothstep(0.38, 1.05, bd)) * front * 0.90)
        canvas = blend_layer(canvas, hex_rgb("#fb7185"), (1.0 - smoothstep(0.0, 0.72, bd)) * front * 0.54)
        for k in (-1, 0, 1):
            tx = sgn * 0.39 + k * 0.028
            dt = sdf_segment(nx, nz, tx - 0.008, -0.088, tx + 0.008, -0.048)
            canvas = blend_layer(canvas, hex_rgb("#f43f5e"), (1.0 - smoothstep(0.004, 0.008, dt)) * (bd < 0.88) * front * 0.65)

    # Cheeky vertical oval black anime eyes + crisp white catchlights
    for sgn in (-1.0, 1.0):
        ecx, ecz = sgn * 0.215, 0.082
        rx, rz = 0.062, 0.112
        ed = (np.sqrt(((nx - ecx) / rx) ** 2 + ((nz - ecz) / rz) ** 2) - 1.0) * rx
        eye_m = (1.0 - smoothstep(-aa, aa, ed)) * front
        canvas = blend_layer(canvas, ink_navy, eye_m)
        ink_mask = np.maximum(ink_mask, eye_m)

        hd = np.sqrt(((nx - (ecx - 0.015)) / 0.022) ** 2 + ((nz - (ecz + 0.040)) / 0.033) ** 2) - 1.0
        hl_m = (1.0 - smoothstep(-0.08, 0.10, hd)) * eye_m
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), hl_m)
        ink_mask = np.where(hl_m > 0.5, 0.0, ink_mask)

        spd = np.sqrt(((nx - (ecx + 0.016)) / 0.011) ** 2 + ((nz - (ecz - 0.044)) / 0.013) ** 2) - 1.0
        sp_m = (1.0 - smoothstep(-0.10, 0.15, spd)) * eye_m
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), sp_m * 0.95)
        ink_mask = np.where(sp_m > 0.5, 0.0, ink_mask)

        br_z = 0.242 - 1.10 * (nx - sgn * 0.205) ** 2 - (nx - sgn * 0.215) * 0.09
        br_m = (1.0 - smoothstep(0.008, 0.013, np.abs(nz - br_z))) * smoothstep(0.072, 0.046, np.abs(nx - sgn * 0.215)) * front
        canvas = blend_layer(canvas, ink_navy, br_m * 0.90)
        ink_mask = np.maximum(ink_mask, br_m * 0.90)

    # Tiny cloud button nose
    nd = (np.sqrt((nx / 0.038) ** 2 + ((nz + 0.004) / 0.028) ** 2) - 1.0) * 0.028
    n_ink = (1.0 - smoothstep(-aa, aa, nd - 0.009)) * (nz > -0.022) * front
    n_fill = (1.0 - smoothstep(-aa, aa, nd)) * front
    canvas = blend_layer(canvas, ink_navy, n_ink * 0.92)
    canvas = blend_layer(canvas, hex_rgb("#ffffff"), n_fill)
    ink_mask = np.maximum(ink_mask, np.clip(n_ink - n_fill, 0.0, 1.0))

    # Cheerful curved Oda smile + dimple ticks
    sw = 0.180
    scurve = -0.150 + 2.15 * (nx * nx)
    sm_m = (1.0 - smoothstep(0.011, 0.016, np.abs(nz - scurve))) * (1.0 - smoothstep(sw - 0.014, sw + 0.006, np.abs(nx))) * front
    for sgn in (-1.0, 1.0):
        ce_z = -0.150 + 2.15 * sw * sw
        dd = sdf_segment(nx, nz, sgn * sw - sgn * 0.022, ce_z + 0.018, sgn * sw + sgn * 0.022, ce_z - 0.015)
        sm_m = np.maximum(sm_m, (1.0 - smoothstep(0.009, 0.014, dd)) * front)
    canvas = blend_layer(canvas, ink_navy, sm_m)
    ink_mask = np.maximum(ink_mask, sm_m)

    # --- QUADRANT TR (u>=0.5, v>=0.5): 6-Panel Berry-Red & White Striped Baseball Cap + Golden Visor ---
    in_cap_crown = ((u >= 0.50) & (v >= 0.625)).astype(np.float32)
    p_du, p_dv = u - 0.75, v - 0.8125
    p_rad = np.sqrt(p_du * p_du + p_dv * p_dv) / 0.170
    p_ang = (np.arctan2(p_dv, p_du) + math.pi + math.radians(12.0)) % math.tau
    sec_f = p_ang / (math.tau / 6.0)
    sec_idx = np.floor(sec_f).astype(np.int32) % 6
    frac_sec = sec_f - np.floor(sec_f)

    is_berry = (sec_idx % 2) == 0
    crown_c = np.where(
        is_berry[..., None],
        np.array(hex_rgb("#d61f5a"), dtype=np.float32)[None, None, :],
        np.array(hex_rgb("#ffffff"), dtype=np.float32)[None, None, :],
    )
    rim_s = smoothstep(0.65, 0.98, p_rad)
    crown_sh = np.where(
        is_berry[..., None],
        np.array(hex_rgb("#9f123f"), dtype=np.float32)[None, None, :],
        np.array(hex_rgb("#dce4f5"), dtype=np.float32)[None, None, :],
    )
    crown_c = crown_c * (1.0 - 0.42 * rim_s[..., None]) + crown_sh * (0.42 * rim_s[..., None])
    seam_d = np.minimum(frac_sec, 1.0 - frac_sec) * np.maximum(0.08, p_rad)
    seam_m = 1.0 - smoothstep(0.011, 0.020, seam_d)
    band_m = smoothstep(0.92, 0.97, p_rad)
    crown_c = blend_layer(crown_c, ink_navy, np.maximum(seam_m * 0.88, band_m * 0.92))
    btn_fill = 1.0 - smoothstep(0.11, 0.14, p_rad)
    btn_ring = (1.0 - smoothstep(0.14, 0.17, p_rad)) * smoothstep(0.10, 0.14, p_rad)
    crown_c = blend_layer(crown_c, hex_rgb("#d61f5a"), btn_fill)
    crown_c = blend_layer(crown_c, ink_navy, btn_ring)
    canvas = blend_layer(canvas, crown_c, in_cap_crown)

    # Golden-Yellow Baseball Visor Strip (u>=0.50, v in 0.50..0.625)
    in_visor = ((u >= 0.50) & (v >= 0.50) & (v < 0.625)).astype(np.float32)
    vt = np.clip((v - 0.50) / 0.125, 0.0, 1.0)
    vis_c = (
        np.array(hex_rgb("#facc15"), dtype=np.float32)[None, None, :] * (0.82 + 0.18 * vt[..., None])
        + np.array(hex_rgb("#d97706"), dtype=np.float32)[None, None, :] * (0.18 * (1.0 - vt[..., None]))
    )
    stitch_v = (1.0 - smoothstep(0.03, 0.06, np.abs(vt - 0.18))) * 0.85
    edge_v = 1.0 - smoothstep(0.05, 0.09, vt)
    vis_c = blend_layer(vis_c, ink_navy, np.maximum(stitch_v, edge_v))
    canvas = blend_layer(canvas, vis_c, in_visor)

    # --- QUADRANT BL & BR (v<0.5): Crackling Golden Lightning Bolt Charm Gradient ---
    in_bolt = (v < 0.50).astype(np.float32)
    bt = np.clip(v / 0.50, 0.0, 1.0)
    bu_rib = 1.0 - np.clip(np.abs((u % 0.50) / 0.50 - 0.5) * 2.0, 0.0, 1.0)
    bolt_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#fde047"), dtype=np.float32)
    bolt_c = blend_layer(bolt_c, hex_rgb("#f59e0b"), smoothstep(0.45, 0.98, 1.0 - bu_rib) * 0.75)
    bolt_c = blend_layer(bolt_c, hex_rgb("#ffffff"), smoothstep(0.55, 0.95, bu_rib) * (1.0 - 0.3 * bt) * 0.80)
    canvas = blend_layer(canvas, bolt_c, in_bolt)

    emissive = canvas * (0.28 * (1.0 - ink_mask)[..., None])
    emissive = np.where((v < 0.50)[..., None], bolt_c * 0.92, emissive)
    return canvas, emissive


def generate_prometheus_textures(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    u, v = make_uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#ff6a00"), dtype=np.float32)
    ink_darkness = np.zeros((size, size), dtype=np.float32)
    ink_color = hex_rgb(OUTLINE_INK_HEX)
    aa = 0.0050

    # --- QUADRANT TL (u<=0.5, v>=0.5): Toei Prometheus Core Face ---
    nx, ny, nz, front, in_tl = face_quadrant_normals(u, v)
    tl_m = in_tl.astype(np.float32)
    du, dv = u - 0.25, v - 0.75
    phi = np.arctan2(dv, du)
    limb = np.clip(1.0 - np.maximum(0.0, -ny), 0.0, 1.0)
    back_blend = smoothstep(-0.05, 0.55, ny)

    sun_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#ffe135"), dtype=np.float32)
    hot_d = np.sqrt((nx + 0.06) ** 2 + (nz - 0.14) ** 2)
    sun_c = blend_layer(sun_c, hex_rgb("#fff375"), (1.0 - smoothstep(0.05, 0.46, hot_d)) * front * 0.70)
    sun_c = blend_layer(sun_c, hex_rgb("#ff9505"), smoothstep(0.18, 0.62, limb))
    sun_c = blend_layer(sun_c, hex_rgb("#ff5e00"), smoothstep(0.50, 0.88, limb))
    sun_c = blend_layer(sun_c, hex_rgb("#e63900"), np.maximum(smoothstep(0.82, 1.0, limb) * 0.72, back_blend * 0.65))
    ray_wave = 0.5 + 0.5 * np.sin(phi * 18.0 + np.sin(phi * 7.0) * 0.8)
    sun_c = blend_layer(sun_c, hex_rgb("#ffb703"), ray_wave * smoothstep(0.45, 0.85, limb) * 0.22)
    canvas = blend_layer(canvas, sun_c, tl_m)

    # Vivid Crimson Circular Oda Cheek Blushes
    ax = np.abs(nx)
    cheek_d = np.sqrt(((ax - 0.625) / 0.115) ** 2 + ((nz + 0.025) / 0.106) ** 2)
    canvas = blend_layer(canvas, hex_rgb("#7f091d"), (1.0 - smoothstep(0.92, 1.05, cheek_d)) * front * 0.58)
    canvas = blend_layer(canvas, hex_rgb("#e11d48"), (1.0 - smoothstep(0.86, 0.95, cheek_d)) * front * 0.96)
    canvas = blend_layer(canvas, hex_rgb("#ff5c7c"), (1.0 - smoothstep(0.15, 0.65, np.sqrt(((ax - 0.61) / 0.06) ** 2 + (nz / 0.05) ** 2))) * front * 0.44)

    # Massive Ear-to-Ear Interlocking Sharp White-Fang Oda Grin
    mouth_w = 0.570
    ux = np.clip(nx / mouth_w, -1.2, 1.2)
    z_top = -0.092 + 0.155 * (ux * ux)
    z_bot = -0.490 + 0.550 * (ux * ux)
    in_x = (np.abs(nx) <= mouth_w + 0.03).astype(np.float32)
    d_mouth_raw = np.maximum(nz - z_top, z_bot - nz)
    corner_d = np.sqrt((np.abs(nx) - mouth_w) ** 2 + (nz - (-0.092 + 0.155)) ** 2)
    d_mouth = np.where(np.abs(nx) <= mouth_w, d_mouth_raw, corner_d)

    m_outer = (1.0 - smoothstep(-aa, aa, d_mouth - 0.026)) * front
    m_inner = (1.0 - smoothstep(-aa, aa, d_mouth)) * front * in_x
    canvas = blend_layer(canvas, ink_color, m_outer)
    ink_darkness = np.maximum(ink_darkness, m_outer)
    canvas = blend_layer(canvas, hex_rgb("#260309"), m_inner)
    ink_darkness = np.where(m_inner > 0.5, 0.76, ink_darkness)

    tooth_fill = np.zeros((size, size), dtype=np.float32)
    tooth_ink = np.zeros((size, size), dtype=np.float32)

    u_edges = np.linspace(-0.52, 0.52, 8)
    for i in range(7):
        x0, x1 = float(u_edges[i]), float(u_edges[i + 1])
        xm = 0.5 * (x0 + x1)
        ux0, ux1, uxm = x0 / mouth_w, x1 / mouth_w, xm / mouth_w
        zt0 = -0.092 + 0.155 * ux0 * ux0 + 0.012
        zt1 = -0.092 + 0.155 * ux1 * ux1 + 0.012
        ztm = -0.092 + 0.155 * uxm * uxm
        zbm = -0.490 + 0.550 * uxm * uxm
        tip_z = ztm - max(0.03, ztm - zbm) * 0.60
        sd = sdf_polygon(nx, nz, [(x0, zt0), (x1, zt1), (xm * 0.96, tip_z)])
        tooth_ink = np.maximum(tooth_ink, 1.0 - smoothstep(-aa, aa, sd))
        tooth_fill = np.maximum(tooth_fill, 1.0 - smoothstep(-aa, aa, sd + 0.014))

    l_edges = np.linspace(-0.45, 0.45, 7)
    for i in range(6):
        x0, x1 = float(l_edges[i]), float(l_edges[i + 1])
        xm = 0.5 * (x0 + x1)
        ux0, ux1, uxm = x0 / mouth_w, x1 / mouth_w, xm / mouth_w
        zb0 = -0.490 + 0.550 * ux0 * ux0 - 0.012
        zb1 = -0.490 + 0.550 * ux1 * ux1 - 0.012
        ztm = -0.092 + 0.155 * uxm * uxm
        zbm = -0.490 + 0.550 * uxm * uxm
        tip_z = zbm + max(0.03, ztm - zbm) * 0.56
        sd = sdf_polygon(nx, nz, [(x0, zb0), (xm * 0.97, tip_z), (x1, zb1)])
        tooth_ink = np.maximum(tooth_ink, 1.0 - smoothstep(-aa, aa, sd))
        tooth_fill = np.maximum(tooth_fill, 1.0 - smoothstep(-aa, aa, sd + 0.013))

    t_ink_c = tooth_ink * m_inner
    t_fill_c = tooth_fill * m_inner
    canvas = blend_layer(canvas, ink_color, t_ink_c)
    canvas = blend_layer(canvas, hex_rgb("#fffbeb"), t_fill_c)
    ink_darkness = np.where(t_fill_c > 0.5, 0.0, np.maximum(ink_darkness, t_ink_c))

    lip_ring = np.clip(m_outer - (1.0 - smoothstep(-aa, aa, d_mouth + 0.004)) * in_x, 0.0, 1.0)
    for sgn in (-1.0, 1.0):
        dt = sdf_segment(nx, nz, sgn * 0.55, 0.092, sgn * 0.60, 0.028)
        lip_ring = np.maximum(lip_ring, (1.0 - smoothstep(0.010, 0.015, dt)) * front)
    canvas = blend_layer(canvas, ink_color, lip_ring)
    ink_darkness = np.maximum(ink_darkness, lip_ring)

    # Wide Crazed Round White Anime Eyes + Pinpoint Black Pupils
    for sgn in (-1.0, 1.0):
        ecx, ecz = sgn * 0.285, 0.175
        ang = -sgn * 0.16
        ca, sa = math.cos(ang), math.sin(ang)
        ex = (nx - ecx) * ca - (nz - ecz) * sa
        ez = (nx - ecx) * sa + (nz - ecz) * ca
        rx, rz = 0.162, 0.148
        ed = (np.sqrt((ex / rx) ** 2 + (ez / rz) ** 2) - 1.0) * rz
        e_ink = (1.0 - smoothstep(-aa, aa, ed - 0.025)) * front
        e_wht = (1.0 - smoothstep(-aa, aa, ed)) * front
        canvas = blend_layer(canvas, ink_color, e_ink)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), e_wht)
        canvas = blend_layer(canvas, hex_rgb("#fde68a"), e_wht * smoothstep(0.04, 0.13, ez) * 0.35)
        ink_darkness = np.where(e_wht > 0.5, 0.0, np.maximum(ink_darkness, e_ink))

        pd = np.sqrt(((nx - sgn * 0.252) / 0.033) ** 2 + ((nz - 0.162) / 0.037) ** 2) - 1.0
        pm = (1.0 - smoothstep(-0.08, 0.08, pd)) * e_wht
        canvas = blend_layer(canvas, ink_color, pm)
        ink_darkness = np.maximum(ink_darkness, pm)

    # Flame-Licked Scowling Golden Eyebrows Edged in Crimson & Ink
    brow_poly = [
        (0.035, 0.225), (0.160, 0.275), (0.285, 0.340), (0.430, 0.425), (0.565, 0.525),
        (0.485, 0.530), (0.515, 0.585), (0.395, 0.505), (0.410, 0.555),
        (0.275, 0.445), (0.280, 0.495), (0.145, 0.375), (0.030, 0.290),
    ]
    for sgn in (-1.0, 1.0):
        pts = [(sgn * x, z) for (x, z) in brow_poly]
        if sgn < 0.0:
            pts = list(reversed(pts))
        sdb = sdf_polygon(nx, nz, pts)
        b_ink = (1.0 - smoothstep(-aa, aa, sdb - 0.020)) * front
        b_crm = (1.0 - smoothstep(-aa, aa, sdb - 0.007)) * front
        b_gld = (1.0 - smoothstep(-aa, aa, sdb + 0.005)) * front
        canvas = blend_layer(canvas, ink_color, b_ink)
        canvas = blend_layer(canvas, hex_rgb("#dc2626"), b_crm)
        canvas = blend_layer(canvas, hex_rgb("#fff04d"), b_gld)
        ink_darkness = np.where(b_gld > 0.5, 0.0, np.maximum(ink_darkness, b_ink * 0.95))

    # --- QUADRANT TR (u>=0.5, v>=0.5): Inner (0.50..0.75) & Outer (0.75..1.00) Solar Flame Gradients ---
    fv = np.clip((v - 0.50) / 0.50, 0.0, 1.0)
    in_f1 = ((u >= 0.50) & (u < 0.75) & (v >= 0.50)).astype(np.float32)
    rib1 = 1.0 - np.clip(np.abs((u - 0.625) / 0.125), 0.0, 1.0)
    fc1 = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#fde047"), dtype=np.float32)
    fc1 = blend_layer(fc1, hex_rgb("#ff7b00"), smoothstep(0.32, 0.96, fv))
    fc1 = blend_layer(fc1, hex_rgb("#fff9a6"), smoothstep(0.25, 0.88, rib1 * (1.0 - 0.4 * fv)) * (1.0 - smoothstep(0.45, 0.92, fv)))
    canvas = blend_layer(canvas, fc1, in_f1)

    in_f2 = ((u >= 0.75) & (v >= 0.50)).astype(np.float32)
    rib2 = 1.0 - np.clip(np.abs((u - 0.875) / 0.125), 0.0, 1.0)
    fc2 = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#ff6600"), dtype=np.float32)
    fc2 = blend_layer(fc2, hex_rgb("#ffb703"), (1.0 - smoothstep(0.0, 0.44, fv)) * 0.88)
    fc2 = blend_layer(fc2, hex_rgb("#dc2626"), smoothstep(0.48, 0.95, fv))
    fc2 = blend_layer(fc2, hex_rgb("#b91c1c"), smoothstep(0.72, 1.0, 1.0 - rib2) * 0.48)
    fc2 = blend_layer(fc2, hex_rgb("#ffe135"), smoothstep(0.30, 0.90, rib2 * (1.0 - 0.5 * fv)) * 0.65)
    canvas = blend_layer(canvas, fc2, in_f2)

    # Bottom half backup solar glow swatch
    canvas = paint_rect_tile(canvas, u, v, 0.00, 1.00, 0.00, 0.50, hex_rgb("#ff8800"))

    # Self-masking emissive map: black manga ink lines stay pitch-black (0 emission)!
    emissive = canvas * (1.0 - np.clip(ink_darkness, 0.0, 1.0))[..., None] * 0.88
    return canvas, emissive


def generate_ragnir_textures(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    u, v = make_uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#d96b27"), dtype=np.float32)
    emissive = np.zeros((size, size, 3), dtype=np.float32)
    ink = hex_rgb(OUTLINE_INK_HEX)
    aa = 0.0052

    # --- QUADRANT TL (u<=0.5, v>=0.5): Ratatoskr Chibi Nordic Squirrel Face ---
    nx, ny, nz, front, in_tl = face_quadrant_normals(u, v)
    tl_m = in_tl.astype(np.float32)

    # Warm russet-amber fur + burnished cel edges + creamy muzzle/cheek cushions + forehead blaze
    rus_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#d96b27"), dtype=np.float32)
    rus_c = blend_layer(rus_c, hex_rgb("#f59e0b"), smoothstep(0.10, 0.55, nz) * 0.52)
    rus_c = blend_layer(rus_c, hex_rgb("#9a3412"), smoothstep(0.52, 0.92, np.abs(nx)) * 0.60)

    # Creamy lower chubby cheeks & snout pad
    low_cheek = np.sqrt((nx / 0.44) ** 2 + ((nz + 0.20) / 0.22) ** 2)
    snout_pad = np.sqrt((nx / 0.20) ** 2 + ((nz + 0.11) / 0.16) ** 2)
    cream_m = np.maximum(1.0 - smoothstep(0.75, 1.05, low_cheek), 1.0 - smoothstep(0.72, 1.02, snout_pad)) * front
    rus_c = blend_layer(rus_c, hex_rgb("#fff7ed"), cream_m * 0.94)

    # Cute Nordic golden-cream forehead diamond rune-blaze
    blaze_sd = sdf_polygon(nx, nz, [(0.0, 0.18), (0.045, 0.29), (0.0, 0.40), (-0.045, 0.29)])
    blaze_m = (1.0 - smoothstep(-aa, aa * 2.0, blaze_sd)) * front
    rus_c = blend_layer(rus_c, hex_rgb("#fde68a"), blaze_m * 0.88)
    canvas = blend_layer(canvas, rus_c, tl_m)
    emissive = blend_layer(emissive, hex_rgb("#fde047"), blaze_m * 0.35)

    # Rosy peach cheek blushes
    for sgn in (-1.0, 1.0):
        bd = np.sqrt(((nx - sgn * 0.43) / 0.11) ** 2 + ((nz + 0.095) / 0.068) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#fda4af"), (1.0 - smoothstep(0.35, 1.05, bd)) * front * 0.84)
        for k in (-1, 1):
            tx = sgn * 0.43 + k * 0.024
            dt = sdf_segment(nx, nz, tx - 0.008, -0.115, tx + 0.008, -0.075)
            canvas = blend_layer(canvas, hex_rgb("#f43f5e"), (1.0 - smoothstep(0.004, 0.009, dt)) * (bd < 0.9) * front * 0.58)

    # Bright Sparkling Emerald Anime Eyes!
    for sgn in (-1.0, 1.0):
        ecx, ecz = sgn * 0.270, 0.055
        rx, rz = 0.118, 0.132
        ed = (np.sqrt(((nx - ecx) / rx) ** 2 + ((nz - ecz) / rz) ** 2) - 1.0) * rx
        e_ink = (1.0 - smoothstep(-aa, aa, ed - 0.017)) * front
        e_wht = (1.0 - smoothstep(-aa, aa, ed)) * front
        canvas = blend_layer(canvas, ink, e_ink)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), e_wht)

        # Rich Emerald Iris inside white sclera edge
        irx, irz = 0.096, 0.116
        idist = (np.sqrt(((nx - ecx) / irx) ** 2 + ((nz - ecz) / irz) ** 2) - 1.0) * irx
        iris_m = (1.0 - smoothstep(-aa, aa, idist)) * e_wht
        canvas = blend_layer(canvas, hex_rgb("#065f46"), iris_m)
        # Glowing mint-emerald lower crescent
        em_cres = smoothstep(ecz + 0.04, ecz - 0.08, nz) * iris_m
        canvas = blend_layer(canvas, hex_rgb("#10b981"), em_cres * 0.92)
        canvas = blend_layer(canvas, hex_rgb("#6ee7b7"), smoothstep(ecz - 0.02, ecz - 0.09, nz) * iris_m * 0.78)
        emissive = blend_layer(emissive, hex_rgb("#34d399"), em_cres * 0.42)

        # Deep emerald-black pupil
        pd = np.sqrt(((nx - ecx) / 0.048) ** 2 + ((nz - ecz) / 0.060) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#022c22"), (1.0 - smoothstep(0.75, 1.0, pd)) * iris_m)

        # Bold anime upper lash arch + crisp white catchlights
        lash = (1.0 - smoothstep(-aa, aa, ed - 0.018)) * smoothstep(ecz + 0.05, ecz + 0.10, nz) * front
        canvas = blend_layer(canvas, ink, lash)
        hl1 = np.sqrt(((nx - (ecx - 0.036)) / 0.035) ** 2 + ((nz - (ecz + 0.046)) / 0.043) ** 2)
        hl2 = np.sqrt(((nx - (ecx + 0.036)) / 0.016) ** 2 + ((nz - (ecz - 0.048)) / 0.018) ** 2)
        hl_comb = np.maximum(1.0 - smoothstep(0.76, 1.02, hl1), (1.0 - smoothstep(0.72, 1.05, hl2)) * 0.95) * e_wht
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), hl_comb)
        emissive = blend_layer(emissive, hex_rgb("#ffffff"), hl_comb * 0.25)

        # Fluffy golden-cream chibi Nordic brow dot/arc
        bd_ov = np.sqrt(((nx - sgn * 0.22) / 0.048) ** 2 + ((nz - 0.225) / 0.026) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#fef3c7"), (1.0 - smoothstep(0.75, 1.05, bd_ov)) * front * 0.95)

    # Cute dark-brown squirrel button nose + 'w' squirrel smile + adorable single white rodent tooth!
    nd = np.sqrt((nx / 0.044) ** 2 + ((nz + 0.055) / 0.032) ** 2)
    canvas = blend_layer(canvas, ink, (1.0 - smoothstep(0.85, 1.06, nd)) * front)
    canvas = blend_layer(canvas, hex_rgb("#451a03"), (1.0 - smoothstep(0.72, 0.92, nd)) * front)
    canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(0.0, 0.45, np.sqrt(((nx + 0.012) / 0.02) ** 2 + ((nz + 0.044) / 0.014) ** 2))) * front * 0.75)

    # Cute single rounded white squirrel front tooth under 'w' lip
    tooth_sd = sdf_polygon(nx, nz, [(-0.028, -0.132), (0.028, -0.132), (0.022, -0.182), (-0.022, -0.182)])
    canvas = blend_layer(canvas, ink, (1.0 - smoothstep(-aa, aa, tooth_sd - 0.011)) * front)
    canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa, aa, tooth_sd)) * front)

    for sgn in (-1.0, 1.0):
        wx = np.abs(nx) - 0.058
        wz = -0.138 + 3.2 * (wx * wx)
        wm = (1.0 - smoothstep(0.009, 0.014, np.abs(nz - wz))) * (np.abs(nx) <= 0.125) * front
        canvas = blend_layer(canvas, ink, wm)

    # --- QUADRANT TR (u>=0.5, v>=0.5): Plush Tail Streaked with Glowing Cyan-Gold Elbaf Yggdrasil Runes ---
    in_tail = ((u >= 0.50) & (v >= 0.50)).astype(np.float32)
    tu = np.clip((u - 0.50) / 0.50, 0.0, 1.0)  # around tail circumference
    tv = np.clip((v - 0.50) / 0.50, 0.0, 1.0)  # 0 (root) -> 1 (curled plume tip)

    tail_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#d96b27"), dtype=np.float32)
    tail_c = blend_layer(tail_c, hex_rgb("#9a3412"), smoothstep(0.15, 0.55, tv) * (1.0 - smoothstep(0.72, 0.92, tv)) * 0.55)
    # Creamy-golden plush tail tip!
    fur_zig = 0.035 * np.cos(tu * math.tau * 6.0)
    tip_cream = smoothstep(0.74 + fur_zig, 0.86 + fur_zig, tv)
    tail_c = blend_layer(tail_c, hex_rgb("#fef3c7"), tip_cream * 0.95)

    # Flowing Cyan & Golden Elbaf Yggdrasil Lightning Veins + Elder Futhark Nordic Runes along both sides of tail!
    vein1 = np.abs(np.sin((tu * 2.0 + tv * 1.35) * math.pi))
    vein2 = np.abs(np.sin((tu * 2.0 - tv * 1.15 + 0.5) * math.pi))
    gold_streak = (1.0 - smoothstep(0.04, 0.11, vein1)) * smoothstep(0.08, 0.22, tv) * (1.0 - smoothstep(0.84, 0.96, tv))
    cyan_streak = (1.0 - smoothstep(0.025, 0.075, vein2)) * smoothstep(0.10, 0.25, tv) * (1.0 - smoothstep(0.86, 0.97, tv))

    # Crisp Elder Futhark Algiz (Y-tree) & Sowilo (lightning) rune sigils along left/right tail flanks (tu=0.25, 0.75)
    rune_m = np.zeros((size, size), dtype=np.float32)
    for r_u in (0.25, 0.75):
        # Algiz Yggdrasil Rune at tv=0.38
        d_stem = sdf_segment(tu, tv, r_u, 0.29, r_u, 0.47)
        d_br1 = sdf_segment(tu, tv, r_u, 0.37, r_u - 0.055, 0.45)
        d_br2 = sdf_segment(tu, tv, r_u, 0.37, r_u + 0.055, 0.45)
        # Sowilo Thunder Rune at tv=0.62
        d_s1 = sdf_segment(tu, tv, r_u - 0.045, 0.55, r_u + 0.045, 0.61)
        d_s2 = sdf_segment(tu, tv, r_u + 0.045, 0.61, r_u - 0.045, 0.64)
        d_s3 = sdf_segment(tu, tv, r_u - 0.045, 0.64, r_u + 0.045, 0.70)
        d_r = np.minimum(np.minimum(d_stem, np.minimum(d_br1, d_br2)), np.minimum(d_s1, np.minimum(d_s2, d_s3)))
        rune_m = np.maximum(rune_m, 1.0 - smoothstep(0.011, 0.020, d_r))

    tail_c = blend_layer(tail_c, hex_rgb("#fde047"), gold_streak * 0.88)
    tail_c = blend_layer(tail_c, hex_rgb("#22d3ee"), np.maximum(cyan_streak * 0.92, rune_m))
    tail_c = blend_layer(tail_c, hex_rgb("#e0f2fe"), (1.0 - smoothstep(0.004, 0.010, np.where(rune_m > 0.2, 0.004, 1.0))) * rune_m * 0.75)
    canvas = blend_layer(canvas, tail_c, in_tail)

    tail_em = (
        np.array(hex_rgb("#fde047"), dtype=np.float32)[None, None, :] * (gold_streak[..., None] * 0.75)
        + np.array(hex_rgb("#22d3ee"), dtype=np.float32)[None, None, :] * (np.maximum(cyan_streak, rune_m)[..., None] * 1.05)
    )
    emissive = np.where((in_tail > 0.5)[..., None], np.clip(tail_em, 0.0, 1.0), emissive)

    # --- QUADRANT BL (u<0.5, v<0.5): Creamy Chest Tuft (0.25..0.50) & Russet Body Fur (0.00..0.25) ---
    in_chest = ((u < 0.50) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    ct = np.clip((v - 0.25) / 0.25, 0.0, 1.0)
    chest_c = (
        np.array(hex_rgb("#fffbeb"), dtype=np.float32)[None, None, :] * (0.75 + 0.25 * ct[..., None])
        + np.array(hex_rgb("#fde68a"), dtype=np.float32)[None, None, :] * (0.25 * (1.0 - ct[..., None]))
    )
    canvas = blend_layer(canvas, chest_c, in_chest)

    in_body = ((u < 0.50) & (v < 0.25)).astype(np.float32)
    bt = np.clip(v / 0.25, 0.0, 1.0)
    body_c = (
        np.array(hex_rgb("#d96b27"), dtype=np.float32)[None, None, :] * (0.68 + 0.32 * bt[..., None])
        + np.array(hex_rgb("#9a3412"), dtype=np.float32)[None, None, :] * (0.32 * (1.0 - bt[..., None]))
    )
    canvas = blend_layer(canvas, body_c, in_body)

    # --- QUADRANT BR (u>=0.5, v<0.5): Glowing Golden Rune-Acorn, Oak Cap, Golden Viking Circlet, Horns ---
    # BR-TL (0.50..0.75, 0.25..0.50): Glowing Golden Rune-Acorn Nut
    in_nut = ((u >= 0.50) & (u < 0.75) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    au, av = (u - 0.625) / 0.125, (v - 0.375) / 0.125
    nut_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f59e0b"), dtype=np.float32)
    nut_c = blend_layer(nut_c, hex_rgb("#fef08a"), (1.0 - smoothstep(0.1, 0.9, np.sqrt(au * au + av * av))) * 0.85)
    # Glowing cyan-white Yggdrasil rune etched on front of acorn
    da_s = sdf_segment(au, av, 0.0, -0.45, 0.0, 0.45)
    da_b1 = sdf_segment(au, av, 0.0, 0.05, -0.32, 0.38)
    da_b2 = sdf_segment(au, av, 0.0, 0.05, 0.32, 0.38)
    da_ring = np.abs(np.sqrt(au * au + av * av) - 0.56)
    acorn_rune = 1.0 - smoothstep(0.05, 0.09, np.minimum(np.minimum(da_s, np.minimum(da_b1, da_b2)), da_ring))
    nut_c = blend_layer(nut_c, hex_rgb("#22d3ee"), acorn_rune * 0.95)
    nut_c = blend_layer(nut_c, hex_rgb("#ffffff"), (1.0 - smoothstep(0.02, 0.045, np.minimum(da_s, np.minimum(da_b1, da_b2)))) * 0.85)
    canvas = blend_layer(canvas, nut_c, in_nut)
    emissive = np.where((in_nut > 0.5)[..., None], nut_c * (0.55 + 0.45 * acorn_rune[..., None]), emissive)

    # BR-TR (0.75..1.00, 0.25..0.50): Crosshatched Woody Oak Acorn Cap
    in_oak = ((u >= 0.75) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    xhatch = np.minimum(
        np.abs(np.sin(((u - 0.75) * 36.0 + (v - 0.25) * 36.0) * math.pi)),
        np.abs(np.sin(((u - 0.75) * 36.0 - (v - 0.25) * 36.0) * math.pi)),
    )
    oak_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#854d0e"), dtype=np.float32)
    oak_c = blend_layer(oak_c, hex_rgb("#451a03"), (1.0 - smoothstep(0.08, 0.22, xhatch)) * 0.75)
    canvas = blend_layer(canvas, oak_c, in_oak)

    # BR-BL (0.50..0.75, 0.00..0.25): Golden Viking Circlet + Cyan Center Gem (0.70..0.75)
    in_circ = ((u >= 0.50) & (u < 0.70) & (v < 0.25)).astype(np.float32)
    knot = np.abs(np.sin((u - 0.50) * 55.0) * np.cos(v * 40.0))
    circ_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#fbbf24"), dtype=np.float32)
    circ_c = blend_layer(circ_c, hex_rgb("#b45309"), (1.0 - smoothstep(0.10, 0.28, knot)) * 0.65)
    circ_c = blend_layer(circ_c, hex_rgb("#fef08a"), smoothstep(0.65, 0.95, knot) * 0.60)
    canvas = blend_layer(canvas, circ_c, in_circ)
    emissive = blend_layer(emissive, hex_rgb("#fbbf24"), in_circ * 0.25)

    canvas = paint_rect_tile(canvas, u, v, 0.70, 0.75, 0.00, 0.25, hex_rgb("#22d3ee"))
    emissive = paint_rect_tile(emissive, u, v, 0.70, 0.75, 0.00, 0.25, hex_rgb("#22d3ee"))

    # BR-BR (0.75..1.00, 0.00..0.25): Ivory-Gold Mini Viking Horns (0.75..0.90) & Pink Inner Ear (0.90..1.00)
    ht = np.clip(v / 0.25, 0.0, 1.0)
    horn_c = (
        np.array(hex_rgb("#fffbeb"), dtype=np.float32)[None, None, :] * ht[..., None]
        + np.array(hex_rgb("#d97706"), dtype=np.float32)[None, None, :] * (1.0 - ht[..., None])
    )
    canvas = paint_rect_tile(canvas, u, v, 0.75, 0.90, 0.00, 0.25, horn_c)
    canvas = paint_rect_tile(canvas, u, v, 0.90, 1.00, 0.00, 0.25, hex_rgb("#fda4af"))

    return canvas, np.clip(emissive, 0.0, 1.0)


def generate_sunny_textures(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    u, v = make_uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f4c78e"), dtype=np.float32)
    emissive = np.zeros((size, size, 3), dtype=np.float32)
    ink = hex_rgb(OUTLINE_INK_HEX)
    aa = 0.0052

    # --- QUADRANT TL (u<=0.5, v>=0.5): Thousand Sunny Smiling Tan Lion Cub Face ---
    nx, ny, nz, front, in_tl = face_quadrant_normals(u, v)
    tl_m = in_tl.astype(np.float32)

    cub_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f4c78e"), dtype=np.float32)
    cub_c = blend_layer(cub_c, hex_rgb("#fde68a"), smoothstep(0.15, 0.55, nz) * 0.45)
    cub_c = blend_layer(cub_c, hex_rgb("#d99b52"), smoothstep(0.55, 0.92, np.sqrt(nx * nx + nz * nz)) * 0.55)

    # Plump creamy-white 'w' lion cub muzzle cheeks & chin
    m_l = np.sqrt(((nx + 0.105) / 0.145) ** 2 + ((nz + 0.135) / 0.115) ** 2)
    m_r = np.sqrt(((nx - 0.105) / 0.145) ** 2 + ((nz + 0.135) / 0.115) ** 2)
    m_ch = np.sqrt((nx / 0.16) ** 2 + ((nz + 0.24) / 0.12) ** 2)
    muz_m = np.maximum(np.maximum(1.0 - smoothstep(0.75, 1.02, m_l), 1.0 - smoothstep(0.75, 1.02, m_r)), 1.0 - smoothstep(0.75, 1.05, m_ch)) * front
    cub_c = blend_layer(cub_c, hex_rgb("#fffbeb"), muz_m * 0.96)
    canvas = blend_layer(canvas, cub_c, tl_m)

    # Rosy coral cheek blushes + blush ticks
    for sgn in (-1.0, 1.0):
        bd = np.sqrt(((nx - sgn * 0.43) / 0.112) ** 2 + ((nz + 0.085) / 0.068) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#fda4af"), (1.0 - smoothstep(0.35, 1.05, bd)) * front * 0.88)
        for k in (-1, 1):
            tx = sgn * 0.43 + k * 0.024
            dt = sdf_segment(nx, nz, tx - 0.008, -0.105, tx + 0.008, -0.065)
            canvas = blend_layer(canvas, hex_rgb("#f43f5e"), (1.0 - smoothstep(0.004, 0.009, dt)) * (bd < 0.9) * front * 0.62)

    # Sparkling Joyful Anime Eyes (Bigger, Wider Thousand Sunny Mascot Charm!)
    for sgn in (-1.0, 1.0):
        ecx, ecz = sgn * 0.295, 0.088
        rx, rz = 0.134, 0.150
        ed = (np.sqrt(((nx - ecx) / rx) ** 2 + ((nz - ecz) / rz) ** 2) - 1.0) * rx
        e_ink = (1.0 - smoothstep(-aa, aa, ed - 0.018)) * front
        e_fill = (1.0 - smoothstep(-aa, aa, ed)) * front
        canvas = blend_layer(canvas, ink, e_ink)
        canvas = blend_layer(canvas, hex_rgb("#1c1008"), e_fill)

        # Warm golden-amber lower iris glow
        cres = smoothstep(ecz + 0.02, ecz - 0.09, nz) * e_fill
        canvas = blend_layer(canvas, hex_rgb("#d97706"), cres * 0.88)
        canvas = blend_layer(canvas, hex_rgb("#fbbf24"), smoothstep(ecz - 0.03, ecz - 0.10, nz) * e_fill * 0.70)
        pd = np.sqrt(((nx - ecx) / 0.058) ** 2 + ((nz - ecz) / 0.070) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#120904"), (1.0 - smoothstep(0.75, 1.0, pd)) * e_fill)

        # Large white upper-left catchlight + lower-right sparkle
        hl1 = np.sqrt(((nx - (ecx - 0.040)) / 0.044) ** 2 + ((nz - (ecz + 0.052)) / 0.052) ** 2)
        hl2 = np.sqrt(((nx - (ecx + 0.042)) / 0.020) ** 2 + ((nz - (ecz - 0.054)) / 0.022) ** 2)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(0.76, 1.02, hl1)) * e_fill)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(0.72, 1.05, hl2)) * e_fill * 0.95)

        # Cute rounded golden-brown brow arch
        bz = 0.285 - 1.25 * (nx - ecx) ** 2
        bm = (1.0 - smoothstep(0.011, 0.017, np.abs(nz - bz))) * (1.0 - smoothstep(0.088, 0.112, np.abs(nx - ecx))) * front
        canvas = blend_layer(canvas, hex_rgb("#5c2d16"), bm * 0.90)

    # Cheerful Wide Lion Cub Grin + Happy Pink Tongue + Cute Little Cub Corner Fangs!
    phil = sdf_segment(nx, nz, 0.0, -0.065, 0.0, -0.135)
    canvas = blend_layer(canvas, ink, (1.0 - smoothstep(0.008, 0.013, phil)) * front * 0.92)

    mw = 0.175
    z_mt = -0.135 + 0.75 * (nx * nx)
    z_mb = -0.285 + 3.60 * (nx * nx)
    dm = np.maximum(nz - z_mt, z_mb - nz)
    in_mx = (np.abs(nx) <= mw).astype(np.float32)
    m_out = (1.0 - smoothstep(-aa, aa, dm - 0.016)) * in_mx * front
    m_in = (1.0 - smoothstep(-aa, aa, dm)) * in_mx * front
    canvas = blend_layer(canvas, ink, m_out)
    canvas = blend_layer(canvas, hex_rgb("#59111e"), m_in)
    td = np.sqrt((nx / 0.125) ** 2 + ((nz + 0.255) / 0.072) ** 2)
    canvas = blend_layer(canvas, hex_rgb("#fb7185"), (1.0 - smoothstep(0.84, 1.02, td)) * m_in)
    # Cute tiny upper corner cub fangs
    for sgn in (-1.0, 1.0):
        fsd = sdf_polygon(nx, nz, [(sgn * 0.095, -0.126), (sgn * 0.135, -0.122), (sgn * 0.115, -0.168)])
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa, aa, fsd)) * m_in)

    # --- QUADRANT TR (u>=0.5, v>=0.5): Golden-Yellow (0.50..0.75) & Tangerine (0.75..1.00) Sunflower Petals ---
    pv = np.clip((v - 0.50) / 0.50, 0.0, 1.0)
    in_p1 = ((u >= 0.50) & (u < 0.75) & (v >= 0.50)).astype(np.float32)
    rib1 = 1.0 - np.clip(np.abs((u - 0.625) / 0.125), 0.0, 1.0)
    pc1 = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#facc15"), dtype=np.float32)
    pc1 = blend_layer(pc1, hex_rgb("#d97706"), (1.0 - smoothstep(0.0, 0.30, pv)) * 0.55)
    pc1 = blend_layer(pc1, hex_rgb("#fef08a"), smoothstep(0.35, 0.92, rib1) * smoothstep(0.15, 0.85, pv) * 0.72)
    canvas = blend_layer(canvas, pc1, in_p1)
    emissive = blend_layer(emissive, pc1 * 0.26, in_p1)

    in_p2 = ((u >= 0.75) & (v >= 0.50)).astype(np.float32)
    rib2 = 1.0 - np.clip(np.abs((u - 0.875) / 0.125), 0.0, 1.0)
    pc2 = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f97316"), dtype=np.float32)
    pc2 = blend_layer(pc2, hex_rgb("#c2410c"), (1.0 - smoothstep(0.0, 0.32, pv)) * 0.58)
    pc2 = blend_layer(pc2, hex_rgb("#fde047"), smoothstep(0.40, 0.94, rib2) * smoothstep(0.18, 0.85, pv) * 0.58)
    canvas = blend_layer(canvas, pc2, in_p2)
    emissive = blend_layer(emissive, pc2 * 0.24, in_p2)

    # --- QUADRANT BL (u<0.5, v<0.5): Crimson-and-Gold Miniature Captain's Cape ---
    in_cape = ((u < 0.50) & (v < 0.50)).astype(np.float32)
    cu, cv = u / 0.50, v / 0.50
    folds = 0.5 + 0.5 * np.cos(cu * math.tau * 3.0)
    cape_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#dc2626"), dtype=np.float32)
    cape_c = blend_layer(cape_c, hex_rgb("#991b1b"), folds * 0.38)
    # Bold Golden-Yellow Captain's Hem & Side Trim + Dark Manga Ink Piping
    gold_hem = np.maximum(1.0 - smoothstep(0.13, 0.16, cv), 1.0 - smoothstep(0.08, 0.11, np.minimum(cu, 1.0 - cu)))
    ink_pipe = np.abs(cv - 0.145) < 0.012
    cape_c = blend_layer(cape_c, hex_rgb("#fbbf24"), gold_hem)
    cape_c = blend_layer(cape_c, ink, ink_pipe.astype(np.float32) * 0.85)
    canvas = blend_layer(canvas, cape_c, in_cape)

    # --- QUADRANT BR (u>=0.5, v<0.5): Golden Straw Hat Medallion, Tan Fur, White Paws, Pink Nose ---
    # BR-TL (0.50..0.75, 0.25..0.50): Golden Straw Hat Emblem Chest Medallion!
    in_med = ((u >= 0.50) & (u < 0.75) & (v >= 0.25) & (v < 0.50)).astype(np.float32)
    mu, mv = (u - 0.625) / 0.125, (v - 0.375) / 0.125
    mr = np.sqrt(mu * mu + mv * mv)
    med_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#fbbf24"), dtype=np.float32)
    med_c = blend_layer(med_c, hex_rgb("#fef08a"), (1.0 - smoothstep(0.1, 0.8, mr)) * 0.55)
    med_c = blend_layer(med_c, hex_rgb("#b45309"), smoothstep(0.68, 0.78, mr) * (1.0 - smoothstep(0.84, 0.90, mr)) * 0.80)
    med_c = blend_layer(med_c, ink, (1.0 - smoothstep(0.02, 0.05, np.abs(mr - 0.76))) * 0.85)

    # Iconic Straw Hat Jolly Roger Emblem painted crisp in center of Golden Medallion!
    cb1 = sdf_segment(mu, mv, -0.44, -0.36, 0.44, 0.32)
    cb2 = sdf_segment(mu, mv, -0.44, 0.32, 0.44, -0.36)
    bones = 1.0 - smoothstep(0.055, 0.080, np.minimum(cb1, cb2))
    bones_in = 1.0 - smoothstep(0.032, 0.052, np.minimum(cb1, cb2))
    med_c = blend_layer(med_c, ink, bones)
    med_c = blend_layer(med_c, hex_rgb("#ffffff"), bones_in)

    skull_d = np.sqrt((mu / 0.26) ** 2 + ((mv + 0.05) / 0.26) ** 2)
    jaw_d = np.sqrt((mu / 0.16) ** 2 + ((mv + 0.28) / 0.13) ** 2)
    sk_m = np.maximum(1.0 - smoothstep(0.92, 1.04, skull_d), 1.0 - smoothstep(0.88, 1.04, jaw_d))
    sk_in = np.maximum(1.0 - smoothstep(0.78, 0.90, skull_d), 1.0 - smoothstep(0.72, 0.86, jaw_d))
    med_c = blend_layer(med_c, ink, sk_m)
    med_c = blend_layer(med_c, hex_rgb("#ffffff"), sk_in)
    # Skull eye sockets
    for sgn in (-1.0, 1.0):
        esd = np.sqrt(((mu - sgn * 0.095) / 0.058) ** 2 + ((mv + 0.06) / 0.062) ** 2)
        med_c = blend_layer(med_c, ink, 1.0 - smoothstep(0.78, 1.02, esd))

    # Luffy's Golden Straw Hat + Crimson Ribbon over the skull dome!
    hat_dome = (np.sqrt((mu / 0.27) ** 2 + ((mv - 0.10) / 0.22) ** 2) < 1.0) & (mv > 0.08)
    hat_brim = sdf_segment(mu, mv, -0.44, 0.09, 0.44, 0.09) < 0.055
    hat_band = (np.abs(mu) < 0.255) & (mv >= 0.08) & (mv <= 0.165)
    hat_any = (hat_dome | hat_brim).astype(np.float32)
    med_c = blend_layer(med_c, ink, np.clip(((np.sqrt((mu / 0.30) ** 2 + ((mv - 0.10) / 0.25) ** 2) < 1.0) & (mv > 0.06)).astype(np.float32) + (sdf_segment(mu, mv, -0.47, 0.09, 0.47, 0.09) < 0.080).astype(np.float32), 0.0, 1.0))
    med_c = blend_layer(med_c, hex_rgb("#facc15"), hat_any)
    med_c = blend_layer(med_c, hex_rgb("#ef4444"), hat_band.astype(np.float32))
    canvas = blend_layer(canvas, med_c, in_med)
    emissive = blend_layer(emissive, med_c * 0.36, in_med)

    # BR-TR (0.75..1.00, 0.25..0.50): Golden-Tan Cub Body Fur (0.75..0.90) & Creamy Belly (0.90..1.00)
    canvas = paint_rect_tile(canvas, u, v, 0.75, 0.90, 0.25, 0.50, hex_rgb("#f4c78e"))
    canvas = paint_rect_tile(canvas, u, v, 0.90, 1.00, 0.25, 0.50, hex_rgb("#fffbeb"))

    # BR-BL (0.50..0.75, 0.00..0.25): Snowy-White Paws with Subtle Toe Shading
    in_paw = ((u >= 0.50) & (u < 0.75) & (v < 0.25)).astype(np.float32)
    paw_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#ffffff"), dtype=np.float32)
    paw_c = blend_layer(paw_c, hex_rgb("#dbe4f0"), (1.0 - smoothstep(0.0, 0.35, v / 0.25)) * 0.55)
    canvas = blend_layer(canvas, paw_c, in_paw)

    # BR-BR (0.75..1.00, 0.00..0.25): Coral-Pink Button Nose/Inner Ear (0.75..0.88) & Gold Epaulet Trim (0.88..1.00)
    in_pn = ((u >= 0.75) & (u < 0.88) & (v < 0.25)).astype(np.float32)
    pnu, pnv = (u - 0.815) / 0.065, (v - 0.125) / 0.125
    pn_c = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f43f5e"), dtype=np.float32)
    pn_c = blend_layer(pn_c, hex_rgb("#fda4af"), (1.0 - smoothstep(0.0, 0.7, np.sqrt((pnu + 0.2) ** 2 + (pnv - 0.25) ** 2))) * 0.80)
    pn_c = blend_layer(pn_c, hex_rgb("#ffffff"), (1.0 - smoothstep(0.0, 0.28, np.sqrt((pnu + 0.28) ** 2 + (pnv - 0.35) ** 2))) * 0.85)
    canvas = blend_layer(canvas, pn_c, in_pn)
    canvas = paint_rect_tile(canvas, u, v, 0.88, 1.00, 0.00, 0.25, hex_rgb("#fbbf24"))

    return canvas, np.clip(emissive, 0.0, 1.0)


def save_all_textures_with_pil(tex_dir: Path) -> None:
    """Sandboxed 1024x1024 PNG generation using system python3 + numpy + PIL."""
    from PIL import Image

    tex_dir.mkdir(parents=True, exist_ok=True)
    builders = {
        "chopper": generate_chopper_textures,
        "zeus": generate_zeus_textures,
        "prometheus": generate_prometheus_textures,
        "ragnir": generate_ragnir_textures,
        "sunny": generate_sunny_textures,
    }
    for key, fn in builders.items():
        albedo, emissive = fn(1024)
        alb_u8 = np.clip(albedo * 255.0 + 0.5, 0, 255).astype(np.uint8)
        emi_u8 = np.clip(emissive * 255.0 + 0.5, 0, 255).astype(np.uint8)
        alb_path = tex_dir / f"tex_{key}_albedo.png"
        emi_path = tex_dir / f"tex_{key}_emissive.png"
        Image.fromarray(alb_u8, mode="RGB").save(alb_path, optimize=False)
        Image.fromarray(emi_u8, mode="RGB").save(emi_path, optimize=False)
        print(f"[Textures] Saved 1024x1024 {alb_path.name} & {emi_path.name}", flush=True)


# ---------------------------------------------------------------------------
# BLENDER 4.2 SCULPTING, RIGGING, SKINNING, OUTLINING & NLA EXPORT PIPELINE
# ---------------------------------------------------------------------------
def run_blender_pipeline(tex_dir: Path, panel_dir: Path | None) -> None:
    import bmesh
    import bpy
    from mathutils import Euler, Matrix, Vector

    # -----------------------------------------------------------------------
    # Material & Image Helpers
    # -----------------------------------------------------------------------
    def load_or_generate_textures(key: str, gen_fn) -> tuple[bpy.types.Image, bpy.types.Image]:
        alb_p = tex_dir / f"tex_{key}_albedo.png"
        emi_p = tex_dir / f"tex_{key}_emissive.png"
        if alb_p.exists() and emi_p.exists():
            img_a = bpy.data.images.load(str(alb_p), check_existing=False)
            img_a.name = f"Tex_{key.capitalize()}_Albedo"
            img_a.colorspace_settings.name = "sRGB"
            img_a.pack()

            img_e = bpy.data.images.load(str(emi_p), check_existing=False)
            img_e.name = f"Tex_{key.capitalize()}_Emissive"
            img_e.colorspace_settings.name = "sRGB"
            img_e.pack()
            return img_a, img_e

        # In-memory fallback if called standalone in Blender without pre-generated PNGs
        alb, emi = gen_fn(1024)
        alpha = np.ones((1024, 1024, 1), dtype=np.float32)

        def pack_arr(nm: str, rgb: np.ndarray) -> bpy.types.Image:
            # Flip vertically because PIL top-row = v=1 while Blender foreach_set row 0 = v=0
            rgba = np.concatenate([rgb[::-1], alpha], axis=-1)
            im = bpy.data.images.new(name=nm, width=1024, height=1024, alpha=True)
            im.colorspace_settings.name = "sRGB"
            im.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel())
            im.pack()
            return im

        return (
            pack_arr(f"Tex_{key.capitalize()}_Albedo", alb),
            pack_arr(f"Tex_{key.capitalize()}_Emissive", emi),
        )

    def make_pet_materials(
        pet_label: str,
        alb_img: bpy.types.Image,
        emi_img: bpy.types.Image,
        emissive_strength: float = 0.42,
        roughness: float = 0.48,
    ) -> tuple[bpy.types.Material, bpy.types.Material]:
        mat = bpy.data.materials.new(name=f"Mat_{pet_label}_Anime")
        mat.use_nodes = True
        mat.use_backface_culling = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (420, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (100, 0)
        bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.20

        ta = nt.nodes.new("ShaderNodeTexImage")
        ta.location = (-280, 150)
        ta.image = alb_img
        nt.links.new(ta.outputs["Color"], bsdf.inputs["Base Color"])

        te = nt.nodes.new("ShaderNodeTexImage")
        te.location = (-280, -140)
        te.image = emi_img
        nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        # Untextured #181024 inverted-hull manga ink material (FrontSide in Three.js!)
        omat = bpy.data.materials.new(name=f"Mat_{pet_label}_Outline")
        omat.use_nodes = True
        omat.use_backface_culling = True
        ont = omat.node_tree
        ont.nodes.clear()
        oout = ont.nodes.new("ShaderNodeOutputMaterial")
        obsdf = ont.nodes.new("ShaderNodeBsdfPrincipled")
        lin_ink = srgb_to_linear_rgb(hex_rgb(OUTLINE_INK_HEX))
        obsdf.inputs["Base Color"].default_value = (*lin_ink, 1.0)
        obsdf.inputs["Roughness"].default_value = 1.0
        obsdf.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in obsdf.inputs:
            obsdf.inputs["Specular IOR Level"].default_value = 0.0
        ont.links.new(obsdf.outputs["BSDF"], oout.inputs["Surface"])

        return mat, omat

    # -----------------------------------------------------------------------
    # BMesh Organic Sculpting Primitives (100% Watertight Manifold Shells!)
    # -----------------------------------------------------------------------
    class SculptBuilder:
        """Accumulates closed manifold BMesh sub-parts with per-vertex outline thickness weights."""

        def __init__(self, name: str):
            self.name = name
            self.bm = bmesh.new()
            self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
            self.thick_layer = self.bm.verts.layers.float.new("OutlineThick")

        def append_bmesh(self, sub_bm: bmesh.types.BMesh, outline_thick: float = 0.0085) -> None:
            bmesh.ops.recalc_face_normals(sub_bm, faces=list(sub_bm.faces))
            sub_th = sub_bm.verts.layers.float.get("OutlineThick")
            if sub_th is None:
                sub_th = sub_bm.verts.layers.float.new("OutlineThick")
                for v in sub_bm.verts:
                    v[sub_th] = outline_thick
            me_tmp = bpy.data.meshes.new("_TmpChunk")
            sub_bm.to_mesh(me_tmp)
            sub_bm.free()
            self.bm.from_mesh(me_tmp)
            bpy.data.meshes.remove(me_tmp)
            self.uv_layer = self.bm.loops.layers.uv.verify()
            self.thick_layer = self.bm.verts.layers.float.verify()

        def add_azimuthal_head(
            self,
            center: tuple[float, float, float],
            radii: tuple[float, float, float],
            u_segs: int = 34,
            v_segs: int = 22,
            uc: float = 0.25,
            vc: float = 0.75,
            rad_uv: float = 0.225,
            deform_fn=None,
            outline_thick: float = 0.0090,
        ) -> None:
            sub = bmesh.new()
            uv = sub.loops.layers.uv.new("UVMap")
            th = sub.verts.layers.float.new("OutlineThick")
            bmesh.ops.create_uvsphere(sub, u_segments=u_segs, v_segments=v_segs, radius=1.0)
            cx, cy, cz = center
            rx, ry, rz = radii

            unit_dirs: dict[int, Vector] = {}
            for idx, v in enumerate(sub.verts):
                v.index = idx
                n = v.co.normalized()
                unit_dirs[idx] = n
                p = Vector((n.x * rx, n.y * ry, n.z * rz))
                if deform_fn is not None:
                    p = deform_fn(n, p)
                v.co = Vector((cx + p.x, cy + p.y, cz + p.z))
                v[th] = outline_thick

            for f in sub.faces:
                f.smooth = True
                for lp in f.loops:
                    n = unit_dirs[lp.vert.index]
                    theta = math.acos(max(-1.0, min(1.0, -n.y)))
                    phi = math.atan2(n.z, n.x)
                    r_q = rad_uv * (theta / math.pi)
                    lp[uv].uv = (uc + r_q * math.cos(phi), vc + r_q * math.sin(phi))

            self.append_bmesh(sub, outline_thick)

        def add_uv_ellipsoid(
            self,
            center: tuple[float, float, float],
            radii: tuple[float, float, float],
            uv_box: tuple[float, float, float, float],
            u_segs: int = 20,
            v_segs: int = 14,
            rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
            deform_fn=None,
            front_planar_uv: bool = False,
            outline_thick: float = 0.0065,
        ) -> None:
            sub = bmesh.new()
            uv = sub.loops.layers.uv.new("UVMap")
            th = sub.verts.layers.float.new("OutlineThick")
            bmesh.ops.create_uvsphere(sub, u_segments=u_segs, v_segments=v_segs, radius=1.0)
            rot_m = Euler(rot_euler, "XYZ").to_matrix()
            cx, cy, cz = center
            rx, ry, rz = radii
            u0, u1, v0, v1 = uv_box

            local_n: dict[int, Vector] = {}
            for idx, v in enumerate(sub.verts):
                v.index = idx
                n = v.co.normalized()
                local_n[idx] = n
                p = Vector((n.x * rx, n.y * ry, n.z * rz))
                if deform_fn is not None:
                    p = deform_fn(n, p)
                pr = rot_m @ p
                v.co = Vector((cx + pr.x, cy + pr.y, cz + pr.z))
                v[th] = outline_thick

            for f in sub.faces:
                f.smooth = True
                for lp in f.loops:
                    n = local_n[lp.vert.index]
                    if front_planar_uv:
                        fu = 0.5 + 0.48 * n.x
                        fv = 0.5 + 0.48 * n.z
                    else:
                        fu = (math.atan2(n.x, -n.y) / math.tau) + 0.5
                        fv = 0.5 + 0.5 * n.z
                    lp[uv].uv = (u0 + (u1 - u0) * max(0.02, min(0.98, fu)), v0 + (v1 - v0) * max(0.02, min(0.98, fv)))

            self.append_bmesh(sub, outline_thick)

        def add_swept_tube(
            self,
            pts: list[Vector],
            radii_xz: list[tuple[float, float]],
            uv_box: tuple[float, float, float, float],
            segs: int = 12,
            up_hint: Vector = Vector((0.0, -1.0, 0.0)),
            sharp_diamond: float = 1.0,
            cap_ends: bool = True,
            outline_thick: float = 0.0070,
        ) -> None:
            """
            Parallel-transport swept organic limb/tail/antler/horn/bolt tube with smooth closed caps.
            `sharp_diamond < 1.0` produces crisp anime flame/lightning/petal edges!
            """
            sub = bmesh.new()
            uv = sub.loops.layers.uv.new("UVMap")
            th = sub.verts.layers.float.new("OutlineThick")
            n_pts = len(pts)
            u0, u1, v0, v1 = uv_box

            tangents: list[Vector] = []
            for i in range(n_pts):
                if i == 0:
                    d = pts[1] - pts[0]
                elif i == n_pts - 1:
                    d = pts[-1] - pts[-2]
                else:
                    d = pts[i + 1] - pts[i - 1]
                tangents.append(d.normalized() if d.length > 1e-6 else Vector((0.0, 0.0, 1.0)))

            h = up_hint.normalized()
            if abs(h.dot(tangents[0])) > 0.92:
                h = Vector((1.0, 0.0, 0.0)) if abs(tangents[0].x) < 0.8 else Vector((0.0, 0.0, 1.0))
            n_cur = (h - tangents[0] * h.dot(tangents[0])).normalized()
            normals: list[Vector] = [n_cur]
            binormals: list[Vector] = [tangents[0].cross(n_cur).normalized()]

            for i in range(1, n_pts):
                q = tangents[i - 1].rotation_difference(tangents[i])
                n_next = q @ normals[-1]
                n_next = (n_next - tangents[i] * n_next.dot(tangents[i]))
                if n_next.length < 1e-6:
                    n_next = normals[-1]
                else:
                    n_next.normalize()
                normals.append(n_next)
                binormals.append(tangents[i].cross(n_next).normalized())

            rings: list[list[bmesh.types.BMVert]] = []
            for i in range(n_pts):
                rx, rz = radii_xz[i]
                ring: list[bmesh.types.BMVert] = []
                for j in range(segs):
                    ang = (j / float(segs)) * math.tau
                    ca, sa = math.cos(ang), math.sin(ang)
                    if sharp_diamond != 1.0:
                        ca = math.copysign(abs(ca) ** sharp_diamond, ca)
                        sa = math.copysign(abs(sa) ** sharp_diamond, sa)
                    co = pts[i] + normals[i] * (rx * ca) + binormals[i] * (rz * sa)
                    vt = sub.verts.new(co)
                    vt[th] = outline_thick
                    ring.append(vt)
                rings.append(ring)

            for i in range(n_pts - 1):
                tv0 = v0 + (v1 - v0) * (0.03 + 0.94 * (i / float(n_pts - 1)))
                tv1 = v0 + (v1 - v0) * (0.03 + 0.94 * ((i + 1) / float(n_pts - 1)))
                for j in range(segs):
                    jn = (j + 1) % segs
                    tu0 = u0 + (u1 - u0) * (0.03 + 0.94 * (j / float(segs)))
                    tu1 = u0 + (u1 - u0) * (0.03 + 0.94 * ((j + 1) / float(segs)))
                    f = sub.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
                    f.smooth = True
                    f.loops[0][uv].uv = (tu0, tv0)
                    f.loops[1][uv].uv = (tu1, tv0)
                    f.loops[2][uv].uv = (tu1, tv1)
                    f.loops[3][uv].uv = (tu0, tv1)

            if cap_ends:
                rx0, rz0 = radii_xz[0]
                c_start = sub.verts.new(pts[0] - tangents[0] * (0.28 * min(rx0, rz0)))
                c_start[th] = outline_thick
                uv_mid0 = (0.5 * (u0 + u1), v0 + 0.03 * (v1 - v0))
                for j in range(segs):
                    jn = (j + 1) % segs
                    f = sub.faces.new((c_start, rings[0][jn], rings[0][j]))
                    f.smooth = True
                    for lp in f.loops:
                        lp[uv].uv = uv_mid0

                rx1, rz1 = radii_xz[-1]
                c_end = sub.verts.new(pts[-1] + tangents[-1] * (0.35 * min(rx1, rz1)))
                c_end[th] = outline_thick
                uv_mid1 = (0.5 * (u0 + u1), v0 + 0.97 * (v1 - v0))
                for j in range(segs):
                    jn = (j + 1) % segs
                    f = sub.faces.new((rings[-1][j], rings[-1][jn], c_end))
                    f.smooth = True
                    for lp in f.loops:
                        lp[uv].uv = uv_mid1

            self.append_bmesh(sub, outline_thick)

        def add_lofted_torso(
            self,
            z_levels: list[float],
            radii_xy: list[tuple[float, float]],
            y_offsets: list[float],
            v_uvs: list[float],
            u_range: tuple[float, float] = (0.02, 0.48),
            segs: int = 24,
            outline_thick: float = 0.0085,
        ) -> None:
            """Watertight vertical profile-lofted torso/garment with exact per-ring UV band control."""
            sub = bmesh.new()
            uv = sub.loops.layers.uv.new("UVMap")
            th = sub.verts.layers.float.new("OutlineThick")
            u0, u1 = u_range
            n_r = len(z_levels)
            rings: list[list[bmesh.types.BMVert]] = []

            for i in range(n_r):
                rx, ry = radii_xy[i]
                yo = y_offsets[i]
                zl = z_levels[i]
                ring: list[bmesh.types.BMVert] = []
                for j in range(segs):
                    ang = -math.pi * 0.5 + (j / float(segs)) * math.tau
                    vt = sub.verts.new(Vector((rx * math.cos(ang), yo + ry * math.sin(ang), zl)))
                    vt[th] = outline_thick
                    ring.append(vt)
                rings.append(ring)

            for i in range(n_r - 1):
                vv0, vv1 = v_uvs[i], v_uvs[i + 1]
                for j in range(segs):
                    jn = (j + 1) % segs
                    uu0 = u0 + (u1 - u0) * (j / float(segs))
                    uu1 = u0 + (u1 - u0) * ((j + 1) / float(segs))
                    f = sub.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
                    f.smooth = True
                    f.loops[0][uv].uv = (uu0, vv0)
                    f.loops[1][uv].uv = (uu1, vv0)
                    f.loops[2][uv].uv = (uu1, vv1)
                    f.loops[3][uv].uv = (uu0, vv1)

            c_bot = sub.verts.new(Vector((0.0, y_offsets[0], z_levels[0] - 0.012)))
            c_bot[th] = outline_thick
            c_top = sub.verts.new(Vector((0.0, y_offsets[-1], z_levels[-1] + 0.012)))
            c_top[th] = outline_thick
            for j in range(segs):
                jn = (j + 1) % segs
                fb = sub.faces.new((c_bot, rings[0][jn], rings[0][j]))
                fb.smooth = True
                for lp in fb.loops:
                    lp[uv].uv = (0.5 * (u0 + u1), v_uvs[0])
                ft = sub.faces.new((rings[-1][j], rings[-1][jn], c_top))
                ft.smooth = True
                for lp in ft.loops:
                    lp[uv].uv = (0.5 * (u0 + u1), v_uvs[-1])

            self.append_bmesh(sub, outline_thick)

        def to_mesh_object(self, mat: bpy.types.Material, max_base_tris: int = 3300) -> tuple[bpy.types.Object, list[float]]:
            self.bm.verts.ensure_lookup_table()
            self.bm.faces.ensure_lookup_table()
            self.bm.normal_update()
            th_lay = self.bm.verts.layers.float.verify()
            thicks = [float(v[th_lay]) for v in self.bm.verts]

            me = bpy.data.meshes.new(f"{self.name}_Mesh")
            self.bm.to_mesh(me)
            self.bm.free()
            for p in me.polygons:
                p.use_smooth = True
            me.materials.append(mat)

            obj = bpy.data.objects.new(self.name, me)
            bpy.context.scene.collection.objects.link(obj)

            me.calc_loop_triangles()
            cur_tris = len(me.loop_triangles)
            if cur_tris > max_base_tris:
                bpy.ops.object.select_all(action="DESELECT")
                bpy.context.view_layer.objects.active = obj
                obj.select_set(True)
                mdec = obj.modifiers.new("BaseBudgetDec", type="DECIMATE")
                mdec.decimate_type = "COLLAPSE"
                mdec.ratio = float(max_base_tris) / float(cur_tris)
                bpy.ops.object.modifier_apply(modifier=mdec.name)
                thicks = [0.0072] * len(obj.data.vertices)
            return obj, thicks

    # -----------------------------------------------------------------------
    # Grounding, Skinning, Skinned Inverted-Hull Outline, NLA & GLB Export
    # -----------------------------------------------------------------------
    def ground_and_center_mesh(obj: bpy.types.Object) -> Vector:
        me = obj.data
        xs = [v.co.x for v in me.vertices]
        ys = [v.co.y for v in me.vertices]
        zs = [v.co.z for v in me.vertices]
        cx = 0.5 * (min(xs) + max(xs))
        cy = 0.5 * (min(ys) + max(ys))
        min_z = min(zs)
        shift = Vector((-cx, -cy, -min_z))
        for v in me.vertices:
            v.co += shift
        me.update()
        return shift

    def build_armature_and_skin(
        arm_name: str,
        mesh_obj: bpy.types.Object,
        bone_defs: list[tuple[str, str | None, tuple[float, float, float], tuple[float, float, float]]],
        shift: Vector,
        weight_fn,
    ) -> bpy.types.Object:
        arm_data = bpy.data.armatures.new(f"{arm_name}_Data")
        arm_obj = bpy.data.objects.new(arm_name, arm_data)
        bpy.context.scene.collection.objects.link(arm_obj)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.mode_set(mode="EDIT")

        ebones = arm_data.edit_bones
        created: dict[str, bpy.types.EditBone] = {}
        for bname, parent_name, head_pt, tail_pt in bone_defs:
            eb = ebones.new(bname)
            if bname == "Root":
                eb.head = Vector(head_pt)
                eb.tail = Vector(tail_pt)
            else:
                eb.head = Vector(head_pt) + shift
                eb.tail = Vector(tail_pt) + shift
            if parent_name and parent_name in created:
                eb.parent = created[parent_name]
            created[bname] = eb

        bpy.ops.object.mode_set(mode="OBJECT")

        mesh_obj.parent = arm_obj
        mod = mesh_obj.modifiers.new("Armature", type="ARMATURE")
        mod.object = arm_obj

        vgs = {bname: mesh_obj.vertex_groups.new(name=bname) for bname, _, _, _ in bone_defs}
        for v in mesh_obj.data.vertices:
            weights = weight_fn(v.co)
            tot = sum(w for _, w in weights)
            if tot <= 1e-8:
                vgs["Body"].add([v.index], 1.0, "REPLACE")
            else:
                for bn, w in weights:
                    if w / tot > 0.005:
                        vgs[bn].add([v.index], w / tot, "REPLACE")

        return arm_obj

    def build_skinned_inverted_hull_outline(
        mesh_obj: bpy.types.Object,
        arm_obj: bpy.types.Object,
        outline_name: str,
        outline_mat: bpy.types.Material,
        thicks: list[float],
        decimate_ratio: float = 1.0,
    ) -> bpy.types.Object:
        """
        Creates a 100% locked skinned `#181024` inverted-hull `*Outline` shell using
        spatial-welded smooth vertex normals (zero UV-seam splitting, zero below-Z=0 dip!).
        """
        src_me = mesh_obj.data
        bm = bmesh.new()
        bm.from_mesh(src_me)
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        bm.normal_update()

        # Unify normals across any coincident vertices so sharp/split seams never crack open
        pos_accum: dict[tuple[int, int, int], Vector] = {}
        for v in bm.verts:
            key = (int(round(v.co.x * 5000)), int(round(v.co.y * 5000)), int(round(v.co.z * 5000)))
            pos_accum[key] = pos_accum.get(key, Vector((0.0, 0.0, 0.0))) + v.normal

        for idx, v in enumerate(bm.verts):
            key = (int(round(v.co.x * 5000)), int(round(v.co.y * 5000)), int(round(v.co.z * 5000)))
            ndir = pos_accum[key]
            n_unit = ndir.normalized() if ndir.length > 1e-6 else v.normal.normalized()
            th = thicks[idx] if idx < len(thicks) else 0.0080
            new_co = v.co + n_unit * th
            # Keep sole flush at Z >= 0.0 so bounding box min_z stays cleanly at 0.000
            if new_co.z < 0.0:
                new_co.z = 0.0
            v.co = new_co

        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))

        out_me = bpy.data.meshes.new(f"{outline_name}_Mesh")
        bm.to_mesh(out_me)
        bm.free()
        for p in out_me.polygons:
            p.use_smooth = True
        out_me.materials.append(outline_mat)

        out_obj = bpy.data.objects.new(outline_name, out_me)
        bpy.context.scene.collection.objects.link(out_obj)
        out_obj.parent = arm_obj

        # Copy exact vertex groups & per-vertex skin weights 1:1 from mesh_obj!
        out_vgs = {vg.name: out_obj.vertex_groups.new(name=vg.name) for vg in mesh_obj.vertex_groups}
        src_vg_names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
        for v in src_me.vertices:
            for g in v.groups:
                if g.weight > 0.005:
                    out_vgs[src_vg_names[g.group]].add([v.index], g.weight, "REPLACE")

        if decimate_ratio < 0.999:
            bpy.ops.object.select_all(action="DESELECT")
            bpy.context.view_layer.objects.active = out_obj
            out_obj.select_set(True)
            mdec = out_obj.modifiers.new("OutlineDec", type="DECIMATE")
            mdec.decimate_type = "COLLAPSE"
            mdec.ratio = decimate_ratio
            bpy.ops.object.modifier_apply(modifier=mdec.name)

        amod = out_obj.modifiers.new("Armature", type="ARMATURE")
        amod.object = arm_obj
        return out_obj

    def author_nla_clips(
        arm_obj: bpy.types.Object,
        pose_idle_fn,
        pose_run_fn,
        idle_frames: int = 60,
        run_frames: int = 24,
    ) -> None:
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.mode_set(mode="POSE")
        pb = arm_obj.pose.bones
        bone_names = [b.name for b in pb if b.name != "Root"]
        for b in pb:
            b.rotation_mode = "XYZ"

        def reset_pose():
            for b in pb:
                b.location = (0.0, 0.0, 0.0)
                b.rotation_euler = (0.0, 0.0, 0.0)
                b.scale = (1.0, 1.0, 1.0)

        def build_clip(name: str, length: int, fn, step: int) -> bpy.types.Action:
            act = bpy.data.actions.new(name=name)
            arm_obj.animation_data_create()
            arm_obj.animation_data.action = act
            frames = list(range(0, length + 1, step))
            if frames[-1] != length:
                frames.append(length)
            for fr in frames:
                t = fr / float(length)
                reset_pose()
                fn(pb, t)
                for bn in bone_names:
                    pb[bn].keyframe_insert(data_path="rotation_euler", frame=fr)
                    if bn == "Body":
                        pb[bn].keyframe_insert(data_path="location", frame=fr)
            for fc in act.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "BEZIER"
                    kp.handle_left_type = "AUTO_CLAMPED"
                    kp.handle_right_type = "AUTO_CLAMPED"
            track = arm_obj.animation_data.nla_tracks.new()
            track.name = name
            strip = track.strips.new(name, 0, act)
            strip.action_frame_start = 0
            strip.action_frame_end = length
            return act

        build_clip("idle", idle_frames, pose_idle_fn, step=5)
        build_clip("run", run_frames, pose_run_fn, step=3)

        # Clear active action so NLA_TRACKS exports strictly 'idle' and 'run' without duplicate track!
        arm_obj.animation_data.action = None
        bpy.context.scene.frame_set(0)
        reset_pose()
        bpy.ops.object.mode_set(mode="OBJECT")

    def export_pet_glb(out_path: Path, arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> dict:
        bpy.context.view_layer.update()
        min_co = Vector((1e9, 1e9, 1e9))
        max_co = Vector((-1e9, -1e9, -1e9))
        tris = 0
        verts = 0
        for o in mesh_objs:
            me = o.data
            me.calc_loop_triangles()
            tris += len(me.loop_triangles)
            verts += len(me.vertices)
            for v in me.vertices:
                wc = o.matrix_world @ v.co
                min_co.x = min(min_co.x, wc.x); max_co.x = max(max_co.x, wc.x)
                min_co.y = min(min_co.y, wc.y); max_co.y = max(max_co.y, wc.y)
                min_co.z = min(min_co.z, wc.z); max_co.z = max(max_co.z, wc.z)

        assert 3500 <= tris <= 6500, f"{out_path.name} tris={tris} outside [3500, 6500]!"

        out_path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.object.select_all(action="DESELECT")
        arm_obj.select_set(True)
        for o in mesh_objs:
            o.select_set(True)

        bpy.ops.export_scene.gltf(
            filepath=str(out_path),
            export_format="GLB",
            use_selection=True,
            export_apply=False,
            export_yup=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_skins=True,
            export_all_influences=False,
            export_animations=True,
            export_animation_mode="NLA_TRACKS",
            export_nla_strips=True,
            export_def_bones=False,
        )

        dims = max_co - min_co
        size_kb = round(out_path.stat().st_size / 1024.0, 1)
        info = {
            "name": out_path.name,
            "tris": tris,
            "verts": verts,
            "min_z": round(min_co.z, 4),
            "dims": (round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)),
            "size_kb": size_kb,
        }
        print(
            f"[Export OK] {out_path.name}: tris={tris} verts={verts} "
            f"min_z={info['min_z']} dims={info['dims']} size={size_kb} KB",
            flush=True,
        )
        return info

    # -----------------------------------------------------------------------
    # PET 1: CHIBI DOCTOR TONY TONY CHOPPER (`pet_chopper_chibi.glb`)
    # -----------------------------------------------------------------------
    def build_pet_chopper() -> dict:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        alb, emi = load_or_generate_textures("chopper", generate_chopper_textures)
        mat, omat = make_pet_materials("Chopper", alb, emi, emissive_strength=0.22, roughness=0.52)
        sb = SculptBuilder("ChopperBody")

        # 1. Hooves & Short Chibi Legs (Z = 0.00..0.18)
        for sgn in (-1.0, 1.0):
            # Dark cloven hoof resting cleanly on Z = 0
            sb.add_swept_tube(
                pts=[Vector((sgn * 0.082, -0.005, 0.004)), Vector((sgn * 0.082, -0.005, 0.032)), Vector((sgn * 0.082, 0.0, 0.062))],
                radii_xz=[(0.044, 0.050), (0.043, 0.048), (0.039, 0.042)],
                uv_box=(0.89, 0.99, 0.02, 0.23),
                segs=12,
                outline_thick=0.0060,
            )
            # Short fuzzy tan lower leg rooted deeply into shorts cuff
            sb.add_swept_tube(
                pts=[Vector((sgn * 0.082, 0.0, 0.052)), Vector((sgn * 0.082, 0.0, 0.115)), Vector((sgn * 0.082, 0.0, 0.185))],
                radii_xz=[(0.038, 0.038), (0.043, 0.043), (0.052, 0.052)],
                uv_box=(0.76, 0.89, 0.26, 0.49),
                segs=12,
                outline_thick=0.0065,
            )
            # Puffy maroon short pant-leg cuff
            sb.add_swept_tube(
                pts=[Vector((sgn * 0.082, 0.0, 0.130)), Vector((sgn * 0.082, 0.0, 0.175)), Vector((sgn * 0.075, 0.0, 0.215))],
                radii_xz=[(0.060, 0.060), (0.066, 0.066), (0.064, 0.064)],
                uv_box=(0.03, 0.47, 0.03, 0.22),
                segs=12,
                outline_thick=0.0075,
            )

        # 2. Continuous Lofted Torso: Maroon Shorts (Z=0.16..0.27) -> Yellow/White Striped Tank Top (Z=0.27..0.44)
        sb.add_lofted_torso(
            z_levels=[0.160, 0.195, 0.235, 0.268, 0.274, 0.320, 0.375, 0.425, 0.455],
            radii_xy=[(0.125, 0.112), (0.146, 0.132), (0.148, 0.134), (0.140, 0.126), (0.137, 0.123), (0.130, 0.118), (0.118, 0.108), (0.098, 0.092), (0.076, 0.074)],
            y_offsets=[0.005, 0.005, 0.003, 0.001, 0.000, -0.002, -0.003, -0.004, -0.005],
            v_uvs=[0.03, 0.09, 0.17, 0.235, 0.265, 0.33, 0.40, 0.46, 0.485],
            u_range=(0.01, 0.49),
            segs=26,
            outline_thick=0.0085,
        )

        # Cute fuzzy tan reindeer tail peeking out back of shorts
        sb.add_uv_ellipsoid(
            center=(0.0, 0.145, 0.225),
            radii=(0.034, 0.044, 0.032),
            uv_box=(0.76, 0.89, 0.26, 0.49),
            u_segs=12,
            v_segs=8,
            rot_euler=(math.radians(22.0), 0.0, 0.0),
            outline_thick=0.0055,
        )

        # 3. Chibi Reindeer Arms + Dark Cloven Hoof Hands
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.092, -0.004, 0.388)),
                    Vector((sgn * 0.148, -0.020, 0.348)),
                    Vector((sgn * 0.192, -0.038, 0.298)),
                ],
                radii_xz=[(0.042, 0.042), (0.038, 0.038), (0.036, 0.036)],
                uv_box=(0.76, 0.89, 0.26, 0.49),
                segs=12,
                outline_thick=0.0065,
            )
            sb.add_uv_ellipsoid(
                center=(sgn * 0.208, -0.046, 0.276),
                radii=(0.040, 0.044, 0.038),
                uv_box=(0.89, 0.99, 0.02, 0.23),
                u_segs=12,
                v_segs=10,
                rot_euler=(0.0, sgn * math.radians(28.0), 0.0),
                outline_thick=0.0060,
            )

        # 4. Tiny Blue Medical Backpack + Shoulder Straps (Zero Floating!)
        def deform_bag(n: Vector, p: Vector) -> Vector:
            # Rounded boxy medical pouch with flat rear emblem face (+Y)
            return Vector((
                math.copysign(abs(n.x) ** 0.78, n.x) * 0.102,
                math.copysign(abs(n.y) ** 0.78, n.y) * 0.058,
                math.copysign(abs(n.z) ** 0.80, n.z) * 0.096,
            ))

        # Note: rotate 180 deg around Z so front_planar_uv (-Y local) faces +Y rear backpack view!
        sb.add_uv_ellipsoid(
            center=(0.0, 0.132, 0.332),
            radii=(0.102, 0.058, 0.096),
            uv_box=(0.51, 0.74, 0.26, 0.49),
            u_segs=18,
            v_segs=14,
            rot_euler=(0.0, 0.0, math.pi),
            deform_fn=deform_bag,
            front_planar_uv=True,
            outline_thick=0.0070,
        )
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.072, 0.105, 0.392)),
                    Vector((sgn * 0.086, 0.035, 0.418)),
                    Vector((sgn * 0.092, -0.055, 0.398)),
                    Vector((sgn * 0.092, -0.092, 0.335)),
                ],
                radii_xz=[(0.016, 0.011), (0.017, 0.011), (0.016, 0.011), (0.015, 0.010)],
                uv_box=(0.52, 0.60, 0.44, 0.49),
                segs=8,
                outline_thick=0.0045,
            )

        # 5. Oversized Adorable Chibi Head + Seamless Reindeer Muzzle + BRIGHT BLUE NOSE!
        def deform_chopper_head(n: Vector, p: Vector) -> Vector:
            # Chubby lower cheeks + smooth protruding reindeer snout around (nx=0, ny=-1, nz=-0.16)
            front_w = max(0.0, -n.y)
            cheek = math.exp(-((abs(n.x) - 0.52) ** 2) / 0.12 - ((n.z + 0.16) ** 2) / 0.10) * front_w
            muzzle = math.exp(-(n.x * n.x) / 0.085 - ((n.z + 0.17) ** 2) / 0.065) * (front_w ** 1.6)
            return Vector((
                p.x * (1.0 + 0.10 * cheek),
                p.y - 0.036 * muzzle - 0.014 * cheek,
                p.z,
            ))

        sb.add_azimuthal_head(
            center=(0.0, -0.012, 0.562),
            radii=(0.198, 0.188, 0.178),
            u_segs=28,
            v_segs=18,
            deform_fn=deform_chopper_head,
            outline_thick=0.0085,
        )

        # CRITICAL: Chopper's Sculpted 3D BRIGHT BLUE NOSE (#0284c7 / #22d3ee)
        def deform_blue_nose(n: Vector, p: Vector) -> Vector:
            # Cute rounded inverted-triangle reindeer button nose
            taper_bot = 0.72 + 0.28 * max(-1.0, min(1.0, n.z + 0.3))
            return Vector((p.x * taper_bot, p.y, p.z))

        sb.add_uv_ellipsoid(
            center=(0.0, -0.226, 0.546),
            radii=(0.032, 0.026, 0.024),
            uv_box=(0.76, 0.87, 0.02, 0.23),
            u_segs=16,
            v_segs=12,
            deform_fn=deform_blue_nose,
            front_planar_uv=True,
            outline_thick=0.0042,
        )

        # 6. Post-Timeskip Sky-Blue Round Helmet Cap over Rose-Pink X-Hat Brim + Chin Straps
        # Rose-pink inner X-hat rolled brim peeking cleanly around forehead/temples
        sb.add_lofted_torso(
            z_levels=[0.608, 0.625, 0.648, 0.672],
            radii_xy=[(0.214, 0.204), (0.228, 0.218), (0.226, 0.216), (0.206, 0.198)],
            y_offsets=[-0.008, -0.008, -0.006, -0.004],
            v_uvs=[0.51, 0.56, 0.61, 0.65],
            u_range=(0.52, 0.98),
            segs=28,
            outline_thick=0.0080,
        )

        # Oversized plush Sky-Blue Outer Helmet Dome with front Rose-Pink 'X' Circle!
        def deform_chopper_helmet(n: Vector, p: Vector) -> Vector:
            # Flatten bottom slightly so it seats flush over the rose-pink brim + subtle front medallion boss
            z_adj = p.z * (0.58 if n.z < 0.0 else 1.0)
            front_w = max(0.0, -n.y)
            patch_boss = 0.007 if (n.x * n.x + (n.z + 0.02) ** 2 < 0.175 and front_w > 0.65) else 0.0
            return Vector((p.x, p.y - patch_boss, z_adj))

        sb.add_azimuthal_head(
            center=(0.0, -0.002, 0.692),
            radii=(0.256, 0.246, 0.195),
            u_segs=26,
            v_segs=16,
            uc=0.75,
            vc=0.83,
            rad_uv=0.162,
            deform_fn=deform_chopper_helmet,
            outline_thick=0.0095,
        )

        # Side Chin Straps + Golden Buckles + Side Antler Slot Grommets + Reindeer Ears + Palmate Antlers!
        for sgn in (-1.0, 1.0):
            # Sky-blue side chin strap hugging cheek cleanly (zero gap!)
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.215, -0.015, 0.635)),
                    Vector((sgn * 0.202, -0.028, 0.565)),
                    Vector((sgn * 0.175, -0.040, 0.500)),
                    Vector((sgn * 0.140, -0.048, 0.455)),
                ],
                radii_xz=[(0.032, 0.015), (0.028, 0.014), (0.024, 0.013), (0.018, 0.011)],
                uv_box=(0.54, 0.64, 0.86, 0.96),
                segs=8,
                up_hint=Vector((sgn, 0.0, 0.0)),
                outline_thick=0.0050,
            )
            # Cute golden buckle ring on lower chin strap
            sb.add_uv_ellipsoid(
                center=(sgn * 0.156, -0.056, 0.474),
                radii=(0.015, 0.012, 0.015),
                uv_box=(0.69, 0.74, 0.03, 0.22),
                u_segs=10,
                v_segs=8,
                outline_thick=0.0040,
            )
            # Cute pointed tan reindeer ear right below antler slot
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.192, -0.010, 0.618)),
                    Vector((sgn * 0.258, -0.014, 0.635)),
                    Vector((sgn * 0.312, -0.016, 0.654)),
                ],
                radii_xz=[(0.026, 0.015), (0.030, 0.014), (0.008, 0.006)],
                uv_box=(0.76, 0.89, 0.26, 0.49),
                segs=10,
                up_hint=Vector((0.0, -1.0, 0.0)),
                outline_thick=0.0055,
            )
            # Rose-pink side slot grommet collar around antler base
            sb.add_uv_ellipsoid(
                center=(sgn * 0.228, 0.002, 0.715),
                radii=(0.026, 0.038, 0.036),
                uv_box=(0.54, 0.66, 0.52, 0.64),
                u_segs=12,
                v_segs=10,
                outline_thick=0.0055,
            )
            # Brown Palmate Reindeer Antler fitting snugly out of side slot (Main Beam + 3 Rounded Tines!)
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.205, 0.002, 0.712)),
                    Vector((sgn * 0.275, 0.004, 0.735)),
                    Vector((sgn * 0.335, 0.002, 0.785)),
                    Vector((sgn * 0.358, -0.005, 0.858)),
                ],
                radii_xz=[(0.021, 0.019), (0.024, 0.018), (0.026, 0.016), (0.015, 0.012)],
                uv_box=(0.51, 0.67, 0.02, 0.23),
                segs=10,
                outline_thick=0.0055,
            )
            # Inner upward antler tine 1
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.270, 0.002, 0.736)),
                    Vector((sgn * 0.285, -0.006, 0.798)),
                    Vector((sgn * 0.278, -0.010, 0.855)),
                ],
                radii_xz=[(0.018, 0.014), (0.016, 0.013), (0.012, 0.010)],
                uv_box=(0.51, 0.67, 0.02, 0.23),
                segs=8,
                outline_thick=0.0050,
            )
            # Mid antler tine 2
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.312, 0.002, 0.768)),
                    Vector((sgn * 0.322, -0.004, 0.828)),
                    Vector((sgn * 0.318, -0.008, 0.878)),
                ],
                radii_xz=[(0.018, 0.014), (0.016, 0.013), (0.012, 0.010)],
                uv_box=(0.51, 0.67, 0.02, 0.23),
                segs=8,
                outline_thick=0.0050,
            )
            # Outer side tine 3
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.334, 0.004, 0.782)),
                    Vector((sgn * 0.378, 0.006, 0.808)),
                    Vector((sgn * 0.398, 0.004, 0.838)),
                ],
                radii_xz=[(0.017, 0.013), (0.015, 0.012), (0.011, 0.009)],
                uv_box=(0.51, 0.67, 0.02, 0.23),
                segs=8,
                outline_thick=0.0050,
            )

        mesh_obj, thicks = sb.to_mesh_object(mat)
        shift = ground_and_center_mesh(mesh_obj)

        # Armature: Anatomical Left = +X, Anatomical Right = -X!
        bone_defs = [
            ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.12)),
            ("Body", "Root", (0.0, 0.0, 0.18), (0.0, 0.0, 0.43)),
            ("Head", "Body", (0.0, -0.01, 0.43), (0.0, -0.01, 0.78)),
            ("LeftLimb", "Body", (0.095, -0.005, 0.385), (0.22, -0.045, 0.27)),
            ("RightLimb", "Body", (-0.095, -0.005, 0.385), (-0.22, -0.045, 0.27)),
            ("LeftLeg", "Body", (0.082, 0.0, 0.18), (0.082, 0.0, 0.01)),
            ("RightLeg", "Body", (-0.082, 0.0, 0.18), (-0.082, 0.0, 0.01)),
        ]

        def weight_chopper(co: Vector) -> list[tuple[str, float]]:
            z = co.z - shift.z
            x = co.x - shift.x
            y = co.y - shift.y
            if z > 0.445:
                return [("Head", 1.0)]
            if z > 0.410:
                t = (z - 0.410) / 0.035
                return [("Head", t), ("Body", 1.0 - t)]
            if abs(x) > 0.125 and 0.22 < z < 0.41 and y < 0.07:
                bn = "LeftLimb" if x > 0.0 else "RightLimb"
                t = min(1.0, (abs(x) - 0.125) / 0.04)
                return [(bn, t), ("Body", 1.0 - t)]
            if z < 0.165:
                bn = "LeftLeg" if x >= 0.0 else "RightLeg"
                t = min(1.0, (0.165 - z) / 0.045)
                return [(bn, t), ("Body", 1.0 - t)]
            return [("Body", 1.0)]

        arm_obj = build_armature_and_skin("pet_chopper_chibi_Armature", mesh_obj, bone_defs, shift, weight_chopper)
        out_obj = build_skinned_inverted_hull_outline(mesh_obj, arm_obj, "ChopperOutline", omat, thicks, decimate_ratio=0.82)

        def pose_idle(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.018 * (0.5 - 0.5 * math.cos(t * math.tau * 2.0)))
            pb["Body"].rotation_euler = (0.03 * s, 0.04 * s, 0.03 * c)
            pb["Head"].rotation_euler = (-0.04 * s, -0.08 * s, 0.06 * c)
            pb["LeftLimb"].rotation_euler = (0.16 * s, 0.0, 0.08 * abs(s))
            pb["RightLimb"].rotation_euler = (-0.16 * s, 0.0, -0.08 * abs(s))

        def pose_run(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.045 * abs(s))
            pb["Body"].rotation_euler = (-0.14 + 0.05 * c, 0.06 * s, 0.08 * s)
            pb["Head"].rotation_euler = (0.10 - 0.06 * c, -0.06 * s, -0.06 * s)
            pb["LeftLimb"].rotation_euler = (0.55 * s, 0.0, 0.10)
            pb["RightLimb"].rotation_euler = (-0.55 * s, 0.0, -0.10)
            pb["LeftLeg"].rotation_euler = (-0.52 * s, 0.0, 0.0)
            pb["RightLeg"].rotation_euler = (0.52 * s, 0.0, 0.0)

        author_nla_clips(arm_obj, pose_idle, pose_run)
        return export_pet_glb(GLB_CHOPPER, arm_obj, [mesh_obj, out_obj])

    # -----------------------------------------------------------------------
    # PET 2: EMPEROR THUNDERCLOUD PET ZEUS (`pet_zeus_cloud.glb`)
    # -----------------------------------------------------------------------
    def build_pet_zeus() -> dict:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        alb, emi = load_or_generate_textures("zeus", generate_zeus_textures)
        mat, omat = make_pet_materials("Zeus", alb, emi, emissive_strength=0.38, roughness=0.50)

        # 1. Seamless Voxel-Remeshed Pillowy Cumulus Cloud Body (21 organic puffs!)
        sc = 0.72
        z_lift = 0.26
        puff_specs = [
            ((0.00, -0.10, -0.01), (0.43, 0.37, 0.31)),
            ((0.00, -0.03, 0.19), (0.35, 0.31, 0.23)),
            ((-0.28, -0.03, 0.13), (0.25, 0.25, 0.21)),
            ((0.28, -0.03, 0.13), (0.25, 0.25, 0.21)),
            ((-0.38, -0.06, -0.03), (0.26, 0.28, 0.23)),
            ((0.38, -0.06, -0.03), (0.26, 0.28, 0.23)),
            ((-0.53, -0.02, -0.08), (0.16, 0.19, 0.16)),
            ((0.53, -0.02, -0.08), (0.16, 0.19, 0.16)),
            ((-0.61, 0.01, -0.12), (0.095, 0.115, 0.095)),
            ((0.61, 0.01, -0.12), (0.095, 0.115, 0.095)),
            ((0.00, -0.06, -0.19), (0.35, 0.30, 0.18)),
            ((-0.27, -0.05, -0.19), (0.23, 0.23, 0.16)),
            ((0.27, -0.05, -0.19), (0.23, 0.23, 0.16)),
            ((-0.45, -0.02, -0.17), (0.16, 0.17, 0.13)),
            ((0.45, -0.02, -0.17), (0.16, 0.17, 0.13)),
            ((0.00, 0.16, 0.01), (0.37, 0.31, 0.26)),
            ((-0.27, 0.15, -0.02), (0.24, 0.24, 0.21)),
            ((0.27, 0.15, -0.02), (0.24, 0.24, 0.21)),
            ((0.00, 0.33, -0.05), (0.23, 0.15, 0.17)),
            ((-0.18, 0.29, -0.07), (0.16, 0.14, 0.14)),
            ((0.18, 0.29, -0.07), (0.16, 0.14, 0.14)),
        ]
        bm_raw = bmesh.new()
        for (cx, cy, cz), (sx, sy, sz) in puff_specs:
            ret = bmesh.ops.create_uvsphere(bm_raw, u_segments=22, v_segments=14, radius=1.0)
            for v in ret["verts"]:
                v.co = Vector((cx * sc + v.co.x * sx * sc, cy * sc + v.co.y * sy * sc, z_lift + cz * sc + v.co.z * sz * sc))
        me_cloud = bpy.data.meshes.new("_ZeusCloudRaw")
        bm_raw.to_mesh(me_cloud)
        bm_raw.free()

        cloud_tmp = bpy.data.objects.new("_ZeusCloudTmp", me_cloud)
        bpy.context.scene.collection.objects.link(cloud_tmp)
        bpy.context.view_layer.objects.active = cloud_tmp
        cloud_tmp.select_set(True)

        m_rem = cloud_tmp.modifiers.new("Remesh", type="REMESH")
        m_rem.mode = "VOXEL"
        m_rem.voxel_size = 0.0155
        m_rem.use_smooth_shade = True
        m_smo = cloud_tmp.modifiers.new("Smooth", type="SMOOTH")
        m_smo.factor = 0.55
        m_smo.iterations = 5
        bpy.ops.object.modifier_apply(modifier=m_rem.name)
        bpy.ops.object.modifier_apply(modifier=m_smo.name)

        cur_t = sum(max(1, len(p.vertices) - 2) for p in cloud_tmp.data.polygons)
        if cur_t > 1750:
            m_dec = cloud_tmp.modifiers.new("Dec", type="DECIMATE")
            m_dec.decimate_type = "COLLAPSE"
            m_dec.ratio = 1750.0 / float(cur_t)
            bpy.ops.object.modifier_apply(modifier=m_dec.name)

        sb = SculptBuilder("ZeusBody")
        bm_c = bmesh.new()
        bm_c.from_mesh(cloud_tmp.data)
        for lay in list(bm_c.loops.layers.uv):
            bm_c.loops.layers.uv.remove(lay)
        uv_c = bm_c.loops.layers.uv.new("UVMap")
        th_c = bm_c.verts.layers.float.new("OutlineThick")
        for v in bm_c.verts:
            v[th_c] = 0.0095
        for f in bm_c.faces:
            f.smooth = True
            for lp in f.loops:
                co = lp.vert.co
                dx = co.x / (0.68 * sc)
                dy = co.y / (0.48 * sc)
                dz = (co.z - z_lift) / (0.41 * sc)
                ln = max(1e-6, math.sqrt(dx * dx + dy * dy + dz * dz))
                nx_v, ny_v, nz_v = dx / ln, dy / ln, dz / ln
                theta = math.acos(max(-1.0, min(1.0, -ny_v)))
                phi = math.atan2(nz_v, nx_v)
                r_q = 0.225 * (theta / math.pi)
                lp[uv_c].uv = (0.25 + r_q * math.cos(phi), 0.75 + r_q * math.sin(phi))
        sb.append_bmesh(bm_c, 0.0095)
        bpy.data.objects.remove(cloud_tmp, do_unlink=True)

        # 2. Jauntily Tilted 6-Panel Berry-Red & White Striped Baseball Cap + Curved Golden-Yellow Visor!
        bm_cap = bmesh.new()
        uv_cap = bm_cap.loops.layers.uv.new("UVMap")
        th_cap = bm_cap.verts.layers.float.new("OutlineThick")

        cap_rot = Euler((math.radians(-6.0), math.radians(-8.5), math.radians(5.0)), "XYZ").to_matrix()
        # Snugly seated into Zeus's upper cloud dome (zero gap under tilted rim!) while golden visor pops clearly!
        cap_origin = Vector((0.032, -0.040, z_lift + 0.332 * sc))
        rx_c, ry_c, rz_c = 0.208, 0.218, 0.172
        n_az, n_el = 30, 9

        def xf_cap(pt: Vector) -> Vector:
            return cap_origin + (cap_rot @ pt)

        c_rings: list[list[bmesh.types.BMVert]] = []
        for ie in range(n_el):
            el = math.radians((ie / float(n_el - 1)) * 84.0)
            cel, sel = math.cos(el), math.sin(el)
            ring = []
            for ia in range(n_az):
                az = (ia / float(n_az)) * math.tau
                flute = 1.0 - 0.022 * (abs(math.cos(3.0 * (az + math.radians(12.0)))) ** 6) * cel
                vt = bm_cap.verts.new(xf_cap(Vector((rx_c * cel * math.cos(az) * flute, ry_c * cel * math.sin(az) * flute, rz_c * sel))))
                vt[th_cap] = 0.0072
                ring.append(vt)
            c_rings.append(ring)

        apex_v = bm_cap.verts.new(xf_cap(Vector((0.0, 0.0, rz_c * 1.01))))
        apex_v[th_cap] = 0.0072

        def cap_crown_uv(az: float, rad01: float) -> tuple[float, float]:
            r = 0.168 * max(0.0, min(1.0, rad01))
            return (0.75 + r * math.cos(az), 0.8125 + r * math.sin(az))

        for ie in range(n_el - 1):
            r0 = 1.0 - (ie / float(n_el)) * 0.86
            r1 = 1.0 - ((ie + 1) / float(n_el)) * 0.86
            for ia in range(n_az):
                ian = (ia + 1) % n_az
                az0, az1 = (ia / float(n_az)) * math.tau, (ian / float(n_az)) * math.tau
                f = bm_cap.faces.new((c_rings[ie][ia], c_rings[ie][ian], c_rings[ie + 1][ian], c_rings[ie + 1][ia]))
                f.smooth = True
                f.loops[0][uv_cap].uv = cap_crown_uv(az0, r0)
                f.loops[1][uv_cap].uv = cap_crown_uv(az1, r0)
                f.loops[2][uv_cap].uv = cap_crown_uv(az1, r1)
                f.loops[3][uv_cap].uv = cap_crown_uv(az0, r1)

        rt = 1.0 - ((n_el - 1) / float(n_el)) * 0.86
        for ia in range(n_az):
            ian = (ia + 1) % n_az
            az0, az1 = (ia / float(n_az)) * math.tau, (ian / float(n_az)) * math.tau
            f = bm_cap.faces.new((c_rings[-1][ia], c_rings[-1][ian], apex_v))
            f.smooth = True
            f.loops[0][uv_cap].uv = cap_crown_uv(az0, rt)
            f.loops[1][uv_cap].uv = cap_crown_uv(az1, rt)
            f.loops[2][uv_cap].uv = (0.75, 0.8125)

        bot_c = bm_cap.verts.new(xf_cap(Vector((0.0, 0.0, -0.015))))
        bot_c[th_cap] = 0.0065
        for ia in range(n_az):
            ian = (ia + 1) % n_az
            f = bm_cap.faces.new((c_rings[0][ian], c_rings[0][ia], bot_c))
            f.smooth = True
            for lp in f.loops:
                lp[uv_cap].uv = (0.75, 0.8125)

        # Curved Golden-Yellow Baseball Visor Brim (-Y forward)
        n_vw, n_vl = 15, 6
        v_thick = 0.020
        t_grid, b_grid = [], []
        for il in range(n_vl):
            tl = il / float(n_vl - 1)
            reach = 0.190 * tl
            t_row, b_row = [], []
            for iw in range(n_vw):
                us = (iw / float(n_vw - 1)) * 2.0 - 1.0
                su = us * math.sqrt(max(0.14, 1.0 - 0.48 * (tl ** 1.75)))
                az = -math.pi * 0.5 + su * math.radians(68.0)
                rsc = 0.98 + 0.03 * min(1.0, tl * 3.0)
                px = (rx_c * rsc) * math.cos(az) * (1.0 - 0.11 * tl)
                py = (ry_c * rsc) * math.sin(az) - reach * (1.0 - 0.20 * su * su)
                az_z = 0.009 * (1.0 - 1.45 * us * us) - 0.012 * tl
                th_h = v_thick * (1.0 - 0.28 * tl)
                vt_t = bm_cap.verts.new(xf_cap(Vector((px, py, az_z + 0.5 * th_h))))
                vt_b = bm_cap.verts.new(xf_cap(Vector((px, py, az_z - 0.5 * th_h))))
                vt_t[th_cap] = 0.0065
                vt_b[th_cap] = 0.0065
                t_row.append(vt_t)
                b_row.append(vt_b)
            t_grid.append(t_row)
            b_grid.append(b_row)

        def vis_uv(u01: float, tl01: float) -> tuple[float, float]:
            return (0.54 + 0.42 * u01, 0.615 - 0.105 * tl01)

        for il in range(n_vl - 1):
            tl0, tl1 = il / float(n_vl - 1), (il + 1) / float(n_vl - 1)
            for iw in range(n_vw - 1):
                u0, u1 = iw / float(n_vw - 1), (iw + 1) / float(n_vw - 1)
                ft = bm_cap.faces.new((t_grid[il][iw], t_grid[il][iw + 1], t_grid[il + 1][iw + 1], t_grid[il + 1][iw]))
                ft.smooth = True
                ft.loops[0][uv_cap].uv = vis_uv(u0, tl0); ft.loops[1][uv_cap].uv = vis_uv(u1, tl0)
                ft.loops[2][uv_cap].uv = vis_uv(u1, tl1); ft.loops[3][uv_cap].uv = vis_uv(u0, tl1)
                fb = bm_cap.faces.new((b_grid[il][iw + 1], b_grid[il][iw], b_grid[il + 1][iw], b_grid[il + 1][iw + 1]))
                fb.smooth = True
                fb.loops[0][uv_cap].uv = vis_uv(u1, tl0); fb.loops[1][uv_cap].uv = vis_uv(u0, tl0)
                fb.loops[2][uv_cap].uv = vis_uv(u0, tl1); fb.loops[3][uv_cap].uv = vis_uv(u1, tl1)

        for iw in range(n_vw - 1):
            fl = bm_cap.faces.new((t_grid[-1][iw], t_grid[-1][iw + 1], b_grid[-1][iw + 1], b_grid[-1][iw]))
            fl.smooth = True
            for lp in fl.loops:
                lp[uv_cap].uv = (0.75, 0.51)
        for il in range(n_vl - 1):
            fsl = bm_cap.faces.new((t_grid[il + 1][0], b_grid[il + 1][0], b_grid[il][0], t_grid[il][0]))
            fsr = bm_cap.faces.new((t_grid[il][-1], b_grid[il][-1], b_grid[il + 1][-1], t_grid[il + 1][-1]))
            fsl.smooth = True; fsr.smooth = True
            for lp in fsl.loops:
                lp[uv_cap].uv = (0.75, 0.51)
            for lp in fsr.loops:
                lp[uv_cap].uv = (0.75, 0.51)

        sb.append_bmesh(bm_cap, 0.0070)

        # Berry-Crimson Top Button Finial on Cap Apex
        btn_pos = xf_cap(Vector((0.0, 0.0, rz_c + 0.010)))
        sb.add_uv_ellipsoid(
            center=(btn_pos.x, btn_pos.y, btn_pos.z),
            radii=(0.028, 0.028, 0.016),
            uv_box=(0.74, 0.76, 0.80, 0.82),
            u_segs=12,
            v_segs=8,
            outline_thick=0.0045,
        )

        # 3. Cute Crackling Golden Zig-Zag Lightning Bolt Charms (Anchored cleanly into Zeus's side billows!)
        for sgn in (-1.0, 1.0):
            # Primary flanking zig-zag golden thunderbolt charm (visible symmetrically on both +X and -X!)
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.32, -0.06, z_lift - 0.01)),
                    Vector((sgn * 0.45, -0.10, z_lift + 0.06)),
                    Vector((sgn * 0.40, -0.09, z_lift + 0.11)),
                    Vector((sgn * 0.53, -0.13, z_lift + 0.20)),
                    Vector((sgn * 0.47, -0.12, z_lift + 0.24)),
                    Vector((sgn * 0.57, -0.15, z_lift + 0.35)),
                ],
                radii_xz=[(0.024, 0.015), (0.034, 0.019), (0.027, 0.017), (0.038, 0.021), (0.025, 0.016), (0.006, 0.004)],
                uv_box=(0.05, 0.45, 0.05, 0.45),
                segs=6,
                sharp_diamond=0.72,
                outline_thick=0.0052,
            )
            # Secondary cute lower-side golden spark bolt
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.29, 0.05, z_lift - 0.10)),
                    Vector((sgn * 0.40, 0.06, z_lift - 0.05)),
                    Vector((sgn * 0.37, 0.06, z_lift - 0.01)),
                    Vector((sgn * 0.47, 0.07, z_lift + 0.07)),
                ],
                radii_xz=[(0.018, 0.012), (0.024, 0.015), (0.020, 0.013), (0.005, 0.004)],
                uv_box=(0.05, 0.45, 0.05, 0.45),
                segs=6,
                sharp_diamond=0.72,
                outline_thick=0.0048,
            )

        mesh_obj, thicks = sb.to_mesh_object(mat)
        shift = ground_and_center_mesh(mesh_obj)

        bone_defs = [
            ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.10)),
            ("Body", "Root", (0.0, 0.0, 0.14), (0.0, 0.0, 0.42)),
            ("Head", "Body", (0.02, -0.02, 0.45), (0.04, -0.03, 0.68)),
            ("LeftLimb", "Body", (0.24, -0.02, 0.26), (0.52, -0.06, 0.38)),
            ("RightLimb", "Body", (-0.24, -0.02, 0.26), (-0.52, -0.06, 0.38)),
        ]

        def weight_zeus(co: Vector) -> list[tuple[str, float]]:
            z = co.z - shift.z
            x = co.x - shift.x
            if z > 0.46:
                t = min(1.0, (z - 0.46) / 0.05)
                return [("Head", t), ("Body", 1.0 - t)]
            if abs(x) > 0.28:
                bn = "LeftLimb" if x > 0.0 else "RightLimb"
                t = min(1.0, (abs(x) - 0.28) / 0.10)
                return [(bn, t), ("Body", 1.0 - t)]
            return [("Body", 1.0)]

        arm_obj = build_armature_and_skin("pet_zeus_cloud_Armature", mesh_obj, bone_defs, shift, weight_zeus)
        out_obj = build_skinned_inverted_hull_outline(mesh_obj, arm_obj, "ZeusOutline", omat, thicks, decimate_ratio=0.78)

        def pose_idle(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.026 * (0.5 - 0.5 * c))
            pb["Body"].rotation_euler = (0.04 * s, 0.06 * c, 0.04 * s)
            pb["Head"].rotation_euler = (-0.05 * s, -0.08 * c, 0.05 * s)
            pb["LeftLimb"].rotation_euler = (0.0, 0.14 * s, 0.10 * c)
            pb["RightLimb"].rotation_euler = (0.0, -0.14 * s, -0.10 * c)

        def pose_run(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.040 * abs(s))
            pb["Body"].rotation_euler = (-0.16 + 0.06 * c, 0.09 * s, 0.08 * s)
            pb["Head"].rotation_euler = (0.08 - 0.05 * c, -0.10 * s, 0.0)
            pb["LeftLimb"].rotation_euler = (0.12 * s, 0.24 * c, 0.12)
            pb["RightLimb"].rotation_euler = (-0.12 * s, -0.24 * c, -0.12)

        author_nla_clips(arm_obj, pose_idle, pose_run)
        return export_pet_glb(GLB_ZEUS, arm_obj, [mesh_obj, out_obj])

    # -----------------------------------------------------------------------
    # PET 3: HEAVENLY MINI-SUN PET PROMETHEUS (`pet_prometheus_sun.glb`)
    # -----------------------------------------------------------------------
    def build_pet_prometheus() -> dict:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        alb, emi = load_or_generate_textures("prometheus", generate_prometheus_textures)
        mat, omat = make_pet_materials("Prometheus", alb, emi, emissive_strength=0.76, roughness=0.35)
        sb = SculptBuilder("PrometheusBody")

        c_sun = Vector((0.0, 0.0, 0.455))
        r_core = 0.258

        # 1. Opaque Smooth Solar Core Sphere (`PromCore`)
        sb.add_azimuthal_head(
            center=(c_sun.x, c_sun.y, c_sun.z),
            radii=(r_core, r_core, r_core),
            u_segs=30,
            v_segs=20,
            outline_thick=0.0082,
        )

        # Helper to sculpt undulating S-curved wavy Toei solar flame tongues rooted deeply inside PromCore!
        def add_solar_flame(
            base_pos: Vector,
            radial_dir: Vector,
            tangent_dir: Vector,
            length: float,
            base_w: float,
            base_th: float,
            wave_amp: float,
            curl_sgn: float,
            uv_box: tuple[float, float, float, float],
            rings: int = 6,
            segs: int = 6,
        ) -> None:
            sub = bmesh.new()
            uv = sub.loops.layers.uv.new("UVMap")
            th_l = sub.verts.layers.float.new("OutlineThick")
            r_dir = radial_dir.normalized()
            t_dir = (tangent_dir - r_dir * tangent_dir.dot(r_dir)).normalized()
            n_dir = r_dir.cross(t_dir).normalized()
            u0, u1, v0, v1 = uv_box

            r_verts: list[list[bmesh.types.BMVert]] = []
            for i in range(rings):
                t = i / float(rings - 1)
                sw = math.sin(t * math.pi * 1.45) * wave_amp * t + curl_sgn * (t ** 2.25) * wave_amp * 0.95
                nw = math.sin(t * math.pi * 1.1) * (base_th * 0.24) * t
                ctr = base_pos + r_dir * (t * length) + t_dir * sw + n_dir * nw

                flare = 1.16 * math.exp(-t * 3.8)
                belly = math.sin(min(1.0, t * 1.12) * math.pi * 0.88) * 0.42 + (1.0 - t) * 0.62
                taper = max(0.05, (1.0 - t) / 0.18) if t > 0.82 else 1.0
                w = max(0.005, base_w * (belly + flare * 0.46) * taper)
                thk = max(0.004, base_th * (0.35 + 0.65 * (1.0 - t)) * taper)

                ring = []
                for j in range(segs):
                    ang = (j / float(segs)) * math.tau
                    ca, sa = math.cos(ang), math.sin(ang)
                    sx = math.copysign(abs(ca) ** 0.76, ca)
                    vt = sub.verts.new(ctr + t_dir * (sx * w) + n_dir * (sa * thk))
                    vt[th_l] = 0.0068
                    ring.append(vt)
                r_verts.append(ring)

            c_root = sub.verts.new(base_pos - r_dir * 0.02)
            c_root[th_l] = 0.0040
            tip_v = sub.verts.new(base_pos + r_dir * (length * 1.05) + t_dir * (curl_sgn * wave_amp * 1.15))
            tip_v[th_l] = 0.0018

            for j in range(segs):
                jn = (j + 1) % segs
                fb = sub.faces.new((c_root, r_verts[0][jn], r_verts[0][j]))
                fb.smooth = True
                for lp in fb.loops:
                    lp[uv].uv = (0.5 * (u0 + u1), v0 + 0.02 * (v1 - v0))

            for i in range(rings - 1):
                tv0 = v0 + (v1 - v0) * (0.03 + 0.90 * (i / float(rings)))
                tv1 = v0 + (v1 - v0) * (0.03 + 0.90 * ((i + 1) / float(rings)))
                for j in range(segs):
                    jn = (j + 1) % segs
                    uu0 = u0 + (u1 - u0) * (0.5 + 0.46 * math.cos((j / float(segs)) * math.tau))
                    uu1 = u0 + (u1 - u0) * (0.5 + 0.46 * math.cos((jn / float(segs)) * math.tau))
                    f = sub.faces.new((r_verts[i][j], r_verts[i][jn], r_verts[i + 1][jn], r_verts[i + 1][j]))
                    f.smooth = True
                    f.loops[0][uv].uv = (uu0, tv0)
                    f.loops[1][uv].uv = (uu1, tv0)
                    f.loops[2][uv].uv = (uu1, tv1)
                    f.loops[3][uv].uv = (uu0, tv1)

            tv_last = v0 + (v1 - v0) * (0.03 + 0.90 * ((rings - 1) / float(rings)))
            for j in range(segs):
                jn = (j + 1) % segs
                uu0 = u0 + (u1 - u0) * (0.5 + 0.46 * math.cos((j / float(segs)) * math.tau))
                uu1 = u0 + (u1 - u0) * (0.5 + 0.46 * math.cos((jn / float(segs)) * math.tau))
                ft = sub.faces.new((r_verts[-1][j], r_verts[-1][jn], tip_v))
                ft.smooth = True
                ft.loops[0][uv].uv = (uu0, tv_last)
                ft.loops[1][uv].uv = (uu1, tv_last)
                ft.loops[2][uv].uv = (0.5 * (u0 + u1), v0 + 0.98 * (v1 - v0))

            sb.append_bmesh(sub, 0.0068)

        # 2. Concentric Layer 1: Inner Golden S-Curved Wavy Solar Flame Tongues (13 ring + 4 angled)
        uv_inner = (0.51, 0.74, 0.51, 0.99)
        for i in range(13):
            ang = (i / 13.0) * math.tau + 0.11
            rv = Vector((math.cos(ang), 0.05, math.sin(ang))).normalized()
            tv = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
            bp = c_sun + Vector((math.cos(ang) * 0.180, 0.016 + (i % 2) * 0.006, math.sin(ang) * 0.180))
            add_solar_flame(bp, rv, tv, 0.215 + (i % 2) * 0.025, 0.078, 0.054, 0.052, 1.0, uv_inner, rings=5, segs=5)

        for i in range(4):
            ang = (i / 4.0) * math.tau + 0.38
            rv = Vector((math.cos(ang) * 0.88, 0.36, math.sin(ang) * 0.88)).normalized()
            tv = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
            add_solar_flame(c_sun + rv * 0.175, rv, tv, 0.215, 0.076, 0.052, 0.048, -1.0, uv_inner, rings=5, segs=5)

        # 3. Concentric Layer 2: Outer Blazing Orange-Crimson S-Curved Wavy Solar Flame Tongues (14 ring + 5 crown)
        uv_outer = (0.76, 0.99, 0.51, 0.99)
        for i in range(14):
            ang = (i / 14.0) * math.tau
            maj = (i % 2) == 0
            rv = Vector((math.cos(ang), 0.09, math.sin(ang))).normalized()
            tv = Vector((-math.sin(ang), 0.0, math.cos(ang))).normalized()
            bp = c_sun + Vector((math.cos(ang) * 0.185, 0.044 + (i % 2) * 0.008, math.sin(ang) * 0.185))
            add_solar_flame(
                bp, rv, tv,
                0.290 if maj else 0.242,
                0.098 if maj else 0.082,
                0.058,
                0.068 if maj else 0.054,
                -1.0,
                uv_outer,
                rings=6,
                segs=5,
            )

        for i in range(5):
            ang = (i / 5.0) * math.tau + 0.24
            ty = 0.58 if i % 2 == 0 else 0.80
            rv = Vector((math.cos(ang) * 0.78, ty, math.sin(ang) * 0.78)).normalized()
            tv = Vector((-math.sin(ang), 0.15, math.cos(ang))).normalized()
            add_solar_flame(c_sun + rv * 0.178, rv, tv, 0.258, 0.088, 0.060, 0.060, 1.0 if i % 2 == 0 else -1.0, uv_outer, rings=5, segs=5)

        mesh_obj, thicks = sb.to_mesh_object(mat)
        shift = ground_and_center_mesh(mesh_obj)

        bone_defs = [
            ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.12)),
            ("Body", "Root", (0.0, 0.0, 0.455), (0.0, 0.0, 0.65)),
            ("CoronaInner", "Body", (0.0, 0.02, 0.455), (0.0, 0.12, 0.455)),
            ("CoronaOuter", "Body", (0.0, 0.05, 0.455), (0.0, 0.18, 0.455)),
            ("LeftLimb", "Body", (0.20, 0.03, 0.455), (0.44, 0.05, 0.455)),
            ("RightLimb", "Body", (-0.20, 0.03, 0.455), (-0.44, 0.05, 0.455)),
        ]

        def weight_prom(co: Vector) -> list[tuple[str, float]]:
            p = co - shift - c_sun
            r = p.length
            if r < 0.262 and p.y < 0.015:
                return [("Body", 1.0)]
            if r > 0.34:
                return [("CoronaOuter", 0.85), ("Body", 0.15)]
            if r > 0.255:
                return [("CoronaInner", 0.80), ("Body", 0.20)]
            return [("Body", 1.0)]

        arm_obj = build_armature_and_skin("pet_prometheus_sun_Armature", mesh_obj, bone_defs, shift, weight_prom)
        out_obj = build_skinned_inverted_hull_outline(mesh_obj, arm_obj, "PrometheusOutline", omat, thicks, decimate_ratio=0.92)

        def pose_idle(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.024 * (0.5 - 0.5 * c))
            pb["Body"].rotation_euler = (0.04 * s, 0.06 * c, 0.04 * s)
            pb["CoronaInner"].rotation_euler = (0.0, 0.22 * s, 0.0)
            pb["CoronaOuter"].rotation_euler = (0.0, -0.26 * s, 0.0)

        def pose_run(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.042 * abs(s))
            pb["Body"].rotation_euler = (-0.16 + 0.05 * c, 0.10 * s, 0.06 * s)
            pb["CoronaInner"].rotation_euler = (0.0, 0.34 * s, 0.0)
            pb["CoronaOuter"].rotation_euler = (0.0, -0.38 * s, 0.0)

        author_nla_clips(arm_obj, pose_idle, pose_run)
        return export_pet_glb(GLB_PROMETHEUS, arm_obj, [mesh_obj, out_obj])

    # -----------------------------------------------------------------------
    # PET 4: RATATOSKR — ELBAF YGGDRASIL MYTHIC THUNDER SQUIRREL (`pet_ragnir_squirrel.glb`)
    # -----------------------------------------------------------------------
    def build_pet_ragnir() -> dict:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        alb, emi = load_or_generate_textures("ragnir", generate_ragnir_textures)
        mat, omat = make_pet_materials("Ragnir", alb, emi, emissive_strength=0.68, roughness=0.46)
        sb = SculptBuilder("RagnirBody")

        # 1. Cute Hind Squirrel Feet & Plump Haunches Resting Cleanly at Z = 0
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.092, 0.035, 0.030)),
                    Vector((sgn * 0.095, -0.020, 0.026)),
                    Vector((sgn * 0.098, -0.075, 0.020)),
                ],
                radii_xz=[(0.042, 0.028), (0.046, 0.026), (0.038, 0.018)],
                uv_box=(0.04, 0.46, 0.03, 0.22),
                segs=12,
                up_hint=Vector((0.0, 0.0, 1.0)),
                outline_thick=0.0058,
            )
            # Plump curved squirrel thigh/haunch rooted deeply into body
            sb.add_uv_ellipsoid(
                center=(sgn * 0.102, 0.010, 0.125),
                radii=(0.064, 0.078, 0.088),
                uv_box=(0.04, 0.46, 0.03, 0.22),
                u_segs=16,
                v_segs=12,
                rot_euler=(math.radians(15.0), 0.0, 0.0),
                outline_thick=0.0072,
            )

        # 2. Plump Russet-Amber Chibi Squirrel Torso + Sculpted 3D Creamy Chest Tuft!
        sb.add_lofted_torso(
            z_levels=[0.095, 0.145, 0.215, 0.290, 0.365, 0.425, 0.460],
            radii_xy=[(0.105, 0.100), (0.142, 0.134), (0.148, 0.138), (0.136, 0.126), (0.116, 0.108), (0.092, 0.088), (0.072, 0.070)],
            y_offsets=[0.012, 0.012, 0.010, 0.006, 0.000, -0.006, -0.010],
            v_uvs=[0.03, 0.07, 0.12, 0.16, 0.20, 0.23, 0.24],
            u_range=(0.03, 0.47),
            segs=24,
            outline_thick=0.0082,
        )

        # Lush Sculpted 3D Creamy Chest Tuft (center heart plume + 2 flanking fluff locks!)
        sb.add_uv_ellipsoid(
            center=(0.0, -0.108, 0.345),
            radii=(0.086, 0.052, 0.082),
            uv_box=(0.04, 0.46, 0.27, 0.48),
            u_segs=16,
            v_segs=12,
            rot_euler=(math.radians(-14.0), 0.0, 0.0),
            outline_thick=0.0065,
        )
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.035, -0.095, 0.375)),
                    Vector((sgn * 0.068, -0.125, 0.342)),
                    Vector((sgn * 0.085, -0.132, 0.305)),
                ],
                radii_xz=[(0.038, 0.026), (0.032, 0.022), (0.010, 0.008)],
                uv_box=(0.04, 0.46, 0.27, 0.48),
                segs=10,
                outline_thick=0.0052,
            )

        # 3. Front Squirrel Arms & Paws Clasping the Glowing Golden Rune-Acorn Against Chest!
        acorn_c = Vector((0.0, -0.175, 0.305))
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.098, -0.010, 0.382)),
                    Vector((sgn * 0.132, -0.078, 0.345)),
                    Vector((sgn * 0.105, -0.145, 0.315)),
                    Vector((sgn * 0.058, -0.174, 0.305)),
                ],
                radii_xz=[(0.038, 0.036), (0.034, 0.032), (0.031, 0.029), (0.028, 0.024)],
                uv_box=(0.04, 0.46, 0.03, 0.22),
                segs=10,
                outline_thick=0.0058,
            )

        # Sculpted Glowing Golden Rune-Acorn Nut + Woody Crosshatched Oak Cap + Stem (Zero Floating!)
        def deform_acorn_nut(n: Vector, p: Vector) -> Vector:
            # Classic pointed acorn bottom tip
            point = 0.65 + 0.35 * max(0.0, n.z + 0.65)
            return Vector((p.x * point, p.y * point, p.z * (1.16 if n.z < 0.0 else 0.88)))

        sb.add_uv_ellipsoid(
            center=(acorn_c.x, acorn_c.y, acorn_c.z - 0.012),
            radii=(0.056, 0.054, 0.062),
            uv_box=(0.51, 0.74, 0.26, 0.49),
            u_segs=18,
            v_segs=14,
            deform_fn=deform_acorn_nut,
            front_planar_uv=True,
            outline_thick=0.0052,
        )
        # Beret-shaped crosshatched oak acorn cap
        sb.add_uv_ellipsoid(
            center=(acorn_c.x, acorn_c.y, acorn_c.z + 0.038),
            radii=(0.064, 0.062, 0.028),
            uv_box=(0.76, 0.99, 0.26, 0.49),
            u_segs=16,
            v_segs=10,
            outline_thick=0.0050,
        )
        # Cute curved acorn stem
        sb.add_swept_tube(
            pts=[
                Vector((acorn_c.x, acorn_c.y, acorn_c.z + 0.058)),
                Vector((acorn_c.x + 0.008, acorn_c.y - 0.004, acorn_c.z + 0.082)),
                Vector((acorn_c.x + 0.020, acorn_c.y - 0.006, acorn_c.z + 0.098)),
            ],
            radii_xz=[(0.011, 0.011), (0.009, 0.009), (0.007, 0.007)],
            uv_box=(0.76, 0.99, 0.26, 0.49),
            segs=8,
            outline_thick=0.0040,
        )

        # 4. Chibi Nordic Squirrel Head + Tufted Ears + Tiny Horned Golden Viking Circlet!
        def deform_squirrel_head(n: Vector, p: Vector) -> Vector:
            front_w = max(0.0, -n.y)
            # Adorable full chubby squirrel cheeks!
            cheek = math.exp(-((abs(n.x) - 0.58) ** 2) / 0.14 - ((n.z + 0.20) ** 2) / 0.11)
            snout = math.exp(-(n.x * n.x) / 0.08 - ((n.z + 0.12) ** 2) / 0.06) * (front_w ** 1.5)
            return Vector((
                p.x * (1.0 + 0.16 * cheek),
                p.y - 0.026 * snout - 0.016 * cheek * front_w,
                p.z,
            ))

        sb.add_azimuthal_head(
            center=(0.0, -0.016, 0.568),
            radii=(0.186, 0.178, 0.168),
            u_segs=28,
            v_segs=18,
            deform_fn=deform_squirrel_head,
            outline_thick=0.0085,
        )

        # Tall Pointed Tufted Squirrel Ears + Creamy-Gold Ear-Tip Tufts
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.118, -0.008, 0.692)),
                    Vector((sgn * 0.155, 0.002, 0.775)),
                    Vector((sgn * 0.178, 0.010, 0.848)),
                ],
                radii_xz=[(0.042, 0.022), (0.034, 0.018), (0.012, 0.008)],
                uv_box=(0.04, 0.46, 0.03, 0.22),
                segs=10,
                up_hint=Vector((0.0, -1.0, 0.0)),
                outline_thick=0.0058,
            )
            # Fluffy golden-cream ear tip fur tuft!
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.170, 0.008, 0.832)),
                    Vector((sgn * 0.194, 0.014, 0.878)),
                    Vector((sgn * 0.212, 0.020, 0.912)),
                ],
                radii_xz=[(0.016, 0.012), (0.014, 0.010), (0.004, 0.003)],
                uv_box=(0.04, 0.46, 0.27, 0.48),
                segs=8,
                outline_thick=0.0045,
            )

        # Tiny Horned Golden Viking Circlet Fitted Snugly Between Tufted Squirrel Ears!
        circ_pts: list[Vector] = []
        circ_rads: list[tuple[float, float]] = []
        n_cp = 19
        for ic in range(n_cp):
            ang = -math.pi * 0.5 + ((ic / float(n_cp - 1)) - 0.5) * math.radians(235.0)
            # Snugly hugs the forehead/temple contour at Z~0.665..0.695 (embedded 0.010m into fur!)
            cx_p = 0.174 * math.cos(ang)
            cy_p = -0.016 + 0.168 * math.sin(ang)
            cz_p = 0.678 - 0.018 * math.cos(ang + math.pi * 0.5)
            circ_pts.append(Vector((cx_p, cy_p, cz_p)))
            circ_rads.append((0.018, 0.013))
        sb.add_swept_tube(
            pts=circ_pts,
            radii_xz=circ_rads,
            uv_box=(0.51, 0.69, 0.02, 0.23),
            segs=8,
            up_hint=Vector((0.0, 0.0, 1.0)),
            outline_thick=0.0048,
        )
        # Center Golden Bezel + Glowing Cyan Yggdrasil Brow Gem
        sb.add_uv_ellipsoid(
            center=(0.0, -0.186, 0.676),
            radii=(0.026, 0.016, 0.032),
            uv_box=(0.51, 0.69, 0.02, 0.23),
            u_segs=10,
            v_segs=8,
            outline_thick=0.0042,
        )
        sb.add_uv_ellipsoid(
            center=(0.0, -0.196, 0.676),
            radii=(0.015, 0.012, 0.020),
            uv_box=(0.71, 0.74, 0.04, 0.21),
            u_segs=10,
            v_segs=8,
            outline_thick=0.0038,
        )
        # Two Cute Curved Ivory-Gold Mini Viking Horns on the Circlet Between the Ears!
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.095, -0.135, 0.684)),
                    Vector((sgn * 0.132, -0.145, 0.722)),
                    Vector((sgn * 0.142, -0.138, 0.772)),
                    Vector((sgn * 0.122, -0.125, 0.812)),
                ],
                radii_xz=[(0.020, 0.020), (0.017, 0.017), (0.012, 0.012), (0.004, 0.004)],
                uv_box=(0.76, 0.89, 0.02, 0.23),
                segs=10,
                outline_thick=0.0045,
            )

        # 5. Oversized Plush Curled Squirrel Tail Streaked with Glowing Cyan-Gold Elbaf Yggdrasil Runes!
        tail_pts = [
            Vector((0.0, 0.075, 0.165)),   # Deeply rooted inside lower back!
            Vector((0.0, 0.185, 0.175)),
            Vector((0.0, 0.295, 0.245)),
            Vector((0.0, 0.375, 0.375)),
            Vector((0.0, 0.405, 0.535)),
            Vector((0.0, 0.370, 0.695)),
            Vector((0.0, 0.275, 0.825)),
            Vector((0.0, 0.165, 0.865)),
            Vector((0.0, 0.115, 0.795)),
            Vector((0.0, 0.160, 0.735)),   # Lush spiral curl plume tip!
        ]
        tail_rads = [
            (0.068, 0.065),
            (0.105, 0.100),
            (0.145, 0.135),
            (0.172, 0.158),
            (0.178, 0.164),
            (0.162, 0.150),
            (0.136, 0.126),
            (0.102, 0.096),
            (0.068, 0.065),
            (0.032, 0.030),
        ]
        sb.add_swept_tube(
            pts=tail_pts,
            radii_xz=tail_rads,
            uv_box=(0.51, 0.99, 0.51, 0.99),
            segs=18,
            up_hint=Vector((1.0, 0.0, 0.0)),
            outline_thick=0.0090,
        )

        mesh_obj, thicks = sb.to_mesh_object(mat)
        shift = ground_and_center_mesh(mesh_obj)

        bone_defs = [
            ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.10)),
            ("Body", "Root", (0.0, 0.0, 0.15), (0.0, 0.0, 0.43)),
            ("Head", "Body", (0.0, -0.015, 0.43), (0.0, -0.015, 0.78)),
            ("LeftLimb", "Body", (0.095, -0.02, 0.38), (0.055, -0.175, 0.305)),
            ("RightLimb", "Body", (-0.095, -0.02, 0.38), (-0.055, -0.175, 0.305)),
            ("LeftLeg", "Body", (0.095, 0.01, 0.16), (0.095, -0.04, 0.01)),
            ("RightLeg", "Body", (-0.095, 0.01, 0.16), (-0.095, -0.04, 0.01)),
            ("Tail_1", "Body", (0.0, 0.10, 0.17), (0.0, 0.38, 0.46)),
            ("Tail_2", "Tail_1", (0.0, 0.38, 0.46), (0.0, 0.22, 0.84)),
        ]

        def weight_ragnir(co: Vector) -> list[tuple[str, float]]:
            p = co - shift
            # Plush tail behind squirrel back (+Y)
            if p.y > 0.125 and (p.z < 0.46 or p.y > 0.165):
                if p.z > 0.48:
                    t = min(1.0, (p.z - 0.48) / 0.12)
                    return [("Tail_2", t), ("Tail_1", 1.0 - t)]
                t = min(1.0, (p.y - 0.125) / 0.06)
                return [("Tail_1", t), ("Body", 1.0 - t)]
            if p.z > 0.445:
                return [("Head", 1.0)]
            if p.z > 0.410:
                t = (p.z - 0.410) / 0.035
                return [("Head", t), ("Body", 1.0 - t)]
            # Front paws + golden rune-acorn move together cleanly during nibble/run!
            if p.y < -0.115 and 0.22 < p.z < 0.41:
                if abs(p.x) < 0.045:
                    return [("LeftLimb", 0.45), ("RightLimb", 0.45), ("Body", 0.10)]
                bn = "LeftLimb" if p.x >= 0.0 else "RightLimb"
                return [(bn, 0.85), ("Body", 0.15)]
            if p.z < 0.145:
                bn = "LeftLeg" if p.x >= 0.0 else "RightLeg"
                t = min(1.0, (0.145 - p.z) / 0.05)
                return [(bn, t), ("Body", 1.0 - t)]
            return [("Body", 1.0)]

        arm_obj = build_armature_and_skin("pet_ragnir_squirrel_Armature", mesh_obj, bone_defs, shift, weight_ragnir)
        out_obj = build_skinned_inverted_hull_outline(mesh_obj, arm_obj, "RagnirOutline", omat, thicks, decimate_ratio=0.84)

        def pose_idle(pb, t: float):
            s = math.sin(t * math.tau)
            s2 = math.sin(t * math.tau * 2.0)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.016 * (0.5 - 0.5 * math.cos(t * math.tau * 2.0)))
            pb["Body"].rotation_euler = (0.04 * s, 0.0, 0.03 * c)
            # Cute squirrel sniff/nibble bob + luxurious S-wave rune-tail sway!
            pb["Head"].rotation_euler = (0.06 * s2, -0.05 * s, 0.07 * c)
            pb["LeftLimb"].rotation_euler = (-0.08 * (0.5 + 0.5 * s2), 0.0, 0.0)
            pb["RightLimb"].rotation_euler = (-0.08 * (0.5 + 0.5 * s2), 0.0, 0.0)
            pb["Tail_1"].rotation_euler = (0.05 * s, 0.0, 0.16 * s)
            pb["Tail_2"].rotation_euler = (-0.06 * c, 0.0, 0.20 * c)

        def pose_run(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.052 * abs(s))
            pb["Body"].rotation_euler = (-0.18 + 0.10 * c, 0.05 * s, 0.06 * s)
            pb["Head"].rotation_euler = (0.14 - 0.08 * c, -0.04 * s, 0.0)
            pb["LeftLimb"].rotation_euler = (-0.14 * c, 0.0, 0.0)
            pb["RightLimb"].rotation_euler = (-0.14 * c, 0.0, 0.0)
            pb["LeftLeg"].rotation_euler = (-0.45 * s, 0.0, 0.0)
            pb["RightLeg"].rotation_euler = (0.45 * s, 0.0, 0.0)
            pb["Tail_1"].rotation_euler = (0.18 * c, 0.0, 0.20 * s)
            pb["Tail_2"].rotation_euler = (-0.22 * s, 0.0, -0.22 * c)

        author_nla_clips(arm_obj, pose_idle, pose_run)
        return export_pet_glb(GLB_RAGNIR, arm_obj, [mesh_obj, out_obj])

    # -----------------------------------------------------------------------
    # PET 5: THOUSAND SUNNY GUARDIAN SPIRIT (`pet_sunny_spirit.glb`)
    # -----------------------------------------------------------------------
    def build_pet_sunny() -> dict:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        alb, emi = load_or_generate_textures("sunny", generate_sunny_textures)
        mat, omat = make_pet_materials("Sunny", alb, emi, emissive_strength=0.30, roughness=0.46)
        sb = SculptBuilder("SunnyBody")

        # 1. Plump Snowy-White Paws & Golden-Tan Chibi Lion Cub Legs (Z = 0.00..0.22)
        for sgn in (-1.0, 1.0):
            # Snowy-white cub foot paw resting cleanly on Z = 0
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.084, 0.018, 0.032)),
                    Vector((sgn * 0.086, -0.018, 0.030)),
                    Vector((sgn * 0.088, -0.054, 0.024)),
                ],
                radii_xz=[(0.045, 0.032), (0.048, 0.030), (0.042, 0.022)],
                uv_box=(0.52, 0.73, 0.02, 0.23),
                segs=12,
                up_hint=Vector((0.0, 0.0, 1.0)),
                outline_thick=0.0060,
            )
            # Golden-tan lower leg
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.084, 0.0, 0.048)),
                    Vector((sgn * 0.084, 0.0, 0.125)),
                    Vector((sgn * 0.082, 0.0, 0.215)),
                ],
                radii_xz=[(0.042, 0.042), (0.048, 0.048), (0.056, 0.056)],
                uv_box=(0.76, 0.89, 0.26, 0.49),
                segs=12,
                outline_thick=0.0068,
            )

        # 2. Chibi Lion Cub Torso + Snowy-White Hand Paws + Tufted Lion Tail!
        sb.add_lofted_torso(
            z_levels=[0.170, 0.215, 0.275, 0.345, 0.405, 0.455],
            radii_xy=[(0.112, 0.102), (0.136, 0.124), (0.138, 0.126), (0.124, 0.114), (0.104, 0.096), (0.080, 0.076)],
            y_offsets=[0.002, 0.002, 0.000, -0.004, -0.008, -0.012],
            v_uvs=[0.27, 0.31, 0.36, 0.41, 0.45, 0.48],
            u_range=(0.76, 0.89),
            segs=24,
            outline_thick=0.0082,
        )
        # Creamy-white cub belly patch sculpted smoothly onto front chest/tummy
        sb.add_uv_ellipsoid(
            center=(0.0, -0.082, 0.292),
            radii=(0.086, 0.056, 0.095),
            uv_box=(0.91, 0.99, 0.26, 0.49),
            u_segs=14,
            v_segs=10,
            outline_thick=0.0055,
        )

        # Chibi Arms + Plump Snowy-White Round Lion Cub Hand Paws
        for sgn in (-1.0, 1.0):
            sb.add_swept_tube(
                pts=[
                    Vector((sgn * 0.094, -0.008, 0.388)),
                    Vector((sgn * 0.155, -0.032, 0.348)),
                    Vector((sgn * 0.202, -0.052, 0.305)),
                ],
                radii_xz=[(0.042, 0.042), (0.040, 0.040), (0.038, 0.038)],
                uv_box=(0.76, 0.89, 0.26, 0.49),
                segs=12,
                outline_thick=0.0065,
            )
            sb.add_uv_ellipsoid(
                center=(sgn * 0.222, -0.062, 0.285),
                radii=(0.048, 0.050, 0.045),
                uv_box=(0.52, 0.73, 0.02, 0.23),
                u_segs=14,
                v_segs=10,
                outline_thick=0.0062,
            )

        # Cute Curling Lion Tail + Tangerine-Gold Tail Tuft (peeking from behind/under cape!)
        sb.add_swept_tube(
            pts=[
                Vector((0.0, 0.095, 0.205)),
                Vector((0.065, 0.175, 0.185)),
                Vector((0.135, 0.225, 0.225)),
                Vector((0.175, 0.245, 0.295)),
            ],
            radii_xz=[(0.024, 0.024), (0.020, 0.020), (0.018, 0.018), (0.016, 0.016)],
            uv_box=(0.76, 0.89, 0.26, 0.49),
            segs=8,
            outline_thick=0.0050,
        )
        sb.add_uv_ellipsoid(
            center=(0.188, 0.252, 0.322),
            radii=(0.034, 0.034, 0.046),
            uv_box=(0.77, 0.98, 0.55, 0.95),
            u_segs=12,
            v_segs=10,
            rot_euler=(0.0, math.radians(24.0), 0.0),
            outline_thick=0.0055,
        )

        # 3. Miniature Crimson-and-Gold Captain's Cape + Epaulets + Tiny Golden Straw Hat Chest Medallion!
        bm_cape = bmesh.new()
        uv_cp = bm_cape.loops.layers.uv.new("UVMap")
        th_cp = bm_cape.verts.layers.float.new("OutlineThick")
        n_cw, n_cl = 17, 9
        cp_thick = 0.018
        outer_g, inner_g = [], []

        for il in range(n_cl):
            tl = il / float(n_cl - 1)  # 0 = shoulder collar (Z=0.425), 1 = golden bottom hem (Z=0.125)
            z_h = 0.425 - 0.300 * tl
            r_flare = 0.118 + 0.125 * (tl ** 0.85)
            arc_span = math.radians(118.0 - 24.0 * tl)  # wraps around shoulders & drapes heroically down back!
            o_row, i_row = [], []
            for iw in range(n_cw):
                us = (iw / float(n_cw - 1)) * 2.0 - 1.0
                ang = math.pi * 0.5 + us * arc_span  # centered at +Y back!
                pleat = 0.012 * math.cos(us * math.pi * 3.0) * tl
                rad = r_flare + pleat
                y_drape = 0.045 * (tl ** 1.3)
                vo = bm_cape.verts.new(Vector(((rad + 0.5 * cp_thick) * math.cos(ang), y_drape + (rad + 0.5 * cp_thick) * math.sin(ang), z_h)))
                vi = bm_cape.verts.new(Vector(((rad - 0.5 * cp_thick) * math.cos(ang), y_drape + (rad - 0.5 * cp_thick) * math.sin(ang), z_h)))
                vo[th_cp] = 0.0068
                vi[th_cp] = 0.0068
                o_row.append(vo)
                i_row.append(vi)
            outer_g.append(o_row)
            inner_g.append(i_row)

        def cape_uv(u01: float, tl01: float) -> tuple[float, float]:
            return (0.02 + 0.46 * u01, 0.48 - 0.46 * tl01)

        for il in range(n_cl - 1):
            tl0, tl1 = il / float(n_cl - 1), (il + 1) / float(n_cl - 1)
            for iw in range(n_cw - 1):
                u0, u1 = iw / float(n_cw - 1), (iw + 1) / float(n_cw - 1)
                fo = bm_cape.faces.new((outer_g[il][iw], outer_g[il][iw + 1], outer_g[il + 1][iw + 1], outer_g[il + 1][iw]))
                fo.smooth = True
                fo.loops[0][uv_cp].uv = cape_uv(u0, tl0); fo.loops[1][uv_cp].uv = cape_uv(u1, tl0)
                fo.loops[2][uv_cp].uv = cape_uv(u1, tl1); fo.loops[3][uv_cp].uv = cape_uv(u0, tl1)

                fi = bm_cape.faces.new((inner_g[il][iw + 1], inner_g[il][iw], inner_g[il + 1][iw], inner_g[il + 1][iw + 1]))
                fi.smooth = True
                fi.loops[0][uv_cp].uv = cape_uv(u1, tl0); fi.loops[1][uv_cp].uv = cape_uv(u0, tl0)
                fi.loops[2][uv_cp].uv = cape_uv(u0, tl1); fi.loops[3][uv_cp].uv = cape_uv(u1, tl1)

        # Close top collar, bottom golden hem, and left/right golden borders cleanly!
        for iw in range(n_cw - 1):
            u0, u1 = iw / float(n_cw - 1), (iw + 1) / float(n_cw - 1)
            ftop = bm_cape.faces.new((outer_g[0][iw + 1], outer_g[0][iw], inner_g[0][iw], inner_g[0][iw + 1]))
            fbot = bm_cape.faces.new((outer_g[-1][iw], outer_g[-1][iw + 1], inner_g[-1][iw + 1], inner_g[-1][iw]))
            ftop.smooth = True; fbot.smooth = True
            for lp in ftop.loops:
                lp[uv_cp].uv = (0.25, 0.03)
            for lp in fbot.loops:
                lp[uv_cp].uv = (0.25, 0.03)

        for il in range(n_cl - 1):
            fsl = bm_cape.faces.new((outer_g[il + 1][0], inner_g[il + 1][0], inner_g[il][0], outer_g[il][0]))
            fsr = bm_cape.faces.new((outer_g[il][-1], inner_g[il][-1], inner_g[il + 1][-1], outer_g[il + 1][-1]))
            fsl.smooth = True; fsr.smooth = True
            for lp in fsl.loops:
                lp[uv_cp].uv = (0.04, 0.25)
            for lp in fsr.loops:
                lp[uv_cp].uv = (0.46, 0.25)

        sb.append_bmesh(bm_cape, 0.0070)

        # Front Golden Collar Cord + Miniature Golden Captain Epaulets on Shoulders!
        sb.add_swept_tube(
            pts=[
                Vector((-0.115, -0.035, 0.415)),
                Vector((-0.068, -0.095, 0.395)),
                Vector((0.0, -0.115, 0.385)),
                Vector((0.068, -0.095, 0.395)),
                Vector((0.115, -0.035, 0.415)),
            ],
            radii_xz=[(0.015, 0.015), (0.015, 0.015), (0.016, 0.016), (0.015, 0.015), (0.015, 0.015)],
            uv_box=(0.89, 0.99, 0.02, 0.23),
            segs=8,
            outline_thick=0.0045,
        )
        for sgn in (-1.0, 1.0):
            sb.add_uv_ellipsoid(
                center=(sgn * 0.125, -0.015, 0.418),
                radii=(0.044, 0.036, 0.018),
                uv_box=(0.89, 0.99, 0.02, 0.23),
                u_segs=12,
                v_segs=8,
                rot_euler=(0.0, sgn * math.radians(18.0), 0.0),
                outline_thick=0.0050,
            )

        # Tiny Golden Straw Hat Emblem Medallion Mounted Flush on Chest Clasp!
        sb.add_uv_ellipsoid(
            center=(0.0, -0.122, 0.376),
            radii=(0.055, 0.022, 0.055),
            uv_box=(0.51, 0.74, 0.26, 0.49),
            u_segs=20,
            v_segs=12,
            rot_euler=(math.radians(-10.0), 0.0, 0.0),
            front_planar_uv=True,
            outline_thick=0.0048,
        )

        # 4. Adorable Smiling Tan Lion Cub Face + Pink Button Nose + Cub Ears!
        def deform_lion_head(n: Vector, p: Vector) -> Vector:
            front_w = max(0.0, -n.y)
            cheek = math.exp(-((abs(n.x) - 0.52) ** 2) / 0.14 - ((n.z + 0.16) ** 2) / 0.12) * front_w
            muzzle = math.exp(-(n.x * n.x) / 0.10 - ((n.z + 0.13) ** 2) / 0.07) * (front_w ** 1.5)
            return Vector((p.x * (1.0 + 0.10 * cheek), p.y - 0.028 * muzzle - 0.012 * cheek, p.z))

        head_c = Vector((0.0, -0.032, 0.585))
        sb.add_azimuthal_head(
            center=(head_c.x, head_c.y, head_c.z),
            radii=(0.172, 0.165, 0.162),
            u_segs=28,
            v_segs=18,
            deform_fn=deform_lion_head,
            outline_thick=0.0082,
        )

        # Cute Pink Button Lion Cub Nose (compact & cute so big sparkling eyes shine unobstructed!)
        sb.add_uv_ellipsoid(
            center=(0.0, -0.214, 0.562),
            radii=(0.023, 0.018, 0.017),
            uv_box=(0.76, 0.87, 0.02, 0.23),
            u_segs=14,
            v_segs=10,
            front_planar_uv=True,
            outline_thick=0.0038,
        )

        # Two Cute Rounded Tan Lion Cub Ears Peeking in Front of Top-Side Mane Petals
        for sgn in (-1.0, 1.0):
            sb.add_uv_ellipsoid(
                center=(sgn * 0.138, -0.062, 0.715),
                radii=(0.044, 0.024, 0.044),
                uv_box=(0.76, 0.89, 0.26, 0.49),
                u_segs=12,
                v_segs=10,
                rot_euler=(0.0, sgn * math.radians(28.0), 0.0),
                outline_thick=0.0055,
            )

        # 5. Sculpted 12-Petal Golden-Yellow & Tangerine Sunflower Mane (Thousand Sunny Iconic Halo!)
        # Plush rear mane cushion collar uniting all 12 petals seamlessly behind the head!
        sb.add_uv_ellipsoid(
            center=(0.0, 0.035, 0.588),
            radii=(0.188, 0.135, 0.184),
            uv_box=(0.77, 0.98, 0.55, 0.95),
            u_segs=20,
            v_segs=14,
            outline_thick=0.0085,
        )

        def deform_sunflower_petal(n: Vector, p: Vector) -> Vector:
            # Plump Thousand Sunny teardrop sunflower petal: narrower at root (-Z local), lush rounded tip (+Z local)
            t = 0.5 * (n.z + 1.0)
            w_scale = 0.72 + 0.44 * math.sin(t * math.pi * 0.86)
            return Vector((p.x * w_scale, p.y * (0.75 + 0.25 * (1.0 - t)), p.z))

        mane_center = Vector((0.0, -0.012, 0.585))
        for i in range(12):
            # Offset by 15 deg so top & bottom have symmetric twin petals like the Thousand Sunny!
            ang = math.radians(15.0 + i * 30.0)
            is_gold = (i % 2) == 0
            uv_pet = (0.52, 0.73, 0.52, 0.98) if is_gold else (0.77, 0.98, 0.52, 0.98)

            # Root each petal deeply inside the head/mane collar so all 12 petals frame the face symmetrically!
            r_mid = 0.198
            px = mane_center.x + r_mid * math.cos(ang)
            pz = mane_center.z + r_mid * math.sin(ang)
            py = mane_center.y + 0.018 + (0.006 if not is_gold else 0.0)

            # Orient petal's +Z axis radially outward in X-Z plane with slight 6-deg backward cup flare!
            r_dir = Vector((math.cos(ang), 0.10, math.sin(ang))).normalized()
            q = Vector((0.0, 0.0, 1.0)).rotation_difference(r_dir)
            eul = q.to_euler("XYZ")

            sb.add_uv_ellipsoid(
                center=(px, py, pz),
                radii=(0.064, 0.038, 0.122),
                uv_box=uv_pet,
                u_segs=10,
                v_segs=8,
                rot_euler=(eul.x, eul.y, eul.z),
                deform_fn=deform_sunflower_petal,
                front_planar_uv=True,
                outline_thick=0.0068,
            )

        mesh_obj, thicks = sb.to_mesh_object(mat)
        shift = ground_and_center_mesh(mesh_obj)

        bone_defs = [
            ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.10)),
            ("Body", "Root", (0.0, 0.0, 0.17), (0.0, 0.0, 0.44)),
            ("Head", "Body", (0.0, -0.02, 0.44), (0.0, -0.01, 0.82)),
            ("LeftLimb", "Body", (0.095, -0.01, 0.388), (0.23, -0.065, 0.28)),
            ("RightLimb", "Body", (-0.095, -0.01, 0.388), (-0.23, -0.065, 0.28)),
            ("LeftLeg", "Body", (0.085, 0.0, 0.18), (0.085, -0.02, 0.01)),
            ("RightLeg", "Body", (-0.085, 0.0, 0.18), (-0.085, -0.02, 0.01)),
            ("Cape", "Body", (0.0, 0.11, 0.41), (0.0, 0.21, 0.13)),
        ]

        def weight_sunny(co: Vector) -> list[tuple[str, float]]:
            p = co - shift
            if p.z > 0.448:
                return [("Head", 1.0)]
            if p.z > 0.415 and p.y < 0.08:
                t = (p.z - 0.415) / 0.033
                return [("Head", t), ("Body", 1.0 - t)]
            # Flowing crimson-and-gold captain's cape behind torso
            if p.y > 0.095 and p.z < 0.41:
                t = min(1.0, (0.40 - p.z) / 0.16) * min(1.0, (p.y - 0.095) / 0.05)
                return [("Cape", t), ("Body", 1.0 - t)]
            if abs(p.x) > 0.125 and 0.23 < p.z < 0.41 and p.y < 0.06:
                bn = "LeftLimb" if p.x > 0.0 else "RightLimb"
                t = min(1.0, (abs(p.x) - 0.125) / 0.04)
                return [(bn, t), ("Body", 1.0 - t)]
            if p.z < 0.165:
                bn = "LeftLeg" if p.x >= 0.0 else "RightLeg"
                t = min(1.0, (0.165 - p.z) / 0.05)
                return [(bn, t), ("Body", 1.0 - t)]
            return [("Body", 1.0)]

        arm_obj = build_armature_and_skin("pet_sunny_spirit_Armature", mesh_obj, bone_defs, shift, weight_sunny)
        out_obj = build_skinned_inverted_hull_outline(mesh_obj, arm_obj, "SunnyOutline", omat, thicks, decimate_ratio=0.84)

        def pose_idle(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.020 * (0.5 - 0.5 * math.cos(t * math.tau * 2.0)))
            pb["Body"].rotation_euler = (0.03 * s, 0.04 * s, 0.03 * c)
            pb["Head"].rotation_euler = (-0.04 * s, -0.07 * s, 0.06 * c)
            pb["LeftLimb"].rotation_euler = (0.18 * s, 0.0, 0.10 * abs(s))
            pb["RightLimb"].rotation_euler = (-0.18 * s, 0.0, -0.10 * abs(s))
            pb["Cape"].rotation_euler = (0.10 * (0.5 + 0.5 * s), 0.0, 0.05 * c)

        def pose_run(pb, t: float):
            s = math.sin(t * math.tau)
            c = math.cos(t * math.tau)
            pb["Body"].location = (0.0, 0.0, 0.048 * abs(s))
            pb["Body"].rotation_euler = (-0.15 + 0.06 * c, 0.06 * s, 0.07 * s)
            pb["Head"].rotation_euler = (0.11 - 0.06 * c, -0.05 * s, -0.05 * s)
            pb["LeftLimb"].rotation_euler = (0.56 * s, 0.0, 0.12)
            pb["RightLimb"].rotation_euler = (-0.56 * s, 0.0, -0.12)
            pb["LeftLeg"].rotation_euler = (-0.50 * s, 0.0, 0.0)
            pb["RightLeg"].rotation_euler = (0.50 * s, 0.0, 0.0)
            pb["Cape"].rotation_euler = (0.34 + 0.12 * abs(s), 0.0, 0.08 * s)

        author_nla_clips(arm_obj, pose_idle, pose_run)
        return export_pet_glb(GLB_SUNNY, arm_obj, [mesh_obj, out_obj])

    # -----------------------------------------------------------------------
    # BUILD ALL 5 MYTHIC & LEGENDARY PET GLBS
    # -----------------------------------------------------------------------
    results = [
        build_pet_chopper(),
        build_pet_zeus(),
        build_pet_prometheus(),
        build_pet_ragnir(),
        build_pet_sunny(),
    ]

    # -----------------------------------------------------------------------
    # RENDER 5 CYCLES VERIFICATION PANELS DIRECTLY FROM EXPORTED GLBS
    # -----------------------------------------------------------------------
    if panel_dir is not None:
        panel_dir.mkdir(parents=True, exist_ok=True)
        panel_specs = [
            ("panel_1_chopper.png", GLB_CHOPPER, 640, 560, (0.16, 0.22, 0.34, 1.0)),
            ("panel_2_zeus.png", GLB_ZEUS, 640, 560, (0.14, 0.18, 0.32, 1.0)),
            ("panel_3_prometheus.png", GLB_PROMETHEUS, 640, 560, (0.19, 0.11, 0.16, 1.0)),
            ("panel_4_ragnir.png", GLB_RAGNIR, 860, 560, (0.12, 0.20, 0.24, 1.0)),
            ("panel_5_sunny.png", GLB_SUNNY, 860, 560, (0.20, 0.16, 0.26, 1.0)),
        ]

        for fname, glb_path, res_x, res_y, bg_col in panel_specs:
            bpy.ops.wm.read_factory_settings(use_empty=True)

            # Import #1: Hero Front-3/4 View (left-center)
            bpy.ops.import_scene.gltf(filepath=str(glb_path))
            imp1 = list(bpy.context.scene.objects)
            roots1 = [o for o in imp1 if o.parent is None]
            for r in roots1:
                r.rotation_mode = "XYZ"
                r.location = (-0.34, 0.0, 0.0)
                r.rotation_euler = Euler((0.0, 0.0, math.radians(14.0)), "XYZ")

            # Import #2: Rear/Side 3/4 Turnaround Twin (right, 0.78x scale) to prove ZERO floating parts 360 deg!
            before = set(bpy.context.scene.objects)
            bpy.ops.import_scene.gltf(filepath=str(glb_path))
            imp2 = [o for o in bpy.context.scene.objects if o not in before]
            roots2 = [o for o in imp2 if o.parent is None]
            for r in roots2:
                r.rotation_mode = "XYZ"
                r.location = (0.44, 0.18, 0.0)
                r.scale = (0.80, 0.80, 0.80)
                r.rotation_euler = Euler((0.0, 0.0, math.radians(-132.0)), "XYZ")

            # Upgrade `#181024` `*Outline` shells for Cycles FrontSide-equivalent rendering!
            for obj in bpy.data.objects:
                if obj.type == "MESH" and "outline" in obj.name.lower():
                    obj.visible_shadow = False
                    obj.visible_diffuse = False
                    obj.visible_glossy = False
                    obj.visible_transmission = False

            for m in bpy.data.materials:
                if "outline" not in m.name.lower() or not m.use_nodes:
                    continue
                nt = m.node_tree
                bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
                bcol = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.01, 0.006, 0.018, 1.0)
                nt.nodes.clear()
                out_n = nt.nodes.new("ShaderNodeOutputMaterial")
                geo_n = nt.nodes.new("ShaderNodeNewGeometry")
                em_n = nt.nodes.new("ShaderNodeEmission")
                em_n.inputs["Color"].default_value = bcol
                em_n.inputs["Strength"].default_value = 1.0
                tr_n = nt.nodes.new("ShaderNodeBsdfTransparent")
                mx_n = nt.nodes.new("ShaderNodeMixShader")
                nt.links.new(geo_n.outputs["Backfacing"], mx_n.inputs["Fac"])
                nt.links.new(em_n.outputs["Emission"], mx_n.inputs[1])
                nt.links.new(tr_n.outputs["BSDF"], mx_n.inputs[2])
                nt.links.new(mx_n.outputs["Shader"], out_n.inputs["Surface"])

            # Subtle studio pedestal floor disc
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.8, depth=0.03, location=(0.05, 0.1, -0.016))
            fl = bpy.context.active_object
            fm = bpy.data.materials.new("StudioFloor")
            fm.use_nodes = True
            fbsdf = fm.node_tree.nodes.get("Principled BSDF")
            fbsdf.inputs["Base Color"].default_value = (bg_col[0] * 0.55, bg_col[1] * 0.55, bg_col[2] * 0.62, 1.0)
            fbsdf.inputs["Roughness"].default_value = 0.65
            fl.data.materials.append(fm)

            scene = bpy.context.scene
            scene.render.engine = "CYCLES"
            scene.cycles.device = "CPU"
            scene.cycles.samples = 28
            scene.cycles.use_denoising = False
            scene.cycles.max_bounces = 3
            scene.render.resolution_x = res_x
            scene.render.resolution_y = res_y
            scene.render.image_settings.file_format = "PNG"
            scene.view_settings.view_transform = "Standard"

            world = bpy.data.worlds.new("PetStudioWorld")
            scene.world = world
            world.use_nodes = True
            bg_n = world.node_tree.nodes.get("Background")
            if bg_n:
                bg_n.inputs[0].default_value = bg_col
                bg_n.inputs[1].default_value = 1.22

            lights = [
                ("KeySun", (-0.42, -1.0, 0.75), 2.85, (1.0, 0.98, 0.94)),
                ("FillSun", (0.85, -0.85, 0.35), 1.45, (0.86, 0.92, 1.0)),
                ("RimSun", (0.10, 1.0, 0.58), 1.85, (1.0, 0.90, 0.96)),
            ]
            for lname, dvec, eng, lcol in lights:
                ld = bpy.data.lights.new(lname, type="SUN")
                ld.energy = eng
                ld.color = lcol
                lo = bpy.data.objects.new(lname, ld)
                lo.rotation_euler = (-Vector(dvec)).to_track_quat("-Z", "Y").to_euler()
                scene.collection.objects.link(lo)

            cam_d = bpy.data.cameras.new("PetCam")
            cam_d.lens = 50.0
            cam_o = bpy.data.objects.new("PetCam", cam_d)
            scene.collection.objects.link(cam_o)
            scene.camera = cam_o

            cam_pos = Vector((0.04, -2.42, 0.64))
            cam_tgt = Vector((0.04, 0.06, 0.45))
            cam_o.location = cam_pos
            cam_o.rotation_euler = (cam_tgt - cam_pos).to_track_quat("-Z", "Y").to_euler()

            out_png = panel_dir / fname
            scene.render.filepath = str(out_png)
            bpy.ops.render.render(write_still=True)
            print(f"[Cycles Panel] Rendered {out_png.name} ({res_x}x{res_y})", flush=True)

        # Save metadata summary JSON for contact-sheet labels
        import json
        (panel_dir / "metrics.json").write_text(json.dumps(results, indent=2))


# ---------------------------------------------------------------------------
# SANDBOXED 1600x1000 5-PANEL CONTACT SHEET STITCHER (System Python3 + PIL)
# ---------------------------------------------------------------------------
def stitch_contact_sheet_with_pil(panel_dir: Path, out_sheet: Path) -> None:
    import json
    from PIL import Image, ImageDraw, ImageFont

    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGB", (1600, 1000), (16, 14, 28))
    draw = ImageDraw.Draw(sheet)

    try:
        font_hdr = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
        font_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 10)
    except Exception:
        font_hdr = ImageFont.load_default()
        font_title = font_hdr
        font_sub = font_hdr

    # Header bar
    draw.rectangle([0, 0, 1600, 44], fill=(24, 18, 42))
    draw.line([(0, 44), (1600, 44)], fill=(250, 204, 21), width=2)
    draw.text(
        (20, 12),
        "PETS BATCH B — 5 MYTHIC & LEGENDARY TOEI ANIME COMPANIONS  |  BLENDER 4.2 CYCLES GLB VERIFICATION (FRONT + 3/4 TURNAROUND)",
        fill=(254, 240, 138),
        font=font_hdr,
    )

    metrics_map: dict[str, dict] = {}
    m_file = panel_dir / "metrics.json"
    if m_file.exists():
        for item in json.loads(m_file.read_text()):
            metrics_map[item["name"]] = item

    cards = [
        # Row 1: 3 Panels (y = 54..518, height = 464)
        (
            "panel_1_chopper.png",
            "pet_chopper_chibi.glb",
            "1. CHIBI DOCTOR TONY TONY CHOPPER",
            "Bright Blue Nose · Sky-Blue Helmet over Pink X-Hat · Striped Tank & Med Bag",
            (12, 54, 532, 518),
            (244, 114, 182),
        ),
        (
            "panel_2_zeus.png",
            "pet_zeus_cloud.glb",
            "2. EMPEROR THUNDERCLOUD PET ZEUS",
            "Voxel-Remeshed Cumulus · 6-Panel Striped Cap & Gold Visor · Lightning Charms",
            (540, 54, 1060, 518),
            (56, 189, 248),
        ),
        (
            "panel_3_prometheus.png",
            "pet_prometheus_sun.glb",
            "3. HEAVENLY MINI-SUN PET PROMETHEUS",
            "Toei Sun Core · Crazed Eyes & Sharp Fangs · 2-Layer S-Curved Flame Corona",
            (1068, 54, 1588, 518),
            (251, 146, 60),
        ),
        # Row 2: 2 Wide Panels (y = 526..990, height = 464)
        (
            "panel_4_ragnir.png",
            "pet_ragnir_squirrel.glb",
            "4. RATATOSKR — ELBAF YGGDRASIL THUNDER SQUIRREL",
            "Emerald Eyes · Horned Gold Viking Circlet · Cyan-Gold Rune Tail · Glowing Rune-Acorn",
            (12, 526, 794, 990),
            (52, 211, 153),
        ),
        (
            "panel_5_sunny.png",
            "pet_sunny_spirit.glb",
            "5. THOUSAND SUNNY GUARDIAN SPIRIT — LION-SUN MASCOT",
            "12-Petal Gold/Tangerine Sunflower Mane · Crimson-Gold Cape · Straw Hat Medallion",
            (806, 526, 1588, 990),
            (250, 204, 21),
        ),
    ]

    for p_name, glb_name, title, subtitle, (x0, y0, x1, y1), accent in cards:
        cw, ch = x1 - x0, y1 - y0
        img_h = ch - 52
        p_path = panel_dir / p_name
        if p_path.exists():
            im = Image.open(p_path).convert("RGB")
            # Contain-fit preserving 100% head-to-toe vertical height with seamless studio side-fill!
            bg_px = im.getpixel((4, 4))
            canvas_card = Image.new("RGB", (cw, img_h), bg_px)
            scale = min(cw / float(im.width), img_h / float(im.height))
            nw = max(1, int(round(im.width * scale)))
            nh = max(1, int(round(im.height * scale)))
            im_r = im.resize((nw, nh), Image.Resampling.LANCZOS)
            canvas_card.paste(im_r, ((cw - nw) // 2, (img_h - nh) // 2))
            sheet.paste(canvas_card, (x0, y0))

        # Footer label strip inside card
        fy0 = y0 + img_h
        draw.rectangle([x0, fy0, x1, y1], fill=(22, 18, 36))
        draw.line([(x0, fy0), (x1, fy0)], fill=accent, width=2)
        draw.text((x0 + 10, fy0 + 6), title, fill=accent, font=font_title)

        meta = metrics_map.get(glb_name)
        if meta:
            badge = f"{meta['tris']} tris · {meta['size_kb']} KB"
            bw = draw.textlength(badge, font=font_sub)
            draw.text((x1 - bw - 10, fy0 + 9), badge, fill=(196, 181, 253), font=font_sub)
        draw.text((x0 + 10, fy0 + 29), subtitle, fill=(226, 232, 240), font=font_sub)
        draw.rectangle([x0, y0, x1, y1], outline=accent, width=2)

    sheet.save(out_sheet, format="PNG", optimize=False)
    print(f"[Contact Sheet] Saved 1600x1000 -> {out_sheet}", flush=True)


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------
def parse_cli_arg(flag: str, default: Path) -> Path:
    for idx, a in enumerate(sys.argv):
        if a == flag and idx + 1 < len(sys.argv):
            return Path(sys.argv[idx + 1])
    return default


def main() -> None:
    tex_dir = parse_cli_arg("--tex-dir", DEFAULT_TEX_DIR)
    panel_dir = parse_cli_arg("--panel-dir", DEFAULT_PANEL_DIR)
    out_sheet = parse_cli_arg("--out-sheet", DEFAULT_CONTACT_SHEET)

    if "--generate-textures" in sys.argv:
        save_all_textures_with_pil(tex_dir)
        return

    if "--stitch-sheet" in sys.argv:
        stitch_contact_sheet_with_pil(panel_dir, out_sheet)
        return

    if "--build-all" in sys.argv:
        no_render = "--no-render" in sys.argv
        run_blender_pipeline(tex_dir, None if no_render else panel_dir)
        return

    # Default standalone execution (when run directly via `blender --background --python ...`)
    try:
        import bpy  # noqa: F401
        has_bpy = True
    except ImportError:
        has_bpy = False

    if has_bpy:
        run_blender_pipeline(tex_dir, panel_dir)
        try:
            stitch_contact_sheet_with_pil(panel_dir, out_sheet)
        except ImportError:
            print("[Info] Blender Python lacks PIL; run `python3 ... --stitch-sheet` to stitch contact sheet.")
    else:
        save_all_textures_with_pil(tex_dir)


if __name__ == "__main__":
    main()
