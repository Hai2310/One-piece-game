#!/usr/bin/env python3
"""Studio v6 Shared Blender 4.2 + PIL 2K Original-IP 3D Anime Character Redesign Engine.

Upgrades Studio v5 to the full user-approved `Kaelen` (`build_kaelen_orig_v4.py`) standard across
ALL heroes, transformation forms, and 3D outfits:
  1. 100% Scale-Invariant & Facing-Aware (`0.018m` centimeter rigs up to `5.0m` titan rigs, `-Y` or `+Y` facing).
  2. True Canon Head, Face, Beard, Mustache, Glasses, Hat & Medal Surgery (`strip_canon_head_and_props`):
     - Cleanly removes recognizable One Piece caricature faces, whiskers, banana-chins, gap-teeth,
       braided beards, round glasses, straw/bicorne/reindeer/seagull hats, afro-skulls, and medals
       while preserving 100% of body/hand/weapon vertex weights & embedded combat animation clips.
  3. Multi-Archetype Sculpted 3D Original-IP Anime Head & Distinct Hair Grafter (`graft_original_anime_head`):
     - Grafts real sculpted 3D anime facial meshes (`male` V-jaw/warlord-jaw morphed from `law_surgeon`,
       `female` bishojo/empress morphed from `robin_fishman`, `kitsune_spirit` celestial fox-fawn for Poko,
       or `cyber_knight` visored mecha helm for Magnus/Zephyr) + seamless 3D neck bridge!
     - Paints bespoke 2048->1024 anime eyes, pupils, brows, mouths, skin tones, and astral markings.
     - Builds 8 distinct 3D diamond-crescent anime hairstyles (`shonen_wolf_spikes`, `bishonen_side_sweep`,
       `warlord_wild_mane`, `high_samurai_ponytail`, `marshal_swept_back`, `heroine_long_flowing`,
       `twin_valkyrie_tails`, `phantom_aristocrat_long`) + purposeful headgear (visors, horns, diadems,
       blindfolds, half-masks, hoods) — ZERO repetitive generic crown spam!
  4. True 3D Rigged Body & Costume Silhouette Overhaul (`attach_3d_torso_cuirass`, `attach_3d_waist_tassets_and_skirt`,
     `attach_3d_bracers_and_greaves`, `reshape_weapon_head`):
     - Samples actual body cross-sections to contour-fit 3D cel-shaded anime cuirasses, battle jackets,
       layered pauldrons, runic waist belts, hip tassets, pleated split battle-skirts, and armored boots,
       weighted smoothly via `transfer_weights_kdtree` to spine/chest/pelvis/thigh/forearm/calf bones!
     - Completely hides bare One Piece Boundman/Kaido bellies, shimenawa ropes, speedos, and Marine uniforms.
"""

from __future__ import annotations

import json
import math
import os
import subprocess
import sys
import tempfile
from typing import Callable

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.kdtree import KDTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as v5  # noqa: E402

ROOT_DIR = v5.ROOT_DIR
LAW_DONOR_GLB = v5.LAW_DONOR_GLB
LAW_U0, LAW_U1 = v5.LAW_U0, v5.LAW_U1
LAW_V0, LAW_V1 = v5.LAW_V0, v5.LAW_V1

ROBIN_DONOR_GLB = v5.resolve_source_glb("robin_fishman.glb")
ROBIN_U0, ROBIN_U1 = 0.005, 0.505
ROBIN_V0, ROBIN_V1 = 0.195, 0.500

# Re-export core primitives
clamp01 = v5.clamp01
hex_srgb = v5.hex_srgb
hex_rgb255 = v5.hex_rgb255
srgb_to_linear = v5.srgb_to_linear
hex_lin = v5.hex_lin
catmull_rom = v5.catmull_rom
run_pil = v5.run_pil
resolve_source_glb = v5.resolve_source_glb
load_packed_image = v5.load_packed_image
make_tex_mat = v5.make_tex_mat
make_solid_mat = v5.make_solid_mat
set_smooth = v5.set_smooth
create_mesh_in_armature = v5.create_mesh_in_armature
assign_single_bone_weight = v5.assign_single_bone_weight
assign_analytic_weights = v5.assign_analytic_weights
add_lofted_ribbon = v5.add_lofted_ribbon
add_tube = v5.add_tube
add_ellipsoid = v5.add_ellipsoid
add_bevel_box_bm = v5.add_bevel_box_bm
paint_hair_gradient_texture = v5.paint_hair_gradient_texture
restyle_scene_textures = v5.restyle_scene_textures


def wipe_canon_body_patterns(
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    preserve_skin: bool = False,
) -> None:
    """Replace recognizable baked One Piece tattoos/Haki-swirls/polka-dots/white-cuffs with crisp 2-tone cel-shaded materials!"""
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or "orig_" in img.name.lower():
            continue
        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
# Smooth out high-frequency tattoos / flame swirls / polka dots while keeping soft ambient occlusion!
ao_im = im.convert("L").filter(ImageFilter.GaussianBlur(18))
arr = np.asarray(im, dtype=np.float32) / 255.0
ao = np.clip(np.asarray(ao_im, dtype=np.float32) / 255.0, 0.25, 1.0)
rgb = arr[..., :3]
alpha = arr[..., 3:4]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
cmax = rgb.max(axis=-1)
sat = np.where(cmax > 1e-4, (cmax - rgb.min(axis=-1)) / np.maximum(cmax, 1e-4), 0.0)

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

p_c, s_c, a_c = hv({primary_hex!r}), hv({secondary_hex!r}), hv({accent_hex!r})
sh = (0.72 + 0.42 * ao)[..., None]

is_skin = (rgb[...,0] > rgb[...,2] + 0.045) & (rgb[...,0] >= rgb[...,1] * 0.98) & (lum > 0.16)
out = s_c[None, None, :] * sh
if {preserve_skin!r}:
    m_warm = (~is_skin) & (sat > 0.30) & (rgb[..., 0] > rgb[..., 2] * 1.20)
    out[m_warm] = (p_c[None, :] * sh[m_warm])
    clean_skin = np.array([0.88, 0.69, 0.54], dtype=np.float32)[None, :] * np.clip(sh[is_skin], 0.76, 1.08)
    out[is_skin] = np.clip(clean_skin, 0.0, 1.0)

res = np.concatenate([np.clip(out, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({tmp_dst!r})
""")
        new_img = load_packed_image(tmp_dst, f"orig_wiped_tex_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = new_img
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)
export_rigged_glb = v5.export_rigged_glb
setup_cycles_inverted_hull_outlines = v5.setup_cycles_inverted_hull_outlines
compose_portrait_qa_grid = v5.compose_portrait_qa_grid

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
FORBIDDEN_EXACT = {
    os.path.abspath(os.path.join(ROOT_DIR, "public/models/heroes_orig/luffy_post_ts.glb")),
    os.path.abspath(os.path.join(ROOT_DIR, "public/specs/model_manifest.json")),
}


def assert_safe_out(path: str) -> str:
    ap = os.path.abspath(path)
    if ap in FORBIDDEN_EXACT or any(ap.startswith(pref) for pref in FORBIDDEN_PREFIXES):
        raise RuntimeError(f"SAFETY BLOCK: Refusing to overwrite protected path {ap}")
    return ap


def remove_dummy_icospheres_and_old_outlines() -> None:
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (
            o.name.startswith("Icosphere")
            or "outline" in o.name.lower()
            or o.name.lower().startswith("hattori_")
        ):
            bpy.data.objects.remove(o, do_unlink=True)


# =============================================================================
# 1. Scale-Invariant & Orientation-Aware Rig Landmarks
# =============================================================================

def find_bone_ci(arm: bpy.types.Object, patterns: list[str], fallback: str | None = None) -> str | None:
    bnames = [b.name for b in arm.data.bones]
    for pat in patterns:
        pl = pat.lower()
        for bn in bnames:
            if bn.lower() == pl:
                return bn
        for bn in bnames:
            if pl in bn.lower():
                return bn
    if fallback and fallback in bnames:
        return fallback
    return None


def discover_v6_landmarks(arm: bpy.types.Object) -> dict:
    """Discover 100% scale-invariant body landmarks & facing direction (`fwd_y`: `-1.0` or `+1.0`)."""
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH"
        and not o.name.startswith("Icosphere")
        and "outline" not in o.name.lower()
        and len(o.data.vertices) > 0
    ]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    raw_H = max(1e-5, mx.z - mn.z)

    head_bn = find_bone_ci(arm, ["Head_Face", "Bip001 Head", "Bip001_Head", "mixamorig:Head", "head_0", "Head", "head", "neck"])
    if head_bn is None:
        head_bn = max(arm.data.bones, key=lambda b: (arm.matrix_world @ b.head_local).z).name
    neck_bn = find_bone_ci(arm, ["Head_Neck", "Bip001 Neck", "Bip001_Neck", "mixamorig:Neck", "Neck", "neck"], head_bn) or head_bn
    chest_bn = find_bone_ci(arm, ["Body_Chest", "Bip001 Spine2", "Bip001 Spine1", "UpperChest", "Spine2", "Chest", "chest", "Spine1", "Body_Belly", "Spine", "spine"], neck_bn) or neck_bn
    belly_bn = find_bone_ci(arm, ["Body_Belly", "Bip001 Spine1", "Spine1", "Bip001 Spine", "Spine", "spine"], chest_bn) or chest_bn
    pelvis_bn = find_bone_ci(arm, ["Body_Pelvis", "Bip001 Pelvis", "Pelvis", "Hips", "hips", "pelvis", "Root"], belly_bn) or belly_bn

    l_arm_bn = find_bone_ci(arm, ["LArm_Upper", "upper_arm.L", "Bip001 L UpperArm", "mixamorig:LeftArm", "L_UpperArm", "LeftArm", "l_arm"])
    r_arm_bn = find_bone_ci(arm, ["RArm_Upper", "upper_arm.R", "Bip001 R UpperArm", "mixamorig:RightArm", "R_UpperArm", "RightArm", "r_arm"])
    l_fore_bn = find_bone_ci(arm, ["LArm_Fore", "forearm.L", "Bip001 L Forearm", "mixamorig:LeftForeArm", "L_Forearm", "LeftForeArm"])
    r_fore_bn = find_bone_ci(arm, ["RArm_Fore", "forearm.R", "Bip001 R Forearm", "mixamorig:RightForeArm", "R_Forearm", "RightForeArm"])
    l_hand_bn = find_bone_ci(arm, ["LHand_Palm", "LHand", "hand.L", "Bip001 L Hand", "mixamorig:LeftHand", "L_Hand", "LeftHand"])
    r_hand_bn = find_bone_ci(arm, ["RHand_Palm", "RHand", "hand.R", "Bip001 R Hand", "mixamorig:RightHand", "R_Hand", "RightHand"])
    l_thigh_bn = find_bone_ci(arm, ["LLeg_Thigh", "LLeg_Up", "thigh.L", "Bip001 L Thigh", "mixamorig:LeftUpLeg", "L_Thigh", "LeftUpLeg"])
    r_thigh_bn = find_bone_ci(arm, ["RLeg_Thigh", "RLeg_Up", "thigh.R", "Bip001 R Thigh", "mixamorig:RightUpLeg", "R_Thigh", "RightUpLeg"])
    l_calf_bn = find_bone_ci(arm, ["LLeg_Low", "LLeg_Calf", "shin.L", "calf.L", "Bip001 L Calf", "mixamorig:LeftLeg", "L_Calf"])
    r_calf_bn = find_bone_ci(arm, ["RLeg_Low", "RLeg_Calf", "shin.R", "calf.R", "Bip001 R Calf", "mixamorig:RightLeg", "R_Calf"])
    l_foot_bn = find_bone_ci(arm, ["LFoot_Ankle", "LFoot", "foot.L", "Bip001 L Foot", "mixamorig:LeftFoot", "L_Foot"])
    r_foot_bn = find_bone_ci(arm, ["RFoot_Ankle", "RFoot", "foot.R", "Bip001 R Foot", "mixamorig:RightFoot", "R_Foot"])

    amw = arm.matrix_world
    head_p = amw @ arm.data.bones[head_bn].head_local
    head_tail = amw @ arm.data.bones[head_bn].tail_local
    neck_p = amw @ arm.data.bones[neck_bn].head_local
    chest_p = amw @ arm.data.bones[chest_bn].head_local
    belly_p = amw @ arm.data.bones[belly_bn].head_local
    pelvis_p = amw @ arm.data.bones[pelvis_bn].head_local

    # Determine facing direction along Y: if character faces -Y, Left Arm X > Right Arm X.
    fwd_y = -1.0
    if l_arm_bn and r_arm_bn:
        lx = (amw @ arm.data.bones[l_arm_bn].head_local).x
        rx = (amw @ arm.data.bones[r_arm_bn].head_local).x
        if lx < rx - 1e-6:
            fwd_y = 1.0
    elif l_thigh_bn and r_thigh_bn:
        lx = (amw @ arm.data.bones[l_thigh_bn].head_local).x
        rx = (amw @ arm.data.bones[r_thigh_bn].head_local).x
        if lx < rx - 1e-6:
            fwd_y = 1.0

    head_span_z = max(1e-5, head_p.z - mn.z)
    H_body = head_span_z / 0.855 if (head_span_z > raw_H * 0.42) else raw_H
    cx = head_p.x if abs(head_p.x - 0.5 * (mn.x + mx.x)) < H_body * 0.16 else 0.5 * (mn.x + mx.x)

    # Measure core cranium vertices around head_p (tightly bounded so horns/hats/beards don't skew face size!)
    head_core_pts: list[Vector] = []
    for o in meshes:
        mw = o.matrix_world
        vgs = [g.name.lower() for g in o.vertex_groups]
        h_gis = {
            i for i, nm in enumerate(vgs)
            if ("head" in nm or nm == head_bn.lower())
            and not any(x in nm for x in ("hat", "beard", "hair", "horn", "cloak", "coat", "medal"))
        }
        if not h_gis:
            continue
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups if g.group in h_gis) >= 0.38:
                wp = mw @ v.co
                if (
                    wp.z >= neck_p.z - H_body * 0.015
                    and wp.z <= head_p.z + H_body * 0.135
                    and abs(wp.x - head_p.x) <= H_body * 0.088
                    and abs(wp.y - head_p.y) <= H_body * 0.095
                ):
                    head_core_pts.append(wp)

    if len(head_core_pts) < 16:
        # Proportional anatomical anime cranium box around head_p!
        hw_d = H_body * 0.056
        hd_d = H_body * 0.062
        z_chin = max(neck_p.z + H_body * 0.004, head_p.z - H_body * 0.032)
        z_crown = head_p.z + H_body * 0.102
        h_mn = Vector((head_p.x - hw_d, head_p.y - hd_d, z_chin))
        h_mx = Vector((head_p.x + hw_d, head_p.y + hd_d, z_crown))
    else:
        h_mn = Vector((min(p.x for p in head_core_pts), min(p.y for p in head_core_pts), min(p.z for p in head_core_pts)))
        h_mx = Vector((max(p.x for p in head_core_pts), max(p.y for p in head_core_pts), max(p.z for p in head_core_pts)))
        # Clamp against oversized hats/afros/giant caricature heads so grafted anime head always has heroic proportions!
        max_hw = H_body * 0.072
        min_hw = H_body * 0.044
        cur_hw = max(min_hw, min(max_hw, 0.5 * (h_mx.x - h_mn.x)))
        cur_hd = max(min_hw * 1.05, min(max_hw * 1.12, 0.5 * (h_mx.y - h_mn.y)))
        cur_hh = max(H_body * 0.105, min(H_body * 0.155, h_mx.z - h_mn.z))
        hcx = 0.5 * (h_mn.x + h_mx.x)
        hcy = 0.5 * (h_mn.y + h_mx.y)
        z0 = max(neck_p.z - H_body * 0.008, min(h_mn.z, head_p.z - cur_hh * 0.28))
        h_mn = Vector((hcx - cur_hw, hcy - cur_hd, z0))
        h_mx = Vector((hcx + cur_hw, hcy + cur_hd, z0 + cur_hh))

    return {
        "bbox_min": mn,
        "bbox_max": mx,
        "raw_height": raw_H,
        "height": H_body,
        "cx": cx,
        "fwd_y": fwd_y,  # -1.0 means front is -Y; +1.0 means front is +Y
        "head_bone": head_bn,
        "neck_bone": neck_bn,
        "chest_bone": chest_bn,
        "belly_bone": belly_bn,
        "pelvis_bone": pelvis_bn,
        "l_arm_bone": l_arm_bn,
        "r_arm_bone": r_arm_bn,
        "l_fore_bone": l_fore_bn,
        "r_fore_bone": r_fore_bn,
        "l_hand_bone": l_hand_bn,
        "r_hand_bone": r_hand_bn,
        "l_thigh_bone": l_thigh_bn,
        "r_thigh_bone": r_thigh_bn,
        "l_calf_bone": l_calf_bn,
        "r_calf_bone": r_calf_bn,
        "l_foot_bone": l_foot_bn,
        "r_foot_bone": r_foot_bn,
        "head_pos": head_p,
        "head_tail": head_tail,
        "neck_pos": neck_p,
        "chest_pos": chest_p,
        "belly_pos": belly_p,
        "pelvis_pos": pelvis_p,
        "head_min": h_mn,
        "head_max": h_mx,
        "meshes": meshes,
    }


def transfer_weights_scale_safe(
    target: bpy.types.Object,
    sources: list[bpy.types.Object],
    scale_h: float,
    k: int = 6,
    power: float = 2.0,
    allowed_bones: set[str] | None = None,
    fallback_bone: str | None = None,
) -> None:
    """Scale-invariant KDTree weight transfer (handles 0.02m rigs as cleanly as 2.5m rigs)."""
    bpy.context.view_layer.update()
    pts: list[Vector] = []
    weights: list[list[tuple[str, float]]] = []
    first_bone = fallback_bone
    for s in sources:
        if s is None or s.type != "MESH":
            continue
        smw = s.matrix_world
        s_names = [g.name for g in s.vertex_groups]
        if first_bone is None and s_names:
            first_bone = s_names[0]
        for sv in s.data.vertices:
            w_entry = []
            for ge in sv.groups:
                if ge.group < len(s_names):
                    bn = s_names[ge.group]
                    if allowed_bones is None or bn in allowed_bones:
                        if ge.weight > 1e-3:
                            w_entry.append((bn, ge.weight))
            if w_entry:
                pts.append(smw @ sv.co)
                weights.append(w_entry)

    if not pts:
        if first_bone:
            assign_single_bone_weight(target, first_bone)
        return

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

    eps = max(1e-7, scale_h * 1e-4)
    tmw = target.matrix_world
    for tv in target.data.vertices:
        tw = tmw @ tv.co
        hits = kd.find_n(tw, k)
        acc: dict[str, float] = {}
        for _, idx, dist in hits:
            inv_d = 1.0 / (max(dist, eps) ** power)
            for bn, w in weights[idx]:
                acc[bn] = acc.get(bn, 0.0) + w * inv_d
        if not acc:
            if first_bone:
                get_vg(first_bone).add([tv.index], 1.0, "REPLACE")
            continue
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(w for _, w in top)
        for bn, w in top:
            get_vg(bn).add([tv.index], w / tot, "REPLACE")


def add_v6_outline(
    src_obj: bpy.types.Object,
    outline_mat: bpy.types.Material,
    arm: bpy.types.Object,
    scale_h: float,
    thickness_ratio: float = 0.0017,
    max_polys: int = 44000,
) -> bpy.types.Object | None:
    """Scale-invariant `#141020` inverted-hull manga ink outline."""
    if src_obj is None or src_obj.type != "MESH" or len(src_obj.data.polygons) == 0:
        return None
    if len(src_obj.data.polygons) > max_polys:
        return None

    bpy.context.view_layer.update()
    thickness_m = max(1e-6, scale_h * thickness_ratio)
    quant = max(1e-7, scale_h * 0.00025)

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
    bm.normal_update()

    pos_normals: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x / quant)), int(round(w.y / quant)), int(round(w.z / quant)))
        wn = mw.to_3x3() @ v.normal
        if wn.length > 1e-9:
            wn.normalize()
        if key in pos_normals:
            pos_normals[key] += wn
        else:
            pos_normals[key] = wn.copy()
    for k in pos_normals:
        if pos_normals[k].length > 1e-9:
            pos_normals[k].normalize()

    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x / quant)), int(round(w.y / quant)), int(round(w.z / quant)))
        v.co = inv_mw @ (w + pos_normals[key] * thickness_m)

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me_copy)
    bm.free()

    me_copy.materials.clear()
    me_copy.materials.append(outline_mat)
    set_smooth(out_obj)
    if arm is not None:
        mod = out_obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
    return out_obj


# =============================================================================
# 2. Surgical Canon Head, Face, Beard, Hat, Glasses & Medal Removal
# =============================================================================

HEAD_PROP_BONE_KEYWORDS = (
    "head_face",
    "bip001 head",
    "bip001_head",
    "mixamorig:head",
    "beard",
    "mustache",
    "whisker",
    "hair",
    "hat",
    "cap",
    "crown",
    "glass",
    "sunglass",
    "goggle",
    "afro",
    "jaw",
    "chin",
    "tongue",
    "nose",
    "ear",
    "brow",
    "medal",
    "cigar",
    "smoke",
)

PROTECTED_BODY_OR_WEAPON_KEYWORDS = (
    "weapon",
    "wuqi",
    "sword",
    "katana",
    "blade",
    "kanabo",
    "club",
    "hammer",
    "ragnir",
    "lance",
    "spear",
    "trident",
    "rod",
    "staff",
    "gun",
    "bow",
    "hand",
    "palm",
    "finger",
    "thumb",
    "arm",
    "fore",
    "clavicle",
    "shoulder",
    "leg",
    "thigh",
    "calf",
    "shin",
    "foot",
    "toe",
    "heel",
    "wing",
    "tail",
)


def collect_head_bone_tree(arm: bpy.types.Object, head_bone_name: str) -> set[str]:
    """Collect `head_bone_name` and all descendant facial/hair/beard/hat bones (excluding weapons/limbs)."""
    head_set: set[str] = set()
    root_b = arm.data.bones.get(head_bone_name)
    if root_b is not None:
        stack = [root_b]
        while stack:
            b = stack.pop()
            bl = b.name.lower()
            if any(pk in bl for pk in PROTECTED_BODY_OR_WEAPON_KEYWORDS):
                continue
            head_set.add(b.name)
            stack.extend(list(b.children))

    for b in arm.data.bones:
        bl = b.name.lower()
        if any(pk in bl for pk in PROTECTED_BODY_OR_WEAPON_KEYWORDS):
            continue
        if any(hk in bl for hk in HEAD_PROP_BONE_KEYWORDS):
            head_set.add(b.name)
    return head_set


def strip_canon_head_and_props(
    arm: bpy.types.Object,
    lm: dict,
    remove_medals_and_hats: bool = True,
    extra_remove_obj_names: tuple[str, ...] = (),
) -> int:
    """Completely remove canon One Piece head/face/beard/mustache/glasses/hat/medal geometry.

    - Separate head/face/hair/hat/glass/beard/medal mesh objects are removed cleanly.
    - Mixed body+head single-mesh objects (like Tripo 16-bone models or fused body+hair rigs) have
      their head-weighted vertices (`head_weight >= 0.44` or above `neck_cut_z` near head X/Y)
      cleanly deleted via `bmesh` while preserving 100% of remaining vertex weights (`CD_MDEFORMVERT`)!
    """
    bpy.context.view_layer.update()
    H = lm["height"]
    head_bn = lm["head_bone"]
    head_p = lm["head_pos"]
    neck_p = lm["neck_pos"]
    head_bones = collect_head_bone_tree(arm, head_bn)
    neck_cut_z = min(head_p.z - H * 0.018, 0.55 * head_p.z + 0.45 * neck_p.z)

    removed_count = 0
    extra_low = tuple(s.lower() for s in extra_remove_obj_names)

    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        nl = obj.name.lower()
        mats_low = " ".join(m.name.lower() for m in obj.data.materials if m)

        # Explicit name matches (sunglasses, medals, hats, pigeon, goatee, blindfold, afro, face_normal)
        if any(tok in nl for tok in (
            "sunglass", "hattori", "chingoatee", "blindfold", "safaribrim",
        )) or (extra_low and any(tok in nl for tok in extra_low)):
            bpy.data.objects.remove(obj, do_unlink=True)
            removed_count += 1
            continue

        if any(tok in mats_low for tok in ("_face_", "_hair_", "_met_")):
            bpy.data.objects.remove(obj, do_unlink=True)
            removed_count += 1
            continue

        vgs = [g.name for g in obj.vertex_groups]
        head_gis = {i for i, g in enumerate(vgs) if g in head_bones}
        prot_gis = {i for i, g in enumerate(vgs) if any(pk in g.lower() for pk in PROTECTED_BODY_OR_WEAPON_KEYWORDS)}

        tot_w = 0.0
        head_w = 0.0
        prot_w = 0.0
        for v in obj.data.vertices:
            for ge in v.groups:
                if ge.group < len(vgs):
                    tot_w += ge.weight
                    if ge.group in head_gis:
                        head_w += ge.weight
                    if ge.group in prot_gis:
                        prot_w += ge.weight

        # Pure head / face / hair / beard / hat / glasses / medal mesh object -> remove whole object!
        if tot_w > 1e-4 and (head_w / tot_w) >= 0.56 and (prot_w / tot_w) < 0.12:
            bpy.data.objects.remove(obj, do_unlink=True)
            removed_count += 1
            continue

        # Mixed body+head mesh -> surgically remove head/beard/hat vertices in bmesh preserving deform weights!
        if head_gis or len(obj.data.vertices) > 0:
            mw = obj.matrix_world
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bm.verts.ensure_lookup_table()
            dlay = bm.verts.layers.deform.active

            del_verts: list[bmesh.types.BMVert] = []
            for v in bm.verts:
                wp = mw @ v.co
                hw = 0.0
                pw = 0.0
                if dlay is not None:
                    dv = v[dlay]
                    for gi, w in dv.items():
                        if gi in head_gis:
                            hw += w
                        if gi in prot_gis:
                            pw += w
                in_head_cylinder = (
                    wp.z >= neck_cut_z
                    and abs(wp.x - head_p.x) <= H * 0.24
                    and abs(wp.y - head_p.y) <= H * 0.24
                    and pw < 0.25
                )
                if (hw >= 0.42 and pw < 0.20) or (in_head_cylinder and (hw >= 0.12 or not vgs)):
                    del_verts.append(v)

            if del_verts and len(del_verts) < len(bm.verts):
                bmesh.ops.delete(bm, geom=del_verts, context="VERTS")
                loose = [v for v in bm.verts if not v.link_faces]
                if loose and len(loose) < len(bm.verts):
                    bmesh.ops.delete(bm, geom=loose, context="VERTS")
                bm.to_mesh(obj.data)
                obj.data.update()
                removed_count += 1
            bm.free()

    bpy.context.view_layer.update()
    return removed_count


def taper_bloated_torso_mesh(
    arm: bpy.types.Object,
    lm: dict,
    waist_taper: float = 0.62,
    chest_taper: float = 0.86,
) -> None:
    """Reshape oversized bloated round torsos (like Boundman or Big Mom) into heroic athletic V-taper silhouettes!"""
    H = lm["height"]
    cx = lm["cx"]
    pelvis_z = lm["pelvis_pos"].z
    chest_z = lm["chest_pos"].z
    neck_z = lm["neck_pos"].z
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)

    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_") or "outline" in obj.name.lower():
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        arm_hand_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("arm", "fore", "hand", "palm", "finger", "weapon"))}
        mw = obj.matrix_world
        inv = mw.inverted()
        changed = False
        for v in obj.data.vertices:
            ah_w = sum(g.weight for g in v.groups if g.group in arm_hand_gis)
            if ah_w > 0.35:
                continue
            wp = mw @ v.co
            if pelvis_z - H * 0.05 <= wp.z <= neck_z + H * 0.02:
                # Smooth bell curve peaking around belly/waist, tapering gently to chest
                if wp.z <= chest_z:
                    t = clamp01((wp.z - (pelvis_z - H * 0.05)) / max(1e-5, chest_z - (pelvis_z - H * 0.05)))
                    mul_xy = waist_taper + (chest_taper - waist_taper) * (t ** 1.2)
                else:
                    t = clamp01((wp.z - chest_z) / max(1e-5, neck_z - chest_z))
                    mul_xy = chest_taper + (1.0 - chest_taper) * t
                wp.x = cx + (wp.x - cx) * mul_xy
                wp.y = cy + (wp.y - cy) * (mul_xy * 0.94)
                v.co = inv @ wp
                changed = True
        if changed:
            obj.data.update()
    bpy.context.view_layer.update()


# =============================================================================
# 3. Donor Sculpted 3D Male & Female Anime Face Extractors & 2K Custom Painters
# =============================================================================

_DONOR_CACHE: dict[str, tuple[dict, str]] = {}


def get_male_donor_head(work_dir: str) -> tuple[dict, str]:
    """Extract clean sculpted 3D male anime V-jaw face from `law_surgeon` (cached per process)."""
    key = f"male::{work_dir}"
    if key in _DONOR_CACHE and os.path.exists(_DONOR_CACHE[key][1]):
        return _DONOR_CACHE[key]
    # NOTE: Must run in a scratch scene or BEFORE importing target scene, OR inspect via subprocess if target scene is active!
    os.makedirs(work_dir, exist_ok=True)
    cache_json = os.path.join(work_dir, "_male_donor_mesh.json")
    law_png = os.path.join(work_dir, "_male_donor_law.png")
    if not (os.path.exists(cache_json) and os.path.exists(law_png)):
        code = f"""
import bpy, bmesh, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath={LAW_DONOR_GLB!r})
for o in bpy.data.objects:
    if o.type == 'ARMATURE':
        o.data.pose_position = 'REST'
bpy.context.view_layer.update()
img_l = next(i for i in bpy.data.images if i.size[0] > 0)
img_l.filepath_raw = {law_png!r}
img_l.file_format = 'PNG'
img_l.save()
o10 = bpy.data.objects['Object_10']
mw = o10.matrix_world
bm = bmesh.new()
bm.from_mesh(o10.data)
uv_layer = bm.loops.layers.uv.active
del_faces = [f for f in bm.faces if any(lp[uv_layer].uv.x > 0.60 for lp in f.loops)]
if del_faces:
    bmesh.ops.delete(bm, geom=del_faces, context='FACES')
loose = [v for v in bm.verts if not v.link_faces]
if loose:
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
bm.verts.ensure_lookup_table()
verts_w = [[float(c) for c in (mw @ v.co)] for v in bm.verts]
faces, face_uvs = [], []
for f in bm.faces:
    faces.append([v.index for v in f.verts])
    fuv = []
    for lp in f.loops:
        u, v = float(lp[uv_layer].uv.x), float(lp[uv_layer].uv.y)
        fuv.append([(u - {LAW_U0}) / ({LAW_U1} - {LAW_U0}), (v - {LAW_V0}) / ({LAW_V1} - {LAW_V0})])
    face_uvs.append(fuv)
bm.free()
with open({cache_json!r}, 'w') as fp:
    json.dump({{'verts': verts_w, 'faces': faces, 'uvs': face_uvs}}, fp)
"""
        proc = subprocess.run([bpy.app.binary_path, "--background", "--factory-startup", "--python-expr", code], capture_output=True, text=True)
        if proc.returncode != 0:
            raise RuntimeError(f"Male donor extract failed:\n{proc.stderr}")

    with open(cache_json, "r") as fp:
        raw = json.load(fp)
    verts = [Vector(v) for v in raw["verts"]]
    mn = Vector((min(p.x for p in verts), min(p.y for p in verts), min(p.z for p in verts)))
    mx = Vector((max(p.x for p in verts), max(p.y for p in verts), max(p.z for p in verts)))
    res = ({"verts": verts, "faces": raw["faces"], "uvs": raw["uvs"], "min": mn, "max": mx}, law_png)
    _DONOR_CACHE[key] = res
    return res


def get_female_donor_head(work_dir: str) -> tuple[dict, str]:
    """Extract clean sculpted 3D female anime heroine face from `robin_fishman` `Object_13`."""
    key = f"female::{work_dir}"
    if key in _DONOR_CACHE and os.path.exists(_DONOR_CACHE[key][1]):
        return _DONOR_CACHE[key]
    os.makedirs(work_dir, exist_ok=True)
    cache_json = os.path.join(work_dir, "_female_donor_mesh.json")
    rob_png = os.path.join(work_dir, "_female_donor_robin.png")
    if not (os.path.exists(cache_json) and os.path.exists(rob_png)):
        code = f"""
import bpy, bmesh, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath={ROBIN_DONOR_GLB!r})
for o in bpy.data.objects:
    if o.type == 'ARMATURE':
        o.data.pose_position = 'REST'
bpy.context.view_layer.update()
img_r = bpy.data.images['pl_robin_holi01_baseColor']
img_r.filepath_raw = {rob_png!r}
img_r.file_format = 'PNG'
img_r.save()
o13 = bpy.data.objects['Object_13']
mw = o13.matrix_world
bm = bmesh.new()
bm.from_mesh(o13.data)
uv_layer = bm.loops.layers.uv.active
bm.verts.ensure_lookup_table()
verts_w = [[float(c) for c in (mw @ v.co)] for v in bm.verts]
faces, face_uvs = [], []
for f in bm.faces:
    faces.append([v.index for v in f.verts])
    fuv = []
    for lp in f.loops:
        u, v = float(lp[uv_layer].uv.x), float(lp[uv_layer].uv.y)
        fuv.append([(u - {ROBIN_U0}) / ({ROBIN_U1} - {ROBIN_U0}), (v - {ROBIN_V0}) / ({ROBIN_V1} - {ROBIN_V0})])
    face_uvs.append(fuv)
bm.free()
with open({cache_json!r}, 'w') as fp:
    json.dump({{'verts': verts_w, 'faces': faces, 'uvs': face_uvs}}, fp)
"""
        proc = subprocess.run([bpy.app.binary_path, "--background", "--factory-startup", "--python-expr", code], capture_output=True, text=True)
        if proc.returncode != 0:
            raise RuntimeError(f"Female donor extract failed:\n{proc.stderr}")

    with open(cache_json, "r") as fp:
        raw = json.load(fp)
    verts = [Vector(v) for v in raw["verts"]]
    mn = Vector((min(p.x for p in verts), min(p.y for p in verts), min(p.z for p in verts)))
    mx = Vector((max(p.x for p in verts), max(p.y for p in verts), max(p.z for p in verts)))
    res = ({"verts": verts, "faces": raw["faces"], "uvs": raw["uvs"], "min": mn, "max": mx}, rob_png)
    _DONOR_CACHE[key] = res
    return res


def paint_custom_male_anime_face(
    law_png: str,
    out_png: str,
    eye_hex: str = "#f59e0b",
    brow_hex: str = "#111827",
    brow_tip_hex: str | None = None,
    skin_mode: str = "warm_peach",  # "warm_peach" | "sun_bronze" | "pale_moon" | "ivory_gold" | "shadow_tan"
    pupil_style: str = "shonen",     # "shonen" | "dragon_slit" | "ringed"
    expression: str = "smirk",       # "smirk" | "stern" | "fierce_grin"
    mark_kind: str = "none",         # "none" | "star_cheek" | "eye_slash" | "forehead_diamond" | "dragon_scales" | "lightning_cheek"
    mark_hex: str = "#ef4444",
) -> str:
    """Paint a distinct, copyright-free 2048->1024 sculpted male anime face texture."""
    tip_h = brow_tip_hex or eye_hex
    run_pil(f"""
import math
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

def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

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
skin_mask = (rgb[:, :, 0] > rgb[:, :, 2] + 10) & (lum > 64)
new_rgb = rgb.copy()
smode = {skin_mode!r}
if smode == "sun_bronze":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.03 + 4.0, 0, 238)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.94 - 4.0, 0, 196)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.88 - 8.0, 0, 162)
elif smode == "pale_moon":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.08 + 22.0, 0, 250)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.12 + 26.0, 0, 246)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.22 + 34.0, 0, 248)
elif smode == "ivory_gold":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.10 + 16.0, 0, 253)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.08 + 12.0, 0, 230)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.08 + 10.0, 0, 206)
elif smode == "shadow_tan":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.94 - 6.0, 0, 224)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.88 - 8.0, 0, 186)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.88 - 4.0, 0, 168)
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

# Clean away all Law goatee/sideburns/brows/eye-bags
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(102, 762), (408, 762), (416, 852), (94, 852)]), fill=255), SKIN_FORE, blur_px=24, alpha_scale=0.97)
paste_soft_patch(face_img, lambda d: d.ellipse([L(194, 560), L(316, 620)], fill=255), SKIN_CHIN, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(188, 532), (322, 532), (314, 580), (196, 580)]), fill=255), SKIN_JAW, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(170, 500), (340, 500), (326, 548), (184, 548)]), fill=255), SKIN_UNDER, blur_px=20, alpha_scale=0.96)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(58, 590), (126, 590), (130, 785), (58, 785)]), fill=255), SKIN_CHEEK, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(384, 590), (450, 590), (450, 785), (380, 785)]), fill=255), SKIN_CHEEK, blur_px=18, alpha_scale=1.0)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(122, 736), (244, 732), (244, 770), (122, 770)]), fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.92)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(266, 732), (388, 736), (388, 770), (266, 770)]), fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.92)
paste_soft_patch(face_img, lambda d: d.ellipse([L(140, 700), L(238, 722)], fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.88)
paste_soft_patch(face_img, lambda d: d.ellipse([L(272, 700), L(370, 722)], fill=255), SKIN_CHEEK, blur_px=12, alpha_scale=0.88)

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

b_col = hex_rgb({brow_hex!r})
t_col = hex_rgb({tip_h!r})
for sign in (-1, 1):
    brow_top = spline2d([(CX+sign*14, 746), (CX+sign*52, 757), (CX+sign*96, 768), (CX+sign*115, 763)], 5)
    brow_bot = spline2d([(CX+sign*115, 763), (CX+sign*92, 754), (CX+sign*48, 744), (CX+sign*13, 735)], 5)
    draw_ink(lambda d, p=brow_top+brow_bot: d.polygon(Lpts(p), fill=255), color_rgb=b_col, alpha=1.0, aa_blur=1.0)
    eb_tip = spline2d([(CX+sign*84, 760), (CX+sign*104, 766), (CX+sign*115, 763), (CX+sign*92, 755)], 4)
    draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=t_col, alpha=0.88, aa_blur=1.0)

draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(82, 50, 38), alpha=0.82, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-5.5, 722), (CX-5.0, 694), (CX-8.0, 668)], 4)), fill=255, width=4), color_rgb=(116, 76, 56), alpha=0.45, aa_blur=1.8)

expr = {expression!r}
if expr == "fierce_grin":
    grin_u = spline2d([(CX - 46, 639.0), (CX - 22, 634.5), (CX, 634.0), (CX + 24, 635.5), (CX + 47, 641.0)], 6)
    grin_l = spline2d([(CX + 47, 641.0), (CX + 26, 622.5), (CX, 619.5), (CX - 25, 622.5), (CX - 46, 639.0)], 6)
    gp = grin_u + grin_l
    draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), color_rgb=(250, 251, 255), alpha=0.98, aa_blur=0.8)
    draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=7), color_rgb=(42, 22, 18), alpha=0.96, aa_blur=0.9)
elif expr == "stern":
    m_pts = spline2d([(CX - 40, 628.0), (CX - 18, 631.5), (CX, 632.0), (CX + 18, 631.5), (CX + 40, 628.0)], 6)
    draw_ink(lambda d: d.line(Lpts(m_pts), fill=255, width=9), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=1.0)
else:
    m_pts = spline2d([(CX - 42, 634.5), (CX - 22, 630.5), (CX, 629.8), (CX + 24, 631.8), (CX + 45, 638.5)], 6)
    draw_ink(lambda d: d.line(Lpts(m_pts), fill=255, width=9), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=1.0)

# Original-IP Astral Facial Markings (ZERO One Piece scars!)
mk = {mark_kind!r}
mc = hex_rgb({mark_hex!r})
if mk == "star_cheek":
    scx, scy = CX - 84, 682
    sp = [(scx, scy+14), (scx+4, scy+4), (scx+16, scy+2), (scx+4, scy-3), (scx, scy-14), (scx-4, scy-3), (scx-16, scy+2), (scx-4, scy+4)]
    draw_ink(lambda d: d.polygon(Lpts(sp), fill=255), color_rgb=mc, alpha=0.94, aa_blur=0.9)
elif mk == "eye_slash":
    # Single clean diagonal astral runic line across right temple/cheek (never Shanks 3-claw or Luffy under-eye stitch!)
    draw_ink(lambda d: d.polygon(Lpts([(CX+62, 782), (CX+68, 782), (CX+56, 658), (CX+50, 658)]), fill=255), color_rgb=mc, alpha=0.88, aa_blur=1.0)
elif mk == "forehead_diamond":
    fp = [(CX, 792), (CX+12, 774), (CX, 756), (CX-12, 774)]
    draw_ink(lambda d: d.polygon(Lpts(fp), fill=255), color_rgb=mc, alpha=0.95, aa_blur=0.8)
elif mk == "dragon_scales":
    for s in (-1, 1):
        for k, dy in enumerate((0, 14, 28)):
            px, py = CX + s * (96 + k * 4), 676 + dy
            dp = [(px, py+7), (px+7, py), (px, py-7), (px-7, py)]
            draw_ink(lambda d, p=dp: d.polygon(Lpts(p), fill=255), color_rgb=mc, alpha=0.86, aa_blur=0.9)
elif mk == "lightning_cheek":
    lp = [(CX-98, 704), (CX-80, 690), (CX-88, 684), (CX-68, 668)]
    draw_ink(lambda d: d.line(Lpts(lp), fill=255, width=7), color_rgb=mc, alpha=0.92, aa_blur=0.8)

for sign in (-1, 1):
    rim_u = spline2d([(CX + sign * 23, 732.5), (CX + sign * 62, 737.5), (CX + sign * 102, 731.5)], 5)
    draw_ink(lambda d, p=rim_u: d.line(Lpts(p), fill=255, width=7), color_rgb=(10, 12, 18), alpha=1.0, aa_blur=0.9)

# Custom Anime Eyes
ec = hex_rgb({eye_hex!r})
ec_dark = (max(0, int(ec[0]*0.38)), max(0, int(ec[1]*0.35)), max(0, int(ec[2]*0.42)), 255)
ec_mid  = (ec[0], ec[1], ec[2], 255)
ec_hi   = (min(255, ec[0]+80), min(255, ec[1]+80), min(255, ec[2]+80), 255)

eye_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ed = ImageDraw.Draw(eye_layer)
ed.rectangle([L(0, 514), L(64, 762)], fill=(246, 248, 255, 255))
icx, icy = 31.0, 629.0
rx, ry = 19.4, 26.8
ed.ellipse([L(icx - rx, icy - ry), L(icx + rx, icy + ry)], fill=(18, 12, 18, 255))
ed.ellipse([L(icx - rx*0.86, icy - ry*0.86), L(icx + rx*0.86, icy + ry*0.86)], fill=ec_dark)
ed.ellipse([L(icx - rx*0.14, icy - ry*0.70), L(icx + rx*0.78, icy + ry*0.70)], fill=ec_mid)
ed.ellipse([L(icx + rx*0.16, icy - ry*0.48), L(icx + rx*0.72, icy + ry*0.48)], fill=ec_hi)

pstyle = {pupil_style!r}
if pstyle == "dragon_slit":
    ed.ellipse([L(icx - rx*0.14, icy - ry*0.64), L(icx + rx*0.14, icy + ry*0.64)], fill=(10, 6, 12, 255))
elif pstyle == "ringed":
    ed.ellipse([L(icx - rx*0.52, icy - ry*0.52), L(icx + rx*0.52, icy + ry*0.52)], outline=(14, 10, 16, 255), width=5)
    ed.ellipse([L(icx - rx*0.22, icy - ry*0.22), L(icx + rx*0.22, icy + ry*0.22)], fill=(14, 10, 16, 255))
else:
    ed.ellipse([L(icx - rx*0.38, icy - ry*0.38), L(icx + rx*0.38, icy + ry*0.38)], fill=(10, 8, 14, 255))

ed.ellipse([L(icx - 11.8, icy - 15.6), L(icx - 1.6, icy - 1.8)], fill=(255, 255, 255, 255))
ed.ellipse([L(icx + 6.5, icy + 6.8), L(icx + 11.4, icy + 13.2)], fill=(255, 250, 225, 245))

upper_lash = [(0, 514), (24, 514), (20, 529), (13, 554), (10, 594), (8.5, 636), (10, 682), (14, 718), (22, 756), (0, 756)]
ed.polygon(Lpts(upper_lash), fill=(10, 11, 18, 255))
lower_lash = [(64, 514), (46, 514), (43, 548), (54, 592), (57, 642), (52, 696), (41, 732), (25, 756), (64, 756)]
ed.polygon(Lpts(lower_lash), fill=(18, 16, 24, 255))

eye_mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(eye_mask).rectangle([L(0, 514), L(63, 760)], fill=255)
face_img.paste(eye_layer.filter(ImageFilter.GaussianBlur(0.7)), (0, 0), eye_mask)
face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
""")
    return out_png


def paint_custom_female_anime_face(
    robin_png: str,
    out_png: str,
    eye_hex: str = "#38bdf8",
    lip_hex: str = "#f43f5e",
    skin_mode: str = "porcelain_rose",  # "porcelain_rose" | "warm_peach" | "astral_ivory"
    forehead_gem_hex: str | None = None,
) -> str:
    """Paint a gorgeous 2048->1024 sculpted female anime heroine/empress face texture."""
    run_pil(f"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 2048
src = Image.open({robin_png!r}).convert("RGBA")
sw, sh = src.size
u0, u1 = {ROBIN_U0}, {ROBIN_U1}
v0, v1 = {ROBIN_V0}, {ROBIN_V1}
cx0, cx1 = int(round(u0 * sw)), int(round(u1 * sw))
cy0, cy1 = int(round((1.0 - v1) * sh)), int(round((1.0 - v0) * sh))
crop = src.crop((cx0, cy0, cx1, cy1)).resize((W, W), Image.LANCZOS)
arr = np.array(crop, dtype=np.float32)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)

def R(ox, oy):
    return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
            (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)

rgb = arr[:, :, :3]
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

# Remap teal iris pixels in top-left eye region cleanly to `eye_hex`!
yy, xx = np.mgrid[0:W, 0:W]
ex_max, ey_max = R(165, 655)
in_eye_box = (xx <= ex_max) & (yy <= ey_max)
is_teal_iris = in_eye_box & (rgb[:, :, 2] > rgb[:, :, 0] + 18.0) & (lum > 18.0) & (lum < 235.0)
ec = hex_v({eye_hex!r})
if np.any(is_teal_iris):
    ilat = np.clip(lum[is_teal_iris] / 128.0, 0.28, 1.55)
    arr[is_teal_iris, :3] = np.clip(ec[None, :] * ilat[:, None], 0, 255)

# Bright luminous anime heroine skin polish
is_skin = (~in_eye_box) & (rgb[:, :, 0] > rgb[:, :, 2] + 14.0) & (lum > 75.0)
smode = {skin_mode!r}
if smode == "astral_ivory":
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.12 + 18.0, 0, 253)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.13 + 20.0, 0, 245)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.18 + 26.0, 0, 246)
else:
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.10 + 14.0, 0, 252)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.09 + 12.0, 0, 234)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.12 + 14.0, 0, 218)

face_im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")

# Subtle rosy anime cheek blush & glossy lip tint
lc = tuple(int(c) for c in hex_v({lip_hex!r}))
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
# Note: Robin face UV has chin/lips near upper-center (y ~ 595..625 in 1024px) and forehead near bottom (y ~ 735..790)
od.ellipse([R(210, 650), R(265, 682)], fill=lc + (46,))
od.ellipse([R(360, 650), R(415, 682)], fill=lc + (46,))
od.line([R(266, 616), R(312, 610), R(358, 616)], fill=lc + (150,), width=14)
face_im = Image.alpha_composite(face_im, ov.filter(ImageFilter.GaussianBlur(10)))

if {forehead_gem_hex!r} is not None:
    gc = tuple(int(c) for c in hex_v({forehead_gem_hex!r}))
    gm = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gm)
    gx, gy = R(312, 742)
    gd.polygon([(gx, gy-22), (gx+14, gy), (gx, gy+22), (gx-14, gy)], fill=gc + (235,))
    gd.polygon([(gx, gy-10), (gx+6, gy), (gx, gy+10), (gx-6, gy)], fill=(255, 252, 240, 245))
    face_im = Image.alpha_composite(face_im, gm.filter(ImageFilter.GaussianBlur(0.8)))

face_im.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
""")
    return out_png


# =============================================================================
# 4. Sculpted 3D Anime Head, Neck, Hair & Headgear Grafter (8 Hairstyles!)
# =============================================================================

def graft_original_anime_head(
    arm: bpy.types.Object,
    lm: dict,
    work_dir: str,
    prefix: str,
    archetype: str = "male",          # "male" | "female" | "kitsune_spirit" | "cyber_knight"
    jaw_width: float = 1.0,           # 0.94 bishonen .. 1.18 broad warlord
    chin_len: float = 1.0,
    eye_hex: str = "#f59e0b",
    brow_hex: str = "#111827",
    lip_hex: str = "#f43f5e",
    skin_mode: str = "warm_peach",
    skin_hex_fallback: str = "#f2c29b",
    pupil_style: str = "shonen",
    expression: str = "smirk",
    mark_kind: str = "none",
    mark_hex: str = "#ef4444",
    hair_style: str = "shonen_wolf_spikes",
    hair_root_hex: str = "#141826",
    hair_tip_hex: str = "#dc2626",
    headgear: str = "none",           # "none" | "aero_goggles" | "cyber_visor" | "dragon_horns" | "star_diadem" | "blindfold" | "oni_half_mask" | "paladin_wings" | "hood_cowl"
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    dark_hex: str = "#111827",
    beard_style: str = "none",        # "none" | "regal_knight_beard"
) -> list[bpy.types.Object]:
    """Graft a complete sculpted 3D Original-IP anime head + neck + distinct hairstyle + headgear."""
    os.makedirs(work_dir, exist_ok=True)
    H = lm["height"]
    fwd_y = lm["fwd_y"]  # -1.0 default (-Y front), +1.0 (+Y front)
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = 0.5 * (h_mx.x - h_mn.x)
    hd = 0.5 * (h_mx.y - h_mn.y)
    hh = h_mx.z - h_mn.z
    head_bn = lm["head_bone"]
    neck_bn = lm["neck_bone"]
    neck_p = lm["neck_pos"]

    created: list[bpy.types.Object] = []
    gold_mat = make_solid_mat(f"Orig_{prefix}_HeadGold", gold_hex, roughness=0.38, metallic=0.55)
    glow_mat = make_solid_mat(f"Orig_{prefix}_HeadGlow", glow_hex, roughness=0.25, emission_hex=glow_hex, emission_strength=1.45)
    dark_mat = make_solid_mat(f"Orig_{prefix}_HeadDark", dark_hex, roughness=0.68)
    skin_mat = make_solid_mat(f"Orig_{prefix}_NeckSkin", skin_hex_fallback, roughness=0.84, specular=0.06)

    hair_png = paint_hair_gradient_texture(
        os.path.join(work_dir, f"{prefix}_v6_hair.png"),
        hair_root_hex,
        hair_tip_hex,
        glow_hex,
    )
    hair_mat = make_tex_mat(f"Orig_{prefix}_HairMat", hair_png, f"orig_{prefix}_hair_tex", roughness=0.76, specular=0.14)

    def P(dx: float, dy_front: float, z: float) -> Vector:
        """Convert face-local `(dx_right, dy_toward_front_positive, z)` to world Vector centered on `hcx, hcy`."""
        return Vector((hcx + (-dx if fwd_y > 0 else dx), hcy + fwd_y * dy_front, z))

    # 1. Seamless Sculpted 3D Neck Bridge (connects `neck_pos` cleanly into chin/skull base!)
    bm_neck = bmesh.new()
    nz0 = min(neck_p.z - H * 0.020, h_mn.z - hh * 0.14)
    nz1 = h_mn.z + hh * 0.28
    n_pts = [
        Vector((hcx, hcy - fwd_y * hd * 0.12, nz0)),
        Vector((hcx, hcy - fwd_y * hd * 0.10, 0.5 * (nz0 + nz1))),
        Vector((hcx, hcy - fwd_y * hd * 0.08, nz1)),
    ]
    add_tube(bm_neck, n_pts, [hw * 0.52, hw * 0.46, hw * 0.48], n_sides=14, cap_ends=True)
    neck_obj = create_mesh_in_armature(f"Orig_{prefix}_Neck", bm_neck, arm, skin_mat, smooth=True)
    assign_analytic_weights(
        neck_obj,
        lambda wp, _: {
            neck_bn: 1.0 - clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
            head_bn: clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
        } if neck_bn != head_bn else {head_bn: 1.0},
    )
    created.append(neck_obj)

    # 2. Build or Graft Sculpted 3D Head / Face
    if archetype in ("male", "female"):
        if archetype == "male":
            donor, donor_png = get_male_donor_head(work_dir)
            face_png = paint_custom_male_anime_face(
                donor_png,
                os.path.join(work_dir, f"{prefix}_v6_face.png"),
                eye_hex=eye_hex,
                brow_hex=brow_hex,
                skin_mode=skin_mode,
                pupil_style=pupil_style,
                expression=expression,
                mark_kind=mark_kind,
                mark_hex=mark_hex,
            )
        else:
            donor, donor_png = get_female_donor_head(work_dir)
            face_png = paint_custom_female_anime_face(
                donor_png,
                os.path.join(work_dir, f"{prefix}_v6_face.png"),
                eye_hex=eye_hex,
                lip_hex=lip_hex,
                skin_mode=skin_mode,
                forehead_gem_hex=gold_hex if mark_kind == "forehead_diamond" else None,
            )

        face_mat = make_tex_mat(f"Orig_{prefix}_FaceMat", face_png, f"orig_{prefix}_face_tex", roughness=0.86, specular=0.06)
        d_mn, d_mx = donor["min"], donor["max"]
        dcx = 0.5 * (d_mn.x + d_mx.x)
        dcy = 0.5 * (d_mn.y + d_mx.y)
        dhw = max(1e-5, 0.5 * (d_mx.x - d_mn.x))
        dhd = max(1e-5, 0.5 * (d_mx.y - d_mn.y))
        dhh = max(1e-5, d_mx.z - d_mn.z)

        bm_f = bmesh.new()
        uv_f = bm_f.loops.layers.uv.new("UVMap")
        bverts = []
        for p in donor["verts"]:
            nx = (p.x - dcx) / dhw          # -1..+1 left-right
            ny_front = -(p.y - dcy) / dhd   # donor faces -Y, so -y is toward front (+1 = nose, -1 = back)
            nz = (p.z - d_mn.z) / dhh       # 0 = chin .. 1 = forehead
            # 3D jaw/brow morph so every archetype has distinct facial structure!
            jaw_t = clamp01(1.0 - nz / 0.52)
            mx_w = nx * hw * (1.0 + (jaw_width - 1.0) * jaw_t)
            mz_h = h_mn.z + (nz ** (1.0 / max(0.8, chin_len))) * (hh * 0.94)
            wx = hcx + (-mx_w if fwd_y > 0 else mx_w)
            wy = hcy + fwd_y * (ny_front * hd * 0.96)
            bverts.append(bm_f.verts.new(Vector((wx, wy, mz_h))))

        for f_idxs, f_uvs in zip(donor["faces"], donor["uvs"]):
            try:
                f = bm_f.faces.new([bverts[i] for i in f_idxs])
                if fwd_y > 0:
                    f.normal_flip()
                for lp, uv_pt in zip(f.loops, f_uvs):
                    lp[uv_f].uv = (uv_pt[0], uv_pt[1])
            except ValueError:
                pass

        face_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeFace", bm_f, arm, face_mat, smooth=True, recalc_normals=True)
        assign_single_bone_weight(face_obj, head_bn)
        created.append(face_obj)

    elif archetype == "kitsune_spirit":
        # Mystic Celestial Spirit-Fox / Crystal-Antler Kitsune Head for Poko (0% Chopper!)
        fur_mat = make_solid_mat(f"Orig_{prefix}_KitsuneFur", "#f8fafc", roughness=0.80)
        acc_mat = make_solid_mat(f"Orig_{prefix}_KitsuneAccent", hair_tip_hex, roughness=0.72)
        bm_k = bmesh.new()
        bm_ka = bmesh.new()
        bm_ke = bmesh.new()
        # Sleek fox cranium + tapered kitsune snout
        add_ellipsoid(bm_k, Vector((hcx, hcy, h_mn.z + hh * 0.52)), Vector((hw * 0.98, hd * 0.92, hh * 0.48)), u_seg=22, v_seg=16)
        snout_pts = [
            Vector((hcx, hcy + fwd_y * hd * 0.55, h_mn.z + hh * 0.40)),
            Vector((hcx, hcy + fwd_y * hd * 1.18, h_mn.z + hh * 0.34)),
        ]
        add_tube(bm_k, snout_pts, [hw * 0.46, hw * 0.16], n_sides=14, cap_ends=True)
        # Cheek fluff tufts
        for s in (-1, 1):
            for k, dz in enumerate((0.36, 0.24)):
                sp = catmull_rom([
                    Vector((hcx + s * hw * 0.72, hcy + fwd_y * hd * 0.22, h_mn.z + hh * dz)),
                    Vector((hcx + s * hw * (1.28 - k * 0.12), hcy - fwd_y * hd * 0.10, h_mn.z + hh * (dz + 0.06))),
                ], 3)
                add_tube(bm_k, sp, [hw * 0.22, hw * 0.03], n_sides=8, cap_ends=True)
            # Tall swept-back Kitsune Fox Ears + Glowing Crystalline Antlers!
            ear = catmull_rom([
                Vector((hcx + s * hw * 0.54, hcy - fwd_y * hd * 0.05, h_mn.z + hh * 0.84)),
                Vector((hcx + s * hw * 0.96, hcy - fwd_y * hd * 0.24, h_mn.z + hh * 1.46)),
                Vector((hcx + s * hw * 1.18, hcy - fwd_y * hd * 0.42, h_mn.z + hh * 1.92)),
            ], 4)
            add_tube(bm_k, ear, [hw * 0.34 * (1.0 - 0.88 * (i / (len(ear) - 1))) for i in range(len(ear))], n_sides=10, cap_ends=True, rx_scale=0.65, ry_scale=1.2)
            add_tube(bm_ka, ear[len(ear)//2:], [hw * 0.20 * (1.0 - 0.85 * (i / max(1, len(ear)//2))) for i in range(len(ear) - len(ear)//2)], n_sides=8, cap_ends=True)
            # Glowing rune crystal antlers
            ant = catmull_rom([
                Vector((hcx + s * hw * 0.30, hcy + fwd_y * hd * 0.10, h_mn.z + hh * 0.90)),
                Vector((hcx + s * hw * 0.56, hcy + fwd_y * hd * 0.02, h_mn.z + hh * 1.38)),
                Vector((hcx + s * hw * 0.42, hcy - fwd_y * hd * 0.20, h_mn.z + hh * 1.76)),
            ], 4)
            add_tube(bm_ke, ant, [hw * 0.13 * (1.0 - 0.82 * (i / (len(ant) - 1))) for i in range(len(ant))], n_sides=8, cap_ends=True)
            # Large glowing anime eyes
            add_ellipsoid(bm_ke, Vector((hcx + s * hw * 0.42, hcy + fwd_y * hd * 0.82, h_mn.z + hh * 0.52)), Vector((hw * 0.19, hd * 0.10, hh * 0.14)), u_seg=14, v_seg=10)
        # Tiny dark nose tip
        add_ellipsoid(bm_ka, Vector((hcx, hcy + fwd_y * hd * 1.22, h_mn.z + hh * 0.36)), Vector((hw * 0.11, hd * 0.09, hh * 0.07)), u_seg=10, v_seg=8)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_KitsuneHead", bm_k, fur_mat),
            (f"Orig_{prefix}_KitsuneMark", bm_ka, acc_mat),
            (f"Orig_{prefix}_KitsuneGlow", bm_ke, glow_mat),
        ):
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, head_bn)
            created.append(o)

    else:  # "cyber_knight" sleek anime mecha-knight helmet w/ glowing V-visor & winged ear-fins!
        helm_mat = make_solid_mat(f"Orig_{prefix}_HelmPlate", dark_hex, roughness=0.42, metallic=0.45)
        bm_h = bmesh.new()
        bm_v = bmesh.new()
        bm_g = bmesh.new()
        add_ellipsoid(bm_h, Vector((hcx, hcy, h_mn.z + hh * 0.54)), Vector((hw * 1.04, hd * 1.04, hh * 0.54)), u_seg=22, v_seg=16)
        v_pts = [
            Vector((hcx + hw * 1.08 * math.sin(a), hcy + fwd_y * hd * 1.06 * math.cos(a), h_mn.z + hh * (0.56 + 0.06 * abs(math.sin(a)))))
            for a in (math.radians(d) for d in range(-68, 69, 12))
        ]
        add_tube(bm_v, v_pts, [hw * 0.15] * len(v_pts), n_sides=10, cap_ends=True, rx_scale=0.38, ry_scale=1.35)
        # Central golden crest fin & side Valkyrie wing-antennae
        fin = catmull_rom([
            Vector((hcx, hcy + fwd_y * hd * 0.85, h_mn.z + hh * 0.78)),
            Vector((hcx, hcy, h_mn.z + hh * 1.24)),
            Vector((hcx, hcy - fwd_y * hd * 1.05, h_mn.z + hh * 1.12)),
        ], 4)
        add_tube(bm_g, fin, [hw * (0.14 * (1.0 - 0.78 * (i / (len(fin) - 1)))) for i in range(len(fin))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.5)
        for s in (-1, 1):
            wfin = catmull_rom([
                Vector((hcx + s * hw * 0.98, hcy, h_mn.z + hh * 0.58)),
                Vector((hcx + s * hw * 1.38, hcy - fwd_y * hd * 0.45, h_mn.z + hh * 0.98)),
                Vector((hcx + s * hw * 1.54, hcy - fwd_y * hd * 0.92, h_mn.z + hh * 1.36)),
            ], 3)
            add_tube(bm_g, wfin, [hw * 0.16 * (1.0 - 0.82 * (i / (len(wfin) - 1))) for i in range(len(wfin))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.4)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_CyberHelm", bm_h, helm_mat),
            (f"Orig_{prefix}_CyberVisor", bm_v, glow_mat),
            (f"Orig_{prefix}_CyberCrest", bm_g, gold_mat),
        ):
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, head_bn)
            created.append(o)

    # 3. Sculpted 3D Diamond-Crescent Anime Hairstyle (8 Distinct Non-Repetitive Archetypes!)
    if archetype in ("male", "female"):
        bm_hair = bmesh.new()
        uv_h = bm_hair.loops.layers.uv.new("UVMap")
        top_z = h_mx.z - hh * 0.04

        def lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
            pts = catmull_rom(ctrl, 4)
            n = len(pts)
            ws, ds = [], []
            for i in range(n):
                t = i / float(n - 1)
                wt = (wr + (wm - wr) * (t / 0.28)) if t < 0.28 else (wm * (1.0 - ((t - 0.28) / 0.72) ** 1.42))
                dt = dm * (0.78 + 0.22 * math.sin(t * math.pi)) * (1.0 - 0.86 * (t ** 1.85))
                ws.append(max(hw * 0.012, wt))
                ds.append(max(hw * 0.010, dt))
            add_lofted_ribbon(bm_hair, uv_h, pts, ws, ds, out_d, n_sides=8, crescent=0.32, cap_tip=True)

        # Full back/top cranium hair cap sitting strictly behind the cheek/ear front plane so face is 100% clean!
        cap_vs = add_ellipsoid(
            bm_hair,
            Vector((hcx, hcy - fwd_y * hd * 0.28, h_mn.z + hh * 0.66)),
            Vector((hw * 0.90, hd * 0.84, hh * 0.42)),
            u_seg=22,
            v_seg=14,
            uv_layer=uv_h,
        )
        face_guard_y = hcy - fwd_y * hd * 0.04
        for v in cap_vs:
            if v.co.z < h_mn.z + hh * 0.82:
                if (fwd_y < 0 and v.co.y < face_guard_y) or (fwd_y > 0 and v.co.y > face_guard_y):
                    v.co.y = face_guard_y

        # Temple / Cheek-framing side locks (gives true anime silhouette from the front!)
        for s in (-1, 1):
            drop_mul = 1.25 if hair_style in ("heroine_long_flowing", "phantom_aristocrat_long", "warlord_wild_mane") else 0.78
            lock([
                Vector((hcx + s * hw * 0.82, hcy + fwd_y * hd * 0.56, h_mn.z + hh * 0.84)),
                Vector((hcx + s * hw * 1.02, hcy + fwd_y * hd * 0.52, h_mn.z + hh * (0.48 - 0.10 * drop_mul))),
                Vector((hcx + s * hw * 0.86, hcy + fwd_y * hd * 0.40, h_mn.z + hh * (0.06 - 0.34 * (drop_mul - 0.78)))),
            ], hw * 0.18, hw * 0.24, hw * 0.13, Vector((s * 0.8, fwd_y * 0.5, 0.1)))

        # Forehead bangs tailored to hairstyle (never blocking eyes!)
        if hair_style == "bishonen_side_sweep":
            for k, bx in enumerate((-0.45, -0.15, 0.18, 0.52)):
                lock([
                    Vector((hcx + hw * bx, hcy + fwd_y * hd * 0.72, top_z - hh * 0.04)),
                    Vector((hcx + hw * (bx + 0.22), hcy + fwd_y * hd * 1.04, h_mn.z + hh * (0.76 - k * 0.03))),
                    Vector((hcx + hw * (bx + 0.38), hcy + fwd_y * hd * 0.96, h_mn.z + hh * (0.60 - k * 0.02))),
                ], hw * 0.16, hw * 0.22, hw * 0.11, Vector((0.2, fwd_y, 0.2)))
        elif hair_style in ("heroine_long_flowing", "twin_valkyrie_tails", "phantom_aristocrat_long"):
            for s in (-1, 1):
                lock([
                    Vector((hcx + s * hw * 0.12, hcy + fwd_y * hd * 0.78, top_z - hh * 0.03)),
                    Vector((hcx + s * hw * 0.48, hcy + fwd_y * hd * 1.04, h_mn.z + hh * 0.78)),
                    Vector((hcx + s * hw * 0.76, hcy + fwd_y * hd * 0.84, h_mn.z + hh * 0.58)),
                ], hw * 0.18, hw * 0.25, hw * 0.11, Vector((s * 0.4, fwd_y, 0.2)))
        elif hair_style != "marshal_swept_back":
            for s in (-1, 1):
                lock([
                    Vector((hcx + s * hw * 0.18, hcy + fwd_y * hd * 0.76, top_z - hh * 0.02)),
                    Vector((hcx + s * hw * 0.46, hcy + fwd_y * hd * 1.05, h_mn.z + hh * 0.84)),
                    Vector((hcx + s * hw * 0.68, hcy + fwd_y * hd * 0.94, h_mn.z + hh * 0.68)),
                ], hw * 0.16, hw * 0.22, hw * 0.11, Vector((s * 0.4, fwd_y, 0.3)))

        # Rear / Crown Style-Specific Volumes
        if hair_style == "shonen_wolf_spikes":
            for tier_z, n_sp, lift_m, back_m in ((0.0, 9, 0.76, 0.95), (-0.22, 7, 0.34, 1.25)):
                for i in range(n_sp):
                    fr = (i / float(n_sp - 1)) * 2.0 - 1.0
                    ang = fr * math.radians(82)
                    sx = hcx + math.sin(ang) * hw * 0.68
                    sy = hcy - fwd_y * hd * (0.18 + 0.20 * abs(fr))
                    sz = top_z + hh * tier_z
                    lock([
                        Vector((sx, sy, sz - hh * 0.08)),
                        Vector((sx + math.sin(ang) * hw * 0.62, sy - fwd_y * hd * back_m * 0.52, sz + hh * lift_m * 0.62)),
                        Vector((sx + math.sin(ang) * hw * 1.18, sy - fwd_y * hd * back_m, sz + hh * (lift_m - 0.16 * abs(fr)))),
                    ], hw * 0.24, hw * 0.32, hw * 0.18, Vector((math.sin(ang) * 0.7, -fwd_y * 0.6, 0.5)))

        elif hair_style == "warlord_wild_mane":
            # Cascading lion/dragon emperor mane down past shoulders + swept upper horns/spikes
            for i in range(13):
                fr = (i / 12.0) * 2.0 - 1.0
                ang = fr * math.radians(92)
                sx = hcx + math.sin(ang) * hw * 0.76
                sy = hcy - fwd_y * hd * 0.32
                drop = hh * (1.85 + (0.28 if i % 2 == 0 else 0.0))
                lock([
                    Vector((sx, sy, top_z - hh * 0.08)),
                    Vector((sx + math.sin(ang) * hw * 0.85, sy - fwd_y * hd * 1.15, top_z - drop * 0.32)),
                    Vector((sx + math.sin(ang) * hw * 1.32, sy - fwd_y * hd * 1.65, top_z - drop)),
                ], hw * 0.28, hw * 0.38, hw * 0.20, Vector((math.sin(ang) * 0.6, -fwd_y * 0.8, 0.1)))
            for i in range(7):
                fr = (i / 6.0) * 2.0 - 1.0
                sx = hcx + fr * hw * 0.72
                lock([
                    Vector((sx, hcy - fwd_y * hd * 0.10, top_z - hh * 0.06)),
                    Vector((sx * 1.15 - hcx * 0.15, hcy - fwd_y * hd * 0.68, top_z + hh * 0.56)),
                    Vector((hcx + fr * hw * 1.28, hcy - fwd_y * hd * 1.18, top_z + hh * 0.82)),
                ], hw * 0.24, hw * 0.32, hw * 0.17, Vector((fr * 0.6, -fwd_y * 0.6, 0.6)))

        elif hair_style == "high_samurai_ponytail":
            # Swept-back crown + high tied warrior ponytail streaming behind!
            knot_p = Vector((hcx, hcy - fwd_y * hd * 1.02, top_z + hh * 0.24))
            bm_ring = bmesh.new()
            ring_pts = [knot_p + Vector((hw * 0.26 * math.cos(2*math.pi*k/14), hw * 0.12 * math.sin(2*math.pi*k/14), hw * 0.26 * math.sin(2*math.pi*k/14))) for k in range(14)]
            add_tube(bm_ring, ring_pts, [hw * 0.06] * 14, n_sides=8, closed=True)
            ro = create_mesh_in_armature(f"Orig_{prefix}_PonytailRing", bm_ring, arm, gold_mat, smooth=True)
            assign_single_bone_weight(ro, head_bn)
            created.append(ro)
            for i in range(7):
                fr = (i / 6.0) * 2.0 - 1.0
                lock([
                    knot_p,
                    knot_p + Vector((fr * hw * 0.45, -fwd_y * hd * 0.95, hh * 0.36 - abs(fr) * hh * 0.12)),
                    knot_p + Vector((fr * hw * 0.88, -fwd_y * hd * 1.85, -hh * (0.65 + 0.25 * abs(fr)))),
                ], hw * 0.22, hw * 0.34, hw * 0.18, Vector((fr * 0.5, -fwd_y * 0.8, 0.4)))

        elif hair_style in ("heroine_long_flowing", "phantom_aristocrat_long"):
            n_strands = 11
            len_mul = 2.25 if hair_style == "heroine_long_flowing" else 1.85
            for i in range(n_strands):
                fr = (i / float(n_strands - 1)) * 2.0 - 1.0
                sx = hcx + fr * hw * 0.86
                sy = hcy - fwd_y * hd * (0.48 + 0.22 * (1.0 - abs(fr)))
                lock([
                    Vector((sx, sy, top_z - hh * 0.12)),
                    Vector((hcx + fr * hw * 1.08, sy - fwd_y * hd * 0.65, top_z - hh * len_mul * 0.48)),
                    Vector((hcx + fr * hw * 1.24, sy - fwd_y * hd * 0.95, top_z - hh * len_mul)),
                ], hw * 0.24, hw * 0.32, hw * 0.15, Vector((fr * 0.4, -fwd_y * 0.9, 0.05)))

        elif hair_style == "twin_valkyrie_tails":
            for s in (-1, 1):
                base_t = Vector((hcx + s * hw * 0.88, hcy - fwd_y * hd * 0.42, top_z + hh * 0.06))
                for k in (-1, 0, 1):
                    lock([
                        base_t,
                        base_t + Vector((s * hw * (0.65 + 0.15 * k), -fwd_y * hd * 0.55, hh * 0.24)),
                        base_t + Vector((s * hw * (1.15 + 0.24 * k), -fwd_y * hd * 1.10, -hh * (1.45 + 0.15 * abs(k)))),
                    ], hw * 0.20, hw * 0.28, hw * 0.15, Vector((s * 0.8, -fwd_y * 0.5, 0.3)))

        else:  # "marshal_swept_back" or "bishonen_side_sweep"
            lift_h = 0.42 if hair_style == "marshal_swept_back" else 0.32
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                sx = hcx + fr * hw * 0.76
                lock([
                    Vector((sx, hcy + fwd_y * hd * 0.25, top_z - hh * 0.05)),
                    Vector((hcx + fr * hw * 0.90, hcy - fwd_y * hd * 0.45, top_z + hh * lift_h)),
                    Vector((hcx + fr * hw * 0.98, hcy - fwd_y * hd * 1.12, top_z + hh * (lift_h * 0.45))),
                ], hw * 0.22, hw * 0.29, hw * 0.15, Vector((fr * 0.5, -fwd_y * 0.7, 0.5)))

        hair_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeHair", bm_hair, arm, hair_mat, smooth=True)
        assign_single_bone_weight(hair_obj, head_bn)
        created.append(hair_obj)

    # 4. Optional Original-IP Regal Knight Beard (short sculpted chiseled chin beard — zero banana-chin or braid!)
    if beard_style == "regal_knight_beard":
        bm_b = bmesh.new()
        uv_b = bm_b.loops.layers.uv.new("UVMap")
        for i in range(5):
            fr = (i / 4.0) * 2.0 - 1.0
            sp = catmull_rom([
                P(fr * hw * 0.42, hd * 0.74 - abs(fr) * hd * 0.16, h_mn.z + hh * 0.14),
                P(fr * hw * 0.32, hd * 0.86 - abs(fr) * hd * 0.12, h_mn.z - hh * 0.10),
                P(fr * hw * 0.16, hd * 0.82, h_mn.z - hh * (0.34 - 0.10 * abs(fr))),
            ], 3)
            add_lofted_ribbon(bm_b, uv_b, sp, [hw * 0.16] * len(sp), [hw * 0.10] * len(sp), Vector((0, fwd_y, -0.2)), n_sides=6, cap_tip=True)
        bo = create_mesh_in_armature(f"Orig_{prefix}_KnightBeard", bm_b, arm, hair_mat, smooth=True)
        assign_single_bone_weight(bo, head_bn)
        created.append(bo)

    # 5. Purposeful Character-Specific Headgear
    if headgear != "none":
        bm_hg_gold = bmesh.new()
        bm_hg_glow = bmesh.new()
        bm_hg_dark = bmesh.new()
        brow_z = h_mn.z + hh * 0.58
        crown_z = h_mn.z + hh * 0.82

        if headgear == "aero_goggles":
            ring = [P(hw * 1.08 * math.sin(a), hd * 1.06 * math.cos(a), crown_z) for a in (math.radians(d) for d in range(0, 360, 15))]
            add_tube(bm_hg_dark, ring, [hw * 0.08] * len(ring), n_sides=10, closed=True)
            for s in (-1, 1):
                lc = P(s * hw * 0.40, hd * 1.06, crown_z + hh * 0.02)
                rr = [lc + Vector((hw * 0.30 * math.cos(2*math.pi*k/16), 0.0, hw * 0.23 * math.sin(2*math.pi*k/16))) for k in range(16)]
                add_tube(bm_hg_gold, rr, [hw * 0.05] * 16, n_sides=8, closed=True)
                add_ellipsoid(bm_hg_glow, lc + Vector((0, fwd_y * hw * 0.03, 0)), Vector((hw * 0.26, hw * 0.07, hw * 0.19)), u_seg=14, v_seg=10)

        elif headgear == "cyber_visor":
            vp = [P(hw * 1.08 * math.sin(a), hd * 1.06 * math.cos(a), brow_z + hh * 0.03 * math.cos(a)) for a in (math.radians(d) for d in range(-72, 73, 12))]
            add_tube(bm_hg_glow, vp, [hw * 0.13] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.36, ry_scale=1.35)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.12)) for p in vp], [hw * 0.04] * len(vp), n_sides=8, cap_ends=True)

        elif headgear == "blindfold":
            vp = [P(hw * 1.07 * math.sin(a), hd * 1.04 * math.cos(a), brow_z - hh * 0.02) for a in (math.radians(d) for d in range(-105, 106, 12))]
            add_tube(bm_hg_dark, vp, [hw * 0.15] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.30, ry_scale=1.45)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.08, brow_z - hh * 0.02), Vector((hw * 0.14, hw * 0.05, hh * 0.06)), u_seg=10, v_seg=8)

        elif headgear == "oni_half_mask":
            # Lower-jaw tactical dragon/phantom half-mask (great for Morvain, Malakor, Vane!)
            mp = [P(hw * 1.05 * math.sin(a), hd * 1.06 * math.cos(a), h_mn.z + hh * (0.22 + 0.06 * math.cos(a))) for a in (math.radians(d) for d in range(-78, 79, 13))]
            add_tube(bm_hg_dark, mp, [hw * 0.22] * len(mp), n_sides=10, cap_ends=True, rx_scale=0.42, ry_scale=1.25)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.16)) for p in mp], [hw * 0.04] * len(mp), n_sides=8, cap_ends=True)

        elif headgear == "dragon_horns":
            for s in (-1, 1):
                hs = catmull_rom([
                    P(s * hw * 0.68, hd * 0.35, crown_z),
                    P(s * hw * 1.30, -hd * 0.08, crown_z + hh * 0.44),
                    P(s * hw * 1.56, -hd * 0.64, crown_z + hh * 0.96),
                ], 4)
                nh = len(hs)
                add_tube(bm_hg_dark, hs, [hw * 0.21 * (1.0 - 0.88 * (i / (nh - 1))) for i in range(nh)], n_sides=10, cap_ends=True)
                add_tube(bm_hg_gold, hs[: max(2, nh // 3)], [hw * 0.23 * (1.0 - 0.30 * (i / max(1, nh // 3))) for i in range(max(2, nh // 3))], n_sides=10, cap_ends=True)

        elif headgear == "paladin_wings":
            cp = [P(hw * 1.05 * math.sin(a), hd * 1.04 * math.cos(a), crown_z) for a in (math.radians(d) for d in range(-95, 96, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.05] * len(cp), n_sides=8, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.08, crown_z + hh * 0.03), Vector((hw * 0.13, hw * 0.06, hh * 0.09)), u_seg=12, v_seg=8)
            for s in (-1, 1):
                wf = catmull_rom([P(s * hw * 0.98, hd * 0.10, crown_z - hh * 0.08), P(s * hw * 1.42, -hd * 0.45, crown_z + hh * 0.38), P(s * hw * 1.58, -hd * 0.92, crown_z + hh * 0.78)], 3)
                add_tube(bm_hg_gold, wf, [hw * 0.16 * (1.0 - 0.80 * (i / (len(wf) - 1))) for i in range(len(wf))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.4)

        elif headgear == "star_diadem":
            cp = [P(hw * 1.04 * math.sin(a), hd * 1.04 * math.cos(a), crown_z + hh * 0.04 * math.cos(a * 1.5)) for a in (math.radians(d) for d in range(-105, 106, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.048] * len(cp), n_sides=8, cap_ends=True)
            add_tube(bm_hg_gold, [P(0.0, hd * 1.06, crown_z - hh * 0.03), P(0.0, hd * 1.10, crown_z + hh * 0.24)], [hw * 0.09, hw * 0.015], n_sides=6, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.10, crown_z + hh * 0.05), Vector((hw * 0.11, hw * 0.05, hh * 0.08)), u_seg=12, v_seg=8)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_HG_Gold", bm_hg_gold, gold_mat),
            (f"Orig_{prefix}_HG_Glow", bm_hg_glow, glow_mat),
            (f"Orig_{prefix}_HG_Dark", bm_hg_dark, dark_mat),
        ):
            if len(bm_s.faces) > 0:
                o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                assign_single_bone_weight(o, head_bn)
                created.append(o)
            else:
                bm_s.free()

    return created


# =============================================================================
# 5. Contour-Fitted 3D Rigged Torso Cuirass, Pauldrons, Waist Tassets & Greaves
# =============================================================================

def _measure_torso_slices(lm: dict, z_low: float, z_high: float, n_slices: int = 8) -> list[tuple[float, float, float, float]]:
    """Measure `(cx_s, cy_s, rx_s, ry_s)` of existing body vertices across `n_slices` Z bands."""
    H = lm["height"]
    cx = lm["cx"]
    arm_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "coat", "cloak", "cape", "wing", "tail")
    body_pts: list[Vector] = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_") or "outline" in o.name.lower():
            continue
        vgs = [g.name.lower() for g in o.vertex_groups]
        skip_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in arm_kws)}
        mw = o.matrix_world
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups if g.group in skip_gis) > 0.35:
                continue
            wp = mw @ v.co
            if z_low - H * 0.04 <= wp.z <= z_high + H * 0.04 and abs(wp.x - cx) <= H * 0.30 and abs(wp.y - lm["chest_pos"].y) <= H * 0.26:
                body_pts.append(wp)

    slices: list[tuple[float, float, float, float]] = []
    dz = (z_high - z_low) / max(1, n_slices - 1)
    for i in range(n_slices):
        zc = z_low + dz * i
        band = [p for p in body_pts if abs(p.z - zc) <= max(dz * 0.85, H * 0.025)]
        if len(band) >= 8:
            xs = sorted(abs(p.x - cx) for p in band)
            cy_b = 0.5 * (np.percentile([p.y for p in band], 12) + np.percentile([p.y for p in band], 88))
            ys = sorted(abs(p.y - cy_b) for p in band)
            rx = float(xs[int(len(xs) * 0.92)]) + H * 0.012
            ry = float(ys[int(len(ys) * 0.92)]) + H * 0.012
            slices.append((cx, float(cy_b), max(H * 0.065, min(H * 0.28, rx)), max(H * 0.055, min(H * 0.24, ry))))
        else:
            t = i / max(1, n_slices - 1)
            slices.append((cx, lm["chest_pos"].y, H * (0.095 + 0.035 * t), H * (0.075 + 0.022 * t)))
    return slices


def attach_3d_torso_cuirass_and_pauldrons(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str = "#1e293b",
    trim_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    style: str = "astral_plate",  # "astral_plate" | "dragon_warlord" | "sleek_vest" | "valkyrie_bodice"
    add_pauldrons: bool = True,
    add_storm_collar: bool = True,
) -> list[bpy.types.Object]:
    """Build a contour-fitted 3D rigged anime cuirass/jacket + glowing core crest + shoulder pauldrons!

    Completely transforms the torso silhouette and hides any bare canon belly/tattoo/Marine medals.
    """
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    cx = lm["cx"]
    z_low = lm["pelvis_pos"].z + H * 0.015
    z_high = lm["neck_pos"].z - H * 0.018
    if z_high <= z_low + H * 0.06:
        z_low = lm["bbox_min"].z + H * 0.48
        z_high = lm["bbox_min"].z + H * 0.78

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    torso_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("spine", "chest", "belly", "pelvis", "hips", "clavicle", "body"))
    } or None

    armor_mat = make_solid_mat(f"Orig_{prefix}_CuirassMat", armor_hex, roughness=0.56, metallic=0.18 if style != "sleek_vest" else 0.05)
    trim_mat = make_solid_mat(f"Orig_{prefix}_TrimMat", trim_hex, roughness=0.38, metallic=0.52)
    glow_mat = make_solid_mat(f"Orig_{prefix}_CoreGlowMat", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)

    n_sl = 8
    n_ang = 24
    slices = _measure_torso_slices(lm, z_low, z_high, n_sl)

    bm_c = bmesh.new()
    bm_t = bmesh.new()
    bm_g = bmesh.new()

    rings: list[list[bmesh.types.BMVert]] = []
    for i, (scx, scy, rx, ry) in enumerate(slices):
        t = i / float(n_sl - 1)
        zc = z_low + (z_high - z_low) * t
        ring = []
        for k in range(n_ang):
            ang = 2.0 * math.pi * k / n_ang
            # Sculpted pectoral & ab armor facet contour on front!
            front_fac = max(0.0, math.cos(ang))
            pec_bump = H * 0.010 * math.sin(t * math.pi) * (front_fac ** 2) * (0.65 + 0.35 * abs(math.sin(ang * 2.0)))
            px = scx + (rx + pec_bump * 0.4) * math.sin(ang)
            py = scy + fwd_y * ((ry + pec_bump) * math.cos(ang))
            ring.append(bm_c.verts.new(Vector((px, py, zc))))
        rings.append(ring)

    for i in range(n_sl - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_ang):
            kn = (k + 1) % n_ang
            f = bm_c.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            if fwd_y < 0:
                f.normal_flip()
    bmesh.ops.recalc_face_normals(bm_c, faces=list(bm_c.faces))

    # Gold trim borders along bottom hem, top neckline, and V-chevron chest frame!
    for ring_idx in (0, n_sl - 1):
        r_pts = [v.co.copy() for v in rings[ring_idx]]
        add_tube(bm_t, r_pts, [H * 0.006] * len(r_pts), n_sides=8, closed=True)

    mid_sl = slices[int(n_sl * 0.68)]
    core_p = Vector((mid_sl[0], mid_sl[1] + fwd_y * (mid_sl[3] + H * 0.014), z_low + (z_high - z_low) * 0.68))
    # Glowing Astral Reactor Medallion on chest center + V-straps to shoulders!
    add_ellipsoid(bm_t, core_p, Vector((H * 0.030, H * 0.012, H * 0.030)), u_seg=16, v_seg=10)
    add_ellipsoid(bm_g, core_p + Vector((0, fwd_y * H * 0.005, 0)), Vector((H * 0.020, H * 0.010, H * 0.020)), u_seg=14, v_seg=10)
    top_sl = slices[-1]
    bot_sl = slices[1]
    for s in (-1, 1):
        sh_p = Vector((top_sl[0] + s * top_sl[2] * 0.78, top_sl[1] + fwd_y * top_sl[3] * 0.62, z_high - H * 0.005))
        hip_p = Vector((bot_sl[0] + s * bot_sl[2] * 0.42, bot_sl[1] + fwd_y * bot_sl[3] * 0.88, z_low + H * 0.015))
        add_tube(bm_t, [sh_p, core_p, hip_p], [H * 0.007, H * 0.008, H * 0.006], n_sides=8, cap_ends=True)

    # High Sovereign Storm Collar
    if add_storm_collar:
        col_r: list[list[bmesh.types.BMVert]] = []
        top_col_pts: list[Vector] = []
        rx_c = max(H * 0.060, top_sl[2] * 0.56)
        ry_c = max(H * 0.056, top_sl[3] * 0.62)
        for iz in range(4):
            tz = iz / 3.0
            row = []
            for ia in range(19):
                a = math.radians(-126 + 252 * (ia / 18.0))
                # a=0 is BACK (-fwd_y), +/-126 wraps around sides toward front!
                fl = H * 0.020 * (tz ** 1.25)
                x = cx + (rx_c + fl) * math.sin(a)
                y = top_sl[1] - fwd_y * (ry_c + fl) * math.cos(a)
                z = z_high - H * 0.010 + H * 0.068 * (0.72 + 0.34 * max(0.0, math.cos(a))) * tz
                row.append(bm_c.verts.new(Vector((x, y, z))))
                if iz == 3:
                    top_col_pts.append(Vector((x, y, z)))
            col_r.append(row)
        for iz in range(3):
            for ia in range(18):
                bm_c.faces.new((col_r[iz][ia], col_r[iz][ia + 1], col_r[iz + 1][ia + 1], col_r[iz + 1][ia]))
        bmesh.ops.recalc_face_normals(bm_c, faces=list(bm_c.faces))
        add_tube(bm_t, top_col_pts, [H * 0.0055] * len(top_col_pts), n_sides=8, cap_ends=True)

    # Layered 3D Shoulder Pauldrons (anchored upright at shoulder/clavicle corners so T-pose & combat idle both look heroic!)
    created: list[bpy.types.Object] = []
    if add_pauldrons:
        l_clav = find_bone_ci(arm, ["LArm_Clavicle", "shoulder.L", "clavicle.L", "Bip001 L Clavicle", "mixamorig:LeftShoulder"], lm["chest_bone"]) or lm["chest_bone"]
        r_clav = find_bone_ci(arm, ["RArm_Clavicle", "shoulder.R", "clavicle.R", "Bip001 R Clavicle", "mixamorig:RightShoulder"], lm["chest_bone"]) or lm["chest_bone"]
        sh_sign_l = -1.0 if fwd_y > 0 else 1.0
        for s_lbl, sx_dir, cbn in (("L", sh_sign_l, l_clav), ("R", -sh_sign_l, r_clav)):
            bm_p = bmesh.new()
            bm_pt = bmesh.new()
            base_px = top_sl[0] + sx_dir * (top_sl[2] * 0.96)
            base_py = top_sl[1]
            base_pz = z_high - H * 0.008
            for layer_i in range(2):
                rad_x = H * (0.064 - layer_i * 0.008)
                rad_y = max(H * 0.056, top_sl[3] * (0.78 - layer_i * 0.08))
                pz = base_pz + H * (0.014 - layer_i * 0.022)
                px = base_px + sx_dir * H * (layer_i * 0.014)
                grid_p = []
                rim_pts = []
                for iu in range(9):
                    au = math.radians(-85 + 170 * (iu / 8.0))
                    col_v = []
                    for iv in range(5):
                        tv = iv / 4.0
                        x = px + sx_dir * rad_x * tv * (1.18 if style == "dragon_warlord" else 1.0)
                        y = base_py + rad_y * math.sin(au) * (0.82 + 0.25 * tv)
                        z = pz + H * 0.028 * math.cos(au) * (1.0 - 0.45 * tv) - H * 0.020 * (tv ** 1.4)
                        col_v.append(bm_p.verts.new(Vector((x, y, z))))
                        if iv == 4:
                            rim_pts.append(Vector((x, y, z)))
                    grid_p.append(col_v)
                for iu in range(8):
                    for iv in range(4):
                        bm_p.faces.new((grid_p[iu][iv], grid_p[iu + 1][iv], grid_p[iu + 1][iv + 1], grid_p[iu][iv + 1]))
                add_tube(bm_pt, rim_pts, [H * 0.0048] * len(rim_pts), n_sides=8, cap_ends=True)
                if style == "dragon_warlord" and layer_i == 0:
                    sp = [Vector((px + sx_dir * rad_x * 0.45, base_py, pz + H * 0.018)), Vector((px + sx_dir * rad_x * 1.25, base_py - fwd_y * H * 0.018, pz + H * 0.068))]
                    add_tube(bm_pt, sp, [H * 0.015, H * 0.003], n_sides=8, cap_ends=True)
            bmesh.ops.recalc_face_normals(bm_p, faces=list(bm_p.faces))
            po = create_mesh_in_armature(f"Orig_{prefix}_Pauldron_{s_lbl}", bm_p, arm, armor_mat, smooth=True)
            pto = create_mesh_in_armature(f"Orig_{prefix}_PauldronTrim_{s_lbl}", bm_pt, arm, trim_mat, smooth=True)
            for o in (po, pto):
                assign_single_bone_weight(o, cbn)
                created.append(o)

    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_Cuirass", bm_c, armor_mat),
        (f"Orig_{prefix}_CuirassTrim", bm_t, trim_mat),
        (f"Orig_{prefix}_CuirassGlow", bm_g, glow_mat),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=torso_allowed, fallback_bone=lm["chest_bone"])
            created.append(o)
        else:
            bm_s.free()

    return created


def attach_3d_waist_tassets_and_battle_skirt(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    skirt_hex: str = "#991b1b",
    belt_hex: str = "#0f172a",
    trim_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    skirt_len_ratio: float = 0.24,
) -> list[bpy.types.Object]:
    """Attach a 3D Runic Championship Belt + Hip Tassets + Pleated Split Battle-Coat Skirt!

    Hides shimenawa ropes, pirate sashes, speedo briefs, and polka skirts while deforming cleanly with thighs.
    """
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    z_waist = lm["pelvis_pos"].z + H * 0.025
    sl = _measure_torso_slices(lm, z_waist - H * 0.02, z_waist + H * 0.02, 2)[0]
    wcx, wcy, rx, ry = sl[0], sl[1], sl[2] * 1.06, sl[3] * 1.08

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("pelvis", "hips", "thigh", "upleg", "spine", "belly", "waist", "coat", "skirt"))
    } or None

    belt_mat = make_solid_mat(f"Orig_{prefix}_BeltMat", belt_hex, roughness=0.55)
    skirt_mat = make_solid_mat(f"Orig_{prefix}_SkirtMat", skirt_hex, roughness=0.72, double_sided=True)
    trim_mat = make_solid_mat(f"Orig_{prefix}_SkirtTrimMat", trim_hex, roughness=0.38, metallic=0.52)
    glow_mat = make_solid_mat(f"Orig_{prefix}_BeltGlowMat", glow_hex, roughness=0.24, emission_hex=glow_hex, emission_strength=1.45)

    bm_belt = bmesh.new()
    bm_skirt = bmesh.new()
    bm_trim = bmesh.new()
    bm_glow = bmesh.new()

    # Double heavy Vanguard belt rings + glowing center buckle
    for dz, r_t in ((H * 0.014, H * 0.011), (-H * 0.008, H * 0.011)):
        b_pts = [Vector((wcx + rx * math.sin(2*math.pi*k/28), wcy + fwd_y * ry * math.cos(2*math.pi*k/28), z_waist + dz)) for k in range(28)]
        add_tube(bm_belt, b_pts, [r_t] * 28, n_sides=10, closed=True)
    b_mid = [Vector((wcx + (rx + H*0.004) * math.sin(2*math.pi*k/28), wcy + fwd_y * (ry + H*0.004) * math.cos(2*math.pi*k/28), z_waist + H * 0.003)) for k in range(28)]
    add_tube(bm_trim, b_mid, [H * 0.0045] * 28, n_sides=8, closed=True)

    bk_p = Vector((wcx, wcy + fwd_y * (ry + H * 0.015), z_waist + H * 0.003))
    add_bevel_box_bm(bm_trim, bk_p, (H * 0.048, H * 0.016, H * 0.036), bevel=H * 0.004)
    add_ellipsoid(bm_glow, bk_p + Vector((0, fwd_y * H * 0.006, 0)), Vector((H * 0.015, H * 0.008, H * 0.015)), u_seg=12, v_seg=8)

    # Dynamic Split Battle-Coat Skirt wrapping sides & back (`-142..+142 deg` around back, leaving front split open for high kicks!)
    n_u, n_v = 26, 6
    drop_h = H * skirt_len_ratio
    g_sk = []
    hem_pts = []
    for iv in range(n_v):
        tv = iv / float(n_v - 1)
        flare = 1.0 + 0.34 * (tv ** 1.15)
        row = []
        for iu in range(n_u):
            # a=0 is BACK (-fwd_y), +/-142 wraps around hips toward front thighs
            a = math.radians(-142 + 284 * (iu / float(n_u - 1)))
            pleat = 1.0 + 0.045 * tv * math.sin(a * 7.0)
            px = wcx + rx * flare * pleat * math.sin(a)
            py = wcy - fwd_y * ry * flare * pleat * math.cos(a)
            pz = z_waist - H * 0.010 - drop_h * tv
            row.append(bm_skirt.verts.new(Vector((px, py, pz))))
            if iv == n_v - 1:
                hem_pts.append(Vector((px, py, pz)))
        g_sk.append(row)
    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            bm_skirt.faces.new((g_sk[iv][iu], g_sk[iv][iu + 1], g_sk[iv + 1][iu + 1], g_sk[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm_skirt, faces=list(bm_skirt.faces))
    add_tube(bm_trim, hem_pts, [H * 0.0055] * len(hem_pts), n_sides=8, cap_ends=True)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, w_mode in (
        (f"Orig_{prefix}_Belt", bm_belt, belt_mat, "pelvis"),
        (f"Orig_{prefix}_BeltGlow", bm_glow, glow_mat, "pelvis"),
        (f"Orig_{prefix}_BattleSkirt", bm_skirt, skirt_mat, "kdtree"),
        (f"Orig_{prefix}_SkirtTrim", bm_trim, trim_mat, "kdtree"),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            if w_mode == "pelvis":
                assign_single_bone_weight(o, lm["pelvis_bone"])
            else:
                transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
            created.append(o)
        else:
            bm_s.free()

    return created


def attach_3d_armored_bracers_and_greaves(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str = "#111827",
    accent_hex: str = "#dc2626",
    trim_hex: str = "#f59e0b",
    add_bracers: bool = True,
    add_greaves: bool = True,
    bladed_fins: bool = False,
) -> list[bpy.types.Object]:
    """Attach sleek 3D forearm bracers & shin-guard greaves aligned directly to limb bone axes!"""
    H = lm["height"]
    amw = arm.matrix_world
    armor_mat = make_solid_mat(f"Orig_{prefix}_LimbArmor", armor_hex, roughness=0.52, metallic=0.22)
    acc_mat = make_solid_mat(f"Orig_{prefix}_LimbAccent", accent_hex, roughness=0.58)
    trim_mat = make_solid_mat(f"Orig_{prefix}_LimbTrim", trim_hex, roughness=0.38, metallic=0.55)
    created: list[bpy.types.Object] = []

    def _build_limb_cuff(bn: str, end_bn: str | None, r0: float, r1: float, t0: float, t1: float, tag: str, add_fin: bool):
        bone = arm.data.bones.get(bn)
        if bone is None:
            return
        p_head = amw @ bone.head_local
        if end_bn and end_bn in arm.data.bones:
            p_tail = amw @ arm.data.bones[end_bn].head_local
        elif bone.children:
            p_tail = amw @ bone.children[0].head_local
        else:
            p_tail = amw @ bone.tail_local
        seg = p_tail - p_head
        if seg.length < H * 0.03:
            return
        p0 = p_head + seg * t0
        p1 = p_head + seg * t1
        pm = 0.5 * (p0 + p1)
        bm_a = bmesh.new()
        bm_ac = bmesh.new()
        bm_tr = bmesh.new()
        add_tube(bm_a, [p0, pm, p1], [r0, 0.5 * (r0 + r1) * 1.04, r1], n_sides=14, cap_ends=True)
        # Front/outer accent shield plate + gold cuff rings
        out_dir = Vector((1.0 if pm.x >= lm["cx"] else -1.0, lm["fwd_y"] * 0.45, 0.0)).normalized()
        add_tube(bm_ac, [p0 + out_dir * (r0 * 0.36), p1 + out_dir * (r1 * 0.36)], [r0 * 0.74, r1 * 0.72], n_sides=10, cap_ends=True)
        axis = (p1 - p0).normalized()
        u_ax = axis.cross(Vector((0, 1, 0)))
        if u_ax.length < 1e-4:
            u_ax = axis.cross(Vector((1, 0, 0)))
        u_ax.normalize()
        v_ax = axis.cross(u_ax).normalized()
        for cp, cr in ((p0, r0 * 1.04), (p1, r1 * 1.04)):
            ring = [cp + u_ax * (cr * math.cos(2*math.pi*k/16)) + v_ax * (cr * math.sin(2*math.pi*k/16)) for k in range(16)]
            add_tube(bm_tr, ring, [H * 0.0045] * 16, n_sides=8, closed=True)
        if add_fin:
            fin_tip = p0 - axis * (H * 0.055) + out_dir * (r0 * 2.1)
            add_tube(bm_tr, [pm + out_dir * r0, fin_tip], [H * 0.016, H * 0.002], n_sides=6, cap_ends=True)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_{tag}_Base", bm_a, armor_mat),
            (f"Orig_{prefix}_{tag}_Plate", bm_ac, acc_mat),
            (f"Orig_{prefix}_{tag}_Trim", bm_tr, trim_mat),
        ):
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, bn)
            created.append(o)

    if add_bracers:
        for side, bn, hbn in (
            ("L", lm["l_fore_bone"], lm.get("l_hand_bone")),
            ("R", lm["r_fore_bone"], lm.get("r_hand_bone")),
        ):
            if bn:
                _build_limb_cuff(bn, hbn, H * 0.035, H * 0.029, 0.16, 0.88, f"Bracer{side}", bladed_fins)

    if add_greaves:
        for side, bn, fbn in (
            ("L", lm["l_calf_bone"], lm.get("l_foot_bone")),
            ("R", lm["r_calf_bone"], lm.get("r_foot_bone")),
        ):
            if bn:
                _build_limb_cuff(bn, fbn, H * 0.040, H * 0.033, 0.10, 0.92, f"Greave{side}", False)
            if fbn and fbn in arm.data.bones:
                fb = arm.data.bones[fbn]
                fh = amw @ fb.head_local
                ft = amw @ fb.tail_local
                fc = Vector((fh.x, fh.y + lm["fwd_y"] * H * 0.035, max(lm["bbox_min"].z + H * 0.024, fh.z - H * 0.018)))
                bm_ft = bmesh.new()
                bm_fa = bmesh.new()
                add_ellipsoid(bm_ft, fc, Vector((H * 0.036, H * 0.072, H * 0.030)), u_seg=14, v_seg=10)
                add_ellipsoid(bm_fa, fc + Vector((0, lm["fwd_y"] * H * 0.030, -H * 0.004)), Vector((H * 0.033, H * 0.042, H * 0.022)), u_seg=12, v_seg=8)
                fo1 = create_mesh_in_armature(f"Orig_{prefix}_Boot{side}", bm_ft, arm, armor_mat, smooth=True)
                fo2 = create_mesh_in_armature(f"Orig_{prefix}_BootToe{side}", bm_fa, arm, acc_mat, smooth=True)
                assign_single_bone_weight(fo1, fbn)
                assign_single_bone_weight(fo2, fbn)
                created.extend([fo1, fo2])

    return created


def reshape_canon_weapon_into_astral_arm(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    blade_hex: str = "#38bdf8",
    gold_hex: str = "#f59e0b",
    dark_hex: str = "#0f172a",
    kind: str = "star_halberd",  # "star_halberd" | "runic_greatsword" | "astral_staff"
    delete_old_weapon_mesh: bool = False,
) -> list[bpy.types.Object]:
    """Attach or replace weapon bone geometry with an Original-IP Astral Halberd/Warhammer/Blade!"""
    H = lm["height"]
    w_bn = find_bone_ci(arm, ["kanabo_joint", "RHand_Weapon", "LHand_Weapon", "wuqi_bone01", "weapon_01", "r_weapon", "weapon"])
    if not w_bn:
        return []

    # Measure existing weapon vertices weighted to `w_bn`
    w_pts: list[Vector] = []
    for o in list(bpy.data.objects):
        if o.type != "MESH" or o.name.startswith("Orig_"):
            continue
        vgs = [g.name for g in o.vertex_groups]
        if w_bn not in vgs:
            continue
        w_gi = vgs.index(w_bn)
        mw = o.matrix_world
        hit_vs = [mw @ v.co for v in o.data.vertices if any(g.group == w_gi and g.weight > 0.45 for g in v.groups)]
        w_pts.extend(hit_vs)
        if delete_old_weapon_mesh and len(hit_vs) >= len(o.data.vertices) * 0.75:
            bpy.data.objects.remove(o, do_unlink=True)

    amw = arm.matrix_world
    wb = arm.data.bones[w_bn]
    p_base = amw @ wb.head_local
    if len(w_pts) >= 6:
        # Principal axis from p_base to farthest weapon vertex!
        p_far = max(w_pts, key=lambda p: (p - p_base).length)
        axis = (p_far - p_base)
        w_len = max(H * 0.45, axis.length)
        axis = axis.normalized() if axis.length > 1e-6 else Vector((0, 0, 1))
    else:
        seg = (amw @ wb.tail_local) - p_base
        axis = seg.normalized() if seg.length > 1e-6 else Vector((0, 0, 1))
        w_len = H * 0.75

    side = axis.cross(Vector((0, 1, 0)))
    if side.length < 1e-4:
        side = axis.cross(Vector((1, 0, 0)))
    side.normalize()
    ortho = axis.cross(side).normalized()

    gold_mat = make_solid_mat(f"Orig_{prefix}_WpnGold", gold_hex, roughness=0.34, metallic=0.62)
    glow_mat = make_solid_mat(f"Orig_{prefix}_WpnGlow", blade_hex, roughness=0.22, metallic=0.25, emission_hex=blade_hex, emission_strength=1.25)
    dark_mat = make_solid_mat(f"Orig_{prefix}_WpnDark", dark_hex, roughness=0.52, metallic=0.35)

    bm_d = bmesh.new()
    bm_g = bmesh.new()
    bm_b = bmesh.new()

    if delete_old_weapon_mesh:
        add_tube(bm_d, [p_base - axis * (w_len * 0.12), p_base + axis * (w_len * 0.88)], [H * 0.018, H * 0.022], n_sides=12, cap_ends=True)

    head_c = p_base + axis * (w_len * 0.78)
    tip_c = p_base + axis * (w_len * 1.06)

    if kind == "star_halberd":
        # Twin Crescent Runic Dragon Axe-Wings + Central Spear Spire + Glowing Core!
        add_ellipsoid(bm_g, head_c, Vector((H * 0.052, H * 0.052, H * 0.052)), u_seg=14, v_seg=10)
        add_tube(bm_b, [head_c, tip_c], [H * 0.036, H * 0.003], n_sides=6, cap_ends=True)
        for s in (-1, 1):
            cres = catmull_rom([
                head_c - axis * (w_len * 0.16) + side * (s * H * 0.16),
                head_c + side * (s * H * 0.24),
                head_c + axis * (w_len * 0.18) + side * (s * H * 0.15),
            ], 4)
            add_tube(bm_b, cres, [H * (0.010 + 0.032 * math.sin(math.pi * i / max(1, len(cres) - 1))) for i in range(len(cres))], n_sides=8, cap_ends=True, rx_scale=0.30, ry_scale=1.6)
            add_tube(bm_g, [head_c, head_c + side * (s * H * 0.18)], [H * 0.022, H * 0.012], n_sides=8, cap_ends=True)
    elif kind == "astral_staff":
        ring = [head_c + side * (H * 0.11 * math.cos(2*math.pi*k/20)) + axis * (H * 0.11 * math.sin(2*math.pi*k/20)) for k in range(20)]
        add_tube(bm_g, ring, [H * 0.010] * 20, n_sides=8, closed=True)
        add_ellipsoid(bm_b, head_c, Vector((H * 0.045, H * 0.045, H * 0.045)), u_seg=16, v_seg=12)
    else:  # "runic_greatsword" guard & energy edge sleeve
        guard_pts = [p_base + axis * (w_len * 0.18) - side * (H * 0.09), p_base + axis * (w_len * 0.22), p_base + axis * (w_len * 0.18) + side * (H * 0.09)]
        add_tube(bm_g, guard_pts, [H * 0.008, H * 0.024, H * 0.008], n_sides=8, cap_ends=True)
        add_ellipsoid(bm_b, p_base + axis * (w_len * 0.21), Vector((H * 0.020, H * 0.020, H * 0.020)), u_seg=12, v_seg=8)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_WpnShaft", bm_d, dark_mat),
        (f"Orig_{prefix}_WpnGold", bm_g, gold_mat),
        (f"Orig_{prefix}_WpnBlade", bm_b, glow_mat),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, w_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


# =============================================================================
# 6. Fast 3D Full-Body Front QA Preview Renderer (Strictly for 3D Model QA!)
# =============================================================================

def render_3d_qa_preview(glb_path: str, out_png: str, samples: int = 12) -> None:
    """Render a full-body 3/4 front 3D QA preview PNG of `glb_path` so we visually verify 0% One Piece likeness!"""
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)
    setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    fwd_y = -1.0
    if arm is not None:
        # Use clean REST pose for deterministic full-body QA framing (zero root-motion jump off-camera!)
        arm.data.pose_position = "REST"
        lm_qa = discover_v6_landmarks(arm)
        fwd_y = lm_qa["fwd_y"]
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
    H = max(1e-4, mx.z - mn.z)
    W = max(1e-4, mx.x - mn.x)
    D = max(1e-4, mx.y - mn.y)
    span = max(H, W * 0.85, D * 0.75)
    tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.53))
    dist = span * 1.46
    loc = Vector((tgt.x - fwd_y * dist * 0.22, tgt.y + fwd_y * dist * 0.98, tgt.z + H * 0.06))

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 2
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = False
    sc.render.resolution_x = 420
    sc.render.resolution_y = 520
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("QAWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.07, 0.09, 0.14, 1.0)
    bg.inputs[1].default_value = 0.8
    sc.world = world

    scale_e = max(1e-4, (dist / 2.2) ** 2)
    for nm, off, en, col in (
        ("Key", Vector((-dist * 0.7, -dist * 1.1, H * 0.5)), 210.0 * scale_e, (1.0, 0.96, 0.92)),
        ("Fill", Vector((dist * 0.9, -dist * 0.8, H * 0.15)), 110.0 * scale_e, (0.82, 0.90, 1.0)),
        ("Rim", Vector((dist * 0.5, dist * 0.9, H * 0.45)), 180.0 * scale_e, (0.95, 0.75, 0.55)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.size = max(1e-3, dist * 0.85)
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = tgt + off
        lo.rotation_euler = (tgt - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("QACam")
    cam_d.lens = 50.0
    cam_d.clip_start = max(1e-5, dist * 0.02)
    cam_d.clip_end = max(100.0, dist * 50.0)
    cam = bpy.data.objects.new("QACam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    sc.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
