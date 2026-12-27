#!/usr/bin/env python3
"""Shared Blender 4.2 Original-IP Cel-Shaded Anime Character, Form & Outfit Sculpt Toolkit (v2 Studio Edition).

Upgrades in v2 Studio Edition:
  1. Continuous Seamless Skinned Limbs (Shoulder->Bicep->Elbow->Forearm->Wrist->Hand as ONE smooth
     Subsurf mesh, Hip->Thigh->Knee->Calf->Ankle->Boot->Toe as ONE smooth Subsurf mesh — zero joint gaps!).
  2. Clean Analytical Anatomical Capsule Skinning (never polluted by donor hidden swap/hat/stretch-effect
     meshes, eliminating chest/limb collapse during idle/attack animations!).
  3. True Anime Face & Cranium Proportions (slender V-tapered anime jawline, tucked neck, classic anime
     eye-line placement, lush overlapping 3D bangs + sideburns + full cranium hair canopy — zero bald scalp!).
  4. Native Blender `SOLIDIFY` Inverted-Hull Manga Ink Outlines (`use_flip_normals=True, use_rim=False`,
     backface-culled `#120e1c` ink — zero black artifacts!).
  5. Complete Copyright Purge: 100% of donor meshes, materials, and images are deleted immediately after
     measuring bone world transforms; exports Draco L6 + WebP `.glb` + 512x640 anime portrait.
"""

from __future__ import annotations

import colorsys
import json
import math
import os
import re
import subprocess
from dataclasses import dataclass, replace

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(ROOT_DIR, "public")
HERO_ORIG_DIR = os.path.join(PUBLIC_DIR, "models/heroes_orig")
OUTFIT_ORIG_DIR = os.path.join(PUBLIC_DIR, "models/outfits_orig")
PORTRAIT_ORIG_DIR = os.path.join(PUBLIC_DIR, "assets/portraits_orig")


# ------------------------------------------------------------------ Color & Math Helpers


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, float(x)))


def hex_to_rgb255(h: str) -> tuple[int, int, int]:
    c = h.strip().lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))


def hex_to_srgb(h: str) -> tuple[float, float, float]:
    r, g, b = hex_to_rgb255(h)
    return (r / 255.0, g / 255.0, b / 255.0)


def shade_hex(h: str, lum_mult: float = 0.72, sat_mult: float = 1.08) -> str:
    r, g, b = hex_to_srgb(h)
    hue, l, s = colorsys.rgb_to_hls(r, g, b)
    l2 = clamp(l * lum_mult, 0.03, 0.97)
    s2 = clamp(s * sat_mult, 0.0, 1.0)
    r2, g2, b2 = colorsys.hls_to_rgb(hue, l2, s2)
    return "#{:02x}{:02x}{:02x}".format(int(r2 * 255), int(g2 * 255), int(b2 * 255))


def _clean_env() -> dict[str, str]:
    return {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}


def run_pil(py_code: str) -> None:
    proc = subprocess.run(
        ["/usr/bin/python3", "-c", py_code],
        capture_output=True,
        text=True,
        env=_clean_env(),
    )
    if proc.returncode != 0:
        raise RuntimeError(f"PIL helper failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")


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


# ------------------------------------------------------------------ Character Blueprint Spec


@dataclass
class OrigCharSpec:
    slug: str
    donor_glb: str  # relative to `public/`, e.g. "models/heroes/luffy_post_ts.glb"
    out_glb: str  # absolute output path
    portrait_path: str | None = None
    qa_path: str | None = None

    # Anatomy & Silhouette
    archetype: str = "humanoid"  # humanoid | titan | female | chibi | mecha | beast_hybrid | dragon
    gender: str = "male"  # male | female | beast | mecha
    muscle_scale: float = 1.0
    torso_taper: float = 1.0
    head_scale: float = 1.0

    # Palette (Hex strings)
    skin_hex: str = "#f6cbb1"
    hair_hex: str = "#1a1d2a"
    hair_tip_hex: str = ""
    eye_hex: str = "#e11d48"
    primary_hex: str = "#dc2626"      # Coat / Jacket / Main Armor
    secondary_hex: str = "#1e293b"    # Trousers / Inner Suit / Skirt
    accent_hex: str = "#facc15"       # Trim / Sash / Epaulettes / Gold
    inner_hex: str = "#f8fafc"        # Inner Shirt / Scarf / Fur Trim
    boot_hex: str = "#18181b"         # Boots / Greaves
    weapon_hex: str = "#cbd5e1"       # Blade / Metal
    glow_hex: str = "#38bdf8"         # Elemental Aura / Visor / Crystal

    # Face & Hair Styling
    eye_style: str = "shonen_fierce"  # shonen_fierce | stoic_blade | heroine_jewel | noble_sharp | elder_stern | beast_slit | cyber_visor | blindfold_rune | phantom_glow
    mouth_style: str = "confident_grin"  # confident_grin | stoic_smirk | serene_smile | fierce_fangs | stern_line | joy_laugh
    face_mark: str = "none"  # none | star_cheek | cyber_lines | dual_war_stripes | goatee_sharp | eclipse_brow | flame_cheek
    hair_style: str = "wild_spiky"  # wild_spiky | solar_flames | ronin_wolfcut | swept_cavalier | long_wavy | twin_waves | high_ponytail | cyber_crest | symphony_mane | slick_back | lion_mane | braided_titan | buzz_marshal | spiky_warlord | feathered_phoenix
    facial_hair: str = "none"  # none | goatee | braided_beard | full_dark_beard | trimmed_royal

    # Headgear & Garments
    headgear: str = "none"  # none | aviator_goggles | forehead_band | astral_crown | valkyrie_circlet | lotus_tiara | sovereign_circlet | horned_helm | spirit_antler_hood | falcon_visor_mask | arctic_fur_hood | cyber_holo_visor | conductor_bicorne | assassin_crest_hat | ronin_bamboo_kasa | syndicate_fedora | void_tricorne | marshal_visor_cap
    garment: str = "open_vest_sash"  # open_vest_sash | long_battle_coat | ronin_haori | cavalier_suit | admiral_mantle | valkyrie_corset_skirt | imperial_gown | tropical_resort | mecha_armor | viking_fur_cape | astro_cyber_hoodie | titan_warlord_armor | karate_gi | shirtless_sash
    cape_style: str = "none"  # none | admiral_coat | royal_fur_cape | feather_plume_cloak | marksman_scarf_cape | flame_cloud_stole | phoenix_wings | demon_wings | abyssal_wings
    trouser_style: str = "tapered"  # tapered | cropped_cuffed | baggy_hakama | tailored_slacks | battle_skirt | shorts_greaves | war_kilt

    # Weapons & Signature Props
    weapon: str = "none"  # none | triple_katana | single_saber | spatial_nodachi | supreme_cutlass | cane_katana | rapier_cane | glacial_sabre | photon_sword | greatsword | weather_staff | thunder_polearm | star_trident | celestial_halberd | rune_jutte | star_tetsubo | thunder_warhammer | star_crossbow
    back_prop: str = "none"  # none | thunder_halo_ring | solar_storm_orbs | shoulder_falcon | extra_asura_blades

    # Portrait Backdrop
    bg_top_hex: str = "#0f172a"
    bg_bot_hex: str = "#1e1b4b"


# ------------------------------------------------------------------ Donor Skeleton Analyzer & Complete Purge


@dataclass
class RigContext:
    arm: object
    bones_by_name: dict[str, object]
    bone_world_head: dict[str, Vector]
    bone_world_tail: dict[str, Vector]
    bone_radius: dict[str, float]
    anat: dict[str, str]
    extra_bones: dict[str, list[str]]
    deform_segments: list[tuple[str, Vector, Vector, float]]
    mn: Vector
    mx: Vector
    height: float
    cx: float
    cy: float
    fwd_y: float  # -1.0 means -Y is front in Blender (+Z in glTF)
    action_count: int
    bone_count: int


def _world_bbox(objs: list) -> tuple[Vector, Vector]:
    dg = bpy.context.evaluated_depsgraph_get()
    pts: list[Vector] = []
    for o in objs:
        eo = o.evaluated_get(dg)
        mw = eo.matrix_world
        verts = eo.data.vertices
        step = max(1, len(verts) // 3500)
        for i in range(0, len(verts), step):
            pts.append(mw @ verts[i].co)
    if not pts:
        return Vector((-0.4, -0.3, 0.0)), Vector((0.4, 0.3, 1.8))
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def _match_bone(bone_names: list[str], patterns: list[str], exclude: tuple[str, ...] = ()) -> str | None:
    lower_map = [(b, b.lower()) for b in bone_names]
    for pat in patterns:
        p = pat.lower()
        for orig, low in lower_map:
            if any(ex in low for ex in exclude):
                continue
            if low == p:
                return orig
        for orig, low in lower_map:
            if any(ex in low for ex in exclude):
                continue
            if low.startswith(p) or p in low:
                return orig
    return None


def resolve_anatomical_bones(arm) -> tuple[dict[str, str], dict[str, list[str]]]:
    names = [b.name for b in arm.data.bones]
    ex_twist = (
        "twist", "sup", "helper", "cloth", "coat", "hair", "skirt", "cape", "wing",
        "weapon", "_ele_", "_sp_", "_huge_", "magma", "asura_arm", "_02_0", "_03_0",
    )
    anat: dict[str, str] = {}

    mapping = {
        "pelvis": ["Body_Pelvis", "Bip001 Pelvis", "hip_joint", "Hips", "hips", "Pelvis"],
        "spine": ["Body_Spine", "Bip001 Spine_", "Bip001 Spine", "spine1_joint", "Spine", "spine"],
        "chest": ["Body_Chest", "Bip001 Spine2", "Bip001 Spine1", "spine2_joint", "Chest", "chest"],
        "neck": ["Head_Neck_01", "Head_Neck", "Bip001 Neck", "neck_joint", "Neck", "neck"],
        "head": ["Head_Face", "Bip001 Head_", "Bip001 Head", "Head", "head"],
        "jaw": ["jaw_0", "jaw_joint", "head_jaw", "Head_chin", "Jaw"],
        "clav_l": ["LArm_Clavicle", "Bip001 L Clavicle", "l_clavical_joint", "LeftShoulder", "Shoulder_L", "shoulder.L"],
        "clav_r": ["RArm_Clavicle", "Bip001 R Clavicle", "r_clavical_joint", "RightShoulder", "Shoulder_R", "shoulder.R"],
        "uarm_l": ["LArm_Upper_", "LArm_Upper", "Bip001 L UpperArm", "l_shoulder_joint", "LeftUpperArm", "UpperArm_L", "upper_arm.L"],
        "uarm_r": ["RArm_Upper_", "RArm_Upper", "Bip001 R UpperArm", "r_shoulder_joint", "RightUpperArm", "UpperArm_R", "upper_arm.R"],
        "farm_l": ["LArm_Fore_", "LArm_Fore", "Bip001 L Forearm", "l_elbow_joint", "LeftForeArm", "LowerArm_L", "forearm.L"],
        "farm_r": ["RArm_Fore_", "RArm_Fore", "Bip001 R Forearm", "r_elbow_joint", "RightForeArm", "LowerArm_R", "forearm.R"],
        "hand_l": ["LHand_Palm", "Bip001 L Hand", "l_hand_joint", "LeftHand", "Hand_L", "hand.L"],
        "hand_r": ["RHand_Palm", "Bip001 R Hand", "r_hand_joint", "RightHand", "Hand_R", "hand.R"],
        "thigh_l": ["LLeg_Thigh", "Bip001 L Thigh", "l_leg1_ik_joint", "LeftUpLeg", "UpperLeg_L", "thigh.L"],
        "thigh_r": ["RLeg_Thigh", "RReg_Thigh", "Bip001 R Thigh", "r_leg1_ik_joint", "RightUpLeg", "UpperLeg_R", "thigh.R"],
        "calf_l": ["LLeg_Calf", "Bip001 L Calf", "l_leg2_ik_joint", "LeftLeg", "LowerLeg_L", "shin.L"],
        "calf_r": ["RLeg_Calf", "RReg_Calf", "Bip001 R Calf", "r_leg2_ik_joint", "RightLeg", "LowerLeg_R", "shin.R"],
        "foot_l": ["LFoot_Heel", "Bip001 L Foot", "l_leg3_ik_joint", "LeftFoot", "Foot_L", "foot.L"],
        "foot_r": ["RFoot_Heel", "Bip001 R Foot", "r_leg3_ik_joint", "RightFoot", "Foot_R", "foot.R"],
        "toe_l": ["LFoot_Toe", "Bip001 L Toe0", "l_leg4_ik_joint", "LeftToeBase", "toe.L"],
        "toe_r": ["RFoot_Toe", "Bip001 R Toe0", "r_leg4_ik_joint", "RightToeBase", "toe.R"],
        "weapon_r": ["RHand_Weapon", "Rhand_weapon01", "r_weapon_01_joint", "weapon_control_R", "R_weapon_attach", "weapon_attach", "RHand_weapon"],
        "weapon_l": ["LHand_Weapon", "Lhand_weapon01", "l_weapon_01_joint", "weapon_control_L", "L_weapon_attach", "weapon_01_joint", "LHand_weapon"],
    }

    for key, pats in mapping.items():
        ex = () if key.startswith("weapon") else ex_twist
        hit = None
        if key == "head":
            exact_candidates = [
                b for b in names
                if any(b.startswith(px) for px in ("Head_Face_", "Bip001 Head_", "Head", "head"))
                and not any(s in b.lower() for s in ("_0_", "_1", "_2", "_3", "_4", "attack", "damage", "normal", "nub", "bar", "hair", "hat", "ear", "chin", "jaw", "neck"))
            ]
            if exact_candidates:
                hit = sorted(exact_candidates, key=len)[0]
        if not hit:
            hit = _match_bone(names, pats, exclude=ex)
        if hit:
            anat[key] = hit

    if "chest" not in anat and "spine" in anat:
        anat["chest"] = anat["spine"]
    if "spine" not in anat and "chest" in anat:
        anat["spine"] = anat["chest"]
    if "neck" not in anat and "chest" in anat:
        anat["neck"] = anat["chest"]

    extra: dict[str, list[str]] = {
        "wings_l": [b for b in names if any(k in b.lower() for k in ("lwing", "wing_l", "wingarm_l", "wingtip_l", "larm_wing"))],
        "wings_r": [b for b in names if any(k in b.lower() for k in ("rwing", "wing_r", "wingarm_r", "wingtip_r", "rarm_wing"))],
        "tails": [b for b in names if "tail" in b.lower()],
    }
    return anat, extra


def load_and_purge_donor(donor_rel_path: str) -> RigContext:
    """Import donor GLB, record bone coordinates, then PURGE 100% of donor meshes, materials, and images."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    full_path = os.path.join(PUBLIC_DIR, donor_rel_path.lstrip("/"))
    if not os.path.exists(full_path):
        raise FileNotFoundError(f"Donor GLB not found: {full_path}")

    bpy.ops.import_scene.gltf(filepath=full_path)
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if not arms:
        raise RuntimeError(f"No ARMATURE found in {full_path}")
    arm = max(arms, key=lambda a: len(a.data.bones))

    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    donor_meshes = [
        o for o in bpy.data.objects
        if o.type == "MESH" and not o.name.lower().startswith("icosphere")
    ]
    rigged_donors = [
        o for o in donor_meshes
        if (o.find_armature() is not None or len(o.vertex_groups) > 0)
        and not any(k in o.name.lower() for k in ("wing", "effect", "eff_", "aura", "smoke"))
    ]
    bbox_donors = rigged_donors if rigged_donors else donor_meshes
    mn, mx = _world_bbox(bbox_donors)
    height = max(1e-4, mx.z - mn.z)
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5

    # Sanitize any donor parent empties (e.g. FBX root nodes) while keeping bone names intact
    p_anc = arm.parent
    anc_depth = 0
    while p_anc is not None:
        p_anc.name = f"OrigRigRoot_{anc_depth}"
        p_anc = p_anc.parent
        anc_depth += 1

    mw_arm = arm.matrix_world.copy()
    bones_by_name = {b.name: b for b in arm.data.bones}
    bone_world_head = {b.name: mw_arm @ b.head_local for b in arm.data.bones}
    bone_world_tail = {b.name: mw_arm @ b.tail_local for b in arm.data.bones}
    anat, extra = resolve_anatomical_bones(arm)

    # Strip zero-length `_0` nub suffix when real parent bone exists
    for k_nub in ("chest", "head"):
        bn_nub = anat.get(k_nub, "")
        if bn_nub.endswith("_0") and bn_nub[:-2] in bones_by_name:
            anat[k_nub] = bn_nub[:-2]

    z0 = mn.z

    def _is_bone_collapsed(bname: str | None, min_rel_z: float = 0.16) -> bool:
        if not bname or bname not in bone_world_head:
            return True
        return (bone_world_head[bname].z - z0) < (min_rel_z * height)

    def _find_non_collapsed(pats: list[str], exclude: list[str] = [], min_rel_z: float = 0.16) -> str | None:
        for pat in pats:
            pl = pat.lower()
            for bn in bones_by_name:
                low = bn.lower()
                if any(ex in low for ex in exclude):
                    continue
                if pl in low and not _is_bone_collapsed(bn, min_rel_z):
                    return bn
        return None

    # 0. Recover pelvis/spine/chest if parked on the floor (e.g. luffy_pre_ts has dummy Body_Pelvis at z=0 while real hip_joint is at z=0.53*H!)
    for core_k, core_pats, core_rz in [
        ("pelvis", ["hip_joint", "hips", "pelvis", "bip001 pelvis", "spine"], 0.22),
        ("spine", ["spine1_joint", "bip001 spine", "spine", "chest"], 0.28),
        ("chest", ["spine2_joint", "bip001 spine2", "bip001 spine1", "chest", "spine"], 0.34),
    ]:
        if _is_bone_collapsed(anat.get(core_k), core_rz):
            core_hit = _find_non_collapsed(core_pats, ["twist", "cloth", "skirt", "cape", "coat", "hair"], core_rz)
            if core_hit:
                anat[core_k] = core_hit

    # Repair neck pivot collapsed below chest (e.g. Bip001 Neck at floor)
    if "neck" in anat and "chest" in anat:
        if bone_world_head[anat["neck"]].z < bone_world_head[anat["chest"]].z - 0.01 * height:
            anat["neck"] = anat["chest"]

    # 1. Recover Bip001 / BN_* rigs where main limb bones sit at z~0 while Twist / BN_* deform bones hold the real pose
    twist_fallbacks: dict[str, tuple[list[str], list[str], float]] = {
        "uarm_l": (["luparmtwist_", "luparmtwist", "bn_arm_l01"], ["twist1"], 0.18),
        "farm_l": (["l foretwist_", "l foretwist", "bn_arm_l04"], ["twist1"], 0.16),
        "hand_l": (["bn_arm_l07"], [], 0.14),
        "uarm_r": (["ruparmtwist_", "ruparmtwist", "bn_arm_r01"], ["twist1"], 0.18),
        "farm_r": (["r foretwist_", "r foretwist", "bn_arm_r04"], ["twist1"], 0.16),
        "hand_r": (["bn_arm_r07"], [], 0.14),
        "thigh_l": (["lthightwist_", "lthightwist", "bn_cal_l01"], ["twist1"], 0.18),
        "calf_l": (["lcalftwist_", "lcalftwist", "bn_cal_l04"], ["twist1"], 0.07),
        "foot_l": (["bn_cal_l07"], [], 0.01),
        "toe_l": (["bn_toe_l1"], [], 0.0),
        "thigh_r": (["rthightwist_", "rthightwist", "bn_cal_r01"], ["twist1"], 0.18),
        "calf_r": (["rcalftwist_", "rcalftwist", "bn_cal_r04"], ["twist1"], 0.07),
        "foot_r": (["bn_cal_r07"], [], 0.01),
        "toe_r": (["bn_toe_r1"], [], 0.0),
    }
    used_twist_recovery = False
    for key_f, (pats_f, ex_f, min_rz) in twist_fallbacks.items():
        if _is_bone_collapsed(anat.get(key_f), min_rz):
            fb_hit = _find_non_collapsed(pats_f, ex_f, min_rz)
            if fb_hit:
                anat[key_f] = fb_hit
                used_twist_recovery = True

    # 2. Recover Bandai one-armed / origin-parked arm joints (e.g. Shanks LArm_Fore / LHand_Palm at z~0, Roger forearm at z~0)
    pelvis_b = anat.get("pelvis")
    cx_sym = bone_world_head[pelvis_b].x if (pelvis_b and pelvis_b in bone_world_head) else cx
    collapsed_arm_bones: set[str] = set()
    for side_s, opp_s in [("l", "r"), ("r", "l")]:
        ub = anat.get(f"uarm_{side_s}")
        fb = anat.get(f"farm_{side_s}")
        hb = anat.get(f"hand_{side_s}")
        opp_fb = anat.get(f"farm_{opp_s}")
        opp_hb = anat.get(f"hand_{opp_s}")

        if hb and _is_bone_collapsed(hb, 0.16):
            collapsed_arm_bones.add(hb)
            if opp_hb and not _is_bone_collapsed(opp_hb, 0.16):
                oh = bone_world_head[opp_hb]
                bone_world_head[hb] = Vector((2.0 * cx_sym - oh.x, oh.y, oh.z))
            elif ub and not _is_bone_collapsed(ub, 0.18):
                upos = bone_world_head[ub]
                sgn = 1.0 if side_s == "l" else -1.0
                bone_world_head[hb] = upos + Vector((sgn * 0.06 * height, 0.0, -0.24 * height))

        if fb and _is_bone_collapsed(fb, 0.16):
            collapsed_arm_bones.add(fb)
            if ub and hb and not _is_bone_collapsed(ub, 0.18) and hb not in collapsed_arm_bones:
                bone_world_head[fb] = bone_world_head[ub].lerp(bone_world_head[hb], 0.50)
            elif opp_fb and not _is_bone_collapsed(opp_fb, 0.16):
                of = bone_world_head[opp_fb]
                bone_world_head[fb] = Vector((2.0 * cx_sym - of.x, of.y, of.z))
            elif ub and hb and not _is_bone_collapsed(ub, 0.18):
                bone_world_head[fb] = bone_world_head[ub].lerp(bone_world_head[hb], 0.50)

    # 3. Align top-heavy behemoth / Tripo shoulders & neck (e.g. chopper_monster, chopper_wano_monster, nami_onigashima_kunoichi)
    ch_b = anat.get("chest")
    nk_b = anat.get("neck")
    hd_b = anat.get("head")
    ul_b = anat.get("uarm_l")
    ur_b = anat.get("uarm_r")
    if ch_b in bone_world_head and ul_b in bone_world_head and ur_b in bone_world_head:
        ch_p = bone_world_head[ch_b]
        sh_z = 0.5 * (bone_world_head[ul_b].z + bone_world_head[ur_b].z)
        pv_z = bone_world_head[pelvis_b].z if (pelvis_b in bone_world_head) else (z0 + 0.48 * height)
        if hd_b in bone_world_head and bone_world_head[hd_b].z < sh_z + 0.025 * height:
            ht_z = bone_world_tail[hd_b].z
            lifted_hz = max(sh_z + 0.045 * height, min(sh_z + 0.08 * height, 0.5 * (bone_world_head[hd_b].z + ht_z)))
            bone_world_head[hd_b] = Vector((bone_world_head[hd_b].x, bone_world_head[hd_b].y, lifted_hz))
        hd_z = bone_world_head[hd_b].z if (hd_b in bone_world_head) else (sh_z + 0.07 * height)
        if sh_z - ch_p.z > 0.15 * height:
            bone_world_head[ch_b] = Vector((ch_p.x, ch_p.y, pv_z + 0.72 * (sh_z - pv_z)))
        if nk_b and nk_b in bone_world_head and nk_b != ch_b:
            nk_p = bone_world_head[nk_b]
            if sh_z - nk_p.z > 0.035 * height or (hd_z - nk_p.z) > 0.20 * height:
                new_nk_z = min(hd_z - 0.035 * height, max(sh_z + 0.012 * height, hd_z - 0.065 * height))
                bone_world_head[nk_b] = Vector((nk_p.x, nk_p.y, new_nk_z))

    # 4. Clean dummy `"end"` bones from beast-hybrid tail chains
    if extra.get("tails"):
        clean_tails = [bn for bn in extra["tails"] if "end" not in bn.lower() and not _is_bone_collapsed(bn, 0.05)]
        extra["tails"] = clean_tails
        if len(clean_tails) >= 2:
            last_dir = bone_world_head[clean_tails[-1]] - bone_world_head[clean_tails[-2]]
            if last_dir.length < 1e-5:
                last_dir = Vector((0.0, 0.10 * height, 0.0))
            bone_world_tail[clean_tails[-1]] = bone_world_head[clean_tails[-1]] + last_dir * 0.85

    # Estimate per-bone radius for dragon/beast chains
    bone_dists: dict[str, list[float]] = {}
    total_verts = sum(len(m.data.vertices) for m in donor_meshes)
    stride = max(1, total_verts // 10000)
    for m in donor_meshes:
        if not m.vertex_groups:
            continue
        vg_names = {vg.index: vg.name for vg in m.vertex_groups}
        mw = m.matrix_world
        verts = m.data.vertices
        for idx in range(0, len(verts), stride):
            v = verts[idx]
            best_b, best_w = None, 0.0
            for g in v.groups:
                bn = vg_names.get(g.group)
                if bn in bones_by_name and g.weight > best_w:
                    best_b, best_w = bn, g.weight
            if best_b and best_w >= 0.45:
                wpos = mw @ v.co
                bh, bt = bone_world_head[best_b], bone_world_tail[best_b]
                seg = bt - bh
                slen = seg.length
                t = clamp((wpos - bh).dot(seg) / (slen * slen), 0.0, 1.0) if slen > 1e-4 else 0.0
                bone_dists.setdefault(best_b, []).append((wpos - (bh + seg * t)).length)

    bone_radius: dict[str, float] = {}
    for bname in bones_by_name:
        ds = bone_dists.get(bname)
        if ds and len(ds) >= 4:
            ds_s = sorted(ds)
            bone_radius[bname] = float(ds_s[int(len(ds_s) * 0.72)])
        else:
            bone_radius[bname] = height * 0.048

    fwd_y = -1.0
    if "toe_l" in anat and "foot_l" in anat:
        dy = bone_world_head[anat["toe_l"]].y - bone_world_head[anat["foot_l"]].y
        if abs(dy) > height * 0.015:
            fwd_y = -1.0 if dy < 0 else 1.0

    # Build clean, deterministic anatomical capsule segments for smooth skinning!
    deform_segments: list[tuple[str, Vector, Vector, float]] = []
    used_bones: set[str] = set()

    def _add_deform_seg(b0: str | None, p1_override: Vector | None, rad_m: float, min_rz: float = 0.02) -> None:
        if not b0 or b0 not in bone_world_head or b0 in collapsed_arm_bones or _is_bone_collapsed(b0, min_rz):
            return
        p0 = bone_world_head[b0]
        p1 = p1_override if (p1_override is not None and (p1_override - p0).length > 1e-6) else bone_world_tail[b0]
        if (p1 - p0).length < 1e-6:
            p1 = p0 + Vector((0.0, 0.0, 0.03 * height))
        deform_segments.append((b0, p0.copy(), p1.copy(), rad_m * height))
        used_bones.add(b0)

    # Torso column (+ intermediate Bip001 Spine1 if present)
    for k0, k1, rad_m in [
        ("pelvis", "spine", 0.14),
        ("spine", "chest", 0.14),
        ("chest", "head" if anat.get("neck") == anat.get("chest") else "neck", 0.13),
    ]:
        b0, b1 = anat.get(k0), anat.get(k1)
        _add_deform_seg(b0, bone_world_head[b1] if (b1 and b1 in bone_world_head and b1 != b0) else None, rad_m, 0.14)

    sp1_bone = _find_non_collapsed(["bip001 spine1"], [], 0.16)
    if sp1_bone and sp1_bone not in used_bones and anat.get("chest") in bone_world_head:
        _add_deform_seg(sp1_bone, bone_world_head[anat["chest"]], 0.14, 0.16)

    for ck, uk in [("clav_l", "uarm_l"), ("clav_r", "uarm_r")]:
        bc, bu = anat.get(ck), anat.get(uk)
        _add_deform_seg(bc, bone_world_head[bu] if (bu and bu in bone_world_head) else None, 0.068, 0.18)

    # Support 7-bone BN_Arm / BN_Cal chains (e.g. robin_pre_ts)
    has_bn_chain = False
    for prefix, rm in [("bn_arm_l0", 0.056), ("bn_arm_r0", 0.056), ("bn_cal_l0", 0.074), ("bn_cal_r0", 0.074)]:
        chain = sorted(
            [bn for bn in bones_by_name if prefix in bn.lower() and not _is_bone_collapsed(bn, 0.02)],
            key=lambda s: s.lower(),
        )
        if len(chain) >= 3:
            has_bn_chain = True
            for idx_c, bc in enumerate(chain):
                nxt = bone_world_head[chain[idx_c + 1]] if idx_c + 1 < len(chain) else None
                _add_deform_seg(bc, nxt, rm, 0.01)

    if not has_bn_chain:
        ul_chk, hl_chk = anat.get("uarm_l"), anat.get("hand_l")
        steep_apose = (
            ul_chk in bone_world_head
            and hl_chk in bone_world_head
            and (bone_world_head[ul_chk].z - bone_world_head[hl_chk].z) > 0.14 * height
        )
        arm_rm = 0.034 if steep_apose else 0.062
        hand_rm = 0.030 if steep_apose else 0.054

        limb_specs = [
            (["luparmtwist_", "luparmtwist"], "uarm_l", "farm_l", arm_rm, 0.16),
            (["l foretwist_", "l foretwist"], "farm_l", "hand_l", hand_rm, 0.14),
            (["ruparmtwist_", "ruparmtwist"], "uarm_r", "farm_r", arm_rm, 0.16),
            (["r foretwist_", "r foretwist"], "farm_r", "hand_r", hand_rm, 0.14),
            (["lthightwist_", "lthightwist"], "thigh_l", "calf_l", 0.080, 0.16),
            (["lcalftwist_", "lcalftwist"], "calf_l", "foot_l", 0.068, 0.06),
            (["rthightwist_", "rthightwist"], "thigh_r", "calf_r", 0.080, 0.16),
            (["rcalftwist_", "rcalftwist"], "calf_r", "foot_r", 0.068, 0.06),
        ]
        for tw_pats, k0, k1, rm, min_rz in limb_specs:
            b0 = anat.get(k0)
            b1 = anat.get(k1)
            tw1 = _find_non_collapsed([p.rstrip("_") + "1" for p in tw_pats], [], min_rz) if used_twist_recovery else None
            if b0 and tw1 and b0 != tw1 and b0 not in collapsed_arm_bones:
                _add_deform_seg(b0, bone_world_head[tw1], rm, min_rz)
                _add_deform_seg(tw1, bone_world_head[b1] if (b1 and b1 in bone_world_head) else None, rm, min_rz)
            elif b0 and b0 not in collapsed_arm_bones:
                # If forearm + hand were origin-parked (one-armed rig), extend upper-arm capsule down the reconstructed sleeve
                p_target = bone_world_head[b1] if (b1 and b1 in bone_world_head) else None
                if k0.startswith("uarm_") and b1 in collapsed_arm_bones:
                    hk = "hand_l" if k0.endswith("_l") else "hand_r"
                    hb = anat.get(hk)
                    if hb in bone_world_head:
                        p_target = bone_world_head[hb]
                _add_deform_seg(b0, p_target, rm, min_rz)
            elif b0 in collapsed_arm_bones and b1 and b1 not in collapsed_arm_bones and b0 in bone_world_head and b1 in bone_world_head:
                deform_segments.append((b1, bone_world_head[b0].copy(), bone_world_head[b1].copy(), rm * height))
                used_bones.add(b1)

    for fk, tk in [("foot_l", "toe_l"), ("foot_r", "toe_r")]:
        bf, bt = anat.get(fk), anat.get(tk)
        _add_deform_seg(bf, bone_world_head[bt] if (bt and bt in bone_world_head) else None, 0.060, 0.0)

    for leaf_k, rad_m in [("hand_l", 0.048), ("hand_r", 0.048), ("foot_l", 0.062), ("foot_r", 0.062), ("toe_l", 0.048), ("toe_r", 0.048)]:
        bl = anat.get(leaf_k)
        min_rz = 0.14 if leaf_k.startswith("hand") else 0.0
        if bl and bl not in used_bones and bl not in collapsed_arm_bones and not _is_bone_collapsed(bl, min_rz):
            _add_deform_seg(bl, None, rad_m, min_rz)

    # Add tail & wing bone capsules if present
    for idx_t, bn in enumerate(extra["tails"]):
        if bn not in used_bones:
            nxt_t = bone_world_head[extra["tails"][idx_t + 1]] if idx_t + 1 < len(extra["tails"]) else bone_world_tail[bn]
            deform_segments.append((bn, bone_world_head[bn].copy(), nxt_t.copy(), 0.026 * height))
            used_bones.add(bn)
    for b_list_key in ("wings_l", "wings_r"):
        for bn in extra[b_list_key]:
            if bn not in used_bones and not _is_bone_collapsed(bn, 0.08):
                deform_segments.append((bn, bone_world_head[bn].copy(), bone_world_tail[bn].copy(), 0.048 * height))
                used_bones.add(bn)

    action_count = len(bpy.data.actions)
    bone_count = len(arm.data.bones)

    # =========================================================================
    # COMPLETE COPYRIGHT PURGE: Delete 100% of donor meshes, materials & images!
    # =========================================================================
    for obj in list(bpy.data.objects):
        if obj != arm and obj.type != "ARMATURE":
            is_arm_ancestor = False
            p = arm.parent
            while p is not None:
                if p == obj:
                    is_arm_ancestor = True
                    break
                p = p.parent
            if not is_arm_ancestor:
                bpy.data.objects.remove(obj, do_unlink=True)

    for mesh_block in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh_block, do_unlink=True)
    for mat_block in list(bpy.data.materials):
        bpy.data.materials.remove(mat_block, do_unlink=True)
    for img_block in list(bpy.data.images):
        bpy.data.images.remove(img_block, do_unlink=True)

    bpy.context.view_layer.update()
    assert len(bpy.data.meshes) == 0, "Donor meshes were not completely purged!"
    assert len(bpy.data.images) == 0, "Donor images were not completely purged!"

    return RigContext(
        arm=arm,
        bones_by_name=bones_by_name,
        bone_world_head=bone_world_head,
        bone_world_tail=bone_world_tail,
        bone_radius=bone_radius,
        anat=anat,
        extra_bones=extra,
        deform_segments=deform_segments,
        mn=mn,
        mx=mx,
        height=height,
        cx=cx,
        cy=cy,
        fwd_y=fwd_y,
        action_count=action_count,
        bone_count=bone_count,
    )


# ------------------------------------------------------------------ 2048->1024 Anime Texture Atelier


PALETTE_SLOTS = [
    "skin",
    "hair",
    "hair_tip",
    "primary",
    "secondary",
    "accent",
    "inner",
    "boot",
    "weapon",
    "glow",
    "dark_ink",
    "gold_metal",
]


def slot_uv_center(slot_name: str) -> tuple[float, float, float, float]:
    idx = PALETTE_SLOTS.index(slot_name) if slot_name in PALETTE_SLOTS else 3
    col = idx % 4
    row = idx // 4
    u0 = (col + 0.14) / 4.0
    u1 = (col + 0.86) / 4.0
    v_top = 1.0 - (row + 0.14) / 3.0
    v_bot = 1.0 - (row + 0.86) / 3.0
    return (u0, v_bot, u1, v_top)


def generate_anime_textures(spec: OrigCharSpec) -> tuple[bpy.types.Material, bpy.types.Material, bpy.types.Material]:
    """Paint crisp 1024x1024 Anime Face Map + 1024x1024 Cel-Shaded Swatch Atlas + Manga Ink Outline Mat."""
    pid = os.getpid()
    face_png = f"/tmp/orig_face_{spec.slug}_{pid}.png"
    atlas_png = f"/tmp/orig_atlas_{spec.slug}_{pid}.png"

    hair_tip = spec.hair_tip_hex if spec.hair_tip_hex else shade_hex(spec.hair_hex, 1.35, 1.15)
    slot_colors = {
        "skin": (spec.skin_hex, shade_hex(spec.skin_hex, 0.80, 1.10), shade_hex(spec.skin_hex, 1.06, 0.96)),
        "hair": (spec.hair_hex, shade_hex(spec.hair_hex, 0.62, 1.10), shade_hex(spec.hair_hex, 1.42, 0.92)),
        "hair_tip": (hair_tip, shade_hex(hair_tip, 0.68, 1.1), shade_hex(hair_tip, 1.28, 0.95)),
        "primary": (spec.primary_hex, shade_hex(spec.primary_hex, 0.64, 1.14), shade_hex(spec.primary_hex, 1.22, 0.94)),
        "secondary": (spec.secondary_hex, shade_hex(spec.secondary_hex, 0.60, 1.10), shade_hex(spec.secondary_hex, 1.24, 0.94)),
        "accent": (spec.accent_hex, shade_hex(spec.accent_hex, 0.68, 1.15), shade_hex(spec.accent_hex, 1.26, 0.90)),
        "inner": (spec.inner_hex, shade_hex(spec.inner_hex, 0.78, 1.08), shade_hex(spec.inner_hex, 1.05, 0.95)),
        "boot": (spec.boot_hex, shade_hex(spec.boot_hex, 0.56, 1.05), shade_hex(spec.boot_hex, 1.32, 0.90)),
        "weapon": (spec.weapon_hex, shade_hex(spec.weapon_hex, 0.62, 1.06), "#ffffff"),
        "glow": (spec.glow_hex, shade_hex(spec.glow_hex, 0.75, 1.15), "#ffffff"),
        "dark_ink": ("#161324", "#0c0a16", "#27233a"),
        "gold_metal": ("#f59e0b", "#b45309", "#fef08a"),
    }

    cfg = {
        "face_png": face_png,
        "atlas_png": atlas_png,
        "skin": spec.skin_hex,
        "skin_sh": shade_hex(spec.skin_hex, 0.79, 1.14),
        "skin_hi": shade_hex(spec.skin_hex, 1.07, 0.94),
        "hair": spec.hair_hex,
        "eye": spec.eye_hex,
        "eye_dark": shade_hex(spec.eye_hex, 0.38, 1.25),
        "eye_hi": shade_hex(spec.eye_hex, 1.48, 0.85),
        "accent": spec.accent_hex,
        "glow": spec.glow_hex,
        "primary": spec.primary_hex,
        "eye_style": spec.eye_style,
        "mouth_style": spec.mouth_style,
        "face_mark": spec.face_mark,
        "gender": spec.gender,
        "slots": slot_colors,
        "slot_order": PALETTE_SLOTS,
    }

    py_paint = f"""
import json
from PIL import Image, ImageDraw, ImageFilter

cfg = json.loads({json.dumps(cfg)!r})

def h2rgb(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

W = 2048
im = Image.new("RGBA", (W, W), h2rgb(cfg["skin"]))
dr = ImageDraw.Draw(im)

# Subtle anime hair-cast upper forehead cel shadow (kept high so chin/cheeks stay clean & uniform!)
dr.rectangle([(0, 0), (W, int(W * 0.17))], fill=h2rgb(cfg["skin_sh"]))

# Soft anime cheek blush & crisp cel nose triangle
blush_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
bdr = ImageDraw.Draw(blush_layer)
if cfg["gender"] == "female":
    bdr.ellipse([(int(W * 0.18), int(W * 0.57)), (int(W * 0.34), int(W * 0.64))], fill=(244, 132, 146, 86))
    bdr.ellipse([(int(W * 0.66), int(W * 0.57)), (int(W * 0.82), int(W * 0.64))], fill=(244, 132, 146, 86))
blush_layer = blush_layer.filter(ImageFilter.GaussianBlur(14))
im.alpha_composite(blush_layer)
dr = ImageDraw.Draw(im)

# Sharp anime cel-shaded nose wedge + crisp ink nostril tick
dr.polygon([(int(W * 0.498), int(W * 0.50)), (int(W * 0.530), int(W * 0.625)), (int(W * 0.496), int(W * 0.635))], fill=h2rgb(cfg["skin_sh"]))
dr.line([(int(W * 0.488), int(W * 0.49)), (int(W * 0.486), int(W * 0.618))], fill=h2rgb(cfg["skin_hi"]), width=12)
dr.line([(int(W * 0.494), int(W * 0.618)), (int(W * 0.518), int(W * 0.636))], fill=(26, 16, 22, 240), width=10)

eye_style = cfg["eye_style"]
brow_col = h2rgb(cfg["hair"])
if brow_col[0] + brow_col[1] + brow_col[2] > 640:
    brow_col = (52, 48, 66, 255)

def draw_anime_eye(cx, cy, side):
    ew = int(W * (0.122 if cfg["gender"] == "female" else 0.114))
    eh = int(W * (0.088 if cfg["gender"] == "female" else (0.056 if eye_style in ("stoic_blade", "elder_stern", "noble_sharp") else 0.074)))

    if eye_style in ("blindfold_rune", "cyber_visor"):
        return

    pts = [
        (cx - ew, cy + int(eh * 0.10)),
        (cx - int(ew * 0.50), cy - eh),
        (cx + int(ew * 0.54), cy - int(eh * 0.90)),
        (cx + ew, cy + int(eh * 0.14)),
        (cx + int(ew * 0.52), cy + int(eh * 0.88)),
        (cx - int(ew * 0.52), cy + int(eh * 0.84)),
    ]
    sclera = (250, 252, 255, 255) if eye_style != "phantom_glow" else (16, 20, 36, 255)
    dr.polygon(pts, fill=sclera)

    ir_x = int(ew * 0.58)
    ir_y = int(eh * 0.86)
    dr.ellipse([(cx - ir_x, cy - ir_y), (cx + ir_x, cy + ir_y)], fill=h2rgb(cfg["eye_dark"]))
    dr.ellipse([(cx - int(ir_x * 0.86), cy - int(ir_y * 0.78)), (cx + int(ir_x * 0.86), cy + int(ir_y * 0.90))], fill=h2rgb(cfg["eye"]))
    dr.chord([(cx - int(ir_x * 0.72), cy - int(ir_y * 0.38)), (cx + int(ir_x * 0.72), cy + int(ir_y * 0.86))], start=15, end=165, fill=h2rgb(cfg["eye_hi"]))

    if eye_style == "beast_slit":
        dr.polygon([(cx, cy - int(ir_y * 0.84)), (cx + int(ir_x * 0.19), cy), (cx, cy + int(ir_y * 0.84)), (cx - int(ir_x * 0.19), cy)], fill=(12, 10, 18, 255))
    else:
        px, py = int(ir_x * 0.36), int(ir_y * 0.42)
        dr.ellipse([(cx - px, cy - py), (cx + px, cy + py)], fill=(14, 12, 24, 255))

    # Crisp dual white catchlights
    c1 = int(ir_x * 0.30)
    dr.ellipse([(cx - int(ir_x * 0.54), cy - int(ir_y * 0.60)), (cx - int(ir_x * 0.54) + c1 * 2, cy - int(ir_y * 0.60) + c1 * 2)], fill=(255, 255, 255, 255))
    c2 = int(ir_x * 0.15)
    dr.ellipse([(cx + int(ir_x * 0.24), cy + int(ir_y * 0.22)), (cx + int(ir_x * 0.24) + c2 * 2, cy + int(ir_y * 0.22) + c2 * 2)], fill=(255, 255, 255, 245))

    # Bold tapered anime upper lash arch
    lash_thick = 30 if cfg["gender"] == "female" else 24
    dr.line([pts[0], pts[1], pts[2], pts[3]], fill=(14, 10, 22, 255), width=lash_thick, joint="curve")
    if cfg["gender"] == "female":
        ox = pts[0][0] if side < 0 else pts[3][0]
        oy = pts[0][1] if side < 0 else pts[3][1]
        dr.polygon([(ox, oy), (ox + side * 46, oy - 30), (ox + side * 12, oy + 10)], fill=(14, 10, 22, 255))
    dr.line([pts[5], pts[4]], fill=(28, 20, 34, 215), width=11)
    dr.line([(cx - int(ew * 0.70), cy - eh - 24), (cx + int(ew * 0.66), cy - eh - 18)], fill=(42, 28, 36, 170), width=8)

    # Dynamic anime eyebrow
    slant = 38 if eye_style in ("shonen_fierce", "stoic_blade", "beast_slit", "elder_stern") else 14
    inner_x = cx - side * int(ew * 0.96)
    outer_x = cx + side * int(ew * 1.08)
    inner_y = cy - eh - 44 + slant
    outer_y = cy - eh - 66 - int(slant * 0.4)
    bw = 26 if cfg["gender"] != "female" else 14
    dr.polygon([
        (inner_x, inner_y - bw // 2),
        (outer_x, outer_y - bw // 3),
        (outer_x, outer_y + bw // 2),
        (inner_x, inner_y + bw // 2),
    ], fill=brow_col)

# Classic anime proportion: eyes sit at 50% vertical face line!
ey = int(W * 0.505)
draw_anime_eye(int(W * 0.335), ey, -1)
draw_anime_eye(int(W * 0.665), ey, 1)

if eye_style == "blindfold_rune":
    dr.rectangle([(int(W * 0.06), ey - 95), (int(W * 0.94), ey + 85)], fill=h2rgb(cfg["primary"]))
    dr.line([(int(W * 0.06), ey - 95), (int(W * 0.94), ey - 95)], fill=h2rgb(cfg["accent"]), width=12)
    dr.line([(int(W * 0.06), ey + 85), (int(W * 0.94), ey + 85)], fill=h2rgb(cfg["accent"]), width=12)
    dr.polygon([(W//2, ey - 52), (W//2 + 46, ey), (W//2, ey + 52), (W//2 - 46, ey)], outline=h2rgb(cfg["glow"]), width=11)
elif eye_style == "cyber_visor":
    dr.rounded_rectangle([(int(W * 0.15), ey - 82), (int(W * 0.85), ey + 72)], radius=38, fill=(14, 22, 38, 255), outline=h2rgb(cfg["accent"]), width=14)
    dr.polygon([(int(W * 0.21), ey - 32), (int(W * 0.46), ey - 10), (int(W * 0.44), ey + 28), (int(W * 0.21), ey + 18)], fill=h2rgb(cfg["glow"]))
    dr.polygon([(int(W * 0.79), ey - 32), (int(W * 0.54), ey - 10), (int(W * 0.56), ey + 28), (int(W * 0.79), ey + 18)], fill=h2rgb(cfg["glow"]))

fm = cfg["face_mark"]
if fm == "star_cheek":
    sx, sy = int(W * 0.24), int(W * 0.61)
    dr.polygon([(sx, sy - 28), (sx + 9, sy - 9), (sx + 28, sy), (sx + 9, sy + 9), (sx, sy + 28), (sx - 9, sy + 9), (sx - 28, sy), (sx - 9, sy - 9)], fill=h2rgb(cfg["accent"]))
elif fm == "dual_war_stripes":
    for side in (-1, 1):
        bx = int(W * (0.5 + side * 0.25))
        dr.polygon([(bx - 46, int(W * 0.59)), (bx + 46, int(W * 0.57)), (bx + 42, int(W * 0.605)), (bx - 46, int(W * 0.62))], fill=h2rgb(cfg["primary"]))
elif fm == "cyber_lines":
    for side in (-1, 1):
        x0 = int(W * (0.5 + side * 0.20))
        x1 = int(W * (0.5 + side * 0.36))
        dr.line([(x0, int(W * 0.60)), (x1, int(W * 0.60)), (x1 + side * 30, int(W * 0.67))], fill=h2rgb(cfg["glow"]), width=10)
elif fm == "eclipse_brow":
    dr.ellipse([(W//2 - 34, int(W * 0.34)), (W//2 + 34, int(W * 0.41))], outline=h2rgb(cfg["accent"]), width=12)
elif fm == "flame_cheek":
    for side in (-1, 1):
        bx = int(W * (0.5 + side * 0.26))
        dr.polygon([(bx, int(W * 0.58)), (bx + side * 52, int(W * 0.55)), (bx + side * 24, int(W * 0.63))], fill=h2rgb(cfg["glow"]))
elif fm == "goatee_sharp":
    dr.polygon([(W//2 - 40, int(W * 0.80)), (W//2 + 40, int(W * 0.80)), (W//2, int(W * 0.91))], fill=(22, 20, 32, 255))

my = int(W * 0.74)
ms = cfg["mouth_style"]
if ms in ("confident_grin", "joy_laugh"):
    mw = int(W * (0.135 if ms == "confident_grin" else 0.165))
    mh = int(W * (0.048 if ms == "confident_grin" else 0.068))
    pts = [(W//2 - mw, my - 14), (W//2, my + 4), (W//2 + mw, my - 14), (W//2 + int(mw * 0.74), my + mh), (W//2, my + mh + 10), (W//2 - int(mw * 0.74), my + mh)]
    dr.polygon(pts, fill=(252, 252, 255, 255))
    dr.line([pts[0], pts[1], pts[2], pts[3], pts[4], pts[5], pts[0]], fill=(18, 12, 22, 255), width=13)
elif ms == "fierce_fangs":
    mw, mh = int(W * 0.15), int(W * 0.058)
    pts = [(W//2 - mw, my - 8), (W//2 + mw, my - 8), (W//2 + int(mw * 0.78), my + mh), (W//2 - int(mw * 0.78), my + mh)]
    dr.polygon(pts, fill=(135, 28, 46, 255))
    for s in (-1, 1):
        fx = W//2 + s * int(mw * 0.56)
        dr.polygon([(fx - 22, my - 6), (fx + 22, my - 6), (fx, my + 36)], fill=(255, 255, 255, 255))
    dr.rectangle([(W//2 - int(mw * 0.42), my - 6), (W//2 + int(mw * 0.42), my + 16)], fill=(250, 250, 255, 255))
    dr.line([pts[0], pts[1], pts[2], pts[3], pts[0]], fill=(18, 12, 22, 255), width=13)
elif ms == "serene_smile":
    if cfg["gender"] == "female":
        dr.ellipse([(W//2 - 52, my - 10), (W//2 + 52, my + 22)], fill=(228, 108, 126, 175))
    dr.arc([(W//2 - 80, my - 32), (W//2 + 80, my + 22)], start=18, end=162, fill=(26, 16, 26, 255), width=13)
elif ms == "stern_line":
    dr.line([(W//2 - 88, my + 6), (W//2, my - 6), (W//2 + 88, my + 6)], fill=(24, 16, 26, 255), width=14)
else:
    dr.line([(W//2 - 78, my + 6), (W//2 + 22, my + 2), (W//2 + 94, my - 22)], fill=(22, 14, 24, 255), width=14)

im.resize((1024, 1024), Image.LANCZOS).save(cfg["face_png"])

# 2. 1024x1024 Clean Anime Swatch Atlas (zero zebra banding on skin/limbs!)
AW, AH = 1024, 1024
at = Image.new("RGBA", (AW, AH), (24, 24, 36, 255))
adr = ImageDraw.Draw(at)
cw, ch = AW // 4, AH // 3
for idx, sname in enumerate(cfg["slot_order"]):
    c_base, c_sh, c_hi = cfg["slots"][sname]
    col, row = idx % 4, idx // 4
    x0, y0 = col * cw, row * ch
    x1, y1 = x0 + cw, y0 + ch
    if sname == "skin":
        # Uniform warm anime skin so face, neck, chest, arms & legs match seamlessly!
        adr.rectangle([(x0, y0), (x1, y1)], fill=h2rgb(c_base))
    else:
        b0 = h2rgb(c_hi)
        b1 = h2rgb(c_base)
        b2 = h2rgb(c_sh)
        for py in range(ch):
            t = py / float(max(1, ch - 1))
            if t < 0.35:
                u = t / 0.35
                rc = (int(b0[0]*(1-u)+b1[0]*u), int(b0[1]*(1-u)+b1[1]*u), int(b0[2]*(1-u)+b1[2]*u), 255)
            else:
                u = (t - 0.35) / 0.65
                rc = (int(b1[0]*(1-u)+b2[0]*u), int(b1[1]*(1-u)+b2[1]*u), int(b1[2]*(1-u)+b2[2]*u), 255)
            adr.line([(x0, y0 + py), (x1, y0 + py)], fill=rc)
    if sname in ("hair", "hair_tip"):
        for k in range(1, 12):
            xk = x0 + int(cw * k / 12.0)
            adr.line([(xk, y0 + 8), (xk, y1 - 8)], fill=h2rgb(c_sh, 130), width=4)
        adr.rectangle([(x0 + 6, y0 + int(ch * 0.26)), (x1 - 6, y0 + int(ch * 0.33))], fill=h2rgb(c_hi, 185))
    elif sname in ("primary", "secondary", "accent", "gold_metal", "weapon"):
        for k in (0.30, 0.70):
            xk = x0 + int(cw * k)
            adr.line([(xk, y0 + 12), (xk, y1 - 12)], fill=h2rgb(c_sh, 95), width=4)

at.save(cfg["atlas_png"])
"""
    run_pil(py_paint)

    def make_mat(mat_name: str, png_path: str) -> bpy.types.Material:
        img = bpy.data.images.load(png_path)
        img.name = f"Tex_{mat_name}"
        img.pack()
        if os.path.exists(png_path):
            os.remove(png_path)

        mat = bpy.data.materials.new(name=mat_name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = 0.90
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.05
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if "Emission Color" in bsdf.inputs:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 0.12
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    face_mat = make_mat(f"Orig_{spec.slug}_Face", face_png)
    body_mat = make_mat(f"Orig_{spec.slug}_CelAtlas", atlas_png)

    outline_mat = bpy.data.materials.new(name=f"Orig_{spec.slug}_Outline")
    outline_mat.use_nodes = True
    outline_mat.use_backface_culling = True
    ont = outline_mat.node_tree
    ont.nodes.clear()
    o_out = ont.nodes.new("ShaderNodeOutputMaterial")
    o_bsdf = ont.nodes.new("ShaderNodeBsdfPrincipled")
    o_bsdf.inputs["Base Color"].default_value = (0.010, 0.008, 0.020, 1.0)
    o_bsdf.inputs["Roughness"].default_value = 1.0
    if "Specular IOR Level" in o_bsdf.inputs:
        o_bsdf.inputs["Specular IOR Level"].default_value = 0.0
    ont.links.new(o_bsdf.outputs["BSDF"], o_out.inputs["Surface"])

    return face_mat, body_mat, outline_mat


# ------------------------------------------------------------------ BMesh Geometry Primitives


def map_bm_faces_to_slot(bm: bmesh.types.BMesh, faces: list, slot_name: str, z_min: float, z_max: float) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    u0, v0, u1, v1 = slot_uv_center(slot_name)
    dz = max(1e-7, z_max - z_min)
    inv_freq = 7.0 if dz > 0.2 else (7.0 / max(1e-4, dz))
    for f in faces:
        for loop in f.loops:
            co = loop.vert.co
            tz = clamp((co.z - z_min) / dz, 0.0, 1.0)
            tx = 0.5 + 0.42 * math.sin(co.x * inv_freq + co.y * (inv_freq * 0.71))
            loop[uv_layer].uv = (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * tz)


def _ortho_frame(tangent: Vector, fwd_hint: Vector = Vector((0.0, -1.0, 0.0))) -> tuple[Vector, Vector]:
    t = tangent.normalized() if tangent.length > 1e-9 else Vector((0.0, 0.0, 1.0))
    ref = fwd_hint if abs(t.dot(fwd_hint)) < 0.92 else Vector((1.0, 0.0, 0.0))
    side = t.cross(ref).normalized()
    front = side.cross(t).normalized()
    return side, front


def add_segmented_limb_tube(
    bm: bmesh.types.BMesh,
    path_pts: list[Vector],
    radii_xy: list[tuple[float, float]],
    seg_slots: list[str],
    sides: int = 14,
    fwd_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> list:
    """Loft ONE continuous manifold limb/torso tube with per-segment cel-shaded material UVs and outward normals!"""
    n = len(path_pts)
    if n < 2:
        return []
    rings: list[list] = []
    all_faces: list = []

    prev_side: Vector | None = None
    for i, pt in enumerate(path_pts):
        tan = (path_pts[1] - path_pts[0]) if i == 0 else ((path_pts[-1] - path_pts[-2]) if i == n - 1 else (path_pts[i + 1] - path_pts[i - 1]))
        side, front = _ortho_frame(tan, fwd_hint)
        if prev_side is not None and side.dot(prev_side) < 0:
            side = -side
            front = -front
        prev_side = side

        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        ring_verts = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            pos = pt + side * (math.cos(ang) * rx) + front * (math.sin(ang) * ry)
            ring_verts.append(bm.verts.new(pos))
        rings.append(ring_verts)

    raw_zmin = min(p.z for p in path_pts)
    raw_zmax = max(p.z for p in path_pts)
    z_pad = max(1e-6, (raw_zmax - raw_zmin) * 0.08)
    g_zmin = raw_zmin - z_pad
    g_zmax = raw_zmax + z_pad
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        slot = seg_slots[min(i, len(seg_slots) - 1)]
        seg_faces = []
        for s in range(sides):
            sn = (s + 1) % sides
            try:
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                seg_faces.append(f)
                all_faces.append(f)
            except ValueError:
                pass
        map_bm_faces_to_slot(bm, seg_faces, slot, g_zmin, g_zmax)

    # Closed start & end caps so `bmesh.ops.recalc_face_normals` guarantees 100% outward normals!
    c0 = bm.verts.new(path_pts[0])
    cap0_faces = []
    for s in range(sides):
        sn = (s + 1) % sides
        try:
            f = bm.faces.new((c0, rings[0][sn], rings[0][s]))
            cap0_faces.append(f)
            all_faces.append(f)
        except ValueError:
            pass
    map_bm_faces_to_slot(bm, cap0_faces, seg_slots[0], path_pts[0].z - z_pad, path_pts[0].z + z_pad)

    c1 = bm.verts.new(path_pts[-1])
    cap1_faces = []
    for s in range(sides):
        sn = (s + 1) % sides
        try:
            f = bm.faces.new((c1, rings[-1][s], rings[-1][sn]))
            cap1_faces.append(f)
            all_faces.append(f)
        except ValueError:
            pass
    map_bm_faces_to_slot(bm, cap1_faces, seg_slots[-1], path_pts[-1].z - z_pad, path_pts[-1].z + z_pad)
    return all_faces


def add_lofted_tube(
    bm: bmesh.types.BMesh,
    path_pts: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_name: str,
    sides: int = 14,
    fwd_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> list:
    return add_segmented_limb_tube(bm, path_pts, radii_xy, [slot_name] * max(1, len(path_pts) - 1), sides=sides, fwd_hint=fwd_hint)


def add_open_garment_shell(
    bm: bmesh.types.BMesh,
    ring_centers: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_outer: str,
    slot_trim: str | None = None,
    arc_start: float = -0.34 * math.pi,
    arc_end: float = 1.34 * math.pi,
    segs: int = 16,
    thickness: float = 0.014,
    fwd_y: float = -1.0,
) -> list:
    """Build a manifold closed-wall 3D open-front coat, haori, cape, or slit skirt shell."""
    n = len(ring_centers)
    if n < 2:
        return []
    outer_grid: list[list] = []
    inner_grid: list[list] = []
    faces: list = []

    for i, c in enumerate(ring_centers):
        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        in_rx = max(rx * 0.20, rx - thickness)
        in_ry = max(ry * 0.20, ry - thickness)
        ro_row, ri_row = [], []
        for s in range(segs + 1):
            t = s / float(segs)
            ang = arc_start + (arc_end - arc_start) * t
            dx = math.cos(ang)
            dy_back = math.sin(ang) * (-fwd_y)
            po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
            pi = Vector((c.x + dx * in_rx, c.y + dy_back * in_ry, c.z))
            ro_row.append(bm.verts.new(po))
            ri_row.append(bm.verts.new(pi))
        outer_grid.append(ro_row)
        inner_grid.append(ri_row)

    outer_faces, trim_faces = [], []
    for i in range(n - 1):
        is_bottom_trim = (i == n - 2) and (slot_trim is not None)
        for s in range(segs):
            try:
                fo = bm.faces.new((outer_grid[i][s], outer_grid[i][s + 1], outer_grid[i + 1][s + 1], outer_grid[i + 1][s]))
                fi = bm.faces.new((inner_grid[i][s + 1], inner_grid[i][s], inner_grid[i + 1][s], inner_grid[i + 1][s + 1]))
                if is_bottom_trim or s == 0 or s == segs - 1:
                    trim_faces.extend([fo, fi])
                else:
                    outer_faces.extend([fo, fi])
                faces.extend([fo, fi])
            except ValueError:
                pass
        for edge_s in (0, segs):
            try:
                fe = (
                    bm.faces.new((outer_grid[i][0], inner_grid[i][0], inner_grid[i + 1][0], outer_grid[i + 1][0]))
                    if edge_s == 0
                    else bm.faces.new((inner_grid[i][segs], outer_grid[i][segs], outer_grid[i + 1][segs], inner_grid[i + 1][segs]))
                )
                trim_faces.append(fe)
                faces.append(fe)
            except ValueError:
                pass

    # Top & bottom closed manifold rims
    for s in range(segs):
        try:
            ft = bm.faces.new((inner_grid[0][s], outer_grid[0][s], outer_grid[0][s + 1], inner_grid[0][s + 1]))
            fb = bm.faces.new((outer_grid[n - 1][s], inner_grid[n - 1][s], inner_grid[n - 1][s + 1], outer_grid[n - 1][s + 1]))
            trim_faces.extend([ft, fb])
            faces.extend([ft, fb])
        except ValueError:
            pass

    zs = [p.z for p in ring_centers]
    z_pad = max(1e-6, (max(zs) - min(zs)) * 0.08)
    z0, z1 = min(zs) - z_pad, max(zs) + z_pad
    map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
    map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
    return faces


def finalize_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    subsurf_levels: int = 1,
) -> bpy.types.Object:
    if len(bm.verts) > 0:
        zs = [v.co.z for v in bm.verts]
        z_span = max(zs) - min(zs)
        merge_dist = 1e-5 if z_span > 0.2 else max(1e-8, z_span * 1e-5)
    else:
        merge_dist = 1e-5
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)

    if subsurf_levels > 0 and len(mesh.polygons) < 9500:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf_levels
        mod.render_levels = subsurf_levels
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


# ------------------------------------------------------------------ Sculpted Anime Head, Hair & Headgear


def build_anime_head_object(
    ctx: RigContext,
    spec: OrigCharSpec,
    head_center: Vector,
    head_r: float,
    face_mat: bpy.types.Material,
    body_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Create a sleek V-jaw anime head + lush full-coverage multi-layered 3D anime hair & headgear."""
    bm_face = bmesh.new()
    bm_acc = bmesh.new()
    fy = ctx.fwd_y

    # Sleek handsome/beautiful anime cranium & sharp V-taper jawline!
    rings_z = [-1.06, -0.84, -0.54, -0.18, 0.22, 0.62, 0.94, 1.12]
    ring_rx = [0.14, 0.38, 0.68, 0.84, 0.88, 0.85, 0.68, 0.32]
    ring_ry = [0.16, 0.44, 0.74, 0.90, 0.94, 0.90, 0.72, 0.32]
    y_shift = [0.18, 0.16, 0.09, 0.03, 0.0, -0.02, -0.03, -0.02]

    if spec.archetype in ("beast_hybrid", "dragon"):
        y_shift = [0.28, 0.44, 0.40, 0.18, 0.02, -0.02, -0.03, -0.02]
        ring_rx = [0.24, 0.52, 0.80, 0.92, 0.96, 0.90, 0.72, 0.34]

    sides = 22
    verts_grid = []
    for rz, rx, ry, ys in zip(rings_z, ring_rx, ring_ry, y_shift):
        row = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            ca, sa = math.cos(ang), math.sin(ang)
            nose_bump = 0.0
            frontness = sa * fy
            if frontness > 0.76 and -0.52 <= rz <= 0.02:
                nose_bump = ((frontness - 0.76) / 0.24) ** 1.6 * (0.13 if spec.archetype != "chibi" else 0.07)
            px = head_center.x + ca * rx * head_r
            py = head_center.y + (sa * ry + fy * ys) * head_r + fy * nose_bump * head_r
            pz = head_center.z + rz * head_r
            row.append(bm_face.verts.new(Vector((px, py, pz))))
        verts_grid.append(row)

    head_faces = []
    for i in range(len(verts_grid) - 1):
        for s in range(sides):
            sn = (s + 1) % sides
            head_faces.append(bm_face.faces.new((verts_grid[i][s], verts_grid[i][sn], verts_grid[i + 1][sn], verts_grid[i + 1][s])))

    v_bot = bm_face.verts.new(head_center + Vector((0.0, fy * 0.16 * head_r, -1.12 * head_r)))
    v_top = bm_face.verts.new(head_center + Vector((0.0, 0.0, 1.16 * head_r)))
    for s in range(sides):
        sn = (s + 1) % sides
        head_faces.append(bm_face.faces.new((v_bot, verts_grid[0][sn], verts_grid[0][s])))
        head_faces.append(bm_face.faces.new((v_top, verts_grid[-1][s], verts_grid[-1][sn])))

    uv_layer = bm_face.loops.layers.uv.verify()
    for f in head_faces:
        f_center = f.calc_center_median()
        rel = (f_center - head_center) / max(1e-4, head_r)
        is_front = (rel.y * fy) > 0.14 and -0.96 <= rel.z <= 0.74 and abs(rel.x) <= 0.80
        for loop in f.loops:
            lrel = (loop.vert.co - head_center) / max(1e-4, head_r)
            if is_front:
                u = 0.5 + (-fy) * (-lrel.x) * 0.56
                v = 0.49 + lrel.z * 0.50
                loop[uv_layer].uv = (clamp(u, 0.03, 0.97), clamp(v, 0.04, 0.96))
            else:
                loop[uv_layer].uv = (0.08, 0.50)

    face_obj = finalize_mesh_obj(f"Orig_{spec.slug}_HeadFace", bm_face, face_mat, subsurf_levels=1)

    # Ears + Beard + Full-Coverage Layered 3D Anime Hair + Headgear
    for side in (-1.0, 1.0):
        if spec.archetype in ("chibi", "beast_hybrid", "dragon"):
            e0 = head_center + Vector((side * 0.68 * head_r, -fy * 0.04 * head_r, 0.74 * head_r))
            e1 = head_center + Vector((side * 1.12 * head_r, -fy * 0.08 * head_r, 1.38 * head_r))
            ear_slot = "primary" if spec.archetype == "beast_hybrid" else "hair"
            add_lofted_tube(bm_acc, [e0, (e0 + e1) * 0.5, e1], [(0.22 * head_r, 0.14 * head_r), (0.16 * head_r, 0.10 * head_r), (0.03 * head_r, 0.02 * head_r)], ear_slot, sides=8)
        else:
            e0 = head_center + Vector((side * 0.85 * head_r, -fy * 0.04 * head_r, -0.22 * head_r))
            e1 = head_center + Vector((side * 0.98 * head_r, -fy * 0.10 * head_r, 0.12 * head_r))
            add_lofted_tube(bm_acc, [e0, e1], [(0.10 * head_r, 0.16 * head_r), (0.08 * head_r, 0.12 * head_r)], "skin", sides=8)

    if spec.facial_hair == "braided_beard":
        for bx_off, blen in [(-0.20, 1.15), (0.0, 1.40), (0.20, 1.15)]:
            b0 = head_center + Vector((bx_off * head_r, fy * 0.68 * head_r, -0.82 * head_r))
            b1 = b0 + Vector((bx_off * 0.3 * head_r, fy * 0.16 * head_r, -blen * head_r))
            pts = catmull_rom([b0, (b0 + b1) * 0.5 + Vector((0, fy * 0.06 * head_r, 0)), b1], 3)
            rads = [(0.16 * head_r * (1.0 - 0.65 * (k / max(1, len(pts) - 1))), 0.13 * head_r * (1.0 - 0.65 * (k / max(1, len(pts) - 1)))) for k in range(len(pts))]
            add_lofted_tube(bm_acc, pts, rads, "hair", sides=8)
    elif spec.facial_hair in ("full_dark_beard", "trimmed_royal"):
        scale_b = 0.85 if spec.facial_hair == "full_dark_beard" else 0.42
        for k in range(-2, 3):
            ang = k * 0.24
            b0 = head_center + Vector((math.sin(ang) * 0.50 * head_r, fy * math.cos(ang) * 0.72 * head_r, -0.72 * head_r))
            b1 = b0 + Vector((math.sin(ang) * 0.15 * head_r, fy * 0.12 * head_r, -scale_b * (1.0 - 0.18 * abs(k)) * head_r))
            add_lofted_tube(bm_acc, [b0, (b0 + b1) * 0.5, b1], [(0.16 * head_r, 0.13 * head_r), (0.12 * head_r, 0.10 * head_r), (0.03 * head_r, 0.03 * head_r)], "hair", sides=7)

    _build_anime_hair_locks(bm_acc, head_center, head_r, fy, spec)
    _build_headgear_mesh(bm_acc, head_center, head_r, fy, spec)

    acc_obj = finalize_mesh_obj(f"Orig_{spec.slug}_HeadGearHair", bm_acc, body_mat, subsurf_levels=1)
    return face_obj, acc_obj


def _add_hair_lock(
    bm: bmesh.types.BMesh,
    ctrl: list[Vector],
    w0: float,
    t0: float,
    slot: str = "hair",
) -> None:
    pts = catmull_rom(ctrl, 3)
    n = max(1, len(pts) - 1)
    rads = []
    for i in range(len(pts)):
        u = i / float(n)
        profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
        rads.append((max(w0 * 0.08, w0 * profile), max(t0 * 0.08, t0 * profile)))
    add_lofted_tube(bm, pts, rads, slot, sides=6)


def _build_anime_hair_locks(bm: bmesh.types.BMesh, hc: Vector, hr: float, fy: float, spec: OrigCharSpec) -> None:
    hs = spec.hair_style

    # 1. FULL ANIME HAIR DOME CANOPY covering upper cranium & nape while keeping eyebrows clearly visible!
    dome_pts = [
        hc + Vector((0.0, -fy * 0.28 * hr, -0.52 * hr)),
        hc + Vector((0.0, -fy * 0.16 * hr, 0.08 * hr)),
        hc + Vector((0.0, -fy * 0.04 * hr, 0.56 * hr)),
        hc + Vector((0.0, 0.0, 0.90 * hr)),
        hc + Vector((0.0, 0.0, 1.22 * hr)),
    ]
    add_lofted_tube(
        bm,
        dome_pts,
        [
            (0.74 * hr, 0.76 * hr),
            (0.94 * hr, 0.96 * hr),
            (0.96 * hr, 1.02 * hr),
            (0.90 * hr, 0.96 * hr),
            (0.38 * hr, 0.40 * hr),
        ],
        "hair",
        sides=18,
    )

    # 2. Temple Sideburns framing both sides of the anime face in front of ears
    for side in (-1.0, 1.0):
        sb0 = hc + Vector((side * 0.78 * hr, fy * 0.34 * hr, 0.58 * hr))
        sb1 = hc + Vector((side * 0.86 * hr, fy * 0.32 * hr, 0.08 * hr))
        sb2 = hc + Vector((side * 0.78 * hr, fy * 0.28 * hr, -0.44 * hr))
        _add_hair_lock(bm, [sb0, sb1, sb2], 0.22 * hr, 0.15 * hr, "hair")

    crown = hc + Vector((0.0, fy * 0.04 * hr, 1.18 * hr))

    # 3. Stylish parted Anime Forehead Bangs (revealing expressive eyebrows & eyes cleanly!)
    if hs not in ("slick_back", "buzz_marshal"):
        bang_xs = [-0.64, -0.36, 0.05, 0.38, 0.64]
        for idx_b, bx in enumerate(bang_xs):
            sweep = 0.20 if hs == "swept_cavalier" else (0.08 if bx > 0 else -0.08)
            b_mid = hc + Vector((bx * hr, fy * 0.84 * hr, 0.72 * hr))
            z_tip = (0.08 if (hs == "swept_cavalier" and bx > 0.1) else (0.28 + 0.08 * abs(bx))) * hr
            b_tip = hc + Vector(((bx + sweep) * hr, fy * 0.97 * hr, z_tip))
            slot_b = "glow" if hs == "solar_flames" else ("hair_tip" if (spec.hair_tip_hex and idx_b == 2) else "hair")
            _add_hair_lock(bm, [crown, b_mid, b_tip], 0.24 * hr, 0.13 * hr, slot_b)

    # 4. Signature Silhouette Spikes / Waves / Ponytail / Mane
    if hs in ("wild_spiky", "solar_flames", "spiky_warlord"):
        slot_tip = "glow" if hs == "solar_flames" else ("hair_tip" if spec.hair_tip_hex else "hair")
        n_sp = 16 if hs != "spiky_warlord" else 20
        lift = 0.88 if hs == "solar_flames" else 0.42
        for k in range(n_sp):
            ang = (2.0 * math.pi * k) / n_sp
            dx = math.sin(ang)
            dy = math.cos(ang) * fy
            if (dy * fy) > 0.55:
                continue  # Front already framed by thick bangs without blocking goggles!
            p0 = hc + Vector((dx * 0.72 * hr, dy * 0.74 * hr, 0.68 * hr))
            p1 = p0 + Vector((dx * 0.48 * hr, dy * 0.44 * hr, (0.28 + (k % 3) * 0.14) * lift * hr))
            p2 = p1 + Vector((dx * 0.42 * hr, dy * 0.36 * hr, (0.18 if hs == "solar_flames" else -0.16) * hr))
            _add_hair_lock(bm, [p0, p1, p2], 0.32 * hr, 0.22 * hr, slot_tip if k % 2 == 0 else "hair")

    elif hs in ("ronin_wolfcut", "high_ponytail", "feathered_phoenix"):
        for k in range(12):
            tx = ((k / 11.0) * 2.0 - 1.0) * 0.92
            p0 = hc + Vector((tx * hr, -fy * (0.68 + 0.25 * (1.0 - abs(tx))) * hr, 0.62 * hr))
            p1 = p0 + Vector((tx * 0.42 * hr, -fy * 0.48 * hr, 0.12 * hr))
            p2 = p1 + Vector((tx * 0.25 * hr, -fy * 0.32 * hr, -0.62 * hr))
            _add_hair_lock(bm, [p0, p1, p2], 0.30 * hr, 0.20 * hr, "hair_tip" if (k % 3 == 0 and spec.hair_tip_hex) else "hair")
        if hs == "high_ponytail":
            pt0 = hc + Vector((0.0, -fy * 0.82 * hr, 0.92 * hr))
            pt1 = pt0 + Vector((0.0, -fy * 0.72 * hr, 0.38 * hr))
            pt2 = pt1 + Vector((0.0, -fy * 0.52 * hr, -1.45 * hr))
            _add_hair_lock(bm, [pt0, pt1, pt2], 0.38 * hr, 0.30 * hr, "hair")

    elif hs in ("long_wavy", "symphony_mane", "lion_mane", "braided_titan"):
        length_m = 2.45 if hs != "symphony_mane" else 1.75
        for side in (-1.0, 1.0):
            f0 = hc + Vector((side * 0.76 * hr, fy * 0.48 * hr, 0.58 * hr))
            f1 = hc + Vector((side * 0.88 * hr, fy * 0.52 * hr, -0.38 * hr))
            f2 = hc + Vector((side * 0.78 * hr, fy * 0.44 * hr, -1.42 * hr))
            _add_hair_lock(bm, [f0, f1, f2], 0.24 * hr, 0.16 * hr, "hair")
        for k in range(13):
            tx = ((k / 12.0) * 2.0 - 1.0) * 0.96
            p0 = hc + Vector((tx * hr, -fy * (0.68 + 0.24 * (1.0 - abs(tx))) * hr, 0.62 * hr))
            p1 = p0 + Vector((tx * 0.28 * hr, -fy * 0.44 * hr, -0.92 * hr))
            p2 = p1 + Vector((math.sin(k * 1.3) * 0.16 * hr, -fy * 0.30 * hr, -length_m * hr))
            _add_hair_lock(bm, [p0, p1, p2], 0.32 * hr, 0.20 * hr, "hair_tip" if (k % 3 == 0 and spec.hair_tip_hex) else "hair")

    elif hs == "twin_waves":
        for side in (-1.0, 1.0):
            t0 = hc + Vector((side * 0.88 * hr, -fy * 0.22 * hr, 0.76 * hr))
            t1 = t0 + Vector((side * 0.55 * hr, -fy * 0.20 * hr, -0.45 * hr))
            t2 = t1 + Vector((side * 0.25 * hr, fy * 0.12 * hr, -1.48 * hr))
            _add_hair_lock(bm, [t0, t1, t2], 0.34 * hr, 0.26 * hr, "hair_tip" if spec.hair_tip_hex else "hair")

    elif hs == "cyber_crest":
        c0 = hc + Vector((0.0, fy * 0.48 * hr, 0.88 * hr))
        c1 = hc + Vector((0.0, fy * 1.08 * hr, 1.58 * hr))
        c2 = hc + Vector((0.0, -fy * 0.48 * hr, 1.30 * hr))
        add_lofted_tube(bm, [c0, c1, c2], [(0.38 * hr, 0.34 * hr), (0.46 * hr, 0.40 * hr), (0.18 * hr, 0.18 * hr)], "hair", sides=10)

    elif hs == "slick_back":
        for k in range(9):
            tx = ((k / 8.0) * 2.0 - 1.0) * 0.78
            p0 = hc + Vector((tx * hr, fy * 0.52 * hr, 0.88 * hr))
            p1 = hc + Vector((tx * 0.9 * hr, -fy * 0.98 * hr, 0.44 * hr))
            p2 = hc + Vector((tx * 0.76 * hr, -fy * 1.06 * hr, -0.52 * hr))
            _add_hair_lock(bm, [p0, p1, p2], 0.28 * hr, 0.16 * hr, "hair")


def _build_headgear_mesh(bm: bmesh.types.BMesh, hc: Vector, hr: float, fy: float, spec: OrigCharSpec) -> None:
    hg = spec.headgear
    if hg == "none":
        return

    if hg == "aviator_goggles":
        band_c = hc + Vector((0.0, 0.0, 0.72 * hr))
        add_lofted_tube(bm, [band_c - Vector((0, 0, 0.08 * hr)), band_c + Vector((0, 0, 0.08 * hr))], [(1.02 * hr, 1.08 * hr), (1.01 * hr, 1.07 * hr)], "boot", sides=20)
        for side in (-1.0, 1.0):
            lc = hc + Vector((side * 0.38 * hr, fy * 0.98 * hr, 0.75 * hr))
            l_end = lc + Vector((0.0, fy * 0.16 * hr, 0.0))
            add_lofted_tube(bm, [lc, l_end], [(0.26 * hr, 0.22 * hr), (0.24 * hr, 0.20 * hr)], "gold_metal", sides=12)
            add_lofted_tube(bm, [l_end, l_end + Vector((0, fy * 0.05 * hr, 0))], [(0.19 * hr, 0.16 * hr), (0.17 * hr, 0.14 * hr)], "glow", sides=12)

    elif hg == "forehead_band":
        bc = hc + Vector((0.0, 0.0, 0.62 * hr))
        add_lofted_tube(bm, [bc - Vector((0, 0, 0.11 * hr)), bc + Vector((0, 0, 0.11 * hr))], [(1.01 * hr, 1.07 * hr), (1.00 * hr, 1.06 * hr)], "accent", sides=20)
        for side in (-1.0, 1.0):
            t0 = hc + Vector((side * 0.18 * hr, -fy * 1.04 * hr, 0.58 * hr))
            t1 = t0 + Vector((side * 0.35 * hr, -fy * 0.55 * hr, -0.85 * hr))
            _add_hair_lock(bm, [t0, (t0 + t1) * 0.5, t1], 0.14 * hr, 0.05 * hr, "accent")

    elif hg in ("astral_crown", "valkyrie_circlet", "lotus_tiara", "sovereign_circlet"):
        bc = hc + Vector((0.0, 0.0, 0.84 * hr))
        add_lofted_tube(bm, [bc, bc + Vector((0, 0, 0.14 * hr))], [(0.98 * hr, 1.04 * hr), (1.00 * hr, 1.06 * hr)], "gold_metal", sides=20)
        spire0 = hc + Vector((0.0, fy * 1.02 * hr, 0.84 * hr))
        spire1 = hc + Vector((0.0, fy * 1.08 * hr, 1.48 * hr))
        add_lofted_tube(bm, [spire0, spire1], [(0.18 * hr, 0.08 * hr), (0.02 * hr, 0.02 * hr)], "gold_metal", sides=6)
        if hg == "valkyrie_circlet":
            for side in (-1.0, 1.0):
                w0 = hc + Vector((side * 0.98 * hr, 0.0, 0.88 * hr))
                w1 = w0 + Vector((side * 0.45 * hr, -fy * 0.45 * hr, 0.65 * hr))
                add_lofted_tube(bm, [w0, w1], [(0.08 * hr, 0.22 * hr), (0.02 * hr, 0.05 * hr)], "inner", sides=6)

    elif hg == "horned_helm":
        add_lofted_tube(
            bm,
            [hc + Vector((0, 0, 0.52 * hr)), hc + Vector((0, 0, 0.96 * hr)), hc + Vector((0, 0, 1.22 * hr))],
            [(1.04 * hr, 1.10 * hr), (1.00 * hr, 1.06 * hr), (0.42 * hr, 0.42 * hr)],
            "secondary",
            sides=18,
        )
        for side in (-1.0, 1.0):
            h0 = hc + Vector((side * 0.82 * hr, fy * 0.12 * hr, 0.82 * hr))
            h1 = h0 + Vector((side * 0.78 * hr, fy * 0.32 * hr, 0.48 * hr))
            h2 = h1 + Vector((-side * 0.18 * hr, fy * 0.36 * hr, 0.92 * hr))
            pts = catmull_rom([h0, h1, h2], 4)
            rads = [(0.22 * hr * (1.0 - 0.85 * (i / max(1, len(pts) - 1))), 0.20 * hr * (1.0 - 0.85 * (i / max(1, len(pts) - 1)))) for i in range(len(pts))]
            add_lofted_tube(bm, pts, rads, "gold_metal", sides=10)

    elif hg == "spirit_antler_hood":
        add_lofted_tube(
            bm,
            [hc + Vector((0, -fy * 0.08 * hr, 0.36 * hr)), hc + Vector((0, -fy * 0.12 * hr, 0.98 * hr)), hc + Vector((0, -fy * 0.38 * hr, 1.36 * hr))],
            [(1.14 * hr, 1.16 * hr), (1.10 * hr, 1.14 * hr), (0.32 * hr, 0.36 * hr)],
            "primary",
            sides=18,
        )
        for side in (-1.0, 1.0):
            a0 = hc + Vector((side * 0.74 * hr, fy * 0.08 * hr, 0.96 * hr))
            a1 = a0 + Vector((side * 0.58 * hr, 0.0, 0.62 * hr))
            a2 = a1 + Vector((side * 0.22 * hr, fy * 0.15 * hr, 0.52 * hr))
            add_lofted_tube(bm, [a0, a1, a2], [(0.13 * hr, 0.13 * hr), (0.10 * hr, 0.10 * hr), (0.03 * hr, 0.03 * hr)], "glow", sides=8)
            add_lofted_tube(bm, [a1, a1 + Vector((-side * 0.15 * hr, fy * 0.12 * hr, 0.38 * hr))], [(0.08 * hr, 0.08 * hr), (0.02 * hr, 0.02 * hr)], "glow", sides=6)

    elif hg == "falcon_visor_mask":
        m0 = hc + Vector((0.0, fy * 0.92 * hr, -0.10 * hr))
        m1 = hc + Vector((0.0, fy * 1.02 * hr, 0.48 * hr))
        add_lofted_tube(bm, [m0, m1], [(0.78 * hr, 0.22 * hr), (0.90 * hr, 0.24 * hr)], "inner", sides=12)
        for side in (-1.0, 1.0):
            w0 = hc + Vector((side * 0.40 * hr, fy * 1.04 * hr, 0.26 * hr))
            w1 = hc + Vector((side * 1.26 * hr, fy * 0.55 * hr, 0.82 * hr))
            add_lofted_tube(bm, [w0, w1], [(0.24 * hr, 0.08 * hr), (0.04 * hr, 0.03 * hr)], "gold_metal", sides=6)

    elif hg == "arctic_fur_hood":
        add_lofted_tube(
            bm,
            [hc + Vector((0, -fy * 0.05 * hr, 0.54 * hr)), hc + Vector((0, -fy * 0.08 * hr, 1.08 * hr)), hc + Vector((0, -fy * 0.22 * hr, 1.28 * hr))],
            [(1.12 * hr, 1.16 * hr), (1.06 * hr, 1.12 * hr), (0.46 * hr, 0.52 * hr)],
            "inner",
            sides=18,
        )

    elif hg in ("assassin_crest_hat", "syndicate_fedora", "conductor_bicorne", "void_tricorne", "ronin_bamboo_kasa", "marshal_visor_cap"):
        brim_z = hc.z + 0.68 * hr
        if hg == "ronin_bamboo_kasa":
            add_lofted_tube(bm, [Vector((hc.x, hc.y, brim_z - 0.05 * hr)), Vector((hc.x, hc.y, brim_z + 0.68 * hr))], [(1.92 * hr, 1.92 * hr), (0.08 * hr, 0.08 * hr)], "accent", sides=24)
        elif hg == "marshal_visor_cap":
            add_lofted_tube(bm, [Vector((hc.x, hc.y, brim_z)), Vector((hc.x, hc.y, brim_z + 0.42 * hr))], [(1.02 * hr, 1.08 * hr), (1.08 * hr, 1.14 * hr)], "secondary", sides=18)
            v0 = Vector((hc.x, hc.y + fy * 0.85 * hr, brim_z + 0.04 * hr))
            v1 = Vector((hc.x, hc.y + fy * 1.42 * hr, brim_z - 0.08 * hr))
            add_lofted_tube(bm, [v0, v1], [(0.72 * hr, 0.06 * hr), (0.46 * hr, 0.03 * hr)], "boot", sides=10)
        else:
            brim_rx = 1.54 * hr if hg in ("void_tricorne", "conductor_bicorne") else 1.36 * hr
            crown_h = 0.82 * hr if hg == "assassin_crest_hat" else 0.54 * hr
            slot_hat = "inner" if hg == "assassin_crest_hat" else "secondary"
            add_lofted_tube(
                bm,
                [
                    Vector((hc.x, hc.y, brim_z)),
                    Vector((hc.x, hc.y, brim_z + 0.07 * hr)),
                    Vector((hc.x, hc.y, brim_z + 0.09 * hr)),
                    Vector((hc.x, hc.y, brim_z + crown_h)),
                ],
                [(brim_rx, 1.34 * hr), (brim_rx, 1.34 * hr), (0.94 * hr, 0.98 * hr), (1.00 * hr, 1.02 * hr)],
                slot_hat,
                sides=22,
            )
            add_lofted_tube(
                bm,
                [Vector((hc.x, hc.y, brim_z + 0.09 * hr)), Vector((hc.x, hc.y, brim_z + 0.24 * hr))],
                [(0.99 * hr, 1.03 * hr), (1.00 * hr, 1.04 * hr)],
                "gold_metal",
                sides=22,
            )


# ------------------------------------------------------------------ Seamless Continuous Body, Garments & Weapons


def _joint_pos(ctx: RigContext, key: str, fallback: Vector) -> Vector:
    bname = ctx.anat.get(key)
    if bname and bname in ctx.bone_world_head:
        return ctx.bone_world_head[bname].copy()
    return fallback.copy()


def build_humanoid_body_and_outfit(
    ctx: RigContext,
    spec: OrigCharSpec,
    body_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, Vector, float, dict[str, tuple[bpy.types.Object, str]]]:
    """Construct ONE continuous seamless Subsurf anime body, limbs, boots & layered 3D costume."""
    bm = bmesh.new()
    H = ctx.height
    fy = ctx.fwd_y

    z0 = ctx.mn.z
    pelvis = _joint_pos(ctx, "pelvis", Vector((ctx.cx, ctx.cy, z0 + 0.52 * H)))
    chest = _joint_pos(ctx, "chest", Vector((ctx.cx, ctx.cy, z0 + 0.68 * H)))
    neck = _joint_pos(ctx, "neck", Vector((ctx.cx, ctx.cy, z0 + 0.81 * H)))
    head_p = _joint_pos(ctx, "head", Vector((ctx.cx, ctx.cy, z0 + 0.87 * H)))

    if neck.z < chest.z or (neck - chest).length < 0.03 * H:
        neck = chest.lerp(head_p, 0.68)
    if head_p.z < neck.z or (head_p - neck).length < 0.02 * H:
        head_p = neck + Vector((0.0, 0.0, 0.07 * H))

    is_fem = spec.gender == "female"
    if is_fem and spec.garment == "tropical_resort":
        spec = replace(spec, garment="valkyrie_corset_skirt")
    is_chibi = spec.archetype == "chibi"
    is_titan = spec.archetype == "titan"
    is_mecha = spec.archetype == "mecha"
    ms = spec.muscle_scale

    uarm_l = _joint_pos(ctx, "uarm_l", chest + Vector((0.14 * H, 0.0, 0.06 * H)))
    uarm_r = _joint_pos(ctx, "uarm_r", chest + Vector((-0.14 * H, 0.0, 0.06 * H)))
    sh_avg_z = 0.5 * (uarm_l.z + uarm_r.z)
    if head_p.z < sh_avg_z + 0.035 * H:
        head_p = Vector((head_p.x, head_p.y, sh_avg_z + 0.055 * H))
    if neck.z < sh_avg_z + 0.008 * H:
        neck = Vector((neck.x, neck.y, min(head_p.z - 0.025 * H, sh_avg_z + 0.015 * H)))

    head_r = H * (0.145 if is_chibi else (0.075 if is_titan else 0.084)) * spec.head_scale
    head_center = head_p + Vector((0.0, fy * 0.014 * H, 0.58 * head_r))

    farm_l = _joint_pos(ctx, "farm_l", uarm_l + Vector((0.12 * H, 0.0, -0.08 * H)))
    farm_r = _joint_pos(ctx, "farm_r", uarm_r + Vector((-0.12 * H, 0.0, -0.08 * H)))
    hand_l = _joint_pos(ctx, "hand_l", farm_l + Vector((0.11 * H, 0.0, -0.08 * H)))
    hand_r = _joint_pos(ctx, "hand_r", farm_r + Vector((-0.11 * H, 0.0, -0.08 * H)))

    thigh_l = _joint_pos(ctx, "thigh_l", pelvis + Vector((0.065 * H, 0.0, -0.03 * H)))
    thigh_r = _joint_pos(ctx, "thigh_r", pelvis + Vector((-0.065 * H, 0.0, -0.03 * H)))
    foot_l = _joint_pos(ctx, "foot_l", Vector((thigh_l.x, thigh_l.y, z0 + 0.055 * H)))
    foot_r = _joint_pos(ctx, "foot_r", Vector((thigh_r.x, thigh_r.y, z0 + 0.055 * H)))
    calf_l = _joint_pos(ctx, "calf_l", thigh_l.lerp(foot_l, 0.50))
    calf_r = _joint_pos(ctx, "calf_r", thigh_r.lerp(foot_r, 0.50))
    if (calf_l - thigh_l).length < 0.04 * H:
        calf_l = thigh_l.lerp(foot_l, 0.50)
        calf_r = thigh_r.lerp(foot_r, 0.50)

    max_sh_half = (0.185 if (is_titan or is_mecha) else (0.115 if is_fem else 0.135)) * H
    shoulder_half = clamp(abs(uarm_l.x - uarm_r.x) * 0.50, 0.080 * H, max_sh_half)
    hip_half = clamp(abs(thigh_l.x - thigh_r.x) * 0.62, 0.055 * H, shoulder_half * (0.94 if is_fem else 0.86))

    # 1. Continuous Torso -> Neck Column (tucked slender anime neck!)
    torso_slot = (
        "skin"
        if spec.garment in ("shirtless_sash", "open_vest_sash", "tropical_resort")
        else ("inner" if spec.garment in ("cavalier_suit", "long_battle_coat", "admiral_mantle") else "primary")
    )
    if spec.archetype == "beast_hybrid":
        torso_slot = "primary"

    p_crotch = pelvis - Vector((0.0, 0.0, 0.045 * H))
    p_hip = pelvis
    p_waist = pelvis.lerp(chest, 0.44)
    p_rib = pelvis.lerp(chest, 0.84)
    p_sh = neck.lerp(chest, 0.30)
    neck_base = neck - Vector((0.0, fy * 0.008 * H, 0.0))
    neck_top = head_center + Vector((0.0, -fy * 0.14 * head_r, -0.66 * head_r))

    w_hip = hip_half * (1.14 if is_fem else (1.20 if is_titan else 1.04))
    w_waist = shoulder_half * (0.52 if is_fem else (0.84 if is_titan else 0.70)) * spec.torso_taper
    w_chest = shoulder_half * (0.84 if is_fem else (1.12 if is_titan else 0.95)) * ms
    w_top = shoulder_half * (0.78 if is_fem else 0.94) * ms
    nr = head_r * (0.27 if is_fem else (0.44 if is_titan else 0.33))

    d_hip = w_hip * 0.70
    d_waist = w_waist * 0.66
    d_chest = w_chest * (0.74 if is_fem else 0.66)

    p_rib_front = p_rib + (Vector((0.0, fy * 0.016 * H, 0.0)) if is_fem else Vector((0.0, 0.0, 0.0)))
    add_segmented_limb_tube(
        bm,
        [p_crotch, p_hip, p_waist, p_rib_front, p_sh, neck_base, neck_top],
        [
            (w_hip * 0.75, d_hip * 0.75),
            (w_hip, d_hip),
            (w_waist, d_waist),
            (w_chest, d_chest * (1.14 if is_fem else 1.0)),
            (w_top, d_chest * 0.76),
            (nr * 1.12, nr * 1.05),
            (nr * 0.95, nr * 0.92),
        ],
        ["secondary", "accent", torso_slot, torso_slot, torso_slot, "skin"],
        sides=16,
    )

    # 2. ONE CONTINUOUS SEAMLESS ARM per side (Clavicle -> Shoulder -> Bicep -> Elbow -> Forearm -> Cuff -> Hand!)
    bare_arms = spec.garment in ("open_vest_sash", "shirtless_sash", "tropical_resort", "valkyrie_corset_skirt", "imperial_gown", "karate_gi")
    sleeve_slot = "skin" if bare_arms else ("primary" if spec.garment != "cavalier_suit" else "secondary")
    if spec.archetype == "beast_hybrid":
        sleeve_slot = "primary"
    fore_slot = "skin" if (bare_arms or spec.garment == "ronin_haori") and spec.archetype != "beast_hybrid" else sleeve_slot
    cuff_slot = "accent" if bare_arms else "inner"
    hand_slot = "boot" if spec.garment in ("cavalier_suit", "admiral_mantle", "astro_cyber_hoodie") else ("primary" if spec.archetype == "beast_hybrid" else "skin")

    arm_r = H * (0.031 if is_fem else (0.056 if (is_titan or is_mecha) else 0.039)) * ms
    for side, ua, fa, ha in [(-1.0, uarm_r, farm_r, hand_r), (1.0, uarm_l, farm_l, hand_l)]:
        sh_anchor_x = chest.x + side * min(abs(ua.x - chest.x) * 0.68, w_top * 0.72)
        sh_in = Vector((sh_anchor_x, p_sh.y * 0.45 + ua.y * 0.55, p_sh.z * 0.45 + ua.z * 0.55))
        arm_dir = (ha - fa).normalized() if (ha - fa).length > 1e-4 else Vector((side, 0.0, -0.5)).normalized()
        palm_mid = ha + arm_dir * (0.026 * H)
        palm_tip = ha + arm_dir * (0.052 * H)

        if is_mecha:
            add_segmented_limb_tube(
                bm,
                [sh_in, ua, ua.lerp(fa, 0.55), fa, fa.lerp(ha, 0.55), ha, palm_tip],
                [
                    (arm_r * 1.15, arm_r * 1.15),
                    (arm_r * 1.75, arm_r * 1.75),
                    (arm_r * 1.35, arm_r * 1.35),
                    (arm_r * 1.25, arm_r * 1.25),
                    (arm_r * 1.75, arm_r * 1.75),
                    (arm_r * 1.65, arm_r * 1.55),
                    (arm_r * 1.15, arm_r * 1.05),
                ],
                ["accent", "accent", "secondary", "primary", "primary", "glow"],
                sides=12,
            )
        else:
            # 3 bend-rings right around the elbow (`fa`) so animations flex smoothly with ZERO sausage gaps!
            add_segmented_limb_tube(
                bm,
                [
                    sh_in,
                    ua,
                    ua.lerp(fa, 0.48),
                    ua.lerp(fa, 0.86),
                    fa,
                    fa.lerp(ha, 0.16),
                    fa.lerp(ha, 0.68),
                    ha,
                    palm_mid,
                    palm_tip,
                ],
                [
                    (arm_r * 1.05, arm_r * 1.02),
                    (arm_r * 1.12, arm_r * 1.08),
                    (arm_r * 1.04, arm_r * 1.00),
                    (arm_r * 0.88, arm_r * 0.88),
                    (arm_r * 0.84, arm_r * 0.84),
                    (arm_r * 0.90, arm_r * 0.88),
                    (arm_r * 0.80, arm_r * 0.78),
                    (arm_r * 0.72, arm_r * 0.64),
                    (arm_r * 0.84, arm_r * 0.64),
                    (arm_r * 0.54, arm_r * 0.40),
                ],
                [
                    sleeve_slot,
                    sleeve_slot,
                    sleeve_slot,
                    sleeve_slot,
                    fore_slot,
                    fore_slot,
                    cuff_slot,
                    hand_slot,
                    hand_slot,
                ],
                sides=12,
            )

    # 3. ONE CONTINUOUS SEAMLESS LEG per side (Pelvis-Hip -> Thigh -> Knee -> Calf -> Boot -> Foot!)
    leg_r = H * (0.047 if is_fem else (0.070 if is_titan else 0.053)) * ms
    bare_legs = spec.trouser_style in ("battle_skirt", "shorts_greaves", "war_kilt") or spec.garment in ("tropical_resort", "valkyrie_corset_skirt")
    thigh_slot = "secondary" if spec.trouser_style == "shorts_greaves" else ("skin" if bare_legs else "secondary")
    if spec.archetype == "beast_hybrid":
        thigh_slot = "secondary"
    shin_slot = "skin" if (bare_legs or spec.trouser_style in ("cropped_cuffed", "shorts_greaves")) else thigh_slot
    cuff_k_slot = "inner" if spec.trouser_style == "cropped_cuffed" else shin_slot
    boot_s = "glow" if spec.garment == "astro_cyber_hoodie" else "boot"

    for side, th, ca, fo in [(-1.0, thigh_r, calf_r, foot_r), (1.0, thigh_l, calf_l, foot_l)]:
        p_scale = 1.24 if spec.trouser_style == "baggy_hakama" else (1.10 if spec.trouser_style == "cropped_cuffed" else 1.0)
        hip_in = p_hip.lerp(th, 0.78)
        ankle_low = Vector((fo.x, fo.y, z0 + 0.030 * H))

        add_segmented_limb_tube(
            bm,
            [
                hip_in,
                th,
                th.lerp(ca, 0.50),
                th.lerp(ca, 0.86),
                ca,
                ca.lerp(ankle_low, 0.16),
                ca.lerp(ankle_low, 0.46),
                ca.lerp(ankle_low, 0.62),
                ankle_low,
            ],
            [
                (leg_r * 1.12 * p_scale, leg_r * 1.08 * p_scale),
                (leg_r * 1.16 * p_scale, leg_r * 1.12 * p_scale),
                (leg_r * 1.04 * p_scale, leg_r * 1.02 * p_scale),
                (leg_r * 0.88 * p_scale, leg_r * 0.88 * p_scale),
                (leg_r * 0.85 * p_scale, leg_r * 0.85 * p_scale),
                (leg_r * 0.90 * p_scale, leg_r * 0.90 * p_scale),
                (leg_r * 0.92, leg_r * 0.92),
                (leg_r * 0.84, leg_r * 0.84),
                (leg_r * 0.72, leg_r * 0.72),
            ],
            [
                thigh_slot,
                thigh_slot,
                thigh_slot,
                thigh_slot,
                thigh_slot if spec.trouser_style == "cropped_cuffed" else shin_slot,
                cuff_k_slot,
                shin_slot if spec.trouser_style == "cropped_cuffed" else "boot",
                "boot",
            ],
            sides=12,
        )
        # Sculpted Boot Foot planted cleanly on ground `z0`
        heel_pt = Vector((fo.x, fo.y - fy * 0.032 * H, z0 + 0.025 * H))
        toe_pt = Vector((fo.x, fo.y + fy * 0.098 * H, z0 + 0.020 * H))
        add_lofted_tube(
            bm,
            [heel_pt, heel_pt.lerp(toe_pt, 0.55), toe_pt],
            [(leg_r * 0.68, leg_r * 0.56), (leg_r * 0.72, leg_r * 0.54), (leg_r * 0.48, leg_r * 0.32)],
            boot_s,
            sides=10,
            fwd_hint=Vector((0.0, 0.0, 1.0)),
        )

    # 4. Layered 3D Outer Coats, Haori, Cavalier Suits, Skirts & Capes
    g = spec.garment
    if g in ("open_vest_sash", "long_battle_coat", "ronin_haori", "astro_cyber_hoodie"):
        hem_z = p_waist.z - (0.03 * H if g in ("open_vest_sash", "astro_cyber_hoodie") else 0.24 * H)
        collar_z = neck.z + 0.02 * H
        add_open_garment_shell(
            bm,
            [
                Vector((chest.x, chest.y, collar_z)),
                Vector((chest.x, chest.y, p_rib.z)),
                Vector((pelvis.x, pelvis.y, p_waist.z)),
                Vector((pelvis.x, pelvis.y, hem_z)),
            ],
            [
                (w_top * 0.94, d_chest * 0.90),
                (w_chest * 1.15, d_chest * 1.15),
                (w_waist * 1.18, d_waist * 1.18),
                (w_hip * (1.24 if g == "open_vest_sash" else 1.50), d_hip * (1.22 if g == "open_vest_sash" else 1.46)),
            ],
            slot_outer="primary",
            slot_trim="accent",
            arc_start=-0.30 * math.pi,
            arc_end=1.30 * math.pi,
            thickness=0.012 * H,
            fwd_y=fy,
        )
        s0 = p_hip + Vector((w_hip * 1.02, fy * 0.14 * d_hip, 0.0))
        s1 = s0 + Vector((0.055 * H, -fy * 0.04 * H, -0.19 * H))
        add_lofted_tube(bm, [s0, (s0 + s1) * 0.5, s1], [(0.026 * H, 0.012 * H), (0.034 * H, 0.012 * H), (0.016 * H, 0.008 * H)], "accent", sides=6)

    elif g in ("cavalier_suit", "admiral_mantle"):
        add_open_garment_shell(
            bm,
            [
                Vector((chest.x, chest.y, neck.z + 0.015 * H)),
                Vector((chest.x, chest.y, p_rib.z)),
                Vector((pelvis.x, pelvis.y, p_hip.z - 0.11 * H)),
            ],
            [(w_top * 0.95, d_chest * 0.90), (w_chest * 1.12, d_chest * 1.12), (w_hip * 1.24, d_hip * 1.24)],
            slot_outer="primary",
            slot_trim="gold_metal",
            arc_start=-0.42 * math.pi,
            arc_end=1.42 * math.pi,
            thickness=0.010 * H,
            fwd_y=fy,
        )
        t0 = Vector((chest.x, chest.y + fy * d_chest * 0.98, neck.z - 0.02 * H))
        t1 = Vector((pelvis.x, pelvis.y + fy * d_waist * 1.05, p_waist.z + 0.02 * H))
        add_lofted_tube(bm, [t0, t1], [(0.022 * H, 0.010 * H), (0.016 * H, 0.008 * H)], "accent", sides=6)

    elif g in ("valkyrie_corset_skirt", "imperial_gown", "tropical_resort"):
        hem_drop = 0.28 * H if g == "imperial_gown" else 0.15 * H
        add_open_garment_shell(
            bm,
            [
                Vector((pelvis.x, pelvis.y, p_waist.z)),
                Vector((pelvis.x, pelvis.y, p_hip.z - 0.03 * H)),
                Vector((pelvis.x, pelvis.y, p_hip.z - hem_drop)),
            ],
            [(w_waist * 1.06, d_waist * 1.06), (w_hip * 1.14, d_hip * 1.12), (w_hip * 1.32, d_hip * 1.26)],
            slot_outer="primary" if g == "imperial_gown" else "secondary",
            slot_trim="gold_metal",
            arc_start=-0.34 * math.pi if g == "imperial_gown" else -0.44 * math.pi,
            arc_end=1.34 * math.pi if g == "imperial_gown" else 1.44 * math.pi,
            thickness=0.009 * H,
            fwd_y=fy,
        )

    elif g in ("titan_warlord_armor", "viking_fur_cape"):
        for side, ua in [(-1.0, uarm_r), (1.0, uarm_l)]:
            pc = ua + Vector((side * 0.02 * H, 0.0, 0.03 * H))
            add_lofted_tube(bm, [pc - Vector((side * 0.04 * H, 0, 0)), pc + Vector((side * 0.07 * H, 0, 0.03 * H))], [(arm_r * 1.72, arm_r * 1.62), (arm_r * 0.55, arm_r * 0.55)], "gold_metal", sides=10)
        add_open_garment_shell(
            bm,
            [Vector((pelvis.x, pelvis.y, p_hip.z)), Vector((pelvis.x, pelvis.y, p_hip.z - 0.21 * H))],
            [(w_hip * 1.18, d_hip * 1.18), (w_hip * 1.46, d_hip * 1.42)],
            slot_outer="secondary",
            slot_trim="gold_metal",
            arc_start=-0.35 * math.pi,
            arc_end=1.35 * math.pi,
            thickness=0.011 * H,
            fwd_y=fy,
        )

    # 5. Draped Capes / Mantles / Wings / Cloud Stole
    cs = spec.cape_style
    if cs in ("admiral_coat", "royal_fur_cape", "feather_plume_cloak", "marksman_scarf_cape"):
        cape_slot = "inner" if cs == "admiral_coat" else ("primary" if cs == "feather_plume_cloak" else "secondary")
        trim_slot = "gold_metal" if cs == "admiral_coat" else "inner"
        add_open_garment_shell(
            bm,
            [
                Vector((chest.x, chest.y, neck.z + 0.03 * H)),
                Vector((chest.x, chest.y, chest.z)),
                Vector((pelvis.x, pelvis.y, pelvis.z)),
                Vector((pelvis.x, pelvis.y - fy * 0.08 * H, z0 + 0.16 * H)),
            ],
            [
                (shoulder_half * 0.96, d_chest * 0.96),
                (shoulder_half * 1.36, d_chest * 1.30),
                (shoulder_half * 1.48, d_hip * 1.44),
                (shoulder_half * 1.76, d_hip * 1.66),
            ],
            slot_outer=cape_slot,
            slot_trim=trim_slot,
            arc_start=-0.08 * math.pi,
            arc_end=1.08 * math.pi,
            thickness=0.012 * H,
            fwd_y=fy,
        )
        for side, ua in [(-1.0, uarm_r), (1.0, uarm_l)]:
            ep0 = neck.lerp(ua, 0.45) + Vector((0, 0, 0.02 * H))
            ep1 = ua + Vector((side * 0.04 * H, 0, 0.015 * H))
            add_lofted_tube(bm, [ep0, ep1], [(0.034 * H, 0.046 * H), (0.040 * H, 0.050 * H)], trim_slot, sides=10)

    elif cs == "flame_cloud_stole":
        # Sleek celestial aura ribbon arching gracefully BEHIND shoulders & head with wispy curl tips!
        stole_pts = []
        for k in range(13):
            t = k / 12.0
            ang = 0.06 * math.pi + 0.88 * math.pi * t
            flare = 1.38 + 0.14 * math.sin(t * 3.0 * math.pi)
            sx = chest.x + math.cos(ang) * shoulder_half * flare
            sy = chest.y - fy * (0.55 + 0.42 * math.sin(ang)) * shoulder_half
            sz = neck.z + (0.20 * (math.sin(t * math.pi) ** 0.8) - 0.06 * (1.0 - math.sin(t * math.pi))) * H
            stole_pts.append(Vector((sx, sy, sz)))
        pts_s = catmull_rom(stole_pts, 3)
        n_ps = max(1, len(pts_s) - 1)
        rads_s = []
        for i in range(len(pts_s)):
            ut = i / float(n_ps)
            env = math.sin(ut * math.pi) ** 0.65
            billow = 0.82 + 0.24 * math.sin(ut * 5.0 * math.pi)
            r_val = max(0.004 * H, 0.019 * H * env * billow)
            rads_s.append((r_val, r_val * 0.82))
        add_lofted_tube(bm, pts_s, rads_s, "glow", sides=10)

    elif cs in ("phoenix_wings", "demon_wings", "abyssal_wings"):
        w_slot = "glow" if cs == "phoenix_wings" else ("primary" if cs == "demon_wings" else "secondary")
        for side in (-1.0, 1.0):
            root_w = chest + Vector((side * 0.06 * H, -fy * d_chest * 0.85, 0.04 * H))
            elbow_w = root_w + Vector((side * 0.34 * H, -fy * 0.16 * H, 0.26 * H))
            tip_w = elbow_w + Vector((side * 0.42 * H, -fy * 0.14 * H, 0.12 * H))
            add_lofted_tube(bm, [root_w, elbow_w, tip_w], [(0.042 * H, 0.032 * H), (0.034 * H, 0.026 * H), (0.012 * H, 0.012 * H)], w_slot, sides=8)
            for f_i in range(5):
                ft = (f_i + 1) / 5.5
                f0 = root_w.lerp(tip_w, ft)
                f1 = f0 + Vector((side * 0.08 * H, -fy * 0.12 * H, -(0.22 + 0.14 * math.sin(ft * math.pi)) * H))
                add_lofted_tube(bm, [f0, f1], [(0.036 * H, 0.012 * H), (0.008 * H, 0.004 * H)], "accent" if f_i % 2 == 1 and cs == "phoenix_wings" else w_slot, sides=6)

    if ctx.extra_bones["tails"] or spec.archetype in ("beast_hybrid", "chibi"):
        if spec.archetype == "chibi":
            t0 = pelvis + Vector((0.0, -fy * d_hip * 0.95, 0.0))
            t1 = t0 + Vector((0.0, -fy * 0.14 * H, 0.08 * H))
            add_lofted_tube(bm, [t0, t1], [(0.035 * H, 0.035 * H), (0.055 * H, 0.055 * H)], "hair", sides=8)
        elif ctx.extra_bones["tails"]:
            t_pts = [ctx.bone_world_head[bn] for bn in ctx.extra_bones["tails"]] + [ctx.bone_world_tail[ctx.extra_bones["tails"][-1]]]
            pts_t = catmull_rom(t_pts, 3)
            rads_t = [(0.032 * H * (1.0 - 0.55 * (i / max(1, len(pts_t) - 1))), 0.032 * H * (1.0 - 0.55 * (i / max(1, len(pts_t) - 1)))) for i in range(len(pts_t))]
            add_lofted_tube(bm, pts_t, rads_t, "primary", sides=8)

    body_obj = finalize_mesh_obj(f"Orig_{spec.slug}_BodyOutfit", bm, body_mat, subsurf_levels=1)
    rigid_props = _build_rigid_weapons_and_props(ctx, spec, body_mat, chest, pelvis, hand_l, hand_r, uarm_r)
    return body_obj, head_center, head_r, rigid_props


def _build_sword_bm(
    bm: bmesh.types.BMesh,
    grip_origin: Vector,
    blade_dir: Vector,
    edge_dir: Vector,
    H: float,
    blade_len_mult: float = 0.54,
    blade_slot: str = "weapon",
    guard_slot: str = "gold_metal",
    hilt_slot: str = "secondary",
    curved: float = 0.035,
) -> None:
    bdir = blade_dir.normalized()
    edir = edge_dir.normalized()
    pommel = grip_origin - bdir * (0.11 * H)
    guard = grip_origin + bdir * (0.03 * H)
    mid = guard + bdir * (blade_len_mult * 0.55 * H) + edir * (curved * 0.4 * H)
    tip = guard + bdir * (blade_len_mult * H) + edir * (curved * H)

    add_lofted_tube(bm, [pommel, guard], [(0.013 * H, 0.016 * H), (0.014 * H, 0.017 * H)], hilt_slot, sides=8)
    add_lofted_tube(bm, [guard - bdir * 0.008 * H, guard + bdir * 0.010 * H], [(0.042 * H, 0.048 * H), (0.040 * H, 0.046 * H)], guard_slot, sides=8)
    add_lofted_tube(
        bm,
        [guard + bdir * 0.010 * H, mid, tip],
        [(0.007 * H, 0.022 * H), (0.006 * H, 0.020 * H), (0.0015 * H, 0.003 * H)],
        blade_slot,
        sides=6,
        fwd_hint=edir,
    )


def _build_rigid_weapons_and_props(
    ctx: RigContext,
    spec: OrigCharSpec,
    body_mat: bpy.types.Material,
    chest: Vector,
    pelvis: Vector,
    hand_l: Vector,
    hand_r: Vector,
    uarm_r: Vector,
) -> dict[str, tuple[bpy.types.Object, str]]:
    H = ctx.height
    fy = ctx.fwd_y
    fwd = Vector((0.0, fy, 0.0))
    up = Vector((0.0, 0.0, 1.0))
    out: dict[str, tuple[bpy.types.Object, str]] = {}

    r_bone = ctx.anat.get("weapon_r") or ctx.anat.get("hand_r") or ctx.anat.get("chest")
    l_bone = ctx.anat.get("weapon_l") or ctx.anat.get("hand_l") or ctx.anat.get("chest")
    if r_bone and "weapon" in r_bone.lower() and r_bone in ctx.bone_world_head:
        if (ctx.bone_world_head[r_bone] - hand_r).length > 0.30 * H or (ctx.bone_world_head[r_bone].z - ctx.mn.z) < 0.14 * H:
            r_bone = ctx.anat.get("hand_r") or ctx.anat.get("chest")
    if l_bone and "weapon" in l_bone.lower() and l_bone in ctx.bone_world_head:
        if (ctx.bone_world_head[l_bone] - hand_l).length > 0.30 * H or (ctx.bone_world_head[l_bone].z - ctx.mn.z) < 0.14 * H:
            l_bone = ctx.anat.get("hand_l") or ctx.anat.get("chest")
    chest_bone = ctx.anat.get("chest") or ctx.anat.get("pelvis")
    head_bone = ctx.anat.get("head") or chest_bone

    def bone_blade_axis(bname: str | None) -> Vector:
        if bname and "weapon" in bname.lower():
            seg = ctx.bone_world_tail[bname] - ctx.bone_world_head[bname]
            if seg.length > 1e-4:
                return seg.normalized()
        return (fwd * 0.86 + up * 0.50).normalized()

    r_pt = ctx.bone_world_head[r_bone] if (r_bone and "weapon" in r_bone.lower()) else hand_r
    l_pt = ctx.bone_world_head[l_bone] if (l_bone and "weapon" in l_bone.lower()) else hand_l
    r_axis = bone_blade_axis(r_bone)
    l_axis = bone_blade_axis(l_bone)

    w = spec.weapon
    if w == "triple_katana" and r_bone and l_bone and head_bone:
        bm_r = bmesh.new()
        _build_sword_bm(bm_r, r_pt, r_axis, up, H, 0.56, "weapon", "gold_metal", "primary")
        out["wep_r"] = (finalize_mesh_obj(f"Orig_{spec.slug}_KatanaR", bm_r, body_mat, 0), r_bone)

        bm_l = bmesh.new()
        _build_sword_bm(bm_l, l_pt, l_axis, up, H, 0.56, "weapon", "gold_metal", "secondary")
        out["wep_l"] = (finalize_mesh_obj(f"Orig_{spec.slug}_KatanaL", bm_l, body_mat, 0), l_bone)

        bm_m = bmesh.new()
        hp = ctx.bone_world_head[head_bone] + Vector((0.02 * H, fy * 0.08 * H, -0.02 * H))
        _build_sword_bm(bm_m, hp, Vector((1.0, 0.0, 0.05)).normalized(), fwd, H, 0.52, "glow", "gold_metal", "inner")
        out["wep_m"] = (finalize_mesh_obj(f"Orig_{spec.slug}_KatanaArc", bm_m, body_mat, 0), head_bone)

    elif w in ("single_saber", "spatial_nodachi", "supreme_cutlass", "cane_katana", "rapier_cane", "glacial_sabre", "photon_sword", "greatsword") and r_bone:
        bm_w = bmesh.new()
        blen = 0.76 if w in ("spatial_nodachi", "greatsword") else 0.58
        bslot = "glow" if w in ("glacial_sabre", "photon_sword") else "weapon"
        curve = 0.055 if w in ("supreme_cutlass", "spatial_nodachi") else (0.0 if w in ("rapier_cane", "cane_katana", "photon_sword") else 0.028)
        _build_sword_bm(bm_w, r_pt, r_axis, up, H, blen, bslot, "gold_metal", "primary", curve)
        out["wep_r"] = (finalize_mesh_obj(f"Orig_{spec.slug}_Blade", bm_w, body_mat, 0), r_bone)

    elif w in ("weather_staff", "thunder_polearm", "star_trident", "celestial_halberd", "rune_jutte") and r_bone:
        bm_w = bmesh.new()
        plen = 0.92 if w in ("thunder_polearm", "star_trident", "celestial_halberd") else (0.72 if w == "weather_staff" else 0.46)
        p0 = r_pt - r_axis * (plen * 0.36 * H)
        p1 = r_pt + r_axis * (plen * 0.64 * H)
        shaft_slot = "gold_metal" if w == "thunder_polearm" else ("glow" if w == "weather_staff" else "secondary")
        add_lofted_tube(bm_w, [p0, p1], [(0.013 * H, 0.013 * H), (0.014 * H, 0.014 * H)], shaft_slot, sides=10)
        if w == "weather_staff":
            for t in (0.15, 0.85):
                orb = p0.lerp(p1, t)
                add_lofted_tube(bm_w, [orb - r_axis * 0.028 * H, orb + r_axis * 0.028 * H], [(0.036 * H, 0.036 * H), (0.036 * H, 0.036 * H)], "accent", sides=12)
        elif w == "star_trident":
            side_ax = r_axis.cross(up).normalized()
            for s in (-1.0, 0.0, 1.0):
                t_base = p1 + side_ax * (s * 0.045 * H)
                add_lofted_tube(bm_w, [p1 - r_axis * 0.02 * H, t_base, t_base + r_axis * (0.18 if s == 0 else 0.14) * H], [(0.014 * H, 0.014 * H), (0.012 * H, 0.012 * H), (0.002 * H, 0.002 * H)], "weapon", sides=6)
        else:
            add_lofted_tube(bm_w, [p1, p1 + r_axis * 0.24 * H], [(0.018 * H, 0.048 * H), (0.003 * H, 0.008 * H)], "weapon", sides=6)
        out["wep_r"] = (finalize_mesh_obj(f"Orig_{spec.slug}_Polearm", bm_w, body_mat, 0), r_bone)

    elif w in ("star_tetsubo", "thunder_warhammer") and r_bone:
        bm_w = bmesh.new()
        p0 = r_pt - r_axis * (0.20 * H)
        p1 = r_pt + r_axis * (0.24 * H)
        p2 = r_pt + r_axis * (0.76 * H)
        add_lofted_tube(bm_w, [p0, p1], [(0.016 * H, 0.016 * H), (0.018 * H, 0.018 * H)], "secondary", sides=10)
        if w == "star_tetsubo":
            add_lofted_tube(bm_w, [p1, p2], [(0.036 * H, 0.036 * H), (0.068 * H, 0.068 * H)], "boot", sides=12)
            for rt in (0.25, 0.55, 0.85):
                rp = p1.lerp(p2, rt)
                rr = (0.038 + 0.032 * rt) * H
                add_lofted_tube(bm_w, [rp - r_axis * 0.012 * H, rp + r_axis * 0.012 * H], [(rr * 1.16, rr * 1.16), (rr * 1.16, rr * 1.16)], "gold_metal", sides=10)
        else:
            side_ax = r_axis.cross(up).normalized()
            hc_m = r_pt + r_axis * (0.58 * H)
            add_lofted_tube(bm_w, [p1, hc_m], [(0.018 * H, 0.018 * H), (0.022 * H, 0.022 * H)], "gold_metal", sides=10)
            add_lofted_tube(bm_w, [hc_m - side_ax * 0.16 * H, hc_m + side_ax * 0.16 * H], [(0.095 * H, 0.095 * H), (0.095 * H, 0.095 * H)], "weapon", sides=8)
        out["wep_r"] = (finalize_mesh_obj(f"Orig_{spec.slug}_HeavyWeapon", bm_w, body_mat, 0), r_bone)

    elif w == "star_crossbow" and l_bone:
        bm_w = bmesh.new()
        add_lofted_tube(bm_w, [l_pt - up * 0.28 * H, l_pt, l_pt + up * 0.28 * H], [(0.008 * H, 0.012 * H), (0.024 * H, 0.028 * H), (0.008 * H, 0.012 * H)], "accent", sides=8)
        add_lofted_tube(bm_w, [l_pt - l_axis * 0.06 * H, l_pt + l_axis * 0.26 * H], [(0.016 * H, 0.016 * H), (0.014 * H, 0.014 * H)], "glow", sides=8)
        out["wep_l"] = (finalize_mesh_obj(f"Orig_{spec.slug}_StarBow", bm_w, body_mat, 0), l_bone)

    bp = spec.back_prop
    if bp == "thunder_halo_ring" and chest_bone:
        bm_p = bmesh.new()
        rc = chest + Vector((0.0, -fy * 0.14 * H, 0.16 * H))
        ring_pts = [rc + Vector((math.cos((2.0 * math.pi * k) / 16.0) * 0.24 * H, 0.0, math.sin((2.0 * math.pi * k) / 16.0) * 0.24 * H)) for k in range(17)]
        add_lofted_tube(bm_p, ring_pts, [(0.012 * H, 0.012 * H)] * len(ring_pts), "gold_metal", sides=8)
        for k in range(6):
            ang = (2.0 * math.pi * k) / 6.0 + math.pi / 6.0
            nc = rc + Vector((math.cos(ang) * 0.24 * H, 0.0, math.sin(ang) * 0.24 * H))
            add_lofted_tube(bm_p, [nc - Vector((0, fy * 0.022 * H, 0)), nc + Vector((0, fy * 0.022 * H, 0))], [(0.036 * H, 0.036 * H), (0.036 * H, 0.036 * H)], "glow", sides=6)
        out["back_prop"] = (finalize_mesh_obj(f"Orig_{spec.slug}_ThunderHalo", bm_p, body_mat, 0), chest_bone)

    elif bp == "solar_storm_orbs" and chest_bone:
        bm_p = bmesh.new()
        for side, slot_o in [(-1.0, "accent"), (1.0, "glow")]:
            oc = chest + Vector((side * 0.28 * H, -fy * 0.08 * H, 0.22 * H))
            add_lofted_tube(bm_p, [oc - up * 0.055 * H, oc, oc + up * 0.055 * H], [(0.01 * H, 0.01 * H), (0.065 * H, 0.065 * H), (0.01 * H, 0.01 * H)], slot_o, sides=12)
        out["back_prop"] = (finalize_mesh_obj(f"Orig_{spec.slug}_ElementalOrbs", bm_p, body_mat, 0), chest_bone)

    elif bp == "shoulder_falcon" and chest_bone:
        bm_p = bmesh.new()
        fc = uarm_r + Vector((-0.03 * H, fy * 0.02 * H, 0.075 * H))
        add_lofted_tube(bm_p, [fc - up * 0.04 * H + Vector((0, -fy * 0.03 * H, 0)), fc, fc + up * 0.045 * H], [(0.014 * H, 0.018 * H), (0.028 * H, 0.032 * H), (0.020 * H, 0.020 * H)], "inner", sides=10)
        add_lofted_tube(bm_p, [fc + up * 0.042 * H + Vector((0, fy * 0.018 * H, 0)), fc + up * 0.038 * H + Vector((0, fy * 0.042 * H, 0))], [(0.010 * H, 0.010 * H), (0.002 * H, 0.002 * H)], "gold_metal", sides=6)
        out["back_prop"] = (finalize_mesh_obj(f"Orig_{spec.slug}_Falcon", bm_p, body_mat, 0), chest_bone)

    elif bp == "extra_asura_blades" and chest_bone:
        bm_p = bmesh.new()
        for side in (-1.0, 1.0):
            for ang_deg in (25, 58):
                rad = math.radians(ang_deg)
                b_orig = chest + Vector((side * 0.14 * H, -fy * 0.10 * H, 0.04 * H))
                b_dir = Vector((side * math.cos(rad), -fy * 0.18, math.sin(rad))).normalized()
                _build_sword_bm(bm_p, b_orig, b_dir, up, H, 0.52, "glow", "gold_metal", "primary")
        out["back_prop"] = (finalize_mesh_obj(f"Orig_{spec.slug}_AsuraHalo", bm_p, body_mat, 0), chest_bone)

    return out


# ------------------------------------------------------------------ Serpentine / Wyvern Dragon Sculptor


def build_dragon_colossus(
    ctx: RigContext,
    spec: OrigCharSpec,
    face_mat: bpy.types.Material,
    body_mat: bpy.types.Material,
) -> tuple[bpy.types.Object, bpy.types.Object, bpy.types.Object, list[tuple[str, Vector, Vector, float]]]:
    """Sculpt a Mythic Cel-Shaded Eastern Sky-Dragon (coiled serpentine chain) or Abyssal Wyvern."""
    bone_names = [b.name for b in ctx.arm.data.bones]
    body_chain = sorted(
        [bn for bn in bone_names if re.match(r"^Body_\d+_", bn)],
        key=lambda s: int(re.match(r"^Body_(\d+)_", s).group(1)),
    )
    if len(body_chain) >= 6:
        neck_chain = sorted(
            [bn for bn in bone_names if re.match(r"^Head_Neck_\d+_", bn)],
            key=lambda s: int(re.match(r"^Head_Neck_(\d+)_", s).group(1)),
            reverse=True,
        )
        head_bone = ctx.anat.get("head") or next((b.name for b in ctx.arm.data.bones if "head" in b.name.lower()), bone_names[0])
        chest_bone = ctx.anat.get("chest")
        pelvis_bone = ctx.anat.get("pelvis")

        spine_bones: list[str] = []
        if head_bone in ctx.bones_by_name:
            spine_bones.append(head_bone)
        spine_bones.extend(neck_chain)
        if chest_bone and chest_bone not in spine_bones:
            spine_bones.append(chest_bone)
        if pelvis_bone and pelvis_bone not in spine_bones:
            spine_bones.append(pelvis_bone)
        spine_bones.extend(body_chain)

        bm_body = bmesh.new()
        dragon_segs: list[tuple[str, Vector, Vector, float]] = []
        spine_pts = [ctx.bone_world_head[bn].copy() for bn in spine_bones]
        if len(spine_pts) >= 2:
            spine_pts.append(spine_pts[-1] + (spine_pts[-1] - spine_pts[-2]) * 0.9)

        base_r = max(0.14 * (1.0 if ctx.height > 0.2 else ctx.height), ctx.height * 0.28)
        n_seg = len(spine_pts) - 1
        spine_rads: list[tuple[float, float]] = []
        for i in range(len(spine_pts)):
            u = i / float(max(1, n_seg))
            taper = 0.72 + 0.36 * math.sin(min(1.0, u * 1.35) * math.pi) if u < 0.55 else max(0.14, 1.0 - ((u - 0.55) / 0.45) ** 1.15 * 0.86)
            r_i = base_r * taper
            spine_rads.append((r_i, r_i * 0.96))

        add_segmented_limb_tube(bm_body, spine_pts, spine_rads, ["primary"] * n_seg, sides=14)
        belly_pts = [p - Vector((0.0, 0.0, rad[1] * 0.62)) for p, rad in zip(spine_pts, spine_rads)]
        belly_rads = [(rad[0] * 0.58, rad[1] * 0.42) for rad in spine_rads]
        add_segmented_limb_tube(bm_body, belly_pts, belly_rads, ["inner"] * n_seg, sides=10)

        fin_slot = "glow" if "flame" in spec.slug else "gold_metal"
        for i in range(len(spine_bones)):
            bn = spine_bones[i]
            p0, p1 = spine_pts[i], spine_pts[i + 1]
            r_i = spine_rads[i][0]
            dragon_segs.append((bn, p0.copy(), p1.copy(), r_i * 1.45))
            if i % 2 == 1 and i < len(spine_bones) - 1:
                mid = (p0 + p1) * 0.5 + Vector((0.0, 0.0, r_i * 0.78))
                tip = mid + Vector((0.0, 0.08 * base_r, r_i * 1.05))
                add_lofted_tube(bm_body, [mid, tip], [(r_i * 0.24, r_i * 0.42), (r_i * 0.03, r_i * 0.05)], fin_slot, sides=6)

        for chain in [
            [ctx.anat.get("uarm_l"), ctx.anat.get("farm_l"), ctx.anat.get("hand_l")],
            [ctx.anat.get("uarm_r"), ctx.anat.get("farm_r"), ctx.anat.get("hand_r")],
            [ctx.anat.get("thigh_l"), ctx.anat.get("calf_l"), ctx.anat.get("foot_l")],
            [ctx.anat.get("thigh_r"), ctx.anat.get("calf_r"), ctx.anat.get("foot_r")],
        ]:
            valid = [bn for bn in chain if bn and bn in ctx.bone_world_head]
            if len(valid) >= 2:
                lpts = [ctx.bone_world_head[bn].copy() for bn in valid]
                claw_dir = (lpts[-1] - lpts[-2]).normalized() if (lpts[-1] - lpts[-2]).length > 1e-5 else Vector((0.0, 0.0, -1.0))
                lpts.append(lpts[-1] + claw_dir * (base_r * 0.75))
                lr = base_r * 0.56
                lrads = [(lr * 1.05, lr), (lr * 0.86, lr * 0.84), (lr * 0.72, lr * 0.68), (lr * 0.22, lr * 0.22)][: len(lpts)]
                lslots = (["primary"] * max(1, len(lpts) - 2)) + ["gold_metal"]
                add_segmented_limb_tube(bm_body, lpts, lrads, lslots[: len(lpts) - 1], sides=10)
                for j, bn in enumerate(valid):
                    dragon_segs.append((bn, lpts[j].copy(), lpts[j + 1].copy(), lr * 1.25))
                c0 = lpts[0] + Vector((0.0, 0.0, lr * 0.4))
                c1 = c0 + Vector((claw_dir.x * base_r * 0.55, 0.12 * base_r, base_r * 0.65))
                add_lofted_tube(bm_body, [c0, c1], [(lr * 0.58, lr * 0.58), (lr * 0.12, lr * 0.12)], "glow", sides=8)

        for prefix in ("l_beard_", "r_beard_"):
            wbones = sorted(
                [bn for bn in bone_names if bn.startswith(prefix) and "end" not in bn.lower()],
                key=lambda s: int(re.search(r"_(\d+)_", s).group(1)),
            )
            if len(wbones) >= 3:
                wpts = [ctx.bone_world_head[bn].copy() for bn in wbones]
                wrads = [(base_r * 0.18 * (1.0 - 0.75 * (k / max(1, len(wpts) - 1))), base_r * 0.16 * (1.0 - 0.75 * (k / max(1, len(wpts) - 1)))) for k in range(len(wpts))]
                add_lofted_tube(bm_body, wpts, wrads, "accent", sides=6)
                for j in range(len(wbones) - 1):
                    dragon_segs.append((wbones[j], wpts[j].copy(), wpts[j + 1].copy(), base_r * 0.35))

        hc = ctx.bone_world_head[head_bone]
        hr = base_r * 1.28
        spec_head = replace(spec, archetype="dragon", headgear="horned_helm", hair_style="solar_flames" if "flame" in spec.slug else "lion_mane")
        face_obj, head_acc_obj = build_anime_head_object(ctx, spec_head, hc, hr, face_mat, body_mat)
        body_obj = finalize_mesh_obj(f"Orig_{spec.slug}_DragonBody", bm_body, body_mat, subsurf_levels=1)
        return body_obj, face_obj, head_acc_obj, dragon_segs

    bm_body = bmesh.new()
    H = ctx.height
    dragon_segs = []

    visited_segs = set()
    for b in ctx.arm.data.bones:
        bname = b.name
        low = bname.lower()
        if any(skip in low for skip in ("root", "world", "post_flag", "eff_", "helper", "trans", "skill", "finger", "thumb")):
            continue
        p0 = ctx.bone_world_head[bname]
        p1 = ctx.bone_world_tail[bname]
        slen = (p1 - p0).length
        if slen < 0.012 * H or slen > 0.75 * H:
            continue
        seg_key = (round(p0.x, 3), round(p0.y, 3), round(p0.z, 3), round(p1.x, 3), round(p1.y, 3), round(p1.z, 3))
        if seg_key in visited_segs:
            continue
        visited_segs.add(seg_key)

        r = max(0.018 * H, min(0.11 * H, ctx.bone_radius.get(bname, 0.045 * H) * 0.92))
        dragon_segs.append((bname, p0.copy(), p1.copy(), r * 1.4))
        if "wing" in low:
            add_lofted_tube(bm_body, [p0, p1], [(r * 0.55, r * 1.45), (r * 0.35, r * 1.15)], "secondary", sides=8)
        elif "jaw" in low:
            add_lofted_tube(bm_body, [p0, p1], [(r * 0.85, r * 0.65), (r * 0.42, r * 0.32)], "inner", sides=10)
        else:
            add_lofted_tube(bm_body, [p0, (p0 + p1) * 0.5, p1], [(r, r * 0.96), (r * 1.04, r), (r * 0.92, r * 0.90)], "primary", sides=12)
            if any(k in low for k in ("spine", "chest", "neck", "pelvis", "tail", "bs01")):
                mid = (p0 + p1) * 0.5
                fin_tip = mid + Vector((0.0, 0.0, r * 1.45))
                add_lofted_tube(bm_body, [mid, fin_tip], [(r * 0.24, slen * 0.38), (0.004 * H, 0.008 * H)], "glow" if "flame" in spec.slug else "gold_metal", sides=6)

    head_bone = ctx.anat.get("head") or next((b.name for b in ctx.arm.data.bones if "head" in b.name.lower()), ctx.arm.data.bones[0].name)
    hc = ctx.bone_world_head[head_bone]
    hr = max(0.055 * H, min(0.12 * H, ctx.bone_radius.get(head_bone, 0.075 * H) * 1.15))

    spec_head = OrigCharSpec(**{**spec.__dict__, "archetype": "dragon", "headgear": "horned_helm", "hair_style": "solar_flames" if "flame" in spec.slug else "lion_mane"})
    face_obj, head_acc_obj = build_anime_head_object(ctx, spec_head, hc, hr, face_mat, body_mat)
    body_obj = finalize_mesh_obj(f"Orig_{spec.slug}_DragonBody", bm_body, body_mat, subsurf_levels=1)
    return body_obj, face_obj, head_acc_obj, dragon_segs


# ------------------------------------------------------------------ Clean Analytical Skinning & Solidify Ink Outlines


def bind_rigid_to_bone(obj: bpy.types.Object, arm, bone_name: str) -> None:
    obj.parent = arm
    obj.matrix_parent_inverse = arm.matrix_world.inverted()
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")


def bind_capsule_smooth_to_armature(
    obj: bpy.types.Object,
    ctx: RigContext,
    custom_segments: list[tuple[str, Vector, Vector, float]] | None = None,
) -> None:
    """Clean analytical anatomical capsule-distance skinning + 2-pass neighbor smoothing (ZERO hidden donor mesh pollution!)."""
    arm = ctx.arm
    obj.parent = arm
    obj.matrix_parent_inverse = arm.matrix_world.inverted()
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm

    mesh = obj.data
    mw = obj.matrix_world
    n_verts = len(mesh.vertices)
    if n_verts == 0:
        return

    segs = custom_segments if custom_segments else ctx.deform_segments
    if not segs:
        fallback_b = ctx.arm.data.bones[0].name
        vg = obj.vertex_groups.new(name=fallback_b)
        vg.add(list(range(n_verts)), 1.0, "REPLACE")
        return

    eps = (ctx.height * 0.022) ** 2
    raw_weights: list[dict[str, float]] = []
    for v in mesh.vertices:
        wpos = mw @ v.co
        w_acc: dict[str, float] = {}
        for bname, p0, p1, rad in segs:
            ab = p1 - p0
            ab2 = ab.length_squared
            if ab2 > 1e-8:
                t = clamp((wpos - p0).dot(ab) / ab2, 0.0, 1.0)
                proj = p0 + ab * t
            else:
                proj = p0
            d2 = (wpos - proj).length_squared
            # Smooth Gaussian-like inverse quartic capsule falloff
            score = (rad * rad) / ((d2 + eps) ** 2.2)
            w_acc[bname] = w_acc.get(bname, 0.0) + score
        tot = sum(w_acc.values()) or 1.0
        raw_weights.append({k: val / tot for k, val in w_acc.items()})

    # 2-pass Laplacian topological smoothing so shoulders, elbows, waists, and knees deform smoothly!
    adj: list[list[int]] = [[] for _ in range(n_verts)]
    for e in mesh.edges:
        v0, v1 = e.vertices[0], e.vertices[1]
        adj[v0].append(v1)
        adj[v1].append(v0)

    for _ in range(2):
        smoothed: list[dict[str, float]] = []
        for i in range(n_verts):
            nbrs = adj[i]
            if not nbrs:
                smoothed.append(raw_weights[i])
                continue
            merged: dict[str, float] = {k: v * 0.55 for k, v in raw_weights[i].items()}
            share = 0.45 / len(nbrs)
            for nb in nbrs:
                for k, v in raw_weights[nb].items():
                    merged[k] = merged.get(k, 0.0) + v * share
            smoothed.append(merged)
        raw_weights = smoothed

    vgs: dict[str, bpy.types.VertexGroup] = {}
    for vi, wdict in enumerate(raw_weights):
        top4 = sorted(wdict.items(), key=lambda x: -x[1])[:4]
        top4 = [(k, w) for k, w in top4 if w > 0.015]
        if not top4:
            top4 = [(segs[0][0], 1.0)]
        s = sum(w for _, w in top4)
        for bname, w in top4:
            vg = vgs.get(bname)
            if vg is None:
                vg = obj.vertex_groups.new(name=bname)
                vgs[bname] = vg
            vg.add([vi], w / s, "REPLACE")


def create_solidify_ink_outline(
    src_obj: bpy.types.Object,
    outline_mat: bpy.types.Material,
    thickness: float,
) -> bpy.types.Object:
    """Create a clean backface-culled inverted-hull `*Outline*` shell from manifold outward-normal geometry."""
    out_mesh = src_obj.data.copy()
    out_mesh.name = f"{src_obj.name}_OutlineMesh"
    bm = bmesh.new()
    bm.from_mesh(out_mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(out_mesh)
    bm.free()

    out_mesh.materials.clear()
    out_mesh.materials.append(outline_mat)

    out_obj = bpy.data.objects.new(f"{src_obj.name}_Outline", out_mesh)
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    for vg in src_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)
    for vi, v in enumerate(src_obj.data.vertices):
        for g in v.groups:
            vg_name = src_obj.vertex_groups[g.group].name
            out_obj.vertex_groups[vg_name].add([vi], g.weight, "REPLACE")
    for mod in src_obj.modifiers:
        if mod.type == "ARMATURE":
            m2 = out_obj.modifiers.new(name="Armature", type="ARMATURE")
            m2.object = mod.object
    return out_obj


# ------------------------------------------------------------------ Master Build, Export & Portrait Pipeline


def build_original_character(spec: OrigCharSpec) -> dict:
    ctx = load_and_purge_donor(spec.donor_glb)
    face_mat, body_mat, outline_mat = generate_anime_textures(spec)
    head_bone = ctx.anat.get("head") or next((b.name for b in ctx.arm.data.bones if "head" in b.name.lower()), ctx.arm.data.bones[0].name)

    outline_targets: list[bpy.types.Object] = []
    if spec.archetype == "dragon":
        body_obj, face_obj, head_acc_obj, dragon_segs = build_dragon_colossus(ctx, spec, face_mat, body_mat)
        bind_capsule_smooth_to_armature(body_obj, ctx, custom_segments=dragon_segs)
        bind_rigid_to_bone(face_obj, ctx.arm, head_bone)
        bind_rigid_to_bone(head_acc_obj, ctx.arm, head_bone)
        outline_targets.extend([body_obj, head_acc_obj])
    else:
        body_obj, head_center, head_r, rigid_props = build_humanoid_body_and_outfit(ctx, spec, body_mat)
        face_obj, head_acc_obj = build_anime_head_object(ctx, spec, head_center, head_r, face_mat, body_mat)

        bind_capsule_smooth_to_armature(body_obj, ctx)
        bind_rigid_to_bone(face_obj, ctx.arm, head_bone)
        bind_rigid_to_bone(head_acc_obj, ctx.arm, head_bone)
        outline_targets.extend([body_obj, head_acc_obj])

        for _pkey, (pobj, target_bone) in rigid_props.items():
            bind_rigid_to_bone(pobj, ctx.arm, target_bone)
            outline_targets.append(pobj)

    ink_t = ctx.height * 0.0020
    for tobj in outline_targets:
        create_solidify_ink_outline(tobj, outline_mat, ink_t)

    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    ctx.arm.data.pose_position = "POSE"
    bpy.context.view_layer.update()

    os.makedirs(os.path.dirname(os.path.abspath(spec.out_glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=spec.out_glb,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=90,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=14,
        export_draco_generic_quantization=12,
    )

    size_kb = os.path.getsize(spec.out_glb) // 1024
    bones_saved = ctx.bone_count
    actions_saved = ctx.action_count
    fwd_saved = ctx.fwd_y
    print(f"[orig_anime_kit] Exported {spec.slug} -> {spec.out_glb} ({size_kb} KB, bones={bones_saved}, actions={actions_saved})")

    if spec.portrait_path or spec.qa_path:
        render_portrait_and_qa(
            glb_path=spec.out_glb,
            portrait_path=spec.portrait_path,
            qa_path=spec.qa_path,
            bg_top_hex=spec.bg_top_hex,
            bg_bot_hex=spec.bg_bot_hex,
            aura_hex=spec.glow_hex,
            accent_hex=spec.accent_hex,
            fwd_y=fwd_saved,
        )

    return {
        "slug": spec.slug,
        "out_glb": spec.out_glb,
        "size_kb": size_kb,
        "bones": bones_saved,
        "actions": actions_saved,
    }


def render_portrait_and_qa(
    glb_path: str,
    portrait_path: str | None,
    qa_path: str | None,
    bg_top_hex: str = "#0f172a",
    bg_bot_hex: str = "#1e1b4b",
    aura_hex: str = "#38bdf8",
    accent_hex: str = "#facc15",
    fwd_y: float = -1.0,
) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    arm = max(arms, key=lambda a: len(a.data.bones)) if arms else None
    # Strictly filter to `Orig_*` meshes so Blender's glTF bone-shape `Icosphere` (-1..+1) NEVER corrupts bbox/camera!
    orig_meshes = [
        o for o in bpy.context.scene.objects
        if o.type == "MESH" and o.visible_get() and o.name.startswith("Orig_")
    ]
    meshes = orig_meshes if orig_meshes else [
        o for o in bpy.context.scene.objects
        if o.type == "MESH" and o.visible_get() and not o.name.lower().startswith("icosphere")
    ]
    core_meshes = [
        o for o in meshes
        if any(k in o.name for k in ("_HeadFace", "_HeadGearHair", "_BodyOutfit", "_DragonBody"))
        and "_Outline" not in o.name
    ] or meshes
    head_meshes = [o for o in meshes if "_HeadFace" in o.name and "_Outline" not in o.name]
    head_gear_meshes = [o for o in meshes if ("_HeadFace" in o.name or "_HeadGearHair" in o.name) and "_Outline" not in o.name]
    is_dragon_mesh = any("_DragonBody" in o.name for o in meshes)

    bad_mats = [m.name for m in bpy.data.materials if m.name.lower().startswith(("pl_", "mi_p0", "tripo_"))]
    if bad_mats:
        raise RuntimeError(f"Copyrighted material leaked in {glb_path}: {bad_mats}")

    # Ensure backface culling is honored on `*Outline*` materials upon re-import in Blender Workbench!
    for m in bpy.data.materials:
        if "outline" in m.name.lower():
            m.use_backface_culling = True

    if arm:
        if arm.animation_data:
            arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    mn, mx = _world_bbox(meshes)
    h = max(1e-3, mx.z - mn.z)

    sc = bpy.context.scene
    cam = bpy.data.objects.new("OrigCam", bpy.data.cameras.new("OrigCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.clip_start = max(1e-4, h * 0.01)
    cam.data.clip_end = max(30.0, h * 45.0)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    if hasattr(sc.display.shading, "show_specular_highlight"):
        sc.display.shading.show_specular_highlight = False
    sc.display.shading.show_backface_culling = True
    sc.render.film_transparent = True

    def aim_cam(target_pt, offset_vec):
        cam.location = Vector(target_pt) + Vector(offset_vec)
        direction = (Vector(target_pt) - cam.location).normalized()
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")

    actions = list(bpy.data.actions)
    idle_act = next((a for a in actions if "idle" in a.name.lower()), actions[0] if actions else None)
    atk_act = next((a for a in actions if any(k in a.name.lower() for k in ("attack", "skill", "run"))), idle_act)

    if qa_path:
        os.makedirs(os.path.dirname(os.path.abspath(qa_path)), exist_ok=True)
        sc.render.resolution_x = 380
        sc.render.resolution_y = 480
        dist = h * 4.5
        fy_cam = fwd_y * dist
        shots = [
            ("FRONT REST", None, (0.0, fy_cam, 0.0)),
            ("BACK REST", None, (0.0, -fy_cam, 0.0)),
            ("IDLE POSE", idle_act, (-fwd_y * dist * 0.28, fy_cam * 0.95, dist * 0.05)),
            ("COMBAT POSE", atk_act, (fwd_y * dist * 0.36, fy_cam * 0.92, dist * 0.05)),
        ]
        panels = []
        for idx, (label, act, off) in enumerate(shots):
            if arm:
                if act:
                    if not arm.animation_data:
                        arm.animation_data_create()
                    arm.animation_data.action = act
                    f0, f1 = act.frame_range
                    sc.frame_set(int((f0 + f1) * 0.5))
                else:
                    if arm.animation_data:
                        arm.animation_data.action = None
                    for pb in arm.pose.bones:
                        pb.matrix_basis = Matrix.Identity(4)
                bpy.context.view_layer.update()
            pmn, pmx = _world_bbox(meshes)
            ph = max(1e-3, pmx.z - pmn.z)
            cam.data.ortho_scale = max(h, ph) * 1.22
            aim_cam(((pmn.x + pmx.x) * 0.5, (pmn.y + pmx.y) * 0.5, pmn.z + ph * 0.50), off)
            tp = f"/tmp/orig_qa_{idx}_{os.getpid()}.png"
            sc.render.filepath = tp
            bpy.ops.render.render(write_still=True)
            panels.append((label, tp))

        run_pil(f"""
import json, os
from PIL import Image, ImageDraw
panels = json.loads({json.dumps(panels)!r})
sheet = Image.new("RGBA", (760, 960), (18, 24, 38, 255))
dr = ImageDraw.Draw(sheet)
for (x0, y0), (lbl, p) in zip([(0,0),(380,0),(0,480),(380,480)], panels):
    im = Image.open(p).convert("RGBA")
    sheet.alpha_composite(im, (x0, y0))
    dr.text((x0 + 12, y0 + 10), lbl, fill=(250, 204, 21, 255))
    os.remove(p)
sheet.convert("RGB").save({qa_path!r})
""")

    if portrait_path:
        os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)
        # Reset rest pose first to measure baseline head/body orientation
        if arm:
            if arm.animation_data:
                arm.animation_data.action = None
            for pb in arm.pose.bones:
                pb.matrix_basis = Matrix.Identity(4)
            bpy.context.view_layer.update()
        rest_mn, rest_mx = _world_bbox(core_meshes)
        rest_h = max(1e-4, rest_mx.z - rest_mn.z)

        if arm and idle_act:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            f0, f1 = idle_act.frame_range
            sc.frame_set(int((f0 + f1) * 0.5))
            bpy.context.view_layer.update()
            idle_mn, idle_mx = _world_bbox(core_meshes)
            idle_h = max(1e-4, idle_mx.z - idle_mn.z)
            # Revert to clean rest pose if idle animation collapses/crouches height < 55% or explodes
            if idle_h < rest_h * 0.55 or idle_h > rest_h * 1.85:
                arm.animation_data.action = None
                for pb in arm.pose.bones:
                    pb.matrix_basis = Matrix.Identity(4)
                bpy.context.view_layer.update()

        pmn, pmx = _world_bbox(core_meshes)
        ph = max(1e-4, pmx.z - pmn.z)
        pw = max(pmx.x - pmn.x, pmx.y - pmn.y)
        sc.render.resolution_x = 512
        sc.render.resolution_y = 640

        if is_dragon_mesh:
            all_mn, all_mx = _world_bbox(meshes)
            dh = max(1e-4, all_mx.z - all_mn.z)
            dw = max(all_mx.x - all_mn.x, all_mx.y - all_mn.y)
            cam.data.ortho_scale = max(dw, dh) * 1.02
            focus_pt = ((all_mn.x + all_mx.x) * 0.5, (all_mn.y + all_mx.y) * 0.5, all_mn.z + dh * 0.52)
            dist = max(dh, dw) * 4.5
            aim_cam(focus_pt, (-fwd_y * dist * 0.16, fwd_y * dist * 0.98, dist * 0.08))
        else:
            # Frame around Head + Upper Torso so long polearms/katanas/wings NEVER push the hero off-center!
            hmn, hmx = _world_bbox(head_meshes if head_meshes else core_meshes)
            hg_mn, hg_mx = _world_bbox(head_gear_meshes if head_gear_meshes else core_meshes)
            head_h = max(1e-5, hmx.z - hmn.z)
            head_cx = (hmn.x + hmx.x) * 0.5
            head_cy = (hmn.y + hmx.y) * 0.5
            body_cx = (pmn.x + pmx.x) * 0.5
            body_cy = (pmn.y + pmy) * 0.5 if False else (pmn.y + pmx.y) * 0.5

            # Chibi detection: large head-to-body ratio -> frame full body/chest cleanly so hat & antlers fit!
            is_chibi_prop = (head_h / ph) > 0.23
            top_z = max(pmx.z, hg_mx.z) + ph * 0.04
            bot_z = pmn.z + ph * (0.04 if is_chibi_prop else 0.34)
            span_z = max(ph * 0.54, top_z - bot_z)

            cam.data.ortho_scale = span_z * (1.10 if is_chibi_prop else 1.12)
            focus_x = head_cx * 0.68 + body_cx * 0.32
            focus_y = head_cy * 0.68 + body_cy * 0.32
            focus_z = bot_z + span_z * 0.51
            dist = max(ph, pw) * 4.5
            aim_cam((focus_x, focus_y, focus_z), (-fwd_y * dist * 0.14, fwd_y * dist * 0.98, dist * 0.04))
        tmp_port = f"/tmp/orig_port_{os.getpid()}.png"
        sc.render.filepath = tmp_port
        bpy.ops.render.render(write_still=True)

        p_cfg = {
            "fg": tmp_port,
            "out": portrait_path,
            "top": bg_top_hex,
            "bot": bg_bot_hex,
            "aura": aura_hex,
            "acc": accent_hex,
        }
        run_pil(f"""
import json, math, os
from PIL import Image, ImageDraw, ImageFilter

c = json.loads({json.dumps(p_cfg)!r})
def h2rgb(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

W, H = 512, 640
bg = Image.new("RGBA", (W, H), (12, 16, 30, 255))
dr = ImageDraw.Draw(bg)
c0 = h2rgb(c["top"])
c1 = h2rgb(c["bot"])
for y in range(H):
    t = y / float(H - 1)
    col = (int(c0[0]*(1-t)+c1[0]*t), int(c0[1]*(1-t)+c1[1]*t), int(c0[2]*(1-t)+c1[2]*t), 255)
    dr.line([(0, y), (W, y)], fill=col)

aura_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
adr = ImageDraw.Draw(aura_layer)
au = h2rgb(c["aura"], 135)
ac = h2rgb(c["acc"], 155)
adr.ellipse([(36, 60), (476, 500)], fill=(au[0], au[1], au[2], 76))
adr.ellipse([(96, 110), (416, 430)], outline=ac, width=5)
for k in range(24):
    ang = (2.0 * math.pi * k) / 24.0
    r0 = 155 + (k % 3) * 24
    r1 = 340
    x0, y0 = 256 + math.cos(ang)*r0, 270 + math.sin(ang)*r0
    x1, y1 = 256 + math.cos(ang+0.03)*r1, 270 + math.sin(ang+0.03)*r1
    x2, y2 = 256 + math.cos(ang-0.03)*r1, 270 + math.sin(ang-0.03)*r1
    adr.polygon([(x0, y0), (x1, y1), (x2, y2)], fill=(ac[0], ac[1], ac[2], 42))
aura_layer = aura_layer.filter(ImageFilter.GaussianBlur(4))
bg.alpha_composite(aura_layer)

fg = Image.open(c["fg"]).convert("RGBA")
alpha = fg.split()[3]
rim = Image.new("RGBA", (W, H), h2rgb(c["aura"], 220))
rim.putalpha(alpha)
rim = rim.filter(ImageFilter.GaussianBlur(7))
bg.alpha_composite(rim)
bg.alpha_composite(fg)

bg.convert("RGB").save(c["out"], "JPEG", quality=92, optimize=True)
os.remove(c["fg"])
""")
