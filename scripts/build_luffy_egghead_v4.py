#!/usr/bin/env python3
"""Build ultra-accurate, anime-canon Luffy Egghead Future-Island SSG (v4) GLB in Blender 4.2.

Preserves Luffy's EXACT original anime face, eyes, scar, skin, 116-bone armature,
vertex weights, and all 8 animations from `luffy_post_ts.glb`.

Features:
  1. Red-orange futuristic SSG short-sleeve jumpsuit/jacket (#DC2626-#E11D48) with:
     - PIL-painted subtle tone-on-tone Aloha/Hawaiian-tech hibiscus + hex-circuit sheen pattern
     - Sculpted tailored zippered front torso panel (no flapping jagged cardigan triangles)
     - Crisp 3D yellow/gold (#FACC15) trim piping on high standing collar, shoulders,
       center front zipper placket (with silver teeth + cyan-accented puller),
       short-sleeve cuffs, lower jacket hem, pocket flaps, and shorts hems
     - Bold crisp 'SSG' shield badge (left chest), circular Vegapunk futuristic emblem
       (right chest), and 'SSG 01' curved arm badges (left/right short sleeves)
     - Matching crimson-red SSG shorts with dark charcoal tech side panels & yellow cuffs
  2. Sculpted yellow/gold futuristic utility belt with dark matte straps, vertical loops,
     twin side cargo pouches (with mini cyan LED slits), angled right-hip tether strap,
     and metallic center buckle with glowing cyan holo core
  3. Iconic Vegapunk DOM Jet Boots: chunky bulbous white-and-red armored boots with
     yellow/gold ankle & cuff rings, twin side thruster pods with cyan jet nozzles,
     and thick glowing cyan-blue anti-gravity propulsion soles (grounded at z=0.000,
     bare shin bisected cleanly inside cuff so zero gaps/clipping during run/kick)
  4. Vegapunk Holo Ear-Comms Headset + Back Radio Fin: yellow-white wireless ear domes
     with cyan LED rings, dual arched headband, glowing cyan forehead-temple holo visor
     band & cheek mic boom (keeping Luffy's anime eyes/face 100% unobstructed), and
     swept-back white-and-yellow futuristic dorsal radio fin
  5. Iconic Straw Hat slung on back (original woven straw + vibrant red band) with
     white woven neck cord & front knot weighted cleanly to Body_Chest
  6. Crisp subtle inverted-hull manga ink outlines (`*Outline*`, `use_backface_culling=True`)
     recognized by `UniversalAnimeModelLoader.ts` + Cycles QA renderer
  7. Draco mesh compression + WebP textures targeting ~1.2-2.2 MB (<= 2.5 MB)

Usage:
  /home/mhai/.local/bin/blender -b --python scripts/build_luffy_egghead_v4.py -- \\
    --out public/models/outfits/luffy_egghead_astro_v4.glb \\
    --qa /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/luffy_egghead_v4_qa.png \\
    --portrait public/assets/portraits/outfits/skin_luffy_egghead_astro.jpg
"""

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.kdtree import KDTree

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKUP_BASE_GLB = os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/luffy_post_ts.glb")
PUBLIC_BASE_GLB = os.path.join(ROOT_DIR, "public/models/heroes/luffy_post_ts.glb")
V3_EGGHEAD_GLB = os.path.join(ROOT_DIR, "public/models/outfits/luffy_egghead_astro_v3.glb")
SPIKY_HAIR_GLB = "/tmp/luffy_parts/luffy_spiky_hair.glb"
BACK_HAT_GLB = "/tmp/luffy_parts/luffy_back_straw_hat.glb"

DEFAULT_OUT = os.path.join(ROOT_DIR, "public/models/outfits/luffy_egghead_astro_v4.glb")
DEFAULT_QA = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/luffy_egghead_v4_qa.png"
DEFAULT_PORTRAIT = os.path.join(ROOT_DIR, "public/assets/portraits/outfits/skin_luffy_egghead_astro.jpg")

WORK_DIR = "/tmp/luffy_egghead_v4_work"


# ---------------------------------------------------------------- color & math helpers

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def hex_srgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hex_linear(h: str) -> tuple[float, float, float]:
    return srgb_to_linear(hex_srgb(h))


def bezier_pts(p0: Vector, p1: Vector, p2: Vector, n: int) -> list[Vector]:
    return [
        p0 * ((1.0 - t) ** 2) + p1 * (2.0 * t * (1.0 - t)) + p2 * (t ** 2)
        for t in (i / max(n - 1, 1) for i in range(n))
    ]


def catmull_rom(pts: list[Vector], samples_per_seg: int = 3) -> list[Vector]:
    if len(pts) < 2:
        return list(pts)
    ext = [pts[0] * 2 - pts[1]] + list(pts) + [pts[-1] * 2 - pts[-2]]
    out: list[Vector] = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            t2, t3 = t * t, t * t * t
            q = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(q)
    out.append(pts[-1].copy())
    return out


def run_sys_python(code: str) -> None:
    """Invoke system python3 (which has Pillow/PIL installed) cleanly."""
    proc = subprocess.run(["/usr/bin/python3", "-c", code], capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"System python3 PIL step failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")
    if proc.stdout.strip():
        print(proc.stdout.strip())


# ---------------------------------------------------------------- UV rasterization

def poly_uv_mask(obj_preds, w: int, h: int, grow: int = 3) -> np.ndarray:
    """Rasterize UV triangles matching (obj, predicate(obj, poly)) into boolean (h, w) array (Blender v=0 bottom)."""
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None or o.data.uv_layers.active is None:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        polys = me.polygons
        for tri in me.loop_triangles:
            poly = polys[tri.polygon_index]
            if pred is not None and not pred(o, poly):
                continue
            p = np.array([(uv[i].uv.x % 1.0 * w, uv[i].uv.y % 1.0 * h) for i in tri.loops])
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-9:
                continue
            sgn = 1.0 if area > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / max(math.hypot(edge[0], edge[1]), 1e-9)
                inside &= dist > -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


# ---------------------------------------------------------------- PIL high-res texture painting

PIL_PAINT_SCRIPT = r"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

work = os.environ["WORK_DIR"]
W = H = 2048

# 1) Load base texture & upscale smoothly to 2048x2048
base_im = Image.open(os.path.join(work, "base_tex.png")).convert("RGBA")
base_im = base_im.resize((W, H), Image.Resampling.LANCZOS)
px = np.asarray(base_im, dtype=np.float32) / 255.0  # shape (H, W, 4), PIL top=0 -> Blender v=1

def load_mask(name):
    arr = np.load(os.path.join(work, f"mask_{name}.npy"))
    # Blender mask has row 0 = v=0 (bottom); flip to PIL row 0 = top
    return arr[::-1, :]

m_protect = load_mask("protect")
m_hair = load_mask("hair")
m_shirt = load_mask("shirt")
m_shirt_ura = load_mask("shirt_ura")
m_shorts = load_mask("shorts")
m_waist = load_mask("waist")
m_hat_band = load_mask("hat_band")
m_sleeve = load_mask("sleeve")
m_shorts_hem = load_mask("shorts_hem")
m_shorts_side = load_mask("shorts_side")

def recolor(arr, mask, target_hex, keep_shading=0.80, ref_pct=55, min_sh=0.42, max_sh=1.32):
    if not mask.any():
        return arr
    h_s = target_hex.lstrip("#")
    target = np.array([int(h_s[i:i+2], 16)/255.0 for i in (0,2,4)], dtype=np.float32)
    lum = 0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]
    ref = float(np.percentile(lum[mask], ref_pct))
    shade = np.clip(lum / max(ref, 1e-3), min_sh, max_sh)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = arr.copy()
    col = target[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out

def draw_hibiscus(draw, cx, cy, radius, rot_deg, petal_col, vein_col, center_col):
    # Crisp stylized One Piece Egghead Aloha 5-petal hibiscus blossom
    for k in range(5):
        ang = math.radians(rot_deg + k * 72.0)
        ca, sa = math.cos(ang), math.sin(ang)
        px0 = cx + ca * radius * 0.52
        py0 = cy + sa * radius * 0.52
        pts = []
        for s in range(18):
            t = 2.0 * math.pi * s / 18.0
            rx = radius * 0.54 * math.cos(t)
            ry = radius * 0.36 * math.sin(t) * (1.0 + 0.18 * math.cos(t))
            # Rotate petal
            wx = px0 + rx * ca - ry * sa
            wy = py0 + rx * sa + ry * ca
            pts.append((wx, wy))
        draw.polygon(pts, fill=petal_col)
        # Subtle petal vein
        draw.line([(cx + ca*radius*0.16, cy + sa*radius*0.16),
                   (cx + ca*radius*0.76, cy + sa*radius*0.76)], fill=vein_col, width=max(1, int(radius*0.07)))
    # Stamen & center dot
    cr = max(2, int(radius * 0.17))
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=center_col)
    sa_end = math.radians(rot_deg + 36.0)
    draw.line([(cx, cy), (cx + math.cos(sa_end)*radius*0.42, cy + math.sin(sa_end)*radius*0.42)],
              fill=center_col, width=max(1, int(radius*0.06)))

def draw_palm_frond(draw, cx, cy, length, rot_deg, col):
    ang = math.radians(rot_deg)
    ca, sa = math.cos(ang), math.sin(ang)
    nx, ny = -sa, ca
    w_stem = max(1, int(length * 0.05))
    draw.line([(cx, cy), (cx + ca*length, cy + sa*length)], fill=col, width=w_stem)
    for step in range(2, 8):
        f = step / 8.0
        bx = cx + ca * length * f
        by = cy + sa * length * f
        leaf_l = length * 0.42 * math.sin(math.pi * f)
        for sgn in (-1, 1):
            la = ang + sgn * 0.85
            tip_x = bx + math.cos(la) * leaf_l
            tip_y = by + math.sin(la) * leaf_l
            mid_x = (bx + tip_x) * 0.5 + nx * sgn * leaf_l * 0.12
            mid_y = (by + tip_y) * 0.5 + ny * sgn * leaf_l * 0.12
            draw.polygon([(bx, by),
                          (mid_x + ca*length*0.04, mid_y + sa*length*0.04),
                          (tip_x, tip_y),
                          (mid_x - ca*length*0.04, mid_y - sa*length*0.04)], fill=col)

def make_aloha_tech_overlay(size, cell_hex=58, seed=42):
    # Subtle Egghead Hawaiian hibiscus + palm + futuristic hex-circuit sheen layer (RGBA).
    ov = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    # Subtle futuristic hexagonal tech grid micro-sheen
    dx = cell_hex * 1.5
    dy = cell_hex * math.sqrt(3)
    hex_col = (255, 196, 120, 30)
    node_col = (255, 224, 150, 44)
    cols = int(size / dx) + 2
    rows = int(size / dy) + 2
    for c in range(cols):
        for r in range(rows):
            hx = c * dx
            hy = r * dy + (dy * 0.5 if c % 2 else 0.0)
            pts = [(hx + cell_hex * 0.96 * math.cos(math.radians(60*k)),
                    hy + cell_hex * 0.96 * math.sin(math.radians(60*k))) for k in range(6)]
            d.polygon(pts, outline=hex_col)
            if (c + r) % 4 == 0:
                d.ellipse([hx-2.5, hy-2.5, hx+2.5, hy+2.5], fill=node_col)

    # Subtle diagonal tech circuit sheen bands
    for k in range(-size, size * 2, int(size * 0.11)):
        d.line([(k, 0), (k + size, size)], fill=(255, 158, 92, 18), width=3)

    # Stylized Egghead Aloha hibiscus & tropical fronds (tone-on-tone warm coral-orange & ruby shadow)
    rng = np.random.default_rng(seed)
    step = int(size * 0.095)
    for gx in range(step // 2, size, step):
        for gy in range(step // 2, size, step):
            jx = gx + float(rng.uniform(-step*0.24, step*0.24))
            jy = gy + float(rng.uniform(-step*0.24, step*0.24))
            rot = float(rng.uniform(0, 360))
            if ((gx // step) + (gy // step)) % 2 == 0:
                rad = float(rng.uniform(size * 0.028, size * 0.042))
                # Soft coral-orange tone-on-tone hibiscus
                draw_hibiscus(d, jx, jy, rad, rot,
                              petal_col=(255, 142, 60, 96),
                              vein_col=(128, 10, 22, 74),
                              center_col=(254, 218, 78, 120))
            else:
                fl = float(rng.uniform(size * 0.044, size * 0.062))
                draw_palm_frond(d, jx, jy, fl, rot, col=(118, 10, 24, 68))
                draw_palm_frond(d, jx + 3, jy - 2, fl * 0.85, rot + 14, col=(255, 122, 54, 58))
    return ov

# Clean hair (Object_12) to pure crisp anime jet-black (removing brownish hat shadow)
px = recolor(px, m_hair & ~m_protect, "#11131a", keep_shading=0.72, ref_pct=60)

# Enhance straw hat red ribbon slightly to vibrant anime red (keeping woven straw 100% original!)
px = recolor(px, m_hat_band & ~m_protect, "#d91f2a", keep_shading=0.80, ref_pct=55)

# Neutralize the 4 original bright-gold cardigan buttons on Object_31 right front edge (u~0.96..0.995, v~0.55..0.72)
# so they don't show as bright spots under red fabric shading
yy, xx = np.mgrid[0:H, 0:W]
u_g = xx / float(W)
v_g = 1.0 - (yy / float(H))
r_ch, g_ch, b_ch = px[...,0], px[...,1], px[...,2]
btn_mask = m_shirt & (u_g > 0.945) & (v_g > 0.54) & (v_g < 0.74) & ((g_ch > 0.35) | (b_ch > 0.30))
if btn_mask.any():
    med_col = np.median(px[m_shirt & ~btn_mask, :3], axis=0)
    px[btn_mask, :3] = med_col

# Recolor Jacket (Object_31) to vibrant anime Egghead red-orange (#DF262C) preserving fold shading
shirt_edit = m_shirt & ~m_protect
px = recolor(px, shirt_edit, "#df262c", keep_shading=0.74, ref_pct=55, min_sh=0.46, max_sh=1.28)
px = recolor(px, m_shirt_ura & ~m_protect, "#991722", keep_shading=0.65, ref_pct=55)

# Recolor Shorts (Object_6 lower) to rich matching Egghead crimson-red (#C91D2A)
# Waist sash area (v=0.22..0.31) painted deep charcoal-slate (#1B2030) so zero old yellow peeks out
waist_extra = (u_g > 0.765) & (v_g >= 0.222) & (v_g <= 0.305)
shorts_edit = m_shorts & ~m_protect
px = recolor(px, shorts_edit, "#c91d2a", keep_shading=0.76, ref_pct=52, min_sh=0.42, max_sh=1.26)
px = recolor(px, (m_waist | waist_extra) & ~m_protect, "#191d29", keep_shading=0.55, ref_pct=55)

# Paint dark matte-slate tech side stripes on outer thighs of shorts
px = recolor(px, m_shorts_side & shorts_edit, "#1c2231", keep_shading=0.50, ref_pct=55)

# Composite crisp subtle Aloha/Hawaiian-tech pattern strictly inside shirt & red shorts masks
aloha_ov = make_aloha_tech_overlay(W, cell_hex=54, seed=1061)
ov_arr = np.asarray(aloha_ov, dtype=np.float32) / 255.0
ov_a = ov_arr[..., 3:4]
ov_rgb = ov_arr[..., :3]

pat_mask = (shirt_edit | (shorts_edit & ~m_shorts_side & ~m_shorts_hem))
a_scale = np.where(shirt_edit, 0.92, 0.55)[..., None] * pat_mask[..., None]
eff_a = ov_a * a_scale
px[..., :3] = np.clip(px[..., :3] * (1.0 - eff_a) + ov_rgb * eff_a, 0.0, 1.0)

# Crisp painted shoulder/hem/sleeve/shorts-hem yellow/gold accent stripes & dark seam lines
# Sleeve cuff painted gold border (at far bottom/edge of sleeve UV)
gold_rgb = np.array([250/255.0, 204/255.0, 21/255.0], dtype=np.float32)
ink_rgb = np.array([22/255.0, 25/255.0, 36/255.0], dtype=np.float32)
# Shorts hem band (former white fur cuff region v ~ 0.425..0.50) -> clean crimson + crisp gold hem rim
shorts_fur_zone = shorts_edit & (v_g > 0.415) & (v_g < 0.498)
px = recolor(px, shorts_fur_zone & ~m_shorts_side, "#be1b28", keep_shading=0.55, ref_pct=55)
shorts_gold_band = shorts_edit & (v_g > 0.462)
shorts_ink_line = shorts_edit & (v_g > 0.454) & (v_g <= 0.462)
px[shorts_gold_band, :3] = gold_rgb * 0.94
px[shorts_ink_line, :3] = ink_rgb

# Subtle dark-ink shoulder panel yoke on upper back/shoulders of jacket (v ~ 0.505..0.545)
yoke_band = shirt_edit & ~m_sleeve & (v_g >= 0.500) & (v_g < 0.538) & (u_g > 0.61) & (u_g < 0.95)
yoke_gold = shirt_edit & ~m_sleeve & (v_g >= 0.538) & (v_g < 0.547) & (u_g > 0.61) & (u_g < 0.95)
px = recolor(px, yoke_band, "#1b2030", keep_shading=0.55, ref_pct=55)
px[yoke_gold, :3] = gold_rgb * 0.96

# Sleek yellow racing stripe across back mid-seam (below straw hat) + subtle cyan micro dots
out_im = Image.fromarray(np.clip(px * 255.0, 0, 255).astype(np.uint8), "RGBA")
d_main = ImageDraw.Draw(out_im)

# Draw crisp vector 'SSG' watermark emblem on lower center back (u~0.775, v~0.70 -> PIL y~0.30)
def draw_ssg_text(draw, x0, y0, w_box, h_box, col, stroke):
    # Draw razor-sharp futuristic angular 'S S G' lettering inside (x0, y0, w_box, h_box).
    gap = w_box * 0.08
    cw = (w_box - 2 * gap) / 3.0
    ch = h_box
    r = stroke
    # Helper rounded thick polyline
    def thick_poly(pts):
        draw.line(pts, fill=col, width=r, joint="curve")
        for px_i, py_i in pts:
            hr = r * 0.46
            draw.ellipse([px_i-hr, py_i-hr, px_i+hr, py_i+hr], fill=col)
    # Two 'S' letters
    for idx in (0, 1):
        lx = x0 + idx * (cw + gap)
        pts = [
            (lx + cw * 0.92, y0 + ch * 0.14),
            (lx + cw * 0.18, y0 + ch * 0.14),
            (lx + cw * 0.08, y0 + ch * 0.28),
            (lx + cw * 0.08, y0 + ch * 0.44),
            (lx + cw * 0.20, y0 + ch * 0.50),
            (lx + cw * 0.82, y0 + ch * 0.50),
            (lx + cw * 0.92, y0 + ch * 0.58),
            (lx + cw * 0.92, y0 + ch * 0.78),
            (lx + cw * 0.80, y0 + ch * 0.88),
            (lx + cw * 0.08, y0 + ch * 0.88),
        ]
        thick_poly(pts)
    # 'G' letter
    gx = x0 + 2 * (cw + gap)
    pts_g = [
        (gx + cw * 0.90, y0 + ch * 0.14),
        (gx + cw * 0.22, y0 + ch * 0.14),
        (gx + cw * 0.08, y0 + ch * 0.28),
        (gx + cw * 0.08, y0 + ch * 0.74),
        (gx + cw * 0.22, y0 + ch * 0.88),
        (gx + cw * 0.84, y0 + ch * 0.88),
        (gx + cw * 0.92, y0 + ch * 0.74),
        (gx + cw * 0.92, y0 + ch * 0.52),
        (gx + cw * 0.52, y0 + ch * 0.52),
    ]
    thick_poly(pts_g)

# Center super-sharp back 'SSG' stencil on spine (u~0.778 center, v~0.70, below straw hat)
bw, bh = int(0.112 * W), int(0.038 * H)
bx0, by0 = int(0.778 * W - bw * 0.5), int((1.0 - 0.732) * H)
d_main.rounded_rectangle([bx0-10, by0-7, bx0+bw+10, by0+bh+7], radius=11, fill=(16, 20, 32, 242), outline=(250, 204, 21, 255), width=6)
# Draw flipped vertically since v increases down on Object_31 back
sub_back = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
draw_ssg_text(ImageDraw.Draw(sub_back), bw*0.09, bh*0.13, bw*0.82, bh*0.74, (250, 204, 21, 255), stroke=max(6, int(bh*0.15)))
sub_back = sub_back.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
out_im.alpha_composite(sub_back, (bx0, by0))

# Strictly restore protected pixels from original upscaled base_im so face/eyes/teeth/skin/straw hat are 100.0% untouched!
out_arr = np.asarray(out_im, dtype=np.uint8).copy()
base_arr = np.asarray(base_im, dtype=np.uint8)
out_arr[m_protect] = base_arr[m_protect]
# Softly lift ONLY the baked black inner-cardigan shadow stripe at upper forearm UV (u=0.600..0.712, v=0.318..0.378)
# so bare elbow skin emerging from short sleeves stays clean warm Luffy skin tone during deep arm bends
elbow_ao = (u_g >= 0.600) & (u_g <= 0.712) & (v_g >= 0.318) & (v_g <= 0.380)
if elbow_ao.any():
    # Match exact warm forearm skin sampled right at v=0.395
    y_ref = int((1.0 - 0.395) * H)
    skin_ref = base_arr[y_ref, int(0.62*W):int(0.69*W), :3].mean(axis=0).astype(np.float32)
    t_grad = np.clip((v_g - 0.318) / (0.380 - 0.318), 0.0, 1.0)
    # Subtle soft natural shadow (0.80 -> 1.00) right inside sleeve cuff, never stark black band
    soft_skin = skin_ref[None, None, :] * (0.80 + 0.20 * t_grad)[..., None]
    out_arr[elbow_ao, :3] = np.clip(soft_skin[elbow_ao], 0, 255).astype(np.uint8)
final_main = Image.fromarray(out_arr, "RGBA").convert("RGB")
final_main.save(os.path.join(work, "egghead_v4_main_2048.png"))
# Save crisp anti-aliased 1024x1024 version for compact fast WebP glTF export
final_main.resize((1024, 1024), Image.Resampling.LANCZOS).save(os.path.join(work, "egghead_v4_main_1024.png"))

# 2) Generate dedicated crisp 1024x1024 Front-Jacket Aloha-Tech Fabric Texture (matches #DF262C seamlessly!)
F = 1024
fab = Image.new("RGBA", (F, F), (208, 30, 38, 255))
fab_arr = np.asarray(fab, dtype=np.float32) / 255.0
fy, fx = np.mgrid[0:F, 0:F]
fu, fv = fx / float(F), fy / float(F)
# Subtle sculpted anime torso shading (brighter upper pecs, smooth side/lower shadow matching Object_31)
chest_hi = 1.0 + 0.06 * np.exp(-((fv - 0.30)/0.24)**2) * (1.0 - 0.45 * ((fu - 0.5)*2.0)**2)
side_sh = 1.0 - 0.14 * ((fu - 0.5)*2.0)**2
low_sh = 1.0 - 0.12 * np.clip((fv - 0.62)/0.38, 0.0, 1.0)
fab_arr[..., :3] = np.clip(fab_arr[..., :3] * (chest_hi * side_sh * low_sh)[..., None], 0.0, 1.0)
fab_im = Image.fromarray((fab_arr * 255.0).astype(np.uint8), "RGBA")
aloha_front = make_aloha_tech_overlay(F, cell_hex=52, seed=1090)
fab_im = Image.alpha_composite(fab_im, aloha_front)
fab_im.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(work, "egghead_v4_front_fabric.png"))

# 3) Generate razor-sharp 512x512 SSG & Vegapunk Emblem Badge Atlas (4 quadrants in 2x2)
#   UV TL (u 0..0.5, v 0.5..1.0) -> 'SSG' Left-Chest Futuristic Shield Badge
#   UV TR (u 0.5..1.0, v 0.5..1.0) -> Circular Vegapunk Egghead Atom/Star Emblem (Right Chest)
#   UV BL (u 0..0.5, v 0..0.5) -> 'SSG' Tactical Arm Sleeve Patch
#   UV BR (u 0.5..1.0, v 0..0.5) -> '01' Tactical Arm Sleeve Patch
A = 1024
atlas = Image.new("RGBA", (A, A), (12, 16, 26, 255))
da = ImageDraw.Draw(atlas)

# --- Quadrant TL (PIL x: 0..512, y: 0..512) -> UV u: 0..0.5, v: 0.5..1.0 : HIGH-CONTRAST 'SSG' CHEST BADGE ---
da.rectangle([0, 0, 512, 512], fill=(12, 16, 26, 255))
da.rounded_rectangle([18, 84, 494, 428], radius=40, fill=(10, 14, 24, 255), outline=(250, 204, 21, 255), width=26)
da.rounded_rectangle([50, 116, 462, 396], radius=24, fill=(11, 15, 26, 255), outline=(34, 211, 238, 255), width=8)
# Crisp ultra-legible gold & cream 'SSG' lettering on deep obsidian field!
draw_ssg_text(da, 76, 148, 360, 178, (250, 204, 21, 255), stroke=34)
draw_ssg_text(da, 74, 145, 360, 178, (255, 246, 205, 255), stroke=18)
# Bottom electric cyan tech status bar
da.rounded_rectangle([84, 346, 428, 372], radius=8, fill=(24, 204, 235, 255))
for bx in range(138, 396, 56):
    da.rectangle([bx, 346, bx+12, 372], fill=(10, 14, 24, 255))

# --- Quadrant TR (PIL x: 512..1024, y: 0..512) -> UV u: 0.5..1.0, v: 0.5..1.0 : VEGAPUNK EMBLEM ---
cx_e, cy_e = 768, 256
da.rectangle([512, 0, 1024, 512], fill=(250, 204, 21, 255))
da.ellipse([cx_e-228, cy_e-228, cx_e+228, cy_e+228], fill=(18, 22, 36, 255), outline=(250, 204, 21, 255), width=20)
da.ellipse([cx_e-192, cy_e-192, cx_e+192, cy_e+192], fill=(225, 38, 46, 255), outline=(250, 204, 21, 255), width=12)
# Lower dark hemisphere
da.pieslice([cx_e-188, cy_e-188, cx_e+188, cy_e+188], start=12, end=168, fill=(20, 25, 40, 255))
# Cyan futuristic orbital ring
for rot_o in (-32, 32):
    pts_o = []
    ar = math.radians(rot_o)
    for s in range(48):
        t = 2.0*math.pi*s/48.0
        ox, oy = 152*math.cos(t), 54*math.sin(t)
        pts_o.append((cx_e + ox*math.cos(ar) - oy*math.sin(ar), cy_e + ox*math.sin(ar) + oy*math.cos(ar)))
    da.line(pts_o + [pts_o[0]], fill=(56, 224, 248, 255), width=12)
# Bold yellow futuristic atom/V-bolt star core
da.polygon([
    (cx_e, cy_e-115), (cx_e+30, cy_e-28), (cx_e+115, cy_e),
    (cx_e+30, cy_e+28), (cx_e, cy_e+115), (cx_e-30, cy_e+28),
    (cx_e-115, cy_e), (cx_e-30, cy_e-28)
], fill=(250, 204, 21, 255), outline=(255, 255, 255, 255), width=4)
da.ellipse([cx_e-28, cy_e-28, cx_e+28, cy_e+28], fill=(34, 211, 238, 255), outline=(255, 255, 255, 255), width=5)

# --- Quadrant BL (PIL x: 0..512, y: 512..1024) -> UV u: 0..0.5, v: 0..0.5 : ARM 'SSG' PATCH ---
da.rectangle([0, 512, 512, 1024], fill=(250, 204, 21, 255))
da.rounded_rectangle([24, 580, 488, 956], radius=34, fill=(18, 22, 34, 255), outline=(250, 204, 21, 255), width=18)
da.rectangle([50, 610, 462, 650], fill=(224, 38, 44, 255))
draw_ssg_text(da, 76, 682, 360, 175, (250, 204, 21, 255), stroke=28)
da.rounded_rectangle([76, 882, 300, 916], radius=8, fill=(34, 211, 238, 255))
da.rounded_rectangle([322, 882, 436, 916], radius=8, fill=(255, 255, 255, 255))

# --- Quadrant BR (PIL x: 512..1024, y: 512..1024) -> UV u: 0.5..1.0, v: 0..0.5 : EGGHEAD '01' ---
da.rectangle([512, 512, 1024, 1024], fill=(20, 24, 36, 255))
da.rounded_rectangle([546, 560, 990, 976], radius=48, fill=(225, 38, 46, 255), outline=(250, 204, 21, 255), width=20)
da.ellipse([620, 640, 790, 896], outline=(255, 255, 255, 255), width=36)
da.line([(876, 646), (876, 892)], fill=(250, 204, 21, 255), width=38)
da.line([(830, 692), (876, 646)], fill=(250, 204, 21, 255), width=32)

atlas.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(work, "egghead_v4_badge_atlas.png"))
print("[PIL] Painted 2048->1024 main texture, 512 front Aloha-tech fabric, and 512 SSG badge atlas.")
"""


# ---------------------------------------------------------------- Blender materials

def make_solid_mat(
    name: str,
    color_hex: str,
    metallic: float = 0.0,
    roughness: float = 0.45,
    specular: float = 0.32,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    backface_culling: bool = False,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    lin = hex_linear(color_hex)
    mat.diffuse_color = (*lin, alpha)
    mat.use_backface_culling = backface_culling
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*lin, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission_hex is not None and emission_strength > 0.0:
        elin = hex_linear(emission_hex)
        bsdf.inputs["Emission Color"].default_value = (*elin, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def make_tex_mat(
    name: str,
    img: bpy.types.Image,
    metallic: float = 0.0,
    roughness: float = 0.56,
    specular: float = 0.24,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def load_packed_image(filepath: str, name: str) -> bpy.types.Image:
    im = bpy.data.images.load(filepath, check_existing=False)
    im.name = name
    im.pack()
    return im


# ---------------------------------------------------------------- rig & geometry helpers

class BodyInfo:
    def __init__(self, arm: bpy.types.Object, meshes: list[bpy.types.Object]):
        def bone(prefix: str):
            b = next(b for b in arm.data.bones if b.name.startswith(prefix))
            return b.name, arm.matrix_world @ b.head_local

        self.names: dict[str, str] = {}
        for k in (
            "Head_Face", "Head_Neck", "Body_Chest", "Body_Belly", "Body_Pelvis",
            "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Fore_sup", "LHand_Palm",
            "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Fore_sup", "RHand_Palm",
            "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
            "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
        ):
            self.names[k], _ = bone(k)

        _, self.face = bone("Head_Face")
        _, self.neck = bone("Head_Neck")
        _, self.chest = bone("Body_Chest")
        _, self.belly = bone("Body_Belly")
        _, self.pelvis = bone("Body_Pelvis")
        _, self.l_shoulder = bone("LArm_Upper")
        _, self.r_shoulder = bone("RArm_Upper")
        _, self.l_elbow = bone("LArm_Fore")
        _, self.r_elbow = bone("RArm_Fore")
        _, self.l_thigh = bone("LLeg_Thigh")
        _, self.r_thigh = bone("RLeg_Thigh")
        _, self.l_knee = bone("LLeg_Calf")
        _, self.r_knee = bone("RLeg_Calf")
        _, self.l_heel = bone("LFoot_Heel")
        _, self.r_heel = bone("RFoot_Heel")
        _, self.l_toe = bone("LFoot_Toe")
        _, self.r_toe = bone("RFoot_Toe")

        self.cx = (self.l_shoulder.x + self.r_shoulder.x) / 2.0
        self.torso_half_w = abs(self.l_shoulder.x - self.r_shoulder.x) / 2.0

        torso = [o for o in meshes if o.name in ("Object_31", "Object_6")]
        tp = [o.matrix_world @ v.co for o in torso for v in o.data.vertices]
        spine = [p for p in tp if abs(p.x - self.chest.x) < 0.14 and self.pelvis.z < p.z < self.neck.z]
        self.back_y = max(p.y for p in spine)
        self.front_y = min(p.y for p in spine)


def bm_to_object(bm: bmesh.types.BMesh, name: str, mat: bpy.types.Material, uv_mode="cyl") -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.active or bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min((v.z for v in verts), default=0.0)
    zmax = max((v.z for v in verts), default=1.0)
    cx = sum(v.x for v in verts) / max(len(verts), 1)
    cy = sum(v.y for v in verts) / max(len(verts), 1)
    if uv_mode != "keep":
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                if uv_mode == "cyl":
                    loop[uv].uv = (
                        (math.atan2(co.y - cy, co.x - cx) / (2.0 * math.pi)) % 1.0,
                        (co.z - zmin) / max(zmax - zmin, 1e-4),
                    )
                elif uv_mode == "box":
                    loop[uv].uv = ((co.x + co.y) * 2.0 % 1.0, (co.z - zmin) / max(zmax - zmin, 1e-4))
                elif isinstance(uv_mode, tuple):
                    loop[uv].uv = uv_mode
                else:
                    loop[uv].uv = (co.x * 2.0, co.z * 2.0)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def tube_bm(
    points: list[Vector],
    radii: list[float],
    segments: int = 12,
    cap: bool = True,
    rx_scale: float = 1.0,
    ry_scale: float = 1.0,
    closed: bool = False,
) -> bmesh.types.BMesh:
    bm = bmesh.new()
    rings = []
    n = len(points)
    prev_a = None
    for i, p in enumerate(points):
        if closed:
            p0 = points[(i - 1) % n]
            p1 = points[(i + 1) % n]
        else:
            p0 = points[max(i - 1, 0)]
            p1 = points[min(i + 1, n - 1)]
        t = p1 - p0
        if t.length < 1e-7:
            t = Vector((0, 0, 1))
        else:
            t.normalize()
        if prev_a is None:
            up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
            a = t.cross(up).normalized()
        else:
            # Parallel transport to avoid twist artifacts!
            a = prev_a - t * prev_a.dot(t)
            if a.length < 1e-6:
                up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
                a = t.cross(up).normalized()
            else:
                a.normalize()
        b = t.cross(a).normalized()
        prev_a = a
        r = radii[i]
        ring = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            off = a * (math.cos(ang) * r * rx_scale) + b * (math.sin(ang) * r * ry_scale)
            ring.append(bm.verts.new(p + off))
        rings.append(ring)

    pairs = list(zip(rings, rings[1:] + [rings[0]])) if closed else list(zip(rings, rings[1:]))
    for r0, r1 in pairs:
        for s in range(segments):
            s2 = (s + 1) % segments
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    if cap and not closed and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm


def loft_ellipse_bm(
    levels: list[tuple[float, float, float, float, float]],
    segments: int = 24,
    cap_bottom: bool = True,
    cap_top: bool = True,
) -> bmesh.types.BMesh:
    """Loft list of (z, xc, yc, rx, ry) rings into a smooth closed manifold shell."""
    bm = bmesh.new()
    rings = []
    for z, xc, yc, rx, ry in levels:
        ring = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            ring.append(bm.verts.new(Vector((xc + rx * math.cos(ang), yc + ry * math.sin(ang), z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(segments):
            s2 = (s + 1) % segments
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    if cap_bottom:
        c_bot = bm.verts.new(Vector((levels[0][1], levels[0][2], levels[0][0])))
        for s in range(segments):
            bm.faces.new((rings[0][(s + 1) % segments], rings[0][s], c_bot))
    if cap_top:
        c_top = bm.verts.new(Vector((levels[-1][1], levels[-1][2], levels[-1][0])))
        for s in range(segments):
            bm.faces.new((rings[-1][s], rings[-1][(s + 1) % segments], c_top))
    return bm


def bevel_box_obj(
    name: str,
    center: Vector,
    size: tuple[float, float, float],
    mat: bpy.types.Material,
    bevel: float = 0.005,
    bevel_segs: int = 2,
    rot_mat: Matrix | None = None,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.42), segments=bevel_segs, affect="EDGES", clamp_overlap=True)
    if rot_mat is not None:
        bmesh.ops.rotate(bm, cent=Vector(), matrix=rot_mat, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm_to_object(bm, name, mat, uv_mode="box")


def make_uv_badge_plate(
    name: str,
    center: Vector,
    normal: Vector,
    up_hint: Vector,
    width: float,
    height: float,
    depth: float,
    uv_rect: tuple[float, float, float, float],
    atlas_mat: bpy.types.Material,
    rim_mat: bpy.types.Material,
    circular: bool = False,
    segs: int = 20,
    curve_r: float = 0.0,
) -> bpy.types.Object:
    """Create a crisp 3D beveled badge/patch whose front face maps strictly to `uv_rect=(u0,v0,u1,v1)`."""
    n = normal.normalized()
    right = up_hint.cross(n)
    if right.length < 1e-5:
        right = Vector((1, 0, 0))
    right.normalize()
    up = n.cross(right).normalized()

    def to_world(lx: float, ly: float, lz: float) -> Vector:
        # Optional cylindrical wrap around vertical up axis
        if curve_r > 1e-4:
            ang = lx / curve_r
            wx = curve_r * math.sin(ang)
            wz = lz - curve_r * (1.0 - math.cos(ang))
            return center + right * wx + up * ly + n * wz
        return center + right * lx + up * ly + n * lz

    u0, v0, u1, v1 = uv_rect
    parts = []

    if circular:
        rad_x, rad_y = width * 0.5, height * 0.5
        # Rim cylinder
        bm_r = bmesh.new()
        r_back, r_front = [], []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            r_back.append(bm_r.verts.new(to_world(ca * rad_x * 1.07, sa * rad_y * 1.07, -depth * 0.4)))
            r_front.append(bm_r.verts.new(to_world(ca * rad_x * 1.04, sa * rad_y * 1.04, depth * 0.85)))
        for s in range(segs):
            s2 = (s + 1) % segs
            bm_r.faces.new((r_back[s], r_back[s2], r_front[s2], r_front[s]))
        bm_r.faces.new(list(reversed(r_back)))
        bm_r.faces.new(r_front)
        parts.append(bm_to_object(bm_r, name + "_Rim", rim_mat))

        # Front disc with exact circular atlas UV
        bm_f = bmesh.new()
        uv_l = bm_f.loops.layers.uv.new()
        vc = bm_f.verts.new(to_world(0.0, 0.0, depth))
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append((a, bm_f.verts.new(to_world(math.cos(a) * rad_x, math.sin(a) * rad_y, depth))))
        uc, vc_uv = (u0 + u1) * 0.5, (v0 + v1) * 0.5
        ur, vr = (u1 - u0) * 0.46, (v1 - v0) * 0.46
        for s in range(segs):
            a0, v_a = ring[s]
            a1, v_b = ring[(s + 1) % segs]
            f = bm_f.faces.new((vc, v_a, v_b))
            # Right vector points screen-right when facing n toward viewer -> check orientation
            f.loops[0][uv_l].uv = (uc, vc_uv)
            f.loops[1][uv_l].uv = (uc - math.cos(a0) * ur, vc_uv + math.sin(a0) * vr)
            f.loops[2][uv_l].uv = (uc - math.cos(a1) * ur, vc_uv + math.sin(a1) * vr)
        parts.append(bm_to_object(bm_f, name + "_Face", atlas_mat, uv_mode="keep"))
    else:
        nx, ny = 6, 4
        hw, hh = width * 0.5, height * 0.5
        # Rounded gold/dark backing rim
        bm_r = bmesh.new()
        r_hw, r_hh = hw * 1.08, hh * 1.10
        back_grid, front_grid = [], []
        for iy in range(ny + 1):
            ty = iy / ny * 2.0 - 1.0
            br, fr = [], []
            for ix in range(nx + 1):
                tx = ix / nx * 2.0 - 1.0
                # Soft corner tuck
                cf = 1.0 - 0.06 * (tx * tx) * (ty * ty)
                br.append(bm_r.verts.new(to_world(tx * r_hw * cf, ty * r_hh * cf, -depth * 0.45)))
                fr.append(bm_r.verts.new(to_world(tx * r_hw * cf, ty * r_hh * cf, depth * 0.80)))
            back_grid.append(br)
            front_grid.append(fr)
        for iy in range(ny):
            for ix in range(nx):
                bm_r.faces.new((front_grid[iy][ix], front_grid[iy][ix+1], front_grid[iy+1][ix+1], front_grid[iy+1][ix]))
                bm_r.faces.new((back_grid[iy][ix], back_grid[iy+1][ix], back_grid[iy+1][ix+1], back_grid[iy][ix+1]))
        # Stitch sides
        for ix in range(nx):
            bm_r.faces.new((back_grid[0][ix], back_grid[0][ix+1], front_grid[0][ix+1], front_grid[0][ix]))
            bm_r.faces.new((front_grid[ny][ix], front_grid[ny][ix+1], back_grid[ny][ix+1], back_grid[ny][ix]))
        for iy in range(ny):
            bm_r.faces.new((front_grid[iy][0], back_grid[iy][0], back_grid[iy+1][0], front_grid[iy+1][0]))
            bm_r.faces.new((back_grid[iy][nx], front_grid[iy][nx], front_grid[iy+1][nx], back_grid[iy+1][nx]))
        parts.append(bm_to_object(bm_r, name + "_Rim", rim_mat))

        # Front artwork quad grid mapped strictly left-to-right when viewed from outside (+n)!
        # Note: right = up_hint.cross(n) points to viewer's RIGHT when looking along -n toward surface,
        # so tx=0 (left edge of image) maps to lx = -0.5*width and tx=1 maps to +0.5*width.
        bm_f = bmesh.new()
        uv_l = bm_f.loops.layers.uv.new()
        grid = []
        for iy in range(ny + 1):
            ty = iy / ny
            row = []
            for ix in range(nx + 1):
                tx = ix / nx
                lx = (tx - 0.5) * width
                ly = (ty - 0.5) * height
                row.append((tx, ty, bm_f.verts.new(to_world(lx, ly, depth))))
            grid.append(row)
        for iy in range(ny):
            for ix in range(nx):
                a = grid[iy][ix]
                b = grid[iy][ix + 1]
                c = grid[iy + 1][ix + 1]
                d = grid[iy + 1][ix]
                f = bm_f.faces.new((a[2], b[2], c[2], d[2]))
                for loop, (tx, ty, _) in zip(f.loops, (a, b, c, d)):
                    loop[uv_l].uv = (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * ty)
        parts.append(bm_to_object(bm_f, name + "_Face", atlas_mat, uv_mode="keep"))

    return join_objects(parts, name)


def join_objects(objs: list[bpy.types.Object], name: str) -> bpy.types.Object | None:
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def subdivide_mesh(obj: bpy.types.Object | None, levels: int = 1) -> None:
    if levels <= 0 or obj is None or len(obj.data.polygons) == 0:
        return
    for p in obj.data.polygons:
        p.use_smooth = True
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    mod.uv_smooth = "PRESERVE_BOUNDARIES"
    mod.boundary_smooth = "PRESERVE_CORNERS"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    if len(obj.modifiers) > 1:
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = True


def weight_by(obj: bpy.types.Object, arm: bpy.types.Object, weights_of) -> None:
    for i, v in enumerate(obj.data.vertices):
        wmap = weights_of(obj.matrix_world @ v.co, i)
        tot = sum(w for w in wmap.values() if w > 0.0)
        if tot <= 1e-6:
            continue
        for bone, w in wmap.items():
            if w <= 0.0:
                continue
            vg = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
            vg.add([i], w / tot, "REPLACE")
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv @ obj.matrix_world)
    obj.matrix_world = arm.matrix_world.copy()
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def kdtree_transfer_weights(src_objs: list[bpy.types.Object], dst_obj: bpy.types.Object, arm: bpy.types.Object, k: int = 5) -> None:
    entries = []
    for src in src_objs:
        if src is None:
            continue
        gnames = [g.name for g in src.vertex_groups]
        mw = src.matrix_world
        for v in src.data.vertices:
            w = {gnames[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
            if w:
                entries.append((mw @ v.co, w))
    kd = KDTree(len(entries))
    for i, (co, _) in enumerate(entries):
        kd.insert(co, i)
    kd.balance()

    def w_fn(world_co: Vector, _idx: int):
        hits = kd.find_n(world_co, k)
        acc: dict[str, float] = {}
        for _co, idx, dist in hits:
            wt = 1.0 / max(dist * dist, 1e-5)
            for b, bw in entries[idx][1].items():
                acc[b] = acc.get(b, 0.0) + bw * wt
        # Keep top 4 influences (standard glTF skinning limit!)
        if len(acc) > 4:
            top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
            acc = dict(top)
        return acc

    weight_by(dst_obj, arm, w_fn)


def bisect_and_trim_below_z(obj: bpy.types.Object, z_cut: float) -> None:
    """Cleanly slice leg mesh at exact world z_cut and drop below so shins seat deep inside DOM boots."""
    mw = obj.matrix_world
    inv = mw.inverted()
    plane_co = inv @ Vector((0.0, 0.0, z_cut))
    plane_no = (inv.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    bmesh.ops.bisect_plane(
        bm,
        geom=geom,
        plane_co=plane_co,
        plane_no=plane_no,
        clear_inner=True,
        clear_outer=False,
        dist=1e-4,
    )
    bm.to_mesh(obj.data)
    bm.free()


def build_skinned_outline_shell(
    src_obj: bpy.types.Object,
    outline_name: str,
    thickness_world: float,
    outline_mat: bpy.types.Material,
    decimate_ratio: float = 1.0,
) -> bpy.types.Object:
    """Create a subtle inverted-hull manga ink shell preserving exact bone weights & armature."""
    out_obj = src_obj.copy()
    out_obj.name = outline_name
    out_obj.data = src_obj.data.copy()
    out_obj.data.name = outline_name + "_Mesh"
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    if decimate_ratio < 0.99 and len(out_obj.data.polygons) > 300:
        dmod = out_obj.modifiers.new("Decimate", "DECIMATE")
        dmod.ratio = decimate_ratio
        bpy.context.view_layer.objects.active = out_obj
        bpy.ops.object.select_all(action="DESELECT")
        out_obj.select_set(True)
        bpy.ops.object.modifier_move_to_index(modifier=dmod.name, index=0)
        bpy.ops.object.modifier_apply(modifier=dmod.name)

    mw = out_obj.matrix_world
    inv3 = mw.to_3x3().inverted()
    mw3_nt = mw.to_3x3().inverted().transposed()

    bm = bmesh.new()
    bm.from_mesh(out_obj.data)
    bm.normal_update()
    # Smooth welded displacement for split seams (average normals by rounded position)
    n_acc: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        key = (round(v.co.x * 2000), round(v.co.y * 2000), round(v.co.z * 2000))
        wn = (mw3_nt @ v.normal)
        if wn.length > 1e-6:
            wn.normalize()
            n_acc[key] = n_acc.get(key, Vector((0, 0, 0))) + wn
    for v in bm.verts:
        key = (round(v.co.x * 2000), round(v.co.y * 2000), round(v.co.z * 2000))
        wn = n_acc.get(key, Vector((0, 0, 0)))
        if wn.length > 1e-6:
            wn.normalize()
            v.co = v.co + (inv3 @ (wn * thickness_world))

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(out_obj.data)
    bm.free()

    for poly in out_obj.data.polygons:
        poly.use_smooth = True
    out_obj.data.materials.clear()
    out_obj.data.materials.append(outline_mat)
    return out_obj


# ---------------------------------------------------------------- import reusable hair & straw hat

def import_named_or_first_mesh(filepath: str, target_name: str | None, out_name: str) -> bpy.types.Object:
    before_objs = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    before_acts = set(bpy.data.actions)

    bpy.ops.import_scene.gltf(filepath=filepath)
    imported = [o for o in bpy.data.objects if o not in before_objs and o.type == "MESH"]
    if not imported:
        raise RuntimeError(f"No mesh found in {filepath}")
    obj = None
    if target_name:
        obj = next((o for o in imported if target_name in o.name), None)
    if obj is None:
        obj = imported[0]

    for o in list(bpy.data.objects):
        if o not in before_objs and o != obj:
            bpy.data.objects.remove(o, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_acts:
            bpy.data.actions.remove(act)

    mw = obj.matrix_world.copy()
    obj.parent = None
    for mod in list(obj.modifiers):
        obj.modifiers.remove(mod)
    obj.vertex_groups.clear()
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(mw)
    obj.name = out_name
    for p in obj.data.polygons:
        p.use_smooth = True

    obj.data.materials.clear()
    for m in list(bpy.data.materials):
        if m not in before_mats:
            bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if im not in before_imgs:
            bpy.data.images.remove(im)
    return obj


# ---------------------------------------------------------------- base sculpting adjustments

def stabilize_shirt_flap_weights(obj: bpy.types.Object, body: BodyInfo) -> None:
    """Re-assign dangling open-cardigan flap bone weights (`b_shirts_*`, `l_shirts_*`, `r_shirts_*`,
    `*_coat_*`, `waist_*`) cleanly onto core spine bones so the tailored zippered SSG jumpsuit never
    flares into jagged flapping triangles during idle/run/attack/skill! Keeps all 116 armature bones intact.
    """
    flap_prefixes = ("b_shirts_", "l_shirts_", "r_shirts_", "c_coat_", "l_coat_", "r_coat_", "coat_root", "waist_")
    gnames = [g.name for g in obj.vertex_groups]
    flap_indices = {i for i, n in enumerate(gnames) if n.startswith(flap_prefixes)}
    if not flap_indices:
        return
    vg_pelvis = obj.vertex_groups.get(body.names["Body_Pelvis"]) or obj.vertex_groups.new(name=body.names["Body_Pelvis"])
    vg_belly = obj.vertex_groups.get(body.names["Body_Belly"]) or obj.vertex_groups.new(name=body.names["Body_Belly"])
    vg_chest = obj.vertex_groups.get(body.names["Body_Chest"]) or obj.vertex_groups.new(name=body.names["Body_Chest"])
    mw = obj.matrix_world
    for v in obj.data.vertices:
        flap_w = sum(g.weight for g in v.groups if g.group in flap_indices)
        if flap_w <= 1e-5:
            continue
        for gi in list(flap_indices):
            try:
                obj.vertex_groups[gi].remove([v.index])
            except RuntimeError:
                pass
        wz = (mw @ v.co).z
        # Smooth anatomical spine blend by height (pelvis 1.42 -> belly 1.56 -> chest 1.78)
        if wz <= 1.54:
            t = clamp01((wz - 1.42) / 0.12)
            vg_pelvis.add([v.index], flap_w * (1.0 - t), "ADD")
            vg_belly.add([v.index], flap_w * t, "ADD")
        else:
            t = clamp01((wz - 1.54) / 0.24)
            vg_belly.add([v.index], flap_w * (1.0 - t), "ADD")
            vg_chest.add([v.index], flap_w * t, "ADD")


def tailor_base_jacket_and_shorts(by_name: dict[str, bpy.types.Object], body: BodyInfo) -> None:
    """Transform base cardigan ruffles & furry denim cuffs into sleek futuristic SSG jumpsuit."""
    cx = body.cx

    # 1) Flatten & sleeken shorts bottom fur cuffs (Object_6, z < 1.03)
    o6 = by_name["Object_6"]
    mw6, inv6 = o6.matrix_world, o6.matrix_world.inverted()
    bm6 = bmesh.new()
    bm6.from_mesh(o6.data)
    cuff_verts = []
    for v in bm6.verts:
        wp = mw6 @ v.co
        if wp.z < 1.03:
            cuff_verts.append(v)
            ax = body.l_thigh.x if wp.x > cx else body.r_thigh.x
            ay = 0.068
            dx, dy = wp.x - ax, wp.y - ay
            rad = math.hypot(dx, dy)
            if rad > 1e-4:
                target_r = min(rad, 0.112)
                sc = (rad * 0.18 + target_r * 0.82) / rad
                wp.x = ax + dx * sc
                wp.y = ay + dy * sc
            v.co = inv6 @ wp
        elif 1.37 <= wp.z <= 1.52:
            # Gently slim waist sash bulge so yellow utility belt wraps flush with zero poke-through
            ay = body.pelvis.y + 0.012
            dx, dy = wp.x - cx, wp.y - ay
            er = math.hypot(dx / 0.202, dy / 0.146)
            if er > 1.0:
                wp.x = cx + dx / er
                wp.y = ay + dy / er
                v.co = inv6 @ wp
    if cuff_verts:
        bmesh.ops.smooth_vert(bm6, verts=cuff_verts, factor=0.65, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm6.to_mesh(o6.data)
    bm6.free()

    # 2) Gently extend bare forearm top edge inward toward shoulder by 0.032m so clean elbow short-sleeve cuff
    #    always overlaps solid bare skin with zero hollow gap even at extreme elbow bends!
    for arm_nm, sgn in (("Object_13", 1.0), ("Object_22", -1.0)):
        ao = by_name[arm_nm]
        amw, ainv = ao.matrix_world, ao.matrix_world.inverted()
        min_dx = min(abs((amw @ v.co).x - cx) for v in ao.data.vertices)
        for v in ao.data.vertices:
            wp = amw @ v.co
            if abs(wp.x - cx) <= min_dx + 0.03:
                wp.x -= sgn * 0.032
                v.co = ainv @ wp

    # 3) Tailor Object_31 & Object_32:
    #    - Stabilize dangling open-cardigan flap bones onto core spine bones (eliminates hip wing flares!)
    #    - Guard sleeve branch strictly with `wp.z > 1.82` so hip-hem vertices NEVER get pulled toward arm axis!
    #    - Tuck Object_32 inner lining slightly inward so it never pokes through back 'SSG' stencil!
    for nm in ("Object_31", "Object_32"):
        o = by_name[nm]
        stabilize_shirt_flap_weights(o, body)
        mw, inv = o.matrix_world, o.matrix_world.inverted()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        torso_hem_v = []
        for v in bm.verts:
            wp = mw @ v.co
            dx_c = abs(wp.x - cx)
            if dx_c >= 0.28 and wp.z > 1.82:
                # Crisp athletic short sleeves terminating cleanly right inside gold cuff (max_dx = 0.578)
                sgn = 1.0 if wp.x > cx else -1.0
                max_dx = 0.578
                if dx_c > max_dx:
                    wp.x = cx + sgn * max_dx
                    dx_c = max_dx
                t_arm = clamp01((dx_c - 0.26) / 0.318)
                axis_y, axis_z = 0.085, 2.022
                oy, oz = wp.y - axis_y, wp.z - axis_z
                rad = math.hypot(oy, oz)
                target_r = 0.095 - 0.020 * t_arm + 0.007 * math.sin(math.pi * t_arm)
                if nm == "Object_32":
                    target_r -= 0.009
                if rad > 1e-4:
                    blend = 0.65 + 0.32 * t_arm
                    nr = rad * (1.0 - blend) + target_r * blend
                    wp.y = axis_y + oy * (nr / rad)
                    wp.z = axis_z + oz * (nr / rad)
                v.co = inv @ wp
            else:
                # Torso vertices (all z <= 1.82 OR dx_c < 0.28)
                # Tuck open front cardigan lapel edges slightly inward behind sculpted zippered front panel
                if wp.y < -0.020 and dx_c < 0.175 and 1.42 <= wp.z <= 2.02:
                    wp.y += 0.022 * (1.0 - clamp01(dx_c / 0.175))
                if nm == "Object_32" and wp.z < 2.04:
                    # Pull inner shirt lining subtly toward torso spine so it never z-fights outer back/sides
                    wp.x = cx + (wp.x - cx) * 0.92
                    wp.y = 0.048 + (wp.y - 0.048) * 0.88
                if wp.z < 1.66:
                    if wp.z < 1.465:
                        wp.z = 1.456 + max(0.0, wp.z - 1.32) * 0.05
                    t_low = clamp01((1.66 - wp.z) / 0.205)
                    ay = body.pelvis.y + 0.012
                    rx_lim = 0.202 - 0.016 * t_low
                    ry_lim = 0.154 - 0.014 * t_low
                    dx, dy = wp.x - cx, wp.y - ay
                    er = math.hypot(dx / rx_lim, dy / ry_lim)
                    if er > 1.0:
                        wp.x = cx + dx / er
                        wp.y = ay + dy / er
                    torso_hem_v.append(v)
                v.co = inv @ wp
        if torso_hem_v:
            bmesh.ops.smooth_vert(bm, verts=torso_hem_v, factor=0.55, use_axis_x=True, use_axis_y=True, use_axis_z=False)
        bm.to_mesh(o.data)
        bm.free()

    # 4) Bisect bare legs cleanly at z = 0.34 so shins seat deep inside DOM boots (zero gap during kicks!)
    for leg_nm in ("Object_20", "Object_29"):
        bisect_and_trim_below_z(by_name[leg_nm], 0.34)
        lo = by_name[leg_nm]
        lmw, linv = lo.matrix_world, lo.matrix_world.inverted()
        lx = body.l_knee.x if leg_nm == "Object_20" else body.r_knee.x
        for v in lo.data.vertices:
            wp = lmw @ v.co
            if wp.z < 0.43:
                t = clamp01((0.43 - wp.z) / 0.09)
                wp.x = lx + (wp.x - lx) * (1.0 - 0.18 * t)
                wp.y = 0.072 + (wp.y - 0.072) * (1.0 - 0.18 * t)
                v.co = linv @ wp


# ---------------------------------------------------------------- build sculpted Egghead SSG pieces

def sample_front_torso_surface(o6, o31, x: float, z: float, lift: float = 0.022) -> Vector:
    """Raycast from front (-Y) onto torso chest (Object_6 / Object_31) for flush sculpted surface."""
    best_y = None
    for obj in (o6, o31):
        if obj is None:
            continue
        inv = obj.matrix_world.inverted()
        orig = inv @ Vector((x, -0.55, z))
        dire = (inv.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
        hit, loc, _n, _fi = obj.ray_cast(orig, dire)
        if hit:
            wy = (obj.matrix_world @ loc).y
            if -0.18 < wy < 0.12:
                if best_y is None or wy < best_y:
                    best_y = wy
    if best_y is None:
        # Smooth analytical fallback for Luffy's athletic chest curve
        t_z = clamp01((z - 1.44) / 0.62)
        dx = x - 0.0435
        best_y = -0.098 + 0.018 * (t_z ** 2) + 0.82 * (dx * dx)
    return Vector((x, best_y - lift, z))


def build_front_zippered_panel_and_trim(arm, by_name, body: BodyInfo, mats: dict):
    """Build sleek tailored zippered front jumpsuit panel, high standing collar, yellow/gold piping, cuffs & badges."""
    cx = body.cx
    o6 = by_name["Object_6"]
    o31 = by_name["Object_31"]

    # --- A. Tailored Front Jumpsuit Torso Panel (smooth athletic fit covering open cardigan gap) ---
    nx, nz = 18, 16
    z_bot, z_top = 1.445, 2.075
    bm_fp = bmesh.new()
    uv_fp = bm_fp.loops.layers.uv.new()
    grid_pts: list[list[Vector]] = []
    for iz in range(nz + 1):
        tz = iz / float(nz)
        z_base = z_bot + (z_top - z_bot) * tz
        # Width wraps cleanly over front torso edges into Object_31 side seams
        half_w = 0.188 - 0.026 * math.sin(math.pi * clamp01(tz * 1.12)) + 0.024 * (tz ** 2)
        if tz > 0.78:
            half_w = half_w - 0.042 * ((tz - 0.78) / 0.22)
        row_p = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            sx = tx * 2.0 - 1.0  # -1 (R) .. +1 (L)
            x = cx + sx * half_w
            # Sharp stylish athletic V-neck notch right at the top center throat so neck & cord show cleanly!
            z = z_base
            if tz > 0.78:
                t_top = (tz - 0.78) / 0.22
                v_dip = 0.095 * max(0.0, 1.0 - abs(sx) / 0.62) ** 1.25
                z -= v_dip * t_top
            # Smooth analytical front torso curve calibrated directly above Object_6 & Object_31
            # so there are zero raycast bumps or pinching!
            chest_curve = (
                -0.118
                - 0.010 * math.sin(math.pi * clamp01((z - 1.55) / 0.45))
                + 0.024 * clamp01((z - 1.92) / 0.16) ** 1.4
                - 0.008 * clamp01((1.56 - z) / 0.12)
            )
            wrap_y = (0.092 + 0.020 * clamp01((z - 1.75) / 0.30)) * (sx * sx)
            # Push slightly proud of actual Object_6 skin if any skin vertex is forward
            ray_p = sample_front_torso_surface(o6, None, x, z, lift=0.020)
            y = min(chest_curve + wrap_y, ray_p.y)
            # Tuck outer lateral edges slightly inside Object_31 side shell for seamless join
            if abs(sx) > 0.78:
                edge_t = (abs(sx) - 0.78) / 0.22
                y += 0.024 * (edge_t ** 1.5)
            row_p.append(Vector((x, y, z)))
        grid_pts.append(row_p)

    # Light Laplacian smoothing on interior Y to guarantee glassy anime surface
    for _ in range(3):
        new_g = [[p.copy() for p in r] for r in grid_pts]
        for iz in range(1, nz):
            for ix in range(1, nx):
                avg_y = 0.25 * (
                    grid_pts[iz - 1][ix].y + grid_pts[iz + 1][ix].y
                    + grid_pts[iz][ix - 1].y + grid_pts[iz][ix + 1].y
                )
                new_g[iz][ix].y = grid_pts[iz][ix].y * 0.4 + avg_y * 0.6
        grid_pts = new_g

    vgrid = [[bm_fp.verts.new(p) for p in r] for r in grid_pts]
    for iz in range(nz):
        for ix in range(nx):
            f = bm_fp.faces.new((vgrid[iz][ix], vgrid[iz][ix + 1], vgrid[iz + 1][ix + 1], vgrid[iz + 1][ix]))
            for loop, (uix, uiz) in zip(f.loops, ((ix, iz), (ix + 1, iz), (ix + 1, iz + 1), (ix, iz + 1))):
                loop[uv_fp].uv = (uix / float(nx), uiz / float(nz))
    front_panel = bm_to_object(bm_fp, "Egghead_Jacket_Front", mats["front_fabric"], uv_mode="keep")
    # Solidify subtly inward so top V-neck edge has real garment thickness
    sol = front_panel.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.011
    sol.offset = -1.0
    bpy.context.view_layer.objects.active = front_panel
    bpy.ops.object.select_all(action="DESELECT")
    front_panel.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sol.name)
    kdtree_transfer_weights([o6], front_panel, arm, k=6)

    # Helper to query exact front panel surface point at (sx in -1..1, tz in 0..1)
    def fp_pt(sx: float, tz: float, lift: float = 0.008) -> Vector:
        fx = clamp01((sx + 1.0) * 0.5) * nx
        fz = clamp01(tz) * nz
        ix0, iz0 = min(int(fx), nx - 1), min(int(fz), nz - 1)
        ax, az = fx - ix0, fz - iz0
        p00, p10 = grid_pts[iz0][ix0], grid_pts[iz0][ix0 + 1]
        p01, p11 = grid_pts[iz0 + 1][ix0], grid_pts[iz0 + 1][ix0 + 1]
        p = (p00 * (1 - ax) + p10 * ax) * (1 - az) + (p01 * (1 - ax) + p11 * ax) * az
        return p + Vector((0.0, -lift, 0.0))

    # --- B. Center Front Zipper Placket + Twin Yellow/Gold Piping + Zipper Puller ---
    trim_parts = []
    n_zip = 16
    zip_pts = [fp_pt(0.0, i / (n_zip - 1), lift=0.005) for i in range(n_zip)]
    # Dark obsidian zipper placket backing strip
    trim_parts.append(bm_to_object(
        tube_bm(zip_pts, [0.015] * n_zip, segments=8, cap=True, rx_scale=1.15, ry_scale=0.35),
        "Zipper_Track", mats["ink"],
    ))
    # Metallic silver zipper teeth center line + discrete tooth pips
    trim_parts.append(bm_to_object(
        tube_bm([p + Vector((0, -0.004, 0)) for p in zip_pts], [0.0052] * n_zip, segments=8, cap=True, rx_scale=1.1, ry_scale=0.45),
        "Zipper_Teeth_Spine", mats["silver"],
    ))
    for i in range(1, n_zip - 1):
        tp = zip_pts[i] + Vector((0, -0.0055, 0))
        trim_parts.append(bevel_box_obj(f"Zip_Tooth_{i}", tp, (0.011, 0.004, 0.005), mats["silver"], bevel=0.001, bevel_segs=1))

    # Crisp twin YELLOW/GOLD vertical piping rails flanking the front zipper placket!
    for sgn in (-1, 1):
        rail_pts = [fp_pt(sgn * 0.145, i / (n_zip - 1), lift=0.007) for i in range(n_zip)]
        trim_parts.append(bm_to_object(
            tube_bm(rail_pts, [0.0085] * n_zip, segments=10, cap=True),
            f"Zipper_GoldRail_{sgn}", mats["gold"],
        ))
        # Yellow V-neck collar edge piping curving from top of zipper up into standing collar
        vn_pts = [fp_pt(sgn * (0.145 + 0.49 * (i / 6.0)), 0.995, lift=0.008) for i in range(7)]
        trim_parts.append(bm_to_object(
            tube_bm(vn_pts, [0.0092] * 7, segments=10, cap=True),
            f"VNeck_GoldTrim_{sgn}", mats["gold"],
        ))
        # Clean outer-rib athletic yellow/gold seam piping (widely framing chest badges!)
        chev_pts = [
            fp_pt(sgn * 0.86, 0.88, lift=0.006),
            fp_pt(sgn * 0.80, 0.64, lift=0.006),
            fp_pt(sgn * 0.72, 0.42, lift=0.006),
            fp_pt(sgn * 0.66, 0.22, lift=0.006),
            fp_pt(sgn * 0.62, 0.06, lift=0.006),
        ]
        chev_sm = catmull_rom(chev_pts, 3)
        trim_parts.append(bm_to_object(
            tube_bm(chev_sm, [0.0066] * len(chev_sm), segments=8, cap=True),
            f"Chevron_GoldPipe_{sgn}", mats["gold"],
        ))
        # Angled futuristic front hip pocket welts (dark slit + crisp yellow/gold lip)
        pk_a = fp_pt(sgn * 0.44, 0.12, lift=0.008)
        pk_b = fp_pt(sgn * 0.78, 0.26, lift=0.007)
        pk_mid = (pk_a + pk_b) * 0.5 + Vector((0, -0.005, 0))
        pk_pts = bezier_pts(pk_a, pk_mid, pk_b, 6)
        trim_parts.append(bm_to_object(tube_bm(pk_pts, [0.0080] * 6, segments=8, cap=True), f"Pocket_Gold_{sgn}", mats["gold"]))
        trim_parts.append(bm_to_object(
            tube_bm([p + Vector((0, 0.003, 0.007)) for p in pk_pts], [0.0052] * 6, segments=6, cap=True),
            f"Pocket_Slit_{sgn}", mats["ink"],
        ))

    # Sculpted futuristic zipper slider & glowing cyan-core gold ring puller at top of zipper
    z_top_p = zip_pts[-1] + Vector((0.0, -0.010, -0.006))
    trim_parts.append(bevel_box_obj("Zip_Slider", z_top_p, (0.024, 0.014, 0.026), mats["silver"], bevel=0.003))
    trim_parts.append(bevel_box_obj("Zip_PullTab", z_top_p + Vector((0, -0.004, -0.028)), (0.020, 0.008, 0.034), mats["gold"], bevel=0.0025))
    trim_parts.append(bevel_box_obj("Zip_PullGlow", z_top_p + Vector((0, -0.008, -0.028)), (0.009, 0.004, 0.016), mats["cyan_glow"], bevel=0.001, bevel_segs=1))

    # Lower jacket hem yellow/gold wrap piping right above the yellow utility belt (z ~ 1.505)
    hem_pts = []
    for ia in range(32):
        ang = 2.0 * math.pi * ia / 32.0
        # Match tailored waist oval snugly
        hx = cx + 0.214 * math.cos(ang)
        hy = body.pelvis.y + 0.008 + 0.162 * math.sin(ang)
        hz = 1.504 + 0.006 * math.cos(ang * 2.0)
        hem_pts.append(Vector((hx, hy, hz)))
    trim_parts.append(bm_to_object(tube_bm(hem_pts, [0.0095] * 32, segments=8, closed=True), "Jacket_Hem_GoldPipe", mats["gold"]))

    # Shoulder yellow/gold piping + futuristic dark/gold shoulder epaulette straps
    for sgn in (-1, 1):
        sh_pts = [
            Vector((cx + sgn * 0.105, 0.015, 2.092)),
            Vector((cx + sgn * 0.175, 0.052, 2.118)),
            Vector((cx + sgn * 0.245, 0.075, 2.108)),
            Vector((cx + sgn * 0.295, 0.085, 2.082)),
        ]
        sh_sm = catmull_rom(sh_pts, 3)
        trim_parts.append(bm_to_object(
            tube_bm(sh_sm, [0.016] * len(sh_sm), segments=10, cap=True, rx_scale=1.6, ry_scale=0.55),
            f"Shoulder_PadStrap_{sgn}", mats["ink"],
        ))
        trim_parts.append(bm_to_object(
            tube_bm([p + Vector((0, 0, 0.007)) for p in sh_sm], [0.0085] * len(sh_sm), segments=8, cap=True),
            f"Shoulder_GoldPipe_{sgn}", mats["gold"],
        ))
        # Armhole yellow/gold piping ring framing shoulder seam
        ah_pts = []
        for ia in range(20):
            a = 2.0 * math.pi * ia / 20.0
            ax = cx + sgn * (0.248 + 0.016 * math.cos(a))
            ay = 0.074 + 0.098 * math.cos(a)
            az = 2.012 + 0.096 * math.sin(a)
            ah_pts.append(Vector((ax, ay, az)))
        trim_parts.append(bm_to_object(tube_bm(ah_pts, [0.0072] * 20, segments=8, closed=True), f"Armhole_GoldRing_{sgn}", mats["gold"]))

    trim_obj = join_objects(trim_parts, "Egghead_Jacket_Trim")
    kdtree_transfer_weights([o6, o31], trim_obj, arm, k=5)

    # --- C. Sculpted High Futuristic Standing Egghead Collar ---
    # Wraps cleanly around neck/upper shoulders from front-right V-neck around back to front-left V-neck
    col_parts = []
    n_ang = 24
    ang_min, ang_max = math.radians(-146), math.radians(146)  # 0 = back (+Y), open cleanly at front (-Y)
    nz_c = 4
    bm_col_out = bmesh.new()
    bm_col_in = bmesh.new()
    out_rings, in_rings = [], []
    top_rim_pts = []
    for iz in range(nz_c + 1):
        tz = iz / float(nz_c)
        o_r, i_r = [], []
        for ia in range(n_ang + 1):
            ta = ia / float(n_ang)
            ang = ang_min + (ang_max - ang_min) * ta
            # ang=0 is back (+Y); |ang| near 146 is front-side lapels (-Y)
            back_w = math.cos(ang) * 0.5 + 0.5
            flare = 0.022 * (tz ** 1.2) + 0.012 * tz * back_w
            rx = 0.118 + flare + 0.014 * abs(math.sin(ang))
            ry = 0.106 + flare
            # Height rises dramatically at sides & back into unmistakable Egghead anime high future collar!
            h_col = 0.128 + 0.044 * back_w - 0.025 * (1.0 - back_w)
            z0 = 2.038 + 0.018 * back_w
            z = z0 + h_col * tz
            thick = 0.022 - 0.005 * tz
            yc_col = body.neck.y - 0.002 + 0.014 * back_w
            xo = cx + (rx + thick) * math.sin(ang)
            yo = yc_col + (ry + thick) * math.cos(ang)
            xi = cx + rx * math.sin(ang)
            yi = yc_col + ry * math.cos(ang)
            o_r.append(bm_col_out.verts.new(Vector((xo, yo, z))))
            i_r.append(bm_col_in.verts.new(Vector((xi, yi, z))))
            if iz == nz_c:
                top_rim_pts.append(Vector(((xo + xi) * 0.5, (yo + yi) * 0.5, z + 0.002)))
        out_rings.append(o_r)
        in_rings.append(i_r)
    for iz in range(nz_c):
        for ia in range(n_ang):
            bm_col_out.faces.new((out_rings[iz][ia], out_rings[iz][ia + 1], out_rings[iz + 1][ia + 1], out_rings[iz + 1][ia]))
            bm_col_in.faces.new((in_rings[iz][ia], in_rings[iz + 1][ia], in_rings[iz + 1][ia + 1], in_rings[iz][ia + 1]))
    col_out_obj = bm_to_object(bm_col_out, "Collar_Outer_Red", mats["jacket_red"])
    col_in_obj = bm_to_object(bm_col_in, "Collar_Inner_Dark", mats["ink"])
    col_parts.extend([col_out_obj, col_in_obj])

    # Close front side edges + top rim with thick sculpted YELLOW/GOLD futuristic trim piping!
    col_parts.append(bm_to_object(tube_bm(top_rim_pts, [0.0135] * len(top_rim_pts), segments=10, cap=True), "Collar_Top_GoldTrim", mats["gold"]))
    # Front-side vertical gold lapel edge pipes closing the collar ends
    for end_idx in (0, n_ang):
        ep = []
        ang = ang_min if end_idx == 0 else ang_max
        back_w = math.cos(ang) * 0.5 + 0.5
        yc_col = body.neck.y - 0.002 + 0.014 * back_w
        for iz in range(nz_c + 1):
            tz = iz / float(nz_c)
            flare = 0.022 * (tz ** 1.2) + 0.012 * tz * back_w
            rx = 0.118 + flare + 0.014 * abs(math.sin(ang)) + 0.010
            ry = 0.106 + flare + 0.010
            h_col = 0.128 + 0.044 * back_w - 0.025 * (1.0 - back_w)
            z = 2.038 + 0.018 * back_w + h_col * tz
            ep.append(Vector((cx + rx * math.sin(ang), yc_col + ry * math.cos(ang), z)))
        col_parts.append(bm_to_object(tube_bm(ep, [0.013] * len(ep), segments=10, cap=True), f"Collar_Edge_Gold_{end_idx}", mats["gold"]))

    # Crisp glowing cyan micro-bars flanking the outer front sides of the high collar!
    for sgn in (-1, 1):
        ang = sgn * math.radians(118)
        bar_pts = []
        for k in range(5):
            a = ang + sgn * math.radians(k * 5.0)
            bar_pts.append(Vector((cx + 0.156 * math.sin(a), body.neck.y + 0.004 + 0.142 * math.cos(a), 2.138)))
        col_parts.append(bm_to_object(tube_bm(bar_pts, [0.0055] * 5, segments=6, cap=True), f"Collar_CyanLED_{sgn}", mats["cyan_glow"]))

    # Bottom collar shoulder base ring
    base_pts = [
        Vector((cx + 0.142 * math.sin(ang_min + (ang_max - ang_min) * (ia / n_ang)),
                body.neck.y + 0.004 + 0.128 * math.cos(ang_min + (ang_max - ang_min) * (ia / n_ang)),
                2.046 + 0.016 * (math.cos(ang_min + (ang_max - ang_min) * (ia / n_ang)) * 0.5 + 0.5)))
        for ia in range(n_ang + 1)
    ]
    col_parts.append(bm_to_object(tube_bm(base_pts, [0.015] * len(base_pts), segments=10, cap=True), "Collar_Base_Red", mats["jacket_red"]))

    collar_obj = join_objects(col_parts, "Egghead_High_Collar")
    weight_by(collar_obj, arm, lambda co, _i: {
        body.names["Body_Chest"]: 0.86,
        body.names["Head_Neck"]: 0.14,
    })

    # --- D. Structured Short-Sleeve Cuffs + Upper-Arm Gold Accent Bands ---
    cuff_objs = []
    for sgn, arm_nm, ub_key, fb_key, side_lbl in (
        (1, "Object_13", "LArm_Upper", "LArm_Fore", "L"),
        (-1, "Object_22", "RArm_Upper", "RArm_Fore", "R"),
    ):
        cp = []
        axis_y, axis_z = 0.085, 2.022
        x_cuff = cx + sgn * 0.578  # sleek athletic short sleeve capping Object_31 sleeve cleanly right at elbow!
        # Outer red band smoothing sleeve termination
        r_pts = [Vector((x_cuff - sgn * 0.048, axis_y, axis_z)), Vector((x_cuff + sgn * 0.006, axis_y, axis_z))]
        cp.append(bm_to_object(tube_bm(r_pts, [0.083, 0.080], segments=20, cap=False), f"Sleeve_Band_{side_lbl}", mats["jacket_red"]))
        # Bold yellow/gold cuff trim ring
        g_ring = [
            Vector((x_cuff + sgn * 0.008, axis_y + 0.078 * math.cos(2 * math.pi * s / 20), axis_z + 0.078 * math.sin(2 * math.pi * s / 20)))
            for s in range(20)
        ]
        cp.append(bm_to_object(tube_bm(g_ring, [0.0128] * 20, segments=10, closed=True), f"Sleeve_GoldCuff_{side_lbl}", mats["gold"]))
        # Subtle recessed inner dark sleeve rim (kept cleanly INSIDE red sleeve so zero poke-out on bent elbows!)
        d_pts = [Vector((x_cuff - sgn * 0.002, axis_y, axis_z)), Vector((x_cuff - sgn * 0.022, axis_y, axis_z))]
        cp.append(bm_to_object(tube_bm(d_pts, [0.068, 0.056], segments=18, cap=False), f"Sleeve_Inner_{side_lbl}", mats["ink"]))
        # Sleek upper-bicep yellow accent band
        x_bi = cx + sgn * 0.405
        bi_ring = [
            Vector((x_bi, axis_y + 0.092 * math.cos(2 * math.pi * s / 20), axis_z + 0.092 * math.sin(2 * math.pi * s / 20)))
            for s in range(20)
        ]
        cp.append(bm_to_object(tube_bm(bi_ring, [0.0065] * 20, segments=8, closed=True), f"Bicep_GoldStripe_{side_lbl}", mats["gold"]))

        # Crisp curved 'SSG' (L) / '01' (R) tactical arm patch on outer upper bicep!
        patch_uv = (0.02, 0.05, 0.48, 0.45) if sgn > 0 else (0.52, 0.05, 0.98, 0.45)
        patch_c = Vector((cx + sgn * 0.468, axis_y - 0.073, axis_z + 0.048))
        patch_n = Vector((0.0, -0.82, 0.57)).normalized()
        cp.append(make_uv_badge_plate(
            f"Sleeve_Badge_{side_lbl}",
            center=patch_c,
            normal=patch_n,
            up_hint=Vector((-sgn, 0.0, 0.0)),
            width=0.078,
            height=0.056,
            depth=0.006,
            uv_rect=patch_uv,
            atlas_mat=mats["badge_atlas"],
            rim_mat=mats["gold"],
            circular=False,
            curve_r=0.095,
        ))
        c_obj = join_objects(cp, f"Egghead_Sleeve_Cuff_{side_lbl}")
        # Snap Object_31 & Object_32 sleeve tip bone weights smoothly to Upper arm so no red tip pokes past cuff on deep bend
        ub_name, fb_name = body.names[ub_key], body.names[fb_key]
        for so in (o31, by_name["Object_32"]):
            so_mw = so.matrix_world
            vg_u = so.vertex_groups.get(ub_name)
            vg_f = so.vertex_groups.get(fb_name)
            if vg_u and vg_f:
                for vv in so.data.vertices:
                    wp_v = so_mw @ vv.co
                    if (wp_v.x - cx) * sgn > 0.48 and wp_v.z > 1.82:
                        t_tip = clamp01((abs(wp_v.x - cx) - 0.52) / 0.07)
                        for gg in list(vv.groups):
                            if gg.group not in (vg_u.index, vg_f.index):
                                so.vertex_groups[gg.group].remove([vv.index])
                        vg_u.add([vv.index], 1.0 - 0.14 * t_tip, "REPLACE")
                        vg_f.add([vv.index], 0.14 * t_tip, "REPLACE")
        weight_by(c_obj, arm, lambda co, _i, u=ub_name, f=fb_name: {
            u: 1.0 - 0.14 * clamp01((abs(co.x - cx) - 0.52) / 0.07),
            f: 0.14 * clamp01((abs(co.x - cx) - 0.52) / 0.07),
        })
        cuff_objs.append(c_obj)

    # --- E. Bold Crisp 3D Chest Badges ('SSG' left chest + Vegapunk Emblem right chest) ---
    # Left chest (+X side): high-contrast rectangular shield 'SSG' badge (proud enough that all 3 letters show cleanly!)
    lc_pos = fp_pt(0.47, 0.70, lift=0.015)
    lc_norm = Vector((0.12, -0.99, 0.05)).normalized()
    ssg_badge = make_uv_badge_plate(
        "Chest_SSG_Badge",
        center=lc_pos,
        normal=lc_norm,
        up_hint=Vector((0.0, 0.0, 1.0)),
        width=0.106,
        height=0.066,
        depth=0.009,
        uv_rect=(0.018, 0.582, 0.482, 0.918),
        atlas_mat=mats["badge_atlas"],
        rim_mat=mats["gold"],
        circular=False,
        curve_r=0.38,
    )
    # Right chest (-X side): circular Vegapunk futuristic emblem (TR quadrant)
    rc_pos = fp_pt(-0.46, 0.70, lift=0.014)
    rc_norm = Vector((-0.14, -0.99, 0.05)).normalized()
    vp_badge = make_uv_badge_plate(
        "Chest_Vegapunk_Emblem",
        center=rc_pos,
        normal=rc_norm,
        up_hint=Vector((0.0, 0.0, 1.0)),
        width=0.074,
        height=0.074,
        depth=0.009,
        uv_rect=(0.525, 0.525, 0.975, 0.975),
        atlas_mat=mats["badge_atlas"],
        rim_mat=mats["gold"],
        circular=True,
        segs=22,
    )
    badges_obj = join_objects([ssg_badge, vp_badge], "Egghead_SSG_Badges")
    kdtree_transfer_weights([o6], badges_obj, arm, k=4)

    # --- F. Shorts Yellow/Gold Hem Trim Cuffs + Side Seam Piping (STRICTLY weighted per-leg!) ---
    shorts_trim_objs = []
    for sgn, thigh_x, thigh_key, lbl in (
        (1, body.l_thigh.x, "LLeg_Thigh", "L"),
        (-1, body.r_thigh.x, "RLeg_Thigh", "R"),
    ):
        leg_parts = []
        mw6 = o6.matrix_world
        hem_pts_w = [
            mw6 @ v.co for v in o6.data.vertices
            if 0.81 <= (mw6 @ v.co).z <= 0.96 and ((mw6 @ v.co).x > cx + sgn * 0.002) == (sgn > 0)
        ]
        # Compute true radial contour per angle bin directly from this leg's actual bottom vertices!
        if hem_pts_w:
            hc_x = sum(p.x for p in hem_pts_w) / len(hem_pts_w)
            hc_y = sum(p.y for p in hem_pts_w) / len(hem_pts_w)
            z_h = min(p.z for p in hem_pts_w) + 0.022
            rx_vals = [abs(p.x - hc_x) for p in hem_pts_w if abs(p.y - hc_y) < 0.06]
            ry_vals = [abs(p.y - hc_y) for p in hem_pts_w if abs(p.x - hc_x) < 0.06]
            rx_h = (float(np.percentile(rx_vals, 85)) if rx_vals else 0.106) + 0.005
            ry_h = (float(np.percentile(ry_vals, 85)) if ry_vals else 0.108) + 0.005
            # Prevent inner side from crossing cx midline
            inner_max = abs(hc_x - cx) - 0.008
            rx_in = min(rx_h, max(0.088, inner_max))
        else:
            hc_x, hc_y, rx_h, rx_in, ry_h, z_h = thigh_x, 0.068, 0.108, 0.102, 0.110, 0.865

        ring_g, ring_d = [], []
        for s in range(24):
            ang = 2.0 * math.pi * s / 24.0
            ca, sa = math.cos(ang), math.sin(ang)
            rx_use = rx_h if (ca * sgn >= 0) else rx_in
            ring_g.append(Vector((hc_x + rx_use * ca, hc_y + ry_h * sa, z_h)))
            ring_d.append(Vector((hc_x + (rx_use - 0.001) * ca, hc_y + (ry_h - 0.001) * sa, z_h + 0.018)))
        leg_parts.append(bm_to_object(
            tube_bm(ring_g, [0.0135] * 24, segments=10, closed=True, rx_scale=0.82, ry_scale=1.35),
            f"Shorts_GoldHem_{lbl}", mats["gold"],
        ))
        leg_parts.append(bm_to_object(
            tube_bm(ring_d, [0.0058] * 24, segments=6, closed=True),
            f"Shorts_InkHem_{lbl}", mats["ink"],
        ))
        # Subtle gold outer-thigh vertical tech stripe running up from hem toward belt
        st_pts = [
            Vector((hc_x + sgn * (rx_h + 0.002), hc_y - 0.006, z_h + 0.015)),
            Vector((hc_x + sgn * (rx_h * 0.96 + 0.003), hc_y - 0.010, 1.10)),
            Vector((cx + sgn * 0.210, body.pelvis.y + 0.006, 1.32)),
        ]
        st_sm = catmull_rom(st_pts, 3)
        leg_parts.append(bm_to_object(
            tube_bm(st_sm, [0.0065] * len(st_sm), segments=6, cap=True),
            f"Shorts_SideGold_{lbl}", mats["gold"],
        ))
        st_obj = join_objects(leg_parts, f"Egghead_Shorts_Trim_{lbl}")
        tb_name = body.names[thigh_key]
        pb_name = body.names["Body_Pelvis"]
        weight_by(st_obj, arm, lambda co, _i, tb=tb_name, pb=pb_name: {
            tb: 1.0 - 0.55 * clamp01((co.z - 1.22) / 0.14),
            pb: 0.55 * clamp01((co.z - 1.22) / 0.14),
        })
        shorts_trim_objs.append(st_obj)

    return front_panel, trim_obj, collar_obj, cuff_objs, badges_obj, shorts_trim_objs


def build_utility_belt(arm, body: BodyInfo, mats: dict) -> bpy.types.Object:
    """Sculpted YELLOW/GOLD futuristic utility belt with dark straps, side pouches & glowing cyan holo buckle core."""
    cx = body.cx
    yc = body.pelvis.y + 0.012
    rx, ry = 0.224, 0.168
    z_mid = 1.448
    parts = []

    # Main sculpted beveled YELLOW/GOLD utility belt band (z = 1.396..1.500)
    levels = [
        (z_mid - 0.052, cx, yc, rx - 0.004, ry - 0.004),
        (z_mid - 0.044, cx, yc, rx + 0.004, ry + 0.004),
        (z_mid,         cx, yc, rx + 0.007, ry + 0.007),
        (z_mid + 0.044, cx, yc, rx + 0.004, ry + 0.004),
        (z_mid + 0.052, cx, yc, rx - 0.004, ry - 0.004),
    ]
    bm_b = loft_ellipse_bm(levels, segments=32, cap_bottom=True, cap_top=True)
    parts.append(bm_to_object(bm_b, "Belt_Gold_Band", mats["gold"]))

    # Upper & lower dark matte-slate tactical strap trim rails
    for dz in (-0.046, 0.046):
        rpts = [
            Vector((cx + (rx + 0.007) * math.cos(2 * math.pi * s / 32), yc + (ry + 0.007) * math.sin(2 * math.pi * s / 32), z_mid + dz))
            for s in range(32)
        ]
        parts.append(bm_to_object(tube_bm(rpts, [0.009] * 32, segments=8, closed=True), f"Belt_DarkRail_{dz:+.3f}", mats["ink"]))

    # Dark inner center recessed racing strap stripe
    c_rpts = [
        Vector((cx + (rx + 0.009) * math.cos(2 * math.pi * s / 32), yc + (ry + 0.009) * math.sin(2 * math.pi * s / 32), z_mid))
        for s in range(32)
    ]
    parts.append(bm_to_object(
        tube_bm(c_rpts, [0.011] * 32, segments=6, closed=True, rx_scale=0.35, ry_scale=1.6),
        "Belt_CenterDarkStrap", mats["ink"],
    ))

    # Crisp heavy dark vertical belt keeper loops around waist (skipping front buckle area)
    for k in range(8):
        ang = 2.0 * math.pi * (k + 0.5) / 8.0
        lx = cx + (rx + 0.009) * math.cos(ang)
        ly = yc + (ry + 0.009) * math.sin(ang)
        if ly < yc - ry * 0.65 and abs(lx - cx) < 0.095:
            continue
        rot_z = Euler((0.0, 0.0, ang + math.pi * 0.5), "XYZ").to_matrix()
        parts.append(bevel_box_obj(f"Belt_Keeper_{k}", Vector((lx, ly, z_mid)), (0.024, 0.016, 0.114), mats["ink"], bevel=0.003, rot_mat=rot_z))
        parts.append(bevel_box_obj(f"Belt_KeeperRivet_{k}", Vector((cx + (rx + 0.017) * math.cos(ang), yc + (ry + 0.017) * math.sin(ang), z_mid)),
                                   (0.010, 0.006, 0.022), mats["silver"], bevel=0.001, bevel_segs=1, rot_mat=rot_z))

    # Hero Center Buckle with GLOWING CYAN HOLO CORE!
    by = yc - ry - 0.012
    # Dark outer armor frame
    parts.append(bevel_box_obj("Buckle_Frame_Dark", Vector((cx, by, z_mid)), (0.128, 0.030, 0.106), mats["ink"], bevel=0.007))
    # Brushed titanium-silver octagonal bevel housing
    parts.append(bevel_box_obj("Buckle_Housing_Silver", Vector((cx, by - 0.009, z_mid)), (0.106, 0.024, 0.086), mats["silver"], bevel=0.008))
    # Gold side clamp brackets
    for sgn in (-1, 1):
        parts.append(bevel_box_obj(f"Buckle_GoldClamp_{sgn}", Vector((cx + sgn * 0.056, by - 0.006, z_mid)), (0.020, 0.028, 0.094), mats["gold"], bevel=0.004))
    # Dark circular bezel ring + bright GLOWING CYAN HOLO CORE LENS!
    bm_bz = bmesh.new()
    bmesh.ops.create_cone(bm_bz, cap_ends=True, cap_tris=False, segments=16, radius1=0.036, radius2=0.034, depth=0.014)
    bmesh.ops.rotate(bm_bz, cent=Vector(), matrix=Euler((math.radians(90), 0, 0), "XYZ").to_matrix(), verts=bm_bz.verts)
    bmesh.ops.translate(bm_bz, vec=Vector((cx, by - 0.020, z_mid)), verts=bm_bz.verts)
    parts.append(bm_to_object(bm_bz, "Buckle_CoreBezel", mats["ink"]))

    bm_core = bmesh.new()
    bmesh.ops.create_cone(bm_core, cap_ends=True, cap_tris=False, segments=16, radius1=0.027, radius2=0.024, depth=0.014)
    bmesh.ops.rotate(bm_core, cent=Vector(), matrix=Euler((math.radians(90), 0, 0), "XYZ").to_matrix(), verts=bm_core.verts)
    bmesh.ops.translate(bm_core, vec=Vector((cx, by - 0.023, z_mid)), verts=bm_core.verts)
    parts.append(bm_to_object(bm_core, "Buckle_CyanHoloCore", mats["cyan_glow"]))

    # Twin mini cyan side bars on buckle
    for sgn in (-1, 1):
        parts.append(bevel_box_obj(f"Buckle_CyanSlit_{sgn}", Vector((cx + sgn * 0.042, by - 0.021, z_mid)), (0.007, 0.005, 0.036), mats["cyan_glow"], bevel=0.001, bevel_segs=1))

    # Left hip (+X) sculpted twin futuristic cargo pouches (yellow/gold + dark flap + silver clasp + cyan LED)
    for px_off, py_off, pd, ph, nm in (
        (rx + 0.028, -0.042, 0.070, 0.126, "Pouch_L_Main"),
        (rx + 0.022,  0.046, 0.058, 0.104, "Pouch_L_Sub"),
    ):
        pc = Vector((cx + px_off, yc + py_off, z_mid - 0.054))
        parts.append(bevel_box_obj(nm, pc, (0.054, pd, ph), mats["gold"], bevel=0.008))
        parts.append(bevel_box_obj(nm + "_Flap", pc + Vector((0.004, 0, ph * 0.32)), (0.058, pd + 0.006, ph * 0.36), mats["ink"], bevel=0.006))
        parts.append(bevel_box_obj(nm + "_Clasp", pc + Vector((0.032, 0, ph * 0.16)), (0.010, 0.020, 0.028), mats["silver"], bevel=0.002))
        parts.append(bevel_box_obj(nm + "_LED", pc + Vector((0.029, 0, -ph * 0.24)), (0.006, pd * 0.55, 0.009), mats["cyan_glow"], bevel=0.001, bevel_segs=1))

    # Right hip (-X) sleek compact tech pouch + diagonal dark utility tether strap!
    rpc = Vector((cx - rx - 0.024, yc + 0.010, z_mid - 0.046))
    parts.append(bevel_box_obj("Pouch_R_Main", rpc, (0.050, 0.072, 0.112), mats["gold"], bevel=0.008))
    parts.append(bevel_box_obj("Pouch_R_Flap", rpc + Vector((-0.004, 0, 0.036)), (0.054, 0.078, 0.040), mats["ink"], bevel=0.006))
    parts.append(bevel_box_obj("Pouch_R_Clasp", rpc + Vector((-0.030, 0, 0.018)), (0.010, 0.020, 0.026), mats["silver"], bevel=0.002))
    parts.append(bevel_box_obj("Pouch_R_LED", rpc + Vector((-0.027, 0, -0.024)), (0.006, 0.040, 0.009), mats["cyan_glow"], bevel=0.001, bevel_segs=1))

    rstrap_pts = bezier_pts(
        Vector((cx - 0.115, yc - ry - 0.004, z_mid - 0.038)),
        Vector((cx - 0.215, yc - 0.110, z_mid - 0.125)),
        Vector((cx - rx - 0.006, yc + 0.010, z_mid - 0.068)),
        10,
    )
    parts.append(bm_to_object(
        tube_bm(rstrap_pts, [0.013] * 10, segments=8, cap=True, rx_scale=0.45, ry_scale=1.45),
        "Belt_R_TetherStrap", mats["ink"],
    ))
    parts.append(bm_to_object(
        tube_bm([p + Vector((-0.004, -0.004, 0.0)) for p in rstrap_pts], [0.0055] * 10, segments=6, cap=True),
        "Belt_R_TetherGold", mats["gold"],
    ))

    # Rear compact yellow/dark battery power pack on lower back of belt
    bpc = Vector((cx, yc + ry + 0.022, z_mid - 0.004))
    parts.append(bevel_box_obj("Belt_BackPack", bpc, (0.145, 0.042, 0.088), mats["ink"], bevel=0.007))
    parts.append(bevel_box_obj("Belt_BackPackTrim", bpc + Vector((0, 0.012, 0)), (0.118, 0.026, 0.060), mats["gold"], bevel=0.005))
    parts.append(bevel_box_obj("Belt_BackPackLED", bpc + Vector((0, 0.025, 0)), (0.068, 0.006, 0.014), mats["cyan_glow"], bevel=0.002, bevel_segs=1))

    belt_obj = join_objects(parts, "Egghead_Utility_Belt")
    weight_by(belt_obj, arm, lambda co, _i: {
        body.names["Body_Pelvis"]: 1.0 - 0.22 * clamp01((co.z - 1.47) / 0.04),
        body.names["Body_Belly"]: 0.22 * clamp01((co.z - 1.47) / 0.04),
    })
    return belt_obj


def build_dom_jet_boots(arm, body: BodyInfo, mats: dict) -> list[bpy.types.Object]:
    """Build iconic Vegapunk DOM Jet Boots: chunky bulbous white-and-red armored shells,
    yellow/gold ankle & cuff rings, twin side thruster pods, and thick glowing cyan-blue
    anti-gravity propulsion soles grounded cleanly at z=0.000.
    """
    boot_objs = []
    for sgn, calf_x, calf_b, heel_b, toe_b, lbl in (
        (1, body.l_knee.x, body.names["LLeg_Calf"], body.names["LFoot_Heel"], body.names["LFoot_Toe"], "L"),
        (-1, body.r_knee.x, body.names["RLeg_Calf"], body.names["RFoot_Heel"], body.names["RFoot_Toe"], "R"),
    ):
        parts = []

        # 1) Grounded dark anti-slip outer rim frame (z = 0.000..0.022)
        parts.append(bm_to_object(loft_ellipse_bm([
            (0.000, calf_x, -0.052, 0.112, 0.205),
            (0.020, calf_x, -0.055, 0.118, 0.214),
        ], segments=26), f"DOM_BaseRim_{lbl}", mats["ink"]))

        # 2) THICK GLOWING CYAN-BLUE ANTI-GRAVITY PROPULSION SOLE (z = 0.016..0.080)
        parts.append(bm_to_object(loft_ellipse_bm([
            (0.016, calf_x, -0.054, 0.117, 0.212),
            (0.036, calf_x, -0.057, 0.123, 0.222),
            (0.064, calf_x, -0.055, 0.121, 0.218),
            (0.082, calf_x, -0.050, 0.114, 0.206),
        ], segments=26), f"DOM_CyanSole_{lbl}", mats["cyan_sole_glow"]))

        # Twin recessed glowing white-cyan anti-gravity repulsor discs underneath sole (visible in kick attacks!)
        for ry_pos, r_rad, tag in ((-0.125, 0.072, "Fore"), (0.045, 0.062, "Heel")):
            bm_rep = bmesh.new()
            bmesh.ops.create_cone(bm_rep, cap_ends=True, cap_tris=False, segments=18, radius1=r_rad, radius2=r_rad * 0.92, depth=0.008)
            bmesh.ops.translate(bm_rep, vec=Vector((calf_x, ry_pos, 0.004)), verts=bm_rep.verts)
            parts.append(bm_to_object(bm_rep, f"DOM_Repulsor_{tag}_{lbl}", mats["cyan_glow"]))

        # Crisp dark & white sculpted perimeter hover-sole bumper ribs flanking the glowing cyan cushion
        for iy, w_rib in ((-0.175, 0.200), (-0.095, 0.244), (-0.015, 0.246), (0.065, 0.224)):
            parts.append(bevel_box_obj(
                f"DOM_SoleRib_{lbl}_{iy:+.2f}",
                Vector((calf_x, iy, 0.048)),
                (w_rib, 0.024, 0.064),
                mats["boot_white"],
                bevel=0.006,
            ))
        # Red midsole separator bevel lip (z = 0.076..0.102)
        parts.append(bm_to_object(loft_ellipse_bm([
            (0.074, calf_x, -0.049, 0.116, 0.208),
            (0.092, calf_x, -0.048, 0.117, 0.209),
            (0.104, calf_x, -0.046, 0.110, 0.198),
        ], segments=26), f"DOM_RedMidsole_{lbl}", mats["boot_red"]))

        # 3) CHUNKY BULBOUS SNOW-WHITE FUTURISTIC BOOT SHELL (z = 0.092..0.445)
        parts.append(bm_to_object(loft_ellipse_bm([
            (0.092, calf_x, -0.045, 0.108, 0.196),
            (0.132, calf_x, -0.042, 0.112, 0.198),  # iconic bulbous Vegapunk DOM shoe puff!
            (0.178, calf_x, -0.012, 0.100, 0.162),
            (0.220, calf_x,  0.042, 0.088, 0.112),  # ankle waist
            (0.295, calf_x,  0.064, 0.090, 0.104),  # mid-shin flare
            (0.388, calf_x,  0.068, 0.098, 0.110),  # tall upper cuff bulge
            (0.442, calf_x,  0.068, 0.095, 0.106),
        ], segments=26), f"DOM_WhiteShell_{lbl}", mats["boot_white"]))

        # Bulbous sculpted VIBRANT RED front toe armor dome cap!
        bm_toe = bmesh.new()
        bmesh.ops.create_icosphere(bm_toe, subdivisions=2, radius=1.0)
        for v in bm_toe.verts:
            v.co = Vector((
                calf_x + v.co.x * 0.106,
                -0.196 + v.co.y * 0.072,
                0.128 + v.co.z * 0.062,
            ))
            if v.co.z < 0.078:
                v.co.z = 0.078
        parts.append(bm_to_object(bm_toe, f"DOM_RedToeCap_{lbl}", mats["boot_red"]))

        # Red armored rear heel stabilizer cup
        bm_heel = bmesh.new()
        bmesh.ops.create_icosphere(bm_heel, subdivisions=2, radius=1.0)
        for v in bm_heel.verts:
            v.co = Vector((
                calf_x + v.co.x * 0.098,
                0.128 + v.co.y * 0.046,
                0.132 + v.co.z * 0.060,
            ))
            if v.co.z < 0.078:
                v.co.z = 0.078
        parts.append(bm_to_object(bm_heel, f"DOM_RedHeelCup_{lbl}", mats["boot_red"]))

        # Crisp VIBRANT RED front armored shin tongue/shield plate (z = 0.215..0.415)
        shin_pts = [
            Vector((calf_x, -0.056, 0.225)),
            Vector((calf_x, -0.044, 0.305)),
            Vector((calf_x, -0.046, 0.398)),
            Vector((calf_x, -0.042, 0.452)),
        ]
        parts.append(bm_to_object(
            tube_bm(shin_pts, [0.052, 0.048, 0.052, 0.040], segments=14, cap=True, rx_scale=1.18, ry_scale=0.38),
            f"DOM_RedShinPlate_{lbl}", mats["boot_red"],
        ))
        # Dark recessed center tech groove + tiny glowing cyan bar on front shin shield
        parts.append(bevel_box_obj(
            f"DOM_ShinLED_{lbl}",
            Vector((calf_x, -0.063, 0.345)),
            (0.036, 0.008, 0.014),
            mats["cyan_glow"],
            bevel=0.002, bevel_segs=1,
        ))

        # Two crisp dark-and-red instep/shin armored straps with silver buckle tabs
        s1_pts = [
            Vector((calf_x + 0.112 * math.cos(a), -0.078 - 0.114 * math.sin(a), 0.148 + 0.042 * math.sin(a)))
            for a in (math.radians(t) for t in range(-8, 189, 16))
        ]
        parts.append(bm_to_object(
            tube_bm(s1_pts, [0.017] * len(s1_pts), segments=10, cap=True, rx_scale=0.58, ry_scale=1.35),
            f"DOM_InstepStrap_{lbl}", mats["boot_red"],
        ))
        parts.append(bevel_box_obj(
            f"DOM_InstepBuckle_{lbl}",
            Vector((calf_x, -0.194, 0.186)),
            (0.046, 0.018, 0.030),
            mats["silver"],
            bevel=0.004,
            rot_mat=Euler((math.radians(-30), 0, 0), "XYZ").to_matrix(),
        ))

        # 4) ICONIC YELLOW/GOLD ANKLE RING + UPPER COLLAR RING!
        ankle_ring = [
            Vector((calf_x + 0.098 * math.cos(2 * math.pi * s / 26), 0.044 + 0.116 * math.sin(2 * math.pi * s / 26), 0.228))
            for s in range(26)
        ]
        parts.append(bm_to_object(
            tube_bm(ankle_ring, [0.020] * 26, segments=12, closed=True, rx_scale=0.88, ry_scale=1.22),
            f"DOM_YellowAnkleRing_{lbl}", mats["gold"],
        ))
        # Upper padded red boot collar + bold YELLOW/GOLD cuff ring (z = 0.425..0.460)
        cuff_ring = [
            Vector((calf_x + 0.104 * math.cos(2 * math.pi * s / 26), 0.068 + 0.114 * math.sin(2 * math.pi * s / 26), 0.432))
            for s in range(26)
        ]
        parts.append(bm_to_object(
            tube_bm(cuff_ring, [0.022] * 26, segments=12, closed=True, rx_scale=0.92, ry_scale=1.18),
            f"DOM_YellowCuffRing_{lbl}", mats["gold"],
        ))
        # Dark recessed inner cuff liner tucked flush INSIDE bright yellow collar ring
        parts.append(bm_to_object(loft_ellipse_bm([
            (0.405, calf_x, 0.068, 0.088, 0.098),
            (0.436, calf_x, 0.068, 0.088, 0.098),
            (0.438, calf_x, 0.068, 0.060, 0.068),
        ], segments=22, cap_bottom=False, cap_top=True), f"DOM_CuffLiner_{lbl}", mats["ink"]))

        # 5) TWIN SIDE THRUSTER PODS on outer boot (plus sleek inner ankle gyro disc)!
        # Pod A (lower ankle round turbo dome + rear-angled thruster nozzle) & Pod B (upper side booster pod)
        for pidx, (pz, py, pr_out, pl_len) in enumerate((
            (0.185, 0.048, 0.056, 0.046),   # Lower ankle main thruster pod
            (0.318, 0.072, 0.044, 0.040),   # Upper shin twin thruster pod
        )):
            pc = Vector((calf_x + sgn * 0.108, py, pz))
            # White outer turbine housing drum
            parts.append(bm_to_object(
                tube_bm([pc - Vector((sgn * 0.018, 0, 0)), pc + Vector((sgn * pl_len * 0.65, 0, 0))],
                        [pr_out, pr_out * 0.92], segments=20, cap=True),
                f"DOM_PodDrum_{pidx}_{lbl}", mats["boot_white"],
            ))
            # Vibrant red armored bezel ring
            parts.append(bm_to_object(
                tube_bm([pc + Vector((sgn * pl_len * 0.50, 0, 0)), pc + Vector((sgn * pl_len * 0.80, 0, 0))],
                        [pr_out * 0.95, pr_out * 0.80], segments=20, cap=True),
                f"DOM_PodRedRing_{pidx}_{lbl}", mats["boot_red"],
            ))
            # Glowing cyan core reactor disc on outer face
            parts.append(bm_to_object(
                tube_bm([pc + Vector((sgn * pl_len * 0.72, 0, 0)), pc + Vector((sgn * pl_len * 0.90, 0, 0))],
                        [pr_out * 0.56, pr_out * 0.48], segments=18, cap=True),
                f"DOM_PodCyanCore_{pidx}_{lbl}", mats["cyan_glow"],
            ))
            # Rear-downward swept metallic jet nozzle bell + glowing cyan exhaust ring!
            noz_0 = pc + Vector((sgn * 0.012, 0.025, -0.008))
            noz_1 = pc + Vector((sgn * 0.016, 0.078, -0.036))
            parts.append(bm_to_object(
                tube_bm([noz_0, noz_1], [pr_out * 0.50, pr_out * 0.64], segments=14, cap=True),
                f"DOM_Nozzle_{pidx}_{lbl}", mats["ink"],
            ))
            parts.append(bm_to_object(
                tube_bm([noz_1 - Vector((0, 0.008, -0.004)), noz_1 + Vector((0, 0.008, -0.004))],
                        [pr_out * 0.48, pr_out * 0.40], segments=14, cap=True),
                f"DOM_NozzleGlow_{pidx}_{lbl}", mats["cyan_glow"],
            ))

        # Inner-side sleek balanced gyro thruster pod (small so L & R boots NEVER collide during run!)
        ipc = Vector((calf_x - sgn * 0.096, 0.048, 0.215))
        parts.append(bm_to_object(
            tube_bm([ipc + Vector((sgn * 0.010, 0, 0)), ipc - Vector((sgn * 0.018, 0, 0))],
                    [0.038, 0.033], segments=16, cap=True),
            f"DOM_InnerPod_{lbl}", mats["boot_red"],
        ))
        parts.append(bm_to_object(
            tube_bm([ipc - Vector((sgn * 0.015, 0, 0)), ipc - Vector((sgn * 0.023, 0, 0))],
                    [0.022, 0.019], segments=16, cap=True),
            f"DOM_InnerPodGlow_{lbl}", mats["cyan_glow"],
        ))

        boot = join_objects(parts, f"Egghead_DOM_Boot_{lbl}")

        def boot_w(co: Vector, _i: int, cb=calf_b, hb=heel_b, tb=toe_b):
            # Smooth kink-free weights: shin above ankle -> Calf, heel/sole -> Heel, gentle toe roll at front tip
            f_calf = clamp01((co.z - 0.19) / 0.11)
            f_toe = clamp01((-0.115 - co.y) / 0.11) * clamp01((0.14 - co.z) / 0.09) * 0.65
            f_heel = max(0.0, 1.0 - f_calf - f_toe)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        weight_by(boot, arm, boot_w)
        boot_objs.append(boot)

    return boot_objs


def build_vegapunk_holo_headset(arm, body: BodyInfo, mats: dict) -> bpy.types.Object:
    """Build Vegapunk Holo Ear-Comms Headset + Sleek Glowing Cyan Visor Band & Mic + Back Radio Fin.
    Strictly clears Luffy's iconic anime eyes, eyebrows, scar, and grin!
    """
    cx = body.cx
    hc = Vector((cx, body.face.y + 0.012, 2.318))
    parts = []

    # 1) Sleek dual arched white & yellow headband hugging top crown cleanly (never blocking rear spiky hair!)
    arch_pts = [
        hc + Vector((-0.165 * math.cos(a), 0.004 + 0.006 * math.sin(a), 0.198 * math.sin(a)))
        for a in (math.radians(t) for t in range(4, 177, 12))
    ]
    parts.append(bm_to_object(
        tube_bm(arch_pts, [0.0125] * len(arch_pts), segments=10, cap=True, rx_scale=0.62, ry_scale=1.45),
        "HS_Headband_White", mats["boot_white"],
    ))
    arch_gold = [p + Vector((0.0, -0.006, 0.007)) for p in arch_pts[2:-2]]
    parts.append(bm_to_object(
        tube_bm(arch_gold, [0.0068] * len(arch_gold), segments=8, cap=True),
        "HS_Headband_Gold", mats["gold"],
    ))

    # 2) Yellow-White Wireless Ear-Comms Domes + Glowing Cyan LED Ring + Diagonal Ear Fins
    for sgn in (1, -1):
        ear = hc + Vector((sgn * 0.164, 0.008, 0.002))
        # Dark soft ear cushion
        parts.append(bm_to_object(
            tube_bm([ear - Vector((sgn * 0.022, 0, 0)), ear + Vector((sgn * 0.004, 0, 0))],
                    [0.056, 0.062], segments=20, cap=True),
            f"HS_Cushion_{sgn}", mats["ink"],
        ))
        # Glossy white bulbous main ear-comms shell
        parts.append(bm_to_object(
            tube_bm([ear + Vector((sgn * 0.002, 0, 0)), ear + Vector((sgn * 0.028, 0, 0))],
                    [0.063, 0.052], segments=20, cap=True),
            f"HS_WhiteCup_{sgn}", mats["boot_white"],
        ))
        # Glowing cyan circular comms LED ring
        c_ring = [
            ear + Vector((sgn * 0.025, 0.044 * math.cos(2 * math.pi * s / 20), 0.044 * math.sin(2 * math.pi * s / 20)))
            for s in range(20)
        ]
        parts.append(bm_to_object(tube_bm(c_ring, [0.0068] * 20, segments=8, closed=True), f"HS_CyanRing_{sgn}", mats["cyan_glow"]))
        # Bright yellow/gold outer domed faceplate + silver central node
        parts.append(bm_to_object(
            tube_bm([ear + Vector((sgn * 0.024, 0, 0)), ear + Vector((sgn * 0.039, 0, 0))],
                    [0.038, 0.028], segments=20, cap=True),
            f"HS_YellowCap_{sgn}", mats["gold"],
        ))
        parts.append(bm_to_object(
            tube_bm([ear + Vector((sgn * 0.037, 0, 0)), ear + Vector((sgn * 0.044, 0, 0))],
                    [0.015, 0.012], segments=14, cap=True),
            f"HS_SilverDot_{sgn}", mats["silver"],
        ))

        # Sleek angled yellow-and-white ear comms side antenna fins (iconic Vegapunk silhouette!)
        f0 = ear + Vector((sgn * 0.018, 0.014, 0.036))
        f1 = f0 + Vector((sgn * 0.036, 0.014, 0.058))
        f2 = f0 + Vector((sgn * 0.052, 0.022, 0.122))
        parts.append(bm_to_object(
            tube_bm([f0, f1, f2], [0.019, 0.015, 0.006], segments=10, cap=True, rx_scale=0.52, ry_scale=1.42),
            f"HS_SideFin_Yellow_{sgn}", mats["gold"],
        ))
        parts.append(bm_to_object(
            tube_bm([f0 + Vector((0, 0.006, 0.008)), f1 + Vector((0, 0.006, 0.006)), f2 + Vector((0, 0.005, -0.010))],
                    [0.011, 0.009, 0.004], segments=8, cap=True),
            f"HS_SideFin_White_{sgn}", mats["boot_white"],
        ))
        # Tiny glowing cyan tip beacon on each antenna fin
        bm_tip = bmesh.new()
        bmesh.ops.create_icosphere(bm_tip, subdivisions=1, radius=0.008, matrix=Matrix.Translation(f2))
        parts.append(bm_to_object(bm_tip, f"HS_FinTipGlow_{sgn}", mats["cyan_glow"]))

    # 3) Sleek Glowing Cyan Forehead/Temple Holo Visor Band (positioned HIGH at z ~ 2.405..2.425,
    #    100% ABOVE Luffy's eyebrows & eyes [z~2.29..2.35] so his anime eyes stay completely clear!)
    visor_pts = []
    for i in range(15):
        t = i / 14.0
        ang = math.radians(-82 + 164 * t)  # 0 = dead front (-Y)
        vx = cx + 0.168 * math.sin(ang)
        vy = 0.016 - 0.172 * math.cos(ang)
        vz = 2.402 + 0.020 * math.cos(ang)  # gently arches up over brow hair line
        visor_pts.append(Vector((vx, vy, vz)))
    # Translucent-feel slim glowing cyan holo visor band framed by sleek white temple arms
    parts.append(bm_to_object(
        tube_bm(visor_pts[2:-2], [0.0078] * (len(visor_pts) - 4), segments=8, cap=True, rx_scale=0.45, ry_scale=1.9),
        "HS_CyanHoloVisorBand", mats["cyan_glow"],
    ))
    for slc, tag in ((visor_pts[:4], "R"), (visor_pts[-4:], "L")):
        parts.append(bm_to_object(
            tube_bm(slc, [0.011] * len(slc), segments=8, cap=True, rx_scale=0.6, ry_scale=1.2),
            f"HS_VisorArm_{tag}", mats["boot_white"],
        ))
    # Tiny strut connecting temple visor arms down to ear-comms cups
    for sgn in (1, -1):
        vp_end = visor_pts[-1] if sgn > 0 else visor_pts[0]
        ep_top = hc + Vector((sgn * 0.172, 0.002, 0.036))
        parts.append(bm_to_object(tube_bm([ep_top, vp_end], [0.0095, 0.0095], segments=8, cap=True), f"HS_VisorStrut_{sgn}", mats["ink"]))

    # 4) Slender White Wireless Mic Boom sweeping along left cheek (+X), CLEAR of grin!
    mic_pts = bezier_pts(
        hc + Vector((0.176, -0.016, -0.020)),
        hc + Vector((0.166, -0.108, -0.056)),
        hc + Vector((0.102, -0.140, -0.072)),
        10,
    )
    parts.append(bm_to_object(tube_bm(mic_pts, [0.0068] * 10, segments=8, cap=True), "HS_MicBoom_White", mats["boot_white"]))
    parts.append(bm_to_object(
        tube_bm([mic_pts[-2], mic_pts[-1] + Vector((-0.008, -0.003, 0.0))], [0.0105, 0.0095], segments=10, cap=True),
        "HS_MicTip_Glow", mats["cyan_glow"],
    ))

    # 5) ICONIC BACK RADIO FIN (sleek swept-back white & yellow futuristic dorsal satellite fin!)
    bm_fin = bmesh.new()
    sec_profiles = [
        (Vector((cx, 0.072, 2.472)), 0.015, 0.052),
        (Vector((cx, 0.125, 2.526)), 0.013, 0.044),
        (Vector((cx, 0.184, 2.586)), 0.010, 0.032),
        (Vector((cx, 0.238, 2.646)), 0.006, 0.016),
    ]
    f_rings = []
    for p, hw, hl in sec_profiles:
        ring = [
            bm_fin.verts.new(p + Vector((0.0, -hl, 0.0))),
            bm_fin.verts.new(p + Vector((hw, -hl * 0.2, 0.0))),
            bm_fin.verts.new(p + Vector((hw * 0.7, hl * 0.7, 0.0))),
            bm_fin.verts.new(p + Vector((0.0, hl, 0.0))),
            bm_fin.verts.new(p + Vector((-hw * 0.7, hl * 0.7, 0.0))),
            bm_fin.verts.new(p + Vector((-hw, -hl * 0.2, 0.0))),
        ]
        f_rings.append(ring)
    for r0, r1 in zip(f_rings, f_rings[1:]):
        for s in range(6):
            s2 = (s + 1) % 6
            bm_fin.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    bm_fin.faces.new(list(reversed(f_rings[0])))
    bm_fin.faces.new(f_rings[-1])
    parts.append(bm_to_object(bm_fin, "HS_BackRadioFin_White", mats["boot_white"]))

    # Yellow leading-edge ridge & dark base mount pod on back radio fin
    lead_pts = [p + Vector((0, -hl, 0.004)) for p, _hw, hl in sec_profiles]
    parts.append(bm_to_object(tube_bm(lead_pts, [0.010, 0.009, 0.008, 0.005], segments=8, cap=True), "HS_BackFin_GoldEdge", mats["gold"]))
    trail_pts = [p + Vector((0, hl * 0.92, 0.0)) for p, _hw, hl in sec_profiles]
    parts.append(bm_to_object(tube_bm(trail_pts, [0.006, 0.0055, 0.005, 0.004], segments=8, cap=True), "HS_BackFin_CyanEdge", mats["cyan_glow"]))
    parts.append(bevel_box_obj("HS_BackFin_Mount", Vector((cx, 0.070, 2.474)), (0.054, 0.078, 0.028), mats["ink"], bevel=0.008))
    bm_fb = bmesh.new()
    bmesh.ops.create_icosphere(bm_fb, subdivisions=1, radius=0.010, matrix=Matrix.Translation(Vector((cx, 0.244, 2.652))))
    parts.append(bm_to_object(bm_fb, "HS_BackFin_TipBeacon", mats["cyan_glow"]))

    # Sleek rear neck-base transceiver pack connecting behind both ear cups
    rear_arc = [
        hc + Vector((0.162 * math.sin(a), 0.018 + 0.166 * math.cos(a), -0.010 + 0.012 * math.cos(a)))
        for a in (math.radians(t) for t in range(-80, 81, 16))
    ]
    parts.append(bm_to_object(tube_bm(rear_arc, [0.011] * len(rear_arc), segments=8, cap=True), "HS_RearBand_Dark", mats["ink"]))

    hs_obj = join_objects(parts, "Egghead_Holo_Headset")
    weight_by(hs_obj, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})
    return hs_obj


def attach_hair_and_back_straw_hat(arm, by_name, body: BodyInfo, main_mat, mats: dict):
    """Attach canon spiky black anime hair + Straw Hat slung cleanly on back with red band & white cord."""
    # Tuck Object_10 forehead scalp rim slightly behind spiky hair bangs (leaving face/eyes 100% untouched!)
    face_obj = by_name.get("Object_10")
    if face_obj is not None:
        fmw = face_obj.matrix_world
        finv = fmw.inverted()
        for v in face_obj.data.vertices:
            wp = fmw @ v.co
            if wp.z > 2.388:
                v.co = finv @ (wp + Vector((0.0, 0.062, -0.026)))

    # 1) Spiky black anime hair
    if os.path.isfile(SPIKY_HAIR_GLB):
        hair = import_named_or_first_mesh(SPIKY_HAIR_GLB, None, "Luffy_Spiky_Hair")
        hair.data.transform(Matrix.Translation(Vector((0.044, -0.018, 2.252))))
    elif os.path.isfile(V3_EGGHEAD_GLB):
        hair = import_named_or_first_mesh(V3_EGGHEAD_GLB, "Luffy_Spiky_Hair", "Luffy_Spiky_Hair")
    else:
        raise RuntimeError("Missing reusable spiky hair mesh in /tmp/luffy_parts/ and v3 GLB.")
    hair.data.materials.clear()
    hair.data.materials.append(mats["hair"])
    weight_by(hair, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})

    # 2) Remove top-of-head Object_11, attach Back_Straw_Hat cleanly slung behind shoulders
    orig_hat = by_name.get("Object_11")
    if os.path.isfile(BACK_HAT_GLB):
        hat = import_named_or_first_mesh(BACK_HAT_GLB, None, "Back_Straw_Hat")
        # Push slightly further back (+Y=0.295) & tilt 10 deg around X so brim NEVER clips back jacket or high collar!
        rot_tilt = Euler((math.radians(-10.0), math.radians(6.0), math.radians(0.0)), "XYZ").to_matrix().to_4x4()
        hat.data.transform(Matrix.Translation(Vector((0.044, 0.292, 1.985))) @ rot_tilt)
    elif os.path.isfile(V3_EGGHEAD_GLB):
        hat = import_named_or_first_mesh(V3_EGGHEAD_GLB, "Back_Straw_Hat", "Back_Straw_Hat")
        hat.data.transform(Matrix.Translation(Vector((0.0, 0.036, -0.032))))
    else:
        hat = orig_hat.copy()
        hat.data = orig_hat.data.copy()
        hat.name = "Back_Straw_Hat"
        bpy.context.scene.collection.objects.link(hat)
        mw = hat.matrix_world.copy()
        hat.parent = None
        hat.modifiers.clear()
        hat.vertex_groups.clear()
        hat.matrix_world = Matrix.Identity(4)
        hat.data.transform(mw)
        c = sum((v.co for v in hat.data.vertices), Vector()) / max(len(hat.data.vertices), 1)
        hat.data.transform(Matrix.Translation(-c))
        hat.data.transform(Euler((math.radians(78), 0, 0), "XYZ").to_matrix().to_4x4())
        hat.data.transform(Matrix.Translation(Vector((0.044, 0.30, 1.99))))

    if orig_hat is not None:
        bpy.data.objects.remove(orig_hat, do_unlink=True)

    hat.data.materials.clear()
    hat.data.materials.append(main_mat)
    subdivide_mesh(hat, levels=1)
    weight_by(hat, arm, lambda co, _i: {body.names["Body_Chest"]: 1.0})

    # 3) Crisp white woven neck cord looping from back straw hat around throat inside V-neck notch!
    cx = body.cx
    l_pts = bezier_pts(
        Vector((cx, -0.072, 2.045)),
        Vector((cx + 0.088, 0.025, 2.092)),
        Vector((cx + 0.095, 0.195, 2.048)),
        10,
    )
    r_pts = bezier_pts(
        Vector((cx, -0.072, 2.045)),
        Vector((cx - 0.088, 0.025, 2.092)),
        Vector((cx - 0.095, 0.195, 2.048)),
        10,
    )
    cord_parts = [
        bm_to_object(tube_bm(list(reversed(r_pts)) + l_pts[1:], [0.0062] * 19, segments=8, cap=True), "Neck_Cord_Loop", mats["cord_white"])
    ]
    knot = Vector((cx, -0.076, 2.042))
    kbm = bmesh.new()
    bmesh.ops.create_icosphere(kbm, subdivisions=1, radius=0.0105, matrix=Matrix.Translation(knot))
    cord_parts.append(bm_to_object(kbm, "Neck_Cord_Knot", mats["cord_white"]))
    for sgn in (-1, 1):
        ep = bezier_pts(
            knot,
            knot + Vector((sgn * 0.016, -0.014, -0.026)),
            knot + Vector((sgn * 0.024, -0.016, -0.056)),
            6,
        )
        cord_parts.append(bm_to_object(tube_bm(ep, [0.0052] * 6, segments=6, cap=True), f"Neck_Cord_End_{sgn}", mats["cord_white"]))
    cord_obj = join_objects(cord_parts, "Straw_Hat_White_Cord")
    weight_by(cord_obj, arm, lambda co, _i: {body.names["Body_Chest"]: 0.85, body.names["Head_Neck"]: 0.15})
    return hair, hat, cord_obj


# ---------------------------------------------------------------- texture pipeline

def paint_egghead_v4_textures(by_name: dict[str, bpy.types.Object], base_img: bpy.types.Image, body: BodyInfo):
    os.makedirs(WORK_DIR, exist_ok=True)
    # Save uncompressed original 1024x1024 texture
    base_png = os.path.join(WORK_DIR, "base_tex.png")
    base_img.filepath_raw = base_png
    base_img.file_format = "PNG"
    base_img.save()

    W = H = 2048
    cx = body.cx

    m_shirt = poly_uv_mask([(by_name["Object_31"], None)], W, H, grow=4)
    m_shirt_ura = poly_uv_mask([(by_name["Object_32"], None)], W, H, grow=3)
    m_sleeve = poly_uv_mask([(by_name["Object_31"], lambda o, p: abs((o.matrix_world @ p.center).x - cx) > 0.30)], W, H, grow=3)
    m_shorts = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.41)], W, H, grow=4)
    m_shorts_hem = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 0.96)], W, H, grow=2)
    m_shorts_side = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        (o.matrix_world @ p.center).z < 1.38
        and abs((o.matrix_world @ p.center).x - cx) > 0.215
        and abs((o.matrix_world @ p.center).y - 0.068) < 0.048
    ))], W, H, grow=2)
    m_waist = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        1.37 <= (o.matrix_world @ p.center).z <= 1.59
        and (sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices)) >= 0.218
    ))], W, H, grow=4)

    # Hat red ribbon mask (strictly inside Object_11 red band UV u=0.498..0.555, v=0.662..0.792)
    m_hat_all = poly_uv_mask([(by_name.get("Object_11"), None)], W, H, grow=2)
    yy, xx = np.mgrid[0:H, 0:W]
    ug, vg = xx / float(W), yy / float(H)
    m_hat_band = m_hat_all & (ug >= 0.498) & (ug <= 0.555) & (vg >= 0.660) & (vg <= 0.796)
    m_hat_straw = m_hat_all & ~m_hat_band

    # Strict protect mask: face, eyes, mouth, scar, ears, straw hat weave, bare skin (arms, hands, legs, chest/neck!)
    m_o6_skin = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        (o.matrix_world @ p.center).z > 1.43
        and (sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices)) < 0.216
    ))], W, H, grow=4)
    m_face = poly_uv_mask([(by_name["Object_10"], None)], W, H, grow=5)
    m_hair = poly_uv_mask([(by_name["Object_12"], None)], W, H, grow=3) & ~m_face
    m_protect = (
        m_face
        | m_hat_straw
        | m_o6_skin
        | poly_uv_mask([
            (by_name["Object_13"], None), (by_name["Object_17"], None),
            (by_name["Object_22"], None), (by_name["Object_26"], None),
            (by_name["Object_20"], None), (by_name["Object_29"], None),
        ], W, H, grow=4)
    )
    # Also strictly lock entire left-bottom face/eye quadrant u < 0.50, v < 0.50!
    m_protect |= (ug < 0.500) & (vg < 0.502)

    for nm, arr in (
        ("protect", m_protect),
        ("hair", m_hair),
        ("shirt", m_shirt),
        ("shirt_ura", m_shirt_ura),
        ("shorts", m_shorts),
        ("waist", m_waist),
        ("hat_band", m_hat_band),
        ("sleeve", m_sleeve),
        ("shorts_hem", m_shorts_hem),
        ("shorts_side", m_shorts_side),
    ):
        np.save(os.path.join(WORK_DIR, f"mask_{nm}.npy"), arr)

    env_bak = os.environ.get("WORK_DIR")
    os.environ["WORK_DIR"] = WORK_DIR
    try:
        run_sys_python(PIL_PAINT_SCRIPT)
    finally:
        if env_bak is None:
            os.environ.pop("WORK_DIR", None)
        else:
            os.environ["WORK_DIR"] = env_bak

    main_img = load_packed_image(os.path.join(WORK_DIR, "egghead_v4_main_1024.png"), "luffy_egghead_v4_main_tex")
    front_img = load_packed_image(os.path.join(WORK_DIR, "egghead_v4_front_fabric.png"), "luffy_egghead_v4_front_tex")
    atlas_img = load_packed_image(os.path.join(WORK_DIR, "egghead_v4_badge_atlas.png"), "luffy_egghead_v4_badge_atlas")

    # Swap base material image cleanly
    for mat in bpy.data.materials:
        if mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image == base_img:
                    node.image = main_img
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf:
                bsdf.inputs["Roughness"].default_value = 0.62
                if "Specular IOR Level" in bsdf.inputs:
                    bsdf.inputs["Specular IOR Level"].default_value = 0.22
    bpy.data.images.remove(base_img)
    return main_img, front_img, atlas_img


# ---------------------------------------------------------------- full build

def build_luffy_egghead_v4(out_path: str) -> dict:
    base_glb = BACKUP_BASE_GLB if os.path.isfile(BACKUP_BASE_GLB) else PUBLIC_BASE_GLB
    print(f"[v4] Loading base GLB: {base_glb}")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=base_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    # Remove stray unparented Icosphere etc.
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.parent != arm:
            bpy.data.objects.remove(o, do_unlink=True)

    # Reset to clean rest pose
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    by_name = {o.name: o for o in meshes}
    body = BodyInfo(arm, meshes)

    # Remove yellow hanging waist sash tail (Object_33)
    if "Object_33" in by_name:
        bpy.data.objects.remove(by_name.pop("Object_33"), do_unlink=True)

    # 1) Paint high-res PIL textures BEFORE deleting Object_11 (so hat straw/ribbon UV masks are exact!)
    base_img = bpy.data.images[0]
    _main_img, front_img, atlas_img = paint_egghead_v4_textures(by_name, base_img, body)
    main_mat = by_name["Object_6"].data.materials[0]
    main_mat.name = "Luffy_Egghead_V4_Main"

    # 2) Clean PBR / glTF anime materials
    mats = {
        "hair": make_solid_mat("Egghead_Hair", "#11131a", roughness=0.76, specular=0.14),
        "cord_white": make_solid_mat("Egghead_Cord_White", "#f4f6fa", roughness=0.52, specular=0.18),
        "jacket_red": make_solid_mat("Egghead_Jacket_Red", "#df262c", roughness=0.50, specular=0.26),
        "front_fabric": make_tex_mat("Egghead_Front_AlohaTech", front_img, roughness=0.60, specular=0.18),
        "badge_atlas": make_tex_mat("Egghead_SSG_BadgeAtlas", atlas_img, roughness=0.62, specular=0.10),
        "gold": make_solid_mat("Egghead_Trim_Gold", "#facc15", metallic=0.18, roughness=0.34, specular=0.40),
        "ink": make_solid_mat("Egghead_Dark_Slate", "#181c28", metallic=0.12, roughness=0.42, specular=0.28),
        "silver": make_solid_mat("Egghead_Tech_Silver", "#d5dde8", metallic=0.86, roughness=0.22, specular=0.50),
        "boot_white": make_solid_mat("Egghead_DOM_White", "#f6f8fc", metallic=0.06, roughness=0.28, specular=0.42),
        "boot_red": make_solid_mat("Egghead_DOM_Red", "#dc2626", metallic=0.08, roughness=0.30, specular=0.40),
        "cyan_glow": make_solid_mat("Egghead_Holo_Cyan", "#22d3ee", roughness=0.18, specular=0.50, emission_hex="#22d3ee", emission_strength=2.6),
        "cyan_sole_glow": make_solid_mat("Egghead_Sole_CyanGlow", "#0ea5e9", roughness=0.22, specular=0.48, emission_hex="#22d3ee", emission_strength=2.2),
        "outline": make_solid_mat("Egghead_Manga_Outline", "#150e1f", roughness=1.0, specular=0.0, backface_culling=True),
    }

    # 3) Tailor base cardigan & shorts geometry + bisect shins cleanly inside boots
    tailor_base_jacket_and_shorts(by_name, body)

    # 4) Reusable spiky hair + straw hat slung cleanly on back + white neck cord
    hair_obj, hat_obj, _cord_obj = attach_hair_and_back_straw_hat(arm, by_name, body, main_mat, mats)

    # 5) Tailored front zippered jumpsuit panel, high standing collar, yellow/gold piping, cuffs & badges
    front_panel, _trim_obj, collar_obj, cuff_objs, _badges_obj, _shorts_trim = build_front_zippered_panel_and_trim(arm, by_name, body, mats)

    # 6) Yellow/gold futuristic utility belt with glowing cyan holo buckle core
    belt_obj = build_utility_belt(arm, body, mats)

    # 7) Iconic chunky Vegapunk DOM Jet Boots (white & red, yellow rings, twin thruster pods, glowing cyan soles)
    boot_objs = build_dom_jet_boots(arm, body, mats)

    # 8) Vegapunk Holo Ear-Comms Headset + glowing cyan visor/mic + back radio fin
    headset_obj = build_vegapunk_holo_headset(arm, body, mats)

    # 9) Smooth level-1 subdivision on base organic garments/limbs (NOT Object_10 face — keeps exact original face UVs/tris crisp!)
    for name in ("Object_6", "Object_31", "Object_32", "Object_12", "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29"):
        subdivide_mesh(by_name.get(name), levels=1)

    # 10) Subtle crisp inverted-hull anime manga ink outlines on closed silhouette accessories
    #     (recognized by Three.js UniversalAnimeModelLoader.ts as FrontSide unlit MeshBasicMaterial!)
    outline_specs = [
        (boot_objs[0], "DOM_Boot_L_Outline", 0.0046, 0.55),
        (boot_objs[1], "DOM_Boot_R_Outline", 0.0046, 0.55),
        (belt_obj, "Utility_Belt_Outline", 0.0042, 0.55),
        (collar_obj, "High_Collar_Outline", 0.0038, 0.65),
        (headset_obj, "Holo_Headset_Outline", 0.0036, 0.60),
        (hat_obj, "Back_Straw_Hat_Outline", 0.0048, 0.85),
        (hair_obj, "Spiky_Hair_Outline", 0.0034, 1.00),
        (cuff_objs[0], "Sleeve_Cuff_L_Outline", 0.0036, 0.65),
        (cuff_objs[1], "Sleeve_Cuff_R_Outline", 0.0036, 0.65),
    ]
    for src, oname, thick, dec in outline_specs:
        if src is not None:
            build_skinned_outline_shell(src, oname, thick, mats["outline"], decimate_ratio=dec)

    # Remove any orphan unused data-blocks before export
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

    # Reset pose cleanly before glTF export
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # Select armature & all child meshes
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent == arm:
            o.select_set(True)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="WEBP",
        export_image_quality=86,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )

    fsize = os.path.getsize(out_path)
    print(f"[v4] Exported Draco+WebP GLB -> {out_path} ({fsize:,} bytes / {fsize/1024/1024:.2f} MB)")

    # Validate by re-importing the exported GLB from disk!
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=out_path)
    arms_v = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes_v = [o for o in bpy.data.objects if o.type == "MESH"]
    tot_v, tot_t = 0, 0
    z_min, z_max = float("inf"), float("-inf")
    if arms_v:
        a = arms_v[0]
        if a.animation_data:
            a.animation_data.action = None
        for pb in a.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()
    for m in meshes_v:
        m.data.calc_loop_triangles()
        tot_v += len(m.data.vertices)
        tot_t += len(m.data.loop_triangles)
        for c in m.bound_box:
            wz = (m.matrix_world @ Vector(c)).z
            z_min = min(z_min, wz)
            z_max = max(z_max, wz)
    bones_v = len(arms_v[0].data.bones) if arms_v else 0
    acts_v = sorted(a.name for a in bpy.data.actions)
    imgs_v = [(im.name, im.size[0], im.size[1]) for im in bpy.data.images if im.size[0] > 0]

    stats = {
        "path": out_path,
        "bytes": fsize,
        "mb": round(fsize / (1024 * 1024), 3),
        "meshes": len(meshes_v),
        "verts": tot_v,
        "tris": tot_t,
        "bones": bones_v,
        "actions": acts_v,
        "z_min": round(z_min, 4),
        "z_max": round(z_max, 4),
        "images": imgs_v,
    }
    print("[v4] Re-import validation:", json.dumps(stats, indent=2))
    assert bones_v == 116, f"Expected 116 bones, got {bones_v}"
    assert len(acts_v) == 8, f"Expected 8 actions, got {len(acts_v)}"
    assert fsize <= 2_500_000, f"GLB too large ({fsize} bytes > 2.5 MB)"
    return stats


# ---------------------------------------------------------------- Cycles QA & Shop Portrait Rendering

def setup_cycles_inverted_hull_outlines() -> None:
    """Make inverted-hull `*Outline*` shells render identically to Three.js FrontSide unlit ink in Cycles."""
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "outline" in obj.name.lower():
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if "outline" not in mat.name.lower() or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.015, 0.008, 0.024, 1.0)
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.0
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def setup_anime_studio_scene(samples: int = 36, transparent: bool = True, res_x: int = 800, res_y: int = 960):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 4
    sc.render.resolution_x = res_x
    sc.render.resolution_y = res_y
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"

    # Bright crisp anime Standard color management (avoid muddy dark Filmic faces!)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.08
    sc.view_settings.gamma = 1.0

    # Clean ambient sky fill so face & red jumpsuit stay vibrant from every angle
    world = bpy.data.worlds.new("AnimeWorld")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.78, 0.85, 0.94, 1.0)
    bg.inputs["Strength"].default_value = 0.92

    def add_area_light(name, loc, target, energy, color, size):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = size
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    # Crisp 3-point Egghead studio rig (warm front key, soft sky fill, electric cyan rim + rear fill for back view)
    add_area_light("KeyLight", (-2.4, -4.0, 3.6), (0.04, 0.0, 1.45), 340.0, (1.0, 0.97, 0.92), 2.8)
    add_area_light("FillLight", (3.0, -3.2, 2.2), (0.04, 0.0, 1.35), 185.0, (0.86, 0.95, 1.0), 3.4)
    add_area_light("FaceCatch", (0.2, -3.0, 2.35), (0.04, 0.0, 2.18), 55.0, (1.0, 0.98, 0.95), 1.8)
    add_area_light("CyanRim", (2.2, 2.8, 2.7), (0.04, 0.0, 1.50), 210.0, (0.35, 0.90, 1.0), 2.2)
    add_area_light("WarmRim", (-2.2, 3.0, 2.4), (0.04, 0.0, 1.40), 170.0, (1.0, 0.72, 0.45), 2.5)


def aim_camera(cam: bpy.types.Object, loc: Vector, target: Vector, lens: float = 52.0):
    cam.data.type = "PERSP"
    cam.data.lens = lens
    cam.location = loc
    cam.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()


def set_pose(arm: bpy.types.Object, action_prefix: str | None, frame_frac: float = 0.5):
    sc = bpy.context.scene
    if not action_prefix:
        if arm.animation_data:
            arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()
        return
    act = next((a for a in bpy.data.actions if a.name.startswith(action_prefix)), None)
    if act:
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = act
        f0, f1 = act.frame_range
        sc.frame_set(int(round(f0 + (f1 - f0) * frame_frac)))
        bpy.context.view_layer.update()


def render_qa_and_portrait(glb_path: str, qa_out: str, portrait_out: str) -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    setup_cycles_inverted_hull_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    sc = bpy.context.scene
    cam = bpy.data.objects.new("RenderCam", bpy.data.cameras.new("RenderCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam

    # --- 1) Render 4 crisp QA views (transparent RGBA, Cycles 28 samples, 760x900 each) ---
    setup_anime_studio_scene(samples=28, transparent=True, res_x=760, res_y=900)
    views = [
        ("qa_front",  "idle",   0.50, Vector((0.04, -5.05, 1.48)), Vector((0.04, 0.02, 1.32)), 54.0),
        ("qa_34",     "skill",  0.50, Vector((-2.35, -4.45, 1.56)), Vector((0.04, 0.02, 1.34)), 54.0),
        ("qa_back",   "idle",   0.50, Vector((0.18,  5.05, 1.50)), Vector((0.04, 0.05, 1.33)), 54.0),
        ("qa_run",    "run",    0.50, Vector((-3.55, -3.55, 1.50)), Vector((0.04, 0.02, 1.32)), 52.0),
    ]
    for tag, act, frac, cloc, ctgt, lens in views:
        set_pose(arm, act, frac)
        aim_camera(cam, cloc, ctgt, lens)
        sc.render.filepath = os.path.join(WORK_DIR, f"{tag}.png")
        bpy.ops.render.render(write_still=True)

    # Extra quick attack-kick check image to inspect extreme knee/boot/belt deformation!
    sc.render.resolution_x = 560
    sc.render.resolution_y = 660
    set_pose(arm, "attack", 0.50)
    aim_camera(cam, Vector((-1.6, -4.9, 1.55)), Vector((0.04, 0.0, 1.32)), 50.0)
    sc.render.filepath = os.path.join(WORK_DIR, "qa_attack_extra.png")
    bpy.ops.render.render(write_still=True)

    # --- 2) Render gorgeous Hero Shop Portrait cutout (1200x1500 supersampled -> 600x750 JPEG!) ---
    sc.cycles.samples = 40
    sc.render.resolution_x = 900
    sc.render.resolution_y = 1125
    # Confident fist-raised hero stance (`skill` frame ~0.48) framed tight & heroic with clean boot margin!
    set_pose(arm, "skill", 0.48)
    aim_camera(cam, Vector((-1.38, -4.34, 1.48)), Vector((0.05, 0.02, 1.29)), 54.0)
    sc.render.filepath = os.path.join(WORK_DIR, "portrait_hero_rgba.png")
    bpy.ops.render.render(write_still=True)

    # Composite crisp 2x2 QA Sheet + vivid Egghead Cyan-Orange Anime Shop Portrait via PIL
    os.makedirs(os.path.dirname(os.path.abspath(qa_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_out)), exist_ok=True)

    comp_code = f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

work = {WORK_DIR!r}
qa_out = {qa_out!r}
portrait_out = {portrait_out!r}

# === 1. 2x2 Clean 4-View QA Sheet (1520x1860) ===
pw, ph = 760, 900
hdr = 42
sheet = Image.new("RGB", (pw*2, ph*2 + hdr), (26, 33, 46))
ds = ImageDraw.Draw(sheet)

# Subtle dark studio gradient background per panel
gy = np.linspace(0, 1, ph)[:, None]
bg_top = np.array([38, 52, 74], dtype=np.float32)
bg_bot = np.array([20, 26, 38], dtype=np.float32)
grad = (bg_top * (1 - gy) + bg_bot * gy).astype(np.uint8)
panel_bg = Image.fromarray(np.repeat(grad[:, None, :], pw, axis=1), "RGB")

panels = [
    ("qa_front.png", "1. FRONT - IDLE (Face, Zipper, SSG Badge, DOM Boots)", 0, hdr),
    ("qa_34.png",    "2. 3/4 FRONT - SKILL HERO (Headset, Visor, Sleeves, Belt)", pw, hdr),
    ("qa_back.png",  "3. BACK - IDLE (Straw Hat, Radio Fin, Collar, Thrusters)", 0, hdr + ph),
    ("qa_run.png",   "4. SIDE 3/4 - RUN (Boot/Leg Weights, Zero Clipping)", pw, hdr + ph),
]
ds.rectangle([0, 0, pw*2, hdr], fill=(15, 21, 32))
ds.text((18, 13), "LUFFY EGGHEAD FUTURE-ISLAND SSG v4  |  CYCLES RE-IMPORT QA (DRACO + WEBP + OUTLINES)", fill=(56, 224, 248))

for fname, label, ox, oy in panels:
    p = panel_bg.copy()
    dp = ImageDraw.Draw(p)
    # Soft floor line / cyan pedestal ellipse
    dp.ellipse([pw//2 - 220, ph - 128, pw//2 + 220, ph - 52], fill=(28, 42, 62), outline=(34, 211, 238), width=2)
    fg = Image.open(os.path.join(work, fname)).convert("RGBA")
    if fg.size != (pw, ph):
        fg = fg.resize((pw, ph), Image.Resampling.LANCZOS)
    p.paste(fg, (0, 0), fg)
    dp.rectangle([0, 0, pw, 30], fill=(16, 22, 34))
    dp.text((14, 9), label, fill=(250, 204, 21))
    dp.rectangle([0, 0, pw-1, ph-1], outline=(52, 70, 96), width=2)
    sheet.paste(p, (ox, oy))

sheet.save(qa_out, optimize=True)
print(f"[QA] Saved 4-view QA image -> {{qa_out}} ({{os.path.getsize(qa_out)//1024}} KB)")

# === 2. Crisp Anime Shop Portrait (600x750 JPEG <= 150 KB, vivid Egghead cyan-orange background!) ===
W, H = 900, 1125
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = xx / W, yy / H

# Rich vivid Egghead sky-cyan upper gradient sweeping into vibrant futuristic amber-orange energy horizon!
c_top = np.array([8, 52, 112], dtype=np.float32)       # deep electric lab blue-cyan
c_mid = np.array([14, 182, 222], dtype=np.float32)     # bright vivid Egghead cyan
c_hor = np.array([251, 138, 36], dtype=np.float32)     # glowing sunset future-orange
c_bot = np.array([156, 36, 42], dtype=np.float32)      # deep crimson-orange stage base

bg = np.zeros((H, W, 3), dtype=np.float32)
t1 = np.clip(v / 0.48, 0, 1)[..., None]
t2 = np.clip((v - 0.44) / 0.30, 0, 1)[..., None]
t3 = np.clip((v - 0.72) / 0.28, 0, 1)[..., None]
bg = c_top * (1 - t1) + c_mid * t1
bg = bg * (1 - t2) + c_hor * t2
bg = bg * (1 - t3) + c_bot * t3

# Diagonal golden-cyan radial spotlight burst behind Luffy's chest/head!
dist_spot = np.hypot((u - 0.50) * 1.05, (v - 0.42) * 0.90)
burst = np.exp(-(dist_spot / 0.36) ** 2)[..., None]
bg = np.clip(bg + np.array([95, 220, 255], dtype=np.float32) * burst * 0.48, 0, 255)
dist_low = np.hypot((u - 0.50) * 0.9, (v - 0.78) * 1.4)
warm_glow = np.exp(-(dist_low / 0.40) ** 2)[..., None]
bg = np.clip(bg + np.array([255, 165, 55], dtype=np.float32) * warm_glow * 0.38, 0, 255)

port = Image.fromarray(bg.astype(np.uint8), "RGB").convert("RGBA")
ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
do = ImageDraw.Draw(ov)

# Stylized Egghead Future-Island dome & skyline silhouettes at horizon (y ~ 0.62..0.78)
do.ellipse([int(W*0.04), int(H*0.47), int(W*0.44), int(H*0.80)], fill=(12, 76, 128, 72), outline=(120, 238, 255, 110), width=3)
do.ellipse([int(W*0.58), int(H*0.51), int(W*0.98), int(H*0.84)], fill=(140, 58, 26, 65), outline=(255, 214, 120, 100), width=3)
for tx, tw, th in ((0.10, 0.05, 0.17), (0.18, 0.04, 0.22), (0.76, 0.05, 0.20), (0.85, 0.06, 0.15)):
    x0, x1 = int(tx*W), int((tx+tw)*W)
    y0, y1 = int((0.72-th)*H), int(0.75*H)
    do.rounded_rectangle([x0, y0, x1, y1], radius=12, fill=(18, 62, 108, 78))

# Dynamic glowing cyan holographic circular tech rings behind Luffy
rcx, rcy = int(W*0.50), int(H*0.42)
for rad, w_r, col in (
    (315, 5, (120, 244, 255, 105)),
    (270, 2, (255, 232, 140, 95)),
    (225, 4, (56, 224, 248, 80)),
):
    do.ellipse([rcx-rad, rcy-rad, rcx+rad, rcy+rad], outline=col, width=w_r)

# Floating translucent Egghead holo UI data panels left & right
for rx0, ry0, rx1, ry1 in ((36, 480, 250, 660), (655, 360, 868, 520)):
    do.rounded_rectangle([rx0, ry0, rx1, ry1], radius=14, fill=(14, 185, 225, 58), outline=(140, 248, 255, 165), width=3)
    for ly in range(ry0 + 26, ry1 - 20, 24):
        lw = int((rx1 - rx0 - 38) * (0.45 + 0.5 * ((ly * 7) % 10) / 10.0))
        do.rectangle([rx0 + 18, ly, rx0 + 18 + lw, ly + 8], fill=(195, 252, 255, 120))

# Subtle hexagonal tech pattern near upper corners
hx_r = 40
for c in range(0, 16):
    for r in range(0, 8):
        hx = c * hx_r * 1.5
        hy = r * hx_r * 1.732 + (hx_r * 0.866 if c % 2 else 0)
        alpha_h = int(max(0, 44 * (1.0 - hy / (H * 0.45))))
        if alpha_h > 4:
            pts = [(hx + hx_r*0.92*math.cos(math.radians(60*k)), hy + hx_r*0.92*math.sin(math.radians(60*k))) for k in range(6)]
            do.polygon(pts, outline=(180, 248, 255, alpha_h))

# Futuristic perspective neon floor deck (y = 0.77..1.0)
do.rectangle([0, int(H*0.77), W, H], fill=(22, 34, 62, 115))
do.line([(0, int(H*0.77)), (W, int(H*0.77))], fill=(120, 245, 255, 190), width=4)
for k in range(1, 7):
    fy = int(H * (0.77 + 0.23 * (k / 6.0) ** 1.45))
    do.line([(0, fy), (W, fy)], fill=(56, 224, 248, 72), width=2)
for k in range(-6, 7):
    do.line([(W//2 + k*48, int(H*0.77)), (W//2 + k*185, H)], fill=(56, 224, 248, 72), width=2)

# Subtle anime speed-rays radiating from behind center
for ang_deg in range(0, 360, 15):
    a = math.radians(ang_deg)
    r0, r1 = 220, 740
    do.line([(rcx + r0*math.cos(a), rcy + r0*math.sin(a)),
             (rcx + r1*math.cos(a), rcy + r1*math.sin(a))],
            fill=(255, 246, 210, 26 if ang_deg % 30 == 0 else 14), width=3)

# Glowing cyan-orange anti-gravity floor hover halo directly under Luffy's DOM Jet Boots!
halo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
dh = ImageDraw.Draw(halo)
dh.ellipse([int(W*0.21), int(H*0.845), int(W*0.79), int(H*0.945)], fill=(34, 211, 238, 125))
dh.ellipse([int(W*0.29), int(H*0.865), int(W*0.71), int(H*0.928)], fill=(195, 252, 255, 155))
halo = halo.filter(ImageFilter.GaussianBlur(18))

port = Image.alpha_composite(port, ov)
port = Image.alpha_composite(port, halo)

# Composite hero Luffy render with crisp luminous cyan-gold rim glow halo!
hero = Image.open(os.path.join(work, "portrait_hero_rgba.png")).convert("RGBA")
if hero.size != (W, H):
    hero = hero.resize((W, H), Image.Resampling.LANCZOS)
# Gentle pop on color/contrast so anime red, gold, cyan glow vividly
h_rgb = ImageEnhance.Color(hero.convert("RGB")).enhance(1.12)
h_rgb = ImageEnhance.Contrast(h_rgb).enhance(1.06)
hero = Image.merge("RGBA", (*h_rgb.split(), hero.split()[3]))

alpha_ch = hero.split()[3]
rim_glow = Image.new("RGBA", (W, H), (56, 230, 255, 0))
rim_a = alpha_ch.filter(ImageFilter.GaussianBlur(16))
rim_glow.putalpha(rim_a.point(lambda p: int(p * 0.58)))
port = Image.alpha_composite(port, rim_glow)
port = Image.alpha_composite(port, hero)

# Downsample crisply to 600x750 & save high-quality JPEG <= 150 KB
final_p = port.convert("RGB").resize((600, 750), Image.Resampling.LANCZOS)
# Subtle crisp vignette frame
fv_arr = np.asarray(final_p, dtype=np.float32)
py_g, px_g = np.mgrid[0:750, 0:600].astype(np.float32)
vig = 1.0 - 0.18 * np.clip(np.hypot((px_g/600 - 0.5)*1.45, (py_g/750 - 0.5)*1.35) - 0.52, 0, 1) ** 1.6
final_p = Image.fromarray(np.clip(fv_arr * vig[..., None], 0, 255).astype(np.uint8), "RGB")

for q in (90, 86, 82, 78):
    final_p.save(portrait_out, format="JPEG", quality=q, optimize=True, progressive=True, subsampling="4:2:0")
    sz = os.path.getsize(portrait_out)
    if sz <= 145 * 1024:
        break
print(f"[PORTRAIT] Saved 600x750 JPEG -> {{portrait_out}} ({{os.path.getsize(portrait_out)/1024:.1f}} KB, q={{q}})")
"""
    run_sys_python(comp_code)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description="Build Luffy Egghead Future-Island SSG v4 GLB")
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--qa", default=DEFAULT_QA)
    ap.add_argument("--portrait", default=DEFAULT_PORTRAIT)
    ap.add_argument("--skip-render", action="store_true")
    args = ap.parse_args(argv)

    stats = build_luffy_egghead_v4(args.out)
    if not args.skip_render:
        render_qa_and_portrait(args.out, args.qa, args.portrait)
    print(f"[DONE] size={stats['mb']:.2f} MB | tris={stats['tris']} | verts={stats['verts']} | bones={stats['bones']} | actions={len(stats['actions'])}")


if __name__ == "__main__":
    main()
