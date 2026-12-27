#!/usr/bin/env python3
"""Studio v5 Batch Builder — Subagent E: Beasts, Alchemists, Phantoms & War-Mecha (15 GLBs + 15 Viral Portraits).

Builds 100% Original-IP, Studio-Grade High-Detail 3D Rigged Anime Heroes, Forms & Outfits
while preserving 100% of real sculpted 3D meshes, armatures, and combat animations:

  1. Poko — Linh Thú Dược Sư & Thần Thú Biến Hóa (Chopper: 6 GLBs + 6 Portraits)
     - `chopper_pre_ts`, `chopper_base`, `chopper_monster`
     - Outfits: `chopper_egghead_astro`, `chopper_samurai_armor`, `chopper_wano_monster`
  2. Magnus — Đại Tướng Cơ Giáp (Franky: 3 GLBs + 3 Portraits)
     - `franky_pre_ts`, `franky_cyborg`, `franky_general_shogun`
  3. Noctis — Linh Vương Băng Khúc (Brook: 2 GLBs + 2 Portraits)
     - `brook_pre_ts`, `brook_soul`
  4. Taidon — Hải Triều Võ Thánh (Jinbe: 1 GLB + 1 Portrait)
     - `jinbe_tide`
  5. Caelum — Bạch Ảnh Sát Thần (Rob Lucci: 3 GLBs + 3 Portraits)
     - `lucci_base`, `lucci_hybrid`, `lucci_awakened`

NEVER touches live production directories (`dist/`, `public/models/heroes/`, `public/models/outfits/`,
`public/assets/portraits/`, `public/specs/model_manifest.json`).
"""

from __future__ import annotations

import json
import math
import os
import sys
from typing import Callable

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

ROOT_DIR = kit.ROOT_DIR
WORK_DIR = "/tmp/v5_batch_beasts_mecha"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_beasts_mecha.png"
PORTRAIT_SAMPLES = 18


# =============================================================================
# Scene & Rig Helpers (Scale-Safe, 3D->UV Polygon Masking & Custom Framing)
# =============================================================================

def import_source_scene(filename: str, is_outfit: bool = False) -> tuple[bpy.types.Object, dict]:
    """Import source GLB, remove stray Icospheres, normalize 0.01 FBX root containers if tiny, and extract landmarks."""
    src_path = kit.resolve_source_glb(filename, is_outfit=is_outfit)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None:
        arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    # Normalize Sketchfab 0.01-cm container empties (`chopper_monster`, `chopper_wano_monster`, `brook_pre_ts`)
    # so world height is in standard meters while keeping 100% of bone local actions untouched!
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    raw_h = max(p.z for p in pts) - min(p.z for p in pts)
    if raw_h < 0.20:
        sf = bpy.data.objects.get("Sketchfab_model")
        if sf is not None:
            sf.scale = (100.0, 100.0, 100.0)
            bpy.context.view_layer.update()

    lm = safe_discover_landmarks(arm)
    return arm, lm


def safe_discover_landmarks(arm: bpy.types.Object) -> dict:
    """Scale-safe & hunched-pose-safe rig landmark detector."""
    bpy.context.view_layer.update()
    meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and "outline" not in o.name.lower() and not o.name.startswith("Icosphere")
    ]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    H = max(0.02, mx.z - mn.z)
    cx = 0.5 * (mn.x + mx.x)

    head_bn = kit.find_bone_name(arm, ["Head_Face", "Bip001 Head", "Head", "mixamorig:Head", "head_0", "neck"])
    neck_bn = kit.find_bone_name(arm, ["Head_Neck", "Bip001 Neck", "Neck", "mixamorig:Neck", head_bn])
    chest_bn = kit.find_bone_name(arm, ["Body_Chest", "Bip001 Spine1", "Spine2", "UpperChest", "Chest", "Spine1", "Body_Belly", "Spine"])
    pelvis_bn = kit.find_bone_name(arm, ["Body_Pelvis", "Bip001 Pelvis", "Hips", "Pelvis", "Root", chest_bn])

    head_p = arm.matrix_world @ arm.data.bones[head_bn].head_local
    neck_p = arm.matrix_world @ arm.data.bones[neck_bn].head_local
    chest_p = arm.matrix_world @ arm.data.bones[chest_bn].head_local
    pelvis_p = arm.matrix_world @ arm.data.bones[pelvis_bn].head_local

    h_z0 = max(mn.z + H * 0.68, head_p.z - H * 0.06)
    h_pts = [p for p in pts if p.z >= h_z0 and abs(p.x - head_p.x) <= H * 0.18]
    if len(h_pts) < 12:
        h_pts = [p for p in pts if p.z >= mn.z + H * 0.72]
    if len(h_pts) < 4:
        h_pts = pts
    h_mn = Vector((min(p.x for p in h_pts), min(p.y for p in h_pts), min(p.z for p in h_pts)))
    h_mx = Vector((max(p.x for p in h_pts), max(p.y for p in h_pts), max(p.z for p in h_pts)))

    return {
        "bbox_min": mn,
        "bbox_max": mx,
        "height": H,
        "cx": head_p.x if abs(head_p.x - cx) < H * 0.12 else cx,
        "head_bone": head_bn,
        "neck_bone": neck_bn,
        "chest_bone": chest_bn,
        "pelvis_bone": pelvis_bn,
        "head_pos": head_p,
        "neck_pos": neck_p,
        "chest_pos": chest_p,
        "pelvis_pos": pelvis_p,
        "head_min": h_mn,
        "head_max": h_mx,
        "meshes": meshes,
    }


def override_head_box(lm: dict, h_mn: Vector, h_mx: Vector) -> dict:
    out = dict(lm)
    out["head_min"] = h_mn.copy()
    out["head_max"] = h_mx.copy()
    return out


def mesh_world_bbox(obj: bpy.types.Object) -> tuple[Vector, Vector]:
    mw = obj.matrix_world
    pts = [mw @ v.co for v in obj.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def poly_uv_mask_pil(
    obj_preds: list[tuple[bpy.types.Object, Callable | None]],
    w: int = 2048,
    h: int = 2048,
    grow: int = 4,
) -> np.ndarray:
    """Rasterize selected 3D polygons into PIL UV space (row 0 = top, row h-1 = bottom)."""
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None or o.type != "MESH" or o.data.uv_layers.active is None:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        polys = me.polygons
        mw = o.matrix_world
        for tri in me.loop_triangles:
            poly = polys[tri.polygon_index]
            if pred is not None and not pred(o, poly, mw @ poly.center):
                continue
            p = np.array([(uv[i].uv.x % 1.0 * w, (1.0 - (uv[i].uv.y % 1.0)) * h) for i in tri.loops])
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


def save_img_to_disk(img: bpy.types.Image, out_png: str) -> bool:
    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    img.filepath_raw = out_png
    img.file_format = "PNG"
    try:
        img.save()
        return os.path.exists(out_png)
    except Exception:
        return False


def replace_image_in_materials(old_img: bpy.types.Image, new_png: str, new_name: str, min_roughness: float = 0.78) -> bpy.types.Image:
    new_img = kit.load_packed_image(new_png, new_name)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for nd in mat.node_tree.nodes:
            if nd.type == "TEX_IMAGE" and nd.image == old_img:
                nd.image = new_img
            elif nd.type == "BSDF_PRINCIPLED":
                nd.inputs["Roughness"].default_value = max(min_roughness, float(nd.inputs["Roughness"].default_value))
                if "Specular IOR Level" in nd.inputs:
                    nd.inputs["Specular IOR Level"].default_value = min(0.14, float(nd.inputs["Specular IOR Level"].default_value))
    return new_img


def add_outlines_to_objects(objs: list[bpy.types.Object], arm: bpy.types.Object, H: float, prefix: str) -> None:
    has_existing_outline = any(o.type == "MESH" and "outline" in o.name.lower() for o in bpy.data.objects)
    outline_mat = kit.make_solid_mat(
        f"{prefix}_InkOutline",
        "#141020",
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
        backface_culling=True,
    )
    thick = max(0.0018, min(0.0055, H * 0.0016))
    targets = objs if has_existing_outline else [
        o for o in bpy.data.objects
        if o.type == "MESH" and "outline" not in o.name.lower() and not o.name.startswith("Icosphere")
    ]
    for o in list(targets):
        if o is None or o.type != "MESH":
            continue
        # Skip tiny glowing gems/eyes from getting heavy outlines
        if "glow" in o.name.lower() and len(o.data.polygons) < 400:
            continue
        kit.add_inverted_hull_outline(o, thick, outline_mat, arm, max_polys=36000)


# =============================================================================
# Bespoke 3D Sculpted Modules: Poko Crystal Antlers & Magnus Mech Waist Cuirass
# =============================================================================

def attach_poko_crystal_antlers_and_crown(
    arm: bpy.types.Object,
    lm_head: dict,
    gold_mat: bpy.types.Material,
    crystal_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    prefix: str = "Orig_Poko",
    antler_scale: float = 1.0,
    with_star_diadem: bool = True,
) -> list[bpy.types.Object]:
    """Sculpt branched Glowing Cyan-Gold Crystal Antlers + Forehead Star Diadem onto Poko's head bone."""
    h_mn, h_mx = lm_head["head_min"], lm_head["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.06, (h_mx.x - h_mn.x) * 0.50)
    hd = max(0.06, (h_mx.y - h_mn.y) * 0.50)
    hh = max(0.08, h_mx.z - h_mn.z)

    crown_z = h_mn.z + hh * 0.72
    created: list[bpy.types.Object] = []

    bm_g = bmesh.new()
    bm_c = bmesh.new()
    bm_d = bmesh.new()

    if with_star_diadem:
        # Forehead golden alchemist circlet arc + 4-point glowing star crystal medallion
        arc_pts = [
            Vector((cx + hw * 1.03 * math.sin(a), cy - hd * 1.03 * math.cos(a), crown_z + hh * 0.04 * math.cos(a * 1.5)))
            for a in (math.radians(d) for d in range(-96, 97, 12))
        ]
        kit.add_tube(bm_g, arc_pts, [hw * 0.048] * len(arc_pts), n_sides=8, cap_ends=True)
        fc = Vector((cx, cy - hd * 1.07, crown_z + hh * 0.05))
        kit.add_tube(bm_g, [fc - Vector((0, 0, hh * 0.10)), fc + Vector((0, -hw * 0.03, hh * 0.18))], [hw * 0.085, hw * 0.015], n_sides=6, cap_ends=True)
        kit.add_tube(bm_g, [fc - Vector((hw * 0.14, 0, 0)), fc + Vector((hw * 0.14, 0, 0))], [hw * 0.02, hw * 0.02], n_sides=6, cap_ends=True)
        kit.add_ellipsoid(bm_c, fc + Vector((0, -hw * 0.03, hh * 0.02)), Vector((hw * 0.10, hw * 0.055, hh * 0.085)), u_seg=12, v_seg=8)

    # Twin Branched Glowing Crystal Antlers sweeping majestically up and out!
    sc = antler_scale
    for s in (-1, 1):
        root = Vector((cx + s * hw * 0.78, cy - hd * 0.18, crown_z + hh * 0.08))
        mid = Vector((cx + s * hw * (1.28 * sc), cy - hd * 0.04, crown_z + hh * (0.46 * sc)))
        tip = Vector((cx + s * hw * (1.58 * sc), cy + hd * 0.22, crown_z + hh * (1.02 * sc)))
        beam = kit.catmull_rom([root, mid, tip], 4)
        nb = len(beam)
        # Golden rune collar at base of each crystal antler
        kit.add_tube(
            bm_g,
            beam[: max(2, nb // 3)],
            [hw * 0.14 * sc * (1.0 - 0.25 * (i / max(1, nb // 3))) for i in range(max(2, nb // 3))],
            n_sides=8,
            cap_ends=True,
        )
        # Main faceted crystal beam (6-sided hexagonal crystal prism!)
        kit.add_tube(
            bm_c,
            beam,
            [hw * 0.115 * sc * (1.0 - 0.86 * (i / float(nb - 1))) for i in range(nb)],
            n_sides=6,
            cap_ends=True,
        )
        # Forward brow crystal tine
        tine1 = kit.catmull_rom([
            beam[nb // 3],
            beam[nb // 3] + Vector((s * hw * 0.22 * sc, -hd * 0.26 * sc, hh * 0.24 * sc)),
            beam[nb // 3] + Vector((s * hw * 0.30 * sc, -hd * 0.34 * sc, hh * 0.50 * sc)),
        ], 3)
        kit.add_tube(
            bm_c,
            tine1,
            [hw * 0.078 * sc * (1.0 - 0.85 * (i / float(len(tine1) - 1))) for i in range(len(tine1))],
            n_sides=6,
            cap_ends=True,
        )
        # Upper crown crystal tine
        tine2 = kit.catmull_rom([
            beam[(2 * nb) // 3],
            beam[(2 * nb) // 3] + Vector((s * hw * 0.10 * sc, -hd * 0.08 * sc, hh * 0.26 * sc)),
            beam[(2 * nb) // 3] + Vector((-s * hw * 0.04 * sc, -hd * 0.10 * sc, hh * 0.52 * sc)),
        ], 3)
        kit.add_tube(
            bm_c,
            tine2,
            [hw * 0.068 * sc * (1.0 - 0.86 * (i / float(len(tine2) - 1))) for i in range(len(tine2))],
            n_sides=6,
            cap_ends=True,
        )

    for nm_s, bm_s, mat_s in (
        (f"{prefix}_CrownGold", bm_g, gold_mat),
        (f"{prefix}_CrystalAntlers", bm_c, crystal_mat),
        (f"{prefix}_CrownDark", bm_d, dark_mat),
    ):
        if len(bm_s.faces) > 0:
            o = kit.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=False if "Crystal" in nm_s else True)
            kit.assign_single_bone_weight(o, lm_head["head_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_magnus_mech_waist_cuirass(
    arm: bpy.types.Object,
    lm: dict,
    pelvis_min: Vector,
    pelvis_max: Vector,
    obsidian_mat: bpy.types.Material,
    crimson_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    cyan_glow_mat: bpy.types.Material,
    prefix: str = "Orig_Magnus",
) -> list[bpy.types.Object]:
    """Build 3D Sculpted Armored Mech Waist-Tassets & Belt Cuirass around `pelvis_bone` (100% covers speedo!)."""
    cx = lm["cx"]
    cy = 0.5 * (pelvis_min.y + pelvis_max.y)
    rx = max(0.14, (pelvis_max.x - pelvis_min.x) * 0.54)
    ry = max(0.11, (pelvis_max.y - pelvis_min.y) * 0.56)
    z_bot = pelvis_min.z
    z_top = pelvis_max.z
    hz = max(0.14, z_top - z_bot)
    z_mid = 0.5 * (z_bot + z_top)

    bm_obs = bmesh.new()
    bm_crm = bmesh.new()
    bm_gld = bmesh.new()
    bm_glw = bmesh.new()

    # 1. Full 360-degree Armored Titanium-Obsidian Pelvis Girdle Shell (covers entire speedo front/sides/back)
    n_seg = 24
    rings_z = [
        (z_bot + hz * 0.08, 0.88, 0.88),
        (z_bot + hz * 0.42, 1.04, 1.03),
        (z_bot + hz * 0.78, 1.08, 1.05),
        (z_top + hz * 0.05, 1.03, 1.01),
    ]
    ring_verts = []
    for rz, sx, sy in rings_z:
        rv = []
        for k in range(n_seg):
            a = 2.0 * math.pi * k / n_seg
            rv.append(bm_obs.verts.new(Vector((cx + rx * sx * math.cos(a), cy + ry * sy * math.sin(a), rz))))
        ring_verts.append(rv)
    for r_i in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[r_i], ring_verts[r_i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm_obs.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    # Cap top & bottom of pelvis armor shell so it is 100% solid watertight armor
    bm_obs.faces.new(list(reversed(ring_verts[0])))
    bm_obs.faces.new(ring_verts[-1])

    # Upper & lower gold mech belt trim rings
    belt_pts = [
        Vector((cx + rx * 1.09 * math.cos(2 * math.pi * k / n_seg), cy + ry * 1.06 * math.sin(2 * math.pi * k / n_seg), z_top + hz * 0.01))
        for k in range(n_seg)
    ]
    kit.add_tube(bm_gld, belt_pts, [hz * 0.055] * n_seg, n_sides=8, closed=True)

    # 2. Front Armored Codpiece / Center Tasset Apron + Glowing Cyan Hexagonal Aether Reactor Core
    kit.add_bevel_box_bm(
        bm_obs,
        Vector((cx, cy - ry * 1.02, z_mid - hz * 0.14)),
        (rx * 0.56, ry * 0.34, hz * 0.92),
        bevel=hz * 0.06,
        rot_euler=(math.radians(6), 0.0, 0.0),
    )
    kit.add_bevel_box_bm(
        bm_crm,
        Vector((cx, cy - ry * 1.12, z_mid - hz * 0.22)),
        (rx * 0.42, ry * 0.18, hz * 0.62),
        bevel=hz * 0.04,
        rot_euler=(math.radians(8), 0.0, 0.0),
    )
    # Belt Buckle Gold Frame + Glowing Sky-Cyan Reactor Core
    buckle_c = Vector((cx, cy - ry * 1.15, z_top - hz * 0.10))
    kit.add_bevel_box_bm(bm_gld, buckle_c, (rx * 0.44, ry * 0.18, hz * 0.34), bevel=hz * 0.04)
    kit.add_ellipsoid(bm_glw, buckle_c + Vector((0, -ry * 0.08, 0)), Vector((rx * 0.15, ry * 0.08, hz * 0.13)), u_seg=14, v_seg=10)

    #Rear armored thruster skirt plate
    kit.add_bevel_box_bm(
        bm_crm,
        Vector((cx, cy + ry * 1.05, z_mid - hz * 0.08)),
        (rx * 0.92, ry * 0.26, hz * 0.78),
        bevel=hz * 0.05,
        rot_euler=(math.radians(-10), 0.0, 0.0),
    )

    # 3. Twin Layered Articulated Side Hip/Thigh Mech Tassets (Left & Right)
    for s in (-1, 1):
        # Upper hip crimson-armored tasset plate
        kit.add_bevel_box_bm(
            bm_crm,
            Vector((cx + s * rx * 1.08, cy - ry * 0.06, z_mid + hz * 0.02)),
            (rx * 0.24, ry * 1.18, hz * 0.66),
            bevel=hz * 0.05,
            rot_euler=(0.0, s * math.radians(-14), 0.0),
        )
        # Lower overlapping obsidian-titanium thigh-guard tasset plate
        kit.add_bevel_box_bm(
            bm_obs,
            Vector((cx + s * rx * 1.16, cy - ry * 0.04, z_bot - hz * 0.24)),
            (rx * 0.20, ry * 1.06, hz * 0.68),
            bevel=hz * 0.045,
            rot_euler=(0.0, s * math.radians(-18), 0.0),
        )
        # Gold trim bar + cyan reactor vent on each side tasset
        kit.add_bevel_box_bm(
            bm_gld,
            Vector((cx + s * rx * 1.21, cy - ry * 0.06, z_mid + hz * 0.06)),
            (rx * 0.07, ry * 0.88, hz * 0.12),
            bevel=hz * 0.02,
            rot_euler=(0.0, s * math.radians(-14), 0.0),
        )
        kit.add_bevel_box_bm(
            bm_glw,
            Vector((cx + s * rx * 1.23, cy - ry * 0.10, z_mid - hz * 0.10)),
            (rx * 0.06, ry * 0.52, hz * 0.08),
            bevel=hz * 0.015,
            rot_euler=(0.0, s * math.radians(-15), 0.0),
        )

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s in (
        (f"{prefix}_MechWaistObsidian", bm_obs, obsidian_mat),
        (f"{prefix}_MechWaistCrimson", bm_crm, crimson_mat),
        (f"{prefix}_MechWaistGold", bm_gld, gold_mat),
        (f"{prefix}_MechWaistGlow", bm_glw, cyan_glow_mat),
    ):
        if len(bm_s.faces) > 0:
            o = kit.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            kit.assign_single_bone_weight(o, lm["pelvis_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


# =============================================================================
# Portrait Renderer Wrapper (Supports Heroic Bust, Chibi Full-Char & Wide Taidon)
# =============================================================================

def render_custom_viral_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    framing_mode: str = "bust",
    samples: int = PORTRAIT_SAMPLES,
    work_dir: str | None = None,
) -> None:
    """Cycles 512x640 viral anime portrait renderer matching `orig_studio_v5_kit` style with exact framing control."""
    if framing_mode == "standard":
        kit.render_viral_anime_portrait(
            glb_path=glb_path,
            portrait_path=portrait_path,
            accent_hex=accent_hex,
            secondary_hex=secondary_hex,
            samples=samples,
            work_dir=work_dir,
        )
        return

    wdir = work_dir or os.path.join(WORK_DIR, "portrait_tmp")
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
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    pts: list[Vector] = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    W_char = max(0.15, mx.x - mn.x)
    H_char = max(0.20, mx.z - mn.z)
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    if framing_mode == "chibi":
        # Chibi Spirit-Fawn Poko: frame head/crystal antlers + cute face + alchemist outfit cleanly!
        tgt = Vector((cx, cy - H_char * 0.04, mn.z + H_char * 0.55))
        bust_span = max(H_char * 0.84, W_char * 0.68)
        dist = bust_span * 1.54
        loc = Vector((tgt.x - dist * 0.18, tgt.y - dist * 0.98, tgt.z + H_char * 0.04))
        lens = 54.0
    elif framing_mode == "colossus":
        # Hunched Behemoth Poko / Awakened Beast: frame roaring face, runic horns, mane & shoulders!
        upper_pts = [p for p in pts if p.z >= mn.z + H_char * 0.52]
        ux = sum(p.x for p in upper_pts) / len(upper_pts) if upper_pts else cx
        uy = sum(p.y for p in upper_pts) / len(upper_pts) if upper_pts else cy
        tgt = Vector((0.65 * ux + 0.35 * cx, 0.70 * uy + 0.30 * cy, mx.z - H_char * 0.25))
        bust_span = max(H_char * 0.60, min(W_char * 0.75, H_char * 0.88))
        dist = bust_span * 1.58
        loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_char * 0.02))
        lens = 54.0
    elif framing_mode == "taidon_bust":
        # Taidon's sculpt faces 3/4 toward (+X, -Y); place camera along (+X, -Y) for heroic front-3/4 bust!
        tgt = Vector((cx + W_char * 0.06, cy - H_char * 0.04, mx.z - H_char * 0.25))
        bust_span = H_char * 0.60
        dist = bust_span * 1.55
        loc = Vector((tgt.x + dist * 0.64, tgt.y - dist * 0.77, tgt.z + H_char * 0.03))
        lens = 56.0
    else:  # "heroic_bust" (for Mecha Magnus, Noctis, Caelum)
        core_pts = [p for p in pts if p.z >= mn.z + H_char * 0.58 and abs(p.y) <= H_char * 0.45]
        if len(core_pts) < 20:
            core_pts = [p for p in pts if p.z >= mn.z + H_char * 0.58]
        ux = sum(p.x for p in core_pts) / len(core_pts) if core_pts else cx
        uy = sum(p.y for p in core_pts) / len(core_pts) if core_pts else cy
        tgt = Vector((0.70 * ux + 0.30 * cx, 0.75 * uy + 0.25 * cy, mx.z - H_char * 0.24))
        bust_span = max(H_char * 0.58, min(W_char * 0.74, H_char * 0.86))
        dist = bust_span * 1.56
        loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_char * 0.02))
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

    scale_e = max(0.8, (dist / 2.2) ** 2)
    add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, H_char * 0.45)), 200.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, H_char * 0.12)),  96.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, H_char * 0.42)), 215.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, H_char * 0.32)), 168.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    rgba_png = os.path.join(wdir, f"fg_{os.path.splitext(os.path.basename(portrait_path))[0]}.png")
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
    if y_min > int(PH * 0.15) or y_min < int(PH * 0.01):
        shift_y = int(PH * 0.055) - y_min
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
# 1. POKO — Linh Thú Dược Sư & Thần Thú Biến Hóa (Chopper: 6 GLBs + 6 Portraits)
# =============================================================================

def paint_poko_textures(
    prefix: str,
    fur_hex: str,
    hood_main_hex: str,
    hood_sec_hex: str,
    trim_gold_hex: str,
    erase_boxes: list[tuple[float, float, float, float, float, float, float, float]],
    draw_star_uv: tuple[float, float] | None = None,
    is_pre_ts: bool = False,
    is_base_chibi: bool = False,
) -> None:
    """2K->1K Poko Texture Atelier (`preserve_skin=False`):
    100% strips every pink/blue 'X' hat & backpack mark, recolors fur into Astral Spirit-Fawn /
    Primal Behemoth fur, and repaints hat/hood/clothes into Royal Alchemist / Samurai / Cyber regalia!
    Each erase box is `(x0, y0, x1, y1, sx0, sy0, sx1, sy1)` where `(sx0..sx1, sy0..sy1)` is the clean sample patch!
    """
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)
    boxes_json = json.dumps(erase_boxes)
    star_json = json.dumps(draw_star_uv)

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4 or "orig_" in img.name.lower():
            continue
        src_p = os.path.join(wdir, f"src_{idx}.png")
        dst_p = os.path.join(wdir, f"dst_{idx}.png")
        if not save_img_to_disk(img, src_p):
            continue

        kit.run_pil(f"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

# 1. Cleanly erase every 'X' mark box using an explicit clean neighbor sample region!
boxes = json.loads({boxes_json!r})
arr0 = np.asarray(im, dtype=np.float32)
for x0, y0, x1, y1, sx0, sy0, sx1, sy1 in boxes:
    ix0, iy0 = max(0, int(x0 * W)), max(0, int(y0 * W))
    ix1, iy1 = min(W, int(x1 * W)), min(W, int(y1 * W))
    isx0, isy0 = max(0, int(sx0 * W)), max(0, int(sy0 * W))
    isx1, isy1 = min(W, int(sx1 * W)), min(W, int(sy1 * W))
    samp = arr0[isy0:isy1, isx0:isx1, :3].reshape(-1, 3)
    fill_rgb = tuple(int(round(c)) for c in (np.median(samp, axis=0) if len(samp) > 4 else np.array([220, 80, 125])))
    m = Image.new("L", (W, W), 0)
    ImageDraw.Draw(m).rectangle([(ix0, iy0), (ix1, iy1)], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(8))
    im.paste(Image.new("RGBA", (W, W), fill_rgb + (255,)), (0, 0), m)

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

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

c_fur = hv({fur_hex!r})
c_h1  = hv({hood_main_hex!r})
c_h2  = hv({hood_sec_hex!r})
c_gld = hv({trim_gold_hex!r})

yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
is_ink = lum < 0.11
is_eye_white = (lum > 0.87) & (sat < 0.09)
# Preserve Poko Pre-TS dark glossy eye quadrant (top-right x>=0.73, y<=0.25) 100% crisp!
is_protected_eye = ({is_pre_ts!r}) & (xx >= 0.73) & (yy <= 0.25)
edit = (~is_ink) & (~is_eye_white) & (~is_protected_eye)

# Strict pink/magenta/red hat filter (`sat >= 0.34 & lum >= 0.26`) so dark brown DXT-compressed fur (`hue 11..52`) NEVER jitters into red!
m_pink_red = edit & ((hue >= 312.0) | (hue < 11.0)) & (sat >= 0.34) & (lum >= 0.26)
# Keep chibi Poko's cute open-mouth tongue warm coral-pink on face UV quadrant (x<=0.50, y>=0.50)!
m_tongue = ({is_base_chibi!r}) & m_pink_red & (xx <= 0.50) & (yy >= 0.50)
m_pink_red = m_pink_red & (~m_tongue)

m_fur = edit & (~m_pink_red) & (~m_tongue) & (hue >= 11.0) & (hue < 52.0) & (sat >= 0.10) & (sat <= 0.78)
m_gold = edit & (~m_fur) & (~m_pink_red) & (~m_tongue) & (hue >= 48.0) & (hue <= 95.0) & (sat >= 0.26)
m_blue_cool = edit & (~m_fur) & (~m_gold) & (~m_pink_red) & (~m_tongue) & (sat >= 0.16)
m_neut = edit & (~m_fur) & (~m_gold) & (~m_pink_red) & (~m_tongue) & (~m_blue_cool)

out = rgb.copy()

def tint(mask, col, contrast=0.78, lift=0.0):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 56)), 0.16)
    sh = np.clip(rl / ref, 0.36, 1.32)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    out[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

tint(m_fur, c_fur, contrast=0.74, lift=0.03)
tint(m_pink_red, c_h1, contrast=0.80)
tint(m_tongue, hv("#f472b6"), contrast=0.65, lift=0.05)
tint(m_blue_cool, c_h2, contrast=0.80)
tint(m_gold, c_gld, contrast=0.84, lift=0.04)

m_light_n = m_neut & (lum >= 0.52)
m_dark_n  = m_neut & (lum < 0.52)
tint(m_light_n, np.clip(0.70 * np.ones(3, dtype=np.float32) + 0.30 * c_gld, 0.0, 1.0), contrast=0.70)
tint(m_dark_n,  np.clip(0.68 * c_h2 + 0.08 * np.ones(3, dtype=np.float32), 0.0, 1.0), contrast=0.78)

res_im = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")

# Optional: paint crisp Original-IP 4-point Golden-Cyan Astral Alchemist Star Medallion on hood front!
star_uv = json.loads({star_json!r})
if star_uv is not None:
    sx, sy = int(star_uv[0] * W), int(star_uv[1] * W)
    dr = ImageDraw.Draw(res_im)
    r_out = int(W * 0.036)
    r_in  = int(W * 0.012)
    g255 = tuple(int(c * 255) for c in c_gld) + (255,)
    dr.ellipse([(sx - r_out - 8, sy - r_out - 8), (sx + r_out + 8, sy + r_out + 8)], outline=g255, width=6)
    pts = [
        (sx, sy - r_out), (sx + r_in, sy - r_in),
        (sx + r_out, sy), (sx + r_in, sy + r_in),
        (sx, sy + r_out), (sx - r_in, sy + r_in),
        (sx - r_out, sy), (sx - r_in, sy - r_in),
    ]
    dr.polygon(pts, fill=g255)
    rc = int(W * 0.011)
    dr.polygon([(sx, sy - rc), (sx + rc, sy), (sx, sy + rc), (sx - rc, sy)], fill=(103, 232, 249, 255))

res_im.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
        replace_image_in_materials(img, dst_p, f"orig_{prefix}_tex_{idx}")


def build_poko_variant(
    src_file: str,
    is_outfit: bool,
    out_glb: str,
    out_portrait: str,
    prefix: str,
    fur_hex: str,
    hood_main_hex: str,
    hood_sec_hex: str,
    trim_gold_hex: str,
    crystal_hex: str,
    accent_hex: str,
    secondary_hex: str,
    is_monster: bool = False,
) -> tuple[str, str]:
    arm, lm = import_source_scene(src_file, is_outfit=is_outfit)

    if src_file == "chopper_pre_ts.glb":
        # Flatten entire pink/white hat region (0.00..0.74, 0.00..0.625) to uniform pink so 3D 'X' faces have ZERO contrast!
        erase_boxes = [(0.000, 0.000, 0.740, 0.625, 0.04, 0.42, 0.20, 0.58)]
        star_uv = (0.125, 0.480)
        lm_head = override_head_box(
            lm,
            Vector((lm["cx"] - 0.25, -0.25, 0.64)),
            Vector((lm["cx"] + 0.25, 0.16, 1.00)),
        )
    elif is_monster:
        # Erase BOTH the hat white 'X' at (0.47..0.65, 0.74..0.90) AND backpack 'X' at (0.00..0.14, 0.85..0.98)!
        erase_boxes = [
            (0.470, 0.740, 0.650, 0.900, 0.415, 0.800, 0.465, 0.920),
            (0.004, 0.852, 0.138, 0.978, 0.015, 0.945, 0.120, 0.985),
        ]
        star_uv = None
        # Also flatten the little cylindrical top-hat dome above `z = 3.74` on `Object_9` into a sleek Runic Crown Circlet!
        body_m = bpy.data.objects.get("Object_9")
        if body_m is not None:
            mwb = body_m.matrix_world
            invb = mwb.inverted()
            for v in body_m.data.vertices:
                wp = mwb @ v.co
                if wp.z > 3.73 and abs(wp.x) < 0.21 and -0.82 < wp.y < -0.32:
                    wp.z = 3.73 + (wp.z - 3.73) * 0.12
                    v.co = invb @ wp
            body_m.data.update()
        face_obj = bpy.data.objects.get("Object_7")
        if face_obj is not None:
            fmn, fmx = mesh_world_bbox(face_obj)
            lm_head = override_head_box(
                lm,
                Vector((fmn.x - 0.03, fmn.y + 0.02, fmn.z)),
                Vector((fmx.x + 0.03, fmx.y + 0.08, fmx.z + 0.06)),
            )
        else:
            lm_head = lm
    else:
        # chopper_base, chopper_egghead_astro, chopper_samurai_armor: sample ONLY inside helmet UV (x > 0.58)!
        erase_boxes = [
            (0.436, 0.158, 0.570, 0.320, 0.585, 0.180, 0.665, 0.300),
            (0.912, 0.525, 1.000, 0.648, 0.850, 0.540, 0.905, 0.630),
            (0.000, 0.525, 0.058, 0.648, 0.850, 0.540, 0.905, 0.630),
        ]
        star_uv = (0.502, 0.240)
        face_obj = bpy.data.objects.get("Object_9")
        if face_obj is not None:
            fmn, fmx = mesh_world_bbox(face_obj)
            lm_head = override_head_box(
                lm,
                Vector((fmn.x - 0.04, fmn.y - 0.05, fmn.z + 0.05)),
                Vector((fmx.x + 0.04, fmx.y - 0.06, fmx.z + 0.24)),
            )
        else:
            lm_head = lm

    paint_poko_textures(
        prefix,
        fur_hex,
        hood_main_hex,
        hood_sec_hex,
        trim_gold_hex,
        erase_boxes,
        draw_star_uv=star_uv,
        is_pre_ts=(src_file == "chopper_pre_ts.glb"),
        is_base_chibi=(not is_monster and src_file != "chopper_pre_ts.glb"),
    )

    # Restyle outfit-specific procedural materials cleanly
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        mn_l = mat.name.lower()
        if "holocyan" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#38bdf8")
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = kit.hex_lin("#38bdf8")
                bsdf.inputs["Emission Strength"].default_value = 1.9
        elif "headsetpod" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#f8fafc")
            bsdf.inputs["Metallic"].default_value = 0.35
        elif "kabutogold" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#f59e0b")
            bsdf.inputs["Metallic"].default_value = 0.65
            bsdf.inputs["Roughness"].default_value = 0.32
        elif "crimsonsode" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#b91c1c")
        elif "awakenedclouda" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#38bdf8")
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = kit.hex_lin("#38bdf8")
                bsdf.inputs["Emission Strength"].default_value = 1.3
        elif "awakenedcloudb" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#facc15")
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = kit.hex_lin("#f59e0b")
                bsdf.inputs["Emission Strength"].default_value = 1.1
        elif "wanomanea" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#1e3a8a")
        elif "wanomaneb" in mn_l:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin("#d97706")

    gold_mat = kit.make_solid_mat(f"{prefix}_Gold", trim_gold_hex, roughness=0.34, metallic=0.68)
    crys_mat = kit.make_solid_mat(
        f"{prefix}_Crystal",
        crystal_hex,
        roughness=0.22,
        metallic=0.15,
        emission_hex=crystal_hex,
        emission_strength=1.45,
    )
    dark_mat = kit.make_solid_mat(f"{prefix}_Obsidian", "#17132a", roughness=0.52, metallic=0.25)
    hood_mat = kit.make_solid_mat(f"{prefix}_Hood", hood_main_hex, roughness=0.72)

    new_objs: list[bpy.types.Object] = []
    if is_monster:
        # Colossal Primal Runic Behemoth / Celestial Guardian Behemoth:
        # Sculpted glowing golden runic horns (`dragon_horns`) + floating back thunder-ring halo (`thunder_ring`)!
        new_objs.extend(
            kit.attach_headgear_crest_or_visor(
                arm, lm_head, gold_mat, crys_mat, gold_mat, kind="dragon_horns", prefix=prefix
            )
        )
        new_objs.extend(
            kit.attach_sovereign_collar_and_halo(
                arm, lm, hood_mat, gold_mat, crys_mat, add_collar=False, halo_kind="thunder_ring", prefix=prefix
            )
        )
    else:
        with_diadem = src_file != "chopper_samurai_armor.glb"  # Samurai already has grand gold Kabuto Maedate crest
        ant_sc = 0.88 if src_file == "chopper_samurai_armor.glb" else 1.02
        new_objs.extend(
            attach_poko_crystal_antlers_and_crown(
                arm,
                lm_head,
                gold_mat,
                crys_mat,
                dark_mat,
                prefix=prefix,
                antler_scale=ant_sc,
                with_star_diadem=with_diadem,
            )
        )
        if src_file == "chopper_base.glb":
            new_objs.extend(
                kit.attach_sovereign_collar_and_halo(
                    arm, lm, hood_mat, gold_mat, crys_mat, add_collar=False, halo_kind="star_crest", prefix=prefix
                )
            )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex=accent_hex,
        secondary_hex=secondary_hex,
        framing_mode="colossus" if is_monster else "chibi",
        samples=PORTRAIT_SAMPLES,
        work_dir=os.path.join(WORK_DIR, prefix),
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


# =============================================================================
# 2. MAGNUS — Đại Tướng Cơ Giáp (Franky: 3 GLBs + 3 Portraits)
# =============================================================================

def build_magnus_pre_ts() -> tuple[str, str]:
    prefix = "magnus_pre_ts"
    out_glb = os.path.join(ROOT_DIR, "public/models/heroes_orig/franky_pre_ts.glb")
    out_portrait = os.path.join(ROOT_DIR, "public/assets/portraits_orig/franky_pre_ts.jpg")
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene("franky_pre_ts.glb", is_outfit=False)

    # Restyle textures:
    # - `Mesh_0888` (blue pompadour) -> Brushed Platinum-Silver & Cyan-Gold Aether Crest
    # - `franky_body_prets` -> erase blue forearm star `(0.73, 0.66, 0.89, 0.83)` & recolor red speedo / Hawaiian shirt
    #   into Armored Titanium-Obsidian, Crimson & Glowing Cyan Aether-Forge Armor while preserving face/chest skin!
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        src_p = os.path.join(wdir, f"src_{idx}.png")
        dst_p = os.path.join(wdir, f"dst_{idx}.png")
        if not save_img_to_disk(img, src_p):
            continue
        inl = img.name.lower()
        if "0888" in inl:
            # Hair texture -> sleek silver-platinum w/ glowing cyan-gold gradient!
            kit.paint_hair_gradient_texture(dst_p, "#cbd5e1", "#06b6d4", halo_hex="#f59e0b")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_hair")
        elif "body_prets" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr0 = np.asarray(im, dtype=np.float32)

# Erase blue forearm star at (0.73..0.89, 0.66..0.83) using surrounding forearm tone -> then convert forearm & speedo to mech armor!
m_star = Image.new("L", (W, W), 0)
ImageDraw.Draw(m_star).rectangle([(int(0.72*W), int(0.65*W)), (int(0.90*W), int(0.84*W))], fill=255)
m_star = m_star.filter(ImageFilter.GaussianBlur(10))
im.paste(Image.new("RGBA", (W, W), (34, 44, 64, 255)), (0, 0), m_star)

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

yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
# Forearm quadrant (x >= 0.68, y >= 0.50) becomes sleek Titanium-Obsidian Cyber Gauntlets!
is_forearm_uv = (xx >= 0.68) & (yy >= 0.48)

is_skin = (
    (~is_forearm_uv)
    & (hue >= 11.0) & (hue <= 44.0)
    & (sat >= 0.14) & (sat <= 0.62)
    & (lum >= 0.36)
    & (rgb[..., 0] > rgb[..., 1] * 1.04)
)
is_ink = lum < 0.08
edit = (~is_ink) & (~is_skin)

out = rgb.copy()
def tint(mask, col, contrast=0.80):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 56)), 0.16)
    sh = 1.0 + (np.clip(rl / ref, 0.38, 1.30) - 1.0) * contrast
    out[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

# Red speedo / crimson panels -> Obsidian-Titanium (#1e293b); Teal shirt -> Regal Crimson-Obsidian Battle Vest (#991b1b); Yellow -> Gold (#f59e0b)
m_red = edit & ((hue >= 325.0) | (hue < 14.0)) & (sat >= 0.22)
m_gold = edit & (hue >= 42.0) & (hue <= 80.0) & (sat >= 0.28)
m_teal = edit & (~m_red) & (~m_gold) & (~is_forearm_uv) & (sat >= 0.18)
m_rest = edit & (~m_red) & (~m_gold) & (~m_teal)

tint(m_red,  np.array([0.11, 0.15, 0.23], dtype=np.float32))
tint(m_teal, np.array([0.13, 0.17, 0.27], dtype=np.float32))
tint(m_gold, np.array([0.96, 0.62, 0.05], dtype=np.float32))
tint(m_rest, np.array([0.16, 0.21, 0.31], dtype=np.float32))

# Add glowing cyan reactor conduit lines across the forearm UV region!
res_im = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")
dr = ImageDraw.Draw(res_im)
dr.rectangle([(int(0.70*W), int(0.72*W)), (int(0.98*W), int(0.745*W))], fill=(6, 182, 212, 255))
dr.rectangle([(int(0.70*W), int(0.745*W)), (int(0.98*W), int(0.758*W))], fill=(245, 158, 11, 255))
res_im.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_body")

    # Separate material for Object_6 (massive brawler forearms -> Titanium-Obsidian Mech Gauntlets)
    # while harmonizing Object_11 (shins) to match warm athletic tan skin!
    obs_mat = kit.make_solid_mat(f"{prefix}_TitaniumObsidian", "#1e293b", roughness=0.38, metallic=0.72)
    crm_mat = kit.make_solid_mat(f"{prefix}_ArmorCrimson", "#b91c1c", roughness=0.42, metallic=0.45)
    gld_mat = kit.make_solid_mat(f"{prefix}_ReactorGold", "#f59e0b", roughness=0.32, metallic=0.75)
    glw_mat = kit.make_solid_mat(
        f"{prefix}_AetherCyan", "#06b6d4", roughness=0.20, emission_hex="#22d3ee", emission_strength=2.1
    )
    skin_mat = kit.make_solid_mat(f"{prefix}_WarmSkin", "#d9946c", roughness=0.82, metallic=0.0)

    obj6 = bpy.data.objects.get("Object_6")
    if obj6 is not None:
        obj6.data.materials.clear()
        obj6.data.materials.append(obs_mat)
    obj11 = bpy.data.objects.get("Object_11")
    if obj11 is not None:
        obj11.data.materials.clear()
        obj11.data.materials.append(skin_mat)

    # Compress flat pompadour block (`Object_15`) onto skull and crown with swept Silver-Cyan Aether-Forge Anime Hair Spikes!
    obj15 = bpy.data.objects.get("Object_15")
    if obj15 is not None:
        mw15 = obj15.matrix_world
        inv15 = mw15.inverted()
        for v in obj15.data.vertices:
            wp = mw15 @ v.co
            if wp.y < -0.13:
                wp.y = -0.13 + (wp.y + 0.13) * 0.20
            if wp.z > 2.63:
                wp.x *= 0.65
                wp.z = 2.63 + (wp.z - 2.63) * 0.12
            v.co = inv15 @ wp
        obj15.data.update()

    # Exact face bbox from `Object_16` (`z=[2.401..2.649], x=[-0.085..0.095], y=[-0.197..-0.061]`)
    face_obj = bpy.data.objects.get("Object_16")
    if face_obj is not None:
        fmn, fmx = mesh_world_bbox(face_obj)
        lm_head = override_head_box(
            lm,
            Vector((fmn.x - 0.022, fmn.y - 0.005, fmn.z - 0.02)),
            Vector((fmx.x + 0.022, fmx.y + 0.12, fmx.z + 0.01)),
        )
    else:
        lm_head = lm

    hair_png = os.path.join(wdir, "magnus_pre_hair.png")
    kit.paint_hair_gradient_texture(hair_png, "#e2e8f0", "#06b6d4", halo_hex="#f59e0b")
    hair_mat = kit.make_tex_mat(f"{prefix}_SpikyHairMat", hair_png, f"orig_{prefix}_spiky_hair", roughness=0.66, double_sided=True)

    new_objs: list[bpy.types.Object] = []
    new_objs.append(
        kit.attach_spiky_anime_crown_hair(
            arm, lm_head, hair_mat, name=f"{prefix}_AetherSpikyHair", style="tempest_spiky", scale_mul=1.05
        )
    )
    # 1. 3D Sculpted Armored Mech Waist-Tassets & Belt Cuirass around `hips` (`z=[1.16..1.48]`)
    new_objs.extend(
        attach_magnus_mech_waist_cuirass(
            arm,
            lm,
            Vector((lm["cx"] - 0.26, -0.22, 1.15)),
            Vector((lm["cx"] + 0.26, 0.20, 1.47)),
            obs_mat,
            crm_mat,
            gld_mat,
            glw_mat,
            prefix=prefix,
        )
    )
    # 2. Glowing Cyan Cyber-Visor + Golden Reactor Crest on `head`
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, obs_mat, kind="cyber_visor", prefix=f"{prefix}_Visor"))
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, obs_mat, kind="star_diadem", prefix=f"{prefix}_Crest"))
    # 3. High Armored Collar + Floating Back Aether Reactor Ring on `chest`
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm, lm, obs_mat, gld_mat, glw_mat, add_collar=True, halo_kind="thunder_ring", prefix=prefix
        )
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex="#06b6d4",
        secondary_hex="#f59e0b",
        framing_mode="heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


def build_magnus_cyborg() -> tuple[str, str]:
    prefix = "magnus_cyborg"
    out_glb = os.path.join(ROOT_DIR, "public/models/heroes_orig/franky_cyborg.glb")
    out_portrait = os.path.join(ROOT_DIR, "public/assets/portraits_orig/franky_cyborg.jpg")
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene("franky_cyborg.glb", is_outfit=False)
    body_mesh = next(o for o in lm["meshes"])
    cx = lm["cx"]

    # 3D World-Space -> 2048px UV region masks so Tripo UV islands for hair, speedo/pelvis & BF-37/star arms
    # are 100% repainted while face, chest & leg human skin stays warm natural anime skin!
    W = 2048
    m_hair = poly_uv_mask_pil([(body_mesh, lambda o, p, wp: wp.z >= 1.64 and abs(wp.x - cx) <= 0.25)], W, W, grow=5)
    m_pelvis = poly_uv_mask_pil([(body_mesh, lambda o, p, wp: 0.70 <= wp.z <= 1.05 and abs(wp.x - cx) <= 0.30)], W, W, grow=6)
    m_arms = poly_uv_mask_pil([(body_mesh, lambda o, p, wp: abs(wp.x - cx) >= 0.25 and wp.z >= 0.82)], W, W, grow=5)
    m_skin_3d = poly_uv_mask_pil(
        [(body_mesh, lambda o, p, wp: (abs(wp.x - cx) <= 0.22 and wp.y <= 0.06 and 1.04 <= wp.z <= 1.65) or (wp.z <= 0.72 and abs(wp.x - cx) <= 0.30))],
        W,
        W,
        grow=4,
    )

    np.save(os.path.join(wdir, "m_hair.npy"), m_hair)
    np.save(os.path.join(wdir, "m_pelvis.npy"), m_pelvis)
    np.save(os.path.join(wdir, "m_arms.npy"), m_arms)
    np.save(os.path.join(wdir, "m_skin_3d.npy"), m_skin_3d)

    img = next(i for i in bpy.data.images if i.size[0] > 4)
    src_p = os.path.join(wdir, "src_0.png")
    dst_p = os.path.join(wdir, "dst_0.png")
    save_img_to_disk(img, src_p)

    kit.run_pil(f"""
import os
import numpy as np
from PIL import Image, ImageFilter

W = 2048
wdir = {wdir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

m_hair = np.load(os.path.join(wdir, "m_hair.npy"))
m_pelvis = np.load(os.path.join(wdir, "m_pelvis.npy"))
m_arms = np.load(os.path.join(wdir, "m_arms.npy"))
m_skin_3d = np.load(os.path.join(wdir, "m_skin_3d.npy"))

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

is_ink = lum < 0.085
# Robust 3D-guided human skin detector so Magnus's bare muscular chest, abs, face & legs stay warm anime skin!
# (Note: Tripo-baked bronze skin on franky_cyborg has HSV saturation up to 0.82!)
is_skin = (
    (
        m_skin_3d
        & (((hue >= 4.0) & (hue <= 56.0)) | (hue >= 336.0))
        & (sat >= 0.08) & (sat <= 0.88)
        & (lum >= 0.16)
        & (rgb[..., 0] > rgb[..., 2] * 1.12)
    )
    | (
        (hue >= 8.0) & (hue <= 48.0)
        & (sat >= 0.12) & (sat <= 0.84)
        & (lum >= 0.30)
        & (rgb[..., 0] > rgb[..., 1] * 1.05)
        & (rgb[..., 1] > rgb[..., 2] * 1.05)
    )
)

out = rgb.copy()

def tint(mask, col, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 56)), 0.16)
    sh = 1.0 + (np.clip(rl / ref, 0.36, 1.32) - 1.0) * contrast + lift
    out[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

# 1. Hair -> Platinum-Silver & Sky-Cyan Cyber Crest (erases blue hair 100%)
tint(m_hair & (~is_ink) & (~is_skin), np.array([0.78, 0.86, 0.94], dtype=np.float32), contrast=0.76, lift=0.04)

# 2. Pelvis / Speedo -> Full Obsidian-Titanium Mech Armor (erases red speedo 100%)
tint(m_pelvis & (~is_ink), np.array([0.11, 0.14, 0.22], dtype=np.float32), contrast=0.72)

# 3. Massive Cyborg Arms & Shoulders (`preserve_skin=False` inside m_arms so BF-37 letters & bicep stars transform cleanly!)
# Also erase dark black star symbols inside yellow bicep bands by replacing dark pixels surrounded by yellow/gold!
gold_raw = m_arms & (hue >= 36.0) & (hue <= 88.0) & (sat >= 0.28) & (lum >= 0.32)
gold_dil = np.asarray(Image.fromarray((gold_raw.astype(np.uint8)*255)).filter(ImageFilter.MaxFilter(25))) > 127
bicep_star_ink = m_arms & is_ink & gold_dil

arm_edit = m_arms & ((~is_ink) | bicep_star_ink)
arm_blue = arm_edit & (hue >= 165.0) & (hue <= 265.0) & (sat >= 0.20)
arm_gold = (arm_edit & (hue >= 36.0) & (hue <= 88.0) & (sat >= 0.28)) | bicep_star_ink
arm_red  = arm_edit & (~arm_gold) & ((hue >= 325.0) | (hue < 25.0)) & (sat >= 0.25)
arm_dark = arm_edit & (~arm_blue) & (~arm_gold) & (~arm_red)

# Shoulders/red armor -> Regal Centurion Crimson (#b91c1c); Blue stars/panels -> Obsidian-Titanium w/ Cyan Glow; Gold bands -> Seamless Gold!
out[bicep_star_ink] = np.array([0.92, 0.62, 0.08], dtype=np.float32)
lum_fixed = 0.299 * out[..., 0] + 0.587 * out[..., 1] + 0.114 * out[..., 2]
lum = np.where(bicep_star_ink, 0.66, lum)

tint(arm_red,  np.array([0.74, 0.11, 0.14], dtype=np.float32), contrast=0.72)
tint(arm_blue, np.array([0.15, 0.22, 0.34], dtype=np.float32), contrast=0.74, lift=0.04)
tint(arm_gold, np.array([0.96, 0.65, 0.08], dtype=np.float32), contrast=0.70)
tint(arm_dark, np.array([0.12, 0.16, 0.24], dtype=np.float32), contrast=0.76)

# 4. Remaining Torso/Head/Legs: preserve human face/chest/leg skin (warm tan polish!) while recoloring non-skin!
rem_skin = (~m_pelvis) & (~m_arms) & is_skin
if np.any(rem_skin):
    out[rem_skin] = np.clip(rgb[rem_skin] * np.array([1.06, 1.02, 0.96], dtype=np.float32) + 0.02, 0.0, 1.0)

rem = (~m_hair) & (~m_pelvis) & (~m_arms) & (~is_ink) & (~is_skin)
rem_blue = rem & (hue >= 160.0) & (hue <= 265.0) & (sat >= 0.18)
rem_red  = rem & ((hue >= 325.0) | (hue < 14.0)) & (sat >= 0.24)
rem_other = rem & (~rem_blue) & (~rem_red)
tint(rem_blue,  np.array([0.22, 0.74, 0.97], dtype=np.float32), contrast=0.75)
tint(rem_red,   np.array([0.14, 0.18, 0.27], dtype=np.float32), contrast=0.75)
tint(rem_other, np.array([0.14, 0.18, 0.28], dtype=np.float32), contrast=0.75)

res = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")
res.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
    replace_image_in_materials(img, dst_p, f"orig_{prefix}_tex_0")

    obs_mat = kit.make_solid_mat(f"{prefix}_Obsidian", "#171f30", roughness=0.38, metallic=0.74)
    crm_mat = kit.make_solid_mat(f"{prefix}_Crimson", "#b91c1c", roughness=0.40, metallic=0.52)
    gld_mat = kit.make_solid_mat(f"{prefix}_Gold", "#f59e0b", roughness=0.30, metallic=0.78)
    glw_mat = kit.make_solid_mat(
        f"{prefix}_CyanGlow", "#38bdf8", roughness=0.20, emission_hex="#38bdf8", emission_strength=2.2
    )

    # Compress tall pompadour horn (`z > 1.66`) down onto skull and crown with swept Silver-Cyan Aether-Forge Spiky Hair!
    mwb = body_mesh.matrix_world
    invb = mwb.inverted()
    for v in body_mesh.data.vertices:
        wp = mwb @ v.co
        if wp.z > 1.66 and abs(wp.x - cx) < 0.22:
            wp.z = 1.66 + (wp.z - 1.66) * 0.10
            if wp.y < -0.10:
                wp.y = -0.10 + (wp.y + 0.10) * 0.25
            v.co = invb @ wp
    body_mesh.data.update()

    # Tight core skull bounds (`z=[1.50..1.70]`) so Cyber-Visor sits directly over eyes & Gold Reactor Crest hugs brow!
    lm_head = override_head_box(
        lm,
        Vector((cx - 0.095, -0.145, 1.50)),
        Vector((cx + 0.095, 0.085, 1.70)),
    )

    hair_png = os.path.join(wdir, "magnus_cyborg_hair.png")
    kit.paint_hair_gradient_texture(hair_png, "#e2e8f0", "#38bdf8", halo_hex="#ef4444")
    hair_mat = kit.make_tex_mat(f"{prefix}_SpikyHairMat", hair_png, f"orig_{prefix}_spiky_hair", roughness=0.66, double_sided=True)

    new_objs: list[bpy.types.Object] = []
    new_objs.append(
        kit.attach_spiky_anime_crown_hair(
            arm, lm_head, hair_mat, name=f"{prefix}_AetherSpikyHair", style="tempest_spiky", scale_mul=1.05
        )
    )
    # 1. 3D Sculpted Armored Mech Waist-Tassets & Belt Cuirass around `hips` (`z=[0.74..1.02]`)
    new_objs.extend(
        attach_magnus_mech_waist_cuirass(
            arm,
            lm,
            Vector((cx - 0.18, -0.15, 0.74)),
            Vector((cx + 0.18, 0.15, 1.01)),
            obs_mat,
            crm_mat,
            gld_mat,
            glw_mat,
            prefix=prefix,
        )
    )
    # 2. Glowing Cyan Cyber-Visor + Golden Reactor Crest on `head`
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, obs_mat, kind="cyber_visor", prefix=f"{prefix}_Visor"))
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, obs_mat, kind="star_diadem", prefix=f"{prefix}_Crest"))
    # 3. High Reactor Collar + Floating Back Reactor Ring on `chest`
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm, lm, obs_mat, gld_mat, glw_mat, add_collar=True, halo_kind="thunder_ring", prefix=prefix
        )
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex="#38bdf8",
        secondary_hex="#ef4444",
        framing_mode="heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


def build_magnus_general_shogun() -> tuple[str, str]:
    prefix = "magnus_centurion_mecha"
    out_glb = os.path.join(ROOT_DIR, "public/models/heroes_orig/franky_general_shogun.glb")
    out_portrait = os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/franky_general_shogun.jpg")
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene("franky_general_shogun.glb", is_outfit=False)

    # Restyle all 9 procedural materials of `GeneralFranky_Mesh` into Centurion War-Mecha:
    # Regal Crimson, Obsidian-Titanium, Brushed Platinum, Polished Gold & Glowing Sky-Cyan Reactor Armor!
    mat_palette = {
        "GF_RoyalBlue":   ("#111827", 0.36, 0.78, None, 0.0),         # Obsidian-Titanium Chassis
        "GF_CobaltArmor": ("#b91c1c", 0.34, 0.62, None, 0.0),         # Regal Centurion Crimson Armor
        "GF_CrimsonRed":  ("#dc2626", 0.32, 0.58, None, 0.0),         # Sovereign Scarlet Plates
        "GF_GoldTrim":    ("#f59e0b", 0.26, 0.85, "#fbbf24", 0.25),   # Polished Imperial Gold
        "GF_DarkSteel":   ("#0f172a", 0.42, 0.80, None, 0.0),         # Deep Gunmetal Joints
        "GF_SilverSteel": ("#e2e8f0", 0.30, 0.82, None, 0.0),         # Brushed Platinum-Titanium
        "GF_CockpitTeal": ("#0284c7", 0.22, 0.35, "#38bdf8", 1.85),   # Glowing Sky-Cyan Aether Cockpit
        "GF_VisorGlow":   ("#38bdf8", 0.18, 0.10, "#67e8f9", 2.50),   # Blazing Sky-Cyan Mecha Visor
        "GF_WhiteMark":   ("#f59e0b", 0.28, 0.84, None, 0.0),         # Turn shoulder marks into Seamless Gold Trim!
    }
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        spec = mat_palette.get(mat.name)
        if spec is None:
            continue
        col_hex, rough, metal, em_hex, em_str = spec
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is not None:
            bsdf.inputs["Base Color"].default_value = kit.hex_lin(col_hex)
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = metal
            if em_hex and em_str > 0.0 and "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = kit.hex_lin(em_hex)
                bsdf.inputs["Emission Strength"].default_value = em_str
        mat.name = f"Orig_Centurion_{mat.name}"

    gld_mat = kit.make_solid_mat(f"{prefix}_CrownGold", "#facc15", roughness=0.26, metallic=0.84)
    glw_mat = kit.make_solid_mat(
        f"{prefix}_ReactorCyan", "#38bdf8", roughness=0.18, emission_hex="#67e8f9", emission_strength=2.3
    )
    obs_mat = kit.make_solid_mat(f"{prefix}_Obsidian", "#111827", roughness=0.36, metallic=0.78)

    lm_head = override_head_box(
        lm,
        Vector((-0.20, -0.19, 1.80)),
        Vector((0.20, 0.20, 2.22)),
    )

    new_objs: list[bpy.types.Object] = []
    # Golden Winged Star-Crest Mecha Crown (`star_diadem` + `dragon_horns` V-fins) & Back Aether Halo (`star_crest`)!
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, gld_mat, kind="dragon_horns", prefix=f"{prefix}_VFins"))
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gld_mat, glw_mat, obs_mat, kind="star_diadem", prefix=f"{prefix}_Crown"))
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm, lm, obs_mat, gld_mat, glw_mat, add_collar=False, halo_kind="star_crest", prefix=prefix
        )
    )
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm, lm, obs_mat, gld_mat, glw_mat, add_collar=False, halo_kind="thunder_ring", prefix=f"{prefix}_Outer"
        )
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex="#facc15",
        secondary_hex="#38bdf8",
        framing_mode="heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


# =============================================================================
# 3. NOCTIS — Linh Vương Băng Khúc (Brook: 2 GLBs + 2 Portraits)
# =============================================================================

def compress_afro_vertices_to_skull(
    obj: bpy.types.Object,
    skull_center: Vector,
    max_radius: float,
    min_z: float,
    compress_ratio: float = 0.08,
    push_behind_y: float | None = None,
) -> None:
    """Smoothly compress oversized round black afro vertices inward onto the tight skull crown."""
    mw = obj.matrix_world
    inv = mw.inverted()
    for v in obj.data.vertices:
        wp = mw @ v.co
        if wp.z >= min_z:
            delta = wp - skull_center
            d = delta.length
            if d > max_radius:
                new_d = max_radius + (d - max_radius) * compress_ratio
                wp = skull_center + delta.normalized() * new_d
            if push_behind_y is not None and wp.y < push_behind_y:
                wp.y = push_behind_y + (wp.y - push_behind_y) * 0.15
            v.co = inv @ wp
    obj.data.update()
    kit.set_smooth(obj)


def build_noctis_variant(
    src_file: str,
    out_glb: str,
    out_portrait: str,
    prefix: str,
    accent_hex: str,
    secondary_hex: str,
    is_soul: bool = False,
) -> tuple[str, str]:
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)
    arm, lm = import_source_scene(src_file, is_outfit=False)

    if not is_soul:
        # `brook_pre_ts.glb` (normalized to H = 2.588m):
        # Smoothly compress oversized round afro & top hat (`z > 2.13`) on `Object_7` onto skull center `(0.0, -0.01, 2.18)`
        body_obj = bpy.data.objects.get("Object_7")
        if body_obj is not None:
            compress_afro_vertices_to_skull(
                body_obj,
                skull_center=Vector((0.0, -0.01, 2.18)),
                max_radius=0.084,
                min_z=2.12,
                compress_ratio=0.08,
            )
            # Reassign compressed afro/hat vertices from bouncy afro child bones directly to `Bip001 Head_024`!
            head_bn = lm["head_bone"]
            afro_bones = {g.name for g in body_obj.vertex_groups if g.name.startswith("Bone_")}
            if afro_bones:
                head_vg = body_obj.vertex_groups.get(head_bn) or body_obj.vertex_groups.new(name=head_bn)
                afro_gidxs = {body_obj.vertex_groups[bn].index for bn in afro_bones}
                mw = body_obj.matrix_world
                for v in body_obj.data.vertices:
                    if (mw @ v.co).z >= 2.12:
                        w_afro = sum(ge.weight for ge in v.groups if ge.group in afro_gidxs)
                        if w_afro > 0.01:
                            for bn in afro_bones:
                                body_obj.vertex_groups[bn].remove([v.index])
                            head_vg.add([v.index], 1.0, "ADD")

        # Restyle `Brook_CaneSword` into Frost-Indigo & Silver-Cyan Symphony Rapier
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf is None:
                continue
            if "purple" in mat.name.lower():
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#1e1b4b")
                bsdf.inputs["Metallic"].default_value = 0.45
            elif "gold" in mat.name.lower():
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#2dd4bf")
                bsdf.inputs["Metallic"].default_value = 0.72
                if "Emission Color" in bsdf.inputs:
                    bsdf.inputs["Emission Color"].default_value = kit.hex_lin("#2dd4bf")
                    bsdf.inputs["Emission Strength"].default_value = 0.8

        lm_head = override_head_box(
            lm,
            Vector((-0.095, -0.105, 2.08)),
            Vector((0.095, 0.085, 2.28)),
        )
    else:
        # `brook_soul.glb`:
        # 1. Remove `Object_5` (Soul King Top-Hat Crown & Pink Heart Sunglasses)!
        hat_obj = bpy.data.objects.get("Object_5")
        if hat_obj is not None:
            bpy.data.objects.remove(hat_obj, do_unlink=True)
        # 2. Compress `Object_4` (Black Afro mesh) tightly inward onto back of skull `Object_3`!
        afro_obj = bpy.data.objects.get("Object_4")
        if afro_obj is not None:
            compress_afro_vertices_to_skull(
                afro_obj,
                skull_center=Vector((0.0, -0.10, 2.56)),
                max_radius=0.088,
                min_z=2.34,
                compress_ratio=0.06,
                push_behind_y=-0.15,
            )
        face_obj = bpy.data.objects.get("Object_3")
        if face_obj is not None:
            fmn, fmx = mesh_world_bbox(face_obj)
            # Upper cranium bounds (`z=[2.50..2.70]`) so hair spikes flare outward/back dynamically and visor aligns over eye sockets!
            lm_head = override_head_box(
                lm,
                Vector((fmn.x - 0.015, fmn.y, fmx.z - 0.21)),
                Vector((fmx.x + 0.015, fmx.y + 0.11, fmx.z - 0.01)),
            )
        else:
            lm_head = lm

    # Repaint suit/afro/boa textures into Royal Midnight-Indigo, Silver-Platinum & Frost-Cyan Maestro Tailcoat
    # while keeping ivory bone/skull clean & luminous!
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4 or "orig_" in img.name.lower():
            continue
        inl = img.name.lower()
        # Keep pure bone/skull textures (`Face_CS01`, `Body_CS01`) crisp cool ivory-porcelain!
        src_p = os.path.join(wdir, f"src_{idx}.png")
        dst_p = os.path.join(wdir, f"dst_{idx}.png")
        if not save_img_to_disk(img, src_p):
            continue

        if "face_cs01" in inl or "body_cs01" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image
im = Image.open({src_p!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32)
# Cool astral porcelain-silver bone polish (erase heart nasal mark slightly into diamond shadow)
arr[..., 0] = np.clip(arr[..., 0] * 0.98, 0, 255)
arr[..., 1] = np.clip(arr[..., 1] * 1.00, 0, 255)
arr[..., 2] = np.clip(arr[..., 2] * 1.05, 0, 255)
Image.fromarray(arr.astype(np.uint8), "RGBA").save({dst_p!r})
""")
        elif "hair_cs01" in inl:
            kit.paint_hair_gradient_texture(dst_p, "#e2e8f0", accent_hex, halo_hex=secondary_hex)
        else:
            kit.run_pil(f"""
import numpy as np
from PIL import Image

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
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

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

c_acc = hv({accent_hex!r})
c_sec = hv({secondary_hex!r})
c_ind = hv("#1e1b4b")
c_slv = hv("#dbeafe")

# Preserve bright low-sat skull/bone ivory (`lum > 0.68 & sat < 0.14`) and crisp ink lines (`lum < 0.06`)
is_bone = (lum > 0.68) & (sat < 0.14)
is_ink = lum < 0.055
edit = (~is_bone) & (~is_ink)

out = rgb.copy()
def tint(mask, col, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 56)), 0.12)
    sh = 1.0 + (np.clip(rl / ref, 0.38, 1.32) - 1.0) * contrast + lift
    out[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

# Warm/orange/red fabrics (cravat, floral pants, boa) -> Frost-Cyan / Amethyst-Indigo Astral Silk (`lum >= 0.24` prevents dark black suit from turning bright!)
m_warm = edit & ((hue < 75.0) | (hue >= 310.0)) & (sat >= 0.18) & (lum >= 0.24)
# Cool/blue fabrics -> Luminous Frost-Cyan & Silver-Lavender (`lum >= 0.24` preserves dark Midnight-Indigo tailcoat!)
m_cool = edit & (~m_warm) & (sat >= 0.18) & (lum >= 0.24)
# Dark suit/tailcoat base -> Royal Midnight-Indigo (#1e1b4b) & Silver trim!
m_dark = edit & (~m_warm) & (~m_cool) & (lum < 0.42)
m_mid  = edit & (~m_warm) & (~m_cool) & (lum >= 0.42)

tint(m_warm, c_sec, contrast=0.78, lift=0.04)
tint(m_cool, c_acc, contrast=0.80, lift=0.04)
tint(m_dark, c_ind, contrast=0.72, lift=0.05)
tint(m_mid,  c_slv, contrast=0.74)

res = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")
res.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
        replace_image_in_materials(img, dst_p, f"orig_{prefix}_tex_{idx}")

    # Paint Silver-White -> Frost-Cyan Ice-Crystal Anime Hair texture!
    hair_png = os.path.join(wdir, f"{prefix}_hair.png")
    kit.paint_hair_gradient_texture(hair_png, "#f1f5f9", accent_hex, halo_hex=secondary_hex)
    hair_mat = kit.make_tex_mat(f"{prefix}_IceHairMat", hair_png, f"orig_{prefix}_hair", roughness=0.68, double_sided=True)

    gold_mat = kit.make_solid_mat(f"{prefix}_Gold", "#eab308", roughness=0.30, metallic=0.78)
    glow_mat = kit.make_solid_mat(
        f"{prefix}_FrostGlow", accent_hex, roughness=0.20, emission_hex=accent_hex, emission_strength=2.0
    )
    ind_mat = kit.make_solid_mat(f"{prefix}_MidnightIndigo", "#1e1b4b", roughness=0.58, metallic=0.22)

    new_objs: list[bpy.types.Object] = []
    # 1. Swept Silver-Cyan Ice-Crystal Hair Spikes (`attach_spiky_anime_crown_hair`)
    new_objs.append(
        kit.attach_spiky_anime_crown_hair(
            arm,
            lm_head,
            hair_mat,
            name=f"{prefix}_IceCrystalHair",
            style="tempest_spiky",
            scale_mul=0.92 if is_soul else 1.05,
        )
    )
    # 2. Aristocratic Golden-Cyan Phantom Masquerade Visor + Royal Star Diadem (`cyber_visor` + `star_diadem`)
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gold_mat, glow_mat, ind_mat, kind="cyber_visor", prefix=f"{prefix}_Visor"))
    new_objs.extend(kit.attach_headgear_crest_or_visor(arm, lm_head, gold_mat, glow_mat, ind_mat, kind="star_diadem", prefix=f"{prefix}_Diadem"))
    # 3. High Frost-Indigo Symphony Collar + Floating Phantom Halo
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm,
            lm,
            ind_mat,
            gold_mat,
            glow_mat,
            add_collar=True,
            halo_kind="solar_ribbon" if is_soul else "star_crest",
            prefix=prefix,
        )
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex=accent_hex,
        secondary_hex=secondary_hex,
        framing_mode="heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


# =============================================================================
# 4. TAIDON — Hải Triều Võ Thánh (Jinbe: 1 GLB + 1 Portrait)
# =============================================================================

def build_taidon_tide() -> tuple[str, str]:
    prefix = "taidon_tide"
    out_glb = os.path.join(ROOT_DIR, "public/models/heroes_orig/jinbe_tide.glb")
    out_portrait = os.path.join(ROOT_DIR, "public/assets/portraits_orig/jinbe_tide.jpg")
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene("jinbe_tide.glb", is_outfit=False)
    body_mesh = bpy.data.objects["input"]
    cx = lm["cx"]

    # 3D->UV front chest mask (`abs(x - cx) <= 0.28, y <= 0.05, 0.98 <= z <= 1.46`) to 100% erase the red sun chest mark!
    W = 2048
    m_chest_front = poly_uv_mask_pil(
        [(body_mesh, lambda o, p, wp: abs(wp.x - cx) <= 0.28 and wp.y <= 0.06 and 0.98 <= wp.z <= 1.46)],
        W,
        W,
        grow=6,
    )
    np.save(os.path.join(wdir, "m_chest_front.npy"), m_chest_front)

    img = next(i for i in bpy.data.images if i.size[0] > 4)
    src_p = os.path.join(wdir, "src_0.png")
    dst_p = os.path.join(wdir, "dst_0.png")
    save_img_to_disk(img, src_p)

    kit.run_pil(f"""
import os
import numpy as np
from PIL import Image, ImageFilter

W = 2048
wdir = {wdir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

m_chest = np.load(os.path.join(wdir, "m_chest_front.npy"))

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

# 1. Erase red sun chest tattoo cleanly into smooth Sea-Dragon chest scale tone BEFORE global restyle!
is_red_sun = m_chest & (((hue >= 325.0) | (hue <= 36.0)) & (sat >= 0.24))
if np.any(is_red_sun):
    # Replace red sun mark with deep teal-cobalt chest skin shading so zero sun mark remains!
    chest_blue = m_chest & (hue >= 165.0) & (hue <= 255.0)
    ref_l = float(np.median(lum[chest_blue])) if np.any(chest_blue) else 0.42
    rgb[is_red_sun] = np.array([0.06, 0.48, 0.54], dtype=np.float32) * (0.85 + 0.15 * (lum[is_red_sun, None] / max(ref_l, 0.15)))
    # Recompute HSV after chest mark erase
    cmax = rgb.max(axis=-1)
    cmin = rgb.min(axis=-1)
    delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    m_r = (delta > 1e-4) & (cmax == rgb[..., 0])
    m_g = (delta > 1e-4) & (cmax == rgb[..., 1]) & (~m_r)
    m_b = (delta > 1e-4) & (~m_r) & (~m_g)
    hue[m_r] = (60.0 * ((rgb[m_r, 1] - rgb[m_r, 2]) / delta[m_r])) % 360.0
    hue[m_g] = 60.0 * (((rgb[m_g, 2] - rgb[m_g, 0]) / delta[m_g]) + 2.0)
    hue[m_b] = 60.0 * (((rgb[m_b, 0] - rgb[m_b, 1]) / delta[m_b]) + 4.0)

is_ink = lum < 0.08
is_eye_white = (lum > 0.88) & (sat < 0.09)
edit = (~is_ink) & (~is_eye_white)

out = rgb.copy()
def tint(mask, col, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    rl = lum[mask]
    ref = max(float(np.percentile(rl, 56)), 0.15)
    sh = 1.0 + (np.clip(rl / ref, 0.36, 1.34) - 1.0) * contrast + lift
    out[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

# Abyssal Sea-Dragon Grandmaster Palette (`preserve_skin=False`):
# - Blue skin & ocean waves (`hue 150..265`):
#   * Mid/dark blue skin -> Deep Teal-Cobalt Dragon Scales (#0d9488 / #0369a1) w/ subtle scale shimmer!
#   * Bright cyan water crests -> Luminous Sky-Azure Tidal Glow (#38bdf8)
# - Orange/red kimono (`hue < 42 or >= 325`):
#   * Main orange kimono fabric -> Imperial Pearl-White & Silver-Azure Dragon-Wave Haori (#e2e8f0)
#   * Deep red/maroon obi/patterns -> Sovereign Deep Ocean-Navy (#1e3a8a)
# - Yellow/gold trim (`hue 42..85`) -> Polished Imperial Dragon Gold (#eab308)
m_blue_bright = edit & (hue >= 150.0) & (hue <= 265.0) & (sat >= 0.16) & (lum >= 0.68)
m_blue_skin   = edit & (hue >= 150.0) & (hue <= 265.0) & (sat >= 0.16) & (lum < 0.68)
m_gold        = edit & (hue >= 40.0) & (hue < 88.0) & (sat >= 0.24)
m_kimono_main = edit & ((hue < 40.0) | (hue >= 320.0)) & (sat >= 0.20) & (lum >= 0.34)
m_kimono_dark = edit & ((hue < 40.0) | (hue >= 320.0)) & (sat >= 0.20) & (lum < 0.34)
m_neut_light  = edit & (~m_blue_bright) & (~m_blue_skin) & (~m_gold) & (~m_kimono_main) & (~m_kimono_dark) & (lum >= 0.48)
m_neut_dark   = edit & (~m_blue_bright) & (~m_blue_skin) & (~m_gold) & (~m_kimono_main) & (~m_kimono_dark) & (lum < 0.48)

tint(m_blue_skin,   np.array([0.05, 0.36, 0.48], dtype=np.float32), contrast=0.86)
tint(m_blue_bright, np.array([0.22, 0.74, 0.97], dtype=np.float32), contrast=0.76, lift=0.05)
tint(m_kimono_main, np.array([0.88, 0.92, 0.97], dtype=np.float32), contrast=0.72, lift=0.03)
tint(m_kimono_dark, np.array([0.10, 0.20, 0.48], dtype=np.float32), contrast=0.80)
tint(m_gold,        np.array([0.94, 0.72, 0.10], dtype=np.float32), contrast=0.84, lift=0.04)
tint(m_neut_light,  np.array([0.90, 0.94, 0.98], dtype=np.float32), contrast=0.70)
tint(m_neut_dark,   np.array([0.09, 0.15, 0.30], dtype=np.float32), contrast=0.78)

# Subtle procedural diamond sea-dragon scale sheen on teal-cobalt skin pixels
yy, xx = np.mgrid[0:W, 0:W].astype(np.float32)
sc_pat = 0.5 + 0.5 * (np.sin((xx + yy) * 0.26) * np.sin((xx - yy) * 0.26))
if np.any(m_blue_skin):
    out[m_blue_skin] = np.clip(out[m_blue_skin] * (0.94 + 0.12 * sc_pat[m_blue_skin, None]), 0.0, 1.0)

res = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")
res.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
    replace_image_in_materials(img, dst_p, f"orig_{prefix}_tex_0")

    navy_mat = kit.make_solid_mat(f"{prefix}_ImperialNavy", "#0f172a", roughness=0.52, metallic=0.25)
    gold_mat = kit.make_solid_mat(f"{prefix}_DragonGold", "#eab308", roughness=0.28, metallic=0.80)
    cyan_mat = kit.make_solid_mat(
        f"{prefix}_TidalGlow", "#0ea5e9", roughness=0.20, emission_hex="#38bdf8", emission_strength=2.0
    )

    # Core head box for Taidon (`x=[-0.19..0.19], y=[-0.21..0.19], z=[1.38..1.77]`)
    lm_head = override_head_box(
        lm,
        Vector((cx - 0.19, -0.21, 1.38)),
        Vector((cx + 0.19, 0.19, 1.77)),
    )

    new_objs: list[bpy.types.Object] = []
    # Sculpted Golden Dragon Crown Horns (`dragon_horns`, rotated +46° around Z to align with Taidon's 3/4-right sculpted head!),
    # High Sovereign Collar & Floating Tidal Halo Ring (`thunder_ring`)!
    horn_objs = kit.attach_headgear_crest_or_visor(arm, lm_head, gold_mat, cyan_mat, gold_mat, kind="dragon_horns", prefix=prefix)
    rot_m = Matrix.Rotation(math.radians(46.0), 4, "Z")
    piv = Vector((cx + 0.02, -0.01, 1.58))
    for ho in horn_objs:
        mwh = ho.matrix_world
        invh = mwh.inverted()
        for v in ho.data.vertices:
            wp = mwh @ v.co
            v.co = invh @ (piv + (rot_m @ (wp - piv)))
        ho.data.update()
    new_objs.extend(horn_objs)
    new_objs.extend(
        kit.attach_sovereign_collar_and_halo(
            arm, lm, navy_mat, gold_mat, cyan_mat, add_collar=True, halo_kind="thunder_ring", prefix=prefix
        )
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex="#0ea5e9",
        secondary_hex="#facc15",
        framing_mode="taidon_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


# =============================================================================
# 5. CAELUM — Bạch Ảnh Sát Thần (Rob Lucci: 3 GLBs + 3 Portraits)
# =============================================================================

def build_caelum_base() -> tuple[str, str]:
    prefix = "caelum_base"
    out_glb = os.path.join(ROOT_DIR, "public/models/heroes_orig/lucci_base.glb")
    out_portrait = os.path.join(ROOT_DIR, "public/assets/portraits_orig/lucci_base.jpg")
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene("lucci_base.glb", is_outfit=False)

    # Delete ONLY TopHat, HatBand, HatBuckle, and ChinGoateeTip (plus their Outline shells!)
    del_prefixes = ("Lucci_TopHat", "Lucci_HatBand", "Lucci_HatBuckle", "Lucci_ChinGoateeTip")
    for o in list(bpy.data.objects):
        if any(o.name.startswith(dp) for dp in del_prefixes):
            bpy.data.objects.remove(o, do_unlink=True)

    # Repaint packed textures at 2048->1024:
    # - `lucci_face_v2`: erase painted black CP0 split goatee/chin-spike/jaw-bars cleanly while keeping stern mouth,
    #   and repaint eyes into blazing Sky-Cyan & Gold Astral Assassin Eyes + subtle cyan-gold cheek sigil!
    # - `lucci_hair_v2`: Silver-Platinum & Midnight-Slate Wavy Locks w/ Frost-Cyan sheen!
    # - `lucci_suit_v2` & `lucci_cape_v2`: Silver-White, Deep Midnight-Navy & Cyan-Gold White-Aegis Grand Assassin Coat!
    # - `lucci_hattori_v2`: Luminous Pearl-White & Sky-Cyan Astral Falcon Plumage w/ Golden Feather Highlights!
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        src_p = os.path.join(wdir, f"src_{idx}.png")
        dst_p = os.path.join(wdir, f"dst_{idx}.png")
        if not save_img_to_disk(img, src_p):
            continue
        inl = img.name.lower()

        if "face" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32)

# Sample clean cheek skin around (0.26..0.34, 0.45..0.55)
skin_box = arr[int(0.45*W):int(0.55*W), int(0.26*W):int(0.34*W), :3]
skin_rgb = tuple(int(round(c)) for c in skin_box.mean(axis=(0, 1)))
shad_rgb = tuple(max(0, int(round(c * 0.84))) for c in skin_rgb)

# Cleanly erase painted black CP0 split goatee, chin spike & jaw bars in upper center (x=0.30..0.70, y=0.04..0.42)
# and unused right-margin symbol (x=0.93..1.00, y=0.30..0.50)!
m_erase = Image.new("L", (W, W), 0)
md = ImageDraw.Draw(m_erase)
md.polygon([(int(0.29*W), int(0.03*W)), (int(0.71*W), int(0.03*W)), (int(0.64*W), int(0.42*W)), (int(0.36*W), int(0.42*W))], fill=255)
md.rectangle([(int(0.93*W), int(0.30*W)), (W, int(0.50*W))], fill=255)
m_erase = m_erase.filter(ImageFilter.GaussianBlur(14))
im.paste(Image.new("RGBA", (W, W), skin_rgb + (255,)), (0, 0), m_erase)

# Redraw crisp aristocratic assassin mouth & lower lip shadow at y ~ 0.366 (upside-down Law UV space)
dr = ImageDraw.Draw(im)
dr.line([(int(0.415*W), int(0.360*W)), (int(0.455*W), int(0.368*W)), (int(0.505*W), int(0.368*W)), (int(0.550*W), int(0.358*W))], fill=(48, 26, 24, 245), width=9)
dr.line([(int(0.455*W), int(0.345*W)), (int(0.505*W), int(0.345*W))], fill=shad_rgb + (180,), width=6)

# Subtle Sky-Cyan & Gold 4-point Astral Aegis Sigil under left eye (x=0.64, y=0.52)
sx, sy = int(0.645 * W), int(0.515 * W)
dr.polygon([(sx, sy-22), (sx+7, sy-6), (sx+22, sy), (sx+7, sy+6), (sx, sy+22), (sx-7, sy+6), (sx-22, sy), (sx-7, sy-6)], fill=(56, 189, 248, 225))
dr.polygon([(sx, sy-10), (sx+10, sy), (sx, sy+10), (sx-10, sy)], fill=(234, 179, 8, 245))

# Piercing Sky-Cyan & Gold Astral Iris on left eye strip (icx ~ 0.059*W, icy ~ 0.346*W)
icx, icy = int(0.059 * W), int(0.346 * W)
rx, ry = int(0.032 * W), int(0.064 * W)
dr.ellipse([(icx - rx, icy - ry), (icx + rx, icy + ry)], fill=(12, 22, 44, 255))
dr.ellipse([(icx - int(rx*0.82), icy - int(ry*0.82)), (icx + int(rx*0.82), icy + int(ry*0.82))], fill=(14, 165, 233, 255))
dr.ellipse([(icx - int(rx*0.55), icy - int(ry*0.52)), (icx + int(rx*0.72), icy + int(ry*0.52))], fill=(125, 211, 252, 255))
dr.ellipse([(icx + int(rx*0.05), icy - int(ry*0.36)), (icx + int(rx*0.62), icy + int(ry*0.36))], fill=(250, 204, 21, 240))
prx, pry = int(rx * 0.38), int(ry * 0.38)
dr.ellipse([(icx - prx, icy - pry), (icx + prx, icy + pry)], fill=(8, 12, 22, 255))
dr.ellipse([(icx - int(rx*0.55), icy - int(ry*0.48)), (icx - int(rx*0.10), icy - int(ry*0.14))], fill=(255, 255, 255, 255))

im.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_face")
        elif "hair" in inl:
            kit.paint_hair_gradient_texture(dst_p, "#cbd5e1", "#38bdf8", halo_hex="#ffffff")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_hair")
        elif "hattori" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw
W = 1024
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32)
# Pearl-white & frost-cyan falcon plumage + golden feather tips
lum = (0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]) / 255.0
arr[..., 0] = np.clip(226 + lum * 28, 0, 255)
arr[..., 1] = np.clip(238 + lum * 17, 0, 255)
arr[..., 2] = np.clip(250 + lum * 5,  0, 255)
res = Image.fromarray(arr.astype(np.uint8), "RGBA")
dr = ImageDraw.Draw(res)
dr.rectangle([(0, int(W*0.78)), (W, int(W*0.86))], fill=(234, 179, 8, 255))
dr.rectangle([(0, int(W*0.86)), (W, int(W*0.92))], fill=(56, 189, 248, 255))
res.save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_falcon")
        elif "cape" in inl or "suit" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw
W = 1024
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-4)
# Preserve warm neck skin if present on suit atlas, tint white suit/cape into Crisp Silver-White w/ Cool Azure Fold Shadows
is_skin = (rgb[...,0] > rgb[...,2] * 1.18) & (sat > 0.18) & (lum > 0.45)
is_dark = (~is_skin) & (lum < 0.35)
is_gold = (~is_skin) & (sat > 0.35) & (rgb[...,0] > rgb[...,2] * 1.25) & (lum >= 0.35)
is_white = (~is_skin) & (~is_dark) & (~is_gold)

out = rgb.copy()
out[is_white] = np.clip(np.stack([lum[is_white]*0.93 + 0.04, lum[is_white]*0.96 + 0.03, lum[is_white]*1.02 + 0.03], axis=-1), 0, 1)
out[is_dark]  = np.clip(np.stack([lum[is_dark]*0.35 + 0.04,  lum[is_dark]*0.55 + 0.07,  lum[is_dark]*1.15 + 0.16], axis=-1), 0, 1)
out[is_gold]  = np.clip(np.stack([lum[is_gold]*1.15 + 0.12,  lum[is_gold]*0.88 + 0.05,  lum[is_gold]*0.22], axis=-1), 0, 1)

res = Image.fromarray((np.clip(np.concatenate([out, arr[...,3:4]], axis=-1), 0, 1)*255).astype(np.uint8), "RGBA")
if {'cape' in inl!r}:
    dr = ImageDraw.Draw(res)
    dr.rectangle([(0, int(W*0.86)), (W, int(W*0.88))], fill=(234, 179, 8, 255))
    dr.rectangle([(0, int(W*0.88)), (W, int(W*0.95))], fill=(15, 23, 42, 255))
    dr.rectangle([(0, int(W*0.91)), (W, int(W*0.925))], fill=(56, 189, 248, 255))
res.save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_{'cape' if 'cape' in inl else 'suit'}")

    # Restyle solid materials on `lucci_base` (Midnight-Navy lapels & inner cape, Cyan-Gold Aegis Rose Crystal, Golden-Winged Astral Falcon!)
    mat_map = {
        "Hattori_WingBarGrey":    ("#eab308", 0.30, 0.78, "#facc15", 0.35),  # Golden Falcon Wings!
        "Hattori_Beak":           ("#f59e0b", 0.32, 0.55, None, 0.0),        # Golden Raptor Beak
        "Hattori_Feet":           ("#d97706", 0.38, 0.45, None, 0.0),        # Golden Raptor Talons
        "Lucci_CP0_CharcoalBand": ("#1e3a8a", 0.48, 0.25, None, 0.0),        # Royal Navy Falcon Ribbon
        "Lucci_CP0_Gold":         ("#eab308", 0.28, 0.82, None, 0.0),        # Polished Imperial Gold
        "Lucci_CP0_CapeInner":    ("#0f172a", 0.62, 0.18, None, 0.0),        # Midnight-Navy Inner Lining
        "Lucci_CP0_WhiteLapels":  ("#0f172a", 0.55, 0.22, None, 0.0),        # Midnight-Navy Peaked Lapels
        "Lucci_CP0_ShirtLilac":   ("#1e293b", 0.58, 0.20, None, 0.0),        # Slate-Navy Vest Front
        "Lucci_CP0_BeltWhite":    ("#0f172a", 0.45, 0.35, None, 0.0),        # Midnight-Navy Waist Belt
        "Lucci_CP0_CrimsonRose":  ("#38bdf8", 0.22, 0.25, "#38bdf8", 1.8),   # Glowing Sky-Cyan Astral Brooch!
        "Lucci_CP0_CrimsonCore":  ("#facc15", 0.20, 0.40, "#facc15", 2.0),   # Golden Star Core!
        "Lucci_CP0_RoseLeaf":     ("#eab308", 0.30, 0.75, None, 0.0),        # Golden Brooch Leaves
        "Lucci_CP0_HandSkin":     ("#0f172a", 0.48, 0.30, None, 0.0),        # Midnight-Obsidian Assassin Gloves
        "Lucci_CP0_InnerSkull":   ("#94a3b8", 0.75, 0.0, None, 0.0),         # Silver Inner Skull Cap
    }
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        spec = mat_map.get(mat.name)
        if spec is not None:
            col_h, rgh, met, em_h, em_s = spec
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf is not None:
                bsdf.inputs["Base Color"].default_value = kit.hex_lin(col_h)
                bsdf.inputs["Roughness"].default_value = rgh
                bsdf.inputs["Metallic"].default_value = met
                if em_h and em_s > 0.0 and "Emission Color" in bsdf.inputs:
                    bsdf.inputs["Emission Color"].default_value = kit.hex_lin(em_h)
                    bsdf.inputs["Emission Strength"].default_value = em_s

    # Use `Lucci_HeadFace` + `Lucci_InnerSkull` for razor-accurate symmetrical skull bounds (`x=[-0.09..0.09], z=[1.685..1.912]`)
    lm_head = override_head_box(
        lm,
        Vector((-0.090, -0.112, 1.690)),
        Vector((0.090, 0.094, 1.912)),
    )

    hair_png = os.path.join(wdir, "caelum_crest_hair.png")
    kit.paint_hair_gradient_texture(hair_png, "#e2e8f0", "#38bdf8", halo_hex="#ffffff")
    hair_mat = kit.make_tex_mat(f"{prefix}_CrestHairMat", hair_png, f"orig_{prefix}_crest_hair", roughness=0.66, double_sided=True)
    gold_mat = kit.make_solid_mat(f"{prefix}_DiademGold", "#eab308", roughness=0.28, metallic=0.82)
    glow_mat = kit.make_solid_mat(
        f"{prefix}_DiademCyan", "#38bdf8", roughness=0.18, emission_hex="#38bdf8", emission_strength=2.1
    )
    navy_mat = kit.make_solid_mat(f"{prefix}_Navy", "#0f172a", roughness=0.50)

    new_objs: list[bpy.types.Object] = []
    # Silver-Cyan Spiky Assassin Crest + Golden Star Diadem!
    new_objs.append(
        kit.attach_spiky_anime_crown_hair(
            arm, lm_head, hair_mat, name=f"{prefix}_SilverCyanCrest", style="tempest_spiky", scale_mul=1.02
        )
    )
    new_objs.extend(
        kit.attach_headgear_crest_or_visor(arm, lm_head, gold_mat, glow_mat, navy_mat, kind="star_diadem", prefix=prefix)
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex="#38bdf8",
        secondary_hex="#eab308",
        framing_mode="heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


def build_caelum_beast_variant(is_awakened: bool = False) -> tuple[str, str]:
    prefix = "caelum_awakened" if is_awakened else "caelum_hybrid"
    src_file = "lucci_awakened.glb" if is_awakened else "lucci_hybrid.glb"
    out_glb = os.path.join(ROOT_DIR, f"public/models/heroes_orig/{src_file}")
    out_portrait = os.path.join(ROOT_DIR, f"public/assets/portraits_orig/forms/{src_file.replace('.glb', '.jpg')}")
    accent_hex = "#c084fc" if is_awakened else "#a855f7"
    secondary_hex = "#f43f5e" if is_awakened else "#38bdf8"
    wdir = os.path.join(WORK_DIR, prefix)
    os.makedirs(wdir, exist_ok=True)

    arm, lm = import_source_scene(src_file, is_outfit=False)

    # Remove Lucci's trademark CP0 beast chin goatee + its outline shell!
    for o in list(bpy.data.objects):
        if "BeastGoatee" in o.name:
            bpy.data.objects.remove(o, do_unlink=True)

    # Mask upper-middle back 5-dot World Government scar so zero WG scar remains on Void-Panther back!
    upper_obj = bpy.data.objects.get("Lucci_AwakUpperBody" if is_awakened else "Lucci_HybridBody")
    W = 2048
    if upper_obj is not None:
        m_back_scar = poly_uv_mask_pil(
            [(upper_obj, lambda o, p, wp: abs(wp.x) <= 0.19 and wp.y >= 0.06 and 1.48 <= wp.z <= 1.92)],
            W,
            W,
            grow=4,
        )
    else:
        m_back_scar = np.zeros((W, W), dtype=bool)
    np.save(os.path.join(wdir, "m_back_scar.npy"), m_back_scar)

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        src_p = os.path.join(wdir, f"src_{idx}.png")
        dst_p = os.path.join(wdir, f"dst_{idx}.png")
        if not save_img_to_disk(img, src_p):
            continue
        inl = img.name.lower()

        if "hagoromo" in inl or "hair_flame" in inl or "hair_mane" in inl:
            # Blazing Violet-Crimson (Awakened) or Obsidian-Amethyst-Cyan (Hybrid) Astral Flame Ribbons & Mane!
            c_hi = "#f43f5e" if is_awakened else "#38bdf8"
            c_mid = "#c084fc" if is_awakened else "#a855f7"
            c_lo = "#2e1065" if is_awakened else "#1e1b4b"
            kit.run_pil(f"""
import numpy as np
from PIL import Image
im = Image.open({src_p!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
lum = 0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2]
yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float32) / 1024.0
wave = 0.5 + 0.5 * np.sin(xx * 18.0 + yy * 10.0)
def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)
chi, cmid, clo = hv({c_hi!r}), hv({c_mid!r}), hv({c_lo!r})
t = np.clip(lum * 1.45 + 0.28 * wave, 0.0, 1.0)[..., None]
c_blend = clo * (1.0 - t) + (cmid * (1.0 - wave[..., None]*0.55) + chi * (wave[..., None]*0.55)) * t
# Boost brightness for emissive map
if {'emissive' in inl!r}:
    c_blend = np.clip(c_blend * 1.45 + 0.10 * cmid, 0.0, 1.0)
res = np.concatenate([np.clip(c_blend, 0, 1), arr[..., 3:4]], axis=-1)
Image.fromarray((res * 255).astype(np.uint8), "RGBA").save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_flame_{idx}", min_roughness=0.55)
        elif "trousers" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image
im = Image.open({src_p!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
lum = (0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2])[..., None]
# Sleek Midnight-Obsidian & Silver-Indigo Battle Trousers
col = np.clip(np.array([0.11, 0.13, 0.24], dtype=np.float32) * (0.45 + 1.05 * lum), 0.0, 1.0)
Image.fromarray((np.concatenate([col, arr[...,3:4]], axis=-1)*255).astype(np.uint8), "RGBA").save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_trousers_{idx}")
        elif "eye_iris" in inl:
            kit.run_pil(f"""
import numpy as np
from PIL import Image
im = Image.open({src_p!r}).convert("RGBA").resize((512, 512), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
lum = (0.299*arr[...,0] + 0.587*arr[...,1] + 0.114*arr[...,2])[..., None]
c_eye = np.array([0.96, 0.25, 0.48], dtype=np.float32) if {is_awakened!r} else np.array([0.22, 0.78, 0.98], dtype=np.float32)
col = np.clip(c_eye * (0.30 + 1.35 * lum), 0.0, 1.0)
Image.fromarray((np.concatenate([col, arr[...,3:4]], axis=-1)*255).astype(np.uint8), "RGBA").save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_eye_{idx}", min_roughness=0.25)
        else:
            # Fur maps (`lucci_body_fur`, `lucci_limbs_fur`, `lucci_awakened_head/upper/shins/tail`, `lucci_cheek_fur`):
            # Transform yellow leopard fur -> Sleek Obsidian-Silver/Platinum Void-Panther Fur,
            # and transform dark espresso leopard rosette rings -> Glowing Cyan-Violet / Violet-Crimson Astral Markings!
            is_upper_map = ("body_fur" in inl) or ("awakened_upper" in inl)
            kit.run_pil(f"""
import os
import numpy as np
from PIL import Image

W = 2048
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

cmax = rgb.max(axis=-1)
cmin = rgb.min(axis=-1)
delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

if {is_upper_map!r}:
    m_scar = np.load(os.path.join({wdir!r}, "m_back_scar.npy"))
    # Smooth away dark 5-dot WG scar dots inside upper-back mask before astral remap
    scar_dots = m_scar & (lum < 0.36)
    if np.any(scar_dots):
        lum[scar_dots] = 0.56
        sat[scar_dots] = 0.45

# Identify:
# 1) Cream ventral belly/chest fur (high lum > 0.68, lower saturation < 0.36) -> Brushed Platinum-Silver Fur!
# 2) Dark espresso rosette rings & burnt-sienna rosette cores (lum < 0.34) -> Bioluminescent Astral Markings!
# 3) Yellow-gold dorsal leopard fur (remaining mid-high lum) -> Sleek Obsidian-Charcoal Void-Panther Fur!
is_ventral = (lum >= 0.68) & (sat <= 0.38)
rosette_t = np.clip((0.36 - lum) / 0.24, 0.0, 1.0) ** 1.25
# Keep deepest 3% crease ink lines crisp dark
crease_t = np.clip((0.08 - lum) / 0.06, 0.0, 1.0)
rosette_t = rosette_t * (1.0 - crease_t)

yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / W
grad = 0.5 + 0.5 * np.sin(xx * 10.0 + yy * 8.0)

if {is_awakened!r}:
    dorsal_base = np.array([0.08, 0.09, 0.15], dtype=np.float32)
    ventral_col = np.array([0.78, 0.80, 0.88], dtype=np.float32)
    mark_a = np.array([0.76, 0.36, 0.98], dtype=np.float32)  # Blazing Astral Violet
    mark_b = np.array([0.96, 0.25, 0.38], dtype=np.float32)  # Abyssal Crimson-Rose
else:
    dorsal_base = np.array([0.10, 0.13, 0.22], dtype=np.float32)
    ventral_col = np.array([0.74, 0.80, 0.89], dtype=np.float32)
    mark_a = np.array([0.22, 0.75, 0.98], dtype=np.float32)  # Glowing Sky-Cyan
    mark_b = np.array([0.66, 0.33, 0.97], dtype=np.float32)  # Void Amethyst

sh = np.clip(lum / 0.55, 0.45, 1.35)[..., None]
fur_col = dorsal_base[None, None, :] * (0.55 + 0.85 * sh)
vent_w = np.clip((lum - 0.64) / 0.18, 0.0, 1.0) * np.clip((0.42 - sat) / 0.22, 0.0, 1.0)
fur_col = fur_col * (1.0 - vent_w[..., None]) + (ventral_col[None, None, :] * (0.72 + 0.32 * sh)) * vent_w[..., None]

mark_col = mark_a[None, None, :] * (1.0 - grad[..., None]) + mark_b[None, None, :] * grad[..., None]
out = fur_col * (1.0 - rosette_t[..., None] * 0.88) + mark_col * (rosette_t[..., None] * 0.88)
out = out * (1.0 - crease_t[..., None] * 0.82)

res = Image.fromarray((np.clip(np.concatenate([out, alpha], axis=-1), 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA")
res.resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")
            replace_image_in_materials(img, dst_p, f"orig_{prefix}_fur_{idx}", min_roughness=0.68)

    # Restyle claws, ear tufts, sash, hagoromo emission & gold buckle materials
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        mn_l = mat.name.lower()
        if bsdf is not None:
            if "claws" in mn_l or "hakiobsidian" in mn_l:
                claw_c = "#f43f5e" if is_awakened else "#a855f7"
                bsdf.inputs["Base Color"].default_value = kit.hex_lin(claw_c)
                bsdf.inputs["Roughness"].default_value = 0.22
                bsdf.inputs["Metallic"].default_value = 0.45
                if "Emission Color" in bsdf.inputs:
                    bsdf.inputs["Emission Color"].default_value = kit.hex_lin(claw_c)
                    bsdf.inputs["Emission Strength"].default_value = 1.75 if is_awakened else 1.25
            elif "earcream" in mn_l or "earinner" in mn_l:
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#cbd5e1")
            elif "sashwhite" in mn_l:
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#c084fc" if is_awakened else "#cbd5e1")
            elif "eyecrimson" in mn_l:
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#f43f5e")
                if "Emission Color" in bsdf.inputs:
                    bsdf.inputs["Emission Color"].default_value = kit.hex_lin("#f43f5e")
                    bsdf.inputs["Emission Strength"].default_value = 2.0
            elif "hakirim_outline" in mn_l or "hagoromorim_outline" in mn_l:
                bsdf.inputs["Base Color"].default_value = kit.hex_lin("#4c1d95")
            elif "hagoromo" in mn_l:
                if "Emission Strength" in bsdf.inputs:
                    bsdf.inputs["Emission Strength"].default_value = max(1.6, float(bsdf.inputs["Emission Strength"].default_value))

    # Attach Sculpted Golden-Astral Runic Horns (`dragon_horns`) onto Void-Panther Head!
    if is_awakened:
        lm_head = override_head_box(lm, Vector((-0.15, -0.35, 1.94)), Vector((0.15, -0.05, 2.24)))
    else:
        lm_head = override_head_box(lm, Vector((-0.15, -0.28, 2.00)), Vector((0.15, 0.02, 2.31)))

    gold_mat = kit.make_solid_mat(f"{prefix}_RunicGold", "#f59e0b", roughness=0.28, metallic=0.82)
    glow_mat = kit.make_solid_mat(
        f"{prefix}_AstralGlow", secondary_hex, roughness=0.20, emission_hex=accent_hex, emission_strength=2.0
    )
    dark_mat = kit.make_solid_mat(f"{prefix}_VoidHorn", "#1e1035", roughness=0.38, metallic=0.55)

    new_objs = kit.attach_headgear_crest_or_visor(
        arm, lm_head, gold_mat, glow_mat, gold_mat if not is_awakened else dark_mat, kind="dragon_horns", prefix=prefix
    )

    add_outlines_to_objects(new_objs, arm, lm["height"], prefix)
    sz = kit.export_rigged_glb(arm, out_glb)
    render_custom_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex=accent_hex,
        secondary_hex=secondary_hex,
        framing_mode="colossus" if is_awakened else "heroic_bust",
        samples=PORTRAIT_SAMPLES,
        work_dir=wdir,
    )
    print(f"[Subagent E] Built {prefix}: {out_glb} ({sz / 1024:.1f} KB) + {out_portrait}")
    return (prefix, out_portrait)


# =============================================================================
# Master Batch Registry & Execution Entrypoint
# =============================================================================

def get_all_jobs() -> list[tuple[str, Callable[[], tuple[str, str]], str, str]]:
    return [
        # 1. Poko (Chopper: 6 GLBs + 6 Portraits)
        (
            "chopper_pre_ts",
            lambda: build_poko_variant(
                "chopper_pre_ts.glb",
                False,
                os.path.join(ROOT_DIR, "public/models/heroes_orig/chopper_pre_ts.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_pre_ts.jpg"),
                "poko_pre_ts",
                fur_hex="#f3cf82",
                hood_main_hex="#1d4ed8",
                hood_sec_hex="#312e81",
                trim_gold_hex="#f59e0b",
                crystal_hex="#38bdf8",
                accent_hex="#38bdf8",
                secondary_hex="#f59e0b",
                is_monster=False,
            ),
            "poko_pre_ts",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_pre_ts.jpg"),
        ),
        (
            "chopper_base",
            lambda: build_poko_variant(
                "chopper_base.glb",
                False,
                os.path.join(ROOT_DIR, "public/models/heroes_orig/chopper_base.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_base.jpg"),
                "poko_base",
                fur_hex="#f5d592",
                hood_main_hex="#7e22ce",
                hood_sec_hex="#0284c7",
                trim_gold_hex="#facc15",
                crystal_hex="#38bdf8",
                accent_hex="#a855f7",
                secondary_hex="#38bdf8",
                is_monster=False,
            ),
            "poko_base",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_base.jpg"),
        ),
        (
            "chopper_monster",
            lambda: build_poko_variant(
                "chopper_monster.glb",
                False,
                os.path.join(ROOT_DIR, "public/models/heroes_orig/chopper_monster.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_monster.jpg"),
                "poko_monster",
                fur_hex="#3b1219",
                hood_main_hex="#b91c1c",
                hood_sec_hex="#1f1628",
                trim_gold_hex="#facc15",
                crystal_hex="#facc15",
                accent_hex="#dc2626",
                secondary_hex="#facc15",
                is_monster=True,
            ),
            "poko_monster",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/chopper_monster.jpg"),
        ),
        (
            "chopper_egghead_astro",
            lambda: build_poko_variant(
                "chopper_egghead_astro.glb",
                True,
                os.path.join(ROOT_DIR, "public/models/outfits_orig/chopper_egghead_astro.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_egghead_astro.jpg"),
                "poko_egghead_astro",
                fur_hex="#f6da9c",
                hood_main_hex="#e0f2fe",
                hood_sec_hex="#0284c7",
                trim_gold_hex="#facc15",
                crystal_hex="#22d3ee",
                accent_hex="#38bdf8",
                secondary_hex="#facc15",
                is_monster=False,
            ),
            "poko_egghead_astro",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_egghead_astro.jpg"),
        ),
        (
            "chopper_samurai_armor",
            lambda: build_poko_variant(
                "chopper_samurai_armor.glb",
                True,
                os.path.join(ROOT_DIR, "public/models/outfits_orig/chopper_samurai_armor.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_samurai_armor.jpg"),
                "poko_samurai_armor",
                fur_hex="#f2cb7a",
                hood_main_hex="#b91c1c",
                hood_sec_hex="#1e1b4b",
                trim_gold_hex="#f59e0b",
                crystal_hex="#fbbf24",
                accent_hex="#ef4444",
                secondary_hex="#f59e0b",
                is_monster=False,
            ),
            "poko_samurai_armor",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_samurai_armor.jpg"),
        ),
        (
            "chopper_wano_monster",
            lambda: build_poko_variant(
                "chopper_wano_monster.glb",
                True,
                os.path.join(ROOT_DIR, "public/models/outfits_orig/chopper_wano_monster.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_wano_monster.jpg"),
                "poko_wano_monster",
                fur_hex="#1e3a5f",
                hood_main_hex="#0284c7",
                hood_sec_hex="#172554",
                trim_gold_hex="#facc15",
                crystal_hex="#38bdf8",
                accent_hex="#0ea5e9",
                secondary_hex="#facc15",
                is_monster=True,
            ),
            "poko_wano_monster",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/outfits/chopper_wano_monster.jpg"),
        ),
        # 2. Magnus (Franky: 3 GLBs + 3 Portraits)
        (
            "franky_pre_ts",
            build_magnus_pre_ts,
            "magnus_pre_ts",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/franky_pre_ts.jpg"),
        ),
        (
            "franky_cyborg",
            build_magnus_cyborg,
            "magnus_cyborg",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/franky_cyborg.jpg"),
        ),
        (
            "franky_general_shogun",
            build_magnus_general_shogun,
            "magnus_centurion_mecha",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/franky_general_shogun.jpg"),
        ),
        # 3. Noctis (Brook: 2 GLBs + 2 Portraits)
        (
            "brook_pre_ts",
            lambda: build_noctis_variant(
                "brook_pre_ts.glb",
                os.path.join(ROOT_DIR, "public/models/heroes_orig/brook_pre_ts.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/brook_pre_ts.jpg"),
                "noctis_pre_ts",
                accent_hex="#2dd4bf",
                secondary_hex="#818cf8",
                is_soul=False,
            ),
            "noctis_pre_ts",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/brook_pre_ts.jpg"),
        ),
        (
            "brook_soul",
            lambda: build_noctis_variant(
                "brook_soul.glb",
                os.path.join(ROOT_DIR, "public/models/heroes_orig/brook_soul.glb"),
                os.path.join(ROOT_DIR, "public/assets/portraits_orig/brook_soul.jpg"),
                "noctis_soul",
                accent_hex="#67e8f9",
                secondary_hex="#a855f7",
                is_soul=True,
            ),
            "noctis_soul",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/brook_soul.jpg"),
        ),
        # 4. Taidon (Jinbe: 1 GLB + 1 Portrait)
        (
            "jinbe_tide",
            build_taidon_tide,
            "taidon_tide",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/jinbe_tide.jpg"),
        ),
        # 5. Caelum (Rob Lucci: 3 GLBs + 3 Portraits)
        (
            "lucci_base",
            build_caelum_base,
            "caelum_base",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/lucci_base.jpg"),
        ),
        (
            "lucci_hybrid",
            lambda: build_caelum_beast_variant(is_awakened=False),
            "caelum_hybrid",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/lucci_hybrid.jpg"),
        ),
        (
            "lucci_awakened",
            lambda: build_caelum_beast_variant(is_awakened=True),
            "caelum_awakened",
            os.path.join(ROOT_DIR, "public/assets/portraits_orig/forms/lucci_awakened.jpg"),
        ),
    ]


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    only_filter: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        if "--only" in extra:
            oi = extra.index("--only")
            if oi + 1 < len(extra):
                only_filter = {s.strip() for s in extra[oi + 1].split(",") if s.strip()}

    jobs = get_all_jobs()
    for job_id, fn, _, _ in jobs:
        if only_filter is not None and job_id not in only_filter:
            continue
        print("=" * 80)
        print(f"[Subagent E] Starting job: {job_id}")
        fn()

    qa_items = [(lbl, p_path) for _, _, lbl, p_path in jobs]
    kit.compose_portrait_qa_grid(qa_items, QA_GRID_PNG, cols=5)
    print(f"[Subagent E] Completed batch & composed 15-portrait QA sheet -> {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
