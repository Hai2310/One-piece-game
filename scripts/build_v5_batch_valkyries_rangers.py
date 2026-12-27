#!/usr/bin/env python3
"""Studio v5 Batch D — Valkyries, Sorceresses, Empresses & Rangers (20 GLBs + 20 Viral Cycles Portraits).

Builds Original-IP 3D rigged anime hero forms, outfits, and 512x640 Cycles portraits (samples=18):
  1. Lyra — Nữ Thần Bão Tố (Nami: 6 GLBs + 6 Portraits)
     - Starlight-Violet / Amethyst-Silver flowing Valkyrie hair, tattoo stripped, warm anime skin preserved,
       Golden Star-Navigator Diadem (or Dragon-Wing Diadem on Elbaf), Floating Cyan-Gold Storm Halo, #141020 outlines.
  2. Selene — Huyền Hoa Ma Nữ (Robin: 7 GLBs + 7 Portraits)
     - Midnight-Plum / Silver-Lavender Night-Lotus Sorceress, Golden Crescent/Star Diadem (or Sculpted Horns
       on Demonio, Cyber-Visor Shades on Holiday Violet), High Sovereign Collar / Astral Lotus Back Halo, #141020 outlines.
  3. Seraphina — Nữ Đế Xà Tinh (Boa: 4 GLBs + 4 Portraits)
     - Imperial Star-Serpent Sovereign gowns, Golden Star-Crown Diadem, Celestial Solar Ribbon, #141020 outlines.
  4. Zephyr — Xạ Thần Thảo Mộc / Mặt Nạ Ưng Tinh (Usopp: 3 GLBs + 3 Portraits)
     - Full copyright strip (Sogeking mask & goggles deleted; floppy hats & canon goggles deleted; protruding
       long-nose vertices smoothly resculpted into a sharp handsome standard anime nose; Egghead SSG text erased),
       Golden-Emerald Falcon Cyber-Visor + Spiky Raven-Gold Hair (Sogeking) and Sylvan/Aether Spiky Ranger Hair +
       Aero-Goggles + High Ranger Collar (Fishman & Egghead), #141020 outlines.

100% isolated to `public/models/heroes_orig/`, `public/models/outfits_orig/`, and `public/assets/portraits_orig/`.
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
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

ROOT_DIR = kit.ROOT_DIR
WORK_DIR = "/tmp/v5_batch_valkyries_rangers"
HERO_OUT_DIR = os.path.join(ROOT_DIR, "public/models/heroes_orig")
OUTFIT_OUT_DIR = os.path.join(ROOT_DIR, "public/models/outfits_orig")
PORTRAIT_HERO_DIR = os.path.join(ROOT_DIR, "public/assets/portraits_orig")
PORTRAIT_OUTFIT_DIR = os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits")
QA_GRID_PATH = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_valkyries_rangers.png"


# =============================================================================
# Scale Normalization, UV Mask Rasterizer & Precise Skull Landmark Discovery
# =============================================================================

def normalize_cm_rig_scale_if_needed() -> bool:
    """Promote 0.01-scaled Sketchfab `.fbx` Empty wrappers to meter scale ONLY when total height < 0.25m."""
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Icosphere")]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    if not pts:
        return False
    raw_h = max(p.z for p in pts) - min(p.z for p in pts)
    if raw_h >= 0.25:
        return False

    changed = False
    for o in bpy.data.objects:
        if o.type == "EMPTY" and min(o.scale) < 0.05:
            fac = 1.0 / max(1e-6, o.scale.x)
            o.scale = (1.0, 1.0, 1.0)
            if o.parent and o.parent.type == "EMPTY":
                o.parent.location = o.parent.location * fac
            changed = True
    if changed:
        bpy.context.view_layer.update()
    return changed


def cleanup_helper_icospheres() -> None:
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere") and len(o.vertex_groups) == 0:
            bpy.data.objects.remove(o, do_unlink=True)


def poly_uv_mask(obj_preds: list[tuple[bpy.types.Object, object]], w: int, h: int, grow: int = 3) -> np.ndarray:
    """Fast C-accelerated PIL polygon rasterizer for selected mesh UV triangles (`v=0` bottom -> row `0`)."""
    tris_flat: list[list[tuple[float, float]]] = []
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
            pts = [(float(uv[i].uv.x % 1.0) * w, float(uv[i].uv.y % 1.0) * h) for i in tri.loops]
            # Skip wrap-around seam triangles spanning >50% of UV sheet
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if (max(xs) - min(xs)) > w * 0.55 or (max(ys) - min(ys)) > h * 0.55:
                continue
            tris_flat.append(pts)

    if not tris_flat:
        return np.zeros((h, w), dtype=bool)

    tmp_json = os.path.join(WORK_DIR, f"_uvmask_{os.getpid()}.json")
    tmp_npy = os.path.join(WORK_DIR, f"_uvmask_{os.getpid()}.npy")
    os.makedirs(WORK_DIR, exist_ok=True)
    with open(tmp_json, "w") as f:
        json.dump(tris_flat, f)
    k_size = max(1, grow * 2 + 1)
    if k_size % 2 == 0:
        k_size += 1
    kit.run_pil(f"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

with open({tmp_json!r}) as f:
    tris = json.load(f)
im = Image.new("L", ({w}, {h}), 0)
dr = ImageDraw.Draw(im)
for pts in tris:
    dr.polygon([tuple(p) for p in pts], fill=255, outline=255)
if {k_size} >= 3:
    im = im.filter(ImageFilter.MaxFilter({k_size}))
np.save({tmp_npy!r}, np.asarray(im, dtype=np.uint8) > 127)
""")
    arr = np.load(tmp_npy)
    for fp in (tmp_json, tmp_npy):
        if os.path.exists(fp):
            os.remove(fp)
    return arr


def discover_precise_landmarks(arm: bpy.types.Object) -> dict:
    """Discover rig landmarks and refine `head_min`/`head_max` strictly to the actual skull/face."""
    lm = kit.discover_rig_landmarks(arm)
    H = lm["height"]
    head_p = lm["head_pos"]

    # 1. Check if a dedicated Bandai face mesh (`face_normal_*`) exists: 200..750 verts in upper head band
    face_candidates = []
    for o in lm["meshes"]:
        nv = len(o.data.vertices)
        if 180 <= nv <= 820:
            pts = [o.matrix_world @ v.co for v in o.data.vertices]
            z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
            x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
            if z0 >= lm["bbox_min"].z + H * 0.72 and (z1 - z0) <= H * 0.22 and (x1 - x0) <= H * 0.20:
                face_candidates.append((o, pts))

    if face_candidates:
        # Pick frontmost face mesh (`Object_9`/`11`/`13`/`15` always sits further forward in -Y than ear headsets)
        _, fpts = min(
            face_candidates,
            key=lambda item: min(p.y for p in item[1]),
        )
        fx0, fx1 = min(p.x for p in fpts), max(p.x for p in fpts)
        fy0, fy1 = min(p.y for p in fpts), max(p.y for p in fpts)
        fz0, fz1 = min(p.z for p in fpts), max(p.z for p in fpts)
        fcx = 0.5 * (fx0 + fx1)
        fw = max(H * 0.065, fx1 - fx0)
        # Measure top of skull directly above face center (ignoring ear headsets)
        skull_top_pts = [
            o.matrix_world @ v.co
            for o in lm["meshes"]
            if not any(k in o.name.lower() for k in ("halo", "object_22", "headset"))
            for v in o.data.vertices
            if abs((o.matrix_world @ v.co).x - fcx) <= fw * 0.65
            and fy0 - fw * 0.15 <= (o.matrix_world @ v.co).y <= fy0 + fw * 1.35
            and (o.matrix_world @ v.co).z >= fz0
        ]
        top_z = max((p.z for p in skull_top_pts), default=fz1 + fw * 0.24)
        top_z = max(fz1 + fw * 0.20, min(top_z, fz1 + H * 0.048))
        half_w = fw * 0.48
        depth = fw * 1.06
        lm["head_min"] = Vector((fcx - half_w, fy0, fz0 - H * 0.008))
        lm["head_max"] = Vector((fcx + half_w, fy0 + depth, top_z))
        lm["cx"] = fcx
        return lm

    # 2. Single-mesh characters (Boa, Kunoichi Nami, Robin Pre-TS, Usopp Sogeking):
    #    Restrict strictly to top skull zone above shoulders & close to head bone in XY!
    body_meshes = [
        o for o in lm["meshes"]
        if not any(k in o.name.lower() for k in ("halo", "cape", "weapon", "slingshot", "kabuto"))
    ]
    all_pts = [o.matrix_world @ v.co for o in body_meshes for v in o.data.vertices]
    top_body_z = max(p.z for p in all_pts)
    z_cut = max(head_p.z + H * 0.015, top_body_z - H * 0.165)
    skull_pts = [
        p for p in all_pts
        if p.z >= z_cut
        and abs(p.x - head_p.x) <= H * 0.115
        and abs(p.y - head_p.y) <= H * 0.125
    ]
    if len(skull_pts) >= 20:
        sx0, sx1 = min(p.x for p in skull_pts), max(p.x for p in skull_pts)
        sy0, sy1 = min(p.y for p in skull_pts), max(p.y for p in skull_pts)
        sz0, sz1 = min(p.z for p in skull_pts), max(p.z for p in skull_pts)
        scx = 0.5 * (sx0 + sx1)
        shw = min(max(H * 0.054, (sx1 - sx0) * 0.50), H * 0.078)
        shd = min(max(H * 0.058, (sy1 - sy0) * 0.50), H * 0.085)
        scy = 0.5 * (sy0 + sy1)
        lm["head_min"] = Vector((scx - shw, scy - shd, sz0))
        lm["head_max"] = Vector((scx + shw, scy + shd, sz1))
        lm["cx"] = scx
    return lm


# =============================================================================
# Copyright Stripping & Long-Nose Resculpting Helpers
# =============================================================================

def resculpt_usopp_standard_anime_nose(
    face_obj: bpy.types.Object,
    cx_face: float,
    y_front_plane: float,
    z_min: float,
    z_max: float,
    x_half_width: float = 0.030,
    keep_ratio: float = 0.15,
) -> int:
    """Smoothly retract protruding long-nose vertices (`y < y_front_plane`) into a sharp standard anime nose."""
    mw = face_obj.matrix_world
    inv_mw = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(face_obj.data)
    moved = 0
    z_mid = 0.5 * (z_min + z_max)
    z_span = max(0.01, 0.5 * (z_max - z_min))
    for v in bm.verts:
        w = mw @ v.co
        if z_min <= w.z <= z_max and abs(w.x - cx_face) <= x_half_width and w.y < y_front_plane:
            protrude = y_front_plane - w.y
            # Subtle anime nose bridge taper: crisp peak near center, smooth blend at sides
            x_fall = max(0.0, 1.0 - (abs(w.x - cx_face) / max(1e-4, x_half_width)) ** 2)
            z_fall = max(0.25, 1.0 - 0.55 * abs((w.z - z_mid) / z_span))
            new_protrude = min(protrude * keep_ratio * (0.65 + 0.35 * x_fall) * z_fall, 0.016)
            w_new = Vector((w.x, y_front_plane - new_protrude, w.z))
            v.co = inv_mw @ w_new
            moved += 1
    bm.normal_update()
    bm.to_mesh(face_obj.data)
    bm.free()
    face_obj.data.update()
    kit.set_smooth(face_obj)
    return moved


def delete_objects_by_names(names_or_prefixes: list[str], prefix_match: bool = False) -> list[str]:
    removed = []
    for o in list(bpy.data.objects):
        hit = any(o.name.startswith(p) for p in names_or_prefixes) if prefix_match else (o.name in names_or_prefixes)
        if hit:
            removed.append(o.name)
            bpy.data.objects.remove(o, do_unlink=True)
    return removed


def delete_faces_by_material_names(obj: bpy.types.Object, mat_names: set[str]) -> int:
    if obj is None or obj.type != "MESH":
        return 0
    bad_slots = {i for i, m in enumerate(obj.data.materials) if m and m.name in mat_names}
    if not bad_slots:
        return 0
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    del_f = [f for f in bm.faces if f.material_index in bad_slots]
    n_del = len(del_f)
    if del_f:
        bmesh.ops.delete(bm, geom=del_f, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return n_del


# =============================================================================
# Bespoke 2K->1K Studio Texture & Solid Material Restyler
# =============================================================================

def recolor_solid_materials(color_map: dict[str, tuple[str, float, float]]) -> None:
    """Update non-textured Principled/Emission materials: `mat_substr -> (hex_col, roughness, metallic)`."""
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        has_tex = any(n.type == "TEX_IMAGE" and n.image for n in mat.node_tree.nodes)
        if has_tex:
            continue
        for key, (hex_col, rough, metal) in color_map.items():
            if key.lower() in mat.name.lower():
                lin = kit.hex_lin(hex_col)
                for n in mat.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        n.inputs["Base Color"].default_value = lin
                        n.inputs["Roughness"].default_value = rough
                        n.inputs["Metallic"].default_value = metal
                    elif n.type == "EMISSION":
                        n.inputs["Color"].default_value = lin
                break


def restyle_character_textures(
    work_dir: str,
    prefix: str,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    hair_mode: str = "none",
    auto_erase_boxes: list[tuple[float, float, float, float]] | None = None,
    hair_uv_mask_npy: str | None = None,
) -> int:
    """2K->1K Studio Anime Texture Restyler with surgical tattoo/text seamless healing & custom hair ramps!"""
    os.makedirs(work_dir, exist_ok=True)
    boxes_json = json.dumps(auto_erase_boxes or [])
    count = 0

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        if "orig_" in img.name.lower():
            continue
        src_p = os.path.join(work_dir, f"{prefix}_src_{idx}.png")
        dst_p = os.path.join(work_dir, f"{prefix}_dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        im_name_low = img.name.lower()
        kit.run_pil(f"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
im_name = {im_name_low!r}
hair_mode = {hair_mode!r}
mask_path = {hair_uv_mask_npy!r}

# 1. Seamless neighbor-sampled erase boxes (erases One Piece shoulder tattoos, Egghead SSG text, badges)
boxes = json.loads({boxes_json!r})
if boxes:
    arr_tmp = np.array(im, dtype=np.float32)
    for x0, y0, x1, y1 in boxes:
        ix0, iy0 = max(0, int(x0 * W)), max(0, int(y0 * W))
        ix1, iy1 = min(W, int(x1 * W)), min(W, int(y1 * W))
        # Sample border ring outside box for exact local skin/cloth luminance match
        pad = max(8, int(0.012 * W))
        ox0, oy0 = max(0, ix0 - pad), max(0, iy0 - pad)
        ox1, oy1 = min(W, ix1 + pad), min(W, iy1 + pad)
        ring_mask = np.ones((oy1 - oy0, ox1 - ox0), dtype=bool)
        ring_mask[(iy0 - oy0):(iy1 - oy0), (ix0 - ox0):(ix1 - ox0)] = False
        ring_px = arr_tmp[oy0:oy1, ox0:ox1][ring_mask]
        if len(ring_px) > 0:
            med = np.median(ring_px[:, :3], axis=0)
            fc = (int(med[0]), int(med[1]), int(med[2]), 255)
            pm = Image.new("L", (W, W), 0)
            ImageDraw.Draw(pm).rectangle([(ix0, iy0), (ix1, iy1)], fill=255)
            pm = pm.filter(ImageFilter.GaussianBlur(10))
            im.paste(Image.new("RGBA", (W, W), fc), (0, 0), pm)

# Built-in automatic copyright heals by known Bandai texture atlas name:
def auto_heal(bx0, by0, bx1, by1):
    arr_t = np.array(im, dtype=np.float32)
    ix0, iy0, ix1, iy1 = int(bx0*W), int(by0*W), int(bx1*W), int(by1*W)
    pad = 18
    ox0, oy0, ox1, oy1 = max(0, ix0-pad), max(0, iy0-pad), min(W, ix1+pad), min(W, iy1+pad)
    rm = np.ones((oy1-oy0, ox1-ox0), dtype=bool)
    rm[(iy0-oy0):(iy1-oy0), (ix0-ox0):(ix1-ox0)] = False
    rpx = arr_t[oy0:oy1, ox0:ox1][rm]
    if len(rpx) > 0:
        med = np.median(rpx[:, :3], axis=0)
        pm = Image.new("L", (W, W), 0)
        ImageDraw.Draw(pm).rectangle([(ix0, iy0), (ix1, iy1)], fill=255)
        pm = pm.filter(ImageFilter.GaussianBlur(9))
        im.paste(Image.new("RGBA", (W, W), (int(med[0]), int(med[1]), int(med[2]), 255)), (0, 0), pm)

if "nami_2yaf" in im_name or "nami_bikini" in im_name or "nami_elbaf" in im_name or "nami_wci" in im_name:
    auto_heal(0.898, 0.082, 0.994, 0.215)  # Nami post-TS shoulder pinwheel tattoo
if "nami_prets" in im_name:
    auto_heal(0.638, 0.858, 0.732, 0.962)  # Nami pre-TS shoulder pinwheel tattoo
if "usopp_eggh" in im_name:
    auto_heal(0.662, 0.762, 0.804, 0.880)  # Egghead torso/back SSG text
    auto_heal(0.500, 0.900, 0.642, 0.990)  # Egghead left-sleeve SSG + S emblem badges!

# Smoothly transform Usopp's wide comic donut-lips, teeth boxes & startled pinprick pupils into a sharp Shonen Ranger face!
if "usopp_eggh" in im_name:
    arr_u = np.array(im, dtype=np.float32) / 255.0
    yy_u, xx_u = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)
    cheek_box = (xx_u >= 0.03) & (xx_u <= 0.09) & (yy_u >= 0.56) & (yy_u <= 0.66)
    skin_med = np.median(arr_u[cheek_box, :3], axis=0) * 255.0 if np.any(cheek_box) else np.array([218.0, 165.0, 126.0])
    sc_rgba = (int(skin_med[0]), int(skin_med[1]), int(skin_med[2]), 255)
    dark_sc = (max(0, int(skin_med[0]*0.32)), max(0, int(skin_med[1]*0.22)), max(0, int(skin_med[2]*0.18)), 255)

    # 1) Heal entire upside-down donut-lip ring (0.080..0.292, 0.550..0.665) & extra lip patch (0.125..0.242, 0.435..0.498)
    pm_lip = Image.new("L", (W, W), 0)
    dl = ImageDraw.Draw(pm_lip)
    dl.ellipse([(int(0.080*W), int(0.548*W)), (int(0.292*W), int(0.666*W))], fill=255)
    dl.rectangle([(int(0.125*W), int(0.435*W)), (int(0.242*W), int(0.498*W))], fill=255)
    pm_lip = pm_lip.filter(ImageFilter.GaussianBlur(8))
    im.paste(Image.new("RGBA", (W, W), sc_rgba), (0, 0), pm_lip)

    # 2) Cover 3D mouth-interior white cartoon teeth UV blocks (0.00..0.205, 0.71..1.00) with warm lip/skin tone
    dr_im = ImageDraw.Draw(im)
    dr_im.rectangle([(0, int(0.712*W)), (int(0.126*W), W)], fill=sc_rgba)
    dr_im.rectangle([(int(0.098*W), int(0.920*W)), (int(0.205*W), W)], fill=sc_rgba)

    # 3) Draw crisp confident closed Shonen anime smirk line (upside-down face: mouth at y~0.606, x=0.132..0.238)
    dr_im.line(
        [(int(0.132*W), int(0.614*W)), (int(0.185*W), int(0.603*W)), (int(0.238*W), int(0.610*W))],
        fill=dark_sc,
        width=max(5, int(0.005 * W)),
    )

    # 4) Upgrade startled pinprick black-dot eyeballs (0.35..0.50, 0.91..1.00) into bold emerald-gold Shonen anime irises!
    for ex_c, ey_c in ((0.390, 0.955), (0.463, 0.955)):
        rx_e, ry_e = int(0.020 * W), int(0.025 * W)
        cx_e, cy_e = int(ex_c * W), int(ey_c * W)
        dr_im.ellipse([(cx_e - rx_e, cy_e - ry_e), (cx_e + rx_e, cy_e + ry_e)], fill=(18, 24, 22, 255))
        dr_im.ellipse([(cx_e - int(rx_e*0.82), cy_e - int(ry_e*0.82)), (cx_e + int(rx_e*0.82), cy_e + int(ry_e*0.82))], fill=(26, 162, 108, 255))
        dr_im.ellipse([(cx_e - int(rx_e*0.42), cy_e - int(ry_e*0.42)), (cx_e + int(rx_e*0.42), cy_e + int(ry_e*0.42))], fill=(10, 14, 18, 255))
        dr_im.ellipse([(cx_e - int(rx_e*0.55), cy_e + int(ry_e*0.15)), (cx_e - int(rx_e*0.12), cy_e + int(ry_e*0.58))], fill=(255, 255, 255, 255))

elif "sogeking" in im_name:
    arr_u = np.array(im, dtype=np.float32) / 255.0
    yy_u, xx_u = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)
    f_box = (xx_u >= 0.04) & (xx_u <= 0.30) & (yy_u >= 0.72) & (yy_u <= 0.88)
    cheek_box = (xx_u >= 0.06) & (xx_u <= 0.14) & (yy_u >= 0.74) & (yy_u <= 0.84)
    pink_lip = f_box & (arr_u[..., 0] > 0.60) & ((arr_u[..., 0] - arr_u[..., 1]) > 0.145) & (arr_u[..., 2] > arr_u[..., 1] * 0.83)
    if np.any(pink_lip) and np.any(cheek_box):
        skin_med = np.median(arr_u[cheek_box, :3], axis=0) * 255.0
        lip_m = Image.fromarray((pink_lip.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(5))
        im.paste(Image.new("RGBA", (W, W), (int(skin_med[0]), int(skin_med[1]), int(skin_med[2]), 255)), (0, 0), lip_m)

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

yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)

# Optional rasterized 3D hair UV mask (flipped vertically from UV v->PIL y)
uv_hair = np.zeros((W, W), dtype=bool)
if mask_path and "hands_clean" not in im_name and "sarong" not in im_name and "vest" not in im_name:
    import os as _os
    if _os.path.exists(mask_path):
        uv_hair = np.load(mask_path)[::-1, :]

# Build hair mask by character family
m_hair = np.zeros((W, W), dtype=bool)
# Known 100%-skin UV blocks on Bandai post-TS atlases (never allow hair or garment tint inside these!)
known_skin_uv = np.zeros((W, W), dtype=bool)
if "nami_2yaf" in im_name or "nami_bikini" in im_name or "nami_elbaf" in im_name or "nami_wci" in im_name:
    known_skin_uv = (xx >= 0.800) & (yy <= 0.502)
elif "robin_holi" in im_name or "robin_demonio" in im_name or "robin_summer" in im_name:
    known_skin_uv = (xx <= 0.352) & (yy <= 0.502)

if hair_mode == "nami_starlight_violet" and "hands_clean" not in im_name:
    if "nami_2yaf" in im_name or "nami_bikini" in im_name or "nami_elbaf" in im_name or "nami_wci" in im_name:
        box_h = ((xx >= 0.295) & (xx <= 0.796) & (yy >= 0.00) & (yy <= 0.500)) | ((xx >= 0.675) & (xx <= 1.00) & (yy >= 0.502) & (yy <= 0.720))
        bang_tip = (xx >= 0.05) & (xx <= 0.395) & (yy >= 0.78) & (yy <= 0.89) & (sat >= 0.46) & (hue >= 12.0) & (hue <= 38.0)
        m_hair = (box_h | bang_tip | uv_hair) & (~known_skin_uv)
    elif "nami_prets" in im_name:
        # Both hair fan boxes (captures pale hair highlight ovals!) + saturated orange locks + 3D hair-bone UV mask
        box_h_top = ((xx >= 0.545) & (xx <= 1.00) & (yy >= 0.500) & (yy <= 0.718)) | ((xx >= 0.738) & (xx <= 0.886) & (yy >= 0.760) & (yy <= 1.00))
        orange_h = (xx >= 0.50) & (yy >= 0.50) & (hue >= 10.0) & (hue <= 42.0) & (sat >= 0.50) & (lum >= 0.14)
        bang_tip = (xx >= 0.02) & (xx <= 0.395) & (yy >= 0.50) & (yy <= 0.61) & (sat >= 0.44) & (hue >= 10.0) & (hue <= 40.0)
        hair_uv_safe = uv_hair & (hue >= 8.0) & (hue <= 45.0) & ((sat >= 0.40) | (lum < 0.40))
        m_hair = box_h_top | hair_uv_safe | orange_h | bang_tip
    else:
        # Tripo Kunoichi Nami: combine 3D upper/back hair UV mask (excluding pale peach skin) + vivid orange hair clusters
        orange_h = (hue >= 9.0) & (hue <= 42.0) & (sat >= 0.50) & (lum >= 0.14)
        hair_uv_safe = uv_hair & (~((hue >= 10.0) & (hue <= 38.0) & (sat < 0.38) & (lum >= 0.48)))
        m_hair = hair_uv_safe | orange_h
    m_hair = m_hair & (lum >= 0.06)
elif hair_mode == "robin_midnight_plum" and "hands_clean" not in im_name:
    if "robin" in im_name and "sarong" not in im_name and "vest" not in im_name and "elbaf_tex" not in im_name:
        box_h = (xx >= 0.495) & (xx <= 1.00) & (yy >= 0.00) & (yy <= 0.500) & (sat < 0.30) & (lum < 0.62)
        m_hair = (box_h | (uv_hair & (sat < 0.32) & (lum < 0.55))) & (~known_skin_uv)
    else:
        m_hair = uv_hair & (sat < 0.35) & (lum < 0.45)
elif hair_mode == "boa_obsidian_amethyst":
    m_hair = uv_hair & (sat < 0.32) & (lum < 0.34)

# Natural anime skin detector + neighborhood dilation to protect pale skin highlights & warm skin shadows!
is_skin_core = (
    (~m_hair)
    & (
        known_skin_uv
        | (
            (hue >= 8.0) & (hue <= 45.0)
            & (sat >= 0.12) & (sat <= 0.54)
            & (lum >= 0.38)
            & (rgb[..., 0] > rgb[..., 1] * 1.02)
            & (rgb[..., 1] >= rgb[..., 2] * 1.00)
        )
    )
)
skin_dil = np.array(
    Image.fromarray((is_skin_core.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(25)),
    dtype=np.uint8,
) > 127
# Capture low-saturation bright skin specular highlights & deeper warm skin shadows inside skin islands
is_skin_highlight_or_shadow = (
    skin_dil
    & (~m_hair)
    & (
        ((lum >= 0.55) & (sat <= 0.31) & (rgb[..., 0] >= rgb[..., 2] * 0.97))
        | ((hue >= 5.0) & (hue <= 48.0) & (sat <= 0.62) & (lum >= 0.28) & (rgb[..., 0] > rgb[..., 2] * 1.04))
    )
)
is_skin = is_skin_core | is_skin_highlight_or_shadow
if "hands_clean" in im_name:
    is_skin = np.ones((W, W), dtype=bool)
# Protect Bandai / Sketchfab dedicated face quadrant (both eyes, brows, lips, blush) from garment tinting
is_face_island = np.zeros((W, W), dtype=bool)
if "nami_2yaf" in im_name or "nami_bikini" in im_name or "nami_elbaf" in im_name or "nami_wci" in im_name or "nami_prets" in im_name or "robin_holi" in im_name or "usopp_eggh" in im_name:
    is_face_island = (xx <= 0.535) & (yy >= 0.500) & (~m_hair)
elif "sogeking" in im_name:
    is_face_island = (xx <= 0.320) & (yy >= 0.720) & (~m_hair)

is_ink = (lum < 0.085) & (~m_hair)
is_eye_white = (lum > 0.88) & (sat < 0.08) & (~m_hair)
if "orobikimono" in im_name:
    is_eye_white = is_eye_white & (xx <= 0.54) & (yy >= 0.50)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

p_col = hex_v({primary_hex!r})
s_col = hex_v({secondary_hex!r})
a_col = hex_v({accent_hex!r})

out_rgb = rgb.copy()
editable = (~is_ink) & (~is_eye_white) & (~is_skin) & (~m_hair) & (~is_face_island)

m_accent = editable & (sat > 0.35) & (hue >= 38.0) & (hue <= 72.0) & (lum > 0.38)
sat_thresh = 0.05 if "orobikimono" in im_name else 0.22
m_sat = editable & (~m_accent) & (sat >= sat_thresh)
m_neut = editable & (~m_accent) & (sat < sat_thresh)

def tint_region(base_rgb, mask, target_rgb, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    reg_lum = lum[mask]
    ref = max(float(np.percentile(reg_lum, 58)), 0.16)
    sh = np.clip(reg_lum / ref, 0.36, 1.34)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    base_rgb[mask] = np.clip(target_rgb[None, :] * sh[:, None], 0.0, 1.0)

if "orobikimono" in im_name and np.any(editable):
    # Unified Imperial Crimson-Gold silk shading across bodice & sleeves (eliminates two-tone flower blotches!)
    kl = lum[editable]
    sh_k = np.clip(0.38 + 0.82 * kl, 0.32, 1.24)[:, None]
    out_rgb[editable] = np.clip(p_col[None, :] * sh_k, 0.0, 1.0)
    if np.any(m_accent):
        tint_region(out_rgb, m_accent, a_col, contrast=0.85)
else:
    if np.any(m_sat):
        h_vals = hue[m_sat]
        med_h = float(np.median(h_vals))
        dist_h = np.minimum(np.abs(hue - med_h), 360.0 - np.abs(hue - med_h))
        m_prim = m_sat & (dist_h <= 55.0)
        m_sec_sat = m_sat & (dist_h > 55.0)
        tint_region(out_rgb, m_prim, p_col, contrast=0.82)
        tint_region(out_rgb, m_sec_sat, s_col, contrast=0.82)

    if np.any(m_neut):
        m_light_n = m_neut & (lum >= 0.56)
        m_dark_n = m_neut & (lum < 0.56)
        light_target = np.clip(0.68 * np.ones(3, dtype=np.float32) + 0.32 * p_col, 0.0, 1.0)
        dark_target = np.clip(0.76 * s_col + 0.05 * np.ones(3, dtype=np.float32), 0.0, 1.0)
        tint_region(out_rgb, m_light_n, light_target, contrast=0.74)
        tint_region(out_rgb, m_dark_n, dark_target, contrast=0.78)

    if np.any(m_accent):
        tint_region(out_rgb, m_accent, a_col, contrast=0.85)

# Apply luminous 3-stop Original-IP Anime Hair Gradient Ramp!
if np.any(m_hair):
    hl = lum[m_hair]
    if hair_mode == "nami_starlight_violet":
        # Deep Royal Amethyst (#4c1d95) -> Starlight-Violet (#a855f7) -> Amethyst-Silver (#f3e8ff)
        c_low, c_mid, c_hi = hex_v("#4c1d95"), hex_v("#a855f7"), hex_v("#f3e8ff")
        p15, p60, p92 = float(np.percentile(hl, 15)), float(np.percentile(hl, 58)), max(float(np.percentile(hl, 92)), 0.65)
        t1 = np.clip((hl - p15) / max(0.08, p60 - p15), 0.0, 1.0)[:, None]
        t2 = np.clip((hl - p60) / max(0.08, p92 - p60), 0.0, 1.0)[:, None] ** 0.85
        col = c_low[None, :] * (1.0 - t1) + c_mid[None, :] * t1
        col = col * (1.0 - t2 * 0.82) + c_hi[None, :] * (t2 * 0.82)
        out_rgb[m_hair] = np.clip(col, 0.0, 1.0)
    elif hair_mode == "robin_midnight_plum":
        # Midnight-Plum (#2e1065) -> Velvet Amethyst (#7e22ce) -> Silver-Lavender (#e9d5ff)
        c_low, c_mid, c_hi = hex_v("#240b4c"), hex_v("#6d28d9"), hex_v("#e9d5ff")
        t1 = np.clip(hl / 0.18, 0.0, 1.0)[:, None]
        t2 = np.clip((hl - 0.18) / 0.28, 0.0, 1.0)[:, None] ** 0.85
        col = c_low[None, :] * (1.0 - t1 * 0.85) + c_mid[None, :] * (t1 * 0.85)
        col = col * (1.0 - t2 * 0.85) + c_hi[None, :] * (t2 * 0.85)
        out_rgb[m_hair] = np.clip(col, 0.0, 1.0)
    elif hair_mode == "boa_obsidian_amethyst":
        c_low, c_hi = hex_v("#18102e"), hex_v("#6b21a8")
        t = np.clip(hl / 0.24, 0.0, 1.0)[:, None]
        out_rgb[m_hair] = np.clip(c_low[None, :] * (1.0 - t) + c_hi[None, :] * t, 0.0, 1.0)

if np.any(is_skin):
    if hair_mode == "boa_obsidian_amethyst":
        out_rgb[is_skin] = np.clip(rgb[is_skin] * np.array([0.88, 0.85, 0.83], dtype=np.float32), 0.0, 1.0)
    else:
        out_rgb[is_skin] = np.clip(rgb[is_skin] * np.array([1.03, 1.01, 0.99], dtype=np.float32), 0.0, 1.0)

res = np.concatenate([out_rgb, alpha], axis=-1)
Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
        new_img = kit.load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            uses_this_img = any(nd.type == "TEX_IMAGE" and nd.image == img for nd in mat.node_tree.nodes)
            if not uses_this_img:
                continue
            if not mat.name.startswith("Orig_"):
                mat.name = f"Orig_{prefix}_{mat.name}"[:60]
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.76, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.12, float(nd.inputs["Specular IOR Level"].default_value))
        count += 1
    return count


# =============================================================================
# Custom Sculpted Valkyrie Dragon-Wing Diadem & Falcon Cyber-Visor Additions
# =============================================================================

def attach_dragon_wing_diadem(
    arm: bpy.types.Object,
    lm: dict,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    silver_mat: bpy.types.Material,
    prefix: str,
) -> list[bpy.types.Object]:
    """Attach Golden Star Circlet + Twin Sweeping Valkyrie Dragon-Wing Temple Crests (`nami_elbaf_valkyrie`)."""
    created = kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, silver_mat, kind="star_diadem", prefix=prefix)
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.06, (h_mx.x - h_mn.x) * 0.52)
    hd = max(0.06, (h_mx.y - h_mn.y) * 0.52)
    hh = max(0.10, h_mx.z - h_mn.z)
    crown_z = h_mn.z + hh * 0.78

    bm_w = bmesh.new()
    uv = bm_w.loops.layers.uv.new("UVMap")
    for s in (-1, 1):
        base = Vector((cx + s * hw * 1.02, cy - hd * 0.18, crown_z))
        for k, (up_f, back_f, flare_f, w_mul) in enumerate((
            (0.68, 0.52, 0.55, 0.16),
            (0.46, 0.72, 0.68, 0.14),
            (0.24, 0.84, 0.60, 0.11),
        )):
            pts = kit.catmull_rom([
                base + Vector((0.0, hd * 0.08 * k, -hh * 0.04 * k)),
                base + Vector((s * hw * flare_f * 0.55, hd * back_f * 0.45, hh * up_f * 0.55)),
                base + Vector((s * hw * flare_f, hd * back_f, hh * up_f)),
            ], 4)
            n = len(pts)
            ws = [max(0.002, hw * w_mul * (1.0 - 0.85 * (i / (n - 1)) ** 1.4)) for i in range(n)]
            ds = [max(0.001, hw * 0.05 * (1.0 - 0.80 * (i / (n - 1)))) for i in range(n)]
            kit.add_lofted_ribbon(bm_w, uv, pts, ws, ds, Vector((s * 0.8, -0.3, 0.4)), n_sides=8, crescent=0.28, cap_tip=True)

    wo = kit.create_mesh_in_armature(f"{prefix}_ValkyrieWings", bm_w, arm, silver_mat, smooth=True)
    kit.assign_single_bone_weight(wo, lm["head_bone"])
    created.append(wo)
    return created


def attach_falcon_cyber_visor(
    arm: bpy.types.Object,
    lm: dict,
    gold_mat: bpy.types.Material,
    emerald_glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    prefix: str,
) -> list[bpy.types.Object]:
    """Attach Golden-Emerald Falcon Cyber-Visor with swept-back golden hawk-wing ear fins (`usopp_sogeking`)."""
    created = kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, emerald_glow_mat, dark_mat, kind="cyber_visor", prefix=prefix)
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.055, (h_mx.x - h_mn.x) * 0.52)
    hd = max(0.055, (h_mx.y - h_mn.y) * 0.52)
    hh = max(0.09, h_mx.z - h_mn.z)
    brow_z = h_mn.z + hh * 0.66

    bm_f = bmesh.new()
    uv = bm_f.loops.layers.uv.new("UVMap")
    # Center golden falcon brow crest + swept side hawk fins
    beak = [
        Vector((cx, cy - hd * 1.16, brow_z - hh * 0.03)),
        Vector((cx, cy - hd * 1.15, brow_z + hh * 0.24)),
    ]
    kit.add_tube(bm_f, beak, [hw * 0.085, hw * 0.018], n_sides=6, cap_ends=True)
    for s in (-1, 1):
        fin = kit.catmull_rom([
            Vector((cx + s * hw * 0.98, cy - hd * 0.35, brow_z + hh * 0.02)),
            Vector((cx + s * hw * 1.24, cy + hd * 0.12, brow_z + hh * 0.24)),
            Vector((cx + s * hw * 1.38, cy + hd * 0.64, brow_z + hh * 0.48)),
        ], 4)
        n = len(fin)
        ws = [max(0.002, hw * 0.15 * (1.0 - 0.85 * (i / (n - 1)))) for i in range(n)]
        ds = [max(0.001, hw * 0.055 * (1.0 - 0.80 * (i / (n - 1)))) for i in range(n)]
        kit.add_lofted_ribbon(bm_f, uv, fin, ws, ds, Vector((s * 0.9, -0.2, 0.3)), n_sides=8, crescent=0.25, cap_tip=True)

    fo = kit.create_mesh_in_armature(f"{prefix}_FalconCrest", bm_f, arm, gold_mat, smooth=True)
    kit.assign_single_bone_weight(fo, lm["head_bone"])
    created.append(fo)
    return created


def attach_empress_back_collar(
    arm: bpy.types.Object,
    lm: dict,
    main_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    prefix: str,
) -> list[bpy.types.Object]:
    """Graceful upturned sorceress/empress back-collar (-70..+70 deg behind neck; zero front collarbone clipping)."""
    H = lm["height"]
    cx = lm["cx"]
    neck_p = lm["neck_pos"]
    bm_c = bmesh.new()
    bm_cg = bmesh.new()
    rx_b = H * 0.046
    ry_b = H * 0.044
    h_col = H * 0.058
    n_a, n_z = 16, 3
    a0, a1 = math.radians(-70), math.radians(70)
    grid, top_r = [], []
    for iz in range(n_z + 1):
        tz = iz / float(n_z)
        row = []
        for ia in range(n_a + 1):
            ang = a0 + (a1 - a0) * (ia / float(n_a))
            bw = math.cos(ang) * 0.5 + 0.5
            fl = H * 0.016 * (tz ** 1.2)
            x = cx + (rx_b + fl) * math.sin(ang)
            y = neck_p.y + H * 0.012 + (ry_b + fl) * math.cos(ang)
            z = neck_p.z - H * 0.012 + (h_col * (0.72 + 0.36 * bw)) * tz
            row.append(bm_c.verts.new(Vector((x, y, z))))
            if iz == n_z:
                top_r.append(Vector((x, y, z)))
        grid.append(row)
    for iz in range(n_z):
        for ia in range(n_a):
            bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
    kit.add_tube(bm_cg, top_r, [H * 0.0045] * len(top_r), n_sides=8, cap_ends=True)
    co = kit.create_mesh_in_armature(f"{prefix}_EmpressCollar", bm_c, arm, main_mat, smooth=True)
    cg = kit.create_mesh_in_armature(f"{prefix}_EmpressCollarGold", bm_cg, arm, gold_mat, smooth=True)
    for o in (co, cg):
        kit.assign_single_bone_weight(o, lm["chest_bone"])
    return [co, cg]


def apply_crisp_manga_outlines(arm: bpy.types.Object, lm: dict, prefix: str) -> int:
    """Attach `#141020` inverted-hull manga ink outlines scaled proportionally to character height `H`."""
    H = lm["height"]
    outline_mat = kit.make_solid_mat(
        f"{prefix}_OutlineMat",
        "#141020",
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
        backface_culling=True,
    )
    body_thick = H * 0.00135
    face_thick = H * 0.00080
    added = 0
    targets = [
        o for o in list(bpy.data.objects)
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and not o.name.startswith("Icosphere")
    ]
    for o in targets:
        np_cnt = len(o.data.polygons)
        if np_cnt == 0 or np_cnt > 32000:
            continue
        ol = o.name.lower()
        # Skip ultra-dense procedural fur & self-luminous metallic/glow rings to keep export compact & glowing crisp
        if any(k in ol for k in ("furcollar", "furmantle", "legfur", "backhalo", "headglow", "headgold", "collargold")):
            continue
        is_face_or_headgear = (
            (180 <= len(o.data.vertices) <= 820 and np_cnt <= 950)
            or any(k in ol for k in ("headdark", "falcon", "valkyriewings"))
        )
        th = face_thick if is_face_or_headgear else body_thick
        out_o = kit.add_inverted_hull_outline(o, th, outline_mat, arm, max_polys=32000)
        if out_o is not None:
            added += 1
    return added


# =============================================================================
# Humanoid-Safe Viral Anime Cycles Portrait Renderer (512x640 JPEG, samples=18)
# =============================================================================

def render_humanoid_viral_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    work_dir: str | None = None,
    cam_mode: str = "standard",
    exposure: float = -0.18,
) -> None:
    """Render 512x640 Cycles Key-Visual bust portrait without long weapon staves triggering beast zoom-out."""
    wdir = work_dir or WORK_DIR
    os.makedirs(wdir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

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
    # Exclude thin long weapon staves (`Object_19` Clima-Tact, `Object_37` / `Kabuto_Slingshot`) from camera framing box
    core_meshes = [
        o for o in all_meshes
        if not any(k in o.name.lower() for k in ("object_19", "object_37", "kabuto", "slingshot", "weapon"))
    ] or all_meshes

    pts: list[Vector] = []
    for o in core_meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    W_char = max(0.18, mx.x - mn.x)
    H_char = max(0.25, mx.z - mn.z)
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    upper_pts = [p for p in pts if p.z >= mn.z + H_char * 0.60 and abs(p.x - cx) <= H_char * 0.28]
    if not upper_pts:
        upper_pts = [p for p in pts if p.z >= mn.z + H_char * 0.58]
    ux = sum(p.x for p in upper_pts) / len(upper_pts) if upper_pts else cx
    uy = sum(p.y for p in upper_pts) / len(upper_pts) if upper_pts else cy

    tgt = Vector((0.72 * ux + 0.28 * cx, 0.72 * uy + 0.28 * cy, mx.z - H_char * 0.22))
    bust_span = max(H_char * 0.54, min(W_char * 0.68, H_char * 0.78))
    dist = bust_span * 1.54
    loc = Vector((tgt.x - dist * 0.20, tgt.y - dist * 0.98, tgt.z + H_char * 0.018))
    lens = 56.0
    if cam_mode == "kunoichi_front_right":
        # Shoot from slightly elevated angle (+0.22m Z) to look cleanly OVER Kunoichi's foreground blade into her face & Star Diadem!
        tgt = Vector((-0.07, -0.06, 1.40))
        dist = 1.50
        loc = Vector((tgt.x - dist * 0.18, tgt.y - dist * 0.96, tgt.z + 0.24))
    elif cam_mode == "front_plus_x":
        # `boa_amazon_purple` mesh faces +X! Frame straight-on from +X!
        tgt = Vector((0.06, -0.015, 1.44))
        dist = 1.18
        loc = Vector((tgt.x + dist * 0.96, tgt.y - dist * 0.24, tgt.z + 0.03))
    elif cam_mode == "tight_bust":
        tgt = Vector((0.72 * ux + 0.28 * cx, 0.72 * uy + 0.28 * cy, mx.z - H_char * 0.20))
        dist = bust_span * 1.32
        loc = Vector((tgt.x - dist * 0.16, tgt.y - dist * 0.98, tgt.z + H_char * 0.02))

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.025
    sc.cycles.use_denoising = True
    sc.render.threads_mode = "AUTO"
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = 576
    sc.render.resolution_y = 720
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = exposure

    world = bpy.data.worlds.new("ViralStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.36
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

    scale_e = max(0.5, (dist / 2.2) ** 2)
    if cam_mode == "front_plus_x":
        add_light("Key",     tgt + Vector(( dist * 1.15, -dist * 0.75, H_char * 0.45)), 195.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
        add_light("Fill",    tgt + Vector(( dist * 0.85,  dist * 0.95, H_char * 0.12)),  94.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
        add_light("RimWarm", tgt + Vector((-dist * 0.95,  dist * 0.65, H_char * 0.42)), 210.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
        add_light("RimCool", tgt + Vector((-dist * 0.85, -dist * 0.70, H_char * 0.32)), 165.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))
    else:
        add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, H_char * 0.45)), 195.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
        add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, H_char * 0.12)),  94.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
        add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, H_char * 0.42)), 210.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
        add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, H_char * 0.32)), 165.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    cam_d.clip_start = max(0.01, dist * 0.05)
    cam_d.clip_end = max(50.0, dist * 25.0)
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    stem = os.path.splitext(os.path.basename(portrait_path))[0]
    rgba_png = os.path.join(wdir, f"fg_{stem}.png")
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
    if y_min > int(PH * 0.15) or y_min < int(PH * 0.015):
        shift_y = int(PH * 0.065) - y_min
        shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
        shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        shifted.paste(fg, (max(-PW//4, min(PW//4, shift_x)), shift_y))
        fg = shifted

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
# 20 Character Spec Definitions & Builder Engine
# =============================================================================

SPECS = [
    # -------------------------------------------------------------------------
    # 1. LYRA — Nữ Thần Bão Tố (Nami: 6 GLBs + 6 Portraits)
    # -------------------------------------------------------------------------
    {
        "id": "nami_pre_ts",
        "src_file": "nami_pre_ts.glb",
        "is_outfit": False,
        "family": "nami",
        "primary": "#2563eb",
        "secondary": "#7c3aed",
        "trim": "#facc15",
        "port_accent": "#38bdf8",
        "port_secondary": "#a855f7",
        "headgear": "star_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {},
    },
    {
        "id": "nami_storm",
        "src_file": "nami_storm.glb",
        "is_outfit": False,
        "family": "nami",
        "primary": "#0284c7",
        "secondary": "#4f46e5",
        "trim": "#facc15",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {},
    },
    {
        "id": "nami_bikini_summer",
        "src_file": "nami_bikini_summer.glb",
        "is_outfit": True,
        "family": "nami",
        "primary": "#0ea5e9",
        "secondary": "#6366f1",
        "trim": "#facc15",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {
            "Nami_AquaTie": ("#0ea5e9", 0.65, 0.05),
            "Nami_WhiteTrim": ("#facc15", 0.36, 0.75),
        },
    },
    {
        "id": "nami_elbaf_valkyrie",
        "src_file": "nami_elbaf_valkyrie.glb",
        "is_outfit": True,
        "family": "nami",
        "primary": "#1d4ed8",
        "secondary": "#312e81",
        "trim": "#facc15",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "headgear": "dragon_wing_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {
            "Nami_ElbafLeather": ("#1e3a8a", 0.62, 0.15),
            "Nami_ElbafGold": ("#facc15", 0.32, 0.85),
            "Nami_ElbafFurA": ("#e2e8f0", 0.86, 0.0),
            "Nami_ElbafFurB": ("#cbd5e1", 0.88, 0.0),
        },
    },
    {
        "id": "nami_onigashima_kunoichi",
        "src_file": "nami_onigashima_kunoichi.glb",
        "is_outfit": True,
        "family": "nami",
        "primary": "#7e22ce",
        "secondary": "#0284c7",
        "trim": "#facc15",
        "port_accent": "#a855f7",
        "port_secondary": "#38bdf8",
        "headgear": "star_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {},
    },
    {
        "id": "nami_whole_cake_pink",
        "src_file": "nami_whole_cake_pink.glb",
        "is_outfit": True,
        "family": "nami",
        "primary": "#db2777",
        "secondary": "#7e22ce",
        "trim": "#fbbf24",
        "port_accent": "#f472b6",
        "port_secondary": "#a855f7",
        "headgear": "star_diadem",
        "halo": "thunder_ring",
        "collar": False,
        "solid_mats": {
            "Nami_WCIDressMat": ("#be185d", 0.66, 0.08),
            "Nami_WCIGoldTrim": ("#fbbf24", 0.34, 0.85),
        },
    },

    # -------------------------------------------------------------------------
    # 2. SELENE — Huyền Hoa Ma Nữ (Robin: 7 GLBs + 7 Portraits)
    # -------------------------------------------------------------------------
    {
        "id": "robin_pre_ts",
        "src_file": "robin_pre_ts.glb",
        "is_outfit": False,
        "family": "robin",
        "primary": "#6d28d9",
        "secondary": "#1e1b4b",
        "trim": "#facc15",
        "port_accent": "#c084fc",
        "port_secondary": "#ec4899",
        "headgear": "star_diadem",
        "halo": "star_crest",
        "collar": True,
        "strip_sunglasses": True,
        "solid_mats": {},
    },
    {
        "id": "robin_fishman",
        "src_file": "robin_fishman.glb",
        "is_outfit": False,
        "family": "robin",
        "primary": "#9333ea",
        "secondary": "#be123c",
        "trim": "#facc15",
        "port_accent": "#a855f7",
        "port_secondary": "#e11d48",
        "headgear": "star_diadem",
        "halo": "star_crest",
        "collar": True,
        "strip_sunglasses": True,
        "solid_mats": {
            "Robin_SarongKnot": ("#facc15", 0.38, 0.78),
        },
    },
    {
        "id": "robin_demonio_armor",
        "src_file": "robin_demonio_armor.glb",
        "is_outfit": True,
        "family": "robin",
        "primary": "#be123c",
        "secondary": "#1e1b4b",
        "trim": "#facc15",
        "port_accent": "#e11d48",
        "port_secondary": "#a855f7",
        "headgear": "dragon_horns",
        "halo": "star_crest",
        "collar": True,
        "strip_sunglasses": True,
        "solid_mats": {
            "Robin_DemonioCrimson": ("#9f1239", 0.62, 0.14),
            "Robin_ObsidianSteel": ("#171625", 0.44, 0.65),
            "Robin_DemonioVioletGlow": ("#c084fc", 0.35, 0.25),
        },
    },
    {
        "id": "robin_elbaf_scholar",
        "src_file": "robin_elbaf_scholar.glb",
        "is_outfit": True,
        "family": "robin",
        "primary": "#4338ca",
        "secondary": "#312e81",
        "trim": "#e2e8f0",
        "port_accent": "#818cf8",
        "port_secondary": "#c084fc",
        "headgear": "star_diadem",
        "halo": "star_crest",
        "collar": False,
        "strip_sunglasses": True,
        "solid_mats": {
            "RobinElbaf_CreamFur": ("#e2e8f0", 0.86, 0.0),
        },
    },
    {
        "id": "robin_holiday_violet",
        "src_file": "robin_holiday_violet.glb",
        "is_outfit": True,
        "family": "robin",
        "primary": "#7e22ce",
        "secondary": "#1e1b4b",
        "trim": "#facc15",
        "port_accent": "#c084fc",
        "port_secondary": "#facc15",
        "headgear": "cyber_visor_and_diadem",
        "halo": "star_crest",
        "collar": True,
        "strip_sunglasses": True,
        "solid_mats": {},
    },
    {
        "id": "robin_summer_resort",
        "src_file": "robin_summer_resort.glb",
        "is_outfit": True,
        "family": "robin",
        "primary": "#0d9488",
        "secondary": "#0284c7",
        "trim": "#facc15",
        "port_accent": "#2dd4bf",
        "port_secondary": "#38bdf8",
        "headgear": "star_diadem",
        "halo": "star_crest",
        "collar": False,
        "strip_sunglasses": True,
        "solid_mats": {
            "Robin_VioletTie": ("#0d9488", 0.66, 0.08),
        },
    },
    {
        "id": "robin_wano_geisha",
        "src_file": "robin_wano_geisha.glb",
        "is_outfit": True,
        "family": "robin",
        "primary": "#be123c",
        "secondary": "#9f1239",
        "trim": "#facc15",
        "port_accent": "#e11d48",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "star_crest",
        "collar": False,
        "strip_sunglasses": True,
        "solid_mats": {
            "ORobi_CrimsonSkirt": ("#be123c", 0.68, 0.06),
            "ORobi_EmeraldObi": ("#6b21a8", 0.56, 0.18),
            "ORobi_Gold": ("#facc15", 0.30, 0.86),
        },
    },

    # -------------------------------------------------------------------------
    # 3. SERAPHINA — Nữ Đế Xà Tinh (Boa: 4 GLBs + 4 Portraits)
    # -------------------------------------------------------------------------
    {
        "id": "boa_empress",
        "src_file": "boa_empress.glb",
        "is_outfit": False,
        "family": "boa",
        "primary": "#9333ea",
        "secondary": "#be123c",
        "trim": "#facc15",
        "port_accent": "#f472b6",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "solar_ribbon",
        "collar": True,
        "solid_mats": {},
    },
    {
        "id": "boa_amazon_purple",
        "src_file": "boa_amazon_purple.glb",
        "is_outfit": True,
        "family": "boa",
        "primary": "#6d28d9",
        "secondary": "#312e81",
        "trim": "#facc15",
        "port_accent": "#a855f7",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "solar_ribbon",
        "collar": True,
        "solid_mats": {},
    },
    {
        "id": "boa_stampede_gown",
        "src_file": "boa_stampede_gown.glb",
        "is_outfit": True,
        "family": "boa",
        "primary": "#047857",
        "secondary": "#be123c",
        "trim": "#facc15",
        "port_accent": "#10b981",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "solar_ribbon",
        "collar": False,
        "solid_mats": {
            "Boa_StampedeCrimson": ("#047857", 0.60, 0.12),
            "Boa_PinkSilkSash": ("#facc15", 0.36, 0.80),
            "Boa_WhiteCape": ("#f8fafc", 0.78, 0.02),
            "Boa_RoseCapeInner": ("#be123c", 0.72, 0.05),
            "Boa_EmpressGold": ("#facc15", 0.30, 0.86),
            "Boa_CrimsonHeels": ("#9f1239", 0.46, 0.20),
            "Boa_JetBlackHair": ("#1e1438", 0.68, 0.05),
        },
    },
    {
        "id": "boa_summer_empress",
        "src_file": "boa_summer_empress.glb",
        "is_outfit": True,
        "family": "boa",
        "primary": "#1d4ed8",
        "secondary": "#0284c7",
        "trim": "#facc15",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "headgear": "star_diadem",
        "halo": "solar_ribbon",
        "collar": False,
        "solid_mats": {
            "Boa_GoldBikini": ("#facc15", 0.32, 0.85),
            "Boa_AquaSarong": ("#1d4ed8", 0.64, 0.10),
            "Boa_IvoryWrap": ("#e0f2fe", 0.76, 0.04),
            "Boa_GoldCoralHeels": ("#facc15", 0.38, 0.76),
            "Boa_JetBlackHair": ("#1e1438", 0.68, 0.05),
        },
    },

    # -------------------------------------------------------------------------
    # 4. ZEPHYR — Xạ Thần Thảo Mộc / Mặt Nạ Ưng Tinh (Usopp: 3 GLBs + 3 Portraits)
    # -------------------------------------------------------------------------
    {
        "id": "usopp_sogeking",
        "src_file": "usopp_sogeking.glb",
        "is_outfit": False,
        "family": "usopp_sogeking",
        "primary": "#b91c1c",
        "secondary": "#181826",
        "trim": "#eab308",
        "port_accent": "#eab308",
        "port_secondary": "#ef4444",
        "hair_root": "#141624",
        "hair_tip": "#eab308",
        "visor_glow": "#10b981",
        "solid_mats": {
            "Sogeking_Crimson_Cape": ("#b91c1c", 0.74, 0.06),
            "Sogeking_Kabuto_Green": ("#1f2438", 0.48, 0.55),
        },
    },
    {
        "id": "usopp_fishman",
        "src_file": "usopp_fishman.glb",
        "is_outfit": False,
        "family": "usopp_ranger",
        "primary": "#16a34a",
        "secondary": "#181826",
        "trim": "#eab308",
        "port_accent": "#22c55e",
        "port_secondary": "#eab308",
        "hair_root": "#0f291e",
        "hair_tip": "#eab308",
        "visor_glow": "#22c55e",
        "solid_mats": {
            "Usopp_MustardOveralls": ("#15803d", 0.74, 0.06),
            "Usopp_BrownBoots": ("#181826", 0.58, 0.22),
            "Usopp_BluePouch": ("#166534", 0.70, 0.08),
            "Usopp_WhiteStraps": ("#1e293b", 0.68, 0.15),
            "Usopp_GoldBuckle": ("#eab308", 0.32, 0.85),
            "Usopp_BlackWristband": ("#181826", 0.60, 0.20),
        },
    },
    {
        "id": "usopp_egghead_ssg",
        "src_file": "usopp_egghead_ssg.glb",
        "is_outfit": True,
        "family": "usopp_ranger",
        "primary": "#0284c7",
        "secondary": "#6d28d9",
        "trim": "#38bdf8",
        "port_accent": "#38bdf8",
        "port_secondary": "#a855f7",
        "hair_root": "#17153b",
        "hair_tip": "#38bdf8",
        "visor_glow": "#38bdf8",
        "solid_mats": {},
    },
]


def build_one_spec(spec: dict) -> tuple[str, str, int]:
    sid = spec["id"]
    is_outfit = spec["is_outfit"]
    src_glb = kit.resolve_source_glb(spec["src_file"], is_outfit=is_outfit)
    out_glb = os.path.join(OUTFIT_OUT_DIR if is_outfit else HERO_OUT_DIR, f"{sid}.glb")
    out_port = os.path.join(PORTRAIT_OUTFIT_DIR if is_outfit else PORTRAIT_HERO_DIR, f"{sid}.jpg")
    char_work = os.path.join(WORK_DIR, sid)
    os.makedirs(char_work, exist_ok=True)

    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)
    cleanup_helper_icospheres()
    scaled_cm = normalize_cm_rig_scale_if_needed()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.view_layer.update()

    fam = spec["family"]

    # -------------------------------------------------------------------------
    # Surgical Copyright Prop Stripping & Long-Nose Resculpting BEFORE Landmark Discovery
    # -------------------------------------------------------------------------
    if fam == "usopp_sogeking":
        removed = delete_objects_by_names(["Sogeking_Mask", "Sogeking_Goggles_Mesh"])
        o7 = bpy.data.objects.get("Object_7")
        moved = 0
        if o7 is not None:
            moved = resculpt_usopp_standard_anime_nose(
                o7, cx_face=0.0009, y_front_plane=-0.198, z_min=1.575, z_max=1.675, x_half_width=0.030, keep_ratio=0.16
            )
            # Tuck in wide canon rear afro puff on Object_7 so sleek Spiky Raven-Gold Hair owns the silhouette!
            mw7, inv7 = o7.matrix_world, o7.matrix_world.inverted()
            bm7 = bmesh.new()
            bm7.from_mesh(o7.data)
            for v in bm7.verts:
                w = mw7 @ v.co
                if w.z >= 1.46 and w.y > -0.06:
                    dx = w.x - 0.0009
                    dy = w.y - (-0.09)
                    r_xy = math.hypot(dx, dy)
                    if r_xy > 0.085:
                        sc_r = 0.085 / r_xy
                        v.co = inv7 @ Vector((0.0009 + dx * sc_r, -0.09 + dy * sc_r, w.z))
            bm7.normal_update()
            bm7.to_mesh(o7.data)
            bm7.free()
            o7.data.update()
        print(f"[{sid}] Stripped {removed}, resculpted {moved} nose verts & tucked rear afro (cm_scaled={scaled_cm})")

    elif fam == "usopp_ranger":
        # Remove floppy hat (`Object_21`) and canon sniper goggles (`Object_18`, `Object_19`)
        removed = delete_objects_by_names(["Object_21", "Object_18", "Object_19"])
        fp = bpy.data.objects.get("UsoppFishmanParts")
        brim_del = 0
        if fp is not None:
            brim_del = delete_faces_by_material_names(fp, {"Usopp_SafariHatWhite", "Usopp_HatBandBrown"})
        o15 = bpy.data.objects.get("Object_15")
        moved = 0
        if o15 is not None:
            moved = resculpt_usopp_standard_anime_nose(
                o15, cx_face=0.3430, y_front_plane=-0.248, z_min=1.580, z_max=1.675, x_half_width=0.030, keep_ratio=0.14
            )
        print(f"[{sid}] Stripped {removed} + {brim_del} hat-brim polys, resculpted {moved} nose verts (cm_scaled={scaled_cm})")

    elif fam == "robin" and spec.get("strip_sunglasses"):
        delete_objects_by_names(["Sunglass"], prefix_match=True)

    bpy.context.view_layer.update()
    lm = discover_precise_landmarks(arm)
    if sid == "nami_onigashima_kunoichi":
        # Anchor skull strictly around upper forehead/crown so Star Diadem sits cleanly ABOVE both eyes!
        lm["head_min"] = Vector((-0.232, -0.108, 1.432))
        lm["head_max"] = Vector((-0.072, 0.052, 1.652))
        lm["cx"] = -0.152
    elif sid == "boa_amazon_purple":
        # `boa_amazon_purple` mesh faces +X; set skull bounds around actual crown before +90 deg Z rotation
        lm["head_min"] = Vector((-0.005, -0.095, 1.545))
        lm["head_max"] = Vector((0.155, 0.065, 1.805))
        lm["cx"] = 0.075

    # -------------------------------------------------------------------------
    # Build 3D Hair UV Mask (Bandai Nami hair bones + Single-Mesh Kunoichi/Robin/Boa)
    # -------------------------------------------------------------------------
    hair_mask_npy = None
    if fam == "nami":
        if sid == "nami_onigashima_kunoichi":
            tripo_m = next((o for o in lm["meshes"] if "tripo" in o.name.lower()), None)
            if tripo_m is not None:
                h_mn, h_mx = lm["head_min"], lm["head_max"]
                m_uv = poly_uv_mask(
                    [(tripo_m, lambda o, p: (o.matrix_world @ p.center).z >= h_mn.z - 0.14 and (
                        (o.matrix_world @ p.center).z >= h_mx.z - 0.11 or (o.matrix_world @ p.center).y >= h_mn.y + 0.08
                    ))],
                    2048, 2048, grow=2,
                )
                hair_mask_npy = os.path.join(char_work, "hair_uv_mask.npy")
                np.save(hair_mask_npy, m_uv)
        else:
            # Bandai Nami (`Object_6` body+hair; face is separate mesh `Object_9`/`Object_11`!)
            o6 = bpy.data.objects.get("Object_6")
            if o6 is not None:
                vg_names = [g.name.lower() for g in o6.vertex_groups]
                hair_vgs = {i for i, nm in enumerate(vg_names) if "hair" in nm or "head_face" in nm}
                if hair_vgs:
                    hair_verts = {
                        v.index for v in o6.data.vertices
                        if sum(g.weight for g in v.groups if g.group in hair_vgs) >= 0.45
                    }
                    m_uv = poly_uv_mask(
                        [(o6, lambda o, p: all(vi in hair_verts for vi in p.vertices))],
                        2048, 2048, grow=1,
                    )
                    hair_mask_npy = os.path.join(char_work, "hair_uv_mask.npy")
                    np.save(hair_mask_npy, m_uv)
    elif fam == "robin" and sid == "robin_pre_ts":
        o6 = bpy.data.objects.get("Object_6")
        if o6 is not None:
            h_mn, h_mx = lm["head_min"], lm["head_max"]
            m_uv = poly_uv_mask(
                [(o6, lambda o, p: (o.matrix_world @ p.center).z >= h_mn.z - 0.10 and (
                    (o.matrix_world @ p.center).z >= h_mx.z - 0.09 or (o.matrix_world @ p.center).y >= h_mn.y + 0.06
                ))],
                2048, 2048, grow=3,
            )
            hair_mask_npy = os.path.join(char_work, "hair_uv_mask.npy")
            np.save(hair_mask_npy, m_uv)
    elif fam == "boa":
        tripo_m = next((o for o in lm["meshes"] if "tripo" in o.name.lower()), None)
        if tripo_m is not None:
            h_mn, h_mx = lm["head_min"], lm["head_max"]
            m_uv = poly_uv_mask(
                [(tripo_m, lambda o, p: (o.matrix_world @ p.center).z >= lm["chest_pos"].z and (
                    (o.matrix_world @ p.center).z >= h_mx.z - 0.09 or (o.matrix_world @ p.center).y >= h_mn.y + 0.08
                ))],
                2048, 2048, grow=2,
            )
            hair_mask_npy = os.path.join(char_work, "hair_uv_mask.npy")
            np.save(hair_mask_npy, m_uv)

    # -------------------------------------------------------------------------
    # 2K->1K Studio Texture Restyling + Solid Material Harmonization
    # -------------------------------------------------------------------------
    hair_mode = {
        "nami": "nami_starlight_violet",
        "robin": "robin_midnight_plum",
        "boa": "boa_obsidian_amethyst",
    }.get(fam, "none")

    auto_boxes = [(0.360, 0.260, 0.560, 0.470)] if fam == "usopp_sogeking" else None
    restyle_character_textures(
        work_dir=char_work,
        prefix=sid,
        primary_hex=spec["primary"],
        secondary_hex=spec["secondary"],
        accent_hex=spec["trim"],
        hair_mode=hair_mode,
        auto_erase_boxes=auto_boxes,
        hair_uv_mask_npy=hair_mask_npy,
    )
    if spec.get("solid_mats"):
        recolor_solid_materials(spec["solid_mats"])

    # On Usopp Fishman / Egghead, assign matching dark root material to existing nape curls (`Object_20`)
    if fam == "usopp_ranger":
        o20 = bpy.data.objects.get("Object_20")
        if o20 is not None:
            nape_mat = kit.make_solid_mat(f"Orig_{sid}_NapeHair", spec["hair_root"], roughness=0.78, specular=0.10)
            o20.data.materials.clear()
            o20.data.materials.append(nape_mat)

    # -------------------------------------------------------------------------
    # Attach Bespoke 3D Rigged Original-IP Crowns, Visors, Hair, Collars & Halos
    # -------------------------------------------------------------------------
    gold_mat = kit.make_solid_mat(f"Orig_{sid}_Gold", "#facc15", roughness=0.32, metallic=0.86, specular=0.35)
    glow_hex = spec.get("visor_glow") or spec["port_accent"]
    glow_mat = kit.make_solid_mat(
        f"Orig_{sid}_Glow", glow_hex, roughness=0.22, metallic=0.10, emission_hex=glow_hex, emission_strength=1.45
    )
    dark_mat = kit.make_solid_mat(f"Orig_{sid}_Dark", "#181828", roughness=0.52, metallic=0.35)
    silver_mat = kit.make_solid_mat(f"Orig_{sid}_Silver", "#e2e8f0", roughness=0.30, metallic=0.78, specular=0.35)
    collar_mat = kit.make_solid_mat(f"Orig_{sid}_Collar", spec["primary"], roughness=0.68, metallic=0.12, double_sided=True)

    if fam in ("nami", "robin", "boa"):
        hg = spec["headgear"]
        added_regalia: list[bpy.types.Object] = []
        if hg == "dragon_wing_diadem":
            added_regalia.extend(attach_dragon_wing_diadem(arm, lm, gold_mat, glow_mat, silver_mat, prefix=f"Orig_{sid}"))
        elif hg == "cyber_visor_and_diadem":
            added_regalia.extend(kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, dark_mat, kind="cyber_visor", prefix=f"Orig_{sid}V"))
            added_regalia.extend(kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, dark_mat, kind="star_diadem", prefix=f"Orig_{sid}D"))
        else:
            added_regalia.extend(kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, dark_mat, kind=hg, prefix=f"Orig_{sid}"))

        if spec.get("collar", False):
            added_regalia.extend(attach_empress_back_collar(arm, lm, collar_mat, gold_mat, prefix=f"Orig_{sid}"))
        added_regalia.extend(
            kit.attach_sovereign_collar_and_halo(
                arm,
                lm,
                main_mat=collar_mat,
                gold_mat=gold_mat,
                glow_mat=glow_mat,
                add_collar=False,
                halo_kind=spec.get("halo", "none"),
                prefix=f"Orig_{sid}",
            )
        )
        if sid == "nami_onigashima_kunoichi":
            tripo_m = next((o for o in lm["meshes"] if "tripo" in o.name.lower()), None)
            if tripo_m is not None:
                for ro in added_regalia:
                    if "head" in ro.name.lower():
                        kit.transfer_weights_kdtree(ro, [tripo_m], k=5, fallback_bone=lm["head_bone"])
        elif sid == "boa_amazon_purple":
            # Rotate newly attached regalia +90 deg CCW around Z about skull/neck pivot so -Y front aligns to +X front!
            piv_x, piv_y = lm["cx"], 0.5 * (lm["head_min"].y + lm["head_max"].y)
            for ro in added_regalia:
                mw_r, inv_r = ro.matrix_world, ro.matrix_world.inverted()
                for v in ro.data.vertices:
                    w = mw_r @ v.co
                    dx, dy = w.x - piv_x, w.y - piv_y
                    v.co = inv_r @ Vector((piv_x - dy, piv_y + dx, w.z))
                ro.data.update()

    elif fam == "usopp_sogeking":
        # Anchor Falcon Cyber-Visor directly over eye line (z~1.640) while spiky hair crowns top of skull
        hair_png = kit.paint_hair_gradient_texture(
            os.path.join(char_work, "hair_grad.png"),
            root_hex=spec["hair_root"],
            tip_hex=spec["hair_tip"],
            halo_hex="#fef08a",
        )
        hair_mat = kit.make_tex_mat(f"Orig_{sid}_HairMat", hair_png, f"orig_{sid}_hair_tex", roughness=0.72, specular=0.16)
        kit.attach_spiky_anime_crown_hair(arm, lm, hair_mat, name=f"Orig_{sid}_Hair", style="tempest_spiky", scale_mul=1.14)
        lm_visor = dict(lm)
        lm_visor["head_min"] = Vector((lm["head_min"].x, lm["head_min"].y, 1.488))
        lm_visor["head_max"] = Vector((lm["head_max"].x, lm["head_max"].y, 1.718))
        attach_falcon_cyber_visor(arm, lm_visor, gold_mat, glow_mat, dark_mat, prefix=f"Orig_{sid}")
        kit.attach_sovereign_collar_and_halo(
            arm, lm, main_mat=collar_mat, gold_mat=gold_mat, glow_mat=glow_mat, add_collar=True, halo_kind="none", prefix=f"Orig_{sid}"
        )

    elif fam == "usopp_ranger":
        hair_png = kit.paint_hair_gradient_texture(
            os.path.join(char_work, "hair_grad.png"),
            root_hex=spec["hair_root"],
            tip_hex=spec["hair_tip"],
            halo_hex=spec["port_accent"],
        )
        hair_mat = kit.make_tex_mat(f"Orig_{sid}_HairMat", hair_png, f"orig_{sid}_hair_tex", roughness=0.72, specular=0.16)
        kit.attach_spiky_anime_crown_hair(arm, lm, hair_mat, name=f"Orig_{sid}_Hair", style="tempest_spiky", scale_mul=1.12)
        kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, dark_mat, kind="aero_goggles", prefix=f"Orig_{sid}")
        kit.attach_sovereign_collar_and_halo(
            arm, lm, main_mat=collar_mat, gold_mat=gold_mat, glow_mat=glow_mat, add_collar=True, halo_kind="none", prefix=f"Orig_{sid}"
        )

    # -------------------------------------------------------------------------
    # Crisp #141020 Inverted-Hull Manga Outlines -> Export GLB -> Cycles Portrait
    # -------------------------------------------------------------------------
    n_outlines = apply_crisp_manga_outlines(arm, lm, prefix=f"Orig_{sid}")
    n_bytes = kit.export_rigged_glb(arm, out_glb)
    cam_mode = "standard"
    if sid == "nami_onigashima_kunoichi":
        cam_mode = "kunoichi_front_right"
    elif sid == "boa_amazon_purple":
        cam_mode = "front_plus_x"
    elif sid == "usopp_sogeking":
        cam_mode = "tight_bust"
    exp_val = -0.34 if fam == "boa" else -0.18

    render_humanoid_viral_portrait(
        glb_path=out_glb,
        portrait_path=out_port,
        accent_hex=spec["port_accent"],
        secondary_hex=spec["port_secondary"],
        samples=18,
        work_dir=char_work,
        cam_mode=cam_mode,
        exposure=exp_val,
    )
    dt = time.time() - t0
    print(f"[DONE {sid}] GLB={n_bytes/1024:.0f}KB outlines={n_outlines} portrait={out_port} ({dt:.1f}s)")
    return out_glb, out_port, n_bytes


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    # Optional CLI flags: `--only id1,id2` or `--compose-only`
    only_ids: set[str] | None = None
    compose_only = False
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, tok in enumerate(extra):
            if tok == "--only" and i + 1 < len(extra):
                only_ids = {s.strip() for s in extra[i + 1].split(",") if s.strip()}
            elif tok == "--compose-only":
                compose_only = True

    t_all = time.time()
    if not compose_only or only_ids is not None:
        for idx, spec in enumerate(SPECS, 1):
            if only_ids is not None and spec["id"] not in only_ids:
                continue
            print(f"\n==================== [{idx}/{len(SPECS)}] Building {spec['id']} ====================")
            build_one_spec(spec)

    if compose_only or only_ids is None:
        qa_items = []
        for spec in SPECS:
            sid = spec["id"]
            p_path = os.path.join(PORTRAIT_OUTFIT_DIR if spec["is_outfit"] else PORTRAIT_HERO_DIR, f"{sid}.jpg")
            qa_items.append((sid, p_path))
        kit.compose_portrait_qa_grid(qa_items, QA_GRID_PATH, cols=5)
        print(f"\n[ALL COMPLETE] Batch D finished in {time.time() - t_all:.1f}s -> {QA_GRID_PATH}")


if __name__ == "__main__":
    main()
