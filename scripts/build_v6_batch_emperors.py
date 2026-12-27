#!/usr/bin/env python3
"""Studio v6 Batch F — Apex Sovereigns, Dragons & Emperors 3D Anime Sculptor (21 Rigged GLBs).

Completely redesigns 21 rigged 3D `.glb` models into 100% copyright-free Original-IP 3D anime
characters using `orig_studio_v6_kit` (`v6`):

  Heroes & Forms (`public/models/heroes_orig/` — 15 GLBs):
    1. `kaido_hybrid.glb`      -> Drakonis (Azure-Dragon Hybrid Warlord)
    2. `kaido_dragon.glb`      -> Drakonis (Colossal Eastern Sky-Dragon)
    3. `kaido_flamedragon.glb` -> Drakonis (Solar Magma Sky-Dragon)
    4. `bigmom_soul.glb`       -> Astralia (Regal Eclipse Sorceress-Empress)
    5. `bigmom_awakened.glb`   -> Astralia (Awakened Eclipse Goddess)
    6. `loki_base.glb`         -> Valen (Jotun Black-Thunder Prince)
    7. `loki_ragnir.glb`       -> Valen (Thunder Warhammer Unchained)
    8. `loki_hybrid.glb`       -> Valen (Abyssal Wyvern-God Hybrid)
    9. `loki_dragon.glb`       -> Valen (Colossal Abyssal Wyvern Dragon)
   10. `shanks_crimson.glb`    -> Valerius (Scarlet-Blade Emperor)
   11. `whitebeard_quake.glb`  -> Atlas (Sky-Quake Titan-King)
   12. `blackbeard_yonko.glb`  -> Malphas (Void-Eclipse Tyrant)
   13. `rayleigh_dark.glb`     -> Silvanus (Silver-Eclipse Grandmaster)
   14. `rayleigh_haki.glb`     -> Silvanus (Awakened Triple Sovereign Aura)
   15. `roger_king.glb`        -> Aurelion (Supreme Sea Sovereign — `+Y` facing, preserves `wuqi_bone01_076` 100%)

  Outfits (`public/models/outfits_orig/` — 6 GLBs):
   16. `loki_elbaf_prince.glb`          -> Valen Royal Frost-Prince
   17. `loki_golden_jotun.glb`          -> Valen Golden Sun-Jotun
   18. `shanks_elbaf_cape.glb`          -> Valerius Jotun Harbor Sovereign
   19. `blackbeard_hachinosu_king.glb`  -> Malphas Dreadhaven Overlord
   20. `blackbeard_marineford_coat.glb` -> Malphas Starfall Eclipse Coat
   21. `blackbeard_pre_ts.glb`          -> Malphas Dual-Core Wanderer

Strict Safety Guarantees:
  - NEVER touches `kaido_base.glb`, `luffy_post_ts.glb`, `dist/`, `public/models/heroes/`,
    `public/models/outfits/`, `public/assets/portraits/`, or `public/assets/portraits_orig/`.
  - Saves 3D QA renders to `/tmp/v6_qa_batch_f/` and composes
    `/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_emperors.png`.
"""

from __future__ import annotations

import math
import os
import sys
import tempfile
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v6_kit as v6  # noqa: E402

QA_DIR = "/tmp/v6_qa_batch_f"
WORK_DIR = "/tmp/v6_qa_batch_f/work"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_emperors.png"

BATCH_F_FORBIDDEN_EXACT = {
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/heroes_orig/kaido_base.glb")),
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/heroes_orig/luffy_post_ts.glb")),
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/specs/model_manifest.json")),
}
BATCH_F_FORBIDDEN_PREFIXES = tuple(
    os.path.abspath(os.path.join(v6.ROOT_DIR, p)) + os.sep
    for p in (
        "dist",
        "public/models/heroes",
        "public/models/outfits",
        "public/assets/portraits",
        "public/assets/portraits_orig",
    )
)


def assert_batch_f_safe_out(path: str) -> str:
    ap = v6.assert_safe_out(path)
    if ap in BATCH_F_FORBIDDEN_EXACT or any(ap.startswith(pref) for pref in BATCH_F_FORBIDDEN_PREFIXES):
        raise RuntimeError(f"BATCH F SAFETY BLOCK: Refusing to touch protected path {ap}")
    if ap.lower().endswith(".jpg") or ap.lower().endswith(".jpeg"):
        raise RuntimeError(f"BATCH F SAFETY BLOCK: Refusing to write any .jpg file ({ap})")
    return ap


# =============================================================================
# Surgical Rig, Proportion & UV-Mask Helpers
# =============================================================================

def collect_protected_non_albedo_images() -> set[str]:
    """Identify tangent-space Normal Maps, Roughness/Metallic Maps & Special Emissive Ramps."""
    skip: set[str] = set()
    for img in bpy.data.images:
        nl = img.name.lower()
        if any(tag in nl for tag in ("normal", "rough", "metal", "orm", "eyeflame_emissive", "tripo_tex_1")):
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


def enrich_loki_limb_landmarks(arm: bpy.types.Object, lm: dict) -> None:
    """Map Tripo Loki `UpperLeg_L/LowerLeg_L/Foot_L` bone names into `lm` so v6 greaves & boots attach cleanly."""
    if not lm.get("l_thigh_bone"):
        lm["l_thigh_bone"] = v6.find_bone_ci(arm, ["UpperLeg_L", "Thigh_L"])
    if not lm.get("r_thigh_bone"):
        lm["r_thigh_bone"] = v6.find_bone_ci(arm, ["UpperLeg_R", "Thigh_R"])
    if not lm.get("l_calf_bone"):
        lm["l_calf_bone"] = v6.find_bone_ci(arm, ["LowerLeg_L", "Calf_L", "Shin_L"])
    if not lm.get("r_calf_bone"):
        lm["r_calf_bone"] = v6.find_bone_ci(arm, ["LowerLeg_R", "Calf_R", "Shin_R"])
    if not lm.get("l_foot_bone"):
        lm["l_foot_bone"] = v6.find_bone_ci(arm, ["Foot_L", "Ankle_L"])
    if not lm.get("r_foot_bone"):
        lm["r_foot_bone"] = v6.find_bone_ci(arm, ["Foot_R", "Ankle_R"])
    if not lm.get("l_fore_bone"):
        lm["l_fore_bone"] = v6.find_bone_ci(arm, ["ForeArm_L", "LowerArm_L"])
    if not lm.get("r_fore_bone"):
        lm["r_fore_bone"] = v6.find_bone_ci(arm, ["ForeArm_R", "LowerArm_R"])
    if not lm.get("l_hand_bone"):
        lm["l_hand_bone"] = v6.find_bone_ci(arm, ["Hand_L"])
    if not lm.get("r_hand_bone"):
        lm["r_hand_bone"] = v6.find_bone_ci(arm, ["Hand_R"])


def strip_loki_tripo_helmet_horns_and_strays(arm: bpy.types.Object, lm: dict) -> None:
    """Remove wide Viking bull-horn tips above neck & stray detached chain debris on `Loki_TripoUpperBody`
    while preserving 100% of `Ragnir_Grip` warhammer and fur cloak!
    """
    obj = bpy.data.objects.get("Loki_TripoUpperBody")
    if obj is None or obj.type != "MESH":
        return
    vgs = [g.name for g in obj.vertex_groups]
    ragnir_gis = {i for i, nm in enumerate(vgs) if "ragnir" in nm.lower() or "weapon" in nm.lower()}
    cloak_gis = {i for i, nm in enumerate(vgs) if "cape" in nm.lower()}
    cut_z = max(lm["neck_pos"].z + lm["height"] * 0.035, lm["head_pos"].z - lm["height"] * 0.015)

    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    dlay = bm.verts.layers.deform.active

    del_vs = []
    for v in bm.verts:
        wp = mw @ v.co
        rw = 0.0
        cw = 0.0
        if dlay is not None:
            dv = v[dlay]
            for gi, w in dv.items():
                if gi in ragnir_gis:
                    rw += w
                if gi in cloak_gis:
                    cw += w
        # 1. Remove Viking helmet / outer bull-horn vertices above cut_z (preserving Ragnir hammerhead!)
        if wp.z >= cut_z and rw < 0.20 and cw < 0.35:
            del_vs.append(v)
            continue
        # 2. Remove tiny stray detached chain fragment floating outside right elbow (x > 0.54, 1.38 < z < 1.68, y < 0.08)
        if wp.x > 0.54 and 1.38 < wp.z < 1.68 and wp.y < 0.08 and rw < 0.15 and cw < 0.15:
            del_vs.append(v)

    if del_vs and len(del_vs) < len(bm.verts):
        bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose and len(loose) < len(bm.verts):
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    bpy.context.view_layer.update()


def sculpt_astralia_valkyrie_silhouette(arm: bpy.types.Object, lm: dict) -> None:
    """Transform Big Mom's wide caricature body (`Object_7`) and shoulder cloak (`Object_8`)
    into a tall, slender hourglass Valkyrie-Empress silhouette!
    (Runs right after `v6.taper_bloated_torso_mesh(arm, lm, waist_taper=0.52, chest_taper=0.74)`.)
    """
    H = lm["height"]
    cx = lm["cx"]
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)
    pelvis_z = lm["pelvis_pos"].z
    chest_z = lm["chest_pos"].z
    neck_z = lm["neck_pos"].z
    z_bot = lm["bbox_min"].z + H * 0.06

    o7 = bpy.data.objects.get("Object_7")
    if o7 and o7.type == "MESH":
        vgs = [g.name.lower() for g in o7.vertex_groups]
        arm_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("arm", "fore", "clavicle"))}
        hand_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("hand", "palm", "finger"))}
        leg_foot_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("thigh", "leg", "calf", "foot", "heel", "toe"))}
        arm_z = (
            0.5 * ((arm.matrix_world @ arm.data.bones[lm["l_arm_bone"]].head_local).z + (arm.matrix_world @ arm.data.bones[lm["r_arm_bone"]].head_local).z)
            if (lm.get("l_arm_bone") and lm.get("r_arm_bone"))
            else chest_z + H * 0.11
        )
        arm_y = lm["chest_pos"].y
        mw = o7.matrix_world
        inv = mw.inverted()
        for v in o7.data.vertices:
            aw = sum(g.weight for g in v.groups if g.group in arm_gis)
            hw_h = sum(g.weight for g in v.groups if g.group in hand_gis)
            lfw = sum(g.weight for g in v.groups if g.group in leg_foot_gis)
            if hw_h > 0.35:
                continue
            wp = mw @ v.co
            if aw > 0.30:
                # Slim Big Mom's giant puffy balloon sleeves around the arm axis so sleek arms & pauldrons show cleanly!
                wp.z = arm_z + (wp.z - arm_z) * 0.34
                wp.y = arm_y + (wp.y - arm_y) * 0.36
                v.co = inv @ wp
                continue
            if lfw > 0.35:
                wp.x = cx + (wp.x - cx) * 0.62
                wp.y = cy + (wp.y - cy) * 0.62
                v.co = inv @ wp
                continue
            if wp.z <= neck_z + H * 0.02:
                if wp.z < pelvis_z - H * 0.05:
                    # Tuck inner dress cleanly inside the 3D Royal Amethyst-Gold Battle-Gown Skirt!
                    mul_x = 0.26
                    mul_y = 0.25
                elif wp.z <= chest_z:
                    t = v6.clamp01((wp.z - (pelvis_z - H * 0.05)) / max(1e-5, chest_z - (pelvis_z - H * 0.05)))
                    mul_x = 0.44 + 0.05 * t
                    mul_y = 0.42 + 0.05 * t
                else:
                    t = v6.clamp01((wp.z - chest_z) / max(1e-5, neck_z - chest_z))
                    mul_x = 0.49 + 0.08 * t
                    mul_y = 0.47 + 0.08 * t
                wp.x = cx + (wp.x - cx) * mul_x
                wp.y = cy + (wp.y - cy) * mul_y
                v.co = inv @ wp
        o7.data.update()

    # Slim `Object_8` (`cloak_pl_bigmom_orig01_0`) into a sleek royal back-cape behind shoulders & pauldrons!
    o8 = bpy.data.objects.get("Object_8")
    if o8 and o8.type == "MESH":
        mw = o8.matrix_world
        inv = mw.inverted()
        back_sign = -lm["fwd_y"]
        for v in o8.data.vertices:
            wp = mw @ v.co
            wp.x = cx + (wp.x - cx) * 0.36
            if wp.z > chest_z:
                wp.z = chest_z + (wp.z - chest_z) * 0.55
            rel_front = (wp.y - cy) * lm["fwd_y"]
            if rel_front > -H * 0.015:
                wp.y = cy - lm["fwd_y"] * H * 0.015
            else:
                wp.y = cy + (wp.y - cy) * 0.58 + back_sign * H * 0.020
            v.co = inv @ wp
        o8.data.update()

    bpy.context.view_layer.update()


def build_anatomical_torso_proxy(
    arm: bpy.types.Object,
    lm: dict,
    rx_waist_ratio: float,
    rx_chest_ratio: float,
    ry_waist_ratio: float,
    ry_chest_ratio: float,
    y_shift_ratio: float = 0.0,
) -> bpy.types.Object:
    """Create a temporary rigged anatomical ribcage-to-thigh guide mesh so `v6.attach_3d_torso_cuirass_and_pauldrons`
    and `v6.attach_3d_waist_tassets_and_battle_skirt` contour-fit a sleek heroic V-taper instead of wrapping over
    outer capes, wide lunging limbs, or held warhammers!
    """
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    z0 = lm["pelvis_pos"].z - H * 0.22
    z_pel = lm["pelvis_pos"].z
    z_ch = lm["chest_pos"].z
    z1 = lm["neck_pos"].z

    bm = bmesh.new()
    n_rings = 14
    n_seg = 24
    rings = []
    for ir in range(n_rings):
        tr = ir / float(n_rings - 1)
        z = z0 + (z1 - z0) * tr
        # Spine centerline interpolated smoothly from pelvis to neck (handles leaning hybrid rigs cleanly!)
        if z <= z_pel:
            sp_x = lm["pelvis_pos"].x
            sp_y = lm["pelvis_pos"].y
            rx = H * rx_waist_ratio * 0.96
            ry = H * ry_waist_ratio * 0.96
        elif z <= z_ch:
            u = v6.clamp01((z - z_pel) / max(1e-5, z_ch - z_pel))
            sp_x = lm["pelvis_pos"].x + (lm["chest_pos"].x - lm["pelvis_pos"].x) * u
            sp_y = lm["pelvis_pos"].y + (lm["chest_pos"].y - lm["pelvis_pos"].y) * u
            rx = H * (rx_waist_ratio + (rx_chest_ratio - rx_waist_ratio) * (u ** 0.9))
            ry = H * (ry_waist_ratio + (ry_chest_ratio - ry_waist_ratio) * (u ** 0.9))
        else:
            u = v6.clamp01((z - z_ch) / max(1e-5, z1 - z_ch))
            sp_x = lm["chest_pos"].x * (1.0 - 0.35 * u) + lm["neck_pos"].x * (0.35 * u)
            sp_y = lm["chest_pos"].y * (1.0 - 0.35 * u) + lm["neck_pos"].y * (0.35 * u)
            rx = H * (rx_chest_ratio * (1.0 - 0.14 * u))
            ry = H * (ry_chest_ratio * (1.0 - 0.14 * u))

        sp_y += (-fwd_y) * (H * y_shift_ratio)
        ring = []
        for k in range(n_seg):
            a = 2.0 * math.pi * k / n_seg
            ring.append(bm.verts.new(Vector((sp_x + rx * math.sin(a), sp_y + ry * math.cos(a), z))))
        rings.append(ring)

    for ir in range(n_rings - 1):
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm.faces.new((rings[ir][k], rings[ir][kn], rings[ir + 1][kn], rings[ir + 1][k]))

    tmp_mat = v6.make_solid_mat("Orig_TmpProxyMat", "#111827")
    proxy = v6.create_mesh_in_armature("BodyTorsoGuideProxy", bm, arm, tmp_mat, smooth=True)

    pel_bn = lm["pelvis_bone"]
    bel_bn = lm["belly_bone"]
    ch_bn = lm["chest_bone"]
    lt_bn = lm.get("l_thigh_bone") or pel_bn
    rt_bn = lm.get("r_thigh_bone") or pel_bn

    def _wfn(wp: Vector, _vi: int) -> dict[str, float]:
        if wp.z < z_pel - H * 0.02:
            t_leg = v6.clamp01(((z_pel - H * 0.02) - wp.z) / max(1e-5, H * 0.18))
            is_left = (wp.x < lm["cx"]) if fwd_y > 0 else (wp.x >= lm["cx"])
            leg_b = lt_bn if is_left else rt_bn
            return {pel_bn: 1.0 - 0.72 * t_leg, leg_b: 0.72 * t_leg}
        if wp.z < 0.5 * (z_pel + z_ch):
            t = v6.clamp01((wp.z - z_pel) / max(1e-5, 0.5 * (z_ch - z_pel)))
            return {pel_bn: 1.0 - t, bel_bn: t}
        t = v6.clamp01((wp.z - 0.5 * (z_pel + z_ch)) / max(1e-5, 0.5 * (z_ch - z_pel)))
        return {bel_bn: 1.0 - t, ch_bn: t}

    v6.assign_analytic_weights(proxy, _wfn)
    return proxy


def extend_boots_over_sandal_toes(arm: bpy.types.Object, lm: dict, slug: str, armor_hex: str, accent_hex: str) -> None:
    """Extend armored sabaton toe-caps all the way over `LFoot_Toe`/`RFoot_Toe` so canon sandals are 100% covered!"""
    H = lm["height"]
    amw = arm.matrix_world
    fwd_y = lm["fwd_y"]
    armor_mat = bpy.data.materials.get(f"Orig_{slug}_LimbArmor") or v6.make_solid_mat(f"Orig_{slug}_SabatonArmor", armor_hex, roughness=0.52, metallic=0.22)
    acc_mat = bpy.data.materials.get(f"Orig_{slug}_LimbAccent") or v6.make_solid_mat(f"Orig_{slug}_SabatonAcc", accent_hex, roughness=0.58)

    for side, toe_pats, fbn in (
        ("L", ["LFoot_Toe", "Bip001 L Toe0", "Toe_L"], lm.get("l_foot_bone")),
        ("R", ["RFoot_Toe", "Bip001 R Toe0", "Toe_R"], lm.get("r_foot_bone")),
    ):
        tbn = v6.find_bone_ci(arm, toe_pats, fbn) or fbn
        if not tbn or tbn not in arm.data.bones:
            continue
        tb = arm.data.bones[tbn]
        th = amw @ tb.head_local
        fc = Vector((th.x, th.y + fwd_y * H * 0.022, max(lm["bbox_min"].z + H * 0.022, th.z + H * 0.004)))
        bm_s = bmesh.new()
        v6.add_ellipsoid(bm_s, fc, Vector((H * 0.044, H * 0.070, H * 0.030)), u_seg=14, v_seg=10)
        so = v6.create_mesh_in_armature(f"Orig_{slug}_SabatonFront{side}", bm_s, arm, armor_mat, smooth=True)
        v6.assign_single_bone_weight(so, tbn)

        bm_c = bmesh.new()
        v6.add_ellipsoid(bm_c, fc + Vector((0, fwd_y * H * 0.018, H * 0.008)), Vector((H * 0.036, H * 0.048, H * 0.022)), u_seg=12, v_seg=8)
        co = v6.create_mesh_in_armature(f"Orig_{slug}_SabatonCrest{side}", bm_c, arm, acc_mat, smooth=True)
        v6.assign_single_bone_weight(co, tbn)


def poly_uv_mask_for_vgs(
    objs: list[bpy.types.Object],
    vg_substrs: tuple[str, ...],
    w: int,
    h: int,
    grow: int = 3,
    thresh: float = 0.35,
) -> np.ndarray | None:
    """Rasterize a UV mask (`(h, w)` in PIL top-down coords) of triangles weighted to any `vg_substrs`."""
    out = np.zeros((h, w), dtype=bool)
    subs_low = tuple(s.lower() for s in vg_substrs)
    for obj in objs:
        if obj is None or obj.type != "MESH" or obj.data.uv_layers.active is None:
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        target_gis = {i for i, nm in enumerate(vgs) if any(sub in nm for sub in subs_low)}
        if not target_gis:
            continue
        me = obj.data
        me.calc_loop_triangles()
        uv_data = me.uv_layers.active.data
        verts = me.vertices
        for tri in me.loop_triangles:
            if not any(sum(g.weight for g in verts[vi].groups if g.group in target_gis) >= thresh for vi in tri.vertices):
                continue
            pts = np.array([(uv_data[li].uv.x % 1.0 * w, (1.0 - (uv_data[li].uv.y % 1.0)) * h) for li in tri.loops])
            x0, y0 = np.maximum(np.floor(pts.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(pts.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 >= x0 and y1 >= y0:
                out[y0 : y1 + 1, x0 : x1 + 1] = True
    return out if out.any() else None


def wipe_mesh_zone_uv_patterns(
    work_dir: str,
    prefix: str,
    zone_rules: list[tuple[list[str], tuple[str, ...], str]],
) -> None:
    """Surgically wipe floral pants, spotted shorts, bare sandals, or coat back symbols in UV space
    into crisp AO-shaded cel-solid materials using exact mesh vertex-group UV masks!
    Each `zone_rule` is `(obj_names_or_empty_for_all, vg_substrings, fill_hex)`.
    """
    os.makedirs(work_dir, exist_ok=True)
    skip_imgs = collect_protected_non_albedo_images()
    W = 1024

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.name in skip_imgs:
            continue
        # Find meshes actually using this image
        using_objs = []
        for o in bpy.data.objects:
            if o.type != "MESH" or o.name.startswith("Orig_"):
                continue
            for m in o.data.materials:
                if m and m.use_nodes and any(nd.type == "TEX_IMAGE" and nd.image == img for nd in m.node_tree.nodes):
                    using_objs.append(o)
                    break
        if not using_objs:
            continue

        masks_and_cols: list[tuple[str, str]] = []
        for r_i, (onames, vg_subs, fhex) in enumerate(zone_rules):
            cand_objs = [o for o in using_objs if not onames or o.name in onames]
            m_arr = poly_uv_mask_for_vgs(cand_objs, vg_subs, W, W, grow=3)
            if m_arr is not None:
                mp = os.path.join(work_dir, f"{prefix}_zmask_{idx}_{r_i}.npy")
                np.save(mp, m_arr)
                masks_and_cols.append((mp, fhex))
        if not masks_and_cols:
            continue

        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue

        v6.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize(({W}, {W}), Image.LANCZOS)
ao = np.clip(np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(16)), dtype=np.float32) / 255.0, 0.30, 1.0)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3].copy()
alpha = arr[..., 3:4]
sh = (0.74 + 0.38 * ao)[..., None]

for mp, fhex in {masks_and_cols!r}:
    m = np.load(mp)
    mf = (np.asarray(Image.fromarray((m.astype(np.uint8) * 255), "L").filter(ImageFilter.GaussianBlur(2.0)), dtype=np.float32) / 255.0)[..., None]
    h = fhex.lstrip("#")
    col = np.array([int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0], dtype=np.float32)[None, None, :]
    solid = np.clip(col * sh, 0.0, 1.0)
    rgb = rgb * (1.0 - mf) + solid * mf

res = np.concatenate([np.clip(rgb, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({tmp_dst!r})
""")
        new_img = v6.load_packed_image(tmp_dst, f"orig_{prefix}_zoned_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = new_img
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)


def restyle_textures_normal_safe(
    work_dir: str,
    prefix: str,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    preserve_skin: bool = True,
    pink_hair_to_hex: str | None = None,
    darken_white_cloth_hex: str | None = None,
    wyvern_obsidian_cyan: bool = False,
    hammer_glow_hex: str | None = None,
) -> int:
    """Normal-Map & Emissive-Map safe 2048->1024 cel-shaded Original-IP texture restyler."""
    os.makedirs(work_dir, exist_ok=True)
    skip_imgs = collect_protected_non_albedo_images()
    hammer_npy = None
    if hammer_glow_hex:
        upper_obj = bpy.data.objects.get("Loki_TripoUpperBody")
        hm = poly_uv_mask_for_vgs([upper_obj] if upper_obj else [], ("Ragnir_Grip",), 2048, 2048, grow=4, thresh=0.45)
        if hm is not None:
            hammer_npy = os.path.join(work_dir, f"{prefix}_ragnir_mask.npy")
            np.save(hammer_npy, hm)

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

        use_hm = hammer_npy if (hammer_npy and "tripo_tex_0" in img.name.lower() and os.path.exists(hammer_npy)) else None

        v6.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({src_p!r}).convert("RGBA").resize((2048, 2048), Image.LANCZOS)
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

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0], dtype=np.float32)

p_col = hex_v({primary_hex!r})
s_col = hex_v({secondary_hex!r})
a_col = hex_v({accent_hex!r})
out_rgb = rgb.copy()

def tint_region(base_rgb, mask, target_rgb, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    reg_lum = lum[mask]
    ref = max(float(np.percentile(reg_lum, 58)), 0.16)
    sh = np.clip(reg_lum / ref, 0.36, 1.34)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    base_rgb[mask] = np.clip(target_rgb[None, :] * sh[:, None], 0.0, 1.0)

if {wyvern_obsidian_cyan!r}:
    is_ink = lum < 0.05
    blur_lum = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0
    high_pass = lum - blur_lum
    is_rune_vein = (~is_ink) & ((high_pass > 0.11) | ((lum > 0.66) & (sat > 0.14)) | ((sat > 0.36) & (lum > 0.32)))
    is_scale = (~is_ink) & (~is_rune_vein)
    tint_region(out_rgb, is_scale, s_col, contrast=0.86)
    tint_region(out_rgb, is_rune_vein, a_col, contrast=0.75, lift=0.18)
else:
    is_skin_core = (
        ((hue <= 46.0) | (hue >= 346.0))
        & (sat >= 0.10) & (sat <= 0.58)
        & (lum >= 0.38)
        & (rgb[..., 0] > rgb[..., 2] * 1.10)
        & (rgb[..., 0] >= rgb[..., 1] * 1.01)
    )
    skin_pil = Image.fromarray((is_skin_core.astype(np.uint8) * 255), "L").filter(ImageFilter.MaxFilter(7))
    is_skin = (
        (np.asarray(skin_pil) > 0)
        & ((hue <= 52.0) | (hue >= 335.0))
        & (sat <= 0.64)
        & (lum >= 0.20)
        & (rgb[..., 0] >= rgb[..., 2] * 1.02)
    ) | is_skin_core
    skin_w = (np.asarray(Image.fromarray((is_skin.astype(np.uint8) * 255), "L").filter(ImageFilter.GaussianBlur(3.0)), dtype=np.float32) / 255.0)[..., None]

    is_ink = lum < 0.085
    is_eye_white = (lum > 0.88) & (sat < 0.08)
    editable = (~is_ink) & (~is_eye_white)

    m_pink = np.zeros_like(editable)
    if {pink_hair_to_hex!r} is not None:
        ph_col = hex_v({pink_hair_to_hex!r})
        m_pink = editable & (sat >= 0.18) & ((hue >= 292.0) | (hue <= 12.0)) & (lum >= 0.22)
        tint_region(out_rgb, m_pink, ph_col, contrast=0.72, lift=0.05)

    rem = editable & (~m_pink)
    m_accent = rem & (sat > 0.35) & (hue >= 38.0) & (hue <= 72.0) & (lum > 0.38)
    m_sat = rem & (~m_accent) & (sat >= 0.22)
    m_neut = rem & (~m_accent) & (sat < 0.22)

    if np.any(m_sat):
        med_h = float(np.median(hue[m_sat]))
        dist_h = np.minimum(np.abs(hue - med_h), 360.0 - np.abs(hue - med_h))
        tint_region(out_rgb, m_sat & (dist_h <= 55.0), p_col, contrast=0.82)
        tint_region(out_rgb, m_sat & (dist_h > 55.0), s_col, contrast=0.82)

    if np.any(m_neut):
        m_light_n = m_neut & (lum >= 0.56)
        m_dark_n = m_neut & (lum < 0.56)
        if {darken_white_cloth_hex!r} is not None:
            light_target = hex_v({darken_white_cloth_hex!r})
        else:
            light_target = np.clip(0.68 * np.ones(3, dtype=np.float32) + 0.32 * p_col, 0.0, 1.0)
        dark_target = np.clip(0.75 * s_col + 0.05 * np.ones(3, dtype=np.float32), 0.0, 1.0)
        tint_region(out_rgb, m_light_n, light_target, contrast=0.74)
        tint_region(out_rgb, m_dark_n, dark_target, contrast=0.78)

    if np.any(m_accent):
        tint_region(out_rgb, m_accent, a_col, contrast=0.84)

    if {use_hm!r} is not None:
        hm = np.load({use_hm!r})
        if hm.shape == out_rgb.shape[:2]:
            h_col = hex_v({(hammer_glow_hex or "#38bdf8")!r})
            tint_region(out_rgb, hm & (lum >= 0.44) & (~is_skin), h_col, contrast=0.85, lift=0.10)
            tint_region(out_rgb, hm & (lum < 0.44) & (~is_ink) & (~is_skin), np.clip(0.45 * s_col + 0.25 * h_col, 0.0, 1.0), contrast=0.82)

    if {preserve_skin!r}:
        polished_skin = np.clip(rgb * np.array([1.03, 1.01, 0.99], dtype=np.float32), 0.0, 1.0)
        out_rgb = out_rgb * (1.0 - skin_w) + polished_skin * skin_w

res = np.concatenate([np.clip(out_rgb, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS).save({dst_p!r})
""")

        new_img = v6.load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            if not mat.name.startswith("Orig_"):
                mat.name = f"Orig_{prefix}_{mat.name}"[:60]
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.70, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.14, float(nd.inputs["Specular IOR Level"].default_value))
        count += 1
    return count


def tint_solid_materials(mapping: dict[str, tuple[str, float, float, str | None, float]]) -> None:
    """Update untextured or VFX Principled BSDF materials by substring -> `(base_hex, rough, metal, emit_hex, emit_str)`."""
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        ml = mat.name.lower()
        for substr, (b_hex, rough, metal, e_hex, e_str) in mapping.items():
            if substr.lower() in ml:
                for nd in mat.node_tree.nodes:
                    if nd.type == "BSDF_PRINCIPLED":
                        if not nd.inputs["Base Color"].is_linked:
                            nd.inputs["Base Color"].default_value = v6.hex_lin(b_hex)
                        nd.inputs["Roughness"].default_value = rough
                        nd.inputs["Metallic"].default_value = metal
                        if e_hex and e_str > 0.0 and "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = v6.hex_lin(e_hex)
                            nd.inputs["Emission Strength"].default_value = e_str
                break


def apply_dragon_elemental_sheen(emit_hex: str, body_strength: float, fire_strength: float) -> None:
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        ml = mat.name.lower()
        is_fire = any(w in ml for w in ("skill", "fire", "trans", "flame"))
        st = fire_strength if is_fire else body_strength
        for nd in mat.node_tree.nodes:
            if nd.type == "BSDF_PRINCIPLED" and "Emission Color" in nd.inputs:
                if not nd.inputs["Emission Color"].is_linked:
                    nd.inputs["Emission Color"].default_value = v6.hex_lin(emit_hex)
                    nd.inputs["Emission Strength"].default_value = st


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
        if o.type != "MESH" or "outline" in o.name.lower() or o.name.startswith("Orig_"):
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


def render_batch_f_qa_preview(glb_path: str, out_png: str, is_dragon: bool = False, samples: int = 14) -> None:
    """Facing-aware (`-Y` and `+Y`) & Dragon-aware 3D full-body QA preview renderer."""
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)
    v6.setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    fwd_y = -1.0
    if arm is not None:
        arm.data.pose_position = "REST"
        lm_qa = v6.discover_v6_landmarks(arm)
        fwd_y = lm_qa["fwd_y"]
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
    H = max(1e-4, mx.z - mn.z)
    W = max(1e-4, mx.x - mn.x)
    D = max(1e-4, mx.y - mn.y)

    if is_dragon:
        front_y_cut = mn.y + D * 0.55
        f_pts = [p for p in pts if p.y <= front_y_cut]
        if len(f_pts) < 60:
            f_pts = pts
        f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
        f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
        span = max(f_mx.z - f_mn.z, (f_mx.x - f_mn.x) * 0.90, (f_mx.y - f_mn.y) * 0.65)
        tgt = Vector((0.5 * (f_mn.x + f_mx.x), 0.5 * (f_mn.y + f_mx.y), 0.5 * (f_mn.z + f_mx.z)))
        dist = span * 1.48
        loc = Vector((tgt.x - dist * 0.52, tgt.y - dist * 0.92, tgt.z + span * 0.16))
        fy = -1.0
    else:
        if arm is not None:
            H_body = lm_qa["height"]
            cx_b = 0.5 * (lm_qa["chest_pos"].x + lm_qa["pelvis_pos"].x)
            cy_b = 0.5 * (lm_qa["chest_pos"].y + lm_qa["pelvis_pos"].y)
            core_pts = [
                p for p in pts
                if abs(p.x - cx_b) <= H_body * 0.62 and abs(p.y - cy_b) <= H_body * 0.62
            ]
            if len(core_pts) >= 40:
                c_mn = Vector((min(p.x for p in core_pts), min(p.y for p in core_pts), min(p.z for p in core_pts)))
                c_mx = Vector((max(p.x for p in core_pts), max(p.y for p in core_pts), max(p.z for p in core_pts)))
                Hc = max(1e-4, c_mx.z - c_mn.z)
                Wc = max(1e-4, c_mx.x - c_mn.x)
                span = max(Hc, Wc * 0.92)
                tgt = Vector((0.5 * (c_mn.x + c_mx.x), 0.5 * (c_mn.y + c_mx.y), c_mn.z + Hc * 0.53))
            else:
                span = max(H, W * 0.85)
                tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.53))
        else:
            span = max(H, W * 0.85, D * 0.75)
            tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.53))
        dist = span * 1.44
        fy = fwd_y
        loc = Vector((tgt.x - fy * dist * 0.22, tgt.y + fy * dist * 0.98, tgt.z + span * 0.06))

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
    bg.inputs[1].default_value = 0.85
    sc.world = world

    scale_e = max(1e-6, (dist / 2.2) ** 2)
    for nm, off, en, col in (
        ("Key", Vector((-fy * dist * 0.7, fy * dist * 1.1, span * 0.5)), 215.0 * scale_e, (1.0, 0.96, 0.92)),
        ("Fill", Vector((fy * dist * 0.9, fy * dist * 0.8, span * 0.15)), 115.0 * scale_e, (0.82, 0.90, 1.0)),
        ("Rim", Vector((fy * dist * 0.5, -fy * dist * 0.9, span * 0.45)), 180.0 * scale_e, (0.95, 0.75, 0.55)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.size = max(1e-4, dist * 0.85)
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


# =============================================================================
# 21 Batch F Deliverable Specifications
# =============================================================================

BATCH_F_SPECS: list[dict] = [
    # -------------------------------------------------------------------------
    # HEROES & FORMS (`public/models/heroes_orig/` — 15 GLBs)
    # -------------------------------------------------------------------------

    # 1. `kaido_hybrid.glb` -> Drakonis (Azure-Dragon Hybrid Warlord)
    {
        "slug": "kaido_hybrid",
        "label": "1. Drakonis (Hybrid)",
        "src_glb": "kaido_hybrid.glb",
        "out_glb": "public/models/heroes_orig/kaido_hybrid.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_13"),
        "skip_cape_for_armor": ("Object_8",),
        "wipe_patterns": True,
        "primary_hex": "#0284c7",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "cuirass_hex": "#0f172a",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.16,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#38bdf8",
        "eye_hex": "#f59e0b",
        "pupil_style": "dragon_slit",
        "expression": "fierce_grin",
        "mark_kind": "dragon_scales",
        "mark_hex": "#0284c7",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#f8fafc",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "delete_old_weapon": True,
    },

    # 2. `kaido_dragon.glb` -> Drakonis (Colossal Eastern Sky-Dragon)
    {
        "slug": "kaido_dragon",
        "label": "2. Drakonis (Sky-Dragon)",
        "src_glb": "kaido_dragon.glb",
        "out_glb": "public/models/heroes_orig/kaido_dragon.glb",
        "is_outfit": False,
        "is_dragon": True,
        "use_v6_restyle": True,
        "primary_hex": "#0284c7",
        "secondary_hex": "#e2e8f0",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "dragon_sheen": ("#38bdf8", 0.14, 0.85),
    },

    # 3. `kaido_flamedragon.glb` -> Drakonis (Solar Magma Sky-Dragon)
    {
        "slug": "kaido_flamedragon",
        "label": "3. Drakonis (Magma-Dragon)",
        "src_glb": "kaido_flamedragon.glb",
        "out_glb": "public/models/heroes_orig/kaido_flamedragon.glb",
        "is_outfit": False,
        "is_dragon": True,
        "use_v6_restyle": True,
        "primary_hex": "#f97316",
        "secondary_hex": "#dc2626",
        "accent_hex": "#fef08a",
        "preserve_skin": False,
        "dragon_sheen": ("#f97316", 0.36, 1.25),
    },

    # 4. `bigmom_soul.glb` -> Astralia (Regal Eclipse Sorceress-Empress)
    {
        "slug": "bigmom_soul",
        "label": "4. Astralia (Eclipse Empress)",
        "src_glb": "bigmom_soul.glb",
        "out_glb": "public/models/heroes_orig/bigmom_soul.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_12", "object_13"),
        "rediscover_head_after_strip": True,
        "taper_torso": (0.52, 0.74),
        "valkyrie_sculpt": True,
        "torso_proxy": (0.105, 0.132, 0.076, 0.098, 0.0),
        "astralia_aligned_boots": True,
        "wipe_patterns": True,
        "primary_hex": "#581c87",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "cuirass_hex": "#2e1065",
        "cuirass_style": "valkyrie_bodice",
        "glow_hex": "#c084fc",
        "archetype": "female",
        "eye_hex": "#f59e0b",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#fae8e0",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#f1f5f9",
        "hair_tip_hex": "#c084fc",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.38,
    },

    # 5. `bigmom_awakened.glb` -> Astralia (Awakened Eclipse Goddess)
    {
        "slug": "bigmom_awakened",
        "label": "5. Astralia (Awakened Goddess)",
        "src_glb": "bigmom_awakened.glb",
        "out_glb": "public/models/heroes_orig/bigmom_awakened.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_12", "object_13", "hair_prometheus_flames"),
        "rediscover_head_after_strip": True,
        "taper_torso": (0.52, 0.74),
        "valkyrie_sculpt": True,
        "torso_proxy": (0.105, 0.132, 0.076, 0.098, 0.0),
        "astralia_aligned_boots": True,
        "wipe_patterns": True,
        "primary_hex": "#701a75",
        "secondary_hex": "#090d16",
        "accent_hex": "#fde047",
        "preserve_skin": False,
        "solid_mats": {
            "solar_flame": ("#fde047", 0.30, 0.0, "#e879f9", 1.85),
            "cognac_napoleon_weapon": ("#fde047", 0.35, 0.65, "#f59e0b", 0.45),
        },
        "cuirass_hex": "#1e1b4b",
        "cuirass_style": "valkyrie_bodice",
        "glow_hex": "#e879f9",
        "archetype": "female",
        "eye_hex": "#fde047",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#fae8e0",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#e879f9",
        "hair_tip_hex": "#fde047",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.38,
    },

    # 6. `loki_base.glb` -> Valen (Jotun Black-Thunder Prince)
    {
        "slug": "loki_base",
        "label": "6. Valen (Black-Thunder)",
        "src_glb": "loki_base.glb",
        "out_glb": "public/models/heroes_orig/loki_base.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("blindfold",),
        "strip_loki_horns": True,
        "torso_proxy": (0.082, 0.108, 0.056, 0.066, 0.015),
        "primary_hex": "#0369a1",
        "secondary_hex": "#0f172a",
        "accent_hex": "#38bdf8",
        "preserve_skin": True,
        "pink_hair_to_hex": "#cbd5e1",
        "hammer_glow_hex": "#38bdf8",
        "cuirass_hex": "#0f172a",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "smirk",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#7dd3fc",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
    },

    # 7. `loki_ragnir.glb` -> Valen (Thunder Warhammer Unchained)
    {
        "slug": "loki_ragnir",
        "label": "7. Valen (Ragnir Unchained)",
        "src_glb": "loki_ragnir.glb",
        "out_glb": "public/models/heroes_orig/loki_ragnir.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("blindfold",),
        "strip_loki_horns": True,
        "torso_proxy": (0.082, 0.108, 0.056, 0.066, 0.015),
        "primary_hex": "#0284c7",
        "secondary_hex": "#090d16",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "pink_hair_to_hex": "#e2e8f0",
        "hammer_glow_hex": "#38bdf8",
        "solid_mats": {
            "HakiObsidianCore": ("#090d16", 0.40, 0.35, "#38bdf8", 0.75),
            "HakiCrimsonLightning": ("#38bdf8", 0.28, 0.10, "#38bdf8", 2.20),
            "HakiVioletLightning": ("#fbbf24", 0.28, 0.10, "#fbbf24", 1.95),
        },
        "cuirass_hex": "#090d16",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # 8. `loki_hybrid.glb` -> Valen (Abyssal Wyvern-God Hybrid)
    {
        "slug": "loki_hybrid",
        "label": "8. Valen (Wyvern Hybrid)",
        "src_glb": "loki_hybrid.glb",
        "out_glb": "public/models/heroes_orig/loki_hybrid.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("serpenteyes", "serpentpupil"),
        "torso_proxy": (0.088, 0.122, 0.068, 0.086, 0.0),
        "primary_hex": "#0284c7",
        "secondary_hex": "#090d16",
        "accent_hex": "#38bdf8",
        "preserve_skin": False,
        "pink_hair_to_hex": "#94a3b8",
        "solid_mats": {
            "DragonClawGold": ("#38bdf8", 0.38, 0.72, "#0284c7", 0.25),
            "NidhoggrScale": ("#090d16", 0.54, 0.32, "#38bdf8", 0.18),
            "HybridClothFur": ("#0f172a", 0.80, 0.05, None, 0.0),
            "WingMembrane": ("#0c4a6e", 0.62, 0.15, "#38bdf8", 0.28),
            "LightningGoldGlow": ("#38bdf8", 0.28, 0.10, "#38bdf8", 2.10),
            "LightningVioletGlow": ("#818cf8", 0.28, 0.10, "#818cf8", 2.10),
        },
        "cuirass_hex": "#090d16",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "pale_moon",
        "skin_hex_fallback": "#cbd5e1",
        "eye_hex": "#38bdf8",
        "pupil_style": "dragon_slit",
        "expression": "fierce_grin",
        "mark_kind": "dragon_scales",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.26,
        "bladed_fins": True,
    },

    # 9. `loki_dragon.glb` -> Valen (Colossal Abyssal Wyvern Dragon)
    {
        "slug": "loki_dragon",
        "label": "9. Valen (Abyssal Wyvern)",
        "src_glb": "loki_dragon.glb",
        "out_glb": "public/models/heroes_orig/loki_dragon.glb",
        "is_outfit": False,
        "is_dragon": True,
        "wyvern_obsidian_cyan": True,
        "primary_hex": "#0284c7",
        "secondary_hex": "#090d16",
        "accent_hex": "#38bdf8",
        "preserve_skin": False,
        "solid_mats": {
            "ObsidianSpikes": ("#090d16", 0.42, 0.60, "#38bdf8", 0.42),
            "RazorTalons": ("#38bdf8", 0.34, 0.78, "#0284c7", 0.28),
        },
    },

    # 10. `shanks_crimson.glb` -> Valerius (Scarlet-Blade Emperor)
    {
        "slug": "shanks_crimson",
        "label": "10. Valerius (Scarlet Emperor)",
        "src_glb": "shanks_crimson.glb",
        "out_glb": "public/models/heroes_orig/shanks_crimson.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_13"),
        "skip_cape_for_armor": ("Object_7",),
        "skip_left_bracer": True,
        "cover_sandal_toes": True,
        "zone_wipes": [
            (["Object_6"], ("lleg_", "rleg_", "body_pelvis"), "#18181b"),
            (["Object_6"], ("lfoot_", "rfoot_"), "#0f172a"),
        ],
        "primary_hex": "#991b1b",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "darken_white_cloth_hex": "#18181b",
        "cuirass_hex": "#0f172a",
        "cuirass_style": "astral_plate",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.0,
        "eye_hex": "#f59e0b",
        "expression": "smirk",
        "mark_kind": "star_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#991b1b",
        "hair_tip_hex": "#ef4444",
        "headgear": "star_diadem",
        "skirt_len_ratio": 0.28,
    },

    # 11. `whitebeard_quake.glb` -> Atlas (Sky-Quake Titan-King)
    {
        "slug": "whitebeard_quake",
        "label": "11. Atlas (Sky-Quake Titan)",
        "src_glb": "whitebeard_quake.glb",
        "out_glb": "public/models/heroes_orig/whitebeard_quake.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "wipe_patterns": True,
        "primary_hex": "#1d4ed8",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "zone_wipes": [
            (["Object_7"], ("",), "#e2e8f0"),
            (["Object_6"], ("lleg_", "rleg_", "body_pelvis"), "#1e3a8a"),
            (["Object_6"], ("lfoot_", "rfoot_"), "#0f172a"),
        ],
        "cuirass_hex": "#f8fafc",
        "cuirass_style": "astral_plate",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.18,
        "eye_hex": "#38bdf8",
        "expression": "stern",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#f1f5f9",
        "hair_tip_hex": "#bae6fd",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.28,
        "weapon_kind": "star_halberd",
        "delete_old_weapon": True,
    },

    # 12. `blackbeard_yonko.glb` -> Malphas (Void-Eclipse Tyrant)
    {
        "slug": "blackbeard_yonko",
        "label": "12. Malphas (Void Tyrant)",
        "src_glb": "blackbeard_yonko.glb",
        "out_glb": "public/models/heroes_orig/blackbeard_yonko.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7", "YonkoAddons"),
        "taper_torso": (0.66, 0.84),
        "wipe_patterns": True,
        "primary_hex": "#4c1d95",
        "secondary_hex": "#090d16",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "solid_mats": {
            "Yonko_BlackFur": ("#090d16", 0.84, 0.0, None, 0.0),
            "Yonko_CharcoalFur": ("#2e1065", 0.84, 0.0, None, 0.0),
            "Yonko_GoldTrim": ("#f59e0b", 0.36, 0.78, None, 0.0),
            "Yonko_ScarletTrim": ("#7e22ce", 0.50, 0.15, "#c084fc", 0.35),
        },
        "cuirass_hex": "#090d16",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#c084fc",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "shadow_tan",
        "skin_hex_fallback": "#c49474",
        "eye_hex": "#c084fc",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#c084fc",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#090d16",
        "hair_tip_hex": "#7e22ce",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # 13. `rayleigh_dark.glb` -> Silvanus (Silver-Eclipse Grandmaster)
    {
        "slug": "rayleigh_dark",
        "label": "13. Silvanus (Grandmaster)",
        "src_glb": "rayleigh_dark.glb",
        "out_glb": "public/models/heroes_orig/rayleigh_dark.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10", "object_11", "object_12", "glass"),
        "skip_cape_for_armor": ("Object_7",),
        "cover_sandal_toes": True,
        "zone_wipes": [
            (["Object_6"], ("lleg_", "rleg_", "body_pelvis"), "#172554"),
            (["Object_6"], ("lfoot_", "rfoot_"), "#0f172a"),
            (["Object_7"], ("coat",), "#cbd5e1"),
        ],
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "cuirass_hex": "#0f172a",
        "cuirass_style": "astral_plate",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.04,
        "eye_hex": "#fbbf24",
        "expression": "smirk",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#f8fafc",
        "headgear": "none",
        "skirt_len_ratio": 0.26,
    },

    # 14. `rayleigh_haki.glb` -> Silvanus (Awakened Triple Sovereign Aura)
    {
        "slug": "rayleigh_haki",
        "label": "14. Silvanus (Awakened Aura)",
        "src_glb": "rayleigh_haki.glb",
        "out_glb": "public/models/heroes_orig/rayleigh_haki.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10", "object_11", "object_12", "glass"),
        "skip_cape_for_armor": ("Object_7",),
        "cover_sandal_toes": True,
        "zone_wipes": [
            (["Object_6"], ("lleg_", "rleg_", "body_pelvis"), "#18181b"),
            (["Object_6"], ("lfoot_", "rfoot_"), "#090d16"),
            (["Object_7"], ("coat",), "#7f1d1d"),
        ],
        "primary_hex": "#991b1b",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fde047",
        "preserve_skin": True,
        "cuirass_hex": "#0f172a",
        "cuirass_style": "astral_plate",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.04,
        "eye_hex": "#fde047",
        "pupil_style": "ringed",
        "expression": "smirk",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#fef08a",
        "headgear": "none",
        "skirt_len_ratio": 0.26,
        "bladed_fins": True,
    },

    # 15. `roger_king.glb` -> Aurelion (Supreme Sea Sovereign) (`+Y` facing, preserves `wuqi_bone01_076` 100%!)
    {
        "slug": "roger_king",
        "label": "15. Aurelion (Sea Sovereign)",
        "src_glb": "roger_king.glb",
        "out_glb": "public/models/heroes_orig/roger_king.glb",
        "is_outfit": False,
        "is_dragon": False,
        "verify_wuqi_076": True,
        "skip_cape_for_armor": ("Object_13",),
        "torso_proxy": (0.086, 0.118, 0.068, 0.088, 0.0),
        "skip_all_bracers": True,
        "wipe_patterns": True,
        "primary_hex": "#991b1b",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "cuirass_hex": "#0f172a",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#f59e0b",
        "archetype": "male",
        "jaw_width": 1.08,
        "eye_hex": "#fbbf24",
        "expression": "fierce_grin",
        "mark_kind": "star_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#111827",
        "hair_tip_hex": "#f59e0b",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # -------------------------------------------------------------------------
    # OUTFITS (`public/models/outfits_orig/` — 6 GLBs)
    # -------------------------------------------------------------------------

    # 16. `loki_elbaf_prince.glb` -> Valen Royal Frost-Prince
    {
        "slug": "loki_elbaf_prince",
        "label": "16. Valen (Royal Frost-Prince)",
        "src_glb": "loki_elbaf_prince.glb",
        "out_glb": "public/models/outfits_orig/loki_elbaf_prince.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("blindfold",),
        "strip_loki_horns": True,
        "torso_proxy": (0.082, 0.108, 0.056, 0.066, 0.015),
        "primary_hex": "#0284c7",
        "secondary_hex": "#1e3a8a",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "pink_hair_to_hex": "#f1f5f9",
        "hammer_glow_hex": "#38bdf8",
        "cuirass_hex": "#1e3a8a",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "smirk",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#bae6fd",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
    },

    # 17. `loki_golden_jotun.glb` -> Valen Golden Sun-Jotun
    {
        "slug": "loki_golden_jotun",
        "label": "17. Valen (Golden Sun-Jotun)",
        "src_glb": "loki_golden_jotun.glb",
        "out_glb": "public/models/outfits_orig/loki_golden_jotun.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("serpenteyes", "serpentpupil"),
        "torso_proxy": (0.088, 0.122, 0.068, 0.086, 0.0),
        "primary_hex": "#eab308",
        "secondary_hex": "#78350f",
        "accent_hex": "#fef08a",
        "preserve_skin": False,
        "pink_hair_to_hex": "#fef9c3",
        "solid_mats": {
            "DragonClawGold": ("#fde047", 0.34, 0.82, "#facc15", 0.30),
            "NidhoggrScale": ("#f8fafc", 0.48, 0.40, "#fde047", 0.18),
            "HybridClothFur": ("#fef9c3", 0.78, 0.05, None, 0.0),
            "WingMembrane": ("#eab308", 0.52, 0.30, "#fde047", 0.28),
            "LightningGoldGlow": ("#fef08a", 0.26, 0.10, "#facc15", 2.15),
            "LightningVioletGlow": ("#38bdf8", 0.26, 0.10, "#38bdf8", 2.00),
        },
        "cuirass_hex": "#b45309",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#fef08a",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "ivory_gold",
        "skin_hex_fallback": "#f5d4b3",
        "eye_hex": "#fbbf24",
        "pupil_style": "dragon_slit",
        "expression": "stern",
        "mark_kind": "forehead_diamond",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#fef9c3",
        "hair_tip_hex": "#fbbf24",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # 18. `shanks_elbaf_cape.glb` -> Valerius Jotun Harbor Sovereign
    {
        "slug": "shanks_elbaf_cape",
        "label": "18. Valerius (Jotun Sovereign)",
        "src_glb": "shanks_elbaf_cape.glb",
        "out_glb": "public/models/outfits_orig/shanks_elbaf_cape.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_13"),
        "skip_cape_for_armor": ("Object_7",),
        "skip_left_bracer": True,
        "cover_sandal_toes": True,
        "zone_wipes": [
            (["Object_6"], ("lleg_", "rleg_", "body_pelvis"), "#18181b"),
            (["Object_6"], ("lfoot_", "rfoot_"), "#090d16"),
        ],
        "primary_hex": "#7f1d1d",
        "secondary_hex": "#090d16",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "darken_white_cloth_hex": "#18181b",
        "cuirass_hex": "#090d16",
        "cuirass_style": "astral_plate",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.0,
        "eye_hex": "#fbbf24",
        "expression": "smirk",
        "mark_kind": "star_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#991b1b",
        "hair_tip_hex": "#fbbf24",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.28,
    },

    # 19. `blackbeard_hachinosu_king.glb` -> Malphas Dreadhaven Overlord
    {
        "slug": "blackbeard_hachinosu_king",
        "label": "19. Malphas (Dreadhaven)",
        "src_glb": "blackbeard_hachinosu_king.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_hachinosu_king.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7", "YonkoAddons"),
        "taper_torso": (0.66, 0.84),
        "wipe_patterns": True,
        "primary_hex": "#581c87",
        "secondary_hex": "#090d16",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "solid_mats": {
            "HachinosuGoldFurA": ("#3b0764", 0.82, 0.05, None, 0.0),
            "HachinosuGoldFurB": ("#090d16", 0.84, 0.05, None, 0.0),
            "Yonko_GoldTrim": ("#f59e0b", 0.36, 0.80, None, 0.0),
            "Yonko_ScarletTrim": ("#9333ea", 0.50, 0.15, "#e879f9", 0.35),
        },
        "cuirass_hex": "#1e1b4b",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#e879f9",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "shadow_tan",
        "skin_hex_fallback": "#c49474",
        "eye_hex": "#e879f9",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#e879f9",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#090d16",
        "hair_tip_hex": "#9333ea",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # 20. `blackbeard_marineford_coat.glb` -> Malphas Starfall Eclipse Coat
    {
        "slug": "blackbeard_marineford_coat",
        "label": "20. Malphas (Starfall Eclipse)",
        "src_glb": "blackbeard_marineford_coat.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_marineford_coat.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.66, 0.84),
        "wipe_patterns": True,
        "primary_hex": "#991b1b",
        "secondary_hex": "#090d16",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "cuirass_hex": "#090d16",
        "cuirass_style": "dragon_warlord",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "shadow_tan",
        "skin_hex_fallback": "#c49474",
        "eye_hex": "#ef4444",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "eye_slash",
        "mark_hex": "#ef4444",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#090d16",
        "hair_tip_hex": "#dc2626",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
    },

    # 21. `blackbeard_pre_ts.glb` -> Malphas Dual-Core Wanderer
    {
        "slug": "blackbeard_pre_ts",
        "label": "21. Malphas (Dual-Core)",
        "src_glb": "blackbeard_pre_ts.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_pre_ts.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.66, 0.84),
        "wipe_patterns": True,
        "primary_hex": "#b45309",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "cuirass_hex": "#0f172a",
        "cuirass_style": "astral_plate",
        "glow_hex": "#f59e0b",
        "archetype": "male",
        "jaw_width": 1.14,
        "skin_mode": "shadow_tan",
        "skin_hex_fallback": "#c49474",
        "eye_hex": "#fbbf24",
        "pupil_style": "ringed",
        "expression": "smirk",
        "mark_kind": "forehead_diamond",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#d97706",
        "headgear": "star_diadem",
        "skirt_len_ratio": 0.28,
    },
]


# =============================================================================
# Unified Studio v6 Batch F Builder
# =============================================================================

def build_one_emperor(cfg: dict) -> tuple[str, str]:
    slug = cfg["slug"]
    t0 = time.time()
    os.makedirs(QA_DIR, exist_ok=True)
    model_work = os.path.join(WORK_DIR, slug)
    os.makedirs(model_work, exist_ok=True)

    src_path = v6.resolve_source_glb(cfg["src_glb"], is_outfit=cfg["is_outfit"])
    out_glb = assert_batch_f_safe_out(os.path.join(v6.ROOT_DIR, cfg["out_glb"]))
    qa_png = os.path.join(QA_DIR, f"qa_{slug}.png")

    print(f"\n==================================================================")
    print(f"[Studio v6 Batch F] Building {slug} ({cfg['label']}) <- {os.path.relpath(src_path, v6.ROOT_DIR)}")
    print(f"==================================================================")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v6.remove_dummy_icospheres_and_old_outlines()

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise RuntimeError(f"Missing ARMATURE in {src_path}")
    lm = v6.discover_v6_landmarks(arm)
    enrich_loki_limb_landmarks(arm, lm)

    wuqi_before = count_wuqi_076_verts() if cfg.get("verify_wuqi_076") else None

    if cfg["is_dragon"]:
        if cfg.get("use_v6_restyle"):
            v6.restyle_scene_textures(
                model_work,
                slug,
                primary_hex=cfg["primary_hex"],
                secondary_hex=cfg["secondary_hex"],
                accent_hex=cfg["accent_hex"],
                preserve_skin=cfg.get("preserve_skin", False),
            )
        else:
            restyle_textures_normal_safe(
                model_work,
                slug,
                primary_hex=cfg["primary_hex"],
                secondary_hex=cfg["secondary_hex"],
                accent_hex=cfg["accent_hex"],
                preserve_skin=cfg.get("preserve_skin", False),
                wyvern_obsidian_cyan=cfg.get("wyvern_obsidian_cyan", False),
            )
        if cfg.get("solid_mats"):
            tint_solid_materials(cfg["solid_mats"])
        if cfg.get("dragon_sheen"):
            e_hex, b_str, f_str = cfg["dragon_sheen"]
            apply_dragon_elemental_sheen(e_hex, b_str, f_str)
    else:
        # 1. Surgical removal of canon One Piece head/face/whiskers/beard/mustache/glasses/hat/blindfold
        v6.strip_canon_head_and_props(
            arm,
            lm,
            extra_remove_obj_names=cfg.get("extra_remove", ()),
        )
        if cfg.get("strip_loki_horns"):
            strip_loki_tripo_helmet_horns_and_strays(arm, lm)

        if cfg.get("rediscover_head_after_strip"):
            lm = v6.discover_v6_landmarks(arm)
            enrich_loki_limb_landmarks(arm, lm)

        lm["cx"] = 0.5 * (lm["chest_pos"].x + lm["pelvis_pos"].x)

        # 2. Optional bloated torso & Valkyrie hourglass silhouette sculpt
        if cfg.get("taper_torso"):
            wt, ct = cfg["taper_torso"]
            v6.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)
        if cfg.get("valkyrie_sculpt"):
            sculpt_astralia_valkyrie_silhouette(arm, lm)

        # 3. Wipe canon body patterns or Normal-safe cel-shaded texture restyling + exact UV zone cleaners
        if cfg.get("wipe_patterns"):
            v6.wipe_canon_body_patterns(
                primary_hex=cfg["primary_hex"],
                secondary_hex=cfg["secondary_hex"],
                accent_hex=cfg["accent_hex"],
                preserve_skin=cfg.get("preserve_skin", False),
            )
        else:
            restyle_textures_normal_safe(
                model_work,
                slug,
                primary_hex=cfg["primary_hex"],
                secondary_hex=cfg["secondary_hex"],
                accent_hex=cfg["accent_hex"],
                preserve_skin=cfg.get("preserve_skin", True),
                pink_hair_to_hex=cfg.get("pink_hair_to_hex"),
                darken_white_cloth_hex=cfg.get("darken_white_cloth_hex"),
                hammer_glow_hex=cfg.get("hammer_glow_hex"),
            )
        if cfg.get("zone_wipes"):
            wipe_mesh_zone_uv_patterns(model_work, slug, cfg["zone_wipes"])
        if cfg.get("solid_mats"):
            tint_solid_materials(cfg["solid_mats"])

        # 4. Graft Sculpted 3D Original-IP Anime Head + Hairstyle + Optional Knight Beard + Headgear
        v6.graft_original_anime_head(
            arm,
            lm,
            WORK_DIR,
            slug,
            archetype=cfg.get("archetype", "male"),
            jaw_width=cfg.get("jaw_width", 1.0),
            eye_hex=cfg["eye_hex"],
            brow_hex=cfg.get("brow_hex", "#111827"),
            lip_hex=cfg.get("lip_hex", "#f43f5e"),
            skin_mode=cfg.get("skin_mode", "warm_peach"),
            skin_hex_fallback=cfg.get("skin_hex_fallback", "#f0c09a"),
            pupil_style=cfg.get("pupil_style", "shonen"),
            expression=cfg.get("expression", "smirk"),
            mark_kind=cfg.get("mark_kind", "none"),
            mark_hex=cfg.get("mark_hex", cfg["accent_hex"]),
            hair_style=cfg["hair_style"],
            hair_root_hex=cfg["hair_root_hex"],
            hair_tip_hex=cfg["hair_tip_hex"],
            headgear=cfg.get("headgear", "none"),
            gold_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
            dark_hex=cfg["secondary_hex"],
            beard_style=cfg.get("beard_style", "none"),
        )

        # 5 & 6. Fit Sleek Contour Cuirass, Pauldrons, Belt & Battle Skirt (ignoring outer capes/hammers!)
        saved_names: list[tuple[bpy.types.Object, str]] = []
        proxy_obj: bpy.types.Object | None = None
        if cfg.get("torso_proxy"):
            # Temporarily hide all raw meshes from `_measure_torso_slices` & `transfer_weights_scale_safe`
            # and substitute a sleek rigged anatomical V-taper torso guide!
            for o in list(bpy.data.objects):
                if o.type == "MESH" and not o.name.startswith("Orig_"):
                    saved_names.append((o, o.name))
                    o.name = f"Orig_TmpSkip_{o.name}"
            rx_w, rx_c, ry_w, ry_c, y_sh = cfg["torso_proxy"]
            proxy_obj = build_anatomical_torso_proxy(arm, lm, rx_w, rx_c, ry_w, ry_c, y_sh)
        elif cfg.get("skip_cape_for_armor"):
            skip_set = {s.lower() for s in cfg["skip_cape_for_armor"]}
            for o in list(bpy.data.objects):
                if o.type == "MESH" and o.name.lower() in skip_set:
                    saved_names.append((o, o.name))
                    o.name = f"Orig_TmpSkip_{o.name}"

        try:
            v6.attach_3d_torso_cuirass_and_pauldrons(
                arm,
                lm,
                slug,
                armor_hex=cfg["cuirass_hex"],
                trim_hex=cfg["accent_hex"],
                glow_hex=cfg["glow_hex"],
                style=cfg.get("cuirass_style", "astral_plate"),
                add_pauldrons=True,
                add_storm_collar=True,
            )

            v6.attach_3d_waist_tassets_and_battle_skirt(
                arm,
                lm,
                slug,
                skirt_hex=cfg["primary_hex"],
                belt_hex=cfg["secondary_hex"] if cfg["secondary_hex"] != "#f8fafc" else "#1e293b",
                trim_hex=cfg["accent_hex"],
                glow_hex=cfg["glow_hex"],
                skirt_len_ratio=cfg.get("skirt_len_ratio", 0.26),
            )
        finally:
            if proxy_obj is not None:
                bpy.data.objects.remove(proxy_obj, do_unlink=True)
            for o, orig_nm in saved_names:
                o.name = orig_nm

        # 7. Attach 3D Armored Forearm Bracers, Shin Greaves & Armored Boots
        if cfg.get("skip_all_bracers"):
            lm["l_fore_bone"] = None
            lm["r_fore_bone"] = None
        elif cfg.get("skip_left_bracer"):
            lm["l_fore_bone"] = None

        boot_armor_hex = cfg["cuirass_hex"] if cfg["secondary_hex"] == "#f8fafc" else cfg["secondary_hex"]
        v6.attach_3d_armored_bracers_and_greaves(
            arm,
            lm,
            slug,
            armor_hex=boot_armor_hex,
            accent_hex=cfg["primary_hex"],
            trim_hex=cfg["accent_hex"],
            add_bracers=not cfg.get("skip_all_bracers", False),
            add_greaves=True,
            bladed_fins=cfg.get("bladed_fins", False),
        )
        if cfg.get("astralia_aligned_boots"):
            for go in bpy.data.objects:
                if go.type == "MESH" and go.name.startswith(f"Orig_{slug}_") and any(k in go.name for k in ("Greave", "Boot")):
                    mw_g = go.matrix_world
                    inv_g = mw_g.inverted()
                    for gv in go.data.vertices:
                        wp_g = mw_g @ gv.co
                        wp_g.x = lm["cx"] + (wp_g.x - lm["cx"]) * 0.68
                        gv.co = inv_g @ wp_g
                    go.data.update()
        if cfg.get("cover_sandal_toes"):
            extend_boots_over_sandal_toes(arm, lm, slug, boot_armor_hex, cfg["primary_hex"])

        # 8. Optional Weapon Reshaping into Original-IP Astral Star-Halberd
        if cfg.get("weapon_kind"):
            v6.reshape_canon_weapon_into_astral_arm(
                arm,
                lm,
                slug,
                blade_hex=cfg["glow_hex"],
                gold_hex=cfg["accent_hex"],
                dark_hex=cfg["secondary_hex"] if cfg["secondary_hex"] != "#f8fafc" else "#1e293b",
                kind=cfg["weapon_kind"],
                delete_old_weapon_mesh=cfg.get("delete_old_weapon", False),
            )

    # 9. Crisp `#141020` Inverted-Hull Manga Outlines (skipping pure emissive fire/lightning VFX sheets)
    out_mat = v6.make_solid_mat(f"Orig_{slug}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    thick_ratio = 0.0024 if cfg["is_dragon"] else 0.0017
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        nl = mo.name.lower()
        if any(fx in nl for fx in ("lightning", "flames", "l_fire", "r_fire", "_trans_")):
            continue
        v6.add_v6_outline(mo, out_mat, arm, lm["height"], thickness_ratio=thick_ratio, max_polys=48000)

    # 10. Strict `wuqi_bone01_076` Sword Verification on `roger_king.glb` (Aurelion)
    if wuqi_before is not None:
        wuqi_after = count_wuqi_076_verts()
        assert wuqi_after[2] == wuqi_before[2] and wuqi_after[2] > 0, (
            f"CRITICAL: roger_king wuqi_bone01_076 vertex count changed {wuqi_before[2]} -> {wuqi_after[2]}"
        )
        assert (wuqi_after[0] - wuqi_before[0]).length < 1e-7 and (wuqi_after[1] - wuqi_before[1]).length < 1e-7, (
            "CRITICAL: roger_king wuqi_bone01_076 rest bone moved!"
        )
        print(f"  [verified] roger_king `wuqi_bone01_076` 100% preserved ({wuqi_after[2]} sword verts, fwd_y={lm['fwd_y']:+.1f})")

    sz = v6.export_rigged_glb(arm, out_glb)
    render_batch_f_qa_preview(out_glb, qa_png, is_dragon=cfg["is_dragon"], samples=14)
    dt = time.time() - t0
    print(f"[Studio v6 Batch F] DONE {cfg['out_glb']} ({sz / 1024:.0f} KB) in {dt:.1f}s -> {qa_png}")
    return (cfg["label"], qa_png)


def main() -> None:
    os.makedirs(QA_DIR, exist_ok=True)
    only_slugs: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, arg in enumerate(extra):
            if arg == "--only" and i + 1 < len(extra):
                only_slugs = {s.strip() for s in extra[i + 1].split(",") if s.strip()}

    t_all = time.time()
    for cfg in BATCH_F_SPECS:
        if only_slugs is not None and cfg["slug"] not in only_slugs:
            continue
        build_one_emperor(cfg)

    previews = [
        (cfg["label"], os.path.join(QA_DIR, f"qa_{cfg['slug']}.png"))
        for cfg in BATCH_F_SPECS
        if os.path.exists(os.path.join(QA_DIR, f"qa_{cfg['slug']}.png"))
    ]
    v6.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
    print(f"\n[Studio v6 Batch F] All {len(previews)}/21 QA cards composed -> {QA_GRID_PNG} ({time.time() - t_all:.1f}s)")


if __name__ == "__main__":
    main()
