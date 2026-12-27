#!/usr/bin/env python3
"""Studio v5 High-Detail 3D Rigged Kaelen (Hero #1) — All 10 Outfits & Cycles Portraits Builder.

Builds all 10 Original-IP Kaelen 3D outfits from `public/models/outfits/luffy_*.glb` into
`public/models/outfits_orig/luffy_*.glb` and renders 10 viral `512x640` Cycles key-visual
portraits (`samples=18`) into `public/assets/portraits_orig/outfits/luffy_*.jpg`, plus a
10-panel QA contact sheet at:
  `/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_kaelen_outfits.png`

Strict Rules Enforced:
  - 100% isolated from live production (`public/models/outfits/`, `public/assets/portraits/`,
    `public/models/heroes/`, `dist/`, `model_manifest.json`) and `heroes_orig/luffy_post_ts.glb`.
  - Preserves each outfit's 116-bone `Head_Face_038` armature, all 8 combat animations, real
    sculpted cloth/armor/weapon geometry, and 5-finger hands.
  - Deletes 100% of Luffy's face (`Object_10`), hair (`Object_12`, `*Spiky*Hair*`), straw hats
    (`Object_11`, `*Straw*Hat*`, `*hat_cord*`), fake Lucy Santa beard/mustache (`lucy_beard*`,
    `lucy_mustache*`), and X-shaped chest scar.
  - Grafts Kaelen's approved v4 sharp V-jaw Shonen face + bespoke outfit-matched 3D diamond-crescent
    spiky hair, visors, dragon-horn crown, gladiator crest, samurai ponytail, aero-goggles, and
    crisp `#141020` inverted-hull manga ink `*Outline*` shells.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from typing import Callable

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit
from orig_studio_v5_kit import (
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

WORK_DIR = "/tmp/v5_batch_kaelen_outfits"
OUT_GLB_DIR = os.path.join(ROOT_DIR, "public/models/outfits_orig")
OUT_PORTRAIT_DIR = os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits")
OUT_QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_kaelen_outfits.png"


# =============================================================================
# Shared Mesh & UV Mask Helpers
# =============================================================================

def poly_uv_mask(obj_preds: list[tuple[bpy.types.Object | None, Callable | None]], w: int, h: int, grow: int = 3) -> np.ndarray:
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None or o.type != "MESH" or o.data.uv_layers.active is None:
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
    if obj is None or obj.type != "MESH" or levels <= 0 or len(obj.data.polygons) == 0:
        return
    # Skip subdividing already-subdivided dense meshes
    if len(obj.data.polygons) > 2200:
        set_smooth(obj)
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


def bisect_and_trim_below_z(obj: bpy.types.Object | None, z_cut: float) -> None:
    if obj is None or obj.type != "MESH":
        return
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


def save_blender_image_png(img: bpy.types.Image, out_png: str) -> str:
    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    img.filepath_raw = out_png
    img.file_format = "PNG"
    img.save()
    return out_png


def replace_image_on_materials(old_img_name: str, new_png: str, new_name: str) -> bpy.types.Image:
    new_img = load_packed_image(new_png, new_name)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        matched = False
        for nd in mat.node_tree.nodes:
            if nd.type == "TEX_IMAGE" and nd.image and nd.image.name == old_img_name:
                nd.image = new_img
                matched = True
        if matched:
            for nd in mat.node_tree.nodes:
                if nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.76, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.12, float(nd.inputs["Specular IOR Level"].default_value))
    return new_img


def assign_mat(obj: bpy.types.Object | None, mat: bpy.types.Material) -> None:
    if obj is None or obj.type != "MESH":
        return
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    set_smooth(obj)


# =============================================================================
# Shared Kaelen v4 Face Texture & Hair Textures (Painted Once in WORK_DIR)
# =============================================================================

def prepare_shared_kaelen_assets(law_png: str) -> dict:
    os.makedirs(WORK_DIR, exist_ok=True)
    face_png = os.path.join(WORK_DIR, "shared_kaelen_face.png")
    skin_json = os.path.join(WORK_DIR, "shared_skin_rgb.json")
    hair_crimson_png = os.path.join(WORK_DIR, "shared_hair_obsidian_crimson.png")
    hair_frostfire_png = os.path.join(WORK_DIR, "shared_hair_frostfire.png")
    hair_silver_crimson_png = os.path.join(WORK_DIR, "shared_hair_silver_crimson.png")

    run_pil(f"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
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

for sign in (-1, 1):
    brow_top = spline2d([(CX+sign*14, 746), (CX+sign*52, 756), (CX+sign*96, 767), (CX+sign*114, 762)], 5)
    brow_bot = spline2d([(CX+sign*114, 762), (CX+sign*92, 754), (CX+sign*48, 744), (CX+sign*13, 736)], 5)
    draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), fill=255), color_rgb=(14, 16, 26), alpha=1.0, aa_blur=1.0)
    eb_tip = spline2d([(CX+sign*84, 760), (CX+sign*104, 765), (CX+sign*114, 762), (CX+sign*92, 755)], 4)
    draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=(185, 28, 38), alpha=0.88, aa_blur=1.0)

draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-5.5, 722), (CX-5.0, 694), (CX-8.0, 668)], 4)), fill=255, width=4), color_rgb=(116, 76, 56), alpha=0.45, aa_blur=1.8)

mouth_pts = spline2d([(CX - 42, 634.5), (CX - 22, 630.5), (CX, 629.8), (CX + 24, 631.8), (CX + 45, 638.5)], 6)
draw_ink(lambda d: d.line(Lpts(mouth_pts), fill=255, width=9), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=1.0)
lip_pts = spline2d([(CX - 17, 620.8), (CX, 619.0), (CX + 17, 620.8)], 5)
draw_ink(lambda d: d.line(Lpts(lip_pts), fill=255, width=6), color_rgb=(124, 80, 58), alpha=0.68, aa_blur=1.8)

star_cx, star_cy = CX - 84, 682
star_pts = [
    (star_cx, star_cy + 14), (star_cx + 4, star_cy + 4), (star_cx + 16, star_cy + 2),
    (star_cx + 4, star_cy - 3), (star_cx, star_cy - 14), (star_cx - 4, star_cy - 3),
    (star_cx - 16, star_cy + 2), (star_cx - 4, star_cy + 4),
]
draw_ink(lambda d: d.polygon(Lpts(star_pts), fill=255), color_rgb=(218, 38, 46), alpha=0.92, aa_blur=0.9)
core_pts = [(star_cx, star_cy + 6), (star_cx + 6, star_cy + 1), (star_cx, star_cy - 6), (star_cx - 6, star_cy + 1)]
draw_ink(lambda d: d.polygon(Lpts(core_pts), fill=255), color_rgb=(250, 204, 21), alpha=0.95, aa_blur=0.7)

for sign in (-1, 1):
    rim_u = spline2d([(CX + sign * 23, 732.5), (CX + sign * 62, 737.5), (CX + sign * 102, 731.5)], 5)
    draw_ink(lambda d, p=rim_u: d.line(Lpts(p), fill=255, width=7), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=0.9)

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
rx, ry = 19.2, 26.5
ed.ellipse([L(icx - rx, icy - ry), L(icx + rx, icy + ry)], fill=(28, 12, 10, 255))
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
face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({face_png!r})

with open({skin_json!r}, "w") as f:
    json.dump({{"skin_rgb": list(SKIN_CHEEK)}}, f)

# Signature Kaelen Raven-Obsidian -> Blazing Crimson-Ember Hair
hw = 512
yy, xx = np.mgrid[0:hw, 0:hw].astype(np.float32) / hw
sw = 0.52*np.sin(xx*math.pi*18.0 + np.sin(yy*math.pi*3.0)*0.5) + 0.30*np.sin(xx*math.pi*36.0) + 0.18*np.cos(xx*math.pi*6.0)
sn = np.clip(sw * 0.5 + 0.5, 0.0, 1.0)
halo = np.exp(-((yy - 0.34 - 0.03*np.sin(xx*math.pi*6.0)) / 0.075) ** 2) * (0.45 + 0.55 * sn)
ao = 0.68 + 0.32 * (np.sin(xx * math.pi) ** 0.5)

ember_t = np.clip((yy - 0.62) / 0.35, 0.0, 1.0) ** 1.32
hr = ((14.0 + sn*10.0 + halo*26.0)*(1.0 - ember_t) + (216.0 + sn*36.0)*ember_t) * ao
hg = ((17.0 + sn*12.0 + halo*34.0)*(1.0 - ember_t) + (30.0 + sn*42.0*(ember_t**1.4))*ember_t) * ao
hb = ((28.0 + sn*18.0 + halo*54.0)*(1.0 - ember_t) + (38.0 + sn*16.0)*ember_t) * ao
Image.fromarray(np.clip(np.stack([hr, hg, hb], axis=-1), 0, 255).astype(np.uint8), "RGB").save({hair_crimson_png!r})

# Frostfire Arctic Hair: Deep Glacial-Obsidian root -> Frost-Cyan mid -> Blazing Frostfire-Crimson tip!
cyan_t = np.exp(-((yy - 0.56) / 0.19) ** 2)
fire_t = np.clip((yy - 0.70) / 0.28, 0.0, 1.0) ** 1.25
fr = (16.0 + sn*12.0 + halo*32.0)*(1.0 - cyan_t*0.75) + (56.0 + sn*35.0)*cyan_t*0.75
fg = (24.0 + sn*18.0 + halo*55.0)*(1.0 - cyan_t*0.85) + (196.0 + sn*45.0)*cyan_t*0.85
fb = (44.0 + sn*26.0 + halo*78.0)*(1.0 - cyan_t*0.85) + (248.0 + sn*10.0)*cyan_t*0.85
fr = (fr*(1.0 - fire_t) + (236.0 + sn*20.0)*fire_t) * ao
fg = (fg*(1.0 - fire_t) + (42.0 + sn*34.0)*fire_t) * ao
fb = (fb*(1.0 - fire_t) + (72.0 + sn*24.0)*fire_t) * ao
Image.fromarray(np.clip(np.stack([fr, fg, fb], axis=-1), 0, 255).astype(np.uint8), "RGB").save({hair_frostfire_png!r})
""")
    paint_hair_gradient_texture(hair_silver_crimson_png, "#CBD5E1", "#E11D48", halo_hex="#FFFFFF")
    with open(skin_json) as f:
        skin_rgb = tuple(json.load(f)["skin_rgb"])
    return {
        "face_png": face_png,
        "skin_rgb": skin_rgb,
        "skin_hex": "#{:02x}{:02x}{:02x}".format(*skin_rgb),
        "hair_crimson_png": hair_crimson_png,
        "hair_frostfire_png": hair_frostfire_png,
        "hair_silver_crimson_png": hair_silver_crimson_png,
    }


# =============================================================================
# Grafted Kaelen V-Jaw Head, Modular Hair Styles, Headgear & Vanguard Boots
# =============================================================================

def build_grafted_kaelen_head(
    head_data: dict,
    luffy_face_min: Vector,
    luffy_face_max: Vector,
    arm: bpy.types.Object,
    face_mat: bpy.types.Material,
    skull_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object, dict]:
    l_mn, l_mx = head_data["min"], head_data["max"]
    l_cx = 0.5 * (l_mn.x + l_mx.x)
    l_w, l_h = l_mx.x - l_mn.x, l_mx.z - l_mn.z

    t_cx = 0.5 * (luffy_face_min.x + luffy_face_max.x)
    t_w = luffy_face_max.x - luffy_face_min.x
    t_h = luffy_face_max.z - luffy_face_min.z

    sx = (t_w * 0.96) / l_w
    sy = sx * 1.02
    sz = (t_h * 0.98) / l_h
    target_chin_z = luffy_face_min.z + 0.004
    target_front_y = luffy_face_min.y + 0.006

    xformed = [
        Vector((t_cx + (p.x - l_cx) * sx, target_front_y + (p.y - l_mn.y) * sy, target_chin_z + (p.z - l_mn.z) * sz))
        for p in head_data["verts"]
    ]
    h_mn = Vector((min(p.x for p in xformed), min(p.y for p in xformed), min(p.z for p in xformed)))
    h_mx = Vector((max(p.x for p in xformed), max(p.y for p in xformed), max(p.z for p in xformed)))
    h_cx = 0.5 * (h_mn.x + h_mx.x)
    h_d = h_mx.y - h_mn.y
    h_h = h_mx.z - h_mn.z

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
    assign_single_bone_weight(face_obj, "Head_Face_038")

    bm_sk = bmesh.new()
    uv_sk = bm_sk.loops.layers.uv.new("UVMap")
    v_sk = add_ellipsoid(bm_sk, skull_center, Vector((rx, ry, rz)), u_seg=22, v_seg=14, uv_layer=uv_sk)
    min_back_y = h_mn.y + h_d * 0.48
    for v in v_sk:
        if v.co.y < min_back_y:
            v.co.y = min_back_y
        if v.co.z < skull_center.z:
            t = clamp01((skull_center.z - v.co.z) / rz)
            v.co.x = h_cx + (v.co.x - h_cx) * (1.0 - 0.24 * t)
    skull_obj = create_mesh_in_armature("Orig_Kaelen_InnerSkull", bm_sk, arm, skull_mat, smooth=True)
    assign_single_bone_weight(skull_obj, "Head_Face_038")

    hm = {
        "min": h_mn,
        "max": h_mx,
        "cx": h_cx,
        "w": h_mx.x - h_mn.x,
        "d": h_mx.y - h_mn.y,
        "h": h_mx.z - h_mn.z,
        "eye_z": h_mn.z + (h_mx.z - h_mn.z) * 0.525,
        "brow_z": h_mn.z + (h_mx.z - h_mn.z) * 0.59,
        "hairline_z": h_mn.z + (h_mx.z - h_mn.z) * 0.78,
        "skull_center": skull_center,
        "skull_r": Vector((rx, ry, rz)),
    }
    return face_obj, skull_obj, hm


def build_kaelen_hair(
    hm: dict,
    arm: bpy.types.Object,
    hair_mat: bpy.types.Material,
    mode: str = "full_tempest",
    gold_mat: bpy.types.Material | None = None,
    crimson_mat: bpy.types.Material | None = None,
    hat_cap_z: float | None = None,
) -> list[bpy.types.Object]:
    """Build Kaelen's 3D diamond-crescent anime hair in outfit-specific modes:
      - 'full_tempest': signature 27-spike multi-tiered tempest hair + parted bangs + wolf-cut locks
      - 'hat_locks': parted bangs + wolf-cut cheek locks + low swept-out nape/side locks fitted strictly under fedora/helmet
      - 'ronin_ponytail': spiky bangs + wolf-cut locks + swept crown + high samurai ponytail w/ gold-crimson hair cuff
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    cx = hm["cx"]
    sc = hm["skull_center"]
    hz = hm["hairline_z"]
    fy = hm["min"].y
    hw = hm["w"] * 0.5
    sr = hm["skull_r"]
    cap_z = hat_cap_z

    def add_spike(ctrl_pts: list[tuple[float, float, float]], w_root: float, w_mid: float,
                  d_mid: float, out_dir: Vector, crescent: float = 0.34) -> None:
        raw_pts = []
        for x, y, z in ctrl_pts:
            zc = min(z, cap_z) if cap_z is not None else z
            raw_pts.append(Vector((cx + x, y, zc)))
        pts = catmull_rom(raw_pts, samples_per_seg=4)
        n = len(pts)
        widths, depths = [], []
        for i in range(n):
            t = i / float(n - 1)
            if t < 0.28:
                wt = w_root + (w_mid - w_root) * (t / 0.28)
            else:
                u = (t - 0.28) / 0.72
                wt = w_mid * (1.0 - u ** 1.45)
            dt = d_mid * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.9))
            widths.append(max(0.0008, wt))
            depths.append(max(0.0008, dt))
        add_lofted_ribbon(bm, uv_layer, pts, widths, depths, out_dir, n_sides=8, crescent=crescent, cap_tip=True)

    # 1. Hair crown dome base (clipped below hat_cap_z when wearing fedora or gladiator helm!)
    dome_z = (sc.z + 0.012) if mode == "hat_locks" else (sc.z + 0.036)
    dome_rz = (sr.z * 0.74) if mode == "hat_locks" else (sr.z * 0.96)
    dome_rx = (sr.x * 0.94) if mode == "hat_locks" else (sr.x * 1.12)
    dome_verts = add_ellipsoid(
        bm,
        Vector((cx, fy + hm["d"] * 0.94, dome_z)),
        Vector((dome_rx, hm["d"] * 0.58, dome_rz)),
        u_seg=24, v_seg=14, uv_layer=uv_layer,
    )
    min_dome_y = fy + hm["d"] * 0.50
    for dv in dome_verts:
        if dv.co.z < hz + 0.016 and dv.co.y < min_dome_y:
            dv.co.y = min_dome_y
        if cap_z is not None and dv.co.z > cap_z - 0.006:
            dv.co.z = cap_z - 0.006

    # 2. Asymmetric dynamic Shonen forehead bangs (parted cleanly above fierce brows!)
    z_bang_root = min(hz + 0.036, (cap_z - 0.010) if cap_z else (hz + 0.036))
    bang_specs = [
        ([(-0.010, fy + 0.022, z_bang_root), (-0.028, fy - 0.004, hz + 0.008), (-0.044, fy - 0.006, hm["brow_z"] + 0.018)], 0.019, 0.022, 0.011, Vector((-0.18, -0.97, 0.10))),
        ([( 0.012, fy + 0.022, z_bang_root), ( 0.034, fy - 0.004, hz + 0.010), ( 0.054, fy - 0.005, hm["brow_z"] + 0.021)], 0.019, 0.022, 0.011, Vector(( 0.22, -0.96, 0.10))),
        ([(-0.038, fy + 0.024, z_bang_root), (-0.088, fy + 0.008, hz + 0.004), (-0.122, fy + 0.030, hm["eye_z"] + 0.008)], 0.022, 0.026, 0.013, Vector((-0.58, -0.80, 0.10))),
        ([( 0.040, fy + 0.024, z_bang_root), ( 0.090, fy + 0.008, hz + 0.006), ( 0.126, fy + 0.032, hm["eye_z"] + 0.010)], 0.022, 0.026, 0.013, Vector(( 0.58, -0.80, 0.10))),
    ]
    for ctrl, wr, wm, dm, od in bang_specs:
        add_spike(ctrl, wr, wm, dm, od)

    # 3. Sharp cheek-framing wolf-cut temple sideburns framing Kaelen's V-jawline!
    for s in (-1, 1):
        add_spike([
            (s * 0.086, fy + 0.042, min(hz + 0.018, (cap_z - 0.012) if cap_z else (hz + 0.018))),
            (s * 0.120, fy + 0.038, hm["eye_z"] - 0.010),
            (s * 0.124, fy + 0.048, hm["min"].z + 0.052),
            (s * 0.104, fy + 0.056, hm["min"].z - 0.012),
        ], 0.023, 0.029, 0.014, Vector((s * 0.86, -0.48, 0.05)))
        add_spike([
            (s * 0.098, fy + 0.082, min(hz + 0.012, (cap_z - 0.015) if cap_z else (hz + 0.012))),
            (s * 0.148, fy + 0.098, hm["eye_z"] + 0.010),
            (s * 0.184, fy + 0.126, hm["eye_z"] - 0.028),
        ], 0.026, 0.033, 0.016, Vector((s * 0.94, -0.15, 0.12)))

    created: list[bpy.types.Object] = []

    if mode == "hat_locks":
        # Low flared side & rear wolf-cut locks emerging cleanly below fedora/helmet rim!
        rim_z = (cap_z - 0.024) if cap_z is not None else (hz - 0.010)
        for i in range(11):
            frac = (i / 10.0) * 2.0 - 1.0
            ang = frac * math.radians(96)
            rx0 = math.sin(ang) * (sr.x * 0.86)
            ry_off = math.cos(ang * 0.55) * (sr.y * 0.72)
            flare = 0.095 + 0.025 * abs(frac)
            add_spike([
                (rx0 * 0.82, sc.y + ry_off * 0.88, rim_z),
                (rx0 + math.sin(ang) * flare * 0.58, sc.y + ry_off + 0.062, rim_z - 0.042),
                (rx0 + math.sin(ang) * flare, sc.y + ry_off + 0.118, rim_z - 0.095),
            ], 0.030, 0.038, 0.019, Vector((math.sin(ang) * 0.75, 0.65, -0.15)))
    elif mode == "ronin_ponytail":
        # Swept-up samurai crown spikes converging toward high ponytail knot + dramatic 11-spike Ronin Ponytail!
        crown_z = hm["max"].z + 0.006
        knot_c = Vector((cx, sc.y + sr.y * 0.55, crown_z + 0.065))
        for i in range(7):
            frac = (i / 6.0) * 2.0 - 1.0
            ang = frac * math.radians(72)
            sx0 = math.sin(ang) * (hw * 0.60)
            sy0 = sc.y - 0.005 + abs(frac) * 0.030
            add_spike([
                (sx0 * 0.7, sy0, crown_z - 0.026),
                (sx0 * 0.45, sy0 + 0.055, crown_z + 0.038),
                (sx0 * 0.20, knot_c.y - 0.010, knot_c.z - 0.005),
            ], 0.034, 0.040, 0.020, Vector((math.sin(ang) * 0.5, 0.45, 0.75)))

        # High billowing wild Ronin Samurai Ponytail cascading up and back!
        for i in range(11):
            ang = (i / 11.0) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            lift = 0.125 + 0.045 * max(0.0, sa) + (0.020 if i % 2 == 0 else -0.008)
            spread_x = ca * (0.125 + 0.025 * (i % 2))
            back_y = 0.195 + 0.055 * (1.0 - abs(ca))
            drop_z = lift - 0.065 - 0.075 * max(0.0, -sa)
            add_spike([
                (ca * 0.018, knot_c.y, knot_c.z),
                (spread_x * 0.52, knot_c.y + back_y * 0.46, knot_c.z + lift),
                (spread_x, knot_c.y + back_y, knot_c.z + drop_z),
            ], 0.034, 0.046, 0.024, Vector((ca * 0.65, 0.55, 0.45)))

        # Nape wolf-cut locks
        for i in range(7):
            frac = (i / 6.0) * 2.0 - 1.0
            ang = frac * math.radians(56)
            rx0 = math.sin(ang) * (sr.x * 0.74)
            ry0 = sc.y + sr.y * 0.84
            z0 = hm["min"].z + 0.072
            add_spike([
                (rx0, ry0 - 0.015, z0 + 0.032),
                (rx0 * 1.30, ry0 + 0.045, z0 - 0.015),
                (rx0 * 1.55, ry0 + 0.088, z0 - 0.052),
            ], 0.028, 0.034, 0.017, Vector((math.sin(ang) * 0.6, 0.85, -0.15)))

        if gold_mat is not None and crimson_mat is not None:
            bm_cuff = bmesh.new()
            bm_rib = bmesh.new()
            c_ring = [
                knot_c + Vector((0.036 * math.cos(2*math.pi*k/18), 0.036 * math.sin(2*math.pi*k/18) * 0.65, 0.015 * math.sin(2*math.pi*k/18)))
                for k in range(18)
            ]
            add_tube(bm_cuff, c_ring, [0.012] * 18, n_sides=10, closed=True)
            uv_r = bm_rib.loops.layers.uv.new("UVMap")
            for s in (-1, 1):
                rp = catmull_rom([
                    knot_c + Vector((0, 0.020, -0.010)),
                    knot_c + Vector((s * 0.048, 0.075, -0.065)),
                    knot_c + Vector((s * 0.088, 0.135, -0.165)),
                ], 4)
                nr = len(rp)
                add_lofted_ribbon(bm_rib, uv_r, rp, [0.018*(1.0-0.6*k/(nr-1)) for k in range(nr)], [0.004]*nr, Vector((s*0.3, 0.95, 0.1)), n_sides=6)
            co = create_mesh_in_armature("Orig_Kaelen_PonytailGoldCuff", bm_cuff, arm, gold_mat, smooth=True)
            ro = create_mesh_in_armature("Orig_Kaelen_PonytailRibbon", bm_rib, arm, crimson_mat, smooth=True)
            assign_single_bone_weight(co, "Head_Face_038")
            assign_single_bone_weight(ro, "Head_Face_038")
            created.extend([co, ro])
    else:
        # Full signature Kaelen v4 27-spike multi-tiered Shonen Tempest Hair!
        crown_z = hm["max"].z + 0.008
        for i in range(9):
            frac = (i / 8.0) * 2.0 - 1.0
            ang = frac * math.radians(78)
            sx0 = math.sin(ang) * (hw * 0.62)
            sy0 = sc.y - 0.010 + abs(frac) * 0.035
            lift = 0.155 - 0.032 * abs(frac) + (0.022 if i % 2 == 0 else -0.008)
            flare_x = math.sin(ang) * (0.145 + (0.025 if i % 2 == 1 else 0.0))
            back_y = 0.115 + 0.045 * (1.0 - abs(frac))
            add_spike([
                (sx0 * 0.65, sy0, crown_z - 0.028),
                (sx0 + flare_x * 0.52, sy0 + back_y * 0.42, crown_z + lift * 0.64),
                (sx0 + flare_x, sy0 + back_y, crown_z + lift),
            ], 0.038, 0.048, 0.026, Vector((math.sin(ang) * 0.75, 0.45, 0.55)))

        for i in range(11):
            frac = (i / 10.0) * 2.0 - 1.0
            ang = frac * math.radians(102)
            rx0 = math.sin(ang) * (sr.x * 0.94)
            ry_off = math.cos(ang * 0.55) * (sr.y * 0.72)
            z0 = sc.z + 0.045 - 0.015 * abs(frac)
            flare = 0.148 + (0.024 if i % 2 == 0 else -0.010)
            dz = 0.062 - 0.038 * (1.0 - abs(frac)) + (0.018 if i % 3 == 0 else 0.0)
            add_spike([
                (rx0 * 0.85, sc.y + ry_off * 0.88, z0),
                (rx0 + math.sin(ang) * flare * 0.58, sc.y + ry_off + 0.075, z0 + dz * 0.65),
                (rx0 + math.sin(ang) * flare, sc.y + ry_off + 0.155, z0 + dz),
            ], 0.036, 0.046, 0.024, Vector((math.sin(ang), 0.55, 0.25)))

        for i in range(7):
            frac = (i / 6.0) * 2.0 - 1.0
            ang = frac * math.radians(58)
            rx0 = math.sin(ang) * (sr.x * 0.76)
            ry0 = sc.y + sr.y * 0.86
            z0 = hm["min"].z + 0.075
            add_spike([
                (rx0, ry0 - 0.015, z0 + 0.035),
                (rx0 * 1.35, ry0 + 0.048, z0 - 0.015),
                (rx0 * 1.65, ry0 + 0.095, z0 - 0.052),
            ], 0.030, 0.036, 0.018, Vector((math.sin(ang) * 0.6, 0.85, -0.15)))

    hair_obj = create_mesh_in_armature("Orig_Kaelen_Hair", bm, arm, hair_mat, smooth=True)
    assign_single_bone_weight(hair_obj, "Head_Face_038")
    return [hair_obj] + created


def attach_kaelen_aero_goggles(
    hm: dict,
    arm: bpy.types.Object,
    frame_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    lens_mat: bpy.types.Material,
    tail_mat: bpy.types.Material | None = None,
) -> bpy.types.Object:
    """Attach Kaelen's signature sculpted Tempest Aero-Goggles perched high on his forehead."""
    cx = hm["cx"]
    hz = hm["hairline_z"]
    fy = hm["min"].y
    sr = hm["skull_r"]

    bm_g = bmesh.new()
    bm_gold = bmesh.new()
    bm_lens = bmesh.new()

    g_z = hz + 0.054
    g_cy = fy + hm["d"] * 0.80
    g_rx = sr.x * 1.18
    g_ry = hm["d"] * 0.78

    strap_pts = [
        Vector((cx + g_rx * math.sin(a), g_cy - g_ry * math.cos(a), g_z + 0.014 * math.sin(abs(a))))
        for a in (math.radians(deg) for deg in range(0, 360, 12))
    ]
    add_tube(bm_g, strap_pts, [0.014] * len(strap_pts), n_sides=10, closed=True, rx_scale=0.55, ry_scale=1.35)

    for s in (-1, 1):
        ang_c = s * math.radians(20)
        lc = Vector((cx + (g_rx + 0.014) * math.sin(ang_c), g_cy - (g_ry + 0.014) * math.cos(ang_c), g_z + 0.008))
        nrm = Vector((math.sin(ang_c) * 0.45, -math.cos(ang_c), 0.22)).normalized()
        right_v = Vector((math.cos(ang_c), math.sin(ang_c) * 0.45, 0.0)).normalized()
        up_v = nrm.cross(right_v).normalized()

        rim_ring = [
            lc + right_v * (0.048 * math.cos(2 * math.pi * k / 20)) + up_v * (0.036 * math.sin(2 * math.pi * k / 20))
            for k in range(20)
        ]
        add_tube(bm_gold, rim_ring, [0.0085] * 20, n_sides=10, closed=True)
        add_tube(bm_g, [lc - nrm * 0.018, lc + nrm * 0.004], [0.044, 0.046], n_sides=18, cap_ends=True)
        add_ellipsoid(
            bm_lens,
            lc + nrm * 0.003,
            Vector((0.042, 0.012, 0.031)),
            rot_euler=(math.radians(-12), 0.0, -ang_c * 0.45),
            u_seg=16, v_seg=10,
        )

    br_0 = Vector((cx - 0.018, g_cy - g_ry - 0.016, g_z + 0.008))
    br_1 = Vector((cx + 0.018, g_cy - g_ry - 0.016, g_z + 0.008))
    add_tube(bm_gold, [br_0, br_1], [0.0075, 0.0075], n_sides=8, cap_ends=True)

    g_strap_obj = create_mesh_in_armature("Orig_Kaelen_GoggleFrame", bm_g, arm, frame_mat, smooth=True)
    g_gold_obj = create_mesh_in_armature("Orig_Kaelen_GoggleGold", bm_gold, arm, gold_mat, smooth=True)
    g_lens_obj = create_mesh_in_armature("Orig_Kaelen_GoggleLens", bm_lens, arm, lens_mat, smooth=True)
    for go in (g_strap_obj, g_gold_obj, g_lens_obj):
        assign_single_bone_weight(go, "Head_Face_038")

    if tail_mat is not None:
        bm_tail = bmesh.new()
        knot_p = Vector((cx, g_cy + g_ry + 0.016, g_z + 0.006))
        add_ellipsoid(bm_tail, knot_p, Vector((0.022, 0.018, 0.020)), u_seg=12, v_seg=8)
        uv_t = bm_tail.loops.layers.uv.new("UVMap")
        for s in (-1, 1):
            t_pts = catmull_rom([
                knot_p,
                knot_p + Vector((s * 0.045, 0.055, -0.045)),
                knot_p + Vector((s * 0.085, 0.105, -0.135)),
                knot_p + Vector((s * 0.115, 0.145, -0.245)),
            ], 4)
            nt = len(t_pts)
            add_lofted_ribbon(
                bm_tail, uv_t, t_pts,
                [0.022 * (1.0 - 0.65 * (i / (nt - 1))) for i in range(nt)],
                [0.005 * (1.0 - 0.60 * (i / (nt - 1))) for i in range(nt)],
                Vector((s * 0.3, 0.95, 0.1)), n_sides=6, crescent=0.15, cap_tip=True,
            )
        t_obj = create_mesh_in_armature("Orig_Kaelen_HeadbandTails", bm_tail, arm, tail_mat, smooth=True)
        assign_single_bone_weight(t_obj, "Head_Face_038")

    return g_strap_obj


def attach_kaelen_cyber_hud_visor(
    hm: dict,
    arm: bpy.types.Object,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    with_temple_pods: bool = True,
) -> bpy.types.Object:
    """Sleek twin-rail glowing cyan/gold HUD Cyber-Visor framing Kaelen's blazing golden eyes cleanly!"""
    cx = hm["cx"]
    fy = hm["min"].y
    cy = fy + hm["d"] * 0.62
    rx = hm["w"] * 0.56
    ry = hm["d"] * 0.66
    brow_z = hm["brow_z"] + 0.014
    cheek_z = hm["eye_z"] - 0.028

    bm_gold = bmesh.new()
    bm_glow = bmesh.new()
    bm_dark = bmesh.new()

    # Swept upper brow winged gold & glowing cyan energy rail
    up_pts = [
        Vector((cx + rx * math.sin(a), cy - ry * math.cos(a) - 0.012, brow_z + 0.010 * (1.0 - math.cos(a * 1.4))))
        for a in (math.radians(d) for d in range(-78, 79, 10))
    ]
    add_tube(bm_gold, [p + Vector((0, 0, 0.009)) for p in up_pts], [0.0068] * len(up_pts), n_sides=8, cap_ends=True)
    add_tube(bm_glow, up_pts, [0.0085] * len(up_pts), n_sides=10, cap_ends=True, rx_scale=0.45, ry_scale=1.25)

    # Outer temple & lower-cheek glowing holo HUD brackets (leaving eyes 100% open & readable!)
    for s in (-1, 1):
        low_pts = catmull_rom([
            Vector((cx + s * rx * 0.34, fy - 0.010, cheek_z - 0.002)),
            Vector((cx + s * rx * 0.74, cy - ry * 0.72 - 0.012, cheek_z + 0.004)),
            Vector((cx + s * rx * 0.99, cy - ry * 0.22 - 0.008, brow_z + 0.012)),
        ], 4)
        add_tube(bm_glow, low_pts, [0.0052] * len(low_pts), n_sides=8, cap_ends=True)
        if with_temple_pods:
            pod_p = Vector((cx + s * rx * 1.02, cy - ry * 0.16, brow_z + 0.008))
            add_bevel_box_bm(bm_dark, pod_p, (0.018, 0.038, 0.032), bevel=0.004)
            add_tube(
                bm_gold,
                [pod_p, pod_p + Vector((s * 0.028, 0.065, 0.038))],
                [0.008, 0.002],
                n_sides=6,
                cap_ends=True,
            )

    # Center forehead astral diamond emitter
    add_ellipsoid(bm_glow, Vector((cx, fy - 0.014, brow_z + 0.018)), Vector((0.013, 0.007, 0.016)), u_seg=12, v_seg=8)

    o_glow = create_mesh_in_armature("Orig_Kaelen_VisorGlow", bm_glow, arm, glow_mat, smooth=True)
    o_gold = create_mesh_in_armature("Orig_Kaelen_VisorGold", bm_gold, arm, gold_mat, smooth=True)
    assign_single_bone_weight(o_glow, "Head_Face_038")
    assign_single_bone_weight(o_gold, "Head_Face_038")
    if len(bm_dark.faces) > 0:
        o_dark = create_mesh_in_armature("Orig_Kaelen_VisorPods", bm_dark, arm, dark_mat, smooth=True)
        assign_single_bone_weight(o_dark, "Head_Face_038")
    else:
        bm_dark.free()
    return o_gold


def attach_dragon_horn_runic_crown(
    hm: dict,
    arm: bpy.types.Object,
    gold_mat: bpy.types.Material,
    obsidian_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Sculpted Jotunheim Runelord Gold Diadem + Twin Swept-Back Obsidian-Gold Dragon Horns over Kaelen's spiky hair!"""
    cx = hm["cx"]
    fy = hm["min"].y
    cy = fy + hm["d"] * 0.72
    rx = hm["w"] * 0.58
    ry = hm["d"] * 0.74
    cz = hm["hairline_z"] + 0.034

    bm_gold = bmesh.new()
    bm_obs = bmesh.new()
    bm_glow = bmesh.new()

    # Royal jagged runic circlet seated cleanly across upper forehead & temples
    c_pts = [
        Vector((cx + rx * math.sin(a), cy - ry * math.cos(a), cz + 0.012 * math.cos(a * 2.0)))
        for a in (math.radians(d) for d in range(-118, 119, 10))
    ]
    add_tube(bm_gold, c_pts, [0.011] * len(c_pts), n_sides=10, cap_ends=True)
    # Center Jotun runic crest spire + blazing crimson-amber rune crystal
    add_tube(
        bm_gold,
        [Vector((cx, cy - ry - 0.008, cz - 0.016)), Vector((cx, cy - ry - 0.016, cz + 0.068))],
        [0.022, 0.003],
        n_sides=6,
        cap_ends=True,
    )
    add_ellipsoid(bm_glow, Vector((cx, cy - ry - 0.016, cz + 0.016)), Vector((0.016, 0.009, 0.022)), u_seg=12, v_seg=8)

    # Twin majestic swept-back ridged dragon horns with gold base collars & glowing rune rings!
    for s in (-1, 1):
        h_ctrl = [
            Vector((cx + s * rx * 0.74, cy - ry * 0.58, cz + 0.012)),
            Vector((cx + s * rx * 1.42, cy - ry * 0.25, cz + 0.088)),
            Vector((cx + s * rx * 1.82, cy + ry * 0.22, cz + 0.215)),
            Vector((cx + s * rx * 1.56, cy + ry * 0.62, cz + 0.345)),
        ]
        sp = catmull_rom(h_ctrl, 5)
        ns = len(sp)
        rads = [0.038 * ((1.0 - i / float(ns - 1)) ** 0.85) + 0.002 for i in range(ns)]
        add_tube(bm_obs, sp, rads, n_sides=12, cap_ends=True)
        # Ornate gold base socket & 2 gold runic horn bands
        add_tube(bm_gold, sp[: max(3, ns // 4)], [r * 1.14 for r in rads[: max(3, ns // 4)]], n_sides=12, cap_ends=True)
        for idx_r in (ns // 3, (ns * 3) // 5):
            p_r = sp[idx_r]
            t_v = (sp[min(ns - 1, idx_r + 1)] - sp[max(0, idx_r - 1)]).normalized()
            u_v = t_v.cross(Vector((0, 0, 1))).normalized()
            v_v = t_v.cross(u_v).normalized()
            rr = rads[idx_r] * 1.15
            ring = [p_r + u_v * (rr * math.cos(2*math.pi*k/14)) + v_v * (rr * math.sin(2*math.pi*k/14)) for k in range(14)]
            add_tube(bm_gold, ring, [0.0052] * 14, n_sides=8, closed=True)

    o_gold = create_mesh_in_armature("Orig_Jotun_CrownGold", bm_gold, arm, gold_mat, smooth=True)
    o_obs = create_mesh_in_armature("Orig_Jotun_DragonHorns", bm_obs, arm, obsidian_mat, smooth=True)
    o_glow = create_mesh_in_armature("Orig_Jotun_CrownGem", bm_glow, arm, glow_mat, smooth=True)
    for o in (o_gold, o_obs, o_glow):
        assign_single_bone_weight(o, "Head_Face_038")
    return o_obs


def attach_ronin_forehead_gold_crest(
    hm: dict,
    arm: bpy.types.Object,
    gold_mat: bpy.types.Material,
    band_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Sculpted Cloudblade Ronin forehead hachimaki + winged gold crescent crest."""
    cx = hm["cx"]
    fy = hm["min"].y
    cy = fy + hm["d"] * 0.74
    rx = hm["w"] * 0.54
    ry = hm["d"] * 0.76
    bz = hm["hairline_z"] + 0.012

    bm_band = bmesh.new()
    bm_gold = bmesh.new()
    bm_glow = bmesh.new()

    b_pts = [Vector((cx + rx * math.sin(a), cy - ry * math.cos(a), bz)) for a in (math.radians(d) for d in range(0, 360, 12))]
    add_tube(bm_band, b_pts, [0.011] * len(b_pts), n_sides=10, closed=True, rx_scale=0.45, ry_scale=1.4)

    # Front gold plate + twin sweeping crescent horns
    fc = Vector((cx, cy - ry - 0.008, bz + 0.004))
    add_bevel_box_bm(bm_gold, fc, (0.066, 0.012, 0.024), bevel=0.003)
    for s in (-1, 1):
        cr = catmull_rom([
            fc + Vector((s * 0.012, -0.004, 0.004)),
            fc + Vector((s * 0.056, 0.002, 0.026)),
            fc + Vector((s * 0.088, 0.016, 0.062)),
        ], 4)
        nc = len(cr)
        add_tube(bm_gold, cr, [0.009 * (1.0 - 0.82 * (i / (nc - 1))) for i in range(nc)], n_sides=8, cap_ends=True)
    add_ellipsoid(bm_glow, fc + Vector((0, -0.006, 0.004)), Vector((0.012, 0.006, 0.012)), u_seg=12, v_seg=8)

    ob = create_mesh_in_armature("Orig_Ronin_Hachimaki", bm_band, arm, band_mat, smooth=True)
    og = create_mesh_in_armature("Orig_Ronin_GoldCrest", bm_gold, arm, gold_mat, smooth=True)
    oc = create_mesh_in_armature("Orig_Ronin_CrestGem", bm_glow, arm, glow_mat, smooth=True)
    for o in (ob, og, oc):
        assign_single_bone_weight(o, "Head_Face_038")
    return og


def build_vanguard_armored_boots(
    arm: bpy.types.Object,
    boot_mat: bpy.types.Material,
    plate_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Build knee-high Vanguard Armored Battle Boots planted flat at Z = 0.000 using bone-relative XY!"""
    boots: list[bpy.types.Object] = []
    for sgn, calf_bn, heel_bn, toe_bn, lbl in (
        (1.0, "LLeg_Calf_094", "LFoot_Heel_095", "LFoot_Toe_096", "L"),
        (-1.0, "RLeg_Calf_0109", "RFoot_Heel_0110", "RFoot_Toe_0111", "R"),
    ):
        calf_p = arm.matrix_world @ arm.data.bones[calf_bn].head_local
        heel_p = arm.matrix_world @ arm.data.bones[heel_bn].head_local
        cx_leg = calf_p.x
        yc_base = heel_p.y  # ~0.065 on standard rig, ~-0.064 on onigashima_cape!

        bm_boot = bmesh.new()
        bm_plate = bmesh.new()
        bm_gold = bmesh.new()

        shaft_levels = [
            (0.075, cx_leg, yc_base - 0.020, 0.068, 0.082),
            (0.145, cx_leg, yc_base - 0.009, 0.064, 0.072),
            (0.245, cx_leg, yc_base - 0.003, 0.070, 0.076),
            (0.385, cx_leg, yc_base + 0.001, 0.082, 0.086),
            (0.515, cx_leg, yc_base + 0.001, 0.088, 0.092),
            (0.560, cx_leg, yc_base + 0.000, 0.094, 0.098),
        ]
        n_seg = 24
        rings = []
        for z, xc, yc, rx, ry in shaft_levels:
            ring = [bm_boot.verts.new(Vector((xc + rx * math.cos(2*math.pi*s/n_seg), yc + ry * math.sin(2*math.pi*s/n_seg), z))) for s in range(n_seg)]
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_boot.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        c_top = bm_boot.verts.new(Vector((cx_leg, yc_base, 0.562)))
        for s in range(n_seg):
            bm_boot.faces.new((rings[-1][s], rings[-1][(s + 1) % n_seg], c_top))

        foot_levels = [
            (0.000, cx_leg, yc_base - 0.097, 0.068, 0.168),
            (0.024, cx_leg, yc_base - 0.097, 0.071, 0.172),
            (0.055, cx_leg, yc_base - 0.093, 0.066, 0.162),
            (0.095, cx_leg, yc_base - 0.070, 0.060, 0.125),
            (0.122, cx_leg, yc_base - 0.033, 0.052, 0.082),
        ]
        f_rings = []
        for z, xc, yc, rx, ry in foot_levels:
            ring = []
            for s in range(n_seg):
                ang = 2.0 * math.pi * s / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                taper_x = 0.82 if sa < -0.3 else 1.0
                ring.append(bm_boot.verts.new(Vector((xc + rx * ca * taper_x, yc + ry * sa, z))))
            f_rings.append(ring)
        for r0, r1 in zip(f_rings, f_rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_boot.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        c_bot = bm_boot.verts.new(Vector((cx_leg, yc_base - 0.097, 0.000)))
        for s in range(n_seg):
            bm_boot.faces.new((f_rings[0][(s + 1) % n_seg], f_rings[0][s], c_bot))
        c_ftop = bm_boot.verts.new(Vector((cx_leg, yc_base - 0.033, 0.124)))
        for s in range(n_seg):
            bm_boot.faces.new((f_rings[-1][s], f_rings[-1][(s + 1) % n_seg], c_ftop))

        shin_spine = [
            Vector((cx_leg, yc_base - 0.080, 0.18)),
            Vector((cx_leg, yc_base - 0.087, 0.34)),
            Vector((cx_leg, yc_base - 0.097, 0.54)),
        ]
        add_tube(bm_plate, catmull_rom(shin_spine, 3), [0.036] * 7, n_sides=10, cap_ends=True, rx_scale=1.45, ry_scale=0.38)
        add_ellipsoid(bm_plate, Vector((cx_leg, yc_base - 0.190, 0.046)), Vector((0.056, 0.066, 0.038)), u_seg=16, v_seg=10)

        for z_g, rx_g, ry_g, yc_g in (
            (0.558, 0.095, 0.099, yc_base),
            (0.365, 0.084, 0.088, yc_base + 0.001),
            (0.165, 0.067, 0.075, yc_base - 0.009),
        ):
            gr = [Vector((cx_leg + rx_g * math.cos(2*math.pi*s/20), yc_g + ry_g * math.sin(2*math.pi*s/20), z_g)) for s in range(20)]
            add_tube(bm_gold, gr, [0.0075] * 20, n_sides=8, closed=True)
            add_bevel_box_bm(bm_gold, Vector((cx_leg + sgn * rx_g, yc_g, z_g)), (0.012, 0.024, 0.022), bevel=0.003)

        boot_main = create_mesh_in_armature(f"Orig_Kaelen_Boot_{lbl}", bm_boot, arm, boot_mat, smooth=True)
        boot_plate = create_mesh_in_armature(f"Orig_Kaelen_BootPlate_{lbl}", bm_plate, arm, plate_mat, smooth=True)
        boot_gold = create_mesh_in_armature(f"Orig_Kaelen_BootGold_{lbl}", bm_gold, arm, gold_mat, smooth=True)

        def boot_w_fn(wp: Vector, _i: int, cb=calf_bn, hb=heel_bn, tb=toe_bn, y0=yc_base) -> dict[str, float]:
            f_calf = clamp01((wp.z - 0.16) / 0.10)
            f_toe = clamp01(((y0 - 0.160) - wp.y) / 0.10) * clamp01((0.12 - wp.z) / 0.09) * 0.65
            f_heel = max(0.0, 1.0 - f_calf - f_toe)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        for bo in (boot_main, boot_plate, boot_gold):
            assign_analytic_weights(bo, boot_w_fn)
        boots.append(boot_main)
    return boots


def taper_trousers_and_trim_shins_for_boots(by_name: dict[str, bpy.types.Object], arm: bpy.types.Object, cx: float) -> None:
    """Taper puffy Luffy shorts cuff into sleek combat trousers and trim bare shins at z=0.44 inside boots."""
    o6 = by_name.get("Object_6")
    l_th = arm.matrix_world @ arm.data.bones["LLeg_Thigh_092"].head_local
    r_th = arm.matrix_world @ arm.data.bones["RLeg_Thigh_0108"].head_local
    pelv_p = arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local

    if o6 is not None:
        mw6, inv6 = o6.matrix_world, o6.matrix_world.inverted()
        bm6 = bmesh.new()
        bm6.from_mesh(o6.data)
        cuff_verts = []
        for v in bm6.verts:
            wp = mw6 @ v.co
            if wp.z < 1.04:
                cuff_verts.append(v)
                ax = l_th.x if wp.x > cx else r_th.x
                ay = l_th.y if wp.x > cx else r_th.y
                dx, dy = wp.x - ax, wp.y - ay
                rad = math.hypot(dx, dy)
                if rad > 1e-4:
                    target_r = min(rad, 0.096)
                    sc = (rad * 0.15 + target_r * 0.85) / rad
                    wp.x = ax + dx * sc
                    wp.y = ay + dy * sc
                v.co = inv6 @ wp
            elif 1.36 <= wp.z <= 1.53:
                ay = pelv_p.y + 0.012
                dx, dy = wp.x - cx, wp.y - ay
                er = math.hypot(dx / 0.200, dy / 0.145)
                if er > 1.0:
                    wp.x = cx + dx / er
                    wp.y = ay + dy / er
                    v.co = inv6 @ wp
        if cuff_verts:
            bmesh.ops.smooth_vert(bm6, verts=cuff_verts, factor=0.65, use_axis_x=True, use_axis_y=True, use_axis_z=False)
        bm6.to_mesh(o6.data)
        bm6.free()

    for leg_nm, calf_bn in (("Object_20", "LLeg_Calf_094"), ("Object_29", "RLeg_Calf_0109")):
        lo = by_name.get(leg_nm)
        if lo is None:
            continue
        cp = arm.matrix_world @ arm.data.bones[calf_bn].head_local
        bisect_and_trim_below_z(lo, 0.44)
        lmw, linv = lo.matrix_world, lo.matrix_world.inverted()
        for v in lo.data.vertices:
            wp = lmw @ v.co
            t = clamp01((0.62 - wp.z) / 0.18)
            wp.x = cp.x + (wp.x - cp.x) * (1.0 - 0.14 * t)
            wp.y = cp.y + (wp.y - cp.y) * (1.0 - 0.14 * t)
            v.co = linv @ wp
        if lo.data.uv_layers:
            for lp in lo.data.uv_layers[0].data:
                lp.uv = (0.86, 0.34)


def attach_forearm_bracers_and_obi_belt(
    arm: bpy.types.Object,
    by_name: dict[str, bpy.types.Object],
    cx: float,
    bracer_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    add_belt: bool = True,
) -> list[bpy.types.Object]:
    """Attach sculpted forearm combat bracers + optional royal obi belt & glowing buckle."""
    created: list[bpy.types.Object] = []
    if "Object_13" in by_name and "Object_22" in by_name:
        bm_cuff = bmesh.new()
        bm_cgold = bmesh.new()
        bm_cglow = bmesh.new()

        def slice_yz_and_r(pts_w: list[Vector], x_q: float, band: float = 0.032) -> tuple[float, float, float]:
            near = [p for p in pts_w if abs(p.x - x_q) <= band]
            if not near:
                near = sorted(pts_w, key=lambda p: abs(p.x - x_q))[:16]
            cy_s = sum(p.y for p in near) / len(near)
            cz_s = sum(p.z for p in near) / len(near)
            r_s = max(math.hypot(p.y - cy_s, p.z - cz_s) for p in near)
            return cy_s, cz_s, r_s

        for sgn, arm_key in ((1.0, "Object_13"), (-1.0, "Object_22")):
            ao = by_name[arm_key]
            a_pts = [ao.matrix_world @ v.co for v in ao.data.vertices]
            dxs = sorted(abs(p.x - cx) for p in a_pts)
            dx_in, dx_out = dxs[int(len(dxs) * 0.08)], dxs[int(len(dxs) * 0.92)]
            xb0 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.42)
            xbm = cx + sgn * (dx_in + (dx_out - dx_in) * 0.65)
            xb1 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.88)
            by0, bz0, br0 = slice_yz_and_r(a_pts, xb0)
            bym, bzm, brm = slice_yz_and_r(a_pts, xbm)
            by1, bz1, br1 = slice_yz_and_r(a_pts, xb1)
            rb0, rbm, rb1 = br0 + 0.013, brm + 0.013, br1 + 0.012
            add_tube(bm_cuff, [Vector((xb0, by0, bz0)), Vector((xbm, bym, bzm)), Vector((xb1, by1, bz1))], [rb0, rbm, rb1], n_sides=18, cap_ends=True)
            for xb_r, yc_r, zc_r, rr in ((xb0 + sgn * 0.006, by0, bz0, rb0 + 0.001), (xb1 - sgn * 0.006, by1, bz1, rb1 + 0.001)):
                wr = [Vector((xb_r, yc_r + rr * math.cos(2*math.pi*k/18), zc_r + rr * math.sin(2*math.pi*k/18))) for k in range(18)]
                add_tube(bm_cgold, wr, [0.0062] * 18, n_sides=8, closed=True)
            add_tube(
                bm_cglow,
                [Vector((xb0 + sgn * 0.018, by0 - rb0 * 0.74, bz0 + rb0 * 0.64)), Vector((xb1 - sgn * 0.018, by1 - rb1 * 0.74, bz1 + rb1 * 0.64))],
                [0.0050, 0.0046], n_sides=8, cap_ends=True,
            )

        co = create_mesh_in_armature("Orig_Kaelen_ArmBracers", bm_cuff, arm, bracer_mat, smooth=True)
        cg = create_mesh_in_armature("Orig_Kaelen_ArmGold", bm_cgold, arm, gold_mat, smooth=True)
        cl = create_mesh_in_armature("Orig_Kaelen_ArmGlow", bm_cglow, arm, glow_mat, smooth=True)
        for o in (co, cg, cl):
            transfer_weights_kdtree(o, [by_name["Object_13"], by_name["Object_22"]], k=6)
        created.append(co)

    if add_belt:
        pelv_p = arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local
        bm_belt = bmesh.new()
        bm_bgold = bmesh.new()
        bm_bglow = bmesh.new()
        for z_ring, r_add in ((1.405, 0.004), (1.448, 0.008), (1.488, 0.005)):
            ring = [
                Vector((cx + (0.214 + r_add) * math.cos(2*math.pi*k/30), pelv_p.y + 0.012 + (0.162 + r_add) * math.sin(2*math.pi*k/30), z_ring))
                for k in range(30)
            ]
            add_tube(bm_belt, ring, [0.024] * 30, n_sides=10, closed=True, rx_scale=0.62, ry_scale=1.15)
        for dz_g in (-0.024, 0.024):
            g_r = [Vector((cx + 0.224 * math.cos(2*math.pi*k/30), pelv_p.y + 0.012 + 0.170 * math.sin(2*math.pi*k/30), 1.446 + dz_g)) for k in range(30)]
            add_tube(bm_bgold, g_r, [0.0055] * 30, n_sides=8, closed=True)
        bk_c = Vector((cx, pelv_p.y - 0.166, 1.446))
        add_bevel_box_bm(bm_bgold, bk_c, (0.090, 0.024, 0.064), bevel=0.006)
        add_ellipsoid(bm_bglow, bk_c + Vector((0, -0.012, 0)), Vector((0.020, 0.008, 0.020)), u_seg=12, v_seg=8)

        bo = create_mesh_in_armature("Orig_Kaelen_ObiBelt", bm_belt, arm, bracer_mat, smooth=True)
        bg = create_mesh_in_armature("Orig_Kaelen_BeltGold", bm_bgold, arm, gold_mat, smooth=True)
        bl = create_mesh_in_armature("Orig_Kaelen_BeltGlow", bm_bglow, arm, glow_mat, smooth=True)
        for o in (bo, bg, bl):
            assign_analytic_weights(o, lambda _wp, _i: {"Body_Pelvis_05": 0.72, "Body_Belly_06": 0.28})
        created.append(bo)

    return created


def recenter_misaligned_bandai_overcoat(coat_obj: bpy.types.Object | None, arm: bpy.types.Object, cx: float) -> None:
    """Fix (+0.1075, +0.129) rest-pose offset on Bandai_Overcoat imported from onigashima_cape into post_ts suits."""
    if coat_obj is None or coat_obj.type != "MESH":
        return
    mw, inv = coat_obj.matrix_world, coat_obj.matrix_world.inverted()
    pts = [mw @ v.co for v in coat_obj.data.vertices]
    coat_cx = 0.5 * (min(p.x for p in pts) + max(p.x for p in pts))
    dx = cx - coat_cx
    if abs(dx) > 0.04:
        shift = Vector((dx, 0.129, 0.0))
        for v in coat_obj.data.vertices:
            v.co = inv @ ((mw @ v.co) + shift)
        coat_obj.data.update()


def attach_draped_overcoat_shoulder_regalia(
    arm: bpy.types.Object,
    coat_obj: bpy.types.Object,
    cx: float,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Attach sculpted 3D Imperial Gold Shoulder Epaulettes + Chest Clasp Chain onto Bandai Draped Overcoat!"""
    coat_obj.data.calc_loop_triangles()
    bvh = BVHTree.FromPolygons(
        [coat_obj.matrix_world @ v.co for v in coat_obj.data.vertices],
        [tuple(t.vertices) for t in coat_obj.data.loop_triangles],
    )
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local
    bm_g = bmesh.new()
    bm_glow = bmesh.new()

    clasp_pts = []
    for s in (-1, 1):
        ep_pts = []
        for te in (0.0, 0.35, 0.70, 1.0):
            ex = cx + s * (0.145 + 0.165 * te)
            ey = chest_p.y - 0.025 + 0.048 * te
            hit, _, _, _ = bvh.ray_cast(Vector((ex, ey, 2.38)), Vector((0, 0, -1)), 0.55)
            ez = (hit.z if hit is not None else 2.135) + 0.010
            ep_pts.append(Vector((ex, ey, ez)))
        sm = catmull_rom(ep_pts, 3)
        add_tube(bm_g, sm, [0.015] * len(sm), n_sides=10, cap_ends=True, rx_scale=1.55, ry_scale=0.45)

        # Front gold clasp medallion at coat collar corner
        cx_c = cx + s * 0.155
        hit_f, _, _, _ = bvh.ray_cast(Vector((cx_c, chest_p.y - 0.55, 2.02)), Vector((0, 1, 0)), 0.85)
        fy_c = (hit_f.y if hit_f is not None else (chest_p.y - 0.155)) - 0.010
        cp = Vector((cx_c, fy_c, 2.02))
        clasp_pts.append(cp)
        add_ellipsoid(bm_g, cp, Vector((0.026, 0.012, 0.026)), u_seg=14, v_seg=10)
        add_ellipsoid(bm_glow, cp + Vector((0, -0.006, 0)), Vector((0.015, 0.008, 0.015)), u_seg=12, v_seg=8)

    # Gold imperial chain sagging gracefully between left & right overcoat clasps
    mid_c = 0.5 * (clasp_pts[0] + clasp_pts[1]) + Vector((0.0, -0.022, -0.058))
    chain = catmull_rom([clasp_pts[0], mid_c, clasp_pts[1]], 5)
    add_tube(bm_g, chain, [0.0065] * len(chain), n_sides=8, cap_ends=True)

    og = create_mesh_in_armature("Orig_Kaelen_OvercoatRegaliaGold", bm_g, arm, gold_mat, smooth=True)
    ol = create_mesh_in_armature("Orig_Kaelen_OvercoatRegaliaGem", bm_glow, arm, glow_mat, smooth=True)
    for o in (og, ol):
        transfer_weights_kdtree(o, [coat_obj], k=6, fallback_bone="Body_Chest_07")
    return og


# =============================================================================
# Core Base-Body Texture Painter (Erases X-Scar, Harmonizes Skin, Recolors UV Masks)
# =============================================================================

def paint_kaelen_base_body_texture(
    src_img: bpy.types.Image,
    tag: str,
    skin_rgb: tuple[int, int, int],
    by_name: dict[str, bpy.types.Object],
    shirt_hex: str | None = None,
    lining_hex: str | None = None,
    trousers_hex: str | None = None,
    gloves_hex: str = "#161C2C",
    erase_cardigan_buttons: bool = True,
    shirt_stripe_col: tuple[int, int, int, int] | None = (240, 198, 72, 34),
) -> str:
    """Upscale outfit's base Luffy body texture to 2048px, erase X-scar, rebuild athletic cel abs/pecs,
    harmonize bare skin to Kaelen's exact face tone, and recolor masked garments cleanly -> 1024px PNG."""
    W = 2048
    odir = os.path.join(WORK_DIR, tag)
    os.makedirs(odir, exist_ok=True)
    src_png = save_blender_image_png(src_img, os.path.join(odir, "base_src.png"))
    out_png = os.path.join(odir, "base_kaelen_body.png")

    o6 = by_name.get("Object_6")
    o31 = by_name.get("Object_31")
    o32 = by_name.get("Object_32")
    o13 = by_name.get("Object_13")
    o22 = by_name.get("Object_22")
    o17 = by_name.get("Object_17")
    o26 = by_name.get("Object_26")

    def is_o6_skin(o: bpy.types.Object, p: bpy.types.MeshPolygon) -> bool:
        if (o.matrix_world @ p.center).z < 1.44:
            return False
        uv_d = o.data.uv_layers.active.data
        avg_v = sum(uv_d[i].uv.y for i in p.loop_indices) / max(1, len(p.loop_indices))
        return avg_v < 0.214

    def is_o6_trouser_or_waist(o: bpy.types.Object, p: bpy.types.MeshPolygon) -> bool:
        if (o.matrix_world @ p.center).z < 1.44:
            return True
        uv_d = o.data.uv_layers.active.data
        avg_v = sum(uv_d[i].uv.y for i in p.loop_indices) / max(1, len(p.loop_indices))
        return avg_v >= 0.214

    masks = {
        "shirt": poly_uv_mask([(o31, None)], W, W, grow=4) if (o31 and shirt_hex) else np.zeros((W, W), dtype=bool),
        "lining": poly_uv_mask([(o32, None)], W, W, grow=3) if (o32 and lining_hex) else np.zeros((W, W), dtype=bool),
        "trousers": poly_uv_mask([(o6, is_o6_trouser_or_waist)], W, W, grow=4) if (o6 and trousers_hex) else np.zeros((W, W), dtype=bool),
        "skin": poly_uv_mask(
            [(o6, is_o6_skin), (o13, None), (o22, None)],
            W, W, grow=4,
        ),
        "gloves": poly_uv_mask([(o17, None), (o26, None)], W, W, grow=3),
    }
    for k, arr in masks.items():
        np.save(os.path.join(odir, f"m_{k}.npy"), arr)

    sr, sg, sb = skin_rgb
    btn_fill = hex_rgb255(shirt_hex or "#B91C1C")
    stripe_json = json.dumps(list(shirt_stripe_col) if shirt_stripe_col else None)

    run_pil(f"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
odir = {odir!r}
b_im = Image.open({src_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

def lm(nm):
    return np.load(os.path.join(odir, f"m_{{nm}}.npy"))[::-1, :]

m_shirt = lm("shirt")
m_lining = lm("lining")
m_trousers = lm("trousers")
m_skin = lm("skin")
m_gloves = lm("gloves")

if {erase_cardigan_buttons!r} and m_shirt.any():
    ImageDraw.Draw(b_im).rectangle([(int(W*0.955), int(W*0.295)), (int(W*0.996), int(W*0.440))], fill=({btn_fill[0]}, {btn_fill[1]}, {btn_fill[2]}, 255))

# 100% Erase Luffy's X-shaped chest scar & paint crisp anime pectoral + 6-pack cel contours!
skin_base = ({sr}, {sg}, {sb})
skin_shad = (max(0, int({sr}*0.81)), max(0, int({sg}*0.78)), max(0, int({sb}*0.75)))

scar_patch = Image.new("L", (W, W), 0)
ImageDraw.Draw(scar_patch).ellipse([(int(W*0.752), int(W*0.814)), (int(W*0.895), int(W*0.966))], fill=255)
scar_patch = scar_patch.filter(ImageFilter.GaussianBlur(18))
b_im.paste(Image.new("RGBA", (W, W), skin_base + (255,)), (0, 0), scar_patch)

anat = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ad = ImageDraw.Draw(anat)
cx_t = int(W * 0.824)
ad.line([(cx_t, int(W*0.810)), (cx_t, int(W*0.968))], fill=skin_shad + (185,), width=8)
ad.arc([(cx_t - int(W*0.068), int(W*0.805)), (cx_t - 4, int(W*0.862))], start=15, end=155, fill=skin_shad + (210,), width=10)
ad.arc([(cx_t + 4, int(W*0.805)), (cx_t + int(W*0.068), int(W*0.862))], start=25, end=165, fill=skin_shad + (210,), width=10)
for ay_f in (0.888, 0.922, 0.954):
    ay_i = int(W * ay_f)
    ad.line([(cx_t - int(W*0.036), ay_i), (cx_t - 6, ay_i + 3)], fill=skin_shad + (165,), width=6)
    ad.line([(cx_t + 6, ay_i + 3), (cx_t + int(W*0.036), ay_i)], fill=skin_shad + (165,), width=6)
ad.line([(cx_t - int(W*0.042), int(W*0.865)), (cx_t - int(W*0.036), int(W*0.965))], fill=skin_shad + (155,), width=6)
ad.line([(cx_t + int(W*0.042), int(W*0.865)), (cx_t + int(W*0.036), int(W*0.965))], fill=skin_shad + (155,), width=6)
b_im = Image.alpha_composite(b_im, anat.filter(ImageFilter.GaussianBlur(2.4)))

px = np.asarray(b_im, dtype=np.float32) / 255.0

def recolor(arr, mask, target_hex, keep_shading=0.76, ref_pct=55, min_sh=0.46, max_sh=1.28):
    if not target_hex or not mask.any():
        return arr
    hs = target_hex.lstrip("#")
    target = np.array([int(hs[i:i+2], 16)/255.0 for i in (0,2,4)], dtype=np.float32)
    lum = 0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]
    ref = float(np.percentile(lum[mask], ref_pct))
    shade = np.clip(lum / max(ref, 1e-3), min_sh, max_sh)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = arr.copy()
    out[mask, :3] = np.clip((target[None, None, :] * shade[..., None])[mask], 0.0, 1.0)
    return out

skin_hex = "#{{:02x}}{{:02x}}{{:02x}}".format(*skin_base)
px = recolor(px, m_skin, skin_hex, keep_shading=0.62, min_sh=0.72, max_sh=1.08)
px = recolor(px, m_gloves, {gloves_hex!r}, keep_shading=0.85, min_sh=0.50, max_sh=1.42)
if {shirt_hex!r}:
    px = recolor(px, m_shirt, {shirt_hex!r}, keep_shading=0.80, min_sh=0.48, max_sh=1.24)
if {lining_hex!r}:
    px = recolor(px, m_lining, {lining_hex!r}, keep_shading=0.68, min_sh=0.48, max_sh=1.20)
if {trousers_hex!r}:
    px = recolor(px, m_trousers, {trousers_hex!r}, keep_shading=0.74, min_sh=0.50, max_sh=1.22)

stripe = json.loads({stripe_json!r})
if stripe and m_shirt.any():
    ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for k in range(-W, W * 2, 46):
        od.line([(k, 0), (k + W, W)], fill=tuple(stripe), width=3)
    oa = np.asarray(ov, dtype=np.float32) / 255.0
    al = oa[..., 3:4] * m_shirt[..., None].astype(np.float32)
    px[..., :3] = px[..., :3] * (1.0 - al) + oa[..., :3] * al

Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({out_png!r})
""")
    return out_png


# =============================================================================
# Scene Bootstrapping, Prop Cleanup & Unified Manga Ink Outlines
# =============================================================================

def load_and_clean_outfit_scene(src_glb: str, extra_delete_pred: Callable[[str], bool] | None = None) -> tuple[bpy.types.Object, dict[str, bpy.types.Object], Vector, Vector, float]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    o10 = bpy.data.objects.get("Object_10")
    if o10 is not None:
        f_pts = [o10.matrix_world @ v.co for v in o10.data.vertices]
        f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
        f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
    else:
        hp = arm.matrix_world @ arm.data.bones["Head_Face_038"].head_local
        f_mn = hp + Vector((-0.140, -0.172, -0.057))
        f_mx = hp + Vector((0.140, 0.025, 0.210))

    cx = (arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local).x

    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        nl = o.name.lower()
        should_del = (
            o.name.startswith("Icosphere")
            or o.parent != arm
            or o.name in ("Object_10", "Object_11", "Object_12")
            or "outline" in nl
            or "straw" in nl
            or "backstrawhat" in nl
            or "hat_cord" in nl
            or "ph_cord" in nl
            or "spiky_hair" in nl
            or "spikyhair" in nl
        )
        if not should_del and extra_delete_pred is not None and extra_delete_pred(o.name):
            should_del = True
        if should_del:
            bpy.data.objects.remove(o, do_unlink=True)

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    return arm, by_name, f_mn, f_mx, cx


def apply_kaelen_outlines(arm: bpy.types.Object, face_obj: bpy.types.Object, hm: dict, skip_names: set[str] | None = None) -> None:
    outline_mat = make_solid_mat("Orig_Kaelen_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    skip = skip_names or set()
    face_filter = lambda w, _v: (
        (w.z < hm["eye_z"] - 0.026 and not (abs(w.x - hm["cx"]) < 0.040 and w.y < hm["min"].y + 0.048))
        or w.y > hm["min"].y + 0.085
    )

    meshes = [o for o in list(bpy.data.objects) if o.type == "MESH" and "outline" not in o.name.lower()]
    for o in meshes:
        if o.name in skip or o.name == "Orig_Kaelen_InnerSkull":
            continue
        nf = len(o.data.polygons)
        if nf < 40 or nf > 16000:
            continue
        nl = o.name.lower()
        if any(k in nl for k in ("glow", "lens", "gem", "rivet", "button", "bow", "lining", "object_32", "ura")):
            continue
        if o == face_obj:
            add_inverted_hull_outline(o, 0.0018, outline_mat, arm, vert_filter=face_filter)
        elif o.name == "Object_6":
            add_inverted_hull_outline(o, 0.0026, outline_mat, arm, vert_filter=lambda w, _v: w.z < 2.115)
        elif "hair" in nl:
            add_inverted_hull_outline(o, 0.0025, outline_mat, arm)
        else:
            add_inverted_hull_outline(o, 0.0026, outline_mat, arm)


# =============================================================================
# 10 Bespoke Kaelen Outfit Builders
# =============================================================================

def build_01_egghead_neo_aether(shared: dict, head_data: dict) -> dict:
    """1. Neo-Aether Cyber Sovereign Kaelen (sleek cyan-white-crimson astro-coat + glowing cyan cyber-visor)."""
    fname = "luffy_egghead_astro_v4.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(resolve_source_glb(fname, is_outfit=True))
    odir = os.path.join(WORK_DIR, "01_egghead")
    os.makedirs(odir, exist_ok=True)

    main_img = bpy.data.images.get("egghead_v4_main_1024") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        main_img, "01_egghead", shared["skin_rgb"], by_name,
        shirt_hex="#E6EEF8", lining_hex="#0F172A", trousers_hex="#111827", gloves_hex="#131E33",
        shirt_stripe_col=(34, 211, 238, 42),
    )
    replace_image_on_materials(main_img.name, body_png, "orig_kaelen_egghead_body")

    # Repaint front fabric & badge atlas to 100% Original-IP Neo-Aether Hex-Tech & Star Emblem (ZERO SSG text!)
    front_png = os.path.join(odir, "neo_aether_front.png")
    badge_png = os.path.join(odir, "neo_aether_badge.png")
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw

# Sleek Pearl-White & Silver-Cyan Hexagonal Aether-Circuit Front Weave
W = 512
im = Image.new("RGB", (W, W), (234, 242, 252))
dr = ImageDraw.Draw(im)
step = 44
for row in range(-1, W // 34 + 2):
    for col in range(-1, W // step + 2):
        cx = col * step + (step // 2 if row % 2 else 0)
        cy = row * 38
        pts = [(cx + 22*math.cos(math.radians(60*k+30)), cy + 22*math.sin(math.radians(60*k+30))) for k in range(6)]
        dr.polygon(pts, outline=(192, 214, 236))
for y in range(64, W, 128):
    dr.line([(0, y), (W, y)], fill=(34, 211, 238), width=3)
    dr.line([(0, y+10), (W, y+10)], fill=(220, 38, 38), width=2)
im.save({front_png!r})

# Original-IP Neo-Aether Astral Star Shield & Tempest Compass Atlas (replaces SSG / Vegapunk text!)
bm = Image.new("RGB", (W, W), (15, 23, 42))
bd = ImageDraw.Draw(bm)
for qx, qy in ((128, 128), (384, 128), (128, 384), (384, 384)):
    bd.ellipse([(qx-96, qy-96), (qx+96, qy+96)], fill=(18, 28, 48), outline=(250, 204, 21), width=8)
    bd.ellipse([(qx-74, qy-74), (qx+74, qy+74)], outline=(34, 211, 238), width=5)
    star = []
    for k in range(8):
        r = 62 if k % 2 == 0 else 24
        a = math.radians(k * 45 - 90)
        star.append((qx + r*math.cos(a), qy + r*math.sin(a)))
    bd.polygon(star, fill=(225, 29, 72), outline=(250, 204, 21))
    bd.ellipse([(qx-16, qy-16), (qx+16, qy+16)], fill=(56, 189, 248))
bm.save({badge_png!r})
""")
    if "egghead_v4_front_fabric" in bpy.data.images:
        replace_image_on_materials("egghead_v4_front_fabric", front_png, "orig_neo_aether_front")
    if "egghead_v4_badge_atlas" in bpy.data.images:
        replace_image_on_materials("egghead_v4_badge_atlas", badge_png, "orig_neo_aether_badges")

    # Tune solid futuristic materials into sleek Cyan-White-Crimson Neo-Aether palette
    mat_colors = {
        "Egghead_Jacket_Red": ("#DC2626", 0.68, 0.0, None, 0.0),
        "Egghead_DOM_Red": ("#DC2626", 0.52, 0.15, None, 0.0),
        "Egghead_DOM_White": ("#EEF4FB", 0.48, 0.08, None, 0.0),
        "Egghead_Dark_Slate": ("#0F172A", 0.62, 0.15, None, 0.0),
        "Egghead_Trim_Gold": ("#FACC15", 0.30, 0.78, None, 0.0),
        "Egghead_Tech_Silver": ("#CBD5E1", 0.32, 0.75, None, 0.0),
        "Egghead_Holo_Cyan": ("#22D3EE", 0.20, 0.0, "#22D3EE", 1.85),
        "Egghead_Sole_CyanGlow": ("#06B6D4", 0.22, 0.0, "#22D3EE", 2.0),
    }
    for mname, (hcol, rough, met, em_h, em_s) in mat_colors.items():
        m = bpy.data.materials.get(mname)
        if m and m.use_nodes:
            bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = hex_lin(hcol)
                bsdf.inputs["Roughness"].default_value = rough
                bsdf.inputs["Metallic"].default_value = met
                if em_h and "Emission Color" in bsdf.inputs:
                    bsdf.inputs["Emission Color"].default_value = hex_lin(em_h)
                    bsdf.inputs["Emission Strength"].default_value = em_s

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_NeoAether_Gold", "#FACC15", roughness=0.30, metallic=0.78)
    cyan_mat = make_solid_mat("Orig_NeoAether_CyanGlow", "#22D3EE", roughness=0.18, emission_hex="#22D3EE", emission_strength=2.1)
    dark_mat = make_solid_mat("Orig_NeoAether_Obsidian", "#0F172A", roughness=0.52, metallic=0.25)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_kaelen_cyber_hud_visor(hm, arm, gold_mat, cyan_mat, dark_mat, with_temple_pods=False)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, dark_mat, gold_mat, cyan_mat, add_belt=False)

    # Floating Neo-Aether Cyan-Gold Holo Reactor Halo behind upper back (replaces deleted Back_Straw_Hat!)
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local
    bm_r = bmesh.new()
    bm_rg = bmesh.new()
    ring_pts = [Vector((cx + 0.24 * math.cos(2*math.pi*k/28), chest_p.y + 0.24, chest_p.z + 0.16 + 0.24 * math.sin(2*math.pi*k/28))) for k in range(28)]
    add_tube(bm_r, ring_pts, [0.011] * 28, n_sides=10, closed=True)
    for k in range(0, 28, 7):
        add_ellipsoid(bm_rg, ring_pts[k], Vector((0.026, 0.016, 0.026)), u_seg=12, v_seg=8)
    ro = create_mesh_in_armature("Orig_NeoAether_BackHaloGold", bm_r, arm, gold_mat, smooth=True)
    rg = create_mesh_in_armature("Orig_NeoAether_BackHaloCyan", bm_rg, arm, cyan_mat, smooth=True)
    assign_single_bone_weight(ro, "Body_Chest_07")
    assign_single_bone_weight(rg, "Body_Chest_07")

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "1. Neo-Aether Cyber", "accent": "#22D3EE", "secondary": "#E11D48", "arm": arm}


def build_02_elbaf_jotunheim_runelord(shared: dict, head_data: dict) -> dict:
    """2. Jotunheim Runelord Kaelen (royal obsidian-gold-crimson runic warlord armor & cape + dragon-horn crown)."""
    fname = "luffy_elbaf_viking_v4.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm == "elbaf_helmet",
    )
    odir = os.path.join(WORK_DIR, "02_elbaf")
    os.makedirs(odir, exist_ok=True)

    base_img = bpy.data.images.get("luffy_elbaf_viking_tex") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "02_elbaf", shared["skin_rgb"], by_name,
        shirt_hex=None, lining_hex=None, trousers_hex="#151320", gloves_hex="#181624",
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_jotun_body")

    # Harmonize `skin` texture used by Object_13 / Object_22 / Object_31 bare shoulders & forearms!
    if "skin" in bpy.data.images:
        skin_png = os.path.join(odir, "jotun_skin.png")
        sr, sg, sb = shared["skin_rgb"]
        run_pil(f"from PIL import Image; Image.new('RGB', (256, 256), ({sr}, {sg}, {sb})).save({skin_png!r})")
        replace_image_on_materials("skin", skin_png, "orig_kaelen_jotun_skin")

    # Restyle `Image_0` (elbaf_cape, elbaf_belt, elbaf_boots, elbaf_club) into Royal Obsidian, Crimson & Runic Gold!
    if "Image_0" in bpy.data.images:
        src_a = save_blender_image_png(bpy.data.images["Image_0"], os.path.join(odir, "armor_src.png"))
        dst_a = os.path.join(odir, "armor_jotun.png")
        run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({src_a!r}).convert("RGBA").resize((2048, 2048), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
cmax, cmin = rgb.max(-1), rgb.min(-1)
delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]

hue = np.zeros_like(cmax)
mr = (delta > 1e-4) & (cmax == rgb[...,0])
mg = (delta > 1e-4) & (cmax == rgb[...,1]) & (~mr)
mb = (delta > 1e-4) & (~mr) & (~mg)
hue[mr] = (60.0 * ((rgb[mr,1] - rgb[mr,2]) / delta[mr])) % 360.0
hue[mg] = 60.0 * (((rgb[mg,2] - rgb[mg,0]) / delta[mg]) + 2.0)
hue[mb] = 60.0 * (((rgb[mb,0] - rgb[mb,1]) / delta[mb]) + 4.0)

out = rgb.copy()
def map_col(mask, hex_c, contrast=0.82):
    if not np.any(mask): return
    hs = hex_c.lstrip("#")
    tc = np.array([int(hs[0:2],16)/255.0, int(hs[2:4],16)/255.0, int(hs[4:6],16)/255.0], dtype=np.float32)
    ref = max(float(np.percentile(lum[mask], 56)), 0.14)
    sh = 1.0 + (np.clip(lum[mask] / ref, 0.35, 1.35) - 1.0) * contrast
    out[mask] = np.clip(tc[None, :] * sh[:, None], 0.0, 1.0)

m_ink = lum < 0.08
m_gold = (~m_ink) & (sat > 0.25) & (hue >= 26.0) & (hue <= 76.0) & (lum > 0.30)
m_red  = (~m_ink) & (~m_gold) & (sat > 0.24) & ((hue < 26.0) | (hue > 315.0))
m_fur  = (~m_ink) & (~m_gold) & (~m_red) & (lum > 0.62) & (sat < 0.24)
m_obs  = (~m_ink) & (~m_gold) & (~m_red) & (~m_fur)

map_col(m_gold, "#EAB308", 0.86)
map_col(m_red,  "#B91C1C", 0.84)
map_col(m_fur,  "#262335", 0.76)  # Royal dark silver-charcoal wolf-fur mantle trim
map_col(m_obs,  "#161926", 0.84)  # Royal obsidian warlord plate, cape & runic mace

res = np.concatenate([out, arr[..., 3:4]], axis=-1)
Image.fromarray((np.clip(res, 0, 1)*255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({dst_a!r})
""")
        replace_image_on_materials("Image_0", dst_a, "orig_jotun_warlord_armor")

    # Ground elbaf_boots cleanly at z >= 0.000
    eb = by_name.get("elbaf_boots")
    if eb is not None:
        mw, inv = eb.matrix_world, eb.matrix_world.inverted()
        min_z = min((mw @ v.co).z for v in eb.data.vertices)
        if min_z < 0.0:
            for v in eb.data.vertices:
                wp = mw @ v.co
                wp.z -= min_z
                v.co = inv @ wp

    for nm in ("Object_6", "Object_13", "Object_22", "Object_17", "Object_26"):
        subdivide_mesh(by_name.get(nm), levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_Jotun_Gold", "#EAB308", roughness=0.28, metallic=0.82)
    obs_mat = make_solid_mat("Orig_Jotun_Obsidian", "#151724", roughness=0.52, metallic=0.28)
    rune_glow = make_solid_mat("Orig_Jotun_RuneGlow", "#F43F5E", roughness=0.20, emission_hex="#F43F5E", emission_strength=2.0)

    for nm, mt in (("buckle", gold_mat), ("necklace", gold_mat), ("buckle_inner", rune_glow), ("strap", obs_mat)):
        assign_mat(by_name.get(nm), mt)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_dragon_horn_runic_crown(hm, arm, gold_mat, obs_mat, rune_glow)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, obs_mat, gold_mat, rune_glow, add_belt=False)

    apply_kaelen_outlines(arm, face_obj, hm, skip_names={"elbaf_cape"})
    return {"fname": fname, "label": "2. Jotunheim Runelord", "accent": "#EAB308", "secondary": "#E11D48", "arm": arm}


def build_03_lucy_solaria_gladiator(shared: dict, head_data: dict) -> dict:
    """3. Solaria Champion Gladiator Kaelen (NO beard/mustache/straw hat! Golden helm + crimson plume + ruby shades)."""
    fname = "luffy_lucy_dressrosa_v3.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: (
            nm.startswith("lucy_beard")
            or nm.startswith("lucy_mustache")
            or nm.startswith("lucy_shorts_fur")
        ),
    )
    odir = os.path.join(WORK_DIR, "03_solaria")
    os.makedirs(odir, exist_ok=True)

    taper_trousers_and_trim_shins_for_boots(by_name, arm, cx)

    base_img = bpy.data.images.get("luffy_lucy_gladiator_2048") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "03_solaria", shared["skin_rgb"], by_name,
        shirt_hex="#1E162B", lining_hex="#7F1D1D", trousers_hex="#15192B", gloves_hex="#1A1726",
        shirt_stripe_col=(234, 179, 8, 48),
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_solaria_body")

    # Repaint cape to Imperial Solaria Crimson & Gold Sunburst Royal Cape (zero 'LUCY' text!)
    cape_png = os.path.join(odir, "solaria_cape.png")
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw

W = 1024
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
pleat = 0.5 + 0.5 * np.cos(xx * math.pi * 12.0)
sh = 0.80 + 0.24 * pleat
r = np.clip(182.0 * sh, 0, 255)
g = np.clip(22.0 * sh, 0, 255)
b = np.clip(32.0 * sh, 0, 255)
im = Image.fromarray(np.stack([r, g, b], axis=-1).astype(np.uint8), "RGB")
dr = ImageDraw.Draw(im)
dr.rectangle([(0, int(W*0.88)), (W, int(W*0.90))], fill=(234, 179, 8))
dr.rectangle([(0, int(W*0.90)), (W, int(W*0.96))], fill=(24, 18, 36))
dr.rectangle([(0, int(W*0.96)), (W, W)], fill=(234, 179, 8))
# Royal Solaria Golden Sun Emblem on back cape
scx, scy = W // 2, int(W * 0.48)
for k in range(16):
    a = math.radians(k * 22.5)
    r_out = 195 if k % 2 == 0 else 135
    p_tip = (scx + r_out*math.cos(a), scy + r_out*math.sin(a))
    p_l = (scx + 76*math.cos(a - 0.16), scy + 76*math.sin(a - 0.16))
    p_r = (scx + 76*math.cos(a + 0.16), scy + 76*math.sin(a + 0.16))
    dr.polygon([p_l, p_tip, p_r], fill=(234, 179, 8))
dr.ellipse([(scx-82, scy-82), (scx+82, scy+82)], fill=(153, 27, 27), outline=(250, 204, 21), width=10)
dr.ellipse([(scx-46, scy-46), (scx+46, scy+46)], fill=(250, 204, 21))
im.save({cape_png!r})
""")
    if "luffy_lucy_cape_1024" in bpy.data.images:
        replace_image_on_materials("luffy_lucy_cape_1024", cape_png, "orig_solaria_cape")

    for nm in ("Object_6", "Object_13", "Object_22", "Object_17", "Object_26", "Object_31", "Object_32"):
        subdivide_mesh(by_name.get(nm), levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_Solaria_Gold", "#EAB308", roughness=0.28, metallic=0.82)
    bronze_mat = make_solid_mat("Orig_Solaria_Bronze", "#B45309", roughness=0.34, metallic=0.72)
    crimson_mat = make_solid_mat("Orig_Solaria_Crimson", "#BE123C", roughness=0.72)
    obs_mat = make_solid_mat("Orig_Solaria_Obsidian", "#171422", roughness=0.56)
    steel_mat = make_solid_mat("Orig_Solaria_Blade", "#E2E8F0", roughness=0.22, metallic=0.88)
    ruby_visor_mat = make_solid_mat("Orig_Solaria_RubyVisor", "#E11D48", roughness=0.14, metallic=0.22,
                                    emission_hex="#F43F5E", emission_strength=1.25)

    for nm, o in by_name.items():
        if nm.startswith(("lucy_helmet", "lucy_horn", "lucy_rivet", "lucy_clasp", "lucy_shield_rim", "lucy_denim_button")):
            assign_mat(o, gold_mat)
        elif nm.startswith(("lucy_shield_body", "lucy_shield_boss", "lucy_sword_guard", "lucy_sword_pommel")):
            assign_mat(o, bronze_mat)
        elif nm.startswith("lucy_shield_ray") or nm == "lucy_shield_sun_ring":
            assign_mat(o, crimson_mat)
        elif nm == "lucy_sword_blade":
            assign_mat(o, steel_mat)
        elif nm in ("lucy_sword_grip", "lucy_shield_strap"):
            assign_mat(o, obs_mat)
        elif nm in ("lucy_frame_L", "lucy_frame_R", "lucy_shades_arm_L", "lucy_shades_arm_R", "lucy_shades_bridge"):
            assign_mat(o, gold_mat)
            # Nudge shades slightly forward (-Y) so they sit cleanly in front of Kaelen's V-jaw brow & nose bridge!
            mw, inv = o.matrix_world, o.matrix_world.inverted()
            for v in o.data.vertices:
                wp = mw @ v.co
                wp.y -= 0.015
                v.co = inv @ wp
        elif nm in ("lucy_lens_L", "lucy_lens_R"):
            assign_mat(o, ruby_visor_mat)
            mw, inv = o.matrix_world, o.matrix_world.inverted()
            for v in o.data.vertices:
                wp = mw @ v.co
                wp.y -= 0.015
                v.co = inv @ wp

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    # Helmet-fitted Kaelen crimson-tipped wolf-cut bangs, cheek locks & rear nape spikes under golden helm!
    build_kaelen_hair(hm, arm, hair_mat, mode="hat_locks", hat_cap_z=2.342)

    # Sculpted Crimson-Gold Solaria Champion Plume Crest sweeping heroically behind the helmet spike!
    bm_plume = bmesh.new()
    uv_p = bm_plume.loops.layers.uv.new("UVMap")
    bm_pgold = bmesh.new()
    crest_arc = catmull_rom([
        Vector((cx, hm["min"].y + 0.165, 2.535)),
        Vector((cx, hm["min"].y + 0.245, 2.548)),
        Vector((cx, hm["min"].y + 0.335, 2.485)),
        Vector((cx, hm["min"].y + 0.385, 2.380)),
    ], 5)
    add_tube(bm_pgold, crest_arc, [0.015] * len(crest_arc), n_sides=10, cap_ends=True, rx_scale=0.65, ry_scale=1.2)
    for k in range(9):
        t = k / 8.0
        base_p = crest_arc[min(len(crest_arc) - 1, int(t * (len(crest_arc) - 1)))]
        ang = math.radians(-18 + t * 92)
        dir_v = Vector((0.0, math.sin(ang), math.cos(ang))).normalized()
        sp = catmull_rom([
            base_p,
            base_p + dir_v * 0.085 + Vector((0, 0.025 * t, 0)),
            base_p + dir_v * 0.165 + Vector((0, 0.065 * t, -0.020 * t)),
        ], 4)
        ns = len(sp)
        add_lofted_ribbon(
            bm_plume, uv_p, sp,
            [0.018 * (1.0 - 0.55 * (i / (ns - 1))) for i in range(ns)],
            [0.036 * (1.0 - 0.72 * (i / (ns - 1))) for i in range(ns)],
            Vector((1, 0, 0)), n_sides=8, crescent=0.22, cap_tip=True,
        )
    plume_obj = create_mesh_in_armature("Orig_Solaria_HelmPlume", bm_plume, arm, hair_mat, smooth=True)
    pgold_obj = create_mesh_in_armature("Orig_Solaria_CrestSpine", bm_pgold, arm, gold_mat, smooth=True)
    assign_single_bone_weight(plume_obj, "Head_Face_038")
    assign_single_bone_weight(pgold_obj, "Head_Face_038")

    build_vanguard_armored_boots(arm, bronze_mat, gold_mat, crimson_mat)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, obs_mat, gold_mat, ruby_visor_mat, add_belt=True)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "3. Solaria Gladiator", "accent": "#FACC15", "secondary": "#E11D48", "arm": arm}


def build_04_onigashima_dragonspire_mantle(shared: dict, head_data: dict) -> dict:
    """4. Dragonspire Sovereign Mantle Kaelen (v4 face + spiky hair + aero-goggles + obsidian-gold Emperor Overcoat)."""
    fname = "luffy_onigashima_cape.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm == "Object_33",
    )
    odir = os.path.join(WORK_DIR, "04_dragonspire")
    os.makedirs(odir, exist_ok=True)

    taper_trousers_and_trim_shins_for_boots(by_name, arm, cx)

    # Separate Object_7 (sweeping shoulders-draped Emperor Overcoat!) onto its own luxury Obsidian-Gold material
    base_img = bpy.data.images.get("pl_luffy_atta01_baseColor") or bpy.data.images[0]
    coat_obj = by_name.get("Object_7")
    coat_src_png = save_blender_image_png(base_img, os.path.join(odir, "coat_src.png"))
    coat_dst_png = os.path.join(odir, "dragonspire_mantle_tex.png")
    if coat_obj is not None:
        m_coat = poly_uv_mask([(coat_obj, None)], 2048, 2048, grow=5)
        np.save(os.path.join(odir, "m_coat.npy"), m_coat)
        run_pil(f"""
import os
import numpy as np
from PIL import Image

W = 2048
im = Image.open({coat_src_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
px = np.asarray(im, dtype=np.float32) / 255.0
mc = np.load(os.path.join({odir!r}, "m_coat.npy"))[::-1, :]
lum = 0.299*px[...,0] + 0.587*px[...,1] + 0.114*px[...,2]
# Preserve gold cuff/epaulette accents while turning coat body into Regal Midnight-Obsidian w/ Crimson sheen!
cmax, cmin = px[...,:3].max(-1), px[...,:3].min(-1)
sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
is_gold = mc & (sat > 0.32) & (px[...,0] > 0.45) & (px[...,1] > 0.32) & (px[...,2] < 0.28)
m_main = mc & (~is_gold)
if m_main.any():
    ref = max(float(np.percentile(lum[m_main], 55)), 0.12)
    sh = 1.0 + (np.clip(lum / ref, 0.42, 1.38) - 1.0) * 0.82
    obs = np.array([0.075, 0.090, 0.145], dtype=np.float32)[None, None, :] * sh[..., None]
    px[m_main, :3] = np.clip(obs[m_main], 0.0, 1.0)
if is_gold.any():
    ref_g = max(float(np.percentile(lum[is_gold], 55)), 0.20)
    sh_g = 1.0 + (np.clip(lum / ref_g, 0.48, 1.35) - 1.0) * 0.85
    gcol = np.array([0.92, 0.72, 0.12], dtype=np.float32)[None, None, :] * sh_g[..., None]
    px[is_gold, :3] = np.clip(gcol[is_gold], 0.0, 1.0)
Image.fromarray((np.clip(px, 0, 1)*255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({coat_dst_png!r})
""")

    body_png = paint_kaelen_base_body_texture(
        base_img, "04_dragonspire", shared["skin_rgb"], by_name,
        shirt_hex="#991B1B", lining_hex="#111524", trousers_hex="#13182B", gloves_hex="#161B2B",
        shirt_stripe_col=(234, 179, 8, 38),
    )
    body_mat = make_tex_mat("Orig_Dragonspire_Body", body_png, "orig_dragonspire_body", roughness=0.86, specular=0.10)
    for nm in ("Object_6", "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29", "Object_31", "Object_32"):
        o = by_name.get(nm)
        if o is not None:
            assign_mat(o, body_mat)
            subdivide_mesh(o, levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_Dragonspire_Gold", "#EAB308", roughness=0.28, metallic=0.82)
    obs_mat = make_solid_mat("Orig_Dragonspire_Obsidian", "#111420", roughness=0.56)
    crimson_mat = make_solid_mat("Orig_Dragonspire_Crimson", "#B91C1C", roughness=0.74)
    cyan_glow = make_solid_mat("Orig_Dragonspire_CyanGlow", "#38BDF8", roughness=0.20, emission_hex="#38BDF8", emission_strength=1.85)

    if coat_obj is not None:
        coat_mat = make_tex_mat("Orig_Dragonspire_Mantle", coat_dst_png, "orig_dragonspire_mantle", roughness=0.82, specular=0.12)
        assign_mat(coat_obj, coat_mat)
        subdivide_mesh(coat_obj, levels=1)
        attach_draped_overcoat_shoulder_regalia(arm, coat_obj, cx, gold_mat, cyan_glow)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_kaelen_aero_goggles(hm, arm, obs_mat, gold_mat, cyan_glow, tail_mat=crimson_mat)
    build_vanguard_armored_boots(arm, obs_mat, crimson_mat, gold_mat)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, obs_mat, gold_mat, cyan_glow, add_belt=True)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "4. Dragonspire Mantle", "accent": "#EAB308", "secondary": "#DC2626", "arm": arm}


def build_05_punk_hazard_frostfire_arctic(shared: dict, head_data: dict) -> dict:
    """5. Frostfire Arctic Coat Kaelen (frost-cyan & crimson spiky hair + aero-goggles + glacial-azure/white/gold coat)."""
    fname = "luffy_punk_hazard_v3.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm.startswith("PH_Earmuff"),
    )
    odir = os.path.join(WORK_DIR, "05_frostfire")
    os.makedirs(odir, exist_ok=True)

    taper_trousers_and_trim_shins_for_boots(by_name, arm, cx)

    base_img = bpy.data.images.get("luffy_punk_hazard_2048") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "05_frostfire", shared["skin_rgb"], by_name,
        shirt_hex=None, lining_hex=None, trousers_hex="#10203B", gloves_hex="#122238",
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_frostfire_body")

    # Repaint `ph_5band_parka_tex` into Royal Glacial-Azure, Deep Ice-Navy, Pearl-White & Burnished Gold Runic Parka!
    parka_png = os.path.join(odir, "frostfire_parka.png")
    fur_png = os.path.join(odir, "frostfire_white_fur.png")
    run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw

W = 1024
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
pleat = 0.88 + 0.14 * np.cos(xx * math.pi * 16.0)
col = np.zeros((W, W, 3), dtype=np.float32)
# Top shoulders/upper chest: Deep Glacial Sapphire (#0B2545)
# Upper-mid band: Crisp Arctic Pearl-White (#F1F7FD)
# Mid coat band: Royal Glacial-Azure (#0284C7)
# Lower accent band: Deep Midnight-Azure (#0F172A) framed w/ Gold Runic Trim!
# Bottom hem band: Royal Glacial-Azure (#0369A1)
col[:] = np.array([11, 37, 69])
col[(yy >= 0.22) & (yy < 0.39)] = np.array([240, 247, 254])
col[(yy >= 0.39) & (yy < 0.62)] = np.array([2, 132, 199])
col[(yy >= 0.62) & (yy < 0.80)] = np.array([15, 29, 56])
col[(yy >= 0.80)] = np.array([3, 105, 161])
col *= pleat[:, :, None]

im = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), "RGB")
dr = ImageDraw.Draw(im)
for yb in (0.22, 0.39, 0.62, 0.80, 0.96):
    yi = int(W * yb)
    dr.rectangle([(0, yi - 6), (W, yi + 6)], fill=(234, 179, 8))
# Gold & Ice-Cyan Runic Diamonds along dark waist band
gy = int(W * 0.71)
for gx in range(36, W, 72):
    dr.polygon([(gx, gy-20), (gx+20, gy), (gx, gy+20), (gx-20, gy)], fill=(234, 179, 8))
    dr.polygon([(gx, gy-10), (gx+10, gy), (gx, gy+10), (gx-10, gy)], fill=(56, 189, 248))
im.save({parka_png!r})

# Plush Snow-White & Pale Ice-Silver Fur texture
rng = np.random.default_rng(55)
noise = np.kron(rng.random((32, 64)), np.ones((8, 4)))[:256, :256]
f_rgb = np.stack([
    236.0 + 18.0 * noise,
    244.0 + 11.0 * noise,
    253.0 +  2.0 * noise,
], axis=-1)
Image.fromarray(np.clip(f_rgb, 0, 255).astype(np.uint8), "RGB").save({fur_png!r})
""")
    if "ph_5band_parka_tex" in bpy.data.images:
        replace_image_on_materials("ph_5band_parka_tex", parka_png, "orig_frostfire_parka")
    if "ph_fur_white" in bpy.data.images:
        replace_image_on_materials("ph_fur_white", fur_png, "orig_frostfire_fur")

    for nm in ("Object_6", "Object_17", "Object_26"):
        subdivide_mesh(by_name.get(nm), levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Frostfire_Hair", shared["hair_frostfire_png"], "orig_frostfire_hair", roughness=0.86, specular=0.10)
    gold_mat = make_solid_mat("Orig_Frostfire_Gold", "#EAB308", roughness=0.28, metallic=0.80)
    ice_navy_mat = make_solid_mat("Orig_Frostfire_IceNavy", "#10203B", roughness=0.58)
    white_fur_mat = make_tex_mat("Orig_Frostfire_FurMat", fur_png, "orig_frostfire_fur_boot", roughness=0.92)
    ice_glow = make_solid_mat("Orig_Frostfire_CyanGlow", "#38BDF8", roughness=0.18, emission_hex="#38BDF8", emission_strength=2.0)

    for nm in ("PH_Front_Zipper", "PH_Zipper_Pull", "PH_Pocket_Trim_L", "PH_Pocket_Trim_R"):
        assign_mat(by_name.get(nm), gold_mat)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_kaelen_aero_goggles(hm, arm, ice_navy_mat, gold_mat, ice_glow)
    build_vanguard_armored_boots(arm, ice_navy_mat, white_fur_mat, gold_mat)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "5. Frostfire Arctic", "accent": "#38BDF8", "secondary": "#F43F5E", "arm": arm}


def build_06_sabaody_prism_explorer(shared: dict, head_data: dict) -> dict:
    """6. Prism Explorer Kaelen (emerald-navy & gold Astral Expedition gear & backpack + gold explorer aero-goggles)."""
    fname = "luffy_sabaody_return_v2.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm == "Object_33",
    )

    taper_trousers_and_trim_shins_for_boots(by_name, arm, cx)

    base_img = bpy.data.images.get("luffy_sabaody_return_2048") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "06_explorer", shared["skin_rgb"], by_name,
        shirt_hex="#047857", lining_hex="#101C36", trousers_hex="#14213D", gloves_hex="#15232D",
        shirt_stripe_col=(250, 204, 21, 38),
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_explorer_body")

    for nm in ("Object_6", "Object_13", "Object_22", "Object_17", "Object_26", "Object_31", "Object_32"):
        subdivide_mesh(by_name.get(nm), levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_Explorer_Gold", "#EAB308", roughness=0.28, metallic=0.82)
    emerald_mat = make_solid_mat("Orig_Explorer_Emerald", "#047857", roughness=0.72)
    navy_pack_mat = make_solid_mat("Orig_Explorer_NavyCanvas", "#132644", roughness=0.78)
    leather_mat = make_solid_mat("Orig_Explorer_Leather", "#231B1A", roughness=0.62)
    cream_gold_mat = make_solid_mat("Orig_Explorer_Bedroll", "#E5D5B5", roughness=0.82)
    prism_glow = make_solid_mat("Orig_Explorer_PrismGlow", "#10B981", roughness=0.18, emission_hex="#34D399", emission_strength=2.0)

    pack_map = {
        "rusukaina_backpack": navy_pack_mat,
        "backpack_flap": emerald_mat,
        "backpack_pocket": emerald_mat,
        "backpack_bedroll": cream_gold_mat,
        "backpack_canteen": prism_glow,
        "canteen_cap": gold_mat,
        "gold_buttons": gold_mat,
        "pack_buckle_-0.02": gold_mat,
        "pack_buckle_0.11": gold_mat,
        "pack_strap_-0.02": leather_mat,
        "pack_strap_0.11": leather_mat,
        "shoulder_strap_-1": leather_mat,
        "shoulder_strap_1": leather_mat,
    }
    for nm, mt in pack_map.items():
        assign_mat(by_name.get(nm), mt)

    # High Emerald-Gold Explorer Storm Collar + Glowing Prism-Emerald Chest Compass
    neck_p = arm.matrix_world @ arm.data.bones["Head_Neck_037"].head_local
    chest_p = arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local
    bm_col = bmesh.new()
    bm_cg = bmesh.new()
    top_r = []
    grid = []
    for iz in range(4):
        tz = iz / 3.0
        row = []
        for ia in range(23):
            ang = math.radians(-128 + 256 * (ia / 22.0))
            fl = 0.030 * (tz ** 1.2)
            x = cx + (0.130 + fl) * math.sin(ang)
            y = neck_p.y + (0.112 + fl) * math.cos(ang)
            z = 2.035 + 0.145 * tz
            row.append(bm_col.verts.new(Vector((x, y, z))))
            if iz == 3:
                top_r.append(Vector((x, y, z)))
        grid.append(row)
    for iz in range(3):
        for ia in range(22):
            bm_col.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
    add_tube(bm_cg, top_r, [0.009] * len(top_r), n_sides=8, cap_ends=True)
    co = create_mesh_in_armature("Orig_Explorer_StormCollar", bm_col, arm, emerald_mat, smooth=True)
    cg = create_mesh_in_armature("Orig_Explorer_CollarGold", bm_cg, arm, gold_mat, smooth=True)
    assign_single_bone_weight(co, "Body_Chest_07")
    assign_single_bone_weight(cg, "Body_Chest_07")

    # Prism Astral Compass Medallion across chest straps
    bm_m = bmesh.new()
    bm_mg = bmesh.new()
    mc = Vector((cx, chest_p.y - 0.142, 1.86))
    add_tube(bm_m, [mc + Vector((0.038*math.cos(2*math.pi*k/18), 0, 0.038*math.sin(2*math.pi*k/18))) for k in range(18)], [0.008]*18, n_sides=8, closed=True)
    add_ellipsoid(bm_mg, mc + Vector((0, -0.005, 0)), Vector((0.026, 0.010, 0.026)), u_seg=14, v_seg=10)
    mo = create_mesh_in_armature("Orig_Explorer_CompassGold", bm_m, arm, gold_mat, smooth=True)
    mg = create_mesh_in_armature("Orig_Explorer_CompassGem", bm_mg, arm, prism_glow, smooth=True)
    assign_single_bone_weight(mo, "Body_Chest_07")
    assign_single_bone_weight(mg, "Body_Chest_07")

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_kaelen_aero_goggles(hm, arm, gold_mat, gold_mat, prism_glow, tail_mat=emerald_mat)
    build_vanguard_armored_boots(arm, leather_mat, emerald_mat, gold_mat)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, navy_pack_mat, gold_mat, prism_glow, add_belt=True)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "6. Prism Explorer", "accent": "#10B981", "secondary": "#FACC15", "arm": arm}


def build_07_strong_world_astral_gala(shared: dict, head_data: dict) -> dict:
    """7. Astral Gala Crimson Boss Kaelen (midnight-obsidian & ruby-gold formal boss suit + crimson-gold fedora)."""
    fname = "luffy_strong_world_suit_v3.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm == "Canon_Spiky_Hair",
    )
    odir = os.path.join(WORK_DIR, "07_astral_gala")
    os.makedirs(odir, exist_ok=True)

    base_img = bpy.data.images.get("luffy_strong_world_suit_final_2048") or bpy.data.images[0]
    coat_obj = by_name.get("Bandai_Overcoat")

    # Dedicated Midnight-Obsidian & Ruby-Gold Astral Gala Overcoat texture for Bandai_Overcoat
    coat_src = save_blender_image_png(base_img, os.path.join(odir, "gala_coat_src.png"))
    coat_png = os.path.join(odir, "gala_overcoat.png")
    if coat_obj is not None:
        mc = poly_uv_mask([(coat_obj, None)], 2048, 2048, grow=5)
        np.save(os.path.join(odir, "m_coat.npy"), mc)
        run_pil(f"""
import os
import numpy as np
from PIL import Image

W = 2048
im = Image.open({coat_src!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
px = np.asarray(im, dtype=np.float32) / 255.0
mc = np.load(os.path.join({odir!r}, "m_coat.npy"))[::-1, :]
lum = 0.299*px[...,0] + 0.587*px[...,1] + 0.114*px[...,2]
cmax, cmin = px[...,:3].max(-1), px[...,:3].min(-1)
sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
is_gold = mc & (sat > 0.30) & (px[...,0] > 0.45) & (px[...,1] > 0.30) & (px[...,2] < 0.25)
m_main = mc & (~is_gold)
if m_main.any():
    ref = max(float(np.percentile(lum[m_main], 55)), 0.10)
    sh = 1.0 + (np.clip(lum / ref, 0.44, 1.40) - 1.0) * 0.84
    obs = np.array([0.078, 0.092, 0.155], dtype=np.float32)[None, None, :] * sh[..., None]
    px[m_main, :3] = np.clip(obs[m_main], 0.0, 1.0)
if is_gold.any():
    px[is_gold, :3] = np.array([0.93, 0.74, 0.14], dtype=np.float32)
Image.fromarray((np.clip(px, 0, 1)*255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({coat_png!r})
""")

    body_png = paint_kaelen_base_body_texture(
        base_img, "07_astral_gala", shared["skin_rgb"], by_name,
        shirt_hex=None, lining_hex=None, trousers_hex=None, gloves_hex="#131622",
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_gala_body")

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    suit_obs_mat = make_solid_mat("Orig_Gala_ObsidianSuit", "#111524", roughness=0.72, specular=0.18)
    shirt_ivory_mat = make_solid_mat("Orig_Gala_IvoryShirt", "#EEF2F8", roughness=0.80)
    ruby_tie_mat = make_solid_mat("Orig_Gala_RubyTie", "#E11D48", roughness=0.52, specular=0.25)
    gold_mat = make_solid_mat("Orig_Gala_Gold", "#FACC15", roughness=0.26, metallic=0.84)
    crimson_fedora_mat = make_solid_mat("Orig_Gala_CrimsonFedora", "#6E0E25", roughness=0.68, specular=0.16)
    oxford_mat = make_solid_mat("Orig_Gala_Oxford", "#0D101A", roughness=0.34, specular=0.35)
    ruby_glow = make_solid_mat("Orig_Gala_RubyGlow", "#F43F5E", roughness=0.18, emission_hex="#F43F5E", emission_strength=1.6)

    if coat_obj is not None:
        recenter_misaligned_bandai_overcoat(coat_obj, arm, cx)
        coat_mat = make_tex_mat("Orig_Gala_Overcoat", coat_png, "orig_gala_overcoat", roughness=0.78, specular=0.14)
        assign_mat(coat_obj, coat_mat)
        attach_draped_overcoat_shoulder_regalia(arm, coat_obj, cx, gold_mat, ruby_glow)

    for nm, o in by_name.items():
        if nm in ("Suit_Jacket_Torso", "Suit_Lapel_L", "Suit_Lapel_R", "Suit_PocketFlap_L", "Suit_PocketFlap_R",
                  "Suit_Slacks_L", "Suit_Slacks_R", "Suit_Slacks_Pelvis", "Suit_Sleeve_L", "Suit_Sleeve_R"):
            assign_mat(o, suit_obs_mat)
        elif nm in ("Suit_Dress_Shirt", "Suit_ShirtCollar_L", "Suit_ShirtCollar_R", "Suit_ShirtCuff_L", "Suit_ShirtCuff_R"):
            assign_mat(o, shirt_ivory_mat)
        elif nm == "Suit_Buttons":
            assign_mat(o, gold_mat)
        elif nm == "Suit_Necktie":
            if len(o.data.materials) >= 2:
                o.data.materials[0] = ruby_tie_mat
                o.data.materials[1] = gold_mat
            else:
                assign_mat(o, ruby_tie_mat)
        elif nm in ("Suit_Oxford_L", "Suit_Oxford_R"):
            assign_mat(o, oxford_mat)
        elif nm == "Mafia_Fedora":
            assign_mat(o, crimson_fedora_mat)
        elif nm == "Mafia_Fedora_Ribbon":
            assign_mat(o, gold_mat)

    # Gold & Ruby Astral Star Emblem pinned on the Crimson-Gold Gala Fedora band!
    fed = by_name.get("Mafia_Fedora_Ribbon")
    if fed is not None:
        pts_f = [fed.matrix_world @ v.co for v in fed.data.vertices]
        f_front_y = min(p.y for p in pts_f)
        f_mid_z = 0.5 * (min(p.z for p in pts_f) + max(p.z for p in pts_f))
        bm_pin = bmesh.new()
        add_bevel_box_bm(bm_pin, Vector((cx - 0.065, f_front_y - 0.008, f_mid_z)), (0.028, 0.010, 0.028), bevel=0.003, rot_euler=(0, math.radians(45), 0))
        pin_o = create_mesh_in_armature("Orig_Gala_FedoraStarPin", bm_pin, arm, ruby_glow, smooth=True)
        assign_single_bone_weight(pin_o, "Head_Face_038")

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    # Fedora bottom is at z=2.378 -> cap hair strictly at z=2.372 so zero hair pokes through fedora!
    build_kaelen_hair(hm, arm, hair_mat, mode="hat_locks", hat_cap_z=2.372)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "7. Astral Gala Boss", "accent": "#E11D48", "secondary": "#FACC15", "arm": arm}


def build_08_wano_cloudblade_ronin(shared: dict, head_data: dict) -> dict:
    """8. Cloudblade Ronin Kaelen (high samurai ponytail + forehead gold crest + Astral Crimson Katana + indigo-crimson dragon-wave haori)."""
    fname = "luffy_wano_yukata_v3.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm in ("Wano_Samurai_Chonmage", "Object_33"),
    )
    odir = os.path.join(WORK_DIR, "08_ronin")
    os.makedirs(odir, exist_ok=True)

    base_img = bpy.data.images.get("luffy_wano_yukata_v3_tex") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "08_ronin", shared["skin_rgb"], by_name,
        shirt_hex="#172554", lining_hex="#991B1B", trousers_hex="#111827", gloves_hex="#18192B",
        shirt_stripe_col=(234, 179, 8, 44),
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_ronin_body")

    # Repaint `wano_kimono_fabric` with Seamless Deep Indigo, Crimson & Gold Seigaiha Dragon-Wave Haori Pattern!
    haori_png = os.path.join(odir, "cloudblade_haori.png")
    run_pil(f"""
import math
from PIL import Image, ImageDraw

W = 1024
im = Image.new("RGB", (W, W), (21, 34, 78))
dr = ImageDraw.Draw(im)
rad = 68
for row in range(-1, W // (rad // 2) + 4):
    cy = row * (rad // 2)
    x_off = (rad if row % 2 else 0)
    for col in range(-1, W // (rad * 2) + 4):
        cx = col * (rad * 2) + x_off
        fill_outer = (153, 27, 27) if (row + col) % 3 == 0 else (26, 44, 98)
        dr.ellipse([(cx - rad, cy - rad), (cx + rad, cy + rad)], fill=fill_outer, outline=(234, 179, 8), width=4)
        for r_in in (int(rad * 0.72), int(rad * 0.44)):
            dr.ellipse([(cx - r_in, cy - r_in), (cx + r_in, cy + r_in)], fill=(19, 31, 72), outline=(234, 179, 8), width=3)
        dr.ellipse([(cx - 11, cy - 11), (cx + 11, cy + 11)], fill=(234, 179, 8))
im.save({haori_png!r})
""")
    if "wano_kimono_fabric" in bpy.data.images:
        replace_image_on_materials("wano_kimono_fabric", haori_png, "orig_cloudblade_haori")

    # Fix discontinuous sleeve UVs & flare lower inner sleeve pocket outward so zero ribcage clipping in idle pose!
    for snm, sgn in (("Wano_Kimono_Sleeve_L", 1.0), ("Wano_Kimono_Sleeve_R", -1.0)):
        so = by_name.get(snm)
        if so is None:
            continue
        mw_s, inv_s = so.matrix_world, so.matrix_world.inverted()
        pts_s = [mw_s @ v.co for v in so.data.vertices]
        dxs = [abs(p.x - cx) for p in pts_s]
        min_dx, max_dx = min(dxs), max(dxs)
        min_z, max_z = min(p.z for p in pts_s), max(p.z for p in pts_s)
        for v in so.data.vertices:
            wp = mw_s @ v.co
            tx = clamp01((abs(wp.x - cx) - min_dx) / max(0.01, max_dx - min_dx))
            tz = clamp01((max_z - wp.z) / max(0.01, max_z - min_z))
            # Taper inner-armpit kimono sleeve depth strongly so when arms lower in idle pose, zero sleeve corner touches bare ribs!
            max_drop_here = 0.09 + 0.25 * (tx ** 1.35)
            allowed_min_z = max_z - max_drop_here
            if wp.z < allowed_min_z:
                wp.z = allowed_min_z
            if tx < 0.65:
                wp.x += sgn * 0.065 * (1.0 - tx / 0.65)
            v.co = inv_s @ wp
        if so.data.uv_layers.active:
            uv_d = so.data.uv_layers.active.data
            for poly in so.data.polygons:
                for li in poly.loop_indices:
                    vi = so.data.loops[li].vertex_index
                    wp = mw_s @ so.data.vertices[vi].co
                    tx = clamp01((abs(wp.x - cx) - min_dx) / max(0.01, max_dx - min_dx))
                    tz = clamp01((max_z - wp.z) / max(0.01, max_z - min_z))
                    uv_d[li].uv = (0.10 + 0.72 * tx, 0.15 + 0.68 * tz)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    gold_mat = make_solid_mat("Orig_Ronin_Gold", "#EAB308", roughness=0.28, metallic=0.82)
    crimson_obi_mat = make_solid_mat("Orig_Ronin_CrimsonObi", "#991B1B", roughness=0.72)
    lacquer_saya_mat = make_solid_mat("Orig_Ronin_CrimsonSaya", "#6B0F1A", roughness=0.32, specular=0.38)
    indigo_dark_mat = make_solid_mat("Orig_Ronin_IndigoDark", "#141B38", roughness=0.66)
    obs_lacquer_mat = make_solid_mat("Orig_Ronin_ObsidianLacquer", "#14131E", roughness=0.45)
    amber_glow = make_solid_mat("Orig_Ronin_AmberGlow", "#F59E0B", roughness=0.18, emission_hex="#FBBF24", emission_strength=1.8)

    # Restyle Nidai_Kitetsu -> Astral Crimson Katana
    kat = by_name.get("Nidai_Kitetsu")
    if kat is not None:
        slot_repl = {
            "Wano_Katana_Saya": lacquer_saya_mat,
            "Wano_Gold": gold_mat,
            "Wano_Royal_Purple_Obi": indigo_dark_mat,
            "Wano_Cream_Cord": crimson_obi_mat,
        }
        for sl in kat.material_slots:
            if sl.material and sl.material.name in slot_repl:
                sl.material = slot_repl[sl.material.name]

    assign_mat(by_name.get("Wano_Pleated_Obi"), crimson_obi_mat)
    for gnm in ("Wano_Tabi_Geta_L", "Wano_Tabi_Geta_R"):
        go = by_name.get(gnm)
        if go is not None:
            for sl in go.material_slots:
                if sl.material and "Wood" in sl.material.name:
                    sl.material = lacquer_saya_mat
                else:
                    sl.material = obs_lacquer_mat

    # Map Object_20 / Object_29 upper shin slivers into dark indigo trousers swatch so zero bare-skin gap above tabi!
    for lnm in ("Object_20", "Object_29"):
        lo = by_name.get(lnm)
        if lo is not None and lo.data.uv_layers:
            for lp in lo.data.uv_layers[0].data:
                lp.uv = (0.86, 0.34)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="ronin_ponytail", gold_mat=gold_mat, crimson_mat=crimson_obi_mat)
    attach_ronin_forehead_gold_crest(hm, arm, gold_mat, indigo_dark_mat, amber_glow)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, indigo_dark_mat, gold_mat, amber_glow, add_belt=False)

    # Gold Cloudblade Obi Cord & Medallion over Wano_Pleated_Obi
    pelv_p = arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local
    bm_cord = bmesh.new()
    c_ring = [Vector((cx + 0.218*math.cos(2*math.pi*k/30), pelv_p.y + 0.048 + 0.185*math.sin(2*math.pi*k/30), 1.445)) for k in range(30)]
    add_tube(bm_cord, c_ring, [0.0085] * 30, n_sides=8, closed=True)
    co = create_mesh_in_armature("Orig_Ronin_GoldObiCord", bm_cord, arm, gold_mat, smooth=True)
    assign_analytic_weights(co, lambda _w, _i: {"Body_Pelvis_05": 0.72, "Body_Belly_06": 0.28})

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "8. Cloudblade Ronin", "accent": "#E11D48", "secondary": "#38BDF8", "arm": arm}


def build_09_white_fur_starlight_sovereign(shared: dict, head_data: dict) -> dict:
    """9. Starlight White-Fur Sovereign Kaelen (silver-crimson spiky hair + cyan-gold visor + pearl-white & royal-gold fur jacket)."""
    fname = "luffy_white_fur_jacket_v4.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm in ("Object_33", "white_shorts_fur_L", "white_shorts_fur_R"),
    )
    odir = os.path.join(WORK_DIR, "09_starlight")
    os.makedirs(odir, exist_ok=True)

    taper_trousers_and_trim_shins_for_boots(by_name, arm, cx)

    base_img = bpy.data.images.get("luffy_white_fur_jacket_2048") or bpy.data.images[0]
    body_png = paint_kaelen_base_body_texture(
        base_img, "09_starlight", shared["skin_rgb"], by_name,
        shirt_hex="#F4F7FC", lining_hex="#131C36", trousers_hex="#121B33", gloves_hex="#162036",
        shirt_stripe_col=(234, 179, 8, 42),
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_starlight_body")

    fur_png = os.path.join(odir, "starlight_pearl_fur.png")
    run_pil(f"""
import numpy as np
from PIL import Image
rng = np.random.default_rng(99)
n = np.kron(rng.random((32, 64)), np.ones((8, 4)))[:256, :256]
rgb = np.stack([242.0 + 13.0*n, 245.0 + 10.0*n, 252.0 + 3.0*n], axis=-1)
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").save({fur_png!r})
""")

    for nm in ("Object_6", "Object_13", "Object_22", "Object_17", "Object_26", "Object_31", "Object_32"):
        subdivide_mesh(by_name.get(nm), levels=1)

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Starlight_Hair", shared["hair_silver_crimson_png"], "orig_starlight_hair", roughness=0.86, specular=0.10)
    pearl_fur_mat = make_tex_mat("Orig_Starlight_PearlFur", fur_png, "orig_starlight_fur", roughness=0.90)
    pearl_leather_mat = make_solid_mat("Orig_Starlight_PearlWhite", "#F1F5FB", roughness=0.58)
    gold_mat = make_solid_mat("Orig_Starlight_Gold", "#EAB308", roughness=0.26, metallic=0.84)
    navy_mat = make_solid_mat("Orig_Starlight_Navy", "#121B33", roughness=0.68)
    crimson_trim_mat = make_solid_mat("Orig_Starlight_Crimson", "#BE123C", roughness=0.68)
    cyan_glow = make_solid_mat("Orig_Starlight_CyanGlow", "#22D3EE", roughness=0.18, emission_hex="#38BDF8", emission_strength=2.0)

    assign_mat(by_name.get("Object_32"), navy_mat)
    assign_mat(by_name.get("white_jacket_cuff_L"), pearl_fur_mat)
    assign_mat(by_name.get("white_jacket_cuff_R"), pearl_fur_mat)
    assign_mat(by_name.get("white_jacket_buttons_L"), gold_mat)
    assign_mat(by_name.get("white_jacket_buttons_R"), gold_mat)
    assign_mat(by_name.get("white_jacket_placket_L"), gold_mat)
    assign_mat(by_name.get("white_jacket_placket_R"), gold_mat)

    # Plush Starlight Pearl-White Fur Storm Collar + Gold Rim Piping around neck!
    neck_p = arm.matrix_world @ arm.data.bones["Head_Neck_037"].head_local
    bm_fur = bmesh.new()
    bm_fg = bmesh.new()
    f_pts = [
        Vector((cx + 0.156 * math.sin(a), neck_p.y + 0.008 + 0.140 * math.cos(a), 2.095 + 0.032 * (0.5 + 0.5 * math.cos(a))))
        for a in (math.radians(d) for d in range(-126, 127, 10))
    ]
    add_tube(bm_fur, f_pts, [0.044] * len(f_pts), n_sides=14, cap_ends=True, rx_scale=0.85, ry_scale=1.18)
    add_tube(bm_fg, [p + Vector((0, 0, 0.040)) for p in f_pts], [0.0075] * len(f_pts), n_sides=8, cap_ends=True)
    fo = create_mesh_in_armature("Orig_Starlight_FurCollar", bm_fur, arm, pearl_fur_mat, smooth=True)
    fg = create_mesh_in_armature("Orig_Starlight_CollarGold", bm_fg, arm, gold_mat, smooth=True)
    assign_single_bone_weight(fo, "Body_Chest_07")
    assign_single_bone_weight(fg, "Body_Chest_07")

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="full_tempest")
    attach_kaelen_cyber_hud_visor(hm, arm, gold_mat, cyan_glow, navy_mat)
    build_vanguard_armored_boots(arm, pearl_leather_mat, gold_mat, navy_mat)
    attach_forearm_bracers_and_obi_belt(arm, by_name, cx, pearl_leather_mat, gold_mat, cyan_glow, add_belt=True)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "9. Starlight White-Fur", "accent": "#38BDF8", "secondary": "#FACC15", "arm": arm}


def build_10_whole_cake_ruby_syndicate(shared: dict, head_data: dict) -> dict:
    """10. Crystal Citadel Ruby Syndicate Kaelen (obsidian-gold syndicate fedora + wine-crimson & black-gold pinstripe overcoat)."""
    fname = "luffy_whole_cake_suit_v3.glb"
    arm, by_name, f_mn, f_mx, cx = load_and_clean_outfit_scene(
        resolve_source_glb(fname, is_outfit=True),
        extra_delete_pred=lambda nm: nm == "Canon_Spiky_Hair",
    )
    odir = os.path.join(WORK_DIR, "10_ruby_syndicate")
    os.makedirs(odir, exist_ok=True)

    base_img = bpy.data.images.get("luffy_whole_cake_mafia_final_2048") or bpy.data.images[0]
    coat_obj = by_name.get("Bandai_Overcoat")

    # Paint Black-Obsidian & Burnished-Gold Pinstripe Overcoat texture + Wine-Crimson Pinstripe Suit texture!
    coat_src = save_blender_image_png(base_img, os.path.join(odir, "synd_coat_src.png"))
    coat_png = os.path.join(odir, "syndicate_pinstripe_overcoat.png")
    suit_png = os.path.join(odir, "syndicate_wine_pinstripe.png")
    if coat_obj is not None:
        mc = poly_uv_mask([(coat_obj, None)], 2048, 2048, grow=5)
        np.save(os.path.join(odir, "m_coat.npy"), mc)
    else:
        np.save(os.path.join(odir, "m_coat.npy"), np.zeros((2048, 2048), dtype=bool))

    run_pil(f"""
import os
import numpy as np
from PIL import Image, ImageDraw

W = 2048
im = Image.open({coat_src!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
px = np.asarray(im, dtype=np.float32) / 255.0
mc = np.load(os.path.join({odir!r}, "m_coat.npy"))[::-1, :]
lum = 0.299*px[...,0] + 0.587*px[...,1] + 0.114*px[...,2]
cmax, cmin = px[...,:3].max(-1), px[...,:3].min(-1)
sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
is_gold = mc & (sat > 0.30) & (px[...,0] > 0.45) & (px[...,1] > 0.30) & (px[...,2] < 0.26)
m_main = mc & (~is_gold)
if m_main.any():
    ref = max(float(np.percentile(lum[m_main], 55)), 0.10)
    sh = 1.0 + (np.clip(lum / ref, 0.42, 1.40) - 1.0) * 0.84
    obs = np.array([0.072, 0.075, 0.112], dtype=np.float32)[None, None, :] * sh[..., None]
    px[m_main, :3] = np.clip(obs[m_main], 0.0, 1.0)
if is_gold.any():
    px[is_gold, :3] = np.array([0.92, 0.73, 0.14], dtype=np.float32)

# Overlay crisp vertical burnished-gold pinstripes across the Black-Obsidian Syndicate Overcoat!
cim = Image.fromarray((np.clip(px, 0, 1)*255).astype(np.uint8), "RGBA")
p_ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
pd = ImageDraw.Draw(p_ov)
for x in range(0, W, 28):
    pd.line([(x, 0), (x, W)], fill=(234, 179, 8, 128), width=2)
pa = np.asarray(p_ov, dtype=np.float32) / 255.0
ca = np.asarray(cim, dtype=np.float32) / 255.0
al = pa[..., 3:4] * m_main[..., None].astype(np.float32)
ca[..., :3] = ca[..., :3] * (1.0 - al) + pa[..., :3] * al
Image.fromarray((np.clip(ca, 0, 1)*255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({coat_png!r})

# Rich Wine-Crimson & Gold-Pinstripe Syndicate Suit swatch
sw = 512
sim = Image.new("RGB", (sw, sw), (104, 15, 36))
sd = ImageDraw.Draw(sim)
for x in range(0, sw, 20):
    sd.line([(x, 0), (x, sw)], fill=(218, 165, 32), width=2)
    sd.line([(x + 10, 0), (x + 10, sw)], fill=(138, 22, 48), width=1)
sim.save({suit_png!r})
""")

    body_png = paint_kaelen_base_body_texture(
        base_img, "10_ruby_syndicate", shared["skin_rgb"], by_name,
        shirt_hex=None, lining_hex=None, trousers_hex=None, gloves_hex="#11131C",
    )
    replace_image_on_materials(base_img.name, body_png, "orig_kaelen_syndicate_body")

    face_mat = make_tex_mat("Orig_Kaelen_Face", shared["face_png"], "orig_kaelen_face", roughness=0.92, specular=0.05)
    skull_mat = make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02)
    hair_mat = make_tex_mat("Orig_Kaelen_Hair", shared["hair_crimson_png"], "orig_kaelen_hair", roughness=0.88, specular=0.08)
    wine_suit_mat = make_tex_mat("Orig_Syndicate_WineSuit", suit_png, "orig_syndicate_winesuit", roughness=0.72, specular=0.16, repeat=True)
    black_shirt_mat = make_solid_mat("Orig_Syndicate_BlackShirt", "#10121B", roughness=0.76)
    gold_mat = make_solid_mat("Orig_Syndicate_Gold", "#EAB308", roughness=0.26, metallic=0.84)
    obs_fedora_mat = make_solid_mat("Orig_Syndicate_ObsidianFedora", "#11131D", roughness=0.62, specular=0.20)
    oxford_mat = make_solid_mat("Orig_Syndicate_Oxford", "#0D0F17", roughness=0.32, specular=0.38)
    ruby_crystal_glow = make_solid_mat("Orig_Syndicate_RubyCrystal", "#F43F5E", roughness=0.18, emission_hex="#FB7185", emission_strength=1.5)

    if coat_obj is not None:
        recenter_misaligned_bandai_overcoat(coat_obj, arm, cx)
        coat_mat = make_tex_mat("Orig_Syndicate_PinstripeOvercoat", coat_png, "orig_syndicate_overcoat", roughness=0.76, specular=0.16)
        assign_mat(coat_obj, coat_mat)
        attach_draped_overcoat_shoulder_regalia(arm, coat_obj, cx, gold_mat, ruby_crystal_glow)

    for nm, o in by_name.items():
        if nm in ("Suit_Jacket_Torso", "Suit_Lapel_L", "Suit_Lapel_R", "Suit_PocketFlap_L", "Suit_PocketFlap_R",
                  "Suit_Slacks_L", "Suit_Slacks_R", "Suit_Slacks_Pelvis", "Suit_Sleeve_L", "Suit_Sleeve_R"):
            assign_mat(o, wine_suit_mat)
        elif nm in ("Suit_Dress_Shirt", "Suit_ShirtCollar_L", "Suit_ShirtCollar_R"):
            assign_mat(o, black_shirt_mat)
        elif nm in ("Suit_Buttons", "Suit_Necktie", "Suit_ShirtCuff_L", "Suit_ShirtCuff_R", "Mafia_Fedora_Ribbon", "Mafia_Fedora_Bow"):
            assign_mat(o, gold_mat)
        elif nm == "Mafia_Fedora":
            assign_mat(o, obs_fedora_mat)
        elif nm in ("Suit_Oxford_L", "Suit_Oxford_R"):
            assign_mat(o, oxford_mat)
        elif nm == "WCM_Rose_Boutonniere":
            if len(o.data.materials) >= 2:
                o.data.materials[0] = ruby_crystal_glow
                o.data.materials[1] = gold_mat
            else:
                assign_mat(o, ruby_crystal_glow)

    face_obj, _, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, face_mat, skull_mat)
    build_kaelen_hair(hm, arm, hair_mat, mode="hat_locks", hat_cap_z=2.372)

    apply_kaelen_outlines(arm, face_obj, hm)
    return {"fname": fname, "label": "10. Ruby Syndicate", "accent": "#F43F5E", "secondary": "#EAB308", "arm": arm}


# =============================================================================
# Heroic Kaelen Bust Cycles Portrait Renderer (512x640 JPEG, samples=18)
# =============================================================================

def render_kaelen_outfit_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    work_dir: str = WORK_DIR,
) -> None:
    """Render charismatic 3D Anime Key-Visual 512x640 JPEG portrait locked onto Kaelen's V-jaw face & crown!"""
    os.makedirs(work_dir, exist_ok=True)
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

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]

    def eval_pts(obj: bpy.types.Object) -> list[Vector]:
        ev = obj.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts_o = [mw @ v.co for v in me.vertices]
        ev.to_mesh_clear()
        return pts_o

    head_obj = next((o for o in meshes if "HeadFace" in o.name), None)
    if head_obj is not None:
        h_pts = eval_pts(head_obj)
        head_pos = sum(h_pts, Vector()) / len(h_pts)
    else:
        head_pos = Vector((0.04, -0.03, 2.31))

    # Measure top of hair / crown / horns / fedora (excluding rear giant club if taller)
    crown_pts: list[Vector] = []
    for o in meshes:
        if "club" in o.name.lower():
            continue
        crown_pts.extend(eval_pts(o))
    top_z = max(p.z for p in crown_pts) if crown_pts else (head_pos.z + 0.34)
    bot_bust_z = head_pos.z - 0.62
    v_span = max(1.06, (top_z - bot_bust_z) + 0.11)

    tgt = Vector((head_pos.x, head_pos.y + 0.035, top_z + 0.055 - v_span * 0.50))
    lens = 58.0
    dist = v_span * (lens / 36.0)
    loc = Vector((tgt.x - dist * 0.19, tgt.y - dist * 0.985, tgt.z + 0.02))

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
    sc.view_settings.exposure = -0.20

    world = bpy.data.worlds.new("KaelenViralStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.34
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
        lo.rotation_euler = (tgt - lpos).to_track_quat("-Z", "Y").to_euler()

    scale_e = max(0.8, (dist / 2.2) ** 2)
    add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, 0.95)), 200.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, 0.25)),  95.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, 0.88)), 215.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, 0.70)), 165.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    stem = os.path.splitext(os.path.basename(portrait_path))[0]
    rgba_png = os.path.join(work_dir, f"fg_{stem}.png")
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
r_bg = 12.0 + (0.42 * ar + 0.18 * sr) * core
g_bg = 14.0 + (0.42 * ag + 0.18 * sg) * core
b_bg = 26.0 + (0.42 * ab + 0.24 * sb) * core

rays1 = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.45)) ** 3.2
rays2 = (0.5 + 0.5 * np.cos(ang * 9.0 - 0.70)) ** 2.8
ray_mask = np.exp(-((dist - 0.48) / 0.58) ** 2) * (1.0 - np.exp(-(dist / 0.15) ** 2))
side_t = np.clip((nx + 0.35 - ny * 0.30) * 0.85, 0.0, 1.0)

r_bg += ray_mask * (rays1 * (ar * 0.55 * side_t + sr * 0.35 * (1.0 - side_t)) + rays2 * ar * 0.22)
g_bg += ray_mask * (rays1 * (ag * 0.55 * side_t + sg * 0.35 * (1.0 - side_t)) + rays2 * ag * 0.22)
b_bg += ray_mask * (rays1 * (ab * 0.55 * side_t + sb * 0.35 * (1.0 - side_t)) + rays2 * ab * 0.22)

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
alpha_ch = fg.split()[3]
rim = Image.new("RGBA", (PW, PH), (min(255, int(ar*0.7 + sr*0.3 + 40)), min(255, int(ag*0.7 + sg*0.3 + 40)), min(255, int(ab*0.7 + sb*0.3 + 40)), 0))
rim.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(14)).point(lambda p: int(p * 0.46)))
bg_img = Image.alpha_composite(bg_img, rim)

fg_rgb = ImageEnhance.Contrast(fg.convert("RGB")).enhance(1.06)
fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.10)
fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.14)
fg_pol = fg_rgb.convert("RGBA")
fg_pol.putalpha(alpha_ch)
bg_img = Image.alpha_composite(bg_img, fg_pol)

v_arr = np.array(bg_img.convert("RGB"), dtype=np.float32)
vig = 1.0 - np.clip((dist - 0.60) / 0.85, 0.0, 1.0) ** 1.8 * 0.40
bot = 1.0 - np.clip((yy / PH - 0.82) / 0.18, 0.0, 1.0) ** 1.5 * 0.36
v_arr *= (vig * bot)[:, :, None]

final_p = Image.fromarray(np.clip(v_arr, 0, 255).astype(np.uint8), "RGB").resize((512, 640), Image.LANCZOS)
final_p.save({portrait_path!r}, format="JPEG", quality=92, optimize=True)
""")


# =============================================================================
# Master Batch Driver
# =============================================================================

BUILDERS = [
    ("luffy_egghead_astro_v4",      "1. Neo-Aether Cyber",   build_01_egghead_neo_aether),
    ("luffy_elbaf_viking_v4",       "2. Jotunheim Runelord", build_02_elbaf_jotunheim_runelord),
    ("luffy_lucy_dressrosa_v3",     "3. Solaria Gladiator",  build_03_lucy_solaria_gladiator),
    ("luffy_onigashima_cape",       "4. Dragonspire Mantle", build_04_onigashima_dragonspire_mantle),
    ("luffy_punk_hazard_v3",        "5. Frostfire Arctic",   build_05_punk_hazard_frostfire_arctic),
    ("luffy_sabaody_return_v2",     "6. Prism Explorer",     build_06_sabaody_prism_explorer),
    ("luffy_strong_world_suit_v3",  "7. Astral Gala Boss",   build_07_strong_world_astral_gala),
    ("luffy_wano_yukata_v3",        "8. Cloudblade Ronin",   build_08_wano_cloudblade_ronin),
    ("luffy_white_fur_jacket_v4",   "9. Starlight White-Fur", build_09_white_fur_starlight_sovereign),
    ("luffy_whole_cake_suit_v3",    "10. Ruby Syndicate",    build_10_whole_cake_ruby_syndicate),
]


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", type=str, default="", help="Comma-separated stems to rebuild (empty = all 10)")
    ap.add_argument("--samples", type=int, default=18, help="Cycles portrait samples (default 18)")
    return ap.parse_args(argv)


def main() -> None:
    t0 = time.time()
    args = parse_args()
    only_set = {s.strip() for s in args.only.split(",") if s.strip()}

    os.makedirs(WORK_DIR, exist_ok=True)
    os.makedirs(OUT_GLB_DIR, exist_ok=True)
    os.makedirs(OUT_PORTRAIT_DIR, exist_ok=True)

    print("[kaelen_outfits_v5] Extracting sculpted V-jaw donor head & painting Kaelen shared textures...")
    head_data, law_png = extract_law_sculpted_head(WORK_DIR)
    shared = prepare_shared_kaelen_assets(law_png)

    for stem, label, fn in BUILDERS:
        if only_set and stem not in only_set:
            continue
        ts = time.time()
        info = fn(shared, head_data)
        out_glb = os.path.join(OUT_GLB_DIR, f"{stem}.glb")
        out_port = os.path.join(OUT_PORTRAIT_DIR, f"{stem}.jpg")

        sz_bytes = export_rigged_glb(info["arm"], out_glb)
        render_kaelen_outfit_portrait(
            out_glb,
            out_port,
            accent_hex=info["accent"],
            secondary_hex=info["secondary"],
            samples=args.samples,
            work_dir=WORK_DIR,
        )
        print(
            f"[kaelen_outfits_v5] Built {label:22s} -> {stem}.glb ({sz_bytes // 1024:4d} KB) "
            f"+ {stem}.jpg ({os.path.getsize(out_port) // 1024:2d} KB) in {time.time() - ts:.1f}s",
            flush=True,
        )

    qa_items = [(lbl, os.path.join(OUT_PORTRAIT_DIR, f"{st}.jpg")) for st, lbl, _ in BUILDERS]
    compose_portrait_qa_grid(qa_items, OUT_QA_GRID, cols=5)
    print(f"[kaelen_outfits_v5] ALL DONE in {time.time() - t0:.1f}s -> {OUT_QA_GRID}", flush=True)


if __name__ == "__main__":
    main()
