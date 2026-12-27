#!/usr/bin/env python3
"""Studio v5 Batch Sculptor — All 8 Kaelen Transformation Forms + 8 Viral Cycles Portraits.

Builds and exports all 8 remaining Kaelen forms at the exact `build_kaelen_orig_v4.py` 3D rigged
Shonen anime standard (preserving 100% of armatures, 5-finger fists, giant-arm bones, brawler
musculature, and all 8 embedded combat animations per form):

  1. `public/models/heroes_orig/luffy_pre_ts.glb`
     -> `public/assets/portraits_orig/luffy_pre_ts.jpg`
  2. `public/models/heroes_orig/luffy_gear2_pre_ts.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear2_pre_ts.jpg`
  3. `public/models/heroes_orig/luffy_gear3_pre_ts.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear3_pre_ts.jpg`
  4. `public/models/heroes_orig/luffy_gear2.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear2.jpg`
  5. `public/models/heroes_orig/luffy_gear3.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear3.jpg`
  6. `public/models/heroes_orig/luffy_gear4_boundman.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear4_boundman.jpg`
  7. `public/models/heroes_orig/luffy_gear4_snakeman.glb`
     -> `public/assets/portraits_orig/forms/luffy_gear4_snakeman.jpg`
  8. `public/models/heroes_orig/luffy-gear5-fast.glb`
     -> `public/assets/portraits_orig/forms/luffy-gear5-fast.jpg`

Strictly isolated from live production assets and from the already-approved
`luffy_post_ts.glb` / `luffy_post_ts.jpg` Hero #1 prototype.
"""

from __future__ import annotations

import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from orig_studio_v5_kit import (  # noqa: E402
    LAW_U0,
    LAW_U1,
    LAW_V0,
    LAW_V1,
    ROOT_DIR,
    add_bevel_box_bm,
    add_ellipsoid,
    add_inverted_hull_outline,
    add_lofted_ribbon,
    add_tube,
    assign_analytic_weights,
    assign_single_bone_weight,
    catmull_rom,
    clamp01,
    compose_portrait_qa_grid,
    create_mesh_in_armature,
    export_rigged_glb,
    extract_law_sculpted_head,
    hex_lin,
    hex_rgb255,
    hex_srgb,
    load_packed_image,
    make_solid_mat,
    make_tex_mat,
    paint_hair_gradient_texture,
    resolve_source_glb,
    run_pil,
    set_smooth,
    setup_cycles_inverted_hull_outlines,
    transfer_weights_kdtree,
)

WORK_DIR = "/tmp/v5_batch_kaelen_forms"
QA_GRID_OUT = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_kaelen_forms.png"

FORBIDDEN_EXACT = {
    os.path.abspath(os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_post_ts.glb")),
    os.path.abspath(os.path.join(ROOT_DIR, "public/assets/portraits_orig/luffy_post_ts.jpg")),
    os.path.abspath(os.path.join(ROOT_DIR, "public/specs/model_manifest.json")),
}
FORBIDDEN_PREFIXES = tuple(
    os.path.abspath(os.path.join(ROOT_DIR, p)) + os.sep
    for p in (
        "dist",
        "public/models/heroes",
        "public/models/luffy-gear5",
        "public/models/outfits",
        "public/assets/portraits",
    )
)


def assert_safe_out(path: str) -> str:
    ap = os.path.abspath(path)
    if ap in FORBIDDEN_EXACT or any(ap.startswith(pref) for pref in FORBIDDEN_PREFIXES):
        raise RuntimeError(f"SAFETY BLOCK: Refusing to touch protected path {ap}")
    return ap


# =============================================================================
# Mesh & UV Utility Helpers
# =============================================================================

def poly_uv_mask(obj_preds, w: int, h: int, grow: int = 3) -> np.ndarray:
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


def subdivide_mesh(obj: bpy.types.Object | None, levels: int = 1) -> None:
    if obj is None or levels <= 0 or len(obj.data.polygons) == 0:
        return
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    while obj.modifiers[0] != mod:
        bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    set_smooth(obj)


def bisect_and_trim_below_z(obj: bpy.types.Object, z_cut: float) -> None:
    mw, inv = obj.matrix_world, obj.matrix_world.inverted()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        v.co = mw @ v.co
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    bmesh.ops.bisect_plane(
        bm,
        geom=geom,
        dist=1e-5,
        plane_co=Vector((0.0, 0.0, z_cut)),
        plane_no=Vector((0.0, 0.0, 1.0)),
        clear_inner=True,
        clear_outer=False,
    )
    for v in bm.verts:
        v.co = inv @ v.co
    bm.to_mesh(obj.data)
    bm.free()


def make_emissive_tex_mat(
    name: str,
    img_path: str,
    img_name: str,
    roughness: float = 0.86,
    specular: float = 0.08,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = make_tex_mat(name, img_path, img_name, roughness=roughness, specular=specular)
    if emission_hex and emission_strength > 0.0:
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = hex_lin(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# =============================================================================
# 1. Shared Kaelen 2K->1K Sculpted V-Jaw Anime Face Painter
# =============================================================================

def paint_kaelen_face_variant(law_png: str, out_png: str, mode: str = "standard") -> tuple[int, int, int]:
    """Paint Kaelen's V-jaw Shonen face (`standard`, `overdrive_rose`, or `solar_zenith`).

    Returns `(r, g, b)` of Kaelen's cheek skin tone so torso/limb skin matches 100% seamlessly.
    """
    meta_json = out_png + ".skin.json"
    run_pil(f"""
import json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
mode = {mode!r}
law = Image.open({law_png!r}).convert("RGBA")
lw, lh = law.size
u0, u1 = {LAW_U0}, {LAW_U1}
v0, v1 = {LAW_V0}, {LAW_V1}
cx0, cx1 = int(round(u0 * lw)), int(round(u1 * lw))
cy0, cy1 = int(round((1.0 - v1) * lh)), int(round((1.0 - v0) * lh))
face_crop = law.crop((cx0, cy0, cx1, cy1)).resize((W, W), Image.LANCZOS)
arr = np.array(face_crop, dtype=np.float32)

def L(ox, oy):
    return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
            (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)

def Lpts(seq):
    return [L(x, y) for x, y in seq]

def spline2d(ctrl, n_sub=6):
    if len(ctrl) < 3:
        return list(ctrl)
    p = [ctrl[0]] + list(ctrl) + [ctrl[-1]]
    res = []
    for i in range(1, len(p) - 2):
        x0,y0 = p[i-1]; x1,y1 = p[i]; x2,y2 = p[i+1]; x3,y3 = p[i+2]
        for s in range(n_sub):
            t = s / float(n_sub); t2 = t*t; t3 = t2*t
            qx = 0.5*((2*x1)+(-x0+x2)*t+(2*x0-5*x1+4*x2-x3)*t2+(-x0+3*x1-3*x2+x3)*t3)
            qy = 0.5*((2*y1)+(-y0+y2)*t+(2*y0-5*y1+4*y2-y3)*t2+(-y0+3*y1-3*y2+y3)*t3)
            res.append((qx, qy))
    res.append(ctrl[-1])
    return res

def paste_soft_patch(base_rgba, draw_fn, color_rgb, blur_px=18, alpha_scale=1.0):
    m = Image.new("L", base_rgba.size, 0)
    md = ImageDraw.Draw(m)
    draw_fn(md)
    if blur_px > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur_px))
    if alpha_scale < 0.999:
        m = m.point(lambda p: int(p * alpha_scale))
    solid = Image.new("RGBA", base_rgba.size, color_rgb + (255,))
    base_rgba.paste(solid, (0, 0), m)

rgb = arr[:, :, :3]
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
skin_mask = (rgb[:, :, 0] > rgb[:, :, 2] + 12) & (lum > 68)
new_rgb = rgb.copy()
if mode == "overdrive_rose":
    # Energized Overdrive Pulse warm ruby-rose skin sheen!
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.13 + 20.0, 0, 254)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.96 + 2.0, 0, 206)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.03 + 12.0, 0, 198)
elif mode == "solar_zenith":
    # Radiant sunlit warm ivory-gold awakened skin!
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.10 + 16.0, 0, 253)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.08 + 12.0, 0, 228)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.07 + 10.0, 0, 202)
else:
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.07 + 10.0, 0, 248)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.05 + 6.0, 0, 214)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.06 + 6.0, 0, 186)

sm = Image.fromarray((skin_mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(4))
sm_a = (np.array(sm, dtype=np.float32) / 255.0)[:, :, None]
arr[:, :, :3] = rgb * (1.0 - sm_a) + new_rgb * sm_a
face_img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")

def sample_avg(ox0, oy0, ox1, oy1):
    p0, p1 = L(ox0, oy0), L(ox1, oy1)
    box = np.array(face_img.crop((int(p0[0]), int(p0[1]), int(p1[0]), int(p1[1]))), dtype=np.float32)
    return tuple(int(round(c)) for c in box[:, :, :3].mean(axis=(0, 1)))

SKIN_CHEEK = sample_avg(150, 660, 210, 695)
SKIN_FORE  = sample_avg(160, 772, 225, 795)
SKIN_CHIN  = sample_avg(165, 580, 200, 608)
SKIN_JAW   = sample_avg(120, 560, 155, 595)
SKIN_UNDER = sample_avg(175, 512, 220, 535)

# Clean Law forehead streaks, chin goatee, sideburns, brows & eye bags completely
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(102, 762), (408, 762), (416, 852), (94, 852)]), fill=255), SKIN_FORE, blur_px=24, alpha_scale=0.97)
paste_soft_patch(face_img, lambda d: d.ellipse([L(194, 560), L(316, 620)], fill=255), SKIN_CHIN, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(188, 532), (322, 532), (314, 580), (196, 580)]), fill=255), SKIN_JAW, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(170, 500), (340, 500), (326, 548), (184, 548)]), fill=255), SKIN_UNDER, blur_px=20, alpha_scale=0.96)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(58, 590), (126, 590), (130, 785), (58, 785)]), fill=255), SKIN_CHEEK, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(384, 590), (450, 590), (450, 785), (380, 785)]), fill=255), SKIN_CHEEK, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(122, 736), (244, 732), (244, 770), (122, 770)]), fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.90)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(266, 732), (388, 736), (388, 770), (266, 770)]), fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.90)
paste_soft_patch(face_img, lambda d: d.ellipse([L(140, 700), L(238, 722)], fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.86)
paste_soft_patch(face_img, lambda d: d.ellipse([L(272, 700), L(370, 722)], fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.86)

if mode == "overdrive_rose":
    # Subtle warm ruby-rose pulse blush across cheeks & bridge for energized Overdrive sheen
    paste_soft_patch(face_img, lambda d: d.ellipse([L(130, 675), L(220, 718)], fill=255), (248, 114, 136), blur_px=24, alpha_scale=0.26)
    paste_soft_patch(face_img, lambda d: d.ellipse([L(290, 675), L(380, 718)], fill=255), (248, 114, 136), blur_px=24, alpha_scale=0.26)

CX = 254.5
nose_shad = tuple(max(0, int(c * 0.80)) for c in SKIN_CHEEK)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(CX-13, 666), (CX-3, 668), (CX-5, 730), (CX-14, 725)]), fill=255), nose_shad, blur_px=12, alpha_scale=0.28)
paste_soft_patch(face_img, lambda d: d.ellipse([L(CX-14, 650), L(CX+14, 665)], fill=255), nose_shad, blur_px=11, alpha_scale=0.34)

def draw_ink(draw_fn, color_rgb=(12, 14, 22), alpha=1.0, aa_blur=1.0):
    m = Image.new("L", (W, W), 0)
    md = ImageDraw.Draw(m)
    draw_fn(md)
    if aa_blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(aa_blur))
    if alpha < 0.999:
        m = m.point(lambda p: int(p * alpha))
    solid = Image.new("RGBA", (W, W), color_rgb + (255,))
    face_img.paste(solid, (0, 0), m)

# Fierce Shonen heroic eyebrows
for sign in (-1, 1):
    brow_top = spline2d([(CX+sign*14, 746), (CX+sign*52, 756), (CX+sign*96, 767), (CX+sign*114, 762)], 5)
    brow_bot = spline2d([(CX+sign*114, 762), (CX+sign*92, 754), (CX+sign*48, 744), (CX+sign*13, 736)], 5)
    if mode == "solar_zenith":
        # Celestial pearl-white brows w/ dark gold outline & molten-gold tips!
        draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), outline=255, fill=255), color_rgb=(92, 58, 14), alpha=0.95, aa_blur=1.8)
        draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), fill=255), color_rgb=(252, 248, 228), alpha=0.96, aa_blur=0.8)
        eb_tip = spline2d([(CX+sign*78, 758), (CX+sign*104, 765), (CX+sign*114, 762), (CX+sign*88, 754)], 4)
        draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=(245, 178, 24), alpha=0.94, aa_blur=0.9)
    else:
        b_col = (24, 12, 18) if mode == "overdrive_rose" else (14, 16, 26)
        t_col = (251, 113, 133) if mode == "overdrive_rose" else (185, 28, 38)
        draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), fill=255), color_rgb=b_col, alpha=1.0, aa_blur=1.0)
        eb_tip = spline2d([(CX+sign*84, 760), (CX+sign*104, 765), (CX+sign*114, 762), (CX+sign*92, 755)], 4)
        draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=t_col, alpha=0.92, aa_blur=1.0)

# Nose bridge & nostril accents
draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-5.5, 722), (CX-5.0, 694), (CX-8.0, 668)], 4)), fill=255, width=4), color_rgb=(116, 76, 56), alpha=0.45, aa_blur=1.8)

# Mouth expression: Confident sunlit white-toothed grin for Solar Zenith, charismatic Shonen smirk otherwise!
if mode == "solar_zenith":
    grin_upper = spline2d([(CX - 46, 639.5), (CX - 22, 635.0), (CX, 634.2), (CX + 24, 635.8), (CX + 48, 641.5)], 6)
    grin_lower = spline2d([(CX + 48, 641.5), (CX + 26, 622.5), (CX, 619.2), (CX - 25, 622.5), (CX - 46, 639.5)], 6)
    grin_poly = grin_upper + grin_lower
    draw_ink(lambda d: d.polygon(Lpts(grin_poly), fill=255), color_rgb=(252, 252, 255), alpha=0.98, aa_blur=0.8)
    draw_ink(lambda d: d.line(Lpts(grin_poly + [grin_poly[0]]), fill=255, width=7), color_rgb=(46, 24, 18), alpha=0.96, aa_blur=0.9)
    lip_pts = spline2d([(CX - 16, 612.5), (CX, 610.8), (CX + 16, 612.5)], 5)
    draw_ink(lambda d: d.line(Lpts(lip_pts), fill=255, width=5), color_rgb=(132, 86, 58), alpha=0.55, aa_blur=1.6)
else:
    mouth_pts = spline2d([(CX - 42, 634.5), (CX - 22, 630.5), (CX, 629.8), (CX + 24, 631.8), (CX + 45, 638.5)], 6)
    draw_ink(lambda d: d.line(Lpts(mouth_pts), fill=255, width=9), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=1.0)
    lip_pts = spline2d([(CX - 17, 620.8), (CX, 619.0), (CX + 17, 620.8)], 5)
    draw_ink(lambda d: d.line(Lpts(lip_pts), fill=255, width=6), color_rgb=(124, 80, 58), alpha=0.68, aa_blur=1.8)

# Signature Original-IP Astral Tempest Star Mark on right cheek
star_cx, star_cy = CX - 84, 682
star_pts = [
    (star_cx, star_cy + 14), (star_cx + 4, star_cy + 4), (star_cx + 16, star_cy + 2),
    (star_cx + 4, star_cy - 3), (star_cx, star_cy - 14), (star_cx - 4, star_cy - 3),
    (star_cx - 16, star_cy + 2), (star_cx - 4, star_cy + 4),
]
s_outer = (245, 158, 11) if mode == "solar_zenith" else ((244, 63, 94) if mode == "overdrive_rose" else (218, 38, 46))
s_core  = (254, 249, 195) if mode == "solar_zenith" else (250, 204, 21)
draw_ink(lambda d: d.polygon(Lpts(star_pts), fill=255), color_rgb=s_outer, alpha=0.94, aa_blur=0.9)
core_pts = [(star_cx, star_cy + 6), (star_cx + 6, star_cy + 1), (star_cx, star_cy - 6), (star_cx - 6, star_cy + 1)]
draw_ink(lambda d: d.polygon(Lpts(core_pts), fill=255), color_rgb=s_core, alpha=0.97, aa_blur=0.7)

for sign in (-1, 1):
    rim_u = spline2d([(CX + sign * 23, 732.5), (CX + sign * 62, 737.5), (CX + sign * 102, 731.5)], 5)
    draw_ink(lambda d, p=rim_u: d.line(Lpts(p), fill=255, width=7), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=0.9)

# SHONEN EYES
eye_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ed = ImageDraw.Draw(eye_layer)
ex0, ey0 = L(0, 514)
ex1, ey1 = L(64, 762)
ed.rectangle([ex0, ey0, ex1, ey1], fill=(246, 248, 255, 255))
for s in range(16):
    t = s / 15.0
    xx = 4 + t * 20
    c = (int(176 + 70 * t), int(184 + 64 * t), int(206 + 49 * t), 255)
    ed.rectangle([L(xx, 514), L(xx + 1.6, 762)], fill=c)

icx, icy = 31.0, 629.0
rx, ry = 19.4, 26.8
ed.ellipse([L(icx - rx, icy - ry), L(icx + rx, icy + ry)], fill=(28, 12, 10, 255))

if mode == "solar_zenith":
    # Radiant Golden-Sun Awakened Concentric Ring Eyes!
    ed.ellipse([L(icx - rx*0.86, icy - ry*0.86), L(icx + rx*0.86, icy + ry*0.86)], fill=(234, 138, 12, 255))
    ed.ellipse([L(icx - rx*0.66, icy - ry*0.66), L(icx + rx*0.66, icy + ry*0.66)], fill=(252, 211, 38, 255))
    ed.ellipse([L(icx - rx*0.48, icy - ry*0.48), L(icx + rx*0.48, icy + ry*0.48)], fill=(120, 53, 15, 255))
    ed.ellipse([L(icx - rx*0.36, icy - ry*0.36), L(icx + rx*0.36, icy + ry*0.36)], fill=(254, 249, 195, 255))
    prx, pry = rx * 0.22, ry * 0.22
    ed.ellipse([L(icx - prx, icy - pry), L(icx + prx, icy + pry)], fill=(24, 12, 8, 255))
elif mode == "overdrive_rose":
    # Blazing Ruby-Crimson & Flame-Gold Overdrive Eyes!
    ed.ellipse([L(icx - rx*0.85, icy - ry*0.85), L(icx + rx*0.85, icy + ry*0.85)], fill=(190, 24, 58, 255))
    ed.ellipse([L(icx - rx*0.12, icy - ry*0.68), L(icx + rx*0.78, icy + ry*0.68)], fill=(251, 113, 133, 255))
    ed.ellipse([L(icx + rx*0.18, icy - ry*0.48), L(icx + rx*0.72, icy + ry*0.48)], fill=(254, 215, 170, 255))
    ed.ellipse([L(icx - rx*0.85, icy - ry*0.78), L(icx + rx*0.02, icy + ry*0.78)], fill=(88, 12, 28, 255))
    prx, pry = rx * 0.38, ry * 0.38
    ed.ellipse([L(icx - prx, icy - pry), L(icx + prx, icy + pry)], fill=(12, 8, 14, 255))
else:
    # Blazing Golden-Amber Shonen Hero Eyes!
    ed.ellipse([L(icx - rx*0.85, icy - ry*0.85), L(icx + rx*0.85, icy + ry*0.85)], fill=(194, 78, 16, 255))
    ed.ellipse([L(icx - rx*0.12, icy - ry*0.68), L(icx + rx*0.78, icy + ry*0.68)], fill=(252, 196, 38, 255))
    ed.ellipse([L(icx + rx*0.18, icy - ry*0.48), L(icx + rx*0.72, icy + ry*0.48)], fill=(254, 240, 138, 255))
    ed.ellipse([L(icx - rx*0.85, icy - ry*0.78), L(icx + rx*0.02, icy + ry*0.78)], fill=(92, 22, 14, 255))
    prx, pry = rx * 0.40, ry * 0.40
    ed.ellipse([L(icx - prx, icy - pry), L(icx + prx, icy + pry)], fill=(10, 8, 14, 255))

ed.ellipse([L(icx - 11.8, icy - 15.6), L(icx - 1.6, icy - 1.8)], fill=(255, 255, 255, 255))
ed.ellipse([L(icx + 6.5, icy + 6.8), L(icx + 11.4, icy + 13.2)], fill=(255, 250, 220, 245))

upper_lash = [(0, 514), (24, 514), (20, 529), (13, 554), (10, 594), (8.5, 636), (10, 682), (14, 718), (22, 756), (0, 756)]
ed.polygon(Lpts(upper_lash), fill=(10, 11, 18, 255))
lower_lash = [(64, 514), (46, 514), (43, 548), (54, 592), (57, 642), (52, 696), (41, 732), (25, 756), (64, 756)]
ed.polygon(Lpts(lower_lash), fill=(18, 16, 24, 255))

eye_mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(eye_mask).rectangle([L(0, 514), L(63, 760)], fill=255)
face_img.paste(eye_layer.filter(ImageFilter.GaussianBlur(0.7)), (0, 0), eye_mask)
face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
with open({meta_json!r}, "w") as fp:
    json.dump(list(SKIN_CHEEK), fp)
""")
    with open(meta_json, "r") as fp:
        rgb_t = tuple(json.load(fp))
    return (int(rgb_t[0]), int(rgb_t[1]), int(rgb_t[2]))


# =============================================================================
# 2. Scale-Invariant Grafted Kaelen V-Jaw Head, Spiky/Flame Hair & Aero-Goggles
# =============================================================================

def build_kaelen_head_hair_goggles(
    head_data: dict,
    face_min: Vector,
    face_max: Vector,
    arm: bpy.types.Object,
    head_bone: str,
    face_mat: bpy.types.Material,
    skull_mat: bpy.types.Material,
    hair_mat: bpy.types.Material,
    frame_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    lens_mat: bpy.types.Material,
    tail_mat: bpy.types.Material,
    hair_style: str = "tempest",
    crown_goggles: bool = False,
) -> tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object, dict]:
    """Graft Kaelen's V-jaw face + multi-tier 3D hair + Aero-Goggles at ANY rig scale (`S = h / 0.280`)."""
    l_mn, l_mx = head_data["min"], head_data["max"]
    l_cx = 0.5 * (l_mn.x + l_mx.x)
    l_w, l_h = l_mx.x - l_mn.x, l_mx.z - l_mn.z

    t_cx = 0.5 * (face_min.x + face_max.x)
    t_w = face_max.x - face_min.x
    t_h = face_max.z - face_min.z
    S_raw = t_h / 0.285

    sx = (t_w * 0.96) / l_w
    sy = sx * 1.02
    sz = (t_h * 0.98) / l_h
    target_chin_z = face_min.z + 0.004 * S_raw
    target_front_y = face_min.y + 0.006 * S_raw

    xformed = [
        Vector((t_cx + (p.x - l_cx) * sx, target_front_y + (p.y - l_mn.y) * sy, target_chin_z + (p.z - l_mn.z) * sz))
        for p in head_data["verts"]
    ]
    h_mn = Vector((min(p.x for p in xformed), min(p.y for p in xformed), min(p.z for p in xformed)))
    h_mx = Vector((max(p.x for p in xformed), max(p.y for p in xformed), max(p.z for p in xformed)))
    h_cx = 0.5 * (h_mn.x + h_mx.x)
    h_d = h_mx.y - h_mn.y
    h_h = h_mx.z - h_mn.z
    S = h_h / 0.280  # Scale factor relative to 2.5m Post-TS Kaelen v4 (`S=1.0` on Post-TS, `~0.39` on Pre-TS)

    rx = (h_mx.x - h_mn.x) * 0.43
    ry = h_d * 0.56
    rz = h_h * 0.47
    skull_center = Vector((h_cx, h_mn.y + h_d * 1.02, h_mn.z + h_h * 0.62))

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
    bm.normal_update()
    flip_f = [f for f in bm.faces if f.normal.dot(f.calc_center_median() - skull_center) < 0.0]
    if flip_f:
        bmesh.ops.reverse_faces(bm, faces=flip_f)
    face_obj = create_mesh_in_armature("Orig_Kaelen_HeadFace", bm, arm, face_mat, smooth=True, recalc_normals=False)
    assign_single_bone_weight(face_obj, head_bone)

    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    v_sk = add_ellipsoid(bm_sk, skull_center, Vector((rx, ry, rz)), u_seg=22, v_seg=14, uv_layer=uv_sk)
    min_back_y = h_mn.y + h_d * 0.48
    for v in v_sk:
        if v.co.y < min_back_y:
            v.co.y = min_back_y
        if v.co.z < skull_center.z:
            t = clamp01((skull_center.z - v.co.z) / max(rz, 1e-5))
            v.co.x = h_cx + (v.co.x - h_cx) * (1.0 - 0.24 * t)
    skull_obj = create_mesh_in_armature("Orig_Kaelen_InnerSkull", bm_sk, arm, skull_mat, smooth=True)
    assign_single_bone_weight(skull_obj, head_bone)

    hm = {
        "min": h_mn,
        "max": h_mx,
        "cx": h_cx,
        "w": h_mx.x - h_mn.x,
        "d": h_d,
        "h": h_h,
        "S": S,
        "eye_z": h_mn.z + h_h * 0.525,
        "brow_z": h_mn.z + h_h * 0.590,
        "hairline_z": h_mn.z + h_h * 0.780,
        "skull_center": skull_center,
        "skull_r": Vector((rx, ry, rz)),
    }

    # --- Build Multi-Layered 3D Diamond-Crescent Anime Hair ---
    bm_h = bmesh.new()
    uv_h = bm_h.loops.layers.uv.new("UVMap")
    cx = hm["cx"]
    sc = hm["skull_center"]
    hz = hm["hairline_z"]
    fy = hm["min"].y
    hw = hm["w"] * 0.5
    sr = hm["skull_r"]

    def add_spike(ctrl_pts: list[tuple[float, float, float]], w_root: float, w_mid: float,
                  d_mid: float, out_dir: Vector, crescent: float = 0.34) -> None:
        pts = catmull_rom([Vector((cx + x, y, z)) for x, y, z in ctrl_pts], samples_per_seg=4)
        n = len(pts)
        widths, depths = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (w_root + (w_mid - w_root) * (t / 0.28)) if t < 0.28 else (w_mid * (1.0 - ((t - 0.28) / 0.72) ** 1.45))
            dt = d_mid * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.9))
            widths.append(max(0.0004 * S, wt))
            depths.append(max(0.0004 * S, dt))
        add_lofted_ribbon(bm_h, uv_h, pts, widths, depths, out_dir, n_sides=8, crescent=crescent, cap_tip=True)

    dome_verts = add_ellipsoid(
        bm_h,
        Vector((cx, fy + h_d * 0.94, sc.z + 0.036 * S)),
        Vector((sr.x * 1.12, h_d * 0.62, sr.z * 0.96)),
        u_seg=24, v_seg=14, uv_layer=uv_h,
    )
    min_dome_y = fy + h_d * 0.50
    for dv in dome_verts:
        if dv.co.z < hz + 0.016 * S and dv.co.y < min_dome_y:
            dv.co.y = min_dome_y

    # Parted hero forehead bangs (strictly above eyebrows)
    bang_specs = [
        ([(-0.010*S, fy + 0.022*S, hz + 0.038*S), (-0.028*S, fy - 0.004*S, hz + 0.010*S), (-0.044*S, fy - 0.006*S, hm["brow_z"] + 0.018*S)], 0.020*S, 0.023*S, 0.012*S, Vector((-0.18, -0.97, 0.10))),
        ([( 0.012*S, fy + 0.022*S, hz + 0.038*S), ( 0.034*S, fy - 0.004*S, hz + 0.012*S), ( 0.054*S, fy - 0.005*S, hm["brow_z"] + 0.022*S)], 0.020*S, 0.023*S, 0.012*S, Vector(( 0.22, -0.96, 0.10))),
        ([(-0.038*S, fy + 0.024*S, hz + 0.040*S), (-0.090*S, fy + 0.008*S, hz + 0.006*S), (-0.126*S, fy + 0.030*S, hm["eye_z"] + 0.008*S)], 0.024*S, 0.028*S, 0.014*S, Vector((-0.58, -0.80, 0.10))),
        ([( 0.040*S, fy + 0.024*S, hz + 0.040*S), ( 0.094*S, fy + 0.008*S, hz + 0.008*S), ( 0.130*S, fy + 0.032*S, hm["eye_z"] + 0.010*S)], 0.024*S, 0.028*S, 0.014*S, Vector(( 0.58, -0.80, 0.10))),
    ]
    for ctrl, wr, wm, dm, od in bang_specs:
        add_spike(ctrl, wr, wm, dm, od)

    # Wolf-cut cheek-framing sideburns
    for s in (-1, 1):
        add_spike([
            (s * 0.088*S, fy + 0.042*S, hz + 0.024*S),
            (s * 0.122*S, fy + 0.038*S, hm["eye_z"] - 0.010*S),
            (s * 0.126*S, fy + 0.048*S, h_mn.z + 0.052*S),
            (s * 0.106*S, fy + 0.056*S, h_mn.z - 0.012*S),
        ], 0.024*S, 0.030*S, 0.015*S, Vector((s * 0.86, -0.48, 0.05)))
        add_spike([
            (s * 0.102*S, fy + 0.082*S, hz + 0.020*S),
            (s * 0.154*S, fy + 0.098*S, hm["eye_z"] + 0.015*S),
            (s * 0.192*S, fy + 0.126*S, hm["eye_z"] - 0.022*S),
        ], 0.028*S, 0.036*S, 0.018*S, Vector((s * 0.94, -0.15, 0.18)))

    crown_z = h_mx.z + 0.008 * S
    if hair_style == "solar_flames":
        # Wild upward-curling Celestial Pearl-White & Molten-Gold Divine Flame Locks!
        for i in range(11):
            frac = (i / 10.0) * 2.0 - 1.0
            ang = frac * math.radians(82)
            sx0 = math.sin(ang) * (hw * 0.64)
            sy0 = sc.y - 0.010 * S + abs(frac) * 0.036 * S
            lift = (0.205 - 0.036 * abs(frac) + (0.028 if i % 2 == 0 else -0.006)) * S
            flare_x = math.sin(ang) * (0.165 + (0.028 if i % 2 == 1 else 0.0)) * S
            curl_x = (-0.035 if i % 2 == 0 else 0.035) * S
            back_y = (0.085 + 0.040 * (1.0 - abs(frac))) * S
            add_spike([
                (sx0 * 0.65, sy0, crown_z - 0.026 * S),
                (sx0 + flare_x * 0.62, sy0 + back_y * 0.45, crown_z + lift * 0.48),
                (sx0 + flare_x * 0.92 + curl_x * 0.5, sy0 + back_y * 0.85, crown_z + lift * 0.86),
                (sx0 + flare_x * 0.72 + curl_x, sy0 + back_y * 0.65, crown_z + lift * 1.08),
            ], 0.042 * S, 0.055 * S, 0.030 * S, Vector((math.sin(ang) * 0.70, 0.35, 0.62)))

        for i in range(11):
            frac = (i / 10.0) * 2.0 - 1.0
            ang = frac * math.radians(104)
            rx0 = math.sin(ang) * (sr.x * 0.95)
            ry0 = sc.y + math.cos(ang * 0.55) * (sr.y * 0.72)
            z0 = sc.z + (0.048 - 0.014 * abs(frac)) * S
            flare = (0.172 + (0.026 if i % 2 == 0 else -0.008)) * S
            dz = (0.115 - 0.032 * (1.0 - abs(frac)) + (0.024 if i % 3 == 0 else 0.0)) * S
            add_spike([
                (rx0 * 0.85, ry0, z0),
                (rx0 + math.sin(ang) * flare * 0.65, ry0 + 0.072 * S, z0 + dz * 0.45),
                (rx0 + math.sin(ang) * flare, ry0 + 0.135 * S, z0 + dz * 0.92),
                (rx0 + math.sin(ang) * flare * 0.84, ry0 + 0.115 * S, z0 + dz * 1.24),
            ], 0.038 * S, 0.050 * S, 0.026 * S, Vector((math.sin(ang), 0.45, 0.45)))
    else:
        # Classic Multi-Tiered Swept-Back Shonen Tempest Spikes
        for i in range(9):
            frac = (i / 8.0) * 2.0 - 1.0
            ang = frac * math.radians(78)
            sx0 = math.sin(ang) * (hw * 0.62)
            sy0 = sc.y - 0.010 * S + abs(frac) * 0.035 * S
            lift = (0.155 - 0.032 * abs(frac) + (0.022 if i % 2 == 0 else -0.008)) * S
            flare_x = math.sin(ang) * (0.145 + (0.025 if i % 2 == 1 else 0.0)) * S
            back_y = (0.115 + 0.045 * (1.0 - abs(frac))) * S
            add_spike([
                (sx0 * 0.65, sy0, crown_z - 0.028 * S),
                (sx0 + flare_x * 0.52, sy0 + back_y * 0.42, crown_z + lift * 0.64),
                (sx0 + flare_x, sy0 + back_y, crown_z + lift),
            ], 0.038 * S, 0.048 * S, 0.026 * S, Vector((math.sin(ang) * 0.75, 0.45, 0.55)))

        for i in range(11):
            frac = (i / 10.0) * 2.0 - 1.0
            ang = frac * math.radians(102)
            rx0 = math.sin(ang) * (sr.x * 0.94)
            ry0 = sc.y + math.cos(ang * 0.55) * (sr.y * 0.72)
            z0 = sc.z + (0.045 - 0.015 * abs(frac)) * S
            flare = (0.148 + (0.024 if i % 2 == 0 else -0.010)) * S
            dz = (0.062 - 0.038 * (1.0 - abs(frac)) + (0.018 if i % 3 == 0 else 0.0)) * S
            add_spike([
                (rx0 * 0.85, ry0, z0),
                (rx0 + math.sin(ang) * flare * 0.58, ry0 + 0.075 * S, z0 + dz * 0.65),
                (rx0 + math.sin(ang) * flare, ry0 + 0.155 * S, z0 + dz),
            ], 0.036 * S, 0.046 * S, 0.024 * S, Vector((math.sin(ang), 0.55, 0.25)))

    for i in range(7):
        frac = (i / 6.0) * 2.0 - 1.0
        ang = frac * math.radians(58)
        rx0 = math.sin(ang) * (sr.x * 0.76)
        ry0 = sc.y + sr.y * 0.86
        z0 = h_mn.z + 0.075 * S
        add_spike([
            (rx0, ry0 - 0.015 * S, z0 + 0.035 * S),
            (rx0 * 1.35, ry0 + 0.048 * S, z0 - 0.015 * S),
            (rx0 * 1.65, ry0 + 0.095 * S, z0 - 0.052 * S),
        ], 0.030 * S, 0.036 * S, 0.018 * S, Vector((math.sin(ang) * 0.6, 0.85, -0.15)))

    hair_obj = create_mesh_in_armature("Orig_Kaelen_Hair", bm_h, arm, hair_mat, smooth=True)
    assign_single_bone_weight(hair_obj, head_bone)

    # --- Sculpted Tempest Navigator Aero-Goggles (+ Solar Crown Spire option) ---
    bm_g = bmesh.new()
    bm_gold = bmesh.new()
    bm_lens = bmesh.new()
    bm_tail = bmesh.new()

    g_z = hz + 0.054 * S
    g_cy = fy + h_d * 0.80
    g_rx = sr.x * 1.18
    g_ry = h_d * 0.78

    strap_pts = [
        Vector((cx + g_rx * math.sin(a), g_cy - g_ry * math.cos(a), g_z + 0.014 * S * math.sin(abs(a))))
        for a in (math.radians(deg) for deg in range(0, 360, 12))
    ]
    add_tube(bm_g, strap_pts, [0.014 * S] * len(strap_pts), n_sides=10, closed=True, rx_scale=0.55, ry_scale=1.35)

    for s in (-1, 1):
        ang_c = s * math.radians(20)
        lc = Vector((cx + (g_rx + 0.014 * S) * math.sin(ang_c), g_cy - (g_ry + 0.014 * S) * math.cos(ang_c), g_z + 0.008 * S))
        nrm = Vector((math.sin(ang_c) * 0.45, -math.cos(ang_c), 0.22)).normalized()
        right_v = Vector((math.cos(ang_c), math.sin(ang_c) * 0.45, 0.0)).normalized()
        up_v = nrm.cross(right_v).normalized()

        rim_ring = [
            lc + right_v * (0.048 * S * math.cos(2 * math.pi * k / 20)) + up_v * (0.036 * S * math.sin(2 * math.pi * k / 20))
            for k in range(20)
        ]
        add_tube(bm_gold, rim_ring, [0.0085 * S] * 20, n_sides=10, closed=True)
        add_tube(bm_g, [lc - nrm * (0.018 * S), lc + nrm * (0.004 * S)], [0.044 * S, 0.046 * S], n_sides=18, cap_ends=True)
        add_ellipsoid(
            bm_lens,
            lc + nrm * (0.003 * S),
            Vector((0.042 * S, 0.012 * S, 0.031 * S)),
            rot_euler=(math.radians(-12), 0.0, -ang_c * 0.45),
            u_seg=16, v_seg=10,
        )

    br_0 = Vector((cx - 0.018 * S, g_cy - g_ry - 0.016 * S, g_z + 0.008 * S))
    br_1 = Vector((cx + 0.018 * S, g_cy - g_ry - 0.016 * S, g_z + 0.008 * S))
    add_tube(bm_gold, [br_0, br_1], [0.0075 * S, 0.0075 * S], n_sides=8, cap_ends=True)

    if crown_goggles:
        # Imperial 3-ray Solar Zenith Crown Crest rising above the golden goggle bridge!
        c_base = Vector((cx, g_cy - g_ry - 0.020 * S, g_z + 0.016 * S))
        add_tube(bm_gold, [c_base, c_base + Vector((0, -0.008 * S, 0.068 * S))], [0.015 * S, 0.002 * S], n_sides=6, cap_ends=True)
        for s in (-1, 1):
            add_tube(
                bm_gold,
                [c_base + Vector((s * 0.012 * S, 0, 0.004 * S)), c_base + Vector((s * 0.048 * S, 0.004 * S, 0.052 * S))],
                [0.011 * S, 0.002 * S],
                n_sides=6,
                cap_ends=True,
            )
        add_ellipsoid(bm_lens, c_base + Vector((0, -0.009 * S, 0.016 * S)), Vector((0.012 * S, 0.007 * S, 0.016 * S)), u_seg=12, v_seg=8)

    knot_p = Vector((cx, g_cy + g_ry + 0.016 * S, g_z + 0.006 * S))
    add_ellipsoid(bm_tail, knot_p, Vector((0.022 * S, 0.018 * S, 0.020 * S)), u_seg=12, v_seg=8)
    uv_t = bm_tail.loops.layers.uv.new("UVMap")
    for s in (-1, 1):
        t_pts = catmull_rom([
            knot_p,
            knot_p + Vector((s * 0.045 * S, 0.055 * S, -0.045 * S)),
            knot_p + Vector((s * 0.085 * S, 0.105 * S, -0.135 * S)),
            knot_p + Vector((s * 0.115 * S, 0.145 * S, -0.245 * S)),
        ], 4)
        nt = len(t_pts)
        add_lofted_ribbon(
            bm_tail, uv_t, t_pts,
            [0.022 * S * (1.0 - 0.65 * (i / (nt - 1))) for i in range(nt)],
            [0.005 * S * (1.0 - 0.60 * (i / (nt - 1))) for i in range(nt)],
            Vector((s * 0.3, 0.95, 0.1)), n_sides=6, crescent=0.15, cap_tip=True,
        )

    g_strap_obj = create_mesh_in_armature("Orig_Kaelen_GoggleFrame", bm_g, arm, frame_mat, smooth=True)
    g_gold_obj = create_mesh_in_armature("Orig_Kaelen_GoggleGold", bm_gold, arm, gold_mat, smooth=True)
    g_lens_obj = create_mesh_in_armature("Orig_Kaelen_GoggleLens", bm_lens, arm, lens_mat, smooth=True)
    g_tail_obj = create_mesh_in_armature("Orig_Kaelen_HeadbandTails", bm_tail, arm, tail_mat, smooth=True)
    for go in (g_strap_obj, g_gold_obj, g_lens_obj, g_tail_obj):
        assign_single_bone_weight(go, head_bone)

    return face_obj, hair_obj, g_strap_obj, hm


# =============================================================================
# 3. Pre-TS 72-Bone Kaelen Forms Builder (Forms 1, 2, 3)
# =============================================================================

def paint_pre_ts_body_texture(
    src_png: str,
    out_png: str,
    skin_rgb: tuple[int, int, int],
    vest_hex: str = "#0284C7",
    vest_trim_hex: str = "#DC2626",
    trouser_hex: str = "#162038",
    glove_hex: str = "#181E2E",
) -> str:
    sr, sg, sb = skin_rgb
    run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
dr = ImageDraw.Draw(im)

# Erase 3 painted yellow vest buttons (u=0.76..0.815, PIL_y=0.27..0.43) before recoloring!
dr.rectangle([(int(W*0.762), int(W*0.270)), (int(W*0.816), int(W*0.430))], fill=(215, 22, 34, 255))

px = np.asarray(im, dtype=np.float32) / 255.0
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W

def h2v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

def recolor_box(arr, mask, target_hex, keep_sh=0.78, ref_pct=56, min_s=0.45, max_s=1.28):
    if not np.any(mask):
        return arr
    t = h2v(target_hex)
    lum = 0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]
    ref = max(float(np.percentile(lum[mask], ref_pct)), 0.08)
    sh = np.clip(lum / ref, min_s, max_s)
    sh = 1.0 + (sh - 1.0) * keep_sh
    out = arr.copy()
    out[mask, :3] = np.clip(t[None, :] * sh[mask, None], 0.0, 1.0)
    return out

# 1. Vest UV island: u=0.662..1.00, PIL_y=0.215..0.500 -> Youthful Azure-Blue Gale Vest w/ Crimson front lapel trim!
m_vest = (xx >= 0.662) & (yy >= 0.215) & (yy <= 0.500) & (px[..., 0] > px[..., 2] + 0.15)
m_vest_trim = m_vest & ((np.abs(xx - 0.788) < 0.030) | (yy > 0.455))
m_vest_main = m_vest & (~m_vest_trim)
px = recolor_box(px, m_vest_main, {vest_hex!r}, keep_sh=0.82)
px = recolor_box(px, m_vest_trim, {vest_trim_hex!r}, keep_sh=0.82)

# 2. Shorts UV (u=0.770..1.00, PIL_y=0.500..0.768) + Calf/Shin UV (u=0.500..0.605, PIL_y=0.635..0.785) -> Dark-Navy Trousers!
m_shorts = ((xx >= 0.770) & (yy >= 0.500) & (yy <= 0.768)) | ((xx >= 0.500) & (xx <= 0.605) & (yy >= 0.635) & (yy <= 0.785))
px = recolor_box(px, m_shorts, {trouser_hex!r}, keep_sh=0.72, min_s=0.50, max_s=1.20)

# 3. 5-Finger Clenched Hands UV (Object_11/15: u=0.500..0.776, v=0.369..0.498 -> PIL_y=0.502..0.631) -> Obsidian Combat Gloves!
m_gloves = (xx >= 0.500) & (xx <= 0.776) & (yy >= 0.502) & (yy <= 0.632)
px = recolor_box(px, m_gloves, {glove_hex!r}, keep_sh=0.86, min_s=0.48, max_s=1.42)

# 4. Bare skin islands (Arms u=0.07..0.50, PIL_y=0.00..0.34; Torso/Neck/Arms u=0.60..1.00, PIL_y=0.57..1.00 excluding shorts/gloves)
lum = 0.299*px[...,0] + 0.587*px[...,1] + 0.114*px[...,2]
m_skin = (
    ((xx >= 0.06) & (xx <= 0.50) & (yy <= 0.35) & (lum > 0.20))
    | ((xx >= 0.60) & (yy >= 0.56) & (~m_shorts) & (~m_gloves) & (lum > 0.20))
)
skin_hex = "#{sr:02x}{sg:02x}{sb:02x}"
px = recolor_box(px, m_skin, skin_hex, keep_sh=0.65, min_s=0.70, max_s=1.08)

out_im = Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8), "RGBA")
# Subtle diagonal wind-weave highlights on azure vest
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
for k in range(-W, W * 2, 46):
    od.line([(k, 0), (k + W, W)], fill=(125, 211, 252, 36), width=3)
ov_a = np.asarray(ov, dtype=np.float32) / 255.0
ba = np.asarray(out_im, dtype=np.float32) / 255.0
wa = ov_a[..., 3:4] * m_vest_main[..., None].astype(np.float32)
ba[..., :3] = ba[..., :3] * (1.0 - wa) + ov_a[..., :3] * wa
Image.fromarray((np.clip(ba, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({out_png!r})
""")
    return out_png


def build_pre_ts_kaelen_form(
    src_filename: str,
    out_glb: str,
    variant: str,  # "base" | "gear2" | "gear3"
    head_data: dict,
    law_png: str,
) -> None:
    assert_safe_out(out_glb)
    v_dir = os.path.join(WORK_DIR, f"pre_ts_{variant}")
    os.makedirs(v_dir, exist_ok=True)

    src_glb = resolve_source_glb(src_filename)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.parent != arm):
            bpy.data.objects.remove(o, do_unlink=True)

    src_img = next(i for i in bpy.data.images if i.size[0] > 4)
    src_png = os.path.join(v_dir, "src_tex.png")
    src_img.filepath_raw = src_png
    src_img.file_format = "PNG"
    src_img.save()

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    o9 = by_name["Object_9"]
    f_pts = [o9.matrix_world @ v.co for v in o9.data.vertices]
    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
    bpy.data.objects.remove(by_name.pop("Object_9"), do_unlink=True)

    # Surgically strip Straw Hat, Hat String, Black Hair & Straw Sandals from Object_6!
    o6 = by_name["Object_6"]
    mw6, inv6 = o6.matrix_world, o6.matrix_world.inverted()
    vg_names6 = [g.name for g in o6.vertex_groups]
    hat_vg = vg_names6.index("hat_joint_023") if "hat_joint_023" in vg_names6 else -1
    head_vg = vg_names6.index("Head_Face_031") if "Head_Face_031" in vg_names6 else -1

    vert_hat_w = {}
    vert_head_w = {}
    for v in o6.data.vertices:
        hw, fhw = 0.0, 0.0
        for g in v.groups:
            if g.group == hat_vg:
                hw += g.weight
            elif g.group == head_vg:
                fhw += g.weight
        vert_hat_w[v.index] = hw
        vert_head_w[v.index] = fhw

    l_knee_x = (arm.matrix_world @ arm.data.bones["l_leg2_ik_joint_010"].head_local).x
    r_knee_x = (arm.matrix_world @ arm.data.bones["r_leg2_ik_joint_016"].head_local).x
    l_knee_y = (arm.matrix_world @ arm.data.bones["l_leg2_ik_joint_010"].head_local).y
    spine_p = arm.matrix_world @ arm.data.bones["spine2_joint_022"].head_local
    neck_p = arm.matrix_world @ arm.data.bones["neck_joint_030"].head_local
    hip_p = arm.matrix_world @ arm.data.bones["spine1_joint_021"].head_local
    cx = spine_p.x

    bm6 = bmesh.new()
    bm6.from_mesh(o6.data)
    bm6.verts.ensure_lookup_table()
    bm6.faces.ensure_lookup_table()
    uv6 = bm6.loops.layers.uv.active

    del_faces = []
    for f in bm6.faces:
        u_avg = sum(lp[uv6].uv.x for lp in f.loops) / len(f.loops)
        v_avg = sum(lp[uv6].uv.y for lp in f.loops) / len(f.loops)
        w_cent = mw6 @ f.calc_center_median()
        max_hat = max(vert_hat_w.get(v.index, 0.0) for v in f.verts)
        min_head = min(vert_head_w.get(v.index, 0.0) for v in f.verts)

        is_hair = (min_head > 0.90) or (u_avg < 0.48 and v_avg > 0.50)
        is_hat = (
            (max_hat > 0.01)
            or (0.50 <= u_avg <= 0.665 and 0.50 <= v_avg <= 1.00)
            or (0.50 <= u_avg <= 1.00 and 0.79 <= v_avg <= 1.00)
        )
        is_sandal = (
            (w_cent.z < 0.165)
            or (0.58 <= u_avg <= 0.775 and 0.00 <= v_avg <= 0.165)
            or (0.71 <= u_avg <= 0.775 and 0.23 <= v_avg <= 0.44)
        )
        if is_hair or is_hat or is_sandal:
            del_faces.append(f)

    if del_faces:
        bmesh.ops.delete(bm6, geom=del_faces, context="FACES")
    loose = [v for v in bm6.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm6, geom=loose, context="VERTS")

    # Taper fluffy shorts cuff (z = 0.28..0.37) cleanly into dark-navy combat trousers
    cuff_vs = []
    for v in bm6.verts:
        wp = mw6 @ v.co
        if 0.26 <= wp.z <= 0.37:
            cuff_vs.append(v)
            ax = l_knee_x if wp.x > cx else r_knee_x
            dx, dy = wp.x - ax, wp.y - (l_knee_y + 0.006)
            rad = math.hypot(dx, dy)
            if rad > 0.036:
                sc = (rad * 0.25 + 0.036 * 0.75) / rad
                wp.x = ax + dx * sc
                wp.y = (l_knee_y + 0.006) + dy * sc
                v.co = inv6 @ wp
    if cuff_vs:
        bmesh.ops.smooth_vert(bm6, verts=cuff_vs, factor=0.55, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm6.to_mesh(o6.data)
    bm6.free()

    # Paint Face, Hair & Body Textures
    face_mode = "overdrive_rose" if variant == "gear2" else "standard"
    face_png = os.path.join(v_dir, "face.png")
    skin_rgb = paint_kaelen_face_variant(law_png, face_png, mode=face_mode)

    hair_png = os.path.join(v_dir, "hair.png")
    if variant == "gear2":
        paint_hair_gradient_texture(hair_png, "#1A0A14", "#FF3B30", halo_hex="#FB7185")
    elif variant == "gear3":
        paint_hair_gradient_texture(hair_png, "#121524", "#DC2626", halo_hex="#F59E0B")
    else:
        paint_hair_gradient_texture(hair_png, "#101424", "#DC2626", halo_hex="#38BDF8")

    body_png = os.path.join(v_dir, "body.png")
    vest_col = "#0369A1" if variant == "gear2" else ("#1D4ED8" if variant == "gear3" else "#0284C7")
    trim_col = "#F43F5E" if variant == "gear2" else "#DC2626"
    paint_pre_ts_body_texture(src_png, body_png, skin_rgb, vest_hex=vest_col, vest_trim_hex=trim_col)

    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    glow_hex = "#FB7185" if variant == "gear2" else ("#F59E0B" if variant == "gear3" else "#38BDF8")
    glow_2nd = "#F97316" if variant == "gear2" else ("#EF4444" if variant == "gear3" else "#38BDF8")
    skin_em = "#FB7185" if variant == "gear2" else None
    skin_em_s = 0.14 if variant == "gear2" else 0.0

    mats = {
        "face": make_emissive_tex_mat("Orig_KaelenPre_Face", face_png, f"orig_kpre_{variant}_face", roughness=0.90, specular=0.06, emission_hex=skin_em, emission_strength=skin_em_s * 0.65),
        "body": make_emissive_tex_mat("Orig_KaelenPre_Body", body_png, f"orig_kpre_{variant}_body", roughness=0.86, specular=0.10, emission_hex=skin_em, emission_strength=skin_em_s),
        "hair": make_emissive_tex_mat("Orig_KaelenPre_Hair", hair_png, f"orig_kpre_{variant}_hair", roughness=0.86, specular=0.08, emission_hex=("#FB7185" if variant == "gear2" else None), emission_strength=(0.18 if variant == "gear2" else 0.0)),
        "crimson": make_solid_mat("Orig_KaelenPre_Crimson", trim_col, roughness=0.76, specular=0.14),
        "azure": make_solid_mat("Orig_KaelenPre_Azure", vest_col, roughness=0.76, specular=0.14),
        "navy_dark": make_solid_mat("Orig_KaelenPre_Navy", "#141C30", roughness=0.82, specular=0.12),
        "obsidian": make_solid_mat("Orig_KaelenPre_Obsidian", "#141722", roughness=0.52, metallic=0.25, specular=0.30),
        "gold": make_solid_mat("Orig_KaelenPre_Gold", "#EAB308", roughness=0.30, metallic=0.78, specular=0.52),
        "glow": make_solid_mat("Orig_KaelenPre_Glow", glow_hex, roughness=0.18, specular=0.45, emission_hex=glow_hex, emission_strength=2.4),
        "glow2": make_solid_mat("Orig_KaelenPre_Glow2", glow_2nd, roughness=0.18, specular=0.45, emission_hex=glow_2nd, emission_strength=2.6),
        "skull": make_solid_mat("Orig_KaelenPre_Skull", "#0D101B", roughness=0.95, specular=0.02),
        "outline": make_solid_mat("Orig_KaelenPre_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True),
    }

    for nm, new_nm in (
        ("Object_6", "Orig_KaelenPre_BodyVest"),
        ("Object_10", "Orig_KaelenPre_Arm_L"),
        ("Object_11", "Orig_KaelenPre_Fist_L"),
        ("Object_14", "Orig_KaelenPre_Arm_R"),
        ("Object_15", "Orig_KaelenPre_Fist_R"),
    ):
        o = by_name[nm]
        o.name = new_nm
        o.data.name = new_nm
        o.data.materials.clear()
        o.data.materials.append(mats["body"])
        subdivide_mesh(o, levels=1)

    face_obj, hair_obj, goggle_obj, hm = build_kaelen_head_hair_goggles(
        head_data, f_mn, f_mx, arm, "Head_Face_031",
        mats["face"], mats["skull"], mats["hair"],
        mats["obsidian"], mats["gold"], mats["glow"], mats["crimson"],
        hair_style="tempest",
    )

    # --- High Flared Crimson-Azure Storm Collar + Gold Piping ---
    bm_co = bmesh.new()
    bm_ci = bmesh.new()
    bm_cg = bmesh.new()
    n_ang, nz_c = 24, 3
    a0, a1 = math.radians(-132), math.radians(132)
    out_r, in_r, top_pts = [], [], []
    for iz in range(nz_c + 1):
        tz = iz / float(nz_c)
        ro, ri = [], []
        for ia in range(n_ang + 1):
            ang = a0 + (a1 - a0) * (ia / float(n_ang))
            bw = math.cos(ang) * 0.5 + 0.5
            flare = 0.013 * (tz ** 1.25) + 0.006 * tz * bw
            rx_c = 0.048 + flare + 0.006 * abs(math.sin(ang))
            ry_c = 0.043 + flare
            h_col = 0.056 + 0.018 * bw - 0.008 * (1.0 - bw)
            z = neck_p.z - 0.006 + h_col * tz
            th = 0.0075 - 0.002 * tz
            yc = neck_p.y - 0.002 + 0.005 * bw
            xo, yo = cx + (rx_c + th) * math.sin(ang), yc + (ry_c + th) * math.cos(ang)
            xi, yi = cx + rx_c * math.sin(ang), yc + ry_c * math.cos(ang)
            ro.append(bm_co.verts.new(Vector((xo, yo, z))))
            ri.append(bm_ci.verts.new(Vector((xi, yi, z))))
            if iz == nz_c:
                top_pts.append(Vector(((xo + xi) * 0.5, (yo + yi) * 0.5, z + 0.001)))
        out_r.append(ro)
        in_r.append(ri)
    for iz in range(nz_c):
        for ia in range(n_ang):
            bm_co.faces.new((out_r[iz][ia], out_r[iz][ia + 1], out_r[iz + 1][ia + 1], out_r[iz + 1][ia]))
            bm_ci.faces.new((in_r[iz][ia], in_r[iz + 1][ia], in_r[iz + 1][ia + 1], in_r[iz][ia + 1]))
    add_tube(bm_cg, top_pts, [0.0046] * len(top_pts), n_sides=8, cap_ends=True)

    # Glowing Tempest Chest Emblem on Pre-TS Gale Vest
    add_tube(
        bm_cg,
        [Vector((cx + 0.016 * math.cos(2*math.pi*k/16), spine_p.y - 0.058, spine_p.z + 0.032 + 0.016 * math.sin(2*math.pi*k/16))) for k in range(16)],
        [0.0036] * 16, n_sides=8, closed=True,
    )
    bm_core = bmesh.new()
    add_ellipsoid(bm_core, Vector((cx, spine_p.y - 0.060, spine_p.z + 0.032)), Vector((0.011, 0.004, 0.011)), u_seg=12, v_seg=8)

    col_out = create_mesh_in_armature("Orig_KaelenPre_CollarOuter", bm_co, arm, mats["crimson"], smooth=True)
    col_in = create_mesh_in_armature("Orig_KaelenPre_CollarInner", bm_ci, arm, mats["navy_dark"], smooth=True)
    col_gold = create_mesh_in_armature("Orig_KaelenPre_CollarGold", bm_cg, arm, mats["gold"], smooth=True)
    core_obj = create_mesh_in_armature("Orig_KaelenPre_ChestCore", bm_core, arm, mats["glow"], smooth=True)
    for co_o in (col_out, col_in, col_gold, core_obj):
        assign_analytic_weights(co_o, lambda wp, _i: {"spine2_joint_022": 0.78, "neck_joint_030": 0.22 if wp.z > neck_p.z else 0.0})

    # --- Tactical Waist Obi Sash + Compass Belt Buckle ---
    bm_belt = bmesh.new()
    bm_bgold = bmesh.new()
    wz = hip_p.z - 0.052
    wy = hip_p.y - 0.004
    for dz_s, rx_s, ry_s in ((-0.014, 0.078, 0.056), (0.0, 0.080, 0.058), (0.014, 0.078, 0.056)):
        ring = [Vector((cx + rx_s * math.cos(2*math.pi*k/26), wy + ry_s * math.sin(2*math.pi*k/26), wz + dz_s)) for k in range(26)]
        add_tube(bm_belt, ring, [0.010] * 26, n_sides=8, closed=True, rx_scale=0.65, ry_scale=1.15)
    for dz_g in (-0.018, 0.018):
        gr = [Vector((cx + 0.081 * math.cos(2*math.pi*k/26), wy + 0.059 * math.sin(2*math.pi*k/26), wz + dz_g)) for k in range(26)]
        add_tube(bm_bgold, gr, [0.0026] * 26, n_sides=8, closed=True)
    add_bevel_box_bm(bm_bgold, Vector((cx, wy - 0.058, wz)), (0.036, 0.010, 0.026), bevel=0.0025)

    belt_obj = create_mesh_in_armature("Orig_KaelenPre_Belt", bm_belt, arm, mats["navy_dark"], smooth=True)
    bgold_obj = create_mesh_in_armature("Orig_KaelenPre_BeltGold", bm_bgold, arm, mats["gold"], smooth=True)
    for bo in (belt_obj, bgold_obj):
        assign_analytic_weights(bo, lambda _wp, _i: {"hip_joint_08": 0.65, "spine1_joint_021": 0.35})

    # --- Vanguard Shin-High Armored Combat Boots (eliminates straw sandals 100%!) ---
    boot_objs = []
    for sgn, knee_bn, ank_bn, toe_bn, lbl in (
        (1.0, "l_leg2_ik_joint_010", "l_leg3_ik_joint_011", "l_leg4_ik_joint_012", "L"),
        (-1.0, "r_leg2_ik_joint_016", "r_leg3_ik_joint_017", "r_leg4_ik_joint_018", "R"),
    ):
        kp = arm.matrix_world @ arm.data.bones[knee_bn].head_local
        ap = arm.matrix_world @ arm.data.bones[ank_bn].head_local
        tp = arm.matrix_world @ arm.data.bones[toe_bn].head_local
        bx, by = ap.x, ap.y - 0.004
        z_floor = tp.z - 0.015

        bm_b = bmesh.new()
        bm_bp = bmesh.new()
        bm_bg = bmesh.new()

        n_seg = 20
        s_lvls = [
            (z_floor + 0.035, bx, by - 0.005, 0.029, 0.035),
            (z_floor + 0.075, bx, by,         0.027, 0.030),
            (z_floor + 0.145, bx, by + 0.002, 0.032, 0.034),
            (z_floor + 0.225, bx, by + 0.002, 0.037, 0.039),
            (z_floor + 0.255, bx, by + 0.002, 0.040, 0.042),
        ]
        rings = []
        for zz, xc, yc, rx_b, ry_b in s_lvls:
            rings.append([bm_b.verts.new(Vector((xc + rx_b * math.cos(2*math.pi*s/n_seg), yc + ry_b * math.sin(2*math.pi*s/n_seg), zz))) for s in range(n_seg)])
        for r0, r1 in zip(rings, rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_b.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        ct = bm_b.verts.new(Vector((bx, by + 0.002, z_floor + 0.256)))
        for s in range(n_seg):
            bm_b.faces.new((rings[-1][s], rings[-1][(s + 1) % n_seg], ct))

        f_lvls = [
            (z_floor,         bx, by - 0.036, 0.030, 0.070),
            (z_floor + 0.014, bx, by - 0.036, 0.031, 0.072),
            (z_floor + 0.030, bx, by - 0.032, 0.028, 0.066),
            (z_floor + 0.052, bx, by - 0.012, 0.024, 0.046),
        ]
        frings = []
        for zz, xc, yc, rx_f, ry_f in f_lvls:
            ring = []
            for s in range(n_seg):
                ang = 2.0 * math.pi * s / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                tx = 0.82 if sa < -0.3 else 1.0
                ring.append(bm_b.verts.new(Vector((xc + rx_f * ca * tx, yc + ry_f * sa, zz))))
            frings.append(ring)
        for r0, r1 in zip(frings, frings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_b.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        cb_v = bm_b.verts.new(Vector((bx, by - 0.036, z_floor)))
        ct_v = bm_b.verts.new(Vector((bx, by - 0.012, z_floor + 0.053)))
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm_b.faces.new((frings[0][sn], frings[0][s], cb_v))
            bm_b.faces.new((frings[-1][s], frings[-1][sn], ct_v))

        add_tube(bm_bp, [Vector((bx, by - 0.032, z_floor + 0.08)), Vector((bx, by - 0.038, z_floor + 0.24))], [0.015, 0.017], n_sides=10, cap_ends=True, rx_scale=1.4, ry_scale=0.4)
        for zg, rg in ((z_floor + 0.252, 0.041), (z_floor + 0.145, 0.034), (z_floor + 0.072, 0.029)):
            gr = [Vector((bx + rg * math.cos(2*math.pi*s/18), by + rg * math.sin(2*math.pi*s/18), zg)) for s in range(18)]
            add_tube(bm_bg, gr, [0.0034] * 18, n_sides=8, closed=True)

        bo_m = create_mesh_in_armature(f"Orig_KaelenPre_Boot_{lbl}", bm_b, arm, mats["obsidian"], smooth=True)
        bo_p = create_mesh_in_armature(f"Orig_KaelenPre_BootPlate_{lbl}", bm_bp, arm, mats["azure"], smooth=True)
        bo_g = create_mesh_in_armature(f"Orig_KaelenPre_BootGold_{lbl}", bm_bg, arm, mats["gold"], smooth=True)

        def bw_fn(wp: Vector, _i: int, kb=knee_bn, ab=ank_bn, tb=toe_bn, zf=z_floor, by0=by) -> dict[str, float]:
            fc = clamp01((wp.z - (zf + 0.07)) / 0.05)
            ft = clamp01(((by0 - 0.055) - wp.y) / 0.045) * clamp01(((zf + 0.055) - wp.z) / 0.045) * 0.65
            fh = max(0.0, 1.0 - fc - ft)
            return {kb: fc, ab: fh, tb: ft}

        for bo in (bo_m, bo_p, bo_g):
            assign_analytic_weights(bo, bw_fn)
        boot_objs.append(bo_m)

    # --- Form-Specific Forearm Bracers / Plasma Jet Rings / Heavy Titan Gauntlets ---
    extra_outline_objs = []

    def slice_arm_yz_r(pts_w: list[Vector], x_q: float, band: float = 0.022) -> tuple[float, float, float]:
        near = [p for p in pts_w if abs(p.x - x_q) <= band]
        if not near:
            near = sorted(pts_w, key=lambda p: abs(p.x - x_q))[:14]
        cy_s = sum(p.y for p in near) / len(near)
        cz_s = sum(p.z for p in near) / len(near)
        r_s = max(math.hypot(p.y - cy_s, p.z - cz_s) for p in near)
        return cy_s, cz_s, r_s

    if variant == "gear3":
        # Heavy Sculpted Obsidian-Gold Rune-Etched Titan Knuckle Gauntlets around Pre-TS forearms & giant fists!
        bm_gaunt = bmesh.new()
        bm_ggold = bmesh.new()
        bm_gglow = bmesh.new()
        for sgn, arm_k, hand_k in ((1.0, "Object_10", "Object_11"), (-1.0, "Object_14", "Object_15")):
            ao, ho = by_name[arm_k], by_name[hand_k]
            apts = [ao.matrix_world @ v.co for v in ao.data.vertices]
            hpts = [ho.matrix_world @ v.co for v in ho.data.vertices]
            all_pts = apts + hpts
            xs = sorted(p.x for p in apts)
            x_in = xs[int(len(xs) * 0.36)] if sgn > 0 else xs[int(len(xs) * 0.64)]
            x_out = xs[-1] if sgn > 0 else xs[0]
            xm = 0.5 * (x_in + x_out)

            y0, z0, r0 = slice_arm_yz_r(all_pts, x_in, 0.028)
            ym, zm, rm = slice_arm_yz_r(all_pts, xm, 0.028)
            y1, z1, r1 = slice_arm_yz_r(all_pts, x_out, 0.028)
            add_tube(
                bm_gaunt,
                [Vector((x_in, y0, z0)), Vector((xm, ym, zm)), Vector((x_out, y1, z1))],
                [r0 + 0.012, rm + 0.015, r1 + 0.016],
                n_sides=18, cap_ends=True,
            )
            for xr, yr, zr, rr in ((x_in, y0, z0, r0 + 0.014), (xm, ym, zm, rm + 0.017), (x_out, y1, z1, r1 + 0.018)):
                ring = [Vector((xr, yr + rr * math.cos(2*math.pi*k/18), zr + rr * math.sin(2*math.pi*k/18))) for k in range(18)]
                add_tube(bm_ggold, ring, [0.0058] * 18, n_sides=8, closed=True)
            # Glowing golden-crimson rune conduits on forearm
            for ang_r in (math.radians(-45), math.radians(45), math.radians(135)):
                add_tube(
                    bm_gglow,
                    [
                        Vector((x_in + sgn * 0.01, y0 + (r0 + 0.015) * math.cos(ang_r), z0 + (r0 + 0.015) * math.sin(ang_r))),
                        Vector((x_out - sgn * 0.01, y1 + (r1 + 0.018) * math.cos(ang_r), z1 + (r1 + 0.018) * math.sin(ang_r))),
                    ],
                    [0.0038, 0.0042], n_sides=8, cap_ends=True,
                )

            # Giant Fist Dorsal Shield + 4 Sculpted Golden Titan Knuckle Spikes!
            h_mn = Vector((min(p.x for p in hpts), min(p.y for p in hpts), min(p.z for p in hpts)))
            h_mx = Vector((max(p.x for p in hpts), max(p.y for p in hpts), max(p.z for p in hpts)))
            h_c = 0.5 * (h_mn + h_mx)
            hw_x, hd_y, hh_z = h_mx.x - h_mn.x, h_mx.y - h_mn.y, h_mx.z - h_mn.z

            plate_c = Vector((h_c.x, h_mn.y + hd_y * 0.22, h_c.z + hh_z * 0.26))
            add_bevel_box_bm(bm_gaunt, plate_c, (hw_x * 0.68, hd_y * 0.34, hh_z * 0.42), bevel=0.006)
            add_bevel_box_bm(bm_ggold, plate_c + Vector((0, -0.004, 0.005)), (hw_x * 0.54, hd_y * 0.26, hh_z * 0.30), bevel=0.005)
            add_ellipsoid(bm_gglow, plate_c + Vector((0, -hd_y * 0.16, 0.006)), Vector((hw_x * 0.16, 0.007, hh_z * 0.12)), u_seg=12, v_seg=8)

            kn_x = h_mx.x - hw_x * 0.14 if sgn > 0 else h_mn.x + hw_x * 0.14
            for ki in range(4):
                frac_k = (ki / 3.0) * 2.0 - 1.0
                ky = h_c.y + frac_k * (hd_y * 0.28)
                kz = h_c.z + hh_z * 0.10
                p0 = Vector((kn_x - sgn * 0.012, ky, kz))
                p1 = Vector((kn_x + sgn * 0.032, ky, kz + 0.004))
                add_tube(bm_ggold, [p0, p1], [0.015, 0.002], n_sides=6, cap_ends=True)

        g_main = create_mesh_in_armature("Orig_KaelenPre_TitanGauntlets", bm_gaunt, arm, mats["obsidian"], smooth=True)
        g_gold = create_mesh_in_armature("Orig_KaelenPre_TitanGold", bm_ggold, arm, mats["gold"], smooth=True)
        g_glow = create_mesh_in_armature("Orig_KaelenPre_TitanGlow", bm_gglow, arm, mats["glow"], smooth=True)
        arm_hand_srcs = [by_name["Object_10"], by_name["Object_11"], by_name["Object_14"], by_name["Object_15"]]
        for go in (g_main, g_gold, g_glow):
            transfer_weights_kdtree(go, arm_hand_srcs, k=6)
        extra_outline_objs.append(g_main)
    else:
        # Sleek Pre-TS Forearm Wind-Bracers
        bm_br = bmesh.new()
        bm_bg2 = bmesh.new()
        bm_bl = bmesh.new()
        for sgn, arm_k in ((1.0, "Object_10"), (-1.0, "Object_14")):
            ao = by_name[arm_k]
            apts = [ao.matrix_world @ v.co for v in ao.data.vertices]
            xs = sorted(abs(p.x - cx) for p in apts)
            x0 = cx + sgn * (xs[int(len(xs) * 0.56)])
            x1 = cx + sgn * (xs[int(len(xs) * 0.92)])
            y0, z0, r0 = slice_arm_yz_r(apts, x0)
            y1, z1, r1 = slice_arm_yz_r(apts, x1)
            add_tube(bm_br, [Vector((x0, y0, z0)), Vector((x1, y1, z1))], [r0 + 0.005, r1 + 0.005], n_sides=16, cap_ends=True)
            for xr, yr, zr, rr in ((x0, y0, z0, r0 + 0.0055), (x1, y1, z1, r1 + 0.0055)):
                ring = [Vector((xr, yr + rr * math.cos(2*math.pi*k/16), zr + rr * math.sin(2*math.pi*k/16))) for k in range(16)]
                add_tube(bm_bg2, ring, [0.0028] * 16, n_sides=8, closed=True)
            add_tube(bm_bl, [Vector((x0, y0 - r0 - 0.005, z0 + 0.004)), Vector((x1, y1 - r1 - 0.005, z1 + 0.004))], [0.0022, 0.0022], n_sides=6, cap_ends=True)

        br_o = create_mesh_in_armature("Orig_KaelenPre_Bracers", bm_br, arm, mats["navy_dark"], smooth=True)
        bg_o = create_mesh_in_armature("Orig_KaelenPre_BracerGold", bm_bg2, arm, mats["gold"], smooth=True)
        bl_o = create_mesh_in_armature("Orig_KaelenPre_BracerGlow", bm_bl, arm, mats["glow"], smooth=True)
        for bo in (br_o, bg_o, bl_o):
            transfer_weights_kdtree(bo, [by_name["Object_10"], by_name["Object_14"]], k=6)
        extra_outline_objs.append(br_o)

    if variant == "gear2":
        # Glowing Crimson-Pink Plasma Jet Rings around Wrists & Ankles + Floating Back Plasma Ring!
        for lbl, bname, r_ring, tilt_x in (
            ("WristL", "l_hand_joint_029", 0.056, True),
            ("WristR", "r_hand_joint_036", 0.056, True),
            ("AnkleL", "l_leg3_ik_joint_011", 0.062, False),
            ("AnkleR", "r_leg3_ik_joint_017", 0.062, False),
        ):
            bp = arm.matrix_world @ arm.data.bones[bname].head_local
            bm_pr = bmesh.new()
            bm_pc = bmesh.new()
            if tilt_x:
                pts = [Vector((bp.x, bp.y + r_ring * math.cos(2*math.pi*k/22), bp.z + r_ring * math.sin(2*math.pi*k/22))) for k in range(22)]
            else:
                pts = [Vector((bp.x + r_ring * math.cos(2*math.pi*k/22), bp.y + r_ring * math.sin(2*math.pi*k/22), bp.z + 0.045)) for k in range(22)]
            add_tube(bm_pr, pts, [0.0055] * 22, n_sides=10, closed=True)
            for k in range(0, 22, 5):
                add_ellipsoid(bm_pc, pts[k], Vector((0.010, 0.010, 0.010)), u_seg=10, v_seg=8)
            po1 = create_mesh_in_armature(f"Orig_KaelenPre_PlasmaRing_{lbl}", bm_pr, arm, mats["glow"], smooth=True)
            po2 = create_mesh_in_armature(f"Orig_KaelenPre_PlasmaNodes_{lbl}", bm_pc, arm, mats["glow2"], smooth=True)
            assign_single_bone_weight(po1, bname)
            assign_single_bone_weight(po2, bname)

        # Floating Back Overdrive Plasma Ring behind shoulders!
        bm_bh = bmesh.new()
        bm_bc = bmesh.new()
        hy = spine_p.y + 0.145
        hz_b = spine_p.z + 0.075
        hr_b = 0.215
        h_pts = [Vector((cx + hr_b * math.cos(2*math.pi*k/28), hy, hz_b + hr_b * math.sin(2*math.pi*k/28))) for k in range(28)]
        add_tube(bm_bh, h_pts, [0.0085] * 28, n_sides=10, closed=True)
        for k in range(0, 28, 4):
            p = h_pts[k]
            ang = 2 * math.pi * k / 28
            add_ellipsoid(bm_bc, p, Vector((0.018, 0.012, 0.018)), u_seg=10, v_seg=8)
            p_tip = p + Vector((math.cos(ang) * 0.052, 0.008, math.sin(ang) * 0.052))
            add_tube(bm_bc, [p, p_tip], [0.011, 0.0015], n_sides=6, cap_ends=True)
        bho = create_mesh_in_armature("Orig_KaelenPre_BackPlasmaHalo", bm_bh, arm, mats["glow"], smooth=True)
        bco = create_mesh_in_armature("Orig_KaelenPre_BackPlasmaFlares", bm_bc, arm, mats["glow2"], smooth=True)
        assign_single_bone_weight(bho, "spine2_joint_022")
        assign_single_bone_weight(bco, "spine2_joint_022")

    # --- Crisp `#141020` Inverted-Hull Manga Ink Outlines (calibrated to H=1.0m) ---
    S_h = hm["S"]
    outline_specs = [
        (by_name["Object_6"],  0.0013, None),
        (by_name["Object_10"], 0.0011, None),
        (by_name["Object_14"], 0.0011, None),
        (by_name["Object_11"], 0.0010, None),
        (by_name["Object_15"], 0.0010, None),
        (hair_obj,             0.0013, None),
        (goggle_obj,           0.0011, None),
        (col_out,              0.0012, None),
        (belt_obj,             0.0011, None),
        (boot_objs[0],         0.0013, None),
        (boot_objs[1],         0.0013, None),
        (face_obj,             0.0008, lambda w, _v: (w.z < hm["eye_z"] - 0.026 * S_h and not (abs(w.x - hm["cx"]) < 0.040 * S_h and w.y < hm["min"].y + 0.048 * S_h)) or w.y > hm["min"].y + 0.085 * S_h),
    ]
    for eo in extra_outline_objs:
        outline_specs.append((eo, 0.0012, None))
    for src_o, th_m, vf in outline_specs:
        add_inverted_hull_outline(src_o, th_m, mats["outline"], arm, vert_filter=vf)

    sz = export_rigged_glb(arm, out_glb)
    print(f"[Pre-TS Kaelen:{variant}] Exported {out_glb} ({sz // 1024} KB, bones={len(arm.data.bones)}, actions={len(bpy.data.actions)})")


# =============================================================================
# 4. Post-TS 116-Bone Sovereign Tempest Kaelen Forms (Forms 4, 5, 8)
# =============================================================================

def paint_post_ts_body_and_coat_textures(
    luffy_png: str,
    by_name: dict[str, bpy.types.Object],
    v_dir: str,
    skin_rgb: tuple[int, int, int],
    variant: str,  # "gear2" | "gear3" | "gear5_solar"
) -> dict[str, str]:
    W = 2048
    m_shirt = poly_uv_mask([(by_name["Object_31"], None)], W, W, grow=4)
    m_shirt_ura = poly_uv_mask([(by_name["Object_32"], None)], W, W, grow=3)
    m_trousers = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.44)], W, W, grow=4)
    m_chest_skin = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z >= 1.44)], W, W, grow=4)
    forearm_objs = [(by_name[k], None) for k in ("Object_13", "Object_22") if k in by_name]
    hand_objs = [(by_name[k], None) for k in ("Object_17", "Object_26") if k in by_name]
    m_forearms = poly_uv_mask(forearm_objs, W, W, grow=4) if forearm_objs else np.zeros((W, W), dtype=bool)
    m_hands_all = poly_uv_mask(hand_objs, W, W, grow=3) if hand_objs else np.zeros((W, W), dtype=bool)

    for nm, arr in (
        ("shirt", m_shirt),
        ("shirt_ura", m_shirt_ura),
        ("trousers", m_trousers),
        ("chest_skin", m_chest_skin),
        ("forearms", m_forearms),
        ("hands_all", m_hands_all),
    ):
        np.save(os.path.join(v_dir, f"mask_{nm}.npy"), arr)

    body_out = os.path.join(v_dir, "body.png")
    coat_out = os.path.join(v_dir, "coat.png")
    titan_arm_out = os.path.join(v_dir, "titan_arm.png")

    if variant == "gear5_solar":
        jacket_hex = "#F8FAFC"
        lining_hex = "#1E1B4B"
        trouser_hex = "#F1F5F9"
        glove_hex = "#1C1926"
    elif variant == "gear2":
        jacket_hex = "#BE123C"
        lining_hex = "#1A1026"
        trouser_hex = "#151B30"
        glove_hex = "#1A1828"
    else:
        jacket_hex = "#B91C1C"
        lining_hex = "#131829"
        trouser_hex = "#172038"
        glove_hex = "#1A2030"

    sr, sg, sb = skin_rgb
    run_pil(f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
work = {v_dir!r}
variant = {variant!r}
base_im = Image.open({luffy_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

def load_m(nm):
    return np.load(os.path.join(work, f"mask_{{nm}}.npy"))[::-1, :]

m_shirt = load_m("shirt")
m_shirt_ura = load_m("shirt_ura")
m_trousers = load_m("trousers")
m_chest_skin = load_m("chest_skin")
m_forearms = load_m("forearms")
m_hands_all = load_m("hands_all")

# Erase 4 yellow cardigan buttons
b_dr = ImageDraw.Draw(base_im)
b_dr.rectangle([(int(W*0.955), int(W*0.295)), (int(W*0.996), int(W*0.440))], fill=(176, 24, 38, 255))

# 100% Erase Luffy's X-shaped chest scar & rebuild athletic pectoral + 6-pack cel shading!
skin_base_rgb = ({sr}, {sg}, {sb})
skin_shad_rgb = (max(0, int({sr}*0.82)), max(0, int({sg}*0.78)), max(0, int({sb}*0.76)))
scar_patch = Image.new("L", (W, W), 0)
ImageDraw.Draw(scar_patch).ellipse([(int(W*0.755), int(W*0.818)), (int(W*0.892), int(W*0.962))], fill=255)
scar_patch = scar_patch.filter(ImageFilter.GaussianBlur(18))
base_im.paste(Image.new("RGBA", (W, W), skin_base_rgb + (255,)), (0, 0), scar_patch)

anat_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ad = ImageDraw.Draw(anat_layer)
cx_t = int(W * 0.824)
ad.line([(cx_t, int(W*0.810)), (cx_t, int(W*0.968))], fill=skin_shad_rgb + (185,), width=8)
ad.arc([(cx_t - int(W*0.068), int(W*0.805)), (cx_t - 4, int(W*0.862))], start=15, end=155, fill=skin_shad_rgb + (210,), width=10)
ad.arc([(cx_t + 4, int(W*0.805)), (cx_t + int(W*0.068), int(W*0.862))], start=25, end=165, fill=skin_shad_rgb + (210,), width=10)
for ay_f in (0.888, 0.922, 0.954):
    ay_i = int(W * ay_f)
    ad.line([(cx_t - int(W*0.036), ay_i), (cx_t - 6, ay_i + 3)], fill=skin_shad_rgb + (165,), width=6)
    ad.line([(cx_t + 6, ay_i + 3), (cx_t + int(W*0.036), ay_i)], fill=skin_shad_rgb + (165,), width=6)
ad.line([(cx_t - int(W*0.042), int(W*0.865)), (cx_t - int(W*0.036), int(W*0.965))], fill=skin_shad_rgb + (155,), width=6)
ad.line([(cx_t + int(W*0.042), int(W*0.865)), (cx_t + int(W*0.036), int(W*0.965))], fill=skin_shad_rgb + (155,), width=6)
base_im = Image.alpha_composite(base_im, anat_layer.filter(ImageFilter.GaussianBlur(2.5)))

px = np.asarray(base_im, dtype=np.float32) / 255.0

def recolor(arr, mask, target_hex, keep_shading=0.74, ref_pct=55, min_sh=0.48, max_sh=1.24):
    if not np.any(mask):
        return arr
    hs = target_hex.lstrip("#")
    target = np.array([int(hs[i:i+2], 16)/255.0 for i in (0,2,4)], dtype=np.float32)
    lum_a = 0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]
    ref = float(np.percentile(lum_a[mask], ref_pct))
    shade = np.clip(lum_a / max(ref, 1e-3), min_sh, max_sh)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out_a = arr.copy()
    col = target[None, None, :] * shade[..., None]
    out_a[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out_a

skin_hex = "#{sr:02x}{sg:02x}{sb:02x}"
px = recolor(px, m_chest_skin | m_forearms, skin_hex, keep_shading=0.62, min_sh=0.70, max_sh=1.08)
px = recolor(px, m_hands_all, {glove_hex!r}, keep_shading=0.85, min_sh=0.52, max_sh=1.45)

if variant == "gear5_solar":
    # Luminous pearl-white Sovereign Sun-God coat & trousers with subtle warm ivory-gold fold shadows!
    px = recolor(px, m_shirt, {jacket_hex!r}, keep_shading=0.38, min_sh=0.74, max_sh=1.06)
    px = recolor(px, m_trousers, {trouser_hex!r}, keep_shading=0.40, min_sh=0.72, max_sh=1.06)
else:
    px = recolor(px, m_shirt, {jacket_hex!r}, keep_shading=0.82, min_sh=0.48, max_sh=1.24)
    px = recolor(px, m_trousers, {trouser_hex!r}, keep_shading=0.70, min_sh=0.52, max_sh=1.22)
px = recolor(px, m_shirt_ura, {lining_hex!r}, keep_shading=0.65, min_sh=0.50, max_sh=1.20)

body_final = Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8), "RGBA")
j_ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
jd = ImageDraw.Draw(j_ov)
wv_col = (250, 204, 21, 52) if variant == "gear5_solar" else ((251, 113, 133, 46) if variant == "gear2" else (238, 68, 78, 34))
for k in range(-W, W * 2, 44):
    jd.line([(k, 0), (k + W, W)], fill=wv_col, width=3)
j_arr = np.asarray(j_ov, dtype=np.float32) / 255.0
base_arr = np.asarray(body_final, dtype=np.float32) / 255.0
ja = j_arr[..., 3:4] * m_shirt[..., None].astype(np.float32)
base_arr[..., :3] = base_arr[..., :3] * (1.0 - ja) + j_arr[..., :3] * ja
Image.fromarray((np.clip(base_arr, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({body_out!r})

# 2. Pleated Split Battle-Coat Tails Texture
cw = 1024
cyy, cxx = np.mgrid[0:cw, 0:cw].astype(np.float32) / cw
pleat = 0.5 + 0.5 * np.cos((cxx - 0.5) * math.pi * 14.0)
shade = 1.0 - (1.0 - pleat) * (0.18 if variant == "gear5_solar" else 0.28) * (0.35 + 0.65 * (cyy ** 0.65))
waist_ao = 0.84 + 0.16 * np.clip(cyy / 0.16, 0.0, 1.0)

if variant == "gear5_solar":
    cr = 248.0 * shade * waist_ao
    cg = 246.0 * shade * waist_ao
    cb = 236.0 * shade * waist_ao
    crease_col = (214, 190, 132)
    band_bg = (30, 27, 75)
    gem_col = (254, 249, 195)
else:
    cr = (206.0 if variant == "gear2" else 196.0) * shade * waist_ao
    cg = (22.0 if variant == "gear2" else 26.0) * shade * waist_ao
    cb = (54.0 if variant == "gear2" else 34.0) * shade * waist_ao
    crease_col = (104, 12, 24)
    band_bg = (18, 24, 42)
    gem_col = (251, 113, 133) if variant == "gear2" else (250, 204, 21)

coat_im = Image.fromarray(np.clip(np.stack([cr, cg, cb], axis=-1), 0, 255).astype(np.uint8), "RGB")
cd = ImageDraw.Draw(coat_im)
for k in range(1, 14, 2):
    px_i = int((k / 14.0) * cw)
    cd.line([(px_i, int(cw*0.10)), (px_i, int(cw*0.86))], fill=crease_col, width=4)
cd.rectangle([(0, int(cw*0.855)), (cw, int(cw*0.874))], fill=(234, 184, 38))
cd.rectangle([(0, int(cw*0.874)), (cw, int(cw*0.958))], fill=band_bg)
for gx in range(28, cw, 56):
    gy = int(cw * 0.916)
    cd.polygon([(gx, gy-13), (gx+13, gy), (gx, gy+13), (gx-13, gy)], fill=(245, 196, 52))
    cd.polygon([(gx, gy-6), (gx+6, gy), (gx, gy+6), (gx-6, gy)], fill=gem_col)
cd.rectangle([(0, int(cw*0.958)), (cw, cw)], fill=(234, 184, 38))
bw = int(cw * 0.024)
for bx0, bx1 in [(0, bw), (cw - bw, cw)]:
    cd.rectangle([(bx0, 0), (bx1, int(cw*0.874))], fill=(234, 184, 38))
coat_im.save({coat_out!r})

# 3. Titan World-Breaker Giant Arm Runic Obsidian-Crimson-Gold Texture (for Gear 3 Object_15/24)
if variant == "gear3":
    tw = 1024
    ty, tx = np.mgrid[0:tw, 0:tw].astype(np.float32) / tw
    metal_sh = 0.5 + 0.5 * np.sin(tx * math.pi * 16.0) * np.cos(ty * math.pi * 12.0)
    vein1 = np.exp(-((np.sin(tx * math.pi * 10.0 + ty * 6.0)) / 0.14) ** 2)
    vein2 = np.exp(-((np.cos(ty * math.pi * 14.0 - tx * 5.0)) / 0.11) ** 2)
    glow_v = np.clip(vein1 * 0.65 + vein2 * 0.55, 0.0, 1.0) ** 2.2
    tr = 22.0 + metal_sh * 18.0 + glow_v * 215.0
    tg = 18.0 + metal_sh * 14.0 + (glow_v ** 1.8) * 145.0
    tb = 32.0 + metal_sh * 22.0 + glow_v * 18.0
    Image.fromarray(np.clip(np.stack([tr, tg, tb], axis=-1), 0, 255).astype(np.uint8), "RGB").save({titan_arm_out!r})
""")
    return {"body": body_out, "coat": coat_out, "titan_arm": titan_arm_out}


def build_post_ts_kaelen_form(
    src_filename: str,
    out_glb: str,
    variant: str,  # "gear2" | "gear3" | "gear5_solar"
    head_data: dict,
    law_png: str,
) -> None:
    assert_safe_out(out_glb)
    v_dir = os.path.join(WORK_DIR, f"post_ts_{variant}")
    os.makedirs(v_dir, exist_ok=True)

    src_glb = resolve_source_glb(src_filename)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.parent != arm):
            bpy.data.objects.remove(o, do_unlink=True)

    # Extract main body texture (skip Gear3_Obsidian_Haki when looking for Luffy base atlas!)
    body_imgs = [i for i in bpy.data.images if i.size[0] > 4 and "haki" not in i.name.lower()]
    luffy_img = body_imgs[0] if body_imgs else next(i for i in bpy.data.images if i.size[0] > 4)
    luffy_png = os.path.join(v_dir, "src_luffy.png")
    luffy_img.filepath_raw = luffy_png
    luffy_img.file_format = "PNG"
    luffy_img.save()

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    cx = (arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local).x
    pelv_y = (arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local).y
    neck_y = (arm.matrix_world @ arm.data.bones["Head_Neck_037"].head_local).y
    dy_base = pelv_y - 0.054  # Handles root Y offset on luffy_gear3.glb (`pelv_y = 0.193` vs `0.054`)!

    o10 = by_name["Object_10"]
    f_pts = [o10.matrix_world @ v.co for v in o10.data.vertices]
    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))

    face_mode = "solar_zenith" if variant == "gear5_solar" else ("overdrive_rose" if variant == "gear2" else "standard")
    face_png = os.path.join(v_dir, "face.png")
    skin_rgb = paint_kaelen_face_variant(law_png, face_png, mode=face_mode)

    hair_png = os.path.join(v_dir, "hair.png")
    if variant == "gear5_solar":
        # Celestial Warm Pearl-Ivory locks -> Rich Molten-Gold divine flame tips (preserves crisp 3D lock shading!)
        paint_hair_gradient_texture(hair_png, "#E2E8F0", "#D97706", halo_hex="#FACC15")
    elif variant == "gear2":
        paint_hair_gradient_texture(hair_png, "#1A0913", "#FF3B30", halo_hex="#FB7185")
    else:
        paint_hair_gradient_texture(hair_png, "#101322", "#DC2626", halo_hex="#F59E0B")

    tex = paint_post_ts_body_and_coat_textures(luffy_png, by_name, v_dir, skin_rgb, variant)

    for del_nm in ("Object_10", "Object_11", "Object_12", "Object_33"):
        if del_nm in by_name:
            bpy.data.objects.remove(by_name.pop(del_nm), do_unlink=True)

    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    if variant == "gear5_solar":
        glow_hex, glow2_hex = "#FEF08A", "#FACC15"
        main_coat_col = "#F8FAFC"
        lapel_col = "#1E1B4B"
        boot_main_col = "#F8FAFC"
        boot_plate_col = "#EAB308"
        skin_em, skin_em_s = "#FEF08A", 0.04
        hair_em, hair_em_s = "#FDE047", 0.08
    elif variant == "gear2":
        glow_hex, glow2_hex = "#FB7185", "#F97316"
        main_coat_col = "#BE123C"
        lapel_col = "#171126"
        boot_main_col = "#141722"
        boot_plate_col = "#E11D48"
        skin_em, skin_em_s = "#FB7185", 0.15
        hair_em, hair_em_s = "#FB7185", 0.22
    else:
        glow_hex, glow2_hex = "#EF4444", "#FACC15"
        main_coat_col = "#B91C1C"
        lapel_col = "#151C30"
        boot_main_col = "#141722"
        boot_plate_col = "#B91C1C"
        skin_em, skin_em_s = None, 0.0
        hair_em, hair_em_s = None, 0.0

    mats = {
        "face": make_emissive_tex_mat("Orig_Kaelen_Face", face_png, f"orig_k_{variant}_face", roughness=0.90, specular=0.06, emission_hex=skin_em, emission_strength=skin_em_s * 0.65),
        "body": make_emissive_tex_mat("Orig_Kaelen_Body", tex["body"], f"orig_k_{variant}_body", roughness=0.86, specular=0.10, emission_hex=skin_em, emission_strength=skin_em_s),
        "hair": make_emissive_tex_mat("Orig_Kaelen_Hair", hair_png, f"orig_k_{variant}_hair", roughness=0.84, specular=0.10, emission_hex=hair_em, emission_strength=hair_em_s),
        "coat_tex": make_tex_mat("Orig_Kaelen_CoatSkirt", tex["coat"], f"orig_k_{variant}_coat", roughness=0.86, specular=0.08),
        "coat_main": make_solid_mat("Orig_Kaelen_CoatMain", main_coat_col, roughness=0.76, specular=0.14),
        "lapel_dark": make_solid_mat("Orig_Kaelen_LapelDark", lapel_col, roughness=0.80, specular=0.12),
        "obsidian": make_solid_mat("Orig_Kaelen_Obsidian", "#141722", roughness=0.52, metallic=0.25, specular=0.28),
        "boot_main": make_solid_mat("Orig_Kaelen_BootMain", boot_main_col, roughness=0.58, specular=0.22),
        "boot_plate": make_solid_mat("Orig_Kaelen_BootPlate", boot_plate_col, roughness=0.45, metallic=(0.65 if variant == "gear5_solar" else 0.15), specular=0.35),
        "gold": make_solid_mat("Orig_Kaelen_Gold", "#EAB308" if variant != "gear5_solar" else "#FACC15", roughness=0.28, metallic=0.80, specular=0.55),
        "glow": make_solid_mat("Orig_Kaelen_Glow", glow_hex, roughness=0.18, specular=0.45, emission_hex=glow_hex, emission_strength=2.5),
        "glow2": make_solid_mat("Orig_Kaelen_Glow2", glow2_hex, roughness=0.18, specular=0.45, emission_hex=glow2_hex, emission_strength=2.4),
        "skull": make_solid_mat("Orig_Kaelen_Skull", "#0D101B" if variant != "gear5_solar" else "#292524", roughness=0.95, specular=0.02),
        "outline": make_solid_mat("Orig_Kaelen_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True),
    }
    if variant == "gear3":
        mats["titan_arm"] = make_emissive_tex_mat("Orig_Kaelen_TitanArm", tex["titan_arm"], "orig_k_gear3_titan_arm", roughness=0.48, specular=0.35, emission_hex="#DC2626", emission_strength=0.35)

    # --- Tailor Torso, Trousers, Open Jacket & Upper Shins (dy_base invariant!) ---
    o6 = by_name["Object_6"]
    mw6, inv6 = o6.matrix_world, o6.matrix_world.inverted()
    bm6 = bmesh.new()
    bm6.from_mesh(o6.data)
    l_th_x = (arm.matrix_world @ arm.data.bones["LLeg_Thigh_092"].head_local).x
    r_th_x = (arm.matrix_world @ arm.data.bones["RLeg_Thigh_0108"].head_local).x
    cuff_verts = []
    for v in bm6.verts:
        wp = mw6 @ v.co
        if wp.z < 1.04:
            cuff_verts.append(v)
            ax = l_th_x if wp.x > cx else r_th_x
            ay = 0.066 + dy_base
            dx, dy = wp.x - ax, wp.y - ay
            rad = math.hypot(dx, dy)
            if rad > 1e-4:
                target_r = min(rad, 0.096)
                sc = (rad * 0.15 + target_r * 0.85) / rad
                wp.x, wp.y = ax + dx * sc, ay + dy * sc
            v.co = inv6 @ wp
        elif 1.36 <= wp.z <= 1.53:
            ay = pelv_y + 0.012
            dx, dy = wp.x - cx, wp.y - ay
            er = math.hypot(dx / 0.198, dy / 0.142)
            if er > 1.0:
                wp.x, wp.y = cx + dx / er, ay + dy / er
                v.co = inv6 @ wp
    if cuff_verts:
        bmesh.ops.smooth_vert(bm6, verts=cuff_verts, factor=0.68, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm6.to_mesh(o6.data)
    bm6.free()

    for arm_nm, sgn in (("Object_13", 1.0), ("Object_22", -1.0)):
        if arm_nm in by_name:
            ao = by_name[arm_nm]
            amw, ainv = ao.matrix_world, ao.matrix_world.inverted()
            min_dx = min(abs((amw @ v.co).x - cx) for v in ao.data.vertices)
            for v in ao.data.vertices:
                wp = amw @ v.co
                if abs(wp.x - cx) <= min_dx + 0.03:
                    wp.x -= sgn * 0.030
                    v.co = ainv @ wp

    flap_prefixes = ("l_coat_arm", "r_coat_arm", "b_coat", "f_l_coat", "f_r_coat", "s_l_coat", "s_r_coat", "cloth", "suso")
    for nm in ("Object_31", "Object_32"):
        o = by_name[nm]
        mw, inv = o.matrix_world, o.matrix_world.inverted()
        vg_names = [g.name for g in o.vertex_groups]
        flap_ids = {i for i, n in enumerate(vg_names) if any(p in n.lower() for p in flap_prefixes)}
        if flap_ids:
            vg_pelv = o.vertex_groups.get("Body_Pelvis_05") or o.vertex_groups.new(name="Body_Pelvis_05")
            vg_bel = o.vertex_groups.get("Body_Belly_06") or o.vertex_groups.new(name="Body_Belly_06")
            vg_ch = o.vertex_groups.get("Body_Chest_07") or o.vertex_groups.new(name="Body_Chest_07")
            for v in o.data.vertices:
                fw = 0.0
                for g in list(v.groups):
                    if g.group in flap_ids:
                        fw += g.weight
                        g.weight = 0.0
                if fw > 1e-5:
                    wz = (mw @ v.co).z
                    if wz <= 1.54:
                        t = clamp01((wz - 1.42) / 0.12)
                        vg_pelv.add([v.index], fw * (1.0 - t), "ADD")
                        vg_bel.add([v.index], fw * t, "ADD")
                    else:
                        t = clamp01((wz - 1.54) / 0.24)
                        vg_bel.add([v.index], fw * (1.0 - t), "ADD")
                        vg_ch.add([v.index], fw * t, "ADD")

        bm = bmesh.new()
        bm.from_mesh(o.data)
        hem_verts = []
        for v in bm.verts:
            wp = mw @ v.co
            dx_c = abs(wp.x - cx)
            if dx_c >= 0.28 and wp.z > 1.82:
                sgn = 1.0 if wp.x > cx else -1.0
                max_dx = 0.585
                if dx_c > max_dx:
                    wp.x = cx + sgn * max_dx
                    dx_c = max_dx
                t_arm = clamp01((dx_c - 0.26) / 0.325)
                arm_cy = 0.085 + dy_base
                oy, oz = wp.y - arm_cy, wp.z - 2.022
                rad = math.hypot(oy, oz)
                target_r = 0.094 - 0.018 * t_arm + 0.006 * math.sin(math.pi * t_arm)
                if nm == "Object_32":
                    target_r -= 0.008
                if rad > 1e-4:
                    blend = 0.65 + 0.30 * t_arm
                    nr = rad * (1.0 - blend) + target_r * blend
                    wp.y = arm_cy + oy * (nr / rad)
                    wp.z = 2.022 + oz * (nr / rad)
                v.co = inv @ wp
            else:
                if nm == "Object_32" and wp.z < 2.04:
                    wp.x = cx + (wp.x - cx) * 0.93
                    wp.y = (0.048 + dy_base) + (wp.y - (0.048 + dy_base)) * 0.90
                if wp.z < 1.66:
                    if wp.z < 1.435:
                        wp.z = 1.430 + max(0.0, wp.z - 1.32) * 0.05
                    t_low = clamp01((1.66 - wp.z) / 0.205)
                    ay = pelv_y + 0.012
                    rx_lim, ry_lim = 0.206 - 0.014 * t_low, 0.156 - 0.012 * t_low
                    dx, dy = wp.x - cx, wp.y - ay
                    er = math.hypot(dx / rx_lim, dy / ry_lim)
                    if er > 1.0:
                        wp.x, wp.y = cx + dx / er, ay + dy / er
                    hem_verts.append(v)
                v.co = inv @ wp
        if hem_verts:
            bmesh.ops.smooth_vert(bm, verts=hem_verts, factor=0.55, use_axis_x=True, use_axis_y=True, use_axis_z=False)
        bm.to_mesh(o.data)
        bm.free()

    l_kn_x = (arm.matrix_world @ arm.data.bones["LLeg_Calf_094"].head_local).x
    r_kn_x = (arm.matrix_world @ arm.data.bones["RLeg_Calf_0109"].head_local).x
    for leg_nm, kx in (("Object_20", l_kn_x), ("Object_29", r_kn_x)):
        bisect_and_trim_below_z(by_name[leg_nm], 0.44)
        lo = by_name[leg_nm]
        lmw, linv = lo.matrix_world, lo.matrix_world.inverted()
        for v in lo.data.vertices:
            wp = lmw @ v.co
            t = clamp01((0.62 - wp.z) / 0.18)
            wp.x = kx + (wp.x - kx) * (1.0 - 0.14 * t)
            wp.y = (0.068 + dy_base) + (wp.y - (0.068 + dy_base)) * (1.0 - 0.14 * t)
            v.co = linv @ wp
        for lp in lo.data.uv_layers[0].data:
            lp.uv = (0.86, 0.34)

    rename_body = {
        "Object_6": "Orig_Kaelen_TorsoTrousers",
        "Object_13": "Orig_Kaelen_Forearm_L",
        "Object_22": "Orig_Kaelen_Forearm_R",
        "Object_17": "Orig_Kaelen_GloveFist_L",
        "Object_26": "Orig_Kaelen_GloveFist_R",
        "Object_20": "Orig_Kaelen_UpperShin_L",
        "Object_29": "Orig_Kaelen_UpperShin_R",
        "Object_31": "Orig_Kaelen_BattleJacket",
        "Object_32": "Orig_Kaelen_JacketLining",
    }
    for old_nm, new_nm in rename_body.items():
        if old_nm in by_name:
            o = by_name[old_nm]
            o.name = new_nm
            o.data.name = new_nm
            o.data.materials.clear()
            o.data.materials.append(mats["body"])
            subdivide_mesh(o, levels=1)

    if variant == "gear3":
        for old_nm, new_nm in (("Object_15", "Orig_Kaelen_TitanArm_L"), ("Object_24", "Orig_Kaelen_TitanArm_R")):
            if old_nm in by_name:
                o = by_name[old_nm]
                o.name = new_nm
                o.data.name = new_nm
                o.data.materials.clear()
                o.data.materials.append(mats["titan_arm"])
                subdivide_mesh(o, levels=1)

    # --- Graft Head, Hair & Aero-Goggles ---
    is_solar = variant == "gear5_solar"
    face_obj, hair_obj, goggle_obj, hm = build_kaelen_head_hair_goggles(
        head_data, f_mn, f_mx, arm, "Head_Face_038",
        mats["face"], mats["skull"], mats["hair"],
        mats["gold"] if is_solar else mats["obsidian"],
        mats["gold"], mats["glow"],
        mats["coat_main"],
        hair_style="solar_flames" if is_solar else "tempest",
        crown_goggles=is_solar,
    )

    # --- Sovereign Storm Collar, Peaked Lapels, Epaulettes & Chest Baldric ---
    o31 = by_name["Object_31"]
    bvh_body = BVHTree.FromPolygons(
        [o6.matrix_world @ v.co for v in o6.data.vertices],
        [tuple(t.vertices) for t in (o6.data.calc_loop_triangles() or o6.data.loop_triangles)],
    )
    bvh_jacket = BVHTree.FromPolygons(
        [o31.matrix_world @ v.co for v in o31.data.vertices],
        [tuple(t.vertices) for t in (o31.data.calc_loop_triangles() or o31.data.loop_triangles)],
    )

    def surf_front_y(bvh: BVHTree, x: float, z: float, fb: float = -0.105 + dy_base) -> float:
        hit, _, _, _ = bvh.ray_cast(Vector((x, -0.70 + dy_base, z)), Vector((0.0, 1.0, 0.0)), 1.4)
        return hit.y if hit is not None else fb

    def surf_back_y(bvh: BVHTree, x: float, z: float, fb: float = 0.175 + dy_base) -> float:
        hit, _, _, _ = bvh.ray_cast(Vector((x, 0.90 + dy_base, z)), Vector((0.0, -1.0, 0.0)), 1.4)
        return hit.y if hit is not None else fb

    bm_co, bm_ci, bm_cg = bmesh.new(), bmesh.new(), bmesh.new()
    n_ang, nz_c = 26, 4
    ang_min, ang_max = math.radians(-136), math.radians(136)
    out_r, in_r, top_pts = [], [], []
    for iz in range(nz_c + 1):
        tz = iz / float(nz_c)
        ro, ri = [], []
        for ia in range(n_ang + 1):
            ang = ang_min + (ang_max - ang_min) * (ia / float(n_ang))
            back_w = math.cos(ang) * 0.5 + 0.5
            flare = 0.032 * (tz ** 1.25) + 0.016 * tz * back_w
            rx_c = 0.122 + flare + 0.016 * abs(math.sin(ang))
            ry_c = 0.108 + flare
            h_col = 0.138 + 0.046 * back_w - 0.022 * (1.0 - back_w)
            z = 2.036 + 0.016 * back_w + h_col * tz
            thick = 0.020 - 0.005 * tz
            yc = neck_y - 0.004 + 0.014 * back_w
            xo, yo = cx + (rx_c + thick) * math.sin(ang), yc + (ry_c + thick) * math.cos(ang)
            xi, yi = cx + rx_c * math.sin(ang), yc + ry_c * math.cos(ang)
            ro.append(bm_co.verts.new(Vector((xo, yo, z))))
            ri.append(bm_ci.verts.new(Vector((xi, yi, z))))
            if iz == nz_c:
                top_pts.append(Vector(((xo + xi) * 0.5, (yo + yi) * 0.5, z + 0.002)))
        out_r.append(ro)
        in_r.append(ri)
    for iz in range(nz_c):
        for ia in range(n_ang):
            bm_co.faces.new((out_r[iz][ia], out_r[iz][ia + 1], out_r[iz + 1][ia + 1], out_r[iz + 1][ia]))
            bm_ci.faces.new((in_r[iz][ia], in_r[iz + 1][ia], in_r[iz + 1][ia + 1], in_r[iz][ia + 1]))
    add_tube(bm_cg, top_pts, [0.0115] * len(top_pts), n_sides=10, cap_ends=True)

    bm_ep, bm_ep_gold = bmesh.new(), bmesh.new()
    for s in (-1, 1):
        lap_pts = [
            Vector((cx + s * 0.132, surf_front_y(bvh_jacket, cx + s * 0.132, 2.02) - 0.010, 2.02)),
            Vector((cx + s * 0.168, surf_front_y(bvh_jacket, cx + s * 0.168, 1.88) - 0.012, 1.88)),
            Vector((cx + s * 0.148, surf_front_y(bvh_jacket, cx + s * 0.148, 1.68) - 0.011, 1.68)),
            Vector((cx + s * 0.142, surf_front_y(bvh_jacket, cx + s * 0.142, 1.50) - 0.010, 1.50)),
        ]
        sm_lap = catmull_rom(lap_pts, 4)
        add_tube(bm_ci, sm_lap, [0.022] * len(sm_lap), n_sides=10, cap_ends=True, rx_scale=1.55, ry_scale=0.36)
        add_tube(bm_cg, [p + Vector((s * 0.014, -0.004, 0)) for p in sm_lap], [0.0068] * len(sm_lap), n_sides=8, cap_ends=True)

        ep_ctrl = []
        for te in (0.0, 0.35, 0.70, 1.0):
            ex = cx + s * (0.128 + 0.132 * te)
            ey = (0.036 + dy_base) + 0.044 * te
            hit, _, _, _ = bvh_jacket.ray_cast(Vector((ex, ey, 2.35)), Vector((0.0, 0.0, -1.0)), 0.55)
            ez = (hit.z if hit is not None else 2.085) + 0.008
            ep_ctrl.append(Vector((ex, ey, ez)))
        sh_pts = catmull_rom(ep_ctrl, 3)
        add_tube(bm_ep, sh_pts, [0.016] * len(sh_pts), n_sides=10, cap_ends=True, rx_scale=1.55, ry_scale=0.42)
        add_tube(bm_ep_gold, [p + Vector((0, 0, 0.006)) for p in sh_pts], [0.0065] * len(sh_pts), n_sides=8, cap_ends=True)

    col_out = create_mesh_in_armature("Orig_Kaelen_CollarOuter", bm_co, arm, mats["coat_main"], smooth=True)
    col_in = create_mesh_in_armature("Orig_Kaelen_LapelInner", bm_ci, arm, mats["gold"] if is_solar else mats["lapel_dark"], smooth=True)
    col_gold = create_mesh_in_armature("Orig_Kaelen_JacketGold", bm_cg, arm, mats["gold"], smooth=True)
    for co_o in (col_out, col_in, col_gold):
        transfer_weights_kdtree(co_o, [o6, o31], k=5, allowed_bones={"Body_Chest_07", "Body_Belly_06", "Head_Neck_037", "LArm_Clavicle_043", "RArm_Clavicle_063"})
    ep_obj = create_mesh_in_armature("Orig_Kaelen_Epaulettes", bm_ep, arm, mats["gold"] if is_solar else mats["lapel_dark"], smooth=True)
    ep_gold_obj = create_mesh_in_armature("Orig_Kaelen_EpaulettesGold", bm_ep_gold, arm, mats["gold"], smooth=True)
    for eo in (ep_obj, ep_gold_obj):
        transfer_weights_kdtree(eo, [o31], k=6)

    # Diagonal Chest Baldric + Glowing Tempest/Solar Core Medallion
    bm_h, bm_hg, bm_hc = bmesh.new(), bmesh.new(), bmesh.new()
    loop_ctrl = []
    for k in range(9):
        t = k / 8.0
        sx = (cx - 0.148) + 0.305 * t
        sz = 2.045 - 0.525 * t
        bvh_use = bvh_jacket if (t < 0.16 or t > 0.86) else bvh_body
        sy = surf_front_y(bvh_use, sx, sz) - 0.012
        loop_ctrl.append(Vector((sx, sy, sz)))
    loop_ctrl.append(Vector((cx + 0.195, 0.035 + dy_base, 1.505)))
    for k in range(7):
        t = k / 6.0
        sx = (cx + 0.165) - 0.315 * t
        sz = 1.525 + 0.535 * t
        sy = surf_back_y(bvh_jacket, sx, sz) + 0.013
        loop_ctrl.append(Vector((sx, sy, sz)))
    hit_sh, _, _, _ = bvh_jacket.ray_cast(Vector((cx - 0.155, 0.025 + dy_base, 2.35)), Vector((0.0, 0.0, -1.0)), 0.50)
    sh_top_z = (hit_sh.z if hit_sh is not None else 2.095) + 0.012
    loop_ctrl.append(Vector((cx - 0.155, 0.025 + dy_base, sh_top_z)))
    strap_sm = catmull_rom(loop_ctrl + [loop_ctrl[0]], 3)
    add_tube(bm_h, strap_sm[:-1], [0.0145] * (len(strap_sm) - 1), n_sides=10, closed=True, rx_scale=1.45, ry_scale=0.36)

    med_c = Vector((cx - 0.012, surf_front_y(bvh_body, cx - 0.012, 1.845) - 0.016, 1.845))
    med_ring = [med_c + Vector((0.042 * math.cos(2*math.pi*s/20), 0.0, 0.042 * math.sin(2*math.pi*s/20))) for s in range(20)]
    add_tube(bm_hg, med_ring, [0.009] * 20, n_sides=10, closed=True)
    add_ellipsoid(bm_hc, med_c + Vector((0, -0.004, 0)), Vector((0.030, 0.010, 0.030)), u_seg=16, v_seg=10)

    h_leather = create_mesh_in_armature("Orig_Kaelen_ChestStrap", bm_h, arm, mats["gold"] if is_solar else mats["obsidian"], smooth=True)
    h_gold = create_mesh_in_armature("Orig_Kaelen_MedallionGold", bm_hg, arm, mats["gold"], smooth=True)
    h_core = create_mesh_in_armature("Orig_Kaelen_MedallionCore", bm_hc, arm, mats["glow"], smooth=True)
    for ho in (h_leather, h_gold, h_core):
        transfer_weights_kdtree(ho, [o6, o31], k=5, allowed_bones={"Body_Chest_07", "Body_Belly_06", "Body_Pelvis_05", "LArm_Clavicle_043", "RArm_Clavicle_063"})

    # --- Forearm Bracers (Gear 2 & Gear 5 Solar) OR Massive Titan World-Breaker Gauntlets (Gear 3) ---
    arm_outline_objs = []

    def slice_yz_and_r(pts_w: list[Vector], x_q: float, band: float = 0.040) -> tuple[float, float, float]:
        near = [p for p in pts_w if abs(p.x - x_q) <= band]
        if not near:
            near = sorted(pts_w, key=lambda p: abs(p.x - x_q))[:18]
        cy_s = sum(p.y for p in near) / len(near)
        cz_s = sum(p.z for p in near) / len(near)
        r_s = max(math.hypot(p.y - cy_s, p.z - cz_s) for p in near)
        return cy_s, cz_s, r_s

    if variant == "gear3":
        # Massive Armored Obsidian-Crimson & Gold Runic Titan World-Breaker Forearm/Fist Gauntlets!
        bm_tg, bm_tgold, bm_tglow = bmesh.new(), bmesh.new(), bmesh.new()
        for sgn, arm_key in ((1.0, "Object_15"), (-1.0, "Object_24")):
            ao = by_name[arm_key]
            apts = [ao.matrix_world @ v.co for v in ao.data.vertices]
            xs = sorted(p.x for p in apts)
            x_el = xs[0] if sgn > 0 else xs[-1]
            x_tip = xs[-1] if sgn > 0 else xs[0]
            span = abs(x_tip - x_el)

            # Vambrace wrapping forearm portion (10%..56% along giant arm span)
            x0 = x_el + sgn * span * 0.10
            xm = x_el + sgn * span * 0.33
            x1 = x_el + sgn * span * 0.56
            y0, z0, r0 = slice_yz_and_r(apts, x0, 0.055)
            ym, zm, rm = slice_yz_and_r(apts, xm, 0.055)
            y1, z1, r1 = slice_yz_and_r(apts, x1, 0.055)
            add_tube(
                bm_tg,
                [Vector((x0, y0, z0)), Vector((xm, ym, zm)), Vector((x1, y1, z1))],
                [r0 + 0.020, rm + 0.022, r1 + 0.022],
                n_sides=22, cap_ends=True,
            )
            for xr, yr, zr, rr in ((x0, y0, z0, r0 + 0.023), (xm, ym, zm, rm + 0.025), (x1, y1, z1, r1 + 0.025)):
                ring = [Vector((xr, yr + rr * math.cos(2*math.pi*k/22), zr + rr * math.sin(2*math.pi*k/22))) for k in range(22)]
                add_tube(bm_tgold, ring, [0.014] * 22, n_sides=10, closed=True)
            for ang_r in (math.radians(-125), math.radians(-55), math.radians(55), math.radians(125)):
                add_tube(
                    bm_tglow,
                    [
                        Vector((x0 + sgn * 0.02, y0 + (r0 + 0.024) * math.cos(ang_r), z0 + (r0 + 0.024) * math.sin(ang_r))),
                        Vector((x1 - sgn * 0.02, y1 + (r1 + 0.024) * math.cos(ang_r), z1 + (r1 + 0.024) * math.sin(ang_r))),
                    ],
                    [0.009, 0.010], n_sides=8, cap_ends=True,
                )

            # Giant Fist Dorsal Shield & 4 World-Breaker Golden Knuckle Spikes (58%..98% along span)
            f_pts_g = [p for p in apts if abs(p.x - x_el) >= span * 0.56]
            if f_pts_g:
                fmn = Vector((min(p.x for p in f_pts_g), min(p.y for p in f_pts_g), min(p.z for p in f_pts_g)))
                fmx = Vector((max(p.x for p in f_pts_g), max(p.y for p in f_pts_g), max(p.z for p in f_pts_g)))
                fc = 0.5 * (fmn + fmx)
                fw_x, fd_y, fh_z = fmx.x - fmn.x, fmx.y - fmn.y, fmx.z - fmn.z

                sh_c = Vector((fc.x - sgn * fw_x * 0.06, fmn.y + fd_y * 0.16, fc.z + fh_z * 0.24))
                add_bevel_box_bm(bm_tg, sh_c, (fw_x * 0.62, fd_y * 0.28, fh_z * 0.36), bevel=0.014)
                add_bevel_box_bm(bm_tgold, sh_c + Vector((0, -0.012, 0.012)), (fw_x * 0.48, fd_y * 0.22, fh_z * 0.26), bevel=0.010)
                add_ellipsoid(bm_tglow, sh_c + Vector((0, -fd_y * 0.15, 0.012)), Vector((fw_x * 0.15, 0.016, fh_z * 0.11)), u_seg=14, v_seg=10)

                kn_x = fmx.x - fw_x * 0.12 if sgn > 0 else fmn.x + fw_x * 0.12
                for ki in range(4):
                    fk = (ki / 3.0) * 2.0 - 1.0
                    ky = fc.y + fk * (fd_y * 0.28)
                    kz = fc.z + fh_z * 0.06
                    add_tube(bm_tgold, [Vector((kn_x - sgn * 0.025, ky, kz)), Vector((kn_x + sgn * 0.075, ky, kz + 0.010))], [0.036, 0.005], n_sides=6, cap_ends=True)

        tg_o = create_mesh_in_armature("Orig_Kaelen_TitanGauntlets", bm_tg, arm, mats["obsidian"], smooth=True)
        tgold_o = create_mesh_in_armature("Orig_Kaelen_TitanGold", bm_tgold, arm, mats["gold"], smooth=True)
        tglow_o = create_mesh_in_armature("Orig_Kaelen_TitanGlow", bm_tglow, arm, mats["glow"], smooth=True)
        srcs_g3 = [by_name["Object_15"], by_name["Object_24"]]
        for go in (tg_o, tgold_o, tglow_o):
            transfer_weights_kdtree(go, srcs_g3, k=6)
        arm_outline_objs.extend([by_name["Object_15"], by_name["Object_24"], tg_o])
    else:
        bm_cuff, bm_cgold, bm_cglow, bm_knuckle = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
        for sgn, arm_key, hand_key in ((1.0, "Object_13", "Object_17"), (-1.0, "Object_22", "Object_26")):
            ao, ho = by_name[arm_key], by_name[hand_key]
            a_pts = [ao.matrix_world @ v.co for v in ao.data.vertices]
            h_pts = [ho.matrix_world @ v.co for v in ho.data.vertices]
            dxs = sorted(abs(p.x - cx) for p in a_pts)
            dx_in, dx_out = dxs[int(len(dxs) * 0.06)], dxs[int(len(dxs) * 0.94)]

            x_el0, x_el1 = cx + sgn * (dx_in - 0.018), cx + sgn * (dx_in + 0.034)
            ey0, ez0, er0 = slice_yz_and_r(a_pts, cx + sgn * dx_in)
            ey1, ez1, er1 = slice_yz_and_r(a_pts, x_el1)
            rc0, rc1 = max(0.072, er0 + 0.014), max(0.070, er1 + 0.012)
            add_tube(bm_cuff, [Vector((x_el0, ey0, ez0)), Vector((x_el1, ey1, ez1))], [rc0, rc1], n_sides=20, cap_ends=True)
            gr = [Vector((x_el1, ey1 + rc1 * math.cos(2*math.pi*k/20), ez1 + rc1 * math.sin(2*math.pi*k/20))) for k in range(20)]
            add_tube(bm_cgold, gr, [0.0095] * 20, n_sides=10, closed=True)

            xb0 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.44)
            xbm = cx + sgn * (dx_in + (dx_out - dx_in) * 0.66)
            xb1 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.88)
            by0, bz0, br0 = slice_yz_and_r(a_pts, xb0)
            bym, bzm, brm = slice_yz_and_r(a_pts, xbm)
            by1, bz1, br1 = slice_yz_and_r(a_pts, xb1)
            rb0, rbm, rb1 = br0 + 0.013, brm + 0.013, br1 + 0.012
            add_tube(bm_cuff, [Vector((xb0, by0, bz0)), Vector((xbm, bym, bzm)), Vector((xb1, by1, bz1))], [rb0, rbm, rb1], n_sides=18, cap_ends=True)
            for xb_r, yc_r, zc_r, rr in ((xb0 + sgn * 0.006, by0, bz0, rb0 + 0.001), (xb1 - sgn * 0.006, by1, bz1, rb1 + 0.001)):
                wr = [Vector((xb_r, yc_r + rr * math.cos(2*math.pi*k/18), zc_r + rr * math.sin(2*math.pi*k/18))) for k in range(18)]
                add_tube(bm_cgold, wr, [0.0068] * 18, n_sides=8, closed=True)
            add_tube(
                bm_cglow,
                [Vector((xb0 + sgn * 0.018, by0 - rb0 * 0.74, bz0 + rb0 * 0.64)), Vector((xb1 - sgn * 0.018, by1 - rb1 * 0.74, bz1 + rb1 * 0.64))],
                [0.0056, 0.0052], n_sides=8, cap_ends=True,
            )

            hx_c = sum(p.x for p in h_pts) / len(h_pts)
            hy_min, hz_max = min(p.y for p in h_pts), max(p.z for p in h_pts)
            hy_c, hz_c = sum(p.y for p in h_pts) / len(h_pts), sum(p.z for p in h_pts) / len(h_pts)
            add_bevel_box_bm(bm_knuckle, Vector((hx_c - sgn * 0.012, 0.55 * hy_min + 0.45 * hy_c, 0.62 * hz_max + 0.38 * hz_c)), (0.044, 0.014, 0.048), bevel=0.004)

        cuff_obj = create_mesh_in_armature("Orig_Kaelen_ArmBracers", bm_cuff, arm, mats["obsidian"] if is_solar else mats["lapel_dark"], smooth=True)
        cgold_obj = create_mesh_in_armature("Orig_Kaelen_ArmGold", bm_cgold, arm, mats["gold"], smooth=True)
        cglow_obj = create_mesh_in_armature("Orig_Kaelen_ArmGlow", bm_cglow, arm, mats["glow"], smooth=True)
        knuckle_obj = create_mesh_in_armature("Orig_Kaelen_KnuckleGold", bm_knuckle, arm, mats["gold"], smooth=True)
        for ao in (cuff_obj, cgold_obj, cglow_obj):
            transfer_weights_kdtree(ao, [by_name["Object_13"], by_name["Object_22"]], k=6)
        transfer_weights_kdtree(knuckle_obj, [by_name["Object_17"], by_name["Object_26"]], k=6)
        arm_outline_objs.extend([by_name["Object_13"], by_name["Object_22"], by_name["Object_17"], by_name["Object_26"], cuff_obj])

    # --- 7-Pleat Split Battle-Coat Tails + Royal Obi Sash & Belt ---
    bm_sk_out = bmesh.new()
    uv_sk = bm_sk_out.loops.layers.uv.new("UVMap")
    bm_sk_in = bmesh.new()
    n_u, n_v = 36, 10
    a_start, a_end = math.radians(-128), math.radians(128)
    z_top_sk, z_bot_sk = 1.445, 0.915
    o_grid, i_grid = [], []
    for iv in range(n_v + 1):
        tv = iv / float(n_v)
        z = z_top_sk - (z_top_sk - z_bot_sk) * tv
        ro, ri = [], []
        for iu in range(n_u + 1):
            tu = iu / float(n_u)
            ang = a_start + (a_end - a_start) * tu
            pleat_w = math.cos((tu - 0.5) * math.pi * 14.0) * 0.016 * (tv ** 0.85)
            flare_x = 0.212 + 0.135 * (tv ** 1.12) + pleat_w
            flare_y = 0.162 + 0.115 * (tv ** 1.15) + pleat_w
            yc = pelv_y + 0.014 + 0.032 * (tv ** 1.3)
            xo, yo = cx + flare_x * math.sin(ang), yc + flare_y * math.cos(ang)
            xi, yi = cx + (flare_x - 0.010) * math.sin(ang), yc + (flare_y - 0.010) * math.cos(ang)
            ro.append(bm_sk_out.verts.new(Vector((xo, yo, z))))
            ri.append(bm_sk_in.verts.new(Vector((xi, yi, z))))
        o_grid.append(ro)
        i_grid.append(ri)
    for iv in range(n_v):
        v0_uv, v1_uv = 1.0 - iv / float(n_v), 1.0 - (iv + 1) / float(n_v)
        for iu in range(n_u):
            u0_uv, u1_uv = iu / float(n_u), (iu + 1) / float(n_u)
            f = bm_sk_out.faces.new((o_grid[iv][iu], o_grid[iv][iu + 1], o_grid[iv + 1][iu + 1], o_grid[iv + 1][iu]))
            f.loops[0][uv_sk].uv = (u0_uv, v0_uv)
            f.loops[1][uv_sk].uv = (u1_uv, v0_uv)
            f.loops[2][uv_sk].uv = (u1_uv, v1_uv)
            f.loops[3][uv_sk].uv = (u0_uv, v1_uv)
            bm_sk_in.faces.new((i_grid[iv][iu], i_grid[iv + 1][iu], i_grid[iv + 1][iu + 1], i_grid[iv][iu + 1]))

    sk_out_obj = create_mesh_in_armature("Orig_Kaelen_CoatSkirt", bm_sk_out, arm, mats["coat_tex"], smooth=True)
    sk_in_obj = create_mesh_in_armature("Orig_Kaelen_CoatSkirtInner", bm_sk_in, arm, mats["lapel_dark"], smooth=True)

    def skirt_w_fn(wp: Vector, _i: int) -> dict[str, float]:
        t_down = clamp01((1.42 - wp.z) / 0.50)
        pelv_w = 1.0 - 0.68 * t_down
        leg_w = 0.68 * t_down
        side_t = clamp01((wp.x - cx) / 0.16 * 0.5 + 0.5)
        return {"Body_Pelvis_05": pelv_w, "LLeg_Thigh_092": leg_w * side_t, "RLeg_Thigh_0108": leg_w * (1.0 - side_t)}

    for sko in (sk_out_obj, sk_in_obj):
        assign_analytic_weights(sko, skirt_w_fn)

    bm_sash, bm_belt, bm_bgold, bm_bglow = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    for z_ring, r_add in ((1.402, 0.005), (1.448, 0.009), (1.494, 0.006)):
        ring = [Vector((cx + (0.214 + r_add) * math.cos(2*math.pi*k/32), pelv_y + 0.012 + (0.162 + r_add) * math.sin(2*math.pi*k/32), z_ring)) for k in range(32)]
        add_tube(bm_sash, ring, [0.026] * 32, n_sides=10, closed=True, rx_scale=0.65, ry_scale=1.15)
    belt_ring = [Vector((cx + 0.226 * math.cos(2*math.pi*k/32), pelv_y + 0.012 + 0.172 * math.sin(2*math.pi*k/32), 1.445)) for k in range(32)]
    add_tube(bm_belt, belt_ring, [0.019] * 32, n_sides=10, closed=True, rx_scale=0.58, ry_scale=1.15)
    for dz_g in (-0.022, 0.022):
        add_tube(bm_bgold, [p + Vector((0, 0, dz_g)) for p in belt_ring], [0.0055] * 32, n_sides=8, closed=True)
    bk_c = Vector((cx, pelv_y - 0.168, 1.445))
    add_bevel_box_bm(bm_bgold, bk_c, (0.092, 0.024, 0.066), bevel=0.006)
    add_bevel_box_bm(bm_belt, bk_c + Vector((0, -0.004, 0)), (0.068, 0.022, 0.044), bevel=0.004)
    add_ellipsoid(bm_bglow, bk_c + Vector((0, -0.012, 0)), Vector((0.020, 0.008, 0.020)), u_seg=12, v_seg=8)

    sash_obj = create_mesh_in_armature("Orig_Kaelen_ObiSash", bm_sash, arm, mats["lapel_dark"], smooth=True)
    belt_obj = create_mesh_in_armature("Orig_Kaelen_BeltLeather", bm_belt, arm, mats["obsidian"], smooth=True)
    bgold_obj = create_mesh_in_armature("Orig_Kaelen_BeltGold", bm_bgold, arm, mats["gold"], smooth=True)
    bglow_obj = create_mesh_in_armature("Orig_Kaelen_BeltGlow", bm_bglow, arm, mats["glow"], smooth=True)
    for bo in (sash_obj, belt_obj, bgold_obj, bglow_obj):
        assign_analytic_weights(bo, lambda _wp, _i: {"Body_Pelvis_05": 0.72, "Body_Belly_06": 0.28})

    # --- Knee-High Vanguard Armored Battle Boots (Z = 0.000, dy_base invariant!) ---
    boots = []
    for sgn, calf_bn, heel_bn, toe_bn, lbl in (
        (1.0, "LLeg_Calf_094", "LFoot_Heel_095", "LFoot_Toe_096", "L"),
        (-1.0, "RLeg_Calf_0109", "RFoot_Heel_0110", "RFoot_Toe_0111", "R"),
    ):
        cx_leg = (arm.matrix_world @ arm.data.bones[calf_bn].head_local).x
        bm_boot, bm_plate, bm_gold_b = bmesh.new(), bmesh.new(), bmesh.new()
        n_seg = 24
        shaft_levels = [
            (0.075, cx_leg, 0.045 + dy_base, 0.068, 0.082),
            (0.145, cx_leg, 0.056 + dy_base, 0.064, 0.072),
            (0.245, cx_leg, 0.062 + dy_base, 0.070, 0.076),
            (0.385, cx_leg, 0.066 + dy_base, 0.082, 0.086),
            (0.515, cx_leg, 0.066 + dy_base, 0.088, 0.092),
            (0.560, cx_leg, 0.065 + dy_base, 0.094, 0.098),
        ]
        rings = []
        for z, xc, yc, rx_b, ry_b in shaft_levels:
            rings.append([bm_boot.verts.new(Vector((xc + rx_b * math.cos(2*math.pi*s/n_seg), yc + ry_b * math.sin(2*math.pi*s/n_seg), z))) for s in range(n_seg)])
        for r0, r1 in zip(rings, rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_boot.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        c_top = bm_boot.verts.new(Vector((cx_leg, 0.065 + dy_base, 0.562)))
        for s in range(n_seg):
            bm_boot.faces.new((rings[-1][s], rings[-1][(s + 1) % n_seg], c_top))

        foot_levels = [
            (0.000, cx_leg, -0.032 + dy_base, 0.068, 0.168),
            (0.024, cx_leg, -0.032 + dy_base, 0.071, 0.172),
            (0.055, cx_leg, -0.028 + dy_base, 0.066, 0.162),
            (0.095, cx_leg, -0.005 + dy_base, 0.060, 0.125),
            (0.122, cx_leg,  0.032 + dy_base, 0.052, 0.082),
        ]
        f_rings = []
        for z, xc, yc, rx_f, ry_f in foot_levels:
            ring = []
            for s in range(n_seg):
                ang = 2.0 * math.pi * s / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                tx = 0.82 if sa < -0.3 else 1.0
                ring.append(bm_boot.verts.new(Vector((xc + rx_f * ca * tx, yc + ry_f * sa, z))))
            f_rings.append(ring)
        for r0, r1 in zip(f_rings, f_rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_boot.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        c_bot = bm_boot.verts.new(Vector((cx_leg, -0.032 + dy_base, 0.000)))
        c_ftop = bm_boot.verts.new(Vector((cx_leg, 0.032 + dy_base, 0.124)))
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm_boot.faces.new((f_rings[0][sn], f_rings[0][s], c_bot))
            bm_boot.faces.new((f_rings[-1][s], f_rings[-1][sn], c_ftop))

        shin_spine = [
            Vector((cx_leg, -0.015 + dy_base, 0.18)),
            Vector((cx_leg, -0.022 + dy_base, 0.34)),
            Vector((cx_leg, -0.032 + dy_base, 0.54)),
        ]
        add_tube(bm_plate, catmull_rom(shin_spine, 3), [0.036] * 7, n_sides=10, cap_ends=True, rx_scale=1.45, ry_scale=0.38)
        add_ellipsoid(bm_plate, Vector((cx_leg, -0.125 + dy_base, 0.046)), Vector((0.056, 0.066, 0.038)), u_seg=16, v_seg=10)

        for z_g, rx_g, ry_g, yc_g in (
            (0.558, 0.095, 0.099, 0.065 + dy_base),
            (0.365, 0.084, 0.088, 0.066 + dy_base),
            (0.165, 0.067, 0.075, 0.056 + dy_base),
        ):
            gr = [Vector((cx_leg + rx_g * math.cos(2*math.pi*s/20), yc_g + ry_g * math.sin(2*math.pi*s/20), z_g)) for s in range(20)]
            add_tube(bm_gold_b, gr, [0.0075] * 20, n_sides=8, closed=True)
            add_bevel_box_bm(bm_gold_b, Vector((cx_leg + sgn * rx_g, yc_g, z_g)), (0.012, 0.024, 0.022), bevel=0.003)

        boot_m = create_mesh_in_armature(f"Orig_Kaelen_Boot_{lbl}", bm_boot, arm, mats["boot_main"], smooth=True)
        boot_p = create_mesh_in_armature(f"Orig_Kaelen_BootPlate_{lbl}", bm_plate, arm, mats["boot_plate"], smooth=True)
        boot_g = create_mesh_in_armature(f"Orig_Kaelen_BootGold_{lbl}", bm_gold_b, arm, mats["gold"], smooth=True)

        def boot_w_fn(wp: Vector, _i: int, cb=calf_bn, hb=heel_bn, tb=toe_bn, dyb=dy_base) -> dict[str, float]:
            f_calf = clamp01((wp.z - 0.16) / 0.10)
            f_toe = clamp01(((-0.095 + dyb) - wp.y) / 0.10) * clamp01((0.12 - wp.z) / 0.09) * 0.65
            f_heel = max(0.0, 1.0 - f_calf - f_toe)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        for bo in (boot_m, boot_p, boot_g):
            assign_analytic_weights(bo, boot_w_fn)
        boots.append(boot_m)

    # --- Form-Specific Back Halos / Plasma Rings / Solar Hagoromo Ribbon ---
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local
    back_y = chest_p.y + 0.34

    if variant == "gear2":
        # 1. Wrist & Ankle Glowing Crimson Plasma Jet Rings
        for lbl, bname, r_ring, tilt_x in (
            ("WristL", "LHand_Palm_060", 0.125, True),
            ("WristR", "RHand_Palm_080", 0.125, True),
            ("AnkleL", "LLeg_Calf_094",  0.138, False),
            ("AnkleR", "RLeg_Calf_0109", 0.138, False),
        ):
            bp = arm.matrix_world @ arm.data.bones[bname].head_local
            bm_pr, bm_pc = bmesh.new(), bmesh.new()
            if tilt_x:
                pts = [Vector((bp.x, bp.y + r_ring * math.cos(2*math.pi*k/24), bp.z + r_ring * math.sin(2*math.pi*k/24))) for k in range(24)]
            else:
                pts = [Vector((bp.x + r_ring * math.cos(2*math.pi*k/24), bp.y + r_ring * math.sin(2*math.pi*k/24), 0.24)) for k in range(24)]
            add_tube(bm_pr, pts, [0.013] * 24, n_sides=10, closed=True)
            for k in range(0, 24, 6):
                add_ellipsoid(bm_pc, pts[k], Vector((0.022, 0.022, 0.022)), u_seg=10, v_seg=8)
            po1 = create_mesh_in_armature(f"Orig_Kaelen_PlasmaRing_{lbl}", bm_pr, arm, mats["glow"], smooth=True)
            po2 = create_mesh_in_armature(f"Orig_Kaelen_PlasmaNodes_{lbl}", bm_pc, arm, mats["glow2"], smooth=True)
            assign_single_bone_weight(po1, bname)
            assign_single_bone_weight(po2, bname)

        # 2. Pulse Tier 2 Crimson Falcon Winged Plasma Back Halo!
        bm_fh, bm_fw = bmesh.new(), bmesh.new()
        uv_fw = bm_fw.loops.layers.uv.new("UVMap")
        hz_f, hr_f = chest_p.z + 0.22, 0.48
        ring_pts = [Vector((cx + hr_f * math.cos(2*math.pi*k/32), back_y, hz_f + hr_f * math.sin(2*math.pi*k/32))) for k in range(32)]
        add_tube(bm_fh, ring_pts, [0.018] * 32, n_sides=12, closed=True)
        for s in (-1, 1):
            for wi, (dz_w, len_w, lift_w) in enumerate(((0.16, 0.44, 0.28), (0.0, 0.52, 0.14), (-0.14, 0.38, -0.02))):
                p0 = Vector((cx + s * (hr_f * 0.86), back_y, hz_f + dz_w))
                pm = Vector((cx + s * (hr_f * 0.86 + len_w * 0.55), back_y + 0.04, hz_f + dz_w + lift_w * 0.65))
                p1 = Vector((cx + s * (hr_f * 0.86 + len_w), back_y + 0.08, hz_f + dz_w + lift_w))
                sp = catmull_rom([p0, pm, p1], 4)
                ns = len(sp)
                add_lofted_ribbon(
                    bm_fw, uv_fw, sp,
                    [0.052 * (1.0 - 0.85 * (i / (ns - 1))) for i in range(ns)],
                    [0.018 * (1.0 - 0.85 * (i / (ns - 1))) for i in range(ns)],
                    Vector((0, -1, 0.2)), n_sides=8, crescent=0.25, cap_tip=True,
                )
        fho = create_mesh_in_armature("Orig_Kaelen_FalconHalo", bm_fh, arm, mats["glow"], smooth=True)
        fwo = create_mesh_in_armature("Orig_Kaelen_FalconWings", bm_fw, arm, mats["glow2"], smooth=True)
        assign_single_bone_weight(fho, "Body_Chest_07")
        assign_single_bone_weight(fwo, "Body_Chest_07")

    elif variant == "gear3":
        # Golden Sovereign Astral Back Crest behind shoulders!
        bm_sc, bm_sg = bmesh.new(), bmesh.new()
        hz_c, hr_c = chest_p.z + 0.24, 0.50
        r_outer = [Vector((cx + hr_c * math.cos(2*math.pi*k/32), back_y, hz_c + hr_c * math.sin(2*math.pi*k/32))) for k in range(32)]
        r_inner = [Vector((cx + hr_c * 0.68 * math.cos(2*math.pi*k/28), back_y, hz_c + hr_c * 0.68 * math.sin(2*math.pi*k/28))) for k in range(28)]
        add_tube(bm_sc, r_outer, [0.018] * 32, n_sides=10, closed=True)
        add_tube(bm_sc, r_inner, [0.012] * 28, n_sides=10, closed=True)
        for k in range(8):
            ang = math.radians(k * 45.0 + 22.5)
            p_in = Vector((cx + hr_c * 0.66 * math.cos(ang), back_y, hz_c + hr_c * 0.66 * math.sin(ang)))
            p_out = Vector((cx + hr_c * 1.28 * math.cos(ang), back_y + 0.02, hz_c + hr_c * 1.28 * math.sin(ang)))
            add_tube(bm_sc, [p_in, p_out], [0.032, 0.004], n_sides=6, cap_ends=True)
            add_ellipsoid(bm_sg, Vector((cx + hr_c * math.cos(ang), back_y - 0.01, hz_c + hr_c * math.sin(ang))), Vector((0.026, 0.016, 0.026)), u_seg=12, v_seg=8)
        sco = create_mesh_in_armature("Orig_Kaelen_SovereignCrestGold", bm_sc, arm, mats["gold"], smooth=True)
        sgo = create_mesh_in_armature("Orig_Kaelen_SovereignCrestGems", bm_sg, arm, mats["glow"], smooth=True)
        assign_single_bone_weight(sco, "Body_Chest_07")
        assign_single_bone_weight(sgo, "Body_Chest_07")

    elif variant == "gear5_solar":
        # Golden-White Solar Hagoromo Celestial Plasma Ribbon arching majestically over shoulders!
        bm_hag, bm_orbs = bmesh.new(), bmesh.new()
        hz_s = chest_p.z + 0.16
        rib_ctrl = [
            Vector((cx - 0.54, chest_p.y + 0.08, chest_p.z - 0.22)),
            Vector((cx - 0.45, chest_p.y - 0.04, chest_p.z + 0.02)),
            Vector((cx - 0.56, back_y - 0.04,    hz_s + 0.22)),
            Vector((cx - 0.32, back_y + 0.04,    hz_s + 0.50)),
            Vector((cx,        back_y + 0.06,    hz_s + 0.60)),
            Vector((cx + 0.32, back_y + 0.04,    hz_s + 0.50)),
            Vector((cx + 0.56, back_y - 0.04,    hz_s + 0.22)),
            Vector((cx + 0.45, chest_p.y - 0.04, chest_p.z + 0.02)),
            Vector((cx + 0.54, chest_p.y + 0.08, chest_p.z - 0.22)),
        ]
        sm_hag = catmull_rom(rib_ctrl, 6)
        ns = len(sm_hag)
        rads = [0.020 + 0.036 * math.sin(math.pi * i / (ns - 1)) for i in range(ns)]
        add_tube(bm_hag, sm_hag, rads, n_sides=14, cap_ends=True, rx_scale=1.55, ry_scale=0.52)
        for frac_o in (0.18, 0.34, 0.50, 0.66, 0.82):
            op = sm_hag[int(frac_o * (ns - 1))]
            add_ellipsoid(bm_orbs, op + Vector((0, -0.02, 0.05)), Vector((0.032, 0.024, 0.032)), u_seg=14, v_seg=10)
        hago = create_mesh_in_armature("Orig_Kaelen_SolarHagoromo", bm_hag, arm, mats["glow"], smooth=True)
        orbo = create_mesh_in_armature("Orig_Kaelen_SolarOrbs", bm_orbs, arm, mats["gold"], smooth=True)
        assign_single_bone_weight(hago, "Body_Chest_07")
        assign_single_bone_weight(orbo, "Body_Chest_07")
        arm_outline_objs.append(hago)

    # --- Crisp `#141020` Inverted-Hull Manga Ink Outlines ---
    outline_specs = [
        (by_name["Object_6"],  0.0028, lambda w, _v: w.z < 2.115),
        (by_name["Object_31"], 0.0032, None),
        (hair_obj,             0.0028, None),
        (goggle_obj,           0.0024, None),
        (col_out,              0.0028, None),
        (sk_out_obj,           0.0032, None),
        (belt_obj,             0.0026, None),
        (boots[0],             0.0030, None),
        (boots[1],             0.0030, None),
        (face_obj,             0.0018, lambda w, _v: (w.z < hm["eye_z"] - 0.026 and not (abs(w.x - hm["cx"]) < 0.040 and w.y < hm["min"].y + 0.048)) or w.y > hm["min"].y + 0.085),
    ]
    for eo in arm_outline_objs:
        outline_specs.append((eo, 0.0026, None))
    for src_o, th_m, vf in outline_specs:
        add_inverted_hull_outline(src_o, th_m, mats["outline"], arm, vert_filter=vf)

    sz = export_rigged_glb(arm, out_glb)
    print(f"[Post-TS Kaelen:{variant}] Exported {out_glb} ({sz // 1024} KB, bones={len(arm.data.bones)}, actions={len(bpy.data.actions)})")


# =============================================================================
# 5. Gear 4 Boundman — Astral Storm-Titan Kaelen (Form 6)
# =============================================================================

def paint_boundman_storm_titan_texture(src_png: str, out_png: str) -> str:
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

# Sample clean cheek skin & clean torso skin before patching scars!
arr0 = np.asarray(im, dtype=np.float32)
cheek_box = arr0[int(W*0.64):int(W*0.72), int(W*0.09):int(W*0.16), :3]
cheek_rgb = tuple(int(round(c)) for c in cheek_box.mean(axis=(0, 1)))
chest_box = arr0[int(W*0.64):int(W*0.72), int(W*0.51):int(W*0.56), :3]
chest_rgb = tuple(int(round(c)) for c in chest_box.mean(axis=(0, 1)))
chest_shad = tuple(max(0, int(c * 0.78)) for c in chest_rgb)

# 1. Erase stitched under-eye face scar (u=0.250..0.325, PIL_y=0.635..0.678)
m_fscar = Image.new("L", (W, W), 0)
ImageDraw.Draw(m_fscar).ellipse([(int(W*0.248), int(W*0.632)), (int(W*0.326), int(W*0.680))], fill=255)
im.paste(Image.new("RGBA", (W, W), cheek_rgb + (255,)), (0, 0), m_fscar.filter(ImageFilter.GaussianBlur(10)))

# 2. Erase chest X-scar (u=0.535..0.635, PIL_y=0.735..0.868)
m_cscar = Image.new("L", (W, W), 0)
ImageDraw.Draw(m_cscar).ellipse([(int(W*0.532), int(W*0.732)), (int(W*0.636), int(W*0.868))], fill=255)
im.paste(Image.new("RGBA", (W, W), chest_rgb + (255,)), (0, 0), m_cscar.filter(ImageFilter.GaussianBlur(14)))

# Redraw muscular sternum line + Golden-Crimson Astral Storm-Titan Seal on chest!
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
scx, scy = int(W * 0.584), int(W * 0.800)
od.line([(int(W*0.520), scy), (int(W*0.655), scy)], fill=chest_shad + (165,), width=7)
# 4-point Astral Storm-Titan Crest rotated for Boundman's sideways torso UV!
star_r1, star_r2 = int(W * 0.036), int(W * 0.012)
s_pts = [
    (scx, scy - star_r1), (scx + star_r2, scy - star_r2),
    (scx + star_r1, scy), (scx + star_r2, scy + star_r2),
    (scx, scy + star_r1), (scx - star_r2, scy + star_r2),
    (scx - star_r1, scy), (scx - star_r2, scy - star_r2),
]
od.polygon(s_pts, fill=(220, 38, 38, 225), outline=(245, 158, 11, 245))
od.ellipse([(scx - 14, scy - 14), (scx + 14, scy + 14)], fill=(253, 224, 71, 245))

# Add Kaelen's Crimson-Gold Astral Star on right cheek (u=0.125, PIL_y=0.660)
fcx, fcy = int(W * 0.125), int(W * 0.660)
f_pts = [(fcx, fcy-18), (fcx+6, fcy-5), (fcx+20, fcy), (fcx+6, fcy+5), (fcx, fcy+18), (fcx-6, fcy+5), (fcx-20, fcy), (fcx-6, fcy-5)]
od.polygon(f_pts, fill=(220, 38, 38, 235))
od.polygon([(fcx, fcy-8), (fcx+8, fcy), (fcx, fcy+8), (fcx-8, fcy)], fill=(250, 204, 21, 245))
im = Image.alpha_composite(im, ov.filter(ImageFilter.GaussianBlur(1.0)))

# 3. Pixel-locked Blazing Molten-Gold Astral Titan Eyes (preserves exact native iris centroids & eyelashes!)
arr_e = np.asarray(im, dtype=np.float32) / 255.0
ed = ImageDraw.Draw(im)
for x0, y0, x1, y1 in ((0.045, 0.905, 0.148, 0.995), (0.148, 0.870, 0.255, 0.960)):
    ix0, iy0, ix1, iy1 = int(W*x0), int(W*y0), int(W*x1), int(W*y1)
    sub = arr_e[iy0:iy1, ix0:ix1, :3]
    is_ir = (sub[..., 0] > sub[..., 2] + 0.10) & (sub[..., 0] > 0.22) & (sub[..., 0] < 0.72) & (sub[..., 1] < 0.45)
    ys_i, xs_i = np.where(is_ir)
    if len(xs_i) > 10:
        ecx = ix0 + int(round(float(np.median(xs_i))))
        ecy = iy0 + int(round(float(np.median(ys_i))))
        er = int(W * 0.0145)
        ed.ellipse([(ecx - er, ecy - er), (ecx + er, ecy + er)], fill=(36, 16, 8, 255))
        ed.ellipse([(ecx - int(er*0.82), ecy - int(er*0.82)), (ecx + int(er*0.82), ecy + int(er*0.82))], fill=(234, 138, 10, 255))
        ed.ellipse([(ecx - int(er*0.58), ecy - int(er*0.58)), (ecx + int(er*0.58), ecy + int(er*0.58))], fill=(253, 224, 71, 255))
        ed.ellipse([(ecx - int(er*0.28), ecy - int(er*0.28)), (ecx + int(er*0.28), ecy + int(er*0.28))], fill=(16, 10, 12, 255))
        ed.ellipse([(ecx - int(er*0.48), ecy - int(er*0.48)), (ecx - int(er*0.14), ecy - int(er*0.14))], fill=(255, 255, 255, 255))

# 4. Pixel-level Astral Storm-Titan Palette Remap (Haki, Shorts, Sunflower Cloth, Smoke Ribbon & Hair!)
arr = np.asarray(im, dtype=np.float32) / 255.0
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
rgb = arr[..., :3].copy()
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

# A) Haki Armor & Torso Flame Markings -> Obsidian-Armor + Blazing Crimson Edges + Molten-Gold Specular Runes!
# Strictly exclude natural warm peach/tan chest & neck skin so bare skin stays 100% natural!
is_skin_boun = (rgb[..., 0] > 0.58) & (rgb[..., 1] > 0.42) & (rgb[..., 2] > 0.24) & (rgb[..., 0] < rgb[..., 1] * 1.58)
m_haki_box = (
    (
        ((xx >= 0.495) & (yy <= 0.600))
        | ((xx >= 0.600) & (xx <= 0.785) & (yy >= 0.570) & (yy <= 1.000))
        | ((xx >= 0.495) & (xx <= 0.720) & (yy >= 0.590) & (rgb[..., 0] > rgb[..., 1] * 1.45) & (rgb[..., 1] < 0.35))
    )
    & (~is_skin_boun)
)
# Bright pink/white specular dots inside Haki -> Molten Gold (#FACC15 / #FEF08A)!
m_haki_spec = m_haki_box & (lum > 0.42)
# Red Haki flame rims -> Blazing Crimson-Gold (#EF4444 -> #F59E0B)!
m_haki_rim = m_haki_box & (~m_haki_spec) & (rgb[..., 0] > 0.28) & (rgb[..., 0] > rgb[..., 2] * 1.35)
# Dark Haki core -> Rich Obsidian-Iron (#14111E)!
m_haki_core = m_haki_box & (~m_haki_spec) & (~m_haki_rim) & (lum > 0.02)

rgb[m_haki_core] = np.clip(rgb[m_haki_core] * np.array([0.55, 0.55, 0.85], dtype=np.float32) + np.array([0.04, 0.03, 0.07], dtype=np.float32), 0.0, 1.0)
rim_t = np.clip((rgb[m_haki_rim, 0] - 0.25) / 0.55, 0.0, 1.0)[:, None]
rgb[m_haki_rim] = (1.0 - rim_t) * np.array([0.72, 0.08, 0.10]) + rim_t * np.array([0.96, 0.45, 0.08])
sp_t = np.clip((lum[m_haki_spec] - 0.42) / 0.50, 0.0, 1.0)[:, None]
rgb[m_haki_spec] = (1.0 - sp_t) * np.array([0.96, 0.62, 0.06]) + sp_t * np.array([1.00, 0.95, 0.62])

# B) Shorts & Dressrosa Sunflower Cloth (u=0.775..1.00, PIL_y=0.500..0.960) -> Obsidian-Navy & Imperial-Gold Hakama!
m_shorts_blue = (xx >= 0.772) & (yy >= 0.498) & (yy <= 0.705)
sh_s = np.clip(lum[m_shorts_blue] / 0.45, 0.45, 1.25)[:, None]
rgb[m_shorts_blue] = np.clip(np.array([0.11, 0.14, 0.24]) * sh_s, 0.0, 1.0)

m_suncloth = (xx >= 0.780) & (yy >= 0.790) & (yy <= 0.960) & (lum > 0.03)
# Erase yellow sunflower dots uniformly into sleek Crimson-Obsidian armored waistplates!
sc_s = np.clip(np.minimum(lum[m_suncloth], 0.35) / 0.22, 0.55, 1.25)[:, None]
rgb[m_suncloth] = np.clip(np.array([0.58, 0.09, 0.12]) * sc_s, 0.0, 1.0)

# C) Smoke Ribbon (u=0.00..0.50, PIL_y=0.405..0.502) -> Glowing Golden-Amber & Crimson Storm Plasma!
m_smoke = (xx <= 0.500) & (yy >= 0.405) & (yy <= 0.502) & (lum > 0.30)
sm_t = np.clip((lum[m_smoke] - 0.55) / 0.42, 0.0, 1.0)[:, None]
rgb[m_smoke] = (1.0 - sm_t) * np.array([0.92, 0.28, 0.12]) + sm_t * np.array([1.00, 0.88, 0.36])

# D) Original Hair (u=0.00..0.48, PIL_y=0.03..0.405) -> Dark Obsidian w/ Crimson-Gold Highlight Sheen!
m_hair = (xx <= 0.475) & (yy >= 0.030) & (yy <= 0.405) & (lum > 0.03) & (~((xx <= 0.30) & (yy <= 0.21)))
h_t = np.clip((lum[m_hair] - 0.06) / 0.22, 0.0, 1.0)[:, None]
rgb[m_hair] = (1.0 - h_t) * np.array([0.07, 0.06, 0.11]) + h_t * np.array([0.78, 0.16, 0.14])

arr[..., :3] = rgb
Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({out_png!r})
""")
    return out_png


def build_boundman_kaelen_form(out_glb: str) -> None:
    assert_safe_out(out_glb)
    v_dir = os.path.join(WORK_DIR, "boundman")
    os.makedirs(v_dir, exist_ok=True)

    src_glb = resolve_source_glb("luffy_gear4_boundman.glb")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # Delete Icosphere & Object_13 (`hat_pl_luffy_boun01_0` Straw Hat + cord!)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.parent != arm or o.name == "Object_13" or "hat_pl" in o.data.name.lower()):
            bpy.data.objects.remove(o, do_unlink=True)

    src_img = next(i for i in bpy.data.images if i.size[0] > 4)
    src_png = os.path.join(v_dir, "src_boun.png")
    src_img.filepath_raw = src_png
    src_img.file_format = "PNG"
    src_img.save()

    dst_png = paint_boundman_storm_titan_texture(src_png, os.path.join(v_dir, "orig_boun_tex.png"))
    hair_png = paint_hair_gradient_texture(os.path.join(v_dir, "orig_boun_hair.png"), "#140D18", "#F59E0B", halo_hex="#DC2626")

    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    mats = {
        "base": make_tex_mat("Orig_KaelenTitan_Base", dst_png, "orig_kaelen_titan_tex", roughness=0.78, specular=0.14),
        "hair": make_emissive_tex_mat("Orig_KaelenTitan_Hair", hair_png, "orig_kaelen_titan_hair", roughness=0.82, specular=0.10, emission_hex="#DC2626", emission_strength=0.22),
        "gold": make_solid_mat("Orig_KaelenTitan_Gold", "#F59E0B", roughness=0.28, metallic=0.82, specular=0.55),
        "crimson": make_solid_mat("Orig_KaelenTitan_Crimson", "#DC2626", roughness=0.65, specular=0.20),
        "obsidian": make_solid_mat("Orig_KaelenTitan_Obsidian", "#13111E", roughness=0.55, metallic=0.25, specular=0.28),
        "glow": make_solid_mat("Orig_KaelenTitan_Glow", "#FACC15", roughness=0.18, specular=0.45, emission_hex="#F59E0B", emission_strength=2.6),
        "outline": make_solid_mat("Orig_KaelenTitan_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True),
    }

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    for o in by_name.values():
        o.data.materials.clear()
        o.data.materials.append(mats["base"])
        set_smooth(o)

    # Measure full character height & head dimensions (`Object_9` face + `Object_12` hair)
    all_pts = [o.matrix_world @ v.co for o in by_name.values() for v in o.data.vertices]
    H = max(p.z for p in all_pts) - min(p.z for p in all_pts)  # ~0.637m

    o9 = by_name["Object_9"]
    f_pts = [o9.matrix_world @ v.co for v in o9.data.vertices]
    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
    fcx = 0.5 * (f_mn.x + f_mx.x)
    fw = f_mx.x - f_mn.x
    fd = f_mx.y - f_mn.y
    fh = f_mx.z - f_mn.z

    # 1. Wild Upward-Flaring Crimson-Gold Spiky Tempest Hair Crown (`Head_Face_016`)
    bm_th = bmesh.new()
    uv_th = bm_th.loops.layers.uv.new("UVMap")
    top_z = f_mx.z + fh * 0.12
    cy_h = f_mn.y + fd * 0.85
    for i in range(15):
        frac = (i / 14.0) * 2.0 - 1.0
        ang = frac * math.radians(96)
        sx0 = fcx + math.sin(ang) * (fw * 0.48)
        sy0 = cy_h + abs(frac) * fd * 0.25
        lift = fh * (1.35 - 0.25 * abs(frac) + (0.22 if i % 2 == 0 else -0.05))
        flare = math.sin(ang) * fw * 1.18
        back = fd * (0.75 + 0.35 * (1.0 - abs(frac)))
        sp = catmull_rom([
            Vector((sx0, sy0, top_z - fh * 0.15)),
            Vector((sx0 + flare * 0.55, sy0 + back * 0.45, top_z + lift * 0.58)),
            Vector((sx0 + flare, sy0 + back, top_z + lift)),
        ], 4)
        ns = len(sp)
        add_lofted_ribbon(
            bm_th, uv_th, sp,
            [fw * 0.24 * (1.0 - 0.88 * (k / (ns - 1)) ** 1.4) for k in range(ns)],
            [fw * 0.14 * (1.0 - 0.88 * (k / (ns - 1)) ** 1.6) for k in range(ns)],
            Vector((math.sin(ang) * 0.7, 0.4, 0.55)), n_sides=8, crescent=0.32, cap_tip=True,
        )
    th_obj = create_mesh_in_armature("Orig_KaelenTitan_TempestHair", bm_th, arm, mats["hair"], smooth=True)
    assign_single_bone_weight(th_obj, "Head_Face_016")

    # 2. Golden Aero-Goggles perched on Boundman's upper forehead (`Head_Face_016`)
    bm_gf, bm_gg, bm_gl = bmesh.new(), bmesh.new(), bmesh.new()
    gz = f_mn.z + fh * 0.86
    g_rx, g_ry = fw * 0.58, fd * 0.76
    g_cy = f_mn.y + fd * 0.72
    strap = [Vector((fcx + g_rx * math.sin(a), g_cy - g_ry * math.cos(a), gz)) for a in (math.radians(d) for d in range(0, 360, 15))]
    add_tube(bm_gf, strap, [fw * 0.045] * len(strap), n_sides=8, closed=True, rx_scale=0.6, ry_scale=1.3)
    for s in (-1, 1):
        ang = s * math.radians(21)
        lc = Vector((fcx + (g_rx + fw * 0.04) * math.sin(ang), g_cy - (g_ry + fw * 0.04) * math.cos(ang), gz + fh * 0.03))
        rr = [lc + Vector((fw * 0.19 * math.cos(2*math.pi*k/18), 0.0, fh * 0.17 * math.sin(2*math.pi*k/18))) for k in range(18)]
        add_tube(bm_gg, rr, [fw * 0.032] * 18, n_sides=8, closed=True)
        add_ellipsoid(bm_gl, lc + Vector((0, -fw * 0.02, 0)), Vector((fw * 0.16, fw * 0.045, fh * 0.14)), u_seg=14, v_seg=10)
    add_tube(bm_gg, [Vector((fcx - fw * 0.07, g_cy - g_ry - fw * 0.04, gz + fh * 0.03)), Vector((fcx + fw * 0.07, g_cy - g_ry - fw * 0.04, gz + fh * 0.03))], [fw * 0.026, fw * 0.026], n_sides=8)

    gf_o = create_mesh_in_armature("Orig_KaelenTitan_GoggleStrap", bm_gf, arm, mats["obsidian"], smooth=True)
    gg_o = create_mesh_in_armature("Orig_KaelenTitan_GoggleGold", bm_gg, arm, mats["gold"], smooth=True)
    gl_o = create_mesh_in_armature("Orig_KaelenTitan_GoggleLens", bm_gl, arm, mats["glow"], smooth=True)
    for go in (gf_o, gg_o, gl_o):
        assign_single_bone_weight(go, "Head_Face_016")

    # 3. 3D Floating Golden Thunder-Drum Ring Halo behind shoulders (`Body_Chest_011`)!
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_011"].head_local
    bm_hr, bm_hd, bm_hl = bmesh.new(), bmesh.new(), bmesh.new()
    hy = max(p.y for p in all_pts) + H * 0.045
    hz_r = chest_p.z + H * 0.13
    hr = H * 0.30
    ring_pts = [Vector((fcx + hr * math.cos(2*math.pi*k/32), hy, hz_r + hr * math.sin(2*math.pi*k/32))) for k in range(32)]
    add_tube(bm_hr, ring_pts, [H * 0.011] * 32, n_sides=10, closed=True)
    for k in range(8):
        ang = math.radians(k * 45.0 + 22.5)
        dp = Vector((fcx + hr * math.cos(ang), hy, hz_r + hr * math.sin(ang)))
        # Sculpted Raijin Thunder Drum (obsidian drum cylinder + gold ring + glowing golden tomoe core + outer lightning spike!)
        add_tube(bm_hd, [dp - Vector((0, H * 0.018, 0)), dp + Vector((0, H * 0.018, 0))], [H * 0.036, H * 0.036], n_sides=14, cap_ends=True)
        dr_ring = [dp + Vector((H * 0.037 * math.cos(2*math.pi*s/16), -H * 0.016, H * 0.037 * math.sin(2*math.pi*s/16))) for s in range(16)]
        add_tube(bm_hr, dr_ring, [H * 0.0045] * 16, n_sides=8, closed=True)
        add_ellipsoid(bm_hl, dp + Vector((0, -H * 0.019, 0)), Vector((H * 0.020, H * 0.006, H * 0.020)), u_seg=12, v_seg=8)
        sp_out = dp + Vector((math.cos(ang) * H * 0.085, 0.0, math.sin(ang) * H * 0.085))
        add_tube(bm_hr, [dp + Vector((math.cos(ang) * H * 0.036, 0, math.sin(ang) * H * 0.036)), sp_out], [H * 0.012, H * 0.002], n_sides=6, cap_ends=True)

    hro = create_mesh_in_armature("Orig_KaelenTitan_ThunderHaloGold", bm_hr, arm, mats["gold"], smooth=True)
    hdo = create_mesh_in_armature("Orig_KaelenTitan_ThunderDrums", bm_hd, arm, mats["crimson"], smooth=True)
    hlo = create_mesh_in_armature("Orig_KaelenTitan_ThunderGlow", bm_hl, arm, mats["glow"], smooth=True)
    for ho in (hro, hdo, hlo):
        assign_single_bone_weight(ho, "Body_Chest_011")

    # 4. Scale-Calibrated `#141020` Outlines (`H * 0.00135`)
    th_base = H * 0.00135
    for nm_o, o in list(by_name.items()):
        if nm_o == "Object_9":
            add_inverted_hull_outline(o, th_base * 0.65, mats["outline"], arm, vert_filter=lambda w, _v: w.z < f_mn.z + fh * 0.35 or w.y > f_mn.y + fd * 0.55)
        else:
            add_inverted_hull_outline(o, th_base, mats["outline"], arm)
    for extra_o in (th_obj, gg_o, hdo):
        add_inverted_hull_outline(extra_o, th_base * 0.9, mats["outline"], arm)

    sz = export_rigged_glb(arm, out_glb)
    print(f"[Boundman Storm-Titan Kaelen] Exported {out_glb} ({sz // 1024} KB, bones={len(arm.data.bones)}, actions={len(bpy.data.actions)})")


# =============================================================================
# 6. Gear 4 Snakeman — Crimson-Viper Plasma Kaelen (Form 7)
# =============================================================================

def paint_snakeman_crimson_viper_texture(src_png: str, out_png: str) -> str:
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr0 = np.asarray(im, dtype=np.float32)

cheek_rgb = tuple(int(round(c)) for c in arr0[int(W*0.56):int(W*0.62), int(W*0.18):int(W*0.26), :3].mean(axis=(0, 1)))
alt_rgb   = tuple(int(round(c)) for c in arr0[int(W*0.88):int(W*0.93), int(W*0.02):int(W*0.08), :3].mean(axis=(0, 1)))
chest_rgb = tuple(int(round(c)) for c in arr0[int(W*0.64):int(W*0.72), int(W*0.51):int(W*0.56), :3].mean(axis=(0, 1)))
chest_shad = tuple(max(0, int(c * 0.78)) for c in chest_rgb)

# 1. Erase BOTH under-eye face scars (main face u=0.252..0.322, PIL_y=0.635..0.678 + bottom-left alt patch u=0.112..0.156, PIL_y=0.844..0.876)
for (x0, y0, x1, y1), col in (
    ((0.250, 0.634, 0.324, 0.678), cheek_rgb),
    ((0.110, 0.842, 0.158, 0.878), alt_rgb),
):
    ms = Image.new("L", (W, W), 0)
    ImageDraw.Draw(ms).ellipse([(int(W*x0), int(W*y0)), (int(W*x1), int(W*y1))], fill=255)
    im.paste(Image.new("RGBA", (W, W), col + (255,)), (0, 0), ms.filter(ImageFilter.GaussianBlur(9)))

# 2. Erase chest X-scar (u=0.535..0.632, PIL_y=0.742..0.865)
mc = Image.new("L", (W, W), 0)
ImageDraw.Draw(mc).ellipse([(int(W*0.532), int(W*0.738)), (int(W*0.634), int(W*0.868))], fill=255)
im.paste(Image.new("RGBA", (W, W), chest_rgb + (255,)), (0, 0), mc.filter(ImageFilter.GaussianBlur(14)))

# Paint Crimson-Viper & Royal-Violet Astral Chest Seal + Cheek Star!
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
scx, scy = int(W * 0.583), int(W * 0.802)
od.line([(int(W*0.520), scy), (int(W*0.652), scy)], fill=chest_shad + (165,), width=7)
r1, r2 = int(W * 0.034), int(W * 0.011)
s_pts = [(scx, scy-r1), (scx+r2, scy-r2), (scx+r1, scy), (scx+r2, scy+r2), (scx, scy+r1), (scx-r2, scy+r2), (scx-r1, scy), (scx-r2, scy-r2)]
od.polygon(s_pts, fill=(225, 29, 72, 230), outline=(168, 85, 247, 245))
od.ellipse([(scx - 13, scy - 13), (scx + 13, scy + 13)], fill=(251, 113, 133, 248))

fcx, fcy = int(W * 0.122), int(W * 0.658)
od.polygon([(fcx, fcy-18), (fcx+6, fcy-5), (fcx+20, fcy), (fcx+6, fcy+5), (fcx, fcy+18), (fcx-6, fcy+5), (fcx-20, fcy), (fcx-6, fcy-5)], fill=(225, 29, 72, 235))
od.polygon([(fcx, fcy-8), (fcx+8, fcy), (fcx, fcy+8), (fcx-8, fcy)], fill=(216, 180, 254, 245))
im = Image.alpha_composite(im, ov.filter(ImageFilter.GaussianBlur(1.0)))

# 3. Pixel-locked Blazing Crimson-Ruby & Royal-Violet Viper Eyes (preserves exact native iris centroids!)
arr_e = np.asarray(im, dtype=np.float32) / 255.0
ed = ImageDraw.Draw(im)
for x0, y0, x1, y1 in ((0.405, 0.640, 0.495, 0.725), (0.150, 0.855, 0.245, 0.922), (0.150, 0.925, 0.245, 0.995)):
    ix0, iy0, ix1, iy1 = int(W*x0), int(W*y0), int(W*x1), int(W*y1)
    sub = arr_e[iy0:iy1, ix0:ix1, :3]
    is_ir = (sub[..., 0] > sub[..., 2] + 0.10) & (sub[..., 0] > 0.22) & (sub[..., 0] < 0.72) & (sub[..., 1] < 0.45)
    ys_i, xs_i = np.where(is_ir)
    if len(xs_i) > 10:
        ecx = ix0 + int(round(float(np.median(xs_i))))
        ecy = iy0 + int(round(float(np.median(ys_i))))
        er = int(W * 0.0145)
        ed.ellipse([(ecx - er, ecy - er), (ecx + er, ecy + er)], fill=(28, 10, 24, 255))
        ed.ellipse([(ecx - int(er*0.82), ecy - int(er*0.82)), (ecx + int(er*0.82), ecy + int(er*0.82))], fill=(225, 29, 72, 255))
        ed.ellipse([(ecx - int(er*0.54), ecy - int(er*0.54)), (ecx + int(er*0.54), ecy + int(er*0.54))], fill=(192, 132, 252, 255))
        ed.ellipse([(ecx - int(er*0.28), ecy - int(er*0.28)), (ecx + int(er*0.28), ecy + int(er*0.28))], fill=(14, 8, 18, 255))
        ed.ellipse([(ecx - int(er*0.46), ecy - int(er*0.46)), (ecx - int(er*0.14), ecy - int(er*0.14))], fill=(255, 255, 255, 255))

# 4. Crimson-Viper & Royal-Violet Plasma Palette Remap!
arr = np.asarray(im, dtype=np.float32) / 255.0
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
rgb = arr[..., :3].copy()
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

# A) Haki Arms/Hands (u=0.00..0.245, PIL_y=0.08..0.46 excluding peach skin; plus u=0.495..1.00, PIL_y=0.00..0.22 & 0.495..0.775, PIL_y=0.49..0.76)
is_skin_ish = (rgb[..., 0] > 0.58) & (rgb[..., 1] > 0.40) & (rgb[..., 2] > 0.25) & (rgb[..., 0] < rgb[..., 1] * 1.65)
m_haki = (
    ((xx <= 0.245) & (yy >= 0.08) & (yy <= 0.46) & (~is_skin_ish) & (lum > 0.02))
    | ((xx >= 0.495) & (yy <= 0.22) & (lum > 0.02))
    | ((xx >= 0.495) & (xx <= 0.600) & (yy >= 0.22) & (yy <= 0.50) & (lum > 0.02))
    | ((xx >= 0.495) & (xx <= 0.775) & (yy >= 0.495) & (yy <= 0.76) & (~is_skin_ish) & (lum > 0.02))
    | ((xx >= 0.610) & (xx <= 0.720) & (yy >= 0.90) & (lum > 0.02))
)
m_h_spec = m_haki & (lum > 0.40)
m_h_rim  = m_haki & (~m_h_spec) & (rgb[..., 0] > 0.24)
m_h_core = m_haki & (~m_h_spec) & (~m_h_rim)

rgb[m_h_core] = np.clip(rgb[m_h_core] * np.array([0.48, 0.35, 0.95]) + np.array([0.05, 0.03, 0.10]), 0.0, 1.0)
rt = np.clip((rgb[m_h_rim, 0] - 0.22) / 0.55, 0.0, 1.0)[:, None]
rgb[m_h_rim] = (1.0 - rt) * np.array([0.48, 0.12, 0.72]) + rt * np.array([0.92, 0.12, 0.38])
st = np.clip((lum[m_h_spec] - 0.40) / 0.50, 0.0, 1.0)[:, None]
rgb[m_h_spec] = (1.0 - st) * np.array([0.76, 0.32, 0.98]) + st * np.array([1.00, 0.78, 0.94])

# B) Sculpted Wild Hair Island (u=0.580..1.00, PIL_y=0.085..0.495, low saturation dark locks) -> Silver-Platinum & Crimson-Violet Lightning!
m_hair = (xx >= 0.580) & (yy >= 0.145) & (yy <= 0.495) & (~m_haki) & (lum > 0.025) & (lum < 0.45)
ht = np.clip((lum[m_hair] - 0.03) / 0.24, 0.0, 1.0)[:, None]
# Silver-platinum highlights w/ crimson-violet dark roots!
rgb[m_hair] = (1.0 - ht) * np.array([0.16, 0.10, 0.26]) + ht * np.array([0.88, 0.84, 0.95])

# C) Smoke Ribbon (u=0.265..0.470, PIL_y=0.010..0.498) -> Luminous Royal-Violet & Crimson-Rose High-Voltage Plasma!
m_smoke = (xx >= 0.265) & (xx <= 0.470) & (yy >= 0.010) & (yy <= 0.498) & (lum > 0.25)
smt = np.clip((lum[m_smoke] - 0.52) / 0.44, 0.0, 1.0)[:, None]
rgb[m_smoke] = (1.0 - smt) * np.array([0.62, 0.18, 0.92]) + smt * np.array([0.98, 0.45, 0.72])

# D) Red Shorts, White Fur & Sandals (u=0.775..1.00, PIL_y=0.495..1.00) -> Sleek Midnight-Obsidian & Royal-Violet Viper Trousers!
m_pants = (xx >= 0.772) & (yy >= 0.495) & (lum > 0.025)
pt = np.clip(lum[m_pants] / 0.52, 0.38, 1.25)[:, None]
rgb[m_pants] = np.clip(np.array([0.14, 0.10, 0.26]) * pt, 0.0, 1.0)

arr[..., :3] = rgb
Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({out_png!r})
""")
    return out_png


def build_snakeman_kaelen_form(out_glb: str) -> None:
    assert_safe_out(out_glb)
    v_dir = os.path.join(WORK_DIR, "snakeman")
    os.makedirs(v_dir, exist_ok=True)

    src_glb = resolve_source_glb("luffy_gear4_snakeman.glb")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # Delete Icosphere & Object_13 (`hat_pl_luffy_snak01_0` Straw Hat + cord!)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.parent != arm or o.name == "Object_13" or "hat_pl" in o.data.name.lower()):
            bpy.data.objects.remove(o, do_unlink=True)

    src_img = next(i for i in bpy.data.images if i.size[0] > 4)
    src_png = os.path.join(v_dir, "src_snak.png")
    src_img.filepath_raw = src_png
    src_img.file_format = "PNG"
    src_img.save()

    dst_png = paint_snakeman_crimson_viper_texture(src_png, os.path.join(v_dir, "orig_snak_tex.png"))
    # Deep Royal-Violet & Silver locks -> Blazing Crimson-Rose lightning tips!
    hair_png = paint_hair_gradient_texture(os.path.join(v_dir, "orig_snak_hair.png"), "#2E1A47", "#E11D48", halo_hex="#C084FC")

    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    mats = {
        "base": make_tex_mat("Orig_KaelenViper_Base", dst_png, "orig_kaelen_viper_tex", roughness=0.76, specular=0.15),
        "hair": make_emissive_tex_mat("Orig_KaelenViper_Hair", hair_png, "orig_kaelen_viper_hair", roughness=0.80, specular=0.12, emission_hex="#E11D48", emission_strength=0.22),
        "silver": make_solid_mat("Orig_KaelenViper_Silver", "#CBD5E1", roughness=0.30, metallic=0.78, specular=0.52),
        "obsidian": make_solid_mat("Orig_KaelenViper_Obsidian", "#140F24", roughness=0.52, metallic=0.25, specular=0.30),
        "ruby_glow": make_solid_mat("Orig_KaelenViper_RubyGlow", "#E11D48", roughness=0.16, specular=0.48, emission_hex="#FB7185", emission_strength=2.8),
        "violet_glow": make_solid_mat("Orig_KaelenViper_VioletGlow", "#A855F7", roughness=0.18, specular=0.45, emission_hex="#C084FC", emission_strength=2.4),
        "outline": make_solid_mat("Orig_KaelenViper_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True),
    }

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    for o in by_name.values():
        o.data.materials.clear()
        o.data.materials.append(mats["base"])
        set_smooth(o)

    # STRICTLY SCALE-RELATIVE GEOMETRY (`arm.scale = 0.01`, `H ≈ 0.0424m`, ZERO hardcoded meter floors!)
    all_pts = [o.matrix_world @ v.co for o in by_name.values() for v in o.data.vertices]
    H = max(p.z for p in all_pts) - min(p.z for p in all_pts)

    o9 = by_name["Object_9"]
    f_pts = [o9.matrix_world @ v.co for v in o9.data.vertices]
    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
    fcx = 0.5 * (f_mn.x + f_mx.x)
    fw = f_mx.x - f_mn.x
    fd = f_mx.y - f_mn.y
    fh = f_mx.z - f_mn.z

    # 1. Wild Long Swept-Back Silver-Crimson Lightning Hair Spikes (`Head_Face_016`)
    bm_lh = bmesh.new()
    uv_lh = bm_lh.loops.layers.uv.new("UVMap")
    top_z = f_mx.z + fh * 0.25
    cy_h = f_mn.y + fd * 0.90
    for i in range(15):
        frac = (i / 14.0) * 2.0 - 1.0
        ang = frac * math.radians(92)
        sx0 = fcx + math.sin(ang) * (fw * 0.50)
        sy0 = cy_h + abs(frac) * fd * 0.30
        lift = fh * (1.15 - 0.30 * abs(frac) + (0.22 if i % 2 == 0 else -0.08))
        flare = math.sin(ang) * fw * 1.05
        back = fd * (1.85 + 0.55 * (1.0 - abs(frac)))
        zig = (fw * 0.18 if i % 2 == 0 else -fw * 0.18)
        sp = catmull_rom([
            Vector((sx0, sy0, top_z - fh * 0.20)),
            Vector((sx0 + flare * 0.45 + zig, sy0 + back * 0.42, top_z + lift * 0.65)),
            Vector((sx0 + flare * 0.80 - zig * 0.5, sy0 + back * 0.78, top_z + lift * 0.35)),
            Vector((sx0 + flare, sy0 + back, top_z - fh * 0.35 + lift * 0.55)),
        ], 4)
        ns = len(sp)
        add_lofted_ribbon(
            bm_lh, uv_lh, sp,
            [fw * 0.22 * (1.0 - 0.88 * (k / (ns - 1)) ** 1.35) for k in range(ns)],
            [fw * 0.13 * (1.0 - 0.88 * (k / (ns - 1)) ** 1.55) for k in range(ns)],
            Vector((math.sin(ang) * 0.65, 0.70, 0.25)), n_sides=8, crescent=0.30, cap_tip=True,
        )
    lh_obj = create_mesh_in_armature("Orig_KaelenViper_LightningHair", bm_lh, arm, mats["hair"], smooth=True)
    assign_single_bone_weight(lh_obj, "Head_Face_016")

    # 2. Ruby Cyber-Goggles / Aerodynamic Viper Visor perched on forehead (`Head_Face_016`)
    bm_vf, bm_vs, bm_vl = bmesh.new(), bmesh.new(), bmesh.new()
    gz = f_mn.z + fh * 0.86
    g_rx, g_ry = fw * 0.58, fd * 0.82
    g_cy = f_mn.y + fd * 0.75
    strap = [Vector((fcx + g_rx * math.sin(a), g_cy - g_ry * math.cos(a), gz)) for a in (math.radians(d) for d in range(0, 360, 15))]
    add_tube(bm_vf, strap, [fw * 0.042] * len(strap), n_sides=8, closed=True, rx_scale=0.6, ry_scale=1.3)
    # Sleek angular ruby cyber-goggle dual lenses + silver brow trim!
    for s in (-1, 1):
        ang = s * math.radians(21)
        lc = Vector((fcx + (g_rx + fw * 0.04) * math.sin(ang), g_cy - (g_ry + fw * 0.04) * math.cos(ang), gz + fh * 0.02))
        rr = [lc + Vector((fw * 0.20 * math.cos(2*math.pi*k/16), 0.0, fh * 0.14 * math.sin(2*math.pi*k/16))) for k in range(16)]
        add_tube(bm_vs, rr, [fw * 0.028] * 16, n_sides=8, closed=True)
        add_ellipsoid(bm_vl, lc + Vector((0, -fw * 0.02, 0)), Vector((fw * 0.17, fw * 0.045, fh * 0.11)), u_seg=14, v_seg=10)
    add_tube(bm_vs, [Vector((fcx - fw * 0.07, g_cy - g_ry - fw * 0.04, gz + fh * 0.02)), Vector((fcx + fw * 0.07, g_cy - g_ry - fw * 0.04, gz + fh * 0.02))], [fw * 0.024, fw * 0.024], n_sides=8)

    vfo = create_mesh_in_armature("Orig_KaelenViper_GoggleStrap", bm_vf, arm, mats["obsidian"], smooth=True)
    vso = create_mesh_in_armature("Orig_KaelenViper_GoggleSilver", bm_vs, arm, mats["silver"], smooth=True)
    vlo = create_mesh_in_armature("Orig_KaelenViper_GoggleRuby", bm_vl, arm, mats["ruby_glow"], smooth=True)
    for go in (vfo, vso, vlo):
        assign_single_bone_weight(go, "Head_Face_016")

    # 3. 3D Glowing Royal-Violet & Crimson-Viper Serpentine Plasma Ribbon (`Body_Chest_011`)
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_011"].head_local
    bm_pr, bm_pn = bmesh.new(), bmesh.new()
    back_y = max(p.y for p in all_pts) + H * 0.025
    hz_p = chest_p.z + H * 0.10
    hr_p = H * 0.24
    rib_pts = catmull_rom([
        Vector((fcx - hr_p * 0.92, chest_p.y - H * 0.01, chest_p.z - H * 0.05)),
        Vector((fcx - hr_p * 1.18, back_y - H * 0.01,    hz_p + hr_p * 0.20)),
        Vector((fcx - hr_p * 0.55, back_y + H * 0.02,    hz_p + hr_p * 0.88)),
        Vector((fcx,               back_y + H * 0.03,    hz_p + hr_p * 1.04)),
        Vector((fcx + hr_p * 0.55, back_y + H * 0.02,    hz_p + hr_p * 0.88)),
        Vector((fcx + hr_p * 1.18, back_y - H * 0.01,    hz_p + hr_p * 0.20)),
        Vector((fcx + hr_p * 0.92, chest_p.y - H * 0.01, chest_p.z - H * 0.05)),
    ], 5)
    nr = len(rib_pts)
    rads = [H * (0.011 + 0.013 * math.sin(math.pi * i / (nr - 1))) for i in range(nr)]
    add_tube(bm_pr, rib_pts, rads, n_sides=12, cap_ends=True, rx_scale=1.45, ry_scale=0.55)
    for fi in (0.16, 0.33, 0.50, 0.67, 0.84):
        np_p = rib_pts[int(fi * (nr - 1))]
        add_ellipsoid(bm_pn, np_p, Vector((H * 0.018, H * 0.014, H * 0.018)), u_seg=10, v_seg=8)
    pro = create_mesh_in_armature("Orig_KaelenViper_PlasmaRibbon", bm_pr, arm, mats["violet_glow"], smooth=True)
    pno = create_mesh_in_armature("Orig_KaelenViper_PlasmaOrbs", bm_pn, arm, mats["ruby_glow"], smooth=True)
    assign_single_bone_weight(pro, "Body_Chest_011")
    assign_single_bone_weight(pno, "Body_Chest_011")

    # 4. Strictly Scale-Calibrated `#141020` Outlines (`H * 0.00135 ≈ 0.000057m`)
    th_base = H * 0.00135
    for nm_o, o in list(by_name.items()):
        if nm_o == "Object_9":
            add_inverted_hull_outline(o, th_base * 0.65, mats["outline"], arm, vert_filter=lambda w, _v: w.z < f_mn.z + fh * 0.35 or w.y > f_mn.y + fd * 0.55)
        else:
            add_inverted_hull_outline(o, th_base, mats["outline"], arm)
    for extra_o in (lh_obj, vso, pro):
        add_inverted_hull_outline(extra_o, th_base * 0.9, mats["outline"], arm)

    sz = export_rigged_glb(arm, out_glb)
    print(f"[Snakeman Crimson-Viper Kaelen] Exported {out_glb} ({sz // 1024} KB, bones={len(arm.data.bones)}, actions={len(bpy.data.actions)})")


# =============================================================================
# 7. Scale-Normalized Studio Cycles Viral Portrait Renderer (512x640, samples=18)
# =============================================================================

def render_kaelen_form_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    dist_mul: float = 0.72,
    tag: str = "form",
) -> None:
    """Render viral 512x640 Cycles portrait after normalizing scene height to 2.45m so lighting & framing match `luffy_post_ts.jpg`."""
    assert_safe_out(portrait_path)
    p_dir = os.path.join(WORK_DIR, f"port_{tag}")
    os.makedirs(p_dir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None and bpy.data.actions:
        idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        sc.frame_set(int(0.5 * (idle_act.frame_range[0] + idle_act.frame_range[1])))
    bpy.context.view_layer.update()

    # Measure raw posed height & normalize top-level root(s) in render-only scene to H_norm = 2.45m!
    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    raw_pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        raw_pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    r_mn = Vector((min(p.x for p in raw_pts), min(p.y for p in raw_pts), min(p.z for p in raw_pts)))
    r_mx = Vector((max(p.x for p in raw_pts), max(p.y for p in raw_pts), max(p.z for p in raw_pts)))
    raw_h = max(1e-5, r_mx.z - r_mn.z)
    norm_s = 2.45 / raw_h

    wrap = bpy.data.objects.new("RenderScaleNorm", None)
    sc.collection.objects.link(wrap)
    for o in list(sc.objects):
        if o != wrap and o.parent is None and o.type in ("ARMATURE", "EMPTY", "MESH"):
            o.parent = wrap
    wrap.scale = (norm_s, norm_s, norm_s)
    bpy.context.view_layer.update()

    # Re-evaluate normalized vertex cloud & locate Kaelen's face center precisely!
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    face_pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        opts = [mw @ v.co for v in me.vertices]
        pts.extend(opts)
        if any(k in o.name.lower() for k in ("headface", "object_9", "face_normal")):
            face_pts.extend(opts)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    H = mx.z - mn.z
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    if face_pts:
        head_pos = sum(face_pts, Vector()) / len(face_pts)
    else:
        top_pts = [p for p in pts if p.z >= mn.z + H * 0.75]
        head_pos = sum(top_pts, Vector()) / max(1, len(top_pts))

    # Determine forward direction from neck/head bone -> face front so camera always faces Kaelen's 3/4 front!
    fwd_xy = Vector((0.0, -1.0))
    if arm is not None:
        ev_arm = arm.evaluated_get(dg)
        h_pb = next((pb for pb in ev_arm.pose.bones if "head_face" in pb.name.lower() or "neck" in pb.name.lower()), None)
        if h_pb is not None and face_pts:
            bp_w = ev_arm.matrix_world @ h_pb.head
            dv = Vector((head_pos.x - bp_w.x, head_pos.y - bp_w.y))
            if dv.length > 0.015:
                fwd_xy = dv.normalized()
    # Heroic slight 3/4 angle (-10 deg yaw from dead-front) matching approved `luffy_post_ts.jpg`!
    ang_34 = math.radians(-10.0)
    ca, sa = math.cos(ang_34), math.sin(ang_34)
    cam_dir = Vector((fwd_xy.x * ca - fwd_xy.y * sa, fwd_xy.x * sa + fwd_xy.y * ca, 0.0)).normalized()
    right_dir = Vector((-cam_dir.y, cam_dir.x, 0.0)).normalized()

    p_tgt = Vector((head_pos.x, head_pos.y, head_pos.z - H * (0.072 if dist_mul > 0.80 else 0.065)))
    dist = H * dist_mul
    p_loc = p_tgt + cam_dir * dist + Vector((0.0, 0.0, H * 0.022))

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = 768
    sc.render.resolution_y = 960
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.22

    world = bpy.data.worlds.new("KaelenViralStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.36
    sc.world = world

    ar, ag, ab = hex_srgb(accent_hex)
    sr, sg, sb = hex_srgb(secondary_hex)

    def add_light(nm: str, lpos: Vector, energy: float, sz: float, col: tuple[float, float, float]):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = energy
        ld.size = sz
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = lpos
        lo.rotation_euler = (p_tgt - lpos).to_track_quat("-Z", "Y").to_euler()

    add_light("Key",     p_tgt + cam_dir * 2.55 - right_dir * 1.75 + Vector((0, 0, 1.10)), 225.0, 2.2, (1.00, 0.96, 0.91))
    add_light("Fill",    p_tgt + cam_dir * 2.15 + right_dir * 2.10 + Vector((0, 0, 0.35)), 110.0, 2.6, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", p_tgt - cam_dir * 2.30 + right_dir * 1.45 + Vector((0, 0, 1.05)), 235.0, 1.8, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", p_tgt - cam_dir * 2.15 - right_dir * 1.55 + Vector((0, 0, 0.85)), 185.0, 1.8, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = 56.0
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = p_loc
    cam.rotation_euler = (p_tgt - p_loc).to_track_quat("-Z", "Y").to_euler()

    rgba_png = os.path.join(p_dir, "portrait_fg.png")
    sc.render.filepath = rgba_png
    bpy.ops.render.render(write_still=True)

    ar255 = hex_rgb255(accent_hex)
    sr255 = hex_rgb255(secondary_hex)
    seed_val = sum(ord(c) for c in os.path.basename(portrait_path))

    run_pil(f"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

PW, PH = 768, 960
ar, ag, ab = {ar255[0]}, {ar255[1]}, {ar255[2]}
sr, sg, sb = {sr255[0]}, {sr255[1]}, {sr255[2]}

yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
nx = (xx - PW * 0.50) / (PW * 0.56)
ny = (yy - PH * 0.42) / (PH * 0.56)
dist = np.sqrt(nx*nx + ny*ny)
ang = np.arctan2(ny, nx)

core = np.exp(-dist**1.45 * 1.35)
r_bg = 13.0 + (0.42 * ar + 0.18 * sr) * core
g_bg = 14.0 + (0.42 * ag + 0.18 * sg) * core
b_bg = 28.0 + (0.42 * ab + 0.24 * sb) * core

rays1 = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.45)) ** 3.1
rays2 = (0.5 + 0.5 * np.cos(ang * 9.0 - 0.70)) ** 2.8
ray_mask = np.exp(-((dist - 0.48) / 0.58) ** 2) * (1.0 - np.exp(-(dist / 0.15) ** 2))
side_t = np.clip((nx + 0.35 - ny * 0.30) * 0.85, 0.0, 1.0)

r_bg += ray_mask * (rays1 * (ar * 0.54 * side_t + sr * 0.34 * (1.0 - side_t)) + rays2 * ar * 0.20)
g_bg += ray_mask * (rays1 * (ag * 0.54 * side_t + sg * 0.34 * (1.0 - side_t)) + rays2 * ag * 0.20)
b_bg += ray_mask * (rays1 * (ab * 0.54 * side_t + sb * 0.34 * (1.0 - side_t)) + rays2 * ab * 0.20)

bg_img = Image.fromarray(np.clip(np.stack([r_bg, g_bg, b_bg], axis=-1), 0, 255).astype(np.uint8), "RGB").convert("RGBA")

rng = random.Random({seed_val})
fx = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
fxd = ImageDraw.Draw(fx)
for _ in range(9):
    x0 = rng.randint(-80, PW + 80)
    y0 = rng.randint(60, PH - 40)
    dx = rng.randint(90, 210) * (1 if rng.random() < 0.5 else -1)
    dy = -abs(dx) * rng.uniform(0.75, 1.25)
    c_st = (ar, ag, ab, rng.randint(45, 95)) if rng.random() < 0.55 else (sr, sg, sb, rng.randint(45, 95))
    fxd.line([(x0, y0), (x0 + dx, y0 + dy)], fill=c_st, width=rng.randint(2, 5))
for _ in range(44):
    sx, sy = rng.randint(24, PW - 24), rng.randint(24, PH - 48)
    rad = rng.uniform(1.8, 5.2)
    al = rng.randint(95, 225)
    col = (min(255, ar + 45), min(255, ag + 45), min(255, ab + 45), al) if rng.random() < 0.58 else (min(255, sr + 45), min(255, sg + 45), min(255, sb + 45), al)
    fxd.ellipse([(sx - rad, sy - rad), (sx + rad, sy + rad)], fill=col)
bg_img = Image.alpha_composite(bg_img, fx.filter(ImageFilter.GaussianBlur(1.3)))

fg = Image.open({rgba_png!r}).convert("RGBA").resize((PW, PH), Image.LANCZOS)
alpha_np = np.array(fg.split()[3])
ys, xs = np.where(alpha_np > 16)
if len(ys) > 100:
    y_min = int(ys.min())
    x_min, x_max = int(xs.min()), int(xs.max())
    if y_min > int(PH * 0.14):
        shift_y = int(PH * 0.045) - y_min
        shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
        shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        shifted.paste(fg, (max(-PW//5, min(PW//5, shift_x)), shift_y))
        fg = shifted

alpha_ch = fg.split()[3]
rim = Image.new("RGBA", (PW, PH), (min(255, int(ar*0.7 + sr*0.3 + 40)), min(255, int(ag*0.7 + sg*0.3 + 40)), min(255, int(ab*0.7 + sb*0.3 + 40)), 0))
rim.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(14)).point(lambda p: int(p * 0.44)))
bg_img = Image.alpha_composite(bg_img, rim)

fg_rgb = ImageEnhance.Contrast(fg.convert("RGB")).enhance(1.06)
fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.09)
fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.13)
fg_pol = fg_rgb.convert("RGBA")
fg_pol.putalpha(alpha_ch)
bg_img = Image.alpha_composite(bg_img, fg_pol)

v_arr = np.array(bg_img.convert("RGB"), dtype=np.float32)
vig = 1.0 - np.clip((dist - 0.60) / 0.85, 0.0, 1.0) ** 1.8 * 0.38
bot = 1.0 - np.clip((yy / PH - 0.84) / 0.16, 0.0, 1.0) ** 1.5 * 0.32
v_arr *= (vig * bot)[:, :, None]

final_p = Image.fromarray(np.clip(v_arr, 0, 255).astype(np.uint8), "RGB").resize((512, 640), Image.LANCZOS)
final_p.save({portrait_path!r}, format="JPEG", quality=92, optimize=True)
print(f"[Portrait:{tag}] Saved {portrait_path!r} ({{os.path.getsize({portrait_path!r}) // 1024}} KB)")
""")


# =============================================================================
# 8. Master Orchestrator — All 8 Kaelen Transformation Forms + QA Contact Grid
# =============================================================================

def main() -> None:
    t0 = time.time()
    os.makedirs(WORK_DIR, exist_ok=True)
    only_filter = os.environ.get("KAELEN_ONLY", "").strip()
    if "--only" in sys.argv:
        idx_o = sys.argv.index("--only")
        if idx_o + 1 < len(sys.argv):
            only_filter = sys.argv[idx_o + 1].strip()

    print("[Kaelen Batch v5] Extracting donor sculpted sharp V-jaw anime face topology...")
    head_data, law_png = extract_law_sculpted_head(WORK_DIR)

    specs = [
        {
            "key": "luffy_pre_ts",
            "label": "1. Pre-TS Gale Kaelen",
            "kind": "pre_ts",
            "src": "luffy_pre_ts.glb",
            "variant": "base",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_pre_ts.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/luffy_pre_ts.jpg"),
            "accent": "#38bdf8",
            "secondary": "#ef4444",
            "dist_mul": 0.72,
        },
        {
            "key": "luffy_gear2_pre_ts",
            "label": "2. Pre-TS Overdrive Pulse",
            "kind": "pre_ts",
            "src": "luffy_gear2_pre_ts.glb",
            "variant": "gear2",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear2_pre_ts.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear2_pre_ts.jpg"),
            "accent": "#fb7185",
            "secondary": "#f97316",
            "dist_mul": 0.74,
        },
        {
            "key": "luffy_gear3_pre_ts",
            "label": "3. Pre-TS Titan Gauntlet",
            "kind": "pre_ts",
            "src": "luffy_gear3_pre_ts.glb",
            "variant": "gear3",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear3_pre_ts.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear3_pre_ts.jpg"),
            "accent": "#eab308",
            "secondary": "#ef4444",
            "dist_mul": 0.88,
        },
        {
            "key": "luffy_gear2",
            "label": "4. Pulse T2 Crimson Falcon",
            "kind": "post_ts",
            "src": "luffy_gear2.glb",
            "variant": "gear2",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear2.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear2.jpg"),
            "accent": "#fb7185",
            "secondary": "#ef4444",
            "dist_mul": 0.76,
        },
        {
            "key": "luffy_gear3",
            "label": "5. Titan World-Breaker",
            "kind": "post_ts",
            "src": "luffy_gear3.glb",
            "variant": "gear3",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear3.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear3.jpg"),
            "accent": "#dc2626",
            "secondary": "#eab308",
            "dist_mul": 0.94,
        },
        {
            "key": "luffy_gear4_boundman",
            "label": "6. Astral Storm-Titan",
            "kind": "boundman",
            "src": "luffy_gear4_boundman.glb",
            "variant": "boundman",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear4_boundman.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear4_boundman.jpg"),
            "accent": "#dc2626",
            "secondary": "#f59e0b",
            "dist_mul": 0.96,
        },
        {
            "key": "luffy_gear4_snakeman",
            "label": "7. Crimson-Viper Plasma",
            "kind": "snakeman",
            "src": "luffy_gear4_snakeman.glb",
            "variant": "snakeman",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_gear4_snakeman.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy_gear4_snakeman.jpg"),
            "accent": "#e11d48",
            "secondary": "#a855f7",
            "dist_mul": 0.90,
        },
        {
            "key": "luffy-gear5-fast",
            "label": "8. Solar Zenith God Kaelen",
            "kind": "post_ts",
            "src": "luffy_post_ts.glb",
            "variant": "gear5_solar",
            "glb": os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy-gear5-fast.glb"),
            "portrait": os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/luffy-gear5-fast.jpg"),
            "accent": "#facc15",
            "secondary": "#fef08a",
            "dist_mul": 0.85,
        },
    ]

    for sp in specs:
        assert_safe_out(sp["glb"])
        assert_safe_out(sp["portrait"])

    for sp in specs:
        if only_filter and sp["key"] not in only_filter.split(","):
            continue
        ts = time.time()
        print(f"\n{'=' * 78}\n[Kaelen Batch v5] Building {sp['label']} -> {sp['glb']}\n{'=' * 78}")
        if sp["kind"] == "pre_ts":
            build_pre_ts_kaelen_form(sp["src"], sp["glb"], sp["variant"], head_data, law_png)
        elif sp["kind"] == "post_ts":
            build_post_ts_kaelen_form(sp["src"], sp["glb"], sp["variant"], head_data, law_png)
        elif sp["kind"] == "boundman":
            build_boundman_kaelen_form(sp["glb"])
        elif sp["kind"] == "snakeman":
            build_snakeman_kaelen_form(sp["glb"])
        else:
            raise ValueError(f"Unknown kind {sp['kind']}")

        render_kaelen_form_portrait(
            sp["glb"],
            sp["portrait"],
            accent_hex=sp["accent"],
            secondary_hex=sp["secondary"],
            samples=18,
            dist_mul=sp["dist_mul"],
            tag=sp["key"],
        )
        print(f"[Kaelen Batch v5] Finished {sp['key']} in {time.time() - ts:.1f}s")

    qa_items = [(sp["label"], sp["portrait"]) for sp in specs]
    compose_portrait_qa_grid(qa_items, QA_GRID_OUT, cols=4)
    print(f"\n[Kaelen Batch v5] ALL 8 KAELEN FORMS + 8 PORTRAITS COMPLETE in {time.time() - t0:.1f}s!")


if __name__ == "__main__":
    main()
