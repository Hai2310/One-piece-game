#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Rob Lucci (CP0 · Neko Neko no Mi, Model: Leopard) 3D Builder
===================================================================================
Blender 4.2.23 LTS procedural sculptor, high-res PIL texture generator, humanoid rigger,
animator, Draco+WebP GLB exporter, and Cycles visual QA / portrait renderer.

Outputs:
  1. public/models/heroes/lucci_base.glb      — Rob Lucci (CP0 Base + Hattori)
  2. public/models/heroes/lucci_hybrid.glb    — Rob Lucci (Rokushiki Leopard Hybrid)
  3. public/models/heroes/lucci_awakened.glb  — Rob Lucci (Awakened Leopard · Egghead Ep. 1100)
  4. /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/rob_lucci_all_3_forms_qa.png
  5. public/assets/portraits/lucci_cp0.jpg
  6. public/assets/portraits/forms/lucci_hybrid.jpg
  7. public/assets/portraits/forms/lucci_awakened.jpg

Coordinate Convention (matches luffy_post_ts.glb / sanji_fishman.glb / loki_base.glb):
  Blender Z-up: -Y = Front, +Y = Back, +Z = Up, +X = Anatomical Left (Viewer Right).
  glTF export (export_yup=True) maps Blender (X, Y, Z) -> glTF (X, Z, -Y), so Front = +Z, Up = +Y, Feet = Y=0.

Usage:
  /home/mhai/.local/bin/blender --background --python scripts/build_rob_lucci_3d.py
  python3 scripts/build_rob_lucci_3d.py --gen-textures <out_dir>
  python3 scripts/build_rob_lucci_3d.py --compose-qa <tmp_dir> <qa_out>
  python3 scripts/build_rob_lucci_3d.py --compose-portrait <form> <raw_png> <jpg_out>
"""

from __future__ import annotations

import math
import os
import random
import subprocess
import sys
import time
from pathlib import Path
from typing import Callable, Sequence

REPO_ROOT = Path("/home/mhai/One piece game")
HERO_OUT_DIR = REPO_ROOT / "public" / "models" / "heroes"
PORTRAIT_BASE = REPO_ROOT / "public" / "assets" / "portraits" / "lucci_cp0.jpg"
PORTRAIT_HYBRID = REPO_ROOT / "public" / "assets" / "portraits" / "forms" / "lucci_hybrid.jpg"
PORTRAIT_AWAKENED = REPO_ROOT / "public" / "assets" / "portraits" / "forms" / "lucci_awakened.jpg"
QA_CONTACT_OUT = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/rob_lucci_all_3_forms_qa.png"
)
SCRATCH_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/eb401da9-b061-45e1-8442-823aba2d3eb7/scratch/lucci_build"
)
TEX_DIR = SCRATCH_DIR / "textures"
RAW_RENDER_DIR = SCRATCH_DIR / "renders"


# ============================================================================
# SECTION 1 — HIGH-RES PROCEDURAL PIL TEXTURE & IMAGE COMPOSITING (sys python3)
# ============================================================================

def _draw_wrapped_rosette(
    draw,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    angle: float,
    rng: random.Random,
    w: int,
    h: int,
    outer_col: tuple[int, int, int],
    inner_col: tuple[int, int, int],
    is_solid: bool = False,
) -> None:
    """Draw a crisp anime-style leopard rosette (broken crescent lobes + warm amber core), wrapped seamlessly."""
    ca = math.cos(angle)
    sa = math.sin(angle)

    def xform(lx: float, ly: float, ox: float, oy: float) -> tuple[float, float]:
        return (cx + ox + lx * ca - ly * sa, cy + oy + lx * sa + ly * ca)

    # Pre-generate rosette geometry once
    if is_solid:
        pts_local = []
        n = 14
        for i in range(n):
            th = math.tau * i / n
            j = 0.86 + 0.24 * math.sin(th * 2.0 + angle) + rng.uniform(-0.08, 0.08)
            pts_local.append((math.cos(th) * rx * j, math.sin(th) * ry * j))
        for ox in (-w, 0, w):
            for oy in (-h, 0, h):
                if -rx * 2 <= cx + ox <= w + rx * 2 and -ry * 2 <= cy + oy <= h + ry * 2:
                    draw.polygon([xform(px, py, ox, oy) for px, py in pts_local], fill=outer_col)
        return

    # Inner amber core polygon (slightly fuller warm center)
    core_local = []
    n_core = 18
    for i in range(n_core):
        th = math.tau * i / n_core
        j = 0.66 + 0.08 * math.cos(th * 3.0 + angle)
        core_local.append((math.cos(th) * rx * j, math.sin(th) * ry * j))

    # 2 to 4 sleek curved tapering crescent hook petals forming authentic anime leopard rosettes
    n_lobes = rng.choice([2, 3, 3, 4])
    base_th = rng.uniform(0.0, math.tau)
    lobes_local = []
    for k in range(n_lobes):
        a0 = base_th + math.tau * k / n_lobes + rng.uniform(-0.14, 0.14)
        span = (math.tau / n_lobes) * rng.uniform(0.68, 0.86)
        thick_mid = rng.uniform(0.30, 0.42)
        outer_arc = []
        inner_arc = []
        steps = 12
        for s in range(steps + 1):
            u = s / steps
            th = a0 + span * u
            taper = math.sin(math.pi * u) ** 0.72
            r_in = 0.54 + 0.07 * (1.0 - taper)
            r_out = r_in + thick_mid * (0.14 + 0.92 * taper)
            outer_arc.append((math.cos(th) * rx * r_out, math.sin(th) * ry * r_out))
            inner_arc.append((math.cos(th) * rx * r_in, math.sin(th) * ry * r_in))
        lobes_local.append(outer_arc + list(reversed(inner_arc)))

    for ox in (-w, 0, w):
        for oy in (-h, 0, h):
            if -rx * 2.2 <= cx + ox <= w + rx * 2.2 and -ry * 2.2 <= cy + oy <= h + ry * 2.2:
                draw.polygon([xform(px, py, ox, oy) for px, py in core_local], fill=inner_col)
                for lobe in lobes_local:
                    draw.polygon([xform(px, py, ox, oy) for px, py in lobe], fill=outer_col)


def _scatter_rosettes(
    draw,
    w: int,
    h: int,
    seed: int,
    outer_col: tuple[int, int, int],
    inner_col: tuple[int, int, int],
    count_big: int = 86,
    count_small: int = 70,
    radius_range: tuple[float, float] = (38.0, 62.0),
    exclude_fn: Callable[[float, float], bool] | None = None,
    wrap_y: bool = True,
) -> None:
    rng = random.Random(seed)
    placed: list[tuple[float, float, float]] = []

    def dist_sq(x1: float, y1: float, x2: float, y2: float) -> float:
        dx = abs(x1 - x2)
        dx = min(dx, w - dx)
        dy = abs(y1 - y2)
        if wrap_y:
            dy = min(dy, h - dy)
        return dx * dx + dy * dy

    for _ in range(count_big * 14):
        if len(placed) >= count_big:
            break
        cx = rng.uniform(0, w)
        cy = rng.uniform(0, h)
        if exclude_fn and exclude_fn(cx / w, cy / h):
            continue
        r = rng.uniform(radius_range[0], radius_range[1])
        ok = True
        for px, py, pr in placed:
            min_d = (r + pr) * 1.18
            if dist_sq(cx, cy, px, py) < min_d * min_d:
                ok = False
                break
        if not ok:
            continue
        placed.append((cx, cy, r))
        rx = r * rng.uniform(0.92, 1.24)
        ry = r * rng.uniform(0.84, 1.10)
        _draw_wrapped_rosette(
            draw, cx, cy, rx, ry, rng.uniform(0, math.tau), rng, w, h if wrap_y else h * 8,
            outer_col, inner_col, is_solid=False,
        )

    small_placed = 0
    for _ in range(count_small * 16):
        if small_placed >= count_small:
            break
        cx = rng.uniform(0, w)
        cy = rng.uniform(0, h)
        if exclude_fn and exclude_fn(cx / w, cy / h):
            continue
        r = rng.uniform(radius_range[0] * 0.28, radius_range[0] * 0.50)
        ok = True
        for px, py, pr in placed:
            min_d = (r + pr) * 1.06
            if dist_sq(cx, cy, px, py) < min_d * min_d:
                ok = False
                break
        if not ok:
            continue
        placed.append((cx, cy, r))
        small_placed += 1
        _draw_wrapped_rosette(
            draw, cx, cy, r * rng.uniform(0.85, 1.35), r * rng.uniform(0.75, 1.15),
            rng.uniform(0, math.tau), rng, w, h if wrap_y else h * 8,
            outer_col, inner_col, is_solid=True,
        )


def _draw_flame_band(
    draw,
    w: int,
    y_center: float,
    band_half_h: float,
    amp_up: float,
    amp_down: float,
    freq: int,
    phase: float,
    fill_col: tuple[int, int, int],
    rim_col: tuple[int, int, int] | None = None,
    rim_px: int = 5,
    direction_bias: float = 0.62,
) -> None:
    """Draw a fluid, curved, calligraphic Oda anime flame tattoo band seamlessly wrapping X=[0, w]."""
    steps = freq * 48
    top_pts = []
    bot_pts = []
    for i in range(steps + 1):
        u = i / steps
        th = math.tau * freq * u + phase
        # Smooth skewed wave with graceful sweeping S-hook tips
        s1 = math.sin(th + direction_bias * math.sin(th))
        s2 = math.sin(th * 2.0 + 0.85) * 0.34
        s3 = math.cos(th * 3.0 - 0.40) * 0.14
        val_up = max(0.0, (s1 * 0.68 + s2 + s3 + 0.28) / 1.45)
        tongue_up = (val_up ** 1.65) * 1.25
        curl_x_up = math.sin(th * 1.0 + 0.9) * (amp_up * 0.16) * (val_up ** 1.8)
        sd1 = -math.sin(th - 0.55 - direction_bias * 0.6 * math.sin(th))
        val_dn = max(0.0, (sd1 * 0.62 + math.cos(th * 2.0 + 0.4) * 0.28 + 0.24) / 1.35)
        tongue_dn = (val_dn ** 1.55) * 1.18
        curl_x_dn = -math.sin(th + 0.4) * (amp_down * 0.14) * (val_dn ** 1.7)
        x = u * w
        top_pts.append((x + curl_x_up, y_center - band_half_h - amp_up * tongue_up))
        bot_pts.append((x + curl_x_dn, y_center + band_half_h + amp_down * tongue_dn))

    poly = top_pts + list(reversed(bot_pts))
    if rim_col is not None and rim_px > 0:
        rim_top = [(x, y - rim_px) for x, y in top_pts]
        rim_bot = [(x, y + rim_px) for x, y in bot_pts]
        draw.polygon(rim_top + list(reversed(rim_bot)), fill=rim_col)
    draw.polygon(poly, fill=fill_col)


def _draw_bezier_stroke(
    draw,
    ctrl: list[tuple[float, float]],
    color: tuple[int, int, int],
    w_start: float,
    w_mid: float,
    w_end: float,
    steps: int = 28,
) -> None:
    """Draw a smooth tapered calligraphic anime ink curve using quadratic/cubic interpolation."""
    pts = []
    n = len(ctrl)
    for i in range(steps + 1):
        t = i / steps
        # De Casteljau evaluation
        cur = list(ctrl)
        while len(cur) > 1:
            cur = [((1 - t) * cur[k][0] + t * cur[k + 1][0], (1 - t) * cur[k][1] + t * cur[k + 1][1]) for k in range(len(cur) - 1)]
        pts.append(cur[0])
    left, right = [], []
    for i, (px, py) in enumerate(pts):
        t = i / steps
        p0 = pts[max(0, i - 1)]
        p1 = pts[min(steps, i + 1)]
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        ln = max(1e-5, math.hypot(dx, dy))
        nx, ny = -dy / ln, dx / ln
        hw = (w_start * (1 - 2 * t) + w_mid * (2 * t)) if t < 0.5 else (w_mid * (2 - 2 * t) + w_end * (2 * t - 1))
        hw *= 0.5
        left.append((px + nx * hw, py + ny * hw))
        right.append((px - nx * hw, py - ny * hw))
    draw.polygon(left + list(reversed(right)), fill=color)


def generate_all_textures(out_dir: Path) -> None:
    """Generate all crisp high-res anime textures using PIL (supersampled 2x -> LANCZOS)."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"[PIL] Generating high-res Rob Lucci anime textures in {out_dir} ...")

    # ------------------------------------------------------------------
    # 1. Base CP0 Suit Cloth (subtle anime fold shading + crisp double-breasted seams)
    # ------------------------------------------------------------------
    W = 1024
    img = Image.new("RGB", (W, W), (245, 247, 252))
    draw = ImageDraw.Draw(img)
    # Subtle vertical tailoring shading bands
    arr = np.array(img, dtype=np.float32)
    u = np.linspace(0, 1, W)[None, :]
    v = np.linspace(0, 1, W)[:, None]
    # Gentle cool slate ambient folds
    fold = 0.5 + 0.5 * np.sin(u * math.tau * 6.0)
    waist_ao = np.exp(-((v - 0.58) / 0.18) ** 2) * 8.0
    hem_grad = np.clip((v - 0.78) / 0.22, 0.0, 1.0) * 10.0
    arr[:, :, 0] -= fold * 6.0 + waist_ao * 1.1 + hem_grad * 1.1
    arr[:, :, 1] -= fold * 4.5 + waist_ao * 0.9 + hem_grad * 0.9
    arr[:, :, 2] -= fold * 1.5 + waist_ao * 0.3 + hem_grad * 0.2
    # Ultra-subtle woven pinstripe lines
    stripe = (np.sin(u * math.tau * 96.0) > 0.75).astype(np.float32) * 4.5
    arr[:, :, 0] -= stripe * 1.1
    arr[:, :, 1] -= stripe * 0.9
    arr[:, :, 2] -= stripe * 0.4
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(img)
    # Crisp tailoring seam ink lines (subtle cool grey)
    for sx in (0.18, 0.34, 0.50, 0.66, 0.82):
        x = int(sx * W)
        draw.line([(x, 40), (x, W - 40)], fill=(198, 206, 222), width=3)
    # Subtle lower flap pockets hint on front sides (u ~ 0.38, 0.62)
    for px in (0.37, 0.63):
        cx = int(px * W)
        draw.rectangle([cx - 52, int(0.67 * W), cx + 52, int(0.70 * W)], fill=(230, 235, 245), outline=(170, 180, 198), width=3)
    img.save(out_dir / "lucci_base_suit.png")

    # ------------------------------------------------------------------
    # 2. Base CP0 Flowing Cape / Coat (crisp vertical drape shading + gold trim border)
    # ------------------------------------------------------------------
    img = Image.new("RGB", (W, W), (246, 248, 253))
    arr = np.array(img, dtype=np.float32)
    pleat = 0.5 + 0.5 * np.cos(u * math.tau * 5.0)
    # Stronger pleat shadows toward lower hem
    pleat_amt = (1.0 - pleat) * (6.0 + 18.0 * v)
    arr[:, :, 0] -= pleat_amt * 1.15
    arr[:, :, 1] -= pleat_amt * 0.92
    arr[:, :, 2] -= pleat_amt * 0.42
    # Crisp CP0 dark-gold trim near bottom hem (v in [0.91, 0.97])
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, int(0.915 * W), W, int(0.930 * W)], fill=(38, 42, 56))
    draw.rectangle([0, int(0.930 * W), W, int(0.958 * W)], fill=(218, 174, 62))
    draw.rectangle([0, int(0.958 * W), W, int(0.968 * W)], fill=(38, 42, 56))
    # Subtle anime cel ink pleat crease lines
    for k in range(5):
        cx = int(((k + 0.5) / 5.0) * W)
        draw.line([(cx, int(0.18 * W)), (cx, int(0.90 * W))], fill=(184, 194, 214), width=3)
    img.save(out_dir / "lucci_base_cape.png")

    # ------------------------------------------------------------------
    # 3. Base Rob Lucci Skin Face shading map (crisp warm anime cel shading)
    # ------------------------------------------------------------------
    img = Image.new("RGB", (W, W), (236, 198, 170))
    arr = np.array(img, dtype=np.float32)
    # Front center is u=0.5, eyes around v=0.45, neck below v=0.80
    du = (u - 0.5) * 2.0
    # Soft side-jaw contour cel-shadow
    jaw_sh = np.clip((np.abs(du) - 0.34) / 0.28, 0.0, 1.0) * 16.0
    # Forehead hairline subtle shadow (under top hat!)
    hat_sh = np.clip((0.28 - v) / 0.22, 0.0, 1.0) * 24.0
    # Under-brow cool warm peach shadow
    brow_sh = np.exp(-((v - 0.42) / 0.045) ** 2) * np.exp(-(du / 0.34) ** 2) * 14.0
    # Cheek subtle warm blush/peach
    cheek = np.exp(-((v - 0.56) / 0.09) ** 2) * (
        np.exp(-((du - 0.20) / 0.11) ** 2) + np.exp(-((du + 0.20) / 0.11) ** 2)
    )
    arr[:, :, 0] -= jaw_sh * 0.85 + hat_sh * 0.90 + brow_sh * 0.85 - cheek * 6.0
    arr[:, :, 1] -= jaw_sh * 1.15 + hat_sh * 1.10 + brow_sh * 1.15 + cheek * 2.5
    arr[:, :, 2] -= jaw_sh * 1.10 + hat_sh * 1.00 + brow_sh * 1.05 + cheek * 4.0
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    img.save(out_dir / "lucci_base_face.png")

    # ------------------------------------------------------------------
    # 4. Hybrid Leopard Fur — Seamless Tileable Golden-Ochre Rosettes (2048 -> 1024)
    # ------------------------------------------------------------------
    S = 2048
    fur_h = Image.new("RGB", (S, S), (225, 165, 62))
    arr_h = np.array(fur_h, dtype=np.float32)
    us = np.linspace(0, 1, S)[None, :]
    vs = np.linspace(0, 1, S)[:, None]
    # Crisp subtle vertical anime fur sheen strokes (NOT muddy noise!)
    grain = np.sin(us * math.tau * 180.0 + np.sin(vs * math.tau * 22.0) * 1.4) * 5.0
    warm_band = np.sin(us * math.tau * 2.0) * 6.0
    arr_h[:, :, 0] += grain + warm_band
    arr_h[:, :, 1] += grain * 0.78 + warm_band * 0.72
    arr_h[:, :, 2] += grain * 0.30
    fur_h = Image.fromarray(np.clip(arr_h, 0, 255).astype(np.uint8), "RGB")
    dh = ImageDraw.Draw(fur_h)
    _scatter_rosettes(
        dh, S, S, seed=1101,
        outer_col=(26, 17, 10),
        inner_col=(186, 108, 28),
        count_big=92,
        count_small=78,
        radius_range=(46.0, 74.0),
        wrap_y=True,
    )
    fur_h.resize((1024, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_hybrid_fur.png")

    # ------------------------------------------------------------------
    # 5. Hybrid Leopard Torso (u=0.5 FRONT cream chest/abs, u=0/1 BACK canon 5-dot scar!)
    # ------------------------------------------------------------------
    th_img = Image.new("RGB", (S, S), (225, 165, 62))
    arr_t = np.array(th_img, dtype=np.float32)
    du_s = (us - 0.5) * 2.0  # 0 at front center, +-1 at back center
    # Cream-buff underbelly/chest center mask (v=0 is top shoulder, v=1 is hip)
    belly_width = 0.30 + 0.08 * np.exp(-((vs - 0.34) / 0.16) ** 2) - 0.08 * np.clip((vs - 0.65) / 0.35, 0, 1)
    # Jagged anime fur-edge transition between cream chest and golden flanks
    fur_jag = 0.028 * np.sin(vs * math.tau * 26.0) + 0.014 * np.cos(vs * math.tau * 47.0)
    belly_mask = np.clip((belly_width + fur_jag - np.abs(du_s)) / 0.045, 0.0, 1.0)
    # Also taper off above collarbone (v < 0.12)
    belly_mask *= np.clip((vs - 0.08) / 0.09, 0.0, 1.0)
    # Blend cream underbelly (#f6e4bc = 246, 228, 188)
    arr_t[:, :, 0] = arr_t[:, :, 0] * (1.0 - belly_mask) + 246.0 * belly_mask
    arr_t[:, :, 1] = arr_t[:, :, 1] * (1.0 - belly_mask) + 226.0 * belly_mask
    arr_t[:, :, 2] = arr_t[:, :, 2] * (1.0 - belly_mask) + 184.0 * belly_mask
    # Subtle anime fur strokes
    grain = np.sin(us * math.tau * 180.0 + np.sin(vs * math.tau * 20.0) * 1.2) * 4.5
    arr_t[:, :, 0] += grain
    arr_t[:, :, 1] += grain * 0.78
    arr_t[:, :, 2] += grain * 0.35
    th_img = Image.fromarray(np.clip(arr_t, 0, 255).astype(np.uint8), "RGB")
    dt = ImageDraw.Draw(th_img)
    # Scatter leopard rosettes outside central cream chest/abs
    _scatter_rosettes(
        dt, S, S, seed=2202,
        outer_col=(26, 17, 10),
        inner_col=(186, 108, 28),
        count_big=96,
        count_small=76,
        radius_range=(42.0, 68.0),
        exclude_fn=lambda xu, yv: abs(xu - 0.5) < (0.165 + 0.03 * math.sin(yv * 8.0)) and yv > 0.11,
        wrap_y=False,
    )
    # Smooth calligraphic anime pectoral / abs / collarbone cel-shading lines on front cream torso
    # First add subtle soft cel-shaded muscle tone directly under pecs & abs!
    sh_warm = (212, 180, 128)
    ink_warm = (152, 112, 64)
    ink_dark = (98, 66, 34)
    _draw_bezier_stroke(dt, [(S * 0.5, S * 0.24), (S * 0.5, S * 0.55), (S * 0.5, S * 0.87)], ink_warm, 4, 11, 4)
    for sign in (-1, 1):
        # Soft shaded under-pec crescent
        pec_sh = [
            (S * 0.5 + sign * S * 0.010, S * 0.422),
            (S * 0.5 + sign * S * 0.068, S * 0.460),
            (S * 0.5 + sign * S * 0.132, S * 0.436),
            (S * 0.5 + sign * S * 0.160, S * 0.358),
        ]
        _draw_bezier_stroke(dt, pec_sh, sh_warm, 14, 42, 8)
        pec_ln = [
            (S * 0.5 + sign * S * 0.008, S * 0.404),
            (S * 0.5 + sign * S * 0.068, S * 0.440),
            (S * 0.5 + sign * S * 0.132, S * 0.420),
            (S * 0.5 + sign * S * 0.162, S * 0.342),
        ]
        _draw_bezier_stroke(dt, pec_ln, ink_dark, 5, 14, 4)
        # Clavicle contour hint
        clav = [
            (S * 0.5 + sign * S * 0.014, S * 0.235),
            (S * 0.5 + sign * S * 0.082, S * 0.220),
            (S * 0.5 + sign * S * 0.142, S * 0.205),
        ]
        _draw_bezier_stroke(dt, clav, ink_warm, 4, 9, 3)
        # Sculpted curved 6-pack abs + outer rectus border!
        outer_ab = [
            (S * 0.5 + sign * S * 0.102, S * 0.475),
            (S * 0.5 + sign * S * 0.106, S * 0.625),
            (S * 0.5 + sign * S * 0.088, S * 0.815),
        ]
        _draw_bezier_stroke(dt, outer_ab, sh_warm, 8, 22, 6)
        _draw_bezier_stroke(dt, outer_ab, ink_warm, 3, 8, 2)
        for row_v, wx in ((0.535, 0.098), (0.655, 0.096), (0.775, 0.086)):
            ab_c = [
                (S * 0.5 + sign * S * 0.012, S * row_v),
                (S * 0.5 + sign * S * (wx * 0.58), S * (row_v + 0.018)),
                (S * 0.5 + sign * S * wx, S * (row_v - 0.008)),
            ]
            _draw_bezier_stroke(dt, [(x, y + 12) for x, y in ab_c], sh_warm, 8, 22, 5)
            _draw_bezier_stroke(dt, ab_c, ink_dark, 4, 10, 3)
    # CANON World Government 5-dot cross-shaped scar on Rob Lucci's UPPER BACK (u=0.0 / u=1.0, v=0.33)!
    scar_outer = (108, 36, 38)
    scar_inner = (168, 72, 74)
    scar_r = 34
    scar_off = 88
    scar_cy = int(0.34 * S)
    for bx in (0, S):
        for dx, dy in ((0, 0), (-scar_off, 0), (scar_off, 0), (0, -scar_off), (0, scar_off)):
            dt.ellipse([bx + dx - scar_r, scar_cy + dy - scar_r, bx + dx + scar_r, scar_cy + dy + scar_r], fill=scar_outer)
            dt.ellipse([bx + dx - scar_r + 8, scar_cy + dy - scar_r + 8, bx + dx + scar_r - 8, scar_cy + dy + scar_r - 8], fill=scar_inner)
    th_img.resize((1024, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_hybrid_torso.png")

    # ------------------------------------------------------------------
    # 6. Hybrid Leopard Tail (512x1024: V=0 base -> V=1 tip with dark leopard rings!)
    # ------------------------------------------------------------------
    tw, th = 1024, 2048
    tail_h = Image.new("RGB", (tw, th), (225, 165, 62))
    dth = ImageDraw.Draw(tail_h)
    _scatter_rosettes(
        dth, tw, th, seed=3303,
        outer_col=(26, 17, 10),
        inner_col=(186, 108, 28),
        count_big=52,
        count_small=36,
        radius_range=(40.0, 64.0),
        exclude_fn=lambda xu, yv: yv > 0.72,
        wrap_y=False,
    )
    # Bold dark leopard tail rings near tip
    for rv, rh in ((0.73, 48), (0.81, 56), (0.89, 64)):
        cy = int(rv * th)
        dth.rectangle([0, cy - rh // 2, tw, cy + rh // 2], fill=(24, 16, 10))
    dth.rectangle([0, int(0.94 * th), tw, th], fill=(22, 14, 10))
    tail_h.resize((512, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_hybrid_tail.png")

    # ------------------------------------------------------------------
    # 7. Awakened Leopard Fur — Rich Darker Smoked-Bronze / Deep Golden-Amber (2048 -> 1024)
    # ------------------------------------------------------------------
    fur_a = Image.new("RGB", (S, S), (174, 108, 34))
    arr_a = np.array(fur_a, dtype=np.float32)
    grain_a = np.sin(us * math.tau * 200.0 + np.sin(vs * math.tau * 28.0) * 1.6) * 5.0
    smoke = np.sin(us * math.tau * 2.0 + vs * math.tau) * 8.0
    arr_a[:, :, 0] += grain_a + smoke
    arr_a[:, :, 1] += grain_a * 0.68 + smoke * 0.56
    arr_a[:, :, 2] += grain_a * 0.22
    fur_a = Image.fromarray(np.clip(arr_a, 0, 255).astype(np.uint8), "RGB")
    da = ImageDraw.Draw(fur_a)
    _scatter_rosettes(
        da, S, S, seed=4404,
        outer_col=(14, 9, 14),
        inner_col=(122, 60, 16),
        count_big=98,
        count_small=84,
        radius_range=(42.0, 68.0),
        wrap_y=True,
    )
    fur_a.resize((1024, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_awakened_fur.png")

    # ------------------------------------------------------------------
    # 8. Awakened Leopard Limbs (Smoked-bronze fur + FLUID BLACK FLAME TATTOO BANDS!)
    # ------------------------------------------------------------------
    limb_a = fur_a.copy()
    dla = ImageDraw.Draw(limb_a)
    flame_black = (11, 7, 15)
    flame_rim = (92, 20, 52)
    # V=0 is proximal (shoulder/knee), V=1 is distal (wrist/ankle)
    _draw_flame_band(dla, S, y_center=0.14 * S, band_half_h=46, amp_up=58, amp_down=138, freq=5, phase=0.2,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=5)
    _draw_flame_band(dla, S, y_center=0.47 * S, band_half_h=42, amp_up=112, amp_down=92, freq=6, phase=1.4,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=5)
    _draw_flame_band(dla, S, y_center=0.81 * S, band_half_h=62, amp_up=156, amp_down=72, freq=5, phase=2.6,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=5)
    dla.rectangle([0, int(0.92 * S), S, S], fill=(10, 7, 16))
    limb_a.resize((1024, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_awakened_limbs.png")

    # ------------------------------------------------------------------
    # 9. Awakened Leopard Torso (Smoked-amber center + curved calligraphic black flame bands!)
    # ------------------------------------------------------------------
    ta_img = Image.new("RGB", (S, S), (174, 108, 34))
    arr_ta = np.array(ta_img, dtype=np.float32)
    belly_w = 0.28 + 0.08 * np.exp(-((vs - 0.34) / 0.16) ** 2) - 0.08 * np.clip((vs - 0.65) / 0.35, 0, 1)
    jag_a = 0.032 * np.sin(vs * math.tau * 28.0) + 0.018 * np.cos(vs * math.tau * 52.0)
    bmask = np.clip((belly_w + jag_a - np.abs(du_s)) / 0.04, 0.0, 1.0)
    bmask *= np.clip((vs - 0.09) / 0.08, 0.0, 1.0)
    # Warm smoked champagne-amber front chest (lower luminance so zero highlight blowout!)
    arr_ta[:, :, 0] = arr_ta[:, :, 0] * (1.0 - bmask) + 216.0 * bmask
    arr_ta[:, :, 1] = arr_ta[:, :, 1] * (1.0 - bmask) + 178.0 * bmask
    arr_ta[:, :, 2] = arr_ta[:, :, 2] * (1.0 - bmask) + 124.0 * bmask
    arr_ta[:, :, 0] += grain_a * 0.85
    arr_ta[:, :, 1] += grain_a * 0.60
    arr_ta[:, :, 2] += grain_a * 0.22
    ta_img = Image.fromarray(np.clip(arr_ta, 0, 255).astype(np.uint8), "RGB")
    dta = ImageDraw.Draw(ta_img)
    _scatter_rosettes(
        dta, S, S, seed=5505,
        outer_col=(14, 9, 14),
        inner_col=(122, 60, 16),
        count_big=92,
        count_small=80,
        radius_range=(40.0, 64.0),
        exclude_fn=lambda xu, yv: abs(xu - 0.5) < (0.16 + 0.025 * math.sin(yv * 9.0)) and yv > 0.10,
        wrap_y=False,
    )
    # Fluid black Awakened flame collar wrapping shoulders/traps
    _draw_flame_band(dta, S, y_center=0.115 * S, band_half_h=48, amp_up=36, amp_down=136, freq=7, phase=0.5,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=5)
    # Sweeping curved calligraphic black flame tongues wrapping organically across flanks & ribs (tapering BOTH ends!)
    for side in (-1, 1):
        flank_x = (0.5 + side * 0.25) * S
        for rv, reach_in, reach_out, w_mid in (
            (0.42, 0.145, 0.125, 62),
            (0.56, 0.162, 0.135, 68),
            (0.70, 0.142, 0.118, 58),
            (0.84, 0.115, 0.095, 48),
        ):
            fy = rv * S
            ctrl = [
                (flank_x + side * reach_out * S, fy - 76),
                (flank_x + side * reach_out * 0.35 * S, fy - 18),
                (flank_x - side * reach_in * 0.45 * S, fy + 24),
                (flank_x - side * reach_in * S, fy - 14),
            ]
            _draw_bezier_stroke(dta, ctrl, flame_rim, 4, w_mid + 12, 2, steps=26)
            _draw_bezier_stroke(dta, ctrl, flame_black, 2, w_mid, 1, steps=26)
            # Secondary delicate curling flame lick underneath
            ctrl2 = [
                (flank_x + side * reach_out * 0.25 * S, fy + 10),
                (flank_x - side * reach_in * 0.35 * S, fy + 48),
                (flank_x - side * reach_in * 0.80 * S, fy + 32),
            ]
            _draw_bezier_stroke(dta, ctrl2, flame_black, 2, w_mid * 0.44, 1, steps=18)
    # Sharp carved sinewy pec & 6-pack bezier shading on smoked-amber front
    sh_a = (182, 138, 86)
    ink_a_dark = (76, 44, 22)
    ink_a_mid = (128, 86, 46)
    _draw_bezier_stroke(dta, [(S * 0.5, S * 0.24), (S * 0.5, S * 0.55), (S * 0.5, S * 0.88)], ink_a_mid, 4, 11, 4)
    for sign in (-1, 1):
        pec_sh = [
            (S * 0.5 + sign * S * 0.010, S * 0.415),
            (S * 0.5 + sign * S * 0.068, S * 0.452),
            (S * 0.5 + sign * S * 0.130, S * 0.428),
            (S * 0.5 + sign * S * 0.156, S * 0.352),
        ]
        _draw_bezier_stroke(dta, pec_sh, sh_a, 14, 42, 8)
        pec_ln = [
            (S * 0.5 + sign * S * 0.008, S * 0.398),
            (S * 0.5 + sign * S * 0.068, S * 0.432),
            (S * 0.5 + sign * S * 0.130, S * 0.412),
            (S * 0.5 + sign * S * 0.158, S * 0.338),
        ]
        _draw_bezier_stroke(dta, pec_ln, ink_a_dark, 5, 15, 4)
        outer_ab = [
            (S * 0.5 + sign * S * 0.098, S * 0.470),
            (S * 0.5 + sign * S * 0.102, S * 0.625),
            (S * 0.5 + sign * S * 0.084, S * 0.820),
        ]
        _draw_bezier_stroke(dta, outer_ab, sh_a, 8, 22, 6)
        _draw_bezier_stroke(dta, outer_ab, ink_a_mid, 3, 9, 2)
        for row_v, wx in ((0.525, 0.095), (0.645, 0.092), (0.765, 0.084)):
            ab_c = [
                (S * 0.5 + sign * S * 0.012, S * row_v),
                (S * 0.5 + sign * S * (wx * 0.58), S * (row_v + 0.019)),
                (S * 0.5 + sign * S * wx, S * (row_v - 0.008)),
            ]
            _draw_bezier_stroke(dta, [(x, y + 12) for x, y in ab_c], sh_a, 8, 24, 5)
            _draw_bezier_stroke(dta, ab_c, ink_a_dark, 4, 11, 3)
    # Canon 5-dot back scar (glowing slightly darker scarred crimson)
    scar_cy = int(0.36 * S)
    for bx in (0, S):
        for dx, dy in ((0, 0), (-84, 0), (84, 0), (0, -84), (0, 84)):
            dta.ellipse([bx + dx - 32, scar_cy + dy - 32, bx + dx + 32, scar_cy + dy + 32], fill=(82, 22, 30))
            dta.ellipse([bx + dx - 24, scar_cy + dy - 24, bx + dx + 24, scar_cy + dy + 24], fill=(142, 48, 58))
    ta_img.resize((1024, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_awakened_torso.png")

    # ------------------------------------------------------------------
    # 10. Awakened Leopard Tail (Smoked-bronze -> black flame rings -> roaring flame tip)
    # ------------------------------------------------------------------
    tail_a = Image.new("RGB", (tw, th), (194, 128, 44))
    dta_t = ImageDraw.Draw(tail_a)
    _scatter_rosettes(
        dta_t, tw, th, seed=6606,
        outer_col=(16, 10, 14),
        inner_col=(142, 74, 20),
        count_big=46,
        count_small=34,
        radius_range=(38.0, 62.0),
        exclude_fn=lambda xu, yv: yv > 0.64,
        wrap_y=False,
    )
    _draw_flame_band(dta_t, tw, y_center=0.58 * th, band_half_h=34, amp_up=72, amp_down=68, freq=4, phase=0.3,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=6)
    _draw_flame_band(dta_t, tw, y_center=0.72 * th, band_half_h=44, amp_up=85, amp_down=75, freq=4, phase=1.7,
                     fill_col=flame_black, rim_col=flame_rim, rim_px=6)
    _draw_flame_band(dta_t, tw, y_center=0.84 * th, band_half_h=72, amp_up=110, amp_down=40, freq=4, phase=2.4,
                     fill_col=flame_black, rim_col=(168, 32, 82), rim_px=8)
    dta_t.rectangle([0, int(0.84 * th), tw, th], fill=(11, 7, 16))
    tail_a.resize((512, 1024), Image.Resampling.LANCZOS).save(out_dir / "lucci_awakened_tail.png")

    # ------------------------------------------------------------------
    # 11. SIGNATURE BLACK FLAME HAGOROMO CLOUD SCARF (Deep Obsidian + Subtle Dark Violet-Crimson Scrolls!)
    # ------------------------------------------------------------------
    hw, hh = 512, 1024
    uh = np.linspace(0, 1, hw)[None, :]
    vh = np.linspace(0, 1, hh)[:, None]
    # V runs tip-to-tip along scarf; U wraps around cross-section!
    tip_glow = np.clip((np.abs(vh - 0.5) * 2.0 - 0.72) / 0.28, 0.0, 1.0) ** 1.7
    swirl = 0.5 + 0.5 * np.sin(vh * math.tau * 12.0 + np.sin(uh * math.tau * 2.0) * 2.2)
    vein = np.clip(np.sin(vh * math.tau * 9.0 + uh * math.tau * 3.0) - 0.72, 0.0, 0.28) / 0.28

    # Albedo: deep velvety pitch-black obsidian with dark plum-charcoal cloud shading!
    alb = np.zeros((hh, hw, 3), dtype=np.float32)
    alb[:, :, 0] = 8.0 + swirl * 11.0 + vein * 22.0 + tip_glow * 26.0
    alb[:, :, 1] = 6.0 + swirl * 7.0 + vein * 8.0 + tip_glow * 8.0
    alb[:, :, 2] = 14.0 + swirl * 18.0 + vein * 30.0 + tip_glow * 34.0
    hag_alb = Image.fromarray(np.clip(alb, 0, 255).astype(np.uint8), "RGB")
    dhag = ImageDraw.Draw(hag_alb)

    # Emissive: pitch-black core + SUBTLE dark violet-crimson Japanese cloud scroll lines (no neon blowout!)
    emi = np.zeros((hh, hw, 3), dtype=np.float32)
    emi[:, :, 0] = tip_glow * 135.0 + vein * 42.0
    emi[:, :, 1] = tip_glow * 16.0 + vein * 7.0
    emi[:, :, 2] = tip_glow * 82.0 + vein * 68.0
    hag_emi = Image.fromarray(np.clip(emi, 0, 255).astype(np.uint8), "RGB")
    demi = ImageDraw.Draw(hag_emi)

    # Paint subtle iconic Oda cloud-spiral volute lines along the entire scarf length
    for k in range(14):
        cy = (k + 0.5) * (hh / 14.0)
        for cx_f in (0.28, 0.74):
            cx = cx_f * hw + math.sin(k * 1.7) * 32.0
            pts = []
            for s in range(28):
                t = s / 27.0
                ang = t * math.pi * 2.9 + (0.0 if k % 2 == 0 else math.pi)
                rad = 4.0 + 26.0 * t
                pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
            dhag.line(pts, fill=(48, 22, 64), width=4, joint="curve")
            demi.line(pts, fill=(104, 24, 78), width=3, joint="curve")
    hag_emi = hag_emi.filter(ImageFilter.GaussianBlur(radius=1.2))
    hag_alb.save(out_dir / "lucci_hagoromo_albedo.png")
    hag_emi.save(out_dir / "lucci_hagoromo_emissive.png")

    # ------------------------------------------------------------------
    # 12. Torn Crisp White CP0 Trousers (subtle anime crease + battle cuff scuffs)
    # ------------------------------------------------------------------
    tr = Image.new("RGB", (W, W), (244, 246, 251))
    arr_tr = np.array(tr, dtype=np.float32)
    t_fold = 0.5 + 0.5 * np.sin(u * math.tau * 6.0 + v * 2.5)
    scuff = np.clip((v - 0.78) / 0.22, 0.0, 1.0) * (10.0 + 18.0 * (0.5 + 0.5 * np.sin(u * math.tau * 19.0)))
    arr_tr[:, :, 0] -= t_fold * 10.0 + scuff * 1.05
    arr_tr[:, :, 1] -= t_fold * 8.5 + scuff * 1.05
    arr_tr[:, :, 2] -= t_fold * 4.0 + scuff * 0.85
    tr = Image.fromarray(np.clip(arr_tr, 0, 255).astype(np.uint8), "RGB")
    dtr = ImageDraw.Draw(tr)
    for sx in (0.25, 0.50, 0.75):
        x = int(sx * W)
        dtr.line([(x, 20), (x, W - 20)], fill=(185, 194, 212), width=3)
    # Subtle jagged knee/cuff crease ink lines
    for yv in (0.45, 0.52, 0.80):
        yy = int(yv * W)
        dtr.line([(int(0.18 * W), yy), (int(0.42 * W), yy + 14)], fill=(176, 186, 206), width=3)
        dtr.line([(int(0.58 * W), yy + 12), (int(0.84 * W), yy - 6)], fill=(176, 186, 206), width=3)
    tr.save(out_dir / "lucci_trousers_torn.png")

    print(f"[PIL] Done! Generated 12 crisp textures in {out_dir}")


def compose_qa_contact_sheet(raw_dir: Path, out_path: Path) -> None:
    """Assemble crisp labeled 3-form Front + 3/4 + Back + Side-by-Side + Bust QA contact sheet."""
    from PIL import Image, ImageDraw, ImageFont

    out_path.parent.mkdir(parents=True, exist_ok=True)
    # Top row: 1800x680 side-by-side 3-form lineup (shows exact height scale & silhouette contrast!)
    # Middle row: 3x (600x600) 3/4 hero close-ups (Base, Hybrid, Awakened)
    # Bottom row: 3x (600x600) Back views (showing CP0 cape, Hattori tail, 5-dot back scar, leopard tails, Hagoromo!)
    # Bust row: 3x (600x480) Face & shoulder bust close-ups!
    W = 1860
    pad = 15
    header_h = 56
    row1_h = 580
    row2_h = 540
    row3_h = 540
    row4_h = 460
    H = header_h + row1_h + row2_h + row3_h + row4_h + pad * 5

    canvas = Image.new("RGB", (W, H), (18, 22, 32))
    draw = ImageDraw.Draw(canvas)
    try:
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
        font_label = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
    except Exception:
        font_title = ImageFont.load_default()
        font_label = ImageFont.load_default()

    draw.text((22, 14), "ROB LUCCI (CP0 · NEKO NEKO NO MI: LEOPARD) — 3-FORM VISUAL QA SHEET", fill=(242, 245, 252), font=font_title)

    def paste_fit(img_file: Path, box: tuple[int, int, int, int], label: str, accent: tuple[int, int, int]) -> None:
        x0, y0, x1, y1 = box
        bw, bh = x1 - x0, y1 - y0
        draw.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], outline=accent, width=2)
        if img_file.exists():
            im = Image.open(img_file).convert("RGB")
            im = im.resize((bw, bh), Image.Resampling.LANCZOS)
            canvas.paste(im, (x0, y0))
        else:
            draw.rectangle([x0, y0, x1, y1], fill=(40, 20, 24))
        # Label pill (exact measured text width so zero text overflow!)
        bb = draw.textbbox((0, 0), label, font=font_label)
        tw = (bb[2] - bb[0]) + 28
        draw.rectangle([x0 + 8, y0 + 8, min(x1 - 8, x0 + 8 + tw), y0 + 38], fill=(12, 15, 24))
        draw.rectangle([x0 + 8, y0 + 8, min(x1 - 8, x0 + 8 + tw), y0 + 38], outline=accent, width=1)
        draw.text((x0 + 20, y0 + 12), label, fill=(245, 247, 255), font=font_label)

    # Row 1: Side-by-side lineup (Front & Back pair)
    y = header_h
    half_w = (W - pad * 3) // 2
    paste_fit(raw_dir / "lineup_front.png", (pad, y, pad + half_w, y + row1_h),
              "SCALE LINEUP (FRONT): BASE CP0  |  LEOPARD HYBRID  |  AWAKENED", (225, 190, 88))
    paste_fit(raw_dir / "lineup_back.png", (pad * 2 + half_w, y, W - pad, y + row1_h),
              "SCALE LINEUP (BACK): CAPE + HATTORI  |  5-DOT SCAR + TAIL  |  HAGOROMO", (190, 120, 235))

    cw = (W - pad * 4) // 3
    specs = [
        ("base", "FORM 1: CP0 BASE + HATTORI", (218, 184, 82)),
        ("hybrid", "FORM 2: LEOPARD HYBRID", (238, 168, 56)),
        ("awakened", "FORM 3: AWAKENED LEOPARD", (226, 62, 126)),
    ]

    # Row 2: 3/4 Hero Views
    y += row1_h + pad
    for i, (key, title, col) in enumerate(specs):
        x0 = pad + i * (cw + pad)
        paste_fit(raw_dir / f"{key}_3q.png", (x0, y, x0 + cw, y + row2_h), f"{title} — 3/4", col)

    # Row 3: Back 3/4 Views
    y += row2_h + pad
    for i, (key, title, col) in enumerate(specs):
        x0 = pad + i * (cw + pad)
        paste_fit(raw_dir / f"{key}_back.png", (x0, y, x0 + cw, y + row3_h), f"{title} — BACK", col)

    # Row 4: Bust / Face Close-ups
    y += row3_h + pad
    for i, (key, title, col) in enumerate(specs):
        x0 = pad + i * (cw + pad)
        paste_fit(raw_dir / f"{key}_bust.png", (x0, y, x0 + cw, y + row4_h), f"{title} — BUST", col)

    canvas.save(out_path, "PNG", optimize=True)
    print(f"[PIL] Saved QA contact sheet: {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


def compose_anime_portrait(form: str, raw_rgba_png: Path, out_jpg: Path) -> None:
    """Composite transparent Cycles 3D bust render over a vibrant anime themed background -> 512x640 JPEG <= 140 KB."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

    W, H = 512, 640
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    u = np.linspace(-1.0, 1.0, W)[None, :]
    v = np.linspace(-1.0, 1.0, H)[:, None]
    r = np.sqrt(u * u * 1.1 + (v + 0.12) ** 2)
    ang = np.arctan2(v + 0.12, u)

    bg = np.zeros((H, W, 3), dtype=np.float32)
    if form == "base":
        # Royal CP0 / Mary Geoise cool sapphire-gold aristocratic radial sky + dramatic light shafts
        c_in = np.array([78.0, 118.0, 186.0])
        c_mid = np.array([28.0, 48.0, 92.0])
        c_out = np.array([12.0, 19.0, 38.0])
        t1 = np.clip(r / 0.82, 0.0, 1.0)[:, :, None]
        t2 = np.clip((r - 0.55) / 0.85, 0.0, 1.0)[:, :, None]
        bg = c_in * (1 - t1) + c_mid * t1
        bg = bg * (1 - t2) + c_out * t2
        rays = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.4)) ** 4.0 * np.exp(-r * 1.15)
        bg += rays[:, :, None] * np.array([115.0, 145.0, 190.0])
        # Subtle warm golden sun flare upper right
        glow = np.exp(-((u - 0.45) ** 2 + (v + 0.65) ** 2) / 0.35)[:, :, None]
        bg += glow * np.array([145.0, 118.0, 58.0])
    elif form == "hybrid":
        # Fierce golden-amber / crimson Enies Lobby predator sunset + manga impact speedlines
        c_in = np.array([245.0, 162.0, 44.0])
        c_mid = np.array([156.0, 56.0, 18.0])
        c_out = np.array([34.0, 14.0, 12.0])
        t1 = np.clip(r / 0.78, 0.0, 1.0)[:, :, None]
        t2 = np.clip((r - 0.50) / 0.85, 0.0, 1.0)[:, :, None]
        bg = c_in * (1 - t1) + c_mid * t1
        bg = bg * (1 - t2) + c_out * t2
        rays = (0.5 + 0.5 * np.sin(ang * 24.0 + 0.8)) ** 5.0 * np.clip(r * 1.2, 0.0, 1.0)
        bg += rays[:, :, None] * np.array([115.0, 72.0, 18.0])
    else:
        # Awakened Egghead Ep. 1100 dark violet-crimson storm + black-red Haoshoku/Awakening lightning arcs
        c_in = np.array([162.0, 28.0, 88.0])
        c_mid = np.array([58.0, 16.0, 78.0])
        c_out = np.array([10.0, 6.0, 20.0])
        t1 = np.clip(r / 0.76, 0.0, 1.0)[:, :, None]
        t2 = np.clip((r - 0.48) / 0.86, 0.0, 1.0)[:, :, None]
        bg = c_in * (1 - t1) + c_mid * t1
        bg = bg * (1 - t2) + c_out * t2
        rays = (0.5 + 0.5 * np.sin(ang * 28.0 - 0.3)) ** 6.0 * np.exp(-r * 0.65)
        bg += rays[:, :, None] * np.array([138.0, 32.0, 118.0])

    bg_img = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(bg_img)
    rng = random.Random(100 if form == "base" else (200 if form == "hybrid" else 300))

    if form == "base":
        # Soft graceful curved white pigeon feathers drifting behind CP0 Lucci & Hattori!
        f_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        fd = ImageDraw.Draw(f_layer)
        for _ in range(14):
            fx = rng.uniform(24, W - 24)
            fy = rng.uniform(35, H - 90)
            fa = rng.uniform(-0.85, 0.85)
            fl = rng.uniform(16, 30)
            dx, dy = math.cos(fa) * fl, math.sin(fa) * fl
            nx, ny = -math.sin(fa) * 6.5, math.cos(fa) * 6.5
            pts = [
                (fx - dx, fy - dy),
                (fx - dx * 0.2 + nx, fy - dy * 0.2 + ny),
                (fx + dx * 0.45 + nx * 0.85, fy + dy * 0.45 + ny * 0.85),
                (fx + dx, fy + dy + 2),
                (fx + dx * 0.35 - nx * 0.72, fy + dy * 0.35 - ny * 0.72),
                (fx - dx * 0.35 - nx * 0.65, fy - dy * 0.35 - ny * 0.65),
            ]
            fd.polygon(pts, fill=(238, 244, 255, 165))
            fd.line([(fx - dx * 1.15, fy - dy * 1.15), (fx + dx * 0.9, fy + dy * 0.9)], fill=(255, 255, 255, 210), width=1)
        f_layer = f_layer.filter(ImageFilter.GaussianBlur(radius=0.8))
        bg_img = Image.alpha_composite(bg_img.convert("RGBA"), f_layer).convert("RGB")
        draw = ImageDraw.Draw(bg_img)
    elif form == "hybrid":
        # Dramatic amber-gold claw slash streaks & floating embers
        for sx in (-60, -20, 20):
            draw.line([(W * 0.08 + sx, H * 0.82), (W * 0.94 + sx, H * 0.16)], fill=(255, 224, 130), width=3)
        for _ in range(42):
            ex, ey = rng.uniform(10, W - 10), rng.uniform(10, H - 10)
            er = rng.uniform(1.5, 4.5)
            draw.ellipse([ex - er, ey - er, ex + er, ey + er], fill=(255, 212, 102))
    else:
        # Jagged crimson-violet lightning bolts & dark floating embers
        for _ in range(8):
            x, y = rng.choice([0, W]), rng.uniform(40, H * 0.72)
            pts = [(x, y)]
            dir_x = 1 if x == 0 else -1
            for s in range(6):
                x += dir_x * rng.uniform(28, 56)
                y += rng.uniform(-42, 42)
                pts.append((x, y))
            draw.line(pts, fill=(235, 38, 98), width=6, joint="curve")
            draw.line(pts, fill=(255, 195, 225), width=2, joint="curve")
        for _ in range(55):
            ex, ey = rng.uniform(8, W - 8), rng.uniform(8, H - 8)
            er = rng.uniform(1.5, 4.2)
            col = (245, 72, 128) if rng.random() < 0.6 else (196, 115, 255)
            draw.ellipse([ex - er, ey - er, ex + er, ey + er], fill=col)

    # Load transparent 3D render and add crisp rim aura glow behind silhouette!
    fg = Image.open(raw_rgba_png).convert("RGBA")
    if fg.size != (W, H):
        fg = fg.resize((W, H), Image.Resampling.LANCZOS)

    alpha = fg.split()[3]
    glow_mask = alpha.filter(ImageFilter.GaussianBlur(radius=14))
    glow_col = (232, 208, 138) if form == "base" else ((255, 190, 68) if form == "hybrid" else (238, 46, 122))
    glow_layer = Image.new("RGBA", (W, H), (*glow_col, 0))
    glow_arr = np.array(glow_mask, dtype=np.float32) * (0.48 if form == "base" else 0.72)
    glow_layer.putalpha(Image.fromarray(np.clip(glow_arr, 0, 255).astype(np.uint8), "L"))

    comp = bg_img.convert("RGBA")
    comp = Image.alpha_composite(comp, glow_layer)
    # Subtle vibrancy/contrast polish on foreground anime character
    fg_rgb = fg.convert("RGB")
    fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.14)
    fg_rgb = ImageEnhance.Contrast(fg_rgb).enhance(1.08)
    fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.18)
    fg_pol = fg_rgb.convert("RGBA")
    fg_pol.putalpha(alpha)
    comp = Image.alpha_composite(comp, fg_pol)

    # Subtle bottom dark vignette so portrait looks framed like game roster cards
    comp_arr = np.array(comp.convert("RGB"), dtype=np.float32)
    vig_bot = np.clip((v - 0.58) / 0.42, 0.0, 1.0) * 0.42
    vig_rad = np.clip((r - 0.92) / 0.58, 0.0, 1.0) * 0.28
    vig = (1.0 - np.clip(vig_bot + vig_rad, 0.0, 0.55))[:, :, None]
    out_img = Image.fromarray(np.clip(comp_arr * vig, 0, 255).astype(np.uint8), "RGB")

    # Save JPEG guaranteed <= 140 KB
    for q in (90, 86, 82, 78, 72):
        out_img.save(out_jpg, format="JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")
        if out_jpg.stat().st_size <= 138 * 1024:
            break
    print(f"[PIL] Saved portrait {out_jpg.name}: {out_img.size[0]}x{out_img.size[1]}, {out_jpg.stat().st_size / 1024:.1f} KB")


# Early CLI dispatch when invoked via system python3 for PIL tasks
if "--gen-textures" in sys.argv:
    idx = sys.argv.index("--gen-textures")
    generate_all_textures(Path(sys.argv[idx + 1]))
    sys.exit(0)
if "--compose-qa" in sys.argv:
    idx = sys.argv.index("--compose-qa")
    compose_qa_contact_sheet(Path(sys.argv[idx + 1]), Path(sys.argv[idx + 2]))
    sys.exit(0)
if "--compose-portrait" in sys.argv:
    idx = sys.argv.index("--compose-portrait")
    compose_anime_portrait(sys.argv[idx + 1], Path(sys.argv[idx + 2]), Path(sys.argv[idx + 3]))
    sys.exit(0)


# ============================================================================
# SECTION 2 — BLENDER 4.2 IMPORTS & PROCEDURAL SCULPTING HELPERS
# ============================================================================

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector


def run_sys_python(args: list[str]) -> None:
    cmd = ["python3", str(Path(__file__).resolve()), *args]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.stdout:
        print(res.stdout.strip())
    if res.returncode != 0:
        print(res.stderr)
        raise RuntimeError(f"System python helper failed: {cmd}")


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0

    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (lin(r), lin(g), lin(b), 1.0)


def load_packed_image(filepath: Path, name: str, colorspace: str = "sRGB") -> bpy.types.Image:
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.load(str(filepath), check_existing=False)
    img.name = name
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_mat(
    name: str,
    hex_col: str = "#ffffff",
    roughness: float = 0.58,
    metallic: float = 0.0,
    specular: float = 0.28,
    coat: float = 0.0,
    albedo_img: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
    emissive_img: bpy.types.Image | None = None,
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
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.18

    if albedo_img is not None:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.location = (-260, 140)
        tn.image = albedo_img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_img is not None and emissive_strength > 0.0:
        en = nt.nodes.new("ShaderNodeTexImage")
        en.location = (-260, -140)
        en.image = emissive_img
        nt.links.new(en.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    elif emissive_hex is not None and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emissive_hex)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_outline_mat(name: str = "Lucci_MangaOutline", hex_col: str = "#120f1c") -> bpy.types.Material:
    mat = make_mat(name, hex_col=hex_col, roughness=1.0, metallic=0.0, specular=0.0, backface_culling=True)
    return mat


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(e0: float, e1: float, x: float) -> float:
    if abs(e1 - e0) < 1e-8:
        return 0.0
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def create_obj_from_bm(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    smooth: bool = True,
    recalc_normals: bool = True,
) -> bpy.types.Object:
    if recalc_normals and len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_inverted_hull_outline(
    src_obj: bpy.types.Object,
    thickness: float,
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Create a crisp inverted-hull manga outline mesh (flipped normals + backface culling -> FrontSide in Three.js)."""
    src_me = src_obj.data
    bm = bmesh.new()
    bm.from_mesh(src_me)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(src_obj.name + "_Outline_Mesh")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(outline_mat)
    out_obj = bpy.data.objects.new(src_obj.name + "_Outline", me)
    bpy.context.scene.collection.objects.link(out_obj)
    return out_obj


def add_loft_tube(
    bm: bmesh.types.BMesh,
    rings_spec: Sequence[tuple[Vector, Vector, Vector, float, float]],
    segs: int = 20,
    cap_start: bool = True,
    cap_end: bool = True,
    profile_fn: Callable[[float, float], tuple[float, float]] | None = None,
    uv_u_scale: float = 1.0,
    uv_v_range: tuple[float, float] = (0.0, 1.0),
    u_offset: float = 0.0,
) -> list[list[bmesh.types.BMVert]]:
    """
    Loft a clean UV-mapped smooth organic tube through a sequence of frames:
      (center, axis_x, axis_y, rx, ry).
    theta=0 is +axis_x, theta=pi/2 is +axis_y, theta=-pi/2 is -axis_y.
    profile_fn(v_t, theta) -> (scale_x, scale_y) optional anatomical shaping multiplier!
    Note on U mapping: for vertical torso where axis_x=(1,0,0), axis_y=(0,1,0):
      front (-Y) is theta = -pi/2 (3*pi/2). With u_offset = -0.25, u=0.5 lands directly on FRONT (-Y)
      and u=0.0/1.0 lands directly on BACK (+Y)!
    """
    uv_layer = bm.loops.layers.uv.verify()
    n_rings = len(rings_spec)
    rings: list[list[bmesh.types.BMVert]] = []
    v0, v1 = uv_v_range

    for ri, (c, ax, ay, rx, ry) in enumerate(rings_spec):
        vt = ri / max(1, n_rings - 1)
        ring: list[bmesh.types.BMVert] = []
        for si in range(segs):
            u = si / segs
            th = math.tau * (u + u_offset)
            sx, sy = profile_fn(vt, th) if profile_fn else (1.0, 1.0)
            p = c + ax * (math.cos(th) * rx * sx) + ay * (math.sin(th) * ry * sy)
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for ri in range(n_rings - 1):
        vt0 = lerp(v0, v1, ri / max(1, n_rings - 1))
        vt1 = lerp(v0, v1, (ri + 1) / max(1, n_rings - 1))
        # Pillow image y=0 is TOP, Blender UV v=1 is TOP!
        bv0 = 1.0 - vt0
        bv1 = 1.0 - vt1
        r0 = rings[ri]
        r1 = rings[ri + 1]
        for si in range(segs):
            si2 = (si + 1) % segs
            u0 = (si / segs) * uv_u_scale
            u1 = ((si + 1) / segs) * uv_u_scale
            try:
                f = bm.faces.new((r0[si], r0[si2], r1[si2], r1[si]))
                f.loops[0][uv_layer].uv = (u0, bv0)
                f.loops[1][uv_layer].uv = (u1, bv0)
                f.loops[2][uv_layer].uv = (u1, bv1)
                f.loops[3][uv_layer].uv = (u0, bv1)
            except ValueError:
                pass

    if cap_start and len(rings) > 0:
        c0 = rings_spec[0][0]
        cv = bm.verts.new(c0)
        r0 = rings[0]
        bv = 1.0 - v0
        for si in range(segs):
            si2 = (si + 1) % segs
            try:
                f = bm.faces.new((cv, r0[si2], r0[si]))
                f.loops[0][uv_layer].uv = (0.5, bv)
                f.loops[1][uv_layer].uv = (((si + 1) / segs) * uv_u_scale, bv)
                f.loops[2][uv_layer].uv = ((si / segs) * uv_u_scale, bv)
            except ValueError:
                pass

    if cap_end and len(rings) > 0:
        ce = rings_spec[-1][0]
        cv = bm.verts.new(ce)
        re = rings[-1]
        bv = 1.0 - v1
        for si in range(segs):
            si2 = (si + 1) % segs
            try:
                f = bm.faces.new((cv, re[si], re[si2]))
                f.loops[0][uv_layer].uv = (0.5, bv)
                f.loops[1][uv_layer].uv = ((si / segs) * uv_u_scale, bv)
                f.loops[2][uv_layer].uv = (((si + 1) / segs) * uv_u_scale, bv)
            except ValueError:
                pass

    return rings


def build_curve_frames(
    points: Sequence[Vector],
    radii_x: Sequence[float],
    radii_y: Sequence[float] | None = None,
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
) -> list[tuple[Vector, Vector, Vector, float, float]]:
    """Parallel-transport orthonormal frames along a 3D polyline (zero twist flips!)."""
    if radii_y is None:
        radii_y = radii_x
    n = len(points)
    frames = []
    prev_t = None
    prev_n = None
    for i in range(n):
        if i == 0:
            t = (points[1] - points[0]).normalized()
        elif i == n - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0, 0, 1))
        if prev_n is None:
            ref = up_hint if abs(t.dot(up_hint)) < 0.92 else Vector((1.0, 0.0, 0.0))
            ax = t.cross(ref).normalized()
        else:
            rot_q = prev_t.rotation_difference(t)
            ax = (rot_q @ prev_n).normalized()
        ay = t.cross(ax).normalized()
        frames.append((points[i], ax, ay, radii_x[i], radii_y[i]))
        prev_t = t
        prev_n = ax
    return frames


def add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: Vector,
    segs_u: int = 18,
    segs_v: int = 12,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    deform_fn: Callable[[Vector], Vector] | None = None,
    uv_scale: float = 1.0,
) -> list[bmesh.types.BMVert]:
    rot_m = Euler(rot_euler, "XYZ").to_matrix()
    uv_layer = bm.loops.layers.uv.verify()
    rings = []

    def pt_at(local_p: Vector) -> Vector:
        p = deform_fn(local_p) if deform_fn else local_p
        return center + rot_m @ p

    top_v = bm.verts.new(pt_at(Vector((0.0, 0.0, radii.z))))
    bot_v = bm.verts.new(pt_at(Vector((0.0, 0.0, -radii.z))))
    created = [top_v, bot_v]

    for iv in range(1, segs_v):
        phi = math.pi * iv / segs_v
        sp, cp = math.sin(phi), math.cos(phi)
        ring = []
        for iu in range(segs_u):
            # Shift theta by +pi/2 so u=0.5 aligns with FRONT (-Y)
            th = math.tau * (iu / segs_u + 0.25)
            lp = Vector((math.cos(th) * sp * radii.x, math.sin(th) * sp * radii.y, cp * radii.z))
            v = bm.verts.new(pt_at(lp))
            ring.append(v)
            created.append(v)
        rings.append(ring)

    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        u0, u1 = (iu / segs_u) * uv_scale, ((iu + 1) / segs_u) * uv_scale
        f = bm.faces.new((top_v, rings[0][iu], rings[0][iu2]))
        f.loops[0][uv_layer].uv = (0.5 * (u0 + u1), 1.0)
        f.loops[1][uv_layer].uv = (u0, 1.0 - (1.0 / segs_v) * uv_scale)
        f.loops[2][uv_layer].uv = (u1, 1.0 - (1.0 / segs_v) * uv_scale)

    for iv in range(len(rings) - 1):
        bv0 = 1.0 - ((iv + 1) / segs_v) * uv_scale
        bv1 = 1.0 - ((iv + 2) / segs_v) * uv_scale
        for iu in range(segs_u):
            iu2 = (iu + 1) % segs_u
            u0, u1 = (iu / segs_u) * uv_scale, ((iu + 1) / segs_u) * uv_scale
            f = bm.faces.new((rings[iv][iu], rings[iv + 1][iu], rings[iv + 1][iu2], rings[iv][iu2]))
            f.loops[0][uv_layer].uv = (u0, bv0)
            f.loops[1][uv_layer].uv = (u0, bv1)
            f.loops[2][uv_layer].uv = (u1, bv1)
            f.loops[3][uv_layer].uv = (u1, bv0)

    last = rings[-1]
    bv_last = 1.0 - ((segs_v - 1) / segs_v) * uv_scale
    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        u0, u1 = (iu / segs_u) * uv_scale, ((iu + 1) / segs_u) * uv_scale
        f = bm.faces.new((bot_v, last[iu2], last[iu]))
        f.loops[0][uv_layer].uv = (0.5 * (u0 + u1), 1.0 - uv_scale)
        f.loops[1][uv_layer].uv = (u1, bv_last)
        f.loops[2][uv_layer].uv = (u0, bv_last)
    return created


def add_hair_strand(
    bm: bmesh.types.BMesh,
    pts: Sequence[Vector],
    w_base: float,
    t_base: float,
    segs: int = 8,
    w_mid_scale: float = 1.15,
    up_hint: Vector = Vector((0.0, -1.0, 0.0)),
    flat_diamond: bool = True,
) -> None:
    """Sculpt a sleek tapered anime hair lock / mane spike along a 3D curve."""
    n = len(pts)
    rxs, rys = [], []
    for i in range(n):
        u = i / max(1, n - 1)
        if u < 0.28:
            env = lerp(0.78, w_mid_scale, u / 0.28)
        else:
            env = w_mid_scale * max(0.03, (1.0 - (u - 0.28) / 0.72) ** 1.18)
        rxs.append(w_base * env)
        rys.append(t_base * env)
    frames = build_curve_frames(pts, rxs, rys, up_hint=up_hint)

    def diamond_prof(vt: float, th: float) -> tuple[float, float]:
        if not flat_diamond:
            return (1.0, 1.0)
        # Subtle anime ridged ribbon cross-section (sharp edges, puffy center ridge)
        ridge = 1.0 + 0.22 * abs(math.cos(th)) - 0.12 * abs(math.sin(th * 2.0))
        return (ridge, 0.85 + 0.25 * abs(math.sin(th)))

    add_loft_tube(bm, frames, segs=segs, cap_start=True, cap_end=True, profile_fn=diamond_prof)


def add_claw_or_fang(
    bm: bmesh.types.BMesh,
    base: Vector,
    direction: Vector,
    curl_dir: Vector,
    length: float,
    radius: float,
    segs: int = 8,
    steps: int = 6,
    curl_amt: float = 0.28,
) -> None:
    d = direction.normalized()
    c = curl_dir.normalized()
    pts, rxs, rys = [], [], []
    for i in range(steps):
        u = i / max(1, steps - 1)
        p = base + d * (length * u) + c * (length * curl_amt * (u ** 1.85))
        r = radius * max(0.02, (1.0 - u) ** 1.15)
        pts.append(p)
        rxs.append(r * 0.82)
        rys.append(r * 1.12)
    frames = build_curve_frames(pts, rxs, rys, up_hint=c)
    add_loft_tube(bm, frames, segs=segs, cap_start=True, cap_end=True)


def add_thick_sheet(
    bm: bmesh.types.BMesh,
    grid_pts: list[list[Vector]],
    thickness: float,
    uv_u_range: tuple[float, float] = (0.0, 1.0),
    uv_v_range: tuple[float, float] = (0.0, 1.0),
) -> None:
    """Create a watertight double-walled curved cloth sheet (cape, lapel, sash, torn cuff) from a rows x cols grid."""
    uv_layer = bm.loops.layers.uv.verify()
    rows = len(grid_pts)
    cols = len(grid_pts[0])
    normals = [[Vector((0, 0, 1)) for _ in range(cols)] for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            c0, c1 = max(0, c - 1), min(cols - 1, c + 1)
            r0, r1 = max(0, r - 1), min(rows - 1, r + 1)
            du = grid_pts[r][c1] - grid_pts[r][c0]
            dv = grid_pts[r1][c] - grid_pts[r0][c]
            n = du.cross(dv)
            normals[r][c] = n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))

    front = []
    back = []
    half_t = thickness * 0.5
    for r in range(rows):
        fr, br = [], []
        for c in range(cols):
            p = grid_pts[r][c]
            n = normals[r][c]
            fr.append(bm.verts.new(p + n * half_t))
            br.append(bm.verts.new(p - n * half_t))
        front.append(fr)
        back.append(br)

    u0, u1 = uv_u_range
    v0, v1 = uv_v_range
    for r in range(rows - 1):
        bv0 = 1.0 - lerp(v0, v1, r / max(1, rows - 1))
        bv1 = 1.0 - lerp(v0, v1, (r + 1) / max(1, rows - 1))
        for c in range(cols - 1):
            uu0 = lerp(u0, u1, c / max(1, cols - 1))
            uu1 = lerp(u0, u1, (c + 1) / max(1, cols - 1))
            f1 = bm.faces.new((front[r][c], front[r][c + 1], front[r + 1][c + 1], front[r + 1][c]))
            f1.loops[0][uv_layer].uv = (uu0, bv0)
            f1.loops[1][uv_layer].uv = (uu1, bv0)
            f1.loops[2][uv_layer].uv = (uu1, bv1)
            f1.loops[3][uv_layer].uv = (uu0, bv1)
            f2 = bm.faces.new((back[r][c], back[r + 1][c], back[r + 1][c + 1], back[r][c + 1]))
            f2.loops[0][uv_layer].uv = (uu0, bv0)
            f2.loops[1][uv_layer].uv = (uu0, bv1)
            f2.loops[2][uv_layer].uv = (uu1, bv1)
            f2.loops[3][uv_layer].uv = (uu1, bv0)

    # Stitch all 4 borders cleanly
    for c in range(cols - 1):
        uu0 = lerp(u0, u1, c / max(1, cols - 1))
        uu1 = lerp(u0, u1, (c + 1) / max(1, cols - 1))
        ft = bm.faces.new((back[0][c], back[0][c + 1], front[0][c + 1], front[0][c]))
        for lp in ft.loops:
            lp[uv_layer].uv = (uu0, 1.0 - v0)
        fb = bm.faces.new((front[-1][c], front[-1][c + 1], back[-1][c + 1], back[-1][c]))
        for lp in fb.loops:
            lp[uv_layer].uv = (uu1, 1.0 - v1)
    for r in range(rows - 1):
        bv0 = 1.0 - lerp(v0, v1, r / max(1, rows - 1))
        fl = bm.faces.new((front[r][0], front[r + 1][0], back[r + 1][0], back[r][0]))
        for lp in fl.loops:
            lp[uv_layer].uv = (u0, bv0)
        fr_f = bm.faces.new((back[r][-1], back[r + 1][-1], front[r + 1][-1], front[r][-1]))
        for lp in fr_f.loops:
            lp[uv_layer].uv = (u1, bv0)


def sample_catmull_rom(ctrl: Sequence[Vector], samples_per_seg: int = 8) -> list[Vector]:
    pts: list[Vector] = []
    n = len(ctrl)
    if n < 2:
        return list(ctrl)
    for i in range(n - 1):
        p0 = ctrl[max(0, i - 1)]
        p1 = ctrl[i]
        p2 = ctrl[i + 1]
        p3 = ctrl[min(n - 1, i + 2)]
        steps = samples_per_seg + (1 if i == n - 2 else 0)
        for s in range(steps):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            p = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            pts.append(p)
    return pts


def ground_all_meshes(meshes: list[bpy.types.Object], joints: dict[str, Vector]) -> float:
    """Shift all mesh vertices & joint positions vertically so min_z == 0.000 exactly."""
    min_z = 1e9
    for o in meshes:
        if "Outline" in o.name:
            continue
        for v in o.data.vertices:
            if v.co.z < min_z:
                min_z = v.co.z
    dz = -min_z
    if abs(dz) > 1e-6:
        for o in meshes:
            for v in o.data.vertices:
                v.co.z += dz
            o.data.update()
        for k, val in list(joints.items()):
            joints[k] = Vector((val.x, val.y, val.z + dz))
    return dz


def build_sculpted_hand(
    bm_skin: bmesh.types.BMesh,
    bm_claw: bmesh.types.BMesh | None,
    wrist: Vector,
    dir_vec: Vector,
    side_sign: float,
    scale: float = 1.0,
    claw_len: float = 0.0,
    curl: float = 0.55,
) -> None:
    """Build an expressive anime hand (palm + thumb + 4 curved articulated fingers + optional razor claws!)."""
    fwd = dir_vec.normalized()
    # Palm inner face points inward toward torso (-side_sign * X) and slightly forward (-Y)
    palm_in = Vector((-side_sign * 0.85, -0.52, -0.05)).normalized()
    palm_width = fwd.cross(palm_in).normalized()
    palm_in = palm_width.cross(fwd).normalized()

    # Ensure palm_width points forward (-Y) so index finger is forward and pinky is back
    if palm_width.y > 0:
        palm_width = -palm_width

    # Sculpted rounded palm
    palm_len = 0.092 * scale
    palm_w = 0.044 * scale
    palm_t = 0.022 * scale
    palm_frames = []
    for i, (u, sx, sy) in enumerate(((0.0, 0.72, 0.78), (0.35, 0.96, 1.02), (0.75, 1.08, 0.98), (1.0, 1.02, 0.78))):
        c = wrist + fwd * (palm_len * u)
        palm_frames.append((c, palm_width, palm_in, palm_w * sx, palm_t * sy))
    add_loft_tube(bm_skin, palm_frames, segs=12, cap_start=True, cap_end=True)

    # 4 articulated fingers (index -> pinky)
    finger_specs = [
        (0.78, 0.078, 0.0112, curl * 0.88),
        (0.28, 0.086, 0.0118, curl * 0.96),
        (-0.26, 0.080, 0.0110, curl * 1.06),
        (-0.78, 0.064, 0.0095, curl * 1.18),
    ]
    for off_u, flen, frad, fcurl in finger_specs:
        flen *= scale
        frad *= scale
        knuckle = wrist + fwd * (palm_len * 0.96) + palm_width * (palm_w * off_u)
        d0 = (fwd * 0.92 + palm_width * (off_u * 0.14) + palm_in * (0.24 * fcurl)).normalized()
        p1 = knuckle + d0 * (flen * 0.44)
        d1 = (d0 + palm_in * (0.72 * fcurl)).normalized()
        p2 = p1 + d1 * (flen * 0.34)
        d2 = (d1 + palm_in * (0.68 * fcurl)).normalized()
        p3 = p2 + d2 * (flen * 0.25)
        f_pts = [knuckle, p1, p2, p3]
        f_rad = [frad, frad * 0.88, frad * 0.76, frad * 0.56]
        add_loft_tube(bm_skin, build_curve_frames(f_pts, f_rad, f_rad, up_hint=palm_width), segs=8, cap_start=True, cap_end=True)
        if bm_claw is not None and claw_len > 0.0:
            add_claw_or_fang(
                bm_claw, p3 - d2 * (frad * 0.35), d2, palm_in,
                length=claw_len * scale * (0.85 if off_u < -0.5 else 1.0),
                radius=frad * 0.68, segs=7, steps=5, curl_amt=0.34,
            )

    # Opposable thumb
    t_base = wrist + fwd * (palm_len * 0.36) + palm_width * (palm_w * 0.94) + palm_in * (palm_t * 0.45)
    td0 = (fwd * 0.58 + palm_width * 0.62 + palm_in * 0.52).normalized()
    tp1 = t_base + td0 * (0.044 * scale)
    td1 = (fwd * 0.65 + palm_width * 0.18 + palm_in * 0.74).normalized()
    tp2 = tp1 + td1 * (0.036 * scale)
    t_rad = [0.0155 * scale, 0.0130 * scale, 0.0096 * scale]
    add_loft_tube(bm_skin, build_curve_frames([t_base, tp1, tp2], t_rad, t_rad, up_hint=fwd), segs=8, cap_start=True, cap_end=True)
    if bm_claw is not None and claw_len > 0.0:
        add_claw_or_fang(
            bm_claw, tp2 - td1 * (0.004 * scale), td1, palm_in,
            length=claw_len * scale * 0.92, radius=0.0086 * scale, segs=7, steps=5, curl_amt=0.30,
        )


# ============================================================================
# SECTION 3 — FORM 1: ROB LUCCI (CP0 BASE + HATTORI)
# ============================================================================

def build_hattori(
    perch: Vector,
    mats: dict[str, bpy.types.Material],
) -> list[bpy.types.Object]:
    """Sculpt Hattori, Rob Lucci's iconic white pigeon with tiny dark bowtie, perched on right shoulder (-X)."""
    objs: list[bpy.types.Object] = []
    yaw = math.radians(16.0)  # Proudly angled slightly outward toward front-right (-Y, -X)
    rot_m = Matrix.Rotation(yaw, 3, "Z")

    def wp(x: float, y: float, z: float) -> Vector:
        return perch + rot_m @ Vector((x, y, z))

    # --- White plump pigeon body, arched neck, cute round head, layered wings & fanned tail ---
    bm_body = bmesh.new()
    # Plump pigeon torso (tilted gracefully from chest up-front to tail back-down)
    body_pts = [
        wp(0.0, 0.068, 0.040),
        wp(0.0, 0.036, 0.056),
        wp(0.0, -0.002, 0.072),
        wp(0.0, -0.034, 0.088),
        wp(0.0, -0.044, 0.118),
        wp(0.0, -0.042, 0.146),
        wp(0.0, -0.036, 0.168),
    ]
    rx_b = [0.015, 0.036, 0.048, 0.046, 0.030, 0.024, 0.012]
    ry_b = [0.012, 0.034, 0.046, 0.044, 0.028, 0.024, 0.012]
    add_loft_tube(bm_body, build_curve_frames(body_pts, rx_b, ry_b, up_hint=Vector((0, 0, 1))), segs=16)

    # Cute round pigeon head crown
    add_ellipsoid(
        bm_body, wp(0.0, -0.044, 0.164), Vector((0.029, 0.033, 0.029)),
        segs_u=16, segs_v=10, rot_euler=(0.0, 0.0, yaw),
    )

    # Folded layered plump white wings hugging sides
    for side in (-1.0, 1.0):
        w_pts = [
            wp(side * 0.038, -0.020, 0.088),
            wp(side * 0.049, 0.012, 0.076),
            wp(side * 0.042, 0.052, 0.058),
            wp(side * 0.022, 0.088, 0.040),
            wp(side * 0.008, 0.112, 0.028),
        ]
        add_loft_tube(
            bm_body,
            build_curve_frames(w_pts, [0.014, 0.019, 0.017, 0.012, 0.004], [0.026, 0.034, 0.028, 0.016, 0.005]),
            segs=10,
        )

    # Fanned overlapping tail feathers projecting cleanly backward (+Y)
    for fi in (-2, -1, 0, 1, 2):
        ang_f = fi * 0.11
        t_pts = [
            wp(fi * 0.006, 0.058, 0.042),
            wp(fi * 0.014 + math.sin(ang_f) * 0.02, 0.105, 0.025),
            wp(fi * 0.021 + math.sin(ang_f) * 0.035, 0.148, 0.008),
        ]
        add_loft_tube(
            bm_body,
            build_curve_frames(t_pts, [0.012, 0.014, 0.008], [0.004, 0.0035, 0.002]),
            segs=8,
        )
    objs.append(create_obj_from_bm("Hattori_Body", bm_body, mats["hattori_white"]))

    # Subtle pale-grey wingtip bar stripes (classic pigeon silhouette!)
    bm_tip = bmesh.new()
    for side in (-1.0, 1.0):
        for bar_y, bar_z in ((0.052, 0.060), (0.072, 0.050)):
            add_ellipsoid(
                bm_tip, wp(side * 0.044, bar_y, bar_z), Vector((0.007, 0.012, 0.021)),
                segs_u=10, segs_v=8, rot_euler=(0.35, 0.0, yaw + side * 0.18),
            )
    objs.append(create_obj_from_bm("Hattori_WingBars", bm_tip, mats["hattori_grey"]))

    # Cute tiny amber-orange beak + white cere bump
    bm_beak = bmesh.new()
    bk_pts = [
        wp(0.0, -0.072, 0.162),
        wp(0.0, -0.090, 0.158),
        wp(0.0, -0.105, 0.151),
    ]
    add_loft_tube(bm_beak, build_curve_frames(bk_pts, [0.011, 0.0075, 0.0018], [0.0095, 0.0062, 0.0014]), segs=10)
    objs.append(create_obj_from_bm("Hattori_Beak", bm_beak, mats["hattori_beak"]))

    bm_cere = bmesh.new()
    add_ellipsoid(bm_cere, wp(0.0, -0.073, 0.168), Vector((0.009, 0.007, 0.0055)), segs_u=10, segs_v=8)
    objs.append(create_obj_from_bm("Hattori_Cere", bm_cere, mats["hattori_white"]))

    # Expressive round dark eyes + bright white anime catchlights + proud stern mini-brow!
    bm_eye = bmesh.new()
    bm_hl = bmesh.new()
    for side in (-1.0, 1.0):
        ec = wp(side * 0.024, -0.060, 0.170)
        add_ellipsoid(bm_eye, ec, Vector((0.0058, 0.0062, 0.0066)), segs_u=10, segs_v=8)
        add_ellipsoid(bm_hl, wp(side * 0.0275, -0.064, 0.173), Vector((0.0024, 0.0024, 0.0026)), segs_u=8, segs_v=6)
    objs.append(create_obj_from_bm("Hattori_Eyes", bm_eye, mats["eye_black"]))
    objs.append(create_obj_from_bm("Hattori_EyeHL", bm_hl, mats["eye_white"]))

    # Iconic tiny dark CP0 collar + crisp bowtie with subtle miniature tie blade!
    bm_tie = bmesh.new()
    # Neck ribbon band
    ring_pts = []
    for k in range(16):
        th = math.tau * k / 16
        ring_pts.append(wp(math.cos(th) * 0.031, -0.043 + math.sin(th) * 0.031, 0.124))
    ring_pts.append(ring_pts[0])
    add_loft_tube(bm_tie, build_curve_frames(ring_pts, [0.0055] * len(ring_pts), [0.0055] * len(ring_pts)), segs=8, cap_start=False, cap_end=False)
    # Bowtie wings (crisp sculpted double triangle pillows)
    for side in (-1.0, 1.0):
        bw_pts = [
            wp(side * 0.004, -0.075, 0.122),
            wp(side * 0.017, -0.075, 0.122),
            wp(side * 0.029, -0.071, 0.122),
        ]
        add_loft_tube(bm_tie, build_curve_frames(bw_pts, [0.005, 0.006, 0.005], [0.006, 0.012, 0.016]), segs=8)
    # Tiny crisp dark necktie tail peeking beneath knot (cute signature CP0 Hattori!)
    nt_pts = [
        wp(0.0, -0.076, 0.120),
        wp(0.0, -0.080, 0.100),
        wp(0.0, -0.077, 0.078),
    ]
    add_loft_tube(bm_tie, build_curve_frames(nt_pts, [0.006, 0.010, 0.002], [0.004, 0.004, 0.002]), segs=8)
    objs.append(create_obj_from_bm("Hattori_Bowtie", bm_tie, mats["dark_slate"]))

    # Tiny gold bowtie center knot
    bm_knot = bmesh.new()
    add_ellipsoid(bm_knot, wp(0.0, -0.078, 0.122), Vector((0.0072, 0.0065, 0.0078)), segs_u=10, segs_v=8)
    objs.append(create_obj_from_bm("Hattori_BowtieKnot", bm_knot, mats["gold"]))

    # Cute coral-pink pigeon legs & gripping toes planted directly into epaulette surface (Z = perch.z!)
    bm_feet = bmesh.new()
    for side in (-1.0, 1.0):
        lx = side * 0.018
        leg_pts = [wp(lx, 0.004, 0.042), wp(lx, 0.000, 0.020), wp(lx, -0.004, 0.002)]
        add_loft_tube(bm_feet, build_curve_frames(leg_pts, [0.0055, 0.0042, 0.0042]), segs=8)
        for ta, tlen in ((-0.42, 0.024), (0.0, 0.028), (0.42, 0.024), (math.pi, 0.018)):
            tp = [
                wp(lx, -0.004, 0.003),
                wp(lx + math.sin(ta) * tlen * 0.55, -0.004 - math.cos(ta) * tlen * 0.55, 0.002),
                wp(lx + math.sin(ta) * tlen, -0.004 - math.cos(ta) * tlen, -0.004),
            ]
            add_loft_tube(bm_feet, build_curve_frames(tp, [0.0038, 0.0032, 0.0018]), segs=6)
    objs.append(create_obj_from_bm("Hattori_Feet", bm_feet, mats["hattori_feet"]))
    return objs


def build_lucci_base() -> tuple[list[bpy.types.Object], dict[str, Vector]]:
    """Build Form 1: Rob Lucci (CP0 Base + Iconic Tall White Top Hat + Flowing Cape + Hattori)."""
    img_suit = load_packed_image(TEX_DIR / "lucci_base_suit.png", "LucciBaseSuitTex")
    img_cape = load_packed_image(TEX_DIR / "lucci_base_cape.png", "LucciBaseCapeTex")
    img_face = load_packed_image(TEX_DIR / "lucci_base_face.png", "LucciBaseFaceTex")

    mats = {
        "suit_white": make_mat("Lucci_CP0_SuitWhite", "#f6f8fc", roughness=0.58, specular=0.22, albedo_img=img_suit),
        "cape_white": make_mat("Lucci_CP0_CapeWhite", "#f6f8fd", roughness=0.60, specular=0.20, albedo_img=img_cape),
        "cape_lining": make_mat("Lucci_CP0_CapeLining", "#d9e0ee", roughness=0.72, specular=0.14),
        "shirt_white": make_mat("Lucci_CP0_ShirtWhite", "#ffffff", roughness=0.52, specular=0.22),
        "hat_white": make_mat("Lucci_CP0_HatWhite", "#f9fafd", roughness=0.50, specular=0.26),
        "dark_slate": make_mat("Lucci_CP0_DarkSlate", "#1f2433", roughness=0.46, specular=0.35),
        "glove_dark": make_mat("Lucci_CP0_DarkGlove", "#181b25", roughness=0.36, specular=0.45, coat=0.18),
        "shoe_black": make_mat("Lucci_CP0_ShoeBlack", "#12151e", roughness=0.22, metallic=0.10, specular=0.62, coat=0.45),
        "gold": make_mat("Lucci_CP0_Gold", "#e8bd42", roughness=0.26, metallic=0.86, specular=0.65),
        "crimson": make_mat("Lucci_CP0_Crimson", "#c61e36", roughness=0.42, specular=0.38),
        "crimson_dark": make_mat("Lucci_CP0_CrimsonDark", "#7d1022", roughness=0.48, specular=0.30),
        "skin": make_mat("Lucci_CP0_Skin", "#e8be9e", roughness=0.62, specular=0.16, albedo_img=img_face),
        "hair": make_mat("Lucci_CP0_HairBlack", "#121521", roughness=0.68, specular=0.18, coat=0.0),
        "beard": make_mat("Lucci_CP0_BeardBlack", "#12141e", roughness=0.76, specular=0.12),
        "eye_white": make_mat("Lucci_CP0_EyeWhite", "#ffffff", roughness=0.18, emissive_hex="#ffffff", emissive_strength=0.18),
        "eye_iris": make_mat("Lucci_CP0_EyeIris", "#242c3e", roughness=0.12, specular=0.80, coat=0.6),
        "eye_black": make_mat("Lucci_CP0_EyeBlack", "#090a10", roughness=0.10, specular=0.85),
        "hattori_white": make_mat("Hattori_White", "#fcfdff", roughness=0.52, specular=0.24),
        "hattori_grey": make_mat("Hattori_GreyBar", "#bfc8d9", roughness=0.58, specular=0.18),
        "hattori_beak": make_mat("Hattori_Beak", "#eda136", roughness=0.36, specular=0.42),
        "hattori_feet": make_mat("Hattori_Feet", "#e47b69", roughness=0.48, specular=0.28),
        "outline": make_outline_mat("Lucci_Base_Outline", "#151828"),
    }

    # Exact heroic Oda 8.2-head tall CP0 proportions (head top ~1.84m, tall top hat ~2.12m, centered ~1.95m presence)
    joints: dict[str, Vector] = {
        "hips": Vector((0.0, 0.0, 0.99)),
        "spine": Vector((0.0, -0.005, 1.15)),
        "chest": Vector((0.0, -0.008, 1.37)),
        "neck": Vector((0.0, -0.012, 1.50)),
        "head": Vector((0.0, -0.015, 1.59)),
        "head_top": Vector((0.0, -0.015, 1.84)),
        # Clean confident A-pose arms
        "sh_l": Vector((0.225, 0.002, 1.445)),
        "el_l": Vector((0.365, 0.024, 1.165)),
        "wr_l": Vector((0.465, -0.050, 0.895)),
        "sh_r": Vector((-0.225, 0.002, 1.445)),
        "el_r": Vector((-0.365, 0.024, 1.165)),
        "wr_r": Vector((-0.465, -0.050, 0.895)),
        # Tall sleek legs
        "hip_l": Vector((0.104, 0.0, 0.96)),
        "knee_l": Vector((0.118, -0.014, 0.51)),
        "ankle_l": Vector((0.128, 0.012, 0.088)),
        "toe_l": Vector((0.140, -0.175, 0.018)),
        "hip_r": Vector((-0.104, 0.0, 0.96)),
        "knee_r": Vector((-0.118, -0.014, 0.51)),
        "ankle_r": Vector((-0.128, 0.012, 0.088)),
        "toe_r": Vector((-0.140, -0.175, 0.018)),
        # Cape chain
        "cape_top": Vector((0.0, 0.145, 1.46)),
        "cape_mid": Vector((0.0, 0.245, 0.96)),
        "cape_low": Vector((0.0, 0.375, 0.36)),
    }

    meshes: list[bpy.types.Object] = []
    outline_targets: list[tuple[bpy.types.Object, float]] = []

    ax_x, ax_y = Vector((1.0, 0.0, 0.0)), Vector((0.0, 1.0, 0.0))

    # ------------------------------------------------------------------
    # 1. Double-breasted White CP0 Suit Jacket Torso & Tailored Skirt
    # ------------------------------------------------------------------
    bm_torso = bmesh.new()
    torso_rings = [
        (Vector((0.0, -0.008, 1.485)), ax_x, ax_y, 0.148, 0.098),
        (Vector((0.0, -0.004, 1.455)), ax_x, ax_y, 0.232, 0.126),
        (Vector((0.0, -0.008, 1.375)), ax_x, ax_y, 0.214, 0.134),
        (Vector((0.0, -0.010, 1.265)), ax_x, ax_y, 0.180, 0.122),
        (Vector((0.0, -0.006, 1.155)), ax_x, ax_y, 0.146, 0.106),
        (Vector((0.0, -0.002, 1.055)), ax_x, ax_y, 0.142, 0.104),  # Tight waist belt line
        (Vector((0.0, 0.000, 0.965)), ax_x, ax_y, 0.168, 0.118),   # Hip flare
        (Vector((0.0, 0.004, 0.840)), ax_x, ax_y, 0.194, 0.129),   # Suit jacket skirt mid
        (Vector((0.0, 0.010, 0.725)), ax_x, ax_y, 0.216, 0.138),   # Crisp tailored hem
    ]

    def suit_prof(vt: float, th: float) -> tuple[float, float]:
        # Broad squared chest, crisp flat-ish front double-breasted plane, slight side skirt pleat
        is_front = max(0.0, -math.sin(th))
        is_back = max(0.0, math.sin(th))
        chest_b = math.exp(-((vt - 0.28) / 0.16) ** 2)
        sy = 1.0 + 0.09 * is_front * chest_b - 0.04 * is_back * smoothstep(0.35, 0.65, vt)
        sx = 1.0 + 0.04 * (abs(math.cos(th)) ** 2) * (1.0 - vt * 0.4)
        # Subtle skirt hem drape ripples
        if vt > 0.62:
            k = (vt - 0.62) / 0.38
            sx += 0.03 * k * math.cos(th * 6.0)
            sy += 0.04 * k * math.cos(th * 6.0)
        return (sx, sy)

    add_loft_tube(bm_torso, torso_rings, segs=30, profile_fn=suit_prof, u_offset=0.25)
    # Double-breasted front overlap panel (starts cleanly below the tie V-opening z <= 1.24!)
    ov_grid = []
    for r in range(8):
        vt = r / 7.0
        z = lerp(1.235, 0.728, vt)
        row = []
        y_base = lerp(-0.146, -0.148, vt) + 0.022 * math.exp(-((vt - 0.42) / 0.24) ** 2)
        w_half = lerp(0.092, 0.108, vt)
        for c in range(7):
            uc = (c / 6.0) * 2.0 - 1.0
            x = uc * w_half
            y = y_base + 0.024 * (uc * uc)
            row.append(Vector((x, y, z)))
        ov_grid.append(row)
    add_thick_sheet(bm_torso, ov_grid, thickness=0.010)
    obj_torso = create_obj_from_bm("Lucci_SuitTorso", bm_torso, mats["suit_white"])
    meshes.append(obj_torso)
    outline_targets.append((obj_torso, 0.0040))

    # Crisp white collared dress shirt V-insert (projected cleanly IN FRONT of upper chest!)
    def chest_front_y(z: float, x: float) -> float:
        # Matches evaluated suit_prof front surface plus crisp forward clearance
        zt = clamp((1.485 - z) / (1.485 - 1.18), 0.0, 1.0)
        bulge = math.sin(zt * math.pi * 0.88)
        y_surf = lerp(-0.112, -0.136, zt) - 0.044 * bulge
        return y_surf + (x * x) * 1.45

    bm_shirt = bmesh.new()
    sh_grid = []
    for r in range(7):
        vt = r / 6.0
        z = lerp(1.505, 1.215, vt)
        w = lerp(0.068, 0.016, vt)
        row = []
        for c in range(5):
            uc = (c / 4.0) * 2.0 - 1.0
            x = uc * w
            row.append(Vector((x, chest_front_y(z, x) - 0.004, z)))
        sh_grid.append(row)
    add_thick_sheet(bm_shirt, sh_grid, thickness=0.010)
    # Shirt collar wings hugging neck
    for side in (-1.0, 1.0):
        cg = []
        for r in range(4):
            vt = r / 3.0
            row = []
            for c in range(5):
                uc = c / 4.0
                ang = lerp(0.16, 1.44, uc) * side
                rad = lerp(0.068, 0.082, vt)
                z = lerp(1.536, 1.480, vt) - 0.020 * (1.0 - uc) * vt
                row.append(Vector((math.sin(ang) * rad, -0.016 - math.cos(ang) * rad, z)))
            cg.append(row)
        add_thick_sheet(bm_shirt, cg, thickness=0.008)
    meshes.append(create_obj_from_bm("Lucci_DressShirt", bm_shirt, mats["shirt_white"]))

    # Sharp sculpted DARK SLATE peaked lapels (100% clear in front of white jacket — ZERO clipping!)
    bm_lapel = bmesh.new()
    for side in (-1.0, 1.0):
        lg = []
        for r in range(9):
            vt = r / 8.0
            z = lerp(1.505, 1.195, vt)
            in_x = side * lerp(0.068, 0.016, vt)
            peak = math.exp(-((vt - 0.36) / 0.16) ** 2)
            out_x = side * (lerp(0.105, 0.068, vt) + 0.072 * peak)
            row = []
            for c in range(5):
                uc = c / 4.0
                x = lerp(in_x, out_x, uc)
                y = chest_front_y(z, x) - 0.012 - 0.005 * uc * peak
                row.append(Vector((x, y, z)))
            lg.append(row)
        add_thick_sheet(bm_lapel, lg, thickness=0.012)
    obj_lapel = create_obj_from_bm("Lucci_SuitLapels", bm_lapel, mats["dark_slate"])
    meshes.append(obj_lapel)
    outline_targets.append((obj_lapel, 0.0028))

    # Rich crimson silk necktie (sculpted Windsor knot + full bold clean tie blade!) + left lapel crimson ROSE!
    bm_tie = bmesh.new()
    knot_y = chest_front_y(1.482, 0.0) - 0.012
    add_ellipsoid(bm_tie, Vector((0.0, knot_y, 1.480)), Vector((0.022, 0.014, 0.019)), segs_u=12, segs_v=8)
    tie_pts = [
        Vector((0.0, chest_front_y(1.468, 0.0) - 0.012, 1.468)),
        Vector((0.0, chest_front_y(1.410, 0.0) - 0.014, 1.410)),
        Vector((0.0, chest_front_y(1.345, 0.0) - 0.014, 1.345)),
        Vector((0.0, chest_front_y(1.275, 0.0) - 0.014, 1.275)),
        Vector((0.0, chest_front_y(1.218, 0.0) - 0.012, 1.218)),
    ]
    add_loft_tube(
        bm_tie,
        build_curve_frames(tie_pts, [0.014, 0.022, 0.027, 0.028, 0.006], [0.007, 0.008, 0.008, 0.007, 0.004]),
        segs=10,
    )
    # Sculpted crimson rose boutonniere on left dark-slate lapel (+X)
    rc_z, rc_x = 1.375, 0.112
    rc = Vector((rc_x, chest_front_y(rc_z, rc_x) - 0.022, rc_z))
    add_ellipsoid(bm_tie, rc, Vector((0.014, 0.010, 0.014)), segs_u=10, segs_v=8)
    for k in range(6):
        ang = math.tau * k / 6.0
        pc = rc + Vector((math.cos(ang) * 0.014, -0.005, math.sin(ang) * 0.014))
        add_ellipsoid(bm_tie, pc, Vector((0.011, 0.006, 0.012)), segs_u=8, segs_v=6, rot_euler=(0.35, 0.0, ang))
    meshes.append(create_obj_from_bm("Lucci_CrimsonTieRose", bm_tie, mats["crimson"]))

    # Rose inner core shadow
    bm_rcore = bmesh.new()
    add_ellipsoid(bm_rcore, rc + Vector((0.0, -0.009, 0.0)), Vector((0.007, 0.005, 0.007)), segs_u=8, segs_v=6)
    meshes.append(create_obj_from_bm("Lucci_RoseCore", bm_rcore, mats["crimson_dark"]))

    # 6 Gold double-breasted buttons (clearly forward of overlap panel!) + belt buckle + yellow/gold CP0 shoulder epaulettes!
    bm_gold = bmesh.new()
    for side in (-1.0, 1.0):
        for bz, by, bx in ((1.185, -0.155, 0.064), (1.092, -0.146, 0.060), (0.985, -0.148, 0.066)):
            add_ellipsoid(
                bm_gold, Vector((side * bx, by, bz)), Vector((0.014, 0.0075, 0.014)),
                segs_u=12, segs_v=8,
            )
    # Sleek belt gold buckle
    add_ellipsoid(bm_gold, Vector((0.0, -0.125, 1.045)), Vector((0.036, 0.014, 0.026)), segs_u=12, segs_v=8)
    # Yellow/gold CP0 shoulder epaulettes with bullion fringe bars!
    for side in (-1.0, 1.0):
        ep_pts = [
            Vector((side * 0.135, 0.002, 1.498)),
            Vector((side * 0.215, 0.002, 1.492)),
            Vector((side * 0.295, 0.002, 1.472)),
        ]
        add_loft_tube(
            bm_gold,
            build_curve_frames(ep_pts, [0.016, 0.018, 0.020], [0.052, 0.064, 0.072], up_hint=Vector((0, 0, 1))),
            segs=12,
        )
        # Hanging bullion fringe cords on outer shoulder edge
        for fi in range(-4, 5):
            fy = fi * 0.014
            fp = [
                Vector((side * 0.295, fy, 1.468)),
                Vector((side * 0.312, fy, 1.432)),
                Vector((side * 0.316, fy, 1.396)),
            ]
            add_loft_tube(bm_gold, build_curve_frames(fp, [0.0068, 0.0065, 0.0052]), segs=6)
    # Cufflink gold buttons on sleeves
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        wr = joints[f"wr_{s_tag}"]
        el = joints[f"el_{s_tag}"]
        d_arm = (wr - el).normalized()
        for off in (0.032, 0.056):
            p = wr - d_arm * off + Vector((sign * 0.038, 0.018, 0.0))
            add_ellipsoid(bm_gold, p, Vector((0.0068, 0.0068, 0.0068)), segs_u=8, segs_v=6)
    meshes.append(create_obj_from_bm("Lucci_GoldTrimButtons", bm_gold, mats["gold"]))

    # Dark slate belt wrapping waist
    bm_belt = bmesh.new()
    b_rings = [
        (Vector((0.0, -0.003, 1.068)), ax_x, ax_y, 0.151, 0.116),
        (Vector((0.0, -0.003, 1.022)), ax_x, ax_y, 0.153, 0.118),
    ]
    add_loft_tube(bm_belt, b_rings, segs=26)
    meshes.append(create_obj_from_bm("Lucci_SuitBelt", bm_belt, mats["dark_slate"]))

    # ------------------------------------------------------------------
    # 2. Flowing White CP0 Shoulder Cape / Coat + High Upturned Collar + Draped Sleeves
    # ------------------------------------------------------------------
    bm_cape = bmesh.new()
    rows_c, cols_c = 14, 21
    cape_grid = []
    for r in range(rows_c):
        vt = r / (rows_c - 1)
        z = lerp(1.485, 0.315, vt ** 0.96)
        # Cape sweeps gracefully backward (+Y) and billows wide toward bottom hem
        y_center = lerp(0.115, 0.435, vt ** 1.15)
        span_x = lerp(0.285, 0.560, vt ** 0.85)
        row = []
        for c in range(cols_c):
            uc = (c / (cols_c - 1)) * 2.0 - 1.0  # -1 (R) to +1 (L)
            # Wrap slightly forward around upper shoulders
            wrap = math.cos(uc * math.pi * 0.5)
            x = uc * span_x
            y_wrap = lerp(0.135, 0.095, vt) * (1.0 - wrap)
            # 5 rich sculpted anime vertical drape wave pleats!
            pleat = math.sin(uc * math.pi * 4.5) * lerp(0.006, 0.048, vt ** 1.1)
            row.append(Vector((x, y_center - y_wrap + pleat, z)))
        cape_grid.append(row)
    add_thick_sheet(bm_cape, cape_grid, thickness=0.017)

    # High aristocratic upturned CP0 standing white coat collar behind neck/ears!
    col_grid = []
    for r in range(6):
        vt = r / 5.0
        z = lerp(1.472, 1.628, vt)
        rad = lerp(0.128, 0.168, vt ** 0.9)
        row = []
        for c in range(15):
            uc = (c / 14.0) * 2.0 - 1.0
            # Back semicircle (+Y) wrapping around sides to uc=+-1 near front collarbone
            ang = uc * math.radians(118.0)
            x = math.sin(ang) * rad * 1.08
            y = 0.008 + math.cos(ang) * rad * 0.96 + 0.018 * vt
            row.append(Vector((x, y, z + 0.012 * (1.0 - abs(uc)) * vt)))
        col_grid.append(row)
    add_thick_sheet(bm_cape, col_grid, thickness=0.015)

    # Iconic empty draped coat sleeves hanging stylishly behind both shoulders (One Piece CP0/Justice coat!)
    for side in (-1.0, 1.0):
        ds_pts = [
            Vector((side * 0.285, 0.068, 1.425)),
            Vector((side * 0.365, 0.145, 1.245)),
            Vector((side * 0.425, 0.220, 1.055)),
            Vector((side * 0.465, 0.280, 0.885)),
        ]
        add_loft_tube(
            bm_cape,
            build_curve_frames(ds_pts, [0.056, 0.054, 0.052, 0.050], [0.036, 0.030, 0.026, 0.024]),
            segs=12,
        )
    obj_cape = create_obj_from_bm("Lucci_CP0_Cape", bm_cape, mats["cape_white"])
    meshes.append(obj_cape)
    outline_targets.append((obj_cape, 0.0046))

    # Crisp gold braid edge ribbon along upturned collar top
    bm_ctrim = bmesh.new()
    ct_pts = []
    for c in range(17):
        uc = (c / 16.0) * 2.0 - 1.0
        ang = uc * math.radians(118.0)
        ct_pts.append(Vector((math.sin(ang) * 0.181, 0.026 + math.cos(ang) * 0.161, 1.628 + 0.012 * (1.0 - abs(uc)))))
    add_loft_tube(bm_ctrim, build_curve_frames(ct_pts, [0.0095] * len(ct_pts)), segs=8)
    meshes.append(create_obj_from_bm("Lucci_CollarGoldTrim", bm_ctrim, mats["gold"]))

    # ------------------------------------------------------------------
    # 3. Tailored White Suit Sleeves & Sleek Dark Leather Gloved Hands
    # ------------------------------------------------------------------
    bm_arms = bmesh.new()
    bm_hands = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        sh, el, wr = joints[f"sh_{s_tag}"], joints[f"el_{s_tag}"], joints[f"wr_{s_tag}"]
        # Smooth tailored shoulder cap + bicep + elbow crease + tapered wrist cuff
        a_pts = [
            sh + Vector((-sign * 0.035, 0.0, 0.010)),
            sh,
            sh.lerp(el, 0.35),
            sh.lerp(el, 0.72),
            el,
            el.lerp(wr, 0.35),
            el.lerp(wr, 0.78),
            wr - (wr - el).normalized() * 0.012,
        ]
        a_rx = [0.072, 0.070, 0.061, 0.056, 0.052, 0.050, 0.044, 0.045]
        a_ry = [0.072, 0.068, 0.058, 0.054, 0.050, 0.048, 0.042, 0.043]
        add_loft_tube(bm_arms, build_curve_frames(a_pts, a_rx, a_ry, up_hint=Vector((0, -1, 0))), segs=16)

        # Dark leather gloved hand (subtle lethal assassin curl!)
        h_dir = (wr - el).normalized() * 0.85 + Vector((-sign * 0.14, -0.25, -0.35))
        build_sculpted_hand(bm_hands, None, wr - (wr - el).normalized() * 0.010, h_dir, sign, scale=0.98, curl=0.58)

    obj_arms = create_obj_from_bm("Lucci_SuitArms", bm_arms, mats["suit_white"])
    obj_hands = create_obj_from_bm("Lucci_GlovedHands", bm_hands, mats["glove_dark"])
    meshes.extend([obj_arms, obj_hands])
    outline_targets.append((obj_arms, 0.0040))
    outline_targets.append((obj_hands, 0.0028))

    # ------------------------------------------------------------------
    # 4. Sleek White CP0 Trousers & Polished Dark Dress Shoes (grounded Z=0)
    # ------------------------------------------------------------------
    bm_legs = bmesh.new()
    bm_shoes = bmesh.new()
    # Pelvis bridge
    add_ellipsoid(bm_legs, Vector((0.0, 0.002, 0.945)), Vector((0.165, 0.114, 0.115)), segs_u=18, segs_v=10)
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        hip, knee, ankle, toe = (
            joints[f"hip_{s_tag}"], joints[f"knee_{s_tag}"],
            joints[f"ankle_{s_tag}"], joints[f"toe_{s_tag}"],
        )
        l_pts = [
            hip + Vector((0, 0, 0.04)),
            hip.lerp(knee, 0.25),
            hip.lerp(knee, 0.65),
            knee,
            knee.lerp(ankle, 0.35),
            knee.lerp(ankle, 0.72),
            ankle + Vector((0, -0.005, -0.012)),
        ]
        l_rx = [0.092, 0.088, 0.076, 0.068, 0.068, 0.064, 0.068]
        l_ry = [0.098, 0.094, 0.080, 0.072, 0.074, 0.068, 0.076]

        def trouser_prof(vt: float, th: float) -> tuple[float, float]:
            # Subtle crisp front center trouser iron crease!
            crease = max(0.0, -math.sin(th)) ** 5.0 * 0.09
            return (1.0, 1.0 + crease)

        add_loft_tube(bm_legs, build_curve_frames(l_pts, l_rx, l_ry, up_hint=Vector((0, -1, 0))), segs=18, profile_fn=trouser_prof)

        # Sleek pointed glossy dark anime dress shoe resting FLAT on Z=0.000!
        heel_c = Vector((ankle.x, ankle.y + 0.046, 0.0))
        mid_c = Vector((lerp(ankle.x, toe.x, 0.45), lerp(ankle.y, toe.y, 0.45), 0.0))
        tip_c = Vector((toe.x, toe.y - 0.025, 0.0))
        shoe_pts = [
            heel_c + Vector((0, 0.015, 0.036)),
            heel_c + Vector((0, -0.010, 0.044)),
            Vector((ankle.x, ankle.y, 0.056)),
            mid_c + Vector((0, 0, 0.036)),
            tip_c + Vector((0, 0.032, 0.024)),
            tip_c + Vector((0, 0.0, 0.015)),
        ]
        s_rx = [0.038, 0.044, 0.047, 0.046, 0.038, 0.016]
        s_ry = [0.034, 0.044, 0.052, 0.035, 0.023, 0.012]
        shoe_rings = build_curve_frames(shoe_pts, s_rx, s_ry, up_hint=Vector((0, 0, 1)))
        verts_s = add_loft_tube(bm_shoes, shoe_rings, segs=14)
        # Flatten shoe bottom strictly onto Z=0.000 for crisp grounded stance!
        for ring in verts_s:
            for v in ring:
                if v.co.z < 0.012:
                    v.co.z = 0.0

    obj_legs = create_obj_from_bm("Lucci_SuitTrousers", bm_legs, mats["suit_white"])
    obj_shoes = create_obj_from_bm("Lucci_DressShoes", bm_shoes, mats["shoe_black"])
    meshes.extend([obj_legs, obj_shoes])
    outline_targets.append((obj_legs, 0.0042))
    outline_targets.append((obj_shoes, 0.0030))

    # ------------------------------------------------------------------
    # 5. Sharp Aristocratic Anime Head, Piercing Eyes, Iconic Goatee, Wavy Jet-Black Hair
    # ------------------------------------------------------------------
    hc = Vector((0.0, -0.018, 1.695))
    bm_head = bmesh.new()
    # Neck column
    nk_pts = [
        Vector((0.0, -0.010, 1.465)),
        Vector((0.0, -0.014, 1.540)),
        Vector((0.0, -0.018, 1.618)),
    ]
    add_loft_tube(bm_head, build_curve_frames(nk_pts, [0.062, 0.056, 0.058], [0.062, 0.058, 0.062]), segs=16)

    # Sculpted anime head with narrow sharp aristocratic jaw, cheekbones & flat eye sockets
    def anime_head_deform(lp: Vector) -> Vector:
        x, y, z = lp.x, lp.y, lp.z
        # Normalize roughly
        zn = z / 0.145
        if zn < 0.0:
            # Taper strongly toward sharp Oda masculine chin!
            k = clamp(-zn, 0.0, 1.0)
            jaw_taper = lerp(1.0, 0.44, k ** 1.25)
            x *= jaw_taper
            if y < 0:
                y *= lerp(1.0, 0.88, k ** 1.1)
                # Slight protruding confident chin point
                if k > 0.65 and abs(x) < 0.032:
                    y -= 0.014 * (k - 0.65) / 0.35
            else:
                y *= lerp(1.0, 0.56, k ** 1.2)
        else:
            # Slightly flatter temple sides, strong cranium back
            x *= lerp(1.0, 0.96, zn)
        # Flatten front eye plane & add subtle stern brow shelf
        if y < -0.03:
            eye_band = math.exp(-((z - 0.006) / 0.024) ** 2) * math.exp(-((abs(x) - 0.036) / 0.022) ** 2)
            y += 0.008 * eye_band
            brow_ridge = math.exp(-((z - 0.030) / 0.012) ** 2) * math.exp(-(x / 0.068) ** 2)
            y -= 0.009 * brow_ridge
            # Sharp cheekbone highlights
            cheek_b = math.exp(-((z + 0.020) / 0.022) ** 2) * math.exp(-((abs(x) - 0.058) / 0.024) ** 2)
            y -= 0.007 * cheek_b
            # Integrated sharp aristocratic anime nose bridge + tip (zero separate pasted-on seam!)
            if -0.042 < z < 0.028:
                nt = clamp((0.024 - z) / 0.056, 0.0, 1.0)
                n_env = (nt ** 0.85) * (1.0 - smoothstep(-0.028, -0.042, z))
                y -= 0.024 * n_env * math.exp(-(x / lerp(0.011, 0.015, nt)) ** 2)
        return Vector((x, y, z))

    add_ellipsoid(bm_head, hc, Vector((0.098, 0.114, 0.142)), segs_u=34, segs_v=26, deform_fn=anime_head_deform)

    # Sculpted ears on left/right sides
    for side in (-1.0, 1.0):
        add_ellipsoid(
            bm_head, hc + Vector((side * 0.096, 0.006, -0.004)), Vector((0.014, 0.020, 0.036)),
            segs_u=10, segs_v=8, rot_euler=(0.08, side * 0.22, -side * 0.26),
        )
    obj_head = create_obj_from_bm("Lucci_HeadFace", bm_head, mats["skin"])
    meshes.append(obj_head)
    outline_targets.append((obj_head, 0.0026))

    # Cold stern piercing anime eyes (3D sculpted sclera, dark slate iris, slit-like sharp pupil, bright white catchlights, stern brows & cold smirk!)
    bm_ew = bmesh.new()
    bm_ei = bmesh.new()
    bm_eb = bmesh.new()
    for side in (-1.0, 1.0):
        ex = side * 0.037
        ey = hc.y - 0.098
        ez = hc.z + 0.006
        rot_eye = (0.0, 0.0, side * 0.26)
        # Narrow predatory anime sclera
        add_ellipsoid(bm_ew, Vector((ex, ey, ez)), Vector((0.020, 0.007, 0.0095)), segs_u=14, segs_v=8, rot_euler=rot_eye)
        # Piercing dark charcoal-slate iris
        add_ellipsoid(bm_ei, Vector((ex - side * 0.001, ey - 0.0045, ez)), Vector((0.0105, 0.0048, 0.0088)), segs_u=12, segs_v=8, rot_euler=rot_eye)
        # Crisp black pupil core
        add_ellipsoid(bm_eb, Vector((ex - side * 0.001, ey - 0.0072, ez)), Vector((0.0052, 0.0036, 0.0056)), segs_u=10, segs_v=6, rot_euler=rot_eye)
        # Dual bright anime specular highlight catchlights!
        add_ellipsoid(bm_ew, Vector((ex - side * 0.0042, ey - 0.0092, ez + 0.0032)), Vector((0.0029, 0.0022, 0.0029)), segs_u=8, segs_v=6)
        add_ellipsoid(bm_ew, Vector((ex + side * 0.0032, ey - 0.0088, ez - 0.0028)), Vector((0.0017, 0.0016, 0.0017)), segs_u=6, segs_v=5)

        # Thick sharp curved upper eyelid lash line (cold half-lidded CP0 assassin stare!)
        lash_pts = [
            Vector((side * 0.016, hc.y - 0.106, ez + 0.005)),
            Vector((side * 0.035, hc.y - 0.106, ez + 0.0105)),
            Vector((side * 0.056, hc.y - 0.098, ez + 0.0125)),
            Vector((side * 0.062, hc.y - 0.094, ez + 0.0095)),
        ]
        add_loft_tube(bm_eb, build_curve_frames(lash_pts, [0.0028, 0.0042, 0.0038, 0.0018], [0.0035, 0.0046, 0.0038, 0.0018]), segs=6)
        # Subtle lower lash corner
        ll_pts = [
            Vector((side * 0.020, hc.y - 0.104, ez - 0.008)),
            Vector((side * 0.042, hc.y - 0.101, ez - 0.0085)),
            Vector((side * 0.055, hc.y - 0.096, ez - 0.004)),
        ]
        add_loft_tube(bm_eb, build_curve_frames(ll_pts, [0.0014, 0.0018, 0.0014]), segs=6)

        # Sharp stern angled dark eyebrow (angled down tightly toward nose bridge!)
        brow_pts = [
            Vector((side * 0.011, hc.y - 0.114, ez + 0.019)),
            Vector((side * 0.036, hc.y - 0.113, ez + 0.026)),
            Vector((side * 0.064, hc.y - 0.101, ez + 0.032)),
        ]
        add_loft_tube(bm_eb, build_curve_frames(brow_pts, [0.0055, 0.0050, 0.0022], [0.0048, 0.0042, 0.0020]), segs=7)

    # Cold slight confident smirk line!
    mouth_pts = [
        hc + Vector((-0.026, -0.098, -0.066)),
        hc + Vector((-0.008, -0.105, -0.068)),
        hc + Vector((0.012, -0.104, -0.066)),
        hc + Vector((0.030, -0.094, -0.060)),
    ]
    add_loft_tube(bm_eb, build_curve_frames(mouth_pts, [0.0018, 0.0028, 0.0028, 0.0016]), segs=6)

    meshes.append(create_obj_from_bm("Lucci_EyeWhite", bm_ew, mats["eye_white"]))
    meshes.append(create_obj_from_bm("Lucci_EyeIris", bm_ei, mats["eye_iris"]))
    meshes.append(create_obj_from_bm("Lucci_EyeLashBrow", bm_eb, mats["eye_black"]))

    # Iconic Rob Lucci stylized CP0 goatee / chinstrap beard (sleek razor-tailored Oda anime contours!)
    bm_beard = bmesh.new()
    chin_pts = [
        hc + Vector((0.0, -0.094, -0.095)),
        hc + Vector((0.0, -0.093, -0.126)),
        hc + Vector((0.0, -0.086, -0.154)),
        hc + Vector((0.0, -0.078, -0.172)),
    ]
    add_loft_tube(bm_beard, build_curve_frames(chin_pts, [0.024, 0.025, 0.017, 0.004], [0.011, 0.012, 0.010, 0.003]), segs=10)
    for side in (-1.0, 1.0):
        prong = sample_catmull_rom([
            hc + Vector((side * 0.022, -0.089, -0.130)),
            hc + Vector((side * 0.042, -0.077, -0.106)),
            hc + Vector((side * 0.058, -0.057, -0.076)),
            hc + Vector((side * 0.073, -0.030, -0.044)),
            hc + Vector((side * 0.084, -0.004, -0.016)),
        ], 3)
        add_loft_tube(bm_beard, build_curve_frames(prong, [0.0085] * len(prong), [0.0058] * len(prong)), segs=8)
        mbar = [
            hc + Vector((side * 0.023, -0.096, -0.056)),
            hc + Vector((side * 0.029, -0.093, -0.076)),
            hc + Vector((side * 0.023, -0.092, -0.102)),
        ]
        add_loft_tube(bm_beard, build_curve_frames(mbar, [0.0045, 0.0052, 0.0062]), segs=6)
    add_ellipsoid(bm_beard, hc + Vector((0.0, -0.100, -0.082)), Vector((0.007, 0.0055, 0.010)), segs_u=8, segs_v=6)
    ub = [hc + Vector((-0.025, -0.095, -0.055)), hc + Vector((0.0, -0.103, -0.053)), hc + Vector((0.025, -0.095, -0.055))]
    add_loft_tube(bm_beard, build_curve_frames(ub, [0.0038, 0.0042, 0.0038]), segs=6)
    meshes.append(create_obj_from_bm("Lucci_GoateeBeard", bm_beard, mats["beard"]))

    # Thick wavy jet-black hair (tucked behind collar, layered swept wavy locks peeking out under white top hat!)
    bm_hair = bmesh.new()
    # Base hair skull cap (sits tightly under hat rim)
    add_ellipsoid(bm_hair, hc + Vector((0.0, 0.014, 0.038)), Vector((0.106, 0.122, 0.118)), segs_u=20, segs_v=12)
    # Lush back wavy locks tucked cleanly behind/inside high upturned white collar (Catmull-Rom silky curves!)
    for k in range(13):
        uc = (k / 12.0) * 2.0 - 1.0
        ang = uc * math.radians(104.0)
        wave = math.sin(k * 1.45) * 0.020
        r0 = 0.098
        ctrl = [
            hc + Vector((math.sin(ang) * r0, 0.012 + math.cos(ang) * r0, 0.072)),
            hc + Vector((math.sin(ang) * (r0 + 0.026), 0.022 + math.cos(ang) * (r0 + 0.024) + wave * 0.5, 0.002)),
            hc + Vector((math.sin(ang) * (r0 + 0.036) + wave, 0.034 + math.cos(ang) * (r0 + 0.020), -0.085)),
            hc + Vector((math.sin(ang) * (r0 + 0.022) - wave * 0.7, 0.042 + math.cos(ang) * (r0 + 0.008), -0.165)),
            hc + Vector((math.sin(ang) * (r0 + 0.010), 0.048 + math.cos(ang) * (r0 - 0.004), -0.215)),
        ]
        add_hair_strand(bm_hair, sample_catmull_rom(ctrl, 4), w_base=0.029, t_base=0.018, segs=8)
    # Iconic thick wavy side framing locks / temple strands hugging beside eyes & ears!
    for side in (-1.0, 1.0):
        for off_y, off_z, len_z, wb in ((-0.068, 0.056, -0.088, 0.021), (-0.038, 0.060, -0.125, 0.024), (-0.005, 0.062, -0.150, 0.026)):
            ctrl = [
                hc + Vector((side * 0.088, off_y, off_z)),
                hc + Vector((side * 0.110, off_y - 0.012, off_z - 0.055)),
                hc + Vector((side * 0.104, off_y + 0.009, off_z + len_z * 0.72)),
                hc + Vector((side * 0.092, off_y - 0.008, off_z + len_z)),
            ]
            add_hair_strand(bm_hair, sample_catmull_rom(ctrl, 4), w_base=wb, t_base=wb * 0.62, segs=8)
    # Subtle swept forehead parting waves peeking beneath tilted top hat rim
    for side in (-1.0, 1.0):
        ctrl = [
            hc + Vector((side * 0.010, -0.095, 0.086)),
            hc + Vector((side * 0.056, -0.098, 0.064)),
            hc + Vector((side * 0.094, -0.072, 0.030)),
        ]
        add_hair_strand(bm_hair, sample_catmull_rom(ctrl, 4), w_base=0.023, t_base=0.013, segs=8)
    obj_hair = create_obj_from_bm("Lucci_Hair", bm_hair, mats["hair"])
    meshes.append(obj_hair)
    outline_targets.append((obj_hair, 0.0030))

    # ------------------------------------------------------------------
    # 6. Iconic Tall White CP0 Top Hat (with wide dark-gold/black ribbon band!)
    # ------------------------------------------------------------------
    hat_pivot = hc + Vector((0.0, 0.006, 0.082))
    hat_rot = Euler((math.radians(-6.5), math.radians(2.0), 0.0), "XYZ").to_matrix()

    def hp(v: Vector) -> Vector:
        return hat_pivot + hat_rot @ v

    h_ax = hat_rot @ ax_x
    h_ay = hat_rot @ ax_y

    bm_hat = bmesh.new()
    # Curved elliptical brim (dips down gracefully at front/back, curls subtly UP on left/right sides!)
    brim_rings = []
    for ri, (rx, ry, z_off, curl_z) in enumerate((
        (0.102, 0.118, 0.000, 0.000),
        (0.142, 0.162, 0.002, 0.008),
        (0.184, 0.204, 0.006, 0.024),
        (0.194, 0.214, 0.014, 0.030),
        (0.184, 0.204, 0.019, 0.026),
        (0.135, 0.155, 0.014, 0.008),
        (0.104, 0.120, 0.014, 0.000),
    )):
        ring_v = []
        uv_layer = bm_hat.loops.layers.uv.verify()
        for si in range(32):
            th = math.tau * si / 32
            side_curl = (math.cos(th) ** 2) * curl_z - (math.sin(th) ** 2) * (curl_z * 0.32)
            p = hp(Vector((math.cos(th) * rx, math.sin(th) * ry, z_off + side_curl)))
            ring_v.append(bm_hat.verts.new(p))
        brim_rings.append(ring_v)
    for ri in range(len(brim_rings) - 1):
        for si in range(32):
            si2 = (si + 1) % 32
            bm_hat.faces.new((brim_rings[ri][si], brim_rings[ri][si2], brim_rings[ri + 1][si2], brim_rings[ri + 1][si]))

    # Tall subtly hourglass-flared CP0 white top hat crown (iconic Oda silhouette!)
    crown_rings = [
        (hp(Vector((0, 0, 0.010))), h_ax, h_ay, 0.108, 0.124),
        (hp(Vector((0, 0, 0.075))), h_ax, h_ay, 0.103, 0.119),
        (hp(Vector((0, 0, 0.155))), h_ax, h_ay, 0.110, 0.126),
        (hp(Vector((0, 0, 0.245))), h_ax, h_ay, 0.128, 0.144),
        (hp(Vector((0, 0, 0.268))), h_ax, h_ay, 0.124, 0.140),
        (hp(Vector((0, 0, 0.274))), h_ax, h_ay, 0.112, 0.128),
    ]
    add_loft_tube(bm_hat, crown_rings, segs=32, cap_start=True, cap_end=True)
    obj_hat = create_obj_from_bm("Lucci_TopHat", bm_hat, mats["hat_white"])
    meshes.append(obj_hat)
    outline_targets.append((obj_hat, 0.0042))

    # Wide dark ribbon band + metallic gold top/bottom stripe borders + side buckle clasp!
    bm_hband = bmesh.new()
    hb_rings = [
        (hp(Vector((0, 0, 0.018))), h_ax, h_ay, 0.112, 0.128),
        (hp(Vector((0, 0, 0.078))), h_ax, h_ay, 0.107, 0.123),
    ]
    add_loft_tube(bm_hband, hb_rings, segs=32, cap_start=False, cap_end=False)
    meshes.append(create_obj_from_bm("Lucci_TopHatBand", bm_hband, mats["dark_slate"]))

    bm_hgold = bmesh.new()
    for gz, grx, gry in ((0.022, 0.1135, 0.1295), (0.074, 0.1088, 0.1248)):
        add_loft_tube(
            bm_hgold,
            [(hp(Vector((0, 0, gz - 0.006))), h_ax, h_ay, grx, gry), (hp(Vector((0, 0, gz + 0.006))), h_ax, h_ay, grx, gry)],
            segs=32, cap_start=False, cap_end=False,
        )
    # Sleek gold buckle ornament on viewer-right (+X side) of hat ribbon
    add_ellipsoid(bm_hgold, hp(Vector((0.082, -0.095, 0.048))), Vector((0.022, 0.012, 0.028)), segs_u=10, segs_v=8, rot_euler=(0.0, 0.0, 0.72))
    meshes.append(create_obj_from_bm("Lucci_TopHatGoldTrim", bm_hgold, mats["gold"]))

    # ------------------------------------------------------------------
    # 7. HATTORI — Iconic white pigeon perched cleanly on Lucci's RIGHT shoulder (-X)!
    # ------------------------------------------------------------------
    hattori_perch = Vector((-0.228, -0.002, 1.498))
    hattori_objs = build_hattori(hattori_perch, mats)
    meshes.extend(hattori_objs)
    outline_targets.append((hattori_objs[0], 0.0026))

    # Ground everything accurately so lowest shoe sole is Z = 0.000
    ground_all_meshes(meshes, joints)

    # Add crisp manga ink inverted-hull outlines AFTER grounding
    for src_o, thick in outline_targets:
        meshes.append(add_inverted_hull_outline(src_o, thick, mats["outline"]))

    return meshes, joints


# ============================================================================
# SECTION 4 — SHARED FELINE BEAST BUILDERS & FORM 2: LEOPARD HYBRID
# ============================================================================

def build_feline_head(
    hc: Vector,
    scale: float,
    mats: dict[str, bpy.types.Material],
    awakened: bool = False,
) -> tuple[list[bpy.types.Object], list[tuple[bpy.types.Object, float]]]:
    """Sculpt a fierce anime One Piece Leopard Hybrid / Awakened head (cranium, feline snout, fangs, ears, glowing eyes, goatee, wild mane!)."""
    objs: list[bpy.types.Object] = []
    outlines: list[tuple[bpy.types.Object, float]] = []
    # Tilt slightly forward for ferocious predator intensity (more menacing on Awakened!)
    pitch = math.radians(-8.0 if not awakened else -14.0)
    rot_m = Euler((pitch, 0.0, 0.0), "XYZ").to_matrix()

    def hp(x: float, y: float, z: float) -> Vector:
        return hc + rot_m @ (Vector((x, y, z)) * scale)

    s = scale

    # --- 1. Leopard Cranium, Cheekbones, Cheek Fur Spikes & Pointed Spotted Ears ---
    bm_skull = bmesh.new()

    def cat_skull_deform(lp: Vector) -> Vector:
        x, y, z = lp.x, lp.y, lp.z
        xn = x / (0.122 * s)
        zn = z / (0.130 * s)
        # Sleeker aerodynamic skull on Awakened, broader beast skull on Hybrid
        if awakened:
            x *= 0.90
        # Broad fierce feline cheekbones, tapered strong jaw
        if zn < 0.0:
            k = clamp(-zn, 0.0, 1.0)
            x *= lerp(1.06, 0.56, k ** 1.15)
            if y < 0:
                y *= lerp(1.0, 1.08, k * 0.7)
        # Heavy hooded predatory brow ridge over eye sockets
        if y < -0.02 * s:
            brow = math.exp(-((z - 0.036 * s) / (0.020 * s)) ** 2) * math.exp(-(abs(x) / (0.095 * s)) ** 2)
            y -= 0.020 * s * brow
            socket = math.exp(-((z - 0.012 * s) / (0.024 * s)) ** 2) * math.exp(-((abs(x) - 0.048 * s) / (0.028 * s)) ** 2)
            y += 0.014 * s * socket
            # Broad cheek prominence
            cheek = math.exp(-((z + 0.015 * s) / (0.032 * s)) ** 2) * math.exp(-((abs(x) - 0.088 * s) / (0.036 * s)) ** 2)
            x += math.copysign(0.016 * s * cheek, x) if abs(x) > 1e-4 else 0.0
        return Vector((x, y, z))

    add_ellipsoid(
        bm_skull, hc, Vector((0.122 * s, 0.128 * s, 0.130 * s)),
        segs_u=28, segs_v=20, rot_euler=(pitch, 0.0, 0.0), deform_fn=cat_skull_deform, uv_scale=1.15,
    )

    # Strong upper feline snout / nasal bridge projecting forward (-Y) — sloped lower at bridge so BOTH eyes glare clearly!
    sn_pts = [
        hp(0.0, -0.085, 0.006),
        hp(0.0, -0.142, -0.008),
        hp(0.0, -0.184, -0.019),
        hp(0.0, -0.202, -0.025),
    ]
    sn_rx = [0.060 * s, 0.052 * s, 0.042 * s, 0.026 * s]
    sn_ry = [0.040 * s, 0.036 * s, 0.028 * s, 0.018 * s]
    if awakened:
        sn_rx = [r * 0.90 for r in sn_rx]
    add_loft_tube(bm_skull, build_curve_frames(sn_pts, sn_rx, sn_ry, up_hint=Vector((0, 0, 1))), segs=18)

    # Lower snarling feline jaw (recessed cleanly for fierce roaring fang silhouette!)
    jaw_open = 0.046 if not awakened else 0.034
    jw_pts = [
        hp(0.0, -0.055, -0.058),
        hp(0.0, -0.118, -0.074 - jaw_open * 0.45),
        hp(0.0, -0.168, -0.072 - jaw_open * 0.85),
        hp(0.0, -0.186, -0.064 - jaw_open * 0.72),
    ]
    jw_rx = [0.072 * s, 0.054 * s, 0.038 * s, 0.024 * s]
    jw_ry = [0.030 * s, 0.026 * s, 0.020 * s, 0.014 * s]
    add_loft_tube(bm_skull, build_curve_frames(jw_pts, jw_rx, jw_ry, up_hint=Vector((0, 0, 1))), segs=14)

    # Smooth anime cheek-fur flare spikes (solid warm fur material -> zero pixelated UV speckles!)
    bm_cheekfur = bmesh.new()
    for side in (-1.0, 1.0):
        for off_z, off_y, out_x, wb in ((0.002, -0.016, 0.172, 0.025), (-0.030, -0.022, 0.188, 0.028), (-0.062, -0.026, 0.158, 0.023)):
            cf_pts = sample_catmull_rom([
                hp(side * 0.090, off_y, off_z),
                hp(side * (out_x * 0.72), off_y + 0.012, off_z - 0.012),
                hp(side * out_x, off_y + 0.028, off_z - 0.020),
            ], 3)
            add_hair_strand(bm_cheekfur, cf_pts, w_base=wb * s, t_base=wb * 0.56 * s, segs=8)

    # Pointed spotted leopard ears perched high & proud on skull sides (swept sleeker back on Awakened!)
    ear_back = 0.022 if not awakened else 0.058
    ear_h = 0.228 if not awakened else 0.252
    bm_ear_in = bmesh.new()
    for side in (-1.0, 1.0):
        e_pts = [
            hp(side * 0.078, -0.004, 0.096),
            hp(side * 0.112, ear_back * 0.45, lerp(0.096, ear_h, 0.45)),
            hp(side * 0.138, ear_back * 0.85, lerp(0.096, ear_h, 0.80)),
            hp(side * 0.152, ear_back, ear_h),
        ]
        add_loft_tube(
            bm_skull,
            build_curve_frames(e_pts, [0.042 * s, 0.036 * s, 0.022 * s, 0.005 * s], [0.026 * s, 0.020 * s, 0.012 * s, 0.004 * s]),
            segs=12,
        )
        ei_pts = [
            hp(side * 0.084, -0.020, 0.106),
            hp(side * 0.114, ear_back * 0.40 - 0.018, lerp(0.106, ear_h - 0.020, 0.5)),
            hp(side * 0.136, ear_back * 0.80 - 0.012, ear_h - 0.020),
        ]
        add_loft_tube(
            bm_ear_in,
            build_curve_frames(ei_pts, [0.024 * s, 0.020 * s, 0.005 * s], [0.009 * s, 0.007 * s, 0.003 * s]),
            segs=8,
        )

    obj_skull = create_obj_from_bm("Lucci_BeastHead", bm_skull, mats["fur"])
    obj_cheekfur = create_obj_from_bm("Lucci_BeastCheekFur", bm_cheekfur, mats["fur_clean"])
    obj_ear_in = create_obj_from_bm("Lucci_EarInner", bm_ear_in, mats["ear_inner"])
    objs.extend([obj_skull, obj_cheekfur, obj_ear_in])
    outlines.append((obj_skull, 0.0044 * s))
    outlines.append((obj_cheekfur, 0.0036 * s))

    # --- 2. Cream Whisker Pads (classic feline muzzle silhouette!) ---
    bm_muz = bmesh.new()
    for side in (-1.0, 1.0):
        smirk_z = 0.012 if (awakened and side > 0) else (-0.002 if awakened else 0.0)
        add_ellipsoid(
            bm_muz, hp(side * 0.033, -0.172, -0.038 + smirk_z), Vector((0.033 * s, 0.034 * s, 0.021 * s)),
            segs_u=14, segs_v=10, rot_euler=(pitch, 0.0, side * 0.24),
        )
    add_ellipsoid(
        bm_muz, hp(0.0, -0.168, -0.070 - jaw_open * 0.72), Vector((0.036 * s, 0.026 * s, 0.016 * s)),
        segs_u=12, segs_v=8,
    )
    objs.append(create_obj_from_bm("Lucci_MuzzlePads", bm_muz, mats["muzzle_cream"]))

    # --- 3. Sculpted Dark Feline Triangular Nose + Vertical Philtrum Split (NO mustache bar!) ---
    bm_nose = bmesh.new()
    def nose_tri(lp: Vector) -> Vector:
        # Broad flat top, tapered triangular feline bottom point!
        t = clamp((-lp.z) / (0.018 * s), 0.0, 1.0)
        return Vector((lp.x * lerp(1.08, 0.42, t ** 1.1), lp.y, lp.z))

    add_ellipsoid(
        bm_nose, hp(0.0, -0.205, -0.020), Vector((0.027 * s, 0.016 * s, 0.018 * s)),
        segs_u=14, segs_v=10, rot_euler=(pitch - 0.14, 0.0, 0.0), deform_fn=nose_tri,
    )
    # Crisp vertical feline philtrum split under nose tip
    ph = [hp(0.0, -0.201, -0.032), hp(0.0, -0.197, -0.048)]
    add_loft_tube(bm_nose, build_curve_frames(ph, [0.0032 * s, 0.0028 * s]), segs=6)
    objs.append(create_obj_from_bm("Lucci_FelineNose", bm_nose, mats["nose_dark"]))

    # --- 4. Deep Recessed Dark Oral Cavity + Tucked Tongue + Bold Razor Canine Fangs! ---
    bm_mouth = bmesh.new()
    # Recessed far enough back inside jaw hinge so it reads as a deep roaring dark mouth!
    add_ellipsoid(
        bm_mouth, hp(0.0, -0.106, -0.056 - jaw_open * 0.34), Vector((0.050 * s, 0.044 * s, 0.028 * s)),
        segs_u=14, segs_v=8,
    )
    # Flat tucked inner lower tongue lying neatly on lower jaw floor
    add_ellipsoid(
        bm_mouth, hp(0.0, -0.132, -0.068 - jaw_open * 0.56), Vector((0.030 * s, 0.028 * s, 0.009 * s)),
        segs_u=12, segs_v=6,
    )
    objs.append(create_obj_from_bm("Lucci_MouthInner", bm_mouth, mats["mouth_crimson"]))

    bm_teeth = bmesh.new()
    for side in (-1.0, 1.0):
        smirk_z = 0.010 if (awakened and side > 0) else 0.0
        # Bold gleaming upper razor leopard fang
        add_claw_or_fang(
            bm_teeth, hp(side * 0.035, -0.172, -0.046 + smirk_z),
            rot_m @ Vector((side * 0.05, -0.08, -1.0)), rot_m @ Vector((0, 1, 0)),
            length=0.042 * s, radius=0.0095 * s, segs=8, steps=5, curl_amt=0.16,
        )
        # Bold lower razor fang
        add_claw_or_fang(
            bm_teeth, hp(side * 0.028, -0.164, -0.066 - jaw_open * 0.62),
            rot_m @ Vector((side * 0.05, -0.10, 1.0)), rot_m @ Vector((0, 1, 0)),
            length=0.032 * s, radius=0.0078 * s, segs=8, steps=5, curl_amt=0.14,
        )
        # Sharp premolars along open snarl grin!
        for ky, kz in ((-0.146, -0.048), (-0.124, -0.052)):
            add_claw_or_fang(
                bm_teeth, hp(side * 0.048, ky, kz + smirk_z * 0.7),
                rot_m @ Vector((0, 0, -1)), rot_m @ Vector((0, 1, 0)),
                length=0.020 * s, radius=0.0064 * s, segs=6, steps=3, curl_amt=0.05,
            )
    for ix in (-0.019, -0.0065, 0.0065, 0.019):
        add_ellipsoid(bm_teeth, hp(ix, -0.178, -0.049), Vector((0.0058 * s, 0.005 * s, 0.0092 * s)), segs_u=6, segs_v=5)
        add_ellipsoid(bm_teeth, hp(ix, -0.168, -0.064 - jaw_open * 0.62), Vector((0.0054 * s, 0.0046 * s, 0.0080 * s)), segs_u=6, segs_v=5)
    objs.append(create_obj_from_bm("Lucci_FangsTeeth", bm_teeth, mats["teeth_white"]))

    # --- 5. BIG, BOLD, UNOCCLUDED Glowing Predator Anime Eyes (vertical black slit pupils!) ---
    bm_eyeglow = bmesh.new()
    bm_eyering = bmesh.new()
    bm_eyedark = bmesh.new()
    bm_eyehl = bmesh.new()
    for side in (-1.0, 1.0):
        ex = side * (0.055 if not awakened else 0.051)
        ey = -0.112 if not awakened else -0.110
        ez = 0.029
        e_rot = (pitch, side * -0.10, side * 0.30)
        if awakened:
            add_ellipsoid(bm_eyering, hp(ex, ey + 0.001, ez), Vector((0.031 * s, 0.011 * s, 0.0175 * s)), segs_u=16, segs_v=10, rot_euler=e_rot)
            add_ellipsoid(bm_eyeglow, hp(ex, ey - 0.0035, ez), Vector((0.023 * s, 0.010 * s, 0.0140 * s)), segs_u=16, segs_v=10, rot_euler=e_rot)
        else:
            add_ellipsoid(bm_eyeglow, hp(ex, ey, ez), Vector((0.030 * s, 0.011 * s, 0.0168 * s)), segs_u=16, segs_v=10, rot_euler=e_rot)
        # Razor vertical black predator slit pupil clearly visible in front of glowing iris!
        add_ellipsoid(bm_eyedark, hp(ex - side * 0.002, ey - 0.0102, ez), Vector((0.0048 * s, 0.0062 * s, 0.0145 * s)), segs_u=10, segs_v=6, rot_euler=e_rot)
        # Crisp bright white anime catchlight spark
        add_ellipsoid(bm_eyehl, hp(ex - side * 0.009, ey - 0.0125, ez + 0.0052), Vector((0.0042 * s, 0.0032 * s, 0.0042 * s)), segs_u=8, segs_v=6)

        # Sharp winged black feline eyeliner framing cleanly AROUND eye (never blocking iris!)
        liner = sample_catmull_rom([
            hp(side * 0.022, -0.130, ez - 0.002),
            hp(side * 0.056, -0.128, ez + 0.018),
            hp(side * 0.090, -0.108, ez + 0.026),
            hp(side * 0.112, -0.088, ez + (0.038 if awakened else 0.024)),
        ], 3)
        liner_r = [
            (0.0022 + 0.0044 * math.sin(math.pi * clamp(i / max(1, len(liner) - 1), 0.0, 1.0) ** 0.78)) * s
            for i in range(len(liner))
        ]
        add_loft_tube(bm_eyedark, build_curve_frames(liner, liner_r), segs=7)
        low_l = [
            hp(side * 0.026, -0.126, ez - 0.012),
            hp(side * 0.058, -0.122, ez - 0.016),
            hp(side * 0.086, -0.106, ez + 0.002),
        ]
        add_loft_tube(bm_eyedark, build_curve_frames(low_l, [0.0028 * s, 0.0034 * s, 0.0024 * s]), segs=6)
        # Fierce arched furrowed feline eyebrow well ABOVE upper eyelid!
        fbrow = sample_catmull_rom([
            hp(side * 0.014, -0.138, ez + 0.022),
            hp(side * 0.054, -0.136, ez + 0.042),
            hp(side * 0.096, -0.112, ez + 0.056),
        ], 3)
        fbrow_r = [
            lerp(0.0080, 0.0028, (i / max(1, len(fbrow) - 1)) ** 1.35) * s
            for i in range(len(fbrow))
        ]
        add_loft_tube(bm_eyedark, build_curve_frames(fbrow, fbrow_r), segs=7)
        if awakened:
            for sz, sy in ((-0.006, -0.095), (-0.028, -0.088)):
                st = [hp(side * 0.074, sy - 0.022, sz), hp(side * 0.104, sy, sz + 0.008), hp(side * 0.132, sy + 0.028, sz + 0.016)]
                add_loft_tube(bm_eyedark, build_curve_frames(st, [0.0036 * s, 0.0062 * s, 0.0022 * s]), segs=6)

    objs.append(create_obj_from_bm("Lucci_BeastEyeGlow", bm_eyeglow, mats["eye_glow"]))
    if awakened:
        objs.append(create_obj_from_bm("Lucci_BeastEyeCrimson", bm_eyering, mats["eye_crimson"]))
    objs.append(create_obj_from_bm("Lucci_BeastEyeDark", bm_eyedark, mats["hair"]))
    objs.append(create_obj_from_bm("Lucci_BeastEyeHL", bm_eyehl, mats["teeth_white"]))

    # --- 6. Iconic Dark Goatee Beard on Feline Chin ---
    bm_goatee = bmesh.new()
    if not awakened:
        g_pts = [
            hp(0.0, -0.166, -0.082 - jaw_open * 0.8),
            hp(0.0, -0.162, -0.130 - jaw_open * 0.8),
            hp(0.0, -0.145, -0.185 - jaw_open * 0.8),
            hp(0.0, -0.125, -0.228 - jaw_open * 0.8),
        ]
        add_hair_strand(bm_goatee, g_pts, w_base=0.036 * s, t_base=0.022 * s, segs=8)
    else:
        # Split jagged flame-goatee on Awakened Lucci!
        for sx, lng in ((-0.018, 0.125), (0.0, 0.165), (0.018, 0.125)):
            g_pts = [
                hp(sx, -0.164, -0.078 - jaw_open * 0.75),
                hp(sx * 1.4, -0.172, -0.078 - jaw_open * 0.75 - lng * 0.55),
                hp(sx * 1.9, -0.155, -0.078 - jaw_open * 0.75 - lng),
            ]
            add_hair_strand(bm_goatee, g_pts, w_base=0.022 * s, t_base=0.015 * s, segs=7)
    objs.append(create_obj_from_bm("Lucci_BeastGoatee", bm_goatee, mats["hair"]))

    # --- 7. Wild Flowing Dark Hair Mane (Cascading Wavy on Hybrid | Spiky Upward-Swept Flame-Mane on Awakened!) ---
    bm_mane = bmesh.new()
    # Scalp cap
    add_ellipsoid(bm_mane, hp(0.0, 0.022, 0.068), Vector((0.114 * s, 0.124 * s, 0.088 * s)), segs_u=18, segs_v=10)

    if not awakened:
        # Thick wild cascading silky wavy dark hair mane sweeping down massive back!
        for layer, (rad_off, z_drop, thick_mul) in enumerate(((0.0, -0.44, 0.96), (0.040, -0.58, 1.10), (0.070, -0.34, 0.84))):
            n_locks = 11 if layer < 2 else 9
            for k in range(n_locks):
                uc = (k / (n_locks - 1)) * 2.0 - 1.0
                ang = uc * math.radians(94.0)
                w1 = math.sin(k * 1.6 + layer * 1.1) * 0.042
                w2 = math.cos(k * 1.9 + layer * 0.8) * 0.048
                r0 = 0.095 + rad_off * 0.45
                ctrl = [
                    hp(math.sin(ang) * r0, 0.022 + math.cos(ang) * r0, 0.105 + layer * 0.012),
                    hp(math.sin(ang) * (r0 + 0.072 + rad_off), 0.095 + math.cos(ang) * (r0 + 0.055), 0.045 - layer * 0.02),
                    hp(math.sin(ang) * (r0 + 0.130 + rad_off) + w1, 0.180 + math.cos(ang) * (r0 + 0.065), z_drop * 0.48),
                    hp(math.sin(ang) * (r0 + 0.150 + rad_off) + w2, 0.218 + math.cos(ang) * (r0 + 0.055), z_drop * 0.82),
                    hp(math.sin(ang) * (r0 + 0.112 + rad_off) + w1 * 0.5, 0.245 + math.cos(ang) * (r0 + 0.035), z_drop),
                ]
                add_hair_strand(bm_mane, sample_catmull_rom(ctrl, 3), w_base=0.038 * s * thick_mul, t_base=0.024 * s * thick_mul, segs=8)
        # Sleek swept-back forehead crest tufts sitting cleanly between pointed leopard ears
        for k in range(-2, 3):
            fk = k * 0.026
            ctrl = [
                hp(fk, -0.048, 0.116),
                hp(fk * 1.3, 0.020, 0.158 - abs(k) * 0.014),
                hp(fk * 1.7, 0.115, 0.145 - abs(k) * 0.018),
            ]
            add_hair_strand(bm_mane, sample_catmull_rom(ctrl, 3), w_base=0.024 * s, t_base=0.016 * s, segs=7)
    else:
        # EGGHEAD EP. 1100 AWAKENED: Razor-sharp layered curving flame-hair spikes sweeping UP & BACK!
        crown_spikes = [
            # (x0, y0, z0, x_mid, y_mid, z_mid, x_tip, y_tip, z_tip, w_base)
            (0.0, -0.025, 0.115, 0.015, 0.055, 0.265, -0.015, 0.165, 0.415, 0.034),
            (-0.036, -0.018, 0.112, -0.085, 0.068, 0.255, -0.148, 0.175, 0.375, 0.030),
            (0.036, -0.018, 0.112, 0.088, 0.068, 0.250, 0.156, 0.175, 0.365, 0.030),
            (-0.068, 0.005, 0.104, -0.145, 0.095, 0.215, -0.235, 0.195, 0.305, 0.028),
            (0.068, 0.005, 0.104, 0.148, 0.095, 0.215, 0.240, 0.195, 0.300, 0.028),
            (0.0, 0.038, 0.118, 0.0, 0.148, 0.285, 0.025, 0.285, 0.385, 0.036),
            (-0.052, 0.042, 0.108, -0.125, 0.155, 0.245, -0.210, 0.285, 0.325, 0.032),
            (0.052, 0.042, 0.108, 0.125, 0.155, 0.245, 0.215, 0.285, 0.320, 0.032),
            # Sleek thin sharp wild bangs lifting slightly between ears
            (-0.020, -0.058, 0.112, -0.045, -0.030, 0.200, -0.065, 0.045, 0.295, 0.019),
            (0.020, -0.058, 0.112, 0.042, -0.032, 0.195, 0.062, 0.042, 0.285, 0.019),
            (0.0, -0.064, 0.114, 0.008, -0.042, 0.215, 0.018, 0.028, 0.320, 0.021),
        ]
        for x0, y0, z0, xm, ym, zm, x2, y2, z2, wb in crown_spikes:
            ctrl = [hp(x0, y0, z0), hp(xm, ym, zm), hp(x2, y2, z2)]
            add_hair_strand(bm_mane, sample_catmull_rom(ctrl, 4), w_base=wb * s, t_base=wb * 0.56 * s, segs=7, w_mid_scale=0.88)
        # Sweeping backward/outward curved flame-mane spikes framing neck & shoulders
        for k in range(11):
            uc = (k / 10.0) * 2.0 - 1.0
            ang = uc * math.radians(92.0)
            lift = lerp(0.14, -0.16, abs(uc) * 0.55) + math.sin(k * 2.1) * 0.048
            ctrl = [
                hp(math.sin(ang) * 0.090, 0.038 + math.cos(ang) * 0.088, 0.072),
                hp(math.sin(ang) * 0.165, 0.145 + math.cos(ang) * 0.102, 0.088 + lift * 0.4),
                hp(math.sin(ang) * 0.245, 0.255 + math.cos(ang) * 0.110, 0.058 + lift),
                hp(math.sin(ang) * 0.295, 0.335 + math.cos(ang) * 0.090, 0.105 + lift * 1.15),
            ]
            add_hair_strand(bm_mane, sample_catmull_rom(ctrl, 3), w_base=0.030 * s, t_base=0.018 * s, segs=7, w_mid_scale=0.90)
        # Lower flaring nape mane spikes flowing down upper traps
        for k in range(7):
            uc = (k / 6.0) * 2.0 - 1.0
            ctrl = [
                hp(uc * 0.085, 0.095, 0.015),
                hp(uc * 0.145, 0.185, -0.095),
                hp(uc * 0.195, 0.255, -0.220 + abs(uc) * 0.06),
            ]
            add_hair_strand(bm_mane, sample_catmull_rom(ctrl, 3), w_base=0.028 * s, t_base=0.017 * s, segs=7, w_mid_scale=0.88)

    obj_mane = create_obj_from_bm("Lucci_HairMane", bm_mane, mats["hair"])
    objs.append(obj_mane)
    outlines.append((obj_mane, 0.0044 * s))
    return objs, outlines


def build_feline_foot(
    bm_fur: bmesh.types.BMesh,
    bm_claw: bmesh.types.BMesh,
    ankle: Vector,
    toe: Vector,
    scale: float = 1.0,
    claw_len: float = 0.042,
) -> None:
    """Sculpt a powerful bare clawed spotted feline foot planted squarely on Z=0.000."""
    fwd = Vector((toe.x - ankle.x, toe.y - ankle.y, 0.0)).normalized()
    right = Vector((-fwd.y, fwd.x, 0.0)).normalized()
    heel = Vector((ankle.x, ankle.y, 0.0)) - fwd * (0.052 * scale)
    ball = Vector((toe.x, toe.y, 0.0)) - fwd * (0.048 * scale)

    f_pts = [
        heel + Vector((0, 0, 0.040 * scale)),
        Vector((ankle.x, ankle.y, 0.068 * scale)),
        heel.lerp(ball, 0.62) + Vector((0, 0, 0.048 * scale)),
        ball + Vector((0, 0, 0.034 * scale)),
    ]
    f_rx = [0.046 * scale, 0.054 * scale, 0.062 * scale, 0.066 * scale]
    f_ry = [0.038 * scale, 0.054 * scale, 0.045 * scale, 0.033 * scale]
    rings = add_loft_tube(bm_fur, build_curve_frames(f_pts, f_rx, f_ry, up_hint=Vector((0, 0, 1))), segs=14)
    for ring in rings:
        for v in ring:
            if v.co.z < 0.010 * scale:
                v.co.z = 0.0

    # 4 splayed muscular leopard toes + sharp gleaming claws!
    for off, tlen, tr in ((-0.044, 0.058, 0.017), (-0.015, 0.070, 0.019), (0.015, 0.070, 0.019), (0.044, 0.056, 0.017)):
        tb = ball + right * (off * scale) + Vector((0, 0, 0.024 * scale))
        tdir = (fwd + right * (off * 2.2)).normalized()
        tm = tb + tdir * (tlen * 0.55 * scale) + Vector((0, 0, 0.004 * scale))
        te = tb + tdir * (tlen * scale) - Vector((0, 0, 0.008 * scale))
        trings = add_loft_tube(bm_fur, build_curve_frames([tb, tm, te], [tr * scale, tr * 0.92 * scale, tr * 0.72 * scale]), segs=8)
        for ring in trings:
            for v in ring:
                if v.co.z < 0.0:
                    v.co.z = 0.0
        add_claw_or_fang(
            bm_claw, te - tdir * (0.005 * scale) + Vector((0, 0, 0.004 * scale)),
            (tdir + Vector((0, 0, -0.18))).normalized(), Vector((0, 0, -1)),
            length=claw_len * scale, radius=tr * 0.54 * scale, segs=7, steps=4, curl_amt=0.22,
        )


def build_torn_cp0_trousers(
    bm_tr: bmesh.types.BMesh,
    joints: dict[str, Vector],
    pelvis_rx: float,
    pelvis_ry: float,
    thigh_rx: float,
    calf_rx: float,
    cuff_t: float = 0.52,
    seed: int = 77,
) -> None:
    """Sculpt crisp white CP0 trousers hugging muscular beast thighs with jagged 3D shredded tatters at mid-shin!"""
    rng = random.Random(seed)
    hips = joints["hips"]
    ax_x, ax_y = Vector((1, 0, 0)), Vector((0, 1, 0))
    # Waistband & muscular pelvis shorts block
    p_rings = [
        (hips + Vector((0, 0, 0.135)), ax_x, ax_y, pelvis_rx * 0.90, pelvis_ry * 0.90),
        (hips + Vector((0, 0, 0.065)), ax_x, ax_y, pelvis_rx * 0.98, pelvis_ry * 0.98),
        (hips + Vector((0, 0, -0.025)), ax_x, ax_y, pelvis_rx * 1.06, pelvis_ry * 1.05),
        (hips + Vector((0, 0, -0.115)), ax_x, ax_y, pelvis_rx * 0.96, pelvis_ry * 0.94),
    ]
    add_loft_tube(bm_tr, p_rings, segs=26, u_offset=0.25)

    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        hip, knee, ankle = joints[f"hip_{s_tag}"], joints[f"knee_{s_tag}"], joints[f"ankle_{s_tag}"]
        cuff_p = knee.lerp(ankle, cuff_t)
        l_pts = [
            hip + Vector((0, 0, 0.055)),
            hip.lerp(knee, 0.25),
            hip.lerp(knee, 0.62),
            knee,
            knee.lerp(cuff_p, 0.55),
            cuff_p,
        ]
        l_rx = [thigh_rx * 1.04, thigh_rx * 1.06, thigh_rx * 0.94, calf_rx * 0.98, calf_rx * 1.02, calf_rx * 1.08]
        l_ry = [thigh_rx * 1.08, thigh_rx * 1.12, thigh_rx * 0.98, calf_rx * 1.00, calf_rx * 1.05, calf_rx * 1.10]
        add_loft_tube(bm_tr, build_curve_frames(l_pts, l_rx, l_ry, up_hint=Vector((0, -1, 0))), segs=20, cap_end=False)

        # Jagged 3D shredded white cloth tatters hanging around torn trouser cuff!
        n_shreds = 10
        for k in range(n_shreds):
            th0 = math.tau * k / n_shreds
            span = (math.tau / n_shreds) * rng.uniform(0.68, 0.95)
            sh_len = rng.uniform(0.085, 0.165)
            flare = rng.uniform(0.018, 0.048)
            rad_c = calf_rx * 1.05
            grid = []
            for r in range(4):
                vt = r / 3.0
                row = []
                w_scale = 1.0 - (vt ** 1.15) * 0.88
                for c in range(3):
                    uc = (c / 2.0) - 0.5
                    ang = th0 + span * (0.5 + uc * w_scale)
                    rad = rad_c + flare * (vt ** 1.3)
                    p = cuff_p + Vector((math.cos(ang) * rad, math.sin(ang) * rad, 0.012 - sh_len * vt))
                    row.append(p)
                grid.append(row)
            add_thick_sheet(bm_tr, grid, thickness=0.010)


def build_lucci_hybrid() -> tuple[list[bpy.types.Object], dict[str, Vector]]:
    """Build Form 2: Rob Lucci (Rokushiki Leopard Hybrid · Massive Towering Muscular Predator ~2.28m)."""
    img_fur = load_packed_image(TEX_DIR / "lucci_hybrid_fur.png", "LucciHybridFurTex")
    img_torso = load_packed_image(TEX_DIR / "lucci_hybrid_torso.png", "LucciHybridTorsoTex")
    img_tail = load_packed_image(TEX_DIR / "lucci_hybrid_tail.png", "LucciHybridTailTex")
    img_trousers = load_packed_image(TEX_DIR / "lucci_trousers_torn.png", "LucciHybridTrousersTex")

    mats = {
        "fur": make_mat("Lucci_Hybrid_Fur", "#e3a83e", roughness=0.70, specular=0.14, albedo_img=img_fur),
        "fur_clean": make_mat("Lucci_Hybrid_FurClean", "#e3a83e", roughness=0.72, specular=0.14),
        "torso_fur": make_mat("Lucci_Hybrid_TorsoFur", "#e3a83e", roughness=0.70, specular=0.14, albedo_img=img_torso),
        "tail_fur": make_mat("Lucci_Hybrid_TailFur", "#e3a83e", roughness=0.70, specular=0.14, albedo_img=img_tail),
        "muzzle_cream": make_mat("Lucci_Hybrid_MuzzleCream", "#f2ddb2", roughness=0.72, specular=0.12),
        "ear_inner": make_mat("Lucci_Hybrid_EarInner", "#dba686", roughness=0.74, specular=0.12),
        "nose_dark": make_mat("Lucci_Hybrid_Nose", "#2a1614", roughness=0.34, specular=0.45),
        "mouth_crimson": make_mat("Lucci_Hybrid_Mouth", "#3a0914", roughness=0.65, specular=0.18),
        "teeth_white": make_mat("Lucci_Hybrid_TeethClaw", "#f7f3e8", roughness=0.26, specular=0.48),
        "eye_glow": make_mat("Lucci_Hybrid_EyeGold", "#ffc424", roughness=0.12, emissive_hex="#ffb414", emissive_strength=2.2),
        "hair": make_mat("Lucci_Hybrid_HairBlack", "#12131b", roughness=0.70, specular=0.16, coat=0.0),
        "trousers": make_mat("Lucci_Hybrid_TrousersWhite", "#f5f7fc", roughness=0.62, specular=0.18, albedo_img=img_trousers),
        "belt_dark": make_mat("Lucci_Hybrid_Belt", "#261a14", roughness=0.48, specular=0.34),
        "gold": make_mat("Lucci_Hybrid_Gold", "#e4b83c", roughness=0.26, metallic=0.86, specular=0.65),
        "outline": make_outline_mat("Lucci_Hybrid_Outline", "#1a110b"),
    }

    # Massive towering beast-man proportions (~2.28m height, ~1.15x base silhouette, huge V-taper!)
    joints: dict[str, Vector] = {
        "hips": Vector((0.0, 0.0, 1.07)),
        "spine": Vector((0.0, -0.012, 1.29)),
        "chest": Vector((0.0, -0.025, 1.58)),
        "neck": Vector((0.0, -0.048, 1.82)),
        "head": Vector((0.0, -0.072, 1.98)),
        "head_top": Vector((0.0, -0.072, 2.27)),
        # Broad hulking beast arms in powerful athletic A-pose
        "sh_l": Vector((0.365, -0.010, 1.71)),
        "el_l": Vector((0.555, 0.022, 1.34)),
        "wr_l": Vector((0.680, -0.095, 0.99)),
        "sh_r": Vector((-0.365, -0.010, 1.71)),
        "el_r": Vector((-0.555, 0.022, 1.34)),
        "wr_r": Vector((-0.680, -0.095, 0.99)),
        # Powerful wide predator stance
        "hip_l": Vector((0.148, 0.0, 1.02)),
        "knee_l": Vector((0.185, -0.042, 0.56)),
        "ankle_l": Vector((0.205, 0.015, 0.115)),
        "toe_l": Vector((0.232, -0.215, 0.02)),
        "hip_r": Vector((-0.148, 0.0, 1.02)),
        "knee_r": Vector((-0.185, -0.042, 0.56)),
        "ankle_r": Vector((-0.205, 0.015, 0.115)),
        "toe_r": Vector((-0.232, -0.215, 0.02)),
    }

    # Long lush curled S-curve spotted leopard tail control points (curving gracefully out to viewer-right / +X)
    tail_ctrl = [
        Vector((0.0, 0.145, 1.06)),
        Vector((0.08, 0.36, 0.86)),
        Vector((0.26, 0.56, 0.62)),
        Vector((0.46, 0.62, 0.44)),
        Vector((0.64, 0.52, 0.56)),
        Vector((0.72, 0.38, 0.84)),
        Vector((0.66, 0.28, 1.12)),
        Vector((0.56, 0.30, 1.26)),
    ]
    joints["tail_1"] = tail_ctrl[0]
    joints["tail_2"] = tail_ctrl[2]
    joints["tail_3"] = tail_ctrl[4]
    joints["tail_4"] = tail_ctrl[6]
    joints["tail_end"] = tail_ctrl[7]

    meshes: list[bpy.types.Object] = []
    outlines: list[tuple[bpy.types.Object, float]] = []
    ax_x, ax_y = Vector((1, 0, 0)), Vector((0, 1, 0))

    # ------------------------------------------------------------------
    # 1. Massive Hulking V-Taper Muscular Torso (Cream chest/abs + Rosette flanks + Canon 5-dot back scar!)
    # ------------------------------------------------------------------
    bm_torso = bmesh.new()
    t_rings = [
        (Vector((0.0, -0.036, 1.88)), ax_x, ax_y, 0.172, 0.142),  # Thick towering traps/neck base
        (Vector((0.0, -0.028, 1.79)), ax_x, ax_y, 0.312, 0.195),  # Upper traps flare
        (Vector((0.0, -0.025, 1.67)), ax_x, ax_y, 0.368, 0.225),  # Massive chest / lat flare!
        (Vector((0.0, -0.022, 1.54)), ax_x, ax_y, 0.335, 0.220),  # Lower pec shelf
        (Vector((0.0, -0.016, 1.40)), ax_x, ax_y, 0.258, 0.180),  # Serratus / upper abs
        (Vector((0.0, -0.010, 1.26)), ax_x, ax_y, 0.214, 0.156),  # Tight chiselled waist!
        (Vector((0.0, -0.004, 1.14)), ax_x, ax_y, 0.205, 0.152),  # Belt line
        (Vector((0.0, 0.000, 1.03)), ax_x, ax_y, 0.222, 0.158),   # Tucked into trousers
    ]

    def hybrid_torso_prof(vt: float, th: float) -> tuple[float, float]:
        # th = 3*pi/2 is FRONT (-Y), th = pi/2 is BACK (+Y)
        fx = math.cos(th)
        fy = math.sin(th)
        front = max(0.0, -fy)
        back = max(0.0, fy)
        # Bulging dual pectoral mounds (vt ~ 0.34, |fx| ~ 0.44)
        pec = math.exp(-((vt - 0.34) / 0.13) ** 2) * math.exp(-((abs(fx) - 0.44) / 0.32) ** 2) * (front ** 1.4)
        sternum_dip = math.exp(-((vt - 0.36) / 0.16) ** 2) * math.exp(-(fx / 0.12) ** 2) * (front ** 2.0)
        # Chiselled 6-pack ab bumps
        ab_row = (0.5 + 0.5 * math.cos((vt - 0.56) * math.pi * 6.5)) * smoothstep(0.45, 0.54, vt) * (1.0 - smoothstep(0.80, 0.90, vt))
        ab_col = math.exp(-((abs(fx) - 0.24) / 0.18) ** 2) * (front ** 1.8)
        # Massive sweeping back lats & spinal groove!
        lat = math.exp(-((vt - 0.32) / 0.18) ** 2) * (abs(fx) ** 1.5)
        spine_dip = math.exp(-(fx / 0.13) ** 2) * (back ** 2.0) * 0.075
        sy = 1.0 + 0.17 * pec - 0.07 * sternum_dip + 0.075 * ab_row * ab_col - spine_dip + 0.06 * back * math.exp(-((vt - 0.30) / 0.16) ** 2)
        sx = 1.0 + 0.09 * lat
        return (sx, sy)

    add_loft_tube(bm_torso, t_rings, segs=36, profile_fn=hybrid_torso_prof, u_offset=0.25)
    # Thick muscular spotted neck column joining torso to feline head
    nk_pts = [Vector((0, -0.036, 1.81)), Vector((0, -0.056, 1.91)), Vector((0, -0.072, 2.00))]
    add_loft_tube(bm_torso, build_curve_frames(nk_pts, [0.128, 0.106, 0.098], [0.122, 0.108, 0.102]), segs=18)
    obj_torso = create_obj_from_bm("Lucci_HybridTorso", bm_torso, mats["torso_fur"])
    meshes.append(obj_torso)
    outlines.append((obj_torso, 0.0056))

    # ------------------------------------------------------------------
    # 2. Hulking Muscular Spotted Arms, Elbow Fur Tufts & Massive Clawed Hands!
    # ------------------------------------------------------------------
    bm_arms = bmesh.new()
    bm_hands = bmesh.new()
    bm_claws = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        sh, el, wr = joints[f"sh_{s_tag}"], joints[f"el_{s_tag}"], joints[f"wr_{s_tag}"]
        # Giant cannonball rounded spotted deltoid!
        add_ellipsoid(bm_arms, sh + Vector((-sign * 0.015, 0.0, 0.025)), Vector((0.148, 0.140, 0.142)), segs_u=20, segs_v=14, uv_scale=1.1)
        # Thick bulging bicep + forearm (classic massive Popeye/Oda hybrid beast forearm!)
        a_pts = [
            sh,
            sh.lerp(el, 0.25),
            sh.lerp(el, 0.56),
            sh.lerp(el, 0.85),
            el,
            el.lerp(wr, 0.28),
            el.lerp(wr, 0.62),
            wr,
        ]
        a_rx = [0.125, 0.118, 0.126, 0.104, 0.096, 0.114, 0.098, 0.072]
        a_ry = [0.122, 0.116, 0.124, 0.102, 0.094, 0.112, 0.096, 0.070]
        add_loft_tube(bm_arms, build_curve_frames(a_pts, a_rx, a_ry, up_hint=Vector((0, -1, 0))), segs=20, uv_u_scale=1.1, uv_v_range=(0.0, 1.25))

        # Flared leopard fur tufts at outer shoulder & elbow!
        for off_z, len_t in ((0.03, 0.09), (-0.01, 0.11), (-0.05, 0.08)):
            ep = [
                el + Vector((sign * 0.075, 0.045, off_z)),
                el + Vector((sign * (0.095 + len_t * 0.6), 0.075 + len_t * 0.3, off_z + 0.02)),
                el + Vector((sign * (0.105 + len_t), 0.095 + len_t * 0.5, off_z + 0.035)),
            ]
            add_hair_strand(bm_arms, ep, w_base=0.028, t_base=0.018, segs=7)

        # Massive clawed beast hand with gleaming ivory razor claws!
        h_dir = (wr - el).normalized() * 0.78 + Vector((-sign * 0.18, -0.35, -0.25))
        build_sculpted_hand(bm_hands, bm_claws, wr - (wr - el).normalized() * 0.018, h_dir, sign, scale=1.42, claw_len=0.058, curl=0.72)

    obj_arms = create_obj_from_bm("Lucci_HybridArms", bm_arms, mats["fur"])
    obj_hands = create_obj_from_bm("Lucci_HybridHands", bm_hands, mats["fur"])
    meshes.extend([obj_arms, obj_hands])
    outlines.append((obj_arms, 0.0052))
    outlines.append((obj_hands, 0.0040))

    # ------------------------------------------------------------------
    # 3. Shredded White CP0 Trousers + Dark Leather Belt + Gold Buckle + Spotted Shins & Clawed Feet
    # ------------------------------------------------------------------
    bm_tr = bmesh.new()
    build_torn_cp0_trousers(bm_tr, joints, pelvis_rx=0.228, pelvis_ry=0.168, thigh_rx=0.136, calf_rx=0.102, cuff_t=0.46, seed=108)
    obj_tr = create_obj_from_bm("Lucci_HybridTrousers", bm_tr, mats["trousers"])
    meshes.append(obj_tr)
    outlines.append((obj_tr, 0.0050))

    bm_belt = bmesh.new()
    add_loft_tube(bm_belt, [
        (joints["hips"] + Vector((0, -0.002, 0.132)), ax_x, ax_y, 0.214, 0.164),
        (joints["hips"] + Vector((0, -0.002, 0.062)), ax_x, ax_y, 0.220, 0.168),
    ], segs=28)
    meshes.append(create_obj_from_bm("Lucci_HybridBelt", bm_belt, mats["belt_dark"]))

    bm_buckle = bmesh.new()
    add_ellipsoid(bm_buckle, joints["hips"] + Vector((0, -0.172, 0.097)), Vector((0.054, 0.019, 0.040)), segs_u=14, segs_v=8)
    meshes.append(create_obj_from_bm("Lucci_HybridBuckle", bm_buckle, mats["gold"]))

    # Muscular spotted lower shins & bare clawed leopard feet (grounded flat Z=0!)
    bm_shins = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        knee, ankle, toe = joints[f"knee_{s_tag}"], joints[f"ankle_{s_tag}"], joints[f"toe_{s_tag}"]
        s_pts = [
            knee.lerp(ankle, 0.22),
            knee.lerp(ankle, 0.45),
            knee.lerp(ankle, 0.72),
            ankle,
        ]
        s_rx = [0.092, 0.098, 0.076, 0.062]
        s_ry = [0.096, 0.106, 0.078, 0.066]
        add_loft_tube(bm_shins, build_curve_frames(s_pts, s_rx, s_ry, up_hint=Vector((0, -1, 0))), segs=18)
        build_feline_foot(bm_shins, bm_claws, ankle, toe, scale=1.22, claw_len=0.044)
    obj_shins = create_obj_from_bm("Lucci_HybridShinsFeet", bm_shins, mats["fur"])
    obj_claws = create_obj_from_bm("Lucci_HybridClaws", bm_claws, mats["teeth_white"])
    meshes.extend([obj_shins, obj_claws])
    outlines.append((obj_shins, 0.0048))

    # ------------------------------------------------------------------
    # 4. Long Curled Spotted Leopard Tail (Dark Rings near Tip!)
    # ------------------------------------------------------------------
    bm_tail = bmesh.new()
    t_pts = sample_catmull_rom(tail_ctrl, samples_per_seg=6)
    t_rx = []
    for i in range(len(t_pts)):
        u = i / max(1, len(t_pts) - 1)
        # Thick root tapering smoothly then slightly plush leopard tip!
        r = lerp(0.062, 0.036, u ** 0.75) + 0.012 * math.exp(-((u - 0.90) / 0.09) ** 2)
        if u > 0.96:
            r *= lerp(1.0, 0.35, (u - 0.96) / 0.04)
        t_rx.append(r)
    add_loft_tube(bm_tail, build_curve_frames(t_pts, t_rx, t_rx, up_hint=Vector((0, 0, 1))), segs=14, uv_v_range=(0.0, 1.0))
    obj_tail = create_obj_from_bm("Lucci_HybridTail", bm_tail, mats["tail_fur"])
    meshes.append(obj_tail)
    outlines.append((obj_tail, 0.0044))

    # ------------------------------------------------------------------
    # 5. Fierce Leopard Hybrid Head + Wild Flowing Mane
    # ------------------------------------------------------------------
    head_objs, head_outlines = build_feline_head(Vector((0.0, -0.075, 2.065)), scale=1.18, mats=mats, awakened=False)
    meshes.extend(head_objs)
    outlines.extend(head_outlines)

    ground_all_meshes(meshes, joints)
    for src_o, thick in outlines:
        meshes.append(add_inverted_hull_outline(src_o, thick, mats["outline"]))
    return meshes, joints


# ============================================================================
# SECTION 5 — FORM 3: ROB LUCCI (AWAKENED LEOPARD · EGGHEAD EP. 1100!)
# ============================================================================

def build_black_flame_hagoromo(
    mats: dict[str, bpy.types.Material],
) -> tuple[list[bpy.types.Object], list[bpy.types.Object]]:
    """
    Sculpt the iconic Egghead Ep. 1100 Awakened Zoan BLACK FLAME HAGOROMO CLOUD SCARF!
    Arches dramatically behind Lucci's neck/upper shoulders, sweeps over traps, coils smoothly
    around BOTH elbows, and erupts into licking tapered black flame-cloud tails!
    Returns (solid_hagoromo_objs, flame_wisp_glow_objs).
    """
    # Continuous symmetric 3D ribbon path from Right floating flame-tail -> R elbow -> R shoulder
    # -> high billowing halo arch behind neck -> L shoulder -> L elbow -> Left floating flame-tail!
    ctrl_half_left = [
        Vector((0.00, 0.255, 2.09)),   # 0: High center halo behind neck/mane (visible framing head!)
        Vector((0.18, 0.245, 2.13)),   # 1: Upper crest swell
        Vector((0.36, 0.195, 2.06)),   # 2: Arching boldly outward above shoulder
        Vector((0.46, 0.065, 1.88)),   # 3: Swooping forward/down outside deltoid
        Vector((0.45, -0.095, 1.66)),  # 4: Front-side shoulder ribbon dip
        Vector((0.56, -0.105, 1.44)),  # 5: Curving gracefully around front of elbow
        Vector((0.68, 0.055, 1.29)),   # 6: Wrapping wide outside elbow!
        Vector((0.64, 0.245, 1.22)),   # 7: Sweeping backward past forearm
        Vector((0.76, 0.355, 1.32)),   # 8: Dynamic upward roaring curl!
        Vector((0.88, 0.320, 1.56)),   # 9: Tapered black flame-cloud tail soaring up!
        Vector((0.84, 0.265, 1.74)),   # 10: Flame-whip curl tip
    ]
    ctrl_full = [Vector((-p.x, p.y, p.z)) for p in reversed(ctrl_half_left[1:])] + ctrl_half_left
    path = sample_catmull_rom(ctrl_full, samples_per_seg=5)
    n = len(path)

    bm_cloud = bmesh.new()
    # Core undulating wide flat-puffy cloud ribbon
    rxs, rys = [], []
    for i in range(n):
        u = i / max(1, n - 1)  # 0 = R tip, 0.5 = center halo arch, 1 = L tip
        dist_end = min(u, 1.0 - u) * 2.0  # 0 at tips, 1 at center
        taper = smoothstep(0.0, 0.24, dist_end)
        # Puff-wave modulation along entire scarf (lush billowing anime cloud lobes!)
        billow = 0.80 + 0.30 * abs(math.sin(u * math.pi * 15.0))
        r_base = lerp(0.012, 0.088, taper) * billow
        # Slightly wider majestic halo behind head/neck!
        halo_boost = 1.0 + 0.28 * math.exp(-((u - 0.5) / 0.16) ** 2)
        rxs.append(r_base * halo_boost * 1.12)
        rys.append(r_base * halo_boost * 0.72)

    frames = build_curve_frames(path, rxs, rys, up_hint=Vector((0.0, 1.0, 0.2)))

    def cloud_ribbon_prof(vt: float, th: float) -> tuple[float, float]:
        # Scalloped multi-lobe puffy cloud cross-section (never a plain tube!)
        scallop = 1.0 + 0.16 * math.cos(th * 3.0 + vt * math.tau * 6.0)
        return (scallop, 0.94 + 0.14 * math.sin(th * 4.0))

    add_loft_tube(bm_cloud, frames, segs=16, profile_fn=cloud_ribbon_prof, uv_u_scale=1.0, uv_v_range=(0.0, 1.0))

    # Overlapping lush billowing anime smoke-cloud lobes tightly fused along the ribbon (true Gear 5 / Lucci Hagoromo!)
    for i in range(3, n - 3, 2):
        u = i / max(1, n - 1)
        dist_end = min(u, 1.0 - u) * 2.0
        env = smoothstep(0.0, 0.24, dist_end)
        c, ax, ay, rx, ry = frames[i]
        side_alt = 1.0 if ((i // 2) % 2 == 0) else -1.0
        puff_off = ax * (side_alt * rx * 0.44) + ay * (math.cos(i * 1.1) * ry * 0.28)
        pr = (0.044 + 0.042 * env) * (0.86 + 0.26 * abs(math.sin(i * 0.85)))
        add_ellipsoid(
            bm_cloud, c + puff_off, Vector((pr * 1.24, pr * 0.86, pr * 1.05)),
            segs_u=12, segs_v=8, uv_scale=0.55,
        )

    # Graceful S-CURVED TANGENT-FOLLOWING black flame-smoke curls licking smoothly along the cloud scarf (NO stiff radial porcupine spikes!)
    bm_glow = bmesh.new()
    for i in range(8, n - 8, 6):
        u = i / max(1, n - 1)
        dist_end = min(u, 1.0 - u) * 2.0
        env = smoothstep(0.0, 0.24, dist_end)
        c, ax, ay, rx, ry = frames[i]
        tangent = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        flow_dir = tangent * (1.0 if u >= 0.5 else -1.0)
        up_lift = Vector((math.copysign(0.28, c.x) if abs(c.x) > 0.06 else 0.0, 0.14, 0.72)).normalized()
        flen = (0.10 + 0.12 * env) * (0.85 + 0.28 * abs(math.sin(i * 0.9)))
        p0 = c + up_lift * (rx * 0.35)
        p1 = p0 + (flow_dir * 0.72 + up_lift * 0.52).normalized() * (flen * 0.52)
        p2 = p1 + (flow_dir * 0.38 + up_lift * 0.84).normalized() * (flen * 0.52)
        p3 = p2 + (-flow_dir * 0.18 + up_lift * 0.92).normalized() * (flen * 0.34)
        add_hair_strand(bm_cloud, sample_catmull_rom([p0, p1, p2, p3], 3),
                        w_base=0.032 * env + 0.012, t_base=0.018 * env + 0.008, segs=7, w_mid_scale=0.92)
        # Subtle delicate violet-crimson ember curl accent hugging the inner tip
        if (i // 6) % 2 == 0:
            add_hair_strand(bm_glow, sample_catmull_rom([p1, p2 + up_lift * 0.012, p3 + up_lift * 0.022], 2),
                            w_base=0.008 * env + 0.004, t_base=0.005 * env + 0.003, segs=5, w_mid_scale=0.80)

    obj_cloud = create_obj_from_bm("Lucci_HagoromoCloud", bm_cloud, mats["hagoromo"])
    obj_glow = create_obj_from_bm("Lucci_HagoromoEmbers", bm_glow, mats["hagoromo_glow"])
    return [obj_cloud], [obj_glow]


def build_lucci_awakened() -> tuple[list[bpy.types.Object], dict[str, Vector]]:
    """Build Form 3: Rob Lucci (Awakened Leopard · Neko Neko no Mi Awakening — Egghead vs Gear 5!)."""
    img_fur = load_packed_image(TEX_DIR / "lucci_awakened_fur.png", "LucciAwakenedFurTex")
    img_limbs = load_packed_image(TEX_DIR / "lucci_awakened_limbs.png", "LucciAwakenedLimbsTex")
    img_torso = load_packed_image(TEX_DIR / "lucci_awakened_torso.png", "LucciAwakenedTorsoTex")
    img_tail = load_packed_image(TEX_DIR / "lucci_awakened_tail.png", "LucciAwakenedTailTex")
    img_hag_a = load_packed_image(TEX_DIR / "lucci_hagoromo_albedo.png", "LucciHagoromoAlbTex")
    img_hag_e = load_packed_image(TEX_DIR / "lucci_hagoromo_emissive.png", "LucciHagoromoEmiTex")
    img_trousers = load_packed_image(TEX_DIR / "lucci_trousers_torn.png", "LucciAwakenedTrousersTex")

    mats = {
        "fur": make_mat("Lucci_Awak_Fur", "#ae6c22", roughness=0.68, specular=0.16, albedo_img=img_fur),
        "fur_clean": make_mat("Lucci_Awak_FurClean", "#ae6c22", roughness=0.70, specular=0.16),
        "limb_fur": make_mat("Lucci_Awak_LimbFur", "#ae6c22", roughness=0.68, specular=0.16, albedo_img=img_limbs),
        "torso_fur": make_mat("Lucci_Awak_TorsoFur", "#ae6c22", roughness=0.68, specular=0.16, albedo_img=img_torso),
        "tail_fur": make_mat("Lucci_Awak_TailFur", "#ae6c22", roughness=0.68, specular=0.16, albedo_img=img_tail),
        "muzzle_cream": make_mat("Lucci_Awak_MuzzleCream", "#dec08c", roughness=0.70, specular=0.14),
        "ear_inner": make_mat("Lucci_Awak_EarInner", "#bd7e6c", roughness=0.72, specular=0.12),
        "nose_dark": make_mat("Lucci_Awak_Nose", "#1b0f14", roughness=0.30, specular=0.52),
        "mouth_crimson": make_mat("Lucci_Awak_Mouth", "#360712", roughness=0.65, specular=0.18),
        "teeth_white": make_mat("Lucci_Awak_Teeth", "#faf7f2", roughness=0.22, specular=0.52),
        "eye_glow": make_mat("Lucci_Awak_EyeGold", "#ffd12e", roughness=0.10, emissive_hex="#ffb81c", emissive_strength=2.8),
        "eye_crimson": make_mat("Lucci_Awak_EyeCrimson", "#e11d48", roughness=0.12, emissive_hex="#e11d48", emissive_strength=2.5),
        "hair": make_mat("Lucci_Awak_HairBlack", "#0d0916", roughness=0.68, specular=0.18, coat=0.0),
        # Glossy jet-black Armament Haki claws & fingertips (subtle dark crimson-violet specular sheen!)
        "haki_black": make_mat("Lucci_Awak_HakiClaw", "#0b0814", roughness=0.16, metallic=0.45, specular=0.88, coat=0.82,
                               emissive_hex="#4c1032", emissive_strength=0.18),
        # SIGNATURE BLACK FLAME HAGOROMO (velvety obsidian black core + SUBTLE dark violet-crimson glowing edge scrolls!)
        "hagoromo": make_mat("Lucci_Awak_Hagoromo", "#0a0712", roughness=0.74, specular=0.14,
                             albedo_img=img_hag_a, emissive_img=img_hag_e, emissive_strength=0.92),
        "hagoromo_glow": make_mat("Lucci_Awak_HagoromoGlow", "#a82058", roughness=0.32,
                                  emissive_hex="#b4225e", emissive_strength=1.45),
        "hagoromo_rim_outline": make_outline_mat("Lucci_HagoromoRim_Outline", "#70184a"),
        "trousers": make_mat("Lucci_Awak_TrousersWhite", "#f6f8fd", roughness=0.58, specular=0.20, albedo_img=img_trousers),
        "sash_white": make_mat("Lucci_Awak_SashWhite", "#f2f4fa", roughness=0.56, specular=0.22),
        "belt_dark": make_mat("Lucci_Awak_Belt", "#191522", roughness=0.44, specular=0.40),
        "gold": make_mat("Lucci_Awak_Gold", "#e8be42", roughness=0.24, metallic=0.88, specular=0.70),
        "outline": make_outline_mat("Lucci_Awak_Outline", "#100918"),
    }

    # Ultra-sleek, tall, razor-sharp, slightly hunched stalking assassin physique (~2.22m head + towering flame hair!)
    joints: dict[str, Vector] = {
        "hips": Vector((0.0, 0.015, 1.07)),
        "spine": Vector((0.0, -0.012, 1.29)),
        "chest": Vector((0.0, -0.055, 1.56)),  # Slightly hunched predatory forward lean!
        "neck": Vector((0.0, -0.105, 1.78)),
        "head": Vector((0.0, -0.148, 1.92)),
        "head_top": Vector((0.0, -0.148, 2.24)),
        # Sleek long razor-fast lethal arms (coiled gracefully inside the Hagoromo elbow loops!)
        "sh_l": Vector((0.295, -0.042, 1.67)),
        "el_l": Vector((0.505, -0.015, 1.34)),
        "wr_l": Vector((0.595, -0.175, 1.02)),
        "sh_r": Vector((-0.295, -0.042, 1.67)),
        "el_r": Vector((-0.505, -0.015, 1.34)),
        "wr_r": Vector((-0.595, -0.175, 1.02)),
        # Long athletic panther-like stalking stance
        "hip_l": Vector((0.125, 0.015, 1.03)),
        "knee_l": Vector((0.165, -0.052, 0.56)),
        "ankle_l": Vector((0.182, 0.020, 0.110)),
        "toe_l": Vector((0.205, -0.215, 0.018)),
        "hip_r": Vector((-0.125, 0.015, 1.03)),
        "knee_r": Vector((-0.165, -0.052, 0.56)),
        "ankle_r": Vector((-0.182, 0.020, 0.110)),
        "toe_r": Vector((-0.205, -0.215, 0.018)),
        # Hagoromo secondary bones
        "hagoromo_center": Vector((0.0, 0.25, 2.09)),
        "hagoromo_l": Vector((0.64, 0.12, 1.34)),
        "hagoromo_r": Vector((-0.64, 0.12, 1.34)),
        # Waist sash ribbons
        "sash_l": Vector((0.19, 0.02, 1.08)),
        "sash_r": Vector((-0.19, 0.02, 1.08)),
    }

    # Dynamic whip-like soaring S-curve black-flame-tipped leopard tail (curved high toward viewer-left / -X for contrast or +X sweeping wide!)
    tail_ctrl = [
        Vector((0.0, 0.145, 1.06)),
        Vector((-0.12, 0.36, 0.88)),
        Vector((-0.34, 0.54, 0.72)),
        Vector((-0.54, 0.58, 0.88)),
        Vector((-0.64, 0.46, 1.18)),
        Vector((-0.52, 0.34, 1.48)),
        Vector((-0.40, 0.38, 1.72)),
    ]
    joints["tail_1"] = tail_ctrl[0]
    joints["tail_2"] = tail_ctrl[2]
    joints["tail_3"] = tail_ctrl[4]
    joints["tail_4"] = tail_ctrl[5]
    joints["tail_end"] = tail_ctrl[6]

    meshes: list[bpy.types.Object] = []
    outlines: list[tuple[bpy.types.Object, float]] = []
    ax_x, ax_y = Vector((1, 0, 0)), Vector((0, 1, 0))

    # ------------------------------------------------------------------
    # 1. Ultra-Sleek Lean Razor-Shredded Muscular Torso (Smoked-bronze + Black Flame Bands!)
    # ------------------------------------------------------------------
    bm_torso = bmesh.new()
    t_rings = [
        (Vector((0.0, -0.095, 1.81)), ax_x, ax_y, 0.128, 0.112),  # Lean sinewy traps
        (Vector((0.0, -0.072, 1.73)), ax_x, ax_y, 0.245, 0.152),  # Sleek angular shoulder flare
        (Vector((0.0, -0.058, 1.62)), ax_x, ax_y, 0.295, 0.172),  # Sharp V-taper chest!
        (Vector((0.0, -0.044, 1.50)), ax_x, ax_y, 0.262, 0.166),  # Carved lower pec line
        (Vector((0.0, -0.025, 1.37)), ax_x, ax_y, 0.196, 0.136),  # Tight shredded ribs/serratus
        (Vector((0.0, -0.008, 1.24)), ax_x, ax_y, 0.160, 0.120),  # Razor-slim predator waist!
        (Vector((0.0, 0.006, 1.13)), ax_x, ax_y, 0.158, 0.118),   # Belt line
        (Vector((0.0, 0.015, 1.03)), ax_x, ax_y, 0.178, 0.128),   # Pelvis tuck
    ]

    def awak_torso_prof(vt: float, th: float) -> tuple[float, float]:
        fx, fy = math.cos(th), math.sin(th)
        front, back = max(0.0, -fy), max(0.0, fy)
        pec = math.exp(-((vt - 0.34) / 0.12) ** 2) * math.exp(-((abs(fx) - 0.44) / 0.30) ** 2) * (front ** 1.5)
        sternum_dip = math.exp(-((vt - 0.36) / 0.15) ** 2) * math.exp(-(fx / 0.11) ** 2) * (front ** 2.0)
        ab_row = (0.5 + 0.5 * math.cos((vt - 0.56) * math.pi * 6.5)) * smoothstep(0.45, 0.54, vt) * (1.0 - smoothstep(0.80, 0.90, vt))
        ab_col = math.exp(-((abs(fx) - 0.24) / 0.17) ** 2) * (front ** 1.9)
        spine_dip = math.exp(-(fx / 0.12) ** 2) * (back ** 2.0) * 0.085
        sy = 1.0 + 0.15 * pec - 0.075 * sternum_dip + 0.08 * ab_row * ab_col - spine_dip
        sx = 1.0 + 0.07 * math.exp(-((vt - 0.30) / 0.16) ** 2) * (abs(fx) ** 1.6)
        return (sx, sy)

    add_loft_tube(bm_torso, t_rings, segs=36, profile_fn=awak_torso_prof, u_offset=0.25)
    # Forward-thrust stalking athletic neck
    nk_pts = [Vector((0, -0.095, 1.76)), Vector((0, -0.124, 1.85)), Vector((0, -0.148, 1.94))]
    add_loft_tube(bm_torso, build_curve_frames(nk_pts, [0.092, 0.078, 0.074], [0.090, 0.082, 0.078]), segs=18)
    obj_torso = create_obj_from_bm("Lucci_AwakTorso", bm_torso, mats["torso_fur"])
    meshes.append(obj_torso)
    outlines.append((obj_torso, 0.0050))

    # ------------------------------------------------------------------
    # 2. Lean Killer Spotted Arms (Black Flame Tattoo Bands!) + 3D Black Flame Shoulder/Elbow Spikes + Armament Haki Claws!
    # ------------------------------------------------------------------
    bm_arms = bmesh.new()
    bm_ftufts = bmesh.new()
    bm_hands = bmesh.new()
    bm_claws = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        sh, el, wr = joints[f"sh_{s_tag}"], joints[f"el_{s_tag}"], joints[f"wr_{s_tag}"]
        # Sculpted sharp angular deltoid
        add_ellipsoid(bm_arms, sh + Vector((-sign * 0.010, 0.0, 0.015)), Vector((0.106, 0.098, 0.104)), segs_u=18, segs_v=12)
        a_pts = [
            sh,
            sh.lerp(el, 0.28),
            sh.lerp(el, 0.62),
            el,
            el.lerp(wr, 0.30),
            el.lerp(wr, 0.66),
            wr,
        ]
        # Leaner, sleeker, longer killer forearms than bulky Hybrid!
        a_rx = [0.088, 0.080, 0.084, 0.068, 0.078, 0.064, 0.048]
        a_ry = [0.086, 0.078, 0.082, 0.066, 0.076, 0.062, 0.047]
        add_loft_tube(bm_arms, build_curve_frames(a_pts, a_rx, a_ry, up_hint=Vector((0, -1, 0))), segs=20, uv_v_range=(0.0, 1.0))

        # Raised 3D pitch-black flame fur crests shooting off shoulders, elbows & wrists!
        for off_z, len_t in ((0.04, 0.11), (0.00, 0.13), (-0.04, 0.09)):
            sp = [
                el + Vector((sign * 0.052, 0.032, off_z)),
                el + Vector((sign * (0.078 + len_t * 0.55), 0.068 + len_t * 0.35, off_z + 0.045)),
                el + Vector((sign * (0.092 + len_t), 0.092 + len_t * 0.55, off_z + 0.095)),
            ]
            add_hair_strand(bm_ftufts, sp, w_base=0.025, t_base=0.015, segs=7)
        for sx_off, sz_off in ((0.045, 0.068), (0.072, 0.036)):
            sp = [
                sh + Vector((sign * sx_off, 0.02, sz_off)),
                sh + Vector((sign * (sx_off + 0.055), 0.055, sz_off + 0.072)),
                sh + Vector((sign * (sx_off + 0.085), 0.095, sz_off + 0.125)),
            ]
            add_hair_strand(bm_ftufts, sp, w_base=0.024, t_base=0.014, segs=7)

        # Glossy jet-black ARMAMENT HAKI hands & extra-long razor lethal claws!
        h_dir = (wr - el).normalized() * 0.80 + Vector((-sign * 0.16, -0.38, -0.22))
        build_sculpted_hand(bm_hands, bm_claws, wr - (wr - el).normalized() * 0.015, h_dir, sign, scale=1.22, claw_len=0.086, curl=0.64)

    obj_arms = create_obj_from_bm("Lucci_AwakArms", bm_arms, mats["limb_fur"])
    obj_ftufts = create_obj_from_bm("Lucci_AwakFlameTufts", bm_ftufts, mats["hair"])
    obj_hands = create_obj_from_bm("Lucci_AwakHakiHands", bm_hands, mats["haki_black"])
    meshes.extend([obj_arms, obj_ftufts, obj_hands])
    outlines.append((obj_arms, 0.0046))

    # ------------------------------------------------------------------
    # 3. Torn Crisp White CP0 Belted Trousers + Flowing Sash Ribbons + Flame-Banded Ankles + Haki Toe Claws!
    # ------------------------------------------------------------------
    bm_tr = bmesh.new()
    build_torn_cp0_trousers(bm_tr, joints, pelvis_rx=0.184, pelvis_ry=0.136, thigh_rx=0.106, calf_rx=0.078, cuff_t=0.50, seed=303)
    obj_tr = create_obj_from_bm("Lucci_AwakTrousers", bm_tr, mats["trousers"])
    meshes.append(obj_tr)
    outlines.append((obj_tr, 0.0046))

    # Two dynamic flowing white CP0 sash ribbons streaming outward & backward from waist knot!
    bm_sash = bmesh.new()
    for side in (-1.0, 1.0):
        sg = []
        for r in range(10):
            vt = r / 9.0
            cx = side * (0.155 + 0.24 * (vt ** 0.85) + 0.045 * math.sin(vt * math.pi * 2.2))
            cy = lerp(-0.085, 0.365, vt ** 1.05) + 0.032 * math.cos(vt * math.pi * 2.5)
            cz = lerp(1.115, 0.545, vt ** 0.92) + 0.035 * math.sin(vt * math.pi * 1.6)
            w = lerp(0.038, 0.068, vt) * (1.0 - 0.55 * smoothstep(0.84, 1.0, vt))
            row = []
            for c in range(4):
                uc = (c / 3.0) * 2.0 - 1.0
                row.append(Vector((cx + uc * w * 0.45, cy + uc * w * 0.35, cz + uc * w * 0.72)))
            sg.append(row)
        add_thick_sheet(bm_sash, sg, thickness=0.011)
    obj_sash = create_obj_from_bm("Lucci_AwakSashRibbons", bm_sash, mats["sash_white"])
    meshes.append(obj_sash)
    outlines.append((obj_sash, 0.0036))

    bm_belt = bmesh.new()
    add_loft_tube(bm_belt, [
        (joints["hips"] + Vector((0, 0.006, 0.128)), ax_x, ax_y, 0.168, 0.130),
        (joints["hips"] + Vector((0, 0.006, 0.062)), ax_x, ax_y, 0.175, 0.135),
    ], segs=26)
    meshes.append(create_obj_from_bm("Lucci_AwakBelt", bm_belt, mats["belt_dark"]))

    bm_buckle = bmesh.new()
    add_ellipsoid(bm_buckle, joints["hips"] + Vector((0, -0.132, 0.095)), Vector((0.046, 0.018, 0.035)), segs_u=12, segs_v=8)
    meshes.append(create_obj_from_bm("Lucci_AwakBuckle", bm_buckle, mats["gold"]))

    # Sleek spotted shins/ankles with black flame bands + bare feline feet with black Haki claws!
    bm_shins = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        knee, ankle, toe = joints[f"knee_{s_tag}"], joints[f"ankle_{s_tag}"], joints[f"toe_{s_tag}"]
        s_pts = [knee.lerp(ankle, 0.25), knee.lerp(ankle, 0.50), knee.lerp(ankle, 0.78), ankle]
        s_rx = [0.072, 0.076, 0.056, 0.047]
        s_ry = [0.076, 0.082, 0.060, 0.050]
        add_loft_tube(bm_shins, build_curve_frames(s_pts, s_rx, s_ry, up_hint=Vector((0, -1, 0))), segs=18, uv_v_range=(0.40, 0.96))
        build_feline_foot(bm_shins, bm_claws, ankle, toe, scale=1.08, claw_len=0.052)
    obj_shins = create_obj_from_bm("Lucci_AwakShinsFeet", bm_shins, mats["limb_fur"])
    obj_claws = create_obj_from_bm("Lucci_AwakHakiClaws", bm_claws, mats["haki_black"])
    meshes.extend([obj_shins, obj_claws])
    outlines.append((obj_shins, 0.0044))

    # ------------------------------------------------------------------
    # 4. Long Dynamic BLACK-FLAME-TIPPED Spotted Leopard Tail!
    # ------------------------------------------------------------------
    bm_tail = bmesh.new()
    t_pts = sample_catmull_rom(tail_ctrl, samples_per_seg=6)
    t_rx = []
    for i in range(len(t_pts)):
        u = i / max(1, len(t_pts) - 1)
        r = lerp(0.050, 0.028, u ** 0.72) + 0.016 * math.exp(-((u - 0.88) / 0.10) ** 2)
        if u > 0.94:
            r *= lerp(1.0, 0.28, (u - 0.94) / 0.06)
        t_rx.append(r)
    add_loft_tube(bm_tail, build_curve_frames(t_pts, t_rx, t_rx, up_hint=Vector((0, 0, 1))), segs=14, uv_v_range=(0.0, 1.0))
    obj_tail = create_obj_from_bm("Lucci_AwakTail", bm_tail, mats["tail_fur"])
    meshes.append(obj_tail)
    outlines.append((obj_tail, 0.0040))

    # Blazing black flame spikes + glowing crimson-violet wisps erupting off the tail tip!
    bm_tflame = bmesh.new()
    bm_tglow = bmesh.new()
    tip_base = t_pts[-5]
    tip_end = t_pts[-1]
    t_dir = (tip_end - tip_base).normalized()
    for k in range(6):
        ang = math.tau * k / 6.0
        lat = Vector((math.cos(ang), math.sin(ang), 0.35)).normalized()
        p0 = tip_base.lerp(tip_end, 0.3 + 0.1 * (k % 3))
        p1 = p0 + (t_dir * 0.11 + lat * 0.065)
        p2 = p1 + (t_dir * 0.12 + lat * 0.03 + Vector((0, 0, 0.08)))
        add_hair_strand(bm_tflame, [p0, p1, p2], w_base=0.034, t_base=0.020, segs=7)
        if k % 2 == 0:
            add_hair_strand(bm_tglow, [p0, p1 + lat * 0.018, p2 + Vector((0, 0, 0.04))], w_base=0.014, t_base=0.008, segs=6)
    obj_tflame = create_obj_from_bm("Lucci_AwakTailFlame", bm_tflame, mats["hair"])
    obj_tglow = create_obj_from_bm("Lucci_AwakTailFlameGlow", bm_tglow, mats["hagoromo_glow"])
    meshes.extend([obj_tflame, obj_tglow])

    # ------------------------------------------------------------------
    # 5. SIGNATURE BLACK FLAME HAGOROMO CLOUD SCARF (with crimson-violet glowing rim!)
    # ------------------------------------------------------------------
    hag_objs, hag_glows = build_black_flame_hagoromo(mats)
    meshes.extend(hag_objs)
    meshes.extend(hag_glows)

    # ------------------------------------------------------------------
    # 6. Terrifying Awakened Leopard Head (Sadistic Smirk + Crimson-Gold Eyes + Upward Flame Mane!)
    # ------------------------------------------------------------------
    head_objs, head_outlines = build_feline_head(Vector((0.0, -0.152, 2.005)), scale=1.08, mats=mats, awakened=True)
    meshes.extend(head_objs)
    outlines.extend(head_outlines)

    ground_all_meshes(meshes, joints)

    for src_o, thick in outlines:
        meshes.append(add_inverted_hull_outline(src_o, thick, mats["outline"]))
    # Crisp luminous dark-violet-crimson rim outline around the pitch-black Hagoromo & Tail Flame!
    for ho in hag_objs:
        meshes.append(add_inverted_hull_outline(ho, 0.0058, mats["hagoromo_rim_outline"]))
    meshes.append(add_inverted_hull_outline(obj_tflame, 0.0046, mats["hagoromo_rim_outline"]))

    return meshes, joints


# ============================================================================
# SECTION 6 — HUMANOID ARMATURE, CLEAN WEIGHTS & 9 GROUNDED NLA ACTIONS
# ============================================================================

def build_armature(form: str, joints: dict[str, Vector]) -> bpy.types.Object:
    arm_name = f"Lucci_{form.capitalize()}_Armature"
    arm_data = bpy.data.armatures.new(arm_name)
    arm_obj = bpy.data.objects.new(arm_name, arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name: str, head: Vector, tail: Vector, parent: str | None = None) -> None:
        b = eb.new(name)
        b.head = head
        if (tail - head).length < 1e-4:
            tail = head + Vector((0, 0, 0.05))
        b.tail = tail
        b.use_connect = False
        if parent:
            b.parent = eb[parent]

    add_bone("Hips", joints["hips"], joints["spine"])
    add_bone("Spine", joints["spine"], joints["chest"], "Hips")
    add_bone("Chest", joints["chest"], joints["neck"], "Spine")
    add_bone("Neck", joints["neck"], joints["head"], "Chest")
    add_bone("Head", joints["head"], joints["head_top"], "Neck")

    for s_tag, sign in (("L", 1.0), ("R", -1.0)):
        k = s_tag.lower()
        sh, el, wr = joints[f"sh_{k}"], joints[f"el_{k}"], joints[f"wr_{k}"]
        clav_head = Vector((sign * 0.08, joints["chest"].y, lerp(joints["chest"].z, joints["neck"].z, 0.55)))
        add_bone(f"Shoulder_{s_tag}", clav_head, sh, "Chest")
        add_bone(f"UpperArm_{s_tag}", sh, el, f"Shoulder_{s_tag}")
        add_bone(f"LowerArm_{s_tag}", el, wr, f"UpperArm_{s_tag}")
        hand_tail = wr + (wr - el).normalized() * 0.14
        add_bone(f"Hand_{s_tag}", wr, hand_tail, f"LowerArm_{s_tag}")

        hip, knee, ankle, toe = joints[f"hip_{k}"], joints[f"knee_{k}"], joints[f"ankle_{k}"], joints[f"toe_{k}"]
        add_bone(f"UpperLeg_{s_tag}", hip, knee, "Hips")
        add_bone(f"LowerLeg_{s_tag}", knee, ankle, f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}", ankle, toe, f"LowerLeg_{s_tag}")

    # Secondary motion bones (matched automatically by SecondaryMotionRig.ts & excluded from core humanoid rig!)
    if form == "base":
        add_bone("Cape_Top", joints["cape_top"], joints["cape_mid"], "Chest")
        add_bone("Cape_Low", joints["cape_mid"], joints["cape_low"], "Cape_Top")
        add_bone("Hair_Back", joints["head"] + Vector((0, 0.10, 0.02)), joints["head"] + Vector((0, 0.14, -0.18)), "Head")
    elif form == "hybrid":
        add_bone("Tail_1", joints["tail_1"], joints["tail_2"], "Hips")
        add_bone("Tail_2", joints["tail_2"], joints["tail_3"], "Tail_1")
        add_bone("Tail_3", joints["tail_3"], joints["tail_4"], "Tail_2")
        add_bone("Tail_4", joints["tail_4"], joints["tail_end"], "Tail_3")
        add_bone("Hair_Back_1", joints["head"] + Vector((0, 0.12, 0.06)), joints["head"] + Vector((0, 0.28, -0.22)), "Head")
        add_bone("Hair_Back_2", joints["head"] + Vector((0, 0.28, -0.22)), joints["head"] + Vector((0, 0.34, -0.52)), "Hair_Back_1")
    else:
        add_bone("Tail_1", joints["tail_1"], joints["tail_2"], "Hips")
        add_bone("Tail_2", joints["tail_2"], joints["tail_3"], "Tail_1")
        add_bone("Tail_3", joints["tail_3"], joints["tail_4"], "Tail_2")
        add_bone("Tail_4", joints["tail_4"], joints["tail_end"], "Tail_3")
        add_bone("Hagoromo_Center", joints["chest"] + Vector((0, 0.22, 0.38)), joints["hagoromo_center"], "Chest")
        add_bone("Hagoromo_L", joints["hagoromo_center"] + Vector((0.36, -0.06, -0.04)), joints["hagoromo_l"], "Hagoromo_Center")
        add_bone("Hagoromo_R", joints["hagoromo_center"] + Vector((-0.36, -0.06, -0.04)), joints["hagoromo_r"], "Hagoromo_Center")
        add_bone("Sash_L", joints["sash_l"], joints["sash_l"] + Vector((0.20, 0.32, -0.45)), "Hips")
        add_bone("Sash_R", joints["sash_r"], joints["sash_r"] + Vector((-0.20, 0.32, -0.45)), "Hips")
        add_bone("Hair_Back_1", joints["head"] + Vector((0, 0.12, 0.08)), joints["head"] + Vector((0, 0.30, 0.18)), "Head")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_weights(arm_obj: bpy.types.Object, meshes: list[bpy.types.Object], form: str, joints: dict[str, Vector]) -> None:
    def apply_fn(obj: bpy.types.Object, fn: Callable[[Vector], dict[str, float]]) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vgs: dict[str, bpy.types.VertexGroup] = {}
        for v in obj.data.vertices:
            wm = fn(v.co)
            # Keep at most top 4 influences & normalize strictly to 1.0
            items = sorted(((k, w) for k, w in wm.items() if w > 0.002), key=lambda kv: -kv[1])[:4]
            tot = sum(w for _, w in items)
            if tot <= 1e-6:
                items, tot = [("Hips", 1.0)], 1.0
            for bname, w in items:
                vg = vgs.get(bname)
                if vg is None:
                    vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
                    vgs[bname] = vg
                vg.add([v.index], w / tot, "REPLACE")

    z_hip = joints["hips"].z
    z_sp = joints["spine"].z
    z_ch = joints["chest"].z
    z_nk = joints["neck"].z
    z_hd = joints["head"].z
    z_kn = joints["knee_l"].z
    z_an = joints["ankle_l"].z

    def torso_w(p: Vector) -> dict[str, float]:
        z = p.z
        if z < z_hip:
            t = smoothstep(z_hip - 0.24, z_hip, z)
            s = "L" if p.x >= 0 else "R"
            return {"Hips": 0.62 + 0.38 * t, f"UpperLeg_{s}": 0.38 * (1.0 - t)}
        if z < z_sp:
            t = smoothstep(z_hip, z_sp, z)
            return {"Hips": 1.0 - t, "Spine": t}
        if z < z_ch:
            t = smoothstep(z_sp, z_ch, z)
            return {"Spine": 1.0 - t, "Chest": t}
        if z < z_nk:
            t = smoothstep(lerp(z_ch, z_nk, 0.55), z_nk, z)
            return {"Chest": 1.0 - t * 0.45, "Neck": t * 0.45}
        t = smoothstep(z_nk, z_hd, z)
        return {"Neck": 1.0 - t, "Head": t}

    def arm_w(p: Vector) -> dict[str, float]:
        s = "L" if p.x >= 0 else "R"
        k = s.lower()
        sh, el, wr = joints[f"sh_{k}"], joints[f"el_{k}"], joints[f"wr_{k}"]
        v_up = el - sh
        t_up = clamp((p - sh).dot(v_up) / max(1e-5, v_up.length_squared), 0.0, 1.2)
        v_lo = wr - el
        t_lo = clamp((p - el).dot(v_lo) / max(1e-5, v_lo.length_squared), -0.2, 1.2)
        if (p - sh).length < 0.095 and abs(p.x) < abs(sh.x) + 0.03:
            b = smoothstep(abs(sh.x) - 0.06, abs(sh.x) + 0.03, abs(p.x))
            return {f"Shoulder_{s}": 1.0 - b, f"UpperArm_{s}": b}
        if t_lo <= -0.08:
            b = smoothstep(0.76, 1.02, t_up)
            return {f"UpperArm_{s}": 1.0 - b * 0.45, f"LowerArm_{s}": b * 0.45}
        if t_lo < 0.16:
            b = smoothstep(-0.08, 0.16, t_lo)
            return {f"UpperArm_{s}": 1.0 - b, f"LowerArm_{s}": b}
        if t_lo > 0.88:
            b = smoothstep(0.88, 1.04, t_lo)
            return {f"LowerArm_{s}": 1.0 - b, f"Hand_{s}": b}
        return {f"LowerArm_{s}": 1.0}

    def leg_w(p: Vector) -> dict[str, float]:
        s = "L" if p.x >= 0 else "R"
        z = p.z
        if z > z_hip - 0.02:
            t = smoothstep(z_hip - 0.02, z_hip + 0.09, z)
            return {f"UpperLeg_{s}": 1.0 - t, "Hips": t}
        if z > z_kn + 0.08:
            return {f"UpperLeg_{s}": 1.0}
        if z > z_kn - 0.08:
            t = smoothstep(z_kn - 0.08, z_kn + 0.08, z)
            return {f"LowerLeg_{s}": 1.0 - t, f"UpperLeg_{s}": t}
        if z > z_an + 0.04:
            return {f"LowerLeg_{s}": 1.0}
        t = smoothstep(z_an - 0.03, z_an + 0.04, z)
        return {f"Foot_{s}": 1.0 - t, f"LowerLeg_{s}": t}

    def tail_w(p: Vector) -> dict[str, float]:
        pts = [joints["tail_1"], joints["tail_2"], joints["tail_3"], joints["tail_4"], joints["tail_end"]]
        best_u = 0.0
        best_d = 1e9
        for i in range(4):
            seg = pts[i + 1] - pts[i]
            t = clamp((p - pts[i]).dot(seg) / max(1e-6, seg.length_squared), 0.0, 1.0)
            d = (p - (pts[i] + seg * t)).length
            if d < best_d:
                best_d = d
                best_u = (i + t) / 4.0
        if best_u < 0.08:
            t = best_u / 0.08
            return {"Hips": 1.0 - t, "Tail_1": t}
        if best_u < 0.34:
            t = smoothstep(0.18, 0.34, best_u)
            return {"Tail_1": 1.0 - t, "Tail_2": t}
        if best_u < 0.66:
            t = smoothstep(0.48, 0.66, best_u)
            return {"Tail_2": 1.0 - t, "Tail_3": t}
        t = smoothstep(0.76, 0.90, best_u)
        return {"Tail_3": 1.0 - t, "Tail_4": t}

    def cape_w(p: Vector) -> dict[str, float]:
        if p.z > 1.44:
            return {"Chest": 1.0}
        if p.z > 1.18:
            t = smoothstep(1.18, 1.44, p.z)
            return {"Cape_Top": 1.0 - t, "Chest": t}
        t = smoothstep(0.72, 1.12, p.z)
        return {"Cape_Low": 1.0 - t, "Cape_Top": t}

    def hagoromo_w(p: Vector) -> dict[str, float]:
        if abs(p.x) < 0.28:
            return {"Hagoromo_Center": 1.0}
        s = "L" if p.x >= 0 else "R"
        t = smoothstep(0.28, 0.48, abs(p.x))
        return {"Hagoromo_Center": 1.0 - t, f"Hagoromo_{s}": t}

    def hair_w(p: Vector) -> dict[str, float]:
        if form == "base":
            t = smoothstep(z_hd - 0.12, z_hd + 0.02, p.z)
            return {"Hair_Back": 1.0 - t, "Head": t} if p.y > 0.02 else {"Head": 1.0}
        if form == "hybrid":
            if p.y < 0.04 or p.z > z_hd + 0.04:
                return {"Head": 1.0}
            if p.z > z_hd - 0.22:
                t = smoothstep(z_hd - 0.22, z_hd + 0.02, p.z)
                return {"Hair_Back_1": 1.0 - t, "Head": t}
            t = smoothstep(z_hd - 0.48, z_hd - 0.20, p.z)
            return {"Hair_Back_2": 1.0 - t, "Hair_Back_1": t}
        # Awakened upward floating mane
        if p.y > 0.08:
            t = smoothstep(0.08, 0.26, p.y)
            return {"Head": 1.0 - t * 0.65, "Hair_Back_1": t * 0.65}
        return {"Head": 1.0}

    for obj in meshes:
        n = obj.name
        if "Hattori" in n:
            apply_fn(obj, lambda p: {"Chest": 0.72, "Shoulder_R": 0.28})
        elif any(k in n for k in ("HeadFace", "BeastHead", "BeastCheekFur", "EarInner", "Muzzle", "Nose", "Mouth", "Fangs", "Eye", "Goatee", "TopHat")):
            apply_fn(obj, lambda p: {"Head": 1.0} if p.z > z_nk + 0.01 else {"Neck": 0.65, "Head": 0.35})
        elif "Hair" in n:
            apply_fn(obj, hair_w)
        elif "Cape" in n:
            apply_fn(obj, cape_w)
        elif "CollarGold" in n or "Lapel" in n or "Shirt" in n or "Tie" in n or "Rose" in n:
            apply_fn(obj, lambda p: {"Chest": 1.0})
        elif "GoldTrimButtons" in n:
            def gold_w(p: Vector) -> dict[str, float]:
                if abs(p.x) > 0.34:
                    return arm_w(p)
                if p.z > 1.36 and abs(p.x) > 0.14:
                    s = "L" if p.x >= 0 else "R"
                    return {"Chest": 0.65, f"Shoulder_{s}": 0.35}
                return torso_w(p)
            apply_fn(obj, gold_w)
        elif "Hagoromo" in n:
            apply_fn(obj, hagoromo_w)
        elif "Sash" in n:
            apply_fn(obj, lambda p: {("Sash_L" if p.x >= 0 else "Sash_R"): smoothstep(1.12, 0.94, p.z), "Hips": 1.0 - smoothstep(1.12, 0.94, p.z)})
        elif "Tail" in n:
            apply_fn(obj, tail_w)
        elif "Hands" in n:
            apply_fn(obj, lambda p: {("Hand_L" if p.x >= 0 else "Hand_R"): 1.0})
        elif "Claws" in n:
            apply_fn(obj, lambda p: {("Foot_L" if p.x >= 0 else "Foot_R"): 1.0} if p.z < 0.35 else {("Hand_L" if p.x >= 0 else "Hand_R"): 1.0})
        elif "Arms" in n or "FlameTufts" in n:
            apply_fn(obj, arm_w)
        elif "Belt" in n or "Buckle" in n:
            apply_fn(obj, lambda p: {"Hips": 0.80, "Spine": 0.20})
        elif any(k in n for k in ("Trousers", "Shoe", "ShinsFeet")):
            apply_fn(obj, leg_w)
        else:
            apply_fn(obj, torso_w)


def build_combat_nla(arm_obj: bpy.types.Object, form: str) -> None:
    """Author 9 crisp grounded NLA clips (idle, run, attack, skill, ultimate, dash, jump, hit, guard)."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def zero_all() -> None:
        for pb in arm_obj.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)

    def r(name: str, rx: float, ry: float, rz: float) -> None:
        pb = arm_obj.pose.bones.get(name)
        if pb:
            pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))

    def loc(name: str, dx: float, dy: float, dz: float) -> None:
        pb = arm_obj.pose.bones.get(name)
        if pb:
            pb.location = (dx, dy, dz)

    def key_all(frame: int) -> None:
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)

    def make_clip(clip_name: str, total_frames: int, poses: list[tuple[int, Callable[[], None]]]) -> None:
        act = bpy.data.actions.new(name=f"{clip_name}_{arm_obj.name}")
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for fr, fn in poses:
            zero_all()
            fn()
            key_all(fr)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        strip = track.strips.new(clip_name, 1, act)
        strip.action_frame_end = total_frames
        track.mute = True

    is_beast = form in ("hybrid", "awakened")
    crouch = -0.04 if is_beast else -0.015

    # 1. idle (subtle predator breathing + tail/cape/hagoromo sway!)
    make_clip("idle", 48, [
        (1, lambda: (loc("Hips", 0, 0, 0), r("Chest", 2, 0, 0), r("UpperArm_L", 4, 0, -4), r("UpperArm_R", 4, 0, 4),
                     r("Tail_1", 0, 0, 6), r("Tail_2", 0, 0, 8), r("Cape_Top", 3, 0, 0), r("Hagoromo_Center", 2, 0, 0))),
        (24, lambda: (loc("Hips", 0, 0, crouch), r("Chest", -3, 0, 0), r("Head", 2, 0, 0),
                      r("UpperArm_L", 6, 0, -6), r("UpperArm_R", 6, 0, 6),
                      r("Tail_1", 0, 0, -8), r("Tail_2", 0, 0, -10), r("Cape_Top", 6, 0, 0), r("Hagoromo_Center", -4, 0, 0))),
        (48, lambda: (loc("Hips", 0, 0, 0), r("Chest", 2, 0, 0), r("UpperArm_L", 4, 0, -4), r("UpperArm_R", 4, 0, 4),
                      r("Tail_1", 0, 0, 6), r("Tail_2", 0, 0, 8), r("Cape_Top", 3, 0, 0), r("Hagoromo_Center", 2, 0, 0))),
    ])

    # 2. run (Soru high-speed lean forward predator stride!)
    make_clip("run", 24, [
        (1, lambda: (loc("Hips", 0, 0, -0.05), r("Spine", 18, 0, 0), r("Chest", 10, 0, -8),
                     r("UpperLeg_L", -36, 0, 0), r("LowerLeg_L", 16, 0, 0),
                     r("UpperLeg_R", 32, 0, 0), r("LowerLeg_R", 38, 0, 0),
                     r("UpperArm_L", 28, 0, -10), r("LowerArm_L", -34, 0, 0),
                     r("UpperArm_R", -32, 0, 10), r("LowerArm_R", -42, 0, 0),
                     r("Cape_Top", 28, 0, 0), r("Tail_1", -12, 0, 12))),
        (12, lambda: (loc("Hips", 0, 0, -0.05), r("Spine", 18, 0, 0), r("Chest", 10, 0, 8),
                      r("UpperLeg_L", 32, 0, 0), r("LowerLeg_L", 38, 0, 0),
                      r("UpperLeg_R", -36, 0, 0), r("LowerLeg_R", 16, 0, 0),
                      r("UpperArm_L", -32, 0, -10), r("LowerArm_L", -42, 0, 0),
                      r("UpperArm_R", 28, 0, 10), r("LowerArm_R", -34, 0, 0),
                      r("Cape_Top", 32, 0, 0), r("Tail_1", -12, 0, -12))),
        (24, lambda: (loc("Hips", 0, 0, -0.05), r("Spine", 18, 0, 0), r("Chest", 10, 0, -8),
                      r("UpperLeg_L", -36, 0, 0), r("LowerLeg_L", 16, 0, 0),
                      r("UpperLeg_R", 32, 0, 0), r("LowerLeg_R", 38, 0, 0),
                      r("UpperArm_L", 28, 0, -10), r("LowerArm_L", -34, 0, 0),
                      r("UpperArm_R", -32, 0, 10), r("LowerArm_R", -42, 0, 0),
                      r("Cape_Top", 28, 0, 0), r("Tail_1", -12, 0, 12))),
    ])

    # 3. attack (Shigan / Claw Slash!)
    make_clip("attack", 20, [
        (1, lambda: (r("Chest", 4, 0, -24), r("UpperArm_R", 22, 0, 26), r("LowerArm_R", -48, 0, 0))),
        (8, lambda: (loc("Hips", 0, -0.06, -0.04), r("Spine", 14, 0, 28), r("Chest", 10, 0, 18),
                     r("UpperArm_R", -78, 0, -16), r("LowerArm_R", -12, 0, 0),
                     r("UpperArm_L", 26, 0, -22), r("Cape_Top", 24, 0, 14))),
        (20, lambda: zero_all()),
    ])

    # 4. skill (Rankyaku / Hand Pistol cross-claw burst!)
    make_clip("skill", 26, [
        (1, lambda: (r("Spine", -8, 0, 0), r("UpperArm_L", -28, 0, -24), r("UpperArm_R", -28, 0, 24))),
        (11, lambda: (loc("Hips", 0, -0.08, -0.05), r("Spine", 16, 0, 0),
                      r("UpperArm_L", -72, 0, 28), r("UpperArm_R", -72, 0, -28),
                      r("LowerArm_L", -22, 0, 0), r("LowerArm_R", -22, 0, 0),
                      r("Cape_Top", 34, 0, 0), r("Hagoromo_Center", -14, 0, 0))),
        (26, lambda: zero_all()),
    ])

    # 5. ultimate (Sai Dai Rin: Rokuogan — iconic twin-fist shockwave thrust!)
    make_clip("ultimate", 36, [
        (1, lambda: (loc("Hips", 0, 0.04, -0.08), r("Spine", -12, 0, 0),
                     r("UpperArm_L", 30, 0, 15), r("UpperArm_R", 30, 0, -15),
                     r("LowerArm_L", -70, 0, 0), r("LowerArm_R", -70, 0, 0))),
        (14, lambda: (loc("Hips", 0, -0.10, -0.06), r("Spine", 18, 0, 0), r("Chest", 10, 0, 0),
                      r("UpperArm_L", -86, 0, 24), r("UpperArm_R", -86, 0, -24),
                      r("LowerArm_L", -6, 0, 0), r("LowerArm_R", -6, 0, 0),
                      r("Cape_Top", 42, 0, 0), r("Hagoromo_Center", -18, 0, 0))),
        (36, lambda: zero_all()),
    ])

    # 6. dash (Soru blitz)
    make_clip("dash", 16, [
        (1, lambda: (loc("Hips", 0, 0, -0.08), r("Spine", 30, 0, 0), r("UpperArm_L", 42, 0, -14), r("UpperArm_R", 42, 0, 14), r("Cape_Top", 45, 0, 0))),
        (16, lambda: (loc("Hips", 0, 0, -0.08), r("Spine", 30, 0, 0), r("UpperArm_L", 42, 0, -14), r("UpperArm_R", 42, 0, 14), r("Cape_Top", 45, 0, 0))),
    ])

    # 7. jump (Geppo sky-walk knee tuck)
    make_clip("jump", 20, [
        (1, lambda: (r("UpperLeg_L", -38, 0, 0), r("LowerLeg_L", 52, 0, 0), r("UpperLeg_R", 14, 0, 0), r("LowerLeg_R", 26, 0, 0),
                     r("UpperArm_L", -28, 0, -24), r("UpperArm_R", -28, 0, 24), r("Cape_Top", 22, 0, 0))),
        (20, lambda: (r("UpperLeg_L", -18, 0, 0), r("LowerLeg_L", 28, 0, 0), r("UpperLeg_R", -12, 0, 0), r("LowerLeg_R", 18, 0, 0))),
    ])

    # 8. hit
    make_clip("hit", 14, [
        (1, lambda: (r("Spine", -18, 0, 6), r("Head", -18, 0, 0), r("UpperArm_L", -14, 0, -28), r("UpperArm_R", -14, 0, 28))),
        (14, lambda: zero_all()),
    ])

    # 9. guard (Tekkai crossed-arm iron body!)
    make_clip("guard", 16, [
        (1, lambda: (loc("Hips", 0, 0, -0.04), r("Spine", 8, 0, 0),
                     r("UpperArm_L", -56, 0, 32), r("LowerArm_L", -64, 0, 0),
                     r("UpperArm_R", -56, 0, -32), r("LowerArm_R", -64, 0, 0))),
        (16, lambda: (loc("Hips", 0, 0, -0.04), r("Spine", 8, 0, 0),
                      r("UpperArm_L", -56, 0, 32), r("LowerArm_L", -64, 0, 0),
                      r("UpperArm_R", -56, 0, -32), r("LowerArm_R", -64, 0, 0))),
    ])

    zero_all()
    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")


# ============================================================================
# SECTION 7 — EXPORT DRACO+WEBP GLB & VERIFY METRICS
# ============================================================================

def export_draco_glb(arm_obj: bpy.types.Object, meshes: list[bpy.types.Object], out_path: Path) -> dict:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=86,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_reset_pose_bones=True,
        export_def_bones=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )

    total_tris = 0
    outline_tris = 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total_tris += t
        if "Outline" in o.name:
            outline_tris += t
            continue
        for v in o.data.vertices:
            mn.x, mn.y, mn.z = min(mn.x, v.co.x), min(mn.y, v.co.y), min(mn.z, v.co.z)
            mx.x, mx.y, mx.z = max(mx.x, v.co.x), max(mx.y, v.co.y), max(mx.z, v.co.z)

    size_kb = out_path.stat().st_size / 1024.0
    info = {
        "path": str(out_path),
        "size_kb": size_kb,
        "size_mb": size_kb / 1024.0,
        "tris": total_tris,
        "body_tris": total_tris - outline_tris,
        "outline_tris": outline_tris,
        "bones": len(arm_obj.data.bones),
        "meshes": len(meshes),
        "height": mx.z - mn.z,
        "min_z": mn.z,
        "max_z": mx.z,
        "width": mx.x - mn.x,
    }
    print(
        f"[EXPORT] {out_path.name}: {size_kb:.1f} KB ({info['size_mb']:.2f} MB) | "
        f"tris={total_tris:,} (body={info['body_tris']:,} + outline={outline_tris:,}) | "
        f"bones={info['bones']} | height={info['height']:.3f}m (z=[{mn.z:.4f}, {mx.z:.3f}])"
    )
    return info


# ============================================================================
# SECTION 8 — CYCLES VISUAL QA CONTACT SHEET & ANIME PORTRAIT RENDERER
# ============================================================================

def fix_cycles_outlines() -> None:
    """Configure inverted-hull *Outline* materials for accurate backface-culled ink silhouettes in Cycles."""
    for obj in bpy.data.objects:
        if obj.type == "MESH" and ("Outline" in obj.name or "Embers" in obj.name or "FlameGlow" in obj.name):
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if "Outline" not in mat.name or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.015, 0.012, 0.025, 1.0)
        is_rim_glow = "HagoromoRim" in mat.name
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.25 if is_rim_glow else 1.0
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        # Since normals are flipped INWARD, front-facing silhouette back-shells have Backfacing == 0!
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def setup_cycles_studio(res_x: int, res_y: int, samples: int = 24, transparent_bg: bool = False,
                        bg_hex: str = "#22293a", tint_rim_hex: str = "#b8d4ff") -> bpy.types.Object:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 8
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent_bg else "RGB"
    scene.render.film_transparent = transparent_bg
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.18

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_linear(bg_hex)
        bg.inputs["Strength"].default_value = 0.48

    def add_area(name: str, loc: tuple[float, float, float], target: tuple[float, float, float],
                 energy: float, size: float, col_hex: str = "#ffffff") -> None:
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        ld.color = hex_to_linear(col_hex)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        d = Vector(target) - Vector(loc)
        lo.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    # Balanced crisp 3-point anime hero lighting (ZERO highlight blowout on pure white CP0 suit & cream chest!)
    add_area("KeyLight", (2.8, -4.4, 3.6), (0.0, 0.0, 1.25), 345.0, 3.0, "#fff8ee")
    add_area("FillLight", (-3.4, -2.9, 2.2), (0.0, 0.0, 1.15), 165.0, 3.8, "#d4e4ff")
    add_area("RimLight", (-1.8, 4.0, 3.2), (0.0, 0.0, 1.35), 290.0, 2.5, tint_rim_hex)
    add_area("BackFill", (2.4, 3.8, 2.1), (0.0, 0.0, 1.20), 175.0, 3.2, "#e8f0ff")

    cam_d = bpy.data.cameras.new("QACam")
    cam_d.lens = 58.0
    cam_d.clip_start = 0.05
    cam_d.clip_end = 100.0
    cam_o = bpy.data.objects.new("QACam", cam_d)
    scene.collection.objects.link(cam_o)
    scene.camera = cam_o
    return cam_o


def aim_cam(cam: bpy.types.Object, loc: tuple[float, float, float], target: tuple[float, float, float], lens: float = 58.0) -> None:
    cam.data.lens = lens
    cam.location = Vector(loc)
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def add_studio_floor(radius: float = 10.0) -> None:
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, radius=radius, segments=48)
    mat = make_mat("StudioFloor", "#283145", roughness=0.78, specular=0.18)
    obj = create_obj_from_bm("StudioFloor", bm, mat, smooth=False)
    obj.location.z = -0.001


def import_glb_offset(path: Path, x_offset: float) -> list[bpy.types.Object]:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    added = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in added if o.parent is None]
    for rt in roots:
        rt.location.x += x_offset
    return added


def render_all_qa_and_portraits(glb_map: dict[str, Path]) -> None:
    RAW_RENDER_DIR.mkdir(parents=True, exist_ok=True)
    print("\n[RENDER] Re-importing exported Draco GLBs for Visual QA & Anime Portraits...")

    # --- 1. Side-by-side 3-form lineup (Front + Back) ---
    reset_scene()
    import_glb_offset(glb_map["base"], -1.65)
    import_glb_offset(glb_map["hybrid"], 0.0)
    import_glb_offset(glb_map["awakened"], 1.78)
    fix_cycles_outlines()
    add_studio_floor()
    cam = setup_cycles_studio(920, 580, samples=22, transparent_bg=False, bg_hex="#232b3e")
    aim_cam(cam, (0.06, -6.55, 1.38), (0.06, 0.0, 1.15), lens=48.0)
    bpy.context.scene.render.filepath = str(RAW_RENDER_DIR / "lineup_front.png")
    bpy.ops.render.render(write_still=True)

    aim_cam(cam, (0.06, 6.75, 1.42), (0.06, 0.0, 1.15), lens=48.0)
    bpy.context.scene.render.filepath = str(RAW_RENDER_DIR / "lineup_back.png")
    bpy.ops.render.render(write_still=True)

    # --- 2. Individual Form QA (3/4, Back, Bust) + Dramatic Transparent 512x640 Portrait! ---
    view_cfg = {
        "base": {
            "h_mid": 1.06,
            "dist": 4.25,
            "bust_cam": (0.46, -1.62, 1.72),
            "bust_tgt": (-0.03, 0.0, 1.66),
            "port_cam": (0.50, -1.86, 1.72),
            "port_tgt": (-0.04, 0.0, 1.66),
            "port_lens": 56.0,
            "rim": "#e8eeff",
            "portrait_out": PORTRAIT_BASE,
        },
        "hybrid": {
            "h_mid": 1.18,
            "dist": 4.85,
            "bust_cam": (0.56, -1.78, 2.02),
            "bust_tgt": (0.0, -0.05, 1.88),
            "port_cam": (0.58, -1.96, 1.98),
            "port_tgt": (0.0, -0.05, 1.84),
            "port_lens": 56.0,
            "rim": "#ffd482",
            "portrait_out": PORTRAIT_HYBRID,
        },
        "awakened": {
            "h_mid": 1.18,
            "dist": 4.95,
            "bust_cam": (0.62, -1.98, 2.02),
            "bust_tgt": (0.0, -0.02, 1.88),
            "port_cam": (0.58, -2.18, 1.98),
            "port_tgt": (0.0, 0.0, 1.84),
            "port_lens": 52.0,
            "rim": "#d8c4ff",
            "portrait_out": PORTRAIT_AWAKENED,
        },
    }

    for key in ("base", "hybrid", "awakened"):
        cfg = view_cfg[key]
        reset_scene()
        import_glb_offset(glb_map[key], 0.0)
        fix_cycles_outlines()
        add_studio_floor()
        cam = setup_cycles_studio(600, 540, samples=22, transparent_bg=False, bg_hex="#232b3e", tint_rim_hex=cfg["rim"])

        # 3/4 Front Hero
        d = cfg["dist"]
        aim_cam(cam, (d * 0.44, -d * 0.89, cfg["h_mid"] + 0.25), (0.0, 0.0, cfg["h_mid"]), lens=54.0)
        bpy.context.scene.render.filepath = str(RAW_RENDER_DIR / f"{key}_3q.png")
        bpy.ops.render.render(write_still=True)

        # Back 3/4 Hero
        aim_cam(cam, (-d * 0.36, d * 0.92, cfg["h_mid"] + 0.28), (0.0, 0.0, cfg["h_mid"]), lens=54.0)
        bpy.context.scene.render.filepath = str(RAW_RENDER_DIR / f"{key}_back.png")
        bpy.ops.render.render(write_still=True)

        # Bust Close-up
        bpy.context.scene.render.resolution_x = 600
        bpy.context.scene.render.resolution_y = 460
        aim_cam(cam, cfg["bust_cam"], cfg["bust_tgt"], lens=64.0)
        bpy.context.scene.render.filepath = str(RAW_RENDER_DIR / f"{key}_bust.png")
        bpy.ops.render.render(write_still=True)

        # High-Quality Transparent 3/4 Bust Render for 512x640 Anime Portrait!
        floor = bpy.data.objects.get("StudioFloor")
        if floor:
            floor.hide_render = True
        bpy.context.scene.render.resolution_x = 512
        bpy.context.scene.render.resolution_y = 640
        bpy.context.scene.render.film_transparent = True
        bpy.context.scene.render.image_settings.color_mode = "RGBA"
        bpy.context.scene.cycles.samples = 36
        # Give subtle dynamic hero head/shoulder poise for portrait render ONLY (never alters exported GLB!)
        arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
        if arm:
            bpy.context.view_layer.objects.active = arm
            bpy.ops.object.mode_set(mode="POSE")
            def pr(bn: str, rx: float, ry: float, rz: float) -> None:
                pb = arm.pose.bones.get(bn)
                if pb:
                    pb.rotation_mode = "XYZ"
                    pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
            if key == "base":
                pr("Chest", 0, 0, -8)
                pr("Head", 3, 0, 14)
            elif key == "hybrid":
                pr("Chest", 6, 0, -10)
                pr("Head", -4, 0, 16)
                pr("UpperArm_L", -16, 0, -10)
                pr("UpperArm_R", -24, 0, 14)
            else:
                pr("Chest", 8, 0, -12)
                pr("Head", -6, 0, 18)
                pr("UpperArm_L", -22, 0, -12)
                pr("UpperArm_R", -30, 0, 16)
            bpy.ops.object.mode_set(mode="OBJECT")

        aim_cam(cam, cfg["port_cam"], cfg["port_tgt"], lens=cfg["port_lens"])
        raw_p = RAW_RENDER_DIR / f"portrait_{key}_raw.png"
        bpy.context.scene.render.filepath = str(raw_p)
        bpy.ops.render.render(write_still=True)

        run_sys_python(["--compose-portrait", key, str(raw_p), str(cfg["portrait_out"])])

    run_sys_python(["--compose-qa", str(RAW_RENDER_DIR), str(QA_CONTACT_OUT)])


def main() -> None:
    t0 = time.time()
    print("=" * 78)
    print("GRAND BATTLE GROUNDS — ROB LUCCI (CP0 / HYBRID / AWAKENED) 3D BUILDER")
    print("=" * 78)

    # Step 1: Generate crisp supersampled PIL textures via system python3
    run_sys_python(["--gen-textures", str(TEX_DIR)])

    glb_map = {
        "base": HERO_OUT_DIR / "lucci_base.glb",
        "hybrid": HERO_OUT_DIR / "lucci_hybrid.glb",
        "awakened": HERO_OUT_DIR / "lucci_awakened.glb",
    }
    builders = {
        "base": build_lucci_base,
        "hybrid": build_lucci_hybrid,
        "awakened": build_lucci_awakened,
    }

    metrics = {}
    for form in ("base", "hybrid", "awakened"):
        print(f"\n--- Building Rob Lucci ({form.upper()}) ---")
        reset_scene()
        meshes, joints = builders[form]()
        arm_obj = build_armature(form, joints)
        assign_weights(arm_obj, meshes, form, joints)
        build_combat_nla(arm_obj, form)
        metrics[form] = export_draco_glb(arm_obj, meshes, glb_map[form])
        assert metrics[form]["size_mb"] <= 1.80, f"{form} GLB exceeds 1.8 MB: {metrics[form]['size_mb']:.2f} MB!"

    if "--skip-render" not in sys.argv:
        render_all_qa_and_portraits(glb_map)

    dt = time.time() - t0
    print("\n" + "=" * 78)
    print(f"ALL 3 ROB LUCCI GLBS BUILT & RENDERED IN {dt:.1f}s")
    for form, m in metrics.items():
        print(
            f"  {form:9s}: {m['path']} | {m['size_kb']:.1f} KB ({m['size_mb']:.2f} MB) | "
            f"tris={m['tris']:,} | bones={m['bones']} | h={m['height']:.3f}m | minZ={m['min_z']:.4f}"
        )
    print("=" * 78)


if __name__ == "__main__":
    main()
