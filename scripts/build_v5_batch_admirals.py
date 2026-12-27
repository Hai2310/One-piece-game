#!/usr/bin/env python3
"""Studio v5 Batch Sculptor — Subagent F: Astral Admirals & Grand Marshals (13 GLBs + 13 Viral Portraits).

Rebuilds all 13 Admiral / Grand Marshal heroes, awakened forms, and outfits into Original-IP
high-detail 3D rigged anime characters while 100% preserving real sculpted character topology,
5-finger hands, Admiral coats, swords/weapons, armatures, and combat animations:

  1. Vane — Bạch Vụ Chấp Pháp (Smoker):
     - public/models/heroes_orig/smoker_white.glb -> public/assets/portraits_orig/smoker_white.jpg
     - public/models/heroes_orig/smoker_logia.glb -> public/assets/portraits_orig/forms/smoker_logia.jpg
  2. Solarius — Quang Tốc Đô Đốc (Kizaru):
     - public/models/heroes_orig/kizaru_light.glb -> public/assets/portraits_orig/kizaru_light.jpg
  3. Vulcan — Dung Nham Thống Soái (Akainu):
     - public/models/heroes_orig/akainu_magma.glb -> public/assets/portraits_orig/akainu_magma.jpg
  4. Glacius — Vĩnh Băng Đô Đốc (Aokiji):
     - public/models/heroes_orig/aokiji_frost.glb -> public/assets/portraits_orig/aokiji_frost.jpg
  5. Seijuro — Tinh Trọng Kiếm Thánh (Fujitora x3):
     - public/models/heroes_orig/fujitora_gravity.glb -> public/assets/portraits_orig/fujitora_gravity.jpg
     - public/models/outfits_orig/fujitora_dressrosa_yukata.glb -> public/assets/portraits_orig/outfits/fujitora_dressrosa_yukata.jpg
     - public/models/outfits_orig/fujitora_nebula_admiral.glb -> public/assets/portraits_orig/outfits/fujitora_nebula_admiral.jpg
  6. Auron — Hoàng Kim Thánh Tượng (Sengoku x4):
     - public/models/heroes_orig/sengoku_base.glb -> public/assets/portraits_orig/sengoku_base.jpg
     - public/models/heroes_orig/sengoku_buddha.glb -> public/assets/portraits_orig/forms/sengoku_buddha.jpg
     - public/models/outfits_orig/sengoku_golden_nirvana.glb -> public/assets/portraits_orig/outfits/sengoku_golden_nirvana.jpg
     - public/models/outfits_orig/sengoku_prime_admiral.glb -> public/assets/portraits_orig/outfits/sengoku_prime_admiral.jpg
  7. Titanus — Ngân Hà Thiết Quyền (Garp):
     - public/models/heroes_orig/garp_fist.glb -> public/assets/portraits_orig/garp_fist.jpg

Strict Isolation: NEVER touches live production directories (`dist/`, `public/models/heroes/`,
`public/models/luffy-gear5/`, `public/models/outfits/`, `public/assets/portraits/`,
`public/specs/model_manifest.json`).
"""

from __future__ import annotations

import json
import math
import os
import sys
from typing import Any

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

WORK_DIR = "/tmp/v5_batch_admirals"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_admirals.png"


# =============================================================================
# UV Polygon Mask Rasterizer & Root-Scale Normalizer (for 0.01 cm-scaled GLBs)
# =============================================================================

def poly_uv_mask(objs: list[bpy.types.Object], w: int = 2048, h: int = 2048,
                 grow: int = 3, pred=None) -> np.ndarray:
    """Rasterize active UV triangles of `objs` into a `(h, w)` boolean mask in PIL top-down coords."""
    out = np.zeros((h, w), dtype=bool)
    for o in objs:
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
            pts = []
            for li in tri.loops:
                u = (uv[li].uv.x % 1.0) * w
                py = (1.0 - (uv[li].uv.y % 1.0)) * h
                pts.append((u, py))
            p = np.array(pts, dtype=np.float32)
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-7:
                continue
            sgn = 1.0 if area > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                elen = max(math.hypot(float(edge[0]), float(edge[1])), 1e-6)
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / elen
                inside &= dist > -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


def normalize_cm_root_scale() -> list[tuple[bpy.types.Object, Vector]]:
    """Temporarily scale 0.01-scaled root objects up by 100x so sculpting & normals run in meter space."""
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Icosphere")]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    if not pts:
        return []
    raw_h = max(p.z for p in pts) - min(p.z for p in pts)
    saved: list[tuple[bpy.types.Object, Vector]] = []
    if raw_h < 0.25:
        factor = 100.0 if raw_h > 0.004 else (2.0 / max(raw_h, 1e-5))
        for r in [o for o in bpy.data.objects if o.parent is None and not o.name.startswith("Icosphere")]:
            saved.append((r, r.scale.copy()))
            r.scale = Vector((r.scale.x * factor, r.scale.y * factor, r.scale.z * factor))
        bpy.context.view_layer.update()
    return saved


def restore_root_scale(saved: list[tuple[bpy.types.Object, Vector]]) -> None:
    for obj, orig_scale in saved:
        if obj and obj.name in bpy.data.objects:
            obj.scale = orig_scale.copy()
    bpy.context.view_layer.update()


# =============================================================================
# Copyright Prop & Submesh Surgery (Cigars, Marine Caps, Glasses, Sleep Mask)
# =============================================================================

def delete_meshes_by_keywords(keywords: list[str]) -> list[str]:
    removed = []
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        ident = f"{o.name} {o.data.name}".lower()
        if any(kw.lower() in ident for kw in keywords):
            removed.append(f"{o.name}({o.data.name})")
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    return removed


def delete_bmesh_islands_where(obj: bpy.types.Object, predicate) -> int:
    """Delete connected BMesh face components matching `predicate(n_faces, mn_world, mx_world, uv_box)`."""
    if obj is None or obj.type != "MESH":
        return 0
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active

    unvisited = set(range(len(bm.faces)))
    to_delete_faces = []
    removed_islands = 0

    while unvisited:
        seed = next(iter(unvisited))
        stack = [seed]
        unvisited.remove(seed)
        comp = []
        while stack:
            fi = stack.pop()
            comp.append(fi)
            f = bm.faces[fi]
            for v in f.verts:
                for lf in v.link_faces:
                    if lf.index in unvisited:
                        unvisited.remove(lf.index)
                        stack.append(lf.index)
        pts = [mw @ v.co for fi in comp for v in bm.faces[fi].verts]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        uv_box = None
        if uv_layer is not None:
            us, pys = [], []
            for fi in comp:
                for lp in bm.faces[fi].loops:
                    us.append(lp[uv_layer].uv.x % 1.0)
                    pys.append(1.0 - (lp[uv_layer].uv.y % 1.0))
            if us:
                uv_box = (min(us), min(pys), max(us), max(pys))
        if predicate(len(comp), mn, mx, uv_box):
            to_delete_faces.extend(bm.faces[fi] for fi in comp)
            removed_islands += 1

    if to_delete_faces:
        bmesh.ops.delete(bm, geom=to_delete_faces, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    bpy.context.view_layer.update()
    return removed_islands


def measure_true_head_info(arm: bpy.types.Object, lm: dict) -> dict[str, Any]:
    """Measure exact skull/face landmarks from the character's sculpted face mesh (immune to tall coat collars)."""
    face_meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and ("face" in o.data.name.lower() or "face" in o.name.lower())
    ]
    head_bn = lm["head_bone"]
    head_p = lm["head_pos"]
    H = lm["height"]

    f_pts: list[Vector] = []
    for fm in face_meshes:
        mw = fm.matrix_world
        vg_names = [g.name for g in fm.vertex_groups]
        head_gi = vg_names.index(head_bn) if head_bn in vg_names else -1
        for v in fm.data.vertices:
            wp = mw @ v.co
            if head_gi >= 0:
                hw_w = sum(g.weight for g in v.groups if g.group == head_gi)
                # Exclude low hanging beard vertices weighted to beard bones (e.g. Sengoku goatee)
                if hw_w < 0.35 and wp.z < head_p.z:
                    continue
            f_pts.append(wp)

    if len(f_pts) < 16:
        h_mn, h_mx = lm["head_min"], lm["head_max"]
        cx = 0.5 * (h_mn.x + h_mx.x)
        hw = min(H * 0.055, max(0.06, 0.5 * (h_mx.x - h_mn.x)))
        hd = hw * 1.12
        hh = hw * 2.15
        return {
            "cx": cx,
            "cy": head_p.y,
            "front_y": head_p.y - hd,
            "back_y": head_p.y + hd,
            "chin_z": head_p.z - hh * 0.35,
            "eye_z": head_p.z + hh * 0.22,
            "brow_z": head_p.z + hh * 0.34,
            "crown_z": head_p.z + hh * 0.52,
            "top_z": head_p.z + hh * 0.68,
            "hw": hw,
            "hd": hd,
            "hh": hh,
        }

    f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
    f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
    fw = max(0.10, f_mx.x - f_mn.x)
    # Clamp chin_z if beard extends more than 1.25 * fw below face top
    chin_z = max(f_mn.z, f_mx.z - fw * 1.18)
    face_h = max(0.11, f_mx.z - chin_z)

    # Also check hair mesh attached to head_bone for skull top/back reference
    hair_meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and "hair" in o.data.name.lower() and "orig_" not in o.name.lower()
    ]
    h_top_z = f_mx.z + fw * 0.24
    h_back_y = f_mn.y + fw * 1.18
    for hm in hair_meshes:
        hpts = [hm.matrix_world @ v.co for v in hm.data.vertices]
        if hpts:
            h_top_z = max(h_top_z, min(f_mx.z + fw * 0.42, max(p.z for p in hpts)))
            h_back_y = max(h_back_y, min(f_mn.y + fw * 1.45, max(p.y for p in hpts)))

    cx = 0.5 * (f_mn.x + f_mx.x)
    hw = fw * 0.53
    front_y = f_mn.y
    back_y = h_back_y
    cy = 0.5 * (front_y + back_y)
    hd = max(hw * 0.95, 0.5 * (back_y - front_y))
    hh = max(face_h * 1.16, h_top_z - chin_z)

    eye_z = chin_z + face_h * 0.54
    brow_z = chin_z + face_h * 0.67
    crown_z = chin_z + face_h * 0.84
    top_z = chin_z + hh

    return {
        "cx": cx,
        "cy": cy,
        "front_y": front_y,
        "back_y": back_y,
        "chin_z": chin_z,
        "eye_z": eye_z,
        "brow_z": brow_z,
        "crown_z": crown_z,
        "top_z": top_z,
        "hw": hw,
        "hd": hd,
        "hh": hh,
    }


def measure_upper_back_y(lm: dict, hi: dict) -> float:
    """Find exact upper-back coat surface Y so back crests/halos never collide with coat or drift to sword tips."""
    H = lm["height"]
    chest_p = lm["chest_pos"]
    neck_p = lm["neck_pos"]
    cx = hi["cx"]
    z0 = chest_p.z - H * 0.04
    z1 = neck_p.z + H * 0.05
    ys = []
    for o in lm["meshes"]:
        ident = f"{o.name} {o.data.name}".lower()
        if any(w in ident for w in ("weapon", "weopen", "sheath", "blade")):
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            wp = mw @ v.co
            if z0 <= wp.z <= z1 and abs(wp.x - cx) <= H * 0.17:
                ys.append(wp.y)
    if ys:
        return max(ys) + H * 0.052
    return chest_p.y + H * 0.14


# =============================================================================
# 2048px Studio Texture Atelier (Kanji Erasure + Per-Mesh UV Cel Restyling)
# =============================================================================

def paint_admiral_textures(
    slug: str,
    spec: dict[str, Any],
    coat_objs: list[bpy.types.Object],
    suit_objs: list[bpy.types.Object],
    hair_objs: list[bpy.types.Object],
    special_glow_objs: list[bpy.types.Object],
) -> None:
    """Erase 100% of '正義' / 'MARINE' / scar motifs at 2048px and cel-restyle per-mesh UV islands."""
    model_dir = os.path.join(WORK_DIR, slug)
    os.makedirs(model_dir, exist_ok=True)
    W = 2048

    m_coat = poly_uv_mask(coat_objs, W, W, grow=4)
    m_suit = poly_uv_mask(suit_objs, W, W, grow=3)
    m_hair = poly_uv_mask(hair_objs, W, W, grow=4)
    m_spec = poly_uv_mask(special_glow_objs, W, W, grow=3)
    no_skin_garment_objs = [
        o for o in (coat_objs + suit_objs)
        if any(k in f"{o.name} {o.data.name}".lower() for k in ("jacket_", "coat_", "pants_", "shoe", "medal_"))
    ]
    m_noskin = poly_uv_mask(no_skin_garment_objs, W, W, grow=2)

    np.save(os.path.join(model_dir, "m_coat.npy"), m_coat)
    np.save(os.path.join(model_dir, "m_suit.npy"), m_suit)
    np.save(os.path.join(model_dir, "m_hair.npy"), m_hair)
    np.save(os.path.join(model_dir, "m_spec.npy"), m_spec)
    np.save(os.path.join(model_dir, "m_noskin.npy"), m_noskin)

    patch_jobs_json = json.dumps(spec.get("uv_patches", []))
    extra_hair_boxes_json = json.dumps(spec.get("extra_hair_uv_boxes", []))
    coat_uv_boxes_json = json.dumps(spec.get("extra_coat_uv_boxes", []))
    desaturate_stripes_boxes_json = json.dumps(spec.get("desaturate_stripes_boxes", []))
    yellow_garment_to_suit = bool(spec.get("yellow_garment_to_suit", False))

    coat_hex = spec["coat_hex"]
    suit_hex = spec["suit_hex"]
    trim_hex = spec["trim_hex"]
    hair_base_hex = spec["hair_root_hex"]
    special_hex = spec.get("special_hex", spec["accent"])
    preserve_skin = spec.get("preserve_skin", True)
    skin_tint_hex = spec.get("skin_tint_hex", None)

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        if "orig_" in img.name.lower():
            continue
        src_p = os.path.join(model_dir, f"src_{idx}.png")
        dst_p = os.path.join(model_dir, f"dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        is_logia_smoke_img = "logiasmoke" in img.name.lower()

        kit.run_pil(f"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
mdir = {model_dir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

# 1. Surgical 2048px UV Patch Erasure (samples clean adjacent coat/skin color so zero patch seam exists!)
patches = json.loads({patch_jobs_json!r})
for p in patches:
    x0, y0, x1, y1 = int(p["dst"][0]*W), int(p["dst"][1]*W), int(p["dst"][2]*W), int(p["dst"][3]*W)
    if "src" in p and p["src"] is not None:
        sx0, sy0, sx1, sy1 = int(p["src"][0]*W), int(p["src"][1]*W), int(p["src"][2]*W), int(p["src"][3]*W)
        crop_arr = np.asarray(im.crop((sx0, sy0, max(sx0+2, sx1), max(sy0+2, sy1))), dtype=np.float32)
        fc = tuple(int(round(c)) for c in crop_arr[..., :3].mean(axis=(0, 1))) + (255,)
    else:
        fh = p["hex"].lstrip("#")
        fc = (int(fh[0:2], 16), int(fh[2:4], 16), int(fh[4:6], 16), 255)
    blur_r = int(p.get("blur", 12))
    pm = Image.new("L", (W, W), 0)
    ImageDraw.Draw(pm).rectangle([(x0, y0), (x1, y1)], fill=255)
    if blur_r > 0:
        pm = pm.filter(ImageFilter.GaussianBlur(blur_r))
    im.paste(Image.new("RGBA", (W, W), fc), (0, 0), pm)

# 2. Optional pinstripe removal (e.g. Kizaru's yellow striped suit -> smooth tailored Royal-Navy suit!)
stripe_boxes = json.loads({desaturate_stripes_boxes_json!r})
for bx0, by0, bx1, by1 in stripe_boxes:
    ix0, iy0, ix1, iy1 = int(bx0*W), int(by0*W), int(bx1*W), int(by1*W)
    sub = im.crop((ix0, iy0, ix1, iy1))
    # Smooth horizontal high-frequency pinstripe oscillation while keeping broad fold shading
    sub_blur = sub.filter(ImageFilter.GaussianBlur(14))
    s_np = np.asarray(sub, dtype=np.float32)
    b_np = np.asarray(sub_blur, dtype=np.float32)
    # Keep dark ink seam lines (lum < 38), smooth stripe body
    s_lum = 0.299*s_np[...,0] + 0.587*s_np[...,1] + 0.114*s_np[...,2]
    keep_ink = (s_lum < 38.0)[..., None]
    merged = np.where(keep_ink, s_np, 0.15*s_np + 0.85*b_np)
    im.paste(Image.fromarray(np.clip(merged, 0, 255).astype(np.uint8), "RGBA"), (ix0, iy0))

arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

cmax = rgb.max(axis=-1)
cmin = rgb.min(axis=-1)
delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

hue = np.zeros_like(cmax)
m_r = (delta > 1e-4) & (cmax == rgb[..., 0])
m_g = (delta > 1e-4) & (cmax == rgb[..., 1]) & (~m_r)
m_b = (delta > 1e-4) & (~m_r) & (~m_g)
hue[m_r] = (60.0 * ((rgb[m_r, 1] - rgb[m_r, 2]) / delta[m_r])) % 360.0
hue[m_g] = 60.0 * (((rgb[m_g, 2] - rgb[m_g, 0]) / delta[m_g]) + 2.0)
hue[m_b] = 60.0 * (((rgb[m_b, 0] - rgb[m_b, 1]) / delta[m_b]) + 4.0)

is_skin = (
    (hue >= 10.0) & (hue <= 44.0)
    & (sat >= 0.12) & (sat <= 0.58)
    & (lum >= 0.38)
    & (rgb[..., 0] > rgb[..., 1] * 1.03)
    & (rgb[..., 1] > rgb[..., 2] * 1.02)
)
is_ink = lum < 0.085
is_eye_white = (lum > 0.89) & (sat < 0.07)

m_coat = np.load(os.path.join(mdir, "m_coat.npy"))
m_suit = np.load(os.path.join(mdir, "m_suit.npy"))
m_hair = np.load(os.path.join(mdir, "m_hair.npy"))
m_spec = np.load(os.path.join(mdir, "m_spec.npy"))
m_noskin = np.load(os.path.join(mdir, "m_noskin.npy"))

# Never misclassify brown cigar pouches/belts on dedicated jacket/coat meshes as skin!
is_skin = is_skin & (~m_noskin)

for hx0, hy0, hx1, hy1 in json.loads({extra_hair_boxes_json!r}):
    box_m = np.zeros((W, W), dtype=bool)
    box_m[int(hy0*W):int(hy1*W), int(hx0*W):int(hx1*W)] = True
    m_hair |= (box_m & (~is_skin))

for cx0, cy0, cx1, cy1 in json.loads({coat_uv_boxes_json!r}):
    box_c = np.zeros((W, W), dtype=bool)
    box_c[int(cy0*W):int(cy1*W), int(cx0*W):int(cx1*W)] = True
    m_coat |= (box_c & (~is_skin))

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

coat_col = hex_v({coat_hex!r})
suit_col = hex_v({suit_hex!r})
trim_col = hex_v({trim_hex!r})
hair_col = hex_v({hair_base_hex!r})
spec_col = hex_v({special_hex!r})

out_rgb = rgb.copy()
editable = (~is_ink)
if {preserve_skin!r}:
    editable = editable & (~is_skin)

# Gold / yellow / warm trim detection (if suit itself was originally yellow, restrict gold trim to coat/medals!)
is_gold_trim = editable & (sat > 0.34) & (hue >= 36.0) & (hue <= 70.0) & (lum > 0.36)
if {yellow_garment_to_suit!r}:
    is_gold_trim = is_gold_trim & m_coat

def tint_mask(base, mask, target, contrast=0.78, min_sh=0.40, max_sh=1.28, lift=0.0):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 58)), 0.15)
    sh = np.clip(rl / ref, min_sh, max_sh)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    base[mask] = np.clip(target[None, :] * sh[:, None], 0.0, 1.0)

if {is_logia_smoke_img!r}:
    tint_mask(out_rgb, editable, spec_col, contrast=0.68, min_sh=0.58, max_sh=1.32, lift=0.08)
else:
    # 1) Suit / trousers / body garments
    suit_region = editable & (m_suit | (~m_coat & ~m_hair & ~m_spec)) & (~is_gold_trim) & (~is_eye_white)
    s_main = suit_region & ((sat >= 0.16) | (lum >= 0.28))
    s_dark = suit_region & (~s_main)
    tint_mask(out_rgb, s_main, suit_col, contrast=0.80, min_sh=0.42, max_sh=1.25)
    dark_leather = np.clip(suit_col * 0.42 + np.array([0.05, 0.06, 0.09], dtype=np.float32), 0.0, 1.0)
    tint_mask(out_rgb, s_dark, dark_leather, contrast=0.75, min_sh=0.45, max_sh=1.22)

    # 2) Outer Admiral Coat / Haori
    coat_region = editable & m_coat & (~m_hair) & (~m_spec) & (~is_gold_trim)
    tint_mask(out_rgb, coat_region, coat_col, contrast=0.76, min_sh=0.46, max_sh=1.24)

    # 3) Gold / Sovereign Trim
    tint_mask(out_rgb, is_gold_trim & (~m_spec), trim_col, contrast=0.82, min_sh=0.48, max_sh=1.30)

    # 4) Base Hair / Beard meshes — INCLUDE jet-black hair pixels (`lum < 0.085`) so black One Piece hair recolors 100%!
    hair_region = m_hair & ((~is_skin) if {preserve_skin!r} else np.ones((W, W), dtype=bool))
    if np.any(hair_region):
        hl = lum[hair_region]
        href = max(float(np.percentile(hl, 65)), 0.06)
        hsh = 0.68 + 0.46 * np.clip(hl / href, 0.0, 1.35)
        out_rgb[hair_region] = np.clip(hair_col[None, :] * hsh[:, None], 0.0, 1.0)

    # 5) Special Elemental Arm / Mist / Blade meshes
    spec_region = (~is_ink) & m_spec
    if np.any(spec_region):
        tint_mask(out_rgb, spec_region, spec_col, contrast=0.85, min_sh=0.45, max_sh=1.35, lift=0.05)

if {skin_tint_hex!r} is not None:
    st_col = hex_v({skin_tint_hex!r})
    dark_armor_mask = (~is_ink) & (~is_eye_white) & (lum < 0.36) & (sat < 0.34)
    tint_mask(out_rgb, (~is_ink) & (~is_eye_white), st_col, contrast=0.78, min_sh=0.48, max_sh=1.30, lift=0.05)
    if np.any(dark_armor_mask):
        tint_mask(out_rgb, dark_armor_mask, suit_col, contrast=0.82, min_sh=0.46, max_sh=1.28)
    if np.any(m_coat):
        tint_mask(out_rgb, (~is_ink) & m_coat & (~is_gold_trim), coat_col, contrast=0.76, min_sh=0.50, max_sh=1.26)
    if np.any(is_gold_trim):
        tint_mask(out_rgb, is_gold_trim, trim_col, contrast=0.84, min_sh=0.52, max_sh=1.32)
elif {preserve_skin!r} and np.any(is_skin):
    out_rgb[is_skin] = np.clip(rgb[is_skin] * np.array([1.03, 1.01, 0.99], dtype=np.float32), 0.0, 1.0)

res = np.concatenate([out_rgb, alpha], axis=-1)
Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
        new_img = kit.load_packed_image(dst_p, f"orig_{slug}_tex_{idx}")
        metallic_val = float(spec.get("body_metallic", 0.0))
        rough_val = float(spec.get("body_roughness", 0.80))
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            if not mat.name.startswith("Orig_"):
                mat.name = f"Orig_{slug}_Mat_{idx}"[:60]
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = rough_val
                    nd.inputs["Metallic"].default_value = metallic_val
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = 0.22 if metallic_val > 0.2 else 0.10


# =============================================================================
# Bespoke 3D Sculpted Anime Hair, Visors, Crowns, Collars, Halos & Gauntlets
# =============================================================================

def sculpt_admiral_hair(
    arm: bpy.types.Object,
    lm: dict,
    hi: dict[str, Any],
    hair_mat: bpy.types.Material,
    style: str,
    prefix: str,
) -> bpy.types.Object:
    """Sculpt multi-layered diamond-crescent 3D anime hair fitted to `hi` skull landmarks."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    cx, cy = hi["cx"], hi["cy"]
    hw, hd, hh = hi["hw"], hi["hd"], hi["hh"]
    front_y = hi["front_y"]
    top_z = hi["top_z"]
    crown_z = hi["crown_z"]

    def spike(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
        pts = kit.catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.28)) if t < 0.28 else (wm * (1.0 - ((t - 0.28) / 0.72) ** 1.42))
            dt = dm * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.88))
            ws.append(max(0.0008, wt))
            ds.append(max(0.0008, dt))
        kit.add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=8, crescent=0.33, cap_tip=True)

    # Full cranial scalp dome (seals deleted caps/afros completely while keeping face/eyes 100% open!)
    dome_z = crown_z + hh * 0.02
    dome_y = cy + hd * 0.10
    dome_rx = hw * (1.14 if style in ("lion_mane", "volcanic_mane") else 1.08)
    dome_ry = hd * (1.02 if style in ("lion_mane", "volcanic_mane") else 0.94)
    dome_rz = hh * (0.44 if style in ("lion_mane", "volcanic_mane") else 0.38)
    dome_vs = kit.add_ellipsoid(bm, Vector((cx, dome_y, dome_z)), Vector((dome_rx, dome_ry, dome_rz)), u_seg=22, v_seg=14, uv_layer=uv)
    safe_front_y = front_y + hd * 0.38
    for v in dome_vs:
        if v.co.z < crown_z + hh * 0.04 and v.co.y < safe_front_y:
            v.co.y = safe_front_y

    # Dynamic swept-back & flared anime crown spikes (seated snugly into scalp, never a tall vertical broom!)
    base_z = crown_z + hh * 0.06
    n_crown = 13 if style in ("lion_mane", "volcanic_mane") else 11
    for i in range(n_crown):
        frac = (i / float(n_crown - 1)) * 2.0 - 1.0
        ang = frac * math.radians(104)
        sx0 = cx + math.sin(ang) * hw * 0.78
        sy0 = cy - hd * 0.04 + abs(frac) * hd * 0.24

        if style == "lion_mane":
            lift = hh * (0.46 - 0.14 * abs(frac) + (0.10 if i % 2 == 0 else -0.02))
            flare = math.sin(ang) * hw * 1.48
            back = hd * (1.12 + 0.28 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0, base_z)),
                Vector((sx0 + flare * 0.56, sy0 + back * 0.48, base_z + lift * 0.68)),
                Vector((sx0 + flare, sy0 + back, base_z + lift)),
            ], hw * 0.28, hw * 0.38, hw * 0.21, Vector((math.sin(ang) * 0.78, 0.50, 0.48)))

            # Cascading rear & lateral lion-mane locks framing neck & shoulders
            drop = hh * (1.16 + (0.20 if i % 2 == 0 else 0.0))
            m_flare = math.sin(ang) * hw * 1.44
            spike([
                Vector((sx0 * 0.92 + cx * 0.08, cy + hd * 0.32, crown_z)),
                Vector((sx0 + m_flare * 0.68, cy + hd * 0.96, crown_z - drop * 0.42)),
                Vector((sx0 + m_flare * 1.06, cy + hd * 1.34, crown_z - drop)),
            ], hw * 0.28, hw * 0.38, hw * 0.20, Vector((math.sin(ang) * 0.62, 0.80, 0.12)))

        elif style == "volcanic_mane":
            lift = hh * (0.52 - 0.14 * abs(frac) + (0.12 if i % 2 == 0 else 0.0))
            flare = math.sin(ang) * hw * 1.38
            back = hd * (1.06 + 0.26 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0 - hd * 0.06, base_z - hh * 0.03)),
                Vector((sx0 + flare * 0.54, sy0 + back * 0.45, base_z + lift * 0.66)),
                Vector((sx0 + flare, sy0 + back, base_z + lift)),
            ], hw * 0.29, hw * 0.38, hw * 0.22, Vector((math.sin(ang) * 0.75, 0.48, 0.50)))

        elif style == "seraph_flames":
            lift = hh * (0.58 - 0.14 * abs(frac) + (0.12 if i % 2 == 0 else 0.0))
            flare = math.sin(ang) * hw * 1.26
            back = hd * (0.88 + 0.24 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0, base_z)),
                Vector((sx0 + flare * 0.50, sy0 + back * 0.42, base_z + lift * 0.64)),
                Vector((sx0 + flare, sy0 + back, base_z + lift)),
            ], hw * 0.27, hw * 0.36, hw * 0.20, Vector((math.sin(ang) * 0.70, 0.44, 0.56)))

        else:  # "wolf_spiky", "regal_swept", "samurai_spiky"
            lift = hh * (0.48 - 0.14 * abs(frac) + (0.10 if i % 2 == 0 else -0.03))
            flare = math.sin(ang) * hw * (1.46 if style == "wolf_spiky" else 1.32)
            back = hd * (1.14 + 0.28 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0, base_z)),
                Vector((sx0 + flare * 0.56, sy0 + back * 0.48, base_z + lift * 0.68)),
                Vector((sx0 + flare, sy0 + back, base_z + lift)),
            ], hw * 0.26, hw * 0.36, hw * 0.19, Vector((math.sin(ang) * 0.80, 0.48, 0.46)))

    # Mid-lateral flared wing spikes so hair frames both temples richly in 3/4 view!
    for s in (-1, 1):
        for k_lat in range(2):
            z_off = hh * (0.04 - 0.10 * k_lat)
            spike([
                Vector((cx + s * hw * 0.92, cy + hd * (0.04 + 0.18 * k_lat), crown_z + z_off)),
                Vector((cx + s * hw * 1.36, cy + hd * (0.36 + 0.22 * k_lat), crown_z + z_off + hh * 0.14)),
                Vector((cx + s * hw * 1.62, cy + hd * (0.74 + 0.26 * k_lat), crown_z + z_off + hh * (0.22 - 0.08 * k_lat))),
            ], hw * 0.22, hw * 0.30, hw * 0.16, Vector((s * 0.88, 0.36, 0.30)))

    # Temple-framing anime side locks (strictly lateral at x = +-hw*1.06 so eyes & visors remain 100% clear!)
    for s in (-1, 1):
        spike([
            Vector((cx + s * hw * 0.98, front_y + hd * 0.42, crown_z + hh * 0.04)),
            Vector((cx + s * hw * 1.16, front_y + hd * 0.34, hi["eye_z"])),
            Vector((cx + s * hw * 1.06, front_y + hd * 0.28, hi["chin_z"] + hh * 0.12)),
        ], hw * 0.16, hw * 0.22, hw * 0.14, Vector((s * 0.92, -0.25, 0.10)))

    # Rear nape layer so back of skull is richly layered
    for k in range(7):
        frac = (k / 6.0) * 2.0 - 1.0
        nx0 = cx + frac * hw * 0.76
        spike([
            Vector((nx0, cy + hd * 0.62, crown_z - hh * 0.04)),
            Vector((nx0 + frac * hw * 0.34, cy + hd * 1.06, hi["eye_z"] - hh * 0.06)),
            Vector((nx0 + frac * hw * 0.52, cy + hd * 1.24, hi["chin_z"] - hh * 0.08)),
        ], hw * 0.20, hw * 0.26, hw * 0.15, Vector((frac * 0.5, 0.85, -0.1)))

    obj = kit.create_mesh_in_armature(f"{prefix}_AnimeHair", bm, arm, hair_mat, smooth=True)
    kit.assign_single_bone_weight(obj, lm["head_bone"])
    return obj


def sculpt_admiral_headgear(
    arm: bpy.types.Object,
    lm: dict,
    hi: dict[str, Any],
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    kind: str,
    prefix: str,
) -> list[bpy.types.Object]:
    """Sculpt bespoke Original-IP visors, star-rune blindfolds, aero-goggles, volcanic horns, or seraph crowns."""
    cx, cy = hi["cx"], hi["cy"]
    hw, hd, hh = hi["hw"], hi["hd"], hi["hh"]
    eye_z = hi["eye_z"]
    brow_z = hi["brow_z"]
    crown_z = hi["crown_z"]

    bm_g = bmesh.new()
    bm_glow = bmesh.new()
    bm_d = bmesh.new()

    if kind == "cyber_visor":
        # Sleek angular anime tactical cyber-visor positioned right across the eyes!
        v_pts = [
            Vector((cx + hw * 1.07 * math.sin(a), cy - hd * 1.06 * math.cos(a), eye_z + hh * 0.025 * math.cos(a * 2.0)))
            for a in (math.radians(d) for d in range(-76, 77, 10))
        ]
        kit.add_tube(bm_glow, v_pts, [hw * 0.145] * len(v_pts), n_sides=10, cap_ends=True, rx_scale=0.34, ry_scale=1.35)
        kit.add_tube(bm_g, [p + Vector((0, 0, hw * 0.14)) for p in v_pts], [hw * 0.048] * len(v_pts), n_sides=8, cap_ends=True)
        kit.add_tube(bm_d, [p + Vector((0, 0, -hw * 0.13)) for p in v_pts[2:-2]], [hw * 0.036] * (len(v_pts) - 4), n_sides=8, cap_ends=True)
        for s in (-1, 1):
            pod_c = Vector((cx + s * hw * 1.08, cy - hd * 0.18, eye_z + hh * 0.02))
            kit.add_bevel_box_bm(bm_d, pod_c, (hw * 0.12, hw * 0.24, hw * 0.24), bevel=hw * 0.025)
            kit.add_ellipsoid(bm_g, pod_c + Vector((s * hw * 0.05, 0, 0)), Vector((hw * 0.04, hw * 0.08, hw * 0.08)), u_seg=10, v_seg=8)

    elif kind == "star_blindfold_visor":
        # Seijuro (Fujitora) Star-Rune Blindfold Visor across eyes w/ 4-point Cosmic Star Emblem at center!
        v_pts = [
            Vector((cx + hw * 1.06 * math.sin(a), cy - hd * 1.05 * math.cos(a), eye_z + hh * 0.015 * math.cos(a)))
            for a in (math.radians(d) for d in range(-95, 96, 10))
        ]
        kit.add_tube(bm_d, v_pts, [hw * 0.165] * len(v_pts), n_sides=10, cap_ends=True, rx_scale=0.30, ry_scale=1.38)
        glow_pts = v_pts[2:-2]
        kit.add_tube(bm_glow, [p + Vector((0, -hw * 0.025, 0)) for p in glow_pts], [hw * 0.095] * len(glow_pts), n_sides=10, cap_ends=True, rx_scale=0.30, ry_scale=1.25)
        kit.add_tube(bm_g, [p + Vector((0, -hw * 0.01, hw * 0.155)) for p in glow_pts], [hw * 0.038] * len(glow_pts), n_sides=8, cap_ends=True)
        kit.add_tube(bm_g, [p + Vector((0, -hw * 0.01, -hw * 0.155)) for p in glow_pts], [hw * 0.038] * len(glow_pts), n_sides=8, cap_ends=True)
        # Center 4-point Astral Star Rune
        fc = Vector((cx, cy - hd * 1.11, eye_z + hh * 0.02))
        kit.add_tube(bm_g, [fc + Vector((-hw * 0.22, 0, 0)), fc, fc + Vector((hw * 0.22, 0, 0))], [hw * 0.012, hw * 0.055, hw * 0.012], n_sides=6)
        kit.add_tube(bm_g, [fc + Vector((0, 0, -hw * 0.20)), fc, fc + Vector((0, 0, hw * 0.20))], [hw * 0.012, hw * 0.055, hw * 0.012], n_sides=6)
        kit.add_ellipsoid(bm_glow, fc + Vector((0, -hw * 0.02, 0)), Vector((hw * 0.07, hw * 0.04, hw * 0.07)), u_seg=10, v_seg=8)

    elif kind == "aero_goggles":
        # Glacius (Aokiji) Frost-Cyan Aero-Goggles perched cleanly on forehead/crown!
        gz = brow_z + hh * 0.13
        ring = [Vector((cx + hw * 1.05 * math.sin(a), cy + hd * 1.02 * math.cos(a), gz)) for a in (math.radians(d) for d in range(0, 360, 15))]
        kit.add_tube(bm_d, ring, [hw * 0.085] * len(ring), n_sides=10, closed=True, rx_scale=0.58, ry_scale=1.28)
        for s in (-1, 1):
            ang = s * math.radians(21)
            lc = Vector((cx + hw * 1.08 * math.sin(ang), cy - hd * 1.06 * math.cos(ang), gz + hh * 0.01))
            rr = [lc + Vector((hw * 0.33 * math.cos(2 * math.pi * k / 18), 0.0, hw * 0.24 * math.sin(2 * math.pi * k / 18))) for k in range(18)]
            kit.add_tube(bm_g, rr, [hw * 0.055] * 18, n_sides=8, closed=True)
            kit.add_ellipsoid(bm_glow, lc + Vector((0, -hw * 0.025, 0)), Vector((hw * 0.28, hw * 0.075, hw * 0.20)), u_seg=14, v_seg=10)

    elif kind == "volcanic_crown_horns":
        # Vulcan (Akainu) Obsidian-Gold Grand Marshal Circlet + Twin Volcanic Crown Horns!
        cz = crown_z - hh * 0.02
        c_pts = [Vector((cx + hw * 1.06 * math.sin(a), cy - hd * 1.05 * math.cos(a), cz + hh * 0.03 * math.cos(a * 2.0))) for a in (math.radians(d) for d in range(-118, 119, 12))]
        kit.add_tube(bm_g, c_pts, [hw * 0.062] * len(c_pts), n_sides=8, cap_ends=True)
        # Center volcanic crest spire + glowing magma gem
        fc = Vector((cx, cy - hd * 1.09, cz))
        kit.add_tube(bm_g, [fc + Vector((0, 0, -hh * 0.05)), fc + Vector((0, -hw * 0.04, hh * 0.24))], [hw * 0.12, hw * 0.018], n_sides=6)
        kit.add_ellipsoid(bm_glow, fc + Vector((0, -hw * 0.04, hh * 0.04)), Vector((hw * 0.12, hw * 0.06, hh * 0.09)), u_seg=12, v_seg=8)
        for s in (-1, 1):
            h_spine = kit.catmull_rom([
                Vector((cx + s * hw * 0.74, cy - hd * 0.52, cz + hh * 0.02)),
                Vector((cx + s * hw * 1.34, cy - hd * 0.14, cz + hh * 0.44)),
                Vector((cx + s * hw * 1.56, cy + hd * 0.42, cz + hh * 0.94)),
            ], 4)
            nh = len(h_spine)
            kit.add_tube(bm_d, h_spine, [hw * 0.21 * (1.0 - 0.88 * (i / (nh - 1))) for i in range(nh)], n_sides=8, cap_ends=True)
            n_cuff = max(2, nh // 3)
            kit.add_tube(bm_g, h_spine[:n_cuff], [hw * 0.235 * (1.0 - 0.32 * (i / n_cuff)) for i in range(n_cuff)], n_sides=8, cap_ends=True)

    else:  # "seraph_star_diadem" (Auron x4 & Titanus)
        cz = crown_z - hh * 0.01
        c_pts = [
            Vector((cx + hw * 1.06 * math.sin(a), cy - hd * 1.05 * math.cos(a), cz + hh * 0.04 * math.cos(a * 1.5)))
            for a in (math.radians(d) for d in range(-124, 125, 10))
        ]
        kit.add_tube(bm_g, c_pts, [hw * 0.058] * len(c_pts), n_sides=8, cap_ends=True)
        # 5 royal Seraph crown spires across the front arc
        for deg, h_mul, r_mul in ((0, 0.34, 0.12), (-28, 0.23, 0.085), (28, 0.23, 0.085), (-56, 0.16, 0.065), (56, 0.16, 0.065)):
            ar = math.radians(deg)
            p0 = Vector((cx + hw * 1.06 * math.sin(ar), cy - hd * 1.06 * math.cos(ar), cz - hh * 0.03))
            p1 = Vector((cx + hw * 1.14 * math.sin(ar), cy - hd * 1.12 * math.cos(ar), cz + hh * h_mul))
            kit.add_tube(bm_g, [p0, p1], [hw * r_mul, hw * 0.014], n_sides=6, cap_ends=True)
        # Glowing central star gem
        gem_c = Vector((cx, cy - hd * 1.12, cz + hh * 0.07))
        kit.add_ellipsoid(bm_glow, gem_c, Vector((hw * 0.12, hw * 0.06, hh * 0.095)), u_seg=12, v_seg=8)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s in (
        (f"{prefix}_HeadGold", bm_g, gold_mat),
        (f"{prefix}_HeadGlow", bm_glow, glow_mat),
        (f"{prefix}_HeadDark", bm_d, dark_mat),
    ):
        if len(bm_s.faces) > 0:
            o = kit.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            kit.assign_single_bone_weight(o, lm["head_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


def sculpt_admiral_collar_and_halo(
    arm: bpy.types.Object,
    lm: dict,
    hi: dict[str, Any],
    collar_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    halo_kind: str,
    prefix: str,
) -> list[bpy.types.Object]:
    """Sculpt 3D High Sovereign Storm Collar & Upper-Back Astral Guard Star-Crest / Elemental Halo."""
    H = lm["height"]
    cx = hi["cx"]
    hw = hi["hw"]
    neck_p = lm["neck_pos"]
    chest_p = lm["chest_pos"]
    created: list[bpy.types.Object] = []

    # 1. High Sovereign Storm Collar with double gold piping
    bm_c = bmesh.new()
    bm_cg = bmesh.new()
    rx_b = max(hw * 1.16, H * 0.056)
    ry_b = max(hw * 1.06, H * 0.052)
    h_col = H * 0.064
    col_cy = 0.5 * (neck_p.y + hi["cy"]) + H * 0.010
    col_z0 = min(neck_p.z, hi["chin_z"]) - H * 0.022
    n_a, n_z = 22, 3
    a0, a1 = math.radians(-124), math.radians(124)
    grid = []
    top_r = []
    for iz in range(n_z + 1):
        tz = iz / float(n_z)
        row = []
        for ia in range(n_a + 1):
            ang = a0 + (a1 - a0) * (ia / float(n_a))
            bw = math.cos(ang) * 0.5 + 0.5
            fl = H * 0.018 * (tz ** 1.2)
            x = cx + (rx_b + fl) * math.sin(ang)
            y = col_cy + (ry_b + fl) * math.cos(ang)
            z = col_z0 + (h_col * (0.72 + 0.38 * bw)) * tz
            row.append(bm_c.verts.new(Vector((x, y, z))))
            if iz == n_z:
                top_r.append(Vector((x, y, z)))
        grid.append(row)
    for iz in range(n_z):
        for ia in range(n_a):
            bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
    kit.add_tube(bm_cg, top_r, [H * 0.0052] * len(top_r), n_sides=8, cap_ends=True)

    co = kit.create_mesh_in_armature(f"{prefix}_StormCollar", bm_c, arm, collar_mat, smooth=True)
    cg = kit.create_mesh_in_armature(f"{prefix}_CollarGold", bm_cg, arm, gold_mat, smooth=True)
    for o in (co, cg):
        kit.assign_single_bone_weight(o, lm["chest_bone"])
        created.append(o)

    # 2. Upper-Back Astral Guard Star-Crest / Floating Elemental Halo / Solar Ribbon
    bm_h = bmesh.new()
    bm_hg = bmesh.new()
    back_y = measure_upper_back_y(lm, hi)
    hz = neck_p.z + H * 0.015
    hr = H * 0.215

    if halo_kind == "thunder_ring":
        ring_pts = [
            Vector((cx + hr * math.cos(2 * math.pi * k / 32), back_y, hz + hr * math.sin(2 * math.pi * k / 32)))
            for k in range(32)
        ]
        kit.add_tube(bm_h, ring_pts, [H * 0.0095] * 32, n_sides=10, closed=True)
        for k in range(0, 32, 4):
            ang = 2 * math.pi * k / 32
            p_in = Vector((cx + hr * 0.86 * math.cos(ang), back_y, hz + hr * 0.86 * math.sin(ang)))
            p_out = Vector((cx + hr * 1.20 * math.cos(ang), back_y, hz + hr * 1.20 * math.sin(ang)))
            kit.add_tube(bm_h, [p_in, p_out], [H * 0.011, H * 0.002], n_sides=6, cap_ends=True)
            kit.add_ellipsoid(bm_hg, ring_pts[k], Vector((H * 0.022, H * 0.016, H * 0.022)), u_seg=12, v_seg=8)

    elif halo_kind == "solar_ribbon":
        rib_ctrl = [
            Vector((cx - hr * 0.88, chest_p.y + H * 0.02, chest_p.z - H * 0.02)),
            Vector((cx - hr * 1.16, back_y - H * 0.01, hz + hr * 0.20)),
            Vector((cx,             back_y + H * 0.03, hz + hr * 0.96)),
            Vector((cx + hr * 1.16, back_y - H * 0.01, hz + hr * 0.20)),
            Vector((cx + hr * 0.88, chest_p.y + H * 0.02, chest_p.z - H * 0.02)),
        ]
        sm = kit.catmull_rom(rib_ctrl, 5)
        ns = len(sm)
        rads = [H * (0.013 + 0.017 * math.sin(math.pi * i / (ns - 1))) for i in range(ns)]
        kit.add_tube(bm_hg, sm, rads, n_sides=12, cap_ends=True, rx_scale=1.50, ry_scale=0.52)
        for frac_i in (ns // 5, ns // 2, (4 * ns) // 5):
            kit.add_ellipsoid(bm_h, sm[frac_i], Vector((H * 0.024, H * 0.018, H * 0.024)), u_seg=10, v_seg=8)

    else:  # "star_crest" — 8-point Astral Guard Compass-Star Emblem behind upper back!
        outer_r = hr * 0.78
        ring_pts = [
            Vector((cx + outer_r * math.cos(2 * math.pi * k / 28), back_y, hz + outer_r * math.sin(2 * math.pi * k / 28)))
            for k in range(28)
        ]
        kit.add_tube(bm_h, ring_pts, [H * 0.0085] * 28, n_sides=8, closed=True)
        inner_pts = [
            Vector((cx + outer_r * 0.48 * math.cos(2 * math.pi * k / 20), back_y, hz + outer_r * 0.48 * math.sin(2 * math.pi * k / 20)))
            for k in range(20)
        ]
        kit.add_tube(bm_h, inner_pts, [H * 0.006] * 20, n_sides=8, closed=True)
        for a_deg in (0, 90, 180, 270):
            ar = math.radians(a_deg)
            p0 = Vector((cx + outer_r * 0.35 * math.cos(ar), back_y, hz + outer_r * 0.35 * math.sin(ar)))
            p1 = Vector((cx + hr * 1.15 * math.cos(ar), back_y, hz + hr * 1.15 * math.sin(ar)))
            kit.add_tube(bm_hg, [p0, p1], [H * 0.019, H * 0.003], n_sides=6, cap_ends=True)
        for a_deg in (45, 135, 225, 315):
            ar = math.radians(a_deg)
            p0 = Vector((cx + outer_r * 0.48 * math.cos(ar), back_y, hz + outer_r * 0.48 * math.sin(ar)))
            p1 = Vector((cx + hr * 0.92 * math.cos(ar), back_y, hz + hr * 0.92 * math.sin(ar)))
            kit.add_tube(bm_h, [p0, p1], [H * 0.013, H * 0.0025], n_sides=6, cap_ends=True)
        kit.add_ellipsoid(bm_hg, Vector((cx, back_y, hz)), Vector((H * 0.028, H * 0.018, H * 0.028)), u_seg=12, v_seg=8)

    for nm_s, bm_s, mat_s in (
        (f"{prefix}_BackHaloGold", bm_h, gold_mat),
        (f"{prefix}_BackHaloGlow", bm_hg, glow_mat),
    ):
        if len(bm_s.faces) > 0:
            ho = kit.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            kit.assign_single_bone_weight(ho, lm["chest_bone"])
            created.append(ho)
        else:
            bm_s.free()

    return created


def sculpt_galaxy_forearm_gauntlets(
    arm: bpy.types.Object,
    lm: dict,
    armor_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    prefix: str = "Orig_Titanus",
) -> list[bpy.types.Object]:
    """Sculpt rigged 3D Armored Gold-Crimson Galaxy Forearm Gauntlets for Titanus (Garp)."""
    H = lm["height"]
    created: list[bpy.types.Object] = []

    sides = [
        ("L", ["LArm_Fore_034", "LArm_Fore"], ["LHand_Palm_036", "LHand_Palm"]),
        ("R", ["RArm_Fore_040", "RArm_Fore"], ["RHand_Palm_042", "RHand_Palm"]),
    ]
    for side_tag, fore_pats, hand_pats in sides:
        fore_bn = kit.find_bone_name(arm, fore_pats)
        hand_bn = kit.find_bone_name(arm, hand_pats)
        p_elbow = arm.matrix_world @ arm.data.bones[fore_bn].head_local
        p_wrist = arm.matrix_world @ arm.data.bones[hand_bn].head_local
        axis = p_wrist - p_elbow
        alen = axis.length
        if alen < 1e-4:
            continue
        adir = axis.normalized()

        # Gauntlet spans 12%..92% from elbow to wrist
        g0 = p_elbow + adir * (alen * 0.10)
        g1 = p_elbow + adir * (alen * 0.52)
        g2 = p_elbow + adir * (alen * 0.92)

        r_el = H * 0.044
        r_mid = H * 0.049
        r_wr = H * 0.041

        bm_a = bmesh.new()
        bm_g = bmesh.new()
        bm_gl = bmesh.new()

        spine = kit.catmull_rom([g0, g1, g2], 4)
        ns = len(spine)
        rads = [r_el * (1.0 - t) + r_wr * t + (r_mid - 0.5 * (r_el + r_wr)) * math.sin(math.pi * t) for t in (i / (ns - 1) for i in range(ns))]
        kit.add_tube(bm_a, spine, rads, n_sides=12, cap_ends=True)

        # Raised golden elbow & wrist sovereign cuff bands + center knuckle-guard ridge
        c0a = p_elbow + adir * (alen * 0.08)
        c0b = p_elbow + adir * (alen * 0.18)
        kit.add_tube(bm_g, [c0a, c0b], [r_el * 1.12, r_el * 1.10], n_sides=12, cap_ends=True)

        c1a = p_elbow + adir * (alen * 0.82)
        c1b = p_elbow + adir * (alen * 0.94)
        kit.add_tube(bm_g, [c1a, c1b], [r_wr * 1.13, r_wr * 1.16], n_sides=12, cap_ends=True)

        # Dorsal golden fin & glowing rose-crimson Galaxy Star Core on outer/front forearm
        out_dir = Vector((0.0, -0.72, 0.69)).normalized()
        ridge_p0 = g0 + adir * (alen * 0.08) + out_dir * (r_mid * 0.96)
        ridge_p1 = g2 - adir * (alen * 0.06) + out_dir * (r_wr * 1.02)
        kit.add_tube(bm_g, [ridge_p0, ridge_p1], [H * 0.011, H * 0.014], n_sides=6, cap_ends=True)

        gem_p = g1 + out_dir * (r_mid * 1.08)
        kit.add_ellipsoid(bm_gl, gem_p, Vector((H * 0.020, H * 0.013, H * 0.016)), u_seg=12, v_seg=8)

        for suf, bm_x, mat_x in (
            (f"Gauntlet_{side_tag}", bm_a, armor_mat),
            (f"GauntletGold_{side_tag}", bm_g, gold_mat),
            (f"GauntletGlow_{side_tag}", bm_gl, glow_mat),
        ):
            o = kit.create_mesh_in_armature(f"{prefix}_{suf}", bm_x, arm, mat_x, smooth=True)
            kit.assign_single_bone_weight(o, fore_bn)
            created.append(o)

    return created


# =============================================================================
# Cycles Viral Anime Bust Portrait Renderer (Supports 0.01 & 1.0 Scaled GLBs!)
# =============================================================================

def render_admiral_viral_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    bust_mul: float = 0.54,
    work_dir: str | None = None,
) -> None:
    """Render charismatic 512x640 Cycles anime bust portrait from re-imported GLB (immune to cm-scale & long sword bbox)."""
    wdir = work_dir or os.path.join(WORK_DIR, "portraits_tmp")
    os.makedirs(wdir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    # Normalize 0.01 cm-scaled GLB in memory so camera/light distances operate in true meter space!
    normalize_cm_root_scale()
    kit.setup_cycles_inverted_hull_outlines()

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
    all_meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    body_pts: list[Vector] = []
    face_pts: list[Vector] = []
    for o in all_meshes:
        ident = f"{o.name} {o.data.name}".lower()
        is_long_weapon = any(w in ident for w in ("weapon", "weopen", "sheath", "blade"))
        is_face = ("face" in ident) or ("headglow" in ident) or ("animehair" in ident)
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        vws = [mw @ v.co for v in me.vertices]
        ev.to_mesh_clear()
        if not is_long_weapon:
            body_pts.extend(vws)
        if is_face:
            face_pts.extend(vws)

    if not body_pts:
        body_pts = face_pts

    mn = Vector((min(p.x for p in body_pts), min(p.y for p in body_pts), min(p.z for p in body_pts)))
    mx = Vector((max(p.x for p in body_pts), max(p.y for p in body_pts), max(p.z for p in body_pts)))
    W_char = max(0.3, mx.x - mn.x)
    H_char = max(0.5, mx.z - mn.z)
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    upper_pts = [p for p in body_pts if p.z >= mn.z + H_char * 0.58]
    ux = sum(p.x for p in upper_pts) / len(upper_pts) if upper_pts else cx
    uy = sum(p.y for p in upper_pts) / len(upper_pts) if upper_pts else cy
    if face_pts:
        fx = sum(p.x for p in face_pts) / len(face_pts)
        fy = sum(p.y for p in face_pts) / len(face_pts)
        tx = 0.62 * fx + 0.38 * ux
        ty = 0.55 * fy + 0.45 * uy
    else:
        tx = 0.65 * ux + 0.35 * cx
        ty = 0.65 * uy + 0.35 * cy

    tgt = Vector((tx, ty, mx.z - H_char * (bust_mul * 0.43)))
    bust_span = max(H_char * bust_mul, min(W_char * 0.60, H_char * (bust_mul + 0.14)))
    dist = bust_span * 1.54
    loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_char * 0.015))
    lens = 56.0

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
    sc.view_settings.exposure = -0.18

    world = bpy.data.worlds.new("AdmiralStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.35
    sc.world = world

    ar, ag, ab = kit.hex_srgb(accent_hex)
    sr, sg, sb = kit.hex_srgb(secondary_hex)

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
    add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, H_char * 0.45)), 198.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, H_char * 0.12)),  95.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, H_char * 0.42)), 215.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, H_char * 0.32)), 168.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    slug_base = os.path.splitext(os.path.basename(portrait_path))[0]
    rgba_png = os.path.join(wdir, f"{slug_base}_fg.png")
    sc.render.filepath = rgba_png
    bpy.ops.render.render(write_still=True)

    ar255 = kit.hex_rgb255(accent_hex)
    sr255 = kit.hex_rgb255(secondary_hex)
    seed_val = sum(ord(c) for c in os.path.basename(portrait_path))

    kit.run_pil(f"""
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
for _ in range(42):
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
    y_min, y_max = int(ys.min()), int(ys.max())
    x_min, x_max = int(xs.min()), int(xs.max())
    # If bottom of silhouette ended above PH (e.g. wide-shouldered Buddha), scale up cleanly to anchor bottom!
    if y_max < PH - 4:
        desired_top = int(PH * 0.055)
        cur_h = max(32, y_max - y_min)
        sc_f = max(1.02, (PH - desired_top + 6) / float(cur_h))
        nw, nh = int(round(PW * sc_f)), int(round(PH * sc_f))
        fg_big = fg.resize((nw, nh), Image.LANCZOS)
        px_off = int(round(PW * 0.50 - 0.5 * (x_min + x_max) * sc_f))
        py_off = int(round(desired_top - y_min * sc_f))
        canvas = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        canvas.paste(fg_big, (px_off, py_off))
        fg = canvas
    elif y_min > int(PH * 0.16) or y_min < int(PH * 0.01):
        shift_y = int(PH * 0.055) - y_min
        if y_max + shift_y >= PH - 2:
            shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
            shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
            shifted.paste(fg, (max(-PW//4, min(PW//4, shift_x)), shift_y))
            fg = shifted

alpha_ch = fg.split()[3]
rim = Image.new("RGBA", (PW, PH), (min(255, int(ar*0.7 + sr*0.3 + 40)), min(255, int(ag*0.7 + sg*0.3 + 40)), min(255, int(ab*0.7 + sb*0.3 + 40)), 0))
rim.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(14)).point(lambda p: int(p * 0.48)))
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
# Complete 13-Deliverable Manifest & Per-Character Sculpting Specifications
# =============================================================================

SENGOKU_KANJI_PATCHES = [
    # Erase giant '正義' kanji on upper-left coat back using adjacent clean coat fabric
    {"dst": [0.20, 0.05, 0.44, 0.36], "src": [0.15, 0.24, 0.19, 0.34], "blur": 12},
    # Erase 'MARINE' + seagull banner directly below coat kanji
    {"dst": [0.19, 0.36, 0.45, 0.49], "src": [0.15, 0.24, 0.19, 0.34], "blur": 12},
]

SMOKER_KANJI_PATCHES = [
    # Outer coat back '正義' kanji
    {"dst": [0.66, 0.22, 0.82, 0.44], "src": [0.60, 0.14, 0.65, 0.22], "blur": 12},
    # Inner vest back '正義' kanji
    {"dst": [0.48, 0.56, 0.63, 0.79], "src": [0.43, 0.58, 0.47, 0.72], "blur": 10},
]

FUJITORA_SCAR_PATCHES = [
    # Soften One Piece X-shaped forehead scar above the Star-Rune Blindfold Visor
    {"dst": [0.17, 0.52, 0.33, 0.63], "src": [0.21, 0.52, 0.29, 0.555], "blur": 14},
]

ADMIRAL_SPECS: list[dict[str, Any]] = [
    # 1. VANE — Bạch Vụ Chấp Pháp (Smoker Base + Logia Awakened)
    {
        "slug": "smoker_white",
        "label": "Vane (Smoker White)",
        "src_file": "smoker_white.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/smoker_white.glb",
        "out_portrait": "public/assets/portraits_orig/smoker_white.jpg",
        "accent": "#38bdf8",
        "secondary": "#cbd5e1",
        "coat_hex": "#1e293b",       # Obsidian-Slate Spectral Enforcer Coat
        "suit_hex": "#334155",       # Tactical Frost-Slate Vest & Combat Trousers
        "trim_hex": "#e2e8f0",       # Frost-Silver Trim & Fur
        "special_hex": "#38bdf8",    # Spectral Cyan Baton & Accents
        "hair_root_hex": "#94a3b8",
        "hair_tip_hex": "#67e8f9",
        "hair_style": "wolf_spiky",
        "headgear_kind": "cyber_visor",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#cbd5e1",   # Brushed Frost-Platinum Trim
        "glow_mat_hex": "#38bdf8",
        "dark_mat_hex": "#0f172a",
        "collar_hex": "#1e293b",
        "strip_smoker_cigars": True,
        "uv_patches": SMOKER_KANJI_PATCHES,
    },
    {
        "slug": "smoker_logia",
        "label": "Vane Awakened (Smoker Logia)",
        "src_file": "smoker_logia.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/smoker_logia.glb",
        "out_portrait": "public/assets/portraits_orig/forms/smoker_logia.jpg",
        "accent": "#67e8f9",
        "secondary": "#e2e8f0",
        "coat_hex": "#e2e8f0",       # Luminous Pearl-Silver Awakened Coat
        "suit_hex": "#1e3a5f",       # Spectral Deep-Cyan Enforcer Suit
        "trim_hex": "#67e8f9",       # Glowing Cyan Mist Trim
        "special_hex": "#67e8f9",    # Luminous Cyan Spectral Mist Hands
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#a5f3fc",
        "hair_style": "wolf_spiky",
        "headgear_kind": "cyber_visor",
        "halo_kind": "solar_ribbon",
        "gold_mat_hex": "#e2e8f0",
        "glow_mat_hex": "#67e8f9",
        "dark_mat_hex": "#0f172a",
        "collar_hex": "#e2e8f0",
        "strip_smoker_cigars": True,
        "boost_logia_emission": True,
        "uv_patches": SMOKER_KANJI_PATCHES,
    },

    # 2. SOLARIUS — Quang Tốc Đô Đốc (Kizaru)
    {
        "slug": "kizaru_light",
        "label": "Solarius (Kizaru Light)",
        "src_file": "kizaru_light.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/kizaru_light.glb",
        "out_portrait": "public/assets/portraits_orig/kizaru_light.jpg",
        "accent": "#facc15",
        "secondary": "#fef08a",
        "coat_hex": "#f8fafc",       # Radiant Ivory-White Prismatic Arbiter Coat
        "suit_hex": "#172554",       # Royal-Navy Tailored Arbiter Suit (replaces yellow stripes!)
        "trim_hex": "#eab308",       # Molten-Gold Epaulettes & Piping
        "special_hex": "#facc15",
        "hair_root_hex": "#ca8a04",
        "hair_tip_hex": "#fef08a",
        "hair_style": "regal_swept",
        "headgear_kind": "cyber_visor",
        "halo_kind": "thunder_ring",
        "gold_mat_hex": "#f59e0b",
        "glow_mat_hex": "#fef08a",
        "dark_mat_hex": "#172554",
        "collar_hex": "#f8fafc",
        "delete_keywords": ["glass_pl_kizaru", "glass_lens_pl_kizaru"],
        "yellow_garment_to_suit": True,
        "extra_hair_uv_boxes": [[0.502, 0.302, 0.655, 0.498], [0.068, 0.500, 0.256, 0.615]],
        "desaturate_stripes_boxes": [[0.630, 0.500, 0.996, 0.930]],
        "uv_patches": [
            {"dst": [0.21, 0.12, 0.42, 0.38], "src": [0.13, 0.12, 0.20, 0.30], "blur": 12},
        ],
    },

    # 3. VULCAN — Dung Nham Thống Soái (Akainu)
    {
        "slug": "akainu_magma",
        "label": "Vulcan (Akainu Magma)",
        "src_file": "akainu_magma.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/akainu_magma.glb",
        "out_portrait": "public/assets/portraits_orig/akainu_magma.jpg",
        "accent": "#ef4444",
        "secondary": "#f97316",
        "coat_hex": "#1c1917",       # Obsidian-Basalt Grand Marshal War-Coat
        "suit_hex": "#991b1b",       # Molten-Crimson War-Armor Suit
        "trim_hex": "#f59e0b",       # Volcanic Gold Epaulettes & Cuffs
        "special_hex": "#f97316",    # Blazing Magma Arm & Fist
        "hair_root_hex": "#18181b",
        "hair_tip_hex": "#ef4444",
        "hair_style": "volcanic_mane",
        "headgear_kind": "volcanic_crown_horns",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#d97706",
        "glow_mat_hex": "#f97316",
        "dark_mat_hex": "#18181b",
        "collar_hex": "#1c1917",
        "strip_akainu_cap": True,
        "extra_coat_uv_boxes": [[0.502, 0.004, 0.998, 0.500]],
        "uv_patches": [
            # Erase outer coat back '正義' kanji
            {"dst": [0.72, 0.14, 0.93, 0.40], "src": [0.64, 0.14, 0.71, 0.32], "blur": 12},
            # Erase 'MARINE' cap badge & seagull
            {"dst": [0.58, 0.83, 0.88, 0.99], "hex": "#1c1917", "blur": 10},
            # Erase pink sakura chest tattoo with sampled clean upper-chest skin
            {"dst": [0.01, 0.20, 0.24, 0.49], "src": [0.06, 0.06, 0.18, 0.14], "blur": 14},
            # Erase lapel rose boutonniere into clean crimson suit
            {"dst": [0.14, 0.35, 0.25, 0.50], "hex": "#991b1b", "blur": 8},
        ],
    },

    # 4. GLACIUS — Vĩnh Băng Đô Đốc (Aokiji)
    {
        "slug": "aokiji_frost",
        "label": "Glacius (Aokiji Frost)",
        "src_file": "aokiji_frost.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/aokiji_frost.glb",
        "out_portrait": "public/assets/portraits_orig/aokiji_frost.jpg",
        "accent": "#38bdf8",
        "secondary": "#e0f2fe",
        "coat_hex": "#e0f2fe",       # Frost-Silver & Glacial White-Blue Arbiter Coat
        "suit_hex": "#0f172a",       # Arctic Midnight-Sapphire Suit
        "trim_hex": "#38bdf8",       # Crystalline Ice-Cyan Trim
        "special_hex": "#7dd3fc",    # Frost Arms
        "hair_root_hex": "#94a3b8",
        "hair_tip_hex": "#e0f2fe",
        "hair_style": "regal_swept",
        "headgear_kind": "aero_goggles",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#bae6fd",
        "glow_mat_hex": "#38bdf8",
        "dark_mat_hex": "#0f172a",
        "collar_hex": "#0f172a",
        "strip_aokiji_mask": True,
        "extra_coat_uv_boxes": [[0.502, 0.002, 0.998, 0.500]],
        "extra_hair_uv_boxes": [[0.015, 0.005, 0.240, 0.325], [0.830, 0.745, 0.955, 0.870]],
        "uv_patches": [
            {"dst": [0.70, 0.14, 0.89, 0.38], "src": [0.61, 0.14, 0.69, 0.30], "blur": 12},
        ],
    },

    # 5. SEIJURO — Tinh Trọng Kiếm Thánh (Fujitora x3)
    {
        "slug": "fujitora_gravity",
        "label": "Seijuro (Fujitora Gravity)",
        "src_file": "fujitora_gravity.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/fujitora_gravity.glb",
        "out_portrait": "public/assets/portraits_orig/fujitora_gravity.jpg",
        "accent": "#a855f7",
        "secondary": "#6366f1",
        "coat_hex": "#1e1b4b",       # Cosmic Indigo-Obsidian Haori Coat
        "suit_hex": "#581c87",       # Gravity Kensai Royal Violet Kimono
        "trim_hex": "#fbbf24",       # Astral Gold Trim
        "special_hex": "#c084fc",
        "hair_root_hex": "#4c1d95",
        "hair_tip_hex": "#ddd6fe",
        "hair_style": "samurai_spiky",
        "headgear_kind": "star_blindfold_visor",
        "halo_kind": "thunder_ring",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#c084fc",
        "dark_mat_hex": "#1e1b4b",
        "collar_hex": "#1e1b4b",
        "uv_patches": FUJITORA_SCAR_PATCHES,
    },
    {
        "slug": "fujitora_dressrosa_yukata",
        "label": "Seijuro Solaria Yukata",
        "src_file": "fujitora_dressrosa_yukata.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/fujitora_dressrosa_yukata.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/fujitora_dressrosa_yukata.jpg",
        "accent": "#d946ef",
        "secondary": "#fbbf24",
        "coat_hex": "#701a75",       # Solaria Royal Plum-Gold Kensai Yukata
        "suit_hex": "#4a044e",       # Deep Imperial Plum Robe
        "trim_hex": "#fbbf24",       # Molten-Gold Obi & Sash
        "special_hex": "#e879f9",
        "hair_root_hex": "#581c87",
        "hair_tip_hex": "#f5d0fe",
        "hair_style": "samurai_spiky",
        "headgear_kind": "star_blindfold_visor",
        "halo_kind": "solar_ribbon",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#e879f9",
        "dark_mat_hex": "#2e1065",
        "collar_hex": "#4a044e",
        "uv_patches": FUJITORA_SCAR_PATCHES,
    },
    {
        "slug": "fujitora_nebula_admiral",
        "label": "Seijuro Nebula Marshal",
        "src_file": "fujitora_nebula_admiral.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/fujitora_nebula_admiral.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/fujitora_nebula_admiral.jpg",
        "accent": "#8b5cf6",
        "secondary": "#fbbf24",
        "coat_hex": "#0f0a1e",       # Nebula Astral Marshal Obsidian-Violet Armor Coat
        "suit_hex": "#3b0764",       # Deep Nebula Violet Battle Kimono
        "trim_hex": "#fbbf24",       # Sovereign Gold Epaulets & Borders
        "special_hex": "#a78bfa",
        "hair_root_hex": "#312e81",
        "hair_tip_hex": "#c4b5fd",
        "hair_style": "samurai_spiky",
        "headgear_kind": "star_blindfold_visor",
        "halo_kind": "thunder_ring",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#a78bfa",
        "dark_mat_hex": "#0f0a1e",
        "collar_hex": "#0f0a1e",
        "delete_keywords": ["goldepaulet"],
        "uv_patches": FUJITORA_SCAR_PATCHES,
    },

    # 6. AURON — Hoàng Kim Thánh Tượng (Sengoku x4)
    {
        "slug": "sengoku_base",
        "label": "Auron (Sengoku Base)",
        "src_file": "sengoku_base.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/sengoku_base.glb",
        "out_portrait": "public/assets/portraits_orig/sengoku_base.jpg",
        "accent": "#fbbf24",
        "secondary": "#38bdf8",
        "coat_hex": "#f8fafc",       # Imperial White-Gold Grand Astral Marshal Coat
        "suit_hex": "#1e3a8a",       # Royal-Azure Marshal Uniform
        "trim_hex": "#fbbf24",       # Radiant Imperial Gold
        "special_hex": "#38bdf8",
        "hair_root_hex": "#eab308",
        "hair_tip_hex": "#fef9c3",
        "hair_style": "lion_mane",
        "headgear_kind": "seraph_star_diadem",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#38bdf8",
        "dark_mat_hex": "#172554",
        "collar_hex": "#f8fafc",
        "delete_keywords": ["hat_pl_sengoku", "glass_pl_sengoku", "glass_lens_pl_sengoku"],
        "extra_hair_uv_boxes": [[0.52, 0.52, 0.99, 0.89]],  # Recolor braided beard to Platinum-Gold!
        "uv_patches": SENGOKU_KANJI_PATCHES,
    },
    {
        "slug": "sengoku_buddha",
        "label": "Auron Seraph Titan (Buddha)",
        "src_file": "sengoku_buddha.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/sengoku_buddha.glb",
        "out_portrait": "public/assets/portraits_orig/forms/sengoku_buddha.jpg",
        "accent": "#facc15",
        "secondary": "#f59e0b",
        "coat_hex": "#fef08a",       # Celestial Platinum-Gold Seraph Mantle
        "suit_hex": "#0284c7",       # Blazing Cyan-Azure Astral Sash
        "trim_hex": "#f59e0b",       # Molten Solar-Gold Armor Trim
        "special_hex": "#38bdf8",
        "preserve_skin": False,
        "skin_tint_hex": "#facc15",  # Colossal Radiant Celestial Gold Seraph Body!
        "body_metallic": 0.36,
        "body_roughness": 0.44,
        "hair_root_hex": "#f59e0b",
        "hair_tip_hex": "#fef9c3",
        "hair_style": "seraph_flames",
        "headgear_kind": "seraph_star_diadem",
        "halo_kind": "solar_ribbon",
        "head_scale_mul": 1.65,
        "portrait_bust_mul": 0.48,
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#67e8f9",
        "dark_mat_hex": "#92400e",
        "collar_hex": "#f59e0b",
        "delete_keywords": ["glass_pl_sengoku", "glass_lens_pl_sengoku"],
        "uv_patches": [
            {"dst": [0.06, 0.15, 0.25, 0.37], "src": [0.12, 0.06, 0.22, 0.13], "blur": 12},
        ],
    },
    {
        "slug": "sengoku_golden_nirvana",
        "label": "Auron Zenith Marshal",
        "src_file": "sengoku_golden_nirvana.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/sengoku_golden_nirvana.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/sengoku_golden_nirvana.jpg",
        "accent": "#f59e0b",
        "secondary": "#ef4444",
        "coat_hex": "#fef3c7",       # Radiant Solar-Ivory & Gold Zenith Coat
        "suit_hex": "#991b1b",       # Imperial Crimson Zenith Marshal Armor
        "trim_hex": "#f59e0b",       # Blazing Solar-Gold Trim
        "special_hex": "#fde047",
        "hair_root_hex": "#d97706",
        "hair_tip_hex": "#fef08a",
        "hair_style": "lion_mane",
        "headgear_kind": "seraph_star_diadem",
        "halo_kind": "solar_ribbon",
        "gold_mat_hex": "#f59e0b",
        "glow_mat_hex": "#fef08a",
        "dark_mat_hex": "#7f1d1d",
        "collar_hex": "#991b1b",
        "delete_keywords": ["hat_pl_sengoku", "glass_pl_sengoku", "glass_lens_pl_sengoku", "dharmahaloring"],
        "yellow_garment_to_suit": True,
        "extra_hair_uv_boxes": [[0.52, 0.52, 0.99, 0.89]],
        "uv_patches": SENGOKU_KANJI_PATCHES,
    },
    {
        "slug": "sengoku_prime_admiral",
        "label": "Auron Prime Grand Marshal",
        "src_file": "sengoku_prime_admiral.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/sengoku_prime_admiral.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/sengoku_prime_admiral.jpg",
        "accent": "#fbbf24",
        "secondary": "#2563eb",
        "coat_hex": "#0f172a",       # Prime Obsidian-Gold Grand Marshal Coat
        "suit_hex": "#1d4ed8",       # Royal Cobalt Combat Suit
        "trim_hex": "#fbbf24",       # Sovereign Molten-Gold Epaulettes & Medals
        "special_hex": "#60a5fa",
        "hair_root_hex": "#1e293b",
        "hair_tip_hex": "#fbbf24",
        "hair_style": "lion_mane",
        "headgear_kind": "seraph_star_diadem",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#60a5fa",
        "dark_mat_hex": "#0f172a",
        "collar_hex": "#0f172a",
        "delete_keywords": ["hat_pl_sengoku", "glass_pl_sengoku", "glass_lens_pl_sengoku", "eddwarafro"],
        "extra_hair_uv_boxes": [[0.52, 0.52, 0.99, 0.89]],
        "uv_patches": SENGOKU_KANJI_PATCHES,
    },

    # 7. TITANUS — Ngân Hà Thiết Quyền (Garp)
    {
        "slug": "garp_fist",
        "label": "Titanus (Garp Galaxy Fist)",
        "src_file": "garp_fist.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/garp_fist.glb",
        "out_portrait": "public/assets/portraits_orig/garp_fist.jpg",
        "accent": "#f43f5e",
        "secondary": "#fbbf24",
        "coat_hex": "#0f172a",       # Cosmic Navy-Obsidian Paragon Battle-Coat
        "suit_hex": "#9f1239",       # Galaxy-Crimson & Obsidian Paragon Suit
        "trim_hex": "#fbbf24",       # Sovereign Gold Epaulettes
        "special_hex": "#fb7185",
        "hair_root_hex": "#cbd5e1",
        "hair_tip_hex": "#f8fafc",
        "hair_style": "lion_mane",
        "headgear_kind": "seraph_star_diadem",
        "halo_kind": "star_crest",
        "gold_mat_hex": "#fbbf24",
        "glow_mat_hex": "#fb7185",
        "dark_mat_hex": "#1e1b4b",
        "collar_hex": "#0f172a",
        "add_galaxy_gauntlets": True,
        "portrait_bust_mul": 0.62,
        "uv_patches": [
            # Erase outer coat back '正義' kanji
            {"dst": [0.75, 0.22, 0.95, 0.45], "src": [0.62, 0.18, 0.73, 0.36], "blur": 12},
            # Softly clean left-eye stitch scar
            {"dst": [0.32, 0.62, 0.38, 0.72], "src": [0.14, 0.72, 0.20, 0.78], "blur": 10},
        ],
    },
]


# =============================================================================
# Per-Character Build Pipeline
# =============================================================================

def build_single_admiral(spec: dict[str, Any]) -> tuple[str, str, int]:
    slug = spec["slug"]
    prefix = f"Orig_{slug}"
    src_glb = kit.resolve_source_glb(spec["src_file"], is_outfit=spec["is_outfit"])
    out_glb = os.path.join(ROOT_DIR, spec["out_glb"])
    out_portrait = os.path.join(ROOT_DIR, spec["out_portrait"])
    model_dir = os.path.join(WORK_DIR, slug)
    os.makedirs(model_dir, exist_ok=True)

    print("=" * 88)
    print(f"[Subagent F] Building {spec['label']} ({slug})")
    print(f"  Source  : {src_glb}")
    print(f"  Out GLB : {out_glb}")
    print(f"  Portrait: {out_portrait}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or "outline" in o.name.lower()):
            bpy.data.objects.remove(o, do_unlink=True)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    # Temporarily scale 0.01 cm-scaled scenes up to ~2-3m so sculpting & outline normals run at full precision
    saved_scales = normalize_cm_root_scale()

    # 1. Remove separate copyrighted meshes (Marine seagull caps, glasses, black sphere afro, dharma ring)
    if spec.get("delete_keywords"):
        removed = delete_meshes_by_keywords(spec["delete_keywords"])
        print(f"  Removed separate props: {removed}")

    # 2. Surgical BMesh submesh removal (Smoker's twin cigars, Akainu's Marine cap & brim, Aokiji's sleep mask)
    if spec.get("strip_smoker_cigars"):
        for o in [m for m in bpy.data.objects if m.type == "MESH" and "face" in m.data.name.lower()]:
            n_del = delete_bmesh_islands_where(
                o,
                lambda nf, mn, mx, uvb: (
                    uvb is not None
                    and uvb[0] >= 0.014 and uvb[2] <= 0.075
                    and uvb[1] >= 0.700 and uvb[3] <= 0.820
                    and mx.x < 0.002
                ),
            )
            print(f"  Stripped {n_del} twin-cigar BMesh islands from {o.name}")

    if spec.get("strip_akainu_cap"):
        for o in [m for m in bpy.data.objects if m.type == "MESH" and "body_pl_akainu" in m.data.name.lower()]:
            n_del = delete_bmesh_islands_where(o, lambda nf, mn, mx, uvb: mn.z >= 2.825)
            print(f"  Stripped {n_del} Marine peaked-cap & brim BMesh islands from {o.name}")

    if spec.get("strip_aokiji_mask"):
        for o in [m for m in bpy.data.objects if m.type == "MESH" and "body_pl_aokiji" in m.data.name.lower()]:
            n_del = delete_bmesh_islands_where(
                o,
                lambda nf, mn, mx, uvb: (
                    mn.z >= 2.50 and uvb is not None and uvb[2] <= 0.34 and uvb[1] >= 0.87
                ),
            )
            print(f"  Stripped {n_del} forehead sleep-mask BMesh island from {o.name}")

    # 3. Discover rig landmarks & true face-mesh skull dimensions
    lm = kit.discover_rig_landmarks(arm)
    hi = measure_true_head_info(arm, lm)
    h_mul = float(spec.get("head_scale_mul", 1.0))
    if abs(h_mul - 1.0) > 1e-3:
        hi["hw"] *= h_mul
        hi["hd"] *= h_mul
        hi["hh"] *= (1.0 + 0.55 * (h_mul - 1.0))
        hi["top_z"] = hi["chin_z"] + hi["hh"]
        hi["crown_z"] = hi["chin_z"] + hi["hh"] * 0.76
    print(
        f"  Landmarks: H={lm['height']:.3f}m | head_bone={lm['head_bone']} | "
        f"true_head cx={hi['cx']:+.3f} hw={hi['hw']:.3f} hd={hi['hd']:.3f} hh={hi['hh']:.3f}"
    )

    # 4. Classify existing meshes for per-UV-island 2048px -> 1024px Studio Texture Atelier
    all_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    coat_objs, suit_objs, hair_objs, special_objs = [], [], [], []
    for o in all_meshes:
        ident = f"{o.name} {o.data.name}".lower()
        if "coat" in ident:
            coat_objs.append(o)
        elif "hair" in ident:
            hair_objs.append(o)
        elif any(k in ident for k in ("magma", "smokehand", "l_arm_close_pl_aokiji", "r_arm_close_pl_aokiji", "weapon", "blade")):
            special_objs.append(o)
        elif "face" not in ident:
            suit_objs.append(o)

    paint_admiral_textures(slug, spec, coat_objs, suit_objs, hair_objs, special_objs)

    # Restyle any solid procedural materials left on outfits (e.g. Nebula Epaulets or Prime Gloves)
    for o in all_meshes:
        for ms in o.material_slots:
            mt = ms.material
            if mt and mt.use_nodes:
                has_tex = any(n.type == "TEX_IMAGE" for n in mt.node_tree.nodes)
                if not has_tex:
                    bsdf = next((n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                    if bsdf:
                        mlow = mt.name.lower()
                        if "epaulet" in mlow or "gold" in mlow or "medal" in mlow:
                            bsdf.inputs["Base Color"].default_value = kit.hex_lin(spec["gold_mat_hex"])
                            bsdf.inputs["Metallic"].default_value = 0.45
                            bsdf.inputs["Roughness"].default_value = 0.35
                        else:
                            bsdf.inputs["Base Color"].default_value = kit.hex_lin(spec["dark_mat_hex"])
                            bsdf.inputs["Roughness"].default_value = 0.68
                        mt.name = f"{prefix}_SolidRestyled"

    if spec.get("boost_logia_emission"):
        for o in special_objs:
            for ms in o.material_slots:
                mt = ms.material
                if mt and mt.use_nodes:
                    bsdf = next((n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                    if bsdf and "Emission Color" in bsdf.inputs:
                        bsdf.inputs["Emission Color"].default_value = kit.hex_lin(spec["glow_mat_hex"])
                        bsdf.inputs["Emission Strength"].default_value = 0.48

    # 5. Build Original-IP 3D Sculpted Anime Hair, Headgear, High Sovereign Collar, Back Crest & Gauntlets
    hair_png = os.path.join(model_dir, f"orig_{slug}_hair.png")
    kit.paint_hair_gradient_texture(hair_png, spec["hair_root_hex"], spec["hair_tip_hex"], spec["accent"])
    hair_mat = kit.make_tex_mat(f"{prefix}_HairMat", hair_png, f"orig_{slug}_hair_img", roughness=0.72, specular=0.16)

    gold_mat = kit.make_solid_mat(f"{prefix}_GoldMat", spec["gold_mat_hex"], roughness=0.34, metallic=0.55, specular=0.35)
    glow_mat = kit.make_solid_mat(
        f"{prefix}_GlowMat",
        spec["glow_mat_hex"],
        roughness=0.22,
        metallic=0.05,
        emission_hex=spec["glow_mat_hex"],
        emission_strength=1.55,
    )
    dark_mat = kit.make_solid_mat(f"{prefix}_DarkMat", spec["dark_mat_hex"], roughness=0.62, metallic=0.15)
    collar_mat = kit.make_solid_mat(f"{prefix}_CollarMat", spec["collar_hex"], roughness=0.74, metallic=0.06, double_sided=True)

    hair_obj = sculpt_admiral_hair(arm, lm, hi, hair_mat, spec["hair_style"], prefix)
    headgear_objs = sculpt_admiral_headgear(arm, lm, hi, gold_mat, glow_mat, dark_mat, spec["headgear_kind"], prefix)
    collar_halo_objs = sculpt_admiral_collar_and_halo(arm, lm, hi, collar_mat, gold_mat, glow_mat, spec["halo_kind"], prefix)

    gauntlet_objs: list[bpy.types.Object] = []
    if spec.get("add_galaxy_gauntlets"):
        gauntlet_mat = kit.make_solid_mat(f"{prefix}_GauntletCrimson", "#9f1239", roughness=0.44, metallic=0.32, specular=0.26)
        gauntlet_objs = sculpt_galaxy_forearm_gauntlets(arm, lm, gauntlet_mat, gold_mat, glow_mat, prefix=prefix)

    # 6. Attach crisp `#141020` inverted-hull manga ink outlines across character, hair, collar & gauntlets
    outline_mat = kit.make_solid_mat(f"{prefix}_OutlineMat", "#141020", roughness=1.0, metallic=0.0, specular=0.0, backface_culling=True)
    H = lm["height"]
    thick_body = H * 0.0017
    thick_face = H * 0.0010

    outline_targets: list[tuple[bpy.types.Object, float]] = []
    for o in all_meshes:
        ident = f"{o.name} {o.data.name}".lower()
        if "face" in ident:
            outline_targets.append((o, thick_face))
        else:
            outline_targets.append((o, thick_body))
    outline_targets.append((hair_obj, thick_body * 0.90))
    for o in collar_halo_objs + gauntlet_objs + headgear_objs:
        if "glow" not in o.name.lower():
            outline_targets.append((o, thick_body * 0.80))

    n_outlines = 0
    for tgt_o, th in outline_targets:
        if kit.add_inverted_hull_outline(tgt_o, th, outline_mat, arm) is not None:
            n_outlines += 1

    # 7. Restore original root scale (if 0.01 cm-scaled) and export Draco+WebP rigged GLB
    restore_root_scale(saved_scales)
    glb_bytes = kit.export_rigged_glb(arm, out_glb)
    print(f"  Exported GLB ({glb_bytes / 1024:.1f} KB, {n_outlines} outline shells) -> {out_glb}")

    # 8. Re-import exported GLB & render 512x640 viral Cycles portrait (`samples=18`)
    render_admiral_viral_portrait(
        glb_path=out_glb,
        portrait_path=out_portrait,
        accent_hex=spec["accent"],
        secondary_hex=spec["secondary"],
        samples=18,
        bust_mul=float(spec.get("portrait_bust_mul", 0.54)),
        work_dir=model_dir,
    )
    print(f"  Rendered Cycles Portrait -> {out_portrait}")
    return (spec["label"], out_portrait, glb_bytes)


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only_slugs: set[str] | None = None
    if "--only" in argv:
        idx = argv.index("--only")
        if idx + 1 < len(argv):
            only_slugs = {s.strip() for s in argv[idx + 1].split(",") if s.strip()}

    built_summary = []
    for spec in ADMIRAL_SPECS:
        if only_slugs is not None and spec["slug"] not in only_slugs:
            continue
        built_summary.append(build_single_admiral(spec))

    # Compose all 13 portraits into the mandatory visual QA contact sheet
    qa_items = [(sp["label"], os.path.join(ROOT_DIR, sp["out_portrait"])) for sp in ADMIRAL_SPECS]
    kit.compose_portrait_qa_grid(qa_items, QA_GRID_PNG, cols=5)

    # Also compose restyled coat texture verification sheet to confirm 100% kanji removal
    tex_items = []
    for sp in ADMIRAL_SPECS:
        tp = os.path.join(WORK_DIR, sp["slug"], "dst_0.png")
        if os.path.exists(tp):
            tex_items.append((sp["slug"], tp))
    if tex_items:
        kit.compose_portrait_qa_grid(tex_items, os.path.join(WORK_DIR, "qa_restyled_textures.png"), cols=5)

    print("=" * 88)
    print(f"[Subagent F] Completed {len(built_summary)} Admiral/Marshal builds! QA Grid -> {QA_GRID_PNG}")
    for lbl, pp, sz in built_summary:
        print(f"  - {lbl:30s} | GLB={sz/1024:7.1f} KB | Portrait={pp}")


if __name__ == "__main__":
    main()
