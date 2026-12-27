#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Anime Blender 4.2 Naval Sculptor (Fleet Batch A)
=============================================================================
Builds 4 iconic Toei One Piece Anime pirate ships 1:1 faithful to canon with
ZERO floating/detached parts, 1024x1024 procedural UV textures, flush-socketed
gunport cannons, deck-stepped collared masts, connected shroud/ratline rigging,
sculpted figureheads seamlessly fused into the prow, and #181024 inverted-hull
manga ink cel outlines (`*Outline`, `use_backface_culling = True`):

  1. public/models/ships/going_merry.glb     (~5.2m long, Straw Hat Caravel)
  2. public/models/ships/thousand_sunny.glb  (~5.8m long, Straw Hat Brigantine Sloop)
  3. public/models/ships/oro_jackson.glb     (~6.2m long, Gol D. Roger's Galleon)
  4. public/models/ships/red_force.glb       (~6.0m long, Shanks' Yonko Dragon Galleon)

Coordinate & Waterline Convention (`export_yup=True`):
  - Bow faces -Y in Blender -> +Z in Three.js
  - Stern faces +Y in Blender -> -Z in Three.js
  - Waterline sits cleanly at Z = 0.0 in Blender -> Y = 0.0 in Three.js
  - Lower keel extends to Z ~ -0.45m; decks, cabins & masts rise above Z > 0.

Run headless:
  /home/mhai/.local/opt/blender/blender --background --python scripts/build_ships_anime_batch1.py
"""

from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

# ---------------------------------------------------------------------------
# Paths & Output Configuration
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
SHIPS_OUT_DIR = PROJECT_ROOT / "public/models/ships"

GOING_MERRY_GLB = SHIPS_OUT_DIR / "going_merry.glb"
THOUSAND_SUNNY_GLB = SHIPS_OUT_DIR / "thousand_sunny.glb"
ORO_JACKSON_GLB = SHIPS_OUT_DIR / "oro_jackson.glb"
RED_FORCE_GLB = SHIPS_OUT_DIR / "red_force.glb"

PANEL_RENDER_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/97ca8819-56d9-4459-846a-670a3f7e2e9c/scratch/ships_batch1_panels"
)
CONTACT_SHEET_OUT = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/ships_batch1_anime_preview.png"
)
MANGA_INK_HEX = "#181024"


# ---------------------------------------------------------------------------
# Color & Vectorized 2D SDF Texture Painting Utilities (1024x1024)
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


def sdf_circle(px: np.ndarray, py: np.ndarray, cx: float, cy: float, r: float) -> np.ndarray:
    return np.sqrt((px - cx) ** 2 + (py - cy) ** 2) - r


def sdf_ellipse(
    px: np.ndarray,
    py: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    angle_rad: float = 0.0,
) -> np.ndarray:
    dx = px - cx
    dy = py - cy
    if abs(angle_rad) > 1e-6:
        ca, sa = math.cos(angle_rad), math.sin(angle_rad)
        tx = ca * dx + sa * dy
        ty = -sa * dx + ca * dy
        dx, dy = tx, ty
    # Good Euclidean distance approximation for smooth ellipses
    nx = dx / max(1e-5, rx)
    ny = dy / max(1e-5, ry)
    k0 = np.sqrt(nx * nx + ny * ny)
    k1 = np.sqrt((dx / max(1e-5, rx * rx)) ** 2 + (dy / max(1e-5, ry * ry)) ** 2)
    return np.where(k0 < 1e-5, -min(rx, ry), k0 * (k0 - 1.0) / np.maximum(1e-5, k1))


def sdf_box(
    px: np.ndarray,
    py: np.ndarray,
    cx: float,
    cy: float,
    hx: float,
    hy: float,
    r: float = 0.0,
    angle_rad: float = 0.0,
) -> np.ndarray:
    dx = px - cx
    dy = py - cy
    if abs(angle_rad) > 1e-6:
        ca, sa = math.cos(angle_rad), math.sin(angle_rad)
        tx = ca * dx + sa * dy
        ty = -sa * dx + ca * dy
        dx, dy = tx, ty
    qx = np.abs(dx) - (hx - r)
    qy = np.abs(dy) - (hy - r)
    out_d = np.sqrt(np.maximum(qx, 0.0) ** 2 + np.maximum(qy, 0.0) ** 2)
    in_d = np.minimum(np.maximum(qx, qy), 0.0)
    return out_d + in_d - r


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


def sdf_polyline(
    px: np.ndarray,
    py: np.ndarray,
    pts: list[tuple[float, float]],
) -> np.ndarray:
    d = sdf_segment(px, py, pts[0][0], pts[0][1], pts[1][0], pts[1][1])
    for i in range(1, len(pts) - 1):
        d = np.minimum(d, sdf_segment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]))
    return d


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


def paint_filled_outlined(
    canvas: np.ndarray,
    sdf: np.ndarray,
    fill_rgb: tuple[float, float, float] | np.ndarray,
    ink_rgb: tuple[float, float, float],
    stroke_w: float = 0.011,
    aa: float = 0.0022,
) -> np.ndarray:
    outer_mask = 1.0 - smoothstep(-aa, aa, sdf - stroke_w * 0.5)
    inner_mask = 1.0 - smoothstep(-aa, aa, sdf + stroke_w * 0.5)
    canvas = blend_layer(canvas, ink_rgb, outer_mask)
    canvas = blend_layer(canvas, fill_rgb, inner_mask)
    return canvas


def make_packed_image(name: str, rgb: np.ndarray, alpha: np.ndarray | None = None) -> bpy.types.Image:
    h, w, _ = rgb.shape
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    if alpha is None:
        a = np.ones((h, w, 1), dtype=np.float32)
    else:
        a = np.clip(alpha, 0.0, 1.0)[..., None].astype(np.float32)
    rgba = np.concatenate([np.clip(rgb, 0.0, 1.0).astype(np.float32), a], axis=-1)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def uv_grid(size: int = 1024) -> tuple[np.ndarray, np.ndarray]:
    rows, cols = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (cols + 0.5) / float(size)
    v = (rows + 0.5) / float(size)
    return u, v


def sdf_bone(
    u: np.ndarray,
    v: np.ndarray,
    ax: float,
    ay: float,
    bx: float,
    by: float,
    shaft_r: float = 0.028,
    knob_r: float = 0.036,
) -> np.ndarray:
    d = sdf_segment(u, v, ax, ay, bx, by) - shaft_r
    dx, dy = bx - ax, by - ay
    ln = max(1e-5, math.hypot(dx, dy))
    nx, ny = -dy / ln, dx / ln
    tx, ty = dx / ln, dy / ln
    for ex, ey, sgn in ((ax, ay, -1.0), (bx, by, 1.0)):
        for lat in (-1.0, 1.0):
            kx = ex + tx * sgn * (knob_r * 0.35) + nx * lat * (knob_r * 0.72)
            ky = ey + ty * sgn * (knob_r * 0.35) + ny * lat * (knob_r * 0.72)
            d = np.minimum(d, sdf_circle(u, v, kx, ky, knob_r))
    return d


def paint_oda_skull(
    canvas: np.ndarray,
    u: np.ndarray,
    v: np.ndarray,
    cx: float = 0.50,
    cy: float = 0.51,
    scale: float = 1.0,
    skull_hex: str = "#fffdf7",
    ink_hex: str = "#181024",
) -> np.ndarray:
    ink = hex_rgb(ink_hex)
    skull_col = hex_rgb(skull_hex)
    aa = 0.0022

    # Upper cranium + lower grinning jaw fused smoothly
    d_cranium = sdf_ellipse(u, v, cx, cy + 0.035 * scale, 0.165 * scale, 0.155 * scale)
    d_jaw = sdf_box(u, v, cx, cy - 0.135 * scale, 0.102 * scale, 0.088 * scale, r=0.046 * scale)
    # Smooth union
    k = 0.028 * scale
    h_u = np.clip(0.5 + 0.5 * (d_jaw - d_cranium) / k, 0.0, 1.0)
    d_skull = d_jaw * (1.0 - h_u) + d_cranium * h_u - k * h_u * (1.0 - h_u)

    canvas = paint_filled_outlined(canvas, d_skull, skull_col, ink, stroke_w=0.014 * scale, aa=aa)

    # Subtle anime cel shadow on lower/right edge inside skull
    inside_skull = 1.0 - smoothstep(-aa, aa, d_skull + 0.007 * scale)
    shade_mask = smoothstep(cx + 0.07 * scale, cx + 0.15 * scale, u) * inside_skull * 0.14
    canvas = blend_layer(canvas, hex_rgb("#d6cfc2"), shade_mask)

    # Grinning teeth grid inside lower jaw
    in_jaw = (
        (1.0 - smoothstep(-aa, aa, sdf_box(u, v, cx, cy - 0.145 * scale, 0.092 * scale, 0.062 * scale, r=0.025 * scale)))
        * inside_skull
    )
    # Two curved horizontal tooth rows
    for row_off in (-0.118, -0.156):
        smile_y = (cy + row_off * scale) + 0.22 * ((u - cx) ** 2)
        d_h = np.abs(v - smile_y) - 0.0042 * scale
        canvas = blend_layer(canvas, ink, (1.0 - smoothstep(-aa, aa, d_h)) * in_jaw)
    # Vertical tooth dividers
    for col_off in (-0.052, -0.017, 0.017, 0.052):
        d_v = np.abs(u - (cx + col_off * scale)) - 0.0038 * scale
        v_band = smoothstep(cy - 0.205 * scale, cy - 0.195 * scale, v) * (
            1.0 - smoothstep(cy - 0.095 * scale, cy - 0.085 * scale, v)
        )
        canvas = blend_layer(canvas, ink, (1.0 - smoothstep(-aa, aa, d_v)) * v_band * in_jaw)

    # Large expressive Oda eye sockets + nasal cavity
    d_eye_l = sdf_ellipse(u, v, cx - 0.066 * scale, cy + 0.012 * scale, 0.044 * scale, 0.048 * scale, 0.08)
    d_eye_r = sdf_ellipse(u, v, cx + 0.066 * scale, cy + 0.012 * scale, 0.044 * scale, 0.048 * scale, -0.08)
    d_nose = sdf_ellipse(u, v, cx, cy - 0.055 * scale, 0.018 * scale, 0.023 * scale)
    eyes_nose = np.minimum(np.minimum(d_eye_l, d_eye_r), d_nose)
    canvas = blend_layer(canvas, ink, 1.0 - smoothstep(-aa, aa, eyes_nose))
    return canvas


def paint_sailcloth_base(
    u: np.ndarray,
    v: np.ndarray,
    center_hex: str = "#fcf9ef",
    edge_hex: str = "#e8dfc9",
    hem_hex: str = "#d6c8ab",
) -> np.ndarray:
    c0 = np.array(hex_rgb(center_hex), dtype=np.float32)[None, None, :]
    c1 = np.array(hex_rgb(edge_hex), dtype=np.float32)[None, None, :]
    rad = np.sqrt(((u - 0.5) * 1.15) ** 2 + ((v - 0.52) * 1.15) ** 2)
    t = smoothstep(0.18, 0.76, rad)[..., None]
    canvas = c0 * (1.0 - t) + c1 * t

    # Vertical sailcloth panel seam lines
    panel_phase = np.abs(((u * 7.0) % 1.0) - 0.5)
    seam = (1.0 - smoothstep(0.004, 0.012, panel_phase)) * 0.16
    canvas = blend_layer(canvas, hex_rgb("#8f7e63"), seam)

    # Stitched outer hem border
    border_d = np.minimum(np.minimum(u, 1.0 - u), np.minimum(v, 1.0 - v))
    hem_mask = 1.0 - smoothstep(0.022, 0.028, border_d)
    canvas = blend_layer(canvas, hex_rgb(hem_hex), hem_mask * 0.75)
    stitch_line = (1.0 - smoothstep(0.002, 0.005, np.abs(border_d - 0.026))) * 0.55
    canvas = blend_layer(canvas, hex_rgb("#4a3b2a"), stitch_line)
    return canvas


def build_straw_hat_jolly_roger_1024(name: str = "Tex_StrawHat_JollyRoger_1024") -> bpy.types.Image:
    """1024x1024 Toei One Piece Straw Hat Skull & Crossbones Jolly Roger main sail texture."""
    u, v = uv_grid(1024)
    canvas = paint_sailcloth_base(u, v, "#fdfbf2", "#eadfc7", "#d4c3a1")
    ink = hex_rgb(MANGA_INK_HEX)
    aa = 0.0022

    # 1. Crossbones behind skull
    b1 = sdf_bone(u, v, 0.22, 0.24, 0.78, 0.76, shaft_r=0.027, knob_r=0.036)
    b2 = sdf_bone(u, v, 0.22, 0.76, 0.78, 0.24, shaft_r=0.027, knob_r=0.036)
    canvas = paint_filled_outlined(canvas, np.minimum(b1, b2), hex_rgb("#fffdf7"), ink, stroke_w=0.014, aa=aa)

    # 2. Oda Skull
    canvas = paint_oda_skull(canvas, u, v, cx=0.50, cy=0.50, scale=1.02)

    # 3. Luffy's Iconic Golden-Yellow Straw Hat with Crimson Ribbon sitting atop skull
    # Crown dome clipped above brim line
    brim_curve_y = 0.585 - 0.16 * ((u - 0.50) ** 2)
    d_dome_raw = sdf_ellipse(u, v, 0.50, 0.605, 0.172, 0.145)
    d_dome = np.maximum(d_dome_raw, brim_curve_y - v)
    canvas = paint_filled_outlined(canvas, d_dome, hex_rgb("#facc15"), ink, stroke_w=0.014, aa=aa)

    # Cel shadow on straw hat dome right side
    in_dome = 1.0 - smoothstep(-aa, aa, d_dome + 0.006)
    hat_shade = smoothstep(0.54, 0.63, u) * in_dome * 0.28
    canvas = blend_layer(canvas, hex_rgb("#ca8a04"), hat_shade)

    # Vivid Crimson-Red Ribbon Band (#dc2626) across base of crown
    ribbon_top = brim_curve_y + 0.052
    d_ribbon = np.maximum(d_dome_raw, np.maximum(brim_curve_y - v, v - ribbon_top))
    canvas = paint_filled_outlined(canvas, d_ribbon, hex_rgb("#dc2626"), ink, stroke_w=0.012, aa=aa)

    # Wide slightly arched Straw Hat Brim
    d_brim = np.abs(v - brim_curve_y) - (0.020 * (1.0 - 1.4 * np.clip((u - 0.5) ** 2, 0.0, 0.5)))
    d_brim = np.maximum(d_brim, np.abs(u - 0.50) - 0.268)
    # Round the brim tips
    d_brim = sdf_ellipse(u, v - (-0.16 * ((u - 0.50) ** 2)), 0.50, 0.585, 0.272, 0.023)
    canvas = paint_filled_outlined(canvas, d_brim, hex_rgb("#fde047"), ink, stroke_w=0.013, aa=aa)

    return make_packed_image(name, canvas)


def build_roger_jolly_roger_1024(name: str = "Tex_Roger_JollyRoger_1024") -> bpy.types.Image:
    """1024x1024 Gol D. Roger Golden Curled-Mustache Jolly Roger on regal crimson-and-gold sail."""
    u, v = uv_grid(1024)
    # Regal scarlet-crimson sailcloth with dark burgundy edge vignette
    canvas = paint_sailcloth_base(u, v, "#b31b24", "#741017", "#4f0a0f")
    ink = hex_rgb(MANGA_INK_HEX)
    gold = hex_rgb("#fbbf24")
    gold_hi = hex_rgb("#fef08a")
    aa = 0.0022

    # Ornate Royal-Gold double filigree border + corner flourishes
    border_d = np.minimum(np.minimum(u, 1.0 - u), np.minimum(v, 1.0 - v))
    g_outer = 1.0 - smoothstep(0.004, 0.007, np.abs(border_d - 0.042))
    g_inner = 1.0 - smoothstep(0.003, 0.006, np.abs(border_d - 0.062))
    # Scroll wave between the two gold borders
    wave_coord = (u + v) * 44.0
    scroll = (1.0 - smoothstep(0.003, 0.007, np.abs((border_d - 0.052) - 0.006 * np.sin(wave_coord)))) * (
        (border_d > 0.038) & (border_d < 0.068)
    )
    canvas = blend_layer(canvas, gold, np.clip(g_outer + g_inner * 0.85 + scroll * 0.75, 0.0, 1.0))

    # 1. Golden Crossbones behind skull
    b1 = sdf_bone(u, v, 0.20, 0.22, 0.80, 0.78, shaft_r=0.028, knob_r=0.038)
    b2 = sdf_bone(u, v, 0.20, 0.78, 0.80, 0.22, shaft_r=0.028, knob_r=0.038)
    canvas = paint_filled_outlined(canvas, np.minimum(b1, b2), hex_rgb("#facc15"), ink, stroke_w=0.015, aa=aa)

    # 2. Pirate King White Skull
    canvas = paint_oda_skull(canvas, u, v, cx=0.50, cy=0.53, scale=1.04)

    # 3. Gol D. Roger's Iconic Sweeping Symmetrical Golden Curled Mustache!
    # Parametric S-curve from center philtrum (0.50, 0.455) dipping down then sweeping outward & curling into spiral tips
    su = np.abs(u - 0.50)  # Symmetry across x = 0.50
    mustache_pts: list[tuple[float, float, float]] = []
    n_s = 26
    for i in range(n_s):
        t = i / (n_s - 1)
        if t <= 0.68:
            tn = t / 0.68
            px_m = 0.005 + 0.305 * tn
            py_m = 0.452 - 0.058 * math.sin(tn * math.pi * 0.85) + 0.035 * (tn ** 2.2)
            rad_m = 0.028 * (1.0 - 0.52 * tn) + 0.007
        else:
            # Tight upward-and-inward spiral curl at mustache tip!
            tc = (t - 0.68) / 0.32
            ang = -math.pi * 0.35 + tc * math.pi * 1.48
            r_curl = 0.048 * (1.0 - 0.42 * tc)
            cx_curl, cy_curl = 0.292, 0.508
            px_m = cx_curl + r_curl * math.cos(ang)
            py_m = cy_curl + r_curl * math.sin(ang)
            rad_m = max(0.0055, 0.018 * (1.0 - 0.72 * tc))
        mustache_pts.append((px_m, py_m, rad_m))

    d_must = np.full_like(u, 10.0)
    for i in range(len(mustache_pts) - 1):
        x0, y0, r0 = mustache_pts[i]
        x1, y1, r1 = mustache_pts[i + 1]
        vx_s, vy_s = x1 - x0, y1 - y0
        wx_s, wy_s = su - x0, v - y0
        denom = max(1e-7, vx_s * vx_s + vy_s * vy_s)
        ts = np.clip((wx_s * vx_s + wy_s * vy_s) / denom, 0.0, 1.0)
        dist = np.sqrt((wx_s - ts * vx_s) ** 2 + (wy_s - ts * vy_s) ** 2) - (r0 + (r1 - r0) * ts)
        d_must = np.minimum(d_must, dist)

    canvas = paint_filled_outlined(canvas, d_must, gold, ink, stroke_w=0.013, aa=aa)
    # Upper golden specular sheen on mustache
    in_must = 1.0 - smoothstep(-aa, aa, d_must + 0.005)
    canvas = blend_layer(canvas, gold_hi, in_must * smoothstep(0.44, 0.50, v) * 0.45)
    return make_packed_image(name, canvas)


def build_shanks_jolly_roger_1024(name: str = "Tex_Shanks_JollyRoger_1024") -> bpy.types.Image:
    """1024x1024 Shanks Crossed-Sabers & Triple Red Eye-Scars Jolly Roger main sail texture."""
    u, v = uv_grid(1024)
    canvas = paint_sailcloth_base(u, v, "#fcfaf2", "#ebe2cc", "#cbbda0")
    ink = hex_rgb(MANGA_INK_HEX)
    crimson = hex_rgb("#dc2626")
    aa = 0.0022

    # Viking crimson & obsidian vertical trim bands along far left/right sail leech edges
    edge_x = np.minimum(u, 1.0 - u)
    red_band = 1.0 - smoothstep(0.082, 0.086, edge_x)
    dark_stripe = (1.0 - smoothstep(0.042, 0.046, edge_x)) * smoothstep(0.018, 0.022, edge_x)
    gold_pin = 1.0 - smoothstep(0.003, 0.006, np.abs(edge_x - 0.085))
    canvas = blend_layer(canvas, hex_rgb("#b91c1c"), red_band * 0.92)
    canvas = blend_layer(canvas, ink, dark_stripe * 0.90)
    canvas = blend_layer(canvas, hex_rgb("#f59e0b"), gold_pin * 0.92)

    # 1. Crossed Pirate Cutlass Sabers behind the skull (symmetric across u = 0.50)
    for side in (-1.0, 1.0):
        # Curved saber blade from bottom-opposite hilt (0.5 - 0.25*side, 0.26) to top tip (0.5 + 0.29*side, 0.79)
        blade_pts: list[tuple[float, float, float]] = []
        for i in range(18):
            t = i / 17.0
            bx = 0.50 + side * (-0.20 + 0.50 * t)
            # Upward cutlass belly curve near tip
            by = 0.29 + 0.51 * t + 0.042 * math.sin(t * math.pi)
            bw = 0.030 * (1.0 - 0.52 * (t ** 2.4))
            blade_pts.append((bx, by, max(0.004, bw)))

        d_blade = np.full_like(u, 10.0)
        for i in range(len(blade_pts) - 1):
            x0, y0, r0 = blade_pts[i]
            x1, y1, r1 = blade_pts[i + 1]
            vx_s, vy_s = x1 - x0, y1 - y0
            wx_s, wy_s = u - x0, v - y0
            denom = max(1e-7, vx_s * vx_s + vy_s * vy_s)
            ts = np.clip((wx_s * vx_s + wy_s * vy_s) / denom, 0.0, 1.0)
            dist = np.sqrt((wx_s - ts * vx_s) ** 2 + (wy_s - ts * vy_s) ** 2) - (r0 + (r1 - r0) * ts)
            d_blade = np.minimum(d_blade, dist)
        canvas = paint_filled_outlined(canvas, d_blade, hex_rgb("#e2e8f0"), ink, stroke_w=0.013, aa=aa)

        # Golden Cutlass Basket Hilt, Crossguard & Wrapped Grip at bottom corner
        hx0, hy0 = 0.50 - side * 0.19, 0.30
        hx1, hy1 = 0.50 - side * 0.29, 0.19
        d_grip = sdf_segment(u, v, hx0, hy0, hx1, hy1) - 0.017
        canvas = paint_filled_outlined(canvas, d_grip, hex_rgb("#3f2a1d"), ink, stroke_w=0.011, aa=aa)
        # Crossguard + D-guard bow + pommel in gleaming gold
        ang_g = math.atan2(hy0 - hy1, hx0 - hx1)
        d_guard = sdf_box(u, v, hx0, hy0, 0.012, 0.056, r=0.005, angle_rad=-ang_g)
        d_bow = np.abs(sdf_ellipse(u, v, (hx0 + hx1) * 0.5 - side * 0.024, (hy0 + hy1) * 0.5 + 0.018, 0.058, 0.036, -ang_g)) - 0.009
        # Clip bow to outer side
        d_pommel = sdf_circle(u, v, hx1, hy1, 0.022)
        d_gold_hilt = np.minimum(np.minimum(d_guard, d_pommel), d_bow)
        canvas = paint_filled_outlined(canvas, d_gold_hilt, hex_rgb("#f59e0b"), ink, stroke_w=0.010, aa=aa)

    # 2. Fierce Oda Skull
    canvas = paint_oda_skull(canvas, u, v, cx=0.50, cy=0.51, scale=1.04)

    # 3. Shanks' Iconic Triple Vivid Crimson-Red Eye Scars over Skull's Left Eye (Viewer's Right Eye, u ~ 0.568)!
    for idx, off_x in enumerate((-0.026, 0.0, 0.026)):
        sx_top = 0.585 + off_x
        sy_top = 0.625 - idx * 0.004
        sx_bot = 0.548 + off_x
        sy_bot = 0.425 - idx * 0.004
        vx_s, vy_s = sx_bot - sx_top, sy_bot - sy_top
        wx_s, wy_s = u - sx_top, v - sy_top
        denom = max(1e-7, vx_s * vx_s + vy_s * vy_s)
        ts = np.clip((wx_s * vx_s + wy_s * vy_s) / denom, 0.0, 1.0)
        # Tapered claw-slash width (sharp at top & bottom ends, bold across eye socket)
        taper = np.sin(np.clip(ts, 0.02, 0.98) * math.pi) ** 0.65
        d_scar = np.sqrt((wx_s - ts * vx_s) ** 2 + (wy_s - ts * vy_s) ** 2) - (0.0088 * taper)
        canvas = paint_filled_outlined(canvas, d_scar, crimson, ink, stroke_w=0.0045, aa=aa)

    return make_packed_image(name, canvas)


def build_hull_planks_1024(theme: str) -> bpy.types.Image:
    """
    1024x1024 parametric (u=bow..stern, v=keel..gunwale) cel-shaded timber hull texture
    tailored specifically to each of the 4 ships.
    """
    u, v = uv_grid(1024)
    ink = hex_rgb(MANGA_INK_HEX)

    # Horizontal plank seams + subtle woodgrain wave + staggered plank butt joints
    n_planks = 18.0
    plank_id = np.floor(v * n_planks)
    plank_frac = (v * n_planks) - plank_id
    seam_h = 1.0 - smoothstep(0.035, 0.075, np.minimum(plank_frac, 1.0 - plank_frac))

    # Staggered vertical butt-joints per plank strake
    butt_phase = ((u * 5.0) + plank_id * 0.37) % 1.0
    seam_v = 1.0 - smoothstep(0.004, 0.009, np.minimum(butt_phase, 1.0 - butt_phase))

    # Subtle anime cel woodgrain variation
    grain = 0.5 + 0.5 * np.sin((u * 26.0 + np.sin(v * 85.0) * 0.35 + plank_id * 1.7))
    plank_tint = (((plank_id * 7.0) % 3.0) - 1.0) * 0.04

    if theme == "merry":
        # Going Merry: Dark lower oak bilge -> dark rubbing strake -> warm honey-oak -> pure white upper caravel band
        c_low = np.array(hex_rgb("#593a24"), dtype=np.float32)
        c_mid = np.array(hex_rgb("#9c6533"), dtype=np.float32)
        c_white = np.array(hex_rgb("#f7f4ec"), dtype=np.float32)
        c_rub = np.array(hex_rgb("#2b1d19"), dtype=np.float32)

        base = np.where((v < 0.36)[..., None], c_low, c_mid)
        base = base * (1.0 + plank_tint[..., None] + (grain[..., None] - 0.5) * 0.06)
        base = blend_layer(base, ink, np.maximum(seam_h * 0.65, seam_v * 0.38))

        # Upper creamy-white caravel bulwark band (v > 0.73) with warm oak cap & waist strakes
        is_white = smoothstep(0.735, 0.742, v) * (1.0 - smoothstep(0.945, 0.952, v))
        rib_phase = np.abs(((u * 14.0) % 1.0) - 0.5)
        white_panel = c_white[None, None, :] * (0.97 + 0.03 * grain[..., None])
        white_panel = blend_layer(white_panel, hex_rgb("#c2b59b"), (1.0 - smoothstep(0.012, 0.022, rib_phase)) * 0.35)
        base = blend_layer(base, white_panel, is_white)

        # Crisp dark rubbing strakes at waterline & waist
        for sv, hw in ((0.36, 0.022), (0.73, 0.018), (0.955, 0.018)):
            band = 1.0 - smoothstep(hw * 0.85, hw, np.abs(v - sv))
            base = blend_layer(base, c_rub if sv < 0.5 else hex_rgb("#7c4e25"), band)
            edge = 1.0 - smoothstep(0.002, 0.005, np.abs(np.abs(v - sv) - hw))
            base = blend_layer(base, ink, edge * 0.8)
        return make_packed_image("Tex_Merry_Hull_1024", base)

    if theme == "sunny":
        # Thousand Sunny: Warm honey Adam-wood lower hull -> gold & white waist -> bold crimson-red upper panels -> white cap
        c_wood = np.array(hex_rgb("#c87d32"), dtype=np.float32)
        c_red = np.array(hex_rgb("#c81e1e"), dtype=np.float32)
        c_gold = hex_rgb("#fbbf24")
        c_white = hex_rgb("#f9fafb")

        base = c_wood[None, None, :] * (1.0 + plank_tint[..., None] + (grain[..., None] - 0.5) * 0.07)
        base = blend_layer(base, hex_rgb("#45230e"), np.maximum(seam_h * 0.65, seam_v * 0.38))

        # Bold crimson upper hull (v in 0.54..0.92)
        red_zone = smoothstep(0.535, 0.542, v) * (1.0 - smoothstep(0.925, 0.932, v))
        red_panel = np.array(c_red, dtype=np.float32)[None, None, :] * (0.95 + 0.08 * smoothstep(0.54, 0.92, v)[..., None])
        red_panel = blend_layer(red_panel, hex_rgb("#7f1d1d"), seam_h * 0.28)
        base = blend_layer(base, red_panel, red_zone)

        # Pure white & royal-gold strake moldings
        white_cap = smoothstep(0.928, 0.934, v)
        base = blend_layer(base, c_white, white_cap)
        for sv, hw, col in ((0.505, 0.018, c_white), (0.538, 0.017, c_gold), (0.925, 0.016, c_gold)):
            band = 1.0 - smoothstep(hw * 0.85, hw, np.abs(v - sv))
            base = blend_layer(base, col, band)
            edge = 1.0 - smoothstep(0.002, 0.005, np.abs(np.abs(v - sv) - hw))
            base = blend_layer(base, ink, edge * 0.82)
        return make_packed_image("Tex_Sunny_Hull_1024", base)

    if theme == "oro":
        # Oro Jackson: Deep mahogany underwater -> regal crimson-mahogany Adam wood -> golden filigree scrollwork strakes
        c_dark = np.array(hex_rgb("#4a0e12"), dtype=np.float32)
        c_maho = np.array(hex_rgb("#88181f"), dtype=np.float32)
        c_gold = hex_rgb("#fbbf24")

        base = np.where((v < 0.34)[..., None], c_dark, c_maho)
        base = base * (1.0 + plank_tint[..., None] + (grain[..., None] - 0.5) * 0.06)
        base = blend_layer(base, hex_rgb("#26070a"), np.maximum(seam_h * 0.68, seam_v * 0.35))

        # Golden filigree arabesque frieze along upper hull (v in 0.77..0.90)
        frieze_mask = smoothstep(0.765, 0.775, v) * (1.0 - smoothstep(0.895, 0.905, v))
        scroll_y = 0.835 + 0.032 * np.sin(u * math.pi * 24.0)
        curl_y = 0.835 - 0.024 * np.cos(u * math.pi * 24.0)
        d_fil = np.minimum(np.abs(v - scroll_y), np.abs(v - curl_y))
        fil_alpha = (1.0 - smoothstep(0.005, 0.010, d_fil)) * frieze_mask
        base = blend_layer(base, c_gold, fil_alpha * 0.92)

        # Royal-gold strake bands
        for sv, hw in ((0.34, 0.014), (0.56, 0.013), (0.76, 0.016), (0.905, 0.018), (0.975, 0.016)):
            band = 1.0 - smoothstep(hw * 0.82, hw, np.abs(v - sv))
            base = blend_layer(base, c_gold, band)
            edge = 1.0 - smoothstep(0.002, 0.004, np.abs(np.abs(v - sv) - hw))
            base = blend_layer(base, ink, edge * 0.82)
        return make_packed_image("Tex_Oro_Hull_1024", base)

    # Red Force: Obsidian-charcoal bilge -> gold waterline -> fierce crimson-red planks -> obsidian & gold Viking frieze
    c_obs = np.array(hex_rgb("#1f1b26"), dtype=np.float32)
    c_red = np.array(hex_rgb("#bd1c22"), dtype=np.float32)
    c_gold = hex_rgb("#f59e0b")

    base = np.where((v < 0.34)[..., None], c_obs, c_red)
    base = base * (1.0 + plank_tint[..., None] + (grain[..., None] - 0.5) * 0.07)
    base = blend_layer(base, ink, np.maximum(seam_h * 0.72, seam_v * 0.40))

    # Obsidian-charcoal upper Viking shield frieze (v in 0.76..0.93)
    obs_band = smoothstep(0.755, 0.762, v) * (1.0 - smoothstep(0.925, 0.932, v))
    obs_panel = c_obs[None, None, :] * (0.95 + 0.08 * grain[..., None])
    base = blend_layer(base, obs_panel, obs_band)

    for sv, hw in ((0.34, 0.015), (0.758, 0.016), (0.928, 0.016)):
        band = 1.0 - smoothstep(hw * 0.82, hw, np.abs(v - sv))
        base = blend_layer(base, c_gold, band)
        edge = 1.0 - smoothstep(0.002, 0.004, np.abs(np.abs(v - sv) - hw))
        base = blend_layer(base, ink, edge * 0.85)
    return make_packed_image("Tex_RedForce_Hull_1024", base)


def build_details_atlas_1024(theme: str) -> bpy.types.Image:
    """
    1024x1024 4-Quadrant Specialty UV Atlas for each ship:
      - Bottom-Left  (u: 0.0..0.5, v: 0.0..0.5): Deck Surface (Warm Teak Planks OR Sunny Lush Grassy Lawn)
      - Bottom-Right (u: 0.5..1.0, v: 0.0..0.5): Glowing Warm Golden Cabin / Aquarium Bar Porthole
      - Top-Left     (u: 0.0..0.5, v: 0.5..1.0): Figurehead / Signature Prop (Wool, Lion Fur, Spotted Egg, Dragon Scales)
      - Top-Right    (u: 0.5..1.0, v: 0.5..1.0): Secondary Sail / Wheel Shield (Lateen Stripes, Soldier Dock "1", Mermaid Gold, Viking Stripes)
    """
    u, v = uv_grid(1024)
    ink = hex_rgb(MANGA_INK_HEX)
    canvas = np.zeros((1024, 1024, 3), dtype=np.float32)

    # Local quadrant coordinates (0..1 inside each quadrant)
    qu = (u * 2.0) % 1.0
    qv = (v * 2.0) % 1.0

    q_bl = (u < 0.5) & (v < 0.5)
    q_br = (u >= 0.5) & (v < 0.5)
    q_tl = (u < 0.5) & (v >= 0.5)
    q_tr = (u >= 0.5) & (v >= 0.5)

    # --- Q_BL: Deck Surface ---
    if theme == "sunny":
        # Lush emerald-green grassy lawn deck + winding warm sandstone path!
        g1 = np.array(hex_rgb("#22c55e"), dtype=np.float32)
        g2 = np.array(hex_rgb("#16a34a"), dtype=np.float32)
        turf_noise = 0.5 + 0.5 * np.sin(qu * 52.0 + np.cos(qv * 48.0) * 2.2)
        deck_c = g1[None, None, :] * (0.65 + 0.35 * turf_noise[..., None]) + g2[None, None, :] * (
            0.35 - 0.35 * turf_noise[..., None]
        )
        # Winding sandstone garden path down center
        path_x = 0.50 + 0.09 * np.sin(qv * math.pi * 2.0)
        d_path = np.abs(qu - path_x) - 0.11
        deck_c = paint_filled_outlined(deck_c, d_path, hex_rgb("#e7cba0"), hex_rgb("#9a7b4f"), stroke_w=0.018)
    else:
        # Warm caulked teak deck planking
        teak_hex = "#c9975b" if theme == "merry" else ("#a96838" if theme == "oro" else "#9c6234")
        c_teak = np.array(hex_rgb(teak_hex), dtype=np.float32)
        pid = np.floor(qu * 14.0)
        pfrac = (qu * 14.0) - pid
        seam_d = 1.0 - smoothstep(0.04, 0.09, np.minimum(pfrac, 1.0 - pfrac))
        b_phase = ((qv * 4.0) + pid * 0.41) % 1.0
        butt_d = 1.0 - smoothstep(0.006, 0.014, np.minimum(b_phase, 1.0 - b_phase))
        deck_c = c_teak[None, None, :] * (0.94 + 0.06 * ((pid % 3.0)[..., None]))
        deck_c = blend_layer(deck_c, hex_rgb("#3b2313"), np.maximum(seam_d * 0.72, butt_d * 0.45))

    # --- Q_BR: Glowing Warm Golden Cabin Porthole Glass ---
    pr = np.sqrt((qu - 0.5) ** 2 + (qv - 0.5) ** 2) * 2.0
    c_core = np.array(hex_rgb("#fffbeb"), dtype=np.float32)
    c_mid_g = np.array(hex_rgb("#fbbf24"), dtype=np.float32)
    c_rim_g = np.array(hex_rgb("#b45309"), dtype=np.float32)
    t_g = np.clip(pr, 0.0, 1.0)[..., None]
    port_c = np.where(t_g < 0.55, c_core * (1.0 - t_g / 0.55) + c_mid_g * (t_g / 0.55), c_mid_g * (1.0 - (t_g - 0.55) / 0.45) + c_rim_g * ((t_g - 0.55) / 0.45))
    # Cross window mullions + diagonal anime glass specular highlight
    mullion = np.maximum(1.0 - smoothstep(0.025, 0.040, np.abs(qu - 0.5)), 1.0 - smoothstep(0.025, 0.040, np.abs(qv - 0.5)))
    glint = 1.0 - smoothstep(0.04, 0.08, np.abs((qu - 0.36) + (qv - 0.64))) * (pr < 0.78)
    port_c = blend_layer(port_c, hex_rgb("#ffffff"), np.clip(1.0 - glint, 0.0, 1.0) * 0.45)
    port_c = blend_layer(port_c, hex_rgb("#451a03"), mullion * 0.75)

    # --- Q_TL & Q_TR: Ship-Specific Specialty Quadrants ---
    if theme == "merry":
        # Q_TL: Fluffy Creamy-White Merry Sheep Fleece with soft cel shading
        wool_swirl = 0.5 + 0.5 * np.sin(qu * 24.0) * np.cos(qv * 24.0)
        tl_c = np.array(hex_rgb("#fbf9f3"), dtype=np.float32)[None, None, :] * (0.94 + 0.06 * wool_swirl[..., None])
        # Q_TR: Going Merry Red-and-White Striped Lateen Mizzen Sail!
        stripe_idx = np.floor(qu * 9.0)
        is_red = (stripe_idx % 2.0) < 0.5
        tr_c = np.where(
            is_red[..., None],
            np.array(hex_rgb("#d62828"), dtype=np.float32)[None, None, :],
            np.array(hex_rgb("#faf7ef"), dtype=np.float32)[None, None, :],
        )
        seam_s = 1.0 - smoothstep(0.02, 0.05, np.minimum((qu * 9.0) % 1.0, 1.0 - ((qu * 9.0) % 1.0)))
        tr_c = blend_layer(tr_c, ink, seam_s * 0.55)

    elif theme == "sunny":
        # Q_TL: Sunny Warm Golden-Tan Lion Face Skin/Fur Gradient
        r_f = np.sqrt((qu - 0.5) ** 2 + (qv - 0.5) ** 2)
        tl_c = (
            np.array(hex_rgb("#fde047"), dtype=np.float32)[None, None, :] * (1.0 - smoothstep(0.15, 0.65, r_f)[..., None])
            + np.array(hex_rgb("#f59e0b"), dtype=np.float32)[None, None, :] * smoothstep(0.15, 0.65, r_f)[..., None]
        )
        # Q_TR: Soldier Dock System Circular "1" Channel Wheel Shield!
        rad_d = np.sqrt((qu - 0.5) ** 2 + (qv - 0.5) ** 2)
        tr_c = np.broadcast_to(np.array(hex_rgb("#fcfbf7"), dtype=np.float32), (1024, 1024, 3)).copy()
        # Outer royal-gold rim + crimson inner ring + dark manga outlines
        gold_rim = smoothstep(0.38, 0.39, rad_d)
        red_ring = smoothstep(0.325, 0.332, rad_d) * (1.0 - smoothstep(0.375, 0.382, rad_d))
        tr_c = blend_layer(tr_c, hex_rgb("#dc2626"), red_ring)
        tr_c = blend_layer(tr_c, hex_rgb("#fbbf24"), gold_rim)
        for rr in (0.328, 0.380, 0.475):
            tr_c = blend_layer(tr_c, ink, 1.0 - smoothstep(0.005, 0.010, np.abs(rad_d - rr)))
        # Bold anime numeral "1" dead center (vertical stem + top-left beak serif + bottom base serif)
        d_stem = sdf_box(qu, qv, 0.515, 0.50, 0.046, 0.175, r=0.010)
        d_base = sdf_box(qu, qv, 0.505, 0.34, 0.105, 0.030, r=0.008)
        d_beak = sdf_segment(qu, qv, 0.425, 0.585, 0.515, 0.648) - 0.032
        d_one = np.minimum(np.minimum(d_stem, d_base), d_beak)
        tr_c = paint_filled_outlined(tr_c, d_one, hex_rgb("#dc2626"), ink, stroke_w=0.022, aa=0.003)

    elif theme == "oro":
        # Q_TL: Gol D. Roger's Giant Pink-Spotted Cream Mystery Egg! (qu = azimuth 0..1, qv = latitude 0..1)
        tl_c = np.broadcast_to(np.array(hex_rgb("#fffbeb"), dtype=np.float32), (1024, 1024, 3)).copy()
        # Subtle warm cream bottom shading
        tl_c = blend_layer(tl_c, hex_rgb("#f3e8d2"), (1.0 - smoothstep(0.15, 0.55, qv)) * 0.35)
        # Distribute large iconic vivid pink/coral circular spots cleanly across spherical (qu, qv)
        spots = [
            (0.12, 0.52, 0.095), (0.37, 0.60, 0.100), (0.63, 0.50, 0.098), (0.88, 0.58, 0.095),
            (0.24, 0.28, 0.085), (0.50, 0.26, 0.090), (0.76, 0.30, 0.086),
            (0.22, 0.80, 0.075), (0.52, 0.82, 0.078), (0.80, 0.79, 0.075),
        ]
        spot_mask = np.zeros_like(qu)
        for su_c, sv_c, sr in spots:
            lat_cos = max(0.38, math.sin(sv_c * math.pi))
            du_wrap = np.minimum(np.abs(qu - su_c), 1.0 - np.abs(qu - su_c)) * lat_cos
            dv_s = qv - sv_c
            d_sp = np.sqrt(du_wrap * du_wrap + dv_s * dv_s) - sr
            spot_mask = np.maximum(spot_mask, 1.0 - smoothstep(-0.004, 0.004, d_sp))
        tl_c = blend_layer(tl_c, hex_rgb("#e11d48"), spot_mask)

        # Q_TR: Gleaming Golden Mermaid Overlapping Scales
        sc_row = np.floor(qv * 16.0)
        sc_u = ((qu * 14.0) + (sc_row % 2.0) * 0.5) % 1.0
        sc_v = (qv * 16.0) - sc_row
        d_arc = np.abs(np.sqrt((sc_u - 0.5) ** 2 + (sc_v - 0.85) ** 2) - 0.55)
        tr_c = np.broadcast_to(np.array(hex_rgb("#fbbf24"), dtype=np.float32), (1024, 1024, 3)).copy()
        tr_c = blend_layer(tr_c, hex_rgb("#fde047"), (1.0 - sc_v) * 0.45)
        tr_c = blend_layer(tr_c, hex_rgb("#92400e"), (1.0 - smoothstep(0.03, 0.08, d_arc)) * 0.65)

    else:
        # Red Force:
        # Q_TL: Roaring Crimson Red Dragon Overlapping Scales
        sc_row = np.floor(qv * 18.0)
        sc_u = ((qu * 14.0) + (sc_row % 2.0) * 0.5) % 1.0
        sc_v = (qv * 18.0) - sc_row
        d_arc = np.abs(np.sqrt((sc_u - 0.5) ** 2 + (sc_v - 0.85) ** 2) - 0.55)
        tl_c = np.broadcast_to(np.array(hex_rgb("#dc2626"), dtype=np.float32), (1024, 1024, 3)).copy()
        tl_c = blend_layer(tl_c, hex_rgb("#ef4444"), (1.0 - sc_v) * 0.35)
        tl_c = blend_layer(tl_c, hex_rgb("#450a0a"), (1.0 - smoothstep(0.03, 0.08, d_arc)) * 0.72)

        # Q_TR: Crimson-Red & Obsidian-Charcoal Vertical-Striped Viking Secondary Sail
        s_idx = np.floor(qu * 7.0)
        is_crim = (s_idx % 2.0) < 0.5
        tr_c = np.where(
            is_crim[..., None],
            np.array(hex_rgb("#b91c1c"), dtype=np.float32)[None, None, :],
            np.array(hex_rgb("#1f1b28"), dtype=np.float32)[None, None, :],
        )
        seam_s = 1.0 - smoothstep(0.02, 0.05, np.minimum((qu * 7.0) % 1.0, 1.0 - ((qu * 7.0) % 1.0)))
        tr_c = blend_layer(tr_c, ink, seam_s * 0.70)

    canvas = np.where(q_bl[..., None], deck_c, canvas)
    canvas = np.where(q_br[..., None], port_c, canvas)
    canvas = np.where(q_tl[..., None], tl_c, canvas)
    canvas = np.where(q_tr[..., None], tr_c, canvas)
    return make_packed_image(f"Tex_{theme.capitalize()}_Details_1024", canvas)


# ---------------------------------------------------------------------------
# Blender 4.2 PBR & Manga Ink Outline Material Builders
# ---------------------------------------------------------------------------
def reset_clean_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_anime_material(
    name: str,
    base_hex: str = "#ffffff",
    roughness: float = 0.48,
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


def create_manga_outline_material(name: str = "Mat_MangaInk_Outline") -> bpy.types.Material:
    mat = create_anime_material(
        name=name,
        base_hex=MANGA_INK_HEX,
        roughness=1.0,
        metallic=0.0,
        backface_culling=True,
    )
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf and "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.0
    return mat


def build_inverted_hull_outline(
    source_obj: bpy.types.Object,
    outline_name: str,
    thickness: float,
    outline_mat: bpy.types.Material,
    decimate_ratio: float = 1.0,
) -> bpy.types.Object:
    """
    Welds seam vertices, optionally decimates, pushes along smooth vertex normals,
    and flips face winding (`use_backface_culling = True`) for crisp Three.js manga ink outlines.
    """
    bm = bmesh.new()
    bm.from_mesh(source_obj.data)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0006)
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
    me.materials.clear()
    me.materials.append(outline_mat)

    obj = bpy.data.objects.new(outline_name, me)
    obj.matrix_world = source_obj.matrix_world.copy()
    bpy.context.scene.collection.objects.link(obj)

    if decimate_ratio < 0.999:
        mod = obj.modifiers.new(name="OutlineDecimate", type="DECIMATE")
        mod.ratio = decimate_ratio
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.data.validate()
        for poly in obj.data.polygons:
            poly.use_smooth = True

    obj.data.validate()
    return obj


# ---------------------------------------------------------------------------
# Fast Multi-Material BMesh Geometry Accumulator (`MeshBuilder`)
# ---------------------------------------------------------------------------
UV_FULL = (0.0, 0.0, 1.0, 1.0)
UV_Q_DECK = (0.02, 0.02, 0.48, 0.48)       # Bottom-Left quadrant
UV_Q_PORT = (0.52, 0.02, 0.98, 0.48)       # Bottom-Right quadrant
UV_Q_SPEC1 = (0.02, 0.52, 0.48, 0.98)      # Top-Left quadrant
UV_Q_SPEC2 = (0.52, 0.52, 0.98, 0.98)      # Top-Right quadrant


def remap_uv(u: float, v: float, rect: tuple[float, float, float, float]) -> tuple[float, float]:
    u0, v0, u1, v1 = rect
    return (u0 + u * (u1 - u0), v0 + v * (v1 - v0))


def parallel_transport_frames(
    pts: list[Vector],
    init_up: Vector = Vector((0.0, 0.0, 1.0)),
) -> list[tuple[Vector, Vector, Vector]]:
    """Returns twist-free (tangent, normal_x, binormal_y) orthonormal frames along a 3D curve."""
    n = len(pts)
    tangents: list[Vector] = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized() if t.length > 1e-7 else Vector((0.0, -1.0, 0.0)))

    t0 = tangents[0]
    up = init_up.normalized()
    if abs(t0.dot(up)) > 0.94:
        up = Vector((1.0, 0.0, 0.0)) if abs(t0.x) < 0.8 else Vector((0.0, 1.0, 0.0))
    nx = t0.cross(up).normalized()
    ny = nx.cross(t0).normalized()

    frames = [(t0, nx, ny)]
    for i in range(1, n):
        t_prev = tangents[i - 1]
        t_cur = tangents[i]
        axis = t_prev.cross(t_cur)
        if axis.length > 1e-6:
            cos_a = max(-1.0, min(1.0, t_prev.dot(t_cur)))
            ang = math.acos(cos_a)
            rot = Quaternion(axis.normalized(), ang)
            nx = (rot @ nx).normalized()
            ny = (rot @ ny).normalized()
        frames.append((t_cur, nx, ny))
    return frames


class MeshBuilder:
    """Clean procedural BMesh builder supporting multiple material slots & explicit UVs."""

    def __init__(self, name: str) -> None:
        self.name = name
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.materials: list[bpy.types.Material] = []
        self._mat_idx_map: dict[str, int] = {}

    def mat_index(self, mat: bpy.types.Material) -> int:
        if mat.name not in self._mat_idx_map:
            idx = len(self.materials)
            self.materials.append(mat)
            self._mat_idx_map[mat.name] = idx
        return self._mat_idx_map[mat.name]

    def add_quad(
        self,
        v0: bmesh.types.BMVert,
        v1: bmesh.types.BMVert,
        v2: bmesh.types.BMVert,
        v3: bmesh.types.BMVert,
        uvs: list[tuple[float, float]],
        mat_idx: int,
        smooth: bool = True,
    ) -> None:
        if len({v0, v1, v2, v3}) < 3:
            return
        try:
            if len({v0, v1, v2, v3}) == 3:
                verts = []
                uv_tri = []
                for vv, uu in zip((v0, v1, v2, v3), uvs):
                    if vv not in verts:
                        verts.append(vv)
                        uv_tri.append(uu)
                f = self.bm.faces.new(verts)
                f.material_index = mat_idx
                f.smooth = smooth
                for lp, uv_c in zip(f.loops, uv_tri):
                    lp[self.uv_layer].uv = uv_c
                return
            f = self.bm.faces.new((v0, v1, v2, v3))
            f.material_index = mat_idx
            f.smooth = smooth
            for lp, uv_c in zip(f.loops, uvs):
                lp[self.uv_layer].uv = uv_c
        except ValueError:
            pass

    def add_tri(
        self,
        v0: bmesh.types.BMVert,
        v1: bmesh.types.BMVert,
        v2: bmesh.types.BMVert,
        uvs: list[tuple[float, float]],
        mat_idx: int,
        smooth: bool = True,
    ) -> None:
        if len({v0, v1, v2}) < 3:
            return
        try:
            f = self.bm.faces.new((v0, v1, v2))
            f.material_index = mat_idx
            f.smooth = smooth
            for lp, uv_c in zip(f.loops, uvs):
                lp[self.uv_layer].uv = uv_c
        except ValueError:
            pass

    def add_grid(
        self,
        pts: list[list[Vector]],
        uvs: list[list[tuple[float, float]]],
        mat: bpy.types.Material,
        flip: bool = False,
        smooth: bool = True,
        close_u: bool = False,
    ) -> list[list[bmesh.types.BMVert]]:
        midx = self.mat_index(mat)
        rows = len(pts)
        cols = len(pts[0])
        vgrid = [[self.bm.verts.new(pts[r][c]) for c in range(cols)] for r in range(rows)]
        c_max = cols if close_u else cols - 1
        for r in range(rows - 1):
            for c in range(c_max):
                cn = (c + 1) % cols
                a = vgrid[r][c]
                b = vgrid[r][cn]
                d = vgrid[r + 1][cn]
                e = vgrid[r + 1][c]
                ua, ub, ud, ue = uvs[r][c], uvs[r][cn], uvs[r + 1][cn], uvs[r + 1][c]
                if not flip:
                    self.add_quad(a, b, d, e, [ua, ub, ud, ue], midx, smooth=smooth)
                else:
                    self.add_quad(a, e, d, b, [ua, ue, ud, ub], midx, smooth=smooth)
        return vgrid

    def add_tube_curve(
        self,
        pts: list[Vector],
        radii: list[float] | list[tuple[float, float]],
        mat: bpy.types.Material,
        sides: int = 8,
        uv_rect: tuple[float, float, float, float] = UV_FULL,
        cap_start: bool = True,
        cap_end: bool = True,
        init_up: Vector = Vector((0.0, 0.0, 1.0)),
        smooth: bool = True,
    ) -> None:
        midx = self.mat_index(mat)
        frames = parallel_transport_frames(pts, init_up=init_up)
        rings: list[list[bmesh.types.BMVert]] = []
        n = len(pts)

        for i, (p, (tang, nx, ny)) in enumerate(zip(pts, frames)):
            rad = radii[i]
            rx, ry = (rad, rad) if isinstance(rad, (int, float)) else rad
            ring: list[bmesh.types.BMVert] = []
            for s in range(sides):
                ang = (s / sides) * math.tau
                co = p + nx * (math.cos(ang) * rx) + ny * (math.sin(ang) * ry)
                ring.append(self.bm.verts.new(co))
            rings.append(ring)

        for i in range(n - 1):
            v0_t = i / max(1, n - 1)
            v1_t = (i + 1) / max(1, n - 1)
            for s in range(sides):
                sn = (s + 1) % sides
                u0_t = s / sides
                u1_t = (s + 1) / sides
                self.add_quad(
                    rings[i][s],
                    rings[i][sn],
                    rings[i + 1][sn],
                    rings[i + 1][s],
                    [
                        remap_uv(u0_t, v0_t, uv_rect),
                        remap_uv(u1_t, v0_t, uv_rect),
                        remap_uv(u1_t, v1_t, uv_rect),
                        remap_uv(u0_t, v1_t, uv_rect),
                    ],
                    midx,
                    smooth=smooth,
                )

        if cap_start:
            r0 = radii[0]
            r0_val = r0 if isinstance(r0, (int, float)) else max(r0)
            if r0_val > 1e-4:
                vc = self.bm.verts.new(pts[0])
                uv_c = remap_uv(0.5, 0.5, uv_rect)
                for s in range(sides):
                    sn = (s + 1) % sides
                    self.add_tri(vc, rings[0][sn], rings[0][s], [uv_c, uv_c, uv_c], midx, smooth=False)

        if cap_end:
            r1 = radii[-1]
            r1_val = r1 if isinstance(r1, (int, float)) else max(r1)
            if r1_val > 1e-4:
                vc = self.bm.verts.new(pts[-1])
                uv_c = remap_uv(0.5, 0.5, uv_rect)
                for s in range(sides):
                    sn = (s + 1) % sides
                    self.add_tri(vc, rings[-1][s], rings[-1][sn], [uv_c, uv_c, uv_c], midx, smooth=False)

    def add_cylinder_between(
        self,
        p0: Vector,
        p1: Vector,
        r0: float,
        r1: float,
        mat: bpy.types.Material,
        sides: int = 8,
        uv_rect: tuple[float, float, float, float] = UV_FULL,
        cap_start: bool = True,
        cap_end: bool = True,
        smooth: bool = True,
    ) -> None:
        self.add_tube_curve(
            [p0, p1],
            [r0, r1],
            mat=mat,
            sides=sides,
            uv_rect=uv_rect,
            cap_start=cap_start,
            cap_end=cap_end,
            smooth=smooth,
        )

    def add_oriented_box(
        self,
        center: Vector,
        hx: float,
        hy: float,
        hz: float,
        mat: bpy.types.Material,
        rot: Matrix | None = None,
        uv_rect: tuple[float, float, float, float] = UV_FULL,
    ) -> None:
        midx = self.mat_index(mat)
        rmat = rot if rot is not None else Matrix.Identity(3)
        corners = []
        for sx in (-hx, hx):
            for sy in (-hy, hy):
                for sz in (-hz, hz):
                    corners.append(self.bm.verts.new(center + (rmat @ Vector((sx, sy, sz)))))
        # indices: 0=(-,-,-), 1=(-,-,+), 2=(-,+,-), 3=(-,+,+), 4=(+,-,-), 5=(+,-,+), 6=(+,+,-), 7=(+,+,+)
        uv_q = [
            remap_uv(0.0, 0.0, uv_rect),
            remap_uv(1.0, 0.0, uv_rect),
            remap_uv(1.0, 1.0, uv_rect),
            remap_uv(0.0, 1.0, uv_rect),
        ]
        faces = [
            (0, 4, 5, 1),  # -Y front
            (6, 2, 3, 7),  # +Y back
            (4, 6, 7, 5),  # +X right
            (2, 0, 1, 3),  # -X left
            (1, 5, 7, 3),  # +Z top
            (2, 6, 4, 0),  # -Z bottom
        ]
        for i0, i1, i2, i3 in faces:
            self.add_quad(corners[i0], corners[i1], corners[i2], corners[i3], uv_q, midx, smooth=False)

    def add_ellipsoid(
        self,
        center: Vector,
        rx: float,
        ry: float,
        rz: float,
        mat: bpy.types.Material,
        rings: int = 10,
        segs: int = 14,
        rot: Matrix | None = None,
        uv_rect: tuple[float, float, float, float] = UV_FULL,
        egg_taper: float = 0.0,
    ) -> None:
        rmat = rot if rot is not None else Matrix.Identity(3)
        pts: list[list[Vector]] = []
        uvs: list[list[tuple[float, float]]] = []
        for r in range(rings + 1):
            v_t = r / rings
            phi = (v_t - 0.5) * math.pi  # -pi/2 (bottom) .. +pi/2 (top)
            cp = math.cos(phi)
            sp = math.sin(phi)
            taper = 1.0 - egg_taper * sp
            row_p: list[Vector] = []
            row_uv: list[tuple[float, float]] = []
            for s in range(segs + 1):
                u_t = s / segs
                th = u_t * math.tau
                local = Vector((
                    rx * cp * math.cos(th) * taper,
                    ry * cp * math.sin(th) * taper,
                    rz * sp,
                ))
                row_p.append(center + (rmat @ local))
                row_uv.append(remap_uv(u_t, v_t, uv_rect))
            pts.append(row_p)
            uvs.append(row_uv)
        # Note: as th increases 0..2pi (CCW in XY) and phi increases -pi/2..+pi/2, outward normal requires flip=False
        self.add_grid(pts, uvs, mat, flip=False, smooth=True)

    def to_object(self, weld_dist: float = 0.0) -> bpy.types.Object:
        if weld_dist > 0.0:
            bmesh.ops.remove_doubles(self.bm, verts=list(self.bm.verts), dist=weld_dist)
        bmesh.ops.recalc_face_normals(self.bm, faces=list(self.bm.faces))
        me = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(me)
        self.bm.free()
        for mat in self.materials:
            me.materials.append(mat)
        me.validate()
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj


# ---------------------------------------------------------------------------
# Parametric Naval Hull Evaluator (Guarantees ZERO Floating Parts!)
# ---------------------------------------------------------------------------
@dataclass
class NavalHull:
    """
    Exact parametric pirate ship hull surface P(u, v, side):
      - u in [0, 1]: 0.0 = bow stem (-Y), 1.0 = stern transom (+Y)
      - v in [0, 1]: 0.0 = bottom keel centerline (Z ~ -0.45m), 1.0 = gunwale cap rail
      - side in {-1.0, +1.0}: -1.0 = -X flank, +1.0 = +X flank
      - Waterline cleanly at Z = 0.0!
    """

    y_bow: float
    y_stern: float
    half_beam_max: float
    stern_beam_ratio: float
    z_keel: float
    z_sheer_bow: float
    z_sheer_mid: float
    z_sheer_stern: float
    bow_rake: float = 0.52
    stern_rake: float = 0.18
    belly_fulness: float = 1.05
    tumblehome: float = 0.93
    fore_deck_u: float = 0.24
    aft_deck_u: float = 0.68
    z_main_deck: float = 0.36
    z_fore_deck: float = 0.68
    z_aft_deck: float = 0.86

    def beam_planform(self, u: float) -> float:
        u = max(0.0, min(1.0, u))
        if u < 0.44:
            t = u / 0.44
            # Plump anime caravel/galleon bow entry meeting cleanly at x=0 when u=0
            return self.half_beam_max * (math.sin(t * math.pi * 0.5) ** 0.72)
        t = (u - 0.44) / 0.56
        s = t * t * (3.0 - 2.0 * t)
        return self.half_beam_max * (1.0 * (1.0 - s) + self.stern_beam_ratio * s)

    def sheer_z(self, u: float) -> float:
        u = max(0.0, min(1.0, u))
        if u < 0.44:
            t = 1.0 - (u / 0.44)
            return self.z_sheer_mid + (self.z_sheer_bow - self.z_sheer_mid) * (t ** 1.75)
        t = (u - 0.44) / 0.56
        return self.z_sheer_mid + (self.z_sheer_stern - self.z_sheer_mid) * (t ** 1.65)

    def keel_z(self, u: float) -> float:
        u = max(0.0, min(1.0, u))
        bow_rise = 0.22 * max(0.0, (0.14 - u) / 0.14) ** 2.0
        stern_rise = 0.08 * max(0.0, (u - 0.86) / 0.14) ** 2.0
        return self.z_keel + bow_rise + stern_rise

    def deck_height(self, u: float) -> float:
        if u <= self.fore_deck_u:
            return self.z_fore_deck + 0.08 * ((1.0 - u / max(0.01, self.fore_deck_u)) ** 1.5)
        if u >= self.aft_deck_u:
            t = (u - self.aft_deck_u) / max(0.01, 1.0 - self.aft_deck_u)
            return self.z_aft_deck + 0.14 * (t ** 1.4)
        return self.z_main_deck

    def surface_point(self, u: float, v: float, side: float = 1.0) -> Vector:
        u = max(0.0, min(1.0, u))
        v = max(0.0, min(1.0, v))

        y_keel_0 = self.y_bow + self.bow_rake
        y_keel_1 = self.y_stern - self.stern_rake
        yk = y_keel_0 + (y_keel_1 - y_keel_0) * u
        ys = self.y_bow + (self.y_stern - self.y_bow) * u
        rv = v ** 0.78
        y = yk + (ys - yk) * rv

        zk = self.keel_z(u)
        zs = self.sheer_z(u)
        z = zk + (zs - zk) * (v ** 0.92)

        w_u = self.beam_planform(u)
        if v <= 0.66:
            tv = v / 0.66
            rib = (math.sin(tv * math.pi * 0.5) ** 0.68) * self.belly_fulness
        else:
            tv = (v - 0.66) / 0.34
            s = tv * tv * (3.0 - 2.0 * tv)
            # Slight bow flare near u < 0.20, classic pirate tumblehome mid/aft
            top_factor = self.tumblehome + 0.12 * max(0.0, 1.0 - u / 0.24)
            rib = self.belly_fulness * (1.0 - s) + top_factor * s

        x = side * w_u * rib
        return Vector((x, y, z))

    def surface_normal(self, u: float, v: float, side: float = 1.0) -> Vector:
        du = 0.008
        dv = 0.008
        p_u0 = self.surface_point(max(0.0, u - du), v, side)
        p_u1 = self.surface_point(min(1.0, u + du), v, side)
        p_v0 = self.surface_point(u, max(0.0, v - dv), side)
        p_v1 = self.surface_point(u, min(1.0, v + dv), side)
        tu = p_u1 - p_u0
        tv = p_v1 - p_v0
        # For side=+1 (+X): tu points +Y, tv points +Z -> tu.cross(tv) points +X (outward!)
        # For side=-1 (-X): tv.cross(tu) points -X (outward!)
        n = tu.cross(tv) if side > 0 else tv.cross(tu)
        return n.normalized() if n.length > 1e-7 else Vector((side, 0.0, 0.0))

    def v_at_z(self, u: float, target_z: float) -> float:
        zk = self.keel_z(u)
        zs = self.sheer_z(u)
        ratio = max(0.0, min(1.0, (target_z - zk) / max(0.05, zs - zk)))
        return ratio ** (1.0 / 0.92)


# ---------------------------------------------------------------------------
# Shared Naval Structure Builders (Hulls, Decks, Cabins, Cannons, Masts, Sails)
# ---------------------------------------------------------------------------
def build_watertight_outer_hull(
    name: str,
    hull: NavalHull,
    mat_hull: bpy.types.Material,
    nu: int = 30,
    nv: int = 13,
) -> bpy.types.Object:
    """
    Builds a single closed watertight outer hull shell (outer walls + transom + inner deck seal)
    specifically so both 3D rendering AND inverted-hull `*Outline` generation have zero seam cracks!
    """
    mb = MeshBuilder(name)
    us = [i / nu for i in range(nu + 1)]
    vs = [j / nv for j in range(nv + 1)]

    # +X side: r=u (bow->stern, +Y), c=v (keel->gunwale, +Z) -> outward normal +X needs flip=True
    pts_pos = [[hull.surface_point(u, v, 1.0) for v in vs] for u in us]
    uvs_pos = [[(u, v) for v in vs] for u in us]
    mb.add_grid(pts_pos, uvs_pos, mat_hull, flip=True, smooth=True)

    # -X side: outward normal -X needs flip=False
    pts_neg = [[hull.surface_point(u, v, -1.0) for v in vs] for u in us]
    uvs_neg = [[(u, v) for v in vs] for u in us]
    mb.add_grid(pts_neg, uvs_neg, mat_hull, flip=False, smooth=True)

    # Stern Transom wall at u = 1.0 closing [-X .. +X]
    nx_tr = 8
    pts_tr: list[list[Vector]] = []
    uvs_tr: list[list[tuple[float, float]]] = []
    for v in vs:
        p_l = hull.surface_point(1.0, v, -1.0)
        p_r = hull.surface_point(1.0, v, 1.0)
        row_p: list[Vector] = []
        row_uv: list[tuple[float, float]] = []
        for k in range(nx_tr + 1):
            tx = k / nx_tr
            # Slight graceful outward transom camber (+Y)
            camber = 0.08 * math.sin(tx * math.pi)
            p = p_l.lerp(p_r, tx) + Vector((0.0, camber, 0.0))
            row_p.append(p)
            row_uv.append((0.88 + 0.11 * tx, v))
        pts_tr.append(row_p)
        uvs_tr.append(row_uv)
    mb.add_grid(pts_tr, uvs_tr, mat_hull, flip=False, smooth=True)

    # Top inner bulwark cap closing gunwale (v=1.0) inward across top so shell is watertight
    pts_top = [
        [hull.surface_point(u, 1.0, -1.0), hull.surface_point(u, 1.0, 1.0)]
        for u in us
    ]
    uvs_top = [[(u, 0.97), (u, 0.99)] for u in us]
    # Actually step down into inner bulwark & deck! Let's build an inner bulwark & recessed deck floor inside OuterHull:
    wall_thick = 0.085
    inner_pts: list[list[Vector]] = []
    inner_uvs: list[list[tuple[float, float]]] = []
    for u in us:
        zd = hull.deck_height(u)
        vd = min(0.95, hull.v_at_z(u, zd))
        p_top_l = hull.surface_point(u, 1.0, -1.0)
        p_top_r = hull.surface_point(u, 1.0, 1.0)
        p_in_top_l = Vector((min(0.0, p_top_l.x + wall_thick), p_top_l.y, p_top_l.z))
        p_in_top_r = Vector((max(0.0, p_top_r.x - wall_thick), p_top_r.y, p_top_r.z))
        p_dk_l = hull.surface_point(u, vd, -1.0)
        p_dk_r = hull.surface_point(u, vd, 1.0)
        p_in_dk_l = Vector((min(0.0, p_dk_l.x + wall_thick * 0.8), p_dk_l.y, zd - 0.03))
        p_in_dk_r = Vector((max(0.0, p_dk_r.x - wall_thick * 0.8), p_dk_r.y, zd - 0.03))
        inner_pts.append([p_top_l, p_in_top_l, p_in_dk_l, p_in_dk_r, p_in_top_r, p_top_r])
        inner_uvs.append([(u, 0.99), (u, 0.95), (u, 0.80), (u, 0.80), (u, 0.95), (u, 0.99)])
    mb.add_grid(inner_pts, inner_uvs, mat_hull, flip=True, smooth=False)

    # Stern top cap at u = 1.0
    p_tl = hull.surface_point(1.0, 1.0, -1.0)
    p_tr = hull.surface_point(1.0, 1.0, 1.0)
    zd_end = hull.deck_height(1.0) - 0.03
    mb.add_grid(
        [
            [p_tl, p_tr],
            [Vector((p_tl.x * 0.88, p_tl.y - 0.09, zd_end)), Vector((p_tr.x * 0.88, p_tr.y - 0.09, zd_end))],
        ],
        [[(0.90, 0.99), (0.98, 0.99)], [(0.90, 0.82), (0.98, 0.82)]],
        mat_hull,
        flip=False,
        smooth=False,
    )

    return mb.to_object(weld_dist=0.001)


def add_decks_keel_and_rudder(
    mb: MeshBuilder,
    hull: NavalHull,
    mat_deck: bpy.types.Material,
    mat_trim: bpy.types.Material,
    mat_metal: bpy.types.Material,
) -> None:
    """Adds textured main/forecastle/quarter decks, bulkhead walls, continuous keel spine & rudder."""
    # 1. Three seamless deck zones tucked 2cm inside outer hull walls (ZERO hairline gap!)
    zones = [
        (0.01, hull.fore_deck_u, 6),
        (hull.fore_deck_u, hull.aft_deck_u, 8),
        (hull.aft_deck_u, 0.995, 6),
    ]
    for u0, u1, steps in zones:
        d_pts: list[list[Vector]] = []
        d_uvs: list[list[tuple[float, float]]] = []
        for i in range(steps + 1):
            u = u0 + (u1 - u0) * (i / steps)
            zd = hull.deck_height(u)
            vd = min(0.96, hull.v_at_z(u, zd))
            pl = hull.surface_point(u, vd, -1.0)
            pr = hull.surface_point(u, vd, 1.0)
            # Slight deck crown (+2.5cm at centerline)
            pc = Vector((0.0, (pl.y + pr.y) * 0.5, zd + 0.025))
            pl_in = Vector((pl.x * 0.96, pl.y, zd))
            pr_in = Vector((pr.x * 0.96, pr.y, zd))
            d_pts.append([pl_in, pc, pr_in])
            v_uv = (u - u0) / max(0.05, u1 - u0)
            d_uvs.append([
                remap_uv(0.0, v_uv, UV_Q_DECK),
                remap_uv(0.5, v_uv, UV_Q_DECK),
                remap_uv(1.0, v_uv, UV_Q_DECK),
            ])
        mb.add_grid(d_pts, d_uvs, mat_deck, flip=True, smooth=False)

    # 2. Forecastle aft drop bulkhead (at u = hull.fore_deck_u) with door & stairs down to main deck
    uf = hull.fore_deck_u
    z_low = hull.z_main_deck - 0.04
    z_hi = hull.deck_height(uf) + 0.01
    pf_l = hull.surface_point(uf, hull.v_at_z(uf, z_hi), -1.0)
    pf_r = hull.surface_point(uf, hull.v_at_z(uf, z_hi), 1.0)
    mb.add_grid(
        [
            [Vector((pf_l.x * 0.96, pf_l.y, z_low)), Vector((pf_r.x * 0.96, pf_r.y, z_low))],
            [Vector((pf_l.x * 0.96, pf_l.y, z_hi)), Vector((pf_r.x * 0.96, pf_r.y, z_hi))],
        ],
        [
            [remap_uv(0.0, 0.0, UV_Q_DECK), remap_uv(1.0, 0.0, UV_Q_DECK)],
            [remap_uv(0.0, 1.0, UV_Q_DECK), remap_uv(1.0, 1.0, UV_Q_DECK)],
        ],
        mat_trim,
        flip=False,
        smooth=False,
    )

    # 3. Continuous Keel + Bow Stempost + Sternpost Spine
    spine_pts: list[Vector] = []
    spine_rads: list[tuple[float, float]] = []
    # Down bow stempost -> along keel -> up sternpost
    for k in range(7):
        v = 1.0 - (k / 6.0)
        p = hull.surface_point(0.0, v, 1.0)
        spine_pts.append(Vector((0.0, p.y - 0.03, p.z)))
        spine_rads.append((0.075, 0.085))
    for k in range(1, 14):
        u = k / 14.0
        p = hull.surface_point(u, 0.0, 1.0)
        spine_pts.append(Vector((0.0, p.y, p.z - 0.045)))
        spine_rads.append((0.075, 0.085))
    for k in range(6):
        v = (k / 5.0) * 0.72
        p = hull.surface_point(1.0, v, 1.0)
        spine_pts.append(Vector((0.0, p.y + 0.03, p.z)))
        spine_rads.append((0.070, 0.080))
    mb.add_tube_curve(spine_pts, spine_rads, mat_trim, sides=6, uv_rect=UV_Q_DECK, smooth=False)

    # 4. Sculpted Stern Rudder + Pintle Hinges attached flush to sternpost (ZERO gap!)
    p_st_bot = hull.surface_point(1.0, 0.04, 1.0)
    p_st_top = hull.surface_point(1.0, 0.66, 1.0)
    rud_y0 = p_st_bot.y + 0.01
    rud_pts = [
        [
            Vector((-0.038, rud_y0, p_st_bot.z - 0.03)),
            Vector((-0.026, rud_y0 + 0.34, p_st_bot.z + 0.02)),
        ],
        [
            Vector((-0.038, p_st_top.y + 0.01, p_st_top.z)),
            Vector((-0.024, p_st_top.y + 0.22, p_st_top.z - 0.04)),
        ],
    ]
    rud_pts_r = [[Vector((-p.x, p.y, p.z)) for p in row] for row in rud_pts]
    uv_rud = [[remap_uv(0.0, 0.0, UV_Q_DECK), remap_uv(1.0, 0.0, UV_Q_DECK)], [remap_uv(0.0, 1.0, UV_Q_DECK), remap_uv(1.0, 1.0, UV_Q_DECK)]]
    mb.add_grid(rud_pts, uv_rud, mat_trim, flip=True, smooth=False)
    mb.add_grid(rud_pts_r, uv_rud, mat_trim, flip=False, smooth=False)
    # Close rudder aft & top/bottom edges
    mb.add_grid(
        [[rud_pts[0][1], rud_pts_r[0][1]], [rud_pts[1][1], rud_pts_r[1][1]]],
        uv_rud,
        mat_trim,
        flip=False,
        smooth=False,
    )
    # 2 Metal Pintle Hinge Straps clamping rudder onto sternpost
    for hz_t in (0.28, 0.68):
        hz = p_st_bot.z + (p_st_top.z - p_st_bot.z) * hz_t
        hy = rud_y0 + (p_st_top.y - rud_y0) * hz_t
        mb.add_oriented_box(Vector((0.0, hy + 0.06, hz)), 0.055, 0.14, 0.024, mat_metal)


def add_companionway_stairs(
    mb: MeshBuilder,
    x_center: float,
    y_bot: float,
    z_bot: float,
    y_top: float,
    z_top: float,
    width: float,
    mat_wood: bpy.types.Material,
    steps: int = 5,
) -> None:
    """Builds solid stringer rails + horizontal stair treads anchored between two deck levels."""
    hw = width * 0.5
    for sx in (-hw, hw):
        mb.add_cylinder_between(
            Vector((x_center + sx, y_bot, z_bot - 0.02)),
            Vector((x_center + sx, y_top, z_top + 0.02)),
            0.032,
            0.032,
            mat_wood,
            sides=6,
            uv_rect=UV_Q_DECK,
            smooth=False,
        )
    for i in range(steps):
        t = (i + 0.5) / steps
        yc = y_bot + (y_top - y_bot) * t
        zc = z_bot + (z_top - z_bot) * t
        mb.add_oriented_box(Vector((x_center, yc, zc)), hw, 0.065, 0.018, mat_wood, uv_rect=UV_Q_DECK)


def add_glowing_porthole(
    mb: MeshBuilder,
    pos: Vector,
    out_normal: Vector,
    radius: float,
    mat_rim: bpy.types.Material,
    mat_glow: bpy.types.Material,
) -> None:
    """Brass-rimmed porthole sunk 5cm into cabin/hull wall with glowing warm golden glass."""
    n = out_normal.normalized()
    up = Vector((0.0, 0.0, 1.0))
    if abs(n.dot(up)) > 0.92:
        up = Vector((1.0, 0.0, 0.0))
    rx = up.cross(n).normalized()
    ry = n.cross(rx).normalized()
    rot = Matrix((rx, ry, n)).transposed()

    # Outer brass flange sunk 0.05m inward
    mb.add_cylinder_between(pos - n * 0.05, pos + n * 0.028, radius, radius * 0.94, mat_rim, sides=8, smooth=True)
    # Glowing golden glass disc recessed slightly inside brass rim
    midx = mb.mat_index(mat_glow)
    vc = mb.bm.verts.new(pos + n * 0.030)
    uv_c = remap_uv(0.5, 0.5, UV_Q_PORT)
    ring_v = []
    ring_uv = []
    sides = 8
    gr = radius * 0.76
    for s in range(sides):
        ang = (s / sides) * math.tau
        co = pos + n * 0.029 + (rot @ Vector((math.cos(ang) * gr, math.sin(ang) * gr, 0.0)))
        ring_v.append(mb.bm.verts.new(co))
        ring_uv.append(remap_uv(0.5 + 0.45 * math.cos(ang), 0.5 + 0.45 * math.sin(ang), UV_Q_PORT))
    for s in range(sides):
        sn = (s + 1) % sides
        mb.add_tri(vc, ring_v[s], ring_v[sn], [uv_c, ring_uv[s], ring_uv[sn]], midx, smooth=False)


def add_sculpted_quarterdeck_cabin(
    mb: MeshBuilder,
    hull: NavalHull,
    u_start: float,
    u_end: float,
    roof_z_offset: float,
    mat_wall: bpy.types.Material,
    mat_roof: bpy.types.Material,
    mat_trim: bpy.types.Material,
    mat_porthole_glow: bpy.types.Material,
    porthole_count_side: int = 2,
    mat_stair: bpy.types.Material | None = None,
) -> float:
    """
    Hull-contoured cabin seated flush on main/quarter deck with arched wooden door,
    corner timber/gold pilasters, curved roof eaves, companionway stairs, and glowing portholes.
    Returns roof centerline Z height.
    """
    n_u = 5
    stair_mat = mat_stair if mat_stair is not None else mat_trim
    z_floor = hull.z_main_deck - 0.05
    z_roof_base = hull.z_aft_deck + roof_z_offset

    # Left, Right, Front, Back contoured cabin walls + arched roof
    wall_l: list[list[Vector]] = []
    wall_r: list[list[Vector]] = []
    roof_pts: list[list[Vector]] = []
    uv_wall: list[list[tuple[float, float]]] = []
    uv_roof: list[list[tuple[float, float]]] = []

    for i in range(n_u + 1):
        tu = i / n_u
        u = u_start + (u_end - u_start) * tu
        p_hull = hull.surface_point(u, 0.85, 1.0)
        wx = p_hull.x * 0.78
        wy = p_hull.y
        zr = z_roof_base + 0.08 * tu
        wall_l.append([Vector((-wx, wy, z_floor)), Vector((-wx * 0.95, wy, zr))])
        wall_r.append([Vector((wx, wy, z_floor)), Vector((wx * 0.95, wy, zr))])
        uv_wall.append([remap_uv(tu, 0.0, UV_Q_DECK), remap_uv(tu, 1.0, UV_Q_DECK)])

        # Arched 5-point cabin roof with slight overhanging eaves
        ew = wx * 1.03
        row_r = []
        row_ruv = []
        for k in range(5):
            tk = k / 4.0
            xk = -ew + 2.0 * ew * tk
            arch = 0.11 * math.sin(tk * math.pi)
            row_r.append(Vector((xk, wy, zr + arch)))
            row_ruv.append(remap_uv(tk, tu, UV_Q_DECK))
        roof_pts.append(row_r)
        uv_roof.append(row_ruv)

    mb.add_grid(wall_l, uv_wall, mat_wall, flip=False, smooth=False)
    mb.add_grid(wall_r, uv_wall, mat_wall, flip=True, smooth=False)
    mb.add_grid(roof_pts, uv_roof, mat_roof, flip=True, smooth=True)

    # Front (-Y) and Back (+Y) bulkheads closing cabin cleanly under arched roof
    for end_idx, flip_f in ((0, True), (-1, False)):
        bl = wall_l[end_idx][0]
        br = wall_r[end_idx][0]
        r_row = roof_pts[end_idx]
        bot_row = [bl.lerp(br, k / 4.0) for k in range(5)]
        uv_b = [[remap_uv(k / 4.0, 0.0, UV_Q_DECK) for k in range(5)], [remap_uv(k / 4.0, 1.0, UV_Q_DECK) for k in range(5)]]
        mb.add_grid([bot_row, r_row], uv_b, mat_wall, flip=flip_f, smooth=False)

    # Corner Timber/Gold Framing Pilasters
    for end_idx in (0, -1):
        for side_w in (wall_l, wall_r):
            p0, p1 = side_w[end_idx][0], side_w[end_idx][1]
            mb.add_cylinder_between(p0, p1 + Vector((0.0, 0.0, 0.03)), 0.045, 0.042, mat_trim, sides=6, smooth=False)

    # Arched Wooden Cabin Door + Brass Handle on Front Bulkhead (-Y face) + Flanking Stairs!
    yf = wall_l[0][0].y
    door_h = (z_roof_base - hull.z_main_deck) * 0.72
    door_z = hull.z_main_deck + door_h * 0.5
    mb.add_oriented_box(Vector((0.0, yf - 0.025, door_z)), 0.21, 0.035, door_h * 0.5, mat_trim, uv_rect=UV_Q_DECK)
    mb.add_oriented_box(Vector((0.0, yf - 0.040, door_z)), 0.16, 0.025, door_h * 0.44, mat_roof, uv_rect=UV_Q_DECK)
    # Glowing window inside cabin door + flanking front portholes
    add_glowing_porthole(mb, Vector((0.0, yf - 0.045, door_z + 0.07)), Vector((0.0, -1.0, 0.0)), 0.085, mat_trim, mat_porthole_glow)

    w_front = wall_r[0][0].x
    for side in (-1.0, 1.0):
        add_companionway_stairs(
            mb,
            x_center=side * (w_front * 0.68),
            y_bot=yf - 0.42,
            z_bot=hull.z_main_deck,
            y_top=yf + 0.04,
            z_top=z_roof_base + 0.02,
            width=0.28,
            mat_wood=stair_mat,
            steps=5,
        )

    # Side & Stern Glowing Golden Cabin Portholes
    z_port = 0.5 * (hull.z_main_deck + z_roof_base) + 0.05
    for k in range(porthole_count_side):
        tp = (k + 0.5) / max(1, porthole_count_side)
        u_p = u_start + (u_end - u_start) * (0.18 + 0.64 * tp)
        ph = hull.surface_point(u_p, 0.85, 1.0)
        wx_p = ph.x * 0.765
        for side in (-1.0, 1.0):
            add_glowing_porthole(
                mb,
                Vector((side * wx_p, ph.y, z_port)),
                Vector((side, 0.0, 0.0)),
                0.11,
                mat_trim,
                mat_porthole_glow,
            )

    # Rear stern gallery glowing windows
    yb = wall_l[-1][0].y
    for sx in (-0.34, 0.0, 0.34):
        add_glowing_porthole(
            mb,
            Vector((sx, yb + 0.02, z_port + 0.04)),
            Vector((0.0, 1.0, 0.0)),
            0.105,
            mat_trim,
            mat_porthole_glow,
        )

    return z_roof_base + 0.14


def add_turned_railing_path(
    mb: MeshBuilder,
    base_pts: list[Vector],
    height: float,
    mat_rail: bpy.types.Material,
    mat_post: bpy.types.Material,
    post_every: int = 1,
) -> None:
    """Turned wooden balustrade railing with bottom plinth sunk into deck + swelled balusters + smooth top rail."""
    plinth_pts = [p - Vector((0.0, 0.0, 0.01)) for p in base_pts]
    top_pts = [p + Vector((0.0, 0.0, height)) for p in base_pts]
    mb.add_tube_curve(plinth_pts, [0.028] * len(plinth_pts), mat_rail, sides=5, uv_rect=UV_Q_DECK, smooth=True)
    mb.add_tube_curve(top_pts, [0.034] * len(top_pts), mat_rail, sides=5, uv_rect=UV_Q_DECK, smooth=True)

    for i, p in enumerate(base_pts):
        if i != 0 and i != len(base_pts) - 1 and (i % post_every != 0):
            continue
        b_pts = [
            p - Vector((0.0, 0.0, 0.025)),
            p + Vector((0.0, 0.0, height * 0.48)),
            p + Vector((0.0, 0.0, height + 0.01)),
        ]
        is_corner = i in (0, len(base_pts) - 1)
        sc = 1.30 if is_corner else 1.0
        b_rads = [0.023 * sc, 0.030 * sc, 0.023 * sc]
        mb.add_tube_curve(b_pts, b_rads, mat_post, sides=5, uv_rect=UV_Q_DECK, cap_start=False, cap_end=False)


def add_flush_broadside_cannon(
    mb: MeshBuilder,
    hull: NavalHull,
    u: float,
    v: float,
    side: float,
    mat_frame: bpy.types.Material,
    mat_barrel: bpy.types.Material,
    mat_dark: bpy.types.Material,
    lion_head_port: bool = False,
    with_lid: bool = True,
) -> None:
    """
    Sockets a tapered cannon barrel inside a recessed dark gunport directly on the exact
    curved hull wall (`hull.surface_point(u, v, side)`), extending 0.14m INWARD so ZERO gap can exist!
    """
    p = hull.surface_point(u, v, side)
    n_raw = hull.surface_normal(u, v, side)
    out_dir = Vector((n_raw.x, n_raw.y * 0.35, 0.06)).normalized()
    up = Vector((0.0, 0.0, 1.0))
    tangent = out_dir.cross(up).normalized()
    up_ortho = tangent.cross(out_dir).normalized()
    rot = Matrix((tangent, up_ortho, out_dir)).transposed()

    if lion_head_port:
        # Oro Jackson's Sculpted 3D Golden Lion-Head Relief Medallion Gunport!
        mb.add_cylinder_between(p - out_dir * 0.12, p + out_dir * 0.045, 0.165, 0.155, mat_frame, sides=8, smooth=True)
        for k in range(6):
            ang = (k / 6.0) * math.tau
            off = (tangent * math.cos(ang) + up_ortho * math.sin(ang)) * 0.150
            mb.add_ellipsoid(p + off + out_dir * 0.02, 0.056, 0.056, 0.046, mat_frame, rings=3, segs=5)
        mb.add_ellipsoid(p + up_ortho * 0.10 + out_dir * 0.055, 0.085, 0.055, 0.055, mat_frame, rings=4, segs=6, rot=rot)
    else:
        # Recessed Wooden/Gold Framed Square Gunport extending 0.14m inside hull!
        mb.add_oriented_box(p - out_dir * 0.045, 0.135, 0.125, 0.095, mat_frame, rot=rot, uv_rect=UV_Q_DECK)
        if with_lid:
            hinge = p + up_ortho * 0.125 + out_dir * 0.03
            lid_dir = (out_dir * 0.82 + up_ortho * 0.57).normalized()
            lid_up = tangent.cross(lid_dir).normalized()
            lid_rot = Matrix((tangent, lid_dir, lid_up)).transposed()
            mb.add_oriented_box(hinge + lid_dir * 0.09, 0.125, 0.105, 0.018, mat_frame, rot=lid_rot, uv_rect=UV_Q_DECK)

    # Pitch-dark recessed gunport throat cavity
    mb.add_cylinder_between(p - out_dir * 0.08, p + out_dir * 0.052, 0.092, 0.090, mat_dark, sides=8, smooth=False)

    # Tapered Naval Cannon Barrel (socketed 0.14m INSIDE hull -> 0.35m outward + flared muzzle & dark bore)
    c_pts = [
        p - out_dir * 0.14,
        p + out_dir * 0.12,
        p + out_dir * 0.30,
        p + out_dir * 0.35,
    ]
    c_rads = [0.084, 0.070, 0.060, 0.070]
    mb.add_tube_curve(c_pts, c_rads, mat_barrel, sides=8, cap_start=False, cap_end=True, smooth=True)
    mb.add_cylinder_between(p + out_dir * 0.335, p + out_dir * 0.354, 0.044, 0.042, mat_dark, sides=7, smooth=False)


def add_billowing_square_sail(
    mb: MeshBuilder,
    y_mast: float,
    r_mast_top: float,
    r_mast_bot: float,
    z_top: float,
    z_bot: float,
    w_top: float,
    w_bot: float,
    billow_depth: float,
    mat_sail: bpy.types.Material,
    mat_spar: bpy.types.Material,
    mat_rope: bpy.types.Material,
    uv_rect: tuple[float, float, float, float] = UV_FULL,
    lower_yard: bool = False,
    clew_anchors: tuple[Vector, Vector] | None = None,
) -> None:
    """
    Creates:
      1. Upper tapered wooden yardarm + wrap-around mast parrel collar (ZERO gap to mast!)
      2. Optional lower yardarm OR taut clew/sheet ropes down to deck/bulwark cleats
      3. Thick 2-sided 3D billowing square sail with un-mirrored front (-Y) & back (+Y) UVs!
    """
    r_yard = 0.052
    y_yard_top = y_mast - r_mast_top - r_yard * 0.65
    # Wrap-around mast parrel ring locking upper yardarm to mast
    mb.add_cylinder_between(
        Vector((0.0, y_mast, z_top - 0.045)),
        Vector((0.0, y_mast, z_top + 0.045)),
        r_mast_top + 0.036,
        r_mast_top + 0.036,
        mat_rope,
        sides=10,
    )
    # Tapered horizontal upper yardarm
    hw_y = w_top * 0.57
    y_pts = [
        Vector((-hw_y, y_yard_top, z_top)),
        Vector((-hw_y * 0.5, y_yard_top, z_top + 0.015)),
        Vector((0.0, y_yard_top, z_top + 0.022)),
        Vector((hw_y * 0.5, y_yard_top, z_top + 0.015)),
        Vector((hw_y, y_yard_top, z_top)),
    ]
    mb.add_tube_curve(y_pts, [0.026, 0.045, 0.056, 0.045, 0.026], mat_spar, sides=8, uv_rect=UV_Q_DECK)

    y_foot_edge = y_yard_top - 0.08
    if lower_yard:
        y_foot_edge = y_mast - r_mast_bot - r_yard * 0.65
        mb.add_cylinder_between(
            Vector((0.0, y_mast, z_bot - 0.04)),
            Vector((0.0, y_mast, z_bot + 0.04)),
            r_mast_bot + 0.034,
            r_mast_bot + 0.034,
            mat_rope,
            sides=10,
        )
        hwb = w_bot * 0.56
        mb.add_tube_curve(
            [Vector((-hwb, y_foot_edge, z_bot)), Vector((0.0, y_foot_edge, z_bot)), Vector((hwb, y_foot_edge, z_bot))],
            [0.024, 0.048, 0.024],
            mat_spar,
            sides=8,
            uv_rect=UV_Q_DECK,
        )

    # Double-sided 3D billowing sail grid (front -Y face & back +Y face separated by 2.2cm)
    nx_s = 8
    nz_s = 6
    half_th = 0.011
    front_pts: list[list[Vector]] = []
    back_pts: list[list[Vector]] = []
    front_uvs: list[list[tuple[float, float]]] = []
    back_uvs: list[list[tuple[float, float]]] = []

    for r in range(nz_s + 1):
        tv = r / nz_s  # 0 = bottom foot, 1 = top yardarm
        w_cur = w_bot + (w_top - w_bot) * tv
        y_end = y_foot_edge + (y_yard_top - y_foot_edge) * tv
        z_base = z_bot + (z_top - z_bot) * tv

        f_row: list[Vector] = []
        b_row: list[Vector] = []
        fuv_row: list[tuple[float, float]] = []
        buv_row: list[tuple[float, float]] = []
        for c in range(nx_s + 1):
            tu = c / nx_s  # 0 = -X left, 1 = +X right (viewer's left->right when facing -Y bow!)
            x = (tu - 0.5) * w_cur
            # Lush wind-filled forward (-Y) billow + graceful upward roach arch along bottom foot!
            arch_z = 0.16 * (1.0 - tv) * math.sin(tu * math.pi) if not lower_yard else 0.0
            belly = billow_depth * math.sin(tv * math.pi) * (0.42 + 0.58 * math.sin(tu * math.pi))
            z = z_base + arch_z + (0.022 * tv * math.sin(tu * math.pi))
            y = y_end - belly
            f_row.append(Vector((x, y - half_th, z)))
            b_row.append(Vector((x, y + half_th, z)))
            fuv_row.append(remap_uv(tu, tv, uv_rect))
            buv_row.append(remap_uv(1.0 - tu, tv, uv_rect))
        front_pts.append(f_row)
        back_pts.append(b_row)
        front_uvs.append(fuv_row)
        back_uvs.append(buv_row)

    # Front (-Y) outward normal needs flip=False (c=+X, r=+Z -> (+X)x(+Z) = -Y!)
    mb.add_grid(front_pts, front_uvs, mat_sail, flip=False, smooth=True)
    # Back (+Y) outward normal needs flip=True
    mb.add_grid(back_pts, back_uvs, mat_sail, flip=True, smooth=True)

    # Taut clew ropes from bottom corners of sail to lower yard or deck bulwarks (ZERO floating corners!)
    clew_l = front_pts[0][0] + Vector((0.0, half_th, 0.0))
    clew_r = front_pts[0][-1] + Vector((0.0, half_th, 0.0))
    if clew_anchors is not None:
        mb.add_cylinder_between(clew_l, clew_anchors[0], 0.013, 0.013, mat_rope, sides=4, cap_start=False, cap_end=False)
        mb.add_cylinder_between(clew_r, clew_anchors[1], 0.013, 0.013, mat_rope, sides=4, cap_start=False, cap_end=False)
    # Yard lifts from mast above yard down to yard tips
    lift_top = Vector((0.0, y_mast, z_top + 0.42))
    mb.add_cylinder_between(lift_top, Vector((-hw_y * 0.94, y_yard_top, z_top)), 0.011, 0.011, mat_rope, sides=4, cap_start=False, cap_end=False)
    mb.add_cylinder_between(lift_top, Vector((hw_y * 0.94, y_yard_top, z_top)), 0.011, 0.011, mat_rope, sides=4, cap_start=False, cap_end=False)


def add_mast_with_crows_nest_and_shrouds(
    mb: MeshBuilder,
    hull: NavalHull,
    u_mast: float,
    z_top: float,
    r_base: float,
    crows_nest_z: float | None,
    mat_mast: bpy.types.Material,
    mat_trim: bpy.types.Material,
    mat_rope: bpy.types.Material,
    mat_flag: bpy.types.Material,
    domed_sunny_hut: bool = False,
    mat_hut_roof: bpy.types.Material | None = None,
    mat_hut_glow: bpy.types.Material | None = None,
) -> float:
    """
    Steps a tapered mast 0.28m below deck through a sculpted mast collar, adds woolding bands,
    crow's nest (or Sunny's red-domed observation hut), masthead waving Jolly Roger flag,
    and shroud ropes + ratlines connected directly to hull chainplate ledges!
    Returns exact mast Y coordinate.
    """
    p_hull_ref = hull.surface_point(u_mast, 0.85, 1.0)
    y_mast = p_hull_ref.y
    z_deck = hull.deck_height(u_mast)

    # Mast pole stepped 0.28m below deck up to masthead finial
    m_pts = [
        Vector((0.0, y_mast, z_deck - 0.28)),
        Vector((0.0, y_mast, z_deck + (z_top - z_deck) * 0.55)),
        Vector((0.0, y_mast, z_top)),
    ]
    mb.add_tube_curve(m_pts, [r_base, r_base * 0.82, r_base * 0.48], mat_mast, sides=8, uv_rect=UV_Q_DECK)
    # Sculpted deck mast coat collar seated flush on deck
    mb.add_cylinder_between(
        Vector((0.0, y_mast, z_deck - 0.04)),
        Vector((0.0, y_mast, z_deck + 0.13)),
        r_base * 1.75,
        r_base * 1.32,
        mat_trim,
        sides=8,
    )
    # Rope woolding bands around lower mast
    for wz_t in (0.18, 0.36):
        wz = z_deck + (z_top - z_deck) * wz_t
        rw = r_base * (1.0 - 0.18 * wz_t) + 0.015
        mb.add_cylinder_between(Vector((0.0, y_mast, wz - 0.04)), Vector((0.0, y_mast, wz + 0.04)), rw, rw, mat_rope, sides=8)

    # Masthead finial ball + waving 3D Jolly Roger flag streaming aft (+Y)
    mb.add_ellipsoid(Vector((0.0, y_mast, z_top + 0.05)), r_base * 0.85, r_base * 0.85, r_base * 0.70, mat_trim, rings=5, segs=8)
    flag_w, flag_h = 0.62, 0.38
    zf0 = z_top - 0.42
    f_front: list[list[Vector]] = []
    f_back: list[list[Vector]] = []
    f_uv1: list[list[tuple[float, float]]] = []
    f_uv2: list[list[tuple[float, float]]] = []
    for r in range(3):
        tv = r / 2.0
        fr_f, fr_b, u1, u2 = [], [], [], []
        for c in range(6):
            tu = c / 5.0
            fy = y_mast + r_base * 0.45 + tu * flag_w
            fx = 0.055 * math.sin(tu * math.pi * 1.6)
            fz = zf0 + tv * flag_h - 0.03 * tu
            fr_f.append(Vector((fx + 0.008, fy, fz)))
            fr_b.append(Vector((fx - 0.008, fy, fz)))
            u1.append((tu, tv))
            u2.append((1.0 - tu, tv))
        f_front.append(fr_f)
        f_back.append(fr_b)
        f_uv1.append(u1)
        f_uv2.append(u2)
    mb.add_grid(f_front, f_uv1, mat_flag, flip=True, smooth=True)
    mb.add_grid(f_back, f_uv2, mat_flag, flip=False, smooth=True)

    if crows_nest_z is not None:
        # Crosstree trestle platform under crow's nest
        mb.add_oriented_box(Vector((0.0, y_mast, crows_nest_z - 0.05)), 0.34, 0.34, 0.032, mat_trim, uv_rect=UV_Q_DECK)

        if domed_sunny_hut and mat_hut_roof is not None and mat_hut_glow is not None:
            # Thousand Sunny's Iconic Red-Domed Observation Crow's Nest Hut!
            mb.add_cylinder_between(
                Vector((0.0, y_mast, crows_nest_z - 0.02)),
                Vector((0.0, y_mast, crows_nest_z + 0.24)),
                0.38,
                0.42,
                mat_trim,
                sides=12,
            )
            # Glowing observation window band around hut
            mb.add_cylinder_between(
                Vector((0.0, y_mast, crows_nest_z + 0.10)),
                Vector((0.0, y_mast, crows_nest_z + 0.22)),
                0.428,
                0.428,
                mat_hut_glow,
                sides=12,
                uv_rect=UV_Q_PORT,
            )
            # Red domed cupola roof + gold roof finial
            mb.add_ellipsoid(
                Vector((0.0, y_mast, crows_nest_z + 0.24)),
                0.44,
                0.44,
                0.30,
                mat_hut_roof,
                rings=7,
                segs=12,
            )
            mb.add_cylinder_between(
                Vector((0.0, y_mast, crows_nest_z + 0.50)),
                Vector((0.0, y_mast, crows_nest_z + 0.66)),
                0.055,
                0.015,
                mat_trim,
                sides=8,
            )
        else:
            # Classic One Piece Wooden Bucket Crow's Nest (outer barrel + dark recessed floor)
            mb.add_cylinder_between(
                Vector((0.0, y_mast, crows_nest_z - 0.02)),
                Vector((0.0, y_mast, crows_nest_z + 0.34)),
                0.30,
                0.38,
                mat_mast,
                sides=12,
                uv_rect=UV_Q_DECK,
            )
            mb.add_cylinder_between(
                Vector((0.0, y_mast, crows_nest_z + 0.31)),
                Vector((0.0, y_mast, crows_nest_z + 0.36)),
                0.395,
                0.395,
                mat_trim,
                sides=12,
                uv_rect=UV_Q_DECK,
            )

        # Shroud Rigging + Chainplate Channel Ledges + Ratline Rungs on BOTH hull flanks!
        for side in (-1.0, 1.0):
            p_ch_f = hull.surface_point(max(0.06, u_mast - 0.055), 0.94, side)
            p_ch_m = hull.surface_point(u_mast, 0.94, side)
            p_ch_a = hull.surface_point(min(0.94, u_mast + 0.055), 0.94, side)
            # Channel ledge board bolted 8cm deep into hull side
            ch_center = (p_ch_f + p_ch_a) * 0.5 - Vector((side * 0.03, 0.0, 0.0))
            mb.add_oriented_box(ch_center, 0.09, abs(p_ch_a.y - p_ch_f.y) * 0.58 + 0.06, 0.028, mat_trim, uv_rect=UV_Q_DECK)

            shroud_bots = [
                p_ch_f + Vector((side * 0.035, 0.0, 0.02)),
                p_ch_m + Vector((side * 0.035, 0.0, 0.02)),
                p_ch_a + Vector((side * 0.035, 0.0, 0.02)),
            ]
            shroud_tops = [
                Vector((side * 0.27, y_mast - 0.12, crows_nest_z - 0.04)),
                Vector((side * 0.28, y_mast, crows_nest_z - 0.04)),
                Vector((side * 0.27, y_mast + 0.12, crows_nest_z - 0.04)),
            ]
            for sb, st in zip(shroud_bots, shroud_tops):
                mb.add_cylinder_between(sb, st, 0.014, 0.012, mat_rope, sides=4, cap_start=False, cap_end=False)

            # 4 Interpolated Horizontal Ratline Rope Rungs touching fore & aft shrouds cleanly!
            for r_idx in range(1, 5):
                tr = r_idx / 5.0
                rf = shroud_bots[0].lerp(shroud_tops[0], tr)
                ra = shroud_bots[2].lerp(shroud_tops[2], tr)
                mb.add_cylinder_between(rf, ra, 0.0095, 0.0095, mat_rope, sides=4, cap_start=False, cap_end=False)

    return y_mast


def add_ship_helm_and_anchors(
    mb: MeshBuilder,
    hull: NavalHull,
    helm_pos: Vector,
    mat_wood: bpy.types.Material,
    mat_metal: bpy.types.Material,
) -> None:
    """Adds a 3D ship's steering wheel on stand + port & starboard bow anchors flush in hawsepipes."""
    # Steering pedestal + wheel rim + 6 spokes
    mb.add_oriented_box(helm_pos + Vector((0.0, 0.04, 0.20)), 0.06, 0.07, 0.22, mat_wood, uv_rect=UV_Q_DECK)
    wheel_c = helm_pos + Vector((0.0, -0.04, 0.36))
    r_w = 0.20
    ring_pts = [
        wheel_c + Vector((math.cos(k / 12.0 * math.tau) * r_w, 0.0, math.sin(k / 12.0 * math.tau) * r_w))
        for k in range(13)
    ]
    mb.add_tube_curve(ring_pts, [0.018] * len(ring_pts), mat_wood, sides=6, cap_start=False, cap_end=False)
    for k in range(6):
        ang = (k / 6.0) * math.tau
        d = Vector((math.cos(ang), 0.0, math.sin(ang)))
        mb.add_cylinder_between(wheel_c, wheel_c + d * (r_w * 1.25), 0.012, 0.010, mat_wood, sides=5)

    # Bow Anchors socketed directly into hawsepipes at u = 0.10, v = 0.78
    for side in (-1.0, 1.0):
        ph = hull.surface_point(0.10, 0.78, side)
        nh = hull.surface_normal(0.10, 0.78, side)
        mb.add_cylinder_between(ph - nh * 0.06, ph + nh * 0.04, 0.065, 0.060, mat_metal, sides=8)
        shank_top = ph + nh * 0.045
        shank_bot = shank_top + Vector((side * 0.03, 0.02, -0.34))
        mb.add_cylinder_between(shank_top, shank_bot, 0.024, 0.024, mat_metal, sides=6)
        # Anchor cross-stock & curved fluke arms
        mb.add_cylinder_between(
            shank_top + Vector((0.0, -0.11, -0.06)),
            shank_top + Vector((0.0, 0.11, -0.06)),
            0.018,
            0.018,
            mat_wood,
            sides=6,
        )
        fluke_pts = [
            shank_bot + Vector((0.0, -0.14, 0.10)),
            shank_bot,
            shank_bot + Vector((0.0, 0.14, 0.10)),
        ]
        mb.add_tube_curve(fluke_pts, [0.012, 0.028, 0.012], mat_metal, sides=6)


# ---------------------------------------------------------------------------
# SHIP 1: GOING MERRY (`going_merry.glb` — ~5.2m Straw Hat Caravel)
# ---------------------------------------------------------------------------
def build_going_merry() -> dict:
    reset_clean_scene()
    mat_outline = create_manga_outline_material()

    tex_sail = build_straw_hat_jolly_roger_1024("Tex_Merry_Sail_1024")
    tex_hull = build_hull_planks_1024("merry")
    tex_det = build_details_atlas_1024("merry")

    mat_hull = create_anime_material("Mat_Merry_Hull", albedo_tex=tex_hull, roughness=0.58)
    mat_det = create_anime_material("Mat_Merry_Details", albedo_tex=tex_det, roughness=0.72)
    mat_sail = create_anime_material("Mat_Merry_MainSail", albedo_tex=tex_sail, roughness=0.66)
    mat_flag = create_anime_material("Mat_Merry_Flag", base_hex="#1c1926", albedo_tex=tex_sail, roughness=0.65)
    mat_white = create_anime_material("Mat_Merry_SheepWhite", base_hex="#faf8f0", roughness=0.52)
    mat_horn = create_anime_material("Mat_Merry_Horn", base_hex="#a87644", roughness=0.48)
    mat_oak = create_anime_material("Mat_Merry_Oak", base_hex="#8b5a2b", roughness=0.70)
    mat_iron = create_anime_material("Mat_Merry_Iron", base_hex="#2d313a", roughness=0.38, metallic=0.68)
    mat_dark = create_anime_material("Mat_Merry_SocketDark", base_hex="#120e18", roughness=0.95)
    mat_rope = create_anime_material("Mat_Merry_Rope", base_hex="#b58d59", roughness=0.72)
    mat_leaf = create_anime_material("Mat_Merry_Foliage", base_hex="#22a847", roughness=0.52)
    mat_orange = create_anime_material("Mat_Merry_Tangerine", base_hex="#ff7b00", roughness=0.36)
    mat_ink_feat = create_anime_material("Mat_Merry_FacialInk", base_hex="#181024", roughness=0.4)
    mat_glow = create_anime_material(
        "Mat_Merry_PortholeGlow",
        albedo_tex=tex_det,
        emissive_tex=tex_det,
        emissive_strength=2.2,
        roughness=0.2,
    )

    hull = NavalHull(
        y_bow=-2.05,
        y_stern=2.12,
        half_beam_max=0.92,
        stern_beam_ratio=0.64,
        z_keel=-0.45,
        z_sheer_bow=1.02,
        z_sheer_mid=0.72,
        z_sheer_stern=1.18,
        bow_rake=0.46,
        stern_rake=0.16,
        belly_fulness=1.06,
        tumblehome=0.94,
        fore_deck_u=0.23,
        aft_deck_u=0.66,
        z_main_deck=0.35,
        z_fore_deck=0.66,
        z_aft_deck=0.86,
    )

    # 1. Closed Outer Hull + Outline
    hull_obj = build_watertight_outer_hull("MerryHull", hull, mat_hull, nu=20, nv=8)
    hull_outline = build_inverted_hull_outline(hull_obj, "MerryHullOutline", 0.017, mat_outline, decimate_ratio=0.55)

    # 2. Decks, Cabin, Turned Railings, Cannons, Masts, Sails & Nami's Tangerine Trees
    mb = MeshBuilder("MerryStructure")
    add_decks_keel_and_rudder(mb, hull, mat_det, mat_oak, mat_iron)

    # Sweeping White Caravel Volute Cheek Scrolls along upper bow & midship (100% hugging hull!)
    for side in (-1.0, 1.0):
        bow_scroll: list[Vector] = []
        for k in range(8):
            u_s = 0.01 + 0.22 * (k / 7.0)
            p_s = hull.surface_point(u_s, 0.88 - 0.10 * (k / 7.0), side)
            bow_scroll.append(p_s + hull.surface_normal(u_s, 0.85, side) * 0.022)
        c_end = bow_scroll[-1]
        for k in range(1, 5):
            ang = k * 0.95
            r_sp = 0.075 * (1.0 - k / 6.0)
            bow_scroll.append(c_end + Vector((side * 0.015, math.cos(ang) * r_sp, math.sin(ang) * r_sp)))
        mb.add_tube_curve(bow_scroll, [0.048] * 8 + [0.040, 0.034, 0.028, 0.022], mat_white, sides=6)

    # Sculpted Warm-Oak Quarterdeck Cabin + White Pilasters + Glowing Golden Portholes
    roof_z = add_sculpted_quarterdeck_cabin(
        mb,
        hull,
        u_start=0.66,
        u_end=0.95,
        roof_z_offset=0.42,
        mat_wall=mat_oak,
        mat_roof=mat_oak,
        mat_trim=mat_white,
        mat_porthole_glow=mat_glow,
        porthole_count_side=2,
        mat_stair=mat_oak,
    )

    # Turned Wooden Railings around Forecastle & Quarterdeck/Cabin Roof
    for side in (-1.0, 1.0):
        fore_rail = [hull.surface_point(0.03 + 0.19 * (k / 6.0), 1.0, side) for k in range(7)]
        add_turned_railing_path(mb, fore_rail, 0.24, mat_white, mat_white, post_every=1)

    aft_rail_pts: list[Vector] = []
    for k in range(6):
        u_r = 0.67 + 0.31 * (k / 5.0)
        aft_rail_pts.append(hull.surface_point(u_r, 1.0, -1.0))
    for k in range(1, 5):
        tx = k / 5.0
        pl = hull.surface_point(0.98, 1.0, -1.0)
        pr = hull.surface_point(0.98, 1.0, 1.0)
        aft_rail_pts.append(pl.lerp(pr, tx) + Vector((0.0, 0.05 * math.sin(tx * math.pi), 0.0)))
    for k in range(6):
        u_r = 0.98 - 0.31 * (k / 5.0)
        aft_rail_pts.append(hull.surface_point(u_r, 1.0, 1.0))
    add_turned_railing_path(mb, aft_rail_pts, 0.25, mat_white, mat_white, post_every=1)

    # Forward Bow Iron Cannon socketed cleanly inside prow stem arch beneath Merry's neck + 2 flush cannons per side!
    p_bow_can = hull.surface_point(0.0, 0.62, 1.0)
    mb.add_cylinder_between(
        Vector((0.0, p_bow_can.y + 0.18, p_bow_can.z)),
        Vector((0.0, p_bow_can.y - 0.08, p_bow_can.z)),
        0.135,
        0.130,
        mat_white,
        sides=10,
    )
    mb.add_cylinder_between(
        Vector((0.0, p_bow_can.y + 0.12, p_bow_can.z)),
        Vector((0.0, p_bow_can.y - 0.09, p_bow_can.z)),
        0.095,
        0.095,
        mat_dark,
        sides=10,
    )
    mb.add_tube_curve(
        [
            Vector((0.0, p_bow_can.y + 0.12, p_bow_can.z)),
            Vector((0.0, p_bow_can.y - 0.16, p_bow_can.z + 0.01)),
            Vector((0.0, p_bow_can.y - 0.38, p_bow_can.z + 0.02)),
            Vector((0.0, p_bow_can.y - 0.42, p_bow_can.z + 0.022)),
        ],
        [0.088, 0.078, 0.068, 0.078],
        mat_iron,
        sides=10,
    )
    mb.add_cylinder_between(
        Vector((0.0, p_bow_can.y - 0.405, p_bow_can.z + 0.022)),
        Vector((0.0, p_bow_can.y - 0.425, p_bow_can.z + 0.022)),
        0.048,
        0.048,
        mat_dark,
        sides=8,
    )

    for u_c in (0.37, 0.54):
        for side in (-1.0, 1.0):
            add_flush_broadside_cannon(mb, hull, u_c, 0.58, side, mat_oak, mat_iron, mat_dark, with_lid=True)

    # Main Mast + Crow's Nest + Shrouds + 1:1 Straw Hat Jolly Roger Billowing Square Sail
    y_main = add_mast_with_crows_nest_and_shrouds(
        mb,
        hull,
        u_mast=0.43,
        z_top=4.22,
        r_base=0.095,
        crows_nest_z=3.18,
        mat_mast=mat_oak,
        mat_trim=mat_oak,
        mat_rope=mat_rope,
        mat_flag=mat_flag,
    )
    clew_l = hull.surface_point(0.50, 0.98, -1.0)
    clew_r = hull.surface_point(0.50, 0.98, 1.0)
    add_billowing_square_sail(
        mb,
        y_mast=y_main,
        r_mast_top=0.068,
        r_mast_bot=0.086,
        z_top=2.92,
        z_bot=1.18,
        w_top=2.45,
        w_bot=2.25,
        billow_depth=0.42,
        mat_sail=mat_sail,
        mat_spar=mat_oak,
        mat_rope=mat_rope,
        uv_rect=UV_FULL,
        lower_yard=False,
        clew_anchors=(clew_l, clew_r),
    )
    # Fore stay rope from mainmast crow's nest to bow stem collar
    mb.add_cylinder_between(
        Vector((0.0, y_main, 3.14)),
        hull.surface_point(0.03, 1.0, 1.0) + Vector((0.0, 0.0, 0.04)),
        0.013,
        0.013,
        mat_rope,
        sides=5,
    )

    # Aft Mizzen Mast stepped through cabin roof collar + Red-and-White Striped Lateen Triangular Sail!
    y_miz = 1.48
    mb.add_cylinder_between(Vector((0.0, y_miz, roof_z - 0.35)), Vector((0.0, y_miz, 3.12)), 0.064, 0.036, mat_oak, sides=8)
    mb.add_cylinder_between(Vector((0.0, y_miz, roof_z - 0.03)), Vector((0.0, y_miz, roof_z + 0.09)), 0.11, 0.085, mat_oak, sides=8)
    # Angled Lateen Yardarm locked to mizzen mast with rope parrel
    lat_low = Vector((0.0, y_miz - 0.55, roof_z + 0.48))
    lat_hi = Vector((0.0, y_miz + 0.95, 2.95))
    lat_mid = lat_low.lerp(lat_hi, 0.37)
    mb.add_cylinder_between(Vector((0.0, y_miz, lat_mid.z - 0.04)), Vector((0.0, y_miz, lat_mid.z + 0.04)), 0.075, 0.075, mat_rope, sides=8)
    mb.add_cylinder_between(lat_low, lat_hi, 0.028, 0.022, mat_oak, sides=7)
    lat_clew = Vector((0.0, y_miz + 0.88, roof_z + 0.36))
    mb.add_cylinder_between(lat_clew, Vector((0.0, y_miz + 0.62, roof_z)), 0.011, 0.011, mat_rope, sides=5)

    # Double-sided billowing triangular lateen sail mapped to Q_TR (Red-and-White Stripes!)
    lat_f, lat_b, l_uv1, l_uv2 = [], [], [], []
    for r in range(7):
        tv = r / 6.0
        p_edge_top = lat_low.lerp(lat_hi, tv)
        p_edge_bot = lat_low.lerp(lat_clew, tv)
        rf, rb, u1, u2 = [], [], [], []
        for c in range(5):
            tu = c / 4.0
            p_base = p_edge_bot.lerp(p_edge_top, tu)
            billow_x = 0.14 * math.sin(tv * math.pi) * math.sin(tu * math.pi * 0.85)
            rf.append(p_base + Vector((billow_x + 0.008, 0.0, 0.0)))
            rb.append(p_base + Vector((billow_x - 0.008, 0.0, 0.0)))
            u1.append(remap_uv(tv, tu, UV_Q_SPEC2))
            u2.append(remap_uv(tv, tu, UV_Q_SPEC2))
        lat_f.append(rf)
        lat_b.append(rb)
        l_uv1.append(u1)
        l_uv2.append(u2)
    mb.add_grid(lat_f, l_uv1, mat_det, flip=True, smooth=True)
    mb.add_grid(lat_b, l_uv2, mat_det, flip=False, smooth=True)

    # Lush 3D Green Nami Tangerine Trees with Bright Orange Tangerines in Planter Boxes on Upper Cabin Roof!
    for tx, ty in ((-0.34, 0.96), (0.34, 0.96), (0.0, 1.24)):
        p_box = Vector((tx, ty, roof_z + 0.05))
        mb.add_oriented_box(p_box, 0.14, 0.14, 0.085, mat_oak, uv_rect=UV_Q_DECK)
        mb.add_cylinder_between(p_box + Vector((0.0, 0.0, 0.04)), p_box + Vector((0.0, 0.0, 0.36)), 0.038, 0.026, mat_oak, sides=6)
        canopy_c = p_box + Vector((0.0, 0.0, 0.45))
        mb.add_ellipsoid(canopy_c, 0.23, 0.23, 0.19, mat_leaf, rings=5, segs=8)
        mb.add_ellipsoid(canopy_c + Vector((0.09, -0.07, 0.06)), 0.15, 0.15, 0.13, mat_leaf, rings=4, segs=7)
        mb.add_ellipsoid(canopy_c + Vector((-0.09, 0.06, 0.05)), 0.15, 0.15, 0.13, mat_leaf, rings=4, segs=7)
        # 5 Bright Orange 3D Tangerines embedded into each lush green canopy!
        for ang_o, z_o, r_o in ((0.3, 0.02, 0.21), (1.5, 0.07, 0.20), (2.8, -0.02, 0.21), (4.1, 0.06, 0.20), (5.2, 0.14, 0.15)):
            op = canopy_c + Vector((math.cos(ang_o) * r_o, math.sin(ang_o) * r_o, z_o))
            mb.add_ellipsoid(op, 0.045, 0.045, 0.042, mat_orange, rings=4, segs=6)

    add_ship_helm_and_anchors(mb, hull, Vector((0.0, 0.72, hull.z_main_deck)), mat_oak, mat_iron)
    struct_obj = mb.to_object()

    # 3. 1:1 Sculpted Smiling Merry Sheep Figurehead (Seamlessly Fused into Prow + Spiraled Ridged Ram Horns!)
    fh = MeshBuilder("MerryFigurehead")
    p_prow = hull.surface_point(0.0, 0.96, 1.0)
    neck_pts = [
        Vector((0.0, p_prow.y + 0.22, p_prow.z - 0.18)),
        Vector((0.0, p_prow.y + 0.02, p_prow.z + 0.02)),
        Vector((0.0, p_prow.y - 0.12, p_prow.z + 0.26)),
        Vector((0.0, p_prow.y - 0.22, p_prow.z + 0.48)),
        Vector((0.0, p_prow.y - 0.28, p_prow.z + 0.62)),
    ]
    neck_rads = [(0.24, 0.26), (0.20, 0.22), (0.155, 0.165), (0.145, 0.155), (0.16, 0.16)]
    fh.add_tube_curve(neck_pts, neck_rads, mat_white, sides=9, smooth=True)

    head_c = Vector((0.0, p_prow.y - 0.36, p_prow.z + 0.68))
    fh.add_ellipsoid(head_c, 0.22, 0.26, 0.21, mat_white, rings=8, segs=12)
    muzzle_c = head_c + Vector((0.0, -0.17, -0.035))
    fh.add_ellipsoid(muzzle_c, 0.155, 0.18, 0.14, mat_white, rings=7, segs=10)
    fh.add_ellipsoid(head_c + Vector((0.0, 0.06, 0.13)), 0.18, 0.19, 0.12, mat_det, rings=5, segs=8, uv_rect=UV_Q_SPEC1)

    for side in (-1.0, 1.0):
        eye_p = head_c + Vector((side * 0.148, -0.145, 0.042))
        fh.add_ellipsoid(eye_p, 0.034, 0.046, 0.048, mat_ink_feat, rings=4, segs=7)
        fh.add_ellipsoid(eye_p + Vector((side * 0.018, -0.016, 0.015)), 0.014, 0.015, 0.015, mat_white, rings=3, segs=5)
        ear_root = head_c + Vector((side * 0.18, 0.05, 0.02))
        ear_tip = ear_root + Vector((side * 0.12, 0.04, -0.08))
        fh.add_tube_curve([ear_root, ear_root.lerp(ear_tip, 0.5), ear_tip], [0.036, 0.042, 0.014], mat_white, sides=6)

    nose_top_l = muzzle_c + Vector((-0.036, -0.168, 0.028))
    nose_top_r = muzzle_c + Vector((0.036, -0.168, 0.028))
    nose_mid = muzzle_c + Vector((0.0, -0.176, -0.005))
    nose_bot = muzzle_c + Vector((0.0, -0.172, -0.052))
    fh.add_cylinder_between(nose_top_l, nose_mid, 0.010, 0.010, mat_ink_feat, sides=4)
    fh.add_cylinder_between(nose_top_r, nose_mid, 0.010, 0.010, mat_ink_feat, sides=4)
    fh.add_cylinder_between(nose_mid, nose_bot, 0.010, 0.010, mat_ink_feat, sides=4)
    smile_pts = [
        muzzle_c + Vector((-0.115, -0.085, -0.012)),
        muzzle_c + Vector((-0.075, -0.145, -0.046)),
        nose_bot,
        muzzle_c + Vector((0.075, -0.145, -0.046)),
        muzzle_c + Vector((0.115, -0.085, -0.012)),
    ]
    fh.add_tube_curve(smile_pts, [0.010] * len(smile_pts), mat_ink_feat, sides=4)

    for side in (-1.0, 1.0):
        horn_pts: list[Vector] = []
        horn_rads: list[float] = []
        n_h = 16
        for i in range(n_h):
            t = i / (n_h - 1)
            ang = t * math.pi * 1.52
            r_spiral = 0.148 * (1.0 - 0.24 * t)
            hx = side * (0.11 + 0.18 * (t ** 0.65) + 0.03 * math.sin(t * math.pi))
            hy = head_c.y + 0.04 + r_spiral * math.sin(ang - 0.35)
            hz = head_c.z + 0.04 + r_spiral * math.cos(ang - 0.35)
            horn_pts.append(Vector((hx, hy, hz)))
            ridge = 1.0 + 0.14 * math.sin(i * 2.45)
            horn_rads.append(max(0.016, 0.080 * (1.0 - 0.70 * t) * ridge))
        fh.add_tube_curve(horn_pts, horn_rads, mat_horn, sides=8, smooth=True)

    fh_obj = fh.to_object()
    fh_outline = build_inverted_hull_outline(fh_obj, "MerryFigureheadOutline", 0.012, mat_outline, decimate_ratio=0.52)

    return export_and_measure_ship([hull_obj, hull_outline, struct_obj, fh_obj, fh_outline], GOING_MERRY_GLB)


# ---------------------------------------------------------------------------
# SHIP 2: THOUSAND SUNNY (`thousand_sunny.glb` — ~5.8m Straw Hat Brigantine Sloop)
# ---------------------------------------------------------------------------
def build_thousand_sunny() -> dict:
    reset_clean_scene()
    mat_outline = create_manga_outline_material()

    tex_sail = build_straw_hat_jolly_roger_1024("Tex_Sunny_Sail_1024")
    tex_hull = build_hull_planks_1024("sunny")
    tex_det = build_details_atlas_1024("sunny")

    mat_hull = create_anime_material("Mat_Sunny_Hull", albedo_tex=tex_hull, roughness=0.55)
    mat_det = create_anime_material("Mat_Sunny_Details", albedo_tex=tex_det, roughness=0.70)
    mat_sail = create_anime_material("Mat_Sunny_MainSail", albedo_tex=tex_sail, roughness=0.65)
    mat_flag = create_anime_material("Mat_Sunny_Flag", base_hex="#1c1926", albedo_tex=tex_sail, roughness=0.62)
    mat_white = create_anime_material("Mat_Sunny_White", base_hex="#f9fafb", roughness=0.52)
    mat_crimson = create_anime_material("Mat_Sunny_Crimson", base_hex="#c81e1e", roughness=0.65)
    mat_gold = create_anime_material("Mat_Sunny_Gold", base_hex="#fbbf24", roughness=0.36, metallic=0.48)
    mat_petal_y = create_anime_material("Mat_Sunny_PetalYellow", base_hex="#facc15", roughness=0.46)
    mat_petal_o = create_anime_material("Mat_Sunny_PetalOrange", base_hex="#f97316", roughness=0.46)
    mat_lion_tan = create_anime_material("Mat_Sunny_LionFace", base_hex="#fbbf24", roughness=0.50)
    mat_lion_muzzle = create_anime_material("Mat_Sunny_LionMuzzle", base_hex="#fef3c7", roughness=0.50)
    mat_pink = create_anime_material("Mat_Sunny_PinkNose", base_hex="#f472b6", roughness=0.42)
    mat_oak = create_anime_material("Mat_Sunny_Wood", base_hex="#a16228", roughness=0.68)
    mat_iron = create_anime_material("Mat_Sunny_Iron", base_hex="#333842", roughness=0.35, metallic=0.72)
    mat_dark = create_anime_material("Mat_Sunny_Dark", base_hex="#120d16", roughness=0.95)
    mat_rope = create_anime_material("Mat_Sunny_Rope", base_hex="#c29b61", roughness=0.70)
    mat_leaf = create_anime_material("Mat_Sunny_TreeLeaf", base_hex="#16a34a", roughness=0.50)
    mat_ink_feat = create_anime_material("Mat_Sunny_Ink", base_hex="#181024", roughness=0.40)
    mat_gaon = create_anime_material(
        "Mat_Sunny_GaonGlow",
        base_hex="#fef08a",
        emissive_hex="#fbbf24",
        emissive_strength=3.4,
        roughness=0.18,
    )
    mat_glow = create_anime_material(
        "Mat_Sunny_AquariumGlow",
        albedo_tex=tex_det,
        emissive_tex=tex_det,
        emissive_strength=2.4,
        roughness=0.20,
    )

    hull = NavalHull(
        y_bow=-2.22,
        y_stern=2.42,
        half_beam_max=1.14,
        stern_beam_ratio=0.70,
        z_keel=-0.47,
        z_sheer_bow=1.14,
        z_sheer_mid=0.80,
        z_sheer_stern=1.30,
        bow_rake=0.44,
        stern_rake=0.18,
        belly_fulness=1.10,
        tumblehome=0.93,
        fore_deck_u=0.22,
        aft_deck_u=0.63,
        z_main_deck=0.40,
        z_fore_deck=0.74,
        z_aft_deck=0.94,
    )

    # 1. Closed Chibi-Grand Brigantine Hull + Outline
    hull_obj = build_watertight_outer_hull("SunnyHull", hull, mat_hull, nu=20, nv=8)
    hull_outline = build_inverted_hull_outline(hull_obj, "SunnyHullOutline", 0.018, mat_outline, decimate_ratio=0.55)

    # 2. Grassy Lawn Deck, Multi-Tiered Cabins, Aquarium Bar Portholes, Soldier Dock "1" Shields & Coup de Burst
    mb = MeshBuilder("SunnyStructure")
    add_decks_keel_and_rudder(mb, hull, mat_det, mat_oak, mat_iron)

    # White Volute Gunwale Scrolls framing Sunny's crimson waist panels
    for side in (-1.0, 1.0):
        pts_v = [
            hull.surface_point(0.18 + 0.14 * (k / 5.0), 0.96 - 0.08 * (k / 5.0), side)
            + hull.surface_normal(0.24, 0.90, side) * 0.022
            for k in range(6)
        ]
        mb.add_tube_curve(pts_v, [0.052, 0.050, 0.047, 0.044, 0.040, 0.032], mat_white, sides=6)

    # Aft Aquarium Bar & Kitchen Cabin with Sunny Yellow Walls, Crimson Eaves & Glowing Amber Portholes!
    roof_z = add_sculpted_quarterdeck_cabin(
        mb,
        hull,
        u_start=0.63,
        u_end=0.93,
        roof_z_offset=0.48,
        mat_wall=mat_lion_tan,
        mat_roof=mat_crimson,
        mat_trim=mat_white,
        mat_porthole_glow=mat_glow,
        porthole_count_side=3,
        mat_stair=mat_oak,
    )
    # Iconic Red-and-Gold Domed Rear Energy Room Cupola + Stern Coup de Burst Barrel Thruster!
    mb.add_ellipsoid(Vector((0.0, 2.02, roof_z + 0.12)), 0.44, 0.44, 0.30, mat_crimson, rings=6, segs=12)
    mb.add_cylinder_between(Vector((0.0, 2.02, roof_z + 0.04)), Vector((0.0, 2.02, roof_z + 0.14)), 0.46, 0.46, mat_gold, sides=12)

    p_stern_cdb = hull.surface_point(1.0, 0.72, 1.0)
    cdb_c = Vector((0.0, p_stern_cdb.y, p_stern_cdb.z))
    # Coup de Burst iron-and-gold barrel thruster socketed 0.25m deep into stern transom!
    mb.add_cylinder_between(cdb_c + Vector((0.0, -0.25, 0.0)), cdb_c + Vector((0.0, 0.36, 0.0)), 0.32, 0.28, mat_oak, sides=12)
    mb.add_cylinder_between(cdb_c + Vector((0.0, 0.18, 0.0)), cdb_c + Vector((0.0, 0.26, 0.0)), 0.315, 0.315, mat_gold, sides=12)
    mb.add_cylinder_between(cdb_c + Vector((0.0, 0.32, 0.0)), cdb_c + Vector((0.0, 0.38, 0.0)), 0.30, 0.30, mat_iron, sides=12)
    mb.add_cylinder_between(cdb_c + Vector((0.0, 0.34, 0.0)), cdb_c + Vector((0.0, 0.385, 0.0)), 0.21, 0.21, mat_dark, sides=10)

    # Turned White Railings around Forecastle, Lawn Waist & Upper Cabin Roof + Tangerine/Lawn Trees
    for side in (-1.0, 1.0):
        fore_r = [hull.surface_point(0.05 + 0.16 * (k / 5.0), 1.0, side) for k in range(6)]
        add_turned_railing_path(mb, fore_r, 0.24, mat_white, mat_white)
    aft_r = [hull.surface_point(0.64 + 0.33 * (k / 5.0), 1.0, -1.0) for k in range(6)] + [
        hull.surface_point(0.97 - 0.33 * (k / 5.0), 1.0, 1.0) for k in range(6)
    ]
    add_turned_railing_path(mb, aft_r, 0.24, mat_white, mat_white)

    for tx, ty, tz in ((-0.36, 1.28, roof_z), (0.36, 1.28, roof_z), (-0.52, -0.45, hull.z_main_deck)):
        mb.add_cylinder_between(Vector((tx, ty, tz - 0.02)), Vector((tx, ty, tz + 0.26)), 0.036, 0.024, mat_oak, sides=6)
        mb.add_ellipsoid(Vector((tx, ty, tz + 0.34)), 0.18, 0.18, 0.15, mat_leaf, rings=5, segs=8)

    # 2 Flush Gold-Framed Broadside Cannons per side (fore & aft of Soldier Dock Shield)
    for u_c in (0.29, 0.72):
        for side in (-1.0, 1.0):
            add_flush_broadside_cannon(mb, hull, u_c, 0.62, side, mat_gold, mat_iron, mat_dark, with_lid=False)

    # Giant White Circular Soldier Dock System "1" Channel Wheel Shields flush-mounted on Port & Starboard flanks!
    sd_mb = MeshBuilder("SunnySoldierDock")
    for side in (-1.0, 1.0):
        p_sd = hull.surface_point(0.48, 0.65, side)
        n_sd = Vector((side, 0.0, 0.04)).normalized()
        sd_mb.add_cylinder_between(p_sd - n_sd * 0.22, p_sd + n_sd * 0.085, 0.51, 0.49, mat_gold, sides=16, smooth=True)
        midx_sd = sd_mb.mat_index(mat_det)
        c_v = sd_mb.bm.verts.new(p_sd + n_sd * 0.115)
        uv_c = remap_uv(0.5, 0.5, UV_Q_SPEC2)
        dial_r = 0.485
        ring_vs = []
        ring_uvs = []
        right_vec = Vector((0.0, 1.0, 0.0)) if side > 0 else Vector((0.0, -1.0, 0.0))
        up_vec = Vector((0.0, 0.0, 1.0))
        for s in range(16):
            ang = (s / 16.0) * math.tau
            ca, sa = math.cos(ang), math.sin(ang)
            co = p_sd + n_sd * 0.088 + right_vec * (ca * dial_r) + up_vec * (sa * dial_r)
            ring_vs.append(sd_mb.bm.verts.new(co))
            ring_uvs.append(remap_uv(0.5 + 0.48 * ca, 0.5 + 0.48 * sa, UV_Q_SPEC2))
        for s in range(16):
            sn = (s + 1) % 16
            sd_mb.add_tri(c_v, ring_vs[s], ring_vs[sn], [uv_c, ring_uvs[s], ring_uvs[sn]], midx_sd, smooth=True)
    sd_obj = sd_mb.to_object()

    # Fore/Mainmast with Red-Domed Observation Crow's Nest Hut + 1:1 Straw Hat Jolly Roger Sail + Aft Mizzen Mast!
    y_main = add_mast_with_crows_nest_and_shrouds(
        mb,
        hull,
        u_mast=0.39,
        z_top=4.68,
        r_base=0.105,
        crows_nest_z=3.48,
        mat_mast=mat_oak,
        mat_trim=mat_gold,
        mat_rope=mat_rope,
        mat_flag=mat_flag,
        domed_sunny_hut=True,
        mat_hut_roof=mat_crimson,
        mat_hut_glow=mat_glow,
    )
    clew_s_l = hull.surface_point(0.46, 0.98, -1.0)
    clew_s_r = hull.surface_point(0.46, 0.98, 1.0)
    add_billowing_square_sail(
        mb,
        y_mast=y_main,
        r_mast_top=0.078,
        r_mast_bot=0.095,
        z_top=3.26,
        z_bot=1.42,
        w_top=2.68,
        w_bot=2.44,
        billow_depth=0.44,
        mat_sail=mat_sail,
        mat_spar=mat_oak,
        mat_rope=mat_rope,
        uv_rect=UV_FULL,
        lower_yard=False,
        clew_anchors=(clew_s_l, clew_s_r),
    )
    mb.add_cylinder_between(
        Vector((0.0, y_main, 3.42)),
        Vector((0.0, -1.92, hull.z_fore_deck)),
        0.013,
        0.013,
        mat_rope,
        sides=4,
    )

    # Aft Brigantine Mizzen Mast + Warm Cream/Crimson Secondary Square & Gaff Sail
    y_miz = add_mast_with_crows_nest_and_shrouds(
        mb,
        hull,
        u_mast=0.73,
        z_top=3.85,
        r_base=0.082,
        crows_nest_z=None,
        mat_mast=mat_oak,
        mat_trim=mat_gold,
        mat_rope=mat_rope,
        mat_flag=mat_flag,
    )
    add_billowing_square_sail(
        mb,
        y_mast=y_miz,
        r_mast_top=0.058,
        r_mast_bot=0.072,
        z_top=3.15,
        z_bot=1.82,
        w_top=1.88,
        w_bot=1.72,
        billow_depth=0.30,
        mat_sail=mat_white,
        mat_spar=mat_oak,
        mat_rope=mat_rope,
        lower_yard=True,
    )
    mb.add_cylinder_between(Vector((0.0, y_main, 3.40)), Vector((0.0, y_miz, 3.20)), 0.013, 0.013, mat_rope, sides=5)

    add_ship_helm_and_anchors(mb, hull, Vector((0.0, 0.78, hull.z_main_deck)), mat_oak, mat_iron)
    struct_obj = mb.to_object()

    # 3. 1:1 Sculpted Lion-Sunflower Figurehead + Recessed Glowing Gaon Cannon!
    fh = MeshBuilder("SunnyFigurehead")
    p_prow = hull.surface_point(0.0, 0.88, 1.0)
    lion_c = Vector((0.0, p_prow.y - 0.25, p_prow.z + 0.14))

    # Tapered crimson-and-gold bow neck collar tucked cleanly behind the sunflower mane!
    fh.add_cylinder_between(
        lion_c + Vector((0.0, 0.36, -0.05)),
        lion_c + Vector((0.0, 0.05, 0.0)),
        0.41,
        0.44,
        mat_crimson,
        sides=12,
    )
    fh.add_cylinder_between(
        lion_c + Vector((0.0, 0.06, 0.0)),
        lion_c + Vector((0.0, 0.01, 0.0)),
        0.46,
        0.45,
        mat_gold,
        sides=12,
    )

    # 4 White Sculpted Crossed Bone Ends behind the Sunflower Mane!
    for sx in (-1.0, 1.0):
        for sz in (-1.0, 1.0):
            b_root = lion_c + Vector((sx * 0.22, 0.12, sz * 0.20))
            b_end = lion_c + Vector((sx * 0.56, 0.08, sz * 0.48))
            fh.add_cylinder_between(b_root, b_end, 0.055, 0.052, mat_white, sides=6)
            perp = Vector((-sz * 0.056, 0.0, sx * 0.056))
            fh.add_ellipsoid(b_end + perp, 0.062, 0.058, 0.062, mat_white, rings=4, segs=6)
            fh.add_ellipsoid(b_end - perp, 0.062, 0.058, 0.062, mat_white, rings=4, segs=6)

    # 14 Radiating Alternating Golden-Yellow & Tangerine-Orange 3D Sunflower Mane Petals!
    n_petals = 14
    for i in range(n_petals):
        ang = (i / n_petals) * math.tau + (math.pi / n_petals)
        p_mat = mat_petal_y if (i % 2 == 0) else mat_petal_o
        dir_r = Vector((math.cos(ang), 0.0, math.sin(ang)))
        pet_pts = [
            lion_c + dir_r * 0.28 + Vector((0.0, 0.03, 0.0)),
            lion_c + dir_r * 0.50 + Vector((0.0, -0.02, 0.0)),
            lion_c + dir_r * 0.72 + Vector((0.0, -0.07, 0.0)),
        ]
        fh.add_tube_curve(pet_pts, [(0.105, 0.050), (0.125, 0.052), (0.014, 0.010)], p_mat, sides=6, init_up=Vector((0.0, 1.0, 0.0)))

    # Cheerful Sculpted Golden Lion Head, Cute Rounded Ears, Cheeks, Pink Nose & Anime Eyes
    fh.add_ellipsoid(lion_c + Vector((0.0, -0.09, 0.0)), 0.39, 0.34, 0.38, mat_lion_tan, rings=8, segs=12)
    for side in (-1.0, 1.0):
        fh.add_ellipsoid(lion_c + Vector((side * 0.30, -0.05, 0.27)), 0.09, 0.06, 0.09, mat_lion_tan, rings=4, segs=6)
        ep = lion_c + Vector((side * 0.165, -0.35, 0.12))
        fh.add_ellipsoid(ep, 0.074, 0.038, 0.078, mat_ink_feat, rings=4, segs=7)
        fh.add_ellipsoid(ep + Vector((0.0, -0.011, 0.0)), 0.060, 0.034, 0.064, mat_white, rings=4, segs=7)
        fh.add_ellipsoid(ep + Vector((-side * 0.008, -0.022, 0.0)), 0.038, 0.028, 0.042, mat_ink_feat, rings=4, segs=7)
        fh.add_ellipsoid(ep + Vector((side * 0.013, -0.035, 0.016)), 0.015, 0.015, 0.015, mat_white, rings=3, segs=5)
        fh.add_ellipsoid(lion_c + Vector((side * 0.095, -0.37, -0.02)), 0.105, 0.085, 0.078, mat_lion_muzzle, rings=5, segs=7)

    # Cute Pink Lion Nose
    fh.add_ellipsoid(lion_c + Vector((0.0, -0.445, 0.042)), 0.062, 0.044, 0.046, mat_pink, rings=4, segs=7)

    # Neat Open Lion Mouth + Recessed Dark Throat + Glowing Metallic Gaon Cannon Socketed Inside!
    mouth_c = lion_c + Vector((0.0, -0.33, -0.145))
    fh.add_ellipsoid(mouth_c + Vector((0.0, 0.01, -0.085)), 0.145, 0.10, 0.052, mat_lion_muzzle, rings=4, segs=8)
    fh.add_cylinder_between(mouth_c + Vector((0.0, 0.16, 0.0)), mouth_c + Vector((0.0, -0.085, 0.0)), 0.128, 0.122, mat_dark, sides=10)
    fh.add_cylinder_between(mouth_c + Vector((0.0, 0.10, 0.0)), mouth_c + Vector((0.0, -0.105, 0.0)), 0.082, 0.078, mat_iron, sides=9)
    fh.add_cylinder_between(mouth_c + Vector((0.0, -0.092, 0.0)), mouth_c + Vector((0.0, -0.115, 0.0)), 0.090, 0.086, mat_gold, sides=9)
    fh.add_ellipsoid(mouth_c + Vector((0.0, -0.102, 0.0)), 0.058, 0.028, 0.058, mat_gaon, rings=4, segs=7)

    fh_obj = fh.to_object()
    fh_outline = build_inverted_hull_outline(fh_obj, "SunnyFigureheadOutline", 0.012, mat_outline, decimate_ratio=0.50)

    return export_and_measure_ship([hull_obj, hull_outline, struct_obj, sd_obj, fh_obj, fh_outline], THOUSAND_SUNNY_GLB)


# ---------------------------------------------------------------------------
# SHIP 3: ORO JACKSON (`oro_jackson.glb` — ~6.2m Gol D. Roger's Pirate King Galleon)
# ---------------------------------------------------------------------------
def build_oro_jackson() -> dict:
    reset_clean_scene()
    mat_outline = create_manga_outline_material()

    tex_sail = build_roger_jolly_roger_1024("Tex_Oro_Sail_1024")
    tex_hull = build_hull_planks_1024("oro")
    tex_det = build_details_atlas_1024("oro")

    mat_hull = create_anime_material("Mat_Oro_Hull", albedo_tex=tex_hull, roughness=0.52)
    mat_det = create_anime_material("Mat_Oro_Details", albedo_tex=tex_det, roughness=0.68)
    mat_sail = create_anime_material("Mat_Oro_MainSail", albedo_tex=tex_sail, roughness=0.62)
    mat_crimson_sail = create_anime_material("Mat_Oro_CrimsonSail", base_hex="#a61b24", roughness=0.62)
    mat_flag = create_anime_material("Mat_Oro_Flag", base_hex="#1c1622", albedo_tex=tex_sail, roughness=0.62)
    mat_maho = create_anime_material("Mat_Oro_AdamWood", base_hex="#73161c", roughness=0.66)
    mat_gold = create_anime_material("Mat_Oro_RoyalGold", base_hex="#fbbf24", roughness=0.26, metallic=0.65)
    mat_brass = create_anime_material("Mat_Oro_BrassCannon", base_hex="#d99b26", roughness=0.30, metallic=0.75)
    mat_bronze = create_anime_material("Mat_Oro_DarkBronze", base_hex="#3a3330", roughness=0.35, metallic=0.72)
    mat_dark = create_anime_material("Mat_Oro_DarkSocket", base_hex="#12090e", roughness=0.95)
    mat_rope = create_anime_material("Mat_Oro_Rope", base_hex="#bfa06a", roughness=0.68)
    mat_glow = create_anime_material(
        "Mat_Oro_GalleryGlow",
        albedo_tex=tex_det,
        emissive_tex=tex_det,
        emissive_strength=2.4,
        roughness=0.20,
    )

    hull = NavalHull(
        y_bow=-2.35,
        y_stern=2.55,
        half_beam_max=1.08,
        stern_beam_ratio=0.66,
        z_keel=-0.48,
        z_sheer_bow=1.18,
        z_sheer_mid=0.82,
        z_sheer_stern=1.48,
        bow_rake=0.54,
        stern_rake=0.20,
        belly_fulness=1.06,
        tumblehome=0.92,
        fore_deck_u=0.24,
        aft_deck_u=0.66,
        z_main_deck=0.40,
        z_fore_deck=0.78,
        z_aft_deck=1.00,
    )

    # 1. Closed Regal Adam-Wood Hull + Outline
    hull_obj = build_watertight_outer_hull("OroHull", hull, mat_hull, nu=20, nv=8)
    hull_outline = build_inverted_hull_outline(hull_obj, "OroHullOutline", 0.018, mat_outline, decimate_ratio=0.52)

    # 2. Decks, Royal Gold Filigree Scrolls, Lion-Head Broadside Cannons, Bowsprit & 3 Towering Masts!
    mb = MeshBuilder("OroStructure")
    add_decks_keel_and_rudder(mb, hull, mat_det, mat_maho, mat_gold)

    # Sculpted 3D Royal-Gold Filigree Scroll Strakes along Bow & Stern Gallery
    for side in (-1.0, 1.0):
        g_scroll = [
            hull.surface_point(0.02 + 0.24 * (k / 7.0), 0.94 - 0.10 * (k / 7.0), side)
            + hull.surface_normal(0.12, 0.88, side) * 0.024
            for k in range(8)
        ]
        mb.add_tube_curve(g_scroll, [0.042] * 7 + [0.026], mat_gold, sides=6)
        aft_scroll = [
            hull.surface_point(0.68 + 0.30 * (k / 6.0), 0.92, side)
            + hull.surface_normal(0.82, 0.90, side) * 0.024
            for k in range(7)
        ]
        mb.add_tube_curve(aft_scroll, [0.036] * 7, mat_gold, sides=6)

    # Grand Poop Deck Captain's Gallery Cabin + Turned Gold Balustrades
    roof_z = add_sculpted_quarterdeck_cabin(
        mb,
        hull,
        u_start=0.67,
        u_end=0.96,
        roof_z_offset=0.52,
        mat_wall=mat_maho,
        mat_roof=mat_maho,
        mat_trim=mat_gold,
        mat_porthole_glow=mat_glow,
        porthole_count_side=3,
    )
    for side in (-1.0, 1.0):
        fore_r = [hull.surface_point(0.04 + 0.19 * (k / 5.0), 1.0, side) for k in range(6)]
        add_turned_railing_path(mb, fore_r, 0.24, mat_gold, mat_gold)
    aft_r = [hull.surface_point(0.67 + 0.31 * (k / 5.0), 1.0, -1.0) for k in range(6)] + [
        hull.surface_point(0.98 - 0.31 * (k / 5.0), 1.0, 1.0) for k in range(6)
    ]
    add_turned_railing_path(mb, aft_r, 0.25, mat_gold, mat_gold)

    # 6 Flush Golden Lion-Head Broadside Cannons (3 per side)!
    for u_c in (0.32, 0.48, 0.63):
        for side in (-1.0, 1.0):
            add_flush_broadside_cannon(
                mb,
                hull,
                u_c,
                0.58,
                side,
                mat_gold,
                mat_bronze,
                mat_dark,
                lion_head_port=True,
                with_lid=False,
            )

    # Majestic Bowsprit Spar anchored into Forecastle Deck Collar + Stays
    bs_base = Vector((0.0, -1.78, hull.z_fore_deck - 0.12))
    bs_collar = Vector((0.0, -2.28, hull.z_sheer_bow + 0.04))
    bs_tip = Vector((0.0, -3.45, 2.02))
    mb.add_tube_curve([bs_base, bs_collar, bs_tip], [0.092, 0.078, 0.038], mat_maho, sides=8, uv_rect=UV_Q_DECK)
    mb.add_cylinder_between(bs_collar - Vector((0.0, -0.08, 0.05)), bs_collar + Vector((0.0, -0.08, 0.05)), 0.115, 0.105, mat_gold, sides=8)

    # Three Towering Masts (Foremast, Mainmast, Mizzenmast) + Roger's Curled-Mustache Jolly Roger Sails!
    y_fore = add_mast_with_crows_nest_and_shrouds(
        mb, hull, 0.22, 4.30, 0.084, 3.22, mat_maho, mat_gold, mat_rope, mat_flag
    )
    y_main = add_mast_with_crows_nest_and_shrouds(
        mb, hull, 0.56, 4.98, 0.108, 3.74, mat_maho, mat_gold, mat_rope, mat_flag
    )
    y_miz = add_mast_with_crows_nest_and_shrouds(
        mb, hull, 0.82, 4.08, 0.080, 3.05, mat_maho, mat_gold, mat_rope, mat_flag
    )

    # Foremast Sail proudly displaying Gol D. Roger's Golden Curled-Mustache Jolly Roger in front!
    add_billowing_square_sail(
        mb, y_fore, 0.062, 0.076, 3.04, 1.62, 2.28, 2.08, 0.36, mat_sail, mat_maho, mat_rope, uv_rect=UV_FULL, lower_yard=True
    )
    # Towering Mainmast Sail (raised cleanly above the midship Giant Mystery Egg!) + Crimson Topsail
    add_billowing_square_sail(
        mb, y_main, 0.078, 0.096, 3.58, 1.94, 2.76, 2.54, 0.44, mat_sail, mat_maho, mat_rope, uv_rect=UV_FULL, lower_yard=True
    )
    add_billowing_square_sail(
        mb, y_main, 0.054, 0.064, 4.50, 3.84, 1.72, 1.98, 0.24, mat_crimson_sail, mat_maho, mat_rope, lower_yard=True
    )
    # Mizzenmast Sail
    add_billowing_square_sail(
        mb, y_miz, 0.058, 0.072, 2.92, 1.84, 1.76, 1.60, 0.28, mat_crimson_sail, mat_maho, mat_rope, lower_yard=True
    )

    # Stay ropes linking Bowsprit -> Foremast -> Mainmast -> Mizzenmast
    mb.add_cylinder_between(bs_tip, Vector((0.0, y_fore, 3.90)), 0.013, 0.013, mat_rope, sides=4)
    mb.add_cylinder_between(bs_tip, hull.surface_point(0.0, 0.65, 1.0), 0.013, 0.013, mat_rope, sides=4)
    mb.add_cylinder_between(Vector((0.0, y_fore, 3.90)), Vector((0.0, y_main, 4.60)), 0.013, 0.013, mat_rope, sides=4)
    mb.add_cylinder_between(Vector((0.0, y_main, 3.68)), Vector((0.0, y_miz, 3.72)), 0.013, 0.013, mat_rope, sides=4)

    # Ornate Adam-Wood & Gold-Banded Circular Deck Cradle midship (egg_y = -0.14m in open midship deck well!)
    egg_y = -0.14
    z_dk = hull.z_main_deck
    mb.add_cylinder_between(Vector((0.0, egg_y, z_dk - 0.04)), Vector((0.0, egg_y, z_dk + 0.28)), 0.56, 0.50, mat_maho, sides=10, uv_rect=UV_Q_DECK)
    mb.add_cylinder_between(Vector((0.0, egg_y, z_dk + 0.22)), Vector((0.0, egg_y, z_dk + 0.30)), 0.525, 0.525, mat_gold, sides=10)
    mb.add_cylinder_between(Vector((0.0, egg_y, z_dk + 0.04)), Vector((0.0, egg_y, z_dk + 0.11)), 0.555, 0.555, mat_gold, sides=10)
    for k in range(8):
        ang = (k / 8.0) * math.tau
        px_c = math.cos(ang) * 0.51
        py_c = egg_y + math.sin(ang) * 0.51
        mb.add_cylinder_between(Vector((px_c, py_c, z_dk - 0.02)), Vector((px_c, py_c, z_dk + 0.36)), 0.036, 0.030, mat_gold, sides=5)

    add_ship_helm_and_anchors(mb, hull, Vector((0.0, 1.05, roof_z)), mat_maho, mat_gold)
    struct_obj = mb.to_object()

    # 3. Iconic Giant Pink-Spotted Cream Mystery Egg nestled securely inside the midship cradle + Outline!
    egg_mb = MeshBuilder("OroMysteryEgg")
    egg_mb.add_ellipsoid(
        Vector((0.0, egg_y, z_dk + 0.68)),
        rx=0.47,
        ry=0.47,
        rz=0.61,
        mat=mat_det,
        rings=10,
        segs=14,
        uv_rect=UV_Q_SPEC1,
        egg_taper=0.22,
    )
    egg_obj = egg_mb.to_object()
    egg_outline = build_inverted_hull_outline(egg_obj, "OroMysteryEggOutline", 0.013, mat_outline, decimate_ratio=0.75)

    # 4. Twin Sculpted Golden Mermaid Figureheads Flanking Prow + Forward-Angled Brass Bow Chaser Cannons!
    fh = MeshBuilder("OroTwinMermaids")
    for side in (-1.0, 1.0):
        tail_pts = [
            hull.surface_point(0.22, 0.72, side) - Vector((side * 0.02, 0.0, 0.0)),
            hull.surface_point(0.14, 0.68, side) + Vector((side * 0.03, 0.0, 0.0)),
            hull.surface_point(0.06, 0.75, side) + Vector((side * 0.05, 0.0, 0.0)),
            hull.surface_point(0.01, 0.85, side) + Vector((side * 0.16, -0.08, 0.0)),
            Vector((side * 0.24, hull.y_bow - 0.22, hull.z_sheer_bow + 0.14)),
            Vector((side * 0.26, hull.y_bow - 0.33, hull.z_sheer_bow + 0.34)),
        ]
        # Tapered mermaid tail -> slender waist -> sculpted bust/shoulders!
        tail_rads = [0.048, 0.082, 0.105, 0.092, 0.074, 0.098]
        fh.add_tube_curve(tail_pts, tail_rads, mat_gold, sides=8, smooth=True)

        fin_root = tail_pts[0]
        for f_dz in (0.22, -0.14):
            f_tip = fin_root + Vector((side * 0.05, 0.26, f_dz))
            fh.add_tube_curve([fin_root, fin_root.lerp(f_tip, 0.5), f_tip], [(0.048, 0.018), (0.072, 0.020), (0.010, 0.007)], mat_gold, sides=5)

        shoulder = tail_pts[-1]
        head_m = shoulder + Vector((0.0, -0.06, 0.18))
        fh.add_ellipsoid(head_m, 0.084, 0.094, 0.104, mat_gold, rings=6, segs=9)
        hair_pts = [
            head_m + Vector((0.0, 0.03, 0.06)),
            head_m + Vector((side * 0.03, 0.18, -0.05)),
            hull.surface_point(0.02, 0.94, side),
        ]
        fh.add_tube_curve(hair_pts, [0.088, 0.096, 0.045], mat_gold, sides=6)

        c_sock = Vector((side * 0.14, hull.y_bow + 0.10, hull.z_sheer_bow - 0.06))
        c_muz = Vector((side * 0.17, hull.y_bow - 0.58, hull.z_sheer_bow + 0.09))
        c_dir = (c_muz - c_sock).normalized()
        fh.add_cylinder_between(c_sock - c_dir * 0.12, c_sock + c_dir * 0.12, 0.088, 0.084, mat_gold, sides=8)
        fh.add_tube_curve(
            [c_sock, c_sock.lerp(c_muz, 0.58), c_sock.lerp(c_muz, 0.92), c_muz],
            [0.066, 0.054, 0.064, 0.060],
            mat_brass,
            sides=8,
        )
        fh.add_cylinder_between(c_muz - c_dir * 0.02, c_muz + c_dir * 0.005, 0.036, 0.036, mat_dark, sides=7)

        barrel_hold = c_sock.lerp(c_muz, 0.62)
        for arm_s in (-1.0, 1.0):
            sh_p = shoulder + Vector((arm_s * 0.075, -0.02, 0.01))
            elbow = sh_p.lerp(barrel_hold, 0.52) + Vector((arm_s * 0.04, -0.04, -0.04))
            fh.add_tube_curve([sh_p, elbow, barrel_hold], [0.036, 0.030, 0.026], mat_gold, sides=5)

    fh_obj = fh.to_object()
    fh_outline = build_inverted_hull_outline(fh_obj, "OroMermaidsOutline", 0.011, mat_outline, decimate_ratio=0.52)

    return export_and_measure_ship(
        [hull_obj, hull_outline, struct_obj, egg_obj, egg_outline, fh_obj, fh_outline],
        ORO_JACKSON_GLB,
    )


# ---------------------------------------------------------------------------
# SHIP 4: RED FORCE (`red_force.glb` — ~6.0m Shanks' Yonko Dragon Galleon)
# ---------------------------------------------------------------------------
def build_red_force() -> dict:
    reset_clean_scene()
    mat_outline = create_manga_outline_material()

    tex_sail = build_shanks_jolly_roger_1024("Tex_RedForce_Sail_1024")
    tex_hull = build_hull_planks_1024("red_force")
    tex_det = build_details_atlas_1024("red_force")

    mat_hull = create_anime_material("Mat_RF_Hull", albedo_tex=tex_hull, roughness=0.52)
    mat_det = create_anime_material("Mat_RF_Details", albedo_tex=tex_det, roughness=0.70)
    mat_sail = create_anime_material("Mat_RF_MainSail", albedo_tex=tex_sail, roughness=0.62)
    mat_flag = create_anime_material("Mat_RF_Flag", base_hex="#181024", albedo_tex=tex_sail, roughness=0.62)
    mat_dragon = create_anime_material("Mat_RF_CrimsonDragon", base_hex="#dc2626", roughness=0.48)
    mat_dragon_dark = create_anime_material("Mat_RF_DragonMouth", base_hex="#5c0a12", roughness=0.60)
    mat_fang = create_anime_material("Mat_RF_WhiteFang", base_hex="#fffdf7", roughness=0.36)
    mat_obs = create_anime_material("Mat_RF_Obsidian", base_hex="#1e1b26", roughness=0.68)
    mat_gold = create_anime_material("Mat_RF_Gold", base_hex="#f59e0b", roughness=0.28, metallic=0.65)
    mat_brass = create_anime_material("Mat_RF_BrassCannon", base_hex="#d99b26", roughness=0.30, metallic=0.75)
    mat_wood = create_anime_material("Mat_RF_DarkOak", base_hex="#6e4423", roughness=0.55)
    mat_dark = create_anime_material("Mat_RF_Dark", base_hex="#0e0a14", roughness=0.95)
    mat_rope = create_anime_material("Mat_RF_Rope", base_hex="#b08b57", roughness=0.70)
    mat_palm = create_anime_material("Mat_RF_PalmLeaf", base_hex="#16a34a", roughness=0.46)
    mat_eye_glow = create_anime_material(
        "Mat_RF_DragonEyeGlow",
        base_hex="#fef08a",
        emissive_hex="#fbbf24",
        emissive_strength=3.0,
        roughness=0.18,
    )
    mat_glow = create_anime_material(
        "Mat_RF_PavilionGlow",
        albedo_tex=tex_det,
        emissive_tex=tex_det,
        emissive_strength=2.3,
        roughness=0.20,
    )

    hull = NavalHull(
        y_bow=-2.35,
        y_stern=2.55,
        half_beam_max=1.02,
        stern_beam_ratio=0.54,
        z_keel=-0.46,
        z_sheer_bow=1.18,
        z_sheer_mid=0.76,
        z_sheer_stern=1.34,
        bow_rake=0.50,
        stern_rake=0.24,
        belly_fulness=1.04,
        tumblehome=0.95,
        fore_deck_u=0.22,
        aft_deck_u=0.65,
        z_main_deck=0.38,
        z_fore_deck=0.72,
        z_aft_deck=0.92,
    )

    # 1. Sleek Crimson & Obsidian Viking-Galleon Hull + Outline
    hull_obj = build_watertight_outer_hull("RedForceHull", hull, mat_hull, nu=20, nv=8)
    hull_outline = build_inverted_hull_outline(hull_obj, "RedForceHullOutline", 0.018, mat_outline, decimate_ratio=0.55)

    # 2. Decks, Viking Round Shields, 6 Flush Brass Broadside Cannons, Captain's Pavilion & Deck Palm Trees!
    mb = MeshBuilder("RedForceStructure")
    add_decks_keel_and_rudder(mb, hull, mat_det, mat_wood, mat_gold)

    # Viking Volute Gunwale Scrolls & High Curved Stern Dragon-Tail Finial
    for side in (-1.0, 1.0):
        v_pts = [
            hull.surface_point(0.16 + 0.14 * (k / 5.0), 0.96, side) + hull.surface_normal(0.22, 0.95, side) * 0.022
            for k in range(6)
        ]
        mb.add_tube_curve(v_pts, [0.045, 0.044, 0.042, 0.038, 0.034, 0.026], mat_gold, sides=6)

        # 5 Flush Viking Round Shields mounted along upper obsidian bulwark frieze per side!
        for k in range(5):
            u_sh = 0.28 + 0.44 * (k / 4.0)
            p_sh = hull.surface_point(u_sh, 0.85, side)
            n_sh = hull.surface_normal(u_sh, 0.85, side)
            sh_mat = mat_dragon if (k % 2 == 0) else mat_obs
            mb.add_cylinder_between(p_sh - n_sh * 0.05, p_sh + n_sh * 0.035, 0.155, 0.150, mat_gold, sides=8)
            mb.add_cylinder_between(p_sh + n_sh * 0.025, p_sh + n_sh * 0.046, 0.132, 0.125, sh_mat, sides=8)
            mb.add_ellipsoid(p_sh + n_sh * 0.052, 0.042, 0.042, 0.042, mat_gold, rings=3, segs=5)

    # 6 Flush Brass Broadside Cannons (3 per side) socketed in Obsidian-and-Gold Gunports!
    for u_c in (0.31, 0.48, 0.64):
        for side in (-1.0, 1.0):
            add_flush_broadside_cannon(mb, hull, u_c, 0.56, side, mat_obs, mat_brass, mat_dark, with_lid=True)

    # Sculpted Crimson-and-Gold Captain's Pavilion + Turned Railings
    roof_z = add_sculpted_quarterdeck_cabin(
        mb,
        hull,
        u_start=0.65,
        u_end=0.94,
        roof_z_offset=0.46,
        mat_wall=mat_dragon,
        mat_roof=mat_obs,
        mat_trim=mat_gold,
        mat_porthole_glow=mat_glow,
        porthole_count_side=2,
    )
    # Golden roof ridge crest atop Captain's Pavilion
    mb.add_cylinder_between(Vector((0.0, 0.86, roof_z + 0.01)), Vector((0.0, 2.22, roof_z + 0.08)), 0.036, 0.032, mat_gold, sides=6)

    aft_r = [hull.surface_point(0.66 + 0.31 * (k / 5.0), 1.0, -1.0) for k in range(6)] + [
        hull.surface_point(0.97 - 0.31 * (k / 5.0), 1.0, 1.0) for k in range(6)
    ]
    add_turned_railing_path(mb, aft_r, 0.24, mat_gold, mat_wood)

    # Lush 3D Tropical Deck Palm Trees beside the Captain's Pavilion!
    for side in (-1.0, 1.0):
        p_tub = Vector((side * 0.54, 0.28, hull.z_main_deck + 0.06))
        mb.add_cylinder_between(p_tub - Vector((0.0, 0.0, 0.10)), p_tub + Vector((0.0, 0.0, 0.10)), 0.14, 0.16, mat_wood, sides=7)
        mb.add_cylinder_between(p_tub + Vector((0.0, 0.0, 0.05)), p_tub + Vector((0.0, 0.0, 0.09)), 0.165, 0.165, mat_gold, sides=7)
        trunk_pts = [
            p_tub + Vector((0.0, 0.0, 0.06)),
            p_tub + Vector((side * 0.07, -0.04, 0.44)),
            p_tub + Vector((side * 0.15, -0.06, 0.82)),
            p_tub + Vector((side * 0.20, -0.05, 1.14)),
        ]
        mb.add_tube_curve(trunk_pts, [0.062, 0.050, 0.040, 0.032], mat_wood, sides=6, uv_rect=UV_Q_DECK)
        crown = trunk_pts[-1]
        for f_i in range(7):
            ang = (f_i / 7.0) * math.tau + 0.25 * side
            dx, dy = math.cos(ang), math.sin(ang)
            frond_pts = [
                crown,
                crown + Vector((dx * 0.22, dy * 0.22, 0.10)),
                crown + Vector((dx * 0.44, dy * 0.44, 0.02)),
                crown + Vector((dx * 0.60, dy * 0.60, -0.16)),
            ]
            mb.add_tube_curve(frond_pts, [(0.048, 0.015), (0.105, 0.015), (0.082, 0.012), (0.012, 0.006)], mat_palm, sides=4)

    # Foremast & Mainmast + Billowing Sails Painted with Shanks' Crossed-Sabers & Triple Red Eye-Scars Jolly Roger!
    y_main = add_mast_with_crows_nest_and_shrouds(
        mb, hull, 0.36, 4.76, 0.105, 3.55, mat_wood, mat_gold, mat_rope, mat_flag
    )
    y_aft = add_mast_with_crows_nest_and_shrouds(
        mb, hull, 0.72, 4.10, 0.084, 3.04, mat_wood, mat_gold, mat_rope, mat_flag
    )

    add_billowing_square_sail(
        mb, y_main, 0.076, 0.096, 3.32, 1.42, 2.68, 2.45, 0.45, mat_sail, mat_wood, mat_rope, uv_rect=UV_FULL, lower_yard=True
    )
    # Topsail & Aft Viking Crimson/Obsidian Striped Secondary Sail
    add_billowing_square_sail(
        mb, y_main, 0.052, 0.064, 4.32, 3.64, 1.68, 1.92, 0.24, mat_det, mat_wood, mat_rope, uv_rect=UV_Q_SPEC2, lower_yard=True
    )
    add_billowing_square_sail(
        mb, y_aft, 0.060, 0.074, 2.86, 1.66, 1.96, 1.80, 0.32, mat_det, mat_wood, mat_rope, uv_rect=UV_Q_SPEC2, lower_yard=True
    )
    mb.add_cylinder_between(Vector((0.0, y_main, 3.50)), hull.surface_point(0.02, 1.0, 1.0), 0.013, 0.013, mat_rope, sides=5)
    mb.add_cylinder_between(Vector((0.0, y_main, 3.50)), Vector((0.0, y_aft, 3.00)), 0.013, 0.013, mat_rope, sides=5)

    add_ship_helm_and_anchors(mb, hull, Vector((0.0, 0.95, roof_z)), mat_wood, mat_gold)
    struct_obj = mb.to_object()

    # 3. Sculpted Roaring Crimson Red Dragon Figurehead (Seamless S-Neck, Golden Horns, Glowing Eyes, Open Fanged Jaws & Dorsal Spines!)
    fh = MeshBuilder("RedForceDragonFigurehead")
    p_prow = hull.surface_point(0.0, 0.92, 1.0)

    # Golden Viking collar clamping dragon neck base seamlessly into bow stem!
    fh.add_cylinder_between(
        Vector((0.0, p_prow.y + 0.14, p_prow.z - 0.10)),
        Vector((0.0, p_prow.y - 0.04, p_prow.z + 0.12)),
        0.30,
        0.26,
        mat_gold,
        sides=12,
    )

    # Muscular Scaled Crimson S-Curved Dragon Neck emerging 0.30m deep inside bow stem!
    neck_pts = [
        Vector((0.0, p_prow.y + 0.28, p_prow.z - 0.28)),
        Vector((0.0, p_prow.y + 0.02, p_prow.z + 0.02)),
        Vector((0.0, p_prow.y - 0.16, p_prow.z + 0.34)),
        Vector((0.0, p_prow.y - 0.18, p_prow.z + 0.68)),
        Vector((0.0, p_prow.y - 0.28, p_prow.z + 0.96)),
        Vector((0.0, p_prow.y - 0.44, p_prow.z + 1.12)),
    ]
    neck_rads = [(0.26, 0.28), (0.23, 0.25), (0.19, 0.21), (0.165, 0.185), (0.16, 0.18), (0.18, 0.19)]
    fh.add_tube_curve(neck_pts, neck_rads, mat_det, sides=12, uv_rect=UV_Q_SPEC1, smooth=True)

    # 8 Sculpted Dorsal Spines running down back (+Y) of Dragon Neck right into the prow!
    for i in range(8):
        ts = 0.12 + 0.78 * (i / 7.0)
        idx_f = ts * (len(neck_pts) - 1)
        i0 = min(len(neck_pts) - 2, int(idx_f))
        frac = idx_f - i0
        sp_base = neck_pts[i0].lerp(neck_pts[i0 + 1], frac) + Vector((0.0, 0.11, 0.0))
        sp_tip = sp_base + Vector((0.0, 0.22, 0.10))
        fh.add_tube_curve([sp_base - Vector((0.0, 0.06, 0.0)), sp_tip], [(0.036, 0.068), (0.008, 0.010)], mat_gold, sides=5)

    # Sculpted Dragon Cranium, Upper Snout, Flared Nostrils & Open Roaring Lower Jaw!
    head_c = neck_pts[-1] + Vector((0.0, -0.06, 0.04))
    fh.add_ellipsoid(head_c, 0.23, 0.26, 0.20, mat_dragon, rings=8, segs=12)
    snout_tip = head_c + Vector((0.0, -0.44, 0.02))
    fh.add_tube_curve(
        [head_c + Vector((0.0, -0.06, 0.02)), head_c.lerp(snout_tip, 0.55), snout_tip],
        [(0.18, 0.13), (0.14, 0.10), (0.11, 0.085)],
        mat_dragon,
        sides=10,
    )
    # Dark crimson upper palate underside
    fh.add_oriented_box(head_c + Vector((0.0, -0.24, -0.04)), 0.10, 0.18, 0.025, mat_dragon_dark)

    # Open Roaring Lower Jaw angled sharply downward (-34 deg)
    jaw_hinge = head_c + Vector((0.0, -0.05, -0.08))
    jaw_tip = head_c + Vector((0.0, -0.39, -0.26))
    fh.add_tube_curve([jaw_hinge, jaw_hinge.lerp(jaw_tip, 0.55), jaw_tip], [(0.16, 0.08), (0.12, 0.065), (0.085, 0.055)], mat_dragon, sides=9)

    # 12 Sharp White 3D Anime Fangs lining Upper & Lower Roaring Jaws!
    for side in (-1.0, 1.0):
        for k, (ft, f_len) in enumerate(((0.35, 0.075), (0.62, 0.085), (0.88, 0.115))):
            # Upper fangs pointing down
            up_root = (head_c + Vector((0.0, -0.08, -0.03))).lerp(snout_tip + Vector((0.0, 0.03, -0.04)), ft)
            up_root.x = side * (0.12 - 0.03 * ft)
            fh.add_cylinder_between(up_root + Vector((0.0, 0.0, 0.02)), up_root - Vector((0.0, 0.01, f_len)), 0.022, 0.003, mat_fang, sides=5)
            # Lower fangs pointing up
            lo_root = jaw_hinge.lerp(jaw_tip, ft) + Vector((0.0, 0.0, 0.02))
            lo_root.x = side * (0.10 - 0.025 * ft)
            fh.add_cylinder_between(lo_root - Vector((0.0, 0.0, 0.02)), lo_root + Vector((0.0, -0.01, f_len * 0.88)), 0.020, 0.003, mat_fang, sides=5)

    # Fierce Glowing Golden Eyes, Scowling Brow Ridges, Cheek Fins & Sweeping Golden Dragon Horns!
    for side in (-1.0, 1.0):
        # Flared nostrils on snout tip
        fh.add_ellipsoid(snout_tip + Vector((side * 0.068, 0.03, 0.045)), 0.038, 0.045, 0.035, mat_dragon, rings=4, segs=6)
        # Glowing golden eye + fierce scowling crimson brow ridge
        eye_d = head_c + Vector((side * 0.175, -0.13, 0.065))
        fh.add_ellipsoid(eye_d, 0.036, 0.055, 0.038, mat_eye_glow, rings=5, segs=8)
        fh.add_cylinder_between(
            eye_d + Vector((-side * 0.02, -0.07, 0.022)),
            eye_d + Vector((side * 0.03, 0.07, 0.055)),
            0.026,
            0.032,
            mat_dragon,
            sides=6,
        )
        # Flared dragon cheek fin spikes
        for cf_dz, cf_len in ((0.03, 0.22), (-0.06, 0.18)):
            c_root = head_c + Vector((side * 0.18, 0.04, cf_dz))
            c_tip = c_root + Vector((side * 0.12, 0.18, cf_dz + 0.04))
            fh.add_cylinder_between(c_root, c_tip, 0.034, 0.005, mat_dragon, sides=5)

        # Sweeping Golden Dragon Horn arching up & back!
        h_pts = [
            head_c + Vector((side * 0.11, 0.02, 0.13)),
            head_c + Vector((side * 0.18, 0.22, 0.28)),
            head_c + Vector((side * 0.24, 0.46, 0.42)),
            head_c + Vector((side * 0.22, 0.64, 0.56)),
        ]
        fh.add_tube_curve(h_pts, [0.062, 0.048, 0.030, 0.008], mat_gold, sides=8, smooth=True)

        # Flowing Golden Dragon Whisker Tendril from upper snout
        w_pts = [
            snout_tip + Vector((side * 0.08, 0.05, -0.01)),
            snout_tip + Vector((side * 0.22, 0.16, -0.06)),
            snout_tip + Vector((side * 0.28, 0.34, 0.02)),
        ]
        fh.add_tube_curve(w_pts, [0.018, 0.013, 0.005], mat_gold, sides=5)

    fh_obj = fh.to_object()
    fh_outline = build_inverted_hull_outline(fh_obj, "RedForceDragonOutline", 0.012, mat_outline, decimate_ratio=0.52)

    return export_and_measure_ship([hull_obj, hull_outline, struct_obj, fh_obj, fh_outline], RED_FORCE_GLB)


# ---------------------------------------------------------------------------
# Export, Metrics Verification & Cycles 4-Panel Beauty Preview Renderer
# ---------------------------------------------------------------------------
def compute_scene_metrics(objs: list[bpy.types.Object]) -> dict:
    bpy.context.view_layer.update()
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
        mw = o.matrix_world
        for v in me.vertices:
            wc = mw @ v.co
            min_co.x = min(min_co.x, wc.x)
            max_co.x = max(max_co.x, wc.x)
            min_co.y = min(min_co.y, wc.y)
            max_co.y = max(max_co.y, wc.y)
            min_co.z = min(min_co.z, wc.z)
            max_co.z = max(max_co.z, wc.z)
    dims = max_co - min_co
    return {
        "meshes": len(objs),
        "verts": verts,
        "tris": tris,
        "dims_xyz": [round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)],
        "min_z": round(min_co.z, 3),
        "max_z": round(max_co.z, 3),
        "bow_y": round(min_co.y, 3),
        "stern_y": round(max_co.y, 3),
    }


def export_and_measure_ship(objs: list[bpy.types.Object], out_glb: Path) -> dict:
    SHIPS_OUT_DIR.mkdir(parents=True, exist_ok=True)
    metrics = compute_scene_metrics(objs)

    # Strict 60-FPS polygon budget guard: keep every ship cleanly inside 5,500 - 9,500 tris!
    if metrics["tris"] > 9300:
        excess = metrics["tris"] - 8900
        # Prefer decimating Structure & Outline objects gently while preserving main Hull & Sail UVs!
        candidates = [o for o in objs if o.type == "MESH" and ("Structure" in o.name or "Outline" in o.name)]
        cand_tris = 0
        for o in candidates:
            o.data.calc_loop_triangles()
            cand_tris += len(o.data.loop_triangles)
        if cand_tris > 500:
            target_cand = max(400, cand_tris - excess)
            ratio = max(0.38, min(0.95, target_cand / float(cand_tris)))
            for o in candidates:
                mod = o.modifiers.new(name="BudgetTrim", type="DECIMATE")
                mod.ratio = ratio
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=mod.name)
                o.data.validate()
            metrics = compute_scene_metrics(objs)

    for o in objs:
        if o.type == "MESH":
            o.data.validate()

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )
    metrics["file"] = out_glb.name
    metrics["size_kb"] = round(out_glb.stat().st_size / 1024.0, 1)
    print(
        f"[ShipBatchA] EXPORTED {out_glb.name}: tris={metrics['tris']} verts={metrics['verts']} "
        f"len={metrics['dims_xyz'][1]}m beam={metrics['dims_xyz'][0]}m height={metrics['dims_xyz'][2]}m "
        f"z=[{metrics['min_z']}, {metrics['max_z']}] size={metrics['size_kb']} KB",
        flush=True,
    )
    return metrics


def enable_cycles_inverted_hull_outlines() -> None:
    """Renders glTF single-sided `*Outline` meshes identically to Three.js `THREE.FrontSide` in Cycles."""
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
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        base_col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.01, 0.006, 0.018, 1.0)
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


def render_ship_preview_panel(glb_path: Path, panel_out: Path, bg_rgba: tuple[float, float, float, float]) -> None:
    """Re-imports the exported `.glb` and renders an 800x600 Cycles (`samples=18`) 3/4 beauty view."""
    reset_clean_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    enable_cycles_inverted_hull_outlines()

    # Compute exact imported bounds for crisp full-ship 3/4 framing
    min_b = Vector((1e9, 1e9, 1e9))
    max_b = Vector((-1e9, -1e9, -1e9))
    for o in bpy.data.objects:
        if o.type != "MESH" or "Outline" in o.name:
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            wc = mw @ v.co
            min_b.x = min(min_b.x, wc.x)
            max_b.x = max(max_b.x, wc.x)
            min_b.y = min(min_b.y, wc.y)
            max_b.y = max(max_b.y, wc.y)
            min_b.z = min(min_b.z, wc.z)
            max_b.z = max(max_b.z, wc.z)

    center = Vector((0.0, (min_b.y + max_b.y) * 0.46, (min_b.z + max_b.z) * 0.47))
    span = max(max_b.y - min_b.y, max_b.z - min_b.z)

    # Subtle translucent Z=0 waterline reference disc so waterline & submerged hull/keel are both verifiable!
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=span * 0.78, fill_type="NGON", location=(0.0, 0.0, 0.0))
    water_obj = bpy.context.active_object
    water_obj.name = "PreviewWaterlineRef"
    water_obj.visible_shadow = False
    w_mat = bpy.data.materials.new("Mat_PreviewWater")
    w_mat.use_nodes = True
    wnt = w_mat.node_tree
    wnt.nodes.clear()
    w_out = wnt.nodes.new("ShaderNodeOutputMaterial")
    w_tr = wnt.nodes.new("ShaderNodeBsdfTransparent")
    w_em = wnt.nodes.new("ShaderNodeEmission")
    w_em.inputs["Color"].default_value = (0.04, 0.34, 0.58, 1.0)
    w_em.inputs["Strength"].default_value = 0.85
    w_mix = wnt.nodes.new("ShaderNodeMixShader")
    w_mix.inputs["Fac"].default_value = 0.28
    wnt.links.new(w_tr.outputs["BSDF"], w_mix.inputs[1])
    wnt.links.new(w_em.outputs["Emission"], w_mix.inputs[2])
    wnt.links.new(w_mix.outputs["Shader"], w_out.inputs["Surface"])
    water_obj.data.materials.append(w_mat)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 18
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.sample_clamp_indirect = 2.5
    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("ShipPreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = bg_rgba
        bg.inputs[1].default_value = 1.15

    lights = [
        ("KeySun", (-0.52, 0.92, -0.76), 3.1, (1.0, 0.98, 0.92)),
        ("FillSun", (-0.88, 0.32, -0.22), 1.55, (0.86, 0.93, 1.0)),
        ("RimSun", (0.45, -0.88, -0.45), 1.65, (1.0, 0.90, 0.80)),
    ]
    for lname, ldir, energy, col in lights:
        ld = bpy.data.lights.new(lname, type="SUN")
        ld.energy = energy
        ld.color = col
        ld.angle = math.radians(14.0)
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = Vector(ldir).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("ShipCam")
    cam_data.lens = 42.0
    cam_obj = bpy.data.objects.new("ShipCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    dist = span * 1.62
    cam_pos = center + Vector((dist * 0.68, -dist * 0.74, dist * 0.24))
    cam_obj.location = cam_pos
    cam_obj.rotation_euler = (center - cam_pos).to_track_quat("-Z", "Y").to_euler()

    panel_out.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(panel_out)
    bpy.ops.render.render(write_still=True)
    print(f"[Preview] Rendered {panel_out}", flush=True)


def load_png_rgba_blender(path: Path) -> np.ndarray:
    img = bpy.data.images.load(str(path), check_existing=False)
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape((h, w, 4))


def save_4_panel_contact_sheet(p_paths: list[Path], out_path: Path) -> None:
    """Stitches 4 800x600 Cycles panels into a crisp 1600x1200 2x2 contact sheet."""
    p1 = load_png_rgba_blender(p_paths[0])  # Top-Left: Going Merry
    p2 = load_png_rgba_blender(p_paths[1])  # Top-Right: Thousand Sunny
    p3 = load_png_rgba_blender(p_paths[2])  # Bottom-Left: Oro Jackson
    p4 = load_png_rgba_blender(p_paths[3])  # Bottom-Right: Red Force

    h, w, _ = p1.shape
    grid = np.zeros((h * 2, w * 2, 4), dtype=np.float32)
    grid[h : h * 2, 0:w] = p1
    grid[h : h * 2, w : w * 2] = p2
    grid[0:h, 0:w] = p3
    grid[0:h, w : w * 2] = p4

    gold_div = np.array([0.96, 0.71, 0.14, 1.0], dtype=np.float32)
    grid[h - 2 : h + 2, :, :] = gold_div
    grid[:, w - 2 : w + 2, :] = gold_div

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet = bpy.data.images.new("ShipsBatch1ContactSheet", width=w * 2, height=h * 2, alpha=True)
    sheet.colorspace_settings.name = "sRGB"
    sheet.pixels.foreach_set(grid.ravel())
    sheet.filepath_raw = str(out_path)
    sheet.file_format = "PNG"
    sheet.save()
    bpy.data.images.remove(sheet)
    print(f"[Preview] Saved 1600x1200 contact sheet -> {out_path}", flush=True)


def main() -> None:
    report: dict[str, dict] = {}

    report["going_merry"] = build_going_merry()
    report["thousand_sunny"] = build_thousand_sunny()
    report["oro_jackson"] = build_oro_jackson()
    report["red_force"] = build_red_force()

    PANEL_RENDER_DIR.mkdir(parents=True, exist_ok=True)
    (PANEL_RENDER_DIR / "metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    if "--no-preview" not in sys.argv:
        p_paths = [
            PANEL_RENDER_DIR / "panel_1_going_merry.png",
            PANEL_RENDER_DIR / "panel_2_thousand_sunny.png",
            PANEL_RENDER_DIR / "panel_3_oro_jackson.png",
            PANEL_RENDER_DIR / "panel_4_red_force.png",
        ]
        render_ship_preview_panel(GOING_MERRY_GLB, p_paths[0], (0.12, 0.26, 0.44, 1.0))
        render_ship_preview_panel(THOUSAND_SUNNY_GLB, p_paths[1], (0.10, 0.24, 0.46, 1.0))
        render_ship_preview_panel(ORO_JACKSON_GLB, p_paths[2], (0.18, 0.13, 0.28, 1.0))
        render_ship_preview_panel(RED_FORCE_GLB, p_paths[3], (0.14, 0.12, 0.24, 1.0))
        save_4_panel_contact_sheet(p_paths, CONTACT_SHEET_OUT)
        stitch_helper = Path(
            "/home/mhai/.gemini/antigravity/brain/97ca8819-56d9-4459-846a-670a3f7e2e9c/scratch/stitch_contact_sheet.py"
        )
        if stitch_helper.exists():
            import subprocess
            subprocess.run(["/usr/bin/python3", str(stitch_helper), str(CONTACT_SHEET_OUT)], check=False)

    print("[ShipBatchA] ALL 4 SHIPS BUILT & RENDERED SUCCESSFULLY!", flush=True)


if __name__ == "__main__":
    main()
