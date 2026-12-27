#!/usr/bin/env python3
"""Studio v5 Batch H — Astral Emperors, Dragons & Titans 3D Anime Sculptor (22 GLBs + 22 Portraits).

Builds Original-IP 3D rigged anime GLBs in `public/models/heroes_orig/` & `public/models/outfits_orig/`
and renders viral 512x640 Cycles portraits (`samples=18`) in `public/assets/portraits_orig/`:

  1. Drakonis — Thương Long Bá Chúa (Kaido: base, hybrid, dragon, flamedragon) [4]
  2. Astralia — Linh Hồn Nữ Hoàng (Big Mom: soul, awakened) [2]
  3. Valen — Cổ Thần Hắc Lôi (Loki: base, ragnir, hybrid, dragon + elbaf_prince, golden_jotun) [6]
  4. Valerius — Xích Kiếm Hoàng Đế (Shanks: crimson + elbaf_cape) [2]
  5. Atlas — Chấn Thiên Bá Vương (Whitebeard: quake) [1]
  6. Malphas — Hắc Nhật Bá Chúa (Blackbeard: yonko + hachinosu_king, marineford_coat, pre_ts) [4]
  7. Silvanus — Minh Vương Kiếm Tổ (Rayleigh: dark, haki) [2]
  8. Aurelion — Hải Vương Tối Thượng (Roger: king — preserves `wuqi_bone01_076` 100%!) [1]

Strict Guarantees:
  - NEVER touches live production directories (`dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, `public/specs/model_manifest.json`).
  - 100% preserves real sculpted rigged 3D anime meshes, 5-finger hands, weapons, dragon bodies,
    armature hierarchies, and embedded combat animation clips.
  - Scale-invariant across 0.02m (`shanks_crimson`, `roger_king`) to 5.02m (`loki_dragon`) rigs, and
    protects tangent-space Normal Maps & Emissive Maps on Tripo/Nidhoggr rigs.
"""

from __future__ import annotations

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

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

ROOT_DIR = kit.ROOT_DIR
WORK_DIR = "/tmp/v5_batch_emperors"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_emperors.png"


# =============================================================================
# Scale-Invariant Rig Landmarks, Island Surgery & Inverted-Hull Outlines
# =============================================================================

def remove_dummy_icospheres() -> None:
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)


def delete_mesh_islands(
    obj: bpy.types.Object,
    island_predicate: Callable[[list[Vector], tuple[float, float, float, float] | None, dict[str, float]], bool],
) -> int:
    """Delete connected mesh islands matching `island_predicate(world_pts, uv_pil_box, vg_weights)`.

    Preserves vertex group weights on all remaining vertices 100% intact by using edit- free
    `bmesh` with `CD_MDEFORMVERT` custom data layer!
    """
    if obj is None or obj.type != "MESH" or len(obj.data.vertices) == 0:
        return 0

    mw = obj.matrix_world
    vgs = [g.name for g in obj.vertex_groups]

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active
    dvert_lay = bm.verts.layers.deform.active

    visited: set[int] = set()
    to_delete_verts: list[bmesh.types.BMVert] = []
    removed_islands = 0

    for v in bm.verts:
        if v.index in visited:
            continue
        comp: list[bmesh.types.BMVert] = []
        stack = [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                nb = e.other_vert(cur)
                if nb.index not in visited:
                    visited.add(nb.index)
                    stack.append(nb)

        wpts = [mw @ cv.co for cv in comp]
        us: list[float] = []
        yps: list[float] = []
        if uv_layer is not None:
            for cv in comp:
                for f in cv.link_faces:
                    for lp in f.loops:
                        if lp.vert == cv:
                            us.append(float(lp[uv_layer].uv.x))
                            yps.append(float(1.0 - lp[uv_layer].uv.y))
        uv_box = (min(us), min(yps), max(us), max(yps)) if us else None

        vg_acc: dict[str, float] = {}
        if dvert_lay is not None:
            for cv in comp:
                dv = cv[dvert_lay]
                for gi, w in dv.items():
                    if gi < len(vgs) and w > 1e-3:
                        vg_acc[vgs[gi]] = vg_acc.get(vgs[gi], 0.0) + float(w)

        if island_predicate(wpts, uv_box, vg_acc):
            to_delete_verts.extend(comp)
            removed_islands += 1

    if to_delete_verts:
        bmesh.ops.delete(bm, geom=to_delete_verts, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return removed_islands


def discover_landmarks_scale_safe(arm: bpy.types.Object) -> dict:
    """Scale-invariant rig & cranium landmark measurement (works from 0.02m to 5.0m rigs!)."""
    bpy.context.view_layer.update()
    meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and "outline" not in o.name.lower() and not o.name.startswith("Icosphere")
        and len(o.data.vertices) > 0
    ]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    raw_H = max(1e-4, mx.z - mn.z)

    head_bn = kit.find_bone_name(arm, ["Head_Face", "Bip001 Head", "Head", "mixamorig:Head", "Bip001_Head", "head_0", "neck"])
    neck_bn = kit.find_bone_name(arm, ["Head_Neck", "Bip001 Neck", "Neck", "mixamorig:Neck", "Bip001_Neck", head_bn])
    chest_bn = kit.find_bone_name(arm, ["Body_Chest", "Bip001 Spine2", "Spine2", "UpperChest", "Chest", "Bip001 Spine1", "Spine1", "Body_Belly", "Spine"])
    pelvis_bn = kit.find_bone_name(arm, ["Body_Pelvis", "Bip001 Pelvis", "Hips", "Pelvis", "Bip001 Spine", "Root", chest_bn])

    head_p = arm.matrix_world @ arm.data.bones[head_bn].head_local
    neck_p = arm.matrix_world @ arm.data.bones[neck_bn].head_local
    chest_p = arm.matrix_world @ arm.data.bones[chest_bn].head_local
    pelvis_p = arm.matrix_world @ arm.data.bones[pelvis_bn].head_local

    # Estimate true humanoid body height from head bone height above floor (immune to tall polearms/flames!)
    head_span_z = max(1e-4, head_p.z - mn.z)
    H_body = head_span_z / 0.86 if (head_span_z > raw_H * 0.45) else raw_H

    # Gather cranium/face core vertices weighted to head bone (excluding wide horns, dangling long beards, or weapons)
    head_core_pts: list[Vector] = []
    head_key_low = head_bn.lower().split("_0")[0]  # e.g. "head_face", "bip001 head", "head"
    for o in meshes:
        mw = o.matrix_world
        vgs = [g.name.lower() for g in o.vertex_groups]
        head_gis = {i for i, nm in enumerate(vgs) if head_key_low in nm or "head" in nm}
        if not head_gis:
            continue
        for v in o.data.vertices:
            hw_sum = sum(g.weight for g in v.groups if g.group in head_gis)
            if hw_sum >= 0.35:
                wp = mw @ v.co
                # Keep cranium core near head_p (exclude wide horns > 0.11*H_body and long beard braids below neck)
                if (
                    wp.z >= neck_p.z - H_body * 0.02
                    and wp.z <= head_p.z + H_body * 0.16
                    and abs(wp.x - head_p.x) <= H_body * 0.105
                    and abs(wp.y - head_p.y) <= H_body * 0.115
                ):
                    head_core_pts.append(wp)

    if len(head_core_pts) < 12:
        # Fallback spatial box around head_p
        head_core_pts = [
            p for p in pts
            if p.z >= head_p.z - H_body * 0.05
            and p.z <= head_p.z + H_body * 0.16
            and abs(p.x - head_p.x) <= H_body * 0.12
            and abs(p.y - head_p.y) <= H_body * 0.13
        ]
    if len(head_core_pts) < 6:
        head_core_pts = [
            head_p + Vector((-H_body * 0.055, -H_body * 0.06, -H_body * 0.03)),
            head_p + Vector(( H_body * 0.055,  H_body * 0.06,  H_body * 0.10)),
        ]

    h_mn = Vector((min(p.x for p in head_core_pts), min(p.y for p in head_core_pts), min(p.z for p in head_core_pts)))
    h_mx = Vector((max(p.x for p in head_core_pts), max(p.y for p in head_core_pts), max(p.z for p in head_core_pts)))

    # Measure upper-back Y surface near chest_p (excluding 3-meter dragon tails or capes at ground level!)
    torso_pts = [
        p for p in pts
        if abs(p.z - chest_p.z) <= H_body * 0.16 and abs(p.x - chest_p.x) <= H_body * 0.22
        and p.y <= chest_p.y + H_body * 0.36
    ]
    torso_back_y = max((p.y for p in torso_pts), default=chest_p.y + H_body * 0.12)

    return {
        "bbox_min": mn,
        "bbox_max": mx,
        "raw_height": raw_H,
        "height": H_body,
        "cx": head_p.x,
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
        "torso_back_y": torso_back_y,
        "meshes": meshes,
    }


def add_scale_safe_outline(
    src_obj: bpy.types.Object,
    thickness_m: float,
    outline_mat: bpy.types.Material,
    arm: bpy.types.Object,
    scale_ref_h: float,
    max_polys: int = 48000,
) -> bpy.types.Object | None:
    """Scale-invariant inverted-hull `#141020` manga ink outline (handles 0.02m to 5.0m rigs!)."""
    if src_obj is None or src_obj.type != "MESH" or len(src_obj.data.polygons) == 0:
        return None
    if len(src_obj.data.polygons) > max_polys:
        return None

    bpy.context.view_layer.update()
    me_copy = src_obj.data.copy()
    me_copy.name = f"{src_obj.name}_Outline"
    out_obj = bpy.data.objects.new(me_copy.name, me_copy)
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    for vg in src_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)
    s_vg_names = [vg.name for vg in src_obj.vertex_groups]
    for vi, v in enumerate(src_obj.data.vertices):
        for g in v.groups:
            if g.group < len(s_vg_names):
                out_obj.vertex_groups[s_vg_names[g.group]].add([vi], g.weight, "REPLACE")

    mw = src_obj.matrix_world
    inv_mw = mw.inverted()

    bm = bmesh.new()
    bm.from_mesh(me_copy)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    if len(bm.faces) == 0:
        bm.free()
        bpy.data.objects.remove(out_obj, do_unlink=True)
        return None
    bm.normal_update()

    # Scale-proportional spatial quantization so 0.02m and 5.0m rigs weld normals identically!
    grid_res = 2000.0 / max(scale_ref_h, 1e-4)
    pos_normals: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * grid_res)), int(round(w.y * grid_res)), int(round(w.z * grid_res)))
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
        key = (int(round(w.x * grid_res)), int(round(w.y * grid_res)), int(round(w.z * grid_res)))
        v.co = inv_mw @ (w + pos_normals[key] * thickness_m)

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me_copy)
    bm.free()

    me_copy.materials.clear()
    me_copy.materials.append(outline_mat)
    kit.set_smooth(out_obj)
    if arm is not None:
        mod = out_obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
    return out_obj


# =============================================================================
# Scale-Invariant Bespoke 3D Anime Mane, Crowns/Horns, Collars & Halos
# =============================================================================

def attach_emperor_mane_hair(
    arm: bpy.types.Object,
    lm: dict,
    hair_mat: bpy.types.Material,
    name: str = "Orig_AnimeHair",
    style: str = "tempest_spiky",
    scale_mul: float = 1.0,
) -> bpy.types.Object:
    """Scale-invariant 3D diamond-crescent anime sovereign hair/mane weighted to `head_bone`."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    H = lm["height"]
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    hw = max(H * 0.042, (h_mx.x - h_mn.x) * 0.52) * scale_mul
    hd = max(H * 0.042, (h_mx.y - h_mn.y) * 0.52) * scale_mul
    hh = max(H * 0.068, (h_mx.z - h_mn.z)) * scale_mul
    cy = 0.5 * (h_mn.y + h_mx.y) + hd * 0.14
    top_z = h_mx.z - hh * 0.05
    min_r = H * 0.0006

    def spike(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
        pts = kit.catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.28)) if t < 0.28 else (wm * (1.0 - ((t - 0.28) / 0.72) ** 1.45))
            dt = dm * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.9))
            ws.append(max(min_r, wt))
            ds.append(max(min_r, dt))
        kit.add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=8, crescent=0.32, cap_tip=True)

    # Inner scalp cap tucked cleanly inside spike roots (never pokes out like a bald dome!)
    dome_vs = kit.add_ellipsoid(
        bm,
        Vector((cx, cy + hd * 0.24, top_z - hh * 0.16)),
        Vector((hw * 0.76, hd * 0.66, hh * 0.24)),
        u_seg=18,
        v_seg=10,
        uv_layer=uv,
    )
    min_y_safe = h_mn.y + hd * 0.86
    for v in dome_vs:
        if v.co.y < min_y_safe:
            v.co.y = min_y_safe

    # Front-upper swept imperial hairline crest locks (frames upper crown above diadem without covering brow!)
    for j in range(7):
        jf = (j / 6.0) * 2.0 - 1.0
        jang = jf * math.radians(62)
        fx0 = cx + math.sin(jang) * hw * 0.56
        fy0 = 0.5 * (h_mn.y + h_mx.y) - hd * 0.28 + abs(jf) * hd * 0.22
        flift = hh * (0.48 - 0.12 * abs(jf) + (0.08 if j % 2 == 0 else 0.0))
        spike([
            Vector((fx0, fy0, top_z - hh * 0.14)),
            Vector((fx0 + math.sin(jang) * hw * 0.30, fy0 + hd * 0.26, top_z + flift * 0.68)),
            Vector((fx0 + math.sin(jang) * hw * 0.62, fy0 + hd * 0.72, top_z + flift)),
        ], hw * 0.22, hw * 0.30, hw * 0.16, Vector((math.sin(jang) * 0.65, 0.35, 0.68)))

    n_crown = 13 if style == "long_mane" else 11
    for i in range(n_crown):
        frac = (i / float(n_crown - 1)) * 2.0 - 1.0
        ang = frac * math.radians(88)
        sx0 = cx + math.sin(ang) * hw * 0.64
        sy0 = cy + hd * 0.10 + abs(frac) * hd * 0.20
        if style == "long_mane":
            # Regal flowing lion-sovereign mane cascading behind shoulders + upper crown spikes
            drop = hh * (1.42 + (0.22 if i % 2 == 0 else 0.0))
            flare = math.sin(ang) * hw * 1.22
            spike([
                Vector((sx0, sy0 + hd * 0.22, top_z - hh * 0.06)),
                Vector((sx0 + flare * 0.65, sy0 + hd * 0.98, top_z - drop * 0.34)),
                Vector((sx0 + flare * 1.08, sy0 + hd * 1.42, top_z - drop)),
            ], hw * 0.25, hw * 0.34, hw * 0.18, Vector((math.sin(ang) * 0.6, 0.8, 0.15)))
            if i % 2 == 0:
                lift = hh * (0.54 - 0.12 * abs(frac))
                spike([
                    Vector((sx0, sy0 + hd * 0.05, top_z - hh * 0.05)),
                    Vector((sx0 + flare * 0.35, sy0 + hd * 0.55, top_z + lift * 0.65)),
                    Vector((sx0 + flare * 0.68, sy0 + hd * 0.95, top_z + lift)),
                ], hw * 0.20, hw * 0.27, hw * 0.15, Vector((math.sin(ang) * 0.7, 0.5, 0.5)))
        elif style == "solar_flames":
            lift = hh * (0.88 - 0.18 * abs(frac) + (0.14 if i % 2 == 0 else 0.0))
            back = hd * (0.58 + 0.25 * (1.0 - abs(frac)))
            flare = math.sin(ang) * hw * 0.96
            spike([
                Vector((sx0, sy0, top_z - hh * 0.08)),
                Vector((sx0 + flare * 0.45, sy0 + back * 0.35, top_z + lift * 0.55)),
                Vector((sx0 + flare * 0.78, sy0 + back, top_z + lift)),
            ], hw * 0.26, hw * 0.34, hw * 0.19, Vector((math.sin(ang) * 0.7, 0.4, 0.6)))
        else:
            lift = hh * (0.56 - 0.14 * abs(frac) + (0.11 if i % 2 == 0 else -0.03))
            flare = math.sin(ang) * hw * 1.15
            back = hd * (1.08 + 0.28 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0, top_z - hh * 0.08)),
                Vector((sx0 + flare * 0.55, sy0 + back * 0.50, top_z + lift * 0.64)),
                Vector((sx0 + flare, sy0 + back, top_z + lift)),
            ], hw * 0.24, hw * 0.32, hw * 0.18, Vector((math.sin(ang) * 0.75, 0.55, 0.45)))

    obj = kit.create_mesh_in_armature(name, bm, arm, hair_mat, smooth=True)
    kit.assign_single_bone_weight(obj, lm["head_bone"])
    return obj


def attach_emperor_crown_or_horns(
    arm: bpy.types.Object,
    lm: dict,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    kind: str = "star_diadem",
    prefix: str = "Orig",
    scale_mul: float = 1.0,
    crown_z_lift: float = 0.0,
) -> list[bpy.types.Object]:
    """Scale-invariant sculpted 3D `star_diadem` or `dragon_horns` weighted to `head_bone`."""
    H = lm["height"]
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(H * 0.044, (h_mx.x - h_mn.x) * 0.53) * scale_mul
    hd = max(H * 0.044, (h_mx.y - h_mn.y) * 0.53) * scale_mul
    hh = max(H * 0.072, (h_mx.z - h_mn.z)) * scale_mul
    # Anchor crown_z to TOP of cranium `h_mx.z` so diadem sits cleanly on upper forehead above brows!
    crown_z = h_mx.z - hh * (0.13 if kind == "dragon_horns" else 0.07) + hh * crown_z_lift
    created: list[bpy.types.Object] = []

    bm_g = bmesh.new()
    bm_glow = bmesh.new()
    bm_d = bmesh.new()

    if kind == "dragon_horns":
        # Imperial circlet + center jewel + twin swept-up/back sculpted golden-obsidian dragon horns
        c_pts = [
            Vector((cx + hw * 1.05 * math.sin(a), cy - hd * 1.04 * math.cos(a), crown_z))
            for a in (math.radians(d) for d in range(-112, 113, 14))
        ]
        kit.add_tube(bm_g, c_pts, [hw * 0.060] * len(c_pts), n_sides=8, cap_ends=True)
        kit.add_ellipsoid(
            bm_glow,
            Vector((cx, cy - hd * 1.08, crown_z + hh * 0.03)),
            Vector((hw * 0.15, hw * 0.07, hh * 0.11)),
            u_seg=12,
            v_seg=8,
        )
        for s in (-1, 1):
            h_spine = kit.catmull_rom([
                Vector((cx + s * hw * 0.74, cy - hd * 0.42, crown_z + hh * 0.02)),
                Vector((cx + s * hw * 1.38, cy - hd * 0.08, crown_z + hh * 0.48)),
                Vector((cx + s * hw * 1.66, cy + hd * 0.42, crown_z + hh * 1.05)),
            ], 4)
            nh = len(h_spine)
            kit.add_tube(bm_d, h_spine, [hw * 0.22 * (1.0 - 0.88 * (i / (nh - 1))) for i in range(nh)], n_sides=10, cap_ends=True)
            n_base = max(2, nh // 3)
            kit.add_tube(bm_g, h_spine[:n_base], [hw * 0.25 * (1.0 - 0.35 * (i / max(1, n_base))) for i in range(n_base)], n_sides=10, cap_ends=True)
    else:
        # "star_diadem": Multi-spire Imperial Star-Eclipse Diadem Crown!
        c_pts = [
            Vector((cx + hw * 1.06 * math.sin(a), cy - hd * 1.05 * math.cos(a), crown_z + hh * 0.05 * math.cos(a * 1.5)))
            for a in (math.radians(d) for d in range(-120, 121, 12))
        ]
        kit.add_tube(bm_g, c_pts, [hw * 0.060] * len(c_pts), n_sides=8, cap_ends=True)
        # Center sovereign spire + twin flanked wing spires
        for deg, h_sp, w_sp in ((0, 0.30, 0.115), (-34, 0.20, 0.080), (34, 0.20, 0.080), (-66, 0.14, 0.065), (66, 0.14, 0.065)):
            ar = math.radians(deg)
            bx = cx + hw * 1.06 * math.sin(ar)
            by = cy - hd * 1.06 * math.cos(ar)
            spire = [
                Vector((bx, by, crown_z - hh * 0.03)),
                Vector((bx + hw * 0.08 * math.sin(ar), by - hd * 0.05 * math.cos(ar), crown_z + hh * h_sp)),
            ]
            kit.add_tube(bm_g, spire, [hw * w_sp, hw * 0.014], n_sides=6, cap_ends=True)
        kit.add_ellipsoid(
            bm_glow,
            Vector((cx, cy - hd * 1.12, crown_z + hh * 0.07)),
            Vector((hw * 0.13, hw * 0.06, hh * 0.10)),
            u_seg=12,
            v_seg=8,
        )

    for nm_s, bm_s, mat_s in (
        (f"{prefix}_CrownGold", bm_g, gold_mat),
        (f"{prefix}_CrownGlow", bm_glow, glow_mat),
        (f"{prefix}_CrownDark", bm_d, dark_mat),
    ):
        if len(bm_s.faces) > 0:
            o = kit.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            kit.assign_single_bone_weight(o, lm["head_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_emperor_collar_and_halo(
    arm: bpy.types.Object,
    lm: dict,
    main_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    add_collar: bool = True,
    halo_kind: str = "thunder_ring",
    prefix: str = "Orig",
    collar_scale: float = 1.0,
) -> list[bpy.types.Object]:
    """Scale-invariant high sovereign battle-collar & floating elemental halo weighted to `chest_bone`."""
    H = lm["height"]
    cx = lm["cx"]
    neck_p = lm["neck_pos"]
    chest_p = lm["chest_pos"]
    created: list[bpy.types.Object] = []

    if add_collar:
        bm_c = bmesh.new()
        bm_cg = bmesh.new()
        rx_b = H * 0.064 * collar_scale
        ry_b = H * 0.058 * collar_scale
        h_col = H * 0.068 * collar_scale
        n_a, n_z = 22, 3
        a0, a1 = math.radians(-128), math.radians(128)
        grid = []
        top_r = []
        for iz in range(n_z + 1):
            tz = iz / float(n_z)
            row = []
            for ia in range(n_a + 1):
                ang = a0 + (a1 - a0) * (ia / float(n_a))
                bw = math.cos(ang) * 0.5 + 0.5
                fl = H * 0.019 * collar_scale * (tz ** 1.2)
                x = cx + (rx_b + fl) * math.sin(ang)
                y = neck_p.y + H * 0.008 + (ry_b + fl) * math.cos(ang)
                z = neck_p.z - H * 0.018 + (h_col * (0.75 + 0.35 * bw)) * tz
                row.append(bm_c.verts.new(Vector((x, y, z))))
                if iz == n_z:
                    top_r.append(Vector((x, y, z)))
            grid.append(row)
        for iz in range(n_z):
            for ia in range(n_a):
                bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
        kit.add_tube(bm_cg, top_r, [H * 0.0055 * collar_scale] * len(top_r), n_sides=8, cap_ends=True)

        co = kit.create_mesh_in_armature(f"{prefix}_StormCollar", bm_c, arm, main_mat, smooth=True)
        cg = kit.create_mesh_in_armature(f"{prefix}_CollarGold", bm_cg, arm, gold_mat, smooth=True)
        for o in (co, cg):
            kit.assign_single_bone_weight(o, lm["chest_bone"])
            created.append(o)

    if halo_kind in ("thunder_ring", "solar_ribbon", "star_crest"):
        bm_h = bmesh.new()
        bm_hg = bmesh.new()
        # Use measured `torso_back_y` (immune to 3-meter dragon tails!)
        back_y = max(chest_p.y + H * 0.14, lm["torso_back_y"] + H * 0.045)
        hz = chest_p.z + H * 0.11
        hr = H * 0.21
        if halo_kind == "thunder_ring":
            ring_pts = [
                Vector((cx + hr * math.cos(2 * math.pi * k / 28), back_y, hz + hr * math.sin(2 * math.pi * k / 28)))
                for k in range(28)
            ]
            kit.add_tube(bm_h, ring_pts, [H * 0.0095] * 28, n_sides=10, closed=True)
            for k in range(0, 28, 4):
                p = ring_pts[k]
                kit.add_ellipsoid(bm_hg, p, Vector((H * 0.023, H * 0.016, H * 0.023)), u_seg=12, v_seg=8)
                # Sculpted tomoe/thunder spike radiating outward
                ang = 2 * math.pi * k / 28
                sp1 = p + Vector((math.cos(ang) * H * 0.048, 0.0, math.sin(ang) * H * 0.048))
                kit.add_tube(bm_h, [p, sp1], [H * 0.011, H * 0.002], n_sides=6, cap_ends=True)
        elif halo_kind == "solar_ribbon":
            rib_ctrl = [
                Vector((cx - hr * 0.86, chest_p.y - H * 0.01, chest_p.z - H * 0.04)),
                Vector((cx - hr * 1.14, back_y - H * 0.02, hz + hr * 0.18)),
                Vector((cx,             back_y + H * 0.03, hz + hr * 0.94)),
                Vector((cx + hr * 1.14, back_y - H * 0.02, hz + hr * 0.18)),
                Vector((cx + hr * 0.86, chest_p.y - H * 0.01, chest_p.z - H * 0.04)),
            ]
            sm = kit.catmull_rom(rib_ctrl, 5)
            ns = len(sm)
            rads = [H * (0.014 + 0.016 * math.sin(math.pi * i / (ns - 1))) for i in range(ns)]
            kit.add_tube(bm_hg, sm, rads, n_sides=12, cap_ends=True, rx_scale=1.45, ry_scale=0.55)
        else:  # "star_crest"
            ring_pts = [
                Vector((cx + hr * 0.74 * math.cos(2 * math.pi * k / 24), back_y, hz + hr * 0.74 * math.sin(2 * math.pi * k / 24)))
                for k in range(24)
            ]
            kit.add_tube(bm_h, ring_pts, [H * 0.0085] * 24, n_sides=8, closed=True)
            for a_deg in (0, 45, 90, 135, 180, 225, 270, 315):
                ar = math.radians(a_deg)
                r_out = hr * (1.04 if a_deg % 90 == 0 else 0.86)
                p0 = Vector((cx + hr * 0.45 * math.cos(ar), back_y, hz + hr * 0.45 * math.sin(ar)))
                p1 = Vector((cx + r_out * math.cos(ar), back_y, hz + r_out * math.sin(ar)))
                kit.add_tube(bm_hg if a_deg % 90 == 0 else bm_h, [p0, p1], [H * 0.016, H * 0.0025], n_sides=6, cap_ends=True)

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


# =============================================================================
# Normal-Map-Safe 2K->1K Studio Texture Atelier + Custom UV Copyright Cleaners
# =============================================================================

def collect_non_albedo_images() -> set[str]:
    """Identify tangent-space Normal Maps, Roughness/Metallic Maps & Special Emissive Ramps."""
    skip: set[str] = set()
    for img in bpy.data.images:
        nl = img.name.lower()
        if any(tag in nl for tag in ("normal", "rough", "metal", "orm", "eyeflame_emissive")):
            skip.add(img.name)
        if img.colorspace_settings.name not in ("sRGB", ""):
            skip.add(img.name)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for link in mat.node_tree.links:
            if link.to_node.type == "NORMAL_MAP" and link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                skip.add(link.from_node.image.name)
    return skip


def poly_uv_mask_for_vg(obj: bpy.types.Object | None, vg_substr: str, w: int, h: int, grow: int = 3) -> np.ndarray | None:
    """Rasterize a UV mask (`(h, w)` in PIL top-down coords!) of polygons weighted to `vg_substr`."""
    if obj is None or obj.type != "MESH" or obj.data.uv_layers.active is None:
        return None
    vgs = [g.name.lower() for g in obj.vertex_groups]
    target_gis = {i for i, nm in enumerate(vgs) if vg_substr.lower() in nm}
    if not target_gis:
        return None

    me = obj.data
    me.calc_loop_triangles()
    uv_data = me.uv_layers.active.data
    verts = me.vertices
    out = np.zeros((h, w), dtype=bool)

    for tri in me.loop_triangles:
        has_vg = False
        for vi in tri.vertices:
            if sum(g.weight for g in verts[vi].groups if g.group in target_gis) >= 0.45:
                has_vg = True
                break
        if not has_vg:
            continue
        pts = np.array([(uv_data[li].uv.x % 1.0 * w, (1.0 - (uv_data[li].uv.y % 1.0)) * h) for li in tri.loops])
        x0, y0 = np.maximum(np.floor(pts.min(0)).astype(int) - grow, 0)
        x1, y1 = np.minimum(np.ceil(pts.max(0)).astype(int) + grow, (w - 1, h - 1))
        if x1 < x0 or y1 < y0:
            continue
        out[y0 : y1 + 1, x0 : x1 + 1] = True
    return out if out.any() else None


def restyle_emperor_textures(
    work_dir: str,
    prefix: str,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    preserve_skin: bool = True,
    skin_tint_hex: str | None = None,
    pink_hair_to_hex: str | None = None,
    pre_edit_mode: str | None = None,
    hammer_uv_mask_npy: str | None = None,
    hammer_glow_hex: str = "#38bdf8",
) -> int:
    """Normal-map-safe 2048->1024 cel-shaded Original-IP texture restyler with surgical UV cleaners."""
    os.makedirs(work_dir, exist_ok=True)
    skip_imgs = collect_non_albedo_images()
    count = 0

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        if "orig_" in img.name.lower() or img.name in skip_imgs:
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

        is_large_atlas = (img.size[0] >= 512 and img.size[1] >= 512)
        apply_pre = pre_edit_mode if is_large_atlas else None
        apply_hammer_npy = (
            hammer_uv_mask_npy
            if (hammer_uv_mask_npy and "tripo_tex_0" in img.name.lower() and os.path.exists(hammer_uv_mask_npy))
            else None
        )

        kit.run_pil(f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open({src_p!r}).convert("RGBA")
W = 2048
im_w = im.resize((W, W), Image.LANCZOS)
mode = {apply_pre!r}

def sample_box(img_rgba, x0, y0, x1, y1):
    crop = np.asarray(img_rgba.crop((int(x0*W), int(y0*W), int(x1*W), int(y1*W))), dtype=np.float32)
    m = crop[..., :3].mean(axis=(0, 1))
    return (int(round(m[0])), int(round(m[1])), int(round(m[2])), 255)

def soft_fill(img_rgba, x0, y0, x1, y1, col_rgba, blur_px=14):
    pm = Image.new("L", (W, W), 0)
    ImageDraw.Draw(pm).rectangle([(int(x0*W), int(y0*W)), (int(x1*W), int(y1*W))], fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(blur_px))
    img_rgba.paste(Image.new("RGBA", (W, W), col_rgba), (0, 0), pm)

def mirror_inpaint(img_rgba, cx_frac, dst_x0, dst_y0, dst_x1, dst_y1, blur_px=10):
    # Reflect clean symmetric eye/cheek across `cx_frac` onto scarred side (`dst_x0..dst_x1`)!
    arr_m = np.array(img_rgba)
    ix0, ix1 = int(round(dst_x0 * W)), int(round(dst_x1 * W))
    iy0, iy1 = int(round(dst_y0 * W)), int(round(dst_y1 * W))
    icx = int(round(cx_frac * W))
    patch = arr_m.copy()
    for x in range(ix0, ix1):
        sx = max(0, min(W - 1, 2 * icx - x))
        patch[iy0:iy1, x] = arr_m[iy0:iy1, sx]
    pm = Image.new("L", (W, W), 0)
    ImageDraw.Draw(pm).rectangle([(ix0, iy0), (ix1, iy1)], fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(blur_px))
    img_rgba.paste(Image.fromarray(patch, "RGBA"), (0, 0), pm)

if mode == "kaido_base":
    # 1. Erase chest/rib X-scar cleanly with sampled pectoral skin!
    sk = sample_box(im_w, 0.620, 0.525, 0.680, 0.565)
    soft_fill(im_w, 0.700, 0.512, 0.782, 0.582, sk, blur_px=16)
    # 2. Erase white pirate skull tattoo on left arm dragon-scale sleeve by tiling clean adjacent scales!
    arr_k = np.array(im_w)
    sx0, sx1 = int(0.848 * W), int(0.910 * W)
    dx0, dx1 = int(0.912 * W), int(0.974 * W)
    dy0, dy1 = int(0.722 * W), int(0.790 * W)
    tile = Image.fromarray(arr_k[dy0:dy1, sx0:sx1]).resize((dx1 - dx0, dy1 - dy0), Image.LANCZOS)
    pm = Image.new("L", (W, W), 0)
    ImageDraw.Draw(pm).ellipse([(dx0 - 6, dy0 - 6), (dx1 + 6, dy1 + 6)], fill=255)
    pm = pm.filter(ImageFilter.GaussianBlur(10))
    layer = im_w.copy()
    layer.paste(tile, (dx0, dy0))
    im_w.paste(layer, (0, 0), pm)
    # 3. Clean belt sash markings
    sash_c = sample_box(im_w, 0.730, 0.340, 0.820, 0.380)
    soft_fill(im_w, 0.705, 0.405, 0.835, 0.446, sash_c, blur_px=8)

elif mode == "bigmom":
    # 1. Erase Napoleon skull bicorne emblems in UV space
    soft_fill(im_w, 0.495, 0.110, 0.755, 0.245, (88, 28, 135, 255), blur_px=10)
    soft_fill(im_w, 0.495, 0.500, 0.605, 0.610, (88, 28, 135, 255), blur_px=8)
    # 2. Erase arm heart tattoo with sampled clean skin
    arm_sk = sample_box(im_w, 0.835, 0.865, 0.880, 0.910)
    soft_fill(im_w, 0.878, 0.912, 0.940, 0.988, arm_sk, blur_px=12)
    # 3. Transform pink polka-dot dress (x=0.500..0.812, y=0.724..0.904) into smooth royal pleated gown + gold filigree hem!
    arr_b = np.array(im_w, dtype=np.float32)
    x0, x1 = int(0.500 * W), int(0.812 * W)
    y0, y1 = int(0.724 * W), int(0.904 * W)
    sub = arr_b[y0:y1, x0:x1, :3]
    # Replace dark polka-dot circles by taking the 82nd percentile along horizontal windows (preserves vertical cloth folds!)
    gh, gw, _ = sub.shape
    xx = np.linspace(0.0, 1.0, gw, dtype=np.float32)[None, :, None]
    yy = np.linspace(0.0, 1.0, gh, dtype=np.float32)[:, None, None]
    pleat = 0.84 + 0.16 * np.cos(xx * math.pi * 12.0)
    vgrad = 1.04 - 0.20 * (yy ** 1.1)
    # Base royal magenta-crimson value ready for palette restyler
    gown = np.zeros_like(sub)
    gown[..., 0] = np.clip(188.0 * pleat[..., 0] * vgrad[..., 0], 0, 255)
    gown[..., 1] = np.clip(42.0  * pleat[..., 0] * vgrad[..., 0], 0, 255)
    gown[..., 2] = np.clip(124.0 * pleat[..., 0] * vgrad[..., 0], 0, 255)
    # Gold imperial filigree band near lower hem
    hem_y0 = int(gh * 0.82)
    hem_y1 = int(gh * 0.90)
    gown[hem_y0:hem_y1, :, 0] = 242.0
    gown[hem_y0:hem_y1, :, 1] = 196.0
    gown[hem_y0:hem_y1, :, 2] = 48.0
    arr_b[y0:y1, x0:x1, :3] = gown
    im_w = Image.fromarray(np.clip(arr_b, 0, 255).astype(np.uint8), "RGBA")

elif mode == "shanks":
    # Mirror-inpaint all 3 copies of Shanks's 3-line left-eye scar while keeping 100% of his fierce eye & brow!
    mirror_inpaint(im_w, cx_frac=0.2500, dst_x0=0.262, dst_y0=0.625, dst_x1=0.372, dst_y1=0.790, blur_px=8)
    mirror_inpaint(im_w, cx_frac=0.1255, dst_x0=0.133, dst_y0=0.852, dst_x1=0.242, dst_y1=0.998, blur_px=8)
    mirror_inpaint(im_w, cx_frac=0.3755, dst_x0=0.383, dst_y0=0.852, dst_x1=0.492, dst_y1=0.998, blur_px=8)

elif mode == "whitebeard":
    # 1. Erase purple Jolly Roger emblem on back of white coat (0.340..0.486, 0.045..0.365)
    coat_w = sample_box(im_w, 0.370, 0.008, 0.480, 0.042)
    soft_fill(im_w, 0.340, 0.045, 0.486, 0.365, coat_w, blur_px=12)
    # 2. Erase purple Jolly Roger tattoo on bare muscular back edge (0.498..0.548, 0.570..0.706)
    back_sk = sample_box(im_w, 0.550, 0.600, 0.595, 0.675)
    soft_fill(im_w, 0.498, 0.570, 0.548, 0.706, back_sk, blur_px=12)
    # 3. Clean chest scars (0.635..0.800, 0.585..0.675) gently & turn black skull-bandana island into silver-platinum hair base!
    pec_sk = sample_box(im_w, 0.560, 0.530, 0.610, 0.575)
    soft_fill(im_w, 0.640, 0.598, 0.796, 0.668, pec_sk, blur_px=16)
    soft_fill(im_w, 0.045, 0.112, 0.155, 0.355, (218, 228, 244, 255), blur_px=8)
    soft_fill(im_w, 0.175, 0.018, 0.322, 0.125, (218, 228, 244, 255), blur_px=8)

elif mode == "rayleigh":
    # Mirror-inpaint Rayleigh's vertical right-eye scar across nose centerline (0.240 & lower patch 0.386)
    mirror_inpaint(im_w, cx_frac=0.2400, dst_x0=0.145, dst_y0=0.680, dst_x1=0.215, dst_y1=0.840, blur_px=7)
    mirror_inpaint(im_w, cx_frac=0.3860, dst_x0=0.302, dst_y0=0.875, dst_x1=0.355, dst_y1=0.975, blur_px=6)

arr = np.asarray(im_w, dtype=np.float32) / 255.0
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

is_skin_core = (
    ((hue <= 46.0) | (hue >= 346.0))
    & (sat >= 0.10) & (sat <= 0.58)
    & (lum >= 0.38)
    & (rgb[..., 0] > rgb[..., 2] * 1.10)
    & (rgb[..., 0] >= rgb[..., 1] * 1.01)
)
# Dilate & feather skin mask so rosy/cool muscle shadows & JPEG edges NEVER speckle dark!
skin_pil = Image.fromarray((is_skin_core.astype(np.uint8) * 255), "L")
skin_dil = skin_pil.filter(ImageFilter.MaxFilter(9))
is_skin_broad = (
    (np.asarray(skin_dil) > 0)
    & ((hue <= 52.0) | (hue >= 335.0))
    & (sat <= 0.64)
    & (lum >= 0.20)
    & (rgb[..., 0] >= rgb[..., 2] * 1.02)
) | is_skin_core
skin_soft_im = Image.fromarray((is_skin_broad.astype(np.uint8) * 255), "L").filter(ImageFilter.GaussianBlur(3.5))
skin_w = (np.asarray(skin_soft_im, dtype=np.float32) / 255.0)[..., None]
is_skin = is_skin_broad
is_ink = lum < 0.085
is_eye_white = (lum > 0.88) & (sat < 0.08)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0], dtype=np.float32)

p_col = hex_v({primary_hex!r})
s_col = hex_v({secondary_hex!r})
a_col = hex_v({accent_hex!r})

out_rgb = rgb.copy()
editable = (~is_ink) & (~is_eye_white)

def tint_region(base_rgb, mask, target_rgb, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    reg_lum = lum[mask]
    ref = max(float(np.percentile(reg_lum, 58)), 0.16)
    sh = np.clip(reg_lum / ref, 0.36, 1.32)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    base_rgb[mask] = np.clip(target_rgb[None, :] * sh[:, None], 0.0, 1.0)

# Optional dedicated pink-hair/fur to Platinum-Silver remapper (for Loki / Valen!)
m_pink_hair = np.zeros_like(editable)
if {pink_hair_to_hex!r} is not None:
    ph_col = hex_v({pink_hair_to_hex!r})
    m_pink_hair = editable & (sat >= 0.18) & ((hue >= 294.0) | (hue <= 10.0)) & (lum >= 0.24)
    tint_region(out_rgb, m_pink_hair, ph_col, contrast=0.72, lift=0.05)

rem_edit = editable & (~m_pink_hair)
m_accent = rem_edit & (sat > 0.35) & (hue >= 38.0) & (hue <= 72.0) & (lum > 0.38)
m_sat = rem_edit & (~m_accent) & (sat >= 0.22)
m_neut = rem_edit & (~m_accent) & (sat < 0.22)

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
    dark_target = np.clip(0.75 * s_col + 0.05 * np.ones(3, dtype=np.float32), 0.0, 1.0)
    tint_region(out_rgb, m_light_n, light_target, contrast=0.72)
    tint_region(out_rgb, m_dark_n, dark_target, contrast=0.78)

if np.any(m_accent):
    tint_region(out_rgb, m_accent, a_col, contrast=0.84)

# Optional Glowing Cyan-Violet Runic Warhammer tint on `Ragnir_Grip` UV islands!
if {apply_hammer_npy!r} is not None:
    hm = np.load({apply_hammer_npy!r})
    if hm.shape == out_rgb.shape[:2]:
        h_col = hex_v({hammer_glow_hex!r})
        hm_bright = hm & (lum >= 0.44) & (~is_skin)
        hm_dark = hm & (lum < 0.44) & (~is_ink) & (~is_skin)
        tint_region(out_rgb, hm_bright, h_col, contrast=0.85, lift=0.10)
        tint_region(out_rgb, hm_dark, np.clip(0.45 * s_col + 0.25 * h_col, 0.0, 1.0), contrast=0.82)

if {skin_tint_hex!r} is not None:
    st_col = hex_v({skin_tint_hex!r})
    skin_tinted = rgb.copy()
    tint_region(skin_tinted, is_skin, st_col, contrast=0.74)
    out_rgb = out_rgb * (1.0 - skin_w) + skin_tinted * skin_w
elif {preserve_skin!r}:
    # Silky-smooth feathered blend back to polished natural warm anime skin (zero macroblock speckles!)
    polished_skin = np.clip(rgb * np.array([1.03, 1.01, 0.99], dtype=np.float32), 0.0, 1.0)
    out_rgb = out_rgb * (1.0 - skin_w) + polished_skin * skin_w

res = np.concatenate([out_rgb, alpha], axis=-1)
final_im = Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS)
final_im.save({dst_p!r})
""")

        new_img = kit.load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            if not mat.name.startswith("Orig_"):
                mat.name = f"Orig_{prefix}_{mat.name}"[:60]
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.74, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.14, float(nd.inputs["Specular IOR Level"].default_value))
        count += 1
    return count


def tint_untextured_solid_materials(
    mapping: dict[str, tuple[str, float, float, str | None, float]],
) -> None:
    """Update untextured Principled BSDF materials by substring -> `(base_hex, rough, metal, emit_hex, emit_str)`."""
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        ml = mat.name.lower()
        for substr, (b_hex, rough, metal, e_hex, e_str) in mapping.items():
            if substr.lower() in ml:
                for nd in mat.node_tree.nodes:
                    if nd.type == "BSDF_PRINCIPLED":
                        if not nd.inputs["Base Color"].is_linked:
                            nd.inputs["Base Color"].default_value = kit.hex_lin(b_hex)
                        nd.inputs["Roughness"].default_value = rough
                        nd.inputs["Metallic"].default_value = metal
                        if e_hex and e_str > 0.0 and "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = kit.hex_lin(e_hex)
                            nd.inputs["Emission Strength"].default_value = e_str
                break


# =============================================================================
# Scale-Invariant Viral Cycles Anime Key-Visual Portrait Renderer (512x640)
# =============================================================================

def render_emperor_viral_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    is_dragon: bool = False,
    samples: int = 18,
    work_dir: str | None = None,
) -> None:
    """Scale-invariant Cycles `512x640` viral portrait renderer (handles 0.02m heroes & 8.5m dragons!)."""
    wdir = work_dir or WORK_DIR
    os.makedirs(wdir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    remove_dummy_icospheres()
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
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower() and len(o.data.vertices) > 0]
    pts: list[Vector] = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    W_char = max(1e-4, mx.x - mn.x)
    D_char = max(1e-4, mx.y - mn.y)
    H_char = max(1e-4, mx.z - mn.z)
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    # Locate posed head & chest bones for rock-solid framing unaffected by 7m dragon tails or 3m polearms!
    head_p = None
    chest_p = None
    if arm is not None and len(arm.pose.bones) > 0:
        head_bn = kit.find_bone_name(arm, ["Head_Face", "Bip001 Head", "Head", "head_0", "neck"])
        chest_bn = kit.find_bone_name(arm, ["Body_Chest", "Bip001 Spine2", "Spine2", "Chest", "Bip001 Spine1", "Spine"])
        head_p = arm.matrix_world @ arm.pose.bones[head_bn].head
        chest_p = arm.matrix_world @ arm.pose.bones[chest_bn].head

    if is_dragon:
        # Dramatic 3/4 SSR Dragon Summon Framing: focus fierce dragon head, horns, jaws, claws & upper coils!
        if head_p is not None and chest_p is not None:
            # Front 45% of dragon around head & forelimbs
            front_y_cut = mn.y + min(D_char * 0.48, max(H_char * 2.4, abs(chest_p.y - mn.y) * 1.65))
            f_pts = [p for p in pts if p.y <= front_y_cut]
            if len(f_pts) < 50:
                f_pts = pts
            f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
            f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
            fx = 0.55 * head_p.x + 0.45 * (0.5 * (f_mn.x + f_mx.x))
            fy = 0.58 * head_p.y + 0.42 * (0.5 * (f_mn.y + f_mx.y))
            fz = 0.50 * head_p.z + 0.50 * (0.5 * (f_mn.z + f_mx.z))
            tgt = Vector((fx, fy, fz))
            span = max(f_mx.z - f_mn.z, (f_mx.x - f_mn.x) * 0.92, (f_mx.y - f_mn.y) * 0.62)
            dist = span * 1.48
            loc = Vector((tgt.x - dist * 0.52, tgt.y - dist * 0.92, tgt.z + span * 0.16))
            H_ref = span
        else:
            span = max(W_char, H_char, D_char * 0.55)
            tgt = Vector((cx, mn.y + D_char * 0.25, mn.z + H_char * 0.54))
            dist = span * 1.42
            loc = Vector((tgt.x - dist * 0.50, tgt.y - dist * 0.90, tgt.z + H_char * 0.14))
            H_ref = span
        lens = 48.0
    else:
        # Scale-invariant Heroic Bust Framing (immune to 0.02m scale, 3m tails, or wide bisento spears!)
        if head_p is not None and chest_p is not None:
            H_body = max(1e-4, (head_p.z - mn.z) / 0.86) if (head_p.z - mn.z > H_char * 0.38) else H_char
            # Measure actual crown/hair top strictly near the head column (excludes tall vertical polearms!)
            crown_pts = [
                p for p in pts
                if abs(p.x - head_p.x) <= H_body * 0.26
                and abs(p.y - head_p.y) <= H_body * 0.28
                and p.z >= head_p.z - H_body * 0.05
            ]
            top_z = max((p.z for p in crown_pts), default=mx.z)
            # Measure upper torso + head width excluding extreme spear tips
            core_upper = [
                p for p in pts
                if p.z >= chest_p.z - H_body * 0.16
                and p.z <= top_z + H_body * 0.02
                and abs(p.x - chest_p.x) <= H_body * 0.48
                and abs(p.y - chest_p.y) <= H_body * 0.42
            ]
            ux = sum(p.x for p in core_upper) / len(core_upper) if core_upper else head_p.x
            uy = sum(p.y for p in core_upper) / len(core_upper) if core_upper else head_p.y
            core_w = (max(p.x for p in core_upper) - min(p.x for p in core_upper)) if core_upper else H_body * 0.48

            z_top_frame = min(top_z, head_p.z + H_body * 0.36) + H_body * 0.03
            z_bot_frame = min(chest_p.z - H_body * 0.14, head_p.z - H_body * 0.34)
            tgt = Vector((
                0.62 * head_p.x + 0.26 * chest_p.x + 0.12 * ux,
                0.62 * head_p.y + 0.26 * chest_p.y + 0.12 * uy,
                0.5 * (z_top_frame + z_bot_frame),
            ))
            bust_span = max(z_top_frame - z_bot_frame, H_body * 0.58, min(core_w * 0.84, H_body * 0.84))
            dist = bust_span * 1.54
            loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_body * 0.02))
            H_ref = H_body
        else:
            tgt = Vector((cx, cy, mx.z - H_char * 0.23))
            bust_span = H_char * 0.58
            dist = bust_span * 1.56
            loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_char * 0.015))
            H_ref = H_char
        lens = 56.0

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 2
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.cycles.transparent_max_bounces = 2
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
        ld.size = max(1e-4, sz)
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = lpos
        lo.rotation_euler = (tgt - lpos).to_track_quat("-Z", "Y").to_euler()

    # Exact inverse-square scaling (`(dist / 2.2) ** 2` WITHOUT 0.8 floor so 0.02m rigs aren't blasted 10000x!)
    scale_e = (dist / 2.2) ** 2
    add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, H_ref * 0.45)), 198.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, H_ref * 0.12)),  96.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, H_ref * 0.42)), 215.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, H_ref * 0.32)), 168.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    # Scale camera clip planes so 0.02m rigs and 15m dragons never clip!
    cam_d.clip_start = max(1e-5, dist * 0.02)
    cam_d.clip_end = max(50.0, dist * 40.0)
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    slug = os.path.splitext(os.path.basename(portrait_path))[0]
    rgba_png = os.path.join(wdir, f"portrait_fg_{slug}.png")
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
    fg_h = max(1, y_max - y_min)
    fg_w = max(1, x_max - x_min)
    # If subject silhouette is too small (< 56% of card height), auto-zoom cleanly to fill card!
    if fg_h < int(PH * 0.58) and fg_w < int(PW * 0.88):
        zoom = min(float(PH * 0.78) / fg_h, float(PW * 0.88) / fg_w, 1.85)
        crop = fg.crop((x_min, y_min, x_max + 1, y_max + 1))
        nw, nh = max(1, int(round(crop.width * zoom))), max(1, int(round(crop.height * zoom)))
        crop_z = crop.resize((nw, nh), Image.LANCZOS)
        canvas = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        px_x = int(round((PW - nw) * 0.5))
        px_y = int(round(PH * 0.08)) if not {is_dragon!r} else int(round((PH - nh) * 0.46))
        canvas.paste(crop_z, (px_x, px_y))
        fg = canvas
    elif y_min < int(PH * 0.01):
        # Top of crown slightly clipped at top edge: shift slightly down (keeps bottom anchored cleanly!)
        shift_y = int(PH * 0.04) - y_min
        shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
        shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        shifted.paste(fg, (max(-PW // 5, min(PW // 5, shift_x)), max(0, shift_y)))
        fg = shifted
    elif y_min > int(PH * 0.18) and y_max >= PH - 4:
        # Subject sits low in frame while touching bottom edge: scale up from bottom edge so bottom NEVER cuts off!
        zoom = min(float(PH - int(PH * 0.07)) / max(1, PH - y_min), 1.32)
        nw, nh = int(round(PW * zoom)), int(round(PH * zoom))
        fg_z = fg.resize((nw, nh), Image.LANCZOS)
        canvas = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        cx_z = int(round(0.5 * (x_min + x_max) * zoom))
        px_x = max(PW - nw, min(0, int(round(PW * 0.50 - cx_z))))
        canvas.paste(fg_z, (px_x, PH - nh))
        fg = canvas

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
# 22 Deliverable Specifications & Unified Emperor Sculptor
# =============================================================================

EMPEROR_SPECS: list[dict] = [
    # -------------------------------------------------------------------------
    # 1. DRAKONIS — Thương Long Bá Chúa (Kaido: 4 GLBs + 4 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "kaido_base",
        "label": "Drakonis (Base)",
        "src_file": "kaido_base.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/kaido_base.glb",
        "out_portrait": "public/assets/portraits_orig/kaido_base.jpg",
        "port_accent": "#a855f7",
        "port_secondary": "#f59e0b",
        "primary_hex": "#991b1b",
        "secondary_hex": "#1e1b2e",
        "accent_hex": "#f59e0b",
        "preserve_skin": True,
        "pre_edit_mode": "kaido_base",
        "surgery": "kaido_strip_horns",
        "hair": ("tempest_spiky", "#141020", "#b91c1c", "#f59e0b", 1.05),
        "headgear": ("dragon_horns", "#f59e0b", "#a855f7", "#141020", 1.08),
        "collar_halo": (True, "thunder_ring", "#1e1b2e", "#f59e0b", "#a855f7", 1.06),
        "is_dragon": False,
    },
    {
        "slug": "kaido_hybrid",
        "label": "Drakonis (Hybrid)",
        "src_file": "kaido_hybrid.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/kaido_hybrid.glb",
        "out_portrait": "public/assets/portraits_orig/forms/kaido_hybrid.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#a855f7",
        "primary_hex": "#1d4ed8",
        "secondary_hex": "#3b0764",
        "accent_hex": "#facc15",
        "preserve_skin": False,
        "hair": ("solar_flames", "#1e1b4b", "#38bdf8", "#a855f7", 1.02),
        "headgear": ("dragon_horns", "#facc15", "#38bdf8", "#1e1b4b", 1.05),
        "collar_halo": (True, "solar_ribbon", "#1e3a8a", "#facc15", "#38bdf8", 1.05),
        "is_dragon": False,
    },
    {
        "slug": "kaido_dragon",
        "label": "Drakonis (Sky Dragon)",
        "src_file": "kaido_dragon.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/kaido_dragon.glb",
        "out_portrait": "public/assets/portraits_orig/forms/kaido_dragon.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "primary_hex": "#1d4ed8",
        "secondary_hex": "#cbd5e1",
        "accent_hex": "#facc15",
        "preserve_skin": False,
        "dragon_sheen": ("#38bdf8", 0.14, 0.65),
        "hair": None,
        "headgear": None,
        "collar_halo": None,
        "is_dragon": True,
    },
    {
        "slug": "kaido_flamedragon",
        "label": "Drakonis (Flame Dragon)",
        "src_file": "kaido_flamedragon.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/kaido_flamedragon.glb",
        "out_portrait": "public/assets/portraits_orig/forms/kaido_flamedragon.jpg",
        "port_accent": "#f97316",
        "port_secondary": "#facc15",
        "primary_hex": "#dc2626",
        "secondary_hex": "#f97316",
        "accent_hex": "#fde047",
        "preserve_skin": False,
        "dragon_sheen": ("#f97316", 0.36, 1.15),
        "hair": None,
        "headgear": None,
        "collar_halo": None,
        "is_dragon": True,
    },

    # -------------------------------------------------------------------------
    # 2. ASTRALIA — Linh Hồn Nữ Hoàng (Big Mom: 2 GLBs + 2 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "bigmom_soul",
        "label": "Astralia (Soul Empress)",
        "src_file": "bigmom_soul.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/bigmom_soul.glb",
        "out_portrait": "public/assets/portraits_orig/bigmom_soul.jpg",
        "port_accent": "#ec4899",
        "port_secondary": "#facc15",
        "primary_hex": "#581c87",
        "secondary_hex": "#be185d",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pink_hair_to_hex": "#d8b4fe",
        "pre_edit_mode": "bigmom",
        "surgery": "bigmom_strip_skull_hat",
        "hair": ("long_mane", "#a855f7", "#f472b6", "#facc15", 1.04),
        "headgear": ("star_diadem", "#facc15", "#ec4899", "#3b0764", 1.08),
        "collar_halo": (True, "solar_ribbon", "#581c87", "#facc15", "#ec4899", 1.12),
        "is_dragon": False,
    },
    {
        "slug": "bigmom_awakened",
        "label": "Astralia (Awakened)",
        "src_file": "bigmom_awakened.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/bigmom_awakened.glb",
        "out_portrait": "public/assets/portraits_orig/forms/bigmom_awakened.jpg",
        "port_accent": "#f97316",
        "port_secondary": "#a855f7",
        "primary_hex": "#7e22ce",
        "secondary_hex": "#ea580c",
        "accent_hex": "#fde047",
        "preserve_skin": True,
        "pre_edit_mode": "bigmom",
        "surgery": "bigmom_strip_skull_hat",
        "hair": ("solar_flames", "#c084fc", "#f97316", "#fde047", 1.02),
        "headgear": ("star_diadem", "#fde047", "#f97316", "#4c1d95", 1.08),
        "collar_halo": (True, "solar_ribbon", "#6b21a8", "#fde047", "#f97316", 1.12),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 3. VALEN — Cổ Thần Hắc Lôi (Loki: 6 GLBs + 6 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "loki_base",
        "label": "Valen (Black-Thunder)",
        "src_file": "loki_base.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/loki_base.glb",
        "out_portrait": "public/assets/portraits_orig/loki_base.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#a855f7",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#0f172a",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pink_hair_to_hex": "#e2e8f0",
        "hammer_glow_hex": "#38bdf8",
        "hair": ("long_mane", "#94a3b8", "#e2e8f0", "#38bdf8", 0.96),
        "headgear": None,
        "collar_halo": (True, "thunder_ring", "#0f172a", "#facc15", "#38bdf8", 1.02),
        "is_dragon": False,
    },
    {
        "slug": "loki_ragnir",
        "label": "Valen (Ragnir Unleashed)",
        "src_file": "loki_ragnir.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/loki_ragnir.glb",
        "out_portrait": "public/assets/portraits_orig/forms/loki_ragnir.jpg",
        "port_accent": "#ef4444",
        "port_secondary": "#38bdf8",
        "primary_hex": "#172554",
        "secondary_hex": "#0f172a",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pink_hair_to_hex": "#f1f5f9",
        "hammer_glow_hex": "#38bdf8",
        "solid_mats": {
            "HakiObsidianCore": ("#090d16", 0.45, 0.3, "#38bdf8", 0.55),
            "HakiCrimsonLightning": ("#ef4444", 0.35, 0.1, "#ef4444", 1.85),
            "HakiVioletLightning": ("#38bdf8", 0.35, 0.1, "#7c3aed", 1.85),
        },
        "hair": ("long_mane", "#94a3b8", "#dbeafe", "#ef4444", 0.96),
        "headgear": None,
        "collar_halo": (True, "thunder_ring", "#172554", "#facc15", "#ef4444", 1.02),
        "is_dragon": False,
    },
    {
        "slug": "loki_hybrid",
        "label": "Valen (Runic Hybrid)",
        "src_file": "loki_hybrid.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/loki_hybrid.glb",
        "out_portrait": "public/assets/portraits_orig/forms/loki_hybrid.jpg",
        "port_accent": "#facc15",
        "port_secondary": "#a855f7",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#3b0764",
        "accent_hex": "#facc15",
        "preserve_skin": False,
        "pink_hair_to_hex": "#e2e8f0",
        "solid_mats": {
            "DragonClawGold": ("#facc15", 0.42, 0.72, "#f59e0b", 0.15),
            "NidhoggrScale": ("#172554", 0.58, 0.25, "#38bdf8", 0.12),
            "HybridClothFur": ("#0f172a", 0.82, 0.05, None, 0.0),
            "WingMembrane": ("#3b0764", 0.68, 0.10, "#7c3aed", 0.22),
            "LightningGoldGlow": ("#fde047", 0.30, 0.1, "#facc15", 1.9),
            "LightningVioletGlow": ("#38bdf8", 0.30, 0.1, "#a855f7", 1.9),
        },
        "hair": None,
        "headgear": None,
        "collar_halo": (False, "thunder_ring", "#1e3a8a", "#facc15", "#a855f7", 1.0),
        "is_dragon": False,
    },
    {
        "slug": "loki_dragon",
        "label": "Valen (Runic Wyvern)",
        "src_file": "loki_dragon.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/loki_dragon.glb",
        "out_portrait": "public/assets/portraits_orig/forms/loki_dragon.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#0f172a",
        "accent_hex": "#38bdf8",
        "preserve_skin": False,
        "pink_hair_to_hex": "#cbd5e1",
        "solid_mats": {
            "ObsidianSpikes": ("#0f172a", 0.46, 0.55, "#38bdf8", 0.28),
            "RazorTalons": ("#facc15", 0.38, 0.75, "#f59e0b", 0.18),
        },
        "hair": None,
        "headgear": None,
        "collar_halo": None,
        "is_dragon": True,
    },
    {
        "slug": "loki_elbaf_prince",
        "label": "Valen (Crimson Sovereign)",
        "src_file": "loki_elbaf_prince.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/loki_elbaf_prince.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/loki_elbaf_prince.jpg",
        "port_accent": "#dc2626",
        "port_secondary": "#facc15",
        "primary_hex": "#991b1b",
        "secondary_hex": "#111827",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pink_hair_to_hex": "#f8fafc",
        "hammer_glow_hex": "#f59e0b",
        "hair": ("long_mane", "#cbd5e1", "#fde68a", "#dc2626", 0.96),
        "headgear": None,
        "collar_halo": (True, "star_crest", "#7f1d1d", "#facc15", "#ef4444", 1.02),
        "is_dragon": False,
    },
    {
        "slug": "loki_golden_jotun",
        "label": "Valen (Celestial Gold Jotun)",
        "src_file": "loki_golden_jotun.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/loki_golden_jotun.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/loki_golden_jotun.jpg",
        "port_accent": "#facc15",
        "port_secondary": "#38bdf8",
        "primary_hex": "#eab308",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#38bdf8",
        "preserve_skin": False,
        "pink_hair_to_hex": "#ffffff",
        "solid_mats": {
            "DragonClawGold": ("#fde047", 0.36, 0.80, "#facc15", 0.25),
            "NidhoggrScale": ("#f8fafc", 0.50, 0.35, "#fde047", 0.16),
            "HybridClothFur": ("#fef9c3", 0.78, 0.05, None, 0.0),
            "WingMembrane": ("#eab308", 0.56, 0.25, "#38bdf8", 0.28),
            "LightningGoldGlow": ("#fde047", 0.28, 0.1, "#facc15", 2.0),
            "LightningVioletGlow": ("#38bdf8", 0.28, 0.1, "#38bdf8", 2.0),
        },
        "hair": None,
        "headgear": None,
        "collar_halo": (False, "solar_ribbon", "#f8fafc", "#facc15", "#38bdf8", 1.0),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 4. VALERIUS — Xích Kiếm Hoàng Đế (Shanks: 2 GLBs + 2 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "shanks_crimson",
        "label": "Valerius (Crimson Emperor)",
        "src_file": "shanks_crimson.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/shanks_crimson.glb",
        "out_portrait": "public/assets/portraits_orig/shanks_crimson.jpg",
        "port_accent": "#ef4444",
        "port_secondary": "#facc15",
        "primary_hex": "#b91c1c",
        "secondary_hex": "#172038",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pre_edit_mode": "shanks",
        "hair": ("tempest_spiky", "#991b1b", "#f59e0b", "#fde047", 1.05),
        "headgear": ("star_diadem", "#facc15", "#ef4444", "#172038", 1.04),
        "collar_halo": (True, "star_crest", "#f8fafc", "#facc15", "#ef4444", 1.02),
        "is_dragon": False,
    },
    {
        "slug": "shanks_elbaf_cape",
        "label": "Valerius (Imperial Mantle)",
        "src_file": "shanks_elbaf_cape.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/shanks_elbaf_cape.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/shanks_elbaf_cape.jpg",
        "port_accent": "#facc15",
        "port_secondary": "#ef4444",
        "primary_hex": "#18181b",
        "secondary_hex": "#991b1b",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "pre_edit_mode": "shanks",
        "hair": ("tempest_spiky", "#7f1d1d", "#fbbf24", "#fef08a", 1.05),
        "headgear": ("star_diadem", "#fbbf24", "#dc2626", "#18181b", 1.04),
        "collar_halo": (True, "solar_ribbon", "#18181b", "#fbbf24", "#ef4444", 1.04),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 5. ATLAS — Chấn Thiên Bá Vương (Whitebeard: 1 GLB + 1 Portrait)
    # -------------------------------------------------------------------------
    {
        "slug": "whitebeard_quake",
        "label": "Atlas (Quake Sovereign)",
        "src_file": "whitebeard_quake.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/whitebeard_quake.glb",
        "out_portrait": "public/assets/portraits_orig/whitebeard_quake.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#facc15",
        "primary_hex": "#1d4ed8",
        "secondary_hex": "#1e293b",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pre_edit_mode": "whitebeard",
        "surgery": "whitebeard_strip_mustache",
        "hair": ("long_mane", "#94a3b8", "#e0f2fe", "#facc15", 1.06),
        "headgear": ("star_diadem", "#facc15", "#38bdf8", "#1e293b", 1.08),
        "collar_halo": (True, "thunder_ring", "#f8fafc", "#facc15", "#38bdf8", 1.08),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 6. MALPHAS — Hắc Nhật Bá Chúa (Blackbeard: 4 GLBs + 4 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "blackbeard_yonko",
        "label": "Malphas (Eclipse Tyrant)",
        "src_file": "blackbeard_yonko.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/blackbeard_yonko.glb",
        "out_portrait": "public/assets/portraits_orig/blackbeard_yonko.jpg",
        "port_accent": "#a855f7",
        "port_secondary": "#f59e0b",
        "primary_hex": "#581c87",
        "secondary_hex": "#111827",
        "accent_hex": "#f59e0b",
        "preserve_skin": True,
        "surgery": "blackbeard_strip_hat",
        "solid_mats": {
            "Yonko_BlackFur": ("#1e1b4b", 0.85, 0.0, None, 0.0),
            "Yonko_CharcoalFur": ("#3b0764", 0.85, 0.0, None, 0.0),
            "Yonko_GoldTrim": ("#f59e0b", 0.38, 0.78, None, 0.0),
            "Yonko_ScarletTrim": ("#7e22ce", 0.55, 0.15, "#a855f7", 0.25),
        },
        "hair": ("tempest_spiky", "#0f172a", "#6b21a8", "#a855f7", 1.04),
        "headgear": ("dragon_horns", "#f59e0b", "#a855f7", "#0f172a", 1.02),
        "crown_z_lift": 0.16,
        "collar_halo": (True, "thunder_ring", "#3b0764", "#f59e0b", "#a855f7", 1.06),
        "is_dragon": False,
    },
    {
        "slug": "blackbeard_hachinosu_king",
        "label": "Malphas (Dreadhaven King)",
        "src_file": "blackbeard_hachinosu_king.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/blackbeard_hachinosu_king.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/blackbeard_hachinosu_king.jpg",
        "port_accent": "#dc2626",
        "port_secondary": "#f59e0b",
        "primary_hex": "#991b1b",
        "secondary_hex": "#18181b",
        "accent_hex": "#f59e0b",
        "preserve_skin": True,
        "surgery": "blackbeard_strip_hat",
        "solid_mats": {
            "HachinosuGoldFurA": ("#7f1d1d", 0.82, 0.05, None, 0.0),
            "HachinosuGoldFurB": ("#18181b", 0.84, 0.05, None, 0.0),
            "Yonko_GoldTrim": ("#f59e0b", 0.36, 0.80, None, 0.0),
            "Yonko_ScarletTrim": ("#dc2626", 0.52, 0.15, "#ef4444", 0.25),
        },
        "hair": ("tempest_spiky", "#18181b", "#991b1b", "#f59e0b", 1.04),
        "headgear": ("dragon_horns", "#f59e0b", "#ef4444", "#18181b", 1.02),
        "crown_z_lift": 0.16,
        "collar_halo": (True, "thunder_ring", "#7f1d1d", "#f59e0b", "#dc2626", 1.06),
        "is_dragon": False,
    },
    {
        "slug": "blackbeard_marineford_coat",
        "label": "Malphas (Starfall Navy)",
        "src_file": "blackbeard_marineford_coat.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/blackbeard_marineford_coat.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/blackbeard_marineford_coat.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#cbd5e1",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#0f172a",
        "accent_hex": "#e2e8f0",
        "preserve_skin": True,
        "surgery": "blackbeard_strip_hat",
        "hair": ("tempest_spiky", "#0f172a", "#1d4ed8", "#38bdf8", 1.04),
        "headgear": ("dragon_horns", "#e2e8f0", "#38bdf8", "#0f172a", 1.02),
        "crown_z_lift": 0.16,
        "collar_halo": (True, "thunder_ring", "#172554", "#e2e8f0", "#38bdf8", 1.06),
        "is_dragon": False,
    },
    {
        "slug": "blackbeard_pre_ts",
        "label": "Malphas (Ancient Vanguard)",
        "src_file": "blackbeard_pre_ts.glb",
        "is_outfit": True,
        "out_glb": "public/models/outfits_orig/blackbeard_pre_ts.glb",
        "out_portrait": "public/assets/portraits_orig/outfits/blackbeard_pre_ts.jpg",
        "port_accent": "#d97706",
        "port_secondary": "#7c3aed",
        "primary_hex": "#92400e",
        "secondary_hex": "#1c1917",
        "accent_hex": "#f59e0b",
        "preserve_skin": True,
        "surgery": "blackbeard_strip_hat",
        "hair": ("tempest_spiky", "#1c1917", "#6d28d9", "#f59e0b", 1.04),
        "headgear": ("dragon_horns", "#d97706", "#8b5cf6", "#1c1917", 1.02),
        "crown_z_lift": 0.16,
        "collar_halo": (True, "thunder_ring", "#451a03", "#d97706", "#8b5cf6", 1.05),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 7. SILVANUS — Minh Vương Kiếm Tổ (Rayleigh: 2 GLBs + 2 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "rayleigh_dark",
        "label": "Silvanus (Sword-Saint)",
        "src_file": "rayleigh_dark.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/rayleigh_dark.glb",
        "out_portrait": "public/assets/portraits_orig/rayleigh_dark.jpg",
        "port_accent": "#38bdf8",
        "port_secondary": "#cbd5e1",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#1e293b",
        "accent_hex": "#eab308",
        "preserve_skin": True,
        "pre_edit_mode": "rayleigh",
        "hair": ("long_mane", "#94a3b8", "#e2e8f0", "#38bdf8", 1.02),
        "headgear": ("star_diadem", "#e2e8f0", "#38bdf8", "#1e293b", 1.04),
        "collar_halo": (True, "star_crest", "#172554", "#eab308", "#38bdf8", 1.04),
        "is_dragon": False,
    },
    {
        "slug": "rayleigh_haki",
        "label": "Silvanus (Sovereign Aura)",
        "src_file": "rayleigh_haki.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/rayleigh_haki.glb",
        "out_portrait": "public/assets/portraits_orig/forms/rayleigh_haki.jpg",
        "port_accent": "#dc2626",
        "port_secondary": "#facc15",
        "primary_hex": "#991b1b",
        "secondary_hex": "#18181b",
        "accent_hex": "#facc15",
        "preserve_skin": True,
        "pre_edit_mode": "rayleigh",
        "hair": ("long_mane", "#94a3b8", "#fecaca", "#facc15", 1.02),
        "headgear": ("star_diadem", "#facc15", "#ef4444", "#18181b", 1.04),
        "collar_halo": (True, "solar_ribbon", "#7f1d1d", "#facc15", "#ef4444", 1.05),
        "is_dragon": False,
    },

    # -------------------------------------------------------------------------
    # 8. AURELION — Hải Vương Tối Thượng (Roger: 1 GLB + 1 Portrait)
    # -------------------------------------------------------------------------
    {
        "slug": "roger_king",
        "label": "Aurelion (Sea Sovereign)",
        "src_file": "roger_king.glb",
        "is_outfit": False,
        "out_glb": "public/models/heroes_orig/roger_king.glb",
        "out_portrait": "public/assets/portraits_orig/roger_king.jpg",
        "port_accent": "#fbbf24",
        "port_secondary": "#ef4444",
        "primary_hex": "#b91c1c",
        "secondary_hex": "#172554",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "verify_wuqi_076": True,
        "hair": ("tempest_spiky", "#0f172a", "#dc2626", "#fbbf24", 1.02),
        "headgear": ("star_diadem", "#fbbf24", "#ef4444", "#172554", 1.04),
        "collar_halo": (True, "solar_ribbon", "#991b1b", "#fbbf24", "#ef4444", 1.02),
        "is_dragon": False,
    },
]


def apply_copyright_mesh_surgery(spec: dict) -> None:
    """Perform surgical mesh/island removal on copyright-sensitive props (hats, skulls, mustache)."""
    kind = spec.get("surgery")
    if not kind:
        return

    if kind == "kaido_strip_horns":
        # Remove Kaido's old grey oni bull-horn islands from `Object_11` (uv in [0.51..0.555, 0.50..0.66])
        # so our sculpted Golden-Obsidian Dragon Crown Horns sit cleanly without double-horn collision!
        o11 = bpy.data.objects.get("Object_11")
        if o11:
            n_del = delete_mesh_islands(
                o11,
                lambda wpts, uv, vgs: (
                    uv is not None
                    and uv[0] >= 0.505 and uv[2] <= 0.560
                    and uv[1] >= 0.498 and uv[3] <= 0.665
                ),
            )
            print(f"  [surgery] kaido_base: stripped {n_del} old bull-horn islands from Object_11")

    elif kind == "bigmom_strip_skull_hat":
        # 1. Remove entire skull bicorne hat mesh (`Object_13` / `hat_pl_bigmom_orig01_0`)
        for o in list(bpy.data.objects):
            if o.type == "MESH" and (o.name == "Object_13" or "hat_pl_bigmom" in o.name.lower()):
                print(f"  [surgery] {spec['slug']}: deleted skull bicorne hat mesh {o.name}")
                bpy.data.objects.remove(o, do_unlink=True)
        # 2. Remove floating Napoleon skull emblem islands (#0, #1) inside `Object_11` (`face_normal`)!
        o11 = bpy.data.objects.get("Object_11")
        if o11:
            n_del = delete_mesh_islands(
                o11,
                lambda wpts, uv, vgs: (
                    (uv is not None and uv[0] >= 0.495 and uv[2] <= 0.612 and uv[1] >= 0.495 and uv[3] <= 0.615)
                    or min(p.z for p in wpts) >= 0.080
                ),
            )
            print(f"  [surgery] {spec['slug']}: stripped {n_del} floating Napoleon skull emblem islands from Object_11")

    elif kind == "whitebeard_strip_mustache":
        # 1. Delete Whitebeard's giant white crescent-moon mustache islands from `Object_6` (`uv` in `[0.15..0.27, 0.15..0.39]`)
        o6 = bpy.data.objects.get("Object_6")
        if o6:
            n_del6 = delete_mesh_islands(
                o6,
                lambda wpts, uv, vgs: (
                    uv is not None
                    and uv[0] >= 0.150 and uv[2] <= 0.270
                    and uv[1] >= 0.150 and uv[3] <= 0.390
                ),
            )
            print(f"  [surgery] whitebeard_quake: stripped {n_del6} crescent-moon mustache islands from Object_6")
        # 2. Delete center mustache-wedge islands (#9, #10) under nose in `Object_10` (`uv` in `[0.00..0.165, 0.00..0.125]`)
        o10 = bpy.data.objects.get("Object_10")
        if o10:
            n_del10 = delete_mesh_islands(
                o10,
                lambda wpts, uv, vgs: (
                    uv is not None
                    and uv[0] <= 0.165 and uv[2] <= 0.170
                    and uv[1] <= 0.125 and uv[3] <= 0.130
                ),
            )
            print(f"  [surgery] whitebeard_quake: stripped {n_del10} mustache-root islands from Object_10")

    elif kind == "blackbeard_strip_hat":
        # 1. Strip pirate tricorne/bicorne hat islands from `Object_6` (`Head_Face_035` islands with `z_min >= 2.392`)
        o6 = bpy.data.objects.get("Object_6")
        if o6:
            n_del6 = delete_mesh_islands(
                o6,
                lambda wpts, uv, vgs: (
                    any("head_face" in k.lower() for k in vgs)
                    and min(p.z for p in wpts) >= 2.392
                ),
            )
            print(f"  [surgery] {spec['slug']}: stripped {n_del6} pirate hat islands from Object_6")
        # 2. Strip Yonko bicorne hat trim/skull crest islands from `YonkoAddons` (`Head_Face_035` with `z_min >= 2.35`, keeping beard & coat fur!)
        ya = bpy.data.objects.get("YonkoAddons")
        if ya:
            n_delya = delete_mesh_islands(
                ya,
                lambda wpts, uv, vgs: (
                    any("head_face" in k.lower() for k in vgs)
                    and min(p.z for p in wpts) >= 2.350
                ),
            )
            print(f"  [surgery] {spec['slug']}: stripped {n_delya} Yonko hat trim islands from YonkoAddons")


def apply_dragon_material_sheen(sheen_cfg: tuple[str, float, float]) -> None:
    """Apply subtle or blazing elemental emission sheen across dragon body & flame cloud materials."""
    emit_hex, body_str, fire_str = sheen_cfg
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        ml = mat.name.lower()
        is_fire = any(w in ml for w in ("skill", "fire", "trans", "flame"))
        strength = fire_str if is_fire else body_str
        for nd in mat.node_tree.nodes:
            if nd.type == "BSDF_PRINCIPLED" and "Emission Color" in nd.inputs:
                nd.inputs["Emission Color"].default_value = kit.hex_lin(emit_hex)
                nd.inputs["Emission Strength"].default_value = strength
                if not is_fire:
                    nd.inputs["Roughness"].default_value = 0.62
                    nd.inputs["Metallic"].default_value = 0.18


def count_wuqi_076_verts() -> tuple[Vector | None, Vector | None, int]:
    """Verify `wuqi_bone01_076` rest coordinates and bound vertex count on `roger_king.glb`."""
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None or "wuqi_bone01_076" not in arm.data.bones:
        return None, None, 0
    b = arm.data.bones["wuqi_bone01_076"]
    head_l = b.head_local.copy()
    tail_l = b.tail_local.copy()
    total_v = 0
    for o in bpy.data.objects:
        if o.type != "MESH" or "outline" in o.name.lower():
            continue
        vgs = [g.name for g in o.vertex_groups]
        if "wuqi_bone01_076" not in vgs:
            continue
        gi = vgs.index("wuqi_bone01_076")
        for v in o.data.vertices:
            for g in v.groups:
                if g.group == gi and g.weight > 1e-3:
                    total_v += 1
    return head_l, tail_l, total_v


def build_single_emperor(spec: dict) -> tuple[str, str]:
    slug = spec["slug"]
    t0 = time.time()
    src_glb = kit.resolve_source_glb(spec["src_file"], is_outfit=spec["is_outfit"])
    out_glb = os.path.join(ROOT_DIR, spec["out_glb"])
    out_portrait = os.path.join(ROOT_DIR, spec["out_portrait"])
    model_work = os.path.join(WORK_DIR, slug)
    os.makedirs(model_work, exist_ok=True)

    # Guardrail: assert we NEVER touch live production directories!
    for p_chk in (out_glb, out_portrait):
        rel = os.path.relpath(p_chk, ROOT_DIR)
        assert not rel.startswith("public/models/heroes/"), f"FORBIDDEN path: {rel}"
        assert not rel.startswith("public/models/outfits/"), f"FORBIDDEN path: {rel}"
        assert not rel.startswith("public/assets/portraits/") or rel.startswith("public/assets/portraits_orig/"), f"FORBIDDEN path: {rel}"

    print(f"\n==================================================================")
    print(f"[Subagent H] Building {slug} ({spec['label']}) from {os.path.relpath(src_glb, ROOT_DIR)}")
    print(f"==================================================================")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)
    remove_dummy_icospheres()

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None:
        arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    wuqi_before = count_wuqi_076_verts() if spec.get("verify_wuqi_076") else None

    # 1. Surgical mesh/island copyright cleanup (skull bicorne hats, Whitebeard crescent mustache, old bull horns)
    apply_copyright_mesh_surgery(spec)
    bpy.context.view_layer.update()

    # 2. Optional UV mask rasterization for Loki's Runic Warhammer (`Ragnir_Grip`)
    hammer_npy = None
    if spec.get("hammer_glow_hex"):
        upper_obj = bpy.data.objects.get("Loki_TripoUpperBody")
        hm = poly_uv_mask_for_vg(upper_obj, "Ragnir_Grip", 2048, 2048, grow=4)
        if hm is not None:
            hammer_npy = os.path.join(model_work, "ragnir_mask.npy")
            np.save(hammer_npy, hm)

    # 3. Normal-map-safe 2K->1K cel-shaded Original-IP texture restyling
    n_tex = restyle_emperor_textures(
        work_dir=model_work,
        prefix=slug,
        primary_hex=spec["primary_hex"],
        secondary_hex=spec["secondary_hex"],
        accent_hex=spec["accent_hex"],
        preserve_skin=spec["preserve_skin"],
        skin_tint_hex=spec.get("skin_tint_hex"),
        pink_hair_to_hex=spec.get("pink_hair_to_hex"),
        pre_edit_mode=spec.get("pre_edit_mode"),
        hammer_uv_mask_npy=hammer_npy,
        hammer_glow_hex=spec.get("hammer_glow_hex", "#38bdf8"),
    )
    if spec.get("solid_mats"):
        tint_untextured_solid_materials(spec["solid_mats"])
    if spec.get("dragon_sheen"):
        apply_dragon_material_sheen(spec["dragon_sheen"])

    # 4. Discover scale-invariant rig landmarks & attach Original-IP 3D hair, crowns/horns, collars & halos!
    base_meshes = [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    added_meshes: list[bpy.types.Object] = []

    if arm is not None:
        lm = discover_landmarks_scale_safe(arm)
        H_ref = lm["height"]

        if spec.get("hair"):
            h_style, h_root, h_tip, h_halo, h_scale = spec["hair"]
            hair_png = kit.paint_hair_gradient_texture(
                os.path.join(model_work, f"orig_{slug}_hair.png"),
                root_hex=h_root,
                tip_hex=h_tip,
                halo_hex=h_halo,
            )
            hair_mat = kit.make_tex_mat(f"Orig_{slug}_HairMat", hair_png, f"orig_{slug}_hair_tex", roughness=0.78, specular=0.14)
            ho = attach_emperor_mane_hair(arm, lm, hair_mat, name=f"Orig_{slug}_Mane", style=h_style, scale_mul=h_scale)
            added_meshes.append(ho)

        if spec.get("headgear"):
            hg_kind, hg_gold, hg_glow, hg_dark, hg_scale = spec["headgear"]
            m_gold = kit.make_solid_mat(f"Orig_{slug}_CrownGoldMat", hg_gold, roughness=0.34, metallic=0.84, specular=0.35)
            m_glow = kit.make_solid_mat(f"Orig_{slug}_CrownGlowMat", hg_glow, roughness=0.26, metallic=0.10, emission_hex=hg_glow, emission_strength=1.45)
            m_dark = kit.make_solid_mat(f"Orig_{slug}_CrownDarkMat", hg_dark, roughness=0.52, metallic=0.38)
            added_meshes.extend(
                attach_emperor_crown_or_horns(
                    arm, lm, m_gold, m_glow, m_dark,
                    kind=hg_kind, prefix=f"Orig_{slug}", scale_mul=hg_scale,
                    crown_z_lift=float(spec.get("crown_z_lift", 0.0)),
                )
            )

        if spec.get("collar_halo"):
            add_col, halo_kind, col_hex, gold_hex, glow_hex, col_scale = spec["collar_halo"]
            c_main = kit.make_solid_mat(f"Orig_{slug}_CollarMat", col_hex, roughness=0.72, metallic=0.08, double_sided=True)
            c_gold = kit.make_solid_mat(f"Orig_{slug}_HaloGoldMat", gold_hex, roughness=0.36, metallic=0.82)
            c_glow = kit.make_solid_mat(f"Orig_{slug}_HaloGlowMat", glow_hex, roughness=0.28, metallic=0.10, emission_hex=glow_hex, emission_strength=1.35)
            added_meshes.extend(
                attach_emperor_collar_and_halo(
                    arm, lm, c_main, c_gold, c_glow,
                    add_collar=add_col, halo_kind=halo_kind, prefix=f"Orig_{slug}", collar_scale=col_scale,
                )
            )
    else:
        pts_all = [o.matrix_world @ v.co for o in base_meshes for v in o.data.vertices]
        H_ref = max(1e-4, max(p.z for p in pts_all) - min(p.z for p in pts_all))

    # 5. Crisp `#141020` inverted-hull manga ink outlines (scale-proportional!)
    outline_mat = kit.make_solid_mat(f"Orig_{slug}_OutlineMat", "#141020", roughness=0.95, metallic=0.0, specular=0.0, backface_culling=True)
    thick_base = H_ref * (0.0032 if spec["is_dragon"] else 0.0020)
    thick_acc = H_ref * 0.0017
    for bo in base_meshes:
        if any(skip_w in bo.name.lower() for skip_w in ("lightning", "flames", "fire", "glow", "eye", "glass")):
            continue
        add_scale_safe_outline(bo, thick_base, outline_mat, arm, scale_ref_h=H_ref, max_polys=48000)
    for ao in added_meshes:
        if "glow" in ao.name.lower():
            continue
        add_scale_safe_outline(ao, thick_acc, outline_mat, arm, scale_ref_h=H_ref, max_polys=48000)

    # 6. Mandatory `wuqi_bone01_076` verification on `roger_king`!
    if wuqi_before is not None:
        wuqi_after = count_wuqi_076_verts()
        assert wuqi_after[2] == wuqi_before[2] and wuqi_after[2] > 0, (
            f"CRITICAL: roger_king wuqi_bone01_076 vertex count changed {wuqi_before[2]} -> {wuqi_after[2]}"
        )
        assert (wuqi_after[0] - wuqi_before[0]).length < 1e-7 and (wuqi_after[1] - wuqi_before[1]).length < 1e-7, (
            "CRITICAL: roger_king wuqi_bone01_076 bone moved!"
        )
        print(f"  [verified] roger_king `wuqi_bone01_076` 100% untouched ({wuqi_after[2]} cutlass verts locked!)")

    # 7. Export Draco + WebP rigged GLB with all combat animations intact
    glb_bytes = kit.export_rigged_glb(arm, out_glb)

    # 8. Render viral 512x640 Cycles portrait (`samples=18`) from the exported GLB
    render_emperor_viral_portrait(
        glb_path=out_glb,
        portrait_path=out_portrait,
        accent_hex=spec["port_accent"],
        secondary_hex=spec["port_secondary"],
        is_dragon=spec["is_dragon"],
        samples=18,
        work_dir=model_work,
    )

    dt = time.time() - t0
    print(
        f"[Subagent H] DONE {slug} in {dt:.1f}s | tex={n_tex} | "
        f"GLB={glb_bytes / 1024:.0f} KB -> {spec['out_glb']} | Portrait -> {spec['out_portrait']}"
    )
    return (spec["label"], out_portrait)


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    only_slugs: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, arg in enumerate(extra):
            if arg == "--only" and i + 1 < len(extra):
                only_slugs = {s.strip() for s in extra[i + 1].split(",") if s.strip()}

    t_all = time.time()
    built = 0
    for spec in EMPEROR_SPECS:
        if only_slugs is not None and spec["slug"] not in only_slugs:
            continue
        build_single_emperor(spec)
        built += 1

    # Always compose all 22 portraits into the mandatory QA contact grid!
    qa_items = [(s["label"], os.path.join(ROOT_DIR, s["out_portrait"])) for s in EMPEROR_SPECS]
    kit.compose_portrait_qa_grid(qa_items, QA_GRID_PNG, cols=5)
    print(f"\n[Subagent H] Completed {built} builds in {time.time() - t_all:.1f}s. QA Grid -> {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
