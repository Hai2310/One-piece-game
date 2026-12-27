#!/usr/bin/env python3
"""Build TRUE ONE PIECE ANIME QUALITY Rob Lucci (CP0 Base, v2) GLB + Portrait in Blender 4.2.

Architecture:
  - Base tall athletic male tailored-suit rig, trousers, shoes, sculpted fists, and all 8
    unarmed Rokushiki-compatible martial arts animations from `public/models/heroes/sanji_fishman.glb`
    (never modified in place!).
  - Grafted Bandai Namco studio-sculpted sharp anime head (`Object_10`, earrings stripped,
    100% `Head_Face_06` weighted) from `law_surgeon.glb` (prefers uncompressed backup if present).
  - Dedicated 2048->1024 Pillow-painted textures (exported as WebP inside Draco-compressed GLB):
      * `lucci_face_v2`: warm-ivory anime skin, smooth forehead + subtle under-hat shadow,
        thick stern straight dark eyebrows, piercing steel-onyx cold eyes with razor-sharp
        white specular pinpoint, iconic CP0 split goatee + tapered vertical chin point +
        sleek curved jawline beard straps (zero floating blocky bars!).
      * `lucci_suit_v2`: crisp snow-white double-breasted tailored CP0 suit (`#F4F6FA`) with
        baked anime cloth-fold shading (`#D0D9E8`), delicate subtle vertical slate pinstripes,
        crisp ink seam creases, white dress shirt, polished dark charcoal dress shoes, and
        seamlessly color-matched warm-ivory neck skin.
      * `lucci_glove_v2`: sleek matte-black fitted leather gloves with subtle stitched seams
        and graphite knuckle crease highlights.
      * `lucci_hair_v2`: matte ink-black wavy anime hair strands with longitudinal grooves and
        soft cool slate-blue specular halo band (no plastic shine).
      * `lucci_cape_v2`: snow-white CP0 Admiral coat outer cloth folds + rich deep navy and
        metallic gold lower hem stripes.
      * `lucci_hattori_v2`: soft pearl-white feathered pigeon plumage with iconic twin grey
        wing-bars and subtle cool shading.
  - High-craft sculpted 3D anime attachments (cleanly skin-weighted):
      * Lush shoulder-length wavy jet-black layered anime hair strands (beveled tapered ribbons)
      * Iconic tall pure-white CP0 top hat (flared crown, curved oval saddle brim, wide matte
        charcoal-black silk ribbon band, upper/lower metallic gold trim rings, gold front buckle)
      * Crisp dark-navy/charcoal peaked lapels with fine metallic gold piping, double-breasted
        front wrap panel, 2 rows of 6 polished gold dome buttons + sleeve cuff buttons
      * Deep-crimson silk necktie + multi-petal spiral sculpted crimson rose w/ leaves on left lapel
      * Sleek matte-black leather waist belt + beveled metallic gold rectangular buckle
      * Majestic flowing white CP0 Admiral shoulder coat/cape with high standing flared collar,
        deep royal-navy inner lining, ornate sculpted gold fringe epaulettes (both shoulders),
        twin gold cord clasp, and empty draped white side sleeves w/ navy+gold cuff trim
      * Hattori the white pigeon perched solidly on Lucci's right shoulder gold epaulette (`-X`),
        with smooth avian sculpt, layered folded wings w/ twin grey bars, fanned tail, glossy dark
        anime button eyes w/ catchlight, warm orange-gold beak + cere, tiny pink gripping toes,
        and iconic tiny matte-black bowtie/necktie w/ polished gold knot
  - Subtle, ultra-clean inverted-hull `*Outline*` manga ink shells (`#141020`, reversed winding,
    `use_backface_culling=True`), skipped on eyes, nose tip, tiny buttons, and micro details.
  - Exported with Draco level 6 + WebP texture compression (`public/models/heroes/lucci_base.glb`),
    validated via fresh disk re-import (`+Z` front, `+Y` up, `minY ~= 0.000`, 38 bones, 8 actions).
  - Renders 4-view Cycles QA sheet + dramatic 512x640 CP0 portrait (`<= 130 KB` JPEG).

Usage:
  /home/mhai/.local/bin/blender --background --python scripts/build_lucci_base_v2.py
"""

import argparse
import json
import math
import os
import subprocess
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SANJI_GLB = os.path.join(ROOT_DIR, "public/models/heroes/sanji_fishman.glb")
LAW_BACKUP_GLB = os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/law_surgeon.glb")
LAW_PUBLIC_GLB = os.path.join(ROOT_DIR, "public/models/heroes/law_surgeon.glb")

DEFAULT_OUT = os.path.join(ROOT_DIR, "public/models/heroes/lucci_base.glb")
DEFAULT_QA = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/lucci_base_v2_qa.png"
DEFAULT_PORTRAIT = os.path.join(ROOT_DIR, "public/assets/portraits/lucci_cp0.jpg")
WORK_DIR = "/tmp/lucci_v2_work"

# Exact UV crop boxes used when remapping base atlases to dedicated 1024x1024 maps
LAW_U0, LAW_U1 = 0.0, 0.515
LAW_V0, LAW_V1 = 0.165, 0.508

SANJI_U0, SANJI_U1 = 0.50, 1.00
SANJI_V0, SANJI_V1 = 0.00, 0.50

TARGET_SCALE = 111.0  # Sanji raw ~3.617 @ 208.6864 -> body ~1.92m, w/ CP0 top hat ~2.16m (canon 2.12m!)


# ------------------------------------------------------------------ Math & Color Helpers

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def hex_srgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hex_lin(h: str, a: float = 1.0) -> tuple[float, float, float, float]:
    r, g, b = srgb_to_linear(hex_srgb(h))
    return (r, g, b, a)


def catmull_rom(pts: list[Vector], samples_per_seg: int = 5) -> list[Vector]:
    if len(pts) < 2:
        return [p.copy() for p in pts]
    ext = [pts[0] * 2 - pts[1]] + [p.copy() for p in pts] + [pts[-1] * 2 - pts[-2]]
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


def run_sys_python(script_body: str) -> None:
    proc = subprocess.run(["/usr/bin/python3", "-c", script_body], capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"PIL script failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")
    if proc.stdout.strip():
        print(proc.stdout.strip())


# ------------------------------------------------------------------ Source Texture Extraction

def extract_source_textures(law_path: str, sanji_path: str) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    law_png = os.path.join(WORK_DIR, "src_law.png")
    sanji_png = os.path.join(WORK_DIR, "src_sanji.png")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=law_path)
    img_l = next(i for i in bpy.data.images if i.size[0] > 0)
    img_l.filepath_raw = law_png
    img_l.file_format = "PNG"
    img_l.save()

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=sanji_path)
    img_s = next(i for i in bpy.data.images if i.size[0] > 0)
    img_s.filepath_raw = sanji_png
    img_s.file_format = "PNG"
    img_s.save()
    return law_png, sanji_png


# ------------------------------------------------------------------ High-Res Pillow Texture Painting

def paint_all_textures(law_src: str, sanji_src: str) -> dict[str, str]:
    out = {
        "face": os.path.join(WORK_DIR, "lucci_face_v2.png"),
        "suit": os.path.join(WORK_DIR, "lucci_suit_v2.png"),
        "glove": os.path.join(WORK_DIR, "lucci_glove_v2.png"),
        "hair": os.path.join(WORK_DIR, "lucci_hair_v2.png"),
        "cape": os.path.join(WORK_DIR, "lucci_cape_v2.png"),
        "hat": os.path.join(WORK_DIR, "lucci_hat_v2.png"),
        "hattori": os.path.join(WORK_DIR, "lucci_hattori_v2.png"),
        "tie": os.path.join(WORK_DIR, "lucci_tie_v2.png"),
    }

    py_code = f"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048  # 2x supersampled painting canvas -> downsampled cleanly to 1024x1024

# =========================================================================
# 1. ROB LUCCI ANIME FACE TEXTURE (remapped from law_surgeon face quadrant)
# =========================================================================
law = Image.open({law_src!r}).convert("RGBA")
lw, lh = law.size
u0, u1 = {LAW_U0}, {LAW_U1}
v0, v1 = {LAW_V0}, {LAW_V1}
# Blender v=0 is bottom, PIL y=0 is top
cx0, cx1 = int(round(u0 * lw)), int(round(u1 * lw))
cy0, cy1 = int(round((1.0 - v1) * lh)), int(round((1.0 - v0) * lh))
face_crop = law.crop((cx0, cy0, cx1, cy1)).resize((W, W), Image.LANCZOS)
arr = np.array(face_crop, dtype=np.float32)

# Helper converting original 1024x1024 Law PIL coords (ox, oy) -> 2048x2048 crop coords
def L(ox, oy):
    return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
            (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)

def Lpts(seq):
    return [L(x, y) for x, y in seq]

def spline2d(ctrl, n_sub=6):
    if len(ctrl) < 3:
        return list(ctrl)
    p = [ctrl[0]] + list(ctrl) + [ctrl[-1]]
    out = []
    for i in range(1, len(p) - 2):
        x0,y0 = p[i-1]; x1,y1 = p[i]; x2,y2 = p[i+1]; x3,y3 = p[i+2]
        for s in range(n_sub):
            t = s / float(n_sub); t2 = t*t; t3 = t2*t
            qx = 0.5*((2*x1)+(-x0+x2)*t+(2*x0-5*x1+4*x2-x3)*t2+(-x0+3*x1-3*x2+x3)*t3)
            qy = 0.5*((2*y1)+(-y0+y2)*t+(2*y0-5*y1+4*y2-y3)*t2+(-y0+3*y1-3*y2+y3)*t3)
            out.append((qx, qy))
    out.append(ctrl[-1])
    return out

def paste_soft_patch(base_rgba, draw_fn, color_rgb, blur_px=18, alpha_scale=1.0):
    \"\"\"Haloless feathered patch: blurs ONLY the L alpha mask, never premultiplied black!\"\"\"
    m = Image.new("L", base_rgba.size, 0)
    md = ImageDraw.Draw(m)
    draw_fn(md)
    if blur_px > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur_px))
    if alpha_scale < 0.999:
        m = m.point(lambda p: int(p * alpha_scale))
    solid = Image.new("RGBA", base_rgba.size, color_rgb + (255,))
    base_rgba.paste(solid, (0, 0), m)

# Authentic One Piece warm-ivory anime skin (gentle lift preserving Bandai Namco's sculpted nose/cheek shading!)
rgb = arr[:, :, :3]
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
skin_mask = (rgb[:, :, 0] > rgb[:, :, 2] + 12) & (lum > 68)
new_rgb = rgb.copy()
new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.05 + 6.0, 0, 245)
new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.07 + 7.0, 0, 218)
new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.12 + 9.0, 0, 192)
sm = Image.fromarray((skin_mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(4))
sm_a = (np.array(sm, dtype=np.float32) / 255.0)[:, :, None]
arr[:, :, :3] = rgb * (1.0 - sm_a) + new_rgb * sm_a
face_img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")

# Sample LIVE surrounding skin tones directly from lifted Law texture so retouches are 100% invisible!
def sample_avg(ox0, oy0, ox1, oy1):
    p0, p1 = L(ox0, oy0), L(ox1, oy1)
    box = np.array(face_img.crop((int(p0[0]), int(p0[1]), int(p1[0]), int(p1[1]))), dtype=np.float32)
    return tuple(int(round(c)) for c in box[:, :, :3].mean(axis=(0, 1)))

SKIN_CHEEK = sample_avg(150, 660, 210, 695)
SKIN_FORE  = sample_avg(160, 772, 225, 795)
SKIN_CHIN  = sample_avg(165, 580, 200, 608)
SKIN_JAW   = sample_avg(120, 560, 155, 595)
SKIN_UNDER = sample_avg(175, 512, 220, 535)
SKIN_SHAD  = tuple(max(0, int(c * 0.78)) for c in SKIN_CHEEK)
SKIN_LIGHT = SKIN_CHEEK
INK_BLACK  = (11, 13, 19, 255)

# (A) Smooth out Law's spiky forehead shadow streaks (haloless L-mask!)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(102, 762), (408, 762), (416, 850), (94, 850)]) , fill=255),
                 SKIN_FORE, blur_px=26, alpha_scale=0.96)
# Subtle natural under-hat-brim cool forehead ambient shadow near very top hairline (oy=796..852)
hat_shad_col = tuple(max(0, int(c * 0.80)) for c in SKIN_FORE)
paste_soft_patch(face_img, lambda d: d.rectangle([L(86, 800), L(424, 856)], fill=255),
                 hat_shad_col, blur_px=34, alpha_scale=0.72)

# (B) Clean out Law's old spiky chin goatee smoothly using exact surrounding live skin tones!
paste_soft_patch(face_img, lambda d: d.ellipse([L(198, 562), L(312, 616)], fill=255),
                 SKIN_CHIN, blur_px=20, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(192, 534), (318, 534), (312, 578), (198, 578)]), fill=255),
                 SKIN_JAW, blur_px=20, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(172, 502), (338, 502), (324, 548), (186, 548)]), fill=255),
                 SKIN_UNDER, blur_px=22, alpha_scale=0.95)

# (C) Clean out Law's jagged sawtooth sideburns cleanly with zero halo rings!
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(60, 594), (124, 594), (128, 782), (60, 782)]), fill=255),
                 SKIN_CHEEK, blur_px=18, alpha_scale=0.99)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(386, 594), (448, 594), (448, 782), (382, 782)]), fill=255),
                 SKIN_CHEEK, blur_px=18, alpha_scale=0.99)
# Clean away Law's old thin diagonal eyebrow corners before inking Lucci's thick straight brows
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(126, 738), (242, 734), (242, 766), (126, 768)]), fill=255),
                 SKIN_CHEEK, blur_px=12, alpha_scale=0.82)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(268, 734), (384, 738), (384, 768), (268, 766)]), fill=255),
                 SKIN_CHEEK, blur_px=12, alpha_scale=0.82)

# (D) Soften Law's dark tired under-eye circles into sleek subtle aristocratic shadow!
paste_soft_patch(face_img, lambda d: d.ellipse([L(144, 702), L(235, 720)], fill=255),
                 SKIN_CHEEK, blur_px=14, alpha_scale=0.62)
paste_soft_patch(face_img, lambda d: d.ellipse([L(275, 702), L(366, 720)], fill=255),
                 SKIN_CHEEK, blur_px=14, alpha_scale=0.62)

# (D2) Subtle sculpted anime cheek-plane & nose-bridge shadow definition (clean Toei cel lightness!)
CX = 254.5
nose_shad = tuple(max(0, int(c * 0.80)) for c in SKIN_CHEEK)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(CX-14, 666), (CX-3, 668), (CX-5, 732), (CX-15, 726)]), fill=255),
                 nose_shad, blur_px=14, alpha_scale=0.28)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(CX+14, 666), (CX+3, 668), (CX+5, 732), (CX+15, 726)]), fill=255),
                 nose_shad, blur_px=14, alpha_scale=0.14)
# Soft underside shadow right beneath nose tip
paste_soft_patch(face_img, lambda d: d.ellipse([L(CX-15, 650), L(CX+15, 665)], fill=255),
                 nose_shad, blur_px=12, alpha_scale=0.34)
# Subtle masculine cheekbone hollow shading flanking jaw
for sign in (-1, 1):
    paste_soft_patch(face_img, lambda d, s=sign: d.ellipse([L(CX+s*118-32, 610), L(CX+s*118+32, 686)], fill=255),
                     nose_shad, blur_px=30, alpha_scale=0.14)

# Crisp ink drawing via haloless alpha masks (razor sharp anti-aliased lineart at 1024px!)
def draw_ink(draw_fn, color_rgb=(11, 13, 19), alpha=1.0, aa_blur=1.1):
    m = Image.new("L", (W, W), 0)
    md = ImageDraw.Draw(m)
    draw_fn(md)
    if aa_blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(aa_blur))
    if alpha < 0.999:
        m = m.point(lambda p: int(p * alpha))
    solid = Image.new("RGBA", (W, W), color_rgb + (255,))
    face_img.paste(solid, (0, 0), m)

# Subtle sleek lower-eyelid cold anime shadow crease
for sign in (-1, 1):
    c_pts = spline2d([(CX + sign * dx, dy) for dx, dy in [(24, 715), (48, 711.5), (78, 712.5), (98, 717)]], 5)
    draw_ink(lambda d, p=c_pts: d.line(Lpts(p), fill=255, width=4), color_rgb=(88, 60, 46), alpha=0.68, aa_blur=1.3)

# (E) THICK STERN STRAIGHT DARK-BLACK ROB LUCCI EYEBROWS
for sign in (-1, 1):
    brow_top = spline2d([(CX+sign*12, 749), (CX+sign*52, 755), (CX+sign*96, 764), (CX+sign*112, 757)], 5)
    brow_bot = spline2d([(CX+sign*112, 757), (CX+sign*92, 752), (CX+sign*48, 744), (CX+sign*11, 738)], 5)
    brow_poly = brow_top + brow_bot
    draw_ink(lambda d, p=brow_poly: d.polygon(Lpts(p), fill=255), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=1.1)
    # Crisp vertical glabella furrow between eyebrows
    draw_ink(lambda d, s=sign: d.line(Lpts([(CX+s*6.2, 737), (CX+s*7.5, 753)]), fill=255, width=4),
             color_rgb=(106, 72, 54), alpha=0.72, aa_blur=1.4)

# (F) CRISP NOSE BRIDGE INK ACCENT, NOSTRILS & STOIC COLD MOUTH LINE
draw_ink(lambda d: d.line(Lpts([(CX-12, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(78, 50, 38), alpha=0.80, aa_blur=1.1)
draw_ink(lambda d: d.line(Lpts([(CX+12, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(78, 50, 38), alpha=0.80, aa_blur=1.1)
# Delicate anime nose ridge shadow line on viewer-left side
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-6, 724), (CX-5.5, 696), (CX-8.5, 667)], 4)), fill=255, width=4),
         color_rgb=(112, 76, 56), alpha=0.45, aa_blur=2.0)

# Stoic deadly-calm cold anime mouth line (bold crisp line + tiny confident corner pinch!)
mouth_pts = spline2d([
    (CX - 40, 629.2),
    (CX - 22, 633.6),
    (CX,      632.8),
    (CX + 22, 633.6),
    (CX + 40, 629.2),
], 6)
draw_ink(lambda d: d.line(Lpts(mouth_pts), fill=255, width=9), color_rgb=(42, 24, 20), alpha=0.96, aa_blur=1.0)
# Subtle warm lower lip shadow line right below mouth
lip_pts = spline2d([(CX - 18, 622.6), (CX, 620.8), (CX + 18, 622.6)], 5)
draw_ink(lambda d: d.line(Lpts(lip_pts), fill=255, width=6), color_rgb=(116, 78, 58), alpha=0.72, aa_blur=1.8)

# (G) ICONIC CANON CP0 ROB LUCCI GOATEE & BEARD (smooth spline hand-inked curves, ZERO angular blocks!)
# 1. Sleek tapered dark-black split goatee framing mouth corners + crisp thin mustache
for sign in (-1, 1):
    outer_c = spline2d([
        (CX + sign * 2.8,  645.2),
        (CX + sign * 22.0, 645.8),
        (CX + sign * 40.5, 641.2),
        (CX + sign * 49.5, 631.5),
        (CX + sign * 48.0, 608.0),
        (CX + sign * 44.0, 586.0),
        (CX + sign * 35.0, 577.2),
        (CX + sign * 19.5, 575.8),
    ], 6)
    inner_c = spline2d([
        (CX + sign * 17.5, 581.5),
        (CX + sign * 31.0, 584.5),
        (CX + sign * 36.8, 593.0),
        (CX + sign * 40.2, 613.0),
        (CX + sign * 40.8, 629.0),
        (CX + sign * 34.0, 636.8),
        (CX + sign * 18.0, 639.8),
        (CX + sign * 3.0,  639.6),
    ], 6)
    draw_ink(lambda d, p=outer_c + inner_c: d.polygon(Lpts(p), fill=255), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=1.0)

# 2. Iconic narrow vertical tapered center chin goatee point (razor-sleek Toei CP0 taper!)
cg_r = spline2d([(CX + 6.4, 616.5), (CX + 8.0, 594.0), (CX + 8.2, 570.0), (CX + 5.2, 546.0), (CX, 524.0)], 5)
cg_l = spline2d([(CX, 524.0), (CX - 5.2, 546.0), (CX - 8.2, 570.0), (CX - 8.0, 594.0), (CX - 6.4, 616.5)], 5)
draw_ink(lambda d: d.polygon(Lpts(cg_r + cg_l), fill=255), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=0.9)

# 3. Sleek razor-trimmed sideburns connecting smoothly into thin curved jawline beard straps!
for sign in (-1, 1):
    # Slightly tucked inside jaw UV boundary so clean thin strap hugs visible lower jawline gracefully!
    jb_in = spline2d([
        (CX + sign * 168, 766),
        (CX + sign * 161, 712),
        (CX + sign * 159, 650),
        (CX + sign * 155, 612),
        (CX + sign * 130, 580),
        (CX + sign * 94,  560),
        (CX + sign * 52,  549),
        (CX + sign * 28,  546),
    ], 6)
    jb_out = spline2d([
        (CX + sign * 26,  540),
        (CX + sign * 58,  540),
        (CX + sign * 105, 550),
        (CX + sign * 145, 571),
        (CX + sign * 172, 606),
        (CX + sign * 179, 648),
        (CX + sign * 182, 714),
        (CX + sign * 184, 766),
    ], 6)
    draw_ink(lambda d, p=jb_in + jb_out: d.polygon(Lpts(p), fill=255), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=1.1)

# Clean crisp dark eye-socket rim line (prevents pale seam next to separate eye strip)
for sign in (-1, 1):
    rim_u = spline2d([(CX + sign * 23, 732.5), (CX + sign * 62, 737.5), (CX + sign * 102, 731.5)], 5)
    draw_ink(lambda d, p=rim_u: d.line(Lpts(p), fill=255, width=7), color_rgb=(9, 10, 16), alpha=1.0, aa_blur=0.9)

# (H) COLD PIERCING STEEL-ONYX ANIME EYE STRIP (orig ox=[2..63], oy=[518..758])
# Low ox = UPPER EYELID, high ox = LOWER EYELID; low oy = inner corner, high oy = outer corner!
eye_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ed = ImageDraw.Draw(eye_layer)
ex0, ey0 = L(0, 514)
ex1, ey1 = L(64, 762)
# Crisp bright anime white sclera
ed.rectangle([ex0, ey0, ex1, ey1], fill=(242, 245, 252, 255))
# Subtle cool slate upper-eyelid shadow band across top of sclera
for s in range(18):
    t = s / 17.0
    xx = 4 + t * 22
    c = (int(164 + 78 * t), int(174 + 71 * t), int(196 + 56 * t), 255)
    ed.rectangle([L(xx, 514), L(xx + 1.6, 762)], fill=c)

# Piercing cold dark steel-onyx iris positioned cleanly centered in the eye slit so pupil + catchlight POP!
icx, icy = 30.8, 628.0
rx, ry = 18.2, 25.0
# Crisp dark outer limbal ring
ed.ellipse([L(icx - rx, icy - ry), L(icx + rx, icy + ry)], fill=(9, 11, 17, 255))
# Cool steel-onyx iris base
ed.ellipse([L(icx - rx*0.83, icy - ry*0.83), L(icx + rx*0.83, icy + ry*0.83)], fill=(54, 66, 88, 255))
# Luminous cool slate-silver lower anime crescent glow (reads unmistakably even at gameplay distance!)
ed.ellipse([L(icx - rx*0.18, icy - ry*0.66), L(icx + rx*0.76, icy + ry*0.66)], fill=(128, 148, 182, 255))
# Deep cold upper iris shadow under heavy lid
ed.ellipse([L(icx - rx*0.83, icy - ry*0.78), L(icx + rx*0.02, icy + ry*0.78)], fill=(20, 25, 36, 255))
# Razor-sharp jet-black cold pupil
prx, pry = rx * 0.43, ry * 0.43
ed.ellipse([L(icx - prx, icy - pry), L(icx + prx, icy + pry)], fill=(5, 6, 10, 255))
# Bold razor-sharp bright white anime specular pinpoint highlight!
ed.ellipse([L(icx - 11.2, icy - 14.8), L(icx - 1.8, icy - 1.8)], fill=(255, 255, 255, 255))
# Crisp tiny lower counter-glint
ed.ellipse([L(icx + 6.5, icy + 6.5), L(icx + 11.0, icy + 12.6)], fill=(228, 238, 254, 235))

# Sleek heavy jet-black manga upper & crisp lower eyelash borders
upper_lash = [(0, 514), (24, 514), (21, 529), (14, 554), (11, 594), (9, 636), (11, 682), (14, 718), (22, 756), (0, 756)]
ed.polygon(Lpts(upper_lash), fill=(8, 9, 14, 255))
lower_lash = [(64, 514), (45, 514), (42, 548), (54, 592), (56.5, 642), (52, 696), (40, 732), (24, 756), (64, 756)]
ed.polygon(Lpts(lower_lash), fill=(15, 17, 25, 255))

eye_mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(eye_mask).rectangle([L(0, 514), L(63, 760)], fill=255)
eye_layer = eye_layer.filter(ImageFilter.GaussianBlur(0.8))
face_img.paste(eye_layer, (0, 0), eye_mask)

face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out['face']!r})


# =========================================================================
# 2. TAILORED PURE-WHITE CP0 SUIT TEXTURE (remapped Sanji suit quadrant)
# =========================================================================
sanji = Image.open({sanji_src!r}).convert("RGBA")
sw, sh = sanji.size
scrop = sanji.crop((int(sw*0.5), int(sh*0.5), sw, sh)).resize((W, W), Image.LANCZOS)
sarr = np.array(scrop, dtype=np.float32)

# Helper: original Sanji 1024x1024 coords (ox in [512..1024], oy in [512..1024]) -> 2048x2048 crop coords
def S(ox, oy):
    return ((ox - 512.0) / 512.0 * W, (oy - 512.0) / 512.0 * W)

def Sbox(x0, y0, x1, y1):
    p0, p1 = S(x0, y0), S(x1, y1)
    return (int(round(p0[0])), int(round(p0[1])), int(round(p1[0])), int(round(p1[1])))

# Extract subtle normalized cloth-fold luminance detail from Sanji's dark suit!
slum = 0.299 * sarr[:, :, 0] + 0.587 * sarr[:, :, 1] + 0.114 * sarr[:, :, 2]
# Normalize cloth fold signal around local suit brightness (~26..48 in Sanji's black suit)
fold = np.clip((slum - 20.0) / 28.0, 0.0, 1.0)
fold_img = Image.fromarray((fold * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.5))
fold = np.array(fold_img, dtype=np.float32) / 255.0

# Start canvas with crisp snow-white CP0 tailored wool modulated by subtle cool-slate anime folds!
# Base crisp snow-white CP0 tailored wool w/ richer cool-slate anime cloth-fold contrast (never blown-out flat!)
suit_arr = np.zeros((W, W, 3), dtype=np.float32)
suit_arr[:, :, 0] = 190.0 + fold * 48.0
suit_arr[:, :, 1] = 198.0 + fold * 43.0
suit_arr[:, :, 2] = 214.0 + fold * 32.0

suit_img = Image.fromarray(np.clip(suit_arr, 0, 255).astype(np.uint8), "RGB")
sd = ImageDraw.Draw(suit_img)

# Crisp delicate pale-slate vertical tailored pinstripe ink lines across trousers, jacket & sleeves
stripe_col = (164, 175, 196)
# Trousers: ox=515..670, oy=512..876
for ox in np.arange(520, 668, 7.5):
    sd.line([S(ox, 512), S(ox, 876)], fill=stripe_col, width=2)
# Crisp tailored center pleat crease & knee anime shading on trousers
for ox_c in (558, 622):
    sd.line([S(ox_c, 514), S(ox_c, 872)], fill=(128, 140, 164), width=4)
# Crisp ankle hem crease & cuff line at oy=520..532
sd.line([S(516, 526), S(668, 526)], fill=(112, 124, 148), width=5)
# Subtle vertical knee fold ink lines
for ky in (654, 665):
    sd.line([S(545, ky), S(588, ky+4)], fill=(134, 146, 170), width=4)
    sd.line([S(610, ky+3), S(648, ky-3)], fill=(134, 146, 170), width=4)

# Jacket Torso: ox=672..962, oy=512..794
for ox in np.arange(678, 958, 8.0):
    sd.line([S(ox, 512), S(ox, 794)], fill=stripe_col, width=2)
# Clean away Sanji's two yellow single-breasted button blobs painted at ox~770, oy~566 & 624
for by in (566, 624):
    sd.ellipse([S(754, by-15), S(786, by+15)], fill=(230, 235, 244))
# Crisp anime tailored double-breasted placket seam & vertical side darts
sd.line([S(752, 514), S(752, 650)], fill=(116, 128, 152), width=5)
sd.line([S(790, 514), S(790, 650)], fill=(116, 128, 152), width=5)
# Side waist darts & subtle hip pocket flap ink lines
for px0, px1 in [(695, 738), (804, 847)]:
    sd.rectangle([S(px0, 560), S(px1, 574)], fill=(204, 212, 228), outline=(116, 128, 152), width=4)
# Crisp subtle lower jacket hem seam
sd.line([S(674, 520), S(958, 520)], fill=(118, 130, 154), width=5)
# Back center vent seam (ox~885)
sd.line([S(886, 512), S(886, 612)], fill=(124, 136, 160), width=4)
# Haloless soft under-arm & inner-thigh cel shadow planes
suit_rgba = suit_img.convert("RGBA")
for sx in (684, 862, 948):
    paste_soft_patch(suit_rgba, lambda d, x=sx: d.rectangle([S(x-10, 514), S(x+10, 780)], fill=255),
                     (148, 160, 186), blur_px=22, alpha_scale=0.45)
paste_soft_patch(suit_rgba, lambda d: d.rectangle([S(582, 660), S(602, 872)], fill=255),
                 (150, 162, 188), blur_px=22, alpha_scale=0.42)
paste_soft_patch(suit_rgba, lambda d: d.rectangle([S(518, 512), S(536, 872)], fill=255),
                 (156, 168, 194), blur_px=20, alpha_scale=0.36)
suit_img = suit_rgba.convert("RGB")
sd = ImageDraw.Draw(suit_img)

# Sleeves: ox=514..738, oy=880..1022
for oy in np.arange(886, 1020, 8.0):
    sd.line([S(514, oy), S(738, oy)], fill=stripe_col, width=2)
# Clean Sanji's painted cuff buttons (we sculpt real metallic gold 3D buttons!)
sd.rectangle([S(690, 895), S(734, 924)], fill=(232, 236, 245))
# Crisp elbow crease fold & sleeve cuff trim line (antique gold thin band + crisp ink edge)
sd.line([S(616, 890), S(616, 1014)], fill=(138, 150, 174), width=5)
sd.line([S(722, 882), S(722, 1020)], fill=(96, 108, 132), width=5)
sd.rectangle([S(712, 882), S(718, 1020)], fill=(208, 164, 52))

# Dress Shirt UV fallback region (keep snow-white so NO black spills onto Sanji upper shoulder suit UVs; 3D Black Collar & V-Bib sit cleanly in V-opening!)
sd.rectangle(Sbox(672, 714, 812, 872), fill=(238, 242, 249))
sd.line([S(680, 842), S(802, 842)], fill=(158, 170, 194), width=5)
sd.line([S(766, 725), S(796, 820)], fill=(158, 170, 194), width=4)

# Original loose collar tie-loop UV strips on far right (ox=954..1024, oy=520..792):
sd.rectangle(Sbox(954, 520, 1024, 792), fill=(238, 242, 249))
# Keep only central lower tie-blade fallback strip (ox=992..1024, oy=690..790) deep crimson!
sd.rectangle(Sbox(992, 690, 1024, 790), fill=(122, 14, 30))

# Dress Shoes (blue islands in grid: ox=805..948, oy=794..872 & sole strips ox=724..858, oy=868..914)
sd.rectangle(Sbox(804, 794, 956, 872), fill=(22, 25, 34))
# Subtle crisp anime polished leather highlight on shoe toe cap
shoe_hl = Image.new("RGBA", (W, W), (0, 0, 0, 0))
shld = ImageDraw.Draw(shoe_hl)
shld.ellipse([S(818, 812), S(888, 846)], fill=(62, 72, 92, 155))
shld.ellipse([S(826, 818), S(862, 834)], fill=(108, 122, 148, 120))
shoe_hl = shoe_hl.filter(ImageFilter.GaussianBlur(10))
suit_img = Image.alpha_composite(suit_img.convert("RGBA"), shoe_hl).convert("RGB")
sd = ImageDraw.Draw(suit_img)
# Shoe stitching / welt / sole strips
sd.rectangle(Sbox(722, 868, 860, 914), fill=(14, 16, 22))
sd.line([S(722, 888), S(860, 888)], fill=(52, 58, 72), width=3)
sd.rectangle(Sbox(740, 914, 830, 926), fill=(18, 20, 28))

# Bare Neck UV islands (ox=738..850, oy=920..1024) -> match exact lifted Law face skin seamlessly!
sd.rectangle(Sbox(738, 922, 854, 1024), fill=SKIN_CHEEK)
neck_rgba = suit_img.convert("RGBA")
paste_soft_patch(neck_rgba, lambda d: d.polygon([S(740, 924), S(852, 924), S(852, 962), S(740, 962)], fill=255),
                 SKIN_JAW, blur_px=18, alpha_scale=0.80)
paste_soft_patch(neck_rgba, lambda d: d.line([S(774, 928), S(792, 1018)], fill=255, width=14),
                 SKIN_SHAD, blur_px=16, alpha_scale=0.58)
paste_soft_patch(neck_rgba, lambda d: d.line([S(812, 928), S(802, 1018)], fill=255, width=14),
                 SKIN_SHAD, blur_px=16, alpha_scale=0.58)
suit_img = neck_rgba.convert("RGB")

suit_img.resize((1024, 1024), Image.LANCZOS).save({out['suit']!r})


# =========================================================================
# 3. SLEEK MATTE-BLACK FITTED LEATHER GLOVES (dedicated hand material!)
# =========================================================================
gw = 512
glove_src = sanji.crop((int(sw*0.5), int(sh*0.5), sw, sh)).resize((gw, gw), Image.LANCZOS)
garr = np.array(glove_src, dtype=np.float32)
glum = (0.299*garr[:,:,0] + 0.587*garr[:,:,1] + 0.114*garr[:,:,2]) / 255.0
# Map skin finger shading cleanly to sleek charcoal-black leather (#11141C -> #303748)
glv = np.zeros((gw, gw, 3), dtype=np.float32)
glv[:,:,0] = 15.0 + glum * 30.0
glv[:,:,1] = 18.0 + glum * 33.0
glv[:,:,2] = 25.0 + glum * 41.0
g_img = Image.fromarray(np.clip(glv, 0, 255).astype(np.uint8), "RGB")
gd = ImageDraw.Draw(g_img)
# Subtle tailored three-line dorsal stitching accents on glove back island
for dx in (-10, 0, 10):
    gd.line([(int(gw*0.76)+dx, int(gw*0.72)), (int(gw*0.76)+dx, int(gw*0.84))], fill=(58, 66, 84), width=1)
g_img.save({out['glove']!r})


# =========================================================================
# 4. LUSH WAVY JET-BLACK ANIME HAIR TEXTURE (u=across, v=root->tip)
# =========================================================================
hw = 512
hair_arr = np.zeros((hw, hw, 3), dtype=np.float32)
yy, xx = np.mgrid[0:hw, 0:hw].astype(np.float32) / hw  # yy=0 top(root), yy=1 bottom(tip)
# Deep ink-black base (#0A0C13)
strand_wave = (
    0.50 * np.sin(xx * math.pi * 16.0 + np.sin(yy * math.pi * 4.0) * 0.7)
    + 0.30 * np.sin(xx * math.pi * 34.0 - yy * 3.0)
    + 0.20 * np.cos(xx * math.pi * 6.0)
)
strand_n = np.clip(strand_wave * 0.5 + 0.5, 0.0, 1.0)
# Soft anime cool slate-blue specular halo band around upper-mid wave (yy ~ 0.28 and subtle second @ 0.62)
halo1 = np.exp(-((yy - 0.28 - 0.04*np.sin(xx*math.pi*6.0)) / 0.075) ** 2) * (0.45 + 0.55 * strand_n)
halo2 = np.exp(-((yy - 0.64 + 0.03*np.cos(xx*math.pi*8.0)) / 0.065) ** 2) * (0.35 + 0.65 * strand_n) * 0.55
# Edge ambient darkening along strand borders (xx near 0 or 1)
edge_ao = 0.68 + 0.32 * np.sin(xx * math.pi) ** 0.5
# Slight root darkening (under hat brim)
root_ao = np.clip(0.55 + yy * 2.2, 0.55, 1.0)

base_r = (9.0  + strand_n * 7.5  + halo1 * 18.0 + halo2 * 11.0) * edge_ao * root_ao
base_g = (11.0 + strand_n * 9.0  + halo1 * 24.0 + halo2 * 15.0) * edge_ao * root_ao
base_b = (16.0 + strand_n * 12.5 + halo1 * 38.0 + halo2 * 23.0) * edge_ao * root_ao
hair_arr[:,:,0] = np.clip(base_r, 0, 255)
hair_arr[:,:,1] = np.clip(base_g, 0, 255)
hair_arr[:,:,2] = np.clip(base_b, 0, 255)
Image.fromarray(hair_arr.astype(np.uint8), "RGB").save({out['hair']!r})


# =========================================================================
# 5. CP0 WHITE ADMIRAL SHOULDER COAT TEXTURE (u=across, v=0 hem -> v=1 shoulder)
# =========================================================================
cw = 1024
cyy, cxx = np.mgrid[0:cw, 0:cw].astype(np.float32) / cw  # cyy=0 shoulder(v=1), cyy=1 bottom hem(v=0)
# Bold crisp vertical anime drapery fold shadows (7 pleats matching geometry!)
pleat = 0.5 + 0.5 * np.cos((cxx - 0.5) * math.pi * 14.0)
pleat_depth = 0.35 + 0.65 * (cyy ** 0.62)
shade = 1.0 - (1.0 - pleat) * 0.24 * pleat_depth
# Subtle upper collar AO shadow + soft lower gravity gradient
collar_ao = (0.82 + 0.18 * np.clip(cyy / 0.18, 0.0, 1.0)) * (1.0 - 0.06 * cyy)
cr = 238.0 * shade * collar_ao
cg = 242.0 * (shade + 0.025*(1-shade)) * collar_ao
cb = 250.0 * (shade + 0.08*(1-shade)) * collar_ao
cape_arr = np.stack([cr, cg, cb], axis=-1)
cape_img = Image.fromarray(np.clip(cape_arr, 0, 255).astype(np.uint8), "RGB")
cd = ImageDraw.Draw(cape_img)
# Subtle vertical ink-crease lines inside deep pleat valleys
for k in range(1, 14, 2):
    px = int((k / 14.0) * cw)
    cd.line([(px, int(cw*0.14)), (px, int(cw*0.885))], fill=(142, 156, 182), width=4)
# Delicate vertical tailored pinstripes
for px in range(8, cw, 16):
    cd.line([(px, 0), (px, int(cw*0.885))], fill=(204, 212, 228), width=1)
# Regal CP0 bottom hem trim bands (cyy = 0.885 .. 1.00): antique gold -> deep navy -> antique gold!
cd.rectangle([(0, int(cw*0.883)), (cw, int(cw*0.898))], fill=(214, 168, 52))
cd.rectangle([(0, int(cw*0.898)), (cw, int(cw*0.903))], fill=(18, 22, 34))
cd.rectangle([(0, int(cw*0.903)), (cw, int(cw*0.962))], fill=(16, 24, 44))
# Crisp gold geometric diamond filigree inside the navy band
for gx in range(24, cw, 48):
    gy = int(cw * 0.932)
    cd.polygon([(gx, gy-11), (gx+11, gy), (gx, gy+11), (gx-11, gy)], fill=(222, 178, 62))
cd.rectangle([(0, int(cw*0.962)), (cw, int(cw*0.967))], fill=(18, 22, 34))
cd.rectangle([(0, int(cw*0.967)), (cw, cw)], fill=(216, 172, 56))
# Crisp navy+gold vertical front opening border edges
bw = int(cw * 0.022)
for bx0, bx1 in [(0, bw), (cw - bw, cw)]:
    cd.rectangle([(bx0, 0), (bx1, int(cw*0.903))], fill=(214, 168, 52))
    cd.rectangle([(bx0 + (bw-6 if bx0==0 else 0), 0), (bx0 + (bw if bx0==0 else 6), int(cw*0.903))], fill=(18, 26, 46))
cape_img.save({out['cape']!r})


# =========================================================================
# 6. PURE-WHITE CP0 TOP HAT TEXTURE (pearl-slate felt shading, never flat white!)
# =========================================================================
htw = 512
hyy, hxx = np.mgrid[0:htw, 0:htw].astype(np.float32) / htw
felt = 0.5 + 0.5 * np.cos(hxx * math.pi * 4.0)
hat_s = 0.87 + 0.09 * np.sin(hyy * math.pi * 0.85) - 0.10 * np.clip((hyy - 0.62)/0.38, 0, 1)
hat_s -= (1.0 - felt) * 0.075
hr = np.clip(238.0 * hat_s, 0, 255)
hg = np.clip(242.0 * (hat_s + 0.015), 0, 255)
hb = np.clip(250.0 * (hat_s + 0.042), 0, 255)
hat_img = Image.fromarray(np.stack([hr, hg, hb], axis=-1).astype(np.uint8), "RGB")
hd = ImageDraw.Draw(hat_img)
hd.line([(0, int(htw*0.04)), (htw, int(htw*0.04))], fill=(176, 188, 208), width=4)
hat_img.save({out['hat']!r})


# =========================================================================
# 7. HATTORI THE WHITE PIGEON FEATHER TEXTURE
# =========================================================================
pw = 512
pyy, pxx = np.mgrid[0:pw, 0:pw].astype(np.float32) / pw
p_ao = 0.78 + 0.20 * (1.0 - pyy ** 1.15)
pr = 240.0 * p_ao
pg = 244.0 * p_ao
pb = 250.0 * np.clip(p_ao + 0.045, 0, 1)
p_img = Image.fromarray(np.stack([pr, pg, pb], axis=-1).astype(np.uint8), "RGB")
pd = ImageDraw.Draw(p_img)
for row in range(5, 19):
    ry = int(row * pw / 20.0)
    off = 16 if row % 2 else 0
    for rx in range(off, pw + 32, 32):
        pd.arc([(rx - 18, ry - 10), (rx + 18, ry + 14)], 15, 165, fill=(182, 192, 210), width=3)
p_img.save({out['hattori']!r})


# =========================================================================
# 8. DEEP-CRIMSON SILK NECKTIE TEXTURE (rich aristocratic burgundy-crimson!)
# =========================================================================
tw = 256
tie_img = Image.new("RGB", (tw, tw), (142, 14, 32))
td = ImageDraw.Draw(tie_img)
for k in range(-tw, tw * 2, 16):
    td.line([(k, 0), (k + tw, tw)], fill=(86, 6, 18), width=5)
    td.line([(k + 6, 0), (k + tw + 6, tw)], fill=(176, 22, 46), width=2)
tarr = np.array(tie_img, dtype=np.float32)
tx = np.linspace(-1, 1, tw)[None, :, None]
tarr *= (0.68 + 0.32 * (1.0 - tx**2))
Image.fromarray(np.clip(tarr, 0, 255).astype(np.uint8), "RGB").save({out['tie']!r})

print("[lucci_v2] Painted all 8 textures successfully.")
"""
    run_sys_python(py_code)
    return out


# ------------------------------------------------------------------ Material Builders

def load_packed_image(filepath: str, name: str) -> bpy.types.Image:
    img = bpy.data.images.load(filepath, check_existing=False)
    img.name = name
    img.colorspace_settings.name = "sRGB"
    img.pack()
    return img


def make_tex_mat(name: str, img_path: str, img_name: str, roughness: float = 0.72,
                 metallic: float = 0.0, specular: float = 0.22,
                 double_sided: bool = False) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = load_packed_image(img_path, img_name)
    tex.extension = "EXTEND"
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_solid_mat(name: str, hex_col: str, roughness: float = 0.65,
                   metallic: float = 0.0, specular: float = 0.25,
                   double_sided: bool = False, emission_hex: str | None = None,
                   emission_strength: float = 0.0) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission_hex and emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_lin(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_outline_mat(name: str = "Lucci_Base_Outline", hex_col: str = "#141020") -> bpy.types.Material:
    """Crisp manga ink outline material matching UniversalAnimeModelLoader.ts convention."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ------------------------------------------------------------------ Mesh & Skinning Helpers

def set_smooth(obj: bpy.types.Object) -> None:
    me = obj.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()


def create_mesh_in_armature(name: str, bm: bmesh.types.BMesh, arm: bpy.types.Object,
                            mat: bpy.types.Material, smooth: bool = True) -> bpy.types.Object:
    """Create mesh object from world-space bmesh vertices, parented cleanly under `arm`."""
    inv_arm = arm.matrix_world.inverted()
    for v in bm.verts:
        v.co = inv_arm @ v.co
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    obj.data.materials.append(mat)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    if smooth:
        set_smooth(obj)
    return obj


def assign_single_bone_weight(obj: bpy.types.Object, bone_name: str) -> None:
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    if all_idx:
        vg.add(all_idx, 1.0, "REPLACE")


def transfer_weights_kdtree(target: bpy.types.Object, source: bpy.types.Object,
                            k: int = 4, power: float = 2.0,
                            allowed_bones: set[str] | None = None) -> None:
    """Transfer smooth normalized skin weights from `source` to `target` in world space."""
    smw = source.matrix_world
    tmw = target.matrix_world
    s_verts = source.data.vertices
    kd = KDTree(len(s_verts))
    for i, v in enumerate(s_verts):
        kd.insert(smw @ v.co, i)
    kd.balance()

    src_names = [g.name for g in source.vertex_groups]
    target.vertex_groups.clear()
    vg_map: dict[str, bpy.types.VertexGroup] = {}

    def get_vg(bn: str) -> bpy.types.VertexGroup:
        g = vg_map.get(bn)
        if g is None:
            g = target.vertex_groups.new(name=bn)
            vg_map[bn] = g
        return g

    for tv in target.data.vertices:
        tw = tmw @ tv.co
        hits = kd.find_n(tw, k)
        acc: dict[str, float] = {}
        for _, idx, dist in hits:
            inv_d = 1.0 / (max(dist, 1e-5) ** power)
            sv = s_verts[idx]
            for ge in sv.groups:
                bn = src_names[ge.group]
                if allowed_bones is not None and bn not in allowed_bones:
                    continue
                acc[bn] = acc.get(bn, 0.0) + ge.weight * inv_d
        if not acc:
            get_vg("Body_Chest_04").add([tv.index], 1.0, "REPLACE")
            continue
        # Keep top 4 influences (glTF hardware skinning limit!)
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(w for _, w in top)
        for bn, w in top:
            get_vg(bn).add([tv.index], w / tot, "REPLACE")


def add_inverted_hull_outline(src_obj: bpy.types.Object, thickness_m: float,
                              outline_mat: bpy.types.Material,
                              arm: bpy.types.Object,
                              vert_filter=None) -> bpy.types.Object:
    """Create a reversed-winding inverted-hull `*Outline*` mesh matching world-meter thickness."""
    me_copy = src_obj.data.copy()
    me_copy.name = f"{src_obj.name}_Outline"
    out_obj = bpy.data.objects.new(me_copy.name, me_copy)
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    # Copy vertex groups & weights exactly so outline deforms identically!
    for vg in src_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)
    for v in src_obj.data.vertices:
        for ge in v.groups:
            out_obj.vertex_groups[ge.group].add([v.index], ge.weight, "REPLACE")

    # Compute world-space averaged smooth normals (welded by position to prevent UV seam splits!)
    mw = src_obj.matrix_world
    inv_mw = mw.inverted()
    scale_est = mw.to_scale()
    avg_scale = (abs(scale_est.x) + abs(scale_est.y) + abs(scale_est.z)) / 3.0
    bm = bmesh.new()
    bm.from_mesh(me_copy)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    # Optional face mask (e.g. skip eyes / front nose tip on head outline!)
    if vert_filter is not None:
        keep_v = {v.index for v in bm.verts if vert_filter(mw @ v.co, v)}
        del_faces = [f for f in bm.faces if any(v.index not in keep_v for v in f.verts)]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")
            bm.verts.ensure_lookup_table()

    # Group coincident vertices so split UV islands expand smoothly together
    pos_normals: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * 2000)), int(round(w.y * 2000)), int(round(w.z * 2000)))
        wn = (mw.to_3x3() @ v.normal)
        if wn.length > 1e-8:
            wn.normalize()
        if key in pos_normals:
            pos_normals[key] += wn
        else:
            pos_normals[key] = wn.copy()
    for k in pos_normals:
        if pos_normals[k].length > 1e-8:
            pos_normals[k].normalize()

    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * 2000)), int(round(w.y * 2000)), int(round(w.z * 2000)))
        wn = pos_normals[key]
        v.co = inv_mw @ (w + wn * thickness_m)

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me_copy)
    bm.free()

    me_copy.materials.clear()
    me_copy.materials.append(outline_mat)
    set_smooth(out_obj)

    mod = out_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return out_obj


def add_lofted_ribbon(bm: bmesh.types.BMesh, uv_layer, spine: list[Vector],
                      widths: list[float], depths: list[float],
                      normal_hint: Vector, n_sides: int = 8,
                      crescent: float = 0.35, cap_tip: bool = True) -> None:
    """Add a smooth tapered convex-crescent anime hair strand along `spine` with continuous UV."""
    n = len(spine)
    rings: list[list[bmesh.types.BMVert]] = []
    # Compute smooth parallel-transport-ish frame along spine
    prev_up = normal_hint.normalized()
    for i in range(n):
        if i == 0:
            tang = (spine[1] - spine[0]).normalized()
        elif i == n - 1:
            tang = (spine[-1] - spine[-2]).normalized()
        else:
            tang = (spine[i + 1] - spine[i - 1]).normalized()
        # Outward normal perpendicular to tangent
        out = prev_up - tang * prev_up.dot(tang)
        if out.length < 1e-4:
            out = Vector((0, -1, 0)) - tang * Vector((0, -1, 0)).dot(tang)
        out.normalize()
        prev_up = out
        side = tang.cross(out).normalized()

        w = widths[i]
        d = depths[i]
        if i == n - 1 and cap_tip:
            tip_v = bm.verts.new(spine[i])
            rings.append([tip_v])
            continue
        ring = []
        for s in range(n_sides):
            ang = 2.0 * math.pi * s / n_sides
            sx = math.cos(ang) * w
            sy = math.sin(ang) * d
            # Anime diamond-crescent profile: crisp outer ridge, subtly cupped inner face
            if math.sin(ang) > 0:
                sy *= 1.18
            else:
                sy *= (1.0 - crescent)
            # Slight ridge crest at top center
            p = spine[i] + side * sx + out * sy
            ring.append(bm.verts.new(p))
        rings.append(ring)

    # Connect rings with quads/tris + clean UV (u=across strand, v=1 root -> 0 tip)
    for i in range(n - 1):
        v0 = 1.0 - (i / float(n - 1))
        v1 = 1.0 - ((i + 1) / float(n - 1))
        r0, r1 = rings[i], rings[i + 1]
        if len(r1) == 1:
            tip = r1[0]
            for s in range(n_sides):
                sn = (s + 1) % n_sides
                try:
                    f = bm.faces.new((r0[s], r0[sn], tip))
                    u0 = s / float(n_sides)
                    u1 = (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (0.5 * (u0 + u1), v1)
                except ValueError:
                    pass
        else:
            for s in range(n_sides):
                sn = (s + 1) % n_sides
                try:
                    f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                    u0 = s / float(n_sides)
                    u1 = (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u0, v1)
                except ValueError:
                    pass
    # Cap root cleanly
    if len(rings[0]) >= 3:
        try:
            f = bm.faces.new(list(reversed(rings[0])))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 1.0)
        except ValueError:
            pass


def add_tube(bm: bmesh.types.BMesh, pts: list[Vector], radii: list[float],
             n_sides: int = 10, cap_ends: bool = True, uv_layer=None) -> None:
    """Create a smooth rounded tube along `pts`."""
    n = len(pts)
    rings = []
    ref = Vector((0, 0, 1))
    for i in range(n):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if abs(t.dot(ref)) > 0.94:
            ref = Vector((1, 0, 0))
        u = (ref - t * ref.dot(t)).normalized()
        v = t.cross(u).normalized()
        ref = u
        r = radii[i]
        ring = [bm.verts.new(pts[i] + (u * math.cos(a) + v * math.sin(a)) * r)
                for a in (2 * math.pi * s / n_sides for s in range(n_sides))]
        rings.append(ring)
    for i in range(n - 1):
        for s in range(n_sides):
            sn = (s + 1) % n_sides
            try:
                f = bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
                if uv_layer is not None:
                    v0, v1 = i / float(n - 1), (i + 1) / float(n - 1)
                    u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass
    if cap_ends:
        try:
            bm.faces.new(list(reversed(rings[0])))
        except ValueError:
            pass
        try:
            bm.faces.new(rings[-1])
        except ValueError:
            pass


def add_ellipsoid(bm: bmesh.types.BMesh, center: Vector, radii: Vector,
                  rot_euler: tuple[float, float, float] = (0, 0, 0),
                  u_seg: int = 16, v_seg: int = 10, uv_layer=None) -> list[bmesh.types.BMVert]:
    """Add a smooth UV-sphere scaled to `radii` and rotated/placed at `center`."""
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((radii.x, radii.y, radii.z, 1.0))
    )
    res = bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0, matrix=mat)
    verts = res["verts"]
    if uv_layer is not None:
        vset = set(verts)
        for f in bm.faces:
            if f.verts[0] in vset:
                for lp in f.loops:
                    lc = mat.inverted() @ lp.vert.co
                    u = 0.5 + math.atan2(lc.x, -lc.y) / (2.0 * math.pi)
                    v = 0.5 + math.asin(max(-1.0, min(1.0, lc.z))) / math.pi
                    lp[uv_layer].uv = (u, v)
    return verts


def make_bvh_world(obj: bpy.types.Object) -> BVHTree:
    mw = obj.matrix_world
    me = obj.data
    me.calc_loop_triangles()
    verts = [mw @ v.co for v in me.vertices]
    tris = [tuple(t.vertices) for t in me.loop_triangles]
    return BVHTree.FromPolygons(verts, tris)


def surface_front_y(bvh: BVHTree, x: float, z: float, fallback_y: float = -0.095) -> float:
    """Raycast from front (-Y) toward +Y onto torso mesh to hug jacket surface accurately."""
    hit, _, _, _ = bvh.ray_cast(Vector((x, -0.60, z)), Vector((0.0, 1.0, 0.0)), 1.0)
    if hit is not None:
        return hit.y
    return fallback_y


def surface_back_y(bvh: BVHTree, x: float, z: float, fallback_y: float = 0.115) -> float:
    hit, _, _, _ = bvh.ray_cast(Vector((x, 0.60, z)), Vector((0.0, -1.0, 0.0)), 1.0)
    if hit is not None:
        return hit.y
    return fallback_y


def surface_top_z(bvh: BVHTree, x: float, y: float, fallback_z: float = 1.60) -> float:
    hit, _, _, _ = bvh.ray_cast(Vector((x, y, 2.20)), Vector((0.0, 0.0, -1.0)), 1.0)
    if hit is not None:
        return hit.z
    return fallback_z


# ------------------------------------------------------------------ Head Grafting (Law -> Sanji)

def extract_law_head_data(law_path: str) -> dict:
    """Load `law_surgeon.glb` temporarily and copy `Object_10` anime face (earrings stripped!)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=law_path)
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.data.pose_position = "REST"
    bpy.context.view_layer.update()

    o10 = bpy.data.objects["Object_10"]
    mw = o10.matrix_world
    bm = bmesh.new()
    bm.from_mesh(o10.data)
    uv_layer = bm.loops.layers.uv.active

    # Delete Law's disconnected gold hoop earrings (all have UV u > 0.65!)
    del_faces = []
    for f in bm.faces:
        if any(lp[uv_layer].uv.x > 0.60 for lp in f.loops):
            del_faces.append(f)
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    # Also remove any loose orphaned vertices
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")

    bm.verts.ensure_lookup_table()
    verts_w = [mw @ v.co for v in bm.verts]
    faces = []
    face_uvs = []
    for f in bm.faces:
        faces.append([v.index for v in f.verts])
        fuv = []
        for lp in f.loops:
            u, v = lp[uv_layer].uv.x, lp[uv_layer].uv.y
            # Remap to dedicated 1024x1024 face map!
            nu = (u - LAW_U0) / (LAW_U1 - LAW_U0)
            nv = (v - LAW_V0) / (LAW_V1 - LAW_V0)
            fuv.append((nu, nv))
        face_uvs.append(fuv)
    bm.free()

    mn = Vector((min(p.x for p in verts_w), min(p.y for p in verts_w), min(p.z for p in verts_w)))
    mx = Vector((max(p.x for p in verts_w), max(p.y for p in verts_w), max(p.z for p in verts_w)))
    return {"verts": verts_w, "faces": faces, "uvs": face_uvs, "min": mn, "max": mx}


def build_grafted_head(head_data: dict, sanji_face_min: Vector, sanji_face_max: Vector,
                       arm: bpy.types.Object, face_mat: bpy.types.Material,
                       skull_mat: bpy.types.Material, beard_mat: bpy.types.Material) -> tuple[bpy.types.Object, dict]:
    """Place Law's real anime head onto Sanji's neck + dark cranium cap + sleek chin goatee tip."""
    l_mn, l_mx = head_data["min"], head_data["max"]
    l_cx = 0.5 * (l_mn.x + l_mx.x)
    l_w = l_mx.x - l_mn.x
    l_d = l_mx.y - l_mn.y
    l_h = l_mx.z - l_mn.z

    s_cx = 0.5 * (sanji_face_min.x + sanji_face_max.x)
    s_w = sanji_face_max.x - sanji_face_min.x
    s_h = sanji_face_max.z - sanji_face_min.z

    # Scale Law's head slightly taller/leaner to match Sanji's tall heroic proportions (~0.205m head height!)
    sx = (s_w * 0.99) / l_w
    sy = sx * 1.03
    sz = (s_h * 0.985) / l_h

    # Seat Law's chin cleanly matching Sanji's original chin Z & front Y (with slight aristocratic poise)
    target_chin_z = sanji_face_min.z + 0.002
    target_front_y = sanji_face_min.y + 0.004

    xformed: list[Vector] = []
    for p in head_data["verts"]:
        nx = s_cx + (p.x - l_cx) * sx
        ny = target_front_y + (p.y - l_mn.y) * sy
        nz = target_chin_z + (p.z - l_mn.z) * sz
        xformed.append(Vector((nx, ny, nz)))

    # Subtle slight jawline angular polish? Law's jaw is ALREADY iconic anime perfection!
    h_mn = Vector((min(p.x for p in xformed), min(p.y for p in xformed), min(p.z for p in xformed)))
    h_mx = Vector((max(p.x for p in xformed), max(p.y for p in xformed), max(p.z for p in xformed)))
    h_cx = 0.5 * (h_mn.x + h_mx.x)
    h_cy = 0.5 * (h_mn.y + h_mx.y)

    # Create face mesh
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    bverts = [bm.verts.new(p) for p in xformed]
    for f_idx, fuv in zip(head_data["faces"], head_data["uvs"]):
        try:
            f = bm.faces.new([bverts[i] for i in f_idx])
            for lp, uv in zip(f.loops, fuv):
                lp[uv_layer].uv = uv
        except ValueError:
            pass
    face_obj = create_mesh_in_armature("Lucci_HeadFace", bm, arm, face_mat, smooth=True)
    assign_single_bone_weight(face_obj, "Head_Face_06")

    # Smooth matte-black inner cranium/back-of-head skull volume closing behind Law's open face shell
    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    head_r_x = (h_mx.x - h_mn.x) * 0.445
    head_r_y = (h_mx.y - h_mn.y) * 0.72
    head_r_z = (h_mx.z - h_mn.z) * 0.495
    skull_center = Vector((h_cx, h_mn.y + (h_mx.y - h_mn.y) * 0.88, h_mn.z + (h_mx.z - h_mn.z) * 0.60))
    verts_sk = add_ellipsoid(bm_sk, skull_center, Vector((head_r_x, head_r_y, head_r_z)), u_seg=22, v_seg=14, uv_layer=uv_sk)
    # Taper lower back occipital gently into the nape of the neck
    for v in verts_sk:
        if v.co.z < skull_center.z:
            t = clamp01((skull_center.z - v.co.z) / head_r_z)
            v.co.x = h_cx + (v.co.x - h_cx) * (1.0 - 0.25 * t)
            if v.co.y < skull_center.y:
                v.co.y += 0.015 * t
    skull_obj = create_mesh_in_armature("Lucci_InnerSkull", bm_sk, arm, skull_mat, smooth=True)
    assign_single_bone_weight(skull_obj, "Head_Face_06")

    # Tiny ultra-sleek tangent pointed chin goatee tuft (enhances profile/3/4 silhouette cleanly!)
    chin_pts = [p for p in xformed if abs(p.x - h_cx) < 0.012 and p.z < h_mn.z + 0.010 and p.y < h_cy]
    chin_tip = min(chin_pts, key=lambda p: p.z) if chin_pts else Vector((h_cx, h_mn.y + 0.018, h_mn.z))
    bm_gt = bmesh.new()
    uv_gt = bm_gt.loops.layers.uv.new("UVMap")
    gt_spine = catmull_rom([
        Vector((h_cx, chin_tip.y + 0.005, chin_tip.z + 0.006)),
        Vector((h_cx, chin_tip.y + 0.000, chin_tip.z - 0.002)),
        Vector((h_cx, chin_tip.y - 0.001, chin_tip.z - 0.010)),
        Vector((h_cx, chin_tip.y + 0.001, chin_tip.z - 0.017)),
    ], samples_per_seg=4)
    n_g = len(gt_spine)
    gt_w = [0.0076 * ((1.0 - i / float(n_g - 1)) ** 0.85) for i in range(n_g)]
    gt_d = [0.0040 * ((1.0 - i / float(n_g - 1)) ** 0.90) for i in range(n_g)]
    add_lofted_ribbon(bm_gt, uv_gt, gt_spine, gt_w, gt_d, Vector((0, -1, 0)), n_sides=8, crescent=0.1, cap_tip=True)
    gt_obj = create_mesh_in_armature("Lucci_ChinGoateeTip", bm_gt, arm, beard_mat, smooth=True)
    assign_single_bone_weight(gt_obj, "Head_Face_06")

    metrics = {
        "min": h_mn,
        "max": h_mx,
        "cx": h_cx,
        "cy": h_cy,
        "w": h_mx.x - h_mn.x,
        "d": h_mx.y - h_mn.y,
        "h": h_mx.z - h_mn.z,
        "eye_z": h_mn.z + (h_mx.z - h_mn.z) * 0.525,
        "brow_z": h_mn.z + (h_mx.z - h_mn.z) * 0.59,
        "hairline_z": h_mn.z + (h_mx.z - h_mn.z) * 0.78,
        "chin_tip": chin_tip,
        "skull_center": skull_center,
        "skull_r": Vector((head_r_x, head_r_y, head_r_z)),
    }
    return face_obj, metrics


# ------------------------------------------------------------------ Lush Wavy Jet-Black Anime Hair

def build_wavy_hair(hm: dict, collar_top_z: float, arm: bpy.types.Object,
                    hair_mat: bpy.types.Material) -> bpy.types.Object:
    """Build Rob Lucci's iconic lush shoulder-length wavy jet-black layered anime locks."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = hm["cx"]
    sc = hm["skull_center"]
    hz = hm["hairline_z"]
    top_z = hm["max"].z - 0.008
    fy = hm["min"].y
    by = sc.y + hm["skull_r"].y
    hw = hm["w"] * 0.5

    def add_wave_strand(ctrl_pts: list[tuple[float, float, float]], w_root: float, w_mid: float,
                        d_mid: float, out_dir: Vector, n_sides: int = 8) -> None:
        pts = catmull_rom([Vector((cx + x, y, z)) for x, y, z in ctrl_pts], samples_per_seg=5)
        n = len(pts)
        widths = []
        depths = []
        for i in range(n):
            t = i / float(n - 1)
            # Smooth lush fullness across mid-length, sharp clean anime point at tip!
            if t < 0.30:
                wt = w_root + (w_mid - w_root) * (t / 0.30)
            else:
                u = (t - 0.30) / 0.70
                wt = w_mid * (1.0 - u ** 1.65)
            dt = d_mid * (0.72 + 0.28 * math.sin(t * math.pi)) * (1.0 - 0.85 * (t ** 2.1))
            widths.append(max(0.001, wt))
            depths.append(max(0.001, dt))
        add_lofted_ribbon(bm, uv_layer, pts, widths, depths, out_dir, n_sides=n_sides, crescent=0.28, cap_tip=True)

    # 1. Center-parted front hairline curtain bangs sweeping WIDE over temples (100% of brows/eyes clear!)
    for s in (-1, 1):
        # Upper outer brow-sweeping curtain lock (slightly tighter on right side s=-1 to clear Hattori!)
        h_clear = 0.91 if s == -1 else 1.0
        add_wave_strand([
            (s * 0.008, fy + 0.018, hz + 0.024),
            (s * 0.054, fy + 0.010, hz + 0.012),
            (s * 0.092, fy + 0.028, hz - 0.026),
            (s * 0.106 * h_clear, fy + 0.060, hz - 0.082),
            (s * 0.120 * h_clear, fy + 0.072, hz - 0.145),
            (s * 0.130 * h_clear, fy + 0.062, hz - 0.205),
            (s * 0.116 * h_clear, fy + 0.048, collar_top_z - 0.068),
        ], 0.015, 0.023, 0.013, Vector((s * 0.72, -0.68, 0.10)))

        # Crisp short loose temple wisp cleanly OUTSIDE eyebrow peak & cheek width (zero face poke-through!)
        add_wave_strand([
            (s * 0.036, fy + 0.008, hz + 0.022),
            (s * 0.074, fy + 0.002, hz + 0.004),
            (s * 0.098, fy + 0.018, hm["brow_z"] - 0.002),
            (s * 0.104, fy + 0.036, hm["eye_z"] - 0.020),
        ], 0.011, 0.012, 0.007, Vector((s * 0.52, -0.84, 0.05)))

        # Tiny aristocratic center-part peak strand tucking neatly from under hat brim (above brows!)
        if s == 1:
            add_wave_strand([
                (0.002, fy + 0.011, hz + 0.021),
                (0.015, fy + 0.004, hz + 0.003),
                (0.026, fy + 0.003, hm["brow_z"] + 0.020),
            ], 0.008, 0.007, 0.005, Vector((0.1, -0.98, 0.05)))

        # 2. Iconic thick S-wave side locks framing ears & jaws, curling lushly over shoulders!
        side_configs = [
            (0.082 * h_clear, fy + 0.056, 0.034 * h_clear, 0.088, 0.029, 0.0),
            (0.088 * h_clear, fy + 0.086, 0.044 * h_clear, 0.108, 0.031, 0.85),
            (0.084 * h_clear, fy + 0.118, 0.042 * h_clear, 0.118, 0.030, 1.6),
            (0.074 * h_clear, fy + 0.148, 0.034 * h_clear, 0.102, 0.028, 2.3),
        ]
        for idx, (x0, y0, swell, drop, wm, ph) in enumerate(side_configs):
            end_z = collar_top_z - drop
            z_span = (top_z - 0.025) - end_z
            ctrl = []
            for k in range(8):
                t = k / 7.0
                zz = (top_z - 0.025) - t * z_span
                # Signature Rob Lucci lush wavy S-curl undulation!
                wave_x = math.sin(t * math.pi * 3.05 + ph) * 0.022 * (0.20 + 0.80 * t) * h_clear
                flare_x = swell * (t ** 0.72) + (0.018 * h_clear if t > 0.70 else 0.0) * ((t - 0.65) / 0.35 if t > 0.65 else 0.0)
                wave_y = math.cos(t * math.pi * 2.6 + ph) * 0.015 * t
                back_sweep = 0.028 * (t ** 1.3)
                xx = s * (x0 + flare_x + wave_x)
                yy = y0 + back_sweep + wave_y
                ctrl.append((xx, yy, zz))
            add_wave_strand(ctrl, wm * 0.76, wm, wm * 0.56, Vector((s * 0.88, 0.25 * idx - 0.25, 0.08)))

        # Outer secondary dynamic wavy anime curl tip locks
        for j, (y_off, drop, swell, ph) in enumerate([(fy + 0.072, 0.056, 0.050 * h_clear, 0.4),
                                                       (fy + 0.112, 0.098, 0.056 * h_clear, 1.9)]):
            end_z = collar_top_z - drop
            ctrl = []
            for k in range(7):
                t = k / 6.0
                zz = (hz + 0.005) - t * ((hz + 0.005) - end_z)
                xx = s * (0.085 * h_clear + swell * (t ** 0.85) + math.sin(t * math.pi * 3.1 + ph) * 0.019 * t * h_clear)
                yy = y_off + 0.024 * t + math.cos(t * math.pi * 2.6 + ph) * 0.011 * t
                ctrl.append((xx, yy, zz))
            add_wave_strand(ctrl, 0.015, 0.020, 0.011, Vector((s * 0.96, 0.12, 0.05)))

    # 3. Full lush back-of-head layered wavy mane (inner fill + outer wave tier)
    # Keeps a sleek thick silhouette behind the ears & flowing cleanly down upper back!
    n_back_inner = 9
    for i in range(n_back_inner):
        frac = (i / float(n_back_inner - 1)) * 2.0 - 1.0  # -1..+1
        ang = frac * (math.pi * 0.44)
        rx = math.sin(ang) * (hw * 0.86)
        ry = sc.y + math.cos(ang) * (hm["skull_r"].y * 0.92)
        end_z = collar_top_z - 0.118 + abs(frac) * 0.018
        ctrl = []
        for k in range(7):
            t = k / 6.0
            zz = (top_z - 0.016) - t * ((top_z - 0.016) - end_z)
            out_r = 0.024 * (t ** 0.8) + 0.015 * math.sin(t * math.pi * 2.3 + i * 0.65) * t
            xx = rx + math.sin(ang) * out_r * 1.45 + math.sin(t * math.pi * 2.1 + i) * 0.009 * t
            yy = ry + math.cos(ang) * out_r + 0.022 * (t ** 1.35)
            ctrl.append((xx, yy, zz))
        add_wave_strand(ctrl, 0.028, 0.036, 0.020, Vector((math.sin(ang), math.cos(ang), 0.08)))

    n_back_outer = 11
    for i in range(n_back_outer):
        frac = (i / float(n_back_outer - 1)) * 2.0 - 1.0
        ang = frac * (math.pi * 0.50)
        rx = math.sin(ang) * (hw * 0.96)
        ry = sc.y + math.cos(ang) * (hm["skull_r"].y * 1.02)
        # Varied sculpted anime lengths with signature wavy tips
        drop = 0.132 - abs(frac) * 0.024 + (0.018 if i % 2 == 0 else -0.012)
        end_z = collar_top_z - drop
        ctrl = []
        for k in range(7):
            t = k / 6.0
            zz = (top_z - 0.020) - t * ((top_z - 0.020) - end_z)
            wave_out = math.sin(t * math.pi * 2.75 + i * 0.9) * 0.017 * (0.2 + 0.8 * t)
            flare = 0.038 * (t ** 0.78)
            xx = rx + math.sin(ang) * (flare + wave_out) * 1.35 + math.cos(t * math.pi * 2.3 + i) * 0.011 * t
            yy = ry + math.cos(ang) * (flare + wave_out) + 0.034 * (t ** 1.3)
            ctrl.append((xx, yy, zz))
        add_wave_strand(ctrl, 0.020, 0.027, 0.015, Vector((math.sin(ang), math.cos(ang), 0.10)))

    # 4. Crisp upper hairline dark cap band bridging cleanly under the top hat brim
    add_ellipsoid(
        bm,
        Vector((cx, sc.y - 0.008, hz + 0.026)),
        Vector((hw * 0.96, hm["skull_r"].y * 1.02, 0.042)),
        u_seg=24, v_seg=10, uv_layer=uv_layer,
    )

    hair_obj = create_mesh_in_armature("Lucci_WavyHair", bm, arm, hair_mat, smooth=True)
    # Weight head hair primarily to Head_Face_06 with gentle blend on lowest back tips to c_hair_01_07
    vg_head = hair_obj.vertex_groups.new(name="Head_Face_06")
    has_chair = "c_hair_01_07" in arm.data.bones
    vg_back = hair_obj.vertex_groups.new(name="c_hair_01_07") if has_chair else None
    mw = hair_obj.matrix_world
    for v in hair_obj.data.vertices:
        w = mw @ v.co
        if vg_back and w.z < collar_top_z + 0.02 and w.y > sc.y + 0.04:
            t = clamp01((collar_top_z + 0.02 - w.z) / 0.14) * 0.25
            vg_head.add([v.index], 1.0 - t, "REPLACE")
            vg_back.add([v.index], t, "REPLACE")
        else:
            vg_head.add([v.index], 1.0, "REPLACE")
    return hair_obj


# ------------------------------------------------------------------ Tall Pure-White CP0 Top Hat

def build_cp0_top_hat(hm: dict, arm: bpy.types.Object, hat_mat: bpy.types.Material,
                      band_mat: bpy.types.Material, gold_mat: bpy.types.Material) -> list[bpy.types.Object]:
    """Build Rob Lucci's iconic tall flared pure-white CP0 top hat w/ charcoal ribbon & gold trim/buckle."""
    cx = hm["cx"]
    # Seat snugly right across Lucci's hairline with charismatic slight forward tilt (~3 deg)
    hat_base = Vector((cx, hm["skull_center"].y - 0.015, hm["hairline_z"] + 0.018))
    hat_rot = Euler((math.radians(-3.2), math.radians(1.6), 0.0), "XYZ").to_matrix().to_4x4()
    hat_xform = Matrix.Translation(hat_base) @ hat_rot

    rx_base = hm["w"] * 0.565   # ~0.106m
    ry_base = hm["d"] * 0.895   # ~0.120m
    crown_h = 0.242             # sleek tall aristocratic One Piece CP0 top hat!
    n_seg = 48

    def to_w(x: float, y: float, z: float) -> Vector:
        return hat_xform @ Vector((x, y, z))

    # --- 1. White Crown + Curved Oval Saddle Brim ---
    bm_hat = bmesh.new()
    uv_hat = bm_hat.loops.layers.uv.new("UVMap")

    # Elegant concave-flared crown profile: (z_frac, scale_x, scale_y)
    crown_prof = [
        (-0.015, 0.99, 0.99),
        (0.000,  1.00, 1.00),
        (0.08,   0.985, 0.985),
        (0.22,   0.975, 0.975),
        (0.45,   1.025, 1.020),
        (0.72,   1.115, 1.100),
        (0.92,   1.195, 1.175),
        (0.975,  1.190, 1.170),
        (1.000,  1.145, 1.128),
        (1.016,  0.86,  0.85),
        (1.024,  0.42,  0.42),
    ]
    c_rings = []
    for zf, sx, sy in crown_prof:
        ring = []
        for s in range(n_seg):
            a = 2.0 * math.pi * s / n_seg
            # Subtle aristocratic saddle dip front/back at very top rim
            rim_dip = -0.005 * math.cos(2.0 * a) * max(0.0, zf - 0.5) * 2.0 if zf <= 1.0 else -0.003 * math.cos(2.0 * a)
            ring.append(bm_hat.verts.new(to_w(math.cos(a) * rx_base * sx, math.sin(a) * ry_base * sy, zf * crown_h + rim_dip)))
        c_rings.append(ring)

    for i in range(len(c_rings) - 1):
        v0 = 1.0 - crown_prof[i][0]
        v1 = 1.0 - crown_prof[i + 1][0]
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            f = bm_hat.faces.new((c_rings[i][s], c_rings[i][sn], c_rings[i + 1][sn], c_rings[i + 1][s]))
            u0, u1 = s / float(n_seg), (s + 1) / float(n_seg)
            f.loops[0][uv_hat].uv = (u0, clamp01(v0))
            f.loops[1][uv_hat].uv = (u1, clamp01(v0))
            f.loops[2][uv_hat].uv = (u1, clamp01(v1))
            f.loops[3][uv_hat].uv = (u0, clamp01(v1))
    # Cap center top
    top_ctr = bm_hat.verts.new(to_w(0, 0, crown_h * 1.027))
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        f = bm_hat.faces.new((c_rings[-1][s], c_rings[-1][sn], top_ctr))
        for lp in f.loops:
            lp[uv_hat].uv = (0.5, 0.02)

    # Thickened solid oval saddle brim (dips gently front/back, curls gracefully UP on left/right sides!)
    brim_w_x = 0.068
    brim_w_y = 0.078
    # Cross-section around brim loop from inner-top -> outer-edge -> inner-bottom
    brim_sec = [
        (0.00, +0.0055),
        (0.28, +0.0038),
        (0.58, +0.0032),
        (0.84, +0.0062),
        (0.98, +0.0085),
        (1.00, +0.0040),
        (0.96, -0.0018),
        (0.75, -0.0042),
        (0.42, -0.0048),
        (0.00, -0.0045),
    ]
    b_rings = []
    for rad_t, dz in brim_sec:
        ring = []
        for s in range(n_seg):
            a = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(a), math.sin(a)
            rx = rx_base * 0.985 + rad_t * brim_w_x
            ry = ry_base * 0.985 + rad_t * brim_w_y
            # Classic top-hat saddle curve: sides (ca^2) curl up +2.4cm, front/back (sa^2) dip gently -1.3cm!
            saddle = (0.024 * (ca ** 2) - 0.013 * (sa ** 2)) * (rad_t ** 1.35)
            # Slight extra crisp curl at very outer side edge
            curl = 0.009 * (ca ** 2) * (rad_t ** 3.0)
            ring.append(bm_hat.verts.new(to_w(ca * rx, sa * ry, dz + saddle + curl)))
        b_rings.append(ring)

    n_bs = len(b_rings)
    for i in range(n_bs):
        inext = (i + 1) % n_bs
        is_under = brim_sec[i][1] < 0
        vv = 0.90 if is_under else 0.18
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            f = bm_hat.faces.new((b_rings[i][s], b_rings[i][sn], b_rings[inext][sn], b_rings[inext][s]))
            u0, u1 = s / float(n_seg), (s + 1) / float(n_seg)
            for lp, uu in zip(f.loops, (u0, u1, u1, u0)):
                lp[uv_hat].uv = (uu, vv)

    hat_obj = create_mesh_in_armature("Lucci_TopHat", bm_hat, arm, hat_mat, smooth=True)
    assign_single_bone_weight(hat_obj, "Head_Face_06")

    # --- 2. Wide Matte Charcoal-Black Silk Ribbon Band ---
    bm_band = bmesh.new()
    uv_b = bm_band.loops.layers.uv.new("UVMap")
    band_prof = [
        (0.012, 1.022),
        (0.022, 1.024),
        (0.115, 1.011),
        (0.210, 1.006),
        (0.220, 1.002),
    ]
    # Add tiny solid inner wall on top/bottom edges
    br_rings = []
    for zf, sc in band_prof:
        ring = [bm_band.verts.new(to_w(math.cos(2*math.pi*s/n_seg)*rx_base*sc,
                                       math.sin(2*math.pi*s/n_seg)*ry_base*sc,
                                       zf * crown_h)) for s in range(n_seg)]
        br_rings.append(ring)
    for i in range(len(br_rings) - 1):
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            f = bm_band.faces.new((br_rings[i][s], br_rings[i][sn], br_rings[i+1][sn], br_rings[i+1][s]))
            for lp in f.loops:
                lp[uv_b].uv = (0.5, 0.5)
    band_obj = create_mesh_in_armature("Lucci_TopHatBand", bm_band, arm, band_mat, smooth=True)
    assign_single_bone_weight(band_obj, "Head_Face_06")

    # --- 3. Upper & Lower Metallic Gold Trim Rings + Sleek Sculpted Gold Front Buckle ---
    bm_gold = bmesh.new()
    uv_g = bm_gold.loops.layers.uv.new("UVMap")
    for zf, sc, rad in [(0.020, 1.032, 0.0046), (0.216, 1.015, 0.0048)]:
        ring_pts = [to_w(math.cos(2*math.pi*s/n_seg)*rx_base*sc,
                         math.sin(2*math.pi*s/n_seg)*ry_base*sc,
                         zf * crown_h) for s in range(n_seg)]
        # Closed torus ring around band
        ring_pts.append(ring_pts[0].copy())
        add_tube(bm_gold, ring_pts, [rad]*len(ring_pts), n_sides=10, cap_ends=False, uv_layer=uv_g)

    # Sleek beveled rectangular metallic gold front buckle curved snugly on the front ribbon (-Y!)
    # Slight stylish offset toward right-of-center or dead-front (dead-front slightly heroic off-angle -12 deg)
    ang_c = -math.pi * 0.5 + math.radians(10.0)
    bw_a = math.radians(16.0)
    z_lo, z_hi = 0.032 * crown_h, 0.204 * crown_h
    z_mid = 0.5 * (z_lo + z_hi)
    frame_r = 0.0052
    r_pad = 1.040
    def bpt(da: float, z: float, extra: float = 0.0) -> Vector:
        a = ang_c + da
        return to_w(math.cos(a)*rx_base*(r_pad + extra), math.sin(a)*ry_base*(r_pad + extra), z)
    # Top, bottom, left, right curved frame bars + center vertical prong keeper
    for z_bar in (z_lo, z_hi):
        pts = [bpt(-bw_a + 2*bw_a*k/8.0, z_bar, 0.005) for k in range(9)]
        add_tube(bm_gold, pts, [frame_r]*len(pts), n_sides=10, cap_ends=True, uv_layer=uv_g)
    for da_bar in (-bw_a, bw_a):
        pts = [bpt(da_bar, z_lo + (z_hi - z_lo)*k/6.0, 0.005) for k in range(7)]
        add_tube(bm_gold, pts, [frame_r]*len(pts), n_sides=10, cap_ends=True, uv_layer=uv_g)
    # Center vertical gold bar + sleek horizontal tongue prong
    pts_mid = [bpt(0.0, z_lo + (z_hi - z_lo)*k/6.0, 0.008) for k in range(7)]
    add_tube(bm_gold, pts_mid, [frame_r*0.72]*len(pts_mid), n_sides=8, cap_ends=True, uv_layer=uv_g)
    pts_pr = [bpt(-bw_a*0.82 + bw_a*0.88*k/4.0, z_mid, 0.012) for k in range(5)]
    add_tube(bm_gold, pts_pr, [frame_r*0.58]*len(pts_pr), n_sides=8, cap_ends=True, uv_layer=uv_g)
    # Subtle corner chamfer studs
    for da_c in (-bw_a, bw_a):
        for z_c in (z_lo, z_hi):
            add_ellipsoid(bm_gold, bpt(da_c, z_c, 0.006), Vector((frame_r*1.12,)*3), u_seg=10, v_seg=6, uv_layer=uv_g)

    gold_obj = create_mesh_in_armature("Lucci_TopHatGold", bm_gold, arm, gold_mat, smooth=True)
    assign_single_bone_weight(gold_obj, "Head_Face_06")
    return [hat_obj, band_obj, gold_obj]


# ------------------------------------------------------------------ Double-Breasted CP0 Suit Details

def build_suit_details(o7: bpy.types.Object, bvh: BVHTree, arm: bpy.types.Object,
                       mats: dict[str, bpy.types.Material],
                       torso_cx: float, neck_z: float, chest_z: float,
                       waist_z: float, hem_z: float,
                       l_cuff: Vector, r_cuff: Vector) -> dict[str, bpy.types.Object]:
    """Build tailored dark-navy peaked lapels w/ gold trim, crimson silk necktie,
    multi-petal sculpted crimson rose, 2 rows of gold buttons, and black leather belt w/ gold buckle."""
    torso_bones = {"Body_Chest_04", "Body_Belly_02", "Body_Pelvis_01",
                   "LArm_Clavicle_010", "RArm_Clavicle_015",
                   "f_l_suso_023", "f_r_suso_024", "b_c_suso_03", "L_suso_025", "R_suso_026"}
    created: dict[str, bpy.types.Object] = {}

    def fy(x: float, z: float, off: float = 0.008) -> Vector:
        return Vector((x, surface_front_y(bvh, x, z) - off, z))

    # --- 1. Wide Sharp Dark-Navy/Charcoal Peaked Lapels (thick solid 3D shells!) ---
    bm_lap = bmesh.new()
    uv_lap = bm_lap.loops.layers.uv.new("UVMap")
    bm_lpip = bmesh.new()
    uv_lpip = bm_lpip.loops.layers.uv.new("UVMap")

    # V-opening spans from neck collar base (z = neck_z + 0.012) down to upper-mid chest (z = chest_z - 0.055)
    z_top = neck_z + 0.015
    z_bot = chest_z - 0.068
    z_peak = z_bot + (z_top - z_bot) * 0.62

    for s in (-1, 1):
        # Inner edge along white shirt V-opening, outer edge forming iconic wide sharp CP0 peaked lapel!
        inner_pts = [
            (torso_cx + s * 0.004, z_bot),
            (torso_cx + s * 0.019, z_bot + (z_top - z_bot) * 0.24),
            (torso_cx + s * 0.036, z_bot + (z_top - z_bot) * 0.50),
            (torso_cx + s * 0.052, z_bot + (z_top - z_bot) * 0.76),
            (torso_cx + s * 0.062, z_top),
            (torso_cx + s * 0.045, z_top + 0.016),
        ]
        outer_pts = [
            (torso_cx + s * 0.036, z_bot - 0.012),
            (torso_cx + s * 0.072, z_bot + (z_top - z_bot) * 0.26),
            (torso_cx + s * 0.118, z_peak - 0.006),   # sharp dramatic outer lapel peak!
            (torso_cx + s * 0.084, z_peak + 0.022),   # crisp classic peaked-lapel gorge notch!
            (torso_cx + s * 0.094, z_top - 0.004),
            (torso_cx + s * 0.068, z_top + 0.018),
        ]
        # Build 4-column curved grid between inner & outer edges with solid thickness (front & back face)
        n_rows = len(inner_pts)
        n_cols = 4
        front_grid = []
        back_grid = []
        for r in range(n_rows):
            ix, iz = inner_pts[r]
            ox, oz = outer_pts[r]
            frow = []
            brow = []
            for c in range(n_cols):
                tc = c / float(n_cols - 1)
                x = ix + (ox - ix) * tc
                z = iz + (oz - iz) * tc
                # Gentle puffed silk-roll lift in middle of lapel
                roll = 0.0045 * math.sin(tc * math.pi)
                sy_surf = surface_front_y(bvh, x, z, fallback_y=-0.092)
                # Keep top collar flap curving smoothly toward neck sides
                if r == n_rows - 1:
                    sy_surf = min(sy_surf, -0.028)
                frow.append(bm_lap.verts.new(Vector((x, sy_surf - 0.010 - roll, z))))
                brow.append(bm_lap.verts.new(Vector((x, sy_surf - 0.001, z))))
            front_grid.append(frow)
            back_grid.append(brow)

        for r in range(n_rows - 1):
            for c in range(n_cols - 1):
                try:
                    f1 = bm_lap.faces.new((front_grid[r][c], front_grid[r][c+1], front_grid[r+1][c+1], front_grid[r+1][c]))
                    f2 = bm_lap.faces.new((back_grid[r][c+1], back_grid[r][c], back_grid[r+1][c], back_grid[r+1][c+1]))
                    for f in (f1, f2):
                        for lp in f.loops:
                            lp[uv_lap].uv = (0.5, 0.5)
                except ValueError:
                    pass
        # Stitch all 4 border thickness walls
        for r in range(n_rows - 1):
            for col, flip in [(0, True), (n_cols - 1, False)]:
                quad = (front_grid[r][col], front_grid[r+1][col], back_grid[r+1][col], back_grid[r][col])
                if flip:
                    quad = tuple(reversed(quad))
                try:
                    f = bm_lap.faces.new(quad)
                    for lp in f.loops: lp[uv_lap].uv = (0.5, 0.5)
                except ValueError:
                    pass
        for c in range(n_cols - 1):
            for row, flip in [(0, False), (n_rows - 1, True)]:
                quad = (front_grid[row][c], front_grid[row][c+1], back_grid[row][c+1], back_grid[row][c])
                if flip:
                    quad = tuple(reversed(quad))
                try:
                    f = bm_lap.faces.new(quad)
                    for lp in f.loops: lp[uv_lap].uv = (0.5, 0.5)
                except ValueError:
                    pass

        # Fine crisp metallic gold piping running right along the outer peaked lapel edge!
        pipe_pts = [front_grid[r][-1].co + Vector((0.0, -0.0018, 0.0)) for r in range(n_rows)]
        pipe_smooth = []
        for k in range(len(pipe_pts) - 1):
            for sub in range(3):
                pipe_smooth.append(pipe_pts[k].lerp(pipe_pts[k+1], sub / 3.0))
        pipe_smooth.append(pipe_pts[-1])
        add_tube(bm_lpip, pipe_smooth, [0.0022] * len(pipe_smooth), n_sides=6, cap_ends=True, uv_layer=uv_lpip)

    # Crisp double-breasted vertical overlap buttoning flap on lower jacket front
    lap_obj = create_mesh_in_armature("Lucci_PeakedLapels", bm_lap, arm, mats["lapel"], smooth=True)
    transfer_weights_kdtree(lap_obj, o7, k=4, allowed_bones=torso_bones)
    created["lapels"] = lap_obj

    # --- 2. Deep-Crimson Silk Necktie (sculpted Windsor knot + tapered blade!) ---
    bm_tie = bmesh.new()
    uv_tie = bm_tie.loops.layers.uv.new("UVMap")
    tie_top_z = neck_z + 0.008
    tie_bot_z = z_bot + 0.006
    # Sculpted triangular-beveled Windsor knot tucked snugly under collar
    knot_y = surface_front_y(bvh, torso_cx, tie_top_z - 0.010, -0.068) - 0.012
    knot_rings = []
    for k, (dz, wx, dy) in enumerate([(+0.010, 0.016, 0.009), (0.000, 0.014, 0.011), (-0.013, 0.0095, 0.0085)]):
        r = []
        for s in range(10):
            a = 2 * math.pi * s / 10
            r.append(bm_tie.verts.new(Vector((torso_cx + math.cos(a)*wx, knot_y + math.sin(a)*dy, tie_top_z - 0.008 + dz))))
        knot_rings.append(r)
    for i in range(len(knot_rings) - 1):
        for s in range(10):
            sn = (s + 1) % 10
            f = bm_tie.faces.new((knot_rings[i][s], knot_rings[i][sn], knot_rings[i+1][sn], knot_rings[i+1][s]))
            for lp in f.loops: lp[uv_tie].uv = (0.5, 0.9)
    try:
        bm_tie.faces.new(list(reversed(knot_rings[0])))
        bm_tie.faces.new(knot_rings[-1])
    except ValueError:
        pass
    # Tapered silk blade curving snugly down the white dress shirt
    blade_n = 10
    blade_pts = []
    blade_w = []
    blade_d = []
    for i in range(blade_n):
        t = i / float(blade_n - 1)
        z = (tie_top_z - 0.018) * (1 - t) + tie_bot_z * t
        y = surface_front_y(bvh, torso_cx, z, -0.095) - 0.011 - 0.002 * math.sin(t * math.pi)
        blade_pts.append(Vector((torso_cx, y, z)))
        # Slim classic tie widening gently from knot to chest, then crisp diamond point inside V-lapel
        if t < 0.80:
            w = 0.0095 + 0.0145 * (t / 0.80)
        else:
            w = 0.024 * (1.0 - (t - 0.80) / 0.20)
        blade_w.append(max(0.001, w))
        blade_d.append(0.0052 * (1.0 - 0.4 * t))
    add_lofted_ribbon(bm_tie, uv_tie, blade_pts, blade_w, blade_d, Vector((0, -1, 0)), n_sides=8, crescent=0.15, cap_tip=True)
    # Tiny sleek metallic gold tie bar pinned horizontally mid-chest!
    tb_z = (tie_top_z + tie_bot_z) * 0.50
    tb_y = surface_front_y(bvh, torso_cx, tb_z, -0.092) - 0.018
    add_tube(bm_lpip, [Vector((torso_cx - 0.017, tb_y, tb_z)), Vector((torso_cx + 0.017, tb_y, tb_z))],
             [0.0022, 0.0022], n_sides=8, cap_ends=True, uv_layer=uv_lpip)

    tie_obj = create_mesh_in_armature("Lucci_CrimsonTie", bm_tie, arm, mats["tie"], smooth=True)
    assign_single_bone_weight(tie_obj, "Body_Chest_04")
    created["tie"] = tie_obj

    # --- 2b. Crisp Buttoned-Up White Dress-Shirt Collar Flaps flanking the Windsor knot! ---
    bm_shc = bmesh.new()
    uv_shc = bm_shc.loops.layers.uv.new("UVMap")
    for s in (-1, 1):
        # Sharp aristocratic spread dress-shirt collar leaf
        pts_f = [
            Vector((torso_cx + s * 0.010, knot_y - 0.001, tie_top_z + 0.008)),
            Vector((torso_cx + s * 0.056, knot_y + 0.026, tie_top_z + 0.022)),
            Vector((torso_cx + s * 0.054, surface_front_y(bvh, torso_cx + s*0.054, tie_top_z - 0.024, -0.072) - 0.008, tie_top_z - 0.026)),
            Vector((torso_cx + s * 0.015, knot_y - 0.001, tie_top_z - 0.018)),
        ]
        vf = [bm_shc.verts.new(p) for p in pts_f]
        vb = [bm_shc.verts.new(p + Vector((0.0, 0.007, 0.0))) for p in pts_f]
        f1 = bm_shc.faces.new(vf if s == 1 else list(reversed(vf)))
        f2 = bm_shc.faces.new(list(reversed(vb)) if s == 1 else vb)
        for k in range(4):
            kn = (k + 1) % 4
            bm_shc.faces.new((vf[k], vf[kn], vb[kn], vb[k]))
        for f in bm_shc.faces:
            for lp in f.loops:
                lp[uv_shc].uv = (0.5, 0.25)
    shc_obj = create_mesh_in_armature("Lucci_ShirtCollarFlaps", bm_shc, arm, mats["hat_band"], smooth=True)
    assign_single_bone_weight(shc_obj, "Body_Chest_04")
    created["shirt_collar"] = shc_obj

    # --- 2b. Clean 3D Black CP0 Inner Dress Shirt V-Front Bib (sits snugly inside white lapel V-opening, behind tie) ---
    bm_bib = bmesh.new()
    uv_bib = bm_bib.loops.layers.uv.new("UVMap")
    bib_rows = 7
    bib_cols = 5
    bib_grid = []
    for r in range(bib_rows):
        tr = r / float(bib_rows - 1)
        zb = z_bot + (tie_top_z + 0.014 - z_bot) * tr
        half_w = 0.008 + 0.044 * tr
        row_v = []
        for c in range(bib_cols):
            tc = (c / float(bib_cols - 1)) * 2.0 - 1.0
            xb = torso_cx + tc * half_w
            yb = surface_front_y(bvh, xb, zb, fallback_y=-0.085) - 0.0045
            row_v.append(bm_bib.verts.new(Vector((xb, yb, zb))))
        bib_grid.append(row_v)
    for r in range(bib_rows - 1):
        for c in range(bib_cols - 1):
            f = bm_bib.faces.new((bib_grid[r][c], bib_grid[r][c+1], bib_grid[r+1][c+1], bib_grid[r+1][c]))
            for lp in f.loops:
                lp[uv_bib].uv = (0.5, 0.5)
    bib_obj = create_mesh_in_armature("Lucci_BlackShirtVFront", bm_bib, arm, mats["hat_band"], smooth=True)
    assign_single_bone_weight(bib_obj, "Body_Chest_04")
    created["shirt_vfront"] = bib_obj

    # --- 3. Sculpted Multi-Petal Crimson Rose pinned neatly on LEFT peaked lapel (+X!) ---
    rose_x = torso_cx + 0.068
    rose_z = z_peak - 0.008
    rose_y = surface_front_y(bvh, rose_x, rose_z, -0.095) - 0.020
    rose_ctr = Vector((rose_x, rose_y, rose_z))
    # Face slightly outward-forward matching chest normal
    rose_rot = Euler((math.radians(8.0), 0.0, math.radians(-14.0)), "XYZ").to_matrix()

    bm_rose = bmesh.new()
    uv_r = bm_rose.loops.layers.uv.new("UVMap")
    bm_rcore = bmesh.new()
    uv_rc = bm_rcore.loops.layers.uv.new("UVMap")
    bm_leaf = bmesh.new()
    uv_lf = bm_leaf.loops.layers.uv.new("UVMap")

    golden_ang = 2.39996323
    # 18 thin cupped spiral petals (inner 6 dark velvet burgundy core, outer 12 vibrant crimson!)
    for idx in range(18):
        is_inner = idx < 6
        target_bm = bm_rcore if is_inner else bm_rose
        target_uv = uv_rc if is_inner else uv_r
        frac = idx / 17.0
        ang = idx * golden_ang
        rad = 0.003 + 0.0145 * (frac ** 0.78)
        pw = 0.0052 + 0.0072 * frac
        ph = 0.0068 + 0.0075 * frac
        tilt = 0.30 + 0.88 * frac  # inner petals upright tight bud, outer petals open lushly!
        # Build cupped 3x3 curved petal grid
        p_grid = []
        for u_i in range(4):
            tu = (u_i / 3.0) * 2.0 - 1.0  # -1..+1 across width
            row = []
            for v_i in range(4):
                tv = v_i / 3.0            # 0 base -> 1 curled tip
                w_env = math.sin(tv * math.pi * 0.82 + 0.18)
                px = tu * pw * w_env
                pz = tv * ph
                # Cup inward at sides, curl outward at very tip!
                py = -(1.0 - tu * tu) * 0.0028 * tv + (tv ** 2.6) * 0.0038
                # Tilt radially outward & spin around rose normal (-Y)
                lp = Vector((px, py, pz))
                lp = Euler((tilt, 0.0, 0.0), "XYZ").to_matrix() @ lp
                lp = Vector((lp.x, lp.z, lp.y))  # map up -> radial
                ca, sa = math.cos(ang), math.sin(ang)
                rx_p = ca * lp.x - sa * lp.z
                rz_p = sa * lp.x + ca * lp.z
                ry_p = -0.008 * (1.0 - frac * 0.55) - lp.y * 0.55
                wp = rose_ctr + rose_rot @ Vector((rx_p + ca * rad * 0.45, ry_p, rz_p + sa * rad * 0.45))
                row.append(target_bm.verts.new(wp))
            p_grid.append(row)
        for u_i in range(3):
            for v_i in range(3):
                f = target_bm.faces.new((p_grid[u_i][v_i], p_grid[u_i+1][v_i], p_grid[u_i+1][v_i+1], p_grid[u_i][v_i+1]))
                for lp in f.loops:
                    lp[target_uv].uv = (0.5, 0.5)
    # Tiny tight dark bud center
    add_ellipsoid(bm_rcore, rose_ctr + rose_rot @ Vector((0, -0.006, 0)), Vector((0.0045, 0.004, 0.0045)), u_seg=8, v_seg=6, uv_layer=uv_rc)

    # 2 sleek dark forest-green rose leaves peeking behind lower-left & upper-right of rose!
    for l_ang in (math.radians(-135), math.radians(42)):
        ca, sa = math.cos(l_ang), math.sin(l_ang)
        l_pts = [rose_ctr + rose_rot @ Vector((ca * (0.008 + 0.022*t), 0.0035 - 0.002*math.sin(t*math.pi), sa * (0.008 + 0.022*t)))
                 for t in (0.0, 0.35, 0.70, 1.0)]
        add_lofted_ribbon(bm_leaf, uv_lf, l_pts, [0.002, 0.0075, 0.0055, 0.001], [0.0014]*4,
                          rose_rot @ Vector((0, -1, 0)), n_sides=6, crescent=0.1, cap_tip=True)

    rose_obj = create_mesh_in_armature("Lucci_LapelRose", bm_rose, arm, mats["rose"], smooth=True)
    rcore_obj = create_mesh_in_armature("Lucci_LapelRoseCore", bm_rcore, arm, mats["rose_core"], smooth=True)
    leaf_obj = create_mesh_in_armature("Lucci_LapelRoseLeaves", bm_leaf, arm, mats["leaf"], smooth=True)
    for ro in (rose_obj, rcore_obj, leaf_obj):
        assign_single_bone_weight(ro, "Body_Chest_04")
    created["rose"] = rose_obj

    # --- 4. Two Crisp Vertical Rows of 6 Polished Metallic Gold Double-Breasted Buttons ---
    # Clean snow-white breathing room below the dark-navy peaked lapel tips (4 above belt + 2 below belt!)
    btn_zs = [
        z_bot - 0.022,
        z_bot - 0.022 - (z_bot - 0.022 - waist_z) * 0.52,
        waist_z - 0.056,
    ]
    for bi, bz in enumerate(btn_zs):
        half_dx = 0.052 if bi == 0 else (0.047 if bi == 1 else 0.045)
        for s in (-1, 1):
            bx = torso_cx + s * half_dx
            by = surface_front_y(bvh, bx, bz, -0.098) - 0.009
            # Dark bezel + bold gleaming antique-gold dome button
            add_ellipsoid(bm_lpip, Vector((bx, by, bz)), Vector((0.0138, 0.0058, 0.0138)), u_seg=14, v_seg=8, uv_layer=uv_lpip)
            add_ellipsoid(bm_lpip, Vector((bx, by - 0.0032, bz)), Vector((0.0108, 0.0052, 0.0108)), u_seg=14, v_seg=8, uv_layer=uv_lpip)

    # Small crisp metallic gold cuff buttons (2 per sleeve cuff!)
    bm_cuff_l = bmesh.new(); uv_cl = bm_cuff_l.loops.layers.uv.new("UVMap")
    bm_cuff_r = bmesh.new(); uv_cr = bm_cuff_r.loops.layers.uv.new("UVMap")
    for k in range(2):
        add_ellipsoid(bm_cuff_l, l_cuff + Vector((-0.020 - k*0.018, 0.036, -0.004)), Vector((0.0055, 0.0042, 0.0055)), u_seg=10, v_seg=6, uv_layer=uv_cl)
        add_ellipsoid(bm_cuff_r, r_cuff + Vector((+0.020 + k*0.018, 0.036, -0.004)), Vector((0.0055, 0.0042, 0.0055)), u_seg=10, v_seg=6, uv_layer=uv_cr)
    cl_obj = create_mesh_in_armature("Lucci_CuffButtons_L", bm_cuff_l, arm, mats["gold"], smooth=True)
    cr_obj = create_mesh_in_armature("Lucci_CuffButtons_R", bm_cuff_r, arm, mats["gold"], smooth=True)
    assign_single_bone_weight(cl_obj, "LHand_Fore_sup_013" if "LHand_Fore_sup_013" in arm.data.bones else "LArm_Fore_012")
    assign_single_bone_weight(cr_obj, "RHand_Fore_sup_018" if "RHand_Fore_sup_018" in arm.data.bones else "RArm_Fore_017")

    # --- 5. Sleek Matte-Black Leather Belt + Beveled Metallic Gold Rectangular Buckle ---
    belt_z = waist_z - 0.012
    belt_h = 0.021
    n_belt = 36
    bm_belt = bmesh.new()
    uv_bt = bm_belt.loops.layers.uv.new("UVMap")
    b_top_o, b_bot_o, b_top_i, b_bot_i = [], [], [], []
    # Trace exact torso waist contour by radial raycasts so belt hugs jacket with zero gap/clip!
    for s in range(n_belt):
        a = 2.0 * math.pi * s / n_belt
        ca, sa = math.cos(a), math.sin(a)
        orig = Vector((torso_cx + ca * 0.45, sa * 0.45, belt_z))
        rdir = Vector((-ca, -sa, 0.0))
        hit, _, _, _ = bvh.ray_cast(orig, rdir, 0.44)
        if hit is not None:
            rx = (hit.x - torso_cx) + ca * 0.0095
            ry = hit.y + sa * 0.0095
        else:
            rx = ca * 0.145
            ry = sa * 0.105
        b_top_o.append(bm_belt.verts.new(Vector((torso_cx + rx, ry, belt_z + belt_h * 0.5))))
        b_bot_o.append(bm_belt.verts.new(Vector((torso_cx + rx, ry, belt_z - belt_h * 0.5))))
        b_top_i.append(bm_belt.verts.new(Vector((torso_cx + rx - ca*0.009, ry - sa*0.009, belt_z + belt_h * 0.5))))
        b_bot_i.append(bm_belt.verts.new(Vector((torso_cx + rx - ca*0.009, ry - sa*0.009, belt_z - belt_h * 0.5))))

    for s in range(n_belt):
        sn = (s + 1) % n_belt
        for q in [
            (b_bot_o[s], b_bot_o[sn], b_top_o[sn], b_top_o[s]),
            (b_top_o[s], b_top_o[sn], b_top_i[sn], b_top_i[s]),
            (b_bot_i[s], b_bot_i[sn], b_bot_o[sn], b_bot_o[s]),
        ]:
            f = bm_belt.faces.new(q)
            for lp in f.loops: lp[uv_bt].uv = (0.5, 0.5)

    belt_obj = create_mesh_in_armature("Lucci_SuitBelt", bm_belt, arm, mats["leather"], smooth=True)
    transfer_weights_kdtree(belt_obj, o7, k=4, allowed_bones={"Body_Belly_02", "Body_Pelvis_01"})
    created["belt"] = belt_obj

    # Rectangular beveled metallic gold belt buckle centered front (-Y)
    bky = surface_front_y(bvh, torso_cx, belt_z, -0.098) - 0.015
    bkw, bkh, bkr = 0.025, 0.0155, 0.0040
    add_tube(bm_lpip, [Vector((torso_cx - bkw, bky, belt_z + bkh)), Vector((torso_cx + bkw, bky, belt_z + bkh))], [bkr, bkr], 8, True, uv_lpip)
    add_tube(bm_lpip, [Vector((torso_cx - bkw, bky, belt_z - bkh)), Vector((torso_cx + bkw, bky, belt_z - bkh))], [bkr, bkr], 8, True, uv_lpip)
    add_tube(bm_lpip, [Vector((torso_cx - bkw, bky, belt_z - bkh)), Vector((torso_cx - bkw, bky, belt_z + bkh))], [bkr, bkr], 8, True, uv_lpip)
    add_tube(bm_lpip, [Vector((torso_cx + bkw, bky, belt_z - bkh)), Vector((torso_cx + bkw, bky, belt_z + bkh))], [bkr, bkr], 8, True, uv_lpip)
    add_tube(bm_lpip, [Vector((torso_cx, bky - 0.001, belt_z - bkh)), Vector((torso_cx, bky - 0.001, belt_z + bkh))], [bkr*0.68]*2, 8, True, uv_lpip)
    add_tube(bm_lpip, [Vector((torso_cx - bkw*0.75, bky - 0.003, belt_z)), Vector((torso_cx + 0.002, bky - 0.003, belt_z))], [bkr*0.55]*2, 8, True, uv_lpip)
    for sx in (-1, 1):
        for sz in (-1, 1):
            add_ellipsoid(bm_lpip, Vector((torso_cx + sx*bkw, bky, belt_z + sz*bkh)), Vector((bkr*1.12,)*3), u_seg=8, v_seg=6, uv_layer=uv_lpip)

    # Crisp gold trim piping + buttons + belt buckle combined cleanly
    gold_obj = create_mesh_in_armature("Lucci_SuitGoldTrim", bm_lpip, arm, mats["gold"], smooth=True)
    transfer_weights_kdtree(gold_obj, o7, k=4, allowed_bones=torso_bones)
    created["gold"] = gold_obj
    return created


# ------------------------------------------------------------------ Flowing White CP0 Admiral Shoulder Coat/Cape

def build_cp0_coat_and_epaulettes(bvh: BVHTree, arm: bpy.types.Object,
                                  mats: dict[str, bpy.types.Material],
                                  torso_cx: float, shoulder_z: float,
                                  neck_z: float) -> tuple[list[bpy.types.Object], Vector]:
    """Build majestic flowing snow-white CP0 Admiral coat draped over shoulders:
       - Two-sided solid sweeping cape w/ 7 rhythmic vertical anime drapery pleats
       - Deep royal-navy inner lining & white outer cloth w/ navy+gold geometric bottom hem trim
       - High dramatic flared standing collar w/ gold edge piping (wide clearance for wavy hair!)
       - Ornate sculpted metallic-gold fringe epaulettes on BOTH shoulders
       - Twin-cord gold aiguillette front clasp
       - Pair of empty draped white side sleeves sweeping cleanly behind active arms
    Returns (list of created objects, right_epaulette_perch_world_pos for Hattori!)."""

    objs: list[bpy.types.Object] = []

    # Exact top of shoulders from base suit mesh
    sh_half_w = 0.215
    sh_top_l = surface_top_z(bvh, torso_cx + 0.165, 0.030, shoulder_z)
    sh_top_r = surface_top_z(bvh, torso_cx - 0.165, 0.030, shoulder_z)
    sh_top = max(sh_top_l, sh_top_r, shoulder_z) + 0.012
    back_y_top = surface_back_y(bvh, torso_cx, sh_top - 0.06, 0.105) + 0.022

    # --- 1. Sweeping Two-Sided Flowing White CP0 Shoulder Coat Body ---
    # 41 columns across width (u=0 right front edge -> u=0.5 center back -> u=1 left front edge)
    # 22 rows top-to-bottom (v=1 shoulders -> v=0 lower hem @ z=0.35m, past knees!)
    n_u = 41
    n_v = 22
    hem_z = 0.415  # well below knees (~0.56m) w/ dramatic backward wind-sweep clearing sprinting heels!

    outer_grid: list[list[Vector]] = []
    inner_grid: list[list[Vector]] = []
    thick = 0.012

    for iv in range(n_v):
        t = iv / float(n_v - 1)  # 0 at shoulder drape -> 1 at bottom hem
        row_o = []
        row_i = []
        for iu in range(n_u):
            u = iu / float(n_u - 1)  # 0..1
            s = (u - 0.5) * 2.0      # -1 (right edge, -X) .. 0 (center back) .. +1 (left edge, +X)
            as_ = abs(s)

            # Vertical drop: shoulder cape curves over front clavicle then flows majestically down back!
            if t < 0.08:
                # Over-the-shoulder saddle arch wrapping cleanly over left & right shoulders
                sub = t / 0.08
                z = sh_top + 0.010 * math.sin(sub * math.pi) - 0.035 * sub * (0.45 + 0.55 * as_)
            else:
                tv = (t - 0.08) / 0.92
                # Slight heroic swallowtail flare (outer corners dip ~2.5cm softly lower than center arch)
                hem_curve = -0.026 * (as_ ** 1.6)
                z = (sh_top - 0.035 * (0.45 + 0.55 * as_)) * (1.0 - tv) + (hem_z + hem_curve) * tv

            # Width spreads gracefully from snug tailored shoulders (~0.235m) to grand dramatic hem (~0.47m)
            half_span = 0.232 + 0.242 * (t ** 0.85)
            # Keep cape wrapping cleanly around sides of torso near top, opening WIDE across front chest!
            ang = s * (math.pi * (0.64 - 0.14 * t))  # ~115 deg at shoulders -> ~90 deg open sweep at hem
            if t < 0.08:
                sub = t / 0.08
                # Inner neck notch stays clear in front while shoulders drape cleanly forward to y=-0.045
                rad_x = 0.135 + 0.105 * sub
                rad_y_back = back_y_top - 0.02 + 0.04 * sub
                x = torso_cx + math.sin(ang) * rad_x * (1.0 + 0.08 * as_)
                y = 0.025 + math.cos(ang) * rad_y_back
                # Tuck front shoulder strap cleanly over clavicle front
                if as_ > 0.72:
                    f_fac = (as_ - 0.72) / 0.28
                    y -= 0.052 * f_fac * (1.0 - 0.55 * (1.0 - sub))
            else:
                tv = (t - 0.08) / 0.92
                # 7 smooth rhythmic vertical anime drapery pleats flowing down the back!
                pleat_amp = (0.008 + 0.028 * (tv ** 0.9)) * (1.0 - 0.35 * (as_ ** 2.2))
                pleat = math.cos(s * math.pi * 7.0) * pleat_amp
                # Graceful backward wind-sweep clearance behind legs/calves (zero clipping during run!)
                add_val = 0.0 if as_ > 0.7 else 0.065 * (1.0 - as_ / 0.7) * (tv ** 1.3)
                sweep_back = back_y_top + 0.062 + 0.485 * (tv ** 0.98) + 0.055 * math.sin(tv * math.pi) + add_val
                # Side edges curve forward smoothly around ribs/hips but stay safely behind active arms!
                side_curve = math.cos(ang)
                x = torso_cx + math.sin(ang) * half_span + math.sin(ang) * pleat * 0.45
                y = 0.042 + side_curve * (sweep_back - 0.042) + (1.0 - abs(math.sin(ang))) * pleat
                # Ensure outer front coat lapels pull gently outward at the hips (classic admiral silhouette)
                if as_ > 0.76:
                    edge_f = (as_ - 0.76) / 0.24
                    x += math.copysign(0.022 * edge_f * tv, s)
                    y += 0.048 * edge_f * (1.0 - tv * 0.35)

            po = Vector((x, y, z))
            # Outward radial normal approximation for crisp solid double-sided coat thickness
            n_out = Vector((math.sin(ang) * 0.85, max(0.25, math.cos(ang)), 0.12 if t < 0.10 else 0.0)).normalized()
            pi = po - n_out * thick
            row_o.append(po)
            row_i.append(pi)
        outer_grid.append(row_o)
        inner_grid.append(row_i)

    # Outer white CP0 shell + solid border hem edges (uses `cape_outer` w/ navy+gold lower hem)
    bm_co = bmesh.new()
    uv_co = bm_co.loops.layers.uv.new("UVMap")
    # Two materials on coat: slot 0 = outer white textured, slot 1 = deep royal-navy inner lining!
    vo = [[bm_co.verts.new(p) for p in row] for row in outer_grid]
    vi = [[bm_co.verts.new(p) for p in row] for row in inner_grid]

    for iv in range(n_v - 1):
        v0 = 1.0 - iv / float(n_v - 1)
        v1 = 1.0 - (iv + 1) / float(n_v - 1)
        for iu in range(n_u - 1):
            u0 = iu / float(n_u - 1)
            u1 = (iu + 1) / float(n_u - 1)
            fo = bm_co.faces.new((vo[iv][iu], vo[iv+1][iu], vo[iv+1][iu+1], vo[iv][iu+1]))
            fo.material_index = 0
            fo.loops[0][uv_co].uv = (u0, v0)
            fo.loops[1][uv_co].uv = (u0, v1)
            fo.loops[2][uv_co].uv = (u1, v1)
            fo.loops[3][uv_co].uv = (u1, v0)

            fi = bm_co.faces.new((vi[iv][iu+1], vi[iv+1][iu+1], vi[iv+1][iu], vi[iv][iu]))
            fi.material_index = 1
            for lp in fi.loops:
                lp[uv_co].uv = (0.5, 0.5)

    # Stitch all 4 thickness perimeter edges so coat reads as thick luxurious tailored fabric
    for iu in range(n_u - 1):
        u0, u1 = iu / float(n_u - 1), (iu + 1) / float(n_u - 1)
        # Bottom hem wall (gold edge!)
        fb = bm_co.faces.new((vo[-1][iu], vi[-1][iu], vi[-1][iu+1], vo[-1][iu+1]))
        fb.material_index = 0
        for lp, uu in zip(fb.loops, (u0, u0, u1, u1)):
            lp[uv_co].uv = (uu, 0.01)
        # Top shoulder edge wall
        ft = bm_co.faces.new((vo[0][iu+1], vi[0][iu+1], vi[0][iu], vo[0][iu]))
        ft.material_index = 0
        for lp, uu in zip(ft.loops, (u1, u1, u0, u0)):
            lp[uv_co].uv = (uu, 0.99)
    for iv in range(n_v - 1):
        v0, v1 = 1.0 - iv / float(n_v - 1), 1.0 - (iv + 1) / float(n_v - 1)
        fl = bm_co.faces.new((vo[iv][0], vi[iv][0], vi[iv+1][0], vo[iv+1][0]))
        fl.material_index = 0
        for lp, vv in zip(fl.loops, (v0, v0, v1, v1)):
            lp[uv_co].uv = (0.01, vv)
        fr = bm_co.faces.new((vo[iv+1][-1], vi[iv+1][-1], vi[iv][-1], vo[iv][-1]))
        fr.material_index = 0
        for lp, vv in zip(fr.loops, (v1, v1, v0, v0)):
            lp[uv_co].uv = (0.99, vv)

    coat_obj = create_mesh_in_armature("Lucci_CP0_Coat", bm_co, arm, mats["cape_outer"], smooth=True)
    coat_obj.data.materials.append(mats["cape_inner"])
    # Weight coat cleanly to Body_Chest_04 so when Lucci leans forward in run, coat swings UP & BACK!
    assign_single_bone_weight(coat_obj, "Body_Chest_04")
    objs.append(coat_obj)

    # --- 2. High Dramatic Flared Standing CP0 Collar w/ Gold Edge Piping ---
    # Generous radius behind neck so Lucci's lush wavy hair clears comfortably inside!
    bm_col = bmesh.new()
    uv_col = bm_col.loops.layers.uv.new("UVMap")
    bm_cgold = bmesh.new()
    uv_cg = bm_cgold.loops.layers.uv.new("UVMap")
    n_cu, n_cv = 29, 7
    co_o, co_i = [], []
    col_thick = 0.0085
    for iv in range(n_cv):
        tv = iv / float(n_cv - 1)
        ro, ri = [], []
        for iu in range(n_cu):
            s = (iu / float(n_cu - 1)) * 2.0 - 1.0  # -1..+1
            ang = s * math.radians(104.0)           # clean regal opening well behind Hattori & shoulders!
            # Flared wide outward as it rises so wavy hair sits dramatically INSIDE the collar!
            rx = 0.128 + 0.050 * (tv ** 0.85)
            ry = 0.118 + 0.050 * (tv ** 0.85)
            # Collar taller around back/sides (~10.6cm), tapering smoothly downward at front corners
            h_env = 0.106 * (1.0 - 0.48 * (abs(s) ** 2.0))
            z = (sh_top - 0.006) + tv * h_env
            x = torso_cx + math.sin(ang) * rx
            y = 0.038 + math.cos(ang) * ry
            n_out = Vector((math.sin(ang), math.cos(ang), -0.18)).normalized()
            po = Vector((x, y, z))
            ro.append(bm_col.verts.new(po))
            ri.append(bm_col.verts.new(po - n_out * col_thick))
        co_o.append(ro)
        co_i.append(ri)

    for iv in range(n_cv - 1):
        for iu in range(n_cu - 1):
            fo = bm_col.faces.new((co_o[iv][iu], co_o[iv][iu+1], co_o[iv+1][iu+1], co_o[iv+1][iu]))
            fo.material_index = 0
            for lp in fo.loops: lp[uv_col].uv = (0.5, 0.25)
            fi = bm_col.faces.new((co_i[iv][iu+1], co_i[iv][iu], co_i[iv+1][iu], co_i[iv+1][iu+1]))
            fi.material_index = 1
            for lp in fi.loops: lp[uv_col].uv = (0.5, 0.5)
    for iu in range(n_cu - 1):
        bm_col.faces.new((co_o[-1][iu], co_o[-1][iu+1], co_i[-1][iu+1], co_i[-1][iu])).material_index = 0
        bm_col.faces.new((co_o[0][iu+1], co_o[0][iu], co_i[0][iu], co_i[0][iu+1])).material_index = 0
    for iv in range(n_cv - 1):
        bm_col.faces.new((co_o[iv][0], co_o[iv+1][0], co_i[iv+1][0], co_i[iv][0])).material_index = 0
        bm_col.faces.new((co_o[iv+1][-1], co_o[iv][-1], co_i[iv][-1], co_i[iv+1][-1])).material_index = 0

    col_obj = create_mesh_in_armature("Lucci_CP0_Collar", bm_col, arm, mats["hat"], smooth=True)
    col_obj.data.materials.append(mats["cape_inner"])
    assign_single_bone_weight(col_obj, "Body_Chest_04")
    objs.append(col_obj)

    # Crisp metallic gold piping wrapping top & front edges of high standing collar!
    # Recompute exact collar rim in world coords cleanly
    rim_pts = []
    for iv in range(n_cv):
        tv = iv / float(n_cv - 1)
        ang = -math.radians(104.0)
        rx = 0.128 + 0.050 * (tv ** 0.85); ry = 0.118 + 0.050 * (tv ** 0.85)
        h_env = 0.106 * (1.0 - 0.48)
        rim_pts.append(Vector((torso_cx + math.sin(ang)*rx, 0.038 + math.cos(ang)*ry, sh_top - 0.006 + tv*h_env)))
    for iu in range(n_cu):
        s = (iu / float(n_cu - 1)) * 2.0 - 1.0
        ang = s * math.radians(104.0)
        h_env = 0.106 * (1.0 - 0.48 * (abs(s) ** 2.0))
        rim_pts.append(Vector((torso_cx + math.sin(ang)*0.178, 0.038 + math.cos(ang)*0.168, sh_top - 0.006 + h_env)))
    for iv in range(n_cv - 1, -1, -1):
        tv = iv / float(n_cv - 1)
        ang = math.radians(104.0)
        rx = 0.128 + 0.050 * (tv ** 0.85); ry = 0.118 + 0.050 * (tv ** 0.85)
        h_env = 0.106 * (1.0 - 0.48)
        rim_pts.append(Vector((torso_cx + math.sin(ang)*rx, 0.038 + math.cos(ang)*ry, sh_top - 0.006 + tv*h_env)))
    add_tube(bm_cgold, rim_pts, [0.0046] * len(rim_pts), n_sides=8, cap_ends=True, uv_layer=uv_cg)

    # Ornate twin gold rosette clasp buttons at upper front collar corners + gentle braided gold drape cord
    clasp_l = Vector((torso_cx + 0.108, surface_front_y(bvh, torso_cx + 0.108, sh_top - 0.038, -0.078) - 0.014, sh_top - 0.034))
    clasp_r = Vector((torso_cx - 0.108, surface_front_y(bvh, torso_cx - 0.108, sh_top - 0.038, -0.078) - 0.014, sh_top - 0.034))
    for cp in (clasp_l, clasp_r):
        add_ellipsoid(bm_cgold, cp, Vector((0.0135, 0.0072, 0.0135)), u_seg=14, v_seg=8, uv_layer=uv_cg)
        add_ellipsoid(bm_cgold, cp + Vector((0, -0.004, 0)), Vector((0.0085, 0.005, 0.0085)), u_seg=10, v_seg=6, uv_layer=uv_cg)
    # Two delicate sweeping gold aiguillette cords hanging gracefully under the collar (clear of tie knot!)
    for sag, rad in [(0.026, 0.0032), (0.044, 0.0024)]:
        c_pts = []
        for k in range(15):
            t = k / 14.0
            p = clasp_r.lerp(clasp_l, t)
            drop = math.sin(t * math.pi)
            p.z -= sag * drop
            p.y = min(p.y, surface_front_y(bvh, p.x, p.z, -0.088) - 0.018) - 0.005 * drop
            c_pts.append(p)
        add_tube(bm_cgold, c_pts, [rad]*len(c_pts), n_sides=8, cap_ends=True, uv_layer=uv_cg)

    # --- 3. Ornate Sculpted Gold Fringe Epaulettes (both shoulders!) ---
    bm_ep_pad = bmesh.new()
    uv_epp = bm_ep_pad.loops.layers.uv.new("UVMap")
    right_perch = Vector((torso_cx - 0.188, 0.018, sh_top + 0.030))

    for s in (-1, 1):
        # Contoured slightly arched oval-rectangular shoulder board spanning from x=0.115 to x=0.252
        ep_y = 0.018
        ep_inner_x = torso_cx + s * 0.118
        ep_outer_x = torso_cx + s * 0.256
        ep_mid_x = 0.5 * (ep_inner_x + ep_outer_x)
        ep_z_in = sh_top + 0.018
        ep_z_out = sh_top + 0.006
        if s == -1:
            right_perch = Vector((ep_mid_x - 0.004, ep_y, 0.5*(ep_z_in + ep_z_out) + 0.016))

        # Sculpted thick rounded cushion shoulder board (gold base + dark navy velvet center inset)
        n_ex = 10
        n_ey = 10
        g_top, g_bot = [], []
        for ix in range(n_ex):
            tx = ix / float(n_ex - 1)
            x = ep_inner_x + (ep_outer_x - ep_inner_x) * tx
            # Slightly wider rounded crescent at the outer shoulder tip!
            hw_y = 0.046 + 0.018 * math.sin(tx * math.pi * 0.85) + 0.014 * (tx ** 1.6)
            if tx > 0.82:
                u = (tx - 0.82) / 0.18
                hw_y *= math.sqrt(max(0.08, 1.0 - u * u * 0.82))
            z_c = ep_z_in * (1 - tx) + ep_z_out * tx + 0.010 * math.sin(tx * math.pi)
            rt, rb = [], []
            for iy in range(n_ey):
                ty = (iy / float(n_ey - 1)) * 2.0 - 1.0
                y = ep_y + ty * hw_y
                dome = 0.012 * (1.0 - ty * ty * 0.65)
                rt.append(bm_cgold.verts.new(Vector((x, y, z_c + dome))))
                rb.append(bm_cgold.verts.new(Vector((x, y, z_c - 0.008))))
            g_top.append(rt)
            g_bot.append(rb)
        for ix in range(n_ex - 1):
            for iy in range(n_ey - 1):
                bm_cgold.faces.new((g_top[ix][iy], g_top[ix+1][iy], g_top[ix+1][iy+1], g_top[ix][iy+1]))
                bm_cgold.faces.new((g_bot[ix][iy+1], g_bot[ix+1][iy+1], g_bot[ix+1][iy], g_bot[ix][iy]))
        for ix in range(n_ex - 1):
            bm_cgold.faces.new((g_top[ix][0], g_bot[ix][0], g_bot[ix+1][0], g_top[ix+1][0]))
            bm_cgold.faces.new((g_top[ix+1][-1], g_bot[ix+1][-1], g_bot[ix][-1], g_top[ix][-1]))
        for iy in range(n_ey - 1):
            bm_cgold.faces.new((g_top[0][iy+1], g_bot[0][iy+1], g_bot[0][iy], g_top[0][iy]))
            bm_cgold.faces.new((g_top[-1][iy], g_bot[-1][iy], g_bot[-1][iy+1], g_top[-1][iy+1]))

        # Dark royal-navy recessed velvet pad resting subtly on top of the gold board
        add_ellipsoid(bm_ep_pad, Vector((ep_mid_x, ep_y, 0.5*(ep_z_in + ep_z_out) + 0.0125)),
                      Vector((0.052, 0.036, 0.0055)), rot_euler=(0.0, s * math.radians(5.0), 0.0),
                      u_seg=14, v_seg=8, uv_layer=uv_epp)
        # Raised gold inner anchor rivet button near collar
        add_ellipsoid(bm_cgold, Vector((ep_inner_x + s * 0.022, ep_y, ep_z_in + 0.017)),
                      Vector((0.0095, 0.0095, 0.0058)), u_seg=10, v_seg=6, uv_layer=uv_cg)

        # Raised braided curved metallic gold outer crescent rim cradling the bullion fringe!
        cres_pts = []
        for k in range(15):
            a = -math.pi * 0.56 + math.pi * 1.12 * (k / 14.0)
            px = ep_outer_x - s * 0.018 + s * math.cos(a) * 0.028
            py = ep_y + math.sin(a) * 0.068
            pz = ep_z_out + 0.014 * math.cos(a * 0.7)
            cres_pts.append(Vector((px, py, pz)))
        add_tube(bm_cgold, cres_pts, [0.0105] * len(cres_pts), n_sides=10, cap_ends=True, uv_layer=uv_cg)

        # 17 hanging sculpted metallic gold bullion fringe tassels draping smoothly over shoulder curve!
        n_fringe = 17
        for fi in range(n_fringe):
            a = -math.pi * 0.54 + math.pi * 1.08 * (fi / float(n_fringe - 1))
            ca, sa = math.cos(a), math.sin(a)
            root_p = Vector((ep_outer_x - s * 0.012 + s * ca * 0.028, ep_y + sa * 0.066, ep_z_out + 0.006))
            mid_p  = root_p + Vector((s * (0.014 + 0.008 * ca), sa * 0.014, -0.028))
            tip_p  = mid_p  + Vector((s * (0.005 + 0.004 * ca), sa * 0.005, -0.036))
            t_pts = catmull_rom([root_p, mid_p, tip_p], samples_per_seg=3)
            add_tube(bm_cgold, t_pts, [0.0052 * (1.0 - 0.18 * (k / float(len(t_pts)-1))) for k in range(len(t_pts))],
                     n_sides=6, cap_ends=True, uv_layer=uv_cg)

    ep_pad_obj = create_mesh_in_armature("Lucci_EpauletteVelvet", bm_ep_pad, arm, mats["cape_inner"], smooth=True)
    assign_single_bone_weight(ep_pad_obj, "Body_Chest_04")
    objs.append(ep_pad_obj)

    cgold_obj = create_mesh_in_armature("Lucci_CP0_CoatGold", bm_cgold, arm, mats["gold"], smooth=True)
    assign_single_bone_weight(cgold_obj, "Body_Chest_04")
    objs.append(cgold_obj)

    # --- 4. Pair of Empty Draped White Admiral Side Sleeves (sweeping safely behind active arms!) ---
    bm_slv = bmesh.new()
    uv_slv = bm_slv.loops.layers.uv.new("UVMap")
    bm_scuff = bmesh.new()
    uv_sc = bm_scuff.loops.layers.uv.new("UVMap")
    bm_snavy = bmesh.new()
    uv_sn = bm_snavy.loops.layers.uv.new("UVMap")

    for s in (-1, 1):
        # Soft, organically draped empty admiral sleeve tucked smoothly beneath gold epaulette fringe!
        slv_ctrl = [
            Vector((torso_cx + s * 0.198, back_y_top + 0.042, sh_top - 0.048)),
            Vector((torso_cx + s * 0.252, back_y_top + 0.112, sh_top - 0.175)),
            Vector((torso_cx + s * 0.288, back_y_top + 0.196, sh_top - 0.340)),
            Vector((torso_cx + s * 0.312, back_y_top + 0.278, sh_top - 0.500)),
            Vector((torso_cx + s * 0.326, back_y_top + 0.346, sh_top - 0.630)),
        ]
        s_pts = catmull_rom(slv_ctrl, samples_per_seg=4)
        ns = len(s_pts)
        n_ring = 18
        rings = []
        in_rings = []
        for i, p in enumerate(s_pts):
            t = i / float(ns - 1)
            tang = (s_pts[min(ns-1, i+1)] - s_pts[max(0, i-1)]).normalized()
            side = Vector((s, 0.25, 0.0)).normalized()
            up_n = side.cross(tang).normalized()
            side = tang.cross(up_n).normalized()
            # Natural rounded shoulder-cap entry + flattened-oval empty sleeve drape
            cap_taper = 0.78 + 0.22 * min(1.0, t / 0.14)
            rx = (0.068 * (1.0 - 0.14 * t) + 0.006 * (t ** 2)) * cap_taper
            ry = (0.046 * (1.0 - 0.32 * t)) * cap_taper
            ring = []
            for k in range(n_ring):
                a = 2.0 * math.pi * k / n_ring
                ripple = 1.0 + 0.06 * math.cos(3.0 * a + t * 2.5) * t
                ring.append(bm_slv.verts.new(p + (side * math.cos(a) * rx + up_n * math.sin(a) * ry) * ripple))
            rings.append(ring)

            # Navy & twin gold admiral cuff bands near wrist opening (t ~ 0.85..0.99)
            if i == ns - 2:
                for off_t, rad_t, target_bm, target_uv in [
                    (0.84, 0.0052, bm_scuff, uv_sc),
                    (0.95, 0.0052, bm_scuff, uv_sc),
                ]:
                    ci = int(round(off_t * (ns - 1)))
                    cp = s_pts[ci]
                    ct = (s_pts[min(ns-1, ci+1)] - s_pts[max(0, ci-1)]).normalized()
                    cs = Vector((s, 0.25, 0.0)).normalized()
                    cu = cs.cross(ct).normalized()
                    cs = ct.cross(cu).normalized()
                    crx = (0.068*(1-0.14*off_t) + 0.006*off_t**2) * 1.045
                    cry = (0.046*(1-0.32*off_t)) * 1.06
                    c_loop = [cp + cs * math.cos(2*math.pi*k/n_ring)*crx + cu * math.sin(2*math.pi*k/n_ring)*cry
                              for k in range(n_ring + 1)]
                    add_tube(target_bm, c_loop, [rad_t]*len(c_loop), n_sides=8, cap_ends=False, uv_layer=target_uv)
                # Navy stripe between the two gold cuff rings
                n_lo_i, n_hi_i = int(round(0.85*(ns-1))), int(round(0.95*(ns-1)))
                nr = []
                for ci in (n_lo_i, n_hi_i):
                    ot = ci / float(ns - 1)
                    cp = s_pts[ci]
                    ct = (s_pts[min(ns-1, ci+1)] - s_pts[max(0, ci-1)]).normalized()
                    cs = Vector((s, 0.25, 0.0)).normalized()
                    cu = cs.cross(ct).normalized(); cs = ct.cross(cu).normalized()
                    crx = (0.068*(1-0.14*ot) + 0.006*ot**2) * 1.032
                    cry = (0.046*(1-0.32*ot)) * 1.042
                    nr.append([bm_snavy.verts.new(cp + cs*math.cos(2*math.pi*k/n_ring)*crx + cu*math.sin(2*math.pi*k/n_ring)*cry)
                               for k in range(n_ring)])
                for k in range(n_ring):
                    kn = (k + 1) % n_ring
                    bm_snavy.faces.new((nr[0][k], nr[0][kn], nr[1][kn], nr[1][k]))

        for i in range(ns - 1):
            v0, v1 = 1.0 - i / float(ns - 1), 1.0 - (i + 1) / float(ns - 1)
            for k in range(n_ring):
                kn = (k + 1) % n_ring
                f = bm_slv.faces.new((rings[i][k], rings[i][kn], rings[i+1][kn], rings[i+1][k]))
                f.material_index = 0
                f.loops[0][uv_slv].uv = (k/n_ring, v0)
                f.loops[1][uv_slv].uv = ((k+1)/n_ring, v0)
                f.loops[2][uv_slv].uv = ((k+1)/n_ring, v1)
                f.loops[3][uv_slv].uv = (k/n_ring, v1)
        # Recessed dark hollow cuff interior (reads cleanly from below!)
        cuff_p = s_pts[-1]
        cuff_in_p = s_pts[-3]
        inner_r = [bm_slv.verts.new(cuff_p.lerp(v.co, 0.78)) for v in rings[-1]]
        deep_ctr = bm_slv.verts.new(cuff_in_p)
        for k in range(n_ring):
            kn = (k + 1) % n_ring
            f1 = bm_slv.faces.new((rings[-1][k], rings[-1][kn], inner_r[kn], inner_r[k]))
            f1.material_index = 0
            f2 = bm_slv.faces.new((inner_r[k], inner_r[kn], deep_ctr))
            f2.material_index = 1
        try:
            bm_slv.faces.new(list(reversed(rings[0]))).material_index = 0
        except ValueError:
            pass

    slv_obj = create_mesh_in_armature("Lucci_CP0_DrapedSleeves", bm_slv, arm, mats["hat"], smooth=True)
    slv_obj.data.materials.append(mats["cape_inner"])
    assign_single_bone_weight(slv_obj, "Body_Chest_04")
    objs.append(slv_obj)

    scuff_obj = create_mesh_in_armature("Lucci_SleeveCuffGold", bm_scuff, arm, mats["gold"], smooth=True)
    assign_single_bone_weight(scuff_obj, "Body_Chest_04")
    objs.append(scuff_obj)

    snavy_obj = create_mesh_in_armature("Lucci_SleeveCuffNavy", bm_snavy, arm, mats["cape_inner"], smooth=True)
    assign_single_bone_weight(snavy_obj, "Body_Chest_04")
    objs.append(snavy_obj)

    return objs, right_perch


# ------------------------------------------------------------------ Hattori the White Pigeon!

def build_hattori(perch_pos: Vector, arm: bpy.types.Object,
                  mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """Build smooth plump sculpted Hattori the white pigeon perched securely on Lucci's
    right shoulder gold epaulette (`-X`), complete with layered folded wings + twin grey
    wing-bars, fanned tail, glossy dark anime button eyes w/ catchlight, warm orange-gold
    beak + puffy white cere, tiny pink gripping toes, and iconic matte-black bowtie/necktie
    with polished gold knot!"""
    # Turn Hattori gently ~14 deg inward/heroic so he looks proudly toward the viewer!
    rot = Euler((0.0, 0.0, math.radians(-14.0)), "XYZ").to_matrix().to_4x4()
    xf = Matrix.Translation(perch_pos) @ rot

    def pw(x: float, y: float, z: float) -> Vector:
        return xf @ Vector((x, y, z))

    def build_local_obj(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material) -> bpy.types.Object:
        for v in bm.verts:
            v.co = xf @ v.co
        obj = create_mesh_in_armature(name, bm, arm, mat, smooth=True)
        assign_single_bone_weight(obj, "Body_Chest_04")
        return obj

    # --- 1. Plump Smooth Lofted Avian Body + Proud Arched Neck + Round Head ---
    # Nestled cozy & low directly onto the gold epaulette (no skinny stilt legs!)
    bm_body = bmesh.new()
    uv_b = bm_body.loops.layers.uv.new("UVMap")
    slices = [
        (+0.072, 0.029, 0.011, 0.010, math.radians(-52)),
        (+0.056, 0.035, 0.027, 0.023, math.radians(-42)),
        (+0.034, 0.044, 0.044, 0.037, math.radians(-28)),
        (+0.010, 0.054, 0.054, 0.049, math.radians(-12)),
        (-0.009, 0.068, 0.055, 0.052, math.radians(3)),   # proud full pigeon chest/crop!
        (-0.018, 0.088, 0.048, 0.045, math.radians(10)),
        (-0.022, 0.108, 0.036, 0.035, math.radians(6)),   # sleek tapered neck (bowtie sits here!)
        (-0.024, 0.124, 0.032, 0.032, math.radians(2)),
        (-0.027, 0.141, 0.037, 0.039, math.radians(-2)),  # cute plump cheeks
        (-0.029, 0.156, 0.038, 0.040, math.radians(-4)),  # round pigeon head!
        (-0.027, 0.170, 0.033, 0.034, math.radians(-4)),
        (-0.024, 0.181, 0.022, 0.023, math.radians(-2)),
        (-0.022, 0.187, 0.008, 0.009, 0.0),
    ]
    n_seg = 24
    rings = []
    for yc, zc, rx, ry, pitch in slices:
        cp, sp = math.cos(pitch), math.sin(pitch)
        r = []
        for s in range(n_seg):
            a = 2.0 * math.pi * s / n_seg
            lx = math.cos(a) * rx
            ly = math.sin(a) * ry
            wy = yc + ly * cp
            wz = zc + ly * sp
            r.append(bm_body.verts.new(Vector((lx, wy, wz))))
        rings.append(r)

    for i in range(len(rings) - 1):
        v0, v1 = 1.0 - i / float(len(rings) - 1), 1.0 - (i + 1) / float(len(rings) - 1)
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            f = bm_body.faces.new((rings[i][s], rings[i][sn], rings[i+1][sn], rings[i+1][s]))
            f.loops[0][uv_b].uv = (s/n_seg, v0)
            f.loops[1][uv_b].uv = ((s+1)/n_seg, v0)
            f.loops[2][uv_b].uv = ((s+1)/n_seg, v1)
            f.loops[3][uv_b].uv = (s/n_seg, v1)
    rump = bm_body.verts.new(Vector((0.0, 0.080, 0.026)))
    crown = bm_body.verts.new(Vector((0.0, -0.022, 0.190)))
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        f1 = bm_body.faces.new((rings[0][sn], rings[0][s], rump))
        f2 = bm_body.faces.new((rings[-1][s], rings[-1][sn], crown))
        for lp in f1.loops: lp[uv_b].uv = (0.5, 0.95)
        for lp in f2.loops: lp[uv_b].uv = (0.5, 0.05)

    # Folded sculpted layered wings hugging both flanks + crossing primary feather tips
    bm_grey = bmesh.new()
    uv_gr = bm_grey.loops.layers.uv.new("UVMap")
    for s in (-1, 1):
        add_ellipsoid(
            bm_body,
            Vector((s * 0.043, 0.014, 0.064)),
            Vector((0.023, 0.059, 0.037)),
            rot_euler=(math.radians(-26), s * math.radians(14), s * math.radians(12)),
            u_seg=18, v_seg=12, uv_layer=uv_b,
        )
        for fi in range(5):
            ft = fi / 4.0
            f_pts = catmull_rom([
                Vector((s * (0.047 - ft*0.008), 0.008 + ft*0.010, 0.074 - ft*0.010)),
                Vector((s * (0.045 - ft*0.012), 0.054 + ft*0.014, 0.048 - ft*0.008)),
                Vector((s * (0.014 - ft*0.006), 0.110 + ft*0.012, 0.019 - ft*0.004)),
            ], samples_per_seg=3)
            add_lofted_ribbon(bm_body, uv_b, f_pts,
                              [0.012, 0.014, 0.011, 0.009, 0.006, 0.003, 0.001],
                              [0.005]*7, Vector((s * 0.85, 0.15, 0.50)), n_sides=6, crescent=0.2, cap_tip=True)

        # Two crisp iconic cool-grey pigeon wing-bars positioned clearly visible from front-3/4 too!
        for bar_i, (by_off, bz_off) in enumerate([(0.012, 0.066), (0.032, 0.054)]):
            b_pts = []
            for k in range(7):
                u = (k / 6.0) * 2.0 - 1.0
                px = s * (0.062 - 0.012 * (u * u) - bar_i * 0.005)
                py = by_off - u * 0.012
                pz = bz_off + u * 0.023
                b_pts.append(Vector((px, py, pz)))
            add_tube(bm_grey, b_pts, [0.0048] * len(b_pts), n_sides=8, cap_ends=True, uv_layer=uv_gr)

    # 7-feather fanned pigeon tail sweeping cleanly down-back off the epaulette!
    for ti in range(7):
        frac = (ti / 6.0) * 2.0 - 1.0
        t_pts = catmull_rom([
            Vector((frac * 0.014, 0.062, 0.034)),
            Vector((frac * 0.030, 0.112, 0.016)),
            Vector((frac * 0.042, 0.158, -0.004 - abs(frac)*0.008)),
        ], samples_per_seg=3)
        add_lofted_ribbon(bm_body, uv_b, t_pts,
                          [0.010, 0.013, 0.014, 0.014, 0.012, 0.008, 0.002],
                          [0.0032]*7, Vector((0, 0.35, 0.94)), n_sides=6, crescent=0.1, cap_tip=True)
        gb_p = Vector((frac * 0.037, 0.140, 0.005 - abs(frac)*0.006))
        add_ellipsoid(bm_grey, gb_p, Vector((0.011, 0.010, 0.0036)),
                      rot_euler=(math.radians(-24), 0, -frac*0.2), u_seg=8, v_seg=6, uv_layer=uv_gr)

    # Cute sculpted puffy white pigeon cere bridging forehead to upper beak
    add_ellipsoid(bm_body, Vector((0.0, -0.066, 0.154)), Vector((0.011, 0.0075, 0.0065)), u_seg=12, v_seg=8, uv_layer=uv_b)

    body_obj = build_local_obj("Hattori_Body", bm_body, mats["hattori"])
    grey_obj = build_local_obj("Hattori_WingBars", bm_grey, mats["hattori_grey"])

    # --- 2. Bright Glossy Dark Anime Button Eyes + Crisp White Specular Pinpoints ---
    bm_eye = bmesh.new()
    bm_hl = bmesh.new()
    for s in (-1, 1):
        ec = Vector((s * 0.0270, -0.0545, 0.160))
        add_ellipsoid(bm_eye, ec, Vector((0.0096, 0.0094, 0.0098)), u_seg=14, v_seg=10)
        add_ellipsoid(bm_hl, ec + Vector((s * 0.0042, -0.0068, 0.0040)), Vector((0.0033, 0.0030, 0.0034)), u_seg=8, v_seg=6)
        add_ellipsoid(bm_hl, ec + Vector((s * 0.0052, -0.0056, -0.0030)), Vector((0.0016, 0.0016, 0.0016)), u_seg=6, v_seg=5)
    eye_obj = build_local_obj("Hattori_Eyes", bm_eye, mats["eye_black"])
    hl_obj = build_local_obj("Hattori_EyeHL", bm_hl, mats["eye_white"])

    # --- 3. Smooth Curved Warm Amber-Orange Beak ---
    bm_beak = bmesh.new()
    uv_bk = bm_beak.loops.layers.uv.new("UVMap")
    bk_up = catmull_rom([
        Vector((0.0, -0.065, 0.151)),
        Vector((0.0, -0.080, 0.149)),
        Vector((0.0, -0.093, 0.144)),
        Vector((0.0, -0.098, 0.138)),
    ], samples_per_seg=3)
    add_lofted_ribbon(bm_beak, uv_bk, bk_up, [0.0115 * (1 - i/(len(bk_up)-1))**0.80 for i in range(len(bk_up))],
                      [0.0074 * (1 - i/(len(bk_up)-1))**0.80 for i in range(len(bk_up))],
                      Vector((0, 0.2, 1)), n_sides=10, crescent=0.1, cap_tip=True)
    bk_lo = catmull_rom([
        Vector((0.0, -0.063, 0.144)),
        Vector((0.0, -0.078, 0.143)),
        Vector((0.0, -0.090, 0.141)),
    ], samples_per_seg=3)
    add_lofted_ribbon(bm_beak, uv_bk, bk_lo, [0.0092 * (1 - i/(len(bk_lo)-1))**0.85 for i in range(len(bk_lo))],
                      [0.0046 * (1 - i/(len(bk_lo)-1))**0.85 for i in range(len(bk_lo))],
                      Vector((0, 0, -1)), n_sides=8, crescent=0.1, cap_tip=True)
    beak_obj = build_local_obj("Hattori_Beak", bm_beak, mats["beak"])

    # --- 4. Cute Short Sturdy Warm-Pink Gripping Toes Seated Solidly ON the Epaulette! ---
    bm_feet = bmesh.new()
    for s in (-1, 1):
        lx = s * 0.020
        add_tube(bm_feet, [Vector((lx, 0.004, 0.024)), Vector((lx, -0.002, 0.009)), Vector((lx, -0.004, -0.002))],
                 [0.0052, 0.0042, 0.0040], n_sides=8, cap_ends=True)
        for t_ang, t_len in [(-0.42, 0.024), (0.0, 0.029), (0.42, 0.024)]:
            tx = math.sin(t_ang) * t_len
            ty = -math.cos(t_ang) * t_len
            add_tube(bm_feet, [
                Vector((lx, -0.004, 0.002)),
                Vector((lx + tx*0.55, -0.004 + ty*0.55, 0.001)),
                Vector((lx + tx, -0.004 + ty, -0.006)),
            ], [0.0038, 0.0030, 0.0020], n_sides=6, cap_ends=True)
        add_tube(bm_feet, [Vector((lx, -0.002, 0.002)), Vector((lx, 0.017, -0.005))], [0.0034, 0.0020], n_sides=6, cap_ends=True)
    feet_obj = build_local_obj("Hattori_Feet", bm_feet, mats["feet"])

    # --- 5. Iconic Tiny Matte-Black Necktie / Bowtie w/ Sleek Gold Center Knot! ---
    bm_bow = bmesh.new()
    uv_bw = bm_bow.loops.layers.uv.new("UVMap")
    nz = 0.113
    ny = -0.022
    # Snug dark collar ribbon ring around Hattori's neck
    col_ring = [Vector((math.cos(2*math.pi*k/20)*0.0355, ny + math.sin(2*math.pi*k/20)*0.0345, nz))
                for k in range(21)]
    add_tube(bm_bow, col_ring, [0.0044]*len(col_ring), n_sides=8, cap_ends=False, uv_layer=uv_bw)
    # Crisp pleated twin bowtie wings facing forward (-Y)
    knot_c = Vector((0.0, ny - 0.0365, nz - 0.001))
    for s in (-1, 1):
        w_pts = [
            knot_c + Vector((s * 0.003, 0.0, 0.0)),
            knot_c + Vector((s * 0.018, 0.003, 0.001)),
            knot_c + Vector((s * 0.033, 0.009, 0.002)),
        ]
        # Fan wing vertical height nicely wide at outer ends!
        add_lofted_ribbon(bm_bow, uv_bw, w_pts, [0.006, 0.0125, 0.0165], [0.0048, 0.0052, 0.0036],
                          Vector((0, -1, 0)), n_sides=8, crescent=0.1, cap_tip=False)
    # Cute tiny hanging necktie blade + crisp slanted side ribbon tails!
    t_blade = [
        knot_c + Vector((0.0, -0.002, -0.004)),
        knot_c + Vector((0.0, -0.008, -0.020)),
        knot_c + Vector((0.0, -0.012, -0.038)),
        knot_c + Vector((0.0, -0.011, -0.050)),
    ]
    add_lofted_ribbon(bm_bow, uv_bw, t_blade, [0.0065, 0.0095, 0.0115, 0.001], [0.0034]*4,
                      Vector((0, -1, 0)), n_sides=8, crescent=0.1, cap_tip=True)
    bow_obj = build_local_obj("Hattori_Bowtie", bm_bow, mats["hat_band"])

    # Polished metallic gold center knot!
    bm_knot = bmesh.new()
    add_ellipsoid(bm_knot, knot_c + Vector((0, -0.0032, 0)), Vector((0.0082, 0.0068, 0.0078)), u_seg=12, v_seg=8)
    knot_obj = build_local_obj("Hattori_BowtieKnot", bm_knot, mats["gold"])

    return [body_obj, grey_obj, eye_obj, hl_obj, beak_obj, feet_obj, bow_obj, knot_obj]


# ------------------------------------------------------------------ Grounding, Export & Validation

def ground_and_center_root(root: bpy.types.Object, arm: bpy.types.Object,
                           foot_objs: list[bpy.types.Object]) -> None:
    """Center X/Y cleanly in rest pose and seat shoe soles flat at Z = 0.000 (glTF Y = 0.000)."""
    arm.data.pose_position = "REST"
    root.scale = (TARGET_SCALE, TARGET_SCALE, TARGET_SCALE)
    root.location = (0.0, 0.0, 0.0)
    root.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    # Center horizontally on pelvis bone head
    pelv_w = arm.matrix_world @ arm.data.bones["Body_Pelvis_01"].head_local
    min_z = float("inf")
    for fo in foot_objs:
        mw = fo.matrix_world
        for v in fo.data.vertices:
            wz = (mw @ v.co).z
            if wz < min_z:
                min_z = wz
    root.location = Vector((-pelv_w.x, -pelv_w.y, -min_z))
    bpy.context.view_layer.update()


def validate_reimported_glb(glb_path: str) -> dict:
    """Re-import exported GLB from disk and verify bones, actions, bounds, facing, and size."""
    fsize = os.path.getsize(glb_path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    # Remove only Blender's auto-generated bone-shape Icosphere (if unparented/unlinked) for bbox measure
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere") and len(o.vertex_groups) == 0 and len(o.data.materials) == 0:
            bpy.data.objects.remove(o, do_unlink=True)

    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    assert len(arms) == 1, f"Expected 1 armature, got {len(arms)}"
    arm = arms[0]
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    tot_v, tot_t = 0, 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for m in meshes:
        m.data.calc_loop_triangles()
        tot_v += len(m.data.vertices)
        tot_t += len(m.data.loop_triangles)
        mw = m.matrix_world
        for v in m.data.vertices:
            w = mw @ v.co
            mn.x = min(mn.x, w.x); mn.y = min(mn.y, w.y); mn.z = min(mn.z, w.z)
            mx.x = max(mx.x, w.x); mx.y = max(mx.y, w.y); mx.z = max(mx.z, w.z)

    # Also check idle pose minZ and facing (+Z glTF = -Y Blender nose front!)
    arm.data.pose_position = "POSE"
    idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), None)
    idle_min_z = mn.z
    if idle_act:
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        bpy.context.scene.frame_set(int((idle_act.frame_range[0] + idle_act.frame_range[1]) * 0.5))
        deps = bpy.context.evaluated_depsgraph_get()
        iz = 1e9
        for m in meshes:
            if "outline" in m.name.lower():
                continue
            ev = m.evaluated_get(deps)
            me = ev.to_mesh()
            for v in me.vertices:
                iz = min(iz, (m.matrix_world @ v.co).z)
            ev.to_mesh_clear()
        idle_min_z = iz

    face_m = next((m for m in meshes if "HeadFace" in m.name and "Outline" not in m.name), None)
    facing_ok = True
    if face_m:
        arm.data.pose_position = "REST"
        bpy.context.view_layer.update()
        f_ys = [(face_m.matrix_world @ v.co).y for v in face_m.data.vertices]
        facing_ok = min(f_ys) < -0.05  # nose faces -Y Blender => +Z glTF!

    stats = {
        "path": glb_path,
        "bytes": fsize,
        "mb": round(fsize / (1024 * 1024), 3),
        "meshes": len(meshes),
        "verts": tot_v,
        "tris": tot_t,
        "bones": len(arm.data.bones),
        "actions": sorted(a.name for a in bpy.data.actions),
        "rest_bbox_min": [round(mn.x, 4), round(mn.y, 4), round(mn.z, 4)],
        "rest_bbox_max": [round(mx.x, 4), round(mx.y, 4), round(mx.z, 4)],
        "height_m": round(mx.z - mn.z, 4),
        "idle_min_z": round(idle_min_z, 4),
        "facing_plus_z_gltf": facing_ok,
        "images": [(im.name, im.size[0], im.size[1]) for im in bpy.data.images if im.size[0] > 0],
    }
    print("[lucci_v2] Re-import validation:\n" + json.dumps(stats, indent=2))
    with open(os.path.join(WORK_DIR, "validation.json"), "w") as vf:
        json.dump(stats, vf, indent=2)
    assert len(arm.data.bones) == 38, f"Expected 38 bones, got {len(arm.data.bones)}"
    assert len(stats["actions"]) == 8, f"Expected 8 actions, got {len(stats['actions'])}"
    assert facing_ok, "Face is NOT pointing toward +Z (glTF) / -Y (Blender)!"
    return stats


# ------------------------------------------------------------------ Cycles QA & Dramatic Portrait Rendering

def setup_cycles_inverted_hull_outlines() -> None:
    """Make reversed-winding `*Outline*` shells render like crisp Three.js FrontSide ink in Cycles."""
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
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else hex_lin("#141020")
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.0
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def setup_studio_lights(portrait_mode: bool = False) -> None:
    sc = bpy.context.scene
    for o in list(bpy.data.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o, do_unlink=True)

    def add_area(name, loc, target, energy, color, size, spread_deg=85):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.color = color
        ld.size = size
        if hasattr(ld, "spread"):
            ld.spread = math.radians(spread_deg)
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    if portrait_mode:
        # Calibrated anime key-visual CP0 studio lighting (warm sculpted nose/cheeks, crisp white hat felt, ZERO clipping!)
        add_area("Key", (-1.75, -2.45, 2.42), (0.0, 0.0, 1.66), 62, (1.00, 0.95, 0.90), 1.8, 78)
        add_area("Fill", (2.25, -1.85, 1.55), (0.0, 0.0, 1.62), 28, (0.70, 0.83, 1.00), 2.5, 98)
        add_area("RimGold", (1.35, 1.55, 2.28), (0.0, 0.0, 1.72), 135, (1.00, 0.83, 0.48), 1.1, 58)
        add_area("RimCool", (-1.45, 1.40, 2.08), (-0.15, 0.0, 1.72), 108, (0.62, 0.81, 1.00), 1.2, 62)
        add_area("FaceBounce", (0.0, -1.80, 1.25), (0.0, 0.0, 1.72), 8, (0.98, 0.93, 0.88), 1.4, 100)
    else:
        # Balanced studio lighting calibrated for crisp snow-white suit/cape pleats & warm-ivory face shading!
        add_area("Key", (-2.2, -3.2, 2.8), (0.0, 0.0, 1.1), 130, (1.00, 0.97, 0.94), 2.5, 90)
        add_area("Fill", (2.7, -2.5, 1.7), (0.0, 0.0, 1.1), 54, (0.76, 0.86, 1.00), 2.9, 105)
        add_area("BackKey", (1.15, 3.4, 2.4), (0.0, 0.0, 1.1), 86, (0.94, 0.96, 1.00), 2.2, 85)
        add_area("RimGold", (-1.9, 2.1, 2.6), (0.0, 0.0, 1.4), 68, (1.00, 0.88, 0.66), 1.5, 75)


def render_qa_and_portrait(glb_path: str, qa_path: str, portrait_path: str,
                           qa_samples: int = 28, portrait_samples: int = 44) -> None:
    """Re-import exported GLB fresh and render 4-view QA sheet + run-pose check + 512x640 portrait."""
    os.makedirs(WORK_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(qa_path)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere") and len(o.vertex_groups) == 0 and len(o.data.materials) == 0:
            bpy.data.objects.remove(o, do_unlink=True)

    setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = qa_samples
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.18
    sc.view_settings.gamma = 1.0

    sc.world = bpy.data.worlds.new("QAWorld")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.22, 0.27, 0.36, 1.0)
    bg.inputs[1].default_value = 0.28

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), None)
    if idle_act:
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        sc.frame_set(int((idle_act.frame_range[0] + idle_act.frame_range[1]) * 0.5))
    bpy.context.view_layer.update()

    # Measure evaluated idle head & body center
    deps = bpy.context.evaluated_depsgraph_get()
    earm = arm.evaluated_get(deps)
    head_pos = earm.matrix_world @ earm.pose.bones["Head_Face_06"].head
    hat_obj = bpy.data.objects.get("Lucci_TopHat")
    hat_top_z = 2.16
    if hat_obj:
        ev = hat_obj.evaluated_get(deps)
        me = ev.to_mesh()
        hat_top_z = max((hat_obj.matrix_world @ v.co).z for v in me.vertices)
        ev.to_mesh_clear()

    hattori_obj = bpy.data.objects.get("Hattori_Body")
    hattori_pos = head_pos + Vector((-0.18, 0.0, -0.06))
    if hattori_obj:
        ev = hattori_obj.evaluated_get(deps)
        me = ev.to_mesh()
        pts = [hattori_obj.matrix_world @ v.co for v in me.vertices]
        hattori_pos = sum(pts, Vector()) / len(pts)
        ev.to_mesh_clear()

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 52.0
    cam = bpy.data.objects.new("Cam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam

    def aim(loc: Vector, tgt: Vector, lens: float = 52.0):
        cam_d.lens = lens
        cam.location = loc
        cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    setup_studio_lights(portrait_mode=False)
    sc.render.resolution_x = 640
    sc.render.resolution_y = 760

    mid_z = hat_top_z * 0.49
    cx, cy = head_pos.x * 0.4, head_pos.y * 0.4
    views = [
        ("front",   Vector((cx, cy - 3.65, mid_z + 0.04)),         Vector((cx, cy, mid_z)), 48.0),
        ("hero34",  Vector((cx - 1.95, cy - 3.05, mid_z + 0.14)),  Vector((cx, cy, mid_z)), 48.0),
        ("back",    Vector((cx + 0.35, cy + 3.65, mid_z + 0.08)),  Vector((cx, cy, mid_z)), 48.0),
        ("closeup", Vector((head_pos.x - 0.16, head_pos.y - 1.16, head_pos.z + 0.03)),
                    Vector(((head_pos.x * 0.68 + hattori_pos.x * 0.32), head_pos.y, head_pos.z + 0.02)), 62.0),
    ]
    view_paths = {}
    for tag, loc, tgt, lens in views:
        aim(loc, tgt, lens)
        vp = os.path.join(WORK_DIR, f"qa_{tag}.png")
        sc.render.filepath = vp
        bpy.ops.render.render(write_still=True)
        view_paths[tag] = vp

    # Quick bonus run-pose side-3/4 verification image to ensure zero cape/leg clipping!
    run_act = next((a for a in bpy.data.actions if "run" in a.name.lower()), None)
    run_vp = os.path.join(WORK_DIR, "qa_run_check.png")
    if run_act:
        arm.animation_data.action = run_act
        sc.frame_set(int(run_act.frame_range[0]))
        sc.cycles.samples = 16
        sc.render.resolution_x = 512
        sc.render.resolution_y = 512
        aim(Vector((-2.85, -1.65, 1.15)), Vector((0.0, 0.15, 0.95)), 42.0)
        sc.render.filepath = run_vp
        bpy.ops.render.render(write_still=True)

    # Restore idle pose for dramatic 512x640 CP0 portrait!
    if idle_act:
        arm.animation_data.action = idle_act
        sc.frame_set(int((idle_act.frame_range[0] + idle_act.frame_range[1]) * 0.5))
        bpy.context.view_layer.update()
    setup_studio_lights(portrait_mode=True)
    bg.inputs[1].default_value = 0.22
    sc.view_settings.exposure = -0.26
    sc.cycles.samples = portrait_samples
    sc.render.resolution_x = 1024
    sc.render.resolution_y = 1280
    # Heroic slight low-angle 3/4 bust shot framing tall white CP0 top hat, cold face, goatee, Hattori, lapel rose, buttons & gold epaulettes!
    p_tgt = Vector((head_pos.x * 0.72 + hattori_pos.x * 0.28 + 0.012, head_pos.y, head_pos.z - 0.072))
    p_loc = Vector((p_tgt.x - 0.28, p_tgt.y - 1.56, p_tgt.z - 0.03))
    aim(p_loc, p_tgt, 58.0)
    portrait_rgba = os.path.join(WORK_DIR, "portrait_rgba.png")
    sc.render.filepath = portrait_rgba
    bpy.ops.render.render(write_still=True)

    # Compose crisp 4-view QA sheet + dramatic royal CP0 slate-gold portrait w/ drifting white pigeon feathers!
    compose_py = f"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

# --- 1. 4-View Cycles QA Sheet (2x2 high-craft layout with dark royal-slate studio backdrop) ---
tw, th = 640, 760
sheet = Image.new("RGB", (tw * 2 + 24, th * 2 + 64), (18, 22, 32))
# Subtle studio gradient panel bg
gy = np.linspace(0, 1, th)[:, None]
gx = np.linspace(-1, 1, tw)[None, :]
rad = np.clip(1.0 - (gx**2 * 0.45 + (gy - 0.44)**2 * 0.65), 0, 1)
panel_bg = np.stack([
    26 + rad * 44,
    33 + rad * 52,
    48 + rad * 66,
], axis=-1).astype(np.uint8)
panel_img = Image.fromarray(panel_bg, "RGB")

items = [
    ("front",   "FRONT · IDLE",              8,      48),
    ("hero34",  "3/4 HERO · CP0 SUIT & CAPE", tw+16, 48),
    ("back",    "BACK · COAT & WAVY HAIR",   8,      th+56),
    ("closeup", "FACE + GOATEE + HATTORI",   tw+16,  th+56),
]
paths = {view_paths!r}
sd = ImageDraw.Draw(sheet)
sd.rectangle([(0, 0), (sheet.width, 42)], fill=(12, 16, 24))
sd.text((18, 13), "ROB LUCCI · CP0 BASE (v2) — RE-IMPORTED GLB CYCLES QA", fill=(238, 206, 118))

for tag, label, x0, y0 in items:
    p = panel_img.copy().convert("RGBA")
    fg = Image.open(paths[tag]).convert("RGBA").resize((tw, th), Image.LANCZOS)
    p = Image.alpha_composite(p, fg).convert("RGB")
    pd = ImageDraw.Draw(p)
    pd.rectangle([(0, 0), (tw, 30)], fill=(12, 16, 25))
    pd.line([(0, 30), (tw, 30)], fill=(214, 178, 78), width=2)
    pd.text((12, 9), label, fill=(240, 244, 252))
    sheet.paste(p, (x0, y0))

sheet.save({qa_path!r})

# --- 2. Dramatic 512x640 CP0 Portrait (cold royal slate-gold backdrop + drifting white pigeon feathers) ---
PW, PH = 1024, 1280  # compose at 2x -> downsample cleanly to 512x640 JPEG <= 130 KB!
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
nx = (xx - PW * 0.48) / (PW * 0.55)
ny = (yy - PH * 0.44) / (PH * 0.55)
dist = np.sqrt(nx*nx + ny*ny)
ang = np.arctan2(ny, nx)

# Cold royal CP0 navy-slate radial base
r_bg = 12.0 + 36.0 * np.exp(-dist**1.6 * 1.45)
g_bg = 19.0 + 50.0 * np.exp(-dist**1.6 * 1.35)
b_bg = 34.0 + 78.0 * np.exp(-dist**1.6 * 1.20)

# Subtle regal diagonal gold aura rays behind upper-right silhouette (matching One Piece CP0 luxury vibe!)
rays = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.4)) ** 3.2
rays2 = (0.5 + 0.5 * np.cos(ang * 9.0 - 0.8)) ** 2.6
ray_mask = np.exp(-((dist - 0.52) / 0.58) ** 2) * (1.0 - np.exp(-(dist / 0.16) ** 2))
gold_side = np.clip((nx + 0.35 - ny * 0.35) * 0.85, 0.0, 1.0)
cool_side = 1.0 - gold_side

r_bg += ray_mask * (rays * (112 * gold_side + 36 * cool_side) + rays2 * 45 * gold_side)
g_bg += ray_mask * (rays * (90  * gold_side + 58 * cool_side) + rays2 * 36 * gold_side)
b_bg += ray_mask * (rays * (42  * gold_side + 98 * cool_side) + rays2 * 22 * cool_side)

# Soft glowing royal-gold rim halo directly behind Lucci's shoulders/hat
halo = np.exp(-((nx - 0.04)**2 * 1.8 + (ny + 0.02)**2 * 1.2) * 2.2)
r_bg += halo * 66.0
g_bg += halo * 58.0
b_bg += halo * 46.0

# Subtle diagonal art-deco gold border gleam lines
bg_img = Image.fromarray(np.clip(np.stack([r_bg, g_bg, b_bg], axis=-1), 0, 255).astype(np.uint8), "RGB").convert("RGBA")

# Function to draw silky hand-painted anime drifting white pigeon feather
def draw_feather(canvas, cx, cy, length, width, angle_deg, alpha=215, blur=0.8):
    f_sz = int(length * 2.2) + 32
    fl = Image.new("RGBA", (f_sz, f_sz), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fl)
    mx, my = f_sz * 0.5, f_sz * 0.5
    top_pts, bot_pts = [], []
    quill_pts = []
    n_p = 36
    for i in range(n_p):
        t = i / float(n_p - 1)
        x = mx + (t - 0.5) * length
        arch = math.sin(t * math.pi * 0.95) * width * 0.36
        # Smooth organic tapered plume silhouette (zero blocky saw-teeth!)
        env = (math.sin(t * math.pi) ** 0.78) * (1.0 - 0.18 * (t ** 1.4))
        w = env * width
        # One delicate narrow natural plume split near t~0.68
        split = 0.78 if abs(t - 0.68) < 0.022 else 1.0
        quill_pts.append((x, my - arch))
        top_pts.append((x, my - arch - w * 0.54 * split))
        bot_pts.append((x, my - arch + w * 0.44))
    # Soft pale cool-slate outer halo edge
    fd.polygon(top_pts + list(reversed(bot_pts)), fill=(220, 228, 242, int(alpha * 0.92)))
    # Luminous pearl-white upper vane highlight
    fd.polygon(top_pts + list(reversed(quill_pts)), fill=(250, 252, 255, alpha))
    # Delicate diagonal silky feather barb strokes
    for i in range(4, n_p - 4, 2):
        qx, qy = quill_pts[i]
        tx, ty = top_pts[min(n_p - 1, i + 2)]
        bx, by = bot_pts[min(n_p - 1, i + 2)]
        fd.line([(qx, qy), (tx, ty)], fill=(255, 255, 255, int(alpha * 0.55)), width=1)
        fd.line([(qx, qy), (bx, by)], fill=(192, 204, 224, int(alpha * 0.45)), width=1)
    # Tapered slender central quill shaft + bare calamus base stem
    stem_x = mx - length * 0.62
    stem_y = my + width * 0.10
    fd.line([(stem_x, stem_y)] + quill_pts[:-2], fill=(238, 242, 250, min(255, alpha + 25)), width=max(1, int(width * 0.08)))
    fl = fl.rotate(angle_deg, resample=Image.BICUBIC, expand=True)
    if blur > 0.2:
        fl = fl.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(fl, (int(cx - fl.width*0.5), int(cy - fl.height*0.5)))

# Background soft bokeh drifting white pigeon feathers (behind Lucci!)
back_feathers = [
    (160, 260, 128, 28, -28, 165, 2.2),
    (855, 210, 142, 31, 22,  175, 2.0),
    (890, 480, 118, 25, -16, 155, 2.4),
    (125, 640, 112, 24, 34,  150, 2.5),
    (790, 740, 102, 22, -40, 130, 3.0),
    (240, 145, 86,  19, 14,  135, 2.6),
    (685, 132, 92,  20, -32, 140, 2.2),
]
for args in back_feathers:
    draw_feather(bg_img, *args)

# Soft glowing gold dust motes
rng = random.Random(42)
motes = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
md = ImageDraw.Draw(motes)
for _ in range(38):
    mx = rng.randint(40, PW - 40)
    my = rng.randint(40, PH - 80)
    mr = rng.uniform(2.0, 5.5)
    ma = rng.randint(75, 195)
    col = (248, 222, 138, ma) if rng.random() < 0.65 else (225, 238, 255, ma)
    md.ellipse([(mx-mr, my-mr), (mx+mr, my+mr)], fill=col)
bg_img = Image.alpha_composite(bg_img, motes.filter(ImageFilter.GaussianBlur(1.4)))

# Composite Lucci bust render + subtle cold-gold outer backlight aura
fg = Image.open({portrait_rgba!r}).convert("RGBA").resize((PW, PH), Image.LANCZOS)
alpha_ch = fg.split()[3]
rim_glow = Image.new("RGBA", (PW, PH), (235, 212, 154, 0))
rim_glow.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(18)).point(lambda p: int(p * 0.34)))
bg_img = Image.alpha_composite(bg_img, rim_glow)
# Subtle vibrance & sharpness polish on hero render (preserves delicate warm face shading & white felt!)
fg_rgb = fg.convert("RGB")
fg_rgb = ImageEnhance.Contrast(fg_rgb).enhance(1.03)
fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.08)
fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.10)
fg_pol = fg_rgb.convert("RGBA")
fg_pol.putalpha(alpha_ch)
bg_img = Image.alpha_composite(bg_img, fg_pol)

# Foreground crisp drifting white pigeon feathers (framing corners, NEVER blocking face or Hattori!)
fg_feathers = [
    (138, 415, 114, 24, 38,  220, 0.8),
    (895, 345, 132, 28, -24, 225, 0.7),
    (865, 960, 146, 32, 28,  205, 1.4),
    (118, 920, 122, 26, -35, 195, 1.5),
]
for args in fg_feathers:
    draw_feather(bg_img, *args)

# Subtle dark cinematic vignette + thin bottom fade
v_arr = np.array(bg_img.convert("RGB"), dtype=np.float32)
vig = 1.0 - np.clip((dist - 0.62) / 0.85, 0.0, 1.0) ** 1.85 * 0.42
bot_fade = 1.0 - np.clip((yy / PH - 0.84) / 0.16, 0.0, 1.0) ** 1.5 * 0.35
v_arr *= (vig * bot_fade)[:, :, None]
final_p = Image.fromarray(np.clip(v_arr, 0, 255).astype(np.uint8), "RGB").resize((512, 640), Image.LANCZOS)

# Save JPEG <= 130 KB at highest crisp quality!
q = 92
while q >= 74:
    final_p.save({portrait_path!r}, format="JPEG", quality=q, optimize=True, subsampling=0 if q >= 90 else 1)
    sz = os.path.getsize({portrait_path!r})
    if sz <= 128 * 1024:
        break
    q -= 3
print(f"[lucci_v2] Saved QA sheet -> {qa_path!r}")
print(f"[lucci_v2] Saved portrait -> {portrait_path!r} ({{os.path.getsize({portrait_path!r})//1024}} KB, q={{q}})")
"""
    run_sys_python(compose_py)


# ------------------------------------------------------------------ Master Build Pipeline

def build_lucci_base_v2(out_path: str, qa_path: str, portrait_path: str,
                        qa_samples: int = 28, portrait_samples: int = 44) -> None:
    law_path = LAW_BACKUP_GLB if os.path.exists(LAW_BACKUP_GLB) else LAW_PUBLIC_GLB
    assert os.path.exists(SANJI_GLB), f"Missing source GLB: {SANJI_GLB}"
    assert os.path.exists(law_path), f"Missing source GLB: {law_path}"

    print(f"[lucci_v2] Using Sanji rig base: {SANJI_GLB}")
    print(f"[lucci_v2] Using Law anime face: {law_path}")

    # Step 1: Extract source textures & paint high-res Lucci CP0 textures
    law_src, sanji_src = extract_source_textures(law_path, SANJI_GLB)
    tex = paint_all_textures(law_src, sanji_src)

    # Step 2: Extract Law's studio-sculpted anime face mesh (earrings cleanly removed!)
    head_data = extract_law_head_data(law_path)

    # Step 3: Load Sanji base rig cleanly
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SANJI_GLB)

    # Strip stray orphan Icosphere widget & cigarette (`Object_11`)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.name == "Object_11"):
            bpy.data.objects.remove(o, do_unlink=True)

    root = bpy.data.objects["Sketchfab_model"]
    arm = bpy.data.objects["Object_5"]
    o7 = bpy.data.objects["Object_7"]
    o14 = bpy.data.objects["Object_14"]  # Sanji face (used for alignment, then removed!)
    o17 = bpy.data.objects["Object_17"]  # Sanji hair (removed!)
    o18 = bpy.data.objects["Object_18"]  # Left hand -> black leather glove
    o22 = bpy.data.objects["Object_22"]  # Right hand -> black leather glove
    o21 = bpy.data.objects["Object_21"]  # Left lower leg + shoe
    o26 = bpy.data.objects["Object_26"]  # Right lower leg + shoe

    # Scale to canon tall CP0 Rob Lucci height & ground flat at Z = 0.000 (glTF Y = 0.000)
    ground_and_center_root(root, arm, [o21, o26])

    # Measure Sanji's face bbox BEFORE removing so Law's head grafts onto exact neck position!
    s_fws = [o14.matrix_world @ v.co for v in o14.data.vertices]
    s_fmn = Vector((min(p.x for p in s_fws), min(p.y for p in s_fws), min(p.z for p in s_fws)))
    s_fmx = Vector((max(p.x for p in s_fws), max(p.y for p in s_fws), max(p.z for p in s_fws)))
    bpy.data.objects.remove(o14, do_unlink=True)
    bpy.data.objects.remove(o17, do_unlink=True)

    # Clear unused imported material/images
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    # Step 4: Create crisp matte-anime cel materials (StdGEN / CharacterGen MToon flat roughness)
    mats = {
        "face": make_tex_mat("Lucci_CP0_Face", tex["face"], "lucci_face_v2", roughness=0.94, specular=0.04),
        "suit": make_tex_mat("Lucci_CP0_Suit", tex["suit"], "lucci_suit_v2", roughness=0.92, specular=0.06),
        "glove": make_tex_mat("Lucci_CP0_Gloves", tex["glove"], "lucci_glove_v2", roughness=0.58, specular=0.28),
        "hair": make_tex_mat("Lucci_CP0_Hair", tex["hair"], "lucci_hair_v2", roughness=0.92, specular=0.05),
        "cape_outer": make_tex_mat("Lucci_CP0_CapeOuter", tex["cape"], "lucci_cape_v2", roughness=0.92, specular=0.06),
        "cape_inner": make_solid_mat("Lucci_CP0_CapeInner", "#121A2C", roughness=0.92, specular=0.05),
        "hat": make_tex_mat("Lucci_CP0_HatWhite", tex["hat"], "lucci_hat_v2", roughness=0.92, specular=0.05),
        "hat_band": make_solid_mat("Lucci_CP0_CharcoalBand", "#12151E", roughness=0.88, specular=0.08),
        "lapel": make_solid_mat("Lucci_CP0_WhiteLapels", "#F1F4FA", roughness=0.92, specular=0.05),
        "leather": make_solid_mat("Lucci_CP0_BeltLeather", "#11141D", roughness=0.52, specular=0.30),
        "gold": make_solid_mat("Lucci_CP0_Gold", "#D4A028", roughness=0.28, metallic=0.82, specular=0.55),
        "tie": make_tex_mat("Lucci_CP0_CrimsonTie", tex["tie"], "lucci_tie_v2", roughness=0.72, specular=0.14),
        "rose": make_solid_mat("Lucci_CP0_CrimsonRose", "#B61028", roughness=0.82, specular=0.08, double_sided=True),
        "rose_core": make_solid_mat("Lucci_CP0_CrimsonCore", "#460611", roughness=0.86, specular=0.06, double_sided=True),
        "leaf": make_solid_mat("Lucci_CP0_RoseLeaf", "#194426", roughness=0.84, specular=0.08),
        "skull": make_solid_mat("Lucci_CP0_InnerSkull", "#0A0C12", roughness=0.94, specular=0.02),
        "beard": make_solid_mat("Lucci_CP0_GoateeBlack", "#0B0D14", roughness=0.92, specular=0.04),
        "hattori": make_tex_mat("Hattori_Plumage", tex["hattori"], "lucci_hattori_v2", roughness=0.92, specular=0.05),
        "hattori_grey": make_solid_mat("Hattori_WingBarGrey", "#6A768C", roughness=0.78, specular=0.12),
        "beak": make_solid_mat("Hattori_Beak", "#E67810", roughness=0.40, specular=0.38),
        "feet": make_solid_mat("Hattori_Feet", "#DF797D", roughness=0.60, specular=0.22),
        "eye_black": make_solid_mat("Hattori_EyeBlack", "#08090E", roughness=0.12, specular=0.75),
        "eye_white": make_solid_mat("Hattori_EyeHL", "#FFFFFF", roughness=0.15, specular=0.2,
                                    emission_hex="#FFFFFF", emission_strength=0.45),
        "outline": make_outline_mat("Lucci_Base_Outline", "#141020"),
    }

    # Remap Sanji base suit/hand/shoe UVs from [0.5..1.0, 0.0..0.5] -> [0..1, 0..1] for full 1024px crispness!
    for base_o, new_name, mat in [
        (o7,  "Lucci_SuitBody",     mats["suit"]),
        (o21, "Lucci_LegShoe_L",    mats["suit"]),
        (o26, "Lucci_LegShoe_R",    mats["suit"]),
        (o18, "Lucci_GloveHand_L",  mats["glove"]),
        (o22, "Lucci_GloveHand_R",  mats["glove"]),
    ]:
        base_o.name = new_name
        base_o.data.name = new_name
        uv_layer = base_o.data.uv_layers[0].data
        for lp in uv_layer:
            lp.uv.x = clamp01((lp.uv.x - SANJI_U0) / (SANJI_U1 - SANJI_U0))
            lp.uv.y = clamp01((lp.uv.y - SANJI_V0) / (SANJI_V1 - SANJI_V0))
        base_o.data.materials.clear()
        base_o.data.materials.append(mat)
        set_smooth(base_o)

    # Step 5: Compute exact normalized torso landmarks from armature & suit BVH
    amw = arm.matrix_world
    bvh_suit = make_bvh_world(o7)
    pelv_p = amw @ arm.data.bones["Body_Pelvis_01"].head_local
    belly_p = amw @ arm.data.bones["Body_Belly_02"].head_local
    chest_p = amw @ arm.data.bones["Body_Chest_04"].head_local
    neck_p = amw @ arm.data.bones["Head_Neck_05"].head_local
    l_palm = amw @ arm.data.bones["LHand_Palm_014"].head_local
    r_palm = amw @ arm.data.bones["RHand_Palm_019"].head_local
    l_sh = amw @ arm.data.bones["LArm_Upper_011"].head_local

    torso_cx = pelv_p.x
    neck_z = neck_p.z
    chest_z = chest_p.z
    waist_z = belly_p.z + 0.045
    hem_z = pelv_p.z - 0.095
    shoulder_z = l_sh.z + 0.068

    print(f"[lucci_v2] Landmarks: cx={torso_cx:+.4f} waist_z={waist_z:.3f} chest_z={chest_z:.3f} sh_z={shoulder_z:.3f} neck_z={neck_z:.3f}")

    # Step 6: Graft Law's studio-sculpted anime head + dark inner cranium + sleek chin goatee tip!
    face_obj, hm = build_grafted_head(head_data, s_fmn, s_fmx, arm, mats["face"], mats["skull"], mats["beard"])
    print(f"[lucci_v2] Head bounds: Z=[{hm['min'].z:.3f},{hm['max'].z:.3f}] eye_z={hm['eye_z']:.3f} hairline_z={hm['hairline_z']:.3f}")

    # Step 7: Build lush shoulder-length wavy jet-black layered anime hair!
    hair_obj = build_wavy_hair(hm, neck_z + 0.025, arm, mats["hair"])

    # Step 8: Build iconic tall pure-white CP0 top hat w/ charcoal ribbon & gold trim/buckle!
    hat_objs = build_cp0_top_hat(hm, arm, mats["hat"], mats["hat_band"], mats["gold"])

    # Step 9: Build double-breasted CP0 suit tailored overlays (peaked lapels, tie, rose, buttons, belt!)
    suit_det = build_suit_details(
        o7, bvh_suit, arm, mats,
        torso_cx=torso_cx, neck_z=neck_z, chest_z=chest_z, waist_z=waist_z, hem_z=hem_z,
        l_cuff=l_palm, r_cuff=r_palm,
    )

    # Step 10: Build flowing white CP0 Admiral shoulder coat/cape + gold fringe epaulettes + draped sleeves!
    coat_objs, right_perch = build_cp0_coat_and_epaulettes(
        bvh_suit, arm, mats, torso_cx=torso_cx, shoulder_z=shoulder_z, neck_z=neck_z
    )

    # Step 11: Build Hattori the white pigeon perched solidly on right shoulder gold epaulette (`-X`)!
    hattori_objs = build_hattori(right_perch, arm, mats)

    # Step 12: Add subtle ultra-clean inverted-hull `*Outline*` manga ink shells!
    # SKIP outlines on eyes, front nose tip, tiny buttons, gold trim rings, rose core, Hattori beak/eyes/feet!
    outline_mat = mats["outline"]
    outline_specs = [
        (o7,                 0.0029, None),
        (o21,                0.0028, None),
        (o26,                0.0028, None),
        (o18,                0.0022, None),
        (o22,                0.0022, None),
        (hair_obj,           0.0027, None),
        (hat_objs[0],        0.0032, None),   # Top Hat crown + brim
        (suit_det["lapels"], 0.0018, None),
        (coat_objs[0],       0.0034, None),   # Flowing CP0 Coat
        (coat_objs[1],       0.0028, None),   # High Standing Collar
        (coat_objs[4],       0.0030, None),   # Empty Draped Side Sleeves
        (hattori_objs[0],    0.0021, None),   # Hattori plush body/wings/tail
        # Clean lower jawline/chin & back ear silhouette outline ONLY (ZERO stray dot near outer temples/brows/eyes/nose!)
        (face_obj,           0.0018, lambda w, _v: (w.z < hm["eye_z"] - 0.024 and not (abs(w.x - hm["cx"]) < 0.036 and w.y < hm["min"].y + 0.042)) or w.y > hm["min"].y + 0.078),
    ]
    for src_o, thick_m, vfilt in outline_specs:
        add_inverted_hull_outline(src_o, thick_m, outline_mat, arm, vert_filter=vfilt)

    # Ground flat at exact Z = 0.000 including shoe outline soles!
    bpy.context.view_layer.update()
    shoe_all = [o for o in bpy.data.objects if o.type == "MESH" and ("LegShoe" in o.name)]
    min_shoe_z = min(
        (fo.matrix_world @ v.co).z
        for fo in shoe_all
        for v in fo.data.vertices
    )
    root.location.z -= min_shoe_z
    bpy.context.view_layer.update()

    # Keep all 8 actions exported cleanly (push none away, reset current pose to idle frame 1 before export)
    idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), None)
    arm.data.pose_position = "POSE"
    if idle_act:
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        bpy.context.scene.frame_set(int(idle_act.frame_range[0]))
    for act in bpy.data.actions:
        act.use_fake_user = True

    # Ensure every packed image stays <= 1024px
    for img in bpy.data.images:
        if img.size[0] > 0 and max(img.size[0], img.size[1]) > 1024:
            s = 1024.0 / max(img.size[0], img.size[1])
            img.scale(max(1, int(round(img.size[0] * s))), max(1, int(round(img.size[1] * s))))
            img.pack()

    # Step 13: Export with Draco level 6 + WebP texture compression!
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=88,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )
    fsize = os.path.getsize(out_path)
    print(f"[lucci_v2] Exported GLB -> {out_path} ({fsize:,} bytes / {fsize/1024/1024:.2f} MB)")

    # Step 14: Validate by fresh disk re-import!
    validate_reimported_glb(out_path)

    # Step 15: Render 4-view Cycles QA sheet + run check + dramatic 512x640 CP0 portrait from re-imported GLB!
    render_qa_and_portrait(out_path, qa_path, portrait_path,
                           qa_samples=qa_samples, portrait_samples=portrait_samples)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--qa", default=DEFAULT_QA)
    ap.add_argument("--portrait", default=DEFAULT_PORTRAIT)
    ap.add_argument("--qa-samples", type=int, default=28)
    ap.add_argument("--portrait-samples", type=int, default=44)
    args = ap.parse_args(argv)
    build_lucci_base_v2(args.out, args.qa, args.portrait,
                        qa_samples=args.qa_samples, portrait_samples=args.portrait_samples)


if __name__ == "__main__":
    main()
