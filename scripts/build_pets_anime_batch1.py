#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Master Anime Blender 4.2 Mascot Sculptor (Pets Batch A)
==============================================================================
Sculpts, textures (1024x1024 Toei One Piece Anime UV atlases), rigs, animates
(`idle` + `run` NLA clips), outlines (`#181024` inverted-hull `*Outline` manga ink),
and exports 5 Canon One Piece Companion Pets:

1. `pet_karoo_duck.glb`     — Super Spot-Billed Duck Karoo (Alabasta)
2. `pet_kungfu_dugong.glb`  — Kung-Fu Dugong (Alabasta Martial Artist)
3. `pet_laboon_whale.glb`   — Chibi Island Whale Laboon (Twin Cape)
4. `pet_bepo_bear.glb`      — Bepo (Heart Pirates Kung-Fu Polar Bear)
5. `pet_denden_gold.glb`    — Golden Buster Call Den Den Mushi

Coordinate, Fit & Animation Convention:
  - `export_yup=True`
  - Faces `-Y` in Blender -> `+Z` in glTF / Three.js (`Left` = `+X`, `Right` = `-X`)
  - Feet / belly resting cleanly at `Z = 0.0` in Blender (`Y = 0.0` in Three.js), centered at `(0, 0)`
  - Seamless Voxel-Remeshed + Subdivision-Smoothed organic forms (`3,500 - 6,500` tris per pet)
  - NLA Tracks: `idle` and `run` for 60 FPS `loadPetCompanion3D` AnimationMixer playback

Execution Pipeline:
  1. Generate 1024x1024 PNG UV textures (system Python + PIL/NumPy):
       python3 scripts/build_pets_anime_batch1.py --generate-textures --work-dir /tmp/pets_batch1_work
  2. Build 5 GLBs + render Cycles verification panels (Blender 4.2 headless):
       /home/mhai/.local/opt/blender/blender --background --python scripts/build_pets_anime_batch1.py -- \
           --build-glbs --render-panels --work-dir /tmp/pets_batch1_work
  3. Stitch 1600x1000 5-panel contact sheet & audit GLBs (system Python + PIL):
       python3 scripts/build_pets_anime_batch1.py --stitch-sheet --verify-glbs \
           --work-dir /tmp/pets_batch1_work \
           --contact-sheet /path/to/pets_batch1_anime_preview.png
"""

from __future__ import annotations

import json
import math
import struct
import sys
from pathlib import Path
from typing import Callable

import numpy as np

try:
    from PIL import Image, ImageDraw, ImageFont

    HAS_PIL = True
except ImportError:
    Image = None  # type: ignore[assignment]
    ImageDraw = None  # type: ignore[assignment]
    ImageFont = None  # type: ignore[assignment]
    HAS_PIL = False

try:
    import bmesh  # type: ignore[import-not-found]
    import bpy  # type: ignore[import-not-found]
    from mathutils import Euler, Matrix, Vector  # type: ignore[import-not-found]
    from mathutils.bvhtree import BVHTree  # type: ignore[import-not-found]

    HAS_BPY = True
except ImportError:
    bmesh = None
    bpy = None
    Euler = None
    Matrix = None
    Vector = None
    BVHTree = None
    HAS_BPY = False


# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
PETS_DIR = PROJECT_ROOT / "public/models/pets"

KAROO_GLB = PETS_DIR / "pet_karoo_duck.glb"
DUGONG_GLB = PETS_DIR / "pet_kungfu_dugong.glb"
LABOON_GLB = PETS_DIR / "pet_laboon_whale.glb"
BEPO_GLB = PETS_DIR / "pet_bepo_bear.glb"
DENDEN_GLB = PETS_DIR / "pet_denden_gold.glb"

DEFAULT_CONTACT_SHEET = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/pets_batch1_anime_preview.png"
)
OUTLINE_HEX = "#181024"
TEX_SIZE = 1024

# Shared Two-Cap Azimuthal UV Constants
THETA_MAX_FRONT = 2.08  # ~119 deg around -Y (covers full front + 90 deg sides + overlap margin)
THETA_MAX_BACK = 1.58   # ~90.5 deg around +Y (covers rear hemisphere + overlap margin)
FRONT_BACK_SPLIT_DY = 0.24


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


def sdf_circle(px: np.ndarray, py: np.ndarray, cx: float, cy: float, r: float) -> np.ndarray:
    return np.sqrt((px - cx) ** 2 + (py - cy) ** 2) - r


def sdf_ellipse(
    px: np.ndarray,
    py: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
) -> np.ndarray:
    nx = (px - cx) / max(1e-5, rx)
    ny = (py - cy) / max(1e-5, ry)
    return (np.sqrt(nx * nx + ny * ny) - 1.0) * min(rx, ry)


def uv_grid(size: int = TEX_SIZE) -> tuple[np.ndarray, np.ndarray]:
    """
    Returns `(u, v)` grids of shape `(size, size)` matching PNG top-down rows:
      - `u`: 0.0 (left) -> 1.0 (right)
      - `v`: 1.0 (top row 0) -> 0.0 (bottom row size-1), matching Blender UV coordinates!
    """
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (cols + 0.5) / float(size)
    v = 1.0 - (rows + 0.5) / float(size)
    return u, v


def decode_azimuthal_disk(
    u: np.ndarray,
    v: np.ndarray,
    uc: float,
    vc: float,
    radius: float,
    is_front: bool,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Recovers 3D unit direction `(dx, dy, dz)` and inside-mask for a Two-Cap Azimuthal UV disk.
    """
    du = u - uc
    dv = v - vc
    r = np.sqrt(du * du + dv * dv)
    phi = np.arctan2(dv, du)
    if is_front:
        theta = np.clip(r / radius, 0.0, 1.0) * THETA_MAX_FRONT
        sin_t = np.sin(theta)
        dx = sin_t * np.cos(phi)
        dy = -np.cos(theta)
        dz = sin_t * np.sin(phi)
    else:
        theta = np.clip(r / radius, 0.0, 1.0) * THETA_MAX_BACK
        sin_t = np.sin(theta)
        dx = sin_t * np.cos(phi)
        dy = np.cos(theta)
        dz = sin_t * np.sin(phi)
    mask = (r <= radius * 1.08).astype(np.float32)
    return dx, dy, dz, mask


def paint_sparkling_anime_eye(
    canvas: np.ndarray,
    lx: np.ndarray,
    ly: np.ndarray,
    ex: float,
    ey: float,
    rx: float,
    ry: float,
    mask: np.ndarray,
    sclera_white: bool = True,
    iris_hex: str = "#1e293b",
    pupil_hex: str = "#090d16",
    ink_hex: str = "#140d1e",
    look_dx: float = 0.0,
    look_dy: float = 0.0,
    aa: float = 0.008,
) -> np.ndarray:
    """Paints an expressive Toei One Piece anime eye with bold ink rim & double white catchlights."""
    if sclera_white:
        d_outer = sdf_ellipse(lx, ly, ex, ey, rx * 1.12, ry * 1.12)
        d_white = sdf_ellipse(lx, ly, ex, ey, rx * 0.96, ry * 0.96)
        canvas = blend_layer(canvas, hex_rgb(ink_hex), (1.0 - smoothstep(-aa, aa, d_outer)) * mask)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa, aa, d_white)) * mask)
        # Subtle pale-blue upper eye sclera cel shadow
        upper_sh = smoothstep(ey + ry * 0.25, ey + ry * 0.85, ly) * (1.0 - smoothstep(-aa, aa, d_white))
        canvas = blend_layer(canvas, hex_rgb("#dbeafe"), upper_sh * 0.55 * mask)
        ir_x, ir_y = ex + look_dx, ey + look_dy
        d_iris = sdf_ellipse(lx, ly, ir_x, ir_y, rx * 0.62, ry * 0.66)
        d_pup = sdf_ellipse(lx, ly, ir_x, ir_y, rx * 0.40, ry * 0.44)
        canvas = blend_layer(canvas, hex_rgb(iris_hex), (1.0 - smoothstep(-aa, aa, d_iris)) * mask)
        canvas = blend_layer(canvas, hex_rgb(pupil_hex), (1.0 - smoothstep(-aa, aa, d_pup)) * mask)
        # Sparkling upper-left & lower-right white catchlights
        d_hl1 = sdf_circle(lx, ly, ir_x - rx * 0.20, ir_y + ry * 0.24, min(rx, ry) * 0.22)
        d_hl2 = sdf_circle(lx, ly, ir_x + rx * 0.18, ir_y - ry * 0.20, min(rx, ry) * 0.11)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa * 0.8, aa * 0.8, d_hl1)) * mask)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa * 0.8, aa * 0.8, d_hl2)) * mask)
    else:
        # Glossy shiny black anime mascot eye (Bepo / Kung-Fu Dugong)
        d_outer = sdf_ellipse(lx, ly, ex, ey, rx, ry)
        d_core = sdf_ellipse(lx, ly, ex, ey - ry * 0.12, rx * 0.72, ry * 0.65)
        canvas = blend_layer(canvas, hex_rgb(pupil_hex), (1.0 - smoothstep(-aa, aa, d_outer)) * mask)
        canvas = blend_layer(canvas, hex_rgb(iris_hex), (1.0 - smoothstep(-aa, aa, d_core)) * 0.42 * mask)
        d_hl1 = sdf_circle(lx, ly, ex - rx * 0.26, ey + ry * 0.28, min(rx, ry) * 0.34)
        d_hl2 = sdf_circle(lx, ly, ex + rx * 0.24, ey - ry * 0.24, min(rx, ry) * 0.16)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa * 0.8, aa * 0.8, d_hl1)) * mask)
        canvas = blend_layer(canvas, hex_rgb("#ffffff"), (1.0 - smoothstep(-aa * 0.8, aa * 0.8, d_hl2)) * mask)
    return canvas


# ---------------------------------------------------------------------------
# 1. TEXTURE GENERATORS (1024x1024 Toei One Piece Anime UV Atlases)
# ---------------------------------------------------------------------------
def generate_karoo_texture_array(size: int = TEX_SIZE) -> np.ndarray:
    """
    1024x1024 Toei Anime UV Atlas for Super Spot-Billed Duck Karoo (`pet_karoo_duck.glb`):
      - Q_TL: Head Front+Sides Azimuthal Disk (golden feathers, expressive wide round Oda eyes, rosy blush)
      - Q_TR: Golden-Yellow Cel-Shaded Body/Back/Wings/Tail Feathers
      - Q_BL: Light-Blue & Pink Polka-Dot Knitted Aviator Beanie Hat with Earflaps
      - Q_BR: Top = Orange Spot-Tipped Bill + Webbed Feet | Mid = Wooden Alabasta Barrel | Bot = Leather Strap
    """
    u, v = uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#facc15"), dtype=np.float32)

    def paint_feather_base(dx: np.ndarray, dy: np.ndarray, dz: np.ndarray) -> np.ndarray:
        col = np.zeros(dx.shape + (3,), dtype=np.float32) + np.array(hex_rgb("#facc15"), dtype=np.float32)
        top_hl = smoothstep(0.10, 0.72, dz) * smoothstep(0.35, -0.35, dy)
        col = blend_layer(col, hex_rgb("#fef08a"), top_hl * 0.72)
        belly_sh = smoothstep(-0.08, -0.68, dz)
        col = blend_layer(col, hex_rgb("#eab308"), belly_sh * 0.62)
        rim_sh = smoothstep(0.15, 0.85, dy)
        col = blend_layer(col, hex_rgb("#ca8a04"), rim_sh * 0.35)
        return col

    # Q_TL: Head Front+Sides (center=(0.25, 0.75), R=0.225)
    dx_f, dy_f, dz_f, m_tl = decode_azimuthal_disk(u, v, 0.25, 0.75, 0.225, is_front=True)
    head_f = paint_feather_base(dx_f, dy_f, dz_f)
    front_vis = smoothstep(0.05, -0.25, dy_f) * m_tl

    # Rosy Alabasta cheek blushes
    for sx in (-1.0, 1.0):
        d_blush = sdf_ellipse(dx_f, dz_f, sx * 0.56, -0.14, 0.14, 0.085)
        head_f = blend_layer(head_f, hex_rgb("#fb7185"), (1.0 - smoothstep(-0.04, 0.05, d_blush)) * 0.58 * front_vis)
        # Diagonal anime blush hash lines
        for off in (-0.035, 0.015):
            d_hash = sdf_segment(
                dx_f, dz_f,
                sx * 0.56 + off - 0.02, -0.17,
                sx * 0.56 + off + 0.02, -0.11,
            )
            head_f = blend_layer(head_f, hex_rgb("#e11d48"), (1.0 - smoothstep(0.004, 0.012, d_hash)) * 0.45 * front_vis)

    # Karoo's wide round expressive Oda eyes (white eyeballs + dark pupils + sparkling catchlights)
    for sx in (-1.0, 1.0):
        head_f = paint_sparkling_anime_eye(
            head_f,
            dx_f,
            dz_f,
            ex=sx * 0.36,
            ey=0.06,
            rx=0.165,
            ry=0.195,
            mask=front_vis,
            sclera_white=True,
            iris_hex="#1e293b",
            pupil_hex="#090d16",
            ink_hex="#1c1208",
            look_dx=-sx * 0.02,
            look_dy=0.01,
            aa=0.010,
        )
        # Expressive arched Oda brow above eye
        d_brow = sdf_segment(dx_f, dz_f, sx * 0.22, 0.29, sx * 0.48, 0.25)
        head_f = blend_layer(head_f, hex_rgb("#422006"), (1.0 - smoothstep(0.010, 0.020, d_brow)) * front_vis)

    canvas = blend_layer(canvas, head_f, m_tl)

    # Q_TR: Plump Golden-Yellow Feathered Body / Wings / Tail / Back of Head
    dx_b, dy_b, dz_b, m_tr = decode_azimuthal_disk(u, v, 0.75, 0.75, 0.225, is_front=False)
    body_col = paint_feather_base(dx_b, -dy_b, dz_b)
    # Soft scalloped anime feather-tuft contour arcs
    feather_scallop = 0.5 + 0.5 * np.sin(dx_b * 22.0 + np.cos(dz_b * 16.0) * 1.4)
    body_col = blend_layer(body_col, hex_rgb("#fef9c3"), feather_scallop * smoothstep(0.0, 0.65, dz_b) * 0.22)
    q_tr_box = ((u >= 0.50) & (v >= 0.50)).astype(np.float32)
    canvas = blend_layer(canvas, body_col, q_tr_box)

    # Q_BL: Light-Blue & Pink Polka-Dot Knitted Aviator Beanie Hat with Earflaps
    q_bl = ((u < 0.50) & (v < 0.50)).astype(np.float32)
    hu = (u - 0.25) / 0.23
    hv = (v - 0.25) / 0.23
    hr = np.sqrt(hu * hu + hv * hv)
    hphi = np.arctan2(hv, hu)

    hat_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#38bdf8"), dtype=np.float32)
    # Sky-blue knitted dome highlight toward crown (hr -> 0) and cel-shadow toward brim/earflaps (hr -> 1)
    hat_col = blend_layer(hat_col, hex_rgb("#7dd3fc"), (1.0 - smoothstep(0.05, 0.62, hr)) * 0.78)
    hat_col = blend_layer(hat_col, hex_rgb("#0284c7"), smoothstep(0.58, 0.98, hr) * 0.55)
    # Subtle knitted yarn rib texture
    knit_ribs = 0.5 + 0.5 * np.sin(hphi * 48.0)
    knit_rows = 0.5 + 0.5 * np.sin(hr * 56.0)
    hat_col = blend_layer(hat_col, hex_rgb("#e0f2fe"), knit_ribs * knit_rows * 0.14)

    # Iconic Pastel-Pink Polka-Dots distributed cleanly across crown, front, sides, back & earflaps!
    polka_centers = [
        (-0.18, 0.14, 0.100),
        (0.20, -0.14, 0.100),
        (-0.38, -0.28, 0.102),
        (0.38, -0.28, 0.102),
        (0.0, -0.48, 0.105),
        (-0.48, 0.16, 0.102),
        (0.48, 0.16, 0.102),
        (-0.18, 0.46, 0.102),
        (0.24, 0.42, 0.102),
        (-0.68, -0.34, 0.098),
        (0.68, -0.34, 0.098),
        (-0.78, 0.04, 0.100),
        (0.78, 0.04, 0.100),
        (-0.56, 0.54, 0.098),
        (0.56, 0.54, 0.098),
        (0.0, -0.78, 0.092),
        (0.0, 0.76, 0.095),
    ]
    for pcx, pcy, pr in polka_centers:
        d_dot = sdf_circle(hu, hv, pcx, pcy, pr)
        d_hl = sdf_circle(hu, hv, pcx - pr * 0.24, pcy + pr * 0.24, pr * 0.48)
        hat_col = blend_layer(hat_col, hex_rgb("#be185d"), (1.0 - smoothstep(-0.01, 0.015, d_dot - 0.012)) * 0.65)
        hat_col = blend_layer(hat_col, hex_rgb("#f472b6"), 1.0 - smoothstep(-0.012, 0.012, d_dot))
        hat_col = blend_layer(hat_col, hex_rgb("#fbcfe8"), (1.0 - smoothstep(-0.02, 0.02, d_hl)) * 0.65)

    # Ribbed light-blue knit brim edge band near outer rim (hr ~ 0.88..1.0)
    brim_band = smoothstep(0.84, 0.88, hr) * (1.0 - smoothstep(1.00, 1.04, hr))
    hat_col = blend_layer(hat_col, hex_rgb("#0369a1"), brim_band * (0.35 + 0.35 * knit_ribs))
    canvas = blend_layer(canvas, hat_col, q_bl)

    # Q_BR Sub-Region 1 (v in [0.33, 0.50]): Orange Spot-Tipped Bill & Webbed Feet
    q_bill = ((u >= 0.50) & (v >= 0.33) & (v < 0.50)).astype(np.float32)
    bill_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#ff851b"), dtype=np.float32)
    bu = (u - 0.65) / 0.13  # -1..+1 across bill width
    bv = (v - 0.415) / 0.075  # -1 (tip) .. +1 (root)
    bill_col = blend_layer(bill_col, hex_rgb("#fed7aa"), (1.0 - smoothstep(0.0, 0.85, np.abs(bu))) * 0.45)
    # Canon Spot-Billed dark charcoal patch strictly at the front tip of Karoo's orange bill!
    spot_region = ((u >= 0.50) & (u < 0.80)).astype(np.float32)
    d_spot = sdf_ellipse(bu, bv, 0.0, -0.66, 0.38, 0.23)
    bill_col = blend_layer(bill_col, hex_rgb("#1c1917"), (1.0 - smoothstep(-0.04, 0.05, d_spot)) * spot_region)
    bill_col = blend_layer(
        bill_col,
        hex_rgb("#57534e"),
        (1.0 - smoothstep(-0.03, 0.05, sdf_ellipse(bu, bv, -0.10, -0.62, 0.13, 0.07))) * 0.55 * spot_region,
    )
    # Two cute duck bill nostrils closer to root
    for sx in (-1.0, 1.0):
        d_nos = sdf_ellipse(bu, bv, sx * 0.24, 0.32, 0.075, 0.12)
        bill_col = blend_layer(bill_col, hex_rgb("#431407"), (1.0 - smoothstep(-0.03, 0.03, d_nos)) * spot_region)
    canvas = blend_layer(canvas, bill_col, q_bill)

    # Q_BR Sub-Region 2 (v in [0.16, 0.33]): Wooden Alabasta Water-Barrel Canteen
    q_barrel = ((u >= 0.50) & (v >= 0.16) & (v < 0.33)).astype(np.float32)
    ku = (u - 0.50) / 0.50  # 0..1 along barrel length
    kv = (v - 0.16) / 0.17  # 0..1 around barrel circumference
    wood_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#b45309"), dtype=np.float32)
    stave_wave = np.sin(kv * math.tau * 10.0)
    wood_col = blend_layer(wood_col, hex_rgb("#d97706"), smoothstep(0.0, 0.7, stave_wave) * 0.55)
    wood_col = blend_layer(wood_col, hex_rgb("#451a03"), (1.0 - smoothstep(0.0, 0.14, np.abs(stave_wave))) * 0.65)
    # Two dark iron + brass barrel hoops at ku=0.22 and ku=0.78
    for hpos in (0.22, 0.78):
        hoop = 1.0 - smoothstep(0.035, 0.045, np.abs(ku - hpos))
        wood_col = blend_layer(wood_col, hex_rgb("#292524"), hoop)
        rivet = (1.0 - smoothstep(0.012, 0.020, np.abs(ku - hpos))) * smoothstep(0.6, 0.9, np.cos(kv * math.tau * 8.0))
        wood_col = blend_layer(wood_col, hex_rgb("#fbbf24"), rivet)
    canvas = blend_layer(canvas, wood_col, q_barrel)

    # Q_BR Sub-Region 3 (v in [0.00, 0.16]): Brown Leather Chest Strap & Brass Buckle
    q_strap = ((u >= 0.50) & (v < 0.16)).astype(np.float32)
    su = (u - 0.50) / 0.50
    sv = v / 0.16
    strap_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#78350f"), dtype=np.float32)
    strap_col = blend_layer(strap_col, hex_rgb("#92400e"), (1.0 - smoothstep(0.0, 0.42, np.abs(sv - 0.5))) * 0.65)
    # Tan saddle stitching along strap edges
    stitch_edge = (1.0 - smoothstep(0.03, 0.06, np.abs(np.abs(sv - 0.5) - 0.34))) * (
        smoothstep(0.1, 0.3, np.sin(su * math.tau * 26.0))
    )
    strap_col = blend_layer(strap_col, hex_rgb("#fde68a"), stitch_edge * 0.75)
    # Brass chest buckle block at su > 0.84
    buckle_m = smoothstep(0.83, 0.85, su)
    strap_col = blend_layer(strap_col, hex_rgb("#facc15"), buckle_m)
    strap_col = blend_layer(strap_col, hex_rgb("#fef9c3"), buckle_m * smoothstep(0.45, 0.85, sv) * 0.6)
    canvas = blend_layer(canvas, strap_col, q_strap)

    return np.clip(canvas, 0.0, 1.0)


def generate_dugong_texture_array(size: int = TEX_SIZE) -> np.ndarray:
    """
    1024x1024 Toei Anime UV Atlas for Kung-Fu Dugong (`pet_kungfu_dugong.glb`):
      - Q_TL: Front+Sides Cylindrical `(alpha, z_norm)` Body & Face (sea-emerald skin, pale-cream belly,
              shiny round black anime eyes, determined brows, whiskered snout, rosy cheeks)
      - Q_TR: Back Cylindrical `(beta, z_norm)` Sea-Emerald Skin & Flippers
      - Q_BL: Segmented Dark-Brown Turtle-Like Shell Carapace (hexagonal tortoise scutes + rim)
      - Q_BR: Cute White Martial Headband (crisp white hachimaki cloth + cel folds)
    """
    u, v = uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#10b981"), dtype=np.float32)

    def paint_dugong_body(alpha: np.ndarray, zn: np.ndarray) -> np.ndarray:
        col = np.zeros(alpha.shape + (3,), dtype=np.float32) + np.array(hex_rgb("#10b981"), dtype=np.float32)
        # Top/front sea-emerald highlight & lower/side cel shadow
        col = blend_layer(col, hex_rgb("#34d399"), smoothstep(0.35, 0.92, zn) * (1.0 - smoothstep(0.4, 1.8, np.abs(alpha))) * 0.58)
        col = blend_layer(col, hex_rgb("#059669"), smoothstep(0.9, 2.4, np.abs(alpha)) * 0.52)
        col = blend_layer(col, hex_rgb("#047857"), (1.0 - smoothstep(0.0, 0.20, zn)) * 0.45)

        # Pale mint-cream chubby dugong belly patch
        d_belly = sdf_ellipse(alpha, zn, 0.0, 0.31, 0.68, 0.23)
        col = blend_layer(col, hex_rgb("#065f46"), (1.0 - smoothstep(-0.01, 0.02, d_belly - 0.015)) * 0.35)
        col = blend_layer(col, hex_rgb("#d1fae5"), 1.0 - smoothstep(-0.02, 0.025, d_belly))
        col = blend_layer(
            col,
            hex_rgb("#ecfdf5"),
            (1.0 - smoothstep(-0.03, 0.04, sdf_ellipse(alpha, zn, 0.0, 0.34, 0.48, 0.16))) * 0.75,
        )
        return col

    # Q_TL: Front+Sides `(alpha, zn)`
    q_tl = ((u < 0.50) & (v >= 0.50)).astype(np.float32)
    alpha_f = ((u - 0.25) / 0.22) * (0.68 * math.pi)
    zn_f = np.clip((v - 0.52) / 0.45, 0.0, 1.0)
    col_f = paint_dugong_body(alpha_f, zn_f)

    # Rosy martial cheeks
    for sx in (-1.0, 1.0):
        d_bl = sdf_ellipse(alpha_f, zn_f, sx * 0.72, 0.69, 0.17, 0.035)
        col_f = blend_layer(col_f, hex_rgb("#fb7185"), (1.0 - smoothstep(-0.01, 0.02, d_bl)) * 0.58)

    # Whiskered Snout Pad
    d_snout = sdf_ellipse(alpha_f, zn_f, 0.0, 0.685, 0.42, 0.068)
    col_f = blend_layer(col_f, hex_rgb("#064e3b"), (1.0 - smoothstep(-0.006, 0.008, d_snout - 0.008)) * 0.55)
    col_f = blend_layer(col_f, hex_rgb("#ecfdf5"), 1.0 - smoothstep(-0.008, 0.010, d_snout))
    # Cute dark dugong nose button + specular dot
    d_nose = sdf_ellipse(alpha_f, zn_f, 0.0, 0.715, 0.12, 0.024)
    col_f = blend_layer(col_f, hex_rgb("#0f172a"), 1.0 - smoothstep(-0.005, 0.006, d_nose))
    col_f = blend_layer(
        col_f,
        hex_rgb("#ffffff"),
        (1.0 - smoothstep(-0.004, 0.005, sdf_ellipse(alpha_f, zn_f, -0.035, 0.722, 0.035, 0.008))) * 0.85,
    )
    # Determined "ω" / martial mouth + philtrum
    d_phil = sdf_segment(alpha_f, zn_f, 0.0, 0.695, 0.0, 0.668)
    d_m1 = sdf_segment(alpha_f, zn_f, -0.17, 0.656, 0.0, 0.670)
    d_m2 = sdf_segment(alpha_f, zn_f, 0.0, 0.670, 0.17, 0.656)
    d_mouth = np.minimum(d_phil, np.minimum(d_m1, d_m2))
    col_f = blend_layer(col_f, hex_rgb("#064e3b"), 1.0 - smoothstep(0.005, 0.010, d_mouth))

    # Whisker follicle dots + 3 crisp anime whiskers per side!
    for sx in (-1.0, 1.0):
        for wy, w_tilt in ((0.700, 0.014), (0.682, 0.0), (0.664, -0.014)):
            d_dot = sdf_ellipse(alpha_f, zn_f, sx * 0.25, wy, 0.022, 0.005)
            col_f = blend_layer(col_f, hex_rgb("#064e3b"), 1.0 - smoothstep(-0.003, 0.004, d_dot))
            d_wh = sdf_segment(alpha_f, zn_f, sx * 0.32, wy, sx * 0.66, wy + w_tilt)
            col_f = blend_layer(col_f, hex_rgb("#064e3b"), 1.0 - smoothstep(0.004, 0.008, d_wh))

    # Round shiny black anime eyes + determined furrowed martial brows
    for sx in (-1.0, 1.0):
        # Scale zn locally by 4.2x so eye aspect ratio matches cylindrical metric!
        col_f = paint_sparkling_anime_eye(
            col_f,
            alpha_f,
            zn_f * 4.2,
            ex=sx * 0.44,
            ey=0.755 * 4.2,
            rx=0.145,
            ry=0.165,
            mask=q_tl,
            sclera_white=False,
            iris_hex="#1e293b",
            pupil_hex="#090d16",
            aa=0.012,
        )
        # Determined angled martial-arts brow
        d_br = sdf_segment(alpha_f, zn_f * 4.2, sx * 0.24, 0.785 * 4.2, sx * 0.60, 0.812 * 4.2)
        col_f = blend_layer(col_f, hex_rgb("#022c22"), 1.0 - smoothstep(0.018, 0.030, d_br))

    canvas = blend_layer(canvas, col_f, q_tl)

    # Q_TR: Back `(beta, zn)`
    q_tr = ((u >= 0.50) & (v >= 0.50)).astype(np.float32)
    beta_b = ((u - 0.75) / 0.22) * (0.48 * math.pi)
    alpha_b = np.where(beta_b >= 0.0, math.pi - beta_b, -math.pi - beta_b)
    zn_b = np.clip((v - 0.52) / 0.45, 0.0, 1.0)
    canvas = blend_layer(canvas, paint_dugong_body(alpha_b, zn_b), q_tr)

    # Q_BL: Segmented Dark-Brown Turtle-Like Shell Carapace
    q_bl = ((u < 0.50) & (v < 0.50)).astype(np.float32)
    su = (u - 0.25) / 0.22  # -1..+1 left-right across shell
    sv = (v - 0.25) / 0.22  # -1..+1 bottom-top along shell
    sr = np.sqrt(su * su * 1.12 + sv * sv * 0.92)

    shell_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#5c3a21"), dtype=np.float32)
    shell_col = blend_layer(shell_col, hex_rgb("#7c4a27"), (1.0 - smoothstep(0.05, 0.75, sr)) * 0.85)
    shell_col = blend_layer(shell_col, hex_rgb("#3b2110"), smoothstep(0.68, 0.98, sr) * 0.65)

    # Voronoi hexagonal tortoise scute plates (3 central vertebral + 6 lateral costal scutes!)
    scute_seeds = [
        (0.0, 0.46),
        (0.0, 0.0),
        (0.0, -0.46),
        (-0.46, 0.36),
        (0.46, 0.36),
        (-0.52, -0.02),
        (0.52, -0.02),
        (-0.44, -0.40),
        (0.44, -0.40),
    ]
    d1 = np.full((size, size), 1e9, dtype=np.float32)
    d2 = np.full((size, size), 1e9, dtype=np.float32)
    for scx, scy in scute_seeds:
        dist = np.sqrt((su - scx) ** 2 + ((sv - scy) * 0.92) ** 2)
        swap = dist < d1
        d2 = np.where(swap, d1, np.minimum(d2, dist))
        d1 = np.where(swap, dist, d1)
    scute_edge = d2 - d1  # 0 right along hexagonal scute boundaries!
    in_dome = 1.0 - smoothstep(0.76, 0.82, sr)
    shell_col = blend_layer(shell_col, hex_rgb("#9a5b2d"), (1.0 - smoothstep(0.0, 0.22, d1)) * in_dome * 0.55)
    # Crisp dark-brown recessed scute grooves + warm anime bevel edge
    bevel_hl = (1.0 - smoothstep(0.025, 0.055, np.abs(scute_edge - 0.045))) * in_dome
    groove = (1.0 - smoothstep(0.014, 0.030, scute_edge)) * in_dome
    shell_col = blend_layer(shell_col, hex_rgb("#a16207"), bevel_hl * 0.45)
    shell_col = blend_layer(shell_col, hex_rgb("#241207"), groove * 0.90)

    # Outer marginal carapace rim ring + radial marginal scute notches
    rim_ring = smoothstep(0.76, 0.80, sr)
    rim_groove = 1.0 - smoothstep(0.015, 0.032, np.abs(sr - 0.78))
    ang_s = np.arctan2(sv, su)
    marginal_notches = (1.0 - smoothstep(0.04, 0.09, np.abs(np.sin(ang_s * 7.0)))) * rim_ring
    shell_col = blend_layer(shell_col, hex_rgb("#78350f"), rim_ring * 0.65)
    shell_col = blend_layer(shell_col, hex_rgb("#241207"), np.maximum(rim_groove, marginal_notches) * 0.88)
    canvas = blend_layer(canvas, shell_col, q_bl)

    # Q_BR: Cute White Martial Headband (Hachimaki)
    q_br = ((u >= 0.50) & (v < 0.50)).astype(np.float32)
    hu = (u - 0.50) / 0.50
    hv = v / 0.50
    hb_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#f8fafc"), dtype=np.float32)
    fold_wave = 0.5 + 0.5 * np.sin(hv * math.pi * 3.0 + np.sin(hu * math.tau * 2.0) * 0.5)
    hb_col = blend_layer(hb_col, hex_rgb("#ffffff"), fold_wave * 0.65)
    hb_col = blend_layer(hb_col, hex_rgb("#cbd5e1"), (1.0 - fold_wave) * 0.45)
    # Neat cloth hem lines near top & bottom borders of headband
    hem = 1.0 - smoothstep(0.02, 0.05, np.minimum(np.abs(hv - 0.14), np.abs(hv - 0.86)))
    hb_col = blend_layer(hb_col, hex_rgb("#94a3b8"), hem * 0.55)
    canvas = blend_layer(canvas, hb_col, q_br)

    return np.clip(canvas, 0.0, 1.0)


def generate_laboon_texture_array(size: int = TEX_SIZE) -> np.ndarray:
    """
    1024x1024 Toei Anime UV Atlas for Chibi Island Whale Laboon (`pet_laboon_whale.glb`):
      - Large High-Res Front+Sides Azimuthal Disk (`uc=0.35, vc=0.56, R=0.33`):
          * Deep-ocean-blue upper body + smooth light-sky-blue striated belly
          * Luffy's iconic hand-painted white-and-yellow Straw Hat Jolly Roger emblem proudly across forehead
          * Subtle Reverse Mountain impact scar marks
          * Cheerful anime eyes on the sides + rosy blush
          * Wide happy Oda grin across snout
      - Back/Fluke Azimuthal Disk (`uc=0.83, vc=0.76, R=0.155`):
          * Seamless matching deep-ocean-blue / sky-blue belly boundary for peduncle & fluke tail
    """
    u, v = uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#163a63"), dtype=np.float32)

    def paint_whale_skin(dx: np.ndarray, dy: np.ndarray, dz: np.ndarray) -> np.ndarray:
        col = np.zeros(dx.shape + (3,), dtype=np.float32) + np.array(hex_rgb("#163a63"), dtype=np.float32)
        # Deep ocean crown light & rich navy side depth
        col = blend_layer(col, hex_rgb("#215387"), smoothstep(0.15, 0.85, dz) * 0.68)
        col = blend_layer(col, hex_rgb("#0d2542"), smoothstep(-0.05, 0.65, np.abs(dx)) * (1.0 - smoothstep(0.1, 0.7, dz)) * 0.45)

        # Smooth light-sky-blue belly with gentle wave transition line & subtle ventral whale grooves
        belly_line = -0.20 + 0.06 * dy + 0.03 * np.cos(dx * 5.0)
        belly_mask = 1.0 - smoothstep(belly_line - 0.03, belly_line + 0.03, dz)
        col = blend_layer(col, hex_rgb("#0c223d"), (1.0 - smoothstep(0.01, 0.035, np.abs(dz - belly_line))) * 0.45)
        col = blend_layer(col, hex_rgb("#bae6fd"), belly_mask)
        col = blend_layer(col, hex_rgb("#e0f2fe"), belly_mask * smoothstep(-0.35, -0.88, dz) * 0.62)
        # Striated whale belly grooves
        grooves = (1.0 - smoothstep(0.015, 0.04, np.abs(np.sin(dx * 16.0)))) * belly_mask * smoothstep(-0.22, -0.45, dz)
        col = blend_layer(col, hex_rgb("#60a5fa"), grooves * 0.42)
        return col

    # 1. Giant Front+Sides Disk (center=(0.35, 0.56), R=0.33)
    dx_f, dy_f, dz_f, m_front = decode_azimuthal_disk(u, v, 0.35, 0.56, 0.33, is_front=True)
    col_f = paint_whale_skin(dx_f, dy_f, dz_f)
    front_semi = smoothstep(0.12, -0.20, dy_f) * m_front

    # Subtle Reverse Mountain crisscrossing scars on upper forehead & crown
    scars = [
        (-0.46, 0.56, -0.30, 0.68),
        (-0.43, 0.67, -0.32, 0.55),
        (0.32, 0.60, 0.48, 0.72),
        (0.36, 0.71, 0.45, 0.58),
        (-0.14, 0.76, 0.08, 0.82),
    ]
    forehead_vis = smoothstep(-0.15, -0.55, dy_f) * m_front
    for x1, z1, x2, z2 in scars:
        d_sc = sdf_segment(dx_f, dz_f, x1, z1, x2, z2)
        col_f = blend_layer(col_f, hex_rgb("#0b1f38"), (1.0 - smoothstep(0.006, 0.014, d_sc)) * 0.55 * forehead_vis)
        col_f = blend_layer(col_f, hex_rgb("#7dd3fc"), (1.0 - smoothstep(0.003, 0.008, d_sc)) * 0.48 * forehead_vis)

    # --- LUFFY'S ICONIC HAND-PAINTED STRAW HAT JOLLY ROGER ACROSS LABOON'S ROUNDED FOREHEAD ---
    # Local tangent coordinates `(jx, jz)` centered on Laboon's front-upper forehead `(0, -0.88, +0.46)`
    # with subtle hand-painted wobble (`wob`) so it looks authentically hand-painted by Luffy!
    jx_raw = dx_f / 0.32
    jz_raw = (dz_f - 0.45) / 0.30
    wob_x = 0.022 * np.sin(jz_raw * 9.0 + 0.6)
    wob_z = 0.022 * np.cos(jx_raw * 8.5 - 0.4)
    jx = jx_raw + wob_x
    jz = jz_raw + wob_z
    jr_vis = smoothstep(-0.35, -0.65, dy_f) * (1.0 - smoothstep(1.15, 1.35, np.sqrt(jx_raw**2 + jz_raw**2))) * m_front
    paint_white = hex_rgb("#f8fafc")
    paint_ink = hex_rgb("#0b192c")

    # A. White Hand-Painted Crossbones (`X` + 8 bone end-knobs)
    d_cb1 = sdf_segment(jx, jz, -0.74, -0.58, 0.74, 0.56)
    d_cb2 = sdf_segment(jx, jz, -0.74, 0.56, 0.74, -0.58)
    d_bones = np.minimum(d_cb1, d_cb2) - 0.068
    for bx, bz, nx_off, nz_off in (
        (-0.76, -0.60, -0.05, 0.06),
        (0.76, 0.58, -0.05, 0.06),
        (-0.76, 0.58, 0.05, 0.06),
        (0.76, -0.60, 0.05, 0.06),
    ):
        k1 = sdf_circle(jx, jz, bx + nx_off, bz + nz_off, 0.088)
        k2 = sdf_circle(jx, jz, bx - nx_off, bz - nz_off, 0.088)
        d_bones = np.minimum(d_bones, np.minimum(k1, k2))

    # Cute tiny hand-painted Luffy white paint drips under crossbones!
    d_drip1 = sdf_segment(jx_raw, jz_raw, -0.44, -0.42, -0.44, -0.60) - 0.020
    d_drip2 = sdf_segment(jx_raw, jz_raw, 0.36, -0.36, 0.36, -0.52) - 0.018
    d_bones_all = np.minimum(d_bones, np.minimum(d_drip1, d_drip2))
    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(-0.01, 0.02, d_bones_all - 0.025)) * 0.75 * jr_vis)
    col_f = blend_layer(col_f, paint_white, (1.0 - smoothstep(-0.015, 0.018, d_bones_all)) * 0.96 * jr_vis)

    # B. White Hand-Painted Skull & Toothy Jaw
    d_skull = sdf_ellipse(jx, jz, 0.0, 0.02, 0.44, 0.40)
    d_jaw = sdf_ellipse(jx, jz, 0.0, -0.34, 0.28, 0.22)
    d_head_union = np.minimum(d_skull, d_jaw)
    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(-0.012, 0.02, d_head_union - 0.030)) * 0.88 * jr_vis)
    col_f = blend_layer(col_f, paint_white, (1.0 - smoothstep(-0.015, 0.018, d_head_union)) * 0.97 * jr_vis)

    # Skull dark eye sockets, nose, & Luffy's grid teeth lines
    for sx in (-1.0, 1.0):
        d_eye_s = sdf_circle(jx, jz, sx * 0.16, -0.02, 0.105)
        col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(-0.012, 0.015, d_eye_s)) * jr_vis)
    d_snose = sdf_circle(jx, jz, 0.0, -0.16, 0.045)
    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(-0.010, 0.014, d_snose)) * jr_vis)

    in_jaw = (1.0 - smoothstep(-0.01, 0.01, d_jaw)) * smoothstep(-0.50, -0.44, jz) * (1.0 - smoothstep(-0.22, -0.18, jz))
    d_grin_bar = sdf_segment(jx, jz, -0.25, -0.34, 0.25, -0.34)
    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(0.014, 0.024, d_grin_bar)) * in_jaw * jr_vis)
    for tx in (-0.14, 0.0, 0.14):
        d_tline = sdf_segment(jx, jz, tx, -0.22, tx, -0.48)
        col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(0.014, 0.024, d_tline)) * in_jaw * jr_vis)

    # C. Yellow Straw Hat Dome (`#facc15`), Red Ribbon (`#ef4444`), and Wide Yellow Brim!
    d_dome_raw = sdf_ellipse(jx, jz, 0.0, 0.18, 0.45, 0.34)
    in_hat_dome = (1.0 - smoothstep(-0.015, 0.015, d_dome_raw)) * smoothstep(0.14, 0.17, jz)
    hat_dome_ink = (1.0 - smoothstep(-0.015, 0.018, d_dome_raw - 0.032)) * smoothstep(0.12, 0.15, jz)
    col_f = blend_layer(col_f, paint_ink, hat_dome_ink * 0.90 * jr_vis)
    col_f = blend_layer(col_f, hex_rgb("#facc15"), in_hat_dome * 0.97 * jr_vis)
    col_f = blend_layer(col_f, hex_rgb("#fef08a"), in_hat_dome * smoothstep(0.32, 0.48, jz) * 0.55 * jr_vis)

    # Crimson Straw Hat Ribbon across base of dome
    in_ribbon = in_hat_dome * (1.0 - smoothstep(0.25, 0.28, jz))
    col_f = blend_layer(col_f, hex_rgb("#ef4444"), in_ribbon * 0.96 * jr_vis)
    col_f = blend_layer(col_f, paint_ink, in_hat_dome * (1.0 - smoothstep(0.012, 0.022, np.abs(jz - 0.265))) * jr_vis)

    # Wide curved yellow Straw Hat Brim across forehead
    brim_z = 0.16 - 0.04 * (jx * jx)
    d_brim = np.where(np.abs(jx) <= 0.72, np.abs(jz - brim_z), np.sqrt((np.abs(jx) - 0.72) ** 2 + (jz - brim_z) ** 2))
    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(0.052, 0.068, d_brim)) * 0.92 * jr_vis)
    col_f = blend_layer(col_f, hex_rgb("#facc15"), (1.0 - smoothstep(0.028, 0.042, d_brim)) * 0.98 * jr_vis)

    # --- WIDE HAPPY ODA GRIN ACROSS LABOON'S FRONT SNOUT ---
    smile_z = -0.14 + 0.30 * (dx_f * dx_f)
    in_smile_x = 1.0 - smoothstep(0.50, 0.56, np.abs(dx_f))
    smile_half_h = 0.052 * (1.0 - (dx_f / 0.58) ** 2)
    d_smile = np.abs(dz_f - smile_z) - np.maximum(0.0, smile_half_h)
    snout_vis = smoothstep(-0.20, -0.52, dy_f) * in_smile_x * m_front

    col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(-0.006, 0.012, d_smile - 0.014)) * snout_vis)
    col_f = blend_layer(col_f, hex_rgb("#ffffff"), (1.0 - smoothstep(-0.006, 0.008, d_smile)) * snout_vis)
    # Oda vertical tooth lines inside grin
    tooth_grid = 1.0 - smoothstep(0.006, 0.014, np.abs(np.sin(dx_f * 24.0)))
    col_f = blend_layer(col_f, hex_rgb("#334155"), tooth_grid * (1.0 - smoothstep(-0.005, 0.005, d_smile)) * 0.65 * snout_vis)
    # Happy cheek dimple arcs at smile corners
    for sx in (-1.0, 1.0):
        d_dimp = sdf_segment(dx_f, dz_f, sx * 0.52, -0.02, sx * 0.57, -0.09)
        col_f = blend_layer(col_f, paint_ink, (1.0 - smoothstep(0.006, 0.012, d_dimp)) * front_semi)

    # --- CHEERFUL ANIME EYES ON THE SIDES + ROSY BLUSH ---
    for sx in (-1.0, 1.0):
        ex_c, ez_c = sx * 0.65, 0.03
        d_blush = sdf_ellipse(dx_f, dz_f, sx * 0.68, -0.09, 0.095, 0.052)
        col_f = blend_layer(col_f, hex_rgb("#fb7185"), (1.0 - smoothstep(-0.015, 0.025, d_blush)) * 0.58 * front_semi)

        col_f = paint_sparkling_anime_eye(
            col_f,
            dx_f,
            dz_f,
            ex=ex_c,
            ey=ez_c,
            rx=0.098,
            ry=0.115,
            mask=front_semi,
            sclera_white=True,
            iris_hex="#1e3a8a",
            pupil_hex="#090d16",
            ink_hex="#091526",
            look_dx=-sx * 0.018,
            look_dy=0.010,
            aa=0.008,
        )
        # Cheerful brow above eye
        d_eb = sdf_segment(dx_f, dz_f, sx * 0.57, 0.165, sx * 0.72, 0.145)
        col_f = blend_layer(col_f, hex_rgb("#091526"), (1.0 - smoothstep(0.008, 0.015, d_eb)) * front_semi)

    canvas = blend_layer(canvas, col_f, m_front)

    # 2. Back/Fluke Azimuthal Disk (center=(0.83, 0.76), R=0.155)
    dx_b, dy_b, dz_b, m_back = decode_azimuthal_disk(u, v, 0.83, 0.76, 0.155, is_front=False)
    col_b = paint_whale_skin(dx_b, dy_b, dz_b)
    canvas = blend_layer(canvas, col_b, m_back)

    return np.clip(canvas, 0.0, 1.0)


def generate_bepo_texture_array(size: int = TEX_SIZE) -> np.ndarray:
    """
    1024x1024 Toei Anime UV Atlas for Bepo (`pet_bepo_bear.glb` — Heart Pirates Kung-Fu Polar Bear):
      - Q_TL: Polar Bear Head+Ears Front+Sides Azimuthal Disk (creamy-white fur, pink inner ears,
              shiny black anime eyes, rosy cheeks, muzzle & cute bear mouth)
      - Q_TR: Polar Bear Back of Head + Fluffy Bear Paws (creamy-white fur + paw pad accents)
      - Q_BL: Heart Pirates Bright-Orange Boiler Jumpsuit Front+Sides `(alpha, zn)`
              (black collar, center-front black zipper + silver tab, Heart Pirates smiling logo on chest!)
      - Q_BR: Boiler Jumpsuit Back `(beta, zn)` (large Heart Pirates back emblem + dark boots strip)
    """
    u, v = uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#fffdf7"), dtype=np.float32)

    def paint_polar_fur(dx: np.ndarray, dy: np.ndarray, dz: np.ndarray) -> np.ndarray:
        col = np.zeros(dx.shape + (3,), dtype=np.float32) + np.array(hex_rgb("#f8fafc"), dtype=np.float32)
        col = blend_layer(col, hex_rgb("#fffdf9"), smoothstep(-0.2, 0.75, dz) * smoothstep(0.3, -0.4, dy) * 0.85)
        col = blend_layer(col, hex_rgb("#e2e8f0"), smoothstep(-0.15, -0.78, dz) * 0.55)
        col = blend_layer(col, hex_rgb("#cbd5e1"), smoothstep(0.20, 0.88, dy) * 0.35)
        return col

    def paint_heart_pirates_logo(
        base: np.ndarray,
        lx: np.ndarray,
        ly: np.ndarray,
        cx: float,
        cy: float,
        rad: float,
        mask: np.ndarray,
        aa: float = 0.008,
    ) -> np.ndarray:
        """Vector SDF painter for Trafalgar Law's iconic Heart Pirates smiling virus Jolly Roger!"""
        px = (lx - cx) / rad
        py = (ly - cy) / rad
        pr = np.sqrt(px * px + py * py)
        pang = np.arctan2(py, px)

        # 8 radiating barred spokes around the outer ring
        d_spokes = np.full_like(pr, 10.0)
        for k in range(8):
            ang = k * (math.pi / 4.0)
            ca, sa = math.cos(ang), math.sin(ang)
            # Radial bar from r=0.72 to r=1.02
            d_rad = sdf_segment(px, py, ca * 0.70, sa * 0.70, ca * 1.02, sa * 1.02) - 0.075
            # Tangential T-cap bar at r=1.02
            tx, ty = -sa * 0.16, ca * 0.16
            d_cap = sdf_segment(px, py, ca * 1.02 - tx, sa * 1.02 - ty, ca * 1.02 + tx, sa * 1.02 + ty) - 0.068
            d_spokes = np.minimum(d_spokes, np.minimum(d_rad, d_cap))

        d_outer_ring = pr - 0.80
        d_yellow_face = pr - 0.66
        logo_union = np.minimum(d_spokes, d_outer_ring)

        ink = hex_rgb("#18181b")
        gold = hex_rgb("#facc15")
        base = blend_layer(base, ink, (1.0 - smoothstep(-aa, aa, logo_union)) * mask)
        base = blend_layer(base, gold, (1.0 - smoothstep(-aa, aa, d_yellow_face)) * mask)

        # Iconic Heart Pirates arched/crescent eyes
        for sx in (-1.0, 1.0):
            d_le = sdf_ellipse(px, py, sx * 0.25, 0.20, 0.13, 0.15)
            base = blend_layer(base, ink, (1.0 - smoothstep(-aa, aa, d_le)) * mask)

        # Wide grinning segmented smile across lower half of smiley circle
        in_face = 1.0 - smoothstep(-aa, aa, pr - 0.56)
        smile_top = -0.04 + 0.14 * (px * px)
        smile_bot = -0.38 + 0.24 * (px * px)
        in_grin = in_face * (1.0 - smoothstep(-aa, aa, py - smile_top)) * smoothstep(smile_bot - aa, smile_bot + aa, py) * (
            1.0 - smoothstep(0.48, 0.52, np.abs(px))
        )
        # Black grin outline + gold/ivory tooth cells + vertical black tooth dividers
        d_top_arc = np.abs(py - smile_top) - 0.045
        d_bot_arc = np.abs(py - smile_bot) - 0.045
        grin_border = np.minimum(d_top_arc, d_bot_arc)
        base = blend_layer(base, hex_rgb("#fef08a"), in_grin * mask)
        base = blend_layer(
            base,
            ink,
            (1.0 - smoothstep(-aa, aa, grin_border)) * (1.0 - smoothstep(0.49, 0.53, np.abs(px))) * in_face * mask,
        )
        for tx in (-0.34, -0.17, 0.0, 0.17, 0.34):
            d_vt = np.abs(px - tx) - 0.032
            base = blend_layer(base, ink, (1.0 - smoothstep(-aa, aa, d_vt)) * in_grin * mask)
        return base

    # Q_TL: Fluffy Polar Bear Head+Ears Front+Sides Azimuthal Disk
    dx_f, dy_f, dz_f, m_tl = decode_azimuthal_disk(u, v, 0.25, 0.75, 0.225, is_front=True)
    head_f = paint_polar_fur(dx_f, dy_f, dz_f)
    front_vis = smoothstep(0.10, -0.22, dy_f) * m_tl

    # Pink inner-ear hollows on Bepo's round bear ears
    for sx in (-1.0, 1.0):
        d_ear_in = sdf_circle(dx_f, dz_f, sx * 0.64, 0.65, 0.115)
        head_f = blend_layer(head_f, hex_rgb("#fda4af"), (1.0 - smoothstep(-0.02, 0.03, d_ear_in)) * 0.78 * front_vis)

    # Rosy pink cheek blushes
    for sx in (-1.0, 1.0):
        d_bl = sdf_ellipse(dx_f, dz_f, sx * 0.49, -0.09, 0.125, 0.068)
        head_f = blend_layer(head_f, hex_rgb("#fb7185"), (1.0 - smoothstep(-0.02, 0.03, d_bl)) * 0.64 * front_vis)

    # Soft snout shadow + cute Bepo philtrum & "ω" bear smile (3D black nose sits at dz ~ -0.04)
    d_muzzle = sdf_ellipse(dx_f, dz_f, 0.0, -0.15, 0.24, 0.17)
    head_f = blend_layer(head_f, hex_rgb("#eef2f6"), (1.0 - smoothstep(-0.02, 0.04, d_muzzle)) * 0.65 * front_vis)
    d_phil = sdf_segment(dx_f, dz_f, 0.0, -0.08, 0.0, -0.20)
    d_m1 = sdf_segment(dx_f, dz_f, -0.11, -0.23, -0.04, -0.19)
    d_m2 = sdf_segment(dx_f, dz_f, -0.04, -0.19, 0.0, -0.21)
    d_m3 = sdf_segment(dx_f, dz_f, 0.0, -0.21, 0.04, -0.19)
    d_m4 = sdf_segment(dx_f, dz_f, 0.04, -0.19, 0.11, -0.23)
    d_bmouth = np.minimum(d_phil, np.minimum(np.minimum(d_m1, d_m2), np.minimum(d_m3, d_m4)))
    head_f = blend_layer(head_f, hex_rgb("#18181b"), (1.0 - smoothstep(0.008, 0.015, d_bmouth)) * front_vis)

    # Shiny round black anime eyes + expressive cute Bepo eyebrows!
    for sx in (-1.0, 1.0):
        head_f = paint_sparkling_anime_eye(
            head_f,
            dx_f,
            dz_f,
            ex=sx * 0.30,
            ey=0.06,
            rx=0.092,
            ry=0.105,
            mask=front_vis,
            sclera_white=False,
            iris_hex="#1e293b",
            pupil_hex="#090d16",
            aa=0.009,
        )
        # Cute slightly furrowed/earnest Bepo brow
        d_br = sdf_segment(dx_f, dz_f, sx * 0.20, 0.21, sx * 0.40, 0.24)
        head_f = blend_layer(head_f, hex_rgb("#1e293b"), (1.0 - smoothstep(0.012, 0.020, d_br)) * front_vis)

    canvas = blend_layer(canvas, head_f, m_tl)

    # Q_TR: Back of Polar Bear Head + Creamy-White Kung-Fu Paws & Black Nose swatch
    dx_b, dy_b, dz_b, _ = decode_azimuthal_disk(u, v, 0.75, 0.75, 0.225, is_front=False)
    q_tr = ((u >= 0.50) & (v >= 0.50)).astype(np.float32)
    fur_b = paint_polar_fur(dx_b, dy_b, dz_b)
    # Dedicated dark glossy swatch at top-right corner (u > 0.90, v > 0.90) for Bepo's 3D Black Bear Nose!
    nose_swatch = ((u >= 0.90) & (v >= 0.90)).astype(np.float32)
    fur_b = blend_layer(fur_b, hex_rgb("#0f172a"), nose_swatch)
    d_nhl = sdf_circle(u, v, 0.94, 0.96, 0.015)
    fur_b = blend_layer(fur_b, hex_rgb("#ffffff"), (1.0 - smoothstep(-0.004, 0.006, d_nhl)) * nose_swatch * 0.85)
    canvas = blend_layer(canvas, fur_b, q_tr)

    # Helper for Bepo's Bright-Orange Heart Pirates Boiler Jumpsuit
    def paint_jumpsuit(alpha: np.ndarray, zn: np.ndarray) -> np.ndarray:
        col = np.zeros(alpha.shape + (3,), dtype=np.float32) + np.array(hex_rgb("#f97316"), dtype=np.float32)
        col = blend_layer(col, hex_rgb("#fb923c"), smoothstep(0.30, 0.90, zn) * (1.0 - smoothstep(0.3, 1.7, np.abs(alpha))) * 0.65)
        col = blend_layer(col, hex_rgb("#c2410c"), smoothstep(0.9, 2.3, np.abs(alpha)) * 0.50)
        # Garment waist seam & cel fold accents
        waist_seam = 1.0 - smoothstep(0.008, 0.018, np.abs(zn - 0.42))
        col = blend_layer(col, hex_rgb("#9a3412"), waist_seam * 0.55)
        # Black stand-up boiler suit collar at zn > 0.88
        collar_m = smoothstep(0.87, 0.89, zn)
        col = blend_layer(col, hex_rgb("#18181b"), collar_m)
        col = blend_layer(col, hex_rgb("#3f3f46"), collar_m * smoothstep(0.94, 0.99, zn) * 0.45)
        # Dark Heart Pirates boots at zn < 0.19
        boot_m = 1.0 - smoothstep(0.18, 0.20, zn)
        col = blend_layer(col, hex_rgb("#27272a"), boot_m)
        col = blend_layer(col, hex_rgb("#52525b"), boot_m * (1.0 - smoothstep(0.0, 0.45, np.abs(alpha))) * 0.35)
        return col

    # Q_BL: Jumpsuit Front+Sides `(alpha, zn)`
    q_bl = ((u < 0.50) & (v < 0.50)).astype(np.float32)
    alpha_jf = ((u - 0.25) / 0.22) * (0.68 * math.pi)
    zn_jf = np.clip((v - 0.02) / 0.45, 0.0, 1.0)
    suit_f = paint_jumpsuit(alpha_jf, zn_jf)

    # Center-front vertical black zipper track + metallic silver zipper pull tab!
    in_zip_z = smoothstep(0.36, 0.38, zn_jf) * (1.0 - smoothstep(0.88, 0.90, zn_jf))
    zip_track = (1.0 - smoothstep(0.035, 0.055, np.abs(alpha_jf))) * in_zip_z
    suit_f = blend_layer(suit_f, hex_rgb("#18181b"), zip_track)
    zip_teeth = (1.0 - smoothstep(0.012, 0.024, np.abs(alpha_jf))) * (0.5 + 0.5 * np.sin(zn_jf * 150.0)) * in_zip_z
    suit_f = blend_layer(suit_f, hex_rgb("#94a3b8"), zip_teeth * 0.65)
    # Silver zipper pull at zn = 0.80
    d_pull = sdf_ellipse(alpha_jf, zn_jf * 3.8, 0.0, 0.79 * 3.8, 0.065, 0.095)
    suit_f = blend_layer(suit_f, hex_rgb("#e2e8f0"), 1.0 - smoothstep(-0.01, 0.015, d_pull))

    # HEART PIRATES SMILING LOGO PAINTED ON BEPO'S LEFT CHEST (`+X` -> `alpha > 0`)!
    suit_f = paint_heart_pirates_logo(
        suit_f,
        alpha_jf,
        zn_jf * 3.6,
        cx=0.44,
        cy=0.67 * 3.6,
        rad=0.28,
        mask=q_bl,
        aa=0.016,
    )
    canvas = blend_layer(canvas, suit_f, q_bl)

    # Q_BR: Jumpsuit Back `(beta, zn)` + Bold Back Heart Pirates Emblem!
    q_br = ((u >= 0.50) & (v < 0.50)).astype(np.float32)
    beta_jb = ((u - 0.75) / 0.22) * (0.48 * math.pi)
    alpha_jb = np.where(beta_jb >= 0.0, math.pi - beta_jb, -math.pi - beta_jb)
    zn_jb = np.clip((v - 0.02) / 0.45, 0.0, 1.0)
    suit_b = paint_jumpsuit(alpha_jb, zn_jb)
    suit_b = paint_heart_pirates_logo(
        suit_b,
        beta_jb,
        zn_jb * 3.0,
        cx=0.0,
        cy=0.66 * 3.0,
        rad=0.42,
        mask=q_br,
        aa=0.018,
    )
    canvas = blend_layer(canvas, suit_b, q_br)

    return np.clip(canvas, 0.0, 1.0)


def generate_denden_gold_texture_array(size: int = TEX_SIZE) -> np.ndarray:
    """
    1024x1024 Toei Anime UV Atlas for Golden Buster Call Den Den Mushi (`pet_denden_gold.glb`):
      - Q_TL: Gleaming 24K Royal-Gold Spiral Shell (painted anime metallic gold sheen + spiral whorl grooves)
      - Q_TR: Expressive Den Den Mushi Anime Eyes (24K golden upper eyelids + white sclera + sparkling catchlights)
      - Q_BL: Royal-Gold Snail Body, Ruffled Mantle, Eye-Stalks & Cute Snail Mouth + Rosy Blush
      - Q_BR: Golden Rotary Dial Medallion (10 finger holes + World Gov crest) & Ornate Handset Receiver
    """
    u, v = uv_grid(size)
    canvas = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#eab308"), dtype=np.float32)

    # Q_TL: Sculpted Spiral Golden Shell (`su, sv` lateral polar coordinates)
    q_tl = ((u < 0.50) & (v >= 0.50)).astype(np.float32)
    su = (u - 0.25) / 0.225
    sv = (v - 0.75) / 0.225
    sr = np.sqrt(su * su + sv * sv)
    sang = np.arctan2(sv, su)

    shell_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#eab308"), dtype=np.float32)
    # Rich 24K gold metallic anime shading + diagonal treasure gleam bands!
    gleam1 = 1.0 - smoothstep(0.05, 0.28, np.abs(su * 0.65 - sv * 0.75 + 0.18))
    gleam2 = 1.0 - smoothstep(0.02, 0.11, np.abs(su * 0.65 - sv * 0.75 - 0.26))
    shell_col = blend_layer(shell_col, hex_rgb("#fde047"), (1.0 - smoothstep(0.1, 0.85, sr)) * 0.72)
    shell_col = blend_layer(shell_col, hex_rgb("#b45309"), smoothstep(0.60, 1.00, sr) * 0.62)
    shell_col = blend_layer(shell_col, hex_rgb("#fef9c3"), np.maximum(gleam1 * 0.68, gleam2 * 0.55))

    # Logarithmic/Archimedean spiral whorl suture grooves + raised gold specular ridge!
    spiral_phase = sr * 3.4 - (sang / math.tau)
    spiral_frac = spiral_phase - np.floor(spiral_phase)
    whorl_groove = (1.0 - smoothstep(0.03, 0.10, np.minimum(spiral_frac, 1.0 - spiral_frac))) * (
        1.0 - smoothstep(0.92, 0.98, sr)
    )
    whorl_hl = (1.0 - smoothstep(0.04, 0.14, np.abs(spiral_frac - 0.18))) * (1.0 - smoothstep(0.92, 0.98, sr))
    # Radial growth ribbing lines across golden shell
    rib_wave = 0.5 + 0.5 * np.sin(sang * 28.0 + sr * 8.0)
    shell_col = blend_layer(shell_col, hex_rgb("#d97706"), rib_wave * 0.16)
    shell_col = blend_layer(shell_col, hex_rgb("#fefce8"), whorl_hl * 0.70)
    shell_col = blend_layer(shell_col, hex_rgb("#78350f"), whorl_groove * 0.88)
    canvas = blend_layer(canvas, shell_col, q_tl)

    # Q_TR: Large Expressive Den Den Mushi Anime Eyes (Front Azimuthal Disk around `-Y`)
    dx_e, dy_e, dz_e, m_tr = decode_azimuthal_disk(u, v, 0.75, 0.75, 0.225, is_front=True)
    q_tr = ((u >= 0.50) & (v >= 0.50)).astype(np.float32)
    eye_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#eab308"), dtype=np.float32)
    front_eye = smoothstep(0.05, -0.25, dy_e)
    # White eyeball front hemisphere
    eye_col = blend_layer(eye_col, hex_rgb("#ffffff"), front_eye)
    eye_col = blend_layer(eye_col, hex_rgb("#fef3c7"), front_eye * smoothstep(0.0, 0.35, dz_e) * 0.35)
    # Pupil & iris on front center of eye sphere
    d_iris = sdf_circle(dx_e, dz_e, 0.0, -0.06, 0.34)
    d_pup = sdf_circle(dx_e, dz_e, 0.0, -0.06, 0.21)
    eye_col = blend_layer(eye_col, hex_rgb("#451a03"), (1.0 - smoothstep(-0.015, 0.015, d_iris)) * front_eye)
    eye_col = blend_layer(eye_col, hex_rgb("#090d16"), (1.0 - smoothstep(-0.015, 0.015, d_pup)) * front_eye)
    # Sparkling white catchlights
    d_c1 = sdf_circle(dx_e, dz_e, -0.11, 0.05, 0.095)
    d_c2 = sdf_circle(dx_e, dz_e, 0.11, -0.16, 0.048)
    eye_col = blend_layer(eye_col, hex_rgb("#ffffff"), (1.0 - smoothstep(-0.01, 0.012, d_c1)) * front_eye)
    eye_col = blend_layer(eye_col, hex_rgb("#ffffff"), (1.0 - smoothstep(-0.01, 0.012, d_c2)) * front_eye)

    # Canon Golden Den Den Mushi Heavy Upper Eyelid (`dz_e > 0.24`) + Bold Dark Eyelash Line!
    eyelid_line = 0.24 - 0.05 * (dx_e * dx_e)
    lid_mask = smoothstep(eyelid_line - 0.015, eyelid_line + 0.015, dz_e)
    lash_line = (1.0 - smoothstep(0.018, 0.032, np.abs(dz_e - eyelid_line))) * front_eye
    gold_lid = np.zeros_like(eye_col) + np.array(hex_rgb("#eab308"), dtype=np.float32)
    gold_lid = blend_layer(gold_lid, hex_rgb("#fef08a"), smoothstep(0.35, 0.85, dz_e) * 0.72)
    eye_col = blend_layer(eye_col, gold_lid, lid_mask)
    eye_col = blend_layer(eye_col, hex_rgb("#451a03"), lash_line)
    canvas = blend_layer(canvas, eye_col, q_tr)

    # Q_BL: Royal-Gold Snail Body, Eye-Stalks & Cute Snail Mouth (Front Azimuthal Disk)
    dx_s, dy_s, dz_s, _ = decode_azimuthal_disk(u, v, 0.25, 0.25, 0.225, is_front=True)
    q_bl = ((u < 0.50) & (v < 0.50)).astype(np.float32)
    body_g = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#facc15"), dtype=np.float32)
    # 24K golden treasure sheen on snail skin!
    body_g = blend_layer(body_g, hex_rgb("#fef9c3"), smoothstep(0.15, 0.82, dz_s) * 0.70)
    body_g = blend_layer(body_g, hex_rgb("#fef08a"), smoothstep(-0.20, -0.75, dz_s) * 0.55)
    body_g = blend_layer(body_g, hex_rgb("#b45309"), smoothstep(0.15, 0.85, dy_s) * 0.45)

    s_front = smoothstep(0.0, -0.35, dy_s)
    # Rosy golden-pink cheeks & cute Oda Den Den Mushi smiling mouth on front of head (`dz_s ~ -0.10`)
    for sx in (-1.0, 1.0):
        d_bl = sdf_ellipse(dx_s, dz_s, sx * 0.44, -0.04, 0.12, 0.065)
        body_g = blend_layer(body_g, hex_rgb("#fb7185"), (1.0 - smoothstep(-0.02, 0.03, d_bl)) * 0.55 * s_front)
        d_dim = sdf_segment(dx_s, dz_s, sx * 0.34, -0.07, sx * 0.39, -0.14)
        body_g = blend_layer(body_g, hex_rgb("#451a03"), (1.0 - smoothstep(0.010, 0.018, d_dim)) * s_front)

    mouth_z = -0.15 + 0.32 * (dx_s * dx_s)
    d_smouth = np.where(
        np.abs(dx_s) <= 0.34,
        np.abs(dz_s - mouth_z),
        np.sqrt((np.abs(dx_s) - 0.34) ** 2 + (dz_s - mouth_z) ** 2),
    )
    body_g = blend_layer(body_g, hex_rgb("#451a03"), (1.0 - smoothstep(0.014, 0.024, d_smouth)) * s_front)
    canvas = blend_layer(canvas, body_g, q_bl)

    # Q_BR: Rotary Dial Medallion (center=(0.75, 0.28), R=0.185) + Ornate Golden Handset & Saddle
    q_br = ((u >= 0.50) & (v < 0.50)).astype(np.float32)
    du = (u - 0.75) / 0.185
    dv = (v - 0.28) / 0.185
    dr = np.sqrt(du * du + dv * dv)

    dial_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#eab308"), dtype=np.float32)
    # Brushed gold metallic sheen across rotary dial & handset
    sheen = 1.0 - smoothstep(0.04, 0.32, np.abs(du * 0.7 - dv * 0.7))
    dial_col = blend_layer(dial_col, hex_rgb("#fde047"), (1.0 - smoothstep(0.1, 0.9, dr)) * 0.65)
    dial_col = blend_layer(dial_col, hex_rgb("#fef9c3"), sheen * 0.72)
    dial_col = blend_layer(dial_col, hex_rgb("#92400e"), smoothstep(0.84, 0.98, dr) * (1.0 - smoothstep(1.0, 1.08, dr)) * 0.80)

    # Outer bronze-gold bezel groove
    bezel = 1.0 - smoothstep(0.018, 0.035, np.abs(dr - 0.88))
    inner_ring = 1.0 - smoothstep(0.015, 0.030, np.abs(dr - 0.40))
    dial_col = blend_layer(dial_col, hex_rgb("#451a03"), np.maximum(bezel, inner_ring) * 0.85)

    # World Government / Buster Call 5-node Golden Cross Emblem in Center of Rotary Dial!
    in_hub = 1.0 - smoothstep(0.36, 0.40, dr)
    d_wg_h = sdf_segment(du, dv, -0.22, 0.0, 0.22, 0.0) - 0.025
    d_wg_v = sdf_segment(du, dv, 0.0, -0.22, 0.0, 0.22) - 0.025
    d_wg = np.minimum(d_wg_h, d_wg_v)
    for wx, wy in ((0.0, 0.0), (-0.22, 0.0), (0.22, 0.0), (0.0, -0.22), (0.0, 0.22)):
        d_wg = np.minimum(d_wg, sdf_circle(du, dv, wx, wy, 0.062))
    dial_col = blend_layer(dial_col, hex_rgb("#78350f"), (1.0 - smoothstep(-0.01, 0.015, d_wg)) * in_hub * 0.90)

    # 10 Crisp Circular Rotary Finger-Holes arranged in authentic telephone dial arc!
    for idx in range(10):
        ang = math.radians(55.0 + idx * 27.5)
        hx = 0.64 * math.cos(ang)
        hy = 0.64 * math.sin(ang)
        d_hole = sdf_circle(du, dv, hx, hy, 0.095)
        dial_col = blend_layer(dial_col, hex_rgb("#fef9c3"), (1.0 - smoothstep(-0.01, 0.018, d_hole - 0.022)) * 0.85)
        dial_col = blend_layer(dial_col, hex_rgb("#291505"), 1.0 - smoothstep(-0.012, 0.015, d_hole))
    # Rotary finger-stop tab at bottom-right (`ang = 22 deg`)
    d_stop = sdf_segment(du, dv, 0.46, -0.22, 0.84, -0.32) - 0.038
    dial_col = blend_layer(dial_col, hex_rgb("#451a03"), 1.0 - smoothstep(-0.01, 0.015, d_stop - 0.015))
    dial_col = blend_layer(dial_col, hex_rgb("#fef08a"), 1.0 - smoothstep(-0.01, 0.015, d_stop))

    # Bottom strip `v in [0.00, 0.09]`: Polished 24K Royal Gold swatch for Handset, Cord & Saddle-Bracket!
    handset_strip = ((u >= 0.50) & (v < 0.09)).astype(np.float32)
    hs_u = (u - 0.50) / 0.50
    hs_col = np.zeros((size, size, 3), dtype=np.float32) + np.array(hex_rgb("#eab308"), dtype=np.float32)
    hs_wave = 0.5 + 0.5 * np.sin(hs_u * math.tau * 3.0)
    hs_col = blend_layer(hs_col, hex_rgb("#fef08a"), hs_wave * 0.72)
    hs_col = blend_layer(hs_col, hex_rgb("#b45309"), (1.0 - hs_wave) * 0.42)
    # Dark speaker cup area at hs_u > 0.88
    hs_col = blend_layer(hs_col, hex_rgb("#291505"), smoothstep(0.88, 0.90, hs_u))
    dial_col = blend_layer(dial_col, hs_col, handset_strip)

    canvas = blend_layer(canvas, dial_col, q_br)
    return np.clip(canvas, 0.0, 1.0)


ALL_TEXTURE_BUILDERS: dict[str, Callable[[int], np.ndarray]] = {
    "karoo": generate_karoo_texture_array,
    "dugong": generate_dugong_texture_array,
    "laboon": generate_laboon_texture_array,
    "bepo": generate_bepo_texture_array,
    "denden_gold": generate_denden_gold_texture_array,
}


def generate_all_textures_to_dir(work_dir: Path) -> None:
    if not HAS_PIL:
        raise RuntimeError("PIL (Pillow) is required for --generate-textures")
    work_dir.mkdir(parents=True, exist_ok=True)
    for key, builder in ALL_TEXTURE_BUILDERS.items():
        rgb = builder(TEX_SIZE)
        rgba_u8 = np.dstack([
            np.round(rgb * 255.0).astype(np.uint8),
            np.full((TEX_SIZE, TEX_SIZE), 255, dtype=np.uint8),
        ])
        out_png = work_dir / f"tex_{key}.png"
        Image.fromarray(rgba_u8, mode="RGBA").save(out_png, format="PNG")
        print(f"[Textures] Saved 1024x1024 PNG: {out_png} ({out_png.stat().st_size // 1024} KB)", flush=True)


# ---------------------------------------------------------------------------
# 2. BLENDER 4.2 MATERIAL, SCULPTING, UV, RIGGING & OUTLINE HELPERS
# ---------------------------------------------------------------------------
def load_or_generate_blender_image(key: str, work_dir: Path | None) -> "bpy.types.Image":
    name = f"Tex_Pet_{key}"
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)

    if work_dir is not None:
        png_path = work_dir / f"tex_{key}.png"
        if png_path.exists():
            img = bpy.data.images.load(str(png_path), check_existing=False)
            img.name = name
            img.colorspace_settings.name = "sRGB"
            img.pack()
            return img

    rgb = ALL_TEXTURE_BUILDERS[key](TEX_SIZE)
    # Flip vertically because Blender `img.pixels` starts at bottom row (`v = 0`)!
    rgb_bottom_up = rgb[::-1, :, :]
    rgba = np.dstack([rgb_bottom_up, np.ones((TEX_SIZE, TEX_SIZE), dtype=np.float32)])
    img = bpy.data.images.new(name=name, width=TEX_SIZE, height=TEX_SIZE, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    img.pack()
    return img


def create_anime_material(
    name: str,
    base_hex: str = "#ffffff",
    roughness: float = 0.45,
    metallic: float = 0.0,
    albedo_tex: "bpy.types.Image | None" = None,
    emissive_tex: "bpy.types.Image | None" = None,
    emissive_hex: str | None = None,
    emissive_strength: float = 0.18,
    alpha: float = 1.0,
    backface_culling: bool = True,
) -> "bpy.types.Material":
    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = backface_culling
    if alpha < 0.999:
        mat.blend_method = "BLEND"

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
    bsdf.inputs["Alpha"].default_value = alpha
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25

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


def make_ellipsoid_obj(
    name: str,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    u_seg: int = 24,
    v_seg: int = 16,
    flatten_bottom_z: float | None = None,
) -> "bpy.types.Object":
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    rot_m = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix()
    c_vec = Vector(center)
    rx, ry, rz = radii
    for v in bm.verts:
        local = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
        wc = c_vec + (rot_m @ local)
        if flatten_bottom_z is not None and wc.z < flatten_bottom_z:
            wc.z = flatten_bottom_z + (wc.z - flatten_bottom_z) * 0.12
        v.co = wc
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_tapered_tube_obj(
    name: str,
    points: list[tuple[float, float, float]],
    radii_xy: list[tuple[float, float]],
    ring_segs: int = 16,
    cap_ends: bool = True,
) -> "bpy.types.Object":
    """Creates a smooth lofted organic tube/limb/neck/tail along a 3D spine curve."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    n = len(pts)
    rings: list[list[bmesh.types.BMVert]] = []

    prev_up = Vector((0.0, 0.0, 1.0))
    for i in range(n):
        if i == 0:
            tang = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tang = (pts[-1] - pts[-2]).normalized()
        else:
            tang = (pts[i + 1] - pts[i - 1]).normalized()

        if abs(tang.dot(prev_up)) > 0.94:
            prev_up = Vector((0.0, 1.0, 0.0))
        side = tang.cross(prev_up).normalized()
        up = side.cross(tang).normalized()
        prev_up = up

        rx, ry = radii_xy[i]
        ring: list[bmesh.types.BMVert] = []
        for j in range(ring_segs):
            ang = (j / float(ring_segs)) * math.tau
            pos = pts[i] + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for i in range(n - 1):
        for j in range(ring_segs):
            jn = (j + 1) % ring_segs
            f = bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
            f.smooth = True

    if cap_ends:
        v_start = bm.verts.new(pts[0] - (pts[1] - pts[0]).normalized() * (min(radii_xy[0]) * 0.35))
        v_end = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * (min(radii_xy[-1]) * 0.35))
        for j in range(ring_segs):
            jn = (j + 1) % ring_segs
            f0 = bm.faces.new((rings[0][jn], rings[0][j], v_start))
            f0.smooth = True
            f1 = bm.faces.new((rings[-1][j], rings[-1][jn], v_end))
            f1.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def join_and_voxel_remesh(
    objs: list["bpy.types.Object"],
    name: str,
    voxel_size: float = 0.013,
    smooth_factor: float = 0.65,
    smooth_iters: int = 12,
    target_faces: int | None = 1800,
    clamp_min_z: float | None = None,
) -> "bpy.types.Object":
    """
    Fuses overlapping sculpt primitives into ONE 100% seamless organic anime mesh
    with ZERO intersecting-ball seams!
    """
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name

    mod_rem = obj.modifiers.new("VoxelFuse", type="REMESH")
    mod_rem.mode = "VOXEL"
    mod_rem.voxel_size = voxel_size
    mod_rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=mod_rem.name)

    if smooth_iters > 0:
        mod_sm = obj.modifiers.new("OrganicSmooth", type="SMOOTH")
        mod_sm.factor = smooth_factor
        mod_sm.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=mod_sm.name)

    cur_faces = len(obj.data.polygons)
    if target_faces is not None and cur_faces > target_faces:
        ratio = max(0.08, min(0.98, float(target_faces) / float(cur_faces)))
        mod_dec = obj.modifiers.new("TargetTris", type="DECIMATE")
        mod_dec.decimate_type = "COLLAPSE"
        mod_dec.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=mod_dec.name)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    if clamp_min_z is not None:
        for v in bm.verts:
            if v.co.z < clamp_min_z:
                v.co.z = clamp_min_z
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def apply_subsurf_and_triangulate(obj: "bpy.types.Object", levels: int = 2) -> "bpy.types.Object":
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if levels > 0:
        mod = obj.modifiers.new("Subsurf", type="SUBSURF")
        mod.levels = levels
        mod.render_levels = levels
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def assign_two_cap_azimuthal_uv(
    obj: "bpy.types.Object",
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    front_disk: tuple[float, float, float],
    back_disk: tuple[float, float, float],
    vertex_filter: Callable[["Vector"], bool] | None = None,
) -> None:
    """
    Projects selected faces onto Two-Cap Azimuthal UV Disks (`front_disk=(uc, vc, R)`, `back_disk=(uc, vc, R)`).
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_lay = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = center
    rx, ry, rz = radii
    uc_f, vc_f, rad_f = front_disk
    uc_b, vc_b, rad_b = back_disk

    def to_dir(co: "Vector") -> "Vector":
        q = Vector(((co.x - cx) / rx, (co.y - cy) / ry, (co.z - cz) / rz))
        return q.normalized() if q.length > 1e-6 else Vector((0.0, -1.0, 0.0))

    for f in bm.faces:
        fc = f.calc_center_median()
        if vertex_filter is not None and not vertex_filter(fc):
            continue
        fd = to_dir(fc)
        use_front = fd.y <= FRONT_BACK_SPLIT_DY
        for lp in f.loops:
            d = to_dir(lp.vert.co)
            phi = math.atan2(d.z, d.x)
            if use_front:
                theta = math.acos(max(-1.0, min(1.0, -d.y)))
                r = rad_f * min(1.0, theta / THETA_MAX_FRONT)
                lp[uv_lay].uv = (uc_f + r * math.cos(phi), vc_f + r * math.sin(phi))
            else:
                theta = math.acos(max(-1.0, min(1.0, d.y)))
                r = rad_b * min(1.0, theta / THETA_MAX_BACK)
                lp[uv_lay].uv = (uc_b + r * math.cos(phi), vc_b + r * math.sin(phi))

    bm.to_mesh(obj.data)
    bm.free()


def assign_cylindrical_two_island_uv(
    obj: "bpy.types.Object",
    y_center_fn: Callable[[float], float],
    z_min: float,
    z_max: float,
    front_box: tuple[float, float, float, float],
    back_box: tuple[float, float, float, float],
) -> None:
    """
    Projects faces onto Front+Sides `(alpha, zn)` and Back `(beta, zn)` boxes with zero wrap seam!
    `front_box = (u_center, u_half_span, v_min, v_span)`
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_lay = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    uf_c, uf_h, vf_0, vf_s = front_box
    ub_c, ub_h, vb_0, vb_s = back_box
    z_span = max(1e-4, z_max - z_min)

    for f in bm.faces:
        fc = f.calc_center_median()
        yc_f = y_center_fn(fc.z)
        alpha_fc = math.atan2(fc.x, -(fc.y - yc_f))
        use_front = abs(alpha_fc) <= 0.62 * math.pi
        for lp in f.loops:
            co = lp.vert.co
            yc = y_center_fn(co.z)
            zn = max(0.0, min(1.0, (co.z - z_min) / z_span))
            if use_front:
                alpha = math.atan2(co.x, -(co.y - yc))
                u = uf_c + uf_h * max(-1.04, min(1.04, alpha / (0.68 * math.pi)))
                v = vf_0 + vf_s * zn
            else:
                beta = math.atan2(co.x, +(co.y - yc))
                u = ub_c + ub_h * max(-1.04, min(1.04, beta / (0.48 * math.pi)))
                v = vb_0 + vb_s * zn
            lp[uv_lay].uv = (u, v)

    bm.to_mesh(obj.data)
    bm.free()


def assign_constant_or_planar_uv(
    obj: "bpy.types.Object",
    uv_fn: Callable[["Vector", "Vector"], tuple[float, float]],
) -> None:
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_lay = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        fn = f.normal
        for lp in f.loops:
            lp[uv_lay].uv = uv_fn(lp.vert.co, fn)
    bm.to_mesh(obj.data)
    bm.free()


def tag_rigid_bone_weight(obj: "bpy.types.Object", bone_name: str, weight: float = 1.0) -> None:
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], weight, "REPLACE")


def skin_smooth_by_bone_segments(
    obj: "bpy.types.Object",
    bone_defs: list[tuple[str, str | None, tuple[float, float, float], tuple[float, float, float]]],
    exclude_bones: set[str] | None = None,
    sharpness: float = 3.4,
) -> None:
    """Computes smooth normalized 3-bone skin weights along armature bone segments."""
    excl = exclude_bones or set()
    active_bones = [b for b in bone_defs if b[0] not in excl]
    vgroups = {
        bname: (obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname))
        for bname, _, _, _ in active_bones
    }

    def pt_seg_dist(p: "Vector", a: "Vector", b: "Vector") -> float:
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    segs = [(bname, Vector(h), Vector(t)) for bname, _, h, t in active_bones]
    for v in obj.data.vertices:
        p = v.co
        raw: list[tuple[float, str]] = []
        for bname, h, t in segs:
            d = pt_seg_dist(p, h, t)
            w = 1.0 / ((d + 0.032) ** sharpness)
            raw.append((w, bname))
        raw.sort(reverse=True)
        top = raw[:3]
        tot = sum(w for w, _ in top)
        for w, bname in top:
            nw = w / tot
            if nw > 0.01:
                vgroups[bname].add([v.index], nw, "REPLACE")


def create_armature_and_bind(
    arm_name: str,
    bone_defs: list[tuple[str, str | None, tuple[float, float, float], tuple[float, float, float]]],
    meshes_to_bind: list["bpy.types.Object"],
) -> "bpy.types.Object":
    arm_data = bpy.data.armatures.new(arm_name + "_Data")
    arm_obj = bpy.data.objects.new(arm_name, arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    ebones = arm_data.edit_bones
    created: dict[str, bpy.types.EditBone] = {}
    for bname, parent_name, head, tail in bone_defs:
        eb = ebones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.use_connect = False
        if parent_name and parent_name in created:
            eb.parent = created[parent_name]
        created[bname] = eb

    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    for mobj in meshes_to_bind:
        mobj.parent = arm_obj
        mod = mobj.modifiers.new("Armature", type="ARMATURE")
        mod.object = arm_obj

    return arm_obj


def decimate_mesh_preserving_uv_weights(obj: "bpy.types.Object", target_tris: int) -> None:
    """Cleanly collapses triangles down to `target_tris` while preserving UV islands and bone vertex weights."""
    obj.data.calc_loop_triangles()
    cur_tris = len(obj.data.loop_triangles)
    if cur_tris <= target_tris:
        return
    ratio = max(0.10, min(0.98, float(target_tris) / float(cur_tris)))
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("FinalTriBudget", type="DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()


def build_rigged_inverted_hull_outline(
    source_obj: "bpy.types.Object",
    arm_obj: "bpy.types.Object",
    outline_name: str,
    thickness: float,
    outline_mat: "bpy.types.Material",
) -> "bpy.types.Object":
    """
    Duplicates a weighted mesh with exact vertex groups, offsets vertices along welded smooth
    normals by `thickness`, reverses winding (`THREE.FrontSide`), and binds to `arm_obj`!
    """
    me = source_obj.data.copy()
    me.name = outline_name + "_Mesh"
    me.materials.clear()
    me.materials.append(outline_mat)

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()

    for v in bm.verts:
        n = v.normal
        if n.length > 1e-6:
            v.co = v.co + n.normalized() * thickness

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me)
    bm.free()

    out_obj = bpy.data.objects.new(outline_name, me)
    bpy.context.scene.collection.objects.link(out_obj)
    for vg in source_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)

    out_obj.parent = arm_obj
    mod = out_obj.modifiers.new("Armature", type="ARMATURE")
    mod.object = arm_obj
    return out_obj


def ground_and_center_meshes(
    objs: list["bpy.types.Object"],
    arm_obj: "bpy.types.Object | None" = None,
) -> None:
    """Shifts mesh vertices (and armature bones in sync) so Z_min == 0.000 and X/Y center == (0, 0)."""
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != "MESH" or "Outline" in o.name:
            continue
        for v in o.data.vertices:
            min_co.x = min(min_co.x, v.co.x)
            max_co.x = max(max_co.x, v.co.x)
            min_co.y = min(min_co.y, v.co.y)
            max_co.y = max(max_co.y, v.co.y)
            min_co.z = min(min_co.z, v.co.z)
            max_co.z = max(max_co.z, v.co.z)

    shift = Vector((-0.5 * (min_co.x + max_co.x), -0.5 * (min_co.y + max_co.y), -min_co.z))
    for o in objs:
        if o.type != "MESH":
            continue
        for v in o.data.vertices:
            v.co += shift
        o.data.update()

    if arm_obj is not None:
        bpy.ops.object.select_all(action="DESELECT")
        arm_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.mode_set(mode="EDIT")
        for eb in arm_obj.data.edit_bones:
            eb.head += shift
            eb.tail += shift
        bpy.ops.object.mode_set(mode="OBJECT")


def bake_pet_nla_clips(
    arm_obj: "bpy.types.Object",
    bone_names: list[str],
    pose_idle_fn: Callable[[dict, float], None],
    pose_run_fn: Callable[[dict, float], None],
    idle_frames: int = 48,
    run_frames: int = 24,
) -> None:
    """Creates cyclic `idle` and `run` NLA strips on `arm_obj` for Three.js `AnimationMixer`."""
    bpy.context.scene.render.fps = 24
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    pb = arm_obj.pose.bones

    def clear_pose() -> None:
        for b in pb:
            b.location = (0.0, 0.0, 0.0)
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)

    def build_strip(clip_name: str, total_frames: int, pose_fn: Callable[[dict, float], None], step: int) -> None:
        act = bpy.data.actions.new(name=clip_name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act

        frames = list(range(0, total_frames + 1, step))
        if frames[-1] != total_frames:
            frames.append(total_frames)

        p_dict = {bn: pb[bn] for bn in bone_names if bn in pb}
        for fr in frames:
            t = fr / float(total_frames)
            clear_pose()
            pose_fn(p_dict, t)
            for bn, pbone in p_dict.items():
                pbone.keyframe_insert(data_path="rotation_euler", frame=fr)
                pbone.keyframe_insert(data_path="location", frame=fr)
                pbone.keyframe_insert(data_path="scale", frame=fr)

        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"

        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        strip = track.strips.new(clip_name, 0, act)
        strip.name = clip_name
        strip.action_frame_start = 0
        strip.action_frame_end = total_frames

    build_strip("idle", idle_frames, pose_idle_fn, step=4)
    build_strip("run", run_frames, pose_run_fn, step=3)

    # Clear active action so glTF NLA exporter emits strictly the 2 clean NLA tracks ("idle" & "run")!
    arm_obj.animation_data.action = None
    clear_pose()
    bpy.context.scene.frame_set(0)
    bpy.ops.object.mode_set(mode="OBJECT")


def export_pet_glb(out_path: Path, objects_to_export: list["bpy.types.Object"]) -> dict:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects_to_export:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects_to_export[0]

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

    tris = 0
    verts = 0
    min_z = 1e9
    max_z = -1e9
    for o in objects_to_export:
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            tris += len(o.data.loop_triangles)
            verts += len(o.data.vertices)
            if "Outline" not in o.name:
                for v in o.data.vertices:
                    min_z = min(min_z, v.co.z)
                    max_z = max(max_z, v.co.z)

    size_kb = round(out_path.stat().st_size / 1024.0, 1)
    info = {
        "file": out_path.name,
        "tris": tris,
        "verts": verts,
        "min_z": round(min_z, 4),
        "height": round(max_z - min_z, 3),
        "size_kb": size_kb,
    }
    print(
        f"[Export] {out_path.name}: tris={tris} verts={verts} z_min={info['min_z']} "
        f"h={info['height']}m size={size_kb} KB",
        flush=True,
    )
    return info


# ---------------------------------------------------------------------------
# PET 1: SUPER SPOT-BILLED DUCK KAROO (`pet_karoo_duck.glb`)
# ---------------------------------------------------------------------------
def build_pet_karoo(work_dir: Path | None) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = load_or_generate_blender_image("karoo", work_dir)
    mat_main = create_anime_material(
        "Mat_Karoo_Main",
        albedo_tex=tex,
        emissive_tex=tex,
        emissive_strength=0.18,
        roughness=0.52,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_Karoo_Outline",
        base_hex=OUTLINE_HEX,
        roughness=1.0,
        emissive_strength=0.0,
        backface_culling=True,
    )

    # 1. Seamless Fused Duck Body (Torso + Breast + Neck + Round Head + Fluffy Tail + Fluttery Wings)
    torso = make_ellipsoid_obj("K_Torso", (0.0, 0.05, 0.34), (0.21, 0.255, 0.195), rot_deg=(-8.0, 0.0, 0.0))
    breast = make_ellipsoid_obj("K_Breast", (0.0, -0.12, 0.37), (0.165, 0.15, 0.155))
    neck = make_tapered_tube_obj(
        "K_Neck",
        [(0.0, -0.07, 0.44), (0.0, -0.095, 0.55), (0.0, -0.105, 0.65)],
        [(0.115, 0.115), (0.092, 0.095), (0.105, 0.105)],
    )
    head = make_ellipsoid_obj("K_Head", (0.0, -0.11, 0.70), (0.175, 0.182, 0.168))
    cheek_l = make_ellipsoid_obj("K_CheekL", (0.105, -0.155, 0.66), (0.078, 0.075, 0.068))
    cheek_r = make_ellipsoid_obj("K_CheekR", (-0.105, -0.155, 0.66), (0.078, 0.075, 0.068))

    # Fluffy upturned duck tail feathers
    tail_mid = make_tapered_tube_obj(
        "K_TailMid",
        [(0.0, 0.20, 0.36), (0.0, 0.31, 0.43), (0.0, 0.38, 0.51)],
        [(0.11, 0.09), (0.075, 0.065), (0.025, 0.022)],
    )
    tail_l = make_tapered_tube_obj(
        "K_TailL",
        [(0.05, 0.20, 0.35), (0.085, 0.30, 0.41), (0.10, 0.35, 0.47)],
        [(0.07, 0.06), (0.048, 0.042), (0.018, 0.016)],
    )
    tail_r = make_tapered_tube_obj(
        "K_TailR",
        [(-0.05, 0.20, 0.35), (-0.085, 0.30, 0.41), (-0.10, 0.35, 0.47)],
        [(0.07, 0.06), (0.048, 0.042), (0.018, 0.016)],
    )

    # Build a clean torso-only reference mesh BEFORE adding wings so the leather chest strap
    # conforms skin-tight around Karoo's plump chest & back underneath his wings!
    torso_ref_a = make_ellipsoid_obj("K_TorsoRefA", (0.0, 0.05, 0.34), (0.21, 0.255, 0.195), rot_deg=(-8.0, 0.0, 0.0))
    torso_ref_b = make_ellipsoid_obj("K_TorsoRefB", (0.0, -0.12, 0.37), (0.165, 0.15, 0.155))
    torso_ref_obj = join_and_voxel_remesh(
        [torso_ref_a, torso_ref_b],
        "Karoo_TorsoRef",
        voxel_size=0.016,
        smooth_factor=0.60,
        smooth_iters=8,
        target_faces=500,
    )

    # Left (+X) & Right (-X) fluttery layered anime wings blended cleanly into shoulders!
    wings: list[bpy.types.Object] = []
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        w_main = make_tapered_tube_obj(
            f"K_WingMain_{tag}",
            [
                (sx * 0.16, -0.02, 0.40),
                (sx * 0.235, 0.04, 0.405),
                (sx * 0.275, 0.13, 0.435),
                (sx * 0.285, 0.21, 0.470),
            ],
            [(0.062, 0.090), (0.046, 0.088), (0.034, 0.068), (0.015, 0.030)],
        )
        w_sub = make_tapered_tube_obj(
            f"K_WingSub_{tag}",
            [
                (sx * 0.17, 0.00, 0.35),
                (sx * 0.23, 0.07, 0.355),
                (sx * 0.265, 0.16, 0.385),
            ],
            [(0.048, 0.066), (0.036, 0.058), (0.014, 0.024)],
        )
        wings.extend([w_main, w_sub])

    body_obj = join_and_voxel_remesh(
        [torso, breast, neck, head, cheek_l, cheek_r, tail_mid, tail_l, tail_r, *wings],
        "Karoo_Body",
        voxel_size=0.013,
        smooth_factor=0.62,
        smooth_iters=11,
        target_faces=1350,
    )

    # Map Body UVs: Q_TR golden feathers everywhere first, then Q_TL head azimuthal disk on head (`z > 0.565`)!
    assign_two_cap_azimuthal_uv(
        body_obj,
        center=(0.0, 0.05, 0.36),
        radii=(0.24, 0.28, 0.22),
        front_disk=(0.75, 0.75, 0.21),
        back_disk=(0.75, 0.75, 0.21),
    )
    assign_two_cap_azimuthal_uv(
        body_obj,
        center=(0.0, -0.11, 0.695),
        radii=(0.178, 0.185, 0.170),
        front_disk=(0.25, 0.75, 0.220),
        back_disk=(0.75, 0.75, 0.210),
        vertex_filter=lambda fc: fc.z > 0.565,
    )

    # 2. Broad Orange Spot-Tipped Duck Bill (Subsurf sculpted, rooted snugly inside lower face)
    bill_obj = make_tapered_tube_obj(
        "Karoo_Bill",
        [(0.0, -0.22, 0.648), (0.0, -0.295, 0.640), (0.0, -0.365, 0.638), (0.0, -0.415, 0.646)],
        [(0.105, 0.046), (0.118, 0.038), (0.106, 0.030), (0.068, 0.020)],
        ring_segs=14,
    )
    apply_subsurf_and_triangulate(bill_obj, levels=1)
    assign_constant_or_planar_uv(
        bill_obj,
        lambda co, _fn: (
            0.65 + max(-0.12, min(0.12, (co.x / 0.125) * 0.12)),
            0.415 + max(-0.072, min(0.072, ((co.y + 0.32) / 0.115) * 0.072)),
        ),
    )

    # 3. Snug Light-Blue & Pink Polka-Dot Knitted Aviator Beanie Hat with Earflaps!
    bm_hat = bmesh.new()
    hc = Vector((0.0, -0.108, 0.704))
    hrx, hry, hrz = 0.184, 0.191, 0.176
    n_az = 32
    n_el = 10
    rings_out: list[list[bmesh.types.BMVert]] = []
    rings_in: list[list[bmesh.types.BMVert]] = []

    for ie in range(n_el):
        t_el = ie / float(n_el - 1)  # 0 at brim/earflap edge -> 1 near crown
        rout: list[bmesh.types.BMVert] = []
        rin: list[bmesh.types.BMVert] = []
        for ia in range(n_az):
            az = (ia / float(n_az)) * math.tau  # 0 = +X (Left), -pi/2 = -Y (Front), +pi = -X (Right)
            # Earflap drop lobe centered at az = 0 (+X) and az = pi (-X)!
            ear_lobe = (math.cos(az) ** 6)  # 1.0 at left/right temples, 0.0 at front & back!
            # Front brow tilted slightly up (+17 deg) so Karoo's wide Oda eyes shine completely unobstructed!
            front_lift = max(0.0, -math.sin(az)) * 17.0
            back_drop = max(0.0, math.sin(az)) * 6.0
            min_deg = 10.0 + front_lift - back_drop - 38.0 * ear_lobe
            el = math.radians(min_deg + t_el * (86.0 - min_deg))

            cel = math.cos(el)
            sel = math.sin(el)
            dir_v = Vector((cel * math.cos(az), cel * math.sin(az), sel))
            # Soft rolled knit cuff flare near t_el == 0..0.18
            cuff_bulge = 1.0 + 0.045 * math.exp(-((t_el / 0.18) ** 2))
            p_out = hc + Vector((dir_v.x * hrx * 1.075 * cuff_bulge, dir_v.y * hry * 1.075 * cuff_bulge, dir_v.z * hrz * 1.10))
            p_in = hc + Vector((dir_v.x * hrx * 0.965, dir_v.y * hry * 0.965, dir_v.z * hrz * 0.965))
            rout.append(bm_hat.verts.new(p_out))
            rin.append(bm_hat.verts.new(p_in))
        rings_out.append(rout)
        rings_in.append(rin)

    apex_out = bm_hat.verts.new(hc + Vector((0.0, 0.01, hrz * 1.115)))
    apex_in = bm_hat.verts.new(hc + Vector((0.0, 0.01, hrz * 0.97)))

    for ie in range(n_el - 1):
        for ia in range(n_az):
            ian = (ia + 1) % n_az
            bm_hat.faces.new((rings_out[ie][ia], rings_out[ie][ian], rings_out[ie + 1][ian], rings_out[ie + 1][ia])).smooth = True
            bm_hat.faces.new((rings_in[ie][ian], rings_in[ie][ia], rings_in[ie + 1][ia], rings_in[ie + 1][ian])).smooth = True

    for ia in range(n_az):
        ian = (ia + 1) % n_az
        bm_hat.faces.new((rings_out[-1][ia], rings_out[-1][ian], apex_out)).smooth = True
        bm_hat.faces.new((rings_in[-1][ian], rings_in[-1][ia], apex_in)).smooth = True
        # Stitch snug rolled cuff rim connecting outer shell to inner head-hugging lining!
        bm_hat.faces.new((rings_in[0][ia], rings_in[0][ian], rings_out[0][ian], rings_out[0][ia])).smooth = True

    bmesh.ops.triangulate(bm_hat, faces=list(bm_hat.faces))
    bmesh.ops.recalc_face_normals(bm_hat, faces=list(bm_hat.faces))
    me_hat = bpy.data.meshes.new("Karoo_Hat_Mesh")
    bm_hat.to_mesh(me_hat)
    bm_hat.free()
    hat_obj = bpy.data.objects.new("Karoo_Hat", me_hat)
    bpy.context.scene.collection.objects.link(hat_obj)

    def hat_uv_fn(co: "Vector", _fn: "Vector") -> tuple[float, float]:
        q = Vector(((co.x - hc.x) / hrx, (co.y - hc.y) / hry, (co.z - hc.z) / hrz))
        d = q.normalized() if q.length > 1e-6 else Vector((0.0, 0.0, 1.0))
        # Stereographic crown projection around +Z pole -> zero crown pinch, crisp circular polka-dots!
        denom = max(0.55, 1.0 + d.z)
        sx_p = (d.x / denom) * 0.205
        sy_p = (d.y / denom) * 0.205
        return (0.25 + max(-0.22, min(0.22, sx_p)), 0.25 + max(-0.22, min(0.22, sy_p)))

    assign_constant_or_planar_uv(hat_obj, hat_uv_fn)

    # 4. Conformed Brown Leather Chest Strap + Brass Buckle + Wooden Alabasta Water-Barrel Canteen!
    bvh = BVHTree.FromObject(torso_ref_obj, bpy.context.evaluated_depsgraph_get())
    n_strap = 44
    strap_centers: list[Vector] = []
    strap_normals: list[Vector] = []
    for i in range(n_strap):
        ang = (i / float(n_strap)) * math.tau
        # Diagonal-chest harness plane tilted from lower front chest (z=0.31) up to upper back barrel saddle (z=0.49)
        target_z = 0.40 + 0.095 * math.sin(ang)
        ray_origin = Vector((math.cos(ang) * 0.55, math.sin(ang) * 0.55 + 0.03, target_z))
        inward = (Vector((0.0, 0.03, target_z)) - ray_origin).normalized()
        loc, norm, _idx, _dist = bvh.ray_cast(ray_origin, inward, 1.2)
        if loc is None:
            loc, norm, _idx, _dist = bvh.find_nearest(Vector((math.cos(ang) * 0.20, math.sin(ang) * 0.22 + 0.03, target_z)))
        n_out = norm.normalized() if (norm and norm.length > 1e-5) else (-inward)
        strap_centers.append(loc)
        strap_normals.append(n_out)

    bm_strap = bmesh.new()
    s_rings: list[list[bmesh.types.BMVert]] = []
    half_w = 0.022
    for i in range(n_strap):
        tang = (strap_centers[(i + 1) % n_strap] - strap_centers[(i - 1) % n_strap]).normalized()
        nrm = strap_normals[i]
        binorm = tang.cross(nrm).normalized()
        # Inner vertices embedded 3mm inside feathers -> 0.000mm gap! Outer vertices 7mm proud!
        p_in_a = strap_centers[i] - binorm * half_w - nrm * 0.003
        p_in_b = strap_centers[i] + binorm * half_w - nrm * 0.003
        p_out_b = strap_centers[i] + binorm * (half_w * 0.92) + nrm * 0.008
        p_out_a = strap_centers[i] - binorm * (half_w * 0.92) + nrm * 0.008
        s_rings.append([bm_strap.verts.new(p) for p in (p_in_a, p_in_b, p_out_b, p_out_a)])

    for i in range(n_strap):
        inext = (i + 1) % n_strap
        for j in range(4):
            jn = (j + 1) % 4
            bm_strap.faces.new((s_rings[i][j], s_rings[i][jn], s_rings[inext][jn], s_rings[inext][j])).smooth = True

    bmesh.ops.triangulate(bm_strap, faces=list(bm_strap.faces))
    bmesh.ops.recalc_face_normals(bm_strap, faces=list(bm_strap.faces))
    me_strap = bpy.data.meshes.new("Karoo_Strap_Mesh")
    bm_strap.to_mesh(me_strap)
    bm_strap.free()
    strap_obj = bpy.data.objects.new("Karoo_Strap", me_strap)
    bpy.context.scene.collection.objects.link(strap_obj)
    assign_constant_or_planar_uv(
        strap_obj,
        lambda co, _fn: (
            0.52 + 0.30 * ((math.atan2(co.y - 0.03, co.x) + math.pi) / math.tau),
            0.08 + max(-0.05, min(0.05, (co.z - 0.40) * 0.35)),
        ),
    )

    # Brass chest buckle on front of strap
    front_chest_loc, front_nrm, _, _ = bvh.find_nearest(Vector((0.0, -0.26, 0.31)))
    buckle_pos = (front_chest_loc or Vector((0.0, -0.22, 0.31))) + (front_nrm or Vector((0.0, -1.0, 0.0))) * 0.008
    buckle_obj = make_ellipsoid_obj("Karoo_Buckle", tuple(buckle_pos), (0.028, 0.012, 0.026), u_seg=12, v_seg=8)
    assign_constant_or_planar_uv(buckle_obj, lambda _co, _fn: (0.92, 0.08))

    # Wooden Alabasta Water-Barrel Canteen + Snug Leather Saddle Pad on Karoo's Back!
    back_loc, _back_nrm, _, _ = bvh.find_nearest(Vector((0.0, 0.17, 0.48)))
    b_anchor = back_loc or Vector((0.0, 0.16, 0.47))
    saddle_obj = make_ellipsoid_obj(
        "Karoo_SaddlePad",
        (b_anchor.x, b_anchor.y + 0.025, b_anchor.z + 0.015),
        (0.115, 0.055, 0.045),
        u_seg=14,
        v_seg=10,
    )
    assign_constant_or_planar_uv(saddle_obj, lambda _co, _fn: (0.65, 0.08))

    bc_y = b_anchor.y + 0.088
    bc_z = b_anchor.z + 0.052
    barrel_obj = make_tapered_tube_obj(
        "Karoo_Barrel",
        [(-0.135, bc_y, bc_z), (-0.085, bc_y, bc_z), (0.0, bc_y, bc_z), (0.085, bc_y, bc_z), (0.135, bc_y, bc_z)],
        [(0.068, 0.068), (0.084, 0.084), (0.090, 0.090), (0.084, 0.084), (0.068, 0.068)],
        ring_segs=18,
    )
    cork_obj = make_tapered_tube_obj(
        "Karoo_BarrelCork",
        [(0.0, bc_y, bc_z + 0.075), (0.0, bc_y, bc_z + 0.112)],
        [(0.018, 0.018), (0.022, 0.022)],
        ring_segs=10,
    )
    assign_constant_or_planar_uv(
        barrel_obj,
        lambda co, _fn: (
            0.52 + 0.46 * max(0.0, min(1.0, (co.x + 0.14) / 0.28)),
            0.17 + 0.15 * ((math.atan2(co.z - bc_z, co.y - bc_y) + math.pi) / math.tau),
        ),
    )
    assign_constant_or_planar_uv(cork_obj, lambda _co, _fn: (0.90, 0.08))

    # 5. Sturdy Orange Legs + Broad Scalloped 3-Toed Webbed Feet resting flat at Z = 0.0!
    leg_objs: list[bpy.types.Object] = []
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        lx = sx * 0.095
        leg = make_tapered_tube_obj(
            f"Karoo_Leg_{tag}",
            [(lx, -0.01, 0.22), (lx, -0.015, 0.11), (lx, -0.02, 0.028)],
            [(0.040, 0.040), (0.027, 0.027), (0.032, 0.032)],
            ring_segs=12,
        )
        foot = make_tapered_tube_obj(
            f"Karoo_Foot_{tag}",
            [(lx, 0.03, 0.018), (lx, -0.04, 0.018), (lx, -0.115, 0.014), (lx, -0.155, 0.008)],
            [(0.034, 0.018), (0.062, 0.017), (0.086, 0.014), (0.070, 0.009)],
            ring_segs=14,
        )
        fused_leg = join_and_voxel_remesh(
            [leg, foot],
            f"Karoo_LegFoot_{tag}",
            voxel_size=0.009,
            smooth_factor=0.50,
            smooth_iters=6,
            target_faces=240,
            clamp_min_z=0.0,
        )
        assign_constant_or_planar_uv(fused_leg, lambda _co, _fn: (0.90, 0.42))
        tag_rigid_bone_weight(fused_leg, f"Leg_{tag}", 1.0)
        leg_objs.append(fused_leg)

    # 6. Pre-tag bone weights BEFORE joining so hat, bill, strap & barrel never detach during animation!
    bone_defs = [
        ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.14)),
        ("Hips", "Root", (0.0, 0.03, 0.22), (0.0, 0.02, 0.34)),
        ("Spine", "Hips", (0.0, 0.02, 0.34), (0.0, -0.06, 0.48)),
        ("Neck", "Spine", (0.0, -0.06, 0.48), (0.0, -0.10, 0.62)),
        ("Head", "Neck", (0.0, -0.10, 0.62), (0.0, -0.11, 0.84)),
        ("Wing_L", "Spine", (0.16, -0.02, 0.38), (0.33, 0.18, 0.44)),
        ("Wing_R", "Spine", (-0.16, -0.02, 0.38), (-0.33, 0.18, 0.44)),
        ("Tail", "Hips", (0.0, 0.20, 0.36), (0.0, 0.38, 0.50)),
        ("Leg_L", "Hips", (0.095, -0.01, 0.20), (0.095, -0.05, 0.01)),
        ("Leg_R", "Hips", (-0.095, -0.01, 0.20), (-0.095, -0.05, 0.01)),
    ]
    skin_smooth_by_bone_segments(body_obj, bone_defs, exclude_bones={"Root", "Leg_L", "Leg_R"})
    tag_rigid_bone_weight(bill_obj, "Head", 1.0)
    tag_rigid_bone_weight(hat_obj, "Head", 1.0)
    for acc in (strap_obj, buckle_obj, saddle_obj, barrel_obj, cork_obj):
        tag_rigid_bone_weight(acc, "Spine", 1.0)

    # Remove temporary torso raycast helper mesh before export
    bpy.data.objects.remove(torso_ref_obj, do_unlink=True)

    all_parts = [body_obj, bill_obj, hat_obj, strap_obj, buckle_obj, saddle_obj, barrel_obj, cork_obj, *leg_objs]
    for p in all_parts:
        p.data.materials.clear()
        p.data.materials.append(mat_main)

    bpy.ops.object.select_all(action="DESELECT")
    for p in all_parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.join()
    karoo_mesh = bpy.context.view_layer.objects.active
    karoo_mesh.name = "KarooMesh"
    decimate_mesh_preserving_uv_weights(karoo_mesh, target_tris=2750)

    arm_obj = create_armature_and_bind("KarooArmature", bone_defs, [karoo_mesh])
    outline_obj = build_rigged_inverted_hull_outline(karoo_mesh, arm_obj, "KarooOutline", 0.0075, mat_outline)
    ground_and_center_meshes([karoo_mesh, outline_obj], arm_obj)

    def pose_idle(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.012 * s2)
        p["Spine"].rotation_euler = (0.035 * s, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.05 * s, 0.04 * s, 0.05 * s)
        p["Head"].rotation_euler = (0.04 * s2, 0.09 * s, -0.06 * s)
        p["Wing_L"].rotation_euler = (0.0, -0.14 * abs(s2), 0.12 * s2)
        p["Wing_R"].rotation_euler = (0.0, 0.14 * abs(s2), -0.12 * s2)
        p["Tail"].rotation_euler = (0.07 * s2, 0.0, 0.16 * s)

    def pose_run(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.035 * abs(s))
        p["Spine"].rotation_euler = (0.16 + 0.05 * s2, 0.0, 0.07 * s)
        p["Neck"].rotation_euler = (0.12 - 0.06 * s2, 0.0, -0.05 * s)
        p["Head"].rotation_euler = (-0.18 + 0.05 * s2, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.08, -0.42 * (0.5 + 0.5 * s2), 0.25 * s2)
        p["Wing_R"].rotation_euler = (0.08, 0.42 * (0.5 + 0.5 * s2), -0.25 * s2)
        p["Leg_L"].rotation_euler = (0.48 * s, 0.0, 0.0)
        p["Leg_R"].rotation_euler = (-0.48 * s, 0.0, 0.0)
        p["Tail"].rotation_euler = (0.14 * s2, 0.0, -0.22 * s)

    bake_pet_nla_clips(arm_obj, [b[0] for b in bone_defs], pose_idle, pose_run)
    return export_pet_glb(KAROO_GLB, [arm_obj, karoo_mesh, outline_obj])


# ---------------------------------------------------------------------------
# PET 2: KUNG-FU DUGONG (`pet_kungfu_dugong.glb`)
# ---------------------------------------------------------------------------
def build_pet_kungfu_dugong(work_dir: Path | None) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = load_or_generate_blender_image("dugong", work_dir)
    mat_main = create_anime_material(
        "Mat_Dugong_Main",
        albedo_tex=tex,
        emissive_tex=tex,
        emissive_strength=0.18,
        roughness=0.50,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_Dugong_Outline",
        base_hex=OUTLINE_HEX,
        roughness=1.0,
        emissive_strength=0.0,
        backface_culling=True,
    )

    # 1. Seamless Chubby Upright Dugong Martial-Artist Body + Raised Kung-Fu Flippers + Tail Fluke Base
    lower_body = make_ellipsoid_obj("D_Lower", (0.0, 0.01, 0.21), (0.215, 0.195, 0.205), flatten_bottom_z=0.005)
    stance_l = make_ellipsoid_obj("D_FootPadL", (0.11, -0.09, 0.055), (0.085, 0.105, 0.055), flatten_bottom_z=0.0)
    stance_r = make_ellipsoid_obj("D_FootPadR", (-0.11, -0.09, 0.055), (0.085, 0.105, 0.055), flatten_bottom_z=0.0)
    tail_base = make_tapered_tube_obj(
        "D_TailFluke",
        [(0.0, 0.11, 0.14), (0.0, 0.22, 0.075), (0.0, 0.31, 0.045)],
        [(0.14, 0.11), (0.13, 0.065), (0.16, 0.035)],
        ring_segs=14,
    )
    chest = make_ellipsoid_obj("D_Chest", (0.0, -0.01, 0.44), (0.195, 0.175, 0.185))
    head = make_ellipsoid_obj("D_Head", (0.0, -0.025, 0.685), (0.185, 0.180, 0.172))
    snout = make_ellipsoid_obj("D_Snout", (0.0, -0.182, 0.642), (0.088, 0.052, 0.056))

    # Raised Kung-Fu Flippers (`Arm_L` high forward guard, `Arm_R` chambered strike!)
    arm_l = make_tapered_tube_obj(
        "D_ArmL",
        [(0.15, -0.01, 0.47), (0.245, -0.09, 0.46), (0.22, -0.22, 0.56), (0.195, -0.28, 0.61)],
        [(0.072, 0.068), (0.058, 0.055), (0.064, 0.044), (0.046, 0.028)],
        ring_segs=14,
    )
    arm_r = make_tapered_tube_obj(
        "D_ArmR",
        [(-0.15, -0.01, 0.46), (-0.245, -0.05, 0.39), (-0.205, -0.17, 0.44), (-0.175, -0.23, 0.47)],
        [(0.072, 0.068), (0.058, 0.055), (0.064, 0.044), (0.046, 0.028)],
        ring_segs=14,
    )

    body_obj = join_and_voxel_remesh(
        [lower_body, stance_l, stance_r, tail_base, chest, head, snout, arm_l, arm_r],
        "Dugong_Body",
        voxel_size=0.013,
        smooth_factor=0.62,
        smooth_iters=11,
        target_faces=1750,
        clamp_min_z=0.0,
    )
    assign_cylindrical_two_island_uv(
        body_obj,
        y_center_fn=lambda z: -0.02 if z > 0.52 else 0.01,
        z_min=0.0,
        z_max=0.86,
        front_box=(0.25, 0.22, 0.52, 0.45),
        back_box=(0.75, 0.22, 0.52, 0.45),
    )
    # Keep raised Kung-Fu flippers (`|x| > 0.145` below head) pure sea-emerald so cheek whiskers never project onto flipper tips!
    bm_duv = bmesh.new()
    bm_duv.from_mesh(body_obj.data)
    uv_d = bm_duv.loops.layers.uv.get("UVMap")
    for f in bm_duv.faces:
        fc = f.calc_center_median()
        if abs(fc.x) > 0.145 and fc.z < 0.64:
            for lp in f.loops:
                lp[uv_d].uv = (0.75, 0.80)
    bm_duv.to_mesh(body_obj.data)
    bm_duv.free()

    # 2. Segmented Dark-Brown Turtle-Like Shell Carapace Fitted Snugly Onto Dugong's Back!
    bvh = BVHTree.FromObject(body_obj, bpy.context.evaluated_depsgraph_get())
    bm_shell = bmesh.new()
    sc = Vector((0.0, 0.145, 0.365))
    srx, srz = 0.232, 0.252
    n_saz = 28
    n_srad = 9
    s_rings_out: list[list[bmesh.types.BMVert]] = []
    s_rings_in: list[list[bmesh.types.BMVert]] = []

    for ir in range(n_srad):
        tr = (ir + 1) / float(n_srad)  # 1/9 near center -> 1.0 at shell rim
        rout: list[bmesh.types.BMVert] = []
        rin: list[bmesh.types.BMVert] = []
        for ia in range(n_saz):
            az = (ia / float(n_saz)) * math.tau
            lx = srx * tr * math.cos(az)
            lz = srz * tr * math.sin(az)
            # Project base point onto Dugong's actual back surface so rim conforms with ZERO gap!
            probe = Vector((sc.x + lx * 0.88, 0.45, sc.z + lz * 0.90))
            hit, _hn, _, _ = bvh.ray_cast(probe, Vector((0.0, -1.0, 0.0)), 0.50)
            base_y = hit.y if hit is not None else (0.14 - 0.05 * (tr * tr))

            dome_h = 0.115 * math.sqrt(max(0.0, 1.0 - (tr * 0.96) ** 2))
            # Rolled outer tortoise carapace rim lip near tr == 1.0 + subtle hexagonal scute facet!
            rim_flare = 0.018 * math.exp(-(((1.0 - tr) / 0.11) ** 2))
            scute_ridge = 0.005 * math.cos(az * 6.0) * math.sin(tr * math.pi)
            p_out = Vector((sc.x + lx * (1.0 + rim_flare * 1.4), base_y + dome_h + rim_flare + scute_ridge, sc.z + lz * (1.0 + rim_flare * 1.4)))
            p_in = Vector((sc.x + lx * 0.88, base_y - 0.018, sc.z + lz * 0.88))
            rout.append(bm_shell.verts.new(p_out))
            rin.append(bm_shell.verts.new(p_in))
        s_rings_out.append(rout)
        s_rings_in.append(rin)

    hit_c, _, _, _ = bvh.ray_cast(Vector((0.0, 0.45, sc.z)), Vector((0.0, -1.0, 0.0)), 0.50)
    cy_base = hit_c.y if hit_c is not None else 0.155
    c_out = bm_shell.verts.new(Vector((0.0, cy_base + 0.120, sc.z)))
    c_in = bm_shell.verts.new(Vector((0.0, cy_base - 0.018, sc.z)))

    for ia in range(n_saz):
        ian = (ia + 1) % n_saz
        bm_shell.faces.new((c_out, s_rings_out[0][ia], s_rings_out[0][ian])).smooth = True
        bm_shell.faces.new((c_in, s_rings_in[0][ian], s_rings_in[0][ia])).smooth = True
        bm_shell.faces.new((s_rings_out[-1][ia], s_rings_out[-1][ian], s_rings_in[-1][ian], s_rings_in[-1][ia])).smooth = True

    for ir in range(n_srad - 1):
        for ia in range(n_saz):
            ian = (ia + 1) % n_saz
            bm_shell.faces.new((s_rings_out[ir][ia], s_rings_out[ir][ian], s_rings_out[ir + 1][ian], s_rings_out[ir + 1][ia])).smooth = True
            bm_shell.faces.new((s_rings_in[ir][ian], s_rings_in[ir][ia], s_rings_in[ir + 1][ia], s_rings_in[ir + 1][ian])).smooth = True

    bmesh.ops.triangulate(bm_shell, faces=list(bm_shell.faces))
    bmesh.ops.recalc_face_normals(bm_shell, faces=list(bm_shell.faces))
    me_shell = bpy.data.meshes.new("Dugong_Carapace_Mesh")
    bm_shell.to_mesh(me_shell)
    bm_shell.free()
    shell_obj = bpy.data.objects.new("Dugong_Carapace", me_shell)
    bpy.context.scene.collection.objects.link(shell_obj)
    assign_constant_or_planar_uv(
        shell_obj,
        lambda co, _fn: (
            0.25 + max(-0.215, min(0.215, (co.x / 0.25) * 0.215)),
            0.25 + max(-0.215, min(0.215, ((co.z - sc.z) / 0.27) * 0.215)),
        ),
    )

    # 3. Cute White Martial Headband (Conformed Forehead Band + Back Knot + Two Fluttering Tails!)
    bm_hb = bmesh.new()
    n_hb = 32
    hb_rings: list[list[bmesh.types.BMVert]] = []
    hb_z = 0.762
    for i in range(n_hb):
        ang = (i / float(n_hb)) * math.tau
        ray_o = Vector((math.cos(ang) * 0.35, math.sin(ang) * 0.35 - 0.025, hb_z))
        inw = (Vector((0.0, -0.025, hb_z)) - ray_o).normalized()
        loc, nrm, _, _ = bvh.ray_cast(ray_o, inw, 0.5)
        if loc is None:
            loc = Vector((math.cos(ang) * 0.165, math.sin(ang) * 0.165 - 0.025, hb_z))
            nrm = -inw
        n_out = nrm.normalized()
        p_bot_in = loc - Vector((0.0, 0.0, 0.022)) - n_out * 0.004
        p_top_in = loc + Vector((0.0, 0.0, 0.022)) - n_out * 0.004
        p_top_out = loc + Vector((0.0, 0.0, 0.021)) + n_out * 0.008
        p_bot_out = loc - Vector((0.0, 0.0, 0.021)) + n_out * 0.008
        hb_rings.append([bm_hb.verts.new(p) for p in (p_bot_in, p_top_in, p_top_out, p_bot_out)])

    for i in range(n_hb):
        inext = (i + 1) % n_hb
        for j in range(4):
            jn = (j + 1) % 4
            bm_hb.faces.new((hb_rings[i][j], hb_rings[i][jn], hb_rings[inext][jn], hb_rings[inext][j])).smooth = True

    bmesh.ops.triangulate(bm_hb, faces=list(bm_hb.faces))
    bmesh.ops.recalc_face_normals(bm_hb, faces=list(bm_hb.faces))
    me_hb = bpy.data.meshes.new("Dugong_Headband_Mesh")
    bm_hb.to_mesh(me_hb)
    bm_hb.free()
    hb_obj = bpy.data.objects.new("Dugong_Headband", me_hb)
    bpy.context.scene.collection.objects.link(hb_obj)

    hb_knot = make_ellipsoid_obj("Dugong_HBKnot", (0.0, 0.145, hb_z), (0.032, 0.028, 0.030), u_seg=12, v_seg=8)
    hb_tail_l = make_tapered_tube_obj(
        "Dugong_HBTailL",
        [(0.015, 0.15, hb_z), (0.085, 0.21, hb_z + 0.02), (0.165, 0.26, hb_z - 0.015)],
        [(0.022, 0.009), (0.026, 0.008), (0.010, 0.004)],
        ring_segs=10,
    )
    hb_tail_r = make_tapered_tube_obj(
        "Dugong_HBTailR",
        [(-0.015, 0.15, hb_z - 0.01), (-0.075, 0.21, hb_z - 0.045), (-0.145, 0.26, hb_z - 0.085)],
        [(0.022, 0.009), (0.025, 0.008), (0.010, 0.004)],
        ring_segs=10,
    )
    for ho in (hb_obj, hb_knot, hb_tail_l, hb_tail_r):
        assign_constant_or_planar_uv(
            ho,
            lambda co, _fn: (
                0.55 + 0.40 * ((math.atan2(co.y + 0.025, co.x) + math.pi) / math.tau),
                0.25 + max(-0.20, min(0.20, (co.z - hb_z) * 3.5)),
            ),
        )

    # 4. Rig, Weights, Outline & Animations
    bone_defs = [
        ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.12)),
        ("Hips", "Root", (0.0, 0.01, 0.15), (0.0, 0.0, 0.32)),
        ("Spine", "Hips", (0.0, 0.0, 0.32), (0.0, -0.01, 0.55)),
        ("Head", "Spine", (0.0, -0.01, 0.55), (0.0, -0.025, 0.84)),
        ("HeadbandTail", "Head", (0.0, 0.145, hb_z), (0.0, 0.27, hb_z - 0.03)),
        ("Arm_L", "Spine", (0.15, -0.01, 0.47), (0.21, -0.26, 0.59)),
        ("Arm_R", "Spine", (-0.15, -0.01, 0.46), (-0.19, -0.21, 0.46)),
        ("TailBase", "Hips", (0.0, 0.12, 0.13), (0.0, 0.31, 0.045)),
    ]
    skin_smooth_by_bone_segments(body_obj, bone_defs, exclude_bones={"Root", "HeadbandTail"})
    tag_rigid_bone_weight(shell_obj, "Spine", 1.0)
    tag_rigid_bone_weight(hb_obj, "Head", 1.0)
    tag_rigid_bone_weight(hb_knot, "Head", 1.0)
    tag_rigid_bone_weight(hb_tail_l, "HeadbandTail", 1.0)
    tag_rigid_bone_weight(hb_tail_r, "HeadbandTail", 1.0)

    all_parts = [body_obj, shell_obj, hb_obj, hb_knot, hb_tail_l, hb_tail_r]
    for p in all_parts:
        p.data.materials.clear()
        p.data.materials.append(mat_main)

    bpy.ops.object.select_all(action="DESELECT")
    for p in all_parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.join()
    dugong_mesh = bpy.context.view_layer.objects.active
    dugong_mesh.name = "KungFuDugongMesh"
    decimate_mesh_preserving_uv_weights(dugong_mesh, target_tris=2650)

    arm_obj = create_armature_and_bind("DugongArmature", bone_defs, [dugong_mesh])
    outline_obj = build_rigged_inverted_hull_outline(dugong_mesh, arm_obj, "KungFuDugongOutline", 0.0075, mat_outline)
    ground_and_center_meshes([dugong_mesh, outline_obj], arm_obj)

    def pose_idle(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.014 * abs(s))
        p["Spine"].rotation_euler = (0.04 * s, 0.0, 0.04 * s)
        p["Head"].rotation_euler = (-0.05 * s, 0.0, -0.05 * s)
        p["HeadbandTail"].rotation_euler = (0.12 * s2, 0.0, 0.16 * s)
        p["Arm_L"].rotation_euler = (0.12 * s2, 0.0, 0.08 * s)
        p["Arm_R"].rotation_euler = (-0.12 * s2, 0.0, -0.08 * s)
        p["TailBase"].rotation_euler = (0.05 * s, 0.0, 0.08 * s)

    def pose_run(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.040 * abs(s))
        p["Spine"].rotation_euler = (0.14 + 0.05 * s2, 0.0, 0.14 * s)
        p["Head"].rotation_euler = (-0.10, 0.0, -0.10 * s)
        p["HeadbandTail"].rotation_euler = (-0.22 + 0.18 * s2, 0.0, -0.24 * s)
        # Rapid alternating Kung-Fu punches while hopping forward!
        p["Arm_L"].rotation_euler = (0.38 * s, 0.0, 0.15 * s)
        p["Arm_R"].rotation_euler = (-0.38 * s, 0.0, 0.15 * s)
        p["TailBase"].rotation_euler = (-0.12 * abs(s), 0.0, -0.14 * s)

    bake_pet_nla_clips(arm_obj, [b[0] for b in bone_defs], pose_idle, pose_run)
    return export_pet_glb(DUGONG_GLB, [arm_obj, dugong_mesh, outline_obj])


# ---------------------------------------------------------------------------
# PET 3: CHIBI ISLAND WHALE LABOON (`pet_laboon_whale.glb`)
# ---------------------------------------------------------------------------
def build_pet_laboon(work_dir: Path | None) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = load_or_generate_blender_image("laboon", work_dir)
    mat_main = create_anime_material(
        "Mat_Laboon_Main",
        albedo_tex=tex,
        emissive_tex=tex,
        emissive_strength=0.18,
        roughness=0.44,
        backface_culling=True,
    )
    # Untextured translucent cyan material (`alpha < 0.92` & `albedo_tex=None`) so Three.js
    # `UniversalAnimeModelLoader.ts` preserves true alpha-blended translucent water VFX!
    mat_spout = create_anime_material(
        "Mat_Laboon_WaterSpout",
        base_hex="#67e8f9",
        emissive_hex="#38bdf8",
        emissive_strength=0.35,
        roughness=0.18,
        alpha=0.66,
        backface_culling=False,
    )
    mat_outline = create_anime_material(
        "Mat_Laboon_Outline",
        base_hex=OUTLINE_HEX,
        roughness=1.0,
        emissive_strength=0.0,
        backface_culling=True,
    )

    # 1. Seamless Chibi Sperm Whale Body + Rounded Forehead + Pectoral Flippers + Upturned Fluke Tail
    forehead_head = make_ellipsoid_obj(
        "L_HeadForehead",
        (0.0, -0.14, 0.36),
        (0.315, 0.345, 0.345),
        flatten_bottom_z=0.015,
    )
    snout_front = make_ellipsoid_obj(
        "L_SnoutDome",
        (0.0, -0.25, 0.38),
        (0.265, 0.245, 0.285),
        flatten_bottom_z=0.03,
    )
    mid_belly = make_ellipsoid_obj(
        "L_MidBody",
        (0.0, 0.08, 0.31),
        (0.275, 0.285, 0.285),
        flatten_bottom_z=0.0,
    )
    peduncle = make_tapered_tube_obj(
        "L_Peduncle",
        [(0.0, 0.18, 0.28), (0.0, 0.35, 0.33), (0.0, 0.47, 0.44), (0.0, 0.54, 0.54)],
        [(0.21, 0.19), (0.135, 0.125), (0.082, 0.075), (0.052, 0.045)],
        ring_segs=16,
    )
    # Broad horizontal crescent whale fluke lobes
    fluke_l = make_tapered_tube_obj(
        "L_FlukeL",
        [(0.0, 0.53, 0.54), (0.11, 0.57, 0.56), (0.22, 0.62, 0.58), (0.27, 0.66, 0.59)],
        [(0.055, 0.026), (0.072, 0.022), (0.052, 0.016), (0.018, 0.008)],
        ring_segs=12,
    )
    fluke_r = make_tapered_tube_obj(
        "L_FlukeR",
        [(0.0, 0.53, 0.54), (-0.11, 0.57, 0.56), (-0.22, 0.62, 0.58), (-0.27, 0.66, 0.59)],
        [(0.055, 0.026), (0.072, 0.022), (0.052, 0.016), (0.018, 0.008)],
        ring_segs=12,
    )
    # Smoothly blended Left (+X) & Right (-X) pectoral flippers
    fin_l = make_tapered_tube_obj(
        "L_FinL",
        [(0.24, -0.05, 0.18), (0.34, 0.01, 0.13), (0.43, 0.08, 0.095), (0.47, 0.13, 0.085)],
        [(0.085, 0.038), (0.078, 0.028), (0.055, 0.020), (0.022, 0.010)],
        ring_segs=12,
    )
    fin_r = make_tapered_tube_obj(
        "L_FinR",
        [(-0.24, -0.05, 0.18), (-0.34, 0.01, 0.13), (-0.43, 0.08, 0.095), (-0.47, 0.13, 0.085)],
        [(0.085, 0.038), (0.078, 0.028), (0.055, 0.020), (0.022, 0.010)],
        ring_segs=12,
    )
    blowhole_lip = make_ellipsoid_obj("L_BlowholeLip", (0.0, -0.12, 0.695), (0.052, 0.048, 0.022), u_seg=14, v_seg=8)

    whale_obj = join_and_voxel_remesh(
        [forehead_head, snout_front, mid_belly, peduncle, fluke_l, fluke_r, fin_l, fin_r, blowhole_lip],
        "LaboonMesh",
        voxel_size=0.014,
        smooth_factor=0.65,
        smooth_iters=12,
        target_faces=2200,
        clamp_min_z=0.0,
    )
    assign_two_cap_azimuthal_uv(
        whale_obj,
        center=(0.0, -0.08, 0.355),
        radii=(0.315, 0.405, 0.340),
        front_disk=(0.35, 0.56, 0.330),
        back_disk=(0.83, 0.76, 0.155),
    )
    whale_obj.data.materials.append(mat_main)

    # 2. Cute Translucent Cyan Water-Spout Fountain Puff on Top!
    sp_stem = make_tapered_tube_obj(
        "L_SpoutStem",
        [(0.0, -0.12, 0.69), (0.0, -0.12, 0.78), (0.0, -0.12, 0.86)],
        [(0.024, 0.024), (0.044, 0.044), (0.068, 0.068)],
        ring_segs=12,
    )
    sp_crown = make_ellipsoid_obj("L_SpoutCrown", (0.0, -0.12, 0.88), (0.092, 0.082, 0.060), u_seg=14, v_seg=10)
    sp_curl_l = make_tapered_tube_obj(
        "L_SpoutCurlL",
        [(0.03, -0.12, 0.86), (0.11, -0.12, 0.91), (0.17, -0.12, 0.86)],
        [(0.035, 0.032), (0.032, 0.028), (0.018, 0.018)],
        ring_segs=10,
    )
    sp_curl_r = make_tapered_tube_obj(
        "L_SpoutCurlR",
        [(-0.03, -0.12, 0.86), (-0.11, -0.12, 0.91), (-0.17, -0.12, 0.86)],
        [(0.035, 0.032), (0.032, 0.028), (0.018, 0.018)],
        ring_segs=10,
    )
    spout_obj = join_and_voxel_remesh(
        [sp_stem, sp_crown, sp_curl_l, sp_curl_r],
        "LaboonWaterSpout",
        voxel_size=0.010,
        smooth_factor=0.60,
        smooth_iters=8,
        target_faces=360,
    )
    spout_obj.data.materials.append(mat_spout)

    # 3. Rig, Weights, Outline & Animations
    bone_defs = [
        ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.14)),
        ("Body", "Root", (0.0, 0.05, 0.28), (0.0, -0.06, 0.34)),
        ("Head", "Body", (0.0, -0.06, 0.34), (0.0, -0.36, 0.38)),
        ("WaterSpout", "Head", (0.0, -0.12, 0.69), (0.0, -0.12, 0.93)),
        ("Fin_L", "Body", (0.24, -0.04, 0.18), (0.46, 0.12, 0.09)),
        ("Fin_R", "Body", (-0.24, -0.04, 0.18), (-0.46, 0.12, 0.09)),
        ("Tail_1", "Body", (0.0, 0.18, 0.29), (0.0, 0.42, 0.39)),
        ("Tail_2", "Tail_1", (0.0, 0.42, 0.39), (0.0, 0.60, 0.56)),
    ]
    skin_smooth_by_bone_segments(whale_obj, bone_defs, exclude_bones={"Root", "WaterSpout"})
    tag_rigid_bone_weight(spout_obj, "WaterSpout", 1.0)
    decimate_mesh_preserving_uv_weights(whale_obj, target_tris=2450)
    decimate_mesh_preserving_uv_weights(spout_obj, target_tris=320)

    arm_obj = create_armature_and_bind("LaboonArmature", bone_defs, [whale_obj, spout_obj])
    outline_obj = build_rigged_inverted_hull_outline(whale_obj, arm_obj, "LaboonOutline", 0.0085, mat_outline)
    ground_and_center_meshes([whale_obj, spout_obj, outline_obj], arm_obj)

    def pose_idle(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Body"].location = (0.0, 0.0, 0.016 * s)
        p["Body"].rotation_euler = (0.04 * s, 0.03 * math.cos(t * math.tau), 0.0)
        p["Head"].rotation_euler = (-0.03 * s, 0.0, 0.04 * s)
        p["Fin_L"].rotation_euler = (0.0, -0.14 * s, 0.08 * s2)
        p["Fin_R"].rotation_euler = (0.0, 0.14 * s, -0.08 * s2)
        p["Tail_1"].rotation_euler = (0.10 * s, 0.0, 0.08 * math.cos(t * math.tau))
        p["Tail_2"].rotation_euler = (0.14 * math.sin(t * math.tau - 0.6), 0.0, 0.0)
        sc = 1.0 + 0.12 * s2
        p["WaterSpout"].scale = (sc, sc, 1.0 + 0.16 * s)

    def pose_run(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        p["Body"].location = (0.0, 0.0, 0.038 * s)
        p["Body"].rotation_euler = (0.12 * c, 0.0, 0.05 * s)
        p["Head"].rotation_euler = (-0.08 * c, 0.0, 0.0)
        p["Fin_L"].rotation_euler = (0.10 * s, -0.32 * s, 0.14 * c)
        p["Fin_R"].rotation_euler = (0.10 * s, 0.32 * s, -0.14 * c)
        p["Tail_1"].rotation_euler = (-0.26 * s, 0.0, 0.0)
        p["Tail_2"].rotation_euler = (-0.34 * math.sin(t * math.tau - 0.55), 0.0, 0.0)
        p["WaterSpout"].scale = (1.0 + 0.14 * abs(s), 1.0 + 0.14 * abs(s), 1.0 + 0.24 * abs(c))

    bake_pet_nla_clips(arm_obj, [b[0] for b in bone_defs], pose_idle, pose_run)
    return export_pet_glb(LABOON_GLB, [arm_obj, whale_obj, spout_obj, outline_obj])


# ---------------------------------------------------------------------------
# PET 4: BEPO (`pet_bepo_bear.glb` — Heart Pirates Kung-Fu Polar Bear)
# ---------------------------------------------------------------------------
def build_pet_bepo(work_dir: Path | None) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = load_or_generate_blender_image("bepo", work_dir)
    mat_main = create_anime_material(
        "Mat_Bepo_Main",
        albedo_tex=tex,
        emissive_tex=tex,
        emissive_strength=0.18,
        roughness=0.55,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_Bepo_Outline",
        base_hex=OUTLINE_HEX,
        roughness=1.0,
        emissive_strength=0.0,
        backface_culling=True,
    )

    # 1. Fluffy Chibi Polar Bear Head + Round Ears + Snout (Fused Seamlessly!)
    head = make_ellipsoid_obj("B_Head", (0.0, -0.015, 0.725), (0.198, 0.185, 0.176))
    cheek_l = make_ellipsoid_obj("B_CheekL", (0.135, -0.075, 0.675), (0.082, 0.078, 0.072))
    cheek_r = make_ellipsoid_obj("B_CheekR", (-0.135, -0.075, 0.675), (0.082, 0.078, 0.072))
    ear_l = make_ellipsoid_obj("B_EarL", (0.155, -0.01, 0.875), (0.068, 0.042, 0.068), rot_deg=(0.0, 18.0, 0.0))
    ear_r = make_ellipsoid_obj("B_EarR", (-0.155, -0.01, 0.875), (0.068, 0.042, 0.068), rot_deg=(0.0, -18.0, 0.0))
    muzzle = make_ellipsoid_obj("B_Muzzle", (0.0, -0.175, 0.688), (0.076, 0.056, 0.058))

    head_obj = join_and_voxel_remesh(
        [head, cheek_l, cheek_r, ear_l, ear_r, muzzle],
        "Bepo_Head",
        voxel_size=0.011,
        smooth_factor=0.62,
        smooth_iters=10,
        target_faces=960,
    )
    assign_two_cap_azimuthal_uv(
        head_obj,
        center=(0.0, -0.015, 0.725),
        radii=(0.205, 0.195, 0.190),
        front_disk=(0.25, 0.75, 0.220),
        back_disk=(0.75, 0.75, 0.210),
    )

    # Glossy 3D Black Bear Nose Button
    nose_obj = make_ellipsoid_obj("Bepo_Nose", (0.0, -0.226, 0.706), (0.028, 0.020, 0.021), u_seg=14, v_seg=10)
    assign_constant_or_planar_uv(
        nose_obj,
        lambda co, _fn: (
            0.945 + max(-0.035, min(0.035, co.x * 1.1)),
            0.950 + max(-0.035, min(0.035, (co.z - 0.706) * 1.3)),
        ),
    )

    # 2. Bright-Orange Heart Pirates Boiler Jumpsuit + Collar + Martial Kung-Fu Sleeves + Boots!
    torso = make_ellipsoid_obj("B_Torso", (0.0, 0.0, 0.39), (0.175, 0.155, 0.185))
    hips = make_ellipsoid_obj("B_Hips", (0.0, 0.005, 0.255), (0.165, 0.145, 0.105))
    collar = make_tapered_tube_obj(
        "B_Collar",
        [(0.0, -0.01, 0.51), (0.0, -0.012, 0.575)],
        [(0.118, 0.112), (0.128, 0.120)],
        ring_segs=18,
    )
    leg_l = make_tapered_tube_obj(
        "B_LegL",
        [(0.095, 0.0, 0.25), (0.112, -0.01, 0.13), (0.118, -0.01, 0.045)],
        [(0.078, 0.076), (0.068, 0.068), (0.066, 0.068)],
        ring_segs=14,
    )
    leg_r = make_tapered_tube_obj(
        "B_LegR",
        [(-0.095, 0.0, 0.25), (-0.112, 0.01, 0.13), (-0.118, 0.01, 0.045)],
        [(0.078, 0.076), (0.068, 0.068), (0.066, 0.068)],
        ring_segs=14,
    )
    boot_l = make_tapered_tube_obj(
        "B_BootL",
        [(0.118, 0.03, 0.032), (0.118, -0.045, 0.032), (0.122, -0.105, 0.026)],
        [(0.062, 0.034), (0.068, 0.036), (0.056, 0.026)],
        ring_segs=14,
    )
    boot_r = make_tapered_tube_obj(
        "B_BootR",
        [(-0.118, 0.04, 0.032), (-0.118, -0.035, 0.032), (-0.122, -0.095, 0.026)],
        [(0.062, 0.034), (0.068, 0.036), (0.056, 0.026)],
        ring_segs=14,
    )

    # Dynamic Kung-Fu Sleeves (Left arm raised high-forward palm strike, Right arm chambered martial guard!)
    sleeve_l = make_tapered_tube_obj(
        "B_SleeveL",
        [(0.145, -0.01, 0.48), (0.235, -0.08, 0.475), (0.225, -0.195, 0.535)],
        [(0.068, 0.068), (0.058, 0.058), (0.056, 0.056)],
        ring_segs=14,
    )
    sleeve_r = make_tapered_tube_obj(
        "B_SleeveR",
        [(-0.145, -0.01, 0.48), (-0.235, -0.04, 0.405), (-0.205, -0.155, 0.435)],
        [(0.068, 0.068), (0.058, 0.058), (0.056, 0.056)],
        ring_segs=14,
    )

    suit_obj = join_and_voxel_remesh(
        [torso, hips, collar, leg_l, leg_r, boot_l, boot_r, sleeve_l, sleeve_r],
        "Bepo_Jumpsuit",
        voxel_size=0.012,
        smooth_factor=0.58,
        smooth_iters=10,
        target_faces=1420,
        clamp_min_z=0.0,
    )
    assign_cylindrical_two_island_uv(
        suit_obj,
        y_center_fn=lambda _z: 0.0,
        z_min=0.0,
        z_max=0.585,
        front_box=(0.25, 0.22, 0.02, 0.45),
        back_box=(0.75, 0.22, 0.02, 0.45),
    )
    # Keep raised kung-fu sleeves (`|x| > 0.135`) below the black neck collar UV band (`v < 0.38`)!
    bm_buv = bmesh.new()
    bm_buv.from_mesh(suit_obj.data)
    uv_b = bm_buv.loops.layers.uv.get("UVMap")
    for f in bm_buv.faces:
        fc = f.calc_center_median()
        if abs(fc.x) > 0.135:
            for lp in f.loops:
                cur_u, cur_v = lp[uv_b].uv
                lp[uv_b].uv = (0.68, min(cur_v, 0.36))
    bm_buv.to_mesh(suit_obj.data)
    bm_buv.free()

    # 3. Fluffy Creamy-White Kung-Fu Polar Bear Paws emerging snugly from jumpsuit cuffs!
    paw_objs: list[bpy.types.Object] = []
    for tag, wrist_pt, palm_pt, sx in (
        ("L", (0.222, -0.205, 0.540), (0.215, -0.265, 0.575), 1.0),
        ("R", (-0.202, -0.165, 0.438), (-0.188, -0.222, 0.465), -1.0),
    ):
        palm = make_ellipsoid_obj(f"B_Palm_{tag}", palm_pt, (0.052, 0.046, 0.054))
        wrist = make_ellipsoid_obj(f"B_Wrist_{tag}", wrist_pt, (0.044, 0.044, 0.044))
        t1 = make_ellipsoid_obj(f"B_Toe1_{tag}", (palm_pt[0] - sx * 0.024, palm_pt[1] - 0.028, palm_pt[2] + 0.032), (0.020, 0.020, 0.022))
        t2 = make_ellipsoid_obj(f"B_Toe2_{tag}", (palm_pt[0], palm_pt[1] - 0.032, palm_pt[2] + 0.038), (0.021, 0.020, 0.023))
        t3 = make_ellipsoid_obj(f"B_Toe3_{tag}", (palm_pt[0] + sx * 0.024, palm_pt[1] - 0.028, palm_pt[2] + 0.030), (0.020, 0.020, 0.022))
        paw = join_and_voxel_remesh(
            [wrist, palm, t1, t2, t3],
            f"Bepo_Paw_{tag}",
            voxel_size=0.0085,
            smooth_factor=0.55,
            smooth_iters=7,
            target_faces=210,
        )
        assign_constant_or_planar_uv(paw, lambda _co, _fn: (0.72, 0.72))
        tag_rigid_bone_weight(paw, f"Forearm_{tag}", 1.0)
        paw_objs.append(paw)

    # 4. Rig, Weights, Outline & Animations
    bone_defs = [
        ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.12)),
        ("Hips", "Root", (0.0, 0.0, 0.22), (0.0, 0.0, 0.33)),
        ("Spine", "Hips", (0.0, 0.0, 0.33), (0.0, -0.01, 0.55)),
        ("Head", "Spine", (0.0, -0.01, 0.55), (0.0, -0.015, 0.90)),
        ("Arm_L", "Spine", (0.14, -0.01, 0.48), (0.23, -0.08, 0.48)),
        ("Forearm_L", "Arm_L", (0.23, -0.08, 0.48), (0.215, -0.27, 0.58)),
        ("Arm_R", "Spine", (-0.14, -0.01, 0.48), (-0.23, -0.04, 0.41)),
        ("Forearm_R", "Arm_R", (-0.23, -0.04, 0.41), (-0.188, -0.22, 0.47)),
        ("Leg_L", "Hips", (0.095, 0.0, 0.24), (0.118, -0.03, 0.02)),
        ("Leg_R", "Hips", (-0.095, 0.0, 0.24), (-0.118, -0.02, 0.02)),
    ]
    skin_smooth_by_bone_segments(suit_obj, bone_defs, exclude_bones={"Root", "Head"})
    tag_rigid_bone_weight(head_obj, "Head", 1.0)
    tag_rigid_bone_weight(nose_obj, "Head", 1.0)

    all_parts = [suit_obj, head_obj, nose_obj, *paw_objs]
    for p in all_parts:
        p.data.materials.clear()
        p.data.materials.append(mat_main)

    bpy.ops.object.select_all(action="DESELECT")
    for p in all_parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = suit_obj
    bpy.ops.object.join()
    bepo_mesh = bpy.context.view_layer.objects.active
    bepo_mesh.name = "BepoMesh"
    decimate_mesh_preserving_uv_weights(bepo_mesh, target_tris=2700)

    arm_obj = create_armature_and_bind("BepoArmature", bone_defs, [bepo_mesh])
    outline_obj = build_rigged_inverted_hull_outline(bepo_mesh, arm_obj, "BepoOutline", 0.0075, mat_outline)
    ground_and_center_meshes([bepo_mesh, outline_obj], arm_obj)

    def pose_idle(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.014 * abs(s))
        p["Spine"].rotation_euler = (0.04 * s, 0.0, 0.04 * s)
        p["Head"].rotation_euler = (-0.04 * s, 0.07 * s, -0.04 * s)
        p["Arm_L"].rotation_euler = (0.08 * s2, 0.0, 0.06 * s)
        p["Forearm_L"].rotation_euler = (0.10 * s2, 0.0, 0.0)
        p["Arm_R"].rotation_euler = (-0.08 * s2, 0.0, -0.06 * s)
        p["Forearm_R"].rotation_euler = (-0.10 * s2, 0.0, 0.0)

    def pose_run(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Hips"].location = (0.0, 0.0, 0.036 * abs(s))
        p["Spine"].rotation_euler = (0.15 + 0.04 * s2, 0.0, 0.12 * s)
        p["Head"].rotation_euler = (-0.12, 0.0, -0.08 * s)
        p["Arm_L"].rotation_euler = (0.36 * s, 0.0, 0.12 * s)
        p["Forearm_L"].rotation_euler = (0.22 * abs(s), 0.0, 0.0)
        p["Arm_R"].rotation_euler = (-0.36 * s, 0.0, 0.12 * s)
        p["Forearm_R"].rotation_euler = (0.22 * abs(s), 0.0, 0.0)
        p["Leg_L"].rotation_euler = (-0.42 * s, 0.0, 0.0)
        p["Leg_R"].rotation_euler = (0.42 * s, 0.0, 0.0)

    bake_pet_nla_clips(arm_obj, [b[0] for b in bone_defs], pose_idle, pose_run)
    return export_pet_glb(BEPO_GLB, [arm_obj, bepo_mesh, outline_obj])


# ---------------------------------------------------------------------------
# PET 5: GOLDEN BUSTER CALL DEN DEN MUSHI (`pet_denden_gold.glb`)
# ---------------------------------------------------------------------------
def build_pet_denden_gold(work_dir: Path | None) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = load_or_generate_blender_image("denden_gold", work_dir)
    mat_gold = create_anime_material(
        "Mat_DenDenGold_Main",
        albedo_tex=tex,
        emissive_tex=tex,
        emissive_strength=0.22,
        roughness=0.28,
        metallic=0.68,
        backface_culling=True,
    )
    mat_outline = create_anime_material(
        "Mat_DenDenGold_Outline",
        base_hex=OUTLINE_HEX,
        roughness=1.0,
        emissive_strength=0.0,
        backface_culling=True,
    )

    # 1. Seamless Golden Snail Foot, Ruffled Mantle Skirt, Head & Upright Eye-Stalk Stems!
    foot_wave = make_tapered_tube_obj(
        "DD_Foot",
        [(0.0, -0.35, 0.045), (0.0, -0.18, 0.065), (0.0, 0.04, 0.075), (0.0, 0.25, 0.055), (0.0, 0.38, 0.025)],
        [(0.135, 0.050), (0.185, 0.072), (0.215, 0.085), (0.175, 0.062), (0.085, 0.028)],
        ring_segs=18,
    )
    # Ruffled golden snail skirt wave pads resting cleanly at Z = 0.0
    ruffles: list[bpy.types.Object] = []
    for iy, y_pos in enumerate((-0.26, -0.10, 0.06, 0.22)):
        w_x = 0.205 if iy in (1, 2) else 0.165
        for sx in (-1.0, 1.0):
            ruffles.append(
                make_ellipsoid_obj(
                    f"DD_Ruffle_{iy}_{int(sx)}",
                    (sx * w_x * 0.78, y_pos, 0.028),
                    (0.068, 0.082, 0.030),
                    flatten_bottom_z=0.0,
                    u_seg=12,
                    v_seg=8,
                )
            )
    mantle = make_ellipsoid_obj("DD_Mantle", (0.0, 0.05, 0.165), (0.175, 0.225, 0.115))
    head_neck = make_tapered_tube_obj(
        "DD_HeadNeck",
        [(0.0, -0.14, 0.10), (0.0, -0.24, 0.185), (0.0, -0.275, 0.285)],
        [(0.135, 0.105), (0.125, 0.115), (0.118, 0.108)],
        ring_segs=16,
    )
    face_dome = make_ellipsoid_obj("DD_FaceDome", (0.0, -0.28, 0.275), (0.128, 0.115, 0.112))
    stalk_l = make_tapered_tube_obj(
        "DD_StalkL",
        [(0.065, -0.265, 0.34), (0.088, -0.265, 0.45), (0.098, -0.265, 0.55)],
        [(0.034, 0.034), (0.025, 0.025), (0.026, 0.026)],
        ring_segs=12,
    )
    stalk_r = make_tapered_tube_obj(
        "DD_StalkR",
        [(-0.065, -0.265, 0.34), (-0.088, -0.265, 0.45), (-0.098, -0.265, 0.55)],
        [(0.034, 0.034), (0.025, 0.025), (0.026, 0.026)],
        ring_segs=12,
    )

    snail_body = join_and_voxel_remesh(
        [foot_wave, *ruffles, mantle, head_neck, face_dome, stalk_l, stalk_r],
        "DenDen_SnailBody",
        voxel_size=0.011,
        smooth_factor=0.62,
        smooth_iters=10,
        target_faces=1250,
        clamp_min_z=0.0,
    )
    # Map pure 24K golden treasure sheen across entire snail foot/mantle/stalks first,
    # then project cute snail mouth & rosy cheeks ONLY onto the front snail face (`y < -0.20, z in [0.16..0.38]`)!
    assign_constant_or_planar_uv(
        snail_body,
        lambda co, _fn: (
            0.16 + max(-0.08, min(0.08, co.x * 0.25)),
            0.36 + max(-0.08, min(0.08, (co.z - 0.18) * 0.22)),
        ),
    )
    assign_two_cap_azimuthal_uv(
        snail_body,
        center=(0.0, -0.245, 0.275),
        radii=(0.135, 0.145, 0.125),
        front_disk=(0.25, 0.25, 0.205),
        back_disk=(0.16, 0.36, 0.04),
        vertex_filter=lambda fc: (fc.y < -0.205 and 0.155 < fc.z < 0.39),
    )

    # 2. Large Expressive Den Den Mushi Round Anime Eyeballs on Top of Stalks!
    eye_objs: list[bpy.types.Object] = []
    for sx, tag in ((1.0, "L"), (-1.0, "R")):
        ec = (sx * 0.100, -0.265, 0.595)
        eye = make_ellipsoid_obj(f"DenDen_Eye_{tag}", ec, (0.064, 0.064, 0.066), u_seg=20, v_seg=14)
        assign_two_cap_azimuthal_uv(
            eye,
            center=ec,
            radii=(0.064, 0.064, 0.066),
            front_disk=(0.75, 0.75, 0.220),
            back_disk=(0.25, 0.25, 0.06),
        )
        tag_rigid_bone_weight(eye, f"EyeStalk_{tag}", 1.0)
        eye_objs.append(eye)

    # 3. True 3D Sculpted Planispiral Golden Nautilus/Snail Shell!
    # Coils 2.35 turns in the sagittal `(Y, Z)` plane around center `(0.0, 0.065, 0.395)`!
    bm_sh = bmesh.new()
    sh_c = Vector((0.0, 0.065, 0.395))
    n_steps = 58
    ring_s = 18
    sh_rings: list[list[bmesh.types.BMVert]] = []
    max_turns = 2.35
    for i in range(n_steps):
        u_sp = i / float(n_steps - 1)  # 0 at inner apex -> 1 at wide shell aperture!
        ang = u_sp * max_turns * math.tau + math.radians(115.0)
        # Archimedean-logarithmic hybrid spiral radius & tube cross-section
        r_orbit = 0.022 + 0.175 * (u_sp ** 1.28)
        r_tube_yz = 0.018 + 0.092 * (u_sp ** 1.25)
        r_tube_x = 0.036 + 0.145 * (u_sp ** 1.08)

        radial = Vector((0.0, math.cos(ang), math.sin(ang)))
        center_pt = sh_c + radial * r_orbit
        ring: list[bmesh.types.BMVert] = []
        for j in range(ring_s):
            phi = (j / float(ring_s)) * math.tau
            # Slight raised spiral whorl ribbing!
            whorl_rib = 1.0 + 0.04 * math.cos(u_sp * math.tau * 14.0)
            pos = center_pt + radial * (math.cos(phi) * r_tube_yz * whorl_rib) + Vector((math.sin(phi) * r_tube_x * whorl_rib, 0.0, 0.0))
            ring.append(bm_sh.verts.new(pos))
        sh_rings.append(ring)

    for i in range(n_steps - 1):
        for j in range(ring_s):
            jn = (j + 1) % ring_s
            bm_sh.faces.new((sh_rings[i][j], sh_rings[i][jn], sh_rings[i + 1][jn], sh_rings[i + 1][j])).smooth = True

    cap0 = bm_sh.verts.new(sh_c)
    last_c = sum((v.co for v in sh_rings[-1]), Vector((0.0, 0.0, 0.0))) / float(ring_s)
    cap1 = bm_sh.verts.new(last_c)
    for j in range(ring_s):
        jn = (j + 1) % ring_s
        bm_sh.faces.new((sh_rings[0][jn], sh_rings[0][j], cap0)).smooth = True
        bm_sh.faces.new((sh_rings[-1][j], sh_rings[-1][jn], cap1)).smooth = True

    bmesh.ops.triangulate(bm_sh, faces=list(bm_sh.faces))
    bmesh.ops.recalc_face_normals(bm_sh, faces=list(bm_sh.faces))
    me_sh = bpy.data.meshes.new("DenDen_GoldShell_Mesh")
    bm_sh.to_mesh(me_sh)
    bm_sh.free()
    shell_obj = bpy.data.objects.new("DenDen_GoldShell", me_sh)
    bpy.context.scene.collection.objects.link(shell_obj)
    assign_constant_or_planar_uv(
        shell_obj,
        lambda co, _fn: (
            0.25 + max(-0.195, min(0.195, ((co.y - sh_c.y) / 0.32) * 0.195)),
            0.75 + max(-0.195, min(0.195, ((co.z - sh_c.z) / 0.32) * 0.195)),
        ),
    )

    # 4. Circular Golden Rotary Dial Medallion Mounted Snugly on Left (+X) Flank of Shell!
    dial_center = Vector((0.158, 0.045, 0.395))
    dial_obj = make_tapered_tube_obj(
        "DenDen_RotaryDial",
        [(0.115, 0.045, 0.395), (0.165, 0.045, 0.395), (0.180, 0.045, 0.395)],
        [(0.125, 0.125), (0.120, 0.120), (0.105, 0.105)],
        ring_segs=24,
    )
    assign_constant_or_planar_uv(
        dial_obj,
        lambda co, _fn: (
            0.75 + max(-0.18, min(0.18, (-(co.y - dial_center.y) / 0.122) * 0.18)),
            0.28 + max(-0.18, min(0.18, ((co.z - dial_center.z) / 0.122) * 0.18)),
        ),
    )

    # 5. Contoured Side-Upper Saddle-Bracket + Ornate Golden Telephone Receiver Handset + Coiled Cord!
    # Mounted on Right-Upper (`-X / +Z`) flank of the golden shell at a dashing 28-deg angle so BOTH
    # the rotary dial (`+X`), handset receiver (`-X/+Z`), spiral shell, and twin eye-stalks pop!
    saddle_plate = make_ellipsoid_obj(
        "DenDen_SaddlePlate",
        (-0.105, 0.055, 0.565),
        (0.085, 0.145, 0.038),
        rot_deg=(0.0, -32.0, 0.0),
        u_seg=16,
        v_seg=10,
    )
    fork_f = make_tapered_tube_obj(
        "DenDen_CradleForkF",
        [(-0.115, -0.045, 0.575), (-0.155, -0.045, 0.635)],
        [(0.022, 0.022), (0.030, 0.018)],
        ring_segs=10,
    )
    fork_b = make_tapered_tube_obj(
        "DenDen_CradleForkB",
        [(-0.115, 0.155, 0.575), (-0.155, 0.155, 0.635)],
        [(0.022, 0.022), (0.030, 0.018)],
        ring_segs=10,
    )
    for so in (saddle_plate, fork_f, fork_b):
        assign_constant_or_planar_uv(so, lambda _co, _fn: (0.68, 0.045))
        tag_rigid_bone_weight(so, "Shell", 1.0)

    # Ornate Vintage Golden Telephone Receiver Handset cradled snugly in the forks!
    hs_handle = make_tapered_tube_obj(
        "DenDen_HandsetBar",
        [
            (-0.165, -0.115, 0.630),
            (-0.172, -0.055, 0.658),
            (-0.176, 0.055, 0.672),
            (-0.172, 0.165, 0.658),
            (-0.165, 0.225, 0.630),
        ],
        [(0.024, 0.024), (0.028, 0.028), (0.032, 0.032), (0.028, 0.028), (0.024, 0.024)],
        ring_segs=14,
    )
    # Flared bell earpiece & mouthpiece cups!
    cup_f = make_tapered_tube_obj(
        "DenDen_HandsetCupF",
        [(-0.165, -0.110, 0.635), (-0.140, -0.135, 0.590), (-0.128, -0.148, 0.568)],
        [(0.028, 0.028), (0.058, 0.058), (0.064, 0.064)],
        ring_segs=16,
    )
    cup_b = make_tapered_tube_obj(
        "DenDen_HandsetCupB",
        [(-0.165, 0.220, 0.635), (-0.140, 0.245, 0.590), (-0.128, 0.258, 0.568)],
        [(0.028, 0.028), (0.058, 0.058), (0.064, 0.064)],
        ring_segs=16,
    )
    cord_pts = [
        (-0.135, 0.245, 0.565),
        (-0.155, 0.295, 0.490),
        (-0.145, 0.290, 0.390),
        (-0.125, 0.245, 0.295),
        (-0.095, 0.195, 0.225),
    ]
    cord_obj = make_tapered_tube_obj(
        "DenDen_Cord",
        cord_pts,
        [(0.014, 0.014)] * len(cord_pts),
        ring_segs=10,
    )
    for ho in (hs_handle, cord_obj):
        assign_constant_or_planar_uv(ho, lambda _co, _fn: (0.72, 0.045))
        tag_rigid_bone_weight(ho, "Handset", 1.0)
    for cup in (cup_f, cup_b):
        assign_constant_or_planar_uv(
            cup,
            lambda co, _fn: (0.94, 0.045) if co.z < 0.578 else (0.72, 0.045),
        )
        tag_rigid_bone_weight(cup, "Handset", 1.0)

    # 6. Rig, Weights, Outline & Animations
    bone_defs = [
        ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.08)),
        ("Body", "Root", (0.0, 0.05, 0.06), (0.0, -0.14, 0.12)),
        ("Head", "Body", (0.0, -0.14, 0.12), (0.0, -0.28, 0.32)),
        ("EyeStalk_L", "Head", (0.065, -0.265, 0.33), (0.10, -0.265, 0.63)),
        ("EyeStalk_R", "Head", (-0.065, -0.265, 0.33), (-0.10, -0.265, 0.63)),
        ("Shell", "Body", (0.0, 0.065, 0.16), (0.0, 0.065, 0.56)),
        ("Handset", "Shell", (-0.155, 0.055, 0.60), (-0.175, 0.055, 0.69)),
    ]
    skin_smooth_by_bone_segments(snail_body, bone_defs, exclude_bones={"Root", "Shell", "Handset"})
    tag_rigid_bone_weight(shell_obj, "Shell", 1.0)
    tag_rigid_bone_weight(dial_obj, "Shell", 1.0)

    all_parts = [
        snail_body,
        *eye_objs,
        shell_obj,
        dial_obj,
        saddle_plate,
        fork_f,
        fork_b,
        hs_handle,
        cup_f,
        cup_b,
        cord_obj,
    ]
    for p in all_parts:
        p.data.materials.clear()
        p.data.materials.append(mat_gold)

    bpy.ops.object.select_all(action="DESELECT")
    for p in all_parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = snail_body
    bpy.ops.object.join()
    denden_mesh = bpy.context.view_layer.objects.active
    denden_mesh.name = "GoldenDenDenMesh"
    decimate_mesh_preserving_uv_weights(denden_mesh, target_tris=2800)

    arm_obj = create_armature_and_bind("DenDenArmature", bone_defs, [denden_mesh])
    outline_obj = build_rigged_inverted_hull_outline(denden_mesh, arm_obj, "GoldenDenDenOutline", 0.0068, mat_outline)
    ground_and_center_meshes([denden_mesh, outline_obj], arm_obj)

    def pose_idle(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        # Purupuru~ Purupuru~ high-frequency transceiver handset ring jiggle!
        ring = math.sin(t * math.tau * 6.0) * max(0.0, math.sin(t * math.tau))
        p["Body"].scale = (1.0 + 0.02 * s, 1.0 - 0.015 * s, 1.0 + 0.02 * s)
        p["Head"].rotation_euler = (0.05 * s, 0.0, 0.05 * math.cos(t * math.tau))
        p["EyeStalk_L"].rotation_euler = (0.09 * s, 0.07 * s2, 0.06 * s)
        p["EyeStalk_R"].rotation_euler = (-0.07 * s, -0.07 * s2, -0.06 * s)
        p["Shell"].rotation_euler = (0.025 * s, 0.02 * s2, 0.0)
        p["Handset"].rotation_euler = (0.06 * ring, 0.08 * ring, 0.0)
        p["Handset"].location = (0.0, 0.0, 0.008 * abs(ring))

    def pose_run(p: dict, t: float) -> None:
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        p["Body"].location = (0.0, 0.0, 0.022 * abs(s))
        p["Body"].scale = (1.0 - 0.04 * s, 1.0 + 0.06 * s, 1.0 - 0.03 * s)
        p["Head"].rotation_euler = (0.14 + 0.06 * c, 0.0, 0.06 * s)
        p["EyeStalk_L"].rotation_euler = (0.16 + 0.10 * s, 0.0, 0.08 * c)
        p["EyeStalk_R"].rotation_euler = (0.16 - 0.10 * s, 0.0, -0.08 * c)
        p["Shell"].rotation_euler = (0.07 * c, 0.05 * s, 0.0)
        p["Handset"].rotation_euler = (0.09 * s, 0.06 * c, 0.0)

    bake_pet_nla_clips(arm_obj, [b[0] for b in bone_defs], pose_idle, pose_run)
    return export_pet_glb(DENDEN_GLB, [arm_obj, denden_mesh, outline_obj])


# ---------------------------------------------------------------------------
# 3. CYCLES 5-PANEL VERIFICATION RENDERER & CONTACT SHEET STITCHER
# ---------------------------------------------------------------------------
def enable_cycles_inverted_hull_outlines() -> None:
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "Outline" in obj.name:
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        if "WaterSpout" in mat.name:
            nt = mat.node_tree
            out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if out and bsdf:
                transp = nt.nodes.new("ShaderNodeBsdfTransparent")
                mix = nt.nodes.new("ShaderNodeMixShader")
                mix.inputs["Fac"].default_value = 0.68
                nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
                nt.links.new(bsdf.outputs["BSDF"], mix.inputs[2])
                nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
            continue
        if "Outline" not in mat.name:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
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
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def import_glb_instance_at(
    glb_path: Path,
    tag: str,
    loc: tuple[float, float, float],
    yaw_deg: float,
    scale: float = 1.0,
) -> None:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    added = [o for o in (set(bpy.data.objects) - before) if o.parent is None]
    anchor = bpy.data.objects.new(f"Anchor_{tag}", None)
    bpy.context.scene.collection.objects.link(anchor)
    for o in added:
        o.parent = anchor
    anchor.location = Vector(loc)
    anchor.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
    anchor.scale = (scale, scale, scale)


def render_single_pet_panel(
    glb_path: Path,
    out_png: Path,
    res_x: int,
    res_y: int,
    bg_rgba: tuple[float, float, float, float],
    front_yaw: float = -12.0,
    rear_yaw: float = 132.0,
    cam_dist: float = 2.05,
    target_z: float = 0.43,
    spread_override: float | None = None,
) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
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

    world = bpy.data.worlds.new("PetPreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = bg_rgba
        bg.inputs[1].default_value = 1.15

    # Subtle studio pedestal floor disc under both views
    bm_fl = bmesh.new()
    bmesh.ops.create_circle(bm_fl, cap_ends=True, cap_tris=True, segments=36, radius=1.35)
    for v in bm_fl.verts:
        v.co.z = -0.002
    me_fl = bpy.data.meshes.new("StudioFloor_Mesh")
    bm_fl.to_mesh(me_fl)
    bm_fl.free()
    fl_obj = bpy.data.objects.new("StudioFloor", me_fl)
    scene.collection.objects.link(fl_obj)
    mat_fl = create_anime_material(
        "Mat_StudioFloor",
        base_hex="#1e293b",
        roughness=0.85,
        emissive_strength=0.0,
        backface_culling=False,
    )
    fl_obj.data.materials.append(mat_fl)

    # Import Main Hero Front/Slight-3/4 View (left-center) + Rear-Side 3/4 Accessory View (right)!
    spread = spread_override if spread_override is not None else (0.36 if res_x < 650 else 0.48)
    import_glb_instance_at(glb_path, "HeroFront", (-spread * 0.72, -0.06, 0.0), yaw_deg=front_yaw, scale=1.0)
    import_glb_instance_at(glb_path, "SideBack", (spread * 1.05, 0.18, 0.0), yaw_deg=rear_yaw, scale=0.82)
    enable_cycles_inverted_hull_outlines()

    lights = [
        ("KeySun", (-0.42, -1.0, 0.78), 2.85, (1.0, 0.98, 0.94)),
        ("FillSun", (0.85, -0.82, 0.35), 1.45, (0.88, 0.94, 1.0)),
        ("RimSun", (0.12, 1.0, 0.60), 1.75, (1.0, 0.93, 0.97)),
    ]
    for lname, dvec, energy, col in lights:
        ld = bpy.data.lights.new(lname, type="SUN")
        ld.energy = energy
        ld.color = col
        ld.angle = math.radians(18.0)
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = (-Vector(dvec)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("PetCam")
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new("PetCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    cam_obj.location = Vector((0.04, -cam_dist, target_z + 0.20))
    aim_dir = Vector((0.04, 0.02, target_z)) - cam_obj.location
    cam_obj.rotation_euler = aim_dir.to_track_quat("-Z", "Y").to_euler()

    out_png.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"[Cycles] Rendered panel: {out_png.name} ({res_x}x{res_y})", flush=True)


def render_all_5_panels(work_dir: Path) -> None:
    work_dir.mkdir(parents=True, exist_ok=True)
    # Top row: 3 panels summing to 1600x500 (533 + 534 + 533); Bottom row: 2 panels summing to 1600x500 (800 + 800)!
    specs = [
        ("panel_1_karoo.png", KAROO_GLB, 533, 500, (0.12, 0.17, 0.32, 1.0), -14.0, 130.0, 2.18, 0.44, 0.38),
        ("panel_2_dugong.png", DUGONG_GLB, 534, 500, (0.11, 0.21, 0.26, 1.0), -12.0, 136.0, 2.12, 0.43, 0.36),
        ("panel_3_laboon.png", LABOON_GLB, 533, 500, (0.14, 0.23, 0.38, 1.0), -18.0, 118.0, 2.55, 0.43, 0.47),
        ("panel_4_bepo.png", BEPO_GLB, 800, 500, (0.16, 0.15, 0.28, 1.0), -12.0, 138.0, 2.48, 0.45, 0.52),
        ("panel_5_denden.png", DENDEN_GLB, 800, 500, (0.14, 0.11, 0.24, 1.0), -18.0, 118.0, 2.34, 0.36, 0.52),
    ]
    for fname, glb, rx, ry, bg, fy, ryaw, cdist, tz, spr in specs:
        render_single_pet_panel(glb, work_dir / fname, rx, ry, bg, fy, ryaw, cdist, tz, spr)


def audit_exported_glbs() -> list[dict]:
    """Audits every exported `.glb` file's binary JSON chunk (animations, tris, materials, size)."""
    results: list[dict] = []
    for glb_path in (KAROO_GLB, DUGONG_GLB, LABOON_GLB, BEPO_GLB, DENDEN_GLB):
        if not glb_path.exists():
            raise FileNotFoundError(f"Missing exported GLB: {glb_path}")
        raw = glb_path.read_bytes()
        magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
        if magic != b"glTF":
            raise ValueError(f"Invalid GLB header in {glb_path}")
        json_len, json_type = struct.unpack_from("<II", raw, 12)
        gltf = json.loads(raw[20 : 20 + json_len].decode("utf-8"))

        anim_names = [a.get("name", "") for a in gltf.get("animations", [])]
        accessors = gltf.get("accessors", [])
        tris = 0
        min_y = 1e9
        max_y = -1e9
        for mesh in gltf.get("meshes", []):
            is_outline = "outline" in mesh.get("name", "").lower()
            for prim in mesh.get("primitives", []):
                idx_acc = accessors[prim["indices"]]
                tris += idx_acc["count"] // 3
                pos_idx = prim.get("attributes", {}).get("POSITION")
                if pos_idx is not None and not is_outline:
                    p_acc = accessors[pos_idx]
                    if "min" in p_acc and "max" in p_acc:
                        min_y = min(min_y, p_acc["min"][1])
                        max_y = max(max_y, p_acc["max"][1])

        outline_mats = [
            m for m in gltf.get("materials", [])
            if "outline" in m.get("name", "").lower()
        ]
        outline_frontside = all(not m.get("doubleSided", False) for m in outline_mats)
        rec = {
            "file": glb_path.name,
            "size_kb": round(len(raw) / 1024.0, 1),
            "tris": tris,
            "animations": anim_names,
            "has_idle_and_run": ("idle" in [n.lower() for n in anim_names]) and ("run" in [n.lower() for n in anim_names]),
            "outline_frontside": outline_frontside,
        }
        print(f"[GLB-Audit] {rec}", flush=True)
        if not (3500 <= tris <= 6500):
            raise RuntimeError(f"{glb_path.name} triangle count {tris} outside strict 3500..6500 budget!")
        if not rec["has_idle_and_run"]:
            raise RuntimeError(f"{glb_path.name} missing required 'idle'/'run' clips! Found: {anim_names}")
        results.append(rec)
    return results


def stitch_5_panel_contact_sheet(work_dir: Path, out_sheet: Path) -> None:
    """Stitches the 5 Cycles renders into a crisp 1600x1000 5-panel contact sheet with PIL."""
    if not HAS_PIL:
        raise RuntimeError("PIL (Pillow) is required for --stitch-sheet")

    sheet = Image.new("RGBA", (1600, 1000), (15, 23, 42, 255))
    placements = [
        ("panel_1_karoo.png", 0, 0, "1. KAROO (pet_karoo_duck.glb)"),
        ("panel_2_dugong.png", 533, 0, "2. KUNG-FU DUGONG (pet_kungfu_dugong.glb)"),
        ("panel_3_laboon.png", 1067, 0, "3. CHIBI LABOON (pet_laboon_whale.glb)"),
        ("panel_4_bepo.png", 0, 500, "4. BEPO — HEART PIRATES (pet_bepo_bear.glb)"),
        ("panel_5_denden.png", 800, 500, "5. GOLDEN DEN DEN MUSHI (pet_denden_gold.glb)"),
    ]

    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
    except Exception:
        font = ImageFont.load_default()

    for fname, px, py, title in placements:
        p_img = Image.open(work_dir / fname).convert("RGBA")
        sheet.paste(p_img, (px, py))
        # Subtle dark translucent badge pill at top-left of each panel
        tw = int(draw.textlength(title, font=font)) if hasattr(draw, "textlength") else len(title) * 9
        draw.rounded_rectangle(
            [px + 10, py + 10, px + 26 + tw, py + 38],
            radius=7,
            fill=(15, 23, 42, 205),
            outline=(250, 204, 21, 220),
            width=2,
        )
        draw.text((px + 18, py + 15), title, fill=(254, 249, 195, 255), font=font)

    # Crisp 4px white/gold panel divider borders
    draw.line([(0, 500), (1600, 500)], fill=(255, 255, 255, 255), width=4)
    draw.line([(533, 0), (533, 500)], fill=(255, 255, 255, 255), width=4)
    draw.line([(1067, 0), (1067, 500)], fill=(255, 255, 255, 255), width=4)
    draw.line([(800, 500), (800, 1000)], fill=(255, 255, 255, 255), width=4)

    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(out_sheet, format="PNG")
    print(f"[ContactSheet] Saved 1600x1000 5-panel preview: {out_sheet}", flush=True)


# ---------------------------------------------------------------------------
# CLI ENTRYPOINT
# ---------------------------------------------------------------------------
def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]

    work_dir = Path("/tmp/pets_batch1_anime_work")
    out_sheet = DEFAULT_CONTACT_SHEET

    for i, arg in enumerate(argv):
        if arg == "--work-dir" and i + 1 < len(argv):
            work_dir = Path(argv[i + 1])
        elif arg == "--contact-sheet" and i + 1 < len(argv):
            out_sheet = Path(argv[i + 1])

    do_gen_tex = "--generate-textures" in argv
    do_build = "--build-glbs" in argv
    do_render = "--render-panels" in argv
    do_stitch = "--stitch-sheet" in argv
    do_verify = "--verify-glbs" in argv

    # Default standalone Blender run (`blender --background --python scripts/build_pets_anime_batch1.py`)
    if HAS_BPY and not any((do_gen_tex, do_build, do_render, do_stitch, do_verify)):
        do_build = True
        do_render = "--no-preview" not in argv

    if do_gen_tex:
        generate_all_textures_to_dir(work_dir)

    if do_build:
        if not HAS_BPY:
            raise RuntimeError("--build-glbs must be executed inside Blender 4.2+")
        m1 = build_pet_karoo(work_dir)
        m2 = build_pet_kungfu_dugong(work_dir)
        m3 = build_pet_laboon(work_dir)
        m4 = build_pet_bepo(work_dir)
        m5 = build_pet_denden_gold(work_dir)
        print("[Batch1-Summary]", json.dumps([m1, m2, m3, m4, m5], indent=2), flush=True)

    if do_render:
        if not HAS_BPY:
            raise RuntimeError("--render-panels must be executed inside Blender 4.2+")
        render_all_5_panels(work_dir)

    if do_verify:
        audit_exported_glbs()

    if do_stitch:
        stitch_5_panel_contact_sheet(work_dir, out_sheet)


if __name__ == "__main__":
    main()
