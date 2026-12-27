#!/usr/bin/env python3
"""Build Studio-Grade High-Detail 3D Rigged Original-IP Anime Hero #1: KAELEN (Sovereign Tempest).

Replaces `luffy_post_ts` ONLY in `public/models/heroes_orig/luffy_post_ts.glb` and
`public/assets/portraits_orig/luffy_post_ts.jpg` (100% isolated from live production).

Craftsmanship Architecture (matching `build_lucci_base_v2.py` & `build_luffy_egghead_v4.py`):
  1. Preserves `luffy_post_ts.glb`'s exact 116-bone armature & all 8 combat animations.
  2. Grafts sculpted sharp V-jaw Shonen anime facial topology (`law_surgeon` Object_10, earrings
     stripped, proportioned heroically onto `Head_Face_038`), painted at 2048->1024 with blazing
     golden-amber anime eyes, bold winged brows, confident smirk, astral star cheek mark, and
     ZERO One Piece scars/markings.
  3. Multi-layered 3D diamond-crescent Anime Shonen Hair (`add_lofted_ribbon` — parted forehead
     bangs, cheek-framing wolf-cut locks, 26 wild swept-back tempest spikes with raven-obsidian
     roots & crimson-ember tips) + sculpted Tempest Navigator Aero-Goggles w/ gold rims, glowing
     sky-cyan lenses & twin flowing crimson headband tails (ZERO straw hat!).
  4. Real 3D sculpted muscular neck, clavicles, pectorals & 6-pack abs (X-scar 100% erased in
     2048px UV space + diagonal dark-leather chest harness & glowing cyan-gold Tempest Core
     Medallion) + real 3D 5-finger clenched martial-arts fists wearing fingerless obsidian-and-gold
     combat gloves + armored crimson-gold forearm bracers.
  5. Tailored High-Collar Crimson-Obsidian Sovereign Battle Jacket (upturned storm collar w/ gold
     piping, obsidian-navy peaked lapels, structured shoulder epaulettes, rolled elbow cuffs, and
     7-pleat dynamic split battle-coat tails w/ navy-gold diamond filigree border) + tapered
     midnight-navy combat trousers + knee-high armored Vanguard Battle Boots (`Z = 0.000`).
  6. Crisp `#141020` inverted-hull manga ink `*Outline*` shells + 4-View Cycles Studio QA Sheet +
     2x-supersampled `512x640` JPEG Portrait.
"""

from __future__ import annotations

import json
import math
import os
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LUFFY_BACKUP = os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/luffy_post_ts.glb")
LUFFY_PUBLIC = os.path.join(ROOT_DIR, "public/models/heroes/luffy_post_ts.glb")
LAW_BACKUP = os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/law_surgeon.glb")
LAW_PUBLIC = os.path.join(ROOT_DIR, "public/models/heroes/law_surgeon.glb")

OUT_GLB = os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_post_ts.glb")
OUT_PORTRAIT = os.path.join(ROOT_DIR, "public/assets/portraits_orig/luffy_post_ts.jpg")
OUT_QA = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/kaelen_v4_cycles_qa.png"
WORK_DIR = "/tmp/kaelen_orig_v4_work"

LAW_U0, LAW_U1 = 0.0, 0.515
LAW_V0, LAW_V1 = 0.165, 0.508


# ------------------------------------------------------------------ Math & Color Helpers

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def hex_srgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hex_lin(h: str, a: float = 1.0) -> tuple[float, float, float, float]:
    r, g, b = srgb_to_linear(hex_srgb(h))
    return (r, g, b, a)


def bezier_pts(p0: Vector, p1: Vector, p2: Vector, n: int) -> list[Vector]:
    return [
        p0 * ((1.0 - t) ** 2) + p1 * (2.0 * t * (1.0 - t)) + p2 * (t ** 2)
        for t in (i / max(n - 1, 1) for i in range(n))
    ]


def catmull_rom(pts: list[Vector], samples_per_seg: int = 4) -> list[Vector]:
    if len(pts) < 2:
        return [p.copy() for p in pts]
    ext = [pts[0] * 2.0 - pts[1]] + [p.copy() for p in pts] + [pts[-1] * 2.0 - pts[-2]]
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


def run_pil(code: str) -> None:
    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    proc = subprocess.run(["/usr/bin/python3", "-c", code], capture_output=True, text=True, env=env)
    if proc.returncode != 0:
        raise RuntimeError(f"PIL helper failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")
    if proc.stdout.strip():
        print(proc.stdout.strip())


# ------------------------------------------------------------------ UV Mask Rasterizer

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


# ------------------------------------------------------------------ Extract Donor Sculpted Face

def extract_sculpted_head_mesh(law_path: str) -> tuple[dict, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    law_png = os.path.join(WORK_DIR, "src_law.png")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=law_path)
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.data.pose_position = "REST"
    bpy.context.view_layer.update()

    img_l = next(i for i in bpy.data.images if i.size[0] > 0)
    img_l.filepath_raw = law_png
    img_l.file_format = "PNG"
    img_l.save()

    o10 = bpy.data.objects["Object_10"]
    mw = o10.matrix_world
    bm = bmesh.new()
    bm.from_mesh(o10.data)
    uv_layer = bm.loops.layers.uv.active

    # Strip earrings cleanly (UV u > 0.60)
    del_faces = [f for f in bm.faces if any(lp[uv_layer].uv.x > 0.60 for lp in f.loops)]
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")

    bm.verts.ensure_lookup_table()
    verts_w = [mw @ v.co for v in bm.verts]
    faces, face_uvs = [], []
    for f in bm.faces:
        faces.append([v.index for v in f.verts])
        fuv = []
        for lp in f.loops:
            u, v = lp[uv_layer].uv.x, lp[uv_layer].uv.y
            nu = (u - LAW_U0) / (LAW_U1 - LAW_U0)
            nv = (v - LAW_V0) / (LAW_V1 - LAW_V0)
            fuv.append((nu, nv))
        face_uvs.append(fuv)
    bm.free()

    mn = Vector((min(p.x for p in verts_w), min(p.y for p in verts_w), min(p.z for p in verts_w)))
    mx = Vector((max(p.x for p in verts_w), max(p.y for p in verts_w), max(p.z for p in verts_w)))
    return {"verts": verts_w, "faces": faces, "uvs": face_uvs, "min": mn, "max": mx}, law_png


# ------------------------------------------------------------------ 2048px Studio Texture Atelier

def paint_kaelen_textures(law_png: str, luffy_png: str, by_name: dict[str, bpy.types.Object], cx: float) -> dict[str, str]:
    W = 2048
    m_shirt = poly_uv_mask([(by_name["Object_31"], None)], W, W, grow=4)
    m_shirt_ura = poly_uv_mask([(by_name["Object_32"], None)], W, W, grow=3)
    m_trousers = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.44)], W, W, grow=4)
    m_chest_skin = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z >= 1.44)], W, W, grow=4)
    m_forearms = poly_uv_mask([(by_name["Object_13"], None), (by_name["Object_22"], None)], W, W, grow=4)
    m_hands_back = poly_uv_mask([
        (by_name["Object_17"], lambda o, p: abs((o.matrix_world @ p.center).x - cx) < 1.025),
        (by_name["Object_26"], lambda o, p: abs((o.matrix_world @ p.center).x - cx) < 1.025),
    ], W, W, grow=2)
    m_hands_all = poly_uv_mask([(by_name["Object_17"], None), (by_name["Object_26"], None)], W, W, grow=3)

    for nm, arr in (
        ("shirt", m_shirt),
        ("shirt_ura", m_shirt_ura),
        ("trousers", m_trousers),
        ("chest_skin", m_chest_skin),
        ("forearms", m_forearms),
        ("hands_back", m_hands_back),
        ("hands_all", m_hands_all),
    ):
        np.save(os.path.join(WORK_DIR, f"mask_{nm}.npy"), arr)

    out = {
        "face": os.path.join(WORK_DIR, "orig_kaelen_face.png"),
        "body": os.path.join(WORK_DIR, "orig_kaelen_body.png"),
        "hair": os.path.join(WORK_DIR, "orig_kaelen_hair.png"),
        "coat": os.path.join(WORK_DIR, "orig_kaelen_coat.png"),
    }

    py_code = f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
work = {WORK_DIR!r}

# =========================================================================
# 1. KAELEN SHONEN HERO FACE (2048->1024, zero Law goatee/sideburns/eye-bags)
# =========================================================================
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

# Warm sun-kissed athletic Shonen skin lift (matches torso skin seamlessly!)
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

# Clean away forehead shadow streaks, chin goatee, sawtooth sideburns, old brows & dark under-eye bags!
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

# Bold fiery Shonen heroic eyebrows (sharp inner dip -> fierce upward outer sweep!)
for sign in (-1, 1):
    brow_top = spline2d([(CX+sign*14, 746), (CX+sign*52, 756), (CX+sign*96, 767), (CX+sign*114, 762)], 5)
    brow_bot = spline2d([(CX+sign*114, 762), (CX+sign*92, 754), (CX+sign*48, 744), (CX+sign*13, 736)], 5)
    draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), fill=255), color_rgb=(14, 16, 26), alpha=1.0, aa_blur=1.0)
    # Crisp crimson-tip accent at outer eyebrow tail
    eb_tip = spline2d([(CX+sign*84, 760), (CX+sign*104, 765), (CX+sign*114, 762), (CX+sign*92, 755)], 4)
    draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=(185, 28, 38), alpha=0.88, aa_blur=1.0)

# Crisp anime nose bridge & nostril accents
draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-5.5, 722), (CX-5.0, 694), (CX-8.0, 668)], 4)), fill=255, width=4), color_rgb=(116, 76, 56), alpha=0.45, aa_blur=1.8)

# Charismatic confident Shonen hero smirk/grin!
mouth_pts = spline2d([
    (CX - 42, 634.5),
    (CX - 22, 630.5),
    (CX,      629.8),
    (CX + 24, 631.8),
    (CX + 45, 638.5),
], 6)
draw_ink(lambda d: d.line(Lpts(mouth_pts), fill=255, width=9), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=1.0)
lip_pts = spline2d([(CX - 17, 620.8), (CX, 619.0), (CX + 17, 620.8)], 5)
draw_ink(lambda d: d.line(Lpts(lip_pts), fill=255, width=6), color_rgb=(124, 80, 58), alpha=0.68, aa_blur=1.8)

# Signature Original-IP Crimson-Gold Astral Tempest Mark on right cheek (viewer-left, CX - 86, 682)
star_cx, star_cy = CX - 84, 682
star_pts = [
    (star_cx, star_cy + 14),
    (star_cx + 4, star_cy + 4),
    (star_cx + 16, star_cy + 2),
    (star_cx + 4, star_cy - 3),
    (star_cx, star_cy - 14),
    (star_cx - 4, star_cy - 3),
    (star_cx - 16, star_cy + 2),
    (star_cx - 4, star_cy + 4),
]
draw_ink(lambda d: d.polygon(Lpts(star_pts), fill=255), color_rgb=(218, 38, 46), alpha=0.92, aa_blur=0.9)
core_pts = [(star_cx, star_cy + 6), (star_cx + 6, star_cy + 1), (star_cx, star_cy - 6), (star_cx - 6, star_cy + 1)]
draw_ink(lambda d: d.polygon(Lpts(core_pts), fill=255), color_rgb=(250, 204, 21), alpha=0.95, aa_blur=0.7)

# Crisp dark eye-socket rim line
for sign in (-1, 1):
    rim_u = spline2d([(CX + sign * 23, 732.5), (CX + sign * 62, 737.5), (CX + sign * 102, 731.5)], 5)
    draw_ink(lambda d, p=rim_u: d.line(Lpts(p), fill=255, width=7), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=0.9)

# BLAZING GOLDEN-AMBER SHONEN EYES (ox=[0..64], oy=[514..762])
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
# Luminous golden-amber lower crescent glow!
ed.ellipse([L(icx - rx*0.12, icy - ry*0.68), L(icx + rx*0.78, icy + ry*0.68)], fill=(252, 196, 38, 255))
ed.ellipse([L(icx + rx*0.18, icy - ry*0.48), L(icx + rx*0.72, icy + ry*0.48)], fill=(254, 240, 138, 255))
# Deep crimson-umber upper iris shadow
ed.ellipse([L(icx - rx*0.85, icy - ry*0.78), L(icx + rx*0.02, icy + ry*0.78)], fill=(92, 22, 14, 255))
# Sharp dark pupil + dual white anime catchlights!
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
face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out['face']!r})


# =========================================================================
# 2. KAELEN MUSCULAR BODY, JACKET, TROUSERS & FINGERLESS GLOVES (2048->1024)
#    100% erases Luffy's X chest scar, red cardigan buttons & blue denim shorts!
# =========================================================================
base_im = Image.open({luffy_png!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
px = np.asarray(base_im, dtype=np.float32) / 255.0

def load_m(nm):
    return np.load(os.path.join(work, f"mask_{{nm}}.npy"))[::-1, :]

m_shirt = load_m("shirt")
m_shirt_ura = load_m("shirt_ura")
m_trousers = load_m("trousers")
m_chest_skin = load_m("chest_skin")
m_forearms = load_m("forearms")
m_hands_back = load_m("hands_back")
m_hands_all = load_m("hands_all")

# Cleanly erase 4 painted yellow cardigan buttons on top-right jacket UV before recoloring!
b_im = Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8), "RGBA")
b_dr = ImageDraw.Draw(b_im)
b_dr.rectangle([(int(W*0.955), int(W*0.295)), (int(W*0.996), int(W*0.440))], fill=(176, 24, 38, 255))

# Cleanly erase Luffy's X-shaped chest scar (bottom-right skin island: u=0.755..0.895, PIL y=0.825..0.955)
# and rebuild crisp anime pectoral + 6-pack abdominal cel shading!
skin_base_rgb = (int(SKIN_CHEEK[0]), int(SKIN_CHEEK[1]), int(SKIN_CHEEK[2]))
skin_shad_rgb = (max(0, int(SKIN_CHEEK[0]*0.82)), max(0, int(SKIN_CHEEK[1]*0.79)), max(0, int(SKIN_CHEEK[2]*0.76)))
skin_hi_rgb   = (min(255, int(SKIN_CHEEK[0]*1.04)), min(255, int(SKIN_CHEEK[1]*1.03)), min(255, int(SKIN_CHEEK[2]*1.02)))

scar_patch = Image.new("L", (W, W), 0)
ImageDraw.Draw(scar_patch).ellipse([(int(W*0.755), int(W*0.818)), (int(W*0.892), int(W*0.962))], fill=255)
scar_patch = scar_patch.filter(ImageFilter.GaussianBlur(18))
b_im.paste(Image.new("RGBA", (W, W), skin_base_rgb + (255,)), (0, 0), scar_patch)

# Paint crisp athletic anime pectoral underside & center sternum + abdominal cel lines (zero scar!)
anat_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ad = ImageDraw.Draw(anat_layer)
cx_t = int(W * 0.824)
# Center linea alba vertical muscle groove
ad.line([(cx_t, int(W*0.810)), (cx_t, int(W*0.968))], fill=skin_shad_rgb + (185,), width=8)
# Pectoral lower contours
ad.arc([(cx_t - int(W*0.068), int(W*0.805)), (cx_t - 4, int(W*0.862))], start=15, end=155, fill=skin_shad_rgb + (210,), width=10)
ad.arc([(cx_t + 4, int(W*0.805)), (cx_t + int(W*0.068), int(W*0.862))], start=25, end=165, fill=skin_shad_rgb + (210,), width=10)
# Crisp anime 6-pack horizontal & lateral abdominal cel definitions
for ay_f in (0.888, 0.922, 0.954):
    ay_i = int(W * ay_f)
    ad.line([(cx_t - int(W*0.036), ay_i), (cx_t - 6, ay_i + 3)], fill=skin_shad_rgb + (165,), width=6)
    ad.line([(cx_t + 6, ay_i + 3), (cx_t + int(W*0.036), ay_i)], fill=skin_shad_rgb + (165,), width=6)
ad.line([(cx_t - int(W*0.042), int(W*0.865)), (cx_t - int(W*0.036), int(W*0.965))], fill=skin_shad_rgb + (155,), width=6)
ad.line([(cx_t + int(W*0.042), int(W*0.865)), (cx_t + int(W*0.036), int(W*0.965))], fill=skin_shad_rgb + (155,), width=6)
anat_layer = anat_layer.filter(ImageFilter.GaussianBlur(2.5))
b_im = Image.alpha_composite(b_im, anat_layer)

px = np.asarray(b_im, dtype=np.float32) / 255.0

def recolor(arr, mask, target_hex, keep_shading=0.72, ref_pct=55, min_sh=0.46, max_sh=1.26):
    if not mask.any():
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

# Harmonize bare chest/neck/forearms to exact lifted face skin tone!
skin_hex = "#{{:02x}}{{:02x}}{{:02x}}".format(*skin_base_rgb)
px = recolor(px, m_chest_skin | m_forearms, skin_hex, keep_shading=0.62, min_sh=0.70, max_sh=1.08)

# Sleek sculpted 5-finger obsidian-leather martial-arts combat gloves (preserves every 3D finger crease cleanly!)
px = recolor(px, m_hands_all, "#1A2030", keep_shading=0.85, min_sh=0.52, max_sh=1.45)

# Rich Sovereign Crimson Battle Jacket (#B91C1C) + Deep Obsidian-Navy Inner Lining (#131829)
px = recolor(px, m_shirt, "#B91C1C", keep_shading=0.82, min_sh=0.48, max_sh=1.24)
px = recolor(px, m_shirt_ura, "#131829", keep_shading=0.65, min_sh=0.50, max_sh=1.20)

# Tapered Midnight-Navy Combat Trousers (#172038) — completely replaces blue denim & white fur!
px = recolor(px, m_trousers, "#172038", keep_shading=0.70, min_sh=0.52, max_sh=1.22)

body_final = Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8), "RGBA")
# Subtle diagonal crimson wind-weave accent lines on jacket UV
j_ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
jd = ImageDraw.Draw(j_ov)
for k in range(-W, W * 2, 44):
    jd.line([(k, 0), (k + W, W)], fill=(238, 68, 78, 34), width=3)
j_arr = np.asarray(j_ov, dtype=np.float32) / 255.0
base_arr = np.asarray(body_final, dtype=np.float32) / 255.0
ja = j_arr[..., 3:4] * m_shirt[..., None].astype(np.float32)
base_arr[..., :3] = base_arr[..., :3] * (1.0 - ja) + j_arr[..., :3] * ja
Image.fromarray((np.clip(base_arr, 0, 1) * 255).astype(np.uint8), "RGBA").convert("RGB").resize((1024, 1024), Image.LANCZOS).save({out['body']!r})


# =========================================================================
# 3. KAELEN ANIME HAIR TEXTURE (u=across strand, v=1 root -> v=0 blazing crimson tip!)
# =========================================================================
hw = 512
yy, xx = np.mgrid[0:hw, 0:hw].astype(np.float32) / hw  # PIL yy=0 is v=1 (root), yy=1 is v=0 (tip)
strand_wave = (
    0.52 * np.sin(xx * math.pi * 18.0 + np.sin(yy * math.pi * 3.0) * 0.5)
    + 0.30 * np.sin(xx * math.pi * 36.0)
    + 0.18 * np.cos(xx * math.pi * 6.0)
)
sn = np.clip(strand_wave * 0.5 + 0.5, 0.0, 1.0)
halo = np.exp(-((yy - 0.34 - 0.03*np.sin(xx*math.pi*6.0)) / 0.075) ** 2) * (0.45 + 0.55 * sn)
edge_ao = 0.68 + 0.32 * (np.sin(xx * math.pi) ** 0.5)

# Blazing crimson-scarlet ember gradient along lower 32% of each sharp anime spike tip!
ember_t = np.clip((yy - 0.64) / 0.34, 0.0, 1.0) ** 1.35
r_root = (14.0 + sn * 10.0 + halo * 26.0) * edge_ao
g_root = (17.0 + sn * 12.0 + halo * 34.0) * edge_ao
b_root = (28.0 + sn * 18.0 + halo * 54.0) * edge_ao

r_tip = (212.0 + sn * 38.0) * edge_ao
g_tip = (32.0  + sn * 44.0 * (ember_t ** 1.5)) * edge_ao
b_tip = (38.0  + sn * 16.0) * edge_ao

hr = r_root * (1.0 - ember_t) + r_tip * ember_t
hg = g_root * (1.0 - ember_t) + g_tip * ember_t
hb = b_root * (1.0 - ember_t) + b_tip * ember_t
Image.fromarray(np.clip(np.stack([hr, hg, hb], axis=-1), 0, 255).astype(np.uint8), "RGB").save({out['hair']!r})


# =========================================================================
# 4. PLEATED SPLIT BATTLE-COAT TAILS TEXTURE (crimson drapery + navy/gold filigree hem!)
# =========================================================================
cw = 1024
cyy, cxx = np.mgrid[0:cw, 0:cw].astype(np.float32) / cw  # cyy=0 waist, cyy=1 lower hem
pleat = 0.5 + 0.5 * np.cos((cxx - 0.5) * math.pi * 14.0)
shade = 1.0 - (1.0 - pleat) * 0.28 * (0.35 + 0.65 * (cyy ** 0.65))
waist_ao = 0.78 + 0.22 * np.clip(cyy / 0.16, 0.0, 1.0)
cr = 196.0 * shade * waist_ao
cg = 26.0  * shade * waist_ao
cb = 34.0  * (shade + 0.04*(1.0 - shade)) * waist_ao
coat_im = Image.fromarray(np.clip(np.stack([cr, cg, cb], axis=-1), 0, 255).astype(np.uint8), "RGB")
cd = ImageDraw.Draw(coat_im)
for k in range(1, 14, 2):
    px_i = int((k / 14.0) * cw)
    cd.line([(px_i, int(cw*0.10)), (px_i, int(cw*0.86))], fill=(104, 12, 20), width=4)
# Regal Obsidian-Navy + Gold Geometric Diamond Filigree Hem Band!
cd.rectangle([(0, int(cw*0.855)), (cw, int(cw*0.874))], fill=(224, 178, 54))
cd.rectangle([(0, int(cw*0.874)), (cw, int(cw*0.958))], fill=(18, 24, 42))
for gx in range(28, cw, 56):
    gy = int(cw * 0.916)
    cd.polygon([(gx, gy-13), (gx+13, gy), (gx, gy+13), (gx-13, gy)], fill=(234, 190, 64))
    cd.polygon([(gx, gy-6), (gx+6, gy), (gx, gy+6), (gx-6, gy)], fill=(56, 189, 248))
cd.rectangle([(0, int(cw*0.958)), (cw, cw)], fill=(224, 178, 54))
bw = int(cw * 0.024)
for bx0, bx1 in [(0, bw), (cw - bw, cw)]:
    cd.rectangle([(bx0, 0), (bx1, int(cw*0.874))], fill=(224, 178, 54))
coat_im.save({out['coat']!r})
print("[kaelen_v4] Painted all 4 studio 2K->1K textures successfully.")
"""
    run_pil(py_code)
    return out


# ------------------------------------------------------------------ Material & Mesh Builders

def load_packed_image(filepath: str, name: str) -> bpy.types.Image:
    img = bpy.data.images.load(filepath, check_existing=False)
    img.name = name
    img.colorspace_settings.name = "sRGB"
    img.pack()
    return img


def make_tex_mat(name: str, img_path: str, img_name: str, roughness: float = 0.88,
                 metallic: float = 0.0, specular: float = 0.08, double_sided: bool = False) -> bpy.types.Material:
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


def make_solid_mat(name: str, hex_col: str, roughness: float = 0.72,
                   metallic: float = 0.0, specular: float = 0.16,
                   double_sided: bool = False, emission_hex: str | None = None,
                   emission_strength: float = 0.0, backface_culling: bool | None = None) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = (not double_sided) if backface_culling is None else backface_culling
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


def set_smooth(obj: bpy.types.Object) -> None:
    me = obj.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()


def create_mesh_in_armature(name: str, bm: bmesh.types.BMesh, arm: bpy.types.Object,
                            mat: bpy.types.Material, smooth: bool = True,
                            recalc_normals: bool = True) -> bpy.types.Object:
    inv_arm = arm.matrix_world.inverted()
    for v in bm.verts:
        v.co = inv_arm @ v.co
    if recalc_normals:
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
    bpy.context.view_layer.update()
    return obj


def assign_single_bone_weight(obj: bpy.types.Object, bone_name: str) -> None:
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    idxs = [v.index for v in obj.data.vertices]
    if idxs:
        vg.add(idxs, 1.0, "REPLACE")


def assign_analytic_weights(obj: bpy.types.Object, fn) -> None:
    obj.vertex_groups.clear()
    vgs: dict[str, bpy.types.VertexGroup] = {}
    mw = obj.matrix_world
    for v in obj.data.vertices:
        wp = mw @ v.co
        wdict = fn(wp, v.index)
        tot = sum(wdict.values()) or 1.0
        for bn, w in wdict.items():
            if w <= 1e-4:
                continue
            g = vgs.get(bn)
            if g is None:
                g = obj.vertex_groups.new(name=bn)
                vgs[bn] = g
            g.add([v.index], w / tot, "REPLACE")


def transfer_weights_kdtree(target: bpy.types.Object, sources: list[bpy.types.Object],
                            k: int = 5, power: float = 2.0,
                            allowed_bones: set[str] | None = None,
                            fallback_bone: str = "Body_Chest_07") -> None:
    pts = []
    weights = []
    for s in sources:
        smw = s.matrix_world
        s_names = [g.name for g in s.vertex_groups]
        for sv in s.data.vertices:
            w_entry = []
            for ge in sv.groups:
                bn = s_names[ge.group]
                if allowed_bones is None or bn in allowed_bones:
                    if ge.weight > 1e-3:
                        w_entry.append((bn, ge.weight))
            if w_entry:
                pts.append(smw @ sv.co)
                weights.append(w_entry)

    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()

    target.vertex_groups.clear()
    vg_map: dict[str, bpy.types.VertexGroup] = {}

    def get_vg(bn: str) -> bpy.types.VertexGroup:
        g = vg_map.get(bn)
        if g is None:
            g = target.vertex_groups.new(name=bn)
            vg_map[bn] = g
        return g

    tmw = target.matrix_world
    for tv in target.data.vertices:
        tw = tmw @ tv.co
        hits = kd.find_n(tw, k)
        acc: dict[str, float] = {}
        for _, idx, dist in hits:
            inv_d = 1.0 / (max(dist, 1e-4) ** power)
            for bn, w in weights[idx]:
                acc[bn] = acc.get(bn, 0.0) + w * inv_d
        if not acc:
            get_vg(fallback_bone).add([tv.index], 1.0, "REPLACE")
            continue
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(w for _, w in top)
        for bn, w in top:
            get_vg(bn).add([tv.index], w / tot, "REPLACE")


def subdivide_mesh(obj: bpy.types.Object | None, levels: int = 1) -> None:
    if obj is None or levels <= 0:
        return
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    # Move Subsurf above Armature modifier before applying!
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


def add_lofted_ribbon(bm: bmesh.types.BMesh, uv_layer, spine: list[Vector],
                      widths: list[float], depths: list[float],
                      normal_hint: Vector, n_sides: int = 8,
                      crescent: float = 0.35, cap_tip: bool = True) -> None:
    """Diamond-crescent anime hair lock with sharp outer ridge, cupped inner face & pointed tip!"""
    n = len(spine)
    rings: list[list[bmesh.types.BMVert]] = []
    prev_up = normal_hint.normalized()
    for i in range(n):
        tang = (spine[1] - spine[0]).normalized() if i == 0 else (
            (spine[-1] - spine[-2]).normalized() if i == n - 1 else (spine[i + 1] - spine[i - 1]).normalized()
        )
        out = prev_up - tang * prev_up.dot(tang)
        if out.length < 1e-4:
            out = Vector((0, -1, 0)) - tang * Vector((0, -1, 0)).dot(tang)
        out.normalize()
        prev_up = out
        side = tang.cross(out).normalized()

        w, d = widths[i], depths[i]
        if i == n - 1 and cap_tip:
            rings.append([bm.verts.new(spine[i])])
            continue
        ring = []
        for s in range(n_sides):
            ang = 2.0 * math.pi * s / n_sides
            sx = math.cos(ang) * w
            sy = math.sin(ang) * d
            if math.sin(ang) > 0:
                sy *= 1.22
            else:
                sy *= (1.0 - crescent)
            ring.append(bm.verts.new(spine[i] + side * sx + out * sy))
        rings.append(ring)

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
                    u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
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
                    u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u0, v1)
                except ValueError:
                    pass
    if len(rings[0]) >= 3:
        try:
            f = bm.faces.new(list(reversed(rings[0])))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 1.0)
        except ValueError:
            pass


def add_tube(bm: bmesh.types.BMesh, pts: list[Vector], radii: list[float],
             n_sides: int = 12, cap_ends: bool = True, closed: bool = False,
             rx_scale: float = 1.0, ry_scale: float = 1.0, uv_layer=None) -> None:
    n = len(pts)
    rings = []
    ref = Vector((0, 0, 1))
    for i in range(n):
        if closed:
            t = (pts[(i + 1) % n] - pts[(i - 1) % n]).normalized()
        elif i == 0:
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
        ring = [
            bm.verts.new(pts[i] + u * (math.cos(a) * r * rx_scale) + v * (math.sin(a) * r * ry_scale))
            for a in (2.0 * math.pi * s / n_sides for s in range(n_sides))
        ]
        rings.append(ring)
    pairs = list(zip(rings, rings[1:] + [rings[0]])) if closed else list(zip(rings, rings[1:]))
    for idx, (r0, r1) in enumerate(pairs):
        for s in range(n_sides):
            sn = (s + 1) % n_sides
            try:
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                if uv_layer is not None:
                    v0, v1 = idx / float(max(1, len(pairs))), (idx + 1) / float(max(1, len(pairs)))
                    u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass
    if cap_ends and not closed and len(rings) >= 2:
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
                  u_seg: int = 18, v_seg: int = 12, uv_layer=None) -> list[bmesh.types.BMVert]:
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((radii.x, radii.y, radii.z, 1.0))
    )
    res = bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0, matrix=mat)
    verts = res["verts"]
    if uv_layer is not None:
        vset = set(verts)
        inv = mat.inverted()
        for f in bm.faces:
            if f.verts[0] in vset:
                for lp in f.loops:
                    lc = inv @ lp.vert.co
                    u = 0.5 + math.atan2(lc.x, -lc.y) / (2.0 * math.pi)
                    v = 0.5 + math.asin(max(-1.0, min(1.0, lc.z))) / math.pi
                    lp[uv_layer].uv = (u, v)
    return verts


def add_bevel_box_bm(bm: bmesh.types.BMesh, center: Vector, size: tuple[float, float, float],
                     bevel: float = 0.004, segs: int = 2, rot_euler: tuple[float, float, float] = (0, 0, 0)) -> None:
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    sx, sy, sz = size
    for v in tmp.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=min(bevel, min(size) * 0.42), segments=segs, affect="EDGES", clamp_overlap=True)
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    bmesh.ops.rotate(tmp, cent=Vector(), matrix=rot_m, verts=tmp.verts)
    bmesh.ops.translate(tmp, vec=center, verts=tmp.verts)
    vmap = {v.index: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces:
        try:
            bm.faces.new([vmap[v.index] for v in f.verts])
        except ValueError:
            pass
    tmp.free()


def add_inverted_hull_outline(src_obj: bpy.types.Object, thickness_m: float,
                              outline_mat: bpy.types.Material,
                              arm: bpy.types.Object,
                              vert_filter=None) -> bpy.types.Object:
    me_copy = src_obj.data.copy()
    me_copy.name = f"{src_obj.name}_Outline"
    out_obj = bpy.data.objects.new(me_copy.name, me_copy)
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    for vg in src_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)
    for vi, v in enumerate(src_obj.data.vertices):
        for g in v.groups:
            out_obj.vertex_groups[src_obj.vertex_groups[g.group].name].add([vi], g.weight, "REPLACE")

    mw = src_obj.matrix_world
    inv_mw = mw.inverted()

    bm = bmesh.new()
    bm.from_mesh(me_copy)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    if vert_filter is not None:
        keep_v = {v.index for v in bm.verts if vert_filter(mw @ v.co, v)}
        del_faces = [f for f in bm.faces if any(v.index not in keep_v for v in f.verts)]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.verts.ensure_lookup_table()
    bm.normal_update()

    # Weld coincident UV-seam normals in world space so split islands expand smoothly without cracks
    pos_normals: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * 2000)), int(round(w.y * 2000)), int(round(w.z * 2000)))
        wn = mw.to_3x3() @ v.normal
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
        v.co = inv_mw @ (w + pos_normals[key] * thickness_m)

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me_copy)
    bm.free()

    me_copy.materials.clear()
    me_copy.materials.append(outline_mat)
    set_smooth(out_obj)
    mod = out_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return out_obj


# ------------------------------------------------------------------ Sculpted Character Components

def build_grafted_kaelen_head(head_data: dict, luffy_face_min: Vector, luffy_face_max: Vector,
                              arm: bpy.types.Object, face_mat: bpy.types.Material,
                              skull_mat: bpy.types.Material) -> tuple[bpy.types.Object, dict]:
    l_mn, l_mx = head_data["min"], head_data["max"]
    l_cx = 0.5 * (l_mn.x + l_mx.x)
    l_w, l_h = l_mx.x - l_mn.x, l_mx.z - l_mn.z

    t_cx = 0.5 * (luffy_face_min.x + luffy_face_max.x)
    t_w = luffy_face_max.x - luffy_face_min.x
    t_h = luffy_face_max.z - luffy_face_min.z

    # Sleek handsome Shonen V-jaw proportions seated seamlessly onto neck!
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

    # Inner dark cranium center strictly behind face & eye sockets so zero occlusion!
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
    # Ensure 100% of open-shell face polygons point outward away from skull_center (never flip one cheek!)
    bm.normal_update()
    flip_f = [f for f in bm.faces if f.normal.dot(f.calc_center_median() - skull_center) < 0.0]
    if flip_f:
        bmesh.ops.reverse_faces(bm, faces=flip_f)
    face_obj = create_mesh_in_armature("Orig_Kaelen_HeadFace", bm, arm, face_mat, smooth=True, recalc_normals=False)
    assign_single_bone_weight(face_obj, "Head_Face_038")

    # Inner dark cranium closing back of skull cleanly (strictly behind y >= h_mn.y + h_d * 0.48)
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
    return face_obj, hm


def build_shonen_tempest_hair_and_goggles(hm: dict, arm: bpy.types.Object, mats: dict) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build multi-layered diamond-crescent Anime Shonen Hair + Tempest Navigator Aero-Goggles."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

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
            if t < 0.28:
                wt = w_root + (w_mid - w_root) * (t / 0.28)
            else:
                u = (t - 0.28) / 0.72
                wt = w_mid * (1.0 - u ** 1.45)
            dt = d_mid * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.9))
            widths.append(max(0.0008, wt))
            depths.append(max(0.0008, dt))
        add_lofted_ribbon(bm, uv_layer, pts, widths, depths, out_dir, n_sides=8, crescent=crescent, cap_tip=True)

    # 1. Full anime hair crown dome base (strictly above/behind forehead & eye sockets so zero occlusion!)
    dome_verts = add_ellipsoid(
        bm,
        Vector((cx, fy + hm["d"] * 0.94, sc.z + 0.036)),
        Vector((sr.x * 1.12, hm["d"] * 0.62, sr.z * 0.96)),
        u_seg=24, v_seg=14, uv_layer=uv_layer,
    )
    min_dome_y = fy + hm["d"] * 0.50
    for dv in dome_verts:
        if dv.co.z < hz + 0.016 and dv.co.y < min_dome_y:
            dv.co.y = min_dome_y

    # 2. Asymmetric dynamic Shonen forehead bangs (parted cleanly above fierce brows & blazing amber eyes!)
    bang_specs = [
        # Center-left & center-right split hero strands (perched above eyebrows!)
        ([(-0.010, fy + 0.022, hz + 0.038), (-0.028, fy - 0.004, hz + 0.010), (-0.044, fy - 0.006, hm["brow_z"] + 0.018)], 0.020, 0.023, 0.012, Vector((-0.18, -0.97, 0.10))),
        ([( 0.012, fy + 0.022, hz + 0.038), ( 0.034, fy - 0.004, hz + 0.012), ( 0.054, fy - 0.005, hm["brow_z"] + 0.022)], 0.020, 0.023, 0.012, Vector(( 0.22, -0.96, 0.10))),
        # Sweeping outer temple-framing bangs (curving outside eye width!)
        ([(-0.038, fy + 0.024, hz + 0.040), (-0.090, fy + 0.008, hz + 0.006), (-0.126, fy + 0.030, hm["eye_z"] + 0.008)], 0.024, 0.028, 0.014, Vector((-0.58, -0.80, 0.10))),
        ([( 0.040, fy + 0.024, hz + 0.040), ( 0.094, fy + 0.008, hz + 0.008), ( 0.130, fy + 0.032, hm["eye_z"] + 0.010)], 0.024, 0.028, 0.014, Vector(( 0.58, -0.80, 0.10))),
    ]
    for ctrl, wr, wm, dm, od in bang_specs:
        add_spike(ctrl, wr, wm, dm, od)

    # 3. Sharp cheek-framing wolf-cut temple sideburns (in front of ears, framing V-jawline!)
    for s in (-1, 1):
        add_spike([
            (s * 0.088, fy + 0.042, hz + 0.024),
            (s * 0.122, fy + 0.038, hm["eye_z"] - 0.010),
            (s * 0.126, fy + 0.048, hm["min"].z + 0.052),
            (s * 0.106, fy + 0.056, hm["min"].z - 0.012),
        ], 0.024, 0.030, 0.015, Vector((s * 0.86, -0.48, 0.05)))
        # Secondary flared ear-side spike
        add_spike([
            (s * 0.102, fy + 0.082, hz + 0.020),
            (s * 0.154, fy + 0.098, hm["eye_z"] + 0.015),
            (s * 0.192, fy + 0.126, hm["eye_z"] - 0.022),
        ], 0.028, 0.036, 0.018, Vector((s * 0.94, -0.15, 0.18)))

    # 4. Wild Multi-Tiered Swept-Back Shonen Tempest Spikes (Upper Crown + Mid-Crown + Nape Mane!)
    crown_z = hm["max"].z + 0.008
    # Tier A: 9 Dramatic High Crown Tempest Spikes sweeping upward & backward!
    for i in range(9):
        frac = (i / 8.0) * 2.0 - 1.0  # -1..+1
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

    # Tier B: 11 Wide Lateral & Rear Swept-Out Anime Spikes creating unmistakable dynamic silhouette!
    for i in range(11):
        frac = (i / 10.0) * 2.0 - 1.0
        ang = frac * math.radians(102)
        rx0 = math.sin(ang) * (sr.x * 0.94)
        ry0 = sc.y + math.cos(ang * 0.55) * (sr.y * 0.72)
        z0 = sc.z + 0.045 - 0.015 * abs(frac)
        flare = 0.148 + (0.024 if i % 2 == 0 else -0.010)
        dz = 0.062 - 0.038 * (1.0 - abs(frac)) + (0.018 if i % 3 == 0 else 0.0)
        add_spike([
            (rx0 * 0.85, ry0 * 0.92, z0),
            (rx0 + math.sin(ang) * flare * 0.58, ry0 + 0.075, z0 + dz * 0.65),
            (rx0 + math.sin(ang) * flare, ry0 + 0.155, z0 + dz),
        ], 0.036, 0.046, 0.024, Vector((math.sin(ang), 0.55, 0.25)))

    # Tier C: 7 Nape Wolf-Cut Spikes flaring gracefully above the high storm collar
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

    hair_obj = create_mesh_in_armature("Orig_Kaelen_Hair", bm, arm, mats["hair"], smooth=True)
    assign_single_bone_weight(hair_obj, "Head_Face_038")

    # 5. Sculpted Tempest Navigator Aero-Goggles + Flowing Crimson Headband Tails (ZERO straw hat!)
    bm_g = bmesh.new()
    bm_gold = bmesh.new()
    bm_lens = bmesh.new()
    bm_tail = bmesh.new()

    g_z = hz + 0.054
    g_cy = fy + hm["d"] * 0.80
    g_rx = sr.x * 1.18
    g_ry = hm["d"] * 0.78

    # Headband strap wrapping snugly over upper hair crown
    strap_pts = [
        Vector((cx + g_rx * math.sin(a), g_cy - g_ry * math.cos(a), g_z + 0.014 * math.sin(abs(a))))
        for a in (math.radians(deg) for deg in range(0, 360, 12))
    ]
    add_tube(bm_g, strap_pts, [0.014] * len(strap_pts), n_sides=10, closed=True, rx_scale=0.55, ry_scale=1.35)

    # Dual beveled gold aviator rims + glowing sky-cyan lenses perched high on forehead!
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
        # Dark outer housing barrel
        add_tube(bm_g, [lc - nrm * 0.018, lc + nrm * 0.004], [0.044, 0.046], n_sides=18, cap_ends=True)
        # Glowing sky-cyan curved lens dome!
        add_ellipsoid(
            bm_lens,
            lc + nrm * 0.003,
            Vector((0.042, 0.012, 0.031)),
            rot_euler=(math.radians(-12), 0.0, -ang_c * 0.45),
            u_seg=16, v_seg=10,
        )

    # Center gold bridge bar between goggle lenses
    br_0 = Vector((cx - 0.018, g_cy - g_ry - 0.016, g_z + 0.008))
    br_1 = Vector((cx + 0.018, g_cy - g_ry - 0.016, g_z + 0.008))
    add_tube(bm_gold, [br_0, br_1], [0.0075, 0.0075], n_sides=8, cap_ends=True)

    # Twin dynamic crimson headband tails streaming from rear knot!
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

    g_strap_obj = create_mesh_in_armature("Orig_Kaelen_GoggleFrame", bm_g, arm, mats["obsidian"], smooth=True)
    g_gold_obj = create_mesh_in_armature("Orig_Kaelen_GoggleGold", bm_gold, arm, mats["gold"], smooth=True)
    g_lens_obj = create_mesh_in_armature("Orig_Kaelen_GoggleLens", bm_lens, arm, mats["cyan_glow"], smooth=True)
    g_tail_obj = create_mesh_in_armature("Orig_Kaelen_HeadbandTails", bm_tail, arm, mats["crimson"], smooth=True)
    for go in (g_strap_obj, g_gold_obj, g_lens_obj, g_tail_obj):
        assign_single_bone_weight(go, "Head_Face_038")

    return hair_obj, g_strap_obj


def tailor_base_body_and_jacket(by_name: dict[str, bpy.types.Object], arm: bpy.types.Object, cx: float) -> None:
    """Transform base torso/trousers & open jacket into sleek Sovereign Tempest athletic silhouette."""
    o6 = by_name["Object_6"]
    mw6, inv6 = o6.matrix_world, o6.matrix_world.inverted()
    bm6 = bmesh.new()
    bm6.from_mesh(o6.data)

    l_th_x = (arm.matrix_world @ arm.data.bones["LLeg_Thigh_092"].head_local).x
    r_th_x = (arm.matrix_world @ arm.data.bones["RLeg_Thigh_0108"].head_local).x
    pelv_y = (arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local).y

    cuff_verts = []
    for v in bm6.verts:
        wp = mw6 @ v.co
        if wp.z < 1.04:
            # Flatten fluffy shorts cuff into sleek tapered combat trousers tucking into knee-high boots!
            cuff_verts.append(v)
            ax = l_th_x if wp.x > cx else r_th_x
            ay = 0.066
            dx, dy = wp.x - ax, wp.y - ay
            rad = math.hypot(dx, dy)
            if rad > 1e-4:
                target_r = min(rad, 0.096)
                sc = (rad * 0.15 + target_r * 0.85) / rad
                wp.x = ax + dx * sc
                wp.y = ay + dy * sc
            v.co = inv6 @ wp
        elif 1.36 <= wp.z <= 1.53:
            # Slim waist cloth bulge so royal-navy obi sash & tactical gold belt sit flush!
            ay = pelv_y + 0.012
            dx, dy = wp.x - cx, wp.y - ay
            er = math.hypot(dx / 0.198, dy / 0.142)
            if er > 1.0:
                wp.x = cx + dx / er
                wp.y = ay + dy / er
                v.co = inv6 @ wp
    if cuff_verts:
        bmesh.ops.smooth_vert(bm6, verts=cuff_verts, factor=0.68, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm6.to_mesh(o6.data)
    bm6.free()

    # Extend bare forearm shoulder end slightly inward so rolled elbow cuffs overlap cleanly
    for arm_nm, sgn in (("Object_13", 1.0), ("Object_22", -1.0)):
        ao = by_name[arm_nm]
        amw, ainv = ao.matrix_world, ao.matrix_world.inverted()
        min_dx = min(abs((amw @ v.co).x - cx) for v in ao.data.vertices)
        for v in ao.data.vertices:
            wp = amw @ v.co
            if abs(wp.x - cx) <= min_dx + 0.03:
                wp.x -= sgn * 0.030
                v.co = ainv @ wp

    # Tailor open jacket (Object_31 & Object_32): stabilize flap bones & shorten sleeves to crisp rolled elbow cuffs!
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
                oy, oz = wp.y - 0.085, wp.z - 2.022
                rad = math.hypot(oy, oz)
                target_r = 0.094 - 0.018 * t_arm + 0.006 * math.sin(math.pi * t_arm)
                if nm == "Object_32":
                    target_r -= 0.008
                if rad > 1e-4:
                    blend = 0.65 + 0.30 * t_arm
                    nr = rad * (1.0 - blend) + target_r * blend
                    wp.y = 0.085 + oy * (nr / rad)
                    wp.z = 2.022 + oz * (nr / rad)
                v.co = inv @ wp
            else:
                if nm == "Object_32" and wp.z < 2.04:
                    wp.x = cx + (wp.x - cx) * 0.93
                    wp.y = 0.048 + (wp.y - 0.048) * 0.90
                if wp.z < 1.66:
                    if wp.z < 1.435:
                        wp.z = 1.430 + max(0.0, wp.z - 1.32) * 0.05
                    t_low = clamp01((1.66 - wp.z) / 0.205)
                    ay = pelv_y + 0.012
                    rx_lim, ry_lim = 0.206 - 0.014 * t_low, 0.156 - 0.012 * t_low
                    dx, dy = wp.x - cx, wp.y - ay
                    er = math.hypot(dx / rx_lim, dy / ry_lim)
                    if er > 1.0:
                        wp.x = cx + dx / er
                        wp.y = ay + dy / er
                    hem_verts.append(v)
                v.co = inv @ wp
        if hem_verts:
            bmesh.ops.smooth_vert(bm, verts=hem_verts, factor=0.55, use_axis_x=True, use_axis_y=True, use_axis_z=False)
        bm.to_mesh(o.data)
        bm.free()

    # Bisect bare shins cleanly at z = 0.44 deep inside knee-high Vanguard Battle Boots (ZERO sandals/bare shins!)
    l_kn_x = (arm.matrix_world @ arm.data.bones["LLeg_Calf_094"].head_local).x
    r_kn_x = (arm.matrix_world @ arm.data.bones["RLeg_Calf_0109"].head_local).x
    for leg_nm, kx in (("Object_20", l_kn_x), ("Object_29", r_kn_x)):
        bisect_and_trim_below_z(by_name[leg_nm], 0.44)
        lo = by_name[leg_nm]
        lmw, linv = lo.matrix_world, lo.matrix_world.inverted()
        for v in lo.data.vertices:
            wp = lmw @ v.co
            # Recolor remaining upper calf sliver (0.44..0.92) into trouser UV island so trousers meet boot top seamlessly!
            t = clamp01((0.62 - wp.z) / 0.18)
            wp.x = kx + (wp.x - kx) * (1.0 - 0.14 * t)
            wp.y = 0.068 + (wp.y - 0.068) * (1.0 - 0.14 * t)
            v.co = linv @ wp
        # Map remaining upper shin UVs into dark midnight-navy trouser swatch (u=0.84..0.94, v=0.30..0.40)
        uv_l = lo.data.uv_layers[0].data
        for lp in uv_l:
            lp.uv = (0.86, 0.34)


def build_sovereign_coat_collar_and_harness(arm: bpy.types.Object, by_name: dict[str, bpy.types.Object],
                                            cx: float, mats: dict) -> dict[str, bpy.types.Object]:
    o6 = by_name["Object_6"]
    o31 = by_name["Object_31"]
    bvh_body = BVHTree.FromPolygons(
        [o6.matrix_world @ v.co for v in o6.data.vertices],
        [tuple(t.vertices) for t in (o6.data.calc_loop_triangles() or o6.data.loop_triangles)],
    )
    bvh_jacket = BVHTree.FromPolygons(
        [o31.matrix_world @ v.co for v in o31.data.vertices],
        [tuple(t.vertices) for t in (o31.data.calc_loop_triangles() or o31.data.loop_triangles)],
    )

    def surf_front_y(bvh: BVHTree, x: float, z: float, fb: float = -0.105) -> float:
        hit, _, _, _ = bvh.ray_cast(Vector((x, -0.60, z)), Vector((0.0, 1.0, 0.0)), 1.0)
        return hit.y if hit is not None else fb

    def surf_back_y(bvh: BVHTree, x: float, z: float, fb: float = 0.175) -> float:
        hit, _, _, _ = bvh.ray_cast(Vector((x, 0.70, z)), Vector((0.0, -1.0, 0.0)), 1.0)
        return hit.y if hit is not None else fb

    neck_y = (arm.matrix_world @ arm.data.bones["Head_Neck_037"].head_local).y
    pelv_y = (arm.matrix_world @ arm.data.bones["Body_Pelvis_05"].head_local).y
    out: dict[str, bpy.types.Object] = {}

    # --- 1. High Flared Sovereign Storm Collar + Gold Rim Piping ---
    bm_co = bmesh.new()
    bm_ci = bmesh.new()
    bm_cg = bmesh.new()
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
            rx = 0.122 + flare + 0.016 * abs(math.sin(ang))
            ry = 0.108 + flare
            h_col = 0.138 + 0.046 * back_w - 0.022 * (1.0 - back_w)
            z = 2.036 + 0.016 * back_w + h_col * tz
            thick = 0.020 - 0.005 * tz
            yc = neck_y - 0.004 + 0.014 * back_w
            xo, yo = cx + (rx + thick) * math.sin(ang), yc + (ry + thick) * math.cos(ang)
            xi, yi = cx + rx * math.sin(ang), yc + ry * math.cos(ang)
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

    # Peaked Obsidian-Navy Lapels & Gold Piping flanking the heroic open V-chest!
    bm_ep = bmesh.new()
    bm_ep_gold = bmesh.new()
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

        # Structured Shoulder Epaulettes raycast snug onto jacket shoulder surface!
        ep_ctrl = []
        for te in (0.0, 0.35, 0.70, 1.0):
            ex = cx + s * (0.128 + 0.132 * te)
            ey = 0.036 + 0.044 * te
            hit, _, _, _ = bvh_jacket.ray_cast(Vector((ex, ey, 2.30)), Vector((0.0, 0.0, -1.0)), 0.50)
            ez = (hit.z if hit is not None else 2.085) + 0.008
            ep_ctrl.append(Vector((ex, ey, ez)))
        sh_pts = catmull_rom(ep_ctrl, 3)
        add_tube(bm_ep, sh_pts, [0.016] * len(sh_pts), n_sides=10, cap_ends=True, rx_scale=1.55, ry_scale=0.42)
        add_tube(bm_ep_gold, [p + Vector((0, 0, 0.006)) for p in sh_pts], [0.0065] * len(sh_pts), n_sides=8, cap_ends=True)

    col_out = create_mesh_in_armature("Orig_Kaelen_CollarOuter", bm_co, arm, mats["crimson"], smooth=True)
    col_in = create_mesh_in_armature("Orig_Kaelen_LapelInner", bm_ci, arm, mats["navy_dark"], smooth=True)
    col_gold = create_mesh_in_armature("Orig_Kaelen_JacketGold", bm_cg, arm, mats["gold"], smooth=True)
    for co_o in (col_out, col_in, col_gold):
        transfer_weights_kdtree(co_o, [o6, o31], k=5, allowed_bones={"Body_Chest_07", "Body_Belly_06", "Head_Neck_037", "LArm_Clavicle_043", "RArm_Clavicle_063"})

    ep_obj = create_mesh_in_armature("Orig_Kaelen_Epaulettes", bm_ep, arm, mats["navy_dark"], smooth=True)
    ep_gold_obj = create_mesh_in_armature("Orig_Kaelen_EpaulettesGold", bm_ep_gold, arm, mats["gold"], smooth=True)
    for eo in (ep_obj, ep_gold_obj):
        transfer_weights_kdtree(eo, [o31], k=6)
    out["collar"] = col_out

    # --- 2. Continuous Diagonal Leather Chest Baldric + Glowing Cyan-Gold Tempest Core Medallion ---
    bm_h = bmesh.new()
    bm_hg = bmesh.new()
    bm_hc = bmesh.new()
    # Continuous closed loop: front chest (over bare pecs) -> over right shoulder jacket -> across back jacket -> around left hip!
    loop_ctrl = []
    for k in range(9):
        t = k / 8.0
        sx = (cx - 0.148) + 0.305 * t
        sz = 2.045 - 0.525 * t
        bvh_use = bvh_jacket if (t < 0.16 or t > 0.86) else bvh_body
        sy = surf_front_y(bvh_use, sx, sz) - 0.012
        loop_ctrl.append(Vector((sx, sy, sz)))
    # Smooth wrap under left waist hem to back
    loop_ctrl.append(Vector((cx + 0.195, 0.035, 1.505)))
    for k in range(7):
        t = k / 6.0
        sx = (cx + 0.165) - 0.315 * t
        sz = 1.525 + 0.535 * t
        sy = surf_back_y(bvh_jacket, sx, sz) + 0.013
        loop_ctrl.append(Vector((sx, sy, sz)))
    # Smooth wrap over right jacket shoulder top
    hit_sh, _, _, _ = bvh_jacket.ray_cast(Vector((cx - 0.155, 0.025, 2.30)), Vector((0.0, 0.0, -1.0)), 0.45)
    sh_top_z = (hit_sh.z if hit_sh is not None else 2.095) + 0.012
    loop_ctrl.append(Vector((cx - 0.155, 0.025, sh_top_z)))
    strap_sm = catmull_rom(loop_ctrl + [loop_ctrl[0]], 3)
    add_tube(bm_h, strap_sm[:-1], [0.0145] * (len(strap_sm) - 1), n_sides=10, closed=True, rx_scale=1.45, ry_scale=0.36)

    med_c = Vector((cx - 0.012, surf_front_y(bvh_body, cx - 0.012, 1.845) - 0.016, 1.845))
    med_ring = [med_c + Vector((0.040 * math.cos(2*math.pi*s/20), 0.0, 0.040 * math.sin(2*math.pi*s/20))) for s in range(20)]
    add_tube(bm_hg, med_ring, [0.0085] * 20, n_sides=10, closed=True)
    add_ellipsoid(bm_hc, med_c + Vector((0, -0.004, 0)), Vector((0.028, 0.010, 0.028)), u_seg=16, v_seg=10)

    h_leather = create_mesh_in_armature("Orig_Kaelen_ChestStrap", bm_h, arm, mats["obsidian"], smooth=True)
    h_gold = create_mesh_in_armature("Orig_Kaelen_MedallionGold", bm_hg, arm, mats["gold"], smooth=True)
    h_core = create_mesh_in_armature("Orig_Kaelen_MedallionCore", bm_hc, arm, mats["cyan_glow"], smooth=True)
    for ho in (h_leather, h_gold, h_core):
        transfer_weights_kdtree(ho, [o6, o31], k=5, allowed_bones={"Body_Chest_07", "Body_Belly_06", "Body_Pelvis_05", "LArm_Clavicle_043", "RArm_Clavicle_063"})

    # --- 3. Rolled Elbow Cuffs + Armored Forearm Bracers + Gold Knuckle Guards (fitted to exact mesh slices!) ---
    bm_cuff = bmesh.new()
    bm_cgold = bmesh.new()
    bm_cglow = bmesh.new()
    bm_knuckle = bmesh.new()

    def slice_yz_and_r(pts_w: list[Vector], x_q: float, band: float = 0.032) -> tuple[float, float, float]:
        near = [p for p in pts_w if abs(p.x - x_q) <= band]
        if not near:
            near = sorted(pts_w, key=lambda p: abs(p.x - x_q))[:16]
        cy_s = sum(p.y for p in near) / len(near)
        cz_s = sum(p.z for p in near) / len(near)
        r_s = max(math.hypot(p.y - cy_s, p.z - cz_s) for p in near)
        return cy_s, cz_s, r_s

    for sgn, arm_key, hand_key in (
        (1.0, "Object_13", "Object_17"),
        (-1.0, "Object_22", "Object_26"),
    ):
        ao = by_name[arm_key]
        ho = by_name[hand_key]
        a_pts = [ao.matrix_world @ v.co for v in ao.data.vertices]
        h_pts = [ho.matrix_world @ v.co for v in ho.data.vertices]

        dxs = sorted(abs(p.x - cx) for p in a_pts)
        dx_in = dxs[int(len(dxs) * 0.06)]
        dx_out = dxs[int(len(dxs) * 0.94)]

        # Rolled dark-navy elbow cuff + gold ring hugging real elbow cross-section!
        x_el0 = cx + sgn * (dx_in - 0.018)
        x_el1 = cx + sgn * (dx_in + 0.034)
        ey0, ez0, er0 = slice_yz_and_r(a_pts, cx + sgn * dx_in)
        ey1, ez1, er1 = slice_yz_and_r(a_pts, x_el1)
        rc0, rc1 = max(0.072, er0 + 0.014), max(0.070, er1 + 0.012)
        add_tube(bm_cuff, [Vector((x_el0, ey0, ez0)), Vector((x_el1, ey1, ez1))], [rc0, rc1], n_sides=20, cap_ends=True)
        gr = [Vector((x_el1, ey1 + rc1 * math.cos(2*math.pi*k/20), ez1 + rc1 * math.sin(2*math.pi*k/20))) for k in range(20)]
        add_tube(bm_cgold, gr, [0.0095] * 20, n_sides=10, closed=True)

        # Forearm combat bracer gauntlet wrapped directly around real forearm vertices (44%..88% of forearm span!)
        xb0 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.44)
        xbm = cx + sgn * (dx_in + (dx_out - dx_in) * 0.66)
        xb1 = cx + sgn * (dx_in + (dx_out - dx_in) * 0.88)
        by0, bz0, br0 = slice_yz_and_r(a_pts, xb0)
        bym, bzm, brm = slice_yz_and_r(a_pts, xbm)
        by1, bz1, br1 = slice_yz_and_r(a_pts, xb1)
        rb0, rbm, rb1 = br0 + 0.013, brm + 0.013, br1 + 0.012
        add_tube(
            bm_cuff,
            [Vector((xb0, by0, bz0)), Vector((xbm, bym, bzm)), Vector((xb1, by1, bz1))],
            [rb0, rbm, rb1],
            n_sides=18,
            cap_ends=True,
        )
        for xb_r, yc_r, zc_r, rr in ((xb0 + sgn * 0.006, by0, bz0, rb0 + 0.001), (xb1 - sgn * 0.006, by1, bz1, rb1 + 0.001)):
            wr = [Vector((xb_r, yc_r + rr * math.cos(2*math.pi*k/18), zc_r + rr * math.sin(2*math.pi*k/18))) for k in range(18)]
            add_tube(bm_cgold, wr, [0.0065] * 18, n_sides=8, closed=True)
        # Glowing cyan wind-rune bar seated flush on outer-front bracer ridge
        add_tube(
            bm_cglow,
            [
                Vector((xb0 + sgn * 0.018, by0 - rb0 * 0.74, bz0 + rb0 * 0.64)),
                Vector((xb1 - sgn * 0.018, by1 - rb1 * 0.74, bz1 + rb1 * 0.64)),
            ],
            [0.0052, 0.0048],
            n_sides=8,
            cap_ends=True,
        )

        # Gold knuckle-guard plate seated flush on actual 3D 5-finger fist dorsal surface!
        hx_c = sum(p.x for p in h_pts) / len(h_pts)
        hy_min = min(p.y for p in h_pts)
        hz_max = max(p.z for p in h_pts)
        hy_c = sum(p.y for p in h_pts) / len(h_pts)
        hz_c = sum(p.z for p in h_pts) / len(h_pts)
        # Place slim contoured gold plate on outer dorsal back of clenched fist
        add_bevel_box_bm(
            bm_knuckle,
            Vector((hx_c - sgn * 0.012, 0.55 * hy_min + 0.45 * hy_c, 0.62 * hz_max + 0.38 * hz_c)),
            (0.044, 0.014, 0.048),
            bevel=0.004,
        )

    cuff_obj = create_mesh_in_armature("Orig_Kaelen_ArmBracers", bm_cuff, arm, mats["navy_dark"], smooth=True)
    cgold_obj = create_mesh_in_armature("Orig_Kaelen_ArmGold", bm_cgold, arm, mats["gold"], smooth=True)
    cglow_obj = create_mesh_in_armature("Orig_Kaelen_ArmGlow", bm_cglow, arm, mats["cyan_glow"], smooth=True)
    knuckle_obj = create_mesh_in_armature("Orig_Kaelen_KnuckleGold", bm_knuckle, arm, mats["gold"], smooth=True)

    forearm_sources = [by_name["Object_13"], by_name["Object_22"]]
    hand_sources = [by_name["Object_17"], by_name["Object_26"]]
    for ao in (cuff_obj, cgold_obj, cglow_obj):
        transfer_weights_kdtree(ao, forearm_sources, k=6)
    transfer_weights_kdtree(knuckle_obj, hand_sources, k=6)
    out["bracers"] = cuff_obj

    # --- 4. Dynamic 7-Pleat Split Battle-Coat Tails (`Orig_Kaelen_CoatSkirt`) ---
    bm_sk_out = bmesh.new()
    uv_sk = bm_sk_out.loops.layers.uv.new("UVMap")
    bm_sk_in = bmesh.new()
    n_u, n_v = 36, 10
    a_start, a_end = math.radians(-128), math.radians(128)  # 0 = back (+Y), open wide in front (-Y) for kicks!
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
    sk_in_obj = create_mesh_in_armature("Orig_Kaelen_CoatSkirtInner", bm_sk_in, arm, mats["navy_dark"], smooth=True)

    def skirt_weight_fn(wp: Vector, _i: int) -> dict[str, float]:
        t_down = clamp01((1.42 - wp.z) / 0.50)
        pelv_w = 1.0 - 0.68 * t_down
        leg_w = 0.68 * t_down
        side_t = clamp01((wp.x - cx) / 0.16 * 0.5 + 0.5)
        return {
            "Body_Pelvis_05": pelv_w,
            "LLeg_Thigh_092": leg_w * side_t,
            "RLeg_Thigh_0108": leg_w * (1.0 - side_t),
        }

    for sko in (sk_out_obj, sk_in_obj):
        assign_analytic_weights(sko, skirt_weight_fn)
    out["coat_skirt"] = sk_out_obj

    # --- 5. Royal-Navy Obi Waist Sash + Tactical Leather Belt + Gold Tempest Buckle ---
    bm_sash = bmesh.new()
    bm_belt = bmesh.new()
    bm_bgold = bmesh.new()
    bm_bglow = bmesh.new()

    # Wide pleated royal-navy obi wrap (z = 1.38..1.52, overlaps lower jacket hem cleanly!)
    for z_ring, r_add in ((1.402, 0.005), (1.448, 0.009), (1.494, 0.006)):
        ring = [
            Vector((cx + (0.214 + r_add) * math.cos(2*math.pi*k/32), pelv_y + 0.012 + (0.162 + r_add) * math.sin(2*math.pi*k/32), z_ring))
            for k in range(32)
        ]
        add_tube(bm_sash, ring, [0.026] * 32, n_sides=10, closed=True, rx_scale=0.65, ry_scale=1.15)

    # Dark leather belt strap + twin gold trim rails
    belt_ring = [
        Vector((cx + 0.226 * math.cos(2*math.pi*k/32), pelv_y + 0.012 + 0.172 * math.sin(2*math.pi*k/32), 1.445))
        for k in range(32)
    ]
    add_tube(bm_belt, belt_ring, [0.019] * 32, n_sides=10, closed=True, rx_scale=0.58, ry_scale=1.15)
    for dz_g in (-0.022, 0.022):
        g_r = [p + Vector((0, 0, dz_g)) for p in belt_ring]
        add_tube(bm_bgold, g_r, [0.0055] * 32, n_sides=8, closed=True)

    # Beveled Gold Tempest Compass Buckle + Glowing Cyan Diamond Core!
    bk_c = Vector((cx, pelv_y - 0.168, 1.445))
    add_bevel_box_bm(bm_bgold, bk_c, (0.092, 0.024, 0.066), bevel=0.006)
    add_bevel_box_bm(bm_belt, bk_c + Vector((0, -0.004, 0)), (0.068, 0.022, 0.044), bevel=0.004)
    add_ellipsoid(bm_bglow, bk_c + Vector((0, -0.012, 0)), Vector((0.020, 0.008, 0.020)), u_seg=12, v_seg=8)

    sash_obj = create_mesh_in_armature("Orig_Kaelen_ObiSash", bm_sash, arm, mats["navy_dark"], smooth=True)
    belt_obj = create_mesh_in_armature("Orig_Kaelen_BeltLeather", bm_belt, arm, mats["obsidian"], smooth=True)
    bgold_obj = create_mesh_in_armature("Orig_Kaelen_BeltGold", bm_bgold, arm, mats["gold"], smooth=True)
    bglow_obj = create_mesh_in_armature("Orig_Kaelen_BeltGlow", bm_bglow, arm, mats["cyan_glow"], smooth=True)
    for bo in (sash_obj, belt_obj, bgold_obj, bglow_obj):
        assign_analytic_weights(bo, lambda _wp, _i: {"Body_Pelvis_05": 0.72, "Body_Belly_06": 0.28})
    out["belt"] = belt_obj
    return out


def build_vanguard_armored_boots(arm: bpy.types.Object, mats: dict) -> list[bpy.types.Object]:
    """Build sleek knee-high Vanguard Armored Battle Boots planted flat at Z = 0.000 (ZERO sandals!)."""
    boots: list[bpy.types.Object] = []
    for sgn, calf_bn, heel_bn, toe_bn, lbl in (
        (1.0, "LLeg_Calf_094", "LFoot_Heel_095", "LFoot_Toe_096", "L"),
        (-1.0, "RLeg_Calf_0109", "RFoot_Heel_0110", "RFoot_Toe_0111", "R"),
    ):
        cx_leg = (arm.matrix_world @ arm.data.bones[calf_bn].head_local).x
        heel_p = arm.matrix_world @ arm.data.bones[heel_bn].head_local
        toe_p = arm.matrix_world @ arm.data.bones[toe_bn].head_local

        bm_boot = bmesh.new()
        bm_plate = bmesh.new()
        bm_gold = bmesh.new()

        # 1. Contoured Shin-to-Ankle Leather Boot Shaft (z = 0.075 .. 0.565)
        shaft_levels = [
            (0.075, cx_leg, 0.045, 0.068, 0.082),
            (0.145, cx_leg, 0.056, 0.064, 0.072),
            (0.245, cx_leg, 0.062, 0.070, 0.076),
            (0.385, cx_leg, 0.066, 0.082, 0.086),
            (0.515, cx_leg, 0.066, 0.088, 0.092),
            (0.560, cx_leg, 0.065, 0.094, 0.098),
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
        c_top = bm_boot.verts.new(Vector((cx_leg, 0.065, 0.562)))
        for s in range(n_seg):
            bm_boot.faces.new((rings[-1][s], rings[-1][(s + 1) % n_seg], c_top))

        # 2. Sculpted Athletic Combat Foot + Armored Toe Box + Flat Grounded Sole (Z = 0.000!)
        foot_levels = [
            (0.000, cx_leg, -0.032, 0.068, 0.168),
            (0.024, cx_leg, -0.032, 0.071, 0.172),
            (0.055, cx_leg, -0.028, 0.066, 0.162),
            (0.095, cx_leg, -0.005, 0.060, 0.125),
            (0.122, cx_leg,  0.032, 0.052, 0.082),
        ]
        f_rings = []
        for z, xc, yc, rx, ry in foot_levels:
            ring = []
            for s in range(n_seg):
                ang = 2.0 * math.pi * s / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                # Taper toe cleanly in front (-Y) and round heel in back (+Y)
                taper_x = 0.82 if sa < -0.3 else 1.0
                ring.append(bm_boot.verts.new(Vector((xc + rx * ca * taper_x, yc + ry * sa, z))))
            f_rings.append(ring)
        for r0, r1 in zip(f_rings, f_rings[1:]):
            for s in range(n_seg):
                sn = (s + 1) % n_seg
                bm_boot.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        c_bot = bm_boot.verts.new(Vector((cx_leg, -0.032, 0.000)))
        for s in range(n_seg):
            bm_boot.faces.new((f_rings[0][(s + 1) % n_seg], f_rings[0][s], c_bot))
        c_ftop = bm_boot.verts.new(Vector((cx_leg, 0.032, 0.124)))
        for s in range(n_seg):
            bm_boot.faces.new((f_rings[-1][s], f_rings[-1][(s + 1) % n_seg], c_ftop))

        # 3. Crimson Front Shin-Guard Armor Plate + Gold Knee Cuff & Twin Gold Buckle Straps!
        shin_spine = [
            Vector((cx_leg, -0.015, 0.18)),
            Vector((cx_leg, -0.022, 0.34)),
            Vector((cx_leg, -0.032, 0.54)),
        ]
        add_tube(bm_plate, catmull_rom(shin_spine, 3), [0.036] * 7, n_sides=10, cap_ends=True, rx_scale=1.45, ry_scale=0.38)
        # Beveled crimson armored toe-cap overlay
        add_ellipsoid(bm_plate, Vector((cx_leg, -0.125, 0.046)), Vector((0.056, 0.066, 0.038)), u_seg=16, v_seg=10)

        # Gold top knee cuff + 2 ankle/shin gold buckle rings
        for z_g, rx_g, ry_g, yc_g in (
            (0.558, 0.095, 0.099, 0.065),
            (0.365, 0.084, 0.088, 0.066),
            (0.165, 0.067, 0.075, 0.056),
        ):
            gr = [Vector((cx_leg + rx_g * math.cos(2*math.pi*s/20), yc_g + ry_g * math.sin(2*math.pi*s/20), z_g)) for s in range(20)]
            add_tube(bm_gold, gr, [0.0075] * 20, n_sides=8, closed=True)
            add_bevel_box_bm(bm_gold, Vector((cx_leg + sgn * rx_g, yc_g, z_g)), (0.012, 0.024, 0.022), bevel=0.003)

        boot_main = create_mesh_in_armature(f"Orig_Kaelen_Boot_{lbl}", bm_boot, arm, mats["obsidian"], smooth=True)
        boot_plate = create_mesh_in_armature(f"Orig_Kaelen_BootPlate_{lbl}", bm_plate, arm, mats["crimson"], smooth=True)
        boot_gold = create_mesh_in_armature(f"Orig_Kaelen_BootGold_{lbl}", bm_gold, arm, mats["gold"], smooth=True)

        def boot_w_fn(wp: Vector, _i: int, cb=calf_bn, hb=heel_bn, tb=toe_bn) -> dict[str, float]:
            f_calf = clamp01((wp.z - 0.16) / 0.10)
            f_toe = clamp01((-0.095 - wp.y) / 0.10) * clamp01((0.12 - wp.z) / 0.09) * 0.65
            f_heel = max(0.0, 1.0 - f_calf - f_toe)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        for bo in (boot_main, boot_plate, boot_gold):
            assign_analytic_weights(bo, boot_w_fn)
        boots.append(boot_main)
    return boots


# ------------------------------------------------------------------ Cycles 4-View Studio QA & 512x640 Portrait

def setup_cycles_inverted_hull_outlines() -> None:
    """Make reversed-winding `*Outline*` shells render as crisp FrontSide manga ink in Cycles."""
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


def render_cycles_qa_and_portrait(glb_path: str, qa_path: str, portrait_path: str,
                                  qa_samples: int = 28, portrait_samples: int = 44) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    setup_cycles_inverted_hull_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
    if not arm.animation_data:
        arm.animation_data_create()
    arm.animation_data.action = idle_act
    sc = bpy.context.scene
    f_mid = int(0.5 * (idle_act.frame_range[0] + idle_act.frame_range[1]))
    sc.frame_set(f_mid)
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    pts = [o.evaluated_get(dg).matrix_world @ v.co for o in meshes for v in o.evaluated_get(dg).data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)
    H = mx.z - mn.z
    mid_z = mn.z + H * 0.50

    head_obj = next(o for o in meshes if "HeadFace" in o.name)
    h_pts = [head_obj.evaluated_get(dg).matrix_world @ v.co for v in head_obj.evaluated_get(dg).data.vertices]
    head_pos = sum(h_pts, Vector()) / len(h_pts)

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = qa_samples
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 8
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.24

    world = bpy.data.worlds.new("KaelenStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.38
    sc.world = world

    def add_light(name: str, loc: tuple[float, float, float], tgt: Vector, energy: float, size: float, col: tuple[float, float, float]):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(loc)
        d = tgt - lo.location
        lo.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

    tgt_mid = Vector((cx, cy, mid_z + H * 0.12))
    add_light("KeyLight",  (cx - 2.1, cy - 3.2, mn.z + H * 1.15), tgt_mid, 245.0, 2.5, (1.00, 0.96, 0.90))
    add_light("FillLight", (cx + 2.4, cy - 2.4, mn.z + H * 0.75), tgt_mid, 125.0, 2.9, (0.82, 0.90, 1.00))
    add_light("RimBack",   (cx + 0.3, cy + 3.0, mn.z + H * 1.25), tgt_mid, 235.0, 2.2, (1.00, 0.84, 0.62))

    cam_d = bpy.data.cameras.new("KaelenCam")
    cam = bpy.data.objects.new("KaelenCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam

    def aim(loc: Vector, tgt: Vector, lens: float = 50.0):
        cam.location = loc
        cam_d.lens = lens
        d = tgt - loc
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

    sc.render.resolution_x = 640
    sc.render.resolution_y = 760
    dist = H * 1.78
    views = [
        ("front",   Vector((cx, cy - dist, mid_z + H * 0.03)), Vector((cx, cy, mid_z)), 50.0),
        ("hero34",  Vector((cx - dist * 0.56, cy - dist * 0.86, mid_z + H * 0.05)), Vector((cx, cy, mid_z)), 50.0),
        ("back",    Vector((cx + dist * 0.12, cy + dist * 1.02, mid_z + H * 0.03)), Vector((cx, cy, mid_z)), 50.0),
        ("closeup", Vector((head_pos.x - H * 0.07, head_pos.y - H * 0.46, head_pos.z + H * 0.01)),
                    Vector((head_pos.x, head_pos.y, head_pos.z - H * 0.01)), 64.0),
    ]
    view_paths = {}
    for tag, loc, tgt, lens in views:
        aim(loc, tgt, lens)
        vp = os.path.join(WORK_DIR, f"qa_{tag}.png")
        sc.render.filepath = vp
        bpy.ops.render.render(write_still=True)
        view_paths[tag] = vp

    # Bonus dynamic combat poses (Attack & Run) verification render!
    act_attack = next((a for a in bpy.data.actions if "attack" in a.name.lower()), None)
    act_run = next((a for a in bpy.data.actions if "run" in a.name.lower()), None)
    sc.cycles.samples = 18
    sc.render.resolution_x = 560
    sc.render.resolution_y = 640
    for tag, act_o in (("attack", act_attack), ("run", act_run)):
        if act_o is not None:
            arm.animation_data.action = act_o
            sc.frame_set(int(0.45 * (act_o.frame_range[0] + act_o.frame_range[1])))
            bpy.context.view_layer.update()
            aim(Vector((cx - dist * 0.65, cy - dist * 0.85, mid_z + H * 0.06)), Vector((cx, cy, mid_z)), 48.0)
            vp = os.path.join(WORK_DIR, f"qa_{tag}.png")
            sc.render.filepath = vp
            bpy.ops.render.render(write_still=True)
            view_paths[tag] = vp

    # Restore idle pose for High-Res 2x Supersampled 512x640 Portrait Render
    arm.animation_data.action = idle_act
    sc.frame_set(f_mid)
    bpy.context.view_layer.update()
    sc.cycles.samples = portrait_samples
    sc.render.resolution_x = 1024
    sc.render.resolution_y = 1280
    p_tgt = Vector((head_pos.x, head_pos.y, head_pos.z - H * 0.075))
    p_loc = Vector((p_tgt.x - H * 0.12, p_tgt.y - H * 0.66, p_tgt.z + H * 0.01))
    aim(p_loc, p_tgt, 58.0)
    port_rgba = os.path.join(WORK_DIR, "portrait_rgba.png")
    sc.render.filepath = port_rgba
    bpy.ops.render.render(write_still=True)

    run_pil(f"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

tw, th = 640, 760
sheet = Image.new("RGB", (tw * 2 + 24, th * 2 + 64), (16, 20, 30))
gy = np.linspace(0, 1, th)[:, None]
gx = np.linspace(-1, 1, tw)[None, :]
rad = np.clip(1.0 - (gx**2 * 0.45 + (gy - 0.44)**2 * 0.65), 0, 1)
panel_bg = np.stack([22 + rad * 44, 28 + rad * 48, 44 + rad * 64], axis=-1).astype(np.uint8)
panel_img = Image.fromarray(panel_bg, "RGB")

items = [
    ("front",   "FRONT · IDLE (116-BONE RIG + 5-FINGER GLOVES)", 8,      48),
    ("hero34",  "3/4 HERO · SOVEREIGN TEMPEST BATTLE COAT",      tw+16,  48),
    ("back",    "BACK · PLEATED COAT TAILS & SPIKY EMBER HAIR",  8,      th+56),
    ("closeup", "FACE + AERO-GOGGLES + HIGH STORM COLLAR",       tw+16,  th+56),
]
paths = {view_paths!r}
sd = ImageDraw.Draw(sheet)
sd.rectangle([(0, 0), (sheet.width, 42)], fill=(10, 14, 22))
sd.text((18, 13), "KAELEN (SOVEREIGN TEMPEST) — HIGH-DETAIL 3D RIGGED ANIME HERO #1 CYCLES QA", fill=(250, 204, 21))

for tag, label, x0, y0 in items:
    p = panel_img.copy().convert("RGBA")
    fg = Image.open(paths[tag]).convert("RGBA").resize((tw, th), Image.LANCZOS)
    p = Image.alpha_composite(p, fg).convert("RGB")
    pd = ImageDraw.Draw(p)
    pd.rectangle([(0, 0), (tw, 30)], fill=(10, 14, 24))
    pd.line([(0, 30), (tw, 30)], fill=(234, 179, 8), width=2)
    pd.text((12, 9), label, fill=(244, 247, 254))
    sheet.paste(p, (x0, y0))

os.makedirs(os.path.dirname({qa_path!r}), exist_ok=True)
sheet.save({qa_path!r})

act_sheet_path = os.path.join(os.path.dirname({qa_path!r}), "kaelen_v4_action_qa.png")
if "attack" in paths and "run" in paths:
    aw, ah = 560, 640
    asheet = Image.new("RGB", (aw * 2 + 24, ah + 56), (16, 20, 30))
    asd = ImageDraw.Draw(asheet)
    asd.rectangle([(0, 0), (asheet.width, 40)], fill=(10, 14, 22))
    asd.text((16, 12), "KAELEN — DYNAMIC RIGGED COMBAT ANIMATION QA (ATTACK & SPRINT)", fill=(250, 204, 21))
    abg = panel_img.resize((aw, ah), Image.LANCZOS)
    for idx, (atag, albl) in enumerate([("attack", "COMBAT ATTACK POSE (116-BONE DEFORMATION)"), ("run", "SPRINT RUN POSE (PLEATED COAT & BOOTS)")]):
        ap = abg.copy().convert("RGBA")
        afg = Image.open(paths[atag]).convert("RGBA").resize((aw, ah), Image.LANCZOS)
        ap = Image.alpha_composite(ap, afg).convert("RGB")
        apd = ImageDraw.Draw(ap)
        apd.rectangle([(0, 0), (aw, 28)], fill=(10, 14, 24))
        apd.line([(0, 28), (aw, 28)], fill=(56, 189, 248), width=2)
        apd.text((10, 8), albl, fill=(244, 247, 254))
        asheet.paste(ap, (8 + idx * (aw + 8), 48))
    asheet.save(act_sheet_path)

# Dramatic Crimson-Tempest & Golden-Spark 512x640 Portrait
PW, PH = 1024, 1280
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
nx = (xx - PW * 0.50) / (PW * 0.55)
ny = (yy - PH * 0.42) / (PH * 0.55)
dist = np.sqrt(nx*nx + ny*ny)
ang = np.arctan2(ny, nx)

r_bg = 18.0 + 78.0 * np.exp(-dist**1.5 * 1.35)
g_bg = 14.0 + 26.0 * np.exp(-dist**1.5 * 1.50)
b_bg = 32.0 + 52.0 * np.exp(-dist**1.5 * 1.30)

rays = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.5)) ** 3.0
ray_mask = np.exp(-((dist - 0.50) / 0.56) ** 2) * (1.0 - np.exp(-(dist / 0.16) ** 2))
r_bg += ray_mask * rays * 125.0
g_bg += ray_mask * rays * 68.0
b_bg += ray_mask * rays * 32.0

bg_img = Image.fromarray(np.clip(np.stack([r_bg, g_bg, b_bg], axis=-1), 0, 255).astype(np.uint8), "RGB").convert("RGBA")

rng = random.Random(77)
sparks = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
spd = ImageDraw.Draw(sparks)
for _ in range(44):
    sx, sy = rng.randint(36, PW - 36), rng.randint(36, PH - 60)
    sr = rng.uniform(2.2, 6.0)
    sa = rng.randint(90, 220)
    col = (252, 211, 77, sa) if rng.random() < 0.6 else (56, 189, 248, sa)
    spd.ellipse([(sx-sr, sy-sr), (sx+sr, sy+sr)], fill=col)
bg_img = Image.alpha_composite(bg_img, sparks.filter(ImageFilter.GaussianBlur(1.5)))

fg = Image.open({port_rgba!r}).convert("RGBA").resize((PW, PH), Image.LANCZOS)
alpha_ch = fg.split()[3]
rim_glow = Image.new("RGBA", (PW, PH), (251, 146, 60, 0))
rim_glow.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(16)).point(lambda p: int(p * 0.42)))
bg_img = Image.alpha_composite(bg_img, rim_glow)

fg_rgb = ImageEnhance.Contrast(fg.convert("RGB")).enhance(1.05)
fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.08)
fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.12)
fg_pol = fg_rgb.convert("RGBA")
fg_pol.putalpha(alpha_ch)
bg_img = Image.alpha_composite(bg_img, fg_pol)

v_arr = np.array(bg_img.convert("RGB"), dtype=np.float32)
vig = 1.0 - np.clip((dist - 0.62) / 0.85, 0.0, 1.0) ** 1.8 * 0.40
v_arr *= vig[:, :, None]
final_p = Image.fromarray(np.clip(v_arr, 0, 255).astype(np.uint8), "RGB").resize((512, 640), Image.LANCZOS)
os.makedirs(os.path.dirname({portrait_path!r}), exist_ok=True)
final_p.save({portrait_path!r}, format="JPEG", quality=92, optimize=True)
print(f"[kaelen_v4] Saved QA sheet -> {qa_path!r}")
print(f"[kaelen_v4] Saved Portrait -> {portrait_path!r} ({{os.path.getsize({portrait_path!r})//1024}} KB)")
""")


# ------------------------------------------------------------------ Master Build

def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    luffy_src = LUFFY_BACKUP if os.path.exists(LUFFY_BACKUP) else LUFFY_PUBLIC
    law_src = LAW_BACKUP if os.path.exists(LAW_BACKUP) else LAW_PUBLIC

    # 1. Extract sculpted sharp anime V-jaw head mesh + Law texture
    head_data, law_png = extract_sculpted_head_mesh(law_src)

    # 2. Import luffy_post_ts rig & base anatomy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=luffy_src)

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

    luffy_img = next(i for i in bpy.data.images if i.size[0] > 0)
    luffy_png = os.path.join(WORK_DIR, "src_luffy.png")
    luffy_img.filepath_raw = luffy_png
    luffy_img.file_format = "PNG"
    luffy_img.save()

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    cx = (arm.matrix_world @ arm.data.bones["Body_Chest_07"].head_local).x

    # Measure original face bbox before deleting Luffy's face, straw hat, hat-hair & yellow waist cloth!
    o10 = by_name["Object_10"]
    f_pts = [o10.matrix_world @ v.co for v in o10.data.vertices]
    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))

    # 3. Paint all 4 custom 2048->1024 textures
    tex = paint_kaelen_textures(law_png, luffy_png, by_name, cx)

    # Delete 100% of Luffy's face, straw hat, hat-hair, and yellow waist cloth!
    for del_nm in ("Object_10", "Object_11", "Object_12", "Object_33"):
        if del_nm in by_name:
            bpy.data.objects.remove(by_name.pop(del_nm), do_unlink=True)

    # Clear old donor materials & images completely
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)

    # 4. Create clean `Orig_Kaelen_*` cel-shaded materials
    mats = {
        "face": make_tex_mat("Orig_Kaelen_Face", tex["face"], "orig_kaelen_face", roughness=0.92, specular=0.05),
        "body": make_tex_mat("Orig_Kaelen_Body", tex["body"], "orig_kaelen_body", roughness=0.86, specular=0.10),
        "hair": make_tex_mat("Orig_Kaelen_Hair", tex["hair"], "orig_kaelen_hair", roughness=0.88, specular=0.08),
        "coat_tex": make_tex_mat("Orig_Kaelen_CoatSkirt", tex["coat"], "orig_kaelen_coat", roughness=0.88, specular=0.08),
        "crimson": make_solid_mat("Orig_Kaelen_Crimson", "#B91C1C", roughness=0.78, specular=0.14),
        "navy_dark": make_solid_mat("Orig_Kaelen_NavyDark", "#151C30", roughness=0.82, specular=0.12),
        "obsidian": make_solid_mat("Orig_Kaelen_Obsidian", "#141722", roughness=0.58, specular=0.26),
        "gold": make_solid_mat("Orig_Kaelen_Gold", "#EAB308", roughness=0.30, metallic=0.78, specular=0.52),
        "cyan_glow": make_solid_mat("Orig_Kaelen_CyanGlow", "#38BDF8", roughness=0.20, specular=0.45,
                                    emission_hex="#38BDF8", emission_strength=1.8),
        "skull": make_solid_mat("Orig_Kaelen_Skull", "#0D101B", roughness=0.95, specular=0.02),
        "outline": make_solid_mat("Orig_Kaelen_Outline", "#141020", roughness=1.0, specular=0.0, backface_culling=True),
    }

    # 5. Tailor & subdivide base muscular torso/trousers, open jacket, forearms & real 3D 5-finger fists!
    tailor_base_body_and_jacket(by_name, arm, cx)
    rename_map = {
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
    for old_nm, new_nm in rename_map.items():
        o = by_name[old_nm]
        o.name = new_nm
        o.data.name = new_nm
        o.data.materials.clear()
        o.data.materials.append(mats["body"])
        subdivide_mesh(o, levels=1)

    # 6. Graft sculpted sharp anime V-jaw head + multi-tiered tempest hair + aero-goggles
    face_obj, hm = build_grafted_kaelen_head(head_data, f_mn, f_mx, arm, mats["face"], mats["skull"])
    hair_obj, goggle_obj = build_shonen_tempest_hair_and_goggles(hm, arm, mats)

    # 7. Build Sovereign Storm Collar, Peaked Lapels, Chest Harness, Bracers, Pleated Split Coat-Tails & Obi Belt
    garments = build_sovereign_coat_collar_and_harness(arm, by_name, cx, mats)

    # 8. Build Knee-High Vanguard Armored Battle Boots planted at Z = 0.000
    boots = build_vanguard_armored_boots(arm, mats)

    # 9. Add crisp `#141020` inverted-hull manga ink outlines (skipping eyes & nose tip!)
    outline_specs = [
        (by_name["Object_6"],  0.0028, lambda w, _v: w.z < 2.115),
        (by_name["Object_31"], 0.0032, None),
        (by_name["Object_13"], 0.0024, None),
        (by_name["Object_22"], 0.0024, None),
        (by_name["Object_17"], 0.0020, None),
        (by_name["Object_26"], 0.0020, None),
        (hair_obj,             0.0028, None),
        (goggle_obj,           0.0024, None),
        (garments["collar"],   0.0028, None),
        (garments["bracers"],  0.0026, None),
        (garments["coat_skirt"], 0.0032, None),
        (garments["belt"],     0.0026, None),
        (boots[0],             0.0030, None),
        (boots[1],             0.0030, None),
        (face_obj,             0.0018, lambda w, _v: (w.z < hm["eye_z"] - 0.026 and not (abs(w.x - hm["cx"]) < 0.040 and w.y < hm["min"].y + 0.048)) or w.y > hm["min"].y + 0.085),
    ]
    for src_o, thick_m, vfilt in outline_specs:
        add_inverted_hull_outline(src_o, thick_m, mats["outline"], arm, vert_filter=vfilt)

    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), None)
    arm.data.pose_position = "POSE"
    if idle_act:
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        bpy.context.scene.frame_set(int(idle_act.frame_range[0]))
    for act in bpy.data.actions:
        act.use_fake_user = True
    bpy.context.view_layer.update()

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=92,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=14,
        export_draco_generic_quantization=12,
    )
    sz_kb = os.path.getsize(OUT_GLB) // 1024
    print(f"[kaelen_v4] Exported {OUT_GLB} ({sz_kb} KB, bones={len(arm.data.bones)}, actions={len(bpy.data.actions)})")

    render_cycles_qa_and_portrait(OUT_GLB, OUT_QA, OUT_PORTRAIT)


if __name__ == "__main__":
    main()
