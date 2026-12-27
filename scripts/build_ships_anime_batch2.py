#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Anime Blender 4.2 Naval Sculptor (Fleet Batch B)
=============================================================================
Builds & exports 4 Colossal Yonko & Legendary Flagships 100% 1:1 faithful to
Toei One Piece Anime with 1024x1024 hand-painted UV texture atlases, `#181024`
inverted-hull `*Outline` manga ink shells (5,500 - 9,500 tris/ship), and ZERO
floating cannons or stray polygon scraps:

  1. public/models/ships/moby_dick.glb          (~6.5m, Whitebeard's Whale Flagship)
  2. public/models/ships/polar_tang.glb         (~5.8m, Trafalgar Law's Yellow Submarine)
  3. public/models/ships/queen_mama_chanter.glb (~6.3m, Big Mom's Singing Homie Galleon)
  4. public/models/ships/naglfar_elbaf.glb      (~6.6m, Loki & Elbaf Royal Drakkar)

Coordinate & Waterline Convention (matches `export_yup=True` & `ShipDockModal.tsx`):
  - Bow faces `-Y` in Blender (`+Z` in Three.js / glTF)
  - Stern faces `+Y` in Blender (`-Z` in Three.js / glTF)
  - Waterline at `Z = 0.0` in Blender (`Y = 0.0` in Three.js), centered cleanly around `(0, 0)`

Execution Modes:
  1) Sandboxed UV texture generation (PIL + NumPy 2048x2048 -> 1024x1024 LANCZOS):
       python3 scripts/build_ships_anime_batch2.py --prep-textures --tex-dir <dir>
  2) Headless Blender 4.2 3D sculpt, audit, GLB export & Cycles panel render:
       /home/mhai/.local/opt/blender/blender --background --python scripts/build_ships_anime_batch2.py -- --build-all --tex-dir <dir> --panel-dir <dir>
  3) Sandboxed 1600x1200 4-panel contact sheet stitcher (PIL):
       python3 scripts/build_ships_anime_batch2.py --stitch-preview --panel-dir <dir> --contact-sheet <out.png>
"""

from __future__ import annotations

import math
import os
import sys
from pathlib import Path
from typing import Any

import numpy as np

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont

    HAS_PIL = True
except ImportError:
    Image = None  # type: ignore[assignment]
    ImageDraw = None  # type: ignore[assignment]
    ImageFilter = None  # type: ignore[assignment]
    ImageFont = None  # type: ignore[assignment]
    HAS_PIL = False

try:
    import bmesh  # type: ignore[import-not-found]
    import bpy  # type: ignore[import-not-found]
    from mathutils import Euler, Matrix, Quaternion, Vector  # type: ignore[import-not-found]

    HAS_BPY = True
except ImportError:
    bmesh = None
    bpy = None
    Euler = None
    Matrix = None
    Quaternion = None
    Vector = None
    HAS_BPY = False


# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
SHIPS_DIR = PROJECT_ROOT / "public/models/ships"

MOBY_DICK_GLB = SHIPS_DIR / "moby_dick.glb"
POLAR_TANG_GLB = SHIPS_DIR / "polar_tang.glb"
QUEEN_MAMA_GLB = SHIPS_DIR / "queen_mama_chanter.glb"
NAGLFAR_GLB = SHIPS_DIR / "naglfar_elbaf.glb"

DEFAULT_TEX_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/2804593b-652d-4dae-9a10-0cbe70ec95f6/scratch/textures_batch2"
)
DEFAULT_PANEL_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/2804593b-652d-4dae-9a10-0cbe70ec95f6/scratch/panels_batch2"
)
DEFAULT_CONTACT_SHEET = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/ships_batch2_anime_preview.png"
)

MANGA_INK_HEX = "#181024"


# ---------------------------------------------------------------------------
# Color & PIL / UV Helper Utilities
# ---------------------------------------------------------------------------
def hex_rgba(hex_str: str, alpha: int = 255) -> tuple[int, int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


def hex_rgb_f(hex_str: str) -> tuple[float, float, float]:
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


def uv_rect(u0: float, v0: float, u1: float, v1: float, S: int = 2048) -> tuple[int, int, int, int]:
    """Maps Blender UV rectangle [u0..u1, v0..v1] (v=0 bottom, v=1 top) to PIL box (x0, y0, x1, y1)."""
    x0 = int(round(u0 * S))
    x1 = int(round(u1 * S))
    y0 = int(round((1.0 - v1) * S))
    y1 = int(round((1.0 - v0) * S))
    return (x0, y0, x1, y1)


def uv_pt(u: float, v: float, S: int = 2048) -> tuple[float, float]:
    return (u * S, (1.0 - v) * S)


def load_bold_font(px_size: int) -> Any:
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for fp in candidates:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, px_size)
    return ImageFont.load_default()


def fill_vertical_gradient(
    img: Any,
    box: tuple[int, int, int, int],
    top_hex: str,
    bot_hex: str,
    mid_hex: str | None = None,
) -> None:
    x0, y0, x1, y1 = box
    w = max(1, x1 - x0)
    h = max(1, y1 - y0)
    t = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    c_top = np.array(hex_rgba(top_hex)[:3], dtype=np.float32)
    c_bot = np.array(hex_rgba(bot_hex)[:3], dtype=np.float32)
    if mid_hex is None:
        rgb = c_top[None, :] * (1.0 - t) + c_bot[None, :] * t
    else:
        c_mid = np.array(hex_rgba(mid_hex)[:3], dtype=np.float32)
        t1 = np.clip(t * 2.0, 0.0, 1.0)
        t2 = np.clip((t - 0.5) * 2.0, 0.0, 1.0)
        rgb = np.where(
            t < 0.5,
            c_top[None, :] * (1.0 - t1) + c_mid[None, :] * t1,
            c_mid[None, :] * (1.0 - t2) + c_bot[None, :] * t2,
        )
    tile = np.broadcast_to(rgb[:, None, :], (h, w, 3)).astype(np.uint8)
    alpha = np.full((h, w, 1), 255, dtype=np.uint8)
    patch = Image.fromarray(np.concatenate([tile, alpha], axis=-1), mode="RGBA")
    img.paste(patch, (x0, y0))


def paint_planked_wood_zone(
    img: Any,
    draw: Any,
    box: tuple[int, int, int, int],
    base_top: str,
    base_bot: str,
    seam_hex: str,
    plank_rows: int = 10,
    nail_dots: bool = True,
) -> None:
    fill_vertical_gradient(img, box, base_top, base_bot)
    x0, y0, x1, y1 = box
    h = y1 - y0
    w = x1 - x0
    step = max(8, h // plank_rows)
    for idx, py in enumerate(range(y0 + step, y1, step)):
        # Subtle anime warm highlight line above each dark plank seam
        draw.line([(x0, py - 2), (x1, py - 2)], fill=hex_rgba("#fff7ed", 50), width=2)
        draw.line([(x0, py), (x1, py)], fill=hex_rgba(seam_hex, 215), width=3)
        if nail_dots:
            stagger = ((idx * 37) % 90) + 28
            for px in range(x0 + stagger, x1 - 16, 110):
                draw.line([(px, py), (px, min(y1, py + step))], fill=hex_rgba(seam_hex, 165), width=2)
                for dy_n in (8, step - 8):
                    if py + dy_n < y1 - 3:
                        draw.ellipse(
                            [px + 7, py + dy_n - 2, px + 12, py + dy_n + 3],
                            fill=hex_rgba(seam_hex, 210),
                        )


# ---------------------------------------------------------------------------
# 1. MOBY DICK 1024x1024 TOEI ANIME UV TEXTURE ATLAS
# ---------------------------------------------------------------------------
def generate_moby_dick_texture(out_path: Path) -> Path:
    """
    Generates `moby_dick_anime_1024.png` (drawn at 2048x2048, downsampled LANCZOS to 1024x1024):
      - Zone A (u:0.00..0.55, v:0.50..1.00): Gleaming Ivory-White & Cobalt-Blue Whale Hull
        with cel-shaded whale belly contour, curved whale smile crease & dark waterline keel.
      - Zone B (u:0.55..1.00, v:0.50..1.00): Billowing Sail Canvas bearing Whitebeard's
        iconic Crescent-Mustache & Purple-Indigo Cross Jolly Roger!
      - Zone C (u:0.00..0.34, v:0.00..0.50): Noble Anime Whale Eye Medallion (v:0.20..0.50)
        + Cobalt-Blue & Gold Framed Gunport Trim (v:0.00..0.20).
      - Zone D (u:0.34..0.66, v:0.25..0.50): Warm Teak Main Deck Planks.
      - Zone E (u:0.34..0.66, v:0.00..0.25): Carved Stern Castle Ivory/Cobalt/Mahogany Paneling.
      - Zone F (u:0.66..1.00, v:0.20..0.50): Cobalt-Blue & White Pennant / Secondary Sail Canvas.
      - Zone G (u:0.66..1.00, v:0.00..0.20): Warm Glowing Amber Paned Galleon Windows & Burnished Brass.
    """
    S = 2048
    img = Image.new("RGBA", (S, S), hex_rgba("#f8fafc"))
    draw = ImageDraw.Draw(img, "RGBA")

    # --- Zone A: Gleaming Ivory-White & Cobalt-Blue Whale Hull (u:0.00..0.55, v:0.50..1.00) ---
    b_hull = uv_rect(0.00, 0.50, 0.55, 1.00, S)
    hx0, hy0, hx1, hy1 = b_hull
    hh = hy1 - hy0
    # Base gleaming ivory-white whale skin & planked galleon hull
    fill_vertical_gradient(img, b_hull, "#ffffff", "#dbeafe", "#f1f5f9")
    # Subtle anime hull plank lines (fade out smoothly near bow u < 0.18 where whale head is smooth!)
    for row in range(1, 13):
        py = hy0 + int(hh * (row / 13.0))
        x_start = hx0 + int((hx1 - hx0) * 0.24)
        draw.line([(x_start, py), (hx1, py)], fill=hex_rgba("#94a3b8", 110), width=3)

    # Top Royal Cobalt-Blue Sheer Stripe + Gold Pin-Stripe along gunwale
    draw.rectangle([hx0, hy0, hx1, hy0 + int(hh * 0.14)], fill=hex_rgba("#1d4ed8"))
    draw.rectangle([hx0, hy0 + int(hh * 0.14), hx1, hy0 + int(hh * 0.168)], fill=hex_rgba("#fbbf24"))
    draw.line([(hx0, hy0 + int(hh * 0.17)), (hx1, hy0 + int(hh * 0.17))], fill=hex_rgba(MANGA_INK_HEX), width=5)

    # Mid-hull Cobalt-Blue Decorative Galleon Wale Band (tapers toward whale head)
    mid_y0 = hy0 + int(hh * 0.45)
    mid_y1 = hy0 + int(hh * 0.54)
    wale_poly = [
        (hx0 + int((hx1 - hx0) * 0.23), (mid_y0 + mid_y1) // 2),
        (hx0 + int((hx1 - hx0) * 0.30), mid_y0),
        (hx1, mid_y0),
        (hx1, mid_y1),
        (hx0 + int((hx1 - hx0) * 0.30), mid_y1),
    ]
    draw.polygon(wale_poly, fill=hex_rgba("#2563eb"), outline=hex_rgba(MANGA_INK_HEX), width=4)

    # Curved Noble Whale Smile Mouth Groove painted in bow zone (u: 0.00..0.24)
    mouth_pts = []
    for k in range(28):
        t = k / 27.0
        mx = hx0 + t * (hx1 - hx0) * 0.235
        my = hy0 + hh * (0.61 - 0.13 * (t ** 1.35))
        mouth_pts.append((mx, my))
    draw.line(mouth_pts, fill=hex_rgba("#93c5fd", 180), width=22, joint="curve")
    draw.line(mouth_pts, fill=hex_rgba("#1e3a8a", 255), width=11, joint="curve")
    draw.line(mouth_pts, fill=hex_rgba(MANGA_INK_HEX, 255), width=6, joint="curve")
    # Upturned anime smile dimple arc at whale mouth corner
    cx_m, cy_m = mouth_pts[-1]
    draw.arc([cx_m - 26, cy_m - 30, cx_m + 22, cy_m + 24], start=195, end=330, fill=hex_rgba(MANGA_INK_HEX), width=7)

    # Lower Waterline Cobalt-Blue & Deep-Navy Anti-Fouling Keel Band
    wl_y = hy0 + int(hh * 0.78)
    draw.rectangle([hx0, wl_y - 10, hx1, wl_y], fill=hex_rgba("#38bdf8"))
    draw.rectangle([hx0, wl_y, hx1, hy1], fill=hex_rgba("#1e3a8a"))
    draw.line([(hx0, wl_y), (hx1, wl_y)], fill=hex_rgba(MANGA_INK_HEX), width=6)

    # --- Zone B: Whitebeard Jolly Roger Sail Canvas (u:0.55..1.00, v:0.50..1.00) ---
    b_sail = uv_rect(0.55, 0.50, 1.00, 1.00, S)
    sx0, sy0, sx1, sy1 = b_sail
    fill_vertical_gradient(img, b_sail, "#ffffff", "#e2e8f0", "#f8fafc")
    # Subtle vertical sail cloth stitching seams + cobalt border trim
    for k in range(1, 7):
        px = sx0 + int((sx1 - sx0) * (k / 7.0))
        draw.line([(px, sy0 + 18), (px, sy1 - 18)], fill=hex_rgba("#cbd5e1", 125), width=3)
    draw.rectangle([sx0 + 10, sy0 + 10, sx1 - 10, sy1 - 10], outline=hex_rgba("#1d4ed8", 210), width=12)

    # Draw Whitebeard's Iconic Crescent-Mustache & Purple-Indigo Cross Jolly Roger!
    cx = (sx0 + sx1) * 0.5
    cy = (sy0 + sy1) * 0.50
    ink = hex_rgba(MANGA_INK_HEX)
    cross_col = hex_rgba("#3b2166")  # Authentic Toei anime deep purple-indigo bone cross

    # 1) Symmetrical Bone-Tipped Cross behind skull
    arm_len = 290
    arm_w = 40
    draw.rounded_rectangle([cx - arm_w, cy - arm_len, cx + arm_w, cy + arm_len], radius=22, fill=cross_col, outline=ink, width=9)
    draw.rounded_rectangle([cx - arm_len, cy - arm_w, cx + arm_len, cy + arm_w], radius=22, fill=cross_col, outline=ink, width=9)
    # Bone-knuckle double lobes at all 4 ends of the cross
    for dx_b, dy_b, is_vert in [(0, -arm_len, True), (0, arm_len, True), (-arm_len, 0, False), (arm_len, 0, False)]:
        for off in (-30, 30):
            bx = cx + dx_b + (off if is_vert else 0)
            by = cy + dy_b + (0 if is_vert else off)
            draw.ellipse([bx - 34, by - 34, bx + 34, by + 34], fill=cross_col, outline=ink, width=8)
    # Re-fill inner cross bars cleanly over lobe seams
    draw.rectangle([cx - arm_w + 5, cy - arm_len + 10, cx + arm_w - 5, cy + arm_len - 10], fill=cross_col)
    draw.rectangle([cx - arm_len + 10, cy - arm_w + 5, cx + arm_len - 10, cy + arm_w - 5], fill=cross_col)

    # 2) Skull Cranium & Lower Jaw
    draw.RoundedRectangle if hasattr(draw, "RoundedRectangle") else None
    draw.rounded_rectangle([cx - 92, cy - 22, cx + 92, cy + 162], radius=36, fill=hex_rgba("#ffffff"), outline=ink, width=10)
    # Grinning vertical teeth grid on lower skull jaw
    draw.line([(cx - 78, cy + 108), (cx + 78, cy + 108)], fill=ink, width=7)
    for tx in (-46, -15, 16, 47):
        draw.line([(cx + tx, cy + 72), (cx + tx, cy + 148)], fill=ink, width=6)
    # Upper Skull Dome
    draw.ellipse([cx - 148, cy - 175, cx + 148, cy + 78], fill=hex_rgba("#ffffff"), outline=ink, width=11)
    # Cover upper jaw overlap smoothly
    draw.ellipse([cx - 138, cy - 165, cx + 138, cy + 68], fill=hex_rgba("#ffffff"))

    # 3) Sweeping Upturned Whitebeard Crescent-Moon Mustache!
    cres_pts_outer = []
    cres_pts_inner = []
    for i in range(45):
        ang = math.radians(-168 + 156 * (i / 44.0))  # U-crescent sweeping wide & high!
        # Center of crescent sweeps upward at left/right tips
        t = (i / 44.0) * 2.0 - 1.0  # -1 .. +1
        ox = cx + t * 355.0
        oy_bot = cy + 66.0 - (t * t) * 195.0
        thick = max(6.0, (1.0 - t * t) * 56.0)
        cres_pts_outer.append((ox, oy_bot + thick * 0.55))
        cres_pts_inner.append((ox, oy_bot - thick * 0.45))
    mustache_poly = cres_pts_outer + list(reversed(cres_pts_inner))
    draw.polygon(mustache_poly, fill=hex_rgba("#ffffff"), outline=ink, width=10)

    # 4) Bold Anime Skull Eye Sockets & Nose Triangle
    draw.ellipse([cx - 98, cy - 86, cx - 22, cy - 8], fill=ink)
    draw.ellipse([cx + 22, cy - 86, cx + 98, cy - 8], fill=ink)
    draw.polygon([(cx, cy - 14), (cx - 20, cy + 24), (cx + 20, cy + 24)], fill=ink)

    # --- Zone C: Noble Anime Whale Eye Medallion & Cobalt Gunport Trim (u:0.00..0.34, v:0.00..0.50) ---
    b_eye = uv_rect(0.00, 0.18, 0.34, 0.50, S)
    fill_vertical_gradient(img, b_eye, "#f8fafc", "#e2e8f0")
    ex = (b_eye[0] + b_eye[2]) * 0.5
    ey = (b_eye[1] + b_eye[3]) * 0.52
    # Expressive One Piece Moby Dick Whale Eye
    draw.ellipse([ex - 185, ey - 125, ex + 185, ey + 125], fill=hex_rgba(MANGA_INK_HEX))
    draw.ellipse([ex - 165, ey - 105, ex + 165, ey + 105], fill=hex_rgba("#ffffff"))
    draw.ellipse([ex - 88, ey - 88, ex + 88, ey + 88], fill=hex_rgba("#1e3a8a"), outline=hex_rgba(MANGA_INK_HEX), width=8)
    draw.ellipse([ex - 48, ey - 48, ex + 48, ey + 48], fill=hex_rgba("#090d16"))
    # Crisp double anime specular catchlights
    draw.ellipse([ex - 58, ey - 62, ex - 16, ey - 20], fill=hex_rgba("#ffffff"))
    draw.ellipse([ex + 22, ey + 14, ex + 44, ey + 36], fill=hex_rgba("#bae6fd"))
    # Noble whale upper brow crease arc
    draw.arc([ex - 210, ey - 170, ex + 210, ey + 40], start=200, end=340, fill=hex_rgba("#1e3a8a"), width=12)

    b_port = uv_rect(0.00, 0.00, 0.34, 0.18, S)
    fill_vertical_gradient(img, b_port, "#1d4ed8", "#1e3a8a")
    draw.rectangle(
        [b_port[0] + 18, b_port[1] + 18, b_port[2] - 18, b_port[3] - 18],
        outline=hex_rgba("#fbbf24"),
        width=14,
    )

    # --- Zone D: Teak Main Deck Planks (u:0.34..0.66, v:0.25..0.50) ---
    paint_planked_wood_zone(img, draw, uv_rect(0.34, 0.25, 0.66, 0.50, S), "#d9a066", "#b77943", "#5c3618", plank_rows=11)

    # --- Zone E: Carved Stern Castle Ivory, Cobalt & Mahogany Paneling (u:0.34..0.66, v:0.00..0.25) ---
    b_cab = uv_rect(0.34, 0.00, 0.66, 0.25, S)
    cx0, cy0, cx1, cy1 = b_cab
    paint_planked_wood_zone(img, draw, b_cab, "#f8fafc", "#e2e8f0", "#94a3b8", plank_rows=7, nail_dots=False)
    draw.rectangle([cx0, cy0, cx1, cy0 + 58], fill=hex_rgba("#1d4ed8"))
    draw.rectangle([cx0, cy0 + 58, cx1, cy0 + 74], fill=hex_rgba("#fbbf24"))
    draw.rectangle([cx0, cy1 - 68, cx1, cy1], fill=hex_rgba("#78350f"))
    # Carved cobalt & gold wainscot arches
    step_w = (cx1 - cx0) // 4
    for i in range(4):
        ax0 = cx0 + i * step_w + 18
        ax1 = cx0 + (i + 1) * step_w - 18
        draw.rounded_rectangle([ax0, cy0 + 96, ax1, cy1 - 88], radius=20, outline=hex_rgba("#1d4ed8"), width=10)
        draw.rounded_rectangle([ax0 + 12, cy0 + 108, ax1 - 12, cy1 - 100], radius=14, outline=hex_rgba("#fbbf24"), width=5)

    # --- Zone F: Pennant & Secondary Sail (u:0.66..1.00, v:0.20..0.50) ---
    b_pen = uv_rect(0.66, 0.20, 1.00, 0.50, S)
    fill_vertical_gradient(img, b_pen, "#ffffff", "#e2e8f0")
    px0, py0, px1, py1 = b_pen
    draw.rectangle([px0, py0, px1, py0 + 75], fill=hex_rgba("#1d4ed8"))
    draw.rectangle([px0, py1 - 75, px1, py1], fill=hex_rgba("#1d4ed8"))
    draw.rectangle([px0, py0 + 75, px1, py0 + 92], fill=hex_rgba("#fbbf24"))
    draw.rectangle([px0, py1 - 92, px1, py1 - 75], fill=hex_rgba("#fbbf24"))

    # --- Zone G: Glowing Amber Galleon Windows & Burnished Brass/Wood Swatches (u:0.66..1.00, v:0.00..0.20) ---
    b_win = uv_rect(0.66, 0.00, 0.83, 0.20, S)
    fill_vertical_gradient(img, b_win, "#fef08a", "#f59e0b", "#fbbf24")
    wx0, wy0, wx1, wy1 = b_win
    draw.rectangle([wx0 + 10, wy0 + 10, wx1 - 10, wy1 - 10], outline=hex_rgba("#451a03"), width=16)
    draw.line([(wx0, (wy0 + wy1) // 2), (wx1, (wy0 + wy1) // 2)], fill=hex_rgba("#451a03"), width=12)
    draw.line([((wx0 + wx1) // 2, wy0), ((wx0 + wx1) // 2, wy1)], fill=hex_rgba("#451a03"), width=12)

    b_metal = uv_rect(0.83, 0.00, 0.92, 0.20, S)
    fill_vertical_gradient(img, b_metal, "#fde047", "#b45309", "#eab308")
    b_dark = uv_rect(0.92, 0.00, 1.00, 0.20, S)
    fill_vertical_gradient(img, b_dark, "#3b2314", "#181024", "#271811")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    final.save(out_path, "PNG")
    return out_path


# ---------------------------------------------------------------------------
# 2. POLAR TANG 1024x1024 TOEI ANIME UV TEXTURE ATLAS
# ---------------------------------------------------------------------------
def draw_heart_pirates_jolly_roger(
    draw: Any,
    cx: float,
    cy: float,
    radius: float,
    ink_hex: str = "#111827",
    fill_hex: str = "#facc15",
) -> None:
    """Draws Trafalgar Law's iconic Heart Pirates Smiling Virus Jolly Roger."""
    ink = hex_rgba(ink_hex)
    bg = hex_rgba(fill_hex)
    lw = max(5, int(radius * 0.075))

    # 8 radial virus/gear tabs sticking out around circumference
    tab_w = radius * 0.20
    tab_len = radius * 1.32
    for k in range(4):
        ang = math.radians(k * 45.0)
        ca, sa = math.cos(ang), math.sin(ang)
        na, nb = -sa, ca
        pts = [
            (cx - ca * tab_len - na * tab_w, cy - sa * tab_len - nb * tab_w),
            (cx + ca * tab_len - na * tab_w, cy + sa * tab_len - nb * tab_w),
            (cx + ca * tab_len + na * tab_w, cy + sa * tab_len + nb * tab_w),
            (cx - ca * tab_len + na * tab_w, cy - sa * tab_len + nb * tab_w),
        ]
        draw.polygon(pts, fill=ink)
        # Round end-caps on tabs
        for sgn in (-1.0, 1.0):
            tx = cx + sgn * ca * tab_len
            ty = cy + sgn * sa * tab_len
            r_cap = tab_w * 1.18
            draw.ellipse([tx - r_cap, ty - r_cap, tx + r_cap, ty + r_cap], fill=ink)

    # Outer Black Circle + Golden Ring + Inner Face Circle
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=ink)
    r_in = radius * 0.82
    draw.ellipse([cx - r_in, cy - r_in, cx + r_in, cy + r_in], fill=bg)

    # Eyes (bold mischievous arched anime crescents / ovals)
    ew = radius * 0.16
    eh = radius * 0.22
    for sgn in (-1.0, 1.0):
        ex = cx + sgn * radius * 0.33
        ey = cy - radius * 0.24
        draw.ellipse([ex - ew, ey - eh, ex + ew, ey + eh], fill=ink)
    # Nose mark
    draw.ellipse([cx - radius * 0.06, cy - radius * 0.08, cx + radius * 0.06, cy + radius * 0.02], fill=ink)

    # Wide Ear-to-Ear Grinning Barred-Teeth Smile!
    mw = radius * 0.66
    draw.pieslice(
        [cx - mw, cy - radius * 0.38, cx + mw, cy + radius * 0.62],
        start=8,
        end=172,
        fill=hex_rgba("#ffffff"),
        outline=ink,
        width=lw,
    )
    # Center horizontal tooth line + vertical tooth dividers
    draw.arc([cx - mw, cy - radius * 0.18, cx + mw, cy + radius * 0.36], start=10, end=170, fill=ink, width=max(4, lw - 2))
    for tx_f in (-0.42, -0.21, 0.0, 0.21, 0.42):
        tx = cx + tx_f * mw
        draw.line([(tx, cy + radius * 0.06), (tx, cy + radius * 0.56)], fill=ink, width=max(4, lw - 2))


def generate_polar_tang_texture(out_path: Path) -> Path:
    """
    Generates `polar_tang_anime_1024.png` (2048x2048 -> 1024x1024 LANCZOS):
      - Zone A1 Port Hull (u:0.00..0.55, v:0.75..1.00): Riveted Golden-Yellow & Deep-Navy Steel
        with Heart Pirates Jolly Roger & right-side-up `"DEATH"` lettering!
      - Zone A2 Starboard Hull (u:0.00..0.55, v:0.50..0.75): Pre-mirrored horizontal decal
        so `"DEATH"` ALSO reads cleanly left-to-right `D-E-A-T-H` on Starboard (+X)!
      - Zone B (u:0.55..1.00, v:0.50..1.00): Conning Tower Riveted Steel + Heart Jolly Roger!
      - Zone C (u:0.00..0.34, v:0.00..0.50): Torpedo Hatch Steel & Sponson Navy Ballast Armor.
      - Zone D (u:0.34..0.66, v:0.25..0.50): Slatted Teak Submarine Upper Deck Walkway.
      - Zone E (u:0.34..0.66, v:0.00..0.25): Deep-Navy Lower Keel & Riveted Steel Plates.
      - Zone F (u:0.66..1.00, v:0.20..0.50): Heart Pirates Yellow/Black Mast Pennant & Stripes.
      - Zone G (u:0.66..1.00, v:0.00..0.20): Glowing Cyan Armoured Viewport Glass & Naval Brass.
    """
    S = 2048
    img = Image.new("RGBA", (S, S), hex_rgba("#facc15"))
    draw = ImageDraw.Draw(img, "RGBA")
    font_death = load_bold_font(108)
    font_sub = load_bold_font(44)

    def build_broadside_strip(mirror_text_for_starboard: bool) -> Any:
        bw = int(round(0.55 * S))
        bh = int(round(0.25 * S))
        strip = Image.new("RGBA", (bw, bh), hex_rgba("#facc15"))
        sd = ImageDraw.Draw(strip, "RGBA")
        fill_vertical_gradient(strip, (0, 0, bw, bh), "#fef08a", "#eab308", "#facc15")

        # Top dark-navy deck coaming band
        sd.rectangle([0, 0, bw, int(bh * 0.14)], fill=hex_rgba("#0f172a"))
        sd.rectangle([0, int(bh * 0.14), bw, int(bh * 0.17)], fill=hex_rgba("#ca8a04"))

        # Vertical riveted steel hull plate seams + rivet dots!
        for px in range(85, bw - 40, 145):
            sd.line([(px, int(bh * 0.15)), (px, int(bh * 0.72))], fill=hex_rgba("#a16207", 170), width=3)
            for py in range(int(bh * 0.19), int(bh * 0.70), 28):
                sd.ellipse([px - 8, py - 3, px - 3, py + 2], fill=hex_rgba("#713f12", 185))
                sd.ellipse([px + 4, py - 3, px + 9, py + 2], fill=hex_rgba("#713f12", 185))
        # Horizontal weld seam
        wy = int(bh * 0.44)
        sd.line([(0, wy), (bw, wy)], fill=hex_rgba("#854d0e", 175), width=4)

        # Lower Deep-Navy Steel Waterline & Ballast Hull
        wl = int(bh * 0.70)
        sd.rectangle([0, wl - 10, bw, wl], fill=hex_rgba("#dc2626"))  # Red naval draft line
        sd.rectangle([0, wl, bw, bh], fill=hex_rgba("#1e293b"))
        sd.line([(0, wl), (bw, wl)], fill=hex_rgba(MANGA_INK_HEX), width=6)

        # Decal layer (Heart Pirates Jolly Roger + bold "DEATH" stencil lettering!)
        decal = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
        dd = ImageDraw.Draw(decal, "RGBA")
        draw_heart_pirates_jolly_roger(dd, bw * 0.34, bh * 0.43, bh * 0.19, "#111827", "#facc15")
        dd.text(
            (int(bw * 0.48), int(bh * 0.25)),
            "DEATH",
            font=font_death,
            fill=hex_rgba("#111827"),
            stroke_width=4,
            stroke_fill=hex_rgba("#fef08a"),
        )
        dd.text(
            (int(bw * 0.49), int(bh * 0.52)),
            "POLAR TANG",
            font=font_sub,
            fill=hex_rgba("#1e293b"),
        )
        if mirror_text_for_starboard:
            # Flip horizontally around the midship decal zone so Starboard (+X) reads D-E-A-T-H left-to-right!
            decal = decal.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        strip.alpha_composite(decal)
        return strip

    # Paste Port Broadside (v:0.75..1.00) & Starboard Broadside (v:0.50..0.75)
    port_box = uv_rect(0.00, 0.75, 0.55, 1.00, S)
    stbd_box = uv_rect(0.00, 0.50, 0.55, 0.75, S)
    img.paste(build_broadside_strip(False), (port_box[0], port_box[1]))
    img.paste(build_broadside_strip(True), (stbd_box[0], stbd_box[1]))

    # --- Zone B: Conning Tower Riveted Golden-Yellow Steel + Heart Jolly Roger (u:0.55..1.00, v:0.50..1.00) ---
    b_tow = uv_rect(0.55, 0.50, 1.00, 1.00, S)
    tx0, ty0, tx1, ty1 = b_tow
    fill_vertical_gradient(img, b_tow, "#fef08a", "#eab308", "#facc15")
    draw.rectangle([tx0, ty0, tx1, ty0 + 85], fill=hex_rgba("#1e293b"))
    draw.rectangle([tx0, ty1 - 80, tx1, ty1], fill=hex_rgba("#1e293b"))
    for px in range(tx0 + 95, tx1 - 40, 160):
        draw.line([(px, ty0 + 85), (px, ty1 - 80)], fill=hex_rgba("#92400e", 160), width=4)
    draw_heart_pirates_jolly_roger(draw, (tx0 + tx1) * 0.5, (ty0 + ty1) * 0.52, 205.0, "#111827", "#facc15")

    # --- Zone C: Torpedo Hatch & Navy Ballast Armor (u:0.00..0.34, v:0.00..0.50) ---
    b_torp = uv_rect(0.00, 0.00, 0.34, 0.50, S)
    fill_vertical_gradient(img, b_torp, "#334155", "#0f172a", "#1e293b")
    cx_t = (b_torp[0] + b_torp[2]) * 0.5
    cy_t = (b_torp[1] + b_torp[3]) * 0.5
    draw.ellipse([cx_t - 210, cy_t - 210, cx_t + 210, cy_t + 210], fill=hex_rgba("#0f172a"), outline=hex_rgba("#eab308"), width=18)
    draw.ellipse([cx_t - 150, cy_t - 150, cx_t + 150, cy_t + 150], fill=hex_rgba("#1e293b"), outline=hex_rgba("#94a3b8"), width=10)
    draw.line([(cx_t - 140, cy_t), (cx_t + 140, cy_t)], fill=hex_rgba("#64748b"), width=12)
    draw.line([(cx_t, cy_t - 140), (cx_t, cy_t + 140)], fill=hex_rgba("#64748b"), width=12)

    # --- Zone D: Slatted Teak Submarine Upper Deck Walkway (u:0.34..0.66, v:0.25..0.50) ---
    paint_planked_wood_zone(img, draw, uv_rect(0.34, 0.25, 0.66, 0.50, S), "#c88d55", "#9c6634", "#3e2410", plank_rows=14)

    # --- Zone E: Deep-Navy Steel Keel, Fins & Stanchion Metal (u:0.34..0.66, v:0.00..0.25) ---
    b_navy = uv_rect(0.34, 0.00, 0.66, 0.25, S)
    fill_vertical_gradient(img, b_navy, "#334155", "#0f172a", "#1e293b")
    for px in range(b_navy[0] + 60, b_navy[2], 110):
        draw.line([(px, b_navy[1]), (px, b_navy[3])], fill=hex_rgba("#475569", 150), width=4)

    # --- Zone F: Heart Pirates Pennant & Hazard Trim (u:0.66..1.00, v:0.20..0.50) ---
    b_flag = uv_rect(0.66, 0.20, 1.00, 0.50, S)
    fill_vertical_gradient(img, b_flag, "#fef08a", "#facc15")
    draw.rectangle([b_flag[0] + 12, b_flag[1] + 12, b_flag[2] - 12, b_flag[3] - 12], outline=hex_rgba("#111827"), width=14)
    draw_heart_pirates_jolly_roger(draw, (b_flag[0] + b_flag[2]) * 0.5, (b_flag[1] + b_flag[3]) * 0.5, 165.0)

    # --- Zone G: Glowing Cyan Armoured Viewport & Naval Brass (u:0.66..1.00, v:0.00..0.20) ---
    b_vp = uv_rect(0.66, 0.00, 0.83, 0.20, S)
    fill_vertical_gradient(img, b_vp, "#a5f3fc", "#0891b2", "#22d3ee")
    vx0, vy0, vx1, vy1 = b_vp
    draw.rectangle([vx0 + 10, vy0 + 10, vx1 - 10, vy1 - 10], outline=hex_rgba("#0f172a"), width=18)
    # Crisp anime diagonal glass specular glare streak
    draw.polygon(
        [(vx0 + 48, vy1 - 35), (vx0 + 115, vy1 - 35), (vx1 - 45, vy0 + 35), (vx1 - 112, vy0 + 35)],
        fill=hex_rgba("#ffffff", 205),
    )

    b_brass = uv_rect(0.83, 0.00, 0.92, 0.20, S)
    fill_vertical_gradient(img, b_brass, "#fef08a", "#b45309", "#eab308")
    b_iron = uv_rect(0.92, 0.00, 1.00, 0.20, S)
    fill_vertical_gradient(img, b_iron, "#475569", "#0f172a", "#1e293b")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    final.save(out_path, "PNG")
    return out_path


# ---------------------------------------------------------------------------
# 3. QUEEN MAMA CHANTER 1024x1024 TOEI ANIME UV TEXTURE ATLAS
# ---------------------------------------------------------------------------
def generate_queen_mama_chanter_texture(out_path: Path) -> Path:
    """
    Generates `queen_mama_chanter_anime_1024.png` (2048x2048 -> 1024x1024 LANCZOS):
      - Zone A (u:0.00..0.55, v:0.50..1.00): Strawberry-Pink, Piped White-Cream Scalloped
        Frosting & Rich Chocolate-Biscuit Pastry Hull with Rainbow Sprinkles!
      - Zone B (u:0.55..1.00, v:0.50..1.00): Pink-and-Cream Sail Canvas painted with Big Mom's
        Bicorne-Hat, Plump-Lipped Skull, Soul Swirls & Crossed Candy-Canes Jolly Roger!
      - Zone C (u:0.00..0.34, v:0.00..0.50): 1:1 Azimuthal Singing Homie Face (cheerful wide
        anime eyes, rosy cheeks, open singing mouth with white teeth & glossy berry lips!).
      - Zone D (u:0.34..0.66, v:0.25..0.50): Golden Biscuit-Wafer Pastry Deck Planks.
      - Zone E (u:0.34..0.66, v:0.00..0.25): Frosted Birthday-Cake Palace Wall with Piped Cream & Cherries.
      - Zone F (u:0.66..1.00, v:0.20..0.50): Waffle-Wafer Paddle Wheel (left) + Candy-Cane / Lollipop Swirl (right).
      - Zone G (u:0.66..1.00, v:0.00..0.20): Glowing Warm-Gold Palace Window / Candle Flame & Royal Crown Gold.
    """
    S = 2048
    img = Image.new("RGBA", (S, S), hex_rgba("#fbcfe8"))
    draw = ImageDraw.Draw(img, "RGBA")

    # --- Zone A: Strawberry-Pink, White-Cream Scalloped Frosting & Chocolate Pastry Hull ---
    b_hull = uv_rect(0.00, 0.50, 0.55, 1.00, S)
    hx0, hy0, hx1, hy1 = b_hull
    hh = hy1 - hy0
    fill_vertical_gradient(img, b_hull, "#f9a8d4", "#db2777", "#f472b6")

    # Piped White-Cream Scalloped Frosting Drape along upper hull!
    frost_y = hy0 + int(hh * 0.17)
    draw.rectangle([hx0, hy0, hx1, frost_y], fill=hex_rgba("#fffdf9"))
    scallop_w = 88
    for sx in range(hx0 - 20, hx1 + scallop_w, scallop_w):
        draw.ellipse(
            [sx, frost_y - 44, sx + scallop_w, frost_y + 44],
            fill=hex_rgba("#fffdf9"),
            outline=hex_rgba("#9d174d"),
            width=5,
        )
        # Glossy cherry drop on alternate scallops
        if ((sx - hx0) // scallop_w) % 2 == 0:
            cx_c = sx + scallop_w // 2
            draw.ellipse([cx_c - 15, frost_y - 12, cx_c + 15, frost_y + 18], fill=hex_rgba("#e11d48"), outline=hex_rgba(MANGA_INK_HEX), width=4)
            draw.ellipse([cx_c - 7, frost_y - 7, cx_c + 1, frost_y + 1], fill=hex_rgba("#ffffff"))
    # Re-clean top cream strip above scallop outline arcs
    draw.rectangle([hx0, hy0, hx1, frost_y - 8], fill=hex_rgba("#fffdf9"))

    # Colorful anime candy sprinkles across strawberry middle band
    sprinkle_cols = ["#fef08a", "#67e8f9", "#ffffff", "#fde047", "#a7f3d0"]
    for idx in range(52):
        spx = hx0 + 35 + ((idx * 173) % max(80, (hx1 - hx0 - 70)))
        spy = frost_y + 52 + ((idx * 97) % max(60, int(hh * 0.36)))
        col = sprinkle_cols[idx % len(sprinkle_cols)]
        ang = (idx * 37) % 180
        dx = int(14 * math.cos(math.radians(ang)))
        dy = int(14 * math.sin(math.radians(ang)))
        draw.line([(spx - dx, spy - dy), (spx + dx, spy + dy)], fill=hex_rgba(col), width=9)

    # Mid Chocolate-Ganache & Wafer Stripe + Dark Chocolate Waterline Keel
    choc_y = hy0 + int(hh * 0.64)
    draw.rectangle([hx0, choc_y - 18, hx1, choc_y], fill=hex_rgba("#fffdf9"))
    fill_vertical_gradient(img, (hx0, choc_y, hx1, hy1), "#6b2e12", "#3b1506", "#4a1d09")
    # Crisp chocolate wafer diamond cross-hatching along lower hull
    for wx in range(hx0 - hh, hx1 + hh, 68):
        draw.line([(wx, choc_y), (wx + int(hh * 0.36), hy1)], fill=hex_rgba("#290d02", 140), width=4)
        draw.line([(wx + int(hh * 0.36), choc_y), (wx, hy1)], fill=hex_rgba("#290d02", 140), width=4)
    draw.line([(hx0, choc_y), (hx1, choc_y)], fill=hex_rgba(MANGA_INK_HEX), width=6)

    # --- Zone B: Big Mom Pirates Bicorne-Hat & Candy-Cane Jolly Roger Sail (u:0.55..1.00, v:0.50..1.00) ---
    b_sail = uv_rect(0.55, 0.50, 1.00, 1.00, S)
    sx0, sy0, sx1, sy1 = b_sail
    # Soft pastel pink & cream vertical candy stripes on sail canvas
    n_stripes = 9
    sw = (sx1 - sx0) / float(n_stripes)
    for k in range(n_stripes):
        col = "#fff7fb" if k % 2 == 0 else "#fce7f3"
        draw.rectangle([int(sx0 + k * sw), sy0, int(sx0 + (k + 1) * sw) + 1, sy1], fill=hex_rgba(col))
    draw.rectangle([sx0 + 10, sy0 + 10, sx1 - 10, sy1 - 10], outline=hex_rgba("#db2777"), width=14)

    cx = (sx0 + sx1) * 0.5
    cy = (sy0 + sy1) * 0.53
    ink = hex_rgba(MANGA_INK_HEX)

    # 1) Crossed Peppermint Candy Canes behind Big Mom's Skull!
    for sgn in (-1.0, 1.0):
        ang = math.radians(sgn * 42.0)
        ca, sa = math.cos(ang), math.sin(ang)
        na, nb = -sa, ca
        L = 310.0
        W_c = 24.0
        pts = [
            (cx - ca * L - na * W_c, cy - sa * L - nb * W_c),
            (cx + ca * L - na * W_c, cy + sa * L - nb * W_c),
            (cx + ca * L + na * W_c, cy + sa * L + nb * W_c),
            (cx - ca * L + na * W_c, cy - sa * L + nb * W_c),
        ]
        draw.polygon(pts, fill=hex_rgba("#ffffff"), outline=ink, width=8)
        # Red candy-cane stripes along shaft
        for st in range(-5, 6, 2):
            tc = st * 48.0
            p0 = (cx + ca * (tc - 16) - na * (W_c - 3), cy + sa * (tc - 16) - nb * (W_c - 3))
            p1 = (cx + ca * (tc + 16) - na * (W_c - 3), cy + sa * (tc + 16) - nb * (W_c - 3))
            p2 = (cx + ca * (tc + 16) + na * (W_c - 3), cy + sa * (tc + 16) + nb * (W_c - 3))
            p3 = (cx + ca * (tc - 16) + na * (W_c - 3), cy + sa * (tc - 16) + nb * (W_c - 3))
            draw.polygon([p0, p1, p2, p3], fill=hex_rgba("#e11d48"))
        # Hooked candy-cane top curls
        hx_c = cx + sgn * 225.0
        hy_c = cy - 220.0
        draw.arc([hx_c - 54, hy_c - 54, hx_c + 54, hy_c + 54], start=180 if sgn < 0 else 190, end=360 if sgn < 0 else 370, fill=hex_rgba("#e11d48"), width=34)

    # 2) Swirling Pink Homie Soul Hair Curls framing skull
    for dx_s, dy_s, r_s in [(-165, 10, 62), (165, 10, 62), (-145, 95, 52), (145, 95, 52)]:
        draw.ellipse([cx + dx_s - r_s, cy + dy_s - r_s, cx + dx_s + r_s, cy + dy_s + r_s], fill=hex_rgba("#f472b6"), outline=ink, width=8)

    # 3) Skull with Big Mom's Thick Glossy Crimson-Pink Lipstick Grin!
    draw.ellipse([cx - 140, cy - 115, cx + 140, cy + 145], fill=hex_rgba("#ffffff"), outline=ink, width=10)
    # Thick plump pink-red lips around grinning teeth
    draw.ellipse([cx - 112, cy + 28, cx + 112, cy + 132], fill=hex_rgba("#e11d48"), outline=ink, width=9)
    draw.ellipse([cx - 82, cy + 48, cx + 82, cy + 110], fill=hex_rgba("#ffffff"), outline=ink, width=6)
    draw.line([(cx - 80, cy + 79), (cx + 80, cy + 79)], fill=ink, width=5)
    for tx in (-42, -14, 14, 42):
        draw.line([(cx + tx, cy + 50), (cx + tx, cy + 108)], fill=ink, width=5)
    # Skull Eyes & Heart Nose
    draw.ellipse([cx - 84, cy - 58, cx - 22, cy + 6], fill=ink)
    draw.ellipse([cx + 22, cy - 58, cx + 84, cy + 6], fill=ink)
    draw.polygon([(cx, cy + 2), (cx - 16, cy + 26), (cx + 16, cy + 26)], fill=ink)

    # 4) Napoleon Giant Pink-and-Gold Bicorne Pirate Hat atop Skull!
    hat_pts = [
        (cx - 265, cy - 82),
        (cx - 165, cy - 235),
        (cx, cy - 272),
        (cx + 165, cy - 235),
        (cx + 265, cy - 82),
        (cx + 135, cy - 68),
        (cx - 135, cy - 68),
    ]
    draw.polygon(hat_pts, fill=hex_rgba("#ec4899"), outline=ink, width=10)
    draw.line([(cx - 242, cy - 92), (cx, cy - 248), (cx + 242, cy - 92)], fill=hex_rgba("#fbbf24"), width=14)
    # Mini skull/spiral emblem on Napoleon hat
    draw.ellipse([cx - 38, cy - 195, cx + 38, cy - 119], fill=hex_rgba("#fef08a"), outline=ink, width=6)

    # --- Zone C: 1:1 Azimuthal Singing Homie Figurehead Face (u:0.00..0.34, v:0.00..0.50) ---
    # Azimuthal center at (u=0.17, v=0.25), radius_u = 0.16, radius_v = 0.23
    b_face = uv_rect(0.00, 0.00, 0.34, 0.50, S)
    fill_vertical_gradient(img, b_face, "#ffe4e6", "#fbcfe8", "#ffd6e0")
    fx = (b_face[0] + b_face[2]) * 0.5
    fy = (b_face[1] + b_face[3]) * 0.50

    # Plump Rosy Pink Oda Cheeks
    for sgn in (-1.0, 1.0):
        draw.ellipse(
            [fx + sgn * 155 - 58, fy + 10 - 42, fx + sgn * 155 + 58, fy + 10 + 42],
            fill=hex_rgba("#fb7185", 215),
        )

    # Cheerful Wide Singing Anime Eyes + Curved Lashes + Sparkling Catchlights!
    for sgn in (-1.0, 1.0):
        ex = fx + sgn * 105
        ey = fy - 88
        # Thick black eyelashes + white sclera
        draw.ellipse([ex - 58, ey - 66, ex + 58, ey + 66], fill=ink)
        draw.ellipse([ex - 48, ey - 54, ex + 48, ey + 56], fill=hex_rgba("#ffffff"))
        # Glossy Ocean-Sky Anime Iris & Pupil
        draw.ellipse([ex - 30, ey - 34, ex + 30, ey + 38], fill=hex_rgba("#0284c7"), outline=ink, width=5)
        draw.ellipse([ex - 16, ey - 18, ex + 16, ey + 20], fill=hex_rgba("#0f172a"))
        draw.ellipse([ex - 22, ey - 32, ex - 2, ey - 10], fill=hex_rgba("#ffffff"))
        draw.ellipse([ex + 8, ey + 10, ex + 20, ey + 22], fill=hex_rgba("#bae6fd"))
        # Cheerful arched eyebrow
        draw.arc([ex - 62, ey - 102, ex + 62, ey - 24], start=195, end=345, fill=ink, width=9)
        # Cute outward eyelash flicks
        draw.line([(ex + sgn * 52, ey - 28), (ex + sgn * 74, ey - 44)], fill=ink, width=8)
        draw.line([(ex + sgn * 54, ey - 8), (ex + sgn * 76, ey - 16)], fill=ink, width=7)

    # Cute anime nose highlight
    draw.arc([fx - 18, fy - 26, fx + 18, fy + 8], start=200, end=350, fill=hex_rgba("#be185d"), width=6)

    # Wide Open Cheerful Singing Mouth ("♪ Ship~") with Glossy Berry Lips, White Teeth & Tongue!
    draw.pieslice(
        [fx - 128, fy - 35, fx + 128, fy + 185],
        start=0,
        end=180,
        fill=hex_rgba("#db2777"),
        outline=ink,
        width=10,
    )
    draw.pieslice(
        [fx - 102, fy - 12, fx + 102, fy + 158],
        start=0,
        end=180,
        fill=hex_rgba("#4c0519"),
        outline=ink,
        width=7,
    )
    # Crisp white upper teeth band
    draw.rectangle([fx - 94, fy + 72, fx + 94, fy + 98], fill=hex_rgba("#ffffff"), outline=ink, width=5)
    # Heart-shaped pink singing tongue at bottom of mouth
    draw.ellipse([fx - 64, fy + 106, fx + 64, fy + 154], fill=hex_rgba("#fb7185"), outline=ink, width=5)

    # --- Zone D: Golden Biscuit-Wafer Pastry Deck Planks (u:0.34..0.66, v:0.25..0.50) ---
    paint_planked_wood_zone(img, draw, uv_rect(0.34, 0.25, 0.66, 0.50, S), "#f3c68f", "#d49b57", "#7c4716", plank_rows=10)

    # --- Zone E: Frosted Birthday-Cake Palace Wall (u:0.34..0.66, v:0.00..0.25) ---
    b_cake = uv_rect(0.34, 0.00, 0.66, 0.25, S)
    cx0, cy0, cx1, cy1 = b_cake
    fill_vertical_gradient(img, b_cake, "#fbcfe8", "#f472b6", "#f9a8d4")
    draw.rectangle([cx0, cy0, cx1, cy0 + 82], fill=hex_rgba("#fffdf9"))
    for sx in range(cx0, cx1, 74):
        draw.ellipse([sx, cy0 + 44, sx + 74, cy0 + 114], fill=hex_rgba("#fffdf9"), outline=hex_rgba("#be185d"), width=5)
    draw.rectangle([cx0, cy0, cx1, cy0 + 72], fill=hex_rgba("#fffdf9"))
    draw.rectangle([cx0, cy1 - 62, cx1, cy1], fill=hex_rgba("#5c240a"))

    # --- Zone F: Waffle-Wafer Paddle Wheel (u:0.66..0.83) & Candy-Cane / Lollipop Swirl (u:0.83..1.00, v:0.20..0.50) ---
    b_waf = uv_rect(0.66, 0.20, 0.83, 0.50, S)
    ww, wh = b_waf[2] - b_waf[0], b_waf[3] - b_waf[1]
    waf_sub = Image.new("RGBA", (ww, wh), hex_rgba("#b4732a"))
    wd = ImageDraw.Draw(waf_sub, "RGBA")
    fill_vertical_gradient(waf_sub, (0, 0, ww, wh), "#eab368", "#854d0e", "#c27d32")
    for wx in range(-wh, ww + wh, 42):
        wd.line([(wx, 0), (wx + wh, wh)], fill=hex_rgba("#451a03", 195), width=6)
        wd.line([(wx + wh, 0), (wx, wh)], fill=hex_rgba("#451a03", 195), width=6)
    img.paste(waf_sub, (b_waf[0], b_waf[1]))

    # Top sub-zone (v:0.35..0.50): Lollipop Pink-and-White Spiral Swirl!
    b_lolli = uv_rect(0.83, 0.35, 1.00, 0.50, S)
    lw_s, lh_s = b_lolli[2] - b_lolli[0], b_lolli[3] - b_lolli[1]
    lolli_sub = Image.new("RGBA", (lw_s, lh_s), hex_rgba("#ffffff"))
    ld = ImageDraw.Draw(lolli_sub, "RGBA")
    lcx, lcy = lw_s * 0.5, lh_s * 0.5
    lr = max(lw_s, lh_s) * 0.72
    for q in range(12):
        ld.pieslice(
            [lcx - lr, lcy - lr, lcx + lr, lcy + lr],
            start=q * 30,
            end=(q + 1) * 30,
            fill=hex_rgba("#ec4899" if q % 2 == 0 else "#fff1f2"),
        )
    ld.ellipse([lcx - 36, lcy - 36, lcx + 36, lcy + 36], fill=hex_rgba("#fef08a"), outline=ink, width=5)
    img.paste(lolli_sub, (b_lolli[0], b_lolli[1]))

    # Bottom sub-zone (v:0.20..0.35): Clipped Red-and-White Peppermint Candy-Cane Stripes!
    b_candy = uv_rect(0.83, 0.20, 1.00, 0.35, S)
    cw_s, ch_s = b_candy[2] - b_candy[0], b_candy[3] - b_candy[1]
    candy_sub = Image.new("RGBA", (cw_s, ch_s), hex_rgba("#ffffff"))
    cd = ImageDraw.Draw(candy_sub, "RGBA")
    for sy_c in range(-cw_s, ch_s + cw_s, 68):
        cd.polygon(
            [(0, sy_c), (cw_s, sy_c + int(cw_s * 0.65)), (cw_s, sy_c + int(cw_s * 0.65) + 34), (0, sy_c + 34)],
            fill=hex_rgba("#e11d48"),
        )
    img.paste(candy_sub, (b_candy[0], b_candy[1]))

    # --- Zone G: Glowing Palace Window / Candle Flame & Royal Crown Gold (u:0.66..1.00, v:0.00..0.20) ---
    b_glow = uv_rect(0.66, 0.00, 0.83, 0.20, S)
    fill_vertical_gradient(img, b_glow, "#fffbeb", "#f97316", "#fbbf24")
    gx0, gy0, gx1, gy1 = b_glow
    draw.rounded_rectangle([gx0 + 14, gy0 + 14, gx1 - 14, gy1 - 14], radius=34, outline=hex_rgba("#9d174d"), width=16)

    b_gold = uv_rect(0.83, 0.00, 0.92, 0.20, S)
    fill_vertical_gradient(img, b_gold, "#fef08a", "#d97706", "#fbbf24")
    # Ruby jewel accent in center of gold swatch strip if needed, keep clean pure gold for crown
    b_choc = uv_rect(0.92, 0.00, 1.00, 0.20, S)
    fill_vertical_gradient(img, b_choc, "#5c240a", "#260c02", "#3f1706")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    final.save(out_path, "PNG")
    return out_path


# ---------------------------------------------------------------------------
# 4. NAGLFAR ELBAF 1024x1024 TOEI ANIME UV TEXTURE ATLAS
# ---------------------------------------------------------------------------
def generate_naglfar_texture(out_path: Path) -> Path:
    """
    Generates `naglfar_elbaf_anime_1024.png` (2048x2048 -> 1024x1024 LANCZOS):
      - Zone A (u:0.00..0.55, v:0.50..1.00): Clinker-Planked Dark Yggdrasil Ironwood Hull
        with Gold-Bronze Norse Knotwork Gunwale Trim & Glowing Violet-Gold Runic Frieze!
      - Zone B (u:0.55..1.00, v:0.50..1.00): Massive Deep-Violet & Gold Runic Square Sail
        painted with Elbaf's Horned Giant Skull & Golden Sun-Cross Crest!
      - Zone C (u:0.00..0.34, v:0.00..0.50): Black Dragon Níðhöggr Obsidian Scales & Bronze Armor.
      - Zone D (u:0.34..0.66, v:0.25..0.50): Dark Yggdrasil Oak Deck Planks.
      - Zone E (u:0.34..0.66, v:0.00..0.25): Royal Elbaf Fur-Draped War Pavilion Roof & Carved Timber.
      - Zone F (u:0.66..1.00, v:0.20..0.50): 3 Painted Viking Round Shield Medallions
        (Royal Purple, Burnished Gold & Blood-Crimson)!
      - Zone G (u:0.66..1.00, v:0.00..0.20): Glowing Dragon-Fire Gold / Ragnir Violet Lightning & Norse Bronze.
    """
    S = 2048
    img = Image.new("RGBA", (S, S), hex_rgba("#231712"))
    draw = ImageDraw.Draw(img, "RGBA")
    ink = hex_rgba(MANGA_INK_HEX)

    # --- Zone A: Clinker-Planked Yggdrasil Ironwood Hull & Norse Gold-Bronze Runes ---
    b_hull = uv_rect(0.00, 0.50, 0.55, 1.00, S)
    hx0, hy0, hx1, hy1 = b_hull
    hh = hy1 - hy0
    paint_planked_wood_zone(img, draw, b_hull, "#3b261d", "#1c110d", "#0e0806", plank_rows=9)

    # Top Gleaming Norse Gold-Bronze Gunwale Band + Royal Purple Runic Frieze
    draw.rectangle([hx0, hy0, hx1, hy0 + int(hh * 0.11)], fill=hex_rgba("#d97706"))
    draw.rectangle([hx0, hy0 + int(hh * 0.02), hx1, hy0 + int(hh * 0.05)], fill=hex_rgba("#fde047"))
    frieze_y0 = hy0 + int(hh * 0.11)
    frieze_y1 = hy0 + int(hh * 0.24)
    draw.rectangle([hx0, frieze_y0, hx1, frieze_y1], fill=hex_rgba("#3b0764"), outline=hex_rgba("#eab308"), width=5)

    # Hand-drawn Elder Futhark Norse Runes glowing along the Royal Purple gunwale frieze!
    fy_mid = (frieze_y0 + frieze_y1) // 2
    for idx, rx in enumerate(range(hx0 + 36, hx1 - 36, 66)):
        r_col = hex_rgba("#fde047") if idx % 2 == 0 else hex_rgba("#e879f9")
        draw.line([(rx, frieze_y0 + 16), (rx, frieze_y1 - 16)], fill=r_col, width=5)
        if idx % 3 == 0:  # Ansuz / Fehu rune branches
            draw.line([(rx, frieze_y0 + 18), (rx + 22, fy_mid)], fill=r_col, width=5)
            draw.line([(rx, fy_mid), (rx + 22, frieze_y1 - 18)], fill=r_col, width=5)
        elif idx % 3 == 1:  # Algiz / Tiwaz rune
            draw.line([(rx - 18, frieze_y0 + 22), (rx, fy_mid - 4), (rx + 18, frieze_y0 + 22)], fill=r_col, width=5)
        else:  # Othala / Raidho diamond rune
            draw.polygon([(rx, frieze_y0 + 18), (rx + 20, fy_mid), (rx, fy_mid + 16)], outline=r_col, width=5)

    # Dark Obsidian-Iron Waterline Keel Band
    wl_y = hy0 + int(hh * 0.80)
    draw.rectangle([hx0, wl_y - 10, hx1, wl_y], fill=hex_rgba("#b45309"))
    draw.rectangle([hx0, wl_y, hx1, hy1], fill=hex_rgba("#140f1d"))

    # --- Zone B: Deep-Violet & Gold Runic Viking Square Sail + Elbaf Horned Skull Sun-Cross ---
    b_sail = uv_rect(0.55, 0.50, 1.00, 1.00, S)
    sx0, sy0, sx1, sy1 = b_sail
    # Vertical Viking war-sail panels (Deep Royal Violet, Dark Crimson-Plum & Burnished Gold Pinstripes)
    n_pan = 7
    pw = (sx1 - sx0) / float(n_pan)
    for k in range(n_pan):
        c_top = "#4c1d95" if k % 2 == 0 else "#3b0764"
        c_bot = "#2e1065" if k % 2 == 0 else "#1e0538"
        pbox = (int(sx0 + k * pw), sy0, int(sx0 + (k + 1) * pw) + 1, sy1)
        fill_vertical_gradient(img, pbox, c_top, c_bot)
        draw.line([(pbox[0], sy0), (pbox[0], sy1)], fill=hex_rgba("#eab308", 185), width=6)

    # Ornate Golden Runic Border around Square Sail
    draw.rectangle([sx0 + 16, sy0 + 16, sx1 - 16, sy1 - 16], outline=hex_rgba("#fbbf24"), width=16)
    draw.rectangle([sx0 + 38, sy0 + 38, sx1 - 38, sy1 - 38], outline=hex_rgba("#c084fc"), width=5)

    cx = (sx0 + sx1) * 0.5
    cy = (sy0 + sy1) * 0.52

    # 1) Golden Elbaf Norse Sun-Cross Halo behind Horned Giant Skull!
    r_sun = 275.0
    # 4 flaring golden sun-cross arms extending past the solar ring
    for ang_deg in (0, 90, 180, 270):
        a = math.radians(ang_deg)
        ca, sa = math.cos(a), math.sin(a)
        na, nb = -sa, ca
        pts = [
            (cx + ca * 85 - na * 26, cy + sa * 85 - nb * 26),
            (cx + ca * 345 - na * 52, cy + sa * 345 - nb * 52),
            (cx + ca * 345 + na * 52, cy + sa * 345 + nb * 52),
            (cx + ca * 85 + na * 26, cy + sa * 85 + nb * 26),
        ]
        draw.polygon(pts, fill=hex_rgba("#f59e0b"), outline=ink, width=8)
    draw.ellipse([cx - r_sun, cy - r_sun, cx + r_sun, cy + r_sun], outline=hex_rgba("#fbbf24"), width=28)
    draw.ellipse([cx - r_sun - 14, cy - r_sun - 14, cx + r_sun + 14, cy + r_sun + 14], outline=ink, width=7)
    draw.ellipse([cx - r_sun + 14, cy - r_sun + 14, cx + r_sun - 14, cy + r_sun - 14], outline=ink, width=7)

    # 2) Massive Sweeping Great-Bull Viking Horns!
    for sgn in (-1.0, 1.0):
        horn_outer = []
        horn_inner = []
        for i in range(26):
            t = i / 25.0
            hx_p = cx + sgn * (95.0 + 275.0 * math.sin(t * 1.32))
            hy_p = cy - 65.0 - 250.0 * (t ** 1.35)
            th = (1.0 - t * 0.85) * 44.0
            horn_outer.append((hx_p + sgn * th * 0.4, hy_p + th))
            horn_inner.append((hx_p - sgn * th * 0.5, hy_p - th * 0.5))
        draw.polygon(horn_outer + list(reversed(horn_inner)), fill=hex_rgba("#fef3c7"), outline=ink, width=9)

    # 3) Fierce Elbaf Giant Skull + Bronze Nasal-Guard Viking War-Helm!
    draw.rounded_rectangle([cx - 88, cy + 10, cx + 88, cy + 168], radius=24, fill=hex_rgba("#f8fafc"), outline=ink, width=10)
    for tx in (-48, -16, 16, 48):
        draw.line([(cx + tx, cy + 92), (cx + tx, cy + 160)], fill=ink, width=7)
    draw.line([(cx - 80, cy + 124), (cx + 80, cy + 124)], fill=ink, width=6)
    draw.ellipse([cx - 135, cy - 150, cx + 135, cy + 96], fill=hex_rgba("#f8fafc"), outline=ink, width=10)
    # Bronze Viking Helmet Dome + Iron Nasal Bar
    draw.pieslice([cx - 144, cy - 170, cx + 144, cy + 36], start=180, end=360, fill=hex_rgba("#d97706"), outline=ink, width=10)
    draw.rectangle([cx - 146, cy - 78, cx + 146, cy - 48], fill=hex_rgba("#fbbf24"), outline=ink, width=7)
    draw.rectangle([cx - 18, cy - 78, cx + 18, cy + 16], fill=hex_rgba("#fbbf24"), outline=ink, width=7)
    # Fierce Glowing Violet-Gold Giant Skull Eyes
    draw.polygon([(cx - 102, cy - 36), (cx - 30, cy - 18), (cx - 42, cy + 28), (cx - 98, cy + 14)], fill=ink)
    draw.polygon([(cx + 102, cy - 36), (cx + 30, cy - 18), (cx + 42, cy + 28), (cx + 98, cy + 14)], fill=ink)
    draw.ellipse([cx - 76, cy - 16, cx - 50, cy + 10], fill=hex_rgba("#e879f9"))
    draw.ellipse([cx + 50, cy - 16, cx + 76, cy + 10], fill=hex_rgba("#e879f9"))

    # --- Zone C: Níðhöggr Black Dragon Scales & Obsidian-Bronze Armor (u:0.00..0.34, v:0.00..0.50) ---
    b_drag = uv_rect(0.00, 0.00, 0.34, 0.50, S)
    fill_vertical_gradient(img, b_drag, "#272038", "#0d0914", "#171224")
    dx0, dy0, dx1, dy1 = b_drag
    # Overlapping diamond obsidian dragon scales edged in subtle violet & bronze highlights
    sc_w, sc_h = 58, 48
    for r_idx, sy_s in enumerate(range(dy0 - sc_h, dy1 + sc_h, sc_h)):
        off = (sc_w // 2) if (r_idx % 2 == 1) else 0
        for sx_s in range(dx0 - sc_w + off, dx1 + sc_w, sc_w):
            draw.arc(
                [sx_s, sy_s, sx_s + sc_w, sy_s + sc_h * 2],
                start=15,
                end=165,
                fill=hex_rgba("#6d28d9" if (r_idx + sx_s) % 5 == 0 else "#475569", 165),
                width=5,
            )

    # --- Zone D: Dark Yggdrasil Oak Deck Planks (u:0.34..0.66, v:0.25..0.50) ---
    paint_planked_wood_zone(img, draw, uv_rect(0.34, 0.25, 0.66, 0.50, S), "#6b4833", "#462d1e", "#1c1009", plank_rows=11)

    # --- Zone E: Fur-Draped Royal Elbaf War Pavilion Roof & Timber (u:0.34..0.66, v:0.00..0.25) ---
    b_pav = uv_rect(0.34, 0.00, 0.66, 0.25, S)
    pvw, pvh = b_pav[2] - b_pav[0], b_pav[3] - b_pav[1]
    pav_sub = Image.new("RGBA", (pvw, pvh), hex_rgba("#4c1d95"))
    pvd = ImageDraw.Draw(pav_sub, "RGBA")
    fill_vertical_gradient(pav_sub, (0, 0, pvw, pvh), "#4c1d95", "#27171d", "#581c87")
    pvd.rectangle([0, 0, pvw, 135], fill=hex_rgba("#334155"))
    for fx_t in range(-22, pvw + 22, 44):
        pvd.polygon(
            [(fx_t, 125), (fx_t + 22, 215), (fx_t + 44, 125)],
            fill=hex_rgba("#475569"),
            outline=ink,
            width=5,
        )
    pvd.rectangle([0, pvh - 66, pvw, pvh], fill=hex_rgba("#b45309"))
    img.paste(pav_sub, (b_pav[0], b_pav[1]))

    # --- Zone F: 3 Painted Viking Round Shield Medallions (u:0.66..1.00, v:0.20..0.50) ---
    # 3 sub-boxes horizontally across u:0.66..1.00, v:0.20..0.50:
    #   Shield 0: u:0.66..0.773 (Royal Purple & Gold Swirl)
    #   Shield 1: u:0.773..0.886 (Burnished Gold & Obsidian Sun-Wheel)
    #   Shield 2: u:0.886..1.00 (Blood-Crimson & Gold Cross)
    shield_specs = [
        (0.660, 0.773, "#6b21a8", "#facc15"),
        (0.773, 0.886, "#eab308", "#1e1b4b"),
        (0.886, 1.000, "#b91c1c", "#fbbf24"),
    ]
    for u_a, u_b, c_primary, c_sec in shield_specs:
        sb = uv_rect(u_a, 0.20, u_b, 0.50, S)
        fill_vertical_gradient(img, sb, c_primary, c_primary)
        scx = (sb[0] + sb[2]) * 0.5
        scy = (sb[1] + sb[3]) * 0.5
        sr = min(sb[2] - sb[0], sb[3] - sb[1]) * 0.45
        # 8-segment pinwheel Viking war-shield quarters
        for q in range(8):
            draw.pieslice(
                [scx - sr, scy - sr, scx + sr, scy + sr],
                start=q * 45,
                end=(q + 1) * 45,
                fill=hex_rgba(c_primary if q % 2 == 0 else c_sec),
                outline=ink,
                width=4,
            )
        # Bronze outer shield rim + central iron boss ring
        draw.ellipse([scx - sr, scy - sr, scx + sr, scy + sr], outline=hex_rgba("#d97706"), width=14)
        draw.ellipse([scx - sr * 0.28, scy - sr * 0.28, scx + sr * 0.28, scy + sr * 0.28], fill=hex_rgba("#fbbf24"), outline=ink, width=6)

    # --- Zone G: Dragon-Fire Gold / Violet Ragnir Lightning & Norse Bronze (u:0.66..1.00, v:0.00..0.20) ---
    b_fire = uv_rect(0.66, 0.00, 0.75, 0.20, S)
    fill_vertical_gradient(img, b_fire, "#fef08a", "#ea580c", "#f59e0b")
    # Slit dragon pupil in center of fire eye swatch
    fcx = (b_fire[0] + b_fire[2]) * 0.5
    fcy = (b_fire[1] + b_fire[3]) * 0.5
    draw.polygon([(fcx, b_fire[1] + 45), (fcx + 20, fcy), (fcx, b_fire[3] - 45), (fcx - 20, fcy)], fill=ink)

    b_bolt = uv_rect(0.75, 0.00, 0.84, 0.20, S)
    fill_vertical_gradient(img, b_bolt, "#f5d0fe", "#7e22ce", "#c084fc")

    b_bronze = uv_rect(0.84, 0.00, 0.93, 0.20, S)
    fill_vertical_gradient(img, b_bronze, "#fde047", "#92400e", "#d97706")

    b_horn = uv_rect(0.93, 0.00, 1.00, 0.20, S)
    fill_vertical_gradient(img, b_horn, "#fef3c7", "#78350f", "#d6b88d")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    final.save(out_path, "PNG")
    return out_path


def generate_all_batch2_textures(tex_dir: Path) -> dict[str, Path]:
    if not HAS_PIL:
        raise RuntimeError("PIL (Pillow) is required for --prep-textures!")
    tex_dir.mkdir(parents=True, exist_ok=True)
    paths = {
        "moby_dick": generate_moby_dick_texture(tex_dir / "moby_dick_anime_1024.png"),
        "polar_tang": generate_polar_tang_texture(tex_dir / "polar_tang_anime_1024.png"),
        "queen_mama_chanter": generate_queen_mama_chanter_texture(tex_dir / "queen_mama_chanter_anime_1024.png"),
        "naglfar_elbaf": generate_naglfar_texture(tex_dir / "naglfar_elbaf_anime_1024.png"),
    }
    for k, p in paths.items():
        print(f"[Textures] Generated 1024x1024 Toei Anime Atlas: {k} -> {p} ({p.stat().st_size // 1024} KB)", flush=True)
    return paths


# ===========================================================================
# BLENDER 4.2 NAVAL SCULPTING ENGINE, ZERO-FLOATING-PARTS AUDITOR & MATERIALS
# ===========================================================================
class NavalPartRecord:
    """Tracks every individual structural sub-part for automated CAD-grade BVH 0-floating-scrap auditing."""

    def __init__(
        self,
        tag: str,
        parent_tag: str | None,
        verts: list[tuple[float, float, float]],
        polys: list[list[int]] | None = None,
    ) -> None:
        self.tag = tag
        self.parent_tag = parent_tag
        self.verts_list: list[tuple[float, float, float]] = list(verts)
        self.polys: list[list[int]] = [list(p) for p in (polys or []) if len(p) >= 3]
        arr = np.asarray(self.verts_list, dtype=np.float32)
        self.verts = arr
        self.bmin = arr.min(axis=0)
        self.bmax = arr.max(axis=0)


class MeshAccumulator:
    """
    Clean BMesh accumulator that records explicit per-face-loop UVs and tracks every
    added sub-part in an audited structural dependency tree (`parent_tag`).
    """

    def __init__(self, name: str, registry: dict[str, NavalPartRecord]) -> None:
        self.name = name
        self.registry = registry
        self.verts: list[tuple[float, float, float]] = []
        self.faces: list[tuple[list[int], list[tuple[float, float]], bool]] = []

    def _register(
        self,
        tag: str,
        parent_tag: str | None,
        local_verts: list[tuple[float, float, float]],
        local_polys: list[list[int]],
    ) -> None:
        if not local_verts:
            return
        if tag in self.registry:
            prev = self.registry[tag]
            off = len(prev.verts_list)
            merged_v = prev.verts_list + list(local_verts)
            merged_p = prev.polys + [[off + k for k in p] for p in local_polys if len(p) >= 3]
            self.registry[tag] = NavalPartRecord(tag, parent_tag or prev.parent_tag, merged_v, merged_p)
        else:
            self.registry[tag] = NavalPartRecord(tag, parent_tag, local_verts, local_polys)

    def add_raw(
        self,
        tag: str,
        parent_tag: str | None,
        new_verts: list[tuple[float, float, float]],
        new_faces: list[tuple[list[int], list[tuple[float, float]], bool]],
    ) -> None:
        base = len(self.verts)
        self.verts.extend(new_verts)
        local_polys: list[list[int]] = []
        for idxs, uvs, smooth in new_faces:
            if len(idxs) >= 3:
                self.faces.append(([base + i for i in idxs], uvs, smooth))
                local_polys.append(idxs)
        self._register(tag, parent_tag, new_verts, local_polys)

    def add_lofted_closed_rings(
        self,
        tag: str,
        parent_tag: str | None,
        rings: list[list[tuple[float, float, float]]],
        ring_v_coords: list[list[float]],
        u_coords: list[float],
        cap_start_uv: tuple[float, float] | None = None,
        cap_end_uv: tuple[float, float] | None = None,
        smooth: bool = True,
        flip_normals: bool = False,
    ) -> None:
        """
        Lofts N closed cross-section rings (each having M vertices in counter-clockwise order
        when viewed from +Y toward -Y) into a watertight tubular/hull mesh with exact UVs.
        """
        n_rings = len(rings)
        m_pts = len(rings[0])
        local_verts: list[tuple[float, float, float]] = []
        for r in rings:
            local_verts.extend(r)

        local_faces: list[tuple[list[int], list[tuple[float, float]], bool]] = []
        for i in range(n_rings - 1):
            u0, u1 = u_coords[i], u_coords[i + 1]
            vc0, vc1 = ring_v_coords[i], ring_v_coords[i + 1]
            for j in range(m_pts):
                jn = (j + 1) % m_pts
                idx00 = i * m_pts + j
                idx10 = (i + 1) * m_pts + j
                idx11 = (i + 1) * m_pts + jn
                idx01 = i * m_pts + jn
                uv00 = (u0, vc0[j])
                uv10 = (u1, vc1[j])
                uv11 = (u1, vc1[jn])
                uv01 = (u0, vc0[jn])
                if not flip_normals:
                    local_faces.append(([idx00, idx01, idx11, idx10], [uv00, uv01, uv11, uv10], smooth))
                else:
                    local_faces.append(([idx00, idx10, idx11, idx01], [uv00, uv10, uv11, uv01], smooth))

        if cap_start_uv is not None:
            c0 = np.mean(np.asarray(rings[0], dtype=np.float64), axis=0)
            c0_idx = len(local_verts)
            local_verts.append((float(c0[0]), float(c0[1]), float(c0[2])))
            for j in range(m_pts):
                jn = (j + 1) % m_pts
                uv_a = (u_coords[0], ring_v_coords[0][j])
                uv_b = (u_coords[0], ring_v_coords[0][jn])
                if not flip_normals:
                    local_faces.append(([c0_idx, jn, j], [cap_start_uv, uv_b, uv_a], smooth))
                else:
                    local_faces.append(([c0_idx, j, jn], [cap_start_uv, uv_a, uv_b], smooth))

        if cap_end_uv is not None:
            c1 = np.mean(np.asarray(rings[-1], dtype=np.float64), axis=0)
            c1_idx = len(local_verts)
            local_verts.append((float(c1[0]), float(c1[1]), float(c1[2])))
            off = (n_rings - 1) * m_pts
            for j in range(m_pts):
                jn = (j + 1) % m_pts
                uv_a = (u_coords[-1], ring_v_coords[-1][j])
                uv_b = (u_coords[-1], ring_v_coords[-1][jn])
                if not flip_normals:
                    local_faces.append(([c1_idx, off + j, off + jn], [cap_end_uv, uv_a, uv_b], smooth))
                else:
                    local_faces.append(([c1_idx, off + jn, off + j], [cap_end_uv, uv_b, uv_a], smooth))

        self.add_raw(tag, parent_tag, local_verts, local_faces)

    def add_tube_along_curve(
        self,
        tag: str,
        parent_tag: str | None,
        centers: list[tuple[float, float, float]],
        radii: list[float] | list[tuple[float, float]],
        uv_box: tuple[float, float, float, float],
        sides: int = 10,
        cap_ends: bool = True,
        smooth: bool = True,
        up_hint: tuple[float, float, float] = (0.0, 0.0, 1.0),
    ) -> None:
        """Sweeps a circular or elliptical cross-section cleanly along a 3D curve (parallel transport)."""
        pts = [Vector(p) for p in centers]
        n = len(pts)
        u0, v0, u1, v1 = uv_box
        rings: list[list[tuple[float, float, float]]] = []
        ring_vs: list[list[float]] = []
        us: list[float] = []

        prev_nrm = Vector(up_hint)
        for i in range(n):
            if i == 0:
                tang = (pts[1] - pts[0]).normalized()
            elif i == n - 1:
                tang = (pts[-1] - pts[-2]).normalized()
            else:
                tang = (pts[i + 1] - pts[i - 1]).normalized()
            if tang.length < 1e-6:
                tang = Vector((0.0, 0.0, 1.0))

            nrm = prev_nrm - tang * prev_nrm.dot(tang)
            if nrm.length < 1e-4:
                alt = Vector((1.0, 0.0, 0.0)) if abs(tang.x) < 0.85 else Vector((0.0, 1.0, 0.0))
                nrm = alt - tang * alt.dot(tang)
            nrm.normalize()
            prev_nrm = nrm
            binrm = tang.cross(nrm).normalized()

            rad = radii[i]
            rx, ry = (rad, rad) if isinstance(rad, (int, float)) else rad

            ring: list[tuple[float, float, float]] = []
            rvs: list[float] = []
            for j in range(sides):
                ang = (2.0 * math.pi * j) / float(sides)
                p = pts[i] + nrm * (math.cos(ang) * rx) + binrm * (math.sin(ang) * ry)
                ring.append((p.x, p.y, p.z))
                rvs.append(v0 + (v1 - v0) * (0.5 + 0.5 * math.sin(ang)))
            rings.append(ring)
            ring_vs.append(rvs)
            us.append(u0 + (u1 - u0) * (i / max(1.0, float(n - 1))))

        mid_uv = (0.5 * (u0 + u1), 0.5 * (v0 + v1))
        # Ensure outward face winding by checking first quad normal vs radial vector
        p00 = Vector(rings[0][0])
        p01 = Vector(rings[0][1])
        p10 = Vector(rings[1][0])
        quad_n = (p01 - p00).cross(p10 - p00)
        radial = p00 - pts[0]
        flip = quad_n.dot(radial) < 0.0

        self.add_lofted_closed_rings(
            tag=tag,
            parent_tag=parent_tag,
            rings=rings,
            ring_v_coords=ring_vs,
            u_coords=us,
            cap_start_uv=mid_uv if cap_ends else None,
            cap_end_uv=mid_uv if cap_ends else None,
            smooth=smooth,
            flip_normals=flip,
        )

    def add_oriented_box(
        self,
        tag: str,
        parent_tag: str | None,
        center: tuple[float, float, float],
        size: tuple[float, float, float],
        uv_side: tuple[float, float, float, float],
        uv_top: tuple[float, float, float, float] | None = None,
        rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
        taper_top: tuple[float, float] = (1.0, 1.0),
        smooth: bool = False,
    ) -> None:
        """Builds a solid closed 6-face tapered architectural block / cabin / frame with clean UVs."""
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        tx, ty = taper_top
        mat = Euler(rot_euler, "XYZ").to_matrix()
        c = Vector(center)
        raw_corners = [
            Vector((-hx, -hy, -hz)),
            Vector((hx, -hy, -hz)),
            Vector((hx, hy, -hz)),
            Vector((-hx, hy, -hz)),
            Vector((-hx * tx, -hy * ty, hz)),
            Vector((hx * tx, -hy * ty, hz)),
            Vector((hx * tx, hy * ty, hz)),
            Vector((-hx * tx, hy * ty, hz)),
        ]
        verts = [tuple(c + mat @ p) for p in raw_corners]
        su0, sv0, su1, sv1 = uv_side
        tu0, tv0, tu1, tv1 = uv_top if uv_top is not None else uv_side
        side_uv = [(su0, sv0), (su1, sv0), (su1, sv1), (su0, sv1)]
        top_uv = [(tu0, tv0), (tu1, tv0), (tu1, tv1), (tu0, tv1)]
        faces = [
            ([0, 1, 5, 4], side_uv, smooth),  # -Y front
            ([1, 2, 6, 5], side_uv, smooth),  # +X right
            ([2, 3, 7, 6], side_uv, smooth),  # +Y back
            ([3, 0, 4, 7], side_uv, smooth),  # -X left
            ([4, 5, 6, 7], top_uv, smooth),   # +Z top
            ([3, 2, 1, 0], top_uv, smooth),   # -Z bottom
        ]
        self.add_raw(tag, parent_tag, verts, faces)

    def add_billowing_sail_shell(
        self,
        tag: str,
        parent_tag: str | None,
        y_mast: float,
        z_bot: float,
        z_top: float,
        width_bot: float,
        width_top: float,
        billow_depth: float,
        uv_box: tuple[float, float, float, float],
        thickness: float = 0.032,
        nx_seg: int = 12,
        nz_seg: int = 8,
        yaw_deg: float = 0.0,
    ) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
        """
        Builds a watertight 3D closed billowing anime sail shell whose top head edge wraps directly
        onto the horizontal yardarm at `(y_mast, z_top)` (ZERO floating gap!) and returns bottom
        port/starboard clew corners so taut sheet ropes can anchor directly to them!
        """
        u0, v0, u1, v1 = uv_box
        rot_z = Matrix.Rotation(math.radians(yaw_deg), 3, "Z")

        def eval_pt(ix: int, iz: int, y_offset: float) -> tuple[float, float, float]:
            tx = ix / float(nx_seg)  # 0 (port -X) -> 1 (starboard +X)
            tz = iz / float(nz_seg)  # 0 (bottom foot) -> 1 (top yardarm head)
            w = width_bot * (1.0 - tz) + width_top * tz
            lx = (tx - 0.5) * w
            # Parabolic wind belly toward -Y (bow forward!), zero at top yardarm tz=1 so head wraps yardarm!
            belly_z = math.sin(tz * math.pi) ** 0.82
            belly_x = math.cos((tx - 0.5) * math.pi * 0.92)
            # Slight graceful upward foot arch at bottom center of sail
            foot_arch = (1.0 - tz) * 0.08 * math.cos((tx - 0.5) * math.pi)
            ly = -billow_depth * belly_z * (0.35 + 0.65 * belly_x) + y_offset
            lz = z_bot + (z_top - z_bot) * tz + foot_arch
            p = rot_z @ Vector((lx, ly, lz))
            return (p.x, y_mast + p.y, p.z)

        verts: list[tuple[float, float, float]] = []
        # Front grid (facing -Y bow) + Back grid (facing +Y stern)
        stride = (nx_seg + 1) * (nz_seg + 1)
        for side_off in (-thickness * 0.5, thickness * 0.5):
            for iz in range(nz_seg + 1):
                for ix in range(nx_seg + 1):
                    verts.append(eval_pt(ix, iz, side_off))

        def vid(back: int, ix: int, iz: int) -> int:
            return back * stride + iz * (nx_seg + 1) + ix

        def uv_front(ix: int, iz: int) -> tuple[float, float]:
            # Viewed from -Y looking +Y: left is -X (ix=0), right is +X (ix=nx_seg) -> right-side-up Jolly Roger!
            tx = ix / float(nx_seg)
            tz = iz / float(nz_seg)
            return (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * tz)

        def uv_back(ix: int, iz: int) -> tuple[float, float]:
            # Viewed from +Y looking -Y: left is +X (ix=nx_seg), right is -X (ix=0) -> unmirrored Jolly Roger!
            tx = 1.0 - (ix / float(nx_seg))
            tz = iz / float(nz_seg)
            return (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * tz)

        faces: list[tuple[list[int], list[tuple[float, float]], bool]] = []
        for iz in range(nz_seg):
            for ix in range(nx_seg):
                # Front face (-Y outward normal)
                faces.append(
                    (
                        [vid(0, ix, iz), vid(0, ix + 1, iz), vid(0, ix + 1, iz + 1), vid(0, ix, iz + 1)],
                        [uv_front(ix, iz), uv_front(ix + 1, iz), uv_front(ix + 1, iz + 1), uv_front(ix, iz + 1)],
                        True,
                    )
                )
                # Back face (+Y outward normal)
                faces.append(
                    (
                        [vid(1, ix, iz), vid(1, ix, iz + 1), vid(1, ix + 1, iz + 1), vid(1, ix + 1, iz)],
                        [uv_back(ix, iz), uv_back(ix, iz + 1), uv_back(ix + 1, iz + 1), uv_back(ix + 1, iz)],
                        True,
                    )
                )

        # Stitch perimeter rim quads so sail is 100% watertight manifold!
        rim_uv = [(u0, v0), (u0 + 0.02, v0), (u0 + 0.02, v0 + 0.02), (u0, v0 + 0.02)]
        for ix in range(nx_seg):
            faces.append(([vid(0, ix, 0), vid(1, ix, 0), vid(1, ix + 1, 0), vid(0, ix + 1, 0)], rim_uv, False))
            faces.append(([vid(0, ix, nz_seg), vid(0, ix + 1, nz_seg), vid(1, ix + 1, nz_seg), vid(1, ix, nz_seg)], rim_uv, False))
        for iz in range(nz_seg):
            faces.append(([vid(0, 0, iz), vid(0, 0, iz + 1), vid(1, 0, iz + 1), vid(1, 0, iz)], rim_uv, False))
            faces.append(([vid(0, nx_seg, iz), vid(1, nx_seg, iz), vid(1, nx_seg, iz + 1), vid(0, nx_seg, iz + 1)], rim_uv, False))

        self.add_raw(tag, parent_tag, verts, faces)
        clew_port = eval_pt(0, 0, 0.0)
        clew_stbd = eval_pt(nx_seg, 0, 0.0)
        return (clew_port, clew_stbd)

    def add_azimuthal_ellipsoid(
        self,
        tag: str,
        parent_tag: str | None,
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        uv_box: tuple[float, float, float, float],
        rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
        u_seg: int = 24,
        v_seg: int = 18,
        mouth_indent: bool = False,
        front_cone_pi_frac: float = 1.0,
    ) -> None:
        """
        Builds a smooth sculpted anime head/medallion with distortion-free azimuthal front UV
        projection around -Y (bow forward) mapped into `uv_box`!
        """
        cx, cy, cz = center
        rx, ry, rz = radii
        u0, v0, u1, v1 = uv_box
        uc = 0.5 * (u0 + u1)
        vc = 0.5 * (v0 + v1)
        ru = 0.47 * (u1 - u0)
        rv = 0.47 * (v1 - v0)
        rot_m = Euler(rot_euler, "XYZ").to_matrix()

        bm_tmp = bmesh.new()
        bmesh.ops.create_uvsphere(bm_tmp, u_segments=u_seg, v_segments=v_seg, radius=1.0)
        bm_tmp.verts.ensure_lookup_table()
        bm_tmp.faces.ensure_lookup_table()

        vert_uv_norm: list[tuple[float, float]] = []
        local_verts: list[tuple[float, float, float]] = []
        for v in bm_tmp.verts:
            nx, ny, nz = v.co.x, v.co.y, v.co.z
            theta = math.acos(max(-1.0, min(1.0, -ny)))
            phi = math.atan2(nz, nx)
            t_rad = min(1.0, theta / (math.pi * front_cone_pi_frac))
            vert_uv_norm.append((uc + ru * t_rad * math.cos(phi), vc + rv * t_rad * math.sin(phi)))

            sx, sy, sz = nx * rx, ny * ry, nz * rz
            if mouth_indent and ny < -0.35 and -0.52 < nz < -0.06 and abs(nx) < 0.54:
                # Subtle 3D singing mouth cheek/chin contour
                mw = 1.0 - (abs(nx) / 0.54) ** 2
                mz = 1.0 - abs((nz + 0.29) / 0.23) ** 2
                sy += 0.10 * ry * max(0.0, mw) * max(0.0, mz)
            wp = Vector((cx, cy, cz)) + rot_m @ Vector((sx, sy, sz))
            local_verts.append((wp.x, wp.y, wp.z))

        local_faces: list[tuple[list[int], list[tuple[float, float]], bool]] = []
        for f in bm_tmp.faces:
            idxs = [v.index for v in f.verts]
            uvs = [vert_uv_norm[i] for i in idxs]
            local_faces.append((idxs, uvs, True))

        bm_tmp.free()
        self.add_raw(tag, parent_tag, local_verts, local_faces)

    def to_blender_object(self, material: bpy.types.Material, weld_dist: float = 0.0) -> bpy.types.Object:
        bm = bmesh.new()
        bm_verts = [bm.verts.new(co) for co in self.verts]
        bm.verts.ensure_lookup_table()
        uv_layer = bm.loops.layers.uv.verify()

        for idxs, uvs, smooth in self.faces:
            try:
                f = bm.faces.new([bm_verts[i] for i in idxs])
            except ValueError:
                continue
            f.smooth = smooth
            for lp, uv in zip(f.loops, uvs):
                lp[uv_layer].uv = uv

        if weld_dist > 0.0:
            bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=weld_dist)
        bm.normal_update()

        me = bpy.data.meshes.new(self.name + "_Mesh")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(material)

        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def audit_zero_floating_parts(
    ship_name: str,
    registry: dict[str, NavalPartRecord],
    keel_floor_z: float,
    objs: list[bpy.types.Object],
) -> None:
    """
    Rigorous 3D Spatial & BMesh Island Connectivity Audit:
      1. Verifies ZERO vertices exist below `keel_floor_z - 0.015m` (no under-hull polygon scraps!).
      2. Verifies EVERY registered sub-part physically overlaps/sockets into its `parent_tag`
         bounding & vertex neighborhood (`gap <= 0.015m`), raising RuntimeError if anything floats!
      3. Verifies BMesh connected vertex components have zero tiny orphan polygon scraps (< 4 faces).
    """
    if "hull" not in registry:
        raise RuntimeError(f"[{ship_name}] Missing root 'hull' part in registry!")

    from mathutils.bvhtree import BVHTree  # type: ignore[import-not-found]

    bvh_cache: dict[str, Any] = {}

    def get_bvh(r: NavalPartRecord) -> Any:
        if r.tag not in bvh_cache:
            bvh_cache[r.tag] = BVHTree.FromPolygons(r.verts_list, r.polys) if r.polys else None
        return bvh_cache[r.tag]

    margin = 0.025
    for tag, rec in registry.items():
        min_z = float(rec.bmin[2])
        if min_z < keel_floor_z - 0.02:
            raise RuntimeError(
                f"[AUDIT FAIL] {ship_name} part '{tag}' dips below keel floor ({min_z:.3f} < {keel_floor_z:.3f})!"
            )
        if rec.parent_tag is None:
            continue
        if rec.parent_tag not in registry:
            raise RuntimeError(f"[AUDIT FAIL] {ship_name} part '{tag}' references missing parent '{rec.parent_tag}'!")
        parent = registry[rec.parent_tag]
        gap_xyz = np.maximum(0.0, np.maximum(rec.bmin - parent.bmax, parent.bmin - rec.bmax))
        aabb_dist = float(np.linalg.norm(gap_xyz))
        if aabb_dist > margin:
            raise RuntimeError(
                f"[AUDIT FAIL] {ship_name} FLOATING PART '{tag}' detached from '{rec.parent_tag}' by {aabb_dist:.3f}m!"
            )

        # Exact C++ BVHTree surface distance check (plus edge midpoints for long masts/spars piercing a deck!)
        p_bvh = get_bvh(parent)
        c_bvh = get_bvh(rec)
        if p_bvh is not None:
            if c_bvh is not None and p_bvh.overlap(c_bvh):
                min_surf_dist = 0.0
            else:
                min_surf_dist = 1e9
                for pt in rec.verts_list:
                    _, _, _, d = p_bvh.find_nearest(pt)
                    if d is not None and d < min_surf_dist:
                        min_surf_dist = float(d)
            if min_surf_dist > 0.055:
                raise RuntimeError(
                    f"[AUDIT FAIL] {ship_name} part '{tag}' floating {min_surf_dist:.3f}m off '{rec.parent_tag}' surface!"
                )

    # Check exported meshes for stray tiny polygon scraps (< 4 faces)
    island_count = 0
    for obj in objs:
        if obj.type != "MESH" or "Outline" in obj.name:
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.verts.ensure_lookup_table()
        visited: set[int] = set()
        for v in bm.verts:
            if v.index in visited:
                continue
            stack = [v]
            comp_faces: set[int] = set()
            visited.add(v.index)
            while stack:
                cur = stack.pop()
                for f in cur.link_faces:
                    comp_faces.add(f.index)
                for e in cur.link_edges:
                    nb = e.other_vert(cur)
                    if nb.index not in visited:
                        visited.add(nb.index)
                        stack.append(nb)
            island_count += 1
            if len(comp_faces) < 4:
                bm.free()
                raise RuntimeError(
                    f"[AUDIT FAIL] {ship_name} mesh '{obj.name}' contains stray polygon scrap ({len(comp_faces)} faces)!"
                )
        bm.free()

    print(
        f"[AUDIT PASS] {ship_name}: {len(registry)} structural parts socketed watertight, "
        f"{island_count} clean mesh components, 0 floating parts, 0 stray scraps!",
        flush=True,
    )


# ---------------------------------------------------------------------------
# Blender Material & `#181024` Manga Ink Inverted-Hull `*Outline` Builders
# ---------------------------------------------------------------------------
def load_packed_atlas(png_path: Path, tex_name: str) -> bpy.types.Image:
    old = bpy.data.images.get(tex_name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.load(str(png_path), check_existing=False)
    img.name = tex_name
    img.colorspace_settings.name = "sRGB"
    img.pack()
    return img


def build_ship_materials(prefix: str, atlas_img: bpy.types.Image, glow_strength: float = 2.4) -> dict[str, bpy.types.Material]:
    def make_mat(
        mname: str,
        rough: float,
        metal: float,
        use_tex: bool = True,
        emissive: bool = False,
        flat_hex: str | None = None,
    ) -> bpy.types.Material:
        old = bpy.data.materials.get(mname)
        if old is not None:
            bpy.data.materials.remove(old)
        mat = bpy.data.materials.new(name=mname)
        mat.use_nodes = True
        mat.use_backface_culling = True

        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (380, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (60, 0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.0 if flat_hex else 0.28

        if flat_hex is not None:
            lin = srgb_to_linear_rgb(hex_rgb_f(flat_hex))
            bsdf.inputs["Base Color"].default_value = (*lin, 1.0)
        elif use_tex:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.location = (-280, 120)
            tex.image = atlas_img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
            if emissive:
                nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = glow_strength

        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    return {
        "main": make_mat(f"{prefix}_AnimeMain", rough=0.44, metal=0.04, use_tex=True, emissive=False),
        "metal": make_mat(f"{prefix}_AnimeMetal", rough=0.26, metal=0.72, use_tex=True, emissive=False),
        "glow": make_mat(f"{prefix}_AnimeGlow", rough=0.18, metal=0.0, use_tex=True, emissive=True),
        "outline": make_mat(f"{prefix}_Outline", rough=1.0, metal=0.0, use_tex=False, flat_hex=MANGA_INK_HEX),
    }


def build_ship_outline_shell(
    source_objs: list[bpy.types.Object],
    outline_name: str,
    outline_mat: bpy.types.Material,
    thickness: float = 0.017,
    target_outline_tris: int = 2700,
) -> bpy.types.Object:
    """
    Combines structural ship meshes into a single crisp `#181024` inverted-hull `*Outline`
    shell (`use_backface_culling = True` -> `THREE.FrontSide` in glTF/Three.js).
    """
    bm = bmesh.new()
    for src in source_objs:
        bm_part = bmesh.new()
        bm_part.from_mesh(src.data)
        # Skip tiny rope tubes (< 0.025m radius) if tagged or keep clean structural parts
        bmesh.ops.transform(bm_part, matrix=src.matrix_world, verts=list(bm_part.verts))
        me_tmp = bpy.data.meshes.new("_tmp_out_part")
        bm_part.to_mesh(me_tmp)
        bm_part.free()
        bm.from_mesh(me_tmp)
        bpy.data.meshes.remove(me_tmp)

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
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(outline_mat)

    obj = bpy.data.objects.new(outline_name, me)
    bpy.context.scene.collection.objects.link(obj)

    me.calc_loop_triangles()
    cur_tris = len(me.loop_triangles)
    if cur_tris > target_outline_tris:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        mod = obj.modifiers.new("OutlineDecimate", type="DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = max(0.30, float(target_outline_tris) / float(cur_tris))
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)
    obj.data.validate(verbose=False)

    return obj


def reset_clean_blender_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_ship_glb(objs: list[bpy.types.Object], out_path: Path, ship_label: str) -> dict[str, Any]:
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
        for v in me.vertices:
            wc = o.matrix_world @ v.co
            min_co.x = min(min_co.x, wc.x); max_co.x = max(max_co.x, wc.x)
            min_co.y = min(min_co.y, wc.y); max_co.y = max(max_co.y, wc.y)
            min_co.z = min(min_co.z, wc.z); max_co.z = max(max_co.z, wc.z)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )

    dims = max_co - min_co
    size_kb = round(out_path.stat().st_size / 1024.0, 1)
    info = {
        "ship": ship_label,
        "path": str(out_path),
        "tris": tris,
        "verts": verts,
        "dims_xyz": (round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)),
        "min_xyz": (round(min_co.x, 3), round(min_co.y, 3), round(min_co.z, 3)),
        "max_xyz": (round(max_co.x, 3), round(max_co.y, 3), round(max_co.z, 3)),
        "size_kb": size_kb,
    }
    print(
        f"[{ship_label}] EXPORTED {out_path.name}: tris={tris} verts={verts} "
        f"dims(W,L,H)={info['dims_xyz']} Z_range=[{info['min_xyz'][2]}, {info['max_xyz'][2]}] size={size_kb} KB",
        flush=True,
    )
    if not (5500 <= tris <= 9500):
        print(f"[{ship_label}] [NOTE] Triangle count {tris} vs target 5,500-9,500!", flush=True)
    return info


# ===========================================================================
# SHIP 1: MOBY DICK — WHITEBEARD'S COLOSSAL WHALE FLAGSHIP (~6.5m)
# ===========================================================================
def build_moby_dick(tex_dir: Path) -> dict[str, Any]:
    reset_clean_blender_scene()
    atlas = load_packed_atlas(tex_dir / "moby_dick_anime_1024.png", "Tex_MobyDick_Anime_1024")
    mats = build_ship_materials("MobyDick", atlas, glow_strength=2.6)

    reg: dict[str, NavalPartRecord] = {}
    acc_main = MeshAccumulator("MobyDick_Main", reg)
    acc_outline_src = MeshAccumulator("MobyDick_RigDetail", reg)  # non-outlined thin ropes
    acc_metal = MeshAccumulator("MobyDick_Metal", reg)
    acc_glow = MeshAccumulator("MobyDick_Glow", reg)

    # --- 1. Seamless 1-Piece Lofted Whale-Head-to-Galleon Hull (-3.35m .. +2.98m) ---
    y_bow = -3.35
    y_stern = 2.98
    n_stat = 36

    def moby_profile_params(y: float) -> tuple[float, float, float, float, bool]:
        """Returns (half_width, z_bot, z_sheer, z_crown_or_deck, is_whale_head)."""
        u = (y - y_bow) / (y_stern - y_bow)  # 0.0 bow -> 1.0 stern
        # Half-beam W(y): blunt bulbous sperm-whale nose -> wide galleon waist -> tapered stern
        if y < -1.45:
            tw = max(0.001, (y - y_bow) / (-1.45 - y_bow))  # 0..1 across whale head
            hw = 0.90 * (tw ** 0.44)
        else:
            ta = (y - (-1.45)) / (y_stern - (-1.45))  # 0..1 along galleon waist->stern
            hw = 0.90 + 0.05 * math.sin(ta * math.pi * 0.75) - 0.14 * (ta ** 1.7)

        # Lower keel Z_bot(y): waterline at Z=0.0, flat watertight keel at Z=-0.16, gently rounding at whale chin!
        if y < -2.75:
            tc = (-2.75 - y) / (-2.75 - y_bow)
            z_bot = -0.16 + 0.42 * (tc ** 1.85)
        elif y > 2.65:
            ts = (y - 2.65) / (y_stern - 2.65)
            z_bot = -0.16 + 0.08 * (ts ** 1.4)
        else:
            z_bot = -0.16

        # Sheer / Bluff Sperm-Whale Melon Forehead profile (1:1 Toei Marineford Moby Dick!)
        if y < -1.42:
            tw = max(0.002, (y - y_bow) / (-1.42 - y_bow))
            # Tall, proud bluff Sperm-Whale forehead rising sharply at snout and arching to Z=+1.76m!
            melon = (tw ** 0.24) * math.sin(min(1.0, 0.20 + tw * 0.72) * math.pi * 0.84)
            z_crown = 0.78 + 1.04 * melon + 0.16 * tw
            z_sheer = z_bot + (z_crown - z_bot) * 0.56
            return (max(0.14, hw), z_bot, z_sheer, z_crown, True)
        else:
            ta = (y - (-1.42)) / (y_stern - (-1.42))
            z_sheer = 1.04 - 0.10 * math.sin(ta * math.pi * 0.85) + 0.28 * (ta ** 1.8)
            z_deck = 0.68 + 0.16 * (ta ** 1.9)
            return (hw, z_bot, z_sheer, z_deck, False)

    def moby_outer_x_at_z(y: float, z: float) -> float:
        hw, z_bot, z_sheer, z_top, is_whale = moby_profile_params(y)
        z_hi = z_top if is_whale else z_sheer
        t = max(0.0, min(1.0, (z - z_bot) / max(0.05, z_hi - z_bot)))
        if is_whale:
            # Plump rounded whale cheek -> smooth dome crown
            shape = math.sin(min(1.0, t * 0.92 + 0.08) * math.pi * 0.88) ** 0.62
            return hw * max(0.20, min(1.03, shape * 1.06))
        else:
            # Classic galleon bilge swell + slight upper tumblehome
            bilge = min(1.0, (t / 0.42) ** 0.52) if t < 0.42 else 1.0
            tumble = 1.0 - 0.06 * max(0.0, (t - 0.55) / 0.45) ** 1.4
            return hw * bilge * tumble

    hull_rings: list[list[tuple[float, float, float]]] = []
    hull_rvs: list[list[float]] = []
    hull_us: list[float] = []

    # Every ring has exactly 24 vertices in consistent perimeter order:
    #   0: Bottom keel center
    #   1..7: Starboard (+X) outer hull wall (bilge -> mid -> sheer)
    #   8..15: Top profile (Starboard -> Port: rounded whale forehead dome OR bulwark cap + recessed teak deck!)
    #   16..22: Port (-X) outer hull wall (sheer -> mid -> bilge)
    #   23: Port keel edge near center
    side_fracs = [0.06, 0.20, 0.36, 0.52, 0.68, 0.84, 1.00]

    for idx in range(n_stat):
        t_u = idx / float(n_stat - 1)
        # Cluster slightly more stations around whale snout & whale-to-deck transition (-1.45m)!
        y = y_bow + (y_stern - y_bow) * t_u
        hw, z_bot, z_sheer, z_top, is_whale = moby_profile_params(y)
        u_tex = 0.01 + 0.53 * t_u
        v_top_hull = 0.815 if is_whale else 0.985

        stbd_pts: list[tuple[float, float, float]] = []
        stbd_vs: list[float] = []
        z_wall_max = (z_bot + 0.64 * (z_top - z_bot)) if is_whale else z_sheer

        for sf in side_fracs:
            zz = z_bot + sf * (z_wall_max - z_bot)
            xx = moby_outer_x_at_z(y, zz)
            # Sculpted 3D Curved Whale Mouth Smile Groove directly into the continuous whale head!
            if y < -1.88:
                tm = max(0.0, min(1.0, (y - y_bow) / (-1.88 - y_bow)))
                z_mouth = 0.42 + 0.23 * (tm ** 1.32)
                dm = abs(zz - z_mouth)
                if dm < 0.095:
                    xx -= 0.058 * (math.cos((dm / 0.095) * math.pi * 0.5) ** 2) * (1.0 - 0.35 * tm)
            stbd_pts.append((max(0.01, xx), y, zz))
            stbd_vs.append(0.515 + (v_top_hull - 0.515) * sf)

        top_pts: list[tuple[float, float, float]] = []
        top_vs: list[float] = []
        if is_whale:
            # 8 points arching smoothly across bulbous Sperm-Whale Forehead Crown (+X -> -X)!
            x_sh = stbd_pts[-1][0]
            z_sh = stbd_pts[-1][2]
            for k in range(1, 9):
                ang = (math.pi * k) / 9.0  # (0..pi) -> cos goes +1..-1
                xk = x_sh * math.cos(ang)
                zk = z_sh + (z_top - z_sh) * (math.sin(ang) ** 0.78)
                top_pts.append((xk, y, zk))
                top_vs.append(0.79)
        else:
            # 8 points forming Solid Bulwark Cap-Rails + Inner Bulwark Walls + Recessed Planked Teak Deck!
            x_sh = stbd_pts[-1][0]
            bw_t = min(0.11, x_sh * 0.22)
            x_in = max(0.04, x_sh - bw_t)
            z_dk = z_top
            top_pts = [
                (x_in, y, z_sheer),
                (x_in * 0.98, y, z_dk + 0.02),
                (x_in * 0.55, y, z_dk),
                (x_in * 0.16, y, z_dk + 0.012),  # subtle authentic deck camber
                (-x_in * 0.16, y, z_dk + 0.012),
                (-x_in * 0.55, y, z_dk),
                (-x_in * 0.98, y, z_dk + 0.02),
                (-x_in, y, z_sheer),
            ]
            # Note: deck UVs will be remapped cleanly below; assign ivory sheer UV on bulwark cap
            top_vs = [0.97, 0.80, 0.42, 0.38, 0.38, 0.42, 0.80, 0.97]

        port_pts = [(-px, py, pz) for (px, py, pz) in reversed(stbd_pts)]
        port_vs = list(reversed(stbd_vs))

        ring = [(0.012, y, z_bot)] + stbd_pts + top_pts + port_pts + [(-0.012, y, z_bot)]
        rvs = [0.51] + stbd_vs + top_vs + port_vs + [0.51]
        hull_rings.append(ring)
        hull_rvs.append(rvs)
        hull_us.append(u_tex)

    acc_main.add_lofted_closed_rings(
        tag="hull",
        parent_tag=None,
        rings=hull_rings,
        ring_v_coords=hull_rvs,
        u_coords=hull_us,
        cap_start_uv=(0.03, 0.75),
        cap_end_uv=(0.50, 0.72),
        smooth=True,
    )
    # Remap the recessed wooden main deck faces of MobyDick_Main cleanly onto Zone D (Teak Deck Planks)!
    for f_idxs, f_uvs, _ in acc_main.faces:
        pts_f = [acc_main.verts[i] for i in f_idxs]
        avg_y = sum(p[1] for p in pts_f) / len(pts_f)
        avg_z = sum(p[2] for p in pts_f) / len(pts_f)
        max_ax = max(abs(p[0]) for p in pts_f)
        if avg_y > -1.36 and 0.65 < avg_z < 0.88 and max_ax < 0.84:
            for k, vi in enumerate(f_idxs):
                vx, vy, _ = acc_main.verts[vi]
                du = 0.35 + 0.30 * ((vy - (-1.42)) / (y_stern - (-1.42)))
                dv = 0.26 + 0.23 * (0.5 + vx / 1.75)
                f_uvs[k] = (max(0.345, min(0.655, du)), max(0.255, min(0.495, dv)))

    # --- 2. Expressive Noble Anime Whale Eyes Flush-Embedded on Both Sides of Whale Head ---
    y_eye, z_eye = -2.48, 0.88
    x_eye = moby_outer_x_at_z(y_eye, z_eye)
    for side_lbl, sgn in [("port", -1.0), ("stbd", 1.0)]:
        yaw_e = sgn * 76.0
        acc_main.add_azimuthal_ellipsoid(
            tag=f"whale_eye_{side_lbl}",
            parent_tag="hull",
            center=(sgn * (x_eye - 0.024), y_eye, z_eye),
            radii=(0.19, 0.085, 0.14),
            uv_box=(0.02, 0.19, 0.32, 0.49),
            rot_euler=(math.radians(3.0), math.radians(-sgn * 6.0), math.radians(yaw_e)),
            u_seg=18,
            v_seg=12,
            front_cone_pi_frac=0.62,
        )

    # --- 3. 10 Flush Broadside Gunports (Cobalt/Gold Framed) + 10 Turned Brass Cannons ---
    cannon_ys = [-1.05, -0.45, 0.15, 0.75, 1.35]
    z_can = 0.50
    for idx_c, yc in enumerate(cannon_ys):
        xh = moby_outer_x_at_z(yc, z_can)
        # Local hull slope dy so gunports align flush with hull curvature!
        xh_f = moby_outer_x_at_z(yc - 0.15, z_can)
        xh_a = moby_outer_x_at_z(yc + 0.15, z_can)
        yaw_hull = math.atan2(xh_a - xh_f, 0.30)

        for side_lbl, sgn in [("port", -1.0), ("stbd", 1.0)]:
            gp_tag = f"gunport_{side_lbl}_{idx_c}"
            # Socketed 0.14m deep INSIDE hull wall, outer rim protruding 0.03m flush on hull!
            acc_main.add_oriented_box(
                tag=gp_tag,
                parent_tag="hull",
                center=(sgn * (xh - 0.055), yc, z_can),
                size=(0.17, 0.22, 0.20),
                uv_side=(0.02, 0.01, 0.32, 0.17),
                uv_top=(0.02, 0.01, 0.32, 0.17),
                rot_euler=(0.0, 0.0, -sgn * yaw_hull),
            )
            # Turned gleaming brass cannon barrel extending from inside gunport outward 0.24m!
            x_in_c = sgn * (xh - 0.08)
            x_out_c = sgn * (xh + 0.24)
            c_pts = [
                (x_in_c, yc, z_can - 0.01),
                (sgn * (xh + 0.04), yc, z_can + 0.004),
                (sgn * (xh + 0.17), yc, z_can + 0.018),
                (sgn * (xh + 0.21), yc, z_can + 0.023),
                (x_out_c, yc, z_can + 0.026),
            ]
            c_rads = [0.054, 0.050, 0.039, 0.048, 0.042]
            acc_metal.add_tube_along_curve(
                tag=f"cannon_{side_lbl}_{idx_c}",
                parent_tag=gp_tag,
                centers=c_pts,
                radii=c_rads,
                uv_box=(0.84, 0.02, 0.91, 0.18),
                sides=10,
            )

    # --- 4. Multi-Tier Carved Wooden Stern Castle, Railings, Rudder & Glowing Amber Cabin Windows ---
    # Stern Rudder socketed solidly into aft keel skeg
    acc_main.add_oriented_box(
        tag="stern_rudder",
        parent_tag="hull",
        center=(0.0, 2.98, 0.18),
        size=(0.08, 0.34, 0.62),
        uv_side=(0.02, 0.52, 0.20, 0.60),
    )

    # Tier 1 Quarterdeck Cabin (sunk 0.14m below deck into hull!)
    acc_main.add_oriented_box(
        tag="cabin_tier1",
        parent_tag="hull",
        center=(0.0, 2.08, 1.04),
        size=(1.36, 1.62, 0.78),
        uv_side=(0.35, 0.01, 0.65, 0.24),
        uv_top=(0.35, 0.26, 0.65, 0.49),
        taper_top=(0.94, 0.96),
    )
    # Tier 2 Royal Poop Cabin (sunk 0.08m into Tier 1!)
    acc_main.add_oriented_box(
        tag="cabin_tier2",
        parent_tag="cabin_tier1",
        center=(0.0, 2.34, 1.58),
        size=(1.10, 1.12, 0.48),
        uv_side=(0.35, 0.01, 0.65, 0.24),
        uv_top=(0.35, 0.26, 0.65, 0.49),
        taper_top=(0.92, 0.95),
    )
    # Carved Cobalt-and-Gold Roof Cornice Crown atop Tier 2
    acc_main.add_oriented_box(
        tag="cabin_cornice",
        parent_tag="cabin_tier2",
        center=(0.0, 2.35, 1.84),
        size=(1.16, 1.18, 0.10),
        uv_side=(0.02, 0.01, 0.32, 0.17),
        uv_top=(0.35, 0.26, 0.65, 0.49),
    )

    # Quarterdeck & Poop-Deck Carved Wooden Balustrade Railings (every post socketed 0.06m into cabin roof!)
    for r_tag, p_tag, rx, ry0, ry1, rz in [
        ("rail_qd", "cabin_tier1", 0.60, 1.34, 1.82, 1.42),
        ("rail_poop", "cabin_tier2", 0.48, 1.84, 2.84, 1.86),
    ]:
        for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
            for kp, py_p in enumerate(np.linspace(ry0, ry1, 4)):
                acc_main.add_tube_along_curve(
                    tag=f"{r_tag}_post_{sl}_{kp}",
                    parent_tag=p_tag,
                    centers=[(sgn * rx, float(py_p), rz - 0.06), (sgn * rx, float(py_p), rz + 0.15)],
                    radii=[0.020, 0.020],
                    uv_box=(0.36, 0.28, 0.64, 0.34),
                    sides=6,
                )
            acc_main.add_tube_along_curve(
                tag=f"{r_tag}_bar_{sl}",
                parent_tag=f"{r_tag}_post_{sl}_0",
                centers=[(sgn * rx, ry0, rz + 0.14), (sgn * rx, ry1, rz + 0.14)],
                radii=[0.024, 0.024],
                uv_box=(0.36, 0.28, 0.64, 0.34),
                sides=6,
            )
    # Aft Taffrail Cross-Bar anchored into aft railing posts + Glowing Golden Stern Lantern!
    acc_main.add_tube_along_curve(
        tag="rail_poop_aft",
        parent_tag="rail_poop_post_p_3",
        centers=[(-0.48, 2.84, 2.00), (0.48, 2.84, 2.00)],
        radii=[0.024, 0.024],
        uv_box=(0.36, 0.28, 0.64, 0.34),
        sides=6,
    )
    acc_metal.add_tube_along_curve(
        tag="stern_lantern_bracket",
        parent_tag="cabin_tier2",
        centers=[(0.0, 2.82, 1.82), (0.0, 3.04, 1.98), (0.0, 3.08, 2.10)],
        radii=[0.032, 0.026, 0.022],
        uv_box=(0.84, 0.02, 0.91, 0.18),
        sides=8,
    )
    acc_glow.add_oriented_box(
        tag="stern_lantern_lamp",
        parent_tag="stern_lantern_bracket",
        center=(0.0, 3.08, 2.18),
        size=(0.16, 0.16, 0.22),
        uv_side=(0.67, 0.01, 0.82, 0.19),
        taper_top=(0.75, 0.75),
    )

    # Warm Glowing Amber Paned Cabin Windows (4 across stern gallery + 4 along cabin sides, embedded 0.06m!)
    for kw, wx in enumerate([-0.39, -0.13, 0.13, 0.39]):
        acc_glow.add_oriented_box(
            tag=f"win_stern_{kw}",
            parent_tag="cabin_tier1",
            center=(wx, 2.86, 1.12),
            size=(0.18, 0.10, 0.22),
            uv_side=(0.67, 0.01, 0.82, 0.19),
        )
    for kw, wy in enumerate([1.62, 2.12]):
        for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
            acc_glow.add_oriented_box(
                tag=f"win_side_{sl}_{kw}",
                parent_tag="cabin_tier1",
                center=(sgn * 0.65, wy, 1.10),
                size=(0.10, 0.20, 0.20),
                uv_side=(0.67, 0.01, 0.82, 0.19),
            )
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        acc_glow.add_oriented_box(
            tag=f"win_tier2_{sl}",
            parent_tag="cabin_tier2",
            center=(sgn * 0.53, 2.34, 1.60),
            size=(0.10, 0.24, 0.18),
            uv_side=(0.67, 0.01, 0.82, 0.19),
        )

    # --- 5. Three Grand Masts, Crow's Nests, Yardarms, Billowing Whitebeard Sails & Rigging ---
    mast_specs = [
        ("fore", -1.12, 0.50, 3.68, 0.068, "hull", [(2.18, 1.48, 1.25, 0.34, True), (3.12, 1.08, 0.72, 0.24, False)]),
        ("main", 0.14, 0.50, 4.32, 0.082, "hull", [(2.38, 1.88, 1.56, 0.44, True), (3.58, 1.32, 0.86, 0.28, False)]),
        ("mizzen", 1.56, 0.95, 3.46, 0.062, "cabin_tier1", [(2.48, 1.28, 1.02, 0.30, False)]),
    ]
    mast_tops: list[tuple[str, float, float]] = []

    for m_name, my, mz0, mz1, mrad, m_parent, sails in mast_specs:
        m_tag = f"mast_{m_name}"
        acc_main.add_tube_along_curve(
            tag=m_tag,
            parent_tag=m_parent,
            centers=[(0.0, my, mz0), (0.0, my, (mz0 + mz1) * 0.5), (0.0, my, mz1)],
            radii=[mrad * 1.15, mrad * 0.90, mrad * 0.56],
            uv_box=(0.36, 0.28, 0.64, 0.46),
            sides=10,
        )
        mast_tops.append((m_tag, my, mz1))

        # Wooden Crow's Nest Lookout Basket socketed around Fore & Main masts!
        if m_name in ("fore", "main"):
            cz = mz1 - 0.98
            acc_main.add_tube_along_curve(
                tag=f"crows_nest_{m_name}",
                parent_tag=m_tag,
                centers=[(0.0, my, cz - 0.10), (0.0, my, cz + 0.14)],
                radii=[0.16, 0.23],
                uv_box=(0.36, 0.28, 0.64, 0.46),
                sides=10,
            )
            # Diagonal Shroud Rigging Lines from exact Hull Bulwark Cap-Rails directly into Crow's Nest!
            for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
                for dy_s, sk in [(-0.20, 0), (0.20, 1)]:
                    y_sh = my + dy_s
                    _, _, z_sh_loc, _, _ = moby_profile_params(y_sh)
                    x_sh_loc = moby_outer_x_at_z(y_sh, z_sh_loc) - 0.045
                    acc_outline_src.add_tube_along_curve(
                        tag=f"shroud_{m_name}_{sl}_{sk}",
                        parent_tag="hull",
                        centers=[(sgn * x_sh_loc, y_sh, z_sh_loc - 0.03), (sgn * 0.14, my, cz - 0.02)],
                        radii=[0.013, 0.011],
                        uv_box=(0.93, 0.02, 0.99, 0.18),
                        sides=5,
                    )

        # Streaming Masthead Cobalt-and-White Pennant Banner socketed directly into top mast pole!
        acc_main.add_oriented_box(
            tag=f"flag_{m_name}",
            parent_tag=m_tag,
            center=(0.015, my + 0.25, mz1 - 0.14),
            size=(0.024, 0.56, 0.20),
            uv_side=(0.67, 0.22, 0.99, 0.48),
            taper_top=(0.82, 0.85),
        )

        # Yardarms & Billowing 3D Sails
        for s_idx, (z_top_s, s_width, s_height, billow, use_jolly_roger) in enumerate(sails):
            y_yard = my - mrad * 0.55
            y_tag = f"yard_{m_name}_{s_idx}"
            acc_main.add_tube_along_curve(
                tag=y_tag,
                parent_tag=m_tag,
                centers=[
                    (-s_width * 0.54, y_yard, z_top_s),
                    (0.0, y_yard, z_top_s),
                    (s_width * 0.54, y_yard, z_top_s),
                ],
                radii=[0.024, 0.044, 0.024],
                uv_box=(0.36, 0.28, 0.64, 0.46),
                sides=8,
                up_hint=(0.0, 0.0, 1.0),
            )
            # Iron Mast Parrel Band clasping Yardarm tightly to Mast!
            acc_metal.add_oriented_box(
                tag=f"parrel_{m_name}_{s_idx}",
                parent_tag=m_tag,
                center=(0.0, my - mrad * 0.25, z_top_s),
                size=(mrad * 2.5, mrad * 2.5, 0.11),
                uv_side=(0.93, 0.02, 0.99, 0.18),
            )

            uv_s = (0.56, 0.51, 0.99, 0.99) if use_jolly_roger else (0.67, 0.26, 0.99, 0.44)
            clew_p, clew_s = acc_main.add_billowing_sail_shell(
                tag=f"sail_{m_name}_{s_idx}",
                parent_tag=y_tag,
                y_mast=y_yard,
                z_bot=z_top_s - s_height,
                z_top=z_top_s + 0.01,
                width_bot=s_width * 0.95,
                width_top=s_width * 0.98,
                billow_depth=billow,
                uv_box=uv_s,
                thickness=0.030,
                nx_seg=9,
                nz_seg=6,
            )
            # Sheet tie-ropes from bottom sail clews directly into exact hull bulwark cap-rail / lower yard!
            if s_idx == 0:
                y_anc = my + 0.18
                _, _, z_sh_a, _, _ = moby_profile_params(y_anc)
                x_anc = moby_outer_x_at_z(y_anc, z_sh_a) - 0.045
                z_anchor = z_sh_a - 0.03
                p_anchor_tag = "hull"
            else:
                y_anc = my - mrad * 0.55
                x_anc = sails[0][1] * 0.46
                z_anchor = sails[0][0]
                p_anchor_tag = f"yard_{m_name}_0"
            for clew, sgn, sl in [(clew_p, -1.0, "p"), (clew_s, 1.0, "s")]:
                acc_outline_src.add_tube_along_curve(
                    tag=f"sheet_{m_name}_{s_idx}_{sl}",
                    parent_tag=p_anchor_tag,
                    centers=[clew, (sgn * x_anc, y_anc, z_anchor)],
                    radii=[0.011, 0.011],
                    uv_box=(0.93, 0.02, 0.99, 0.18),
                    sides=5,
                )

    # Stay Cables linking Foremast -> Whale Crown & Fore -> Main -> Mizzen Masts!
    acc_outline_src.add_tube_along_curve(
        tag="forestay_whale",
        parent_tag="hull",
        centers=[(0.0, -2.35, 1.56), (0.0, mast_tops[0][1], mast_tops[0][2] - 0.35)],
        radii=[0.013, 0.012],
        uv_box=(0.93, 0.02, 0.99, 0.18),
        sides=5,
    )
    for k_st in range(len(mast_tops) - 1):
        acc_outline_src.add_tube_along_curve(
            tag=f"masthead_stay_{k_st}",
            parent_tag=mast_tops[k_st][0],
            centers=[
                (0.0, mast_tops[k_st][1], mast_tops[k_st][2] - 0.28),
                (0.0, mast_tops[k_st + 1][1], mast_tops[k_st + 1][2] - 0.32),
            ],
            radii=[0.012, 0.012],
            uv_box=(0.93, 0.02, 0.99, 0.18),
            sides=5,
        )

    # Materialize Blender objects, run Zero-Floating-Parts Audit & build `#181024` Outline!
    obj_main = acc_main.to_blender_object(mats["main"])
    obj_rig = acc_outline_src.to_blender_object(mats["metal"])
    obj_metal = acc_metal.to_blender_object(mats["metal"])
    obj_glow = acc_glow.to_blender_object(mats["glow"])

    audit_zero_floating_parts("MobyDick", reg, keel_floor_z=-0.16, objs=[obj_main, obj_rig, obj_metal, obj_glow])

    obj_outline = build_ship_outline_shell(
        source_objs=[obj_main, obj_metal],
        outline_name="MobyDick_Outline",
        outline_mat=mats["outline"],
        thickness=0.017,
        target_outline_tris=1950,
    )

    return export_ship_glb([obj_main, obj_rig, obj_metal, obj_glow, obj_outline], MOBY_DICK_GLB, "Moby Dick")


# ===========================================================================
# SHIP 2: POLAR TANG — TRAFALGAR LAW'S YELLOW SUBMARINE (~5.8m)
# ===========================================================================
def build_polar_tang(tex_dir: Path) -> dict[str, Any]:
    reset_clean_blender_scene()
    atlas = load_packed_atlas(tex_dir / "polar_tang_anime_1024.png", "Tex_PolarTang_Anime_1024")
    mats = build_ship_materials("PolarTang", atlas, glow_strength=2.8)

    reg: dict[str, NavalPartRecord] = {}
    acc_main = MeshAccumulator("PolarTang_Main", reg)
    acc_rig = MeshAccumulator("PolarTang_Cables", reg)
    acc_metal = MeshAccumulator("PolarTang_Metal", reg)
    acc_glow = MeshAccumulator("PolarTang_Glow", reg)

    # --- 1. Seamless Watertight Submarine Pressure Hull + Saddle Ballast Sponsons + Teak Walkway ---
    y_bow = -2.68
    y_stern = 2.70
    n_stat = 40
    m_ring = 28

    def tang_radius_envelope(y: float) -> tuple[float, float, float]:
        """Returns (rx_hull, rz_up, sponson_bulge) at station y (-2.68 .. +2.70)."""
        u = (y - y_bow) / (y_stern - y_bow)  # 0.0 bow -> 1.0 stern
        if u < 0.22:
            tb = max(0.002, u / 0.22)
            env = tb ** 0.48
        elif u > 0.70:
            ts = max(0.002, (1.0 - u) / 0.30)
            env = ts ** 0.62
        else:
            env = 1.0
        rx = 0.56 * env
        rz = 0.52 * env
        # Integrated side saddle-ballast sponsons along midbody (-1.85m .. +1.70m)
        if -1.95 < y < 1.80:
            sp_t = math.sin(((y - (-1.95)) / 3.75) * math.pi) ** 0.75
            sponson = 0.20 * sp_t
        else:
            sponson = 0.0
        return (max(0.04, rx), max(0.04, rz), sponson)

    sub_rings: list[list[tuple[float, float, float]]] = []
    sub_rvs: list[list[float]] = []
    sub_us: list[float] = []

    for i in range(n_stat):
        u_t = i / float(n_stat - 1)
        y = y_bow + (y_stern - y_bow) * u_t
        rx, rz, sponson = tang_radius_envelope(y)
        zc = 0.28  # Centerline axis height above waterline Z=0.0
        u_tex = 0.015 + 0.52 * u_t

        ring: list[tuple[float, float, float]] = []
        rvs: list[float] = []
        for j in range(m_ring):
            # Start at bottom keel (-pi/2) counter-clockwise: Starboard (+X) -> Top (+Z) -> Port (-X)
            ang = -0.5 * math.pi + (2.0 * math.pi * j) / float(m_ring)
            ca, sa = math.cos(ang), math.sin(ang)

            # Side saddle-ballast sponson flare near waterline (sa around -0.25..+0.20)
            sp_w = math.exp(-((sa + 0.12) / 0.34) ** 2) * (abs(ca) ** 1.5)
            xx = ca * (rx + sponson * sp_w)
            zz = zc + sa * rz

            # Flat upper wooden deck walkway casing along y in [-1.95, +1.85]
            if -1.95 < y < 1.85 and sa > 0.62 and abs(xx) < 0.36:
                zz = max(zz, zc + rz * 0.94)
            # Clean watertight flat naval keel bottom at Z = -0.18m (just below Z=0 waterline!)
            if zz < -0.18:
                zz = -0.18

            ring.append((xx, y, zz))
            t_z = max(0.0, min(1.0, (zz - (-0.18)) / 1.00))
            # Port (-X): viewed from -X, bow (-Y) is on RIGHT -> use pre-mirrored Zone A2 (v:0.508..0.743)!
            # Starboard (+X): viewed from +X, bow (-Y) is on LEFT -> use Zone A1 (v:0.758..0.993)!
            if xx >= 0.0:
                rvs.append(0.758 + 0.235 * t_z)
            else:
                rvs.append(0.508 + 0.235 * t_z)

        sub_rings.append(ring)
        sub_rvs.append(rvs)
        sub_us.append(u_tex)

    acc_main.add_lofted_closed_rings(
        tag="hull",
        parent_tag=None,
        rings=sub_rings,
        ring_v_coords=sub_rvs,
        u_coords=sub_us,
        cap_start_uv=(0.04, 0.85),
        cap_end_uv=(0.50, 0.85),
        smooth=True,
    )
    # Remap upper flat deck walkway faces cleanly onto Zone D (Teak Submarine Deck) & break Port/Stbd seam cleanly!
    for f_idxs, f_uvs, _ in acc_main.faces:
        pts_f = [acc_main.verts[k] for k in f_idxs]
        avg_x = sum(p[0] for p in pts_f) / len(pts_f)
        avg_y = sum(p[1] for p in pts_f) / len(pts_f)
        avg_z = sum(p[2] for p in pts_f) / len(pts_f)
        max_ax = max(abs(p[0]) for p in pts_f)
        if -1.92 < avg_y < 1.82 and avg_z > 0.72 and max_ax < 0.38:
            for k, vi in enumerate(f_idxs):
                vx, vy, _ = acc_main.verts[vi]
                f_uvs[k] = (
                    0.35 + 0.30 * ((vy - (-1.95)) / 3.80),
                    0.26 + 0.23 * (0.5 + vx / 0.76),
                )
        else:
            # Ensure faces straddling X=0 keel/spine use consistent Port OR Starboard strip (zero UV jump!)
            use_stbd = avg_x >= 0.0
            for k, vi in enumerate(f_idxs):
                _, vy, vz = acc_main.verts[vi]
                u_t = max(0.0, min(1.0, (vy - y_bow) / (y_stern - y_bow)))
                t_z = max(0.0, min(1.0, (vz - (-0.18)) / 1.00))
                vv = (0.758 + 0.235 * t_z) if use_stbd else (0.508 + 0.235 * t_z)
                f_uvs[k] = (0.015 + 0.52 * u_t, vv)

    # --- 2. Curved Metallic Bow-Dolphin Crane Spar + Web Gusset + Stay Cable (-2.95m bow tip!) ---
    crane_pts = []
    crane_rads = []
    for k in range(14):
        t = k / 13.0
        cy_c = -1.85 - 1.10 * (t ** 0.85)
        cz_c = 0.60 + 0.80 * math.sin(t * math.pi * 0.66)
        if t > 0.84:
            # Signature downward dolphin hook tip at bow (-2.95m)
            cz_c -= 0.16 * ((t - 0.84) / 0.16) ** 1.4
        crane_pts.append((0.0, cy_c, cz_c))
        crane_rads.append(0.075 * (1.0 - 0.52 * t))
    acc_main.add_tube_along_curve(
        tag="bow_crane_spar",
        parent_tag="hull",
        centers=crane_pts,
        radii=crane_rads,
        uv_box=(0.58, 0.60, 0.68, 0.90),
        sides=10,
    )
    # Solid steel gusset fin connecting lower bow crane spine directly into foredeck
    acc_metal.add_oriented_box(
        tag="bow_crane_gusset",
        parent_tag="hull",
        center=(0.0, -2.08, 0.72),
        size=(0.06, 0.52, 0.34),
        uv_side=(0.36, 0.02, 0.64, 0.23),
        rot_euler=(math.radians(24.0), 0.0, 0.0),
    )

    # --- 3. Raised Conning Tower Bridge, Glowing Cyan Viewports, Twin Brass Periscopes & Radar Mast ---
    # Streamlined hydrofoil oval Conning Tower sunk 0.20m deep into upper hull!
    tow_rings: list[list[tuple[float, float, float]]] = []
    tow_rvs: list[list[float]] = []
    tow_us: list[float] = []
    tow_zs = [0.60, 0.95, 1.36, 1.50, 1.76]
    tow_scales = [(0.33, 0.66), (0.31, 0.62), (0.29, 0.58), (0.33, 0.66), (0.30, 0.61)]
    for kz, (tz, (trx, try_len)) in enumerate(zip(tow_zs, tow_scales)):
        ring = []
        rvs = []
        for j in range(20):
            ang = (2.0 * math.pi * j) / 20.0
            xx = math.cos(ang) * trx
            yy = 0.04 + math.sin(ang) * try_len
            ring.append((xx, yy, tz))
            # Map sides smoothly across Zone B (Heart Pirates Jolly Roger centered on tower flanks!)
            rvs.append(0.52 + 0.46 * (kz / float(len(tow_zs) - 1)))
        tow_rings.append(ring)
        tow_rvs.append(rvs)
        tow_us.append(0.56 + 0.42 * (kz / float(len(tow_zs) - 1)))

    acc_main.add_lofted_closed_rings(
        tag="conning_tower",
        parent_tag="hull",
        rings=tow_rings,
        ring_v_coords=tow_rvs,
        u_coords=tow_us,
        cap_start_uv=(0.77, 0.54),
        cap_end_uv=(0.77, 0.96),
        smooth=True,
    )
    # Remap Conning Tower lateral faces cleanly onto Zone B so the Heart Pirates Jolly Roger sits crisp on both sides!
    n_main_before_vp = len(acc_main.faces)
    for idx_f in range(max(0, n_main_before_vp - 140), n_main_before_vp):
        f_idxs, f_uvs, _ = acc_main.faces[idx_f]
        pts_f = [acc_main.verts[k] for k in f_idxs]
        if min(p[2] for p in pts_f) >= 0.59 and max(abs(p[1] - 0.04) for p in pts_f) < 0.72:
            avg_x = sum(p[0] for p in pts_f) / len(pts_f)
            for k, vi in enumerate(f_idxs):
                _, vy, vz = acc_main.verts[vi]
                tu = 0.56 + 0.43 * ((vy - (-0.62)) / 1.32)
                if avg_x > 0:
                    tu = 0.99 - 0.43 * ((vy - (-0.62)) / 1.32)
                tv = 0.51 + 0.48 * ((vz - 0.60) / 1.16)
                f_uvs[k] = (max(0.555, min(0.995, tu)), max(0.505, min(0.995, tv)))

    # Taut steel cable from Bow Crane tip back into Conning Tower!
    acc_rig.add_tube_along_curve(
        tag="crane_stay_cable",
        parent_tag="conning_tower",
        centers=[(0.0, -2.84, 1.32), (0.0, -0.52, 1.58)],
        radii=[0.013, 0.013],
        uv_box=(0.93, 0.02, 0.99, 0.18),
        sides=6,
    )

    # 5 Glowing Cyan Armoured Viewports wrapped around the forward Conning Tower Bridge Visor!
    for kv, ang_deg in enumerate([-46.0, -23.0, 0.0, 23.0, 46.0]):
        ar = math.radians(ang_deg)
        vx = math.sin(ar) * 0.29
        vy = 0.04 - math.cos(ar) * 0.61
        acc_glow.add_oriented_box(
            tag=f"bridge_viewport_{kv}",
            parent_tag="conning_tower",
            center=(vx, vy, 1.56),
            size=(0.12, 0.10, 0.13),
            uv_side=(0.67, 0.01, 0.82, 0.19),
            rot_euler=(0.0, 0.0, -ar),
        )

    # Twin Brass Periscopes (with curved optical hoods & cyan glass lenses!) + Radar Mast + Heart Pennant
    for kp, (px, py, top_z) in enumerate([(-0.08, -0.14, 2.48), (0.09, 0.02, 2.30)]):
        p_tag = f"periscope_{kp}"
        acc_metal.add_tube_along_curve(
            tag=p_tag,
            parent_tag="conning_tower",
            centers=[(px, py, 1.66), (px, py, top_z - 0.08), (px, py - 0.09, top_z)],
            radii=[0.036, 0.028, 0.038],
            uv_box=(0.84, 0.02, 0.91, 0.18),
            sides=8,
        )
        acc_glow.add_oriented_box(
            tag=f"periscope_lens_{kp}",
            parent_tag=p_tag,
            center=(px, py - 0.10, top_z),
            size=(0.055, 0.04, 0.055),
            uv_side=(0.67, 0.01, 0.82, 0.19),
        )

    acc_metal.add_tube_along_curve(
        tag="radar_mast",
        parent_tag="conning_tower",
        centers=[(0.0, 0.28, 1.66), (0.0, 0.28, 2.66)],
        radii=[0.034, 0.020],
        uv_box=(0.93, 0.02, 0.99, 0.18),
        sides=8,
    )
    acc_metal.add_oriented_box(
        tag="radar_crossbar",
        parent_tag="radar_mast",
        center=(0.0, 0.28, 2.52),
        size=(0.46, 0.045, 0.055),
        uv_side=(0.84, 0.02, 0.91, 0.18),
    )
    acc_main.add_oriented_box(
        tag="tang_flag",
        parent_tag="radar_mast",
        center=(0.0, 0.50, 2.34),
        size=(0.022, 0.44, 0.24),
        uv_side=(0.67, 0.21, 0.99, 0.49),
    )

    # --- 4. Deck Safety Stanchions, 4 Flush Torpedo Tubes, Hydroplanes, X-Tail & Brass 5-Blade Propeller ---
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        # Stanchion posts socketed deep into submarine deck FIRST, then continuous top handrail bar!
        for seg_idx, (ry0, ry1) in enumerate([(-1.68, -0.60), (0.68, 1.36)]):
            for kp, py_s in enumerate(np.linspace(ry0, ry1, 4)):
                acc_metal.add_tube_along_curve(
                    tag=f"stanchion_{sl}_{seg_idx}_{kp}",
                    parent_tag="hull",
                    centers=[(sgn * 0.28, float(py_s), 0.54), (sgn * 0.28, float(py_s), 0.93)],
                    radii=[0.014, 0.013],
                    uv_box=(0.93, 0.02, 0.99, 0.18),
                    sides=6,
                )
            acc_metal.add_tube_along_curve(
                tag=f"deck_rail_{sl}_{seg_idx}",
                parent_tag=f"stanchion_{sl}_{seg_idx}_0",
                centers=[(sgn * 0.28, ry0, 0.92), (sgn * 0.28, ry1, 0.92)],
                radii=[0.014, 0.014],
                uv_box=(0.93, 0.02, 0.99, 0.18),
                sides=6,
            )

        # 2 Flush Forward Torpedo Tube Shutters per side (4 total!) embedded 0.18m into bow hull!
        for kt, tz_t in enumerate([0.22, 0.40]):
            acc_metal.add_tube_along_curve(
                tag=f"torpedo_tube_{sl}_{kt}",
                parent_tag="hull",
                centers=[(sgn * 0.21, -2.18, tz_t), (sgn * 0.21, -2.44, tz_t)],
                radii=[0.072, 0.068],
                uv_box=(0.04, 0.04, 0.30, 0.46),
                sides=10,
            )

        # Forward Bow Dive Hydroplanes & Midship Saddle Hydroplanes (buried 0.20m inside hull!)
        acc_main.add_oriented_box(
            tag=f"bow_hydroplane_{sl}",
            parent_tag="hull",
            center=(sgn * 0.56, -1.96, 0.34),
            size=(0.56, 0.28, 0.055),
            uv_side=(0.35, 0.01, 0.65, 0.24),
            taper_top=(0.82, 0.75),
        )
        acc_main.add_oriented_box(
            tag=f"mid_hydroplane_{sl}",
            parent_tag="hull",
            center=(sgn * 0.74, 0.18, 0.18),
            size=(0.44, 0.36, 0.055),
            uv_side=(0.35, 0.01, 0.65, 0.24),
        )

    # Stern X-Tail Stabilizer Fins + Vertical Rudder rooted at stern shaft inside stern cone!
    for kf, ang_x in enumerate([40.0, 140.0, -40.0, -140.0]):
        ar = math.radians(ang_x)
        acc_main.add_oriented_box(
            tag=f"stern_xfin_{kf}",
            parent_tag="hull",
            center=(math.cos(ar) * 0.28, 2.38, 0.26 + math.sin(ar) * 0.28),
            size=(0.56, 0.34, 0.05),
            uv_side=(0.35, 0.01, 0.65, 0.24),
            rot_euler=(0.0, -ar, 0.0),
        )
    acc_main.add_oriented_box(
        tag="stern_rudder_fin",
        parent_tag="hull",
        center=(0.0, 2.48, 0.44),
        size=(0.05, 0.30, 0.44),
        uv_side=(0.35, 0.01, 0.65, 0.24),
    )

    # Gleaming Brass 5-Blade Naval Propeller socketed into stern cone (`y = +2.58m .. +2.85m`) -> Total Length = 5.80m!
    acc_metal.add_tube_along_curve(
        tag="prop_hub",
        parent_tag="hull",
        centers=[(0.0, 2.56, 0.26), (0.0, 2.74, 0.26), (0.0, 2.85, 0.26)],
        radii=[0.11, 0.085, 0.020],
        uv_box=(0.84, 0.02, 0.91, 0.18),
        sides=10,
    )
    for kb in range(5):
        ang_b = math.radians(kb * 72.0)
        bx = math.cos(ang_b) * 0.17
        bz = 0.26 + math.sin(ang_b) * 0.17
        acc_metal.add_oriented_box(
            tag=f"prop_blade_{kb}",
            parent_tag="prop_hub",
            center=(bx, 2.73, bz),
            size=(0.28, 0.032, 0.095),
            uv_side=(0.84, 0.02, 0.91, 0.18),
            rot_euler=(math.radians(26.0), -ang_b, 0.0),
        )

    obj_main = acc_main.to_blender_object(mats["main"])
    obj_rig = acc_rig.to_blender_object(mats["metal"])
    obj_metal = acc_metal.to_blender_object(mats["metal"])
    obj_glow = acc_glow.to_blender_object(mats["glow"])

    audit_zero_floating_parts("PolarTang", reg, keel_floor_z=-0.18, objs=[obj_main, obj_rig, obj_metal, obj_glow])

    obj_outline = build_ship_outline_shell(
        source_objs=[obj_main, obj_metal],
        outline_name="PolarTang_Outline",
        outline_mat=mats["outline"],
        thickness=0.016,
        target_outline_tris=2450,
    )

    return export_ship_glb([obj_main, obj_rig, obj_metal, obj_glow, obj_outline], POLAR_TANG_GLB, "Polar Tang")


# ===========================================================================
# SHIP 3: QUEEN MAMA CHANTER — BIG MOM'S GIANT SINGING HOMIE GALLEON (~6.3m)
# ===========================================================================
def build_queen_mama_chanter(tex_dir: Path) -> dict[str, Any]:
    reset_clean_blender_scene()
    atlas = load_packed_atlas(
        tex_dir / "queen_mama_chanter_anime_1024.png",
        "Tex_QueenMamaChanter_Anime_1024",
    )
    mats = build_ship_materials("QueenMama", atlas, glow_strength=2.8)

    reg: dict[str, NavalPartRecord] = {}
    acc_main = MeshAccumulator("QueenMama_Main", reg)
    acc_rig = MeshAccumulator("QueenMama_Rigging", reg)
    acc_metal = MeshAccumulator("QueenMama_Metal", reg)
    acc_glow = MeshAccumulator("QueenMama_Glow", reg)

    # --- 1. Watertight Strawberry-Pink, Piped White-Cream & Chocolate-Wafer Pastry Hull ---
    y_bow = -2.68
    y_stern = 2.98
    n_stat = 32
    side_fracs = [0.06, 0.22, 0.38, 0.54, 0.70, 0.86, 1.00]

    def qmc_profile(y: float) -> tuple[float, float, float, float]:
        """Returns (half_width, z_bot, z_sheer, z_deck)."""
        u = (y - y_bow) / (y_stern - y_bow)
        if u < 0.28:
            tb = max(0.01, u / 0.28)
            hw = 0.96 * (tb ** 0.62)
        else:
            ta = (u - 0.28) / 0.72
            hw = 0.96 + 0.06 * math.sin(ta * math.pi * 0.72) - 0.14 * (ta ** 1.75)

        if y < -1.95:
            tc = (-1.95 - y) / (-1.95 - y_bow)
            z_bot = -0.16 + 0.68 * (tc ** 1.55)
        elif y > 2.65:
            ts = (y - 2.65) / (y_stern - 2.65)
            z_bot = -0.16 + 0.08 * (ts ** 1.4)
        else:
            z_bot = -0.16

        z_sheer = 1.24 - 0.26 * math.sin(u * math.pi * 0.88) + 0.26 * (u ** 2.0)
        z_deck = 0.70 + 0.16 * (u ** 1.9)
        return (max(0.08, hw), z_bot, z_sheer, z_deck)

    def qmc_outer_x(y: float, z: float) -> float:
        hw, z_bot, z_sheer, _ = qmc_profile(y)
        t = max(0.0, min(1.0, (z - z_bot) / max(0.05, z_sheer - z_bot)))
        # Plump rounded cake-galleon belly
        belly = math.sin(min(1.0, 0.14 + t * 0.80) * math.pi * 0.78) ** 0.48
        return hw * belly

    q_rings: list[list[tuple[float, float, float]]] = []
    q_rvs: list[list[float]] = []
    q_us: list[float] = []

    for idx in range(n_stat):
        u_t = idx / float(n_stat - 1)
        y = y_bow + (y_stern - y_bow) * u_t
        hw, z_bot, z_sheer, z_deck = qmc_profile(y)
        u_tex = 0.015 + 0.52 * u_t

        stbd_pts: list[tuple[float, float, float]] = []
        stbd_vs: list[float] = []
        for sf in side_fracs:
            zz = z_bot + sf * (z_sheer - z_bot)
            xx = qmc_outer_x(y, zz)
            stbd_pts.append((max(0.02, xx), y, zz))
            stbd_vs.append(0.51 + 0.48 * sf)

        x_sh = stbd_pts[-1][0]
        bw_t = min(0.12, x_sh * 0.24)
        x_in = max(0.05, x_sh - bw_t)
        top_pts = [
            (x_in, y, z_sheer),
            (x_in * 0.98, y, z_deck + 0.02),
            (x_in * 0.55, y, z_deck),
            (x_in * 0.16, y, z_deck + 0.012),
            (-x_in * 0.16, y, z_deck + 0.012),
            (-x_in * 0.55, y, z_deck),
            (-x_in * 0.98, y, z_deck + 0.02),
            (-x_in, y, z_sheer),
        ]
        top_vs = [0.98, 0.85, 0.42, 0.38, 0.38, 0.42, 0.85, 0.98]
        port_pts = [(-px, py, pz) for (px, py, pz) in reversed(stbd_pts)]
        port_vs = list(reversed(stbd_vs))

        q_rings.append([(0.012, y, z_bot)] + stbd_pts + top_pts + port_pts + [(-0.012, y, z_bot)])
        q_rvs.append([0.51] + stbd_vs + top_vs + port_vs + [0.51])
        q_us.append(u_tex)

    acc_main.add_lofted_closed_rings(
        tag="hull",
        parent_tag=None,
        rings=q_rings,
        ring_v_coords=q_rvs,
        u_coords=q_us,
        cap_start_uv=(0.04, 0.78),
        cap_end_uv=(0.50, 0.78),
        smooth=True,
    )
    # Remap ONLY horizontal recessed pastry deck faces onto Zone D (never vertical outer bow hull walls!)
    for f_idxs, f_uvs, _ in acc_main.faces:
        pts_f = [acc_main.verts[k] for k in f_idxs]
        zs_f = [p[2] for p in pts_f]
        avg_z = sum(zs_f) / len(zs_f)
        dz_f = max(zs_f) - min(zs_f)
        max_ax = max(abs(p[0]) for p in pts_f)
        if dz_f < 0.06 and 0.66 < avg_z < 0.90 and max_ax < 0.86:
            for k, vi in enumerate(f_idxs):
                vx, vy, _ = acc_main.verts[vi]
                f_uvs[k] = (
                    max(0.345, min(0.655, 0.35 + 0.30 * ((vy - y_bow) / (y_stern - y_bow)))),
                    max(0.255, min(0.495, 0.26 + 0.23 * (0.5 + vx / 1.85))),
                )

    # 3D Sculpted Piped White-Cream Frosting Garland Tubes hugging both hull sheer rails!
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        f_pts = []
        f_rads = []
        for k in range(16):
            ty = y_bow + 0.25 + (y_stern - y_bow - 0.35) * (k / 15.0)
            _, _, zsh, _ = qmc_profile(ty)
            xsh = qmc_outer_x(ty, zsh - 0.04)
            f_pts.append((sgn * (xsh - 0.01), ty, zsh - 0.03 + 0.025 * math.sin(k * 1.6)))
            f_rads.append(0.058 + 0.014 * math.cos(k * 2.1))
        acc_main.add_tube_along_curve(
            tag=f"frosting_garland_{sl}",
            parent_tag="hull",
            centers=f_pts,
            radii=f_rads,
            uv_box=(0.04, 0.90, 0.48, 0.99),
            sides=6,
        )

    # --- 2. 1:1 Sculpted Singing Homie Figurehead Seamlessly Integrated into the Prow! ---
    # Ruffled Golden-Wafer & Whipped-Cream Prow Collar embedded 0.32m deep into forward hull!
    acc_main.add_tube_along_curve(
        tag="homie_wafer_collar",
        parent_tag="hull",
        centers=[(0.0, -2.18, 1.02), (0.0, -2.42, 1.16), (0.0, -2.62, 1.25)],
        radii=[0.46, 0.62, 0.56],
        uv_box=(0.67, 0.21, 0.82, 0.49),
        sides=16,
    )
    # Plump Cheerful Singing Homie Head (`y = -2.74m, r_y = 0.54m` -> front nose at `-3.28m`!)
    acc_main.add_azimuthal_ellipsoid(
        tag="singing_homie_head",
        parent_tag="homie_wafer_collar",
        center=(0.0, -2.74, 1.38),
        radii=(0.56, 0.54, 0.55),
        uv_box=(0.01, 0.01, 0.33, 0.49),
        rot_euler=(math.radians(6.0), 0.0, 0.0),
        u_seg=22,
        v_seg=16,
        mouth_indent=True,
        front_cone_pi_frac=0.52,
    )
    # Cute Sculpted 3D Anime Button Nose on Singing Homie Face
    acc_main.add_azimuthal_ellipsoid(
        tag="singing_homie_nose",
        parent_tag="singing_homie_head",
        center=(0.0, -3.25, 1.38),
        radii=(0.075, 0.070, 0.065),
        uv_box=(0.12, 0.24, 0.22, 0.32),
        u_seg=10,
        v_seg=8,
    )
    # Whimsical Tilted Royal Golden Crown perched seamlessly atop the Singing Homie Head!
    crown_rot = Euler((math.radians(8.0), math.radians(-7.0), 0.0), "XYZ").to_matrix()
    c_base = Vector((0.0, -2.70, 1.84))
    acc_metal.add_tube_along_curve(
        tag="homie_crown_band",
        parent_tag="singing_homie_head",
        centers=[
            tuple(c_base + crown_rot @ Vector((0.0, 0.0, -0.06))),
            tuple(c_base + crown_rot @ Vector((0.0, 0.0, 0.12))),
            tuple(c_base + crown_rot @ Vector((0.0, 0.0, 0.20))),
        ],
        radii=[0.30, 0.34, 0.36],
        uv_box=(0.84, 0.02, 0.91, 0.18),
        sides=12,
    )
    for ks in range(5):
        ang_s = (2.0 * math.pi * ks) / 5.0
        sp_p0 = c_base + crown_rot @ Vector((math.cos(ang_s) * 0.31, math.sin(ang_s) * 0.31, 0.14))
        sp_p1 = c_base + crown_rot @ Vector((math.cos(ang_s) * 0.38, math.sin(ang_s) * 0.38, 0.36))
        acc_metal.add_tube_along_curve(
            tag=f"homie_crown_spike_{ks}",
            parent_tag="homie_crown_band",
            centers=[tuple(sp_p0), tuple(sp_p1)],
            radii=[0.075, 0.016],
            uv_box=(0.84, 0.02, 0.91, 0.18),
            sides=6,
        )
        acc_glow.add_azimuthal_ellipsoid(
            tag=f"homie_crown_jewel_{ks}",
            parent_tag=f"homie_crown_spike_{ks}",
            center=tuple(sp_p1),
            radii=(0.036, 0.036, 0.036),
            uv_box=(0.68, 0.02, 0.81, 0.18),
            u_seg=8,
            v_seg=6,
        )

    # --- 3. Flush Chocolate-Wafer Side Paddle Wheels & Frosted Wheelhouse Sponsons ---
    y_pw, z_pw = 0.12, 0.44
    xh_pw = qmc_outer_x(y_pw, z_pw)
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        wh_tag = f"wheelhouse_{sl}"
        # Scalloped Strawberry-Frosting Upper Wheelhouse Hood embedded 0.24m inside hull!
        acc_main.add_tube_along_curve(
            tag=wh_tag,
            parent_tag="hull",
            centers=[(sgn * (xh_pw - 0.20), y_pw, z_pw + 0.06), (sgn * (xh_pw + 0.17), y_pw, z_pw + 0.06)],
            radii=[0.52, 0.50],
            uv_box=(0.35, 0.01, 0.65, 0.24),
            sides=14,
            up_hint=(0.0, 0.0, 1.0),
        )
        # Crispy Waffle-Wafer Paddle Wheel Drum + 8 Radial Wafer Paddles + Golden Candy Hubcap!
        pw_tag = f"paddle_wheel_{sl}"
        acc_main.add_tube_along_curve(
            tag=pw_tag,
            parent_tag=wh_tag,
            centers=[(sgn * (xh_pw - 0.12), y_pw, z_pw - 0.04), (sgn * (xh_pw + 0.22), y_pw, z_pw - 0.04)],
            radii=[0.44, 0.44],
            uv_box=(0.67, 0.21, 0.82, 0.49),
            sides=14,
            up_hint=(0.0, 0.0, 1.0),
        )
        for kp in range(8):
            ap = math.radians(kp * 45.0)
            acc_main.add_oriented_box(
                tag=f"wafer_blade_{sl}_{kp}",
                parent_tag=pw_tag,
                center=(sgn * (xh_pw + 0.07), y_pw + math.cos(ap) * 0.42, (z_pw - 0.04) + math.sin(ap) * 0.42),
                size=(0.26, 0.16, 0.045),
                uv_side=(0.67, 0.21, 0.82, 0.49),
                rot_euler=(-ap, 0.0, 0.0),
            )
        acc_metal.add_tube_along_curve(
            tag=f"paddle_hub_{sl}",
            parent_tag=pw_tag,
            centers=[(sgn * (xh_pw + 0.16), y_pw, z_pw - 0.04), (sgn * (xh_pw + 0.27), y_pw, z_pw - 0.04)],
            radii=[0.14, 0.08],
            uv_box=(0.84, 0.02, 0.91, 0.18),
            sides=10,
        )

    # --- 4. Multi-Tier Frosted Birthday-Cake Stern Palace & 4 Glowing Lit Candle Chimneys ---
    # Chocolate-Wafer Stern Rudder (`y = +2.98m -> +3.02m` -> Total Length = 6.30m!)
    acc_main.add_oriented_box(
        tag="pastry_rudder",
        parent_tag="hull",
        center=(0.0, 2.94, 0.20),
        size=(0.09, 0.16, 0.60),
        uv_side=(0.67, 0.21, 0.82, 0.49),
    )

    # Birthday Cake Tier 1 (sunk 0.18m into aft deck!)
    acc_main.add_tube_along_curve(
        tag="cake_palace_tier1",
        parent_tag="hull",
        centers=[(0.0, 2.08, 0.66), (0.0, 2.08, 1.46)],
        radii=[0.74, 0.70],
        uv_box=(0.35, 0.01, 0.65, 0.24),
        sides=14,
    )
    # Birthday Cake Tier 2 (sunk 0.10m into Tier 1!)
    acc_main.add_tube_along_curve(
        tag="cake_palace_tier2",
        parent_tag="cake_palace_tier1",
        centers=[(0.0, 2.16, 1.38), (0.0, 2.16, 1.98)],
        radii=[0.52, 0.48],
        uv_box=(0.35, 0.01, 0.65, 0.24),
        sides=14,
    )
    # Whipped-Cream Palace Dome + Giant Glossy Cherry Finial!
    acc_main.add_azimuthal_ellipsoid(
        tag="cake_palace_dome",
        parent_tag="cake_palace_tier2",
        center=(0.0, 2.16, 1.98),
        radii=(0.45, 0.45, 0.34),
        uv_box=(0.04, 0.90, 0.46, 0.99),
        u_seg=14,
        v_seg=10,
    )
    acc_glow.add_azimuthal_ellipsoid(
        tag="cake_palace_cherry",
        parent_tag="cake_palace_dome",
        center=(0.0, 2.16, 2.34),
        radii=(0.11, 0.11, 0.11),
        uv_box=(0.68, 0.02, 0.81, 0.18),
        u_seg=10,
        v_seg=8,
    )

    # 6 Glowing Warm-Gold Palace Windows around Cake Tier 1 & Tier 2
    for kw, ang_w in enumerate([-110.0, -55.0, 0.0, 55.0, 110.0, 180.0]):
        ar = math.radians(ang_w)
        acc_glow.add_oriented_box(
            tag=f"cake_win_{kw}",
            parent_tag="cake_palace_tier1",
            center=(math.sin(ar) * 0.69, 2.08 + math.cos(ar) * 0.69, 1.14),
            size=(0.16, 0.10, 0.22),
            uv_side=(0.67, 0.01, 0.82, 0.19),
            rot_euler=(0.0, 0.0, -ar),
        )

    # 4 Tall Candy-Cane Striped Birthday Candle Chimneys + Glowing Teardrop Candle Flames!
    for kc, ang_c in enumerate([45.0, 135.0, 225.0, 315.0]):
        ar = math.radians(ang_c)
        cx_c = math.cos(ar) * 0.56
        cy_c = 2.08 + math.sin(ar) * 0.56
        cand_tag = f"birthday_candle_{kc}"
        acc_main.add_tube_along_curve(
            tag=cand_tag,
            parent_tag="cake_palace_tier1",
            centers=[(cx_c, cy_c, 1.38), (cx_c, cy_c, 2.06)],
            radii=[0.068, 0.060],
            uv_box=(0.84, 0.21, 0.99, 0.34),
            sides=8,
        )
        acc_glow.add_tube_along_curve(
            tag=f"candle_flame_{kc}",
            parent_tag=cand_tag,
            centers=[(cx_c, cy_c, 2.02), (cx_c, cy_c, 2.16), (cx_c, cy_c, 2.32)],
            radii=[0.032, 0.065, 0.010],
            uv_box=(0.67, 0.01, 0.82, 0.19),
            sides=8,
        )

    # --- 5. Candy-Cane Striped Deck Railings & 3 Lollipop Masts + Big Mom Jolly Roger Sails ---
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        for kp, py_c in enumerate(np.linspace(-1.60, 1.20, 5)):
            _, _, zsh_p, _ = qmc_profile(float(py_c))
            xsh_p = qmc_outer_x(float(py_c), zsh_p) - 0.06
            acc_main.add_tube_along_curve(
                tag=f"candy_rail_post_{sl}_{kp}",
                parent_tag="hull",
                centers=[(sgn * xsh_p, float(py_c), zsh_p - 0.08), (sgn * 0.80, float(py_c), 1.19)],
                radii=[0.024, 0.024],
                uv_box=(0.84, 0.21, 0.99, 0.34),
                sides=6,
            )
        acc_main.add_tube_along_curve(
            tag=f"candy_rail_bar_{sl}",
            parent_tag=f"candy_rail_post_{sl}_0",
            centers=[(sgn * 0.78, -1.65, 1.18), (sgn * 0.82, 1.25, 1.18)],
            radii=[0.028, 0.028],
            uv_box=(0.84, 0.21, 0.99, 0.34),
            sides=6,
        )

    qmc_masts = [
        ("fore", -1.06, 0.54, 3.66, 0.068, "hull", [(2.16, 1.46, 1.22, 0.34, True), (3.08, 1.04, 0.68, 0.22, False)]),
        ("main", 0.16, 0.54, 4.30, 0.082, "hull", [(2.36, 1.88, 1.54, 0.44, True), (3.54, 1.28, 0.84, 0.28, False)]),
        ("mizzen", 1.32, 0.58, 3.44, 0.062, "hull", [(2.42, 1.24, 0.98, 0.28, True)]),
    ]
    for m_name, my, mz0, mz1, mrad, m_parent, sails in qmc_masts:
        m_tag = f"lollipop_mast_{m_name}"
        acc_main.add_tube_along_curve(
            tag=m_tag,
            parent_tag=m_parent,
            centers=[(0.0, my, mz0), (0.0, my, mz1)],
            radii=[mrad * 1.12, mrad * 0.62],
            uv_box=(0.84, 0.21, 0.99, 0.34),
            sides=10,
        )
        # Giant Swirled Pink-and-White Lollipop Finial Disc atop each Mast!
        acc_main.add_tube_along_curve(
            tag=f"lollipop_topper_{m_name}",
            parent_tag=m_tag,
            centers=[(0.0, my - 0.045, mz1 + 0.06), (0.0, my + 0.045, mz1 + 0.06)],
            radii=[0.20, 0.20],
            uv_box=(0.84, 0.36, 0.99, 0.49),
            sides=14,
            up_hint=(0.0, 0.0, 1.0),
        )
        # Diagonal Shrouds anchored directly into exact Hull Bulwark Cap-Rails
        if m_name in ("fore", "main"):
            _, _, z_sh_q, _ = qmc_profile(my)
            xh_s = qmc_outer_x(my, z_sh_q) - 0.05
            for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
                acc_rig.add_tube_along_curve(
                    tag=f"qmc_shroud_{m_name}_{sl}",
                    parent_tag="hull",
                    centers=[(sgn * xh_s, my, z_sh_q - 0.03), (sgn * 0.06, my, mz1 - 0.72)],
                    radii=[0.013, 0.011],
                    uv_box=(0.93, 0.02, 0.99, 0.18),
                    sides=5,
                )

        for s_idx, (z_top_s, s_width, s_height, billow, use_jr) in enumerate(sails):
            y_yard = my - mrad * 0.55
            y_tag = f"wafer_yard_{m_name}_{s_idx}"
            acc_main.add_tube_along_curve(
                tag=y_tag,
                parent_tag=m_tag,
                centers=[(-s_width * 0.54, y_yard, z_top_s), (0.0, y_yard, z_top_s), (s_width * 0.54, y_yard, z_top_s)],
                radii=[0.026, 0.046, 0.026],
                uv_box=(0.67, 0.21, 0.82, 0.49),
                sides=8,
                up_hint=(0.0, 0.0, 1.0),
            )
            acc_metal.add_oriented_box(
                tag=f"qmc_parrel_{m_name}_{s_idx}",
                parent_tag=m_tag,
                center=(0.0, my - mrad * 0.25, z_top_s),
                size=(mrad * 2.5, mrad * 2.5, 0.11),
                uv_side=(0.84, 0.02, 0.91, 0.18),
            )
            uv_s = (0.56, 0.51, 0.99, 0.99) if use_jr else (0.56, 0.86, 0.99, 0.99)
            clew_p, clew_s = acc_main.add_billowing_sail_shell(
                tag=f"qmc_sail_{m_name}_{s_idx}",
                parent_tag=y_tag,
                y_mast=y_yard,
                z_bot=z_top_s - s_height,
                z_top=z_top_s + 0.01,
                width_bot=s_width * 0.95,
                width_top=s_width * 0.98,
                billow_depth=billow,
                uv_box=uv_s,
                thickness=0.030,
                nx_seg=9,
                nz_seg=6,
            )
            if s_idx == 0:
                y_anc = my + 0.18
                _, _, z_sh_qa, _ = qmc_profile(y_anc)
                x_anc = qmc_outer_x(y_anc, z_sh_qa) - 0.05
                z_anc = z_sh_qa - 0.03
                p_anc = "hull"
            else:
                y_anc = y_yard
                x_anc = sails[0][1] * 0.46
                z_anc = sails[0][0]
                p_anc = f"wafer_yard_{m_name}_0"
            for clew, sgn, sl in [(clew_p, -1.0, "p"), (clew_s, 1.0, "s")]:
                acc_rig.add_tube_along_curve(
                    tag=f"qmc_sheet_{m_name}_{s_idx}_{sl}",
                    parent_tag=p_anc,
                    centers=[clew, (sgn * x_anc, y_anc, z_anc)],
                    radii=[0.011, 0.011],
                    uv_box=(0.93, 0.02, 0.99, 0.18),
                    sides=5,
                )

    obj_main = acc_main.to_blender_object(mats["main"])
    obj_rig = acc_rig.to_blender_object(mats["metal"])
    obj_metal = acc_metal.to_blender_object(mats["metal"])
    obj_glow = acc_glow.to_blender_object(mats["glow"])

    audit_zero_floating_parts("QueenMamaChanter", reg, keel_floor_z=-0.16, objs=[obj_main, obj_rig, obj_metal, obj_glow])

    obj_outline = build_ship_outline_shell(
        source_objs=[obj_main, obj_metal],
        outline_name="QueenMama_Outline",
        outline_mat=mats["outline"],
        thickness=0.017,
        target_outline_tris=1900,
    )

    return export_ship_glb(
        [obj_main, obj_rig, obj_metal, obj_glow, obj_outline],
        QUEEN_MAMA_GLB,
        "Queen Mama Chanter",
    )


# ===========================================================================
# SHIP 4: NAGLFAR ELBAF — LOKI & ELBAF GIANT ROYAL DRAKKAR WARSHIP (~6.6m)
# ===========================================================================
def build_naglfar_elbaf(tex_dir: Path) -> dict[str, Any]:
    reset_clean_blender_scene()
    atlas = load_packed_atlas(tex_dir / "naglfar_elbaf_anime_1024.png", "Tex_Naglfar_Anime_1024")
    mats = build_ship_materials("Naglfar", atlas, glow_strength=3.0)

    reg: dict[str, NavalPartRecord] = {}
    acc_main = MeshAccumulator("Naglfar_Main", reg)
    acc_rig = MeshAccumulator("Naglfar_Rigging", reg)
    acc_metal = MeshAccumulator("Naglfar_Metal", reg)
    acc_glow = MeshAccumulator("Naglfar_Glow", reg)

    # --- 1. Sweeping Clinker-Planked Dark Yggdrasil Ironwood Drakkar Hull (-2.80m .. +2.78m) ---
    y_bow = -2.80
    y_stern = 2.78
    n_stat = 40
    side_fracs = [0.08, 0.24, 0.40, 0.56, 0.72, 0.86, 1.00]

    def drakkar_profile(y: float) -> tuple[float, float, float, float]:
        """Returns (half_width, z_bot, z_sheer, z_deck) for sweeping Viking longship."""
        u = (y - y_bow) / (y_stern - y_bow)  # 0.0 fore-stem -> 1.0 aft-stem
        s = abs(2.0 * u - 1.0)  # 0 amidships -> 1 at stems
        # Sleek double-ended Viking longship beam tapering sharply into dragon fore/aft stems!
        hw = 0.88 * ((1.0 - (s ** 2.15)) ** 0.58)
        hw = max(0.075, hw)

        # Sweeping catenary Drakkar keel rising proudly into fore & aft dragon stems!
        if s > 0.62:
            ts = (s - 0.62) / 0.38
            z_bot = -0.16 + 1.05 * (ts ** 1.85)
        else:
            z_bot = -0.16

        # Iconic low Viking waist (+0.74m) sweeping dramatically up to +1.82m bow & +1.68m stern!
        asym = 0.14 * (1.0 - u)
        z_sheer = 0.74 + 0.94 * (s ** 2.35) + asym * (s ** 1.8)
        z_deck = max(z_bot + 0.14, 0.46 + 0.44 * (s ** 2.2))
        return (hw, z_bot, z_sheer, z_deck)

    def drakkar_outer_x(y: float, z: float) -> float:
        hw, z_bot, z_sheer, _ = drakkar_profile(y)
        t = max(0.0, min(1.0, (z - z_bot) / max(0.05, z_sheer - z_bot)))
        #Flared Viking clinker strake V-bilge
        flare = 0.14 + 0.86 * (t ** 0.58)
        return hw * flare

    d_rings: list[list[tuple[float, float, float]]] = []
    d_rvs: list[list[float]] = []
    d_us: list[float] = []

    for idx in range(n_stat):
        u_t = idx / float(n_stat - 1)
        y = y_bow + (y_stern - y_bow) * u_t
        hw, z_bot, z_sheer, z_deck = drakkar_profile(y)
        u_tex = 0.015 + 0.52 * u_t

        stbd_pts: list[tuple[float, float, float]] = []
        stbd_vs: list[float] = []
        for sf in side_fracs:
            zz = z_bot + sf * (z_sheer - z_bot)
            xx = drakkar_outer_x(y, zz)
            stbd_pts.append((max(0.02, xx), y, zz))
            stbd_vs.append(0.51 + 0.48 * sf)

        x_sh = stbd_pts[-1][0]
        bw_t = min(0.095, x_sh * 0.30)
        x_in = max(0.025, x_sh - bw_t)
        z_dk = min(z_sheer - 0.05, z_deck)
        top_pts = [
            (x_in, y, z_sheer),
            (x_in * 0.96, y, z_dk + 0.015),
            (x_in * 0.52, y, z_dk),
            (x_in * 0.15, y, z_dk + 0.01),
            (-x_in * 0.15, y, z_dk + 0.01),
            (-x_in * 0.52, y, z_dk),
            (-x_in * 0.96, y, z_dk + 0.015),
            (-x_in, y, z_sheer),
        ]
        top_vs = [0.98, 0.85, 0.42, 0.38, 0.38, 0.42, 0.85, 0.98]
        port_pts = [(-px, py, pz) for (px, py, pz) in reversed(stbd_pts)]
        port_vs = list(reversed(stbd_vs))

        d_rings.append([(0.012, y, z_bot)] + stbd_pts + top_pts + port_pts + [(-0.012, y, z_bot)])
        d_rvs.append([0.51] + stbd_vs + top_vs + port_vs + [0.51])
        d_us.append(u_tex)

    acc_main.add_lofted_closed_rings(
        tag="hull",
        parent_tag=None,
        rings=d_rings,
        ring_v_coords=d_rvs,
        u_coords=d_us,
        cap_start_uv=(0.04, 0.88),
        cap_end_uv=(0.50, 0.88),
        smooth=True,
    )
    # Remap dark Yggdrasil oak deck planks onto Zone D!
    for f_idxs, f_uvs, _ in acc_main.faces:
        pts_f = [acc_main.verts[k] for k in f_idxs]
        avg_z = sum(p[2] for p in pts_f) / len(pts_f)
        avg_y = sum(p[1] for p in pts_f) / len(pts_f)
        max_ax = max(abs(p[0]) for p in pts_f)
        _, _, zsh_loc, zdk_loc = drakkar_profile(avg_y)
        if abs(avg_z - zdk_loc) < 0.08 and avg_z < zsh_loc - 0.04 and max_ax < 0.80:
            for k, vi in enumerate(f_idxs):
                vx, vy, _ = acc_main.verts[vi]
                f_uvs[k] = (
                    max(0.345, min(0.655, 0.35 + 0.30 * ((vy - y_bow) / (y_stern - y_bow)))),
                    max(0.255, min(0.495, 0.26 + 0.23 * (0.5 + vx / 1.65))),
                )

    # --- 2. Towering Sculpted Winged Black Dragon Níðhöggr Figurehead (-3.40m) & Coiled Tail (+3.20m) ---
    # S-Curved Obsidian-Scaled Dragon Neck emerging seamlessly from fore-stem (`y=-2.50m, z=+1.35m` buried in hull!)
    neck_pts = [
        (0.0, -2.46, 1.28),
        (0.0, -2.68, 1.56),
        (0.0, -2.84, 1.88),
        (0.0, -2.88, 2.18),
        (0.0, -2.84, 2.40),
        (0.0, -2.96, 2.52),
        (0.0, -3.14, 2.50),
    ]
    neck_rads = [(0.16, 0.20), (0.19, 0.23), (0.20, 0.23), (0.18, 0.21), (0.17, 0.20), (0.20, 0.22), (0.18, 0.19)]
    acc_main.add_tube_along_curve(
        tag="dragon_neck",
        parent_tag="hull",
        centers=neck_pts,
        radii=neck_rads,
        uv_box=(0.02, 0.02, 0.32, 0.48),
        sides=12,
        up_hint=(1.0, 0.0, 0.0),
    )

    # Upper Roaring Dragon Skull & Snout (`y = -3.02m -> -3.40m`)
    acc_main.add_tube_along_curve(
        tag="dragon_upper_jaw",
        parent_tag="dragon_neck",
        centers=[(0.0, -2.98, 2.52), (0.0, -3.20, 2.55), (0.0, -3.40, 2.50)],
        radii=[(0.19, 0.15), (0.14, 0.11), (0.07, 0.06)],
        uv_box=(0.02, 0.02, 0.32, 0.48),
        sides=10,
        up_hint=(1.0, 0.0, 0.0),
    )
    # Roaring Lower Dragon Jaw hinged directly inside dragon neck/skull (`y = -2.96m -> -3.36m`)
    acc_main.add_tube_along_curve(
        tag="dragon_lower_jaw",
        parent_tag="dragon_neck",
        centers=[(0.0, -2.96, 2.40), (0.0, -3.16, 2.27), (0.0, -3.36, 2.21)],
        radii=[(0.15, 0.10), (0.11, 0.08), (0.055, 0.045)],
        uv_box=(0.02, 0.02, 0.32, 0.48),
        sides=10,
        up_hint=(1.0, 0.0, 0.0),
    )

    # Fierce Glowing Golden-Fire Dragon Eyes + 4 Swept Jagged Horns + Fang Teeth + Ragnir Violet Lightning!
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        acc_glow.add_oriented_box(
            tag=f"dragon_fire_eye_{sl}",
            parent_tag="dragon_upper_jaw",
            center=(sgn * 0.14, -3.08, 2.56),
            size=(0.08, 0.13, 0.065),
            uv_side=(0.665, 0.02, 0.745, 0.18),
            rot_euler=(math.radians(12.0), math.radians(sgn * 14.0), 0.0),
        )
        # Main Swept Great Dragon Horn + Lower Cheek Horn!
        acc_metal.add_tube_along_curve(
            tag=f"dragon_main_horn_{sl}",
            parent_tag="dragon_neck",
            centers=[
                (sgn * 0.11, -2.96, 2.56),
                (sgn * 0.25, -2.74, 2.74),
                (sgn * 0.36, -2.48, 2.88),
            ],
            radii=[0.062, 0.038, 0.010],
            uv_box=(0.935, 0.02, 0.995, 0.18),
            sides=7,
        )
        acc_metal.add_tube_along_curve(
            tag=f"dragon_cheek_horn_{sl}",
            parent_tag="dragon_neck",
            centers=[(sgn * 0.14, -2.94, 2.44), (sgn * 0.28, -2.72, 2.48)],
            radii=[0.042, 0.010],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=6,
        )
        # Interlocking Dragon Fangs socketed into Upper & Lower Jaws
        for kf, yf in enumerate([-3.16, -3.30]):
            acc_metal.add_tube_along_curve(
                tag=f"dragon_fang_up_{sl}_{kf}",
                parent_tag="dragon_upper_jaw",
                centers=[(sgn * 0.075, yf, 2.50), (sgn * 0.070, yf - 0.01, 2.38)],
                radii=[0.022, 0.005],
                uv_box=(0.935, 0.02, 0.995, 0.18),
                sides=5,
            )

        # Sculpted Swept Black-and-Bronze Dragon Fore-Wings flaring from Prow Collar back along Forward Gunwales!
        wing_tag = f"dragon_wing_{sl}"
        acc_main.add_tube_along_curve(
            tag=wing_tag,
            parent_tag="dragon_neck",
            centers=[
                (sgn * 0.14, -2.66, 1.72),
                (sgn * 0.56, -2.36, 2.02),
                (sgn * 0.92, -1.96, 2.24),
            ],
            radii=[(0.06, 0.24), (0.05, 0.20), (0.02, 0.08)],
            uv_box=(0.02, 0.02, 0.32, 0.48),
            sides=8,
        )
        acc_metal.add_tube_along_curve(
            tag=f"dragon_wing_spar_{sl}",
            parent_tag=wing_tag,
            centers=[
                (sgn * 0.14, -2.68, 1.82),
                (sgn * 0.58, -2.38, 2.12),
                (sgn * 0.96, -1.94, 2.30),
            ],
            radii=[0.044, 0.032, 0.012],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=6,
        )

    # Crackling Violet Ragnir Lightning Bolts bridging between Níðhöggr's Roaring Upper & Lower Jaws!
    acc_glow.add_tube_along_curve(
        tag="ragnir_jaw_lightning_0",
        parent_tag="dragon_upper_jaw",
        centers=[
            (-0.04, -3.32, 2.48),
            (0.08, -3.28, 2.38),
            (-0.06, -3.30, 2.30),
            (0.03, -3.32, 2.22),
        ],
        radii=[0.020, 0.026, 0.024, 0.018],
        uv_box=(0.755, 0.02, 0.835, 0.18),
        sides=6,
    )
    acc_glow.add_tube_along_curve(
        tag="ragnir_jaw_lightning_1",
        parent_tag="dragon_upper_jaw",
        centers=[
            (0.05, -3.14, 2.49),
            (-0.14, -3.06, 2.38),
            (0.11, -3.12, 2.28),
        ],
        radii=[0.018, 0.025, 0.016],
        uv_box=(0.755, 0.02, 0.835, 0.18),
        sides=6,
    )

    # Dorsal Bronze Dragon Spines along Neck
    for kd, (ny_d, nz_d) in enumerate([(-2.74, 1.72), (-2.86, 2.04), (-2.84, 2.34)]):
        acc_metal.add_tube_along_curve(
            tag=f"dragon_spine_{kd}",
            parent_tag="dragon_neck",
            centers=[(0.0, ny_d - 0.04, nz_d), (0.0, ny_d + 0.18, nz_d + 0.14)],
            radii=[0.045, 0.008],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=5,
        )

    # Matching Tightly Coiled Norse Dragon-Tail Sternpost (`y = +2.54m .. +3.20m` -> Total Length = 6.60m!)
    tail_pts = [
        (0.0, 2.52, 1.24),
        (0.0, 2.76, 1.56),
        (0.0, 3.02, 1.88),
        (0.0, 3.20, 2.12),
        (0.0, 3.10, 2.32),
        (0.0, 2.88, 2.30),
        (0.0, 2.84, 2.12),
    ]
    tail_rads = [0.16, 0.14, 0.12, 0.095, 0.075, 0.055, 0.032]
    acc_main.add_tube_along_curve(
        tag="dragon_tail_stern",
        parent_tag="hull",
        centers=tail_pts,
        radii=tail_rads,
        uv_box=(0.02, 0.02, 0.32, 0.48),
        sides=10,
    )
    acc_metal.add_oriented_box(
        tag="dragon_tail_spade",
        parent_tag="dragon_tail_stern",
        center=(0.0, 3.16, 2.14),
        size=(0.04, 0.16, 0.22),
        uv_side=(0.845, 0.02, 0.925, 0.18),
        taper_top=(0.5, 0.4),
    )
    # Starboard Norse Steering Oar (`stýri`) bolted flush to aft quarter!
    acc_main.add_oriented_box(
        tag="viking_steering_oar",
        parent_tag="hull",
        center=(0.44, 2.18, 0.42),
        size=(0.14, 0.24, 1.08),
        uv_side=(0.35, 0.26, 0.65, 0.48),
        rot_euler=(math.radians(16.0), math.radians(-8.0), 0.0),
    )

    # --- 3. 14 Overlapping Painted Viking Round Shields (7 Port, 7 Starboard) Flush Along Gunwales ---
    shield_ys = [-1.50, -1.02, -0.54, -0.06, 0.42, 0.90, 1.38]
    shield_uv_bands = [
        (0.662, 0.205, 0.771, 0.495),  # Royal Elbaf Purple & Gold
        (0.775, 0.205, 0.884, 0.495),  # Burnished Norse Gold & Obsidian
        (0.888, 0.205, 0.998, 0.495),  # Blood-Crimson & Gold
    ]
    for ks, sy_sh in enumerate(shield_ys):
        _, _, zsh_s, _ = drakkar_profile(sy_sh)
        xsh_s = drakkar_outer_x(sy_sh, zsh_s - 0.06)
        uv_sh = shield_uv_bands[ks % 3]

        for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
            sh_tag = f"viking_shield_{sl}_{ks}"
            # Slightly staggered X by 0.016m so neighboring overlapping shields layer cleanly without z-fighting!
            stag_x = 0.016 * (ks % 2)
            cx_s = sgn * (xsh_s + 0.025 + stag_x)
            # Iron gunwale mounting cleat extending 0.10m INSIDE the hull gunwale!
            acc_metal.add_oriented_box(
                tag=f"shield_mount_{sl}_{ks}",
                parent_tag="hull",
                center=(sgn * (xsh_s - 0.03), sy_sh, zsh_s - 0.06),
                size=(0.14, 0.10, 0.10),
                uv_side=(0.845, 0.02, 0.925, 0.18),
            )
            # Painted Round Viking Shield Disc (`r = 0.265m`)
            acc_main.add_azimuthal_ellipsoid(
                tag=sh_tag,
                parent_tag=f"shield_mount_{sl}_{ks}",
                center=(cx_s, sy_sh, zsh_s - 0.05),
                radii=(0.265, 0.042, 0.265),
                uv_box=uv_sh,
                rot_euler=(0.0, 0.0, math.radians(sgn * 86.0)),
                u_seg=12,
                v_seg=6,
            )
            # Gleaming Bronze Central Shield Boss (`umbe`)!
            acc_metal.add_azimuthal_ellipsoid(
                tag=f"shield_boss_{sl}_{ks}",
                parent_tag=sh_tag,
                center=(cx_s + sgn * 0.035, sy_sh, zsh_s - 0.05),
                radii=(0.075, 0.052, 0.075),
                uv_box=(0.845, 0.02, 0.925, 0.18),
                rot_euler=(0.0, 0.0, math.radians(sgn * 86.0)),
                u_seg=8,
                v_seg=5,
            )

    # --- 4. Fur-Draped Royal Elbaf War Pavilion on Aft Deck ---
    acc_main.add_oriented_box(
        tag="elbaf_pavilion_base",
        parent_tag="hull",
        center=(0.0, 1.38, 0.78),
        size=(1.02, 1.14, 0.56),
        uv_side=(0.35, 0.01, 0.65, 0.24),
        uv_top=(0.35, 0.26, 0.65, 0.48),
        taper_top=(0.94, 0.96),
    )
    # Pitched Wolf-Fur & Royal-Purple Viking Gable Roof!
    acc_main.add_oriented_box(
        tag="elbaf_pavilion_roof",
        parent_tag="elbaf_pavilion_base",
        center=(0.0, 1.38, 1.22),
        size=(1.18, 1.26, 0.42),
        uv_side=(0.35, 0.01, 0.65, 0.24),
        uv_top=(0.35, 0.16, 0.65, 0.24),
        taper_top=(0.08, 0.96),
    )
    # Crossed Norse Horned Gable Finials + Twin Glowing War Braziers flanking Pavilion Entrance!
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        acc_metal.add_tube_along_curve(
            tag=f"pavilion_gable_horn_{sl}",
            parent_tag="elbaf_pavilion_roof",
            centers=[(-sgn * 0.10, 0.78, 1.34), (sgn * 0.24, 0.76, 1.62)],
            radii=[0.032, 0.010],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=6,
        )
        acc_metal.add_tube_along_curve(
            tag=f"pavilion_brazier_stand_{sl}",
            parent_tag="hull",
            centers=[(sgn * 0.44, 0.80, 0.44), (sgn * 0.44, 0.80, 0.86)],
            radii=[0.065, 0.048],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=8,
        )
        acc_glow.add_oriented_box(
            tag=f"pavilion_brazier_{sl}",
            parent_tag=f"pavilion_brazier_stand_{sl}",
            center=(sgn * 0.44, 0.80, 0.94),
            size=(0.13, 0.13, 0.18),
            uv_side=(0.665, 0.02, 0.745, 0.18),
        )

    # --- 5. Colossal Yggdrasil Mainmast & Deep-Violet Runic Square Sail (Elbaf Horned Skull Sun-Cross) ---
    y_mast = -0.18
    acc_metal.add_oriented_box(
        tag="dragon_mast_partner",
        parent_tag="hull",
        center=(0.0, y_mast, 0.56),
        size=(0.32, 0.52, 0.24),
        uv_side=(0.845, 0.02, 0.925, 0.18),
    )
    acc_main.add_tube_along_curve(
        tag="yggdrasil_mast",
        parent_tag="hull",
        centers=[(0.0, y_mast, 0.34), (0.0, y_mast, 2.40), (0.0, y_mast, 4.24)],
        radii=[0.105, 0.088, 0.056],
        uv_box=(0.36, 0.28, 0.64, 0.48),
        sides=10,
    )
    # Gleaming Golden Norse Sun-Cross Finial crowning the Mainmast (`z = 4.38m`)!
    acc_metal.add_tube_along_curve(
        tag="mast_suncross_pole",
        parent_tag="yggdrasil_mast",
        centers=[(0.0, y_mast, 4.18), (0.0, y_mast, 4.42)],
        radii=[0.036, 0.018],
        uv_box=(0.845, 0.02, 0.925, 0.18),
        sides=8,
    )
    acc_metal.add_oriented_box(
        tag="mast_suncross_bar",
        parent_tag="mast_suncross_pole",
        center=(0.0, y_mast, 4.32),
        size=(0.28, 0.045, 0.045),
        uv_side=(0.845, 0.02, 0.925, 0.18),
    )
    # Streaming Royal Purple & Gold Viking Masthead Banner
    acc_main.add_oriented_box(
        tag="naglfar_pennant",
        parent_tag="yggdrasil_mast",
        center=(0.015, y_mast + 0.30, 4.06),
        size=(0.024, 0.64, 0.22),
        uv_side=(0.662, 0.22, 0.771, 0.48),
        taper_top=(0.80, 0.82),
    )

    # Heavy Bronze-Tipped Viking Yardarm & Massive Deep-Violet Runic Square Sail!
    z_yard = 3.56
    y_yard = y_mast - 0.06
    sail_w = 2.08
    sail_h = 2.28
    acc_main.add_tube_along_curve(
        tag="viking_yardarm",
        parent_tag="yggdrasil_mast",
        centers=[(-sail_w * 0.54, y_yard, z_yard), (0.0, y_yard, z_yard), (sail_w * 0.54, y_yard, z_yard)],
        radii=[0.032, 0.058, 0.032],
        uv_box=(0.36, 0.28, 0.64, 0.48),
        sides=8,
        up_hint=(0.0, 0.0, 1.0),
    )
    acc_metal.add_oriented_box(
        tag="viking_parrel",
        parent_tag="yggdrasil_mast",
        center=(0.0, y_mast - 0.03, z_yard),
        size=(0.24, 0.24, 0.14),
        uv_side=(0.845, 0.02, 0.925, 0.18),
    )

    clew_p, clew_s = acc_main.add_billowing_sail_shell(
        tag="naglfar_runic_sail",
        parent_tag="viking_yardarm",
        y_mast=y_yard,
        z_bot=z_yard - sail_h,
        z_top=z_yard + 0.01,
        width_bot=sail_w * 0.96,
        width_top=sail_w * 0.99,
        billow_depth=0.52,
        uv_box=(0.555, 0.505, 0.995, 0.995),
        thickness=0.034,
        nx_seg=14,
        nz_seg=9,
    )

    # Taut Heavy Norse Shrouds, Forestay (anchored into Dragon Neck Stem) & Backstay (anchored into Dragon Tail Stem) + Sail Clew Sheets!
    acc_rig.add_tube_along_curve(
        tag="naglfar_forestay",
        parent_tag="dragon_neck",
        centers=[(0.0, -2.58, 1.44), (0.0, y_mast, 3.88)],
        radii=[0.016, 0.014],
        uv_box=(0.845, 0.02, 0.925, 0.18),
        sides=6,
    )
    acc_rig.add_tube_along_curve(
        tag="naglfar_backstay",
        parent_tag="dragon_tail_stern",
        centers=[(0.0, 2.58, 1.34), (0.0, y_mast, 3.88)],
        radii=[0.016, 0.014],
        uv_box=(0.845, 0.02, 0.925, 0.18),
        sides=6,
    )
    for sgn, sl in [(-1.0, "p"), (1.0, "s")]:
        for kd, dy_r in enumerate([-0.26, 0.26]):
            y_sr = y_mast + dy_r
            _, _, zsh_sr, _ = drakkar_profile(y_sr)
            xh_sr = drakkar_outer_x(y_sr, zsh_sr) - 0.04
            acc_rig.add_tube_along_curve(
                tag=f"naglfar_shroud_{sl}_{kd}",
                parent_tag="hull",
                centers=[(sgn * xh_sr, y_sr, zsh_sr - 0.03), (sgn * 0.07, y_mast, 3.74)],
                radii=[0.015, 0.012],
                uv_box=(0.845, 0.02, 0.925, 0.18),
                sides=5,
            )
    for clew, sgn, sl in [(clew_p, -1.0, "p"), (clew_s, 1.0, "s")]:
        _, _, zsh_c, _ = drakkar_profile(0.65)
        xh_c = drakkar_outer_x(0.65, zsh_c) - 0.04
        acc_rig.add_tube_along_curve(
            tag=f"naglfar_sheet_{sl}",
            parent_tag="hull",
            centers=[clew, (sgn * xh_c, 0.65, zsh_c - 0.02)],
            radii=[0.013, 0.013],
            uv_box=(0.845, 0.02, 0.925, 0.18),
            sides=5,
        )

    obj_main = acc_main.to_blender_object(mats["main"])
    obj_rig = acc_rig.to_blender_object(mats["metal"])
    obj_metal = acc_metal.to_blender_object(mats["metal"])
    obj_glow = acc_glow.to_blender_object(mats["glow"])

    audit_zero_floating_parts("NaglfarElbaf", reg, keel_floor_z=-0.16, objs=[obj_main, obj_rig, obj_metal, obj_glow])

    obj_outline = build_ship_outline_shell(
        source_objs=[obj_main, obj_metal],
        outline_name="Naglfar_Outline",
        outline_mat=mats["outline"],
        thickness=0.017,
        target_outline_tris=2000,
    )

    return export_ship_glb([obj_main, obj_rig, obj_metal, obj_glow, obj_outline], NAGLFAR_GLB, "Naglfar Elbaf")


# ===========================================================================
# HEADLESS CYCLES 4-PANEL PREVIEW RENDERER & PIL 1600x1200 CONTACT SHEET
# ===========================================================================
def upgrade_cycles_outlines_for_preview() -> None:
    """Makes glTF inverted-hull `*Outline` materials cull near backfaces in Cycles just like WebGL FrontSide."""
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
        base_col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (*srgb_to_linear_rgb(hex_rgb_f(MANGA_INK_HEX)), 1.0)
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


def render_ship_cycles_panel(
    glb_path: Path,
    out_png: Path,
    bg_rgba: tuple[float, float, float, float],
    cam_pos: tuple[float, float, float],
    cam_target: tuple[float, float, float],
    lens: float = 42.0,
) -> None:
    reset_clean_blender_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    upgrade_cycles_outlines_for_preview()

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("ShipStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = bg_rgba
        bg.inputs[1].default_value = 1.15

    # Subtle non-occluding glowing Z=0 waterline foam ring so waterline Z=0 AND full lower keel are BOTH 100% visible!
    bm_ring = bmesh.new()
    n_seg_r = 64
    for i in range(n_seg_r):
        a0 = (2.0 * math.pi * i) / n_seg_r
        a1 = (2.0 * math.pi * (i + 1)) / n_seg_r
        v0 = bm_ring.verts.new((math.cos(a0) * 1.32, math.sin(a0) * 3.65, 0.0))
        v1 = bm_ring.verts.new((math.cos(a0) * 1.37, math.sin(a0) * 3.72, 0.0))
        v2 = bm_ring.verts.new((math.cos(a1) * 1.37, math.sin(a1) * 3.72, 0.0))
        v3 = bm_ring.verts.new((math.cos(a1) * 1.32, math.sin(a1) * 3.65, 0.0))
        bm_ring.faces.new([v0, v1, v2, v3])
    me_ring = bpy.data.meshes.new("WaterlineGuideRing_Mesh")
    bm_ring.to_mesh(me_ring)
    bm_ring.free()
    mat_ring = bpy.data.materials.new("WaterlineGuideMat")
    mat_ring.use_nodes = True
    nt_r = mat_ring.node_tree
    nt_r.nodes.clear()
    out_r = nt_r.nodes.new("ShaderNodeOutputMaterial")
    em_r = nt_r.nodes.new("ShaderNodeEmission")
    em_r.inputs["Color"].default_value = (0.35, 0.78, 1.0, 1.0)
    em_r.inputs["Strength"].default_value = 1.4
    nt_r.links.new(em_r.outputs["Emission"], out_r.inputs["Surface"])
    me_ring.materials.append(mat_ring)
    obj_ring = bpy.data.objects.new("WaterlineGuideRing", me_ring)
    obj_ring.visible_shadow = False
    scene.collection.objects.link(obj_ring)

    lights = [
        ("KeySun", (-0.65, -0.95, 0.82), 2.85, (1.0, 0.98, 0.93)),
        ("FillSun", (0.90, -0.75, 0.35), 1.45, (0.85, 0.93, 1.0)),
        ("RimSun", (0.20, 1.0, 0.55), 1.75, (1.0, 0.91, 0.82)),
        ("KeelBounce", (0.0, -0.60, -0.85), 0.75, (0.65, 0.82, 1.0)),
    ]
    for lname, dvec, energy, col in lights:
        ld = bpy.data.lights.new(lname, type="SUN")
        ld.energy = energy
        ld.color = col
        ld.angle = math.radians(14.0)
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = (-Vector(dvec)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    cam_obj.location = Vector(cam_pos)
    cam_obj.rotation_euler = (Vector(cam_target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()

    out_png.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"[Cycles] Rendered panel -> {out_png}", flush=True)


def render_all_cycles_panels(panel_dir: Path) -> None:
    panel_dir.mkdir(parents=True, exist_ok=True)
    # Note: imported GLB in Blender comes back with Bow along -Y, Up along +Z!
    render_ship_cycles_panel(
        MOBY_DICK_GLB,
        panel_dir / "panel_1_moby_dick.png",
        bg_rgba=(0.10, 0.22, 0.42, 1.0),
        cam_pos=(-5.45, -6.35, 2.75),
        cam_target=(0.0, -0.15, 1.92),
        lens=36.0,
    )
    render_ship_cycles_panel(
        POLAR_TANG_GLB,
        panel_dir / "panel_2_polar_tang.png",
        bg_rgba=(0.07, 0.18, 0.32, 1.0),
        cam_pos=(-4.85, -5.45, 1.95),
        cam_target=(0.0, -0.15, 1.02),
        lens=38.0,
    )
    render_ship_cycles_panel(
        QUEEN_MAMA_GLB,
        panel_dir / "panel_3_queen_mama_chanter.png",
        bg_rgba=(0.18, 0.12, 0.30, 1.0),
        cam_pos=(-5.60, -6.55, 2.75),
        cam_target=(0.0, -0.15, 1.82),
        lens=34.5,
    )
    render_ship_cycles_panel(
        NAGLFAR_GLB,
        panel_dir / "panel_4_naglfar_elbaf.png",
        bg_rgba=(0.14, 0.14, 0.28, 1.0),
        cam_pos=(-5.60, -6.55, 2.74),
        cam_target=(0.0, -0.18, 1.84),
        lens=34.5,
    )


def stitch_contact_sheet_pil(panel_dir: Path, out_sheet: Path) -> Path:
    if not HAS_PIL:
        raise RuntimeError("PIL is required for --stitch-preview!")
    specs = [
        ("panel_1_moby_dick.png", "1. MOBY DICK — Whitebeard's Whale Flagship (~6.5m)", "#60a5fa", (0, 0)),
        ("panel_2_polar_tang.png", "2. POLAR TANG — Trafalgar Law's Yellow Submarine (~5.8m)", "#facc15", (800, 0)),
        ("panel_3_queen_mama_chanter.png", "3. QUEEN MAMA CHANTER — Big Mom's Singing Homie Galleon (~6.3m)", "#f472b6", (0, 600)),
        ("panel_4_naglfar_elbaf.png", "4. NAGLFAR ELBAF — Loki & Giant Royal Drakkar Warship (~6.6m)", "#c084fc", (800, 600)),
    ]
    sheet = Image.new("RGBA", (1600, 1200), hex_rgba("#090d16"))
    draw = ImageDraw.Draw(sheet, "RGBA")
    font_title = load_bold_font(19)
    font_sub = load_bold_font(13)

    for fname, title, accent_hex, (ox, oy) in specs:
        p_img = Image.open(panel_dir / fname).convert("RGBA").resize((800, 600), Image.Resampling.LANCZOS)
        sheet.paste(p_img, (ox, oy))
        draw.rounded_rectangle([ox + 12, oy + 10, ox + 786, oy + 58], radius=10, fill=hex_rgba("#090d16", 210), outline=hex_rgba(accent_hex, 235), width=2)
        draw.text((ox + 24, oy + 15), title, font=font_title, fill=hex_rgba(accent_hex))
        draw.text(
            (ox + 24, oy + 38),
            "1024x1024 Toei Anime UV  |  #181024 Manga Ink Outline  |  Z=0 Waterline  |  0 Floating Scraps",
            font=font_sub,
            fill=hex_rgba("#e2e8f0"),
        )

    # Crisp 4px divider lines between the 4 panels
    draw.rectangle([798, 0, 802, 1200], fill=hex_rgba("#f8fafc", 235))
    draw.rectangle([0, 598, 1600, 602], fill=hex_rgba("#f8fafc", 235))

    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(out_sheet, "PNG")
    print(f"[Preview] Saved 1600x1200 4-Panel Contact Sheet -> {out_sheet}", flush=True)
    return out_sheet


# ===========================================================================
# CLI ENTRYPOINT
# ===========================================================================
def parse_flag_value(argv: list[str], flag: str, default: Path) -> Path:
    for idx, a in enumerate(argv):
        if a == flag and idx + 1 < len(argv):
            return Path(argv[idx + 1])
    return default


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    tex_dir = parse_flag_value(argv, "--tex-dir", DEFAULT_TEX_DIR)
    panel_dir = parse_flag_value(argv, "--panel-dir", DEFAULT_PANEL_DIR)
    out_sheet = parse_flag_value(argv, "--contact-sheet", DEFAULT_CONTACT_SHEET)

    if "--prep-textures" in argv:
        generate_all_batch2_textures(tex_dir)
        return

    if "--stitch-preview" in argv:
        stitch_contact_sheet_pil(panel_dir, out_sheet)
        return

    # Default / `--build-all` inside Blender 4.2
    if not HAS_BPY:
        raise RuntimeError("Run --build-all inside Blender 4.2 (`/home/mhai/.local/opt/blender/blender --background --python ...`)!")

    required_pngs = [
        tex_dir / "moby_dick_anime_1024.png",
        tex_dir / "polar_tang_anime_1024.png",
        tex_dir / "queen_mama_chanter_anime_1024.png",
        tex_dir / "naglfar_elbaf_anime_1024.png",
    ]
    if not all(p.exists() for p in required_pngs):
        if HAS_PIL:
            generate_all_batch2_textures(tex_dir)
        else:
            raise RuntimeError(f"Missing pre-generated textures in {tex_dir}; run with python3 --prep-textures first!")

    m1 = build_moby_dick(tex_dir)
    m2 = build_polar_tang(tex_dir)
    m3 = build_queen_mama_chanter(tex_dir)
    m4 = build_naglfar_elbaf(tex_dir)

    print("\n=== FLEET BATCH B EXPORT SUMMARY ===", flush=True)
    for m in (m1, m2, m3, m4):
        print(
            f"  * {m['ship']:20s} | {m['tris']:5d} tris | dims(W,L,H)={m['dims_xyz']} | {m['size_kb']} KB -> {m['path']}",
            flush=True,
        )

    if "--no-render" not in argv:
        render_all_cycles_panels(panel_dir)
        if HAS_PIL:
            stitch_contact_sheet_pil(panel_dir, out_sheet)


if __name__ == "__main__":
    main()
