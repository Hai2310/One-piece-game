#!/usr/bin/env python3
"""Studio v7 Batch F — Apex Sovereigns, Dragons & Emperors 3D Anime Sculptor (22 Rigged GLBs).

Upgrades all 22 Apex Sovereign, Dragon & Emperor rigged 3D `.glb` models to Studio v7 AAA
Original-IP 3D anime quality using `orig_studio_v7_kit as v7`:

  Heroes & Forms (`public/models/heroes_orig/` — 16 GLBs):
    1. `kaido_base.glb`        -> Drakonis (Dragon-Scale Warlord — `dragon_warlord_plate` + `star_halberd`)
    2. `kaido_hybrid.glb`      -> Drakonis (Azure-Dragon Hybrid Warlord — `dragon_warlord_plate` + `star_halberd`)
    3. `kaido_dragon.glb`      -> Drakonis (Colossal Eastern Sky-Dragon)
    4. `kaido_flamedragon.glb` -> Drakonis (Solar Magma Sky-Dragon)
    5. `bigmom_soul.glb`       -> Astralia (Regal Eclipse Sorceress-Empress — `valkyrie_corset_mantle` + `star_diadem`)
    6. `bigmom_awakened.glb`   -> Astralia (Awakened Eclipse Goddess — `valkyrie_corset_mantle` + `paladin_wings`)
    7. `loki_base.glb`         -> Valen (Jotun Black-Thunder Prince — `vanguard_open_coat`)
    8. `loki_ragnir.glb`       -> Valen (Thunder Warhammer Unchained — `vanguard_open_coat`)
    9. `loki_hybrid.glb`       -> Valen (Abyssal Wyvern-God Hybrid — `vanguard_open_coat`)
   10. `loki_dragon.glb`       -> Valen (Colossal Abyssal Wyvern Dragon)
   11. `shanks_crimson.glb`    -> Valerius (Scarlet-Blade Emperor — `vanguard_open_coat`)
   12. `whitebeard_quake.glb`  -> Atlas (Sky-Quake Titan-King — `paladin_winged_cuirass` + `star_halberd`)
   13. `blackbeard_yonko.glb`  -> Malphas (Void-Eclipse Tyrant — tapered V-torso + `dragon_warlord_plate`)
   14. `rayleigh_dark.glb`     -> Silvanus (Silver-Eclipse Grandmaster — `vanguard_open_coat` + `regal_knight_beard`)
   15. `rayleigh_haki.glb`     -> Silvanus (Awakened Sovereign Aura — `vanguard_open_coat` + `regal_knight_beard`)
   16. `roger_king.glb`        -> Aurelion (Supreme Sea Sovereign — `vanguard_open_coat` + `regal_knight_beard`, preserves `wuqi_bone01_076` 100%)

  Outfits (`public/models/outfits_orig/` — 6 GLBs):
   17. `loki_elbaf_prince.glb`          -> Valen Royal Frost-Prince (`vanguard_open_coat`)
   18. `loki_golden_jotun.glb`          -> Valen Golden Sun-Jotun (`vanguard_open_coat`)
   19. `shanks_elbaf_cape.glb`          -> Valerius Jotun Harbor Sovereign (`vanguard_open_coat`)
   20. `blackbeard_hachinosu_king.glb`  -> Malphas Dreadhaven Overlord (`dragon_warlord_plate`)
   21. `blackbeard_marineford_coat.glb` -> Malphas Starfall Eclipse Coat (`dragon_warlord_plate`)
   22. `blackbeard_pre_ts.glb`          -> Malphas Dual-Core Wanderer (`dragon_warlord_plate`)

Strict Safety Guarantees:
  - NEVER touches `luffy_post_ts.glb`, `orig_studio_v5_kit.py`, `orig_studio_v6_kit.py`,
    `orig_studio_v7_kit.py`, `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, `public/assets/portraits_orig/`, or any `.jpg` file.
  - Uses `/tmp/v7_qa_batch_f` as `WORK_DIR` and renders `Idle`-pose + Face-Closeup 3D QA contact sheet to
    `/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v7_3d_emperors.png`.
"""

from __future__ import annotations

import glob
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

import orig_studio_v7_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v7_qa_batch_f"
QA_DIR = "/tmp/v7_qa_batch_f/cards"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v7_3d_emperors.png"

BATCH_F_FORBIDDEN_EXACT = {
    os.path.abspath(os.path.join(v7.ROOT_DIR, "public/models/heroes_orig/luffy_post_ts.glb")),
    os.path.abspath(os.path.join(v7.ROOT_DIR, "public/specs/model_manifest.json")),
}
BATCH_F_FORBIDDEN_PREFIXES = tuple(
    os.path.abspath(os.path.join(v7.ROOT_DIR, p)) + os.sep
    for p in (
        "dist",
        "public/models/heroes",
        "public/models/outfits",
        "public/assets/portraits",
        "public/assets/portraits_orig",
    )
)


def assert_batch_f_safe_out(path: str) -> str:
    ap = v7.assert_safe_out(path)
    if ap in BATCH_F_FORBIDDEN_EXACT or any(ap.startswith(pref) for pref in BATCH_F_FORBIDDEN_PREFIXES):
        raise RuntimeError(f"BATCH F SAFETY BLOCK: Refusing to touch protected path {ap}")
    if ap.lower().endswith(".jpg") or ap.lower().endswith(".jpeg"):
        raise RuntimeError(f"BATCH F SAFETY BLOCK: Refusing to write any .jpg file ({ap})")
    return ap


# =============================================================================
# Surgical Rig, Proportion, Prop-Removal & UV-Mask Helpers
# =============================================================================

def collect_protected_non_albedo_images(skip_orig_generated: bool = True) -> set[str]:
    """Identify tangent-space Normal Maps, Roughness/Metallic Maps & Special Emissive Ramps."""
    skip: set[str] = set()
    tags = ("normal", "nrm", "rough", "metal", "orm", "ao", "emissive", "eyeflame_emissive", "tripo_tex_1")
    for img in bpy.data.images:
        nl = img.name.lower()
        if any(tag in nl for tag in tags):
            skip.add(img.name)
        if skip_orig_generated and "orig_" in nl:
            skip.add(img.name)
        if getattr(img, "colorspace_settings", None) and img.colorspace_settings.name not in ("sRGB", ""):
            skip.add(img.name)
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        for link in mat.node_tree.links:
            if link.to_node.type in ("NORMAL_MAP", "BUMP") and link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                skip.add(link.from_node.image.name)
            if link.to_node.type == "BSDF_PRINCIPLED" and link.to_socket.name in ("Metallic", "Roughness", "Normal"):
                if link.from_node.type == "TEX_IMAGE" and link.from_node.image:
                    skip.add(link.from_node.image.name)
    return skip


def enrich_loki_limb_landmarks(arm: bpy.types.Object, lm: dict) -> None:
    """Map Tripo Loki `UpperLeg_L/LowerLeg_L/Foot_L` bone names into `lm` so v7 greaves & boots attach cleanly."""
    if not lm.get("l_thigh_bone"):
        lm["l_thigh_bone"] = v7.find_bone_ci(arm, ["UpperLeg_L", "Thigh_L"])
    if not lm.get("r_thigh_bone"):
        lm["r_thigh_bone"] = v7.find_bone_ci(arm, ["UpperLeg_R", "Thigh_R"])
    if not lm.get("l_calf_bone"):
        lm["l_calf_bone"] = v7.find_bone_ci(arm, ["LowerLeg_L", "Calf_L", "Shin_L"])
    if not lm.get("r_calf_bone"):
        lm["r_calf_bone"] = v7.find_bone_ci(arm, ["LowerLeg_R", "Calf_R", "Shin_R"])
    if not lm.get("l_foot_bone"):
        lm["l_foot_bone"] = v7.find_bone_ci(arm, ["Foot_L", "Ankle_L"])
    if not lm.get("r_foot_bone"):
        lm["r_foot_bone"] = v7.find_bone_ci(arm, ["Foot_R", "Ankle_R"])
    if not lm.get("l_fore_bone"):
        lm["l_fore_bone"] = v7.find_bone_ci(arm, ["ForeArm_L", "LowerArm_L"])
    if not lm.get("r_fore_bone"):
        lm["r_fore_bone"] = v7.find_bone_ci(arm, ["ForeArm_R", "LowerArm_R"])
    if not lm.get("l_hand_bone"):
        lm["l_hand_bone"] = v7.find_bone_ci(arm, ["Hand_L"])
    if not lm.get("r_hand_bone"):
        lm["r_hand_bone"] = v7.find_bone_ci(arm, ["Hand_R"])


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
        if wp.z >= cut_z and rw < 0.20 and cw < 0.35:
            del_vs.append(v)
            continue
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


def strip_roger_floating_props_preserve_cutlass(arm: bpy.types.Object, lm: dict) -> None:
    """Surgically remove any floating pistol/scabbard/VFX prop vertices (`qiang_`, `eff_`, `leidian`, `particle`)
    on `roger_king.glb` while 100% preserving every single `wuqi_bone01_076` cutlass vertex!
    """
    H = lm["height"]
    cx = lm["cx"]
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        vgs = [g.name for g in obj.vertex_groups]
        wuqi_gi = vgs.index("wuqi_bone01_076") if "wuqi_bone01_076" in vgs else -1
        prop_gis = {
            i for i, nm in enumerate(vgs)
            if any(k in nm.lower() for k in ("qiang_", "eff_luojie", "leidian", "particle system"))
        }

        mw = obj.matrix_world
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active
        if dlay is None:
            bm.free()
            continue

        # Connected-component check so we nevertouch any island sharing vertices with `wuqi_bone01_076`!
        seen: set[int] = set()
        del_vs: list[bmesh.types.BMVert] = []
        for v in bm.verts:
            if v.index in seen:
                continue
            stack = [v]
            seen.add(v.index)
            comp: list[bmesh.types.BMVert] = []
            has_wuqi = False
            prop_w_sum = 0.0
            total_w_sum = 0.0
            while stack:
                cur = stack.pop()
                comp.append(cur)
                dv = cur[dlay]
                if wuqi_gi >= 0 and dv.get(wuqi_gi, 0.0) > 1e-4:
                    has_wuqi = True
                for gi, w in dv.items():
                    total_w_sum += w
                    if gi in prop_gis:
                        prop_w_sum += w
                for e in cur.link_edges:
                    ov = e.other_vert(cur)
                    if ov.index not in seen:
                        seen.add(ov.index)
                        stack.append(ov)
            if has_wuqi:
                continue
            # Remove disconnected gun/VFX prop islands or detached floating background cylinders far outside body+cape X span
            xs = [(mw @ cv.co).x for cv in comp]
            if (total_w_sum > 1e-4 and prop_w_sum / total_w_sum >= 0.45) or (
                min(xs) > cx + H * 0.48 or max(xs) < cx - H * 0.48
            ):
                del_vs.extend(comp)

        if del_vs and len(del_vs) < len(bm.verts):
            bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
            bm.to_mesh(obj.data)
            obj.data.update()
        bm.free()
    bpy.context.view_layer.update()


def sculpt_astralia_valkyrie_silhouette(arm: bpy.types.Object, lm: dict) -> None:
    """Transform Big Mom's wide caricature body (`Object_7`) and shoulder cloak (`Object_8`)
    into a tall, slender hourglass Valkyrie-Empress silhouette with sleek radially-contoured arms!
    (Runs right after `v7.taper_bloated_torso_mesh(arm, lm, waist_taper=0.52, chest_taper=0.74)`.)
    """
    H = lm["height"]
    cx = lm["cx"]
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)
    pelvis_z = lm["pelvis_pos"].z
    chest_z = lm["chest_pos"].z
    neck_z = lm["neck_pos"].z
    amw = arm.matrix_world

    # Build 3D bone segments for left & right arms so puffy balloon sleeves slim tightly around the true arm axes!
    arm_segs: dict[str, list[tuple[Vector, Vector]]] = {"l": [], "r": []}
    for side_k, b_keys in (
        ("l", ("l_arm_bone", "l_fore_bone", "l_hand_bone")),
        ("r", ("r_arm_bone", "r_fore_bone", "r_hand_bone")),
    ):
        pts_b = [amw @ arm.data.bones[lm[bk]].head_local for bk in b_keys if lm.get(bk) and lm[bk] in arm.data.bones]
        for p0, p1 in zip(pts_b, pts_b[1:]):
            if (p1 - p0).length > 1e-6:
                arm_segs[side_k].append((p0, p1))

    def _closest_on_segs(pt: Vector, segs: list[tuple[Vector, Vector]]) -> Vector:
        best_p = pt
        best_d = 1e18
        for a, b in segs:
            ab = b - a
            t = v7.clamp01((pt - a).dot(ab) / max(1e-8, ab.dot(ab)))
            proj = a + ab * t
            d = (pt - proj).length
            if d < best_d:
                best_d = d
                best_p = proj
        return best_p

    o7 = bpy.data.objects.get("Object_7")
    if o7 and o7.type == "MESH":
        vgs = [g.name.lower() for g in o7.vertex_groups]
        arm_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("arm", "fore", "clavicle"))}
        hand_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("hand", "palm", "finger"))}
        leg_foot_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("thigh", "leg", "calf", "foot", "heel", "toe"))}
        mw = o7.matrix_world
        inv = mw.inverted()
        max_arm_r = H * 0.023
        for v in o7.data.vertices:
            aw = sum(g.weight for g in v.groups if g.group in arm_gis)
            hw_h = sum(g.weight for g in v.groups if g.group in hand_gis)
            lfw = sum(g.weight for g in v.groups if g.group in leg_foot_gis)
            if hw_h > 0.35:
                continue
            wp = mw @ v.co
            if aw > 0.22:
                side_k = "l" if wp.x >= cx else "r"
                segs = arm_segs[side_k]
                if segs:
                    proj = _closest_on_segs(wp, segs)
                    radial = wp - proj
                    r_len = radial.length
                    if r_len > max_arm_r:
                        radial = radial * ((max_arm_r + (r_len - max_arm_r) * 0.14) / r_len)
                    wp_arm = proj + radial
                    # Smooth armpit blend so torso-to-shoulder transition never forms bat-wing webbing!
                    blend = v7.clamp01((aw - 0.22) / 0.38)
                    wp_tor = Vector((cx + (wp.x - cx) * 0.46, cy + (wp.y - cy) * 0.44, wp.z))
                    wp = wp_tor.lerp(wp_arm, blend)
                    v.co = inv @ wp
                    continue
            if lfw > 0.35:
                wp.x = cx + (wp.x - cx) * 0.62
                wp.y = cy + (wp.y - cy) * 0.62
                v.co = inv @ wp
                continue
            if wp.z <= neck_z + H * 0.02:
                if wp.z < pelvis_z - H * 0.05:
                    mul_x = 0.26
                    mul_y = 0.25
                elif wp.z <= chest_z:
                    t = v7.clamp01((wp.z - (pelvis_z - H * 0.05)) / max(1e-5, chest_z - (pelvis_z - H * 0.05)))
                    mul_x = 0.42 + 0.05 * t
                    mul_y = 0.40 + 0.05 * t
                else:
                    t = v7.clamp01((wp.z - chest_z) / max(1e-5, neck_z - chest_z))
                    mul_x = 0.47 + 0.06 * t
                    mul_y = 0.45 + 0.06 * t
                wp.x = cx + (wp.x - cx) * mul_x
                wp.y = cy + (wp.y - cy) * mul_y
                v.co = inv @ wp
        o7.data.update()

    # Slim `Object_8` into a narrow royal center-back ribbon cape behind her waist & spine (never behind outstretched arms!)
    o8 = bpy.data.objects.get("Object_8")
    if o8 and o8.type == "MESH":
        mw = o8.matrix_world
        inv = mw.inverted()
        back_sign = -lm["fwd_y"]
        for v in o8.data.vertices:
            wp = mw @ v.co
            wp.x = cx + (wp.x - cx) * 0.22
            if wp.z > chest_z:
                wp.z = chest_z + (wp.z - chest_z) * 0.45
            rel_front = (wp.y - cy) * lm["fwd_y"]
            if rel_front > -H * 0.022:
                wp.y = cy - lm["fwd_y"] * H * 0.022
            else:
                wp.y = cy + (wp.y - cy) * 0.52 + back_sign * H * 0.022
            v.co = inv @ wp
        o8.data.update()

    bpy.context.view_layer.update()


def sculpt_malphas_v_taper_torso(arm: bpy.types.Object, lm: dict) -> None:
    """Remove canon floating `juzu` bead bracelets and refine `Object_6` into a broad-shouldered V-taper warlord
    ribcage after `v7.taper_bloated_torso_mesh`! Leaves outer coats & shoulder fur broad and imposing!
    """
    o6 = bpy.data.objects.get("Object_6")
    if o6 is None or o6.type != "MESH":
        return
    H = lm["height"]
    cx = lm["cx"]
    pelvis_z = lm["pelvis_pos"].z
    chest_z = lm["chest_pos"].z
    neck_z = lm["neck_pos"].z
    cy = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)

    vgs = [g.name.lower() for g in o6.vertex_groups]
    juzu_gis = {i for i, nm in enumerate(vgs) if "juzu" in nm}
    limb_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in ("arm", "fore", "hand", "palm", "finger", "calf", "foot", "toe", "heel"))}

    if juzu_gis:
        bm = bmesh.new()
        bm.from_mesh(o6.data)
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active
        if dlay is not None:
            del_vs = [v for v in bm.verts if sum(w for gi, w in v[dlay].items() if gi in juzu_gis) >= 0.40]
            if del_vs and len(del_vs) < len(bm.verts):
                bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
                bm.to_mesh(o6.data)
                o6.data.update()
        bm.free()

    mw = o6.matrix_world
    inv = mw.inverted()
    for v in o6.data.vertices:
        if sum(g.weight for g in v.groups if g.group in limb_gis) > 0.32:
            continue
        wp = mw @ v.co
        if pelvis_z - H * 0.08 <= wp.z <= neck_z:
            t = v7.clamp01((wp.z - pelvis_z) / max(1e-5, chest_z + H * 0.06 - pelvis_z))
            max_rx = H * (0.094 + 0.050 * (t ** 0.9))
            max_ry = H * (0.072 + 0.034 * (t ** 0.9))
            dx = wp.x - cx
            dy = wp.y - cy
            if abs(dx) > max_rx:
                wp.x = cx + math.copysign(max_rx + (abs(dx) - max_rx) * 0.18, dx)
            if abs(dy) > max_ry:
                wp.y = cy + math.copysign(max_ry + (abs(dy) - max_ry) * 0.16, dy)
            v.co = inv @ wp
    o6.data.update()
    bpy.context.view_layer.update()


def clean_drakonis_shimenawa_and_apron(arm: bpy.types.Object, lm: dict) -> None:
    """Remove canon Shinto `shide` paper tassels and tuck `leg_sup` waist-apron flaps slightly inward on
    `kaido_base` / `kaido_hybrid` (`Object_6`) so they sit cleanly inside `Orig_*_BattleSkirt` in `Idle` pose!
    """
    o6 = bpy.data.objects.get("Object_6")
    if o6 is None or o6.type != "MESH":
        return
    vgs = [g.name.lower() for g in o6.vertex_groups]
    shide_gis = {i for i, nm in enumerate(vgs) if "shide" in nm}
    apron_gis = {i for i, nm in enumerate(vgs) if "leg_sup" in nm}
    if not shide_gis and not apron_gis:
        return

    cx = lm["cx"]
    cy = lm["pelvis_pos"].y
    mw = o6.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(o6.data)
    bm.verts.ensure_lookup_table()
    dlay = bm.verts.layers.deform.active
    if dlay is not None:
        del_vs = []
        for v in bm.verts:
            dv = v[dlay]
            sw = sum(w for gi, w in dv.items() if gi in shide_gis)
            aw = sum(w for gi, w in dv.items() if gi in apron_gis)
            if sw >= 0.45:
                del_vs.append(v)
            elif aw >= 0.35:
                wp = mw @ v.co
                wp.x = cx + (wp.x - cx) * (1.0 - 0.30 * min(1.0, aw))
                wp.y = cy + (wp.y - cy) * (1.0 - 0.34 * min(1.0, aw))
                v.co = inv @ wp
        if del_vs and len(del_vs) < len(bm.verts):
            bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
        bm.to_mesh(o6.data)
        o6.data.update()
    bm.free()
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
    """Create a temporary rigged anatomical ribcage-to-thigh guide mesh so `v7.attach_3d_torso_cuirass_and_pauldrons`
    and `v7.attach_3d_waist_tassets_and_battle_skirt` contour-fit a sleek heroic V-taper instead of wrapping over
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
        if z <= z_pel:
            sp_x = lm["pelvis_pos"].x
            sp_y = lm["pelvis_pos"].y
            rx = H * rx_waist_ratio * 0.96
            ry = H * ry_waist_ratio * 0.96
        elif z <= z_ch:
            u = v7.clamp01((z - z_pel) / max(1e-5, z_ch - z_pel))
            sp_x = lm["pelvis_pos"].x + (lm["chest_pos"].x - lm["pelvis_pos"].x) * u
            sp_y = lm["pelvis_pos"].y + (lm["chest_pos"].y - lm["pelvis_pos"].y) * u
            rx = H * (rx_waist_ratio + (rx_chest_ratio - rx_waist_ratio) * (u ** 0.9))
            ry = H * (ry_waist_ratio + (ry_chest_ratio - ry_waist_ratio) * (u ** 0.9))
        else:
            u = v7.clamp01((z - z_ch) / max(1e-5, z1 - z_ch))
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

    tmp_mat = v7.make_solid_mat("Orig_TmpProxyMat", "#111827")
    proxy = v7.create_mesh_in_armature("BodyTorsoGuideProxy", bm, arm, tmp_mat, smooth=True)

    pel_bn = lm["pelvis_bone"]
    bel_bn = lm["belly_bone"]
    ch_bn = lm["chest_bone"]
    lt_bn = lm.get("l_thigh_bone") or pel_bn
    rt_bn = lm.get("r_thigh_bone") or pel_bn

    def _wfn(wp: Vector, _vi: int) -> dict[str, float]:
        if wp.z < z_pel - H * 0.02:
            t_leg = v7.clamp01(((z_pel - H * 0.02) - wp.z) / max(1e-5, H * 0.18))
            is_left = (wp.x < lm["cx"]) if fwd_y > 0 else (wp.x >= lm["cx"])
            leg_b = lt_bn if is_left else rt_bn
            return {pel_bn: 1.0 - 0.72 * t_leg, leg_b: 0.72 * t_leg}
        if wp.z < 0.5 * (z_pel + z_ch):
            t = v7.clamp01((wp.z - z_pel) / max(1e-5, 0.5 * (z_ch - z_pel)))
            return {pel_bn: 1.0 - t, bel_bn: t}
        t = v7.clamp01((wp.z - 0.5 * (z_pel + z_ch)) / max(1e-5, 0.5 * (z_ch - z_pel)))
        return {bel_bn: 1.0 - t, ch_bn: t}

    v7.assign_analytic_weights(proxy, _wfn)
    return proxy


def extend_boots_over_sandal_toes(arm: bpy.types.Object, lm: dict, slug: str, armor_hex: str, accent_hex: str) -> None:
    """Extend armored sabaton toe-caps all the way over `LFoot_Toe`/`RFoot_Toe` so canon sandals are 100% covered!"""
    H = lm["height"]
    amw = arm.matrix_world
    fwd_y = lm["fwd_y"]
    armor_mat = bpy.data.materials.get(f"Orig_{slug}_LimbAtlasMat") or v7.make_solid_mat(f"Orig_{slug}_SabatonArmor", armor_hex, roughness=0.52, metallic=0.22)
    acc_mat = bpy.data.materials.get(f"Orig_{slug}_LimbTrim") or v7.make_solid_mat(f"Orig_{slug}_SabatonAcc", accent_hex, roughness=0.58)

    for side, toe_pats, fbn in (
        ("L", ["LFoot_Toe", "Bip001 L Toe0", "Toe_L"], lm.get("l_foot_bone")),
        ("R", ["RFoot_Toe", "Bip001 R Toe0", "Toe_R"], lm.get("r_foot_bone")),
    ):
        tbn = v7.find_bone_ci(arm, toe_pats, fbn) or fbn
        if not tbn or tbn not in arm.data.bones:
            continue
        tb = arm.data.bones[tbn]
        th = amw @ tb.head_local
        fc = Vector((th.x, th.y + fwd_y * H * 0.020, max(lm["bbox_min"].z + H * 0.020, th.z + H * 0.004)))
        bm_s = bmesh.new()
        uv_s = bm_s.loops.layers.uv.new("UVMap")
        v7.add_ellipsoid(bm_s, fc, Vector((H * 0.040, H * 0.062, H * 0.026)), u_seg=14, v_seg=10)
        v7.apply_uv_box_project(bm_s, uv_s, 0.52, 0.52, 0.98, 0.98)
        so = v7.create_mesh_in_armature(f"Orig_{slug}_SabatonFront{side}", bm_s, arm, armor_mat, smooth=True)
        v7.assign_single_bone_weight(so, tbn)

        bm_c = bmesh.new()
        v7.add_ellipsoid(bm_c, fc + Vector((0, fwd_y * H * 0.014, H * 0.008)), Vector((H * 0.030, H * 0.042, H * 0.018)), u_seg=12, v_seg=8)
        co = v7.create_mesh_in_armature(f"Orig_{slug}_SabatonCrest{side}", bm_c, arm, acc_mat, smooth=True)
        v7.assign_single_bone_weight(co, tbn)


def poly_uv_mask_for_vgs(
    objs: list[bpy.types.Object],
    vg_substrs: tuple[str, ...],
    w: int,
    h: int,
    grow: int = 2,
    thresh: float = 0.35,
) -> np.ndarray | None:
    """Pure-NumPy exact UV triangle rasterizer (`(h, w)` in top-down coords) for triangles weighted to `vg_substrs`.
    Runs directly inside Blender Python (zero PIL dependency!), avoids `1.0 % 1.0 == 0.0` seam-wrapping bugs,
    and eliminates bounding-box bleed onto adjacent UV islands!
    """
    subs_low = tuple(s.lower() for s in vg_substrs)
    match_all = any(s == "" for s in subs_low)
    out = np.zeros((h, w), dtype=bool)
    any_hit = False

    for obj in objs:
        if obj is None or obj.type != "MESH" or obj.data.uv_layers.active is None:
            continue
        vgs = [g.name.lower() for g in obj.vertex_groups]
        target_gis = set(range(len(vgs))) if match_all else {i for i, nm in enumerate(vgs) if any(sub in nm for sub in subs_low)}
        if not match_all and not target_gis:
            continue
        me = obj.data
        me.calc_loop_triangles()
        uv_data = me.uv_layers.active.data
        verts = me.vertices
        for tri in me.loop_triangles:
            if not match_all:
                if not any(sum(g.weight for g in verts[vi].groups if g.group in target_gis) >= thresh for vi in tri.vertices):
                    continue
            raw_uv = [(float(uv_data[li].uv.x), float(uv_data[li].uv.y)) for li in tri.loops]
            # Shift UDIM tile as a whole triangle so `u=1.0` NEVER wraps to `u=0.0`!
            cu = (raw_uv[0][0] + raw_uv[1][0] + raw_uv[2][0]) / 3.0
            cv = (raw_uv[0][1] + raw_uv[1][1] + raw_uv[2][1]) / 3.0
            off_u = math.floor(cu) if (cu < 0.0 or cu > 1.0) else 0.0
            off_v = math.floor(cv) if (cv < 0.0 or cv > 1.0) else 0.0
            ax = max(0.0, min(float(w - 1), (raw_uv[0][0] - off_u) * (w - 1)))
            ay = max(0.0, min(float(h - 1), (1.0 - (raw_uv[0][1] - off_v)) * (h - 1)))
            bx = max(0.0, min(float(w - 1), (raw_uv[1][0] - off_u) * (w - 1)))
            by = max(0.0, min(float(h - 1), (1.0 - (raw_uv[1][1] - off_v)) * (h - 1)))
            cx_p = max(0.0, min(float(w - 1), (raw_uv[2][0] - off_u) * (w - 1)))
            cy_p = max(0.0, min(float(h - 1), (1.0 - (raw_uv[2][1] - off_v)) * (h - 1)))

            if (max(ax, bx, cx_p) - min(ax, bx, cx_p)) > w * 0.48 or (max(ay, by, cy_p) - min(ay, by, cy_p)) > h * 0.48:
                continue

            x0 = max(0, int(math.floor(min(ax, bx, cx_p))))
            x1 = min(w - 1, int(math.ceil(max(ax, bx, cx_p))))
            y0 = max(0, int(math.floor(min(ay, by, cy_p))))
            y1 = min(h - 1, int(math.ceil(max(ay, by, cy_p))))
            if x1 < x0 or y1 < y0:
                continue

            yy, xx = np.mgrid[y0 : y1 + 1, x0 : x1 + 1]
            e0 = (bx - ax) * (yy - ay) - (by - ay) * (xx - ax)
            e1 = (cx_p - bx) * (yy - by) - (cy_p - by) * (xx - bx)
            e2 = (ax - cx_p) * (yy - cy_p) - (ay - cy_p) * (xx - cx_p)
            inside = ((e0 >= -0.75) & (e1 >= -0.75) & (e2 >= -0.75)) | ((e0 <= 0.75) & (e1 <= 0.75) & (e2 <= 0.75))
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
            any_hit = True

    if not any_hit or not out.any():
        return None
    if grow > 0:
        pad = np.pad(out, grow, mode="edge")
        dil = np.zeros_like(out)
        for dy in range(2 * grow + 1):
            for dx in range(2 * grow + 1):
                dil |= pad[dy : dy + h, dx : dx + w]
        out = dil
    return out


def wipe_mesh_zone_uv_patterns(
    work_dir: str,
    prefix: str,
    zone_rules: list[tuple[list[str], tuple[str, ...], str]],
) -> None:
    """Surgically wipe floral pants, spotted shorts, bare sandals, feathered cloaks, or coat back symbols in UV space
    into crisp smooth AO-shaded cel-solid materials using exact polygon UV masks!
    """
    os.makedirs(work_dir, exist_ok=True)
    # Allow post-processing `orig_v7_wiped_*` and `orig_{prefix}_tex_*` body albedos while protecting normal/ORM maps!
    skip_imgs = collect_protected_non_albedo_images(skip_orig_generated=False)
    W = 1024

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.name in skip_imgs:
            continue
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
            m_arr = poly_uv_mask_for_vgs(cand_objs, vg_subs, W, W, grow=2)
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

        v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize(({W}, {W}), Image.LANCZOS)
ao = np.clip(np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(42)), dtype=np.float32) / 255.0, 0.42, 1.0)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3].copy()
alpha = arr[..., 3:4]
sh = (0.78 + 0.30 * ao)[..., None]

for mp, fhex in {masks_and_cols!r}:
    m = np.load(mp)
    mf = (np.asarray(Image.fromarray((m.astype(np.uint8) * 255), "L").filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32) / 255.0)[..., None]
    h = fhex.lstrip("#")
    col = np.array([int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0], dtype=np.float32)[None, None, :]
    solid = np.clip(col * sh, 0.0, 1.0)
    rgb = rgb * (1.0 - mf) + solid * mf

res = np.concatenate([np.clip(rgb, 0.0, 1.0), alpha], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({tmp_dst!r})
""")
        new_img = v7.load_packed_image(tmp_dst, f"orig_{prefix}_zoned_{idx}")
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

        v7.run_pil(f"""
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

        new_img = v7.load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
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
                            nd.inputs["Base Color"].default_value = v7.hex_lin(b_hex)
                        nd.inputs["Roughness"].default_value = rough
                        nd.inputs["Metallic"].default_value = metal
                        if e_hex and e_str > 0.0 and "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = v7.hex_lin(e_hex)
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
                    nd.inputs["Emission Color"].default_value = v7.hex_lin(emit_hex)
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


def render_v7_batch_f_qa_preview(glb_path: str, out_png: str, is_dragon: bool = False, samples: int = 16) -> None:
    """Studio v7 `Idle`-Pose + Inset Face/Head-Closeup 3D Cycles QA Card (`520x640`),
    with pose-aware core-body framing (handles 3m halberds/dragon tails & 35m colossal dragons cleanly!).
    """
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)
    v7.setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    fwd_y = -1.0
    head_bn = None
    chest_bn = None
    pelvis_bn = None
    H_rest = 2.0
    if arm is not None:
        lm_qa = v7.discover_v7_landmarks(arm)
        fwd_y = lm_qa["fwd_y"]
        head_bn = lm_qa["head_bone"]
        chest_bn = lm_qa["chest_bone"]
        pelvis_bn = lm_qa["pelvis_bone"]
        H_rest = lm_qa["height"]
        v7.activate_best_idle_pose(arm)
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower() and len(o.data.vertices) > 0]
    pts: list[Vector] = []
    body_only_pts: list[Vector] = []
    face_pts: list[Vector] = []
    skull_pts: list[Vector] = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        opos = [mw @ v.co for v in me.vertices]
        pts.extend(opos)
        nl = o.name.lower()
        if not any(wk in nl for wk in ("wpn", "weapon", "sword")):
            body_only_pts.extend(opos)
        if "_animeface" in nl:
            face_pts.extend(opos)
        elif "_innerskull" in nl:
            skull_pts.extend(opos)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    H = max(1e-4, mx.z - mn.z)
    W = max(1e-4, mx.x - mn.x)
    D = max(1e-4, mx.y - mn.y)

    face_tgt: Vector | None = None
    face_dist: float = 1.0
    cam_fwd_xy = Vector((0.0, fwd_y))  # Direction from character toward camera
    face_fwd_xy = Vector((0.0, fwd_y))

    if face_pts and skull_pts:
        fc = sum(face_pts, Vector((0, 0, 0))) / len(face_pts)
        sc_p = sum(skull_pts, Vector((0, 0, 0))) / len(skull_pts)
        dv_f = Vector((fc.x - sc_p.x, fc.y - sc_p.y))
        if dv_f.length > 1e-6:
            face_fwd_xy = dv_f.normalized()
            # Blend actual posed face direction with nominal `fwd_y` for natural 3/4 front camera!
            bl = Vector((face_fwd_xy.x * 0.65, face_fwd_xy.y * 0.65 + fwd_y * 0.35))
            if bl.length > 1e-6:
                cam_fwd_xy = bl.normalized()

    if is_dragon:
        front_y_cut = mn.y + D * 0.38
        f_pts = [p for p in pts if p.y <= front_y_cut]
        if len(f_pts) < 60:
            f_pts = pts
        f_mn = Vector((min(p.x for p in f_pts), min(p.y for p in f_pts), min(p.z for p in f_pts)))
        f_mx = Vector((max(p.x for p in f_pts), max(p.y for p in f_pts), max(p.z for p in f_pts)))
        span = max(f_mx.z - f_mn.z, (f_mx.x - f_mn.x) * 0.88, (f_mx.y - f_mn.y) * 0.58)
        tgt = Vector((0.5 * (f_mn.x + f_mx.x), 0.5 * (f_mn.y + f_mx.y), 0.5 * (f_mn.z + f_mx.z)))
        dist = span * 1.24
        cam_fwd_xy = Vector((-0.46, -0.89)).normalized()
        loc = Vector((tgt.x + cam_fwd_xy.x * dist, tgt.y + cam_fwd_xy.y * dist, tgt.z + span * 0.16))
        snout_cut = mn.y + D * 0.20
        s_pts = [p for p in pts if p.y <= snout_cut]
        if len(s_pts) >= 40:
            s_mn = Vector((min(p.x for p in s_pts), min(p.y for p in s_pts), min(p.z for p in s_pts)))
            s_mx = Vector((max(p.x for p in s_pts), max(p.y for p in s_pts), max(p.z for p in s_pts)))
            s_span = max(1e-4, s_mx.z - s_mn.z, (s_mx.x - s_mn.x) * 0.82)
            face_tgt = Vector((0.5 * (s_mn.x + s_mx.x), 0.5 * (s_mn.y + s_mx.y), 0.5 * (s_mn.z + s_mx.z)))
            face_dist = s_span * 1.15
    else:
        src_c = body_only_pts if len(body_only_pts) >= 60 else pts
        if arm is not None and chest_bn in arm.pose.bones and pelvis_bn in arm.pose.bones:
            if arm.data.pose_position == "POSE":
                p_ch = arm.matrix_world @ arm.pose.bones[chest_bn].head
                p_pl = arm.matrix_world @ arm.pose.bones[pelvis_bn].head
            else:
                p_ch = arm.matrix_world @ arm.data.bones[chest_bn].head_local
                p_pl = arm.matrix_world @ arm.data.bones[pelvis_bn].head_local
            cx_b = 0.5 * (p_ch.x + p_pl.x)
            cy_b = 0.5 * (p_ch.y + p_pl.y)
            core_pts = [
                p for p in src_c
                if abs(p.x - cx_b) <= H_rest * 0.56 and abs(p.y - cy_b) <= H_rest * 0.56
            ]
            if len(core_pts) >= 40:
                c_mn = Vector((min(p.x for p in core_pts), min(p.y for p in core_pts), min(p.z for p in core_pts)))
                c_mx = Vector((max(p.x for p in core_pts), max(p.y for p in core_pts), max(p.z for p in core_pts)))
                Hc = max(1e-4, c_mx.z - c_mn.z)
                Wc = max(1e-4, c_mx.x - c_mn.x)
                span = max(Hc, Wc * 0.90)
                tgt = Vector((0.5 * (cx_b + 0.5 * (c_mn.x + c_mx.x)), 0.5 * (cy_b + 0.5 * (c_mn.y + c_mx.y)), c_mn.z + Hc * 0.52))
            else:
                span = max(H, W * 0.85)
                tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.52))
        else:
            span = max(H, W * 0.85, D * 0.72)
            tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.52))
        dist = span * 1.44
        # Slight 14-degree 3/4 rotation around `cam_fwd_xy`
        ang34 = math.radians(14.0)
        ca34, sa34 = math.cos(ang34), math.sin(ang34)
        dir34 = Vector((cam_fwd_xy.x * ca34 - cam_fwd_xy.y * sa34, cam_fwd_xy.x * sa34 + cam_fwd_xy.y * ca34))
        loc = Vector((tgt.x + dir34.x * dist, tgt.y + dir34.y * dist, tgt.z + span * 0.06))

        if face_pts:
            fc = sum(face_pts, Vector((0, 0, 0))) / len(face_pts)
            face_tgt = Vector((fc.x, fc.y, fc.z + H_rest * 0.012))
            face_dist = H_rest * 0.40
        elif arm is not None and head_bn and head_bn in arm.pose.bones:
            hp = (
                arm.matrix_world @ arm.pose.bones[head_bn].head
                if arm.data.pose_position == "POSE"
                else arm.matrix_world @ arm.data.bones[head_bn].head_local
            )
            face_tgt = Vector((hp.x, hp.y, hp.z + H_rest * 0.035))
            face_dist = H_rest * 0.42

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 2
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = False
    sc.render.resolution_x = 520
    sc.render.resolution_y = 640
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("QAWorldV7F")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.055, 0.070, 0.115, 1.0)
    bg.inputs[1].default_value = 0.85
    sc.world = world

    r_xy = Vector((-cam_fwd_xy.y, cam_fwd_xy.x))
    scale_e = max(1e-6, (dist / 2.2) ** 2)
    for nm, off, en, col in (
        ("Key", Vector(((cam_fwd_xy.x * 1.10 + r_xy.x * 0.65) * dist, (cam_fwd_xy.y * 1.10 + r_xy.y * 0.65) * dist, span * 0.52)), 215.0 * scale_e, (1.0, 0.97, 0.93)),
        ("Fill", Vector(((cam_fwd_xy.x * 0.80 - r_xy.x * 0.85) * dist, (cam_fwd_xy.y * 0.80 - r_xy.y * 0.85) * dist, span * 0.16)), 115.0 * scale_e, (0.82, 0.91, 1.0)),
        ("Rim", Vector(((-cam_fwd_xy.x * 0.92 - r_xy.x * 0.50) * dist, (-cam_fwd_xy.y * 0.92 - r_xy.y * 0.50) * dist, span * 0.48)), 195.0 * scale_e, (0.98, 0.78, 0.56)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.size = max(1e-4, dist * 0.85)
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = tgt + off
        lo.rotation_euler = (tgt - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("QACamV7F")
    cam_d.lens = 52.0
    cam_d.clip_start = max(1e-5, dist * 0.02)
    cam_d.clip_end = max(100.0, dist * 50.0)
    cam = bpy.data.objects.new("QACamV7F", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    full_tmp = out_png + ".full.png"
    face_tmp = out_png + ".face.png"
    sc.render.filepath = full_tmp
    bpy.ops.render.render(write_still=True)

    has_face_inset = False
    if face_tgt is not None:
        if is_dragon:
            f_loc = Vector((face_tgt.x - face_dist * 0.42, face_tgt.y - face_dist * 0.92, face_tgt.z + face_dist * 0.12))
        else:
            ang_f = math.radians(10.0)
            fd_dir = Vector((face_fwd_xy.x * math.cos(ang_f) - face_fwd_xy.y * math.sin(ang_f), face_fwd_xy.x * math.sin(ang_f) + face_fwd_xy.y * math.cos(ang_f)))
            f_loc = Vector((face_tgt.x + fd_dir.x * face_dist, face_tgt.y + fd_dir.y * face_dist, face_tgt.z + H_rest * 0.02))
        cam_d.clip_start = max(1e-5, face_dist * 0.02)
        cam.location = f_loc
        cam.rotation_euler = (face_tgt - f_loc).to_track_quat("-Z", "Y").to_euler()
        sc.render.resolution_x = 196
        sc.render.resolution_y = 196
        sc.render.filepath = face_tmp
        bpy.ops.render.render(write_still=True)
        has_face_inset = True

    if has_face_inset and os.path.exists(face_tmp):
        v7.run_pil(f"""
from PIL import Image, ImageDraw
full_im = Image.open({full_tmp!r}).convert("RGBA")
face_im = Image.open({face_tmp!r}).convert("RGBA").resize((168, 168), Image.LANCZOS)
dr = ImageDraw.Draw(full_im)
ix, iy = full_im.width - 178, 10
dr.rounded_rectangle([ix - 3, iy - 3, ix + 170, iy + 170], radius=12, fill=(14, 18, 30, 240), outline=(245, 158, 11, 235), width=2)
mask = Image.new("L", (168, 168), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, 167, 167], radius=10, fill=255)
full_im.paste(face_im, (ix, iy), mask)
full_im.convert("RGB").save({out_png!r})
""")
        for tp in (full_tmp, face_tmp):
            if os.path.exists(tp):
                os.remove(tp)
    else:
        os.replace(full_tmp, out_png)


# =============================================================================
# 22 Batch F Deliverable Specifications
# =============================================================================

BATCH_F_SPECS: list[dict] = [
    # -------------------------------------------------------------------------
    # HEROES & FORMS (`public/models/heroes_orig/` — 16 GLBs)
    # -------------------------------------------------------------------------

    # 1. `kaido_base.glb` -> Drakonis (Dragon-Scale Warlord)
    {
        "slug": "kaido_base",
        "label": "1. Drakonis (Dragon Warlord)",
        "src_glb": "kaido_base.glb",
        "out_glb": "public/models/heroes_orig/kaido_base.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10", "object_11"),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.64, 0.80),
        "malphas_v_taper": True,
        "clean_drakonis_apron": True,
        "wipe_patterns": True,
        "zone_wipes": [
            (["Object_7"], ("",), "#0f172a"),
            (["Object_6"], ("leg_sup", "lleg_", "rleg_"), "#111827"),
        ],
        "primary_hex": "#0284c7",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "preserve_skin": True,
        "cuirass_hex": "#1e3a5f",
        "cuirass_style": "dragon_warlord_plate",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.15,
        "eye_hex": "#f59e0b",
        "pupil_style": "dragon_slit",
        "expression": "stern",
        "mark_kind": "dragon_scales",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "delete_old_weapon": True,
    },

    # 2. `kaido_hybrid.glb` -> Drakonis (Azure-Dragon Hybrid Warlord)
    {
        "slug": "kaido_hybrid",
        "label": "2. Drakonis (Hybrid Warlord)",
        "src_glb": "kaido_hybrid.glb",
        "out_glb": "public/models/heroes_orig/kaido_hybrid.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_13"),
        "skip_cape_for_armor": ("Object_8",),
        "taper_torso": (0.72, 0.86),
        "malphas_v_taper": True,
        "clean_drakonis_apron": True,
        "wipe_patterns": True,
        "zone_wipes": [
            (["Object_8"], ("",), "#0f172a"),
        ],
        "primary_hex": "#0284c7",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "cuirass_hex": "#0c4a6e",
        "cuirass_style": "dragon_warlord_plate",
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
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.28,
        "bladed_fins": True,
        "weapon_kind": "star_halberd",
        "delete_old_weapon": True,
    },

    # 3. `kaido_dragon.glb` -> Drakonis (Colossal Eastern Sky-Dragon)
    {
        "slug": "kaido_dragon",
        "label": "3. Drakonis (Sky-Dragon)",
        "src_glb": "kaido_dragon.glb",
        "out_glb": "public/models/heroes_orig/kaido_dragon.glb",
        "is_outfit": False,
        "is_dragon": True,
        "use_v7_restyle": True,
        "primary_hex": "#0284c7",
        "secondary_hex": "#e2e8f0",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "dragon_sheen": ("#38bdf8", 0.14, 0.85),
    },

    # 4. `kaido_flamedragon.glb` -> Drakonis (Solar Magma Sky-Dragon)
    {
        "slug": "kaido_flamedragon",
        "label": "4. Drakonis (Magma-Dragon)",
        "src_glb": "kaido_flamedragon.glb",
        "out_glb": "public/models/heroes_orig/kaido_flamedragon.glb",
        "is_outfit": False,
        "is_dragon": True,
        "use_v7_restyle": True,
        "primary_hex": "#f97316",
        "secondary_hex": "#dc2626",
        "accent_hex": "#fef08a",
        "preserve_skin": False,
        "dragon_sheen": ("#f97316", 0.36, 1.25),
    },

    # 5. `bigmom_soul.glb` -> Astralia (Regal Eclipse Sorceress-Empress)
    {
        "slug": "bigmom_soul",
        "label": "5. Astralia (Eclipse Empress)",
        "src_glb": "bigmom_soul.glb",
        "out_glb": "public/models/heroes_orig/bigmom_soul.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_12", "object_13"),
        "rediscover_head_after_strip": True,
        "taper_torso": (0.52, 0.74),
        "valkyrie_sculpt": True,
        "torso_proxy": (0.092, 0.118, 0.068, 0.088, 0.0),
        "astralia_aligned_boots": True,
        "wipe_patterns": True,
        "zone_wipes": [
            (["Object_7", "Object_14", "Object_17"], ("larm_", "rarm_", "lhand_", "rhand_"), "#f5dcd0"),
            (["Object_8"], ("",), "#1e1b4b"),
        ],
        "primary_hex": "#6b21a8",
        "secondary_hex": "#1e1b4b",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "cuirass_hex": "#9333ea",
        "cuirass_style": "valkyrie_corset_mantle",
        "glow_hex": "#c084fc",
        "archetype": "female",
        "eye_hex": "#f59e0b",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#fae8e0",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#94a3b8",
        "hair_tip_hex": "#d8b4fe",
        "headgear": "star_diadem",
        "skirt_len_ratio": 0.38,
    },

    # 6. `bigmom_awakened.glb` -> Astralia (Awakened Eclipse Goddess)
    {
        "slug": "bigmom_awakened",
        "label": "6. Astralia (Awakened Goddess)",
        "src_glb": "bigmom_awakened.glb",
        "out_glb": "public/models/heroes_orig/bigmom_awakened.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_11", "object_12", "object_13", "hair_prometheus_flames"),
        "rediscover_head_after_strip": True,
        "taper_torso": (0.52, 0.74),
        "valkyrie_sculpt": True,
        "torso_proxy": (0.092, 0.118, 0.068, 0.088, 0.0),
        "astralia_aligned_boots": True,
        "wipe_patterns": True,
        "zone_wipes": [
            (["Object_7", "Object_14", "Object_17"], ("larm_", "rarm_", "lhand_", "rhand_"), "#f5dcd0"),
            (["Object_8"], ("",), "#1e1b4b"),
        ],
        "primary_hex": "#86198f",
        "secondary_hex": "#170f2e",
        "accent_hex": "#fde047",
        "preserve_skin": False,
        "solid_mats": {
            "solar_flame": ("#fde047", 0.30, 0.0, "#e879f9", 1.85),
            "cognac_napoleon_weapon": ("#fde047", 0.35, 0.65, "#f59e0b", 0.45),
        },
        "cuirass_hex": "#c026d3",
        "cuirass_style": "valkyrie_corset_mantle",
        "glow_hex": "#e879f9",
        "archetype": "female",
        "eye_hex": "#fde047",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#fae8e0",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#a21caf",
        "hair_tip_hex": "#fde047",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.38,
    },

    # 7. `loki_base.glb` -> Valen (Jotun Black-Thunder Prince)
    {
        "slug": "loki_base",
        "label": "7. Valen (Black-Thunder)",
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
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "smirk",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#7dd3fc",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.26,
    },

    # 8. `loki_ragnir.glb` -> Valen (Thunder Warhammer Unchained)
    {
        "slug": "loki_ragnir",
        "label": "8. Valen (Ragnir Unchained)",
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
        "cuirass_hex": "#0c4a6e",
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "fierce_grin",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#38bdf8",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.26,
        "bladed_fins": True,
    },

    # 9. `loki_hybrid.glb` -> Valen (Abyssal Wyvern-God Hybrid)
    {
        "slug": "loki_hybrid",
        "label": "9. Valen (Wyvern Hybrid)",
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
        "cuirass_hex": "#0c4a6e",
        "cuirass_style": "vanguard_open_coat",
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
        "skirt_len_ratio": 0.24,
        "bladed_fins": True,
    },

    # 10. `loki_dragon.glb` -> Valen (Colossal Abyssal Wyvern Dragon)
    {
        "slug": "loki_dragon",
        "label": "10. Valen (Abyssal Wyvern)",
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

    # 11. `shanks_crimson.glb` -> Valerius (Scarlet-Blade Emperor)
    {
        "slug": "shanks_crimson",
        "label": "11. Valerius (Scarlet Emperor)",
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
        "darken_white_cloth_hex": "#1e293b",
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.0,
        "eye_hex": "#f59e0b",
        "expression": "smirk",
        "mark_kind": "star_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "bishonen_side_sweep",
        "hair_root_hex": "#7f1d1d",
        "hair_tip_hex": "#ef4444",
        "headgear": "star_diadem",
        "skirt_len_ratio": 0.26,
    },

    # 12. `whitebeard_quake.glb` -> Atlas (Sky-Quake Titan-King)
    {
        "slug": "whitebeard_quake",
        "label": "12. Atlas (Sky-Quake Titan)",
        "src_glb": "whitebeard_quake.glb",
        "out_glb": "public/models/heroes_orig/whitebeard_quake.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.68, 0.74),
        "malphas_v_taper": True,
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
        "cuirass_hex": "#f1f5f9",
        "cuirass_style": "paladin_winged_cuirass",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.18,
        "eye_hex": "#38bdf8",
        "expression": "stern",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#e0f2fe",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.28,
        "weapon_kind": "star_halberd",
        "delete_old_weapon": True,
    },

    # 13. `blackbeard_yonko.glb` -> Malphas (Void-Eclipse Tyrant)
    {
        "slug": "blackbeard_yonko",
        "label": "13. Malphas (Void Tyrant)",
        "src_glb": "blackbeard_yonko.glb",
        "out_glb": "public/models/heroes_orig/blackbeard_yonko.glb",
        "is_outfit": False,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7", "YonkoAddons"),
        "taper_torso": (0.62, 0.84),
        "malphas_v_taper": True,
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
        "cuirass_hex": "#2e1065",
        "cuirass_style": "dragon_warlord_plate",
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

    # 14. `rayleigh_dark.glb` -> Silvanus (Silver-Eclipse Grandmaster)
    {
        "slug": "rayleigh_dark",
        "label": "14. Silvanus (Grandmaster)",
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
        "cuirass_hex": "#1e3a8a",
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.04,
        "eye_hex": "#fbbf24",
        "expression": "smirk",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#f8fafc",
        "headgear": "none",
        "skirt_len_ratio": 0.26,
    },

    # 15. `rayleigh_haki.glb` -> Silvanus (Awakened Triple Sovereign Aura)
    {
        "slug": "rayleigh_haki",
        "label": "15. Silvanus (Awakened Aura)",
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
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#ef4444",
        "archetype": "male",
        "jaw_width": 1.04,
        "eye_hex": "#fde047",
        "pupil_style": "ringed",
        "expression": "smirk",
        "beard_style": "regal_knight_beard",
        "mark_kind": "none",
        "hair_style": "high_samurai_ponytail",
        "hair_root_hex": "#94a3b8",
        "hair_tip_hex": "#fef08a",
        "headgear": "none",
        "skirt_len_ratio": 0.26,
        "bladed_fins": True,
    },

    # 16. `roger_king.glb` -> Aurelion (Supreme Sea Sovereign) (preserves `wuqi_bone01_076` 100%!)
    {
        "slug": "roger_king",
        "label": "16. Aurelion (Sea Sovereign)",
        "src_glb": "roger_king.glb",
        "out_glb": "public/models/heroes_orig/roger_king.glb",
        "is_outfit": False,
        "is_dragon": False,
        "verify_wuqi_076": True,
        "strip_roger_props": True,
        "skip_cape_for_armor": ("Object_13",),
        "skip_all_bracers": True,
        "wipe_patterns": True,
        "primary_hex": "#b91c1c",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": True,
        "cuirass_hex": "#7f1d1d",
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#f59e0b",
        "archetype": "male",
        "jaw_width": 1.08,
        "eye_hex": "#f59e0b",
        "expression": "fierce_grin",
        "beard_style": "regal_knight_beard",
        "mark_kind": "forehead_diamond",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#111827",
        "hair_tip_hex": "#dc2626",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.24,
    },

    # -------------------------------------------------------------------------
    # OUTFITS (`public/models/outfits_orig/` — 6 GLBs)
    # -------------------------------------------------------------------------

    # 17. `loki_elbaf_prince.glb` -> Valen Royal Frost-Prince
    {
        "slug": "loki_elbaf_prince",
        "label": "17. Valen (Royal Frost-Prince)",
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
        "cuirass_style": "vanguard_open_coat",
        "glow_hex": "#38bdf8",
        "archetype": "male",
        "jaw_width": 1.14,
        "eye_hex": "#38bdf8",
        "pupil_style": "ringed",
        "expression": "smirk",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane",
        "hair_root_hex": "#64748b",
        "hair_tip_hex": "#bae6fd",
        "headgear": "dragon_horns",
        "skirt_len_ratio": 0.26,
    },

    # 18. `loki_golden_jotun.glb` -> Valen Golden Sun-Jotun
    {
        "slug": "loki_golden_jotun",
        "label": "18. Valen (Golden Sun-Jotun)",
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
        "cuirass_style": "vanguard_open_coat",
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
        "hair_root_hex": "#b45309",
        "hair_tip_hex": "#fef08a",
        "headgear": "paladin_wings",
        "skirt_len_ratio": 0.24,
        "bladed_fins": True,
    },

    # 19. `shanks_elbaf_cape.glb` -> Valerius Jotun Harbor Sovereign
    {
        "slug": "shanks_elbaf_cape",
        "label": "19. Valerius (Jotun Sovereign)",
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
        "cuirass_hex": "#450a0a",
        "cuirass_style": "vanguard_open_coat",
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
        "skirt_len_ratio": 0.26,
    },

    # 20. `blackbeard_hachinosu_king.glb` -> Malphas Dreadhaven Overlord
    {
        "slug": "blackbeard_hachinosu_king",
        "label": "20. Malphas (Dreadhaven)",
        "src_glb": "blackbeard_hachinosu_king.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_hachinosu_king.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7", "YonkoAddons"),
        "taper_torso": (0.62, 0.84),
        "malphas_v_taper": True,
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
        "cuirass_hex": "#3b0764",
        "cuirass_style": "dragon_warlord_plate",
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

    # 21. `blackbeard_marineford_coat.glb` -> Malphas Starfall Eclipse Coat
    {
        "slug": "blackbeard_marineford_coat",
        "label": "21. Malphas (Starfall Eclipse)",
        "src_glb": "blackbeard_marineford_coat.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_marineford_coat.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.62, 0.84),
        "malphas_v_taper": True,
        "wipe_patterns": True,
        "primary_hex": "#991b1b",
        "secondary_hex": "#090d16",
        "accent_hex": "#f59e0b",
        "preserve_skin": False,
        "cuirass_hex": "#4c0519",
        "cuirass_style": "dragon_warlord_plate",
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

    # 22. `blackbeard_pre_ts.glb` -> Malphas Dual-Core Wanderer
    {
        "slug": "blackbeard_pre_ts",
        "label": "22. Malphas (Dual-Core)",
        "src_glb": "blackbeard_pre_ts.glb",
        "out_glb": "public/models/outfits_orig/blackbeard_pre_ts.glb",
        "is_outfit": True,
        "is_dragon": False,
        "extra_remove": ("object_10",),
        "skip_cape_for_armor": ("Object_7",),
        "taper_torso": (0.62, 0.84),
        "malphas_v_taper": True,
        "wipe_patterns": True,
        "primary_hex": "#b45309",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "preserve_skin": False,
        "cuirass_hex": "#1e293b",
        "cuirass_style": "dragon_warlord_plate",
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
        "bladed_fins": True,
    },
]


# =============================================================================
# Unified Studio v7 Batch F Builder
# =============================================================================

def build_one_emperor(cfg: dict) -> tuple[str, str, int]:
    slug = cfg["slug"]
    t0 = time.time()
    os.makedirs(WORK_DIR, exist_ok=True)
    os.makedirs(QA_DIR, exist_ok=True)
    model_work = os.path.join(WORK_DIR, slug)
    os.makedirs(model_work, exist_ok=True)

    # Clear cached v7 atlas/hair/face PNGs for this slug so palette tweaks always regenerate fresh!
    for stale in glob.glob(os.path.join(WORK_DIR, f"{slug}_v7_*.png")):
        try:
            os.remove(stale)
        except OSError:
            pass

    src_path = v7.resolve_source_glb(cfg["src_glb"], is_outfit=cfg["is_outfit"])
    out_glb = assert_batch_f_safe_out(os.path.join(v7.ROOT_DIR, cfg["out_glb"]))
    qa_png = os.path.join(QA_DIR, f"qa_v7_{slug}.png")

    print(f"\n==================================================================")
    print(f"[Studio v7 Batch F] Building {slug} ({cfg['label']}) <- {os.path.relpath(src_path, v7.ROOT_DIR)}")
    print(f"==================================================================")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise RuntimeError(f"Missing ARMATURE in {src_path}")
    lm = v7.discover_v7_landmarks(arm)
    enrich_loki_limb_landmarks(arm, lm)

    wuqi_before = count_wuqi_076_verts() if cfg.get("verify_wuqi_076") else None

    if cfg["is_dragon"]:
        if cfg.get("use_v7_restyle"):
            v7.restyle_scene_textures(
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
        # 1. Surgical removal of canon One Piece head/face/whiskers/beard/mustache/glasses/hat/blindfold/floating props
        v7.strip_canon_head_and_props(
            arm,
            lm,
            extra_remove_obj_names=cfg.get("extra_remove", ()),
        )
        if cfg.get("strip_loki_horns"):
            strip_loki_tripo_helmet_horns_and_strays(arm, lm)
        if cfg.get("strip_roger_props"):
            strip_roger_floating_props_preserve_cutlass(arm, lm)

        if cfg.get("rediscover_head_after_strip"):
            lm = v7.discover_v7_landmarks(arm)
            enrich_loki_limb_landmarks(arm, lm)

        lm["cx"] = 0.5 * (lm["chest_pos"].x + lm["pelvis_pos"].x)

        # 2. Optional bloated torso V-taper, Valkyrie hourglass sculpt & Drakonis shimenawa cleanup
        if cfg.get("taper_torso"):
            wt, ct = cfg["taper_torso"]
            v7.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)
        if cfg.get("malphas_v_taper"):
            sculpt_malphas_v_taper_torso(arm, lm)
        if cfg.get("valkyrie_sculpt"):
            sculpt_astralia_valkyrie_silhouette(arm, lm)
        if cfg.get("clean_drakonis_apron"):
            clean_drakonis_shimenawa_and_apron(arm, lm)

        # 3. Wipe canon body patterns or Normal-safe cel-shaded texture restyling + exact UV zone cleaners
        if cfg.get("wipe_patterns"):
            v7.wipe_canon_body_patterns(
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

        # 4. Graft Studio v7 360-Cranium Multi-Tier 3D Anime Head + Hair + Optional Knight Beard + Headgear
        v7.graft_original_anime_head(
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

        # 5 & 6. Attach Class-Tailored Studio v7 Sculpted Upper Garment, Pauldrons, Belt & Pleated Battle-Skirt
        saved_names: list[tuple[bpy.types.Object, str]] = []
        proxy_obj: bpy.types.Object | None = None
        if cfg.get("torso_proxy"):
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
            v7.attach_3d_torso_cuirass_and_pauldrons(
                arm,
                lm,
                slug,
                armor_hex=cfg["cuirass_hex"],
                trim_hex=cfg["accent_hex"],
                glow_hex=cfg["glow_hex"],
                style=cfg.get("cuirass_style", "paladin_winged_cuirass"),
                add_pauldrons=True,
                add_storm_collar=True,
                work_dir=WORK_DIR,
            )

            v7.attach_3d_waist_tassets_and_battle_skirt(
                arm,
                lm,
                slug,
                skirt_hex=cfg["primary_hex"],
                belt_hex=cfg["secondary_hex"] if cfg["secondary_hex"] != "#f8fafc" else "#1e293b",
                trim_hex=cfg["accent_hex"],
                glow_hex=cfg["glow_hex"],
                skirt_len_ratio=cfg.get("skirt_len_ratio", 0.26),
                work_dir=WORK_DIR,
            )
        finally:
            if proxy_obj is not None:
                bpy.data.objects.remove(proxy_obj, do_unlink=True)
            for o, orig_nm in saved_names:
                o.name = orig_nm

        # 7. Attach Limb-Profiled Forearm Bracers & Sculpted Knee-High Anime Battle Boots
        if cfg.get("skip_all_bracers"):
            lm["l_fore_bone"] = None
            lm["r_fore_bone"] = None
        elif cfg.get("skip_left_bracer"):
            lm["l_fore_bone"] = None

        boot_armor_hex = cfg["cuirass_hex"] if cfg["secondary_hex"] == "#f8fafc" else cfg["secondary_hex"]
        v7.attach_3d_armored_bracers_and_greaves(
            arm,
            lm,
            slug,
            armor_hex=boot_armor_hex,
            accent_hex=cfg["primary_hex"],
            trim_hex=cfg["accent_hex"],
            add_bracers=not cfg.get("skip_all_bracers", False),
            add_greaves=True,
            bladed_fins=cfg.get("bladed_fins", False),
            work_dir=WORK_DIR,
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
            v7.reshape_canon_weapon_into_astral_arm(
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
    out_mat = v7.make_solid_mat(f"Orig_{slug}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    thick_ratio = 0.0024 if cfg["is_dragon"] else 0.0017
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        nl = mo.name.lower()
        if any(fx in nl for fx in ("lightning", "flames", "l_fire", "r_fire", "_trans_")):
            continue
        v7.add_v7_outline(mo, out_mat, arm, lm["height"], thickness_ratio=thick_ratio, max_polys=48000)

    # 10. Strict `wuqi_bone01_076` Cutlass Verification on `roger_king.glb` (Aurelion)
    if wuqi_before is not None:
        wuqi_after = count_wuqi_076_verts()
        assert wuqi_after[2] == wuqi_before[2] and wuqi_after[2] > 0, (
            f"CRITICAL: roger_king wuqi_bone01_076 vertex count changed {wuqi_before[2]} -> {wuqi_after[2]}"
        )
        assert (wuqi_after[0] - wuqi_before[0]).length < 1e-7 and (wuqi_after[1] - wuqi_before[1]).length < 1e-7, (
            "CRITICAL: roger_king wuqi_bone01_076 rest bone moved!"
        )
        print(f"  [verified] roger_king `wuqi_bone01_076` 100% preserved ({wuqi_after[2]} cutlass verts, fwd_y={lm['fwd_y']:+.1f})")

    sz = v7.export_rigged_glb(arm, out_glb)
    render_v7_batch_f_qa_preview(out_glb, qa_png, is_dragon=cfg["is_dragon"], samples=14)
    dt = time.time() - t0
    print(f"[Studio v7 Batch F] DONE {cfg['out_glb']} ({sz / 1024:.0f} KB) in {dt:.1f}s -> {qa_png}")
    return (cfg["label"], qa_png, sz)


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    os.makedirs(QA_DIR, exist_ok=True)
    only_slugs: set[str] | None = None
    qa_only = False
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, arg in enumerate(extra):
            if arg == "--only" and i + 1 < len(extra):
                only_slugs = {s.strip() for s in extra[i + 1].split(",") if s.strip()}
            elif arg == "--render-qa-only":
                qa_only = True

    t_all = time.time()
    summary: list[tuple[str, int]] = []
    for cfg in BATCH_F_SPECS:
        if only_slugs is not None and cfg["slug"] not in only_slugs:
            continue
        if qa_only:
            out_glb = os.path.join(v7.ROOT_DIR, cfg["out_glb"])
            qa_png = os.path.join(QA_DIR, f"qa_v7_{cfg['slug']}.png")
            render_v7_batch_f_qa_preview(out_glb, qa_png, is_dragon=cfg["is_dragon"], samples=14)
            summary.append((cfg["out_glb"], os.path.getsize(out_glb)))
        else:
            _, _, sz = build_one_emperor(cfg)
            summary.append((cfg["out_glb"], sz))

    previews = [
        (cfg["label"], os.path.join(QA_DIR, f"qa_v7_{cfg['slug']}.png"))
        for cfg in BATCH_F_SPECS
        if os.path.exists(os.path.join(QA_DIR, f"qa_v7_{cfg['slug']}.png"))
    ]
    v7.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=6)
    print(f"\n[Studio v7 Batch F] All {len(previews)}/22 QA cards composed -> {QA_GRID_PNG} ({time.time() - t_all:.1f}s)")
    for rel_p, sz in summary:
        print(f"  {rel_p}: {sz / 1024:.1f} KB ({sz:,} bytes)")


if __name__ == "__main__":
    main()
