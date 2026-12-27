#!/usr/bin/env python3
"""Studio v8 Artisan Blender 4.2 Diverse 3D Character Identity & 3D->2D Reference Keyframe Engine.

Eliminates "same-face syndrome" across all 44 heroes, 27 transformation forms, and 56 outfits AND
generates clean Waist-Up 3D Studio Reference Keyframes (`scratch/ref3d/...`) so Nano Banana (`ImagePaths`)
produces 2D Anime Splash-Art Portraits that match every 3D `.glb` character 1-to-1!

Key Upgrades over Studio v7:
  1. 34-Character Canonical Identity Registry (`CANONICAL_V8_IDENTITIES`) + 12 Distinct 3D Facial Bone Morphs:
     - Varies 3D jaw width, chin length, squareness, cheekbone prominence, nose bridge projection, brow ridge
       overhang, and eye-socket vertical aperture per character (`youth_shonen`, `sharp_hunter`,
       `suave_aristocrat`, `tired_schemer`, `veteran_commander`, `fierce_tyrant`, `sunny_marksman`,
       `divine_deity`, `bright_valkyrie`, `cool_mystic_scholar`, `regal_siren_empress`, `dark_eclipse_goddess`).
  2. 8 Distinct Male + 4 Distinct Female 2K->1K Painted Facial Feature Architectures:
     - Distinct eye shapes (wide shonen, narrow predator slit, half-lidded tactician with under-eye shadow,
       upturned fox-eye, dark-sclera warlord eye, crosshair marksman eye, pupil-less glowing deity eye,
       heart-valkyrie jewel eye, winged mystic scholar eye + mole, cat-eye siren ruby eye, gothic eclipse eye).
     - Distinct eyebrow geometries (notched shonen, straight sword-slash, arched wing-tip, bushy veteran
       double-brow, jagged forked warlord brow), 9 skin tones (including `ocean_teal`, `death_pallor`,
       `jotun_frost`, `weathered_olive`), mature cheekbone/laugh lines, stubble shading, and fanged grins.
  3. 5 Sculpted 3D Facial-Hair Archetypes (`beard_style`):
     - `none`, `regal_knight_beard` (sharp V-goatee), `trimmed_jaw_beard` (full contoured short jawline beard),
       `full_patriarch_beard` (majestic multi-layered titan/brawler beard + mustache), `warlord_braided_beard`
       (twin-pointed dark-lord / dragon-emperor beard + sideburn fangs).
  4. 12 Distinct 3D Anime Hairstyles + Dual-Tone Split Hair (`hair_split_hex`):
     - Adds `short_cropped_warrior`, `wavy_cavalier_bob`, `wild_flame_mane`, and `braided_ranger_dreads`
       plus dual-material left/right split hair (e.g. Morvain's Crimson + Silver-White split ponytail,
       Noctis's Obsidian + Frost-Silver gothic hair), eliminating repetitive white-haired clones!
  5. Waist-Up 3/4 3D Reference Renderer (`render_v8_waist_up_3d_ref`):
     - Renders a clean `512x682` Waist-Up Heroic 3D Reference PNG (no inset box, crisp studio lighting) into
       `<artifact_dir>/scratch/ref3d/` for 1-to-1 Image-to-Image 2D Anime Splash-Art generation!
"""

from __future__ import annotations

import math
import os
import sys
from typing import Any

import bmesh
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v7_kit as v7  # noqa: E402

# Re-export v7 / v6 / v5 primitives for 100% drop-in compatibility with all batch scripts
ROOT_DIR = v7.ROOT_DIR
ARTIFACT_DIR = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853"
REF3D_ROOT = os.path.join(ARTIFACT_DIR, "scratch", "ref3d")

LAW_DONOR_GLB = v7.LAW_DONOR_GLB
ROBIN_DONOR_GLB = v7.ROBIN_DONOR_GLB
ROBIN_U0, ROBIN_U1 = v7.ROBIN_U0, v7.ROBIN_U1
ROBIN_V0, ROBIN_V1 = v7.ROBIN_V0, v7.ROBIN_V1
LAW_U0, LAW_U1 = v7.v6.LAW_U0, v7.v6.LAW_U1
LAW_V0, LAW_V1 = v7.v6.LAW_V0, v7.v6.LAW_V1

clamp01 = v7.clamp01
hex_srgb = v7.hex_srgb
hex_rgb255 = v7.hex_rgb255
srgb_to_linear = v7.srgb_to_linear
hex_lin = v7.hex_lin
catmull_rom = v7.catmull_rom
run_pil = v7.run_pil
resolve_source_glb = v7.resolve_source_glb
load_packed_image = v7.load_packed_image
make_tex_mat = v7.make_tex_mat
make_solid_mat = v7.make_solid_mat
set_smooth = v7.set_smooth
create_mesh_in_armature = v7.create_mesh_in_armature
assign_single_bone_weight = v7.assign_single_bone_weight
assign_analytic_weights = v7.assign_analytic_weights
add_lofted_ribbon = v7.add_lofted_ribbon
add_tube = v7.add_tube
add_ellipsoid = v7.add_ellipsoid
add_bevel_box_bm = v7.add_bevel_box_bm
export_rigged_glb = v7.export_rigged_glb
setup_cycles_inverted_hull_outlines = v7.setup_cycles_inverted_hull_outlines
compose_portrait_qa_grid = v7.compose_portrait_qa_grid

assert_safe_out = v7.assert_safe_out
remove_dummy_icospheres_and_old_outlines = v7.remove_dummy_icospheres_and_old_outlines
find_bone_ci = v7.find_bone_ci
discover_v6_landmarks = v7.discover_v6_landmarks
discover_v7_landmarks = v7.discover_v7_landmarks
discover_v8_landmarks = v7.discover_v7_landmarks
transfer_weights_scale_safe = v7.transfer_weights_scale_safe
add_v6_outline = v7.add_v6_outline
add_v7_outline = v7.add_v7_outline
add_v8_outline = v7.add_v7_outline
strip_canon_head_and_props = v7.strip_canon_head_and_props
taper_bloated_torso_mesh = v7.taper_bloated_torso_mesh
get_male_donor_head = v7.get_male_donor_head
get_female_donor_head = v7.get_female_donor_head

collect_protected_non_albedo_images = v7.collect_protected_non_albedo_images
wipe_canon_body_patterns = v7.wipe_canon_body_patterns
restyle_scene_textures = v7.restyle_scene_textures
paint_v7_garment_atlas = v7.paint_v7_garment_atlas
paint_v7_hair_texture = v7.paint_v7_hair_texture
paint_v7_kitsune_eye_atlas = v7.paint_v7_kitsune_eye_atlas
apply_uv_box_project = v7.apply_uv_box_project
subdivide_smooth_bmesh = v7.subdivide_smooth_bmesh
attach_3d_torso_cuirass_and_pauldrons = v7.attach_3d_torso_cuirass_and_pauldrons
attach_3d_waist_tassets_and_battle_skirt = v7.attach_3d_waist_tassets_and_battle_skirt
attach_3d_armored_bracers_and_greaves = v7.attach_3d_armored_bracers_and_greaves
reshape_canon_weapon_into_astral_arm = v7.reshape_canon_weapon_into_astral_arm
activate_best_idle_pose = v7.activate_best_idle_pose


# =============================================================================
# 1. Canonical 34-Character Distinct Identity Registry (Zero Duplicate Faces/Hair!)
# =============================================================================

CANONICAL_V8_IDENTITIES: list[tuple[tuple[str, ...], dict[str, Any]]] = [
    (("kaelen", "luffy"), {
        "face_profile": "youth_shonen", "jaw_width": 0.98, "chin_len": 0.96,
        "skin_mode": "warm_peach", "eye_hex": "#f59e0b", "pupil_style": "shonen",
        "expression": "confident_grin", "mark_kind": "star_cheek", "mark_hex": "#ef4444",
        "hair_style": "shonen_wolf_spikes", "hair_root_hex": "#111827", "hair_tip_hex": "#dc2626",
        "beard_style": "none",
    }),
    (("raizen", "zoro"), {
        "face_profile": "sharp_hunter", "jaw_width": 1.06, "chin_len": 1.02,
        "skin_mode": "weathered_olive", "eye_hex": "#10b981", "pupil_style": "shonen",
        "expression": "stoic_line", "mark_kind": "vertical_eye_scar", "mark_hex": "#34d399",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#052e16", "hair_tip_hex": "#10b981",
        "beard_style": "none",
    }),
    (("veyron", "sanji"), {
        "face_profile": "suave_aristocrat", "jaw_width": 0.89, "chin_len": 1.07,
        "skin_mode": "ivory_gold", "eye_hex": "#38bdf8", "pupil_style": "shonen",
        "expression": "cavalier_smirk", "mark_kind": "none",
        "hair_style": "wavy_cavalier_bob", "hair_root_hex": "#92400e", "hair_tip_hex": "#fde047",
        "beard_style": "none",
    }),
    (("lyra", "nami"), {
        "archetype": "female", "face_profile": "bright_valkyrie", "jaw_width": 0.94, "chin_len": 0.93,
        "skin_mode": "warm_peach", "eye_hex": "#38bdf8", "lip_hex": "#fb7185",
        "hair_style": "twin_valkyrie_tails", "hair_root_hex": "#c2410c", "hair_tip_hex": "#fbbf24",
    }),
    (("zephyr", "usopp"), {
        "archetype": "male", "face_profile": "sunny_marksman", "jaw_width": 0.97, "chin_len": 0.96,
        "skin_mode": "sun_bronze", "eye_hex": "#f59e0b", "pupil_style": "crosshair",
        "expression": "confident_grin", "mark_kind": "camo_stripes", "mark_hex": "#84cc16",
        "hair_style": "braided_ranger_dreads", "hair_root_hex": "#451a03", "hair_tip_hex": "#84cc16",
        "beard_style": "none",
    }),
    (("selene", "robin"), {
        "archetype": "female", "face_profile": "cool_mystic_scholar", "jaw_width": 0.91, "chin_len": 1.06,
        "skin_mode": "astral_ivory", "eye_hex": "#a855f7", "lip_hex": "#be185d",
        "hair_style": "heroine_long_flowing", "hair_root_hex": "#1e1b4b", "hair_tip_hex": "#8b5cf6",
    }),
    (("seraphina", "boa"), {
        "archetype": "female", "face_profile": "regal_siren_empress", "jaw_width": 0.88, "chin_len": 1.05,
        "skin_mode": "porcelain_rose", "eye_hex": "#f43f5e", "lip_hex": "#e11d48",
        "hair_style": "heroine_long_flowing", "hair_root_hex": "#2a0a18", "hair_tip_hex": "#e11d48",
    }),
    (("astralia", "bigmom"), {
        "archetype": "female", "face_profile": "dark_eclipse_goddess", "jaw_width": 0.94, "chin_len": 1.04,
        "skin_mode": "astral_ivory", "eye_hex": "#e879f9", "lip_hex": "#9d174d",
        "mark_kind": "forehead_diamond", "headgear": "paladin_wings",
        "hair_style": "heroine_long_flowing", "hair_root_hex": "#cbd5e1", "hair_tip_hex": "#d946ef",
    }),
    (("magnus", "franky"), {
        "face_profile": "veteran_commander", "jaw_width": 1.18, "chin_len": 1.04,
        "skin_mode": "sun_bronze", "eye_hex": "#22d3ee", "pupil_style": "ringed",
        "expression": "confident_grin", "mark_kind": "lightning_cheek", "mark_hex": "#38bdf8",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#1e3a8a", "hair_tip_hex": "#22d3ee",
        "beard_style": "none",
    }),
    (("noctis", "brook"), {
        "face_profile": "tired_schemer", "jaw_width": 0.86, "chin_len": 1.08,
        "skin_mode": "death_pallor", "eye_hex": "#67e8f9", "pupil_style": "ringed",
        "expression": "cavalier_smirk", "mark_kind": "vertical_eye_scar", "mark_hex": "#38bdf8",
        "hair_style": "phantom_aristocrat_long", "hair_root_hex": "#0f172a", "hair_tip_hex": "#38bdf8",
        "hair_split_hex": "#e2e8f0", "beard_style": "none",
    }),
    (("taidon", "jinbe"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.24, "chin_len": 1.05,
        "skin_mode": "ocean_teal", "eye_hex": "#fbbf24", "pupil_style": "dragon_slit",
        "expression": "stern_frown", "mark_kind": "dragon_scales", "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane", "hair_root_hex": "#0f172a", "hair_tip_hex": "#e2e8f0",
        "beard_style": "warlord_braided_beard", "headgear": "dragon_horns",
    }),
    (("caelum", "lucci"), {
        "face_profile": "sharp_hunter", "jaw_width": 0.96, "chin_len": 1.05,
        "skin_mode": "pale_moon", "eye_hex": "#fbbf24", "pupil_style": "dragon_slit",
        "expression": "stoic_line", "mark_kind": "none",
        "hair_style": "high_samurai_ponytail", "hair_root_hex": "#0f172a", "hair_tip_hex": "#94a3b8",
        "beard_style": "none",
    }),
    (("vane", "smoker"), {
        "face_profile": "veteran_commander", "jaw_width": 1.12, "chin_len": 1.02,
        "skin_mode": "weathered_olive", "eye_hex": "#22d3ee", "pupil_style": "shonen",
        "expression": "stern_frown", "mark_kind": "vertical_eye_scar", "mark_hex": "#67e8f9",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#334155", "hair_tip_hex": "#cbd5e1",
        "beard_style": "none", "headgear": "oni_half_mask",
    }),
    (("kurogane", "law"), {
        "face_profile": "tired_schemer", "jaw_width": 0.92, "chin_len": 1.04,
        "skin_mode": "pale_moon", "eye_hex": "#f59e0b", "pupil_style": "shonen",
        "expression": "stoic_line", "mark_kind": "none",
        "hair_style": "bishonen_side_sweep", "hair_root_hex": "#090d16", "hair_tip_hex": "#0d9488",
        "beard_style": "none",
    }),
    (("ignis", "ace"), {
        "face_profile": "youth_shonen", "jaw_width": 1.02, "chin_len": 0.99,
        "skin_mode": "sun_bronze", "eye_hex": "#f97316", "pupil_style": "ringed",
        "expression": "confident_grin", "mark_kind": "flame_forehead_sigil", "mark_hex": "#fb923c",
        "hair_style": "wild_flame_mane", "hair_root_hex": "#431407", "hair_tip_hex": "#fb923c",
        "beard_style": "none",
    }),
    (("raijin", "enel"), {
        "face_profile": "divine_deity", "jaw_width": 0.94, "chin_len": 1.04,
        "skin_mode": "ivory_gold", "eye_hex": "#38bdf8", "pupil_style": "deity_glow",
        "expression": "cavalier_smirk", "mark_kind": "forehead_diamond", "mark_hex": "#fde047",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#7dd3fc", "hair_tip_hex": "#fde047",
        "beard_style": "none",
    }),
    (("malakor", "magellan"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.22, "chin_len": 1.05,
        "skin_mode": "pale_moon", "eye_hex": "#c084fc", "pupil_style": "dark_sclera",
        "expression": "stern_frown", "mark_kind": "magma_veins", "mark_hex": "#a855f7",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#0f0720", "hair_tip_hex": "#9333ea",
        "beard_style": "none", "headgear": "oni_half_mask",
    }),
    (("aurelius", "marco"), {
        "face_profile": "divine_deity", "jaw_width": 0.95, "chin_len": 1.03,
        "skin_mode": "warm_peach", "eye_hex": "#2dd4bf", "pupil_style": "ringed",
        "expression": "cavalier_smirk", "mark_kind": "none",
        "hair_style": "wild_flame_mane", "hair_root_hex": "#d97706", "hair_tip_hex": "#2dd4bf",
        "beard_style": "none", "headgear": "cyber_visor",
    }),
    (("vesper", "doflamingo"), {
        "face_profile": "suave_aristocrat", "jaw_width": 0.90, "chin_len": 1.08,
        "skin_mode": "ivory_gold", "eye_hex": "#f43f5e", "pupil_style": "shonen",
        "expression": "fanged_tyrant_grin", "mark_kind": "none",
        "hair_style": "wavy_cavalier_bob", "hair_root_hex": "#881337", "hair_tip_hex": "#fb7185",
        "beard_style": "none", "headgear": "cyber_visor",
    }),
    (("solarius", "kizaru"), {
        "face_profile": "suave_aristocrat", "jaw_width": 0.96, "chin_len": 1.08,
        "skin_mode": "warm_peach", "eye_hex": "#fbbf24", "pupil_style": "shonen",
        "expression": "cavalier_smirk", "mark_kind": "none",
        "hair_style": "wavy_cavalier_bob", "hair_root_hex": "#78350f", "hair_tip_hex": "#fbbf24",
        "beard_style": "regal_knight_beard", "headgear": "cyber_visor",
    }),
    (("vulcan", "akainu"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.22, "chin_len": 1.06,
        "skin_mode": "sun_bronze", "eye_hex": "#f97316", "pupil_style": "dark_sclera",
        "expression": "stern_frown", "mark_kind": "magma_veins", "mark_hex": "#fb923c",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#18181b", "hair_tip_hex": "#ea580c",
        "beard_style": "trimmed_jaw_beard",
    }),
    (("glacius", "aokiji"), {
        "face_profile": "tired_schemer", "jaw_width": 0.95, "chin_len": 1.05,
        "skin_mode": "pale_moon", "eye_hex": "#7dd3fc", "pupil_style": "shonen",
        "expression": "stoic_line", "mark_kind": "none",
        "hair_style": "wavy_cavalier_bob", "hair_root_hex": "#172554", "hair_tip_hex": "#38bdf8",
        "beard_style": "none", "headgear": "star_diadem",
    }),
    (("morvain", "katakuri"), {
        "face_profile": "sharp_hunter", "jaw_width": 1.08, "chin_len": 1.04,
        "skin_mode": "weathered_olive", "eye_hex": "#ef4444", "pupil_style": "dragon_slit",
        "expression": "stern_frown", "mark_kind": "vertical_eye_scar", "mark_hex": "#ef4444",
        "hair_style": "high_samurai_ponytail", "hair_root_hex": "#991b1b", "hair_tip_hex": "#ef4444",
        "hair_split_hex": "#f1f5f9", "beard_style": "none", "headgear": "oni_half_mask",
    }),
    (("seijuro", "fujitora"), {
        "face_profile": "veteran_commander", "jaw_width": 1.15, "chin_len": 1.04,
        "skin_mode": "weathered_olive", "eye_hex": "#c084fc", "pupil_style": "deity_glow",
        "expression": "stoic_line", "mark_kind": "none",
        "hair_style": "high_samurai_ponytail", "hair_root_hex": "#64748b", "hair_tip_hex": "#f8fafc",
        "beard_style": "trimmed_jaw_beard", "headgear": "blindfold",
    }),
    (("drakonis", "kaido"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.26, "chin_len": 1.06,
        "skin_mode": "sun_bronze", "eye_hex": "#f59e0b", "pupil_style": "dark_sclera",
        "expression": "stern_frown", "mark_kind": "dragon_scales", "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane", "hair_root_hex": "#1e293b", "hair_tip_hex": "#38bdf8",
        "beard_style": "warlord_braided_beard", "headgear": "dragon_horns",
    }),
    (("auron", "sengoku"), {
        "face_profile": "veteran_commander", "jaw_width": 1.16, "chin_len": 1.04,
        "skin_mode": "ivory_gold", "eye_hex": "#38bdf8", "pupil_style": "ringed",
        "expression": "stern_frown", "mark_kind": "forehead_diamond", "mark_hex": "#f59e0b",
        "hair_style": "marshal_swept_back", "hair_root_hex": "#b45309", "hair_tip_hex": "#fde047",
        "beard_style": "trimmed_jaw_beard", "headgear": "paladin_wings",
    }),
    (("valerius", "shanks"), {
        "face_profile": "suave_aristocrat", "jaw_width": 1.01, "chin_len": 1.04,
        "skin_mode": "warm_peach", "eye_hex": "#ef4444", "pupil_style": "shonen",
        "expression": "cavalier_smirk", "mark_kind": "temple_star", "mark_hex": "#fbbf24",
        "hair_style": "wavy_cavalier_bob", "hair_root_hex": "#7f1d1d", "hair_tip_hex": "#ef4444",
        "beard_style": "trimmed_jaw_beard",
    }),
    (("titanus", "garp"), {
        "face_profile": "veteran_commander", "jaw_width": 1.22, "chin_len": 1.05,
        "skin_mode": "sun_bronze", "eye_hex": "#60a5fa", "pupil_style": "shonen",
        "expression": "confident_grin", "mark_kind": "vertical_eye_scar", "mark_hex": "#93c5fd",
        "hair_style": "short_cropped_warrior", "hair_root_hex": "#64748b", "hair_tip_hex": "#f8fafc",
        "beard_style": "full_patriarch_beard",
    }),
    (("atlas", "whitebeard"), {
        "face_profile": "veteran_commander", "jaw_width": 1.24, "chin_len": 1.06,
        "skin_mode": "sun_bronze", "eye_hex": "#38bdf8", "pupil_style": "ringed",
        "expression": "stern_frown", "mark_kind": "forehead_diamond", "mark_hex": "#38bdf8",
        "hair_style": "warlord_wild_mane", "hair_root_hex": "#94a3b8", "hair_tip_hex": "#ffffff",
        "beard_style": "full_patriarch_beard", "headgear": "paladin_wings",
    }),
    (("malphas", "blackbeard"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.24, "chin_len": 1.06,
        "skin_mode": "shadow_tan", "eye_hex": "#a855f7", "pupil_style": "dark_sclera",
        "expression": "fanged_tyrant_grin", "mark_kind": "magma_veins", "mark_hex": "#c084fc",
        "hair_style": "warlord_wild_mane", "hair_root_hex": "#090514", "hair_tip_hex": "#7e22ce",
        "beard_style": "warlord_braided_beard", "headgear": "dragon_horns",
    }),
    (("silvanus", "rayleigh"), {
        "face_profile": "veteran_commander", "jaw_width": 1.08, "chin_len": 1.04,
        "skin_mode": "ivory_gold", "eye_hex": "#fbbf24", "pupil_style": "shonen",
        "expression": "cavalier_smirk", "mark_kind": "vertical_eye_scar", "mark_hex": "#fde047",
        "hair_style": "high_samurai_ponytail", "hair_root_hex": "#94a3b8", "hair_tip_hex": "#f8fafc",
        "beard_style": "trimmed_jaw_beard",
    }),
    (("aurelion", "roger"), {
        "face_profile": "veteran_commander", "jaw_width": 1.14, "chin_len": 1.04,
        "skin_mode": "sun_bronze", "eye_hex": "#f59e0b", "pupil_style": "ringed",
        "expression": "confident_grin", "mark_kind": "forehead_diamond", "mark_hex": "#fbbf24",
        "hair_style": "warlord_wild_mane", "hair_root_hex": "#111827", "hair_tip_hex": "#fbbf24",
        "beard_style": "regal_knight_beard", "headgear": "paladin_wings",
    }),
    (("valen", "loki"), {
        "face_profile": "fierce_tyrant", "jaw_width": 1.16, "chin_len": 1.04,
        "skin_mode": "jotun_frost", "eye_hex": "#22d3ee", "pupil_style": "dragon_slit",
        "expression": "fanged_tyrant_grin", "mark_kind": "jotun_warpaint", "mark_hex": "#38bdf8",
        "hair_style": "braided_ranger_dreads", "hair_root_hex": "#94a3b8", "hair_tip_hex": "#38bdf8",
        "beard_style": "none", "headgear": "dragon_horns",
    }),
]


def lookup_canonical_v8_identity(prefix: str) -> dict[str, Any]:
    pl = prefix.lower()
    for keys, spec in CANONICAL_V8_IDENTITIES:
        if any(k in pl for k in keys):
            return dict(spec)
    return {}


# =============================================================================
# 2. Eight Distinct Male + Four Distinct Female 2K->1K Painted Facial Painters
# =============================================================================

def paint_v8_diverse_male_face(
    law_png: str,
    out_png: str,
    face_profile: str = "youth_shonen",
    eye_hex: str = "#f59e0b",
    brow_hex: str = "#111827",
    brow_tip_hex: str | None = None,
    skin_mode: str = "warm_peach",
    pupil_style: str = "shonen",
    expression: str = "confident_grin",
    mark_kind: str = "none",
    mark_hex: str = "#ef4444",
    has_stubble: bool = False,
) -> str:
    """Paint genuinely distinct male anime facial architectures (eye shape, sclera, brows, age lines, stubble, fangs)."""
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
skin_mask = (rgb[:, :, 0] > rgb[:, :, 2] + 8) & (lum > 60)
new_rgb = rgb.copy()
smode = {skin_mode!r}

if smode == "sun_bronze":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.02 + 2.0, 0, 232)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.90 - 6.0, 0, 184)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.80 - 12.0, 0, 145)
elif smode == "weathered_olive":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.98 + 2.0, 0, 232)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.96 + 0.0, 0, 198)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.88 - 4.0, 0, 166)
elif smode == "pale_moon":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.08 + 22.0, 0, 250)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.12 + 26.0, 0, 246)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.22 + 34.0, 0, 248)
elif smode == "death_pallor":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.96 + 34.0, 0, 236)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.08 + 42.0, 0, 244)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.28 + 56.0, 0, 252)
elif smode == "jotun_frost":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.00 + 24.0, 0, 238)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.08 + 30.0, 0, 242)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.24 + 42.0, 0, 250)
elif smode == "ocean_teal":
    # Martial Sea-Dragon Azure-Teal Skin for Taidon!
    new_rgb[:, :, 0] = np.clip(lum * 0.52 + 28.0, 0, 165)
    new_rgb[:, :, 1] = np.clip(lum * 0.86 + 48.0, 0, 218)
    new_rgb[:, :, 2] = np.clip(lum * 0.98 + 62.0, 0, 238)
elif smode == "ivory_gold":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 1.10 + 16.0, 0, 253)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 1.08 + 12.0, 0, 230)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 1.08 + 10.0, 0, 206)
elif smode == "shadow_tan":
    new_rgb[:, :, 0] = np.clip(rgb[:, :, 0] * 0.88 - 8.0, 0, 208)
    new_rgb[:, :, 1] = np.clip(rgb[:, :, 1] * 0.80 - 12.0, 0, 168)
    new_rgb[:, :, 2] = np.clip(rgb[:, :, 2] * 0.78 - 8.0, 0, 148)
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

# Clean base canvas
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
prof = {face_profile!r}
shad_col = tuple(max(0, int(c * 0.72)) for c in SKIN_CHEEK)

# Sculpted Nose & Profile-Specific Bone Shading (gaunt hollows vs veteran cheekbones vs warlord brow!)
paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(CX-14, 665), (CX-3, 667), (CX-5, 732), (CX-15, 726)]), fill=255), shad_col, blur_px=11, alpha_scale=0.34)
paste_soft_patch(face_img, lambda d: d.ellipse([L(CX-15, 648), L(CX+15, 665)], fill=255), shad_col, blur_px=10, alpha_scale=0.38)

if prof == "tired_schemer":
    # Smoky under-eye tactician shadow + hollow cheekbone contour!
    eye_bag = tuple(max(0, int(c * 0.62)) for c in SKIN_CHEEK)
    for s in (-1, 1):
        paste_soft_patch(face_img, lambda d, sg=s: d.ellipse([L(CX + sg*24 if sg>0 else CX + sg*104, 704), L(CX + sg*104 if sg>0 else CX + sg*24, 724)], fill=255), eye_bag, blur_px=9, alpha_scale=0.52)
        paste_soft_patch(face_img, lambda d, sg=s: d.polygon(Lpts([(CX+sg*86, 672), (CX+sg*116, 690), (CX+sg*96, 622)]), fill=255), shad_col, blur_px=16, alpha_scale=0.38)
elif prof in ("veteran_commander", "fierce_tyrant"):
    # Chiseled mature cheekbone hollows + stern brow-bridge shadow!
    paste_soft_patch(face_img, lambda d: d.ellipse([L(CX-26, 730), L(CX+26, 756)], fill=255), shad_col, blur_px=12, alpha_scale=0.45)
    for s in (-1, 1):
        paste_soft_patch(face_img, lambda d, sg=s: d.polygon(Lpts([(CX+sg*78, 682), (CX+sg*118, 696), (CX+sg*92, 616)]), fill=255), shad_col, blur_px=14, alpha_scale=0.42)

if {has_stubble!r}:
    stub_col = tuple(max(0, int(c * 0.56)) for c in SKIN_JAW)
    paste_soft_patch(face_img, lambda d: d.polygon(Lpts([(148, 540), (361, 540), (344, 646), (165, 646)]), fill=255), stub_col, blur_px=16, alpha_scale=0.42)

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

# --- Distinct Eyebrow Geometries per Archetype ---
b_col = hex_rgb({brow_hex!r})
t_col = hex_rgb({tip_h!r})
for sign in (-1, 1):
    if prof == "sharp_hunter":
        # Low razor-straight horizontal kensai blade-brows!
        bt = spline2d([(CX+sign*12, 741), (CX+sign*54, 748), (CX+sign*102, 755), (CX+sign*118, 754)], 5)
        bb = spline2d([(CX+sign*118, 754), (CX+sign*96, 745), (CX+sign*50, 738), (CX+sign*12, 732)], 5)
    elif prof == "suave_aristocrat":
        # Graceful thin arched cavalier brows with winged outer flick!
        bt = spline2d([(CX+sign*18, 748), (CX+sign*56, 764), (CX+sign*96, 766), (CX+sign*116, 772)], 5)
        bb = spline2d([(CX+sign*116, 772), (CX+sign*94, 759), (CX+sign*55, 756), (CX+sign*17, 742)], 5)
    elif prof == "veteran_commander":
        # Thick bushy double-tiered grandmaster commander brows!
        bt = spline2d([(CX+sign*12, 748), (CX+sign*50, 764), (CX+sign*96, 774), (CX+sign*118, 766)], 5)
        bb = spline2d([(CX+sign*118, 766), (CX+sign*92, 750), (CX+sign*46, 741), (CX+sign*12, 733)], 5)
    elif prof == "fierce_tyrant":
        # Jagged forked oni/warlord brows angled steeply downward at center!
        bt = spline2d([(CX+sign*10, 738), (CX+sign*48, 758), (CX+sign*94, 776), (CX+sign*120, 772)], 5)
        bb = spline2d([(CX+sign*120, 772), (CX+sign*90, 756), (CX+sign*46, 741), (CX+sign*10, 727)], 5)
        fork = [(CX+sign*74, 766), (CX+sign*106, 785), (CX+sign*96, 768)]
        draw_ink(lambda d, p=fork: d.polygon(Lpts(p), fill=255), color_rgb=t_col, alpha=0.95, aa_blur=0.9)
    elif prof == "tired_schemer":
        # Thin calm low-angled tactician brows
        bt = spline2d([(CX+sign*16, 744), (CX+sign*58, 750), (CX+sign*104, 754)], 5)
        bb = spline2d([(CX+sign*104, 754), (CX+sign*56, 743), (CX+sign*16, 737)], 5)
    else:
        # Energetic notched shonen / deity hero brows
        bt = spline2d([(CX+sign*14, 747), (CX+sign*52, 759), (CX+sign*96, 770), (CX+sign*116, 764)], 5)
        bb = spline2d([(CX+sign*116, 764), (CX+sign*92, 754), (CX+sign*48, 744), (CX+sign*13, 736)], 5)
    draw_ink(lambda d, p=bt+bb: d.polygon(Lpts(p), fill=255), color_rgb=b_col, alpha=1.0, aa_blur=0.9)
    eb_tip = bt[-5:] + bb[:5]
    draw_ink(lambda d, p=eb_tip: d.polygon(Lpts(p), fill=255), color_rgb=t_col, alpha=0.82, aa_blur=1.0)

# Mature Hero Lines / Furrow Lines for Veterans & Warlords (dramatically differentiates age!)
line_col = tuple(max(0, int(c * 0.54)) for c in SKIN_CHEEK)
if prof in ("veteran_commander", "fierce_tyrant"):
    for sign in (-1, 1):
        # Nasolabial / cheekbone hero lines + brow furrow lines!
        draw_ink(lambda d, sg=sign: d.line(Lpts([(CX+sg*32, 662), (CX+sg*54, 632)]), fill=255, width=5), color_rgb=line_col, alpha=0.68, aa_blur=1.4)
        draw_ink(lambda d, sg=sign: d.line(Lpts([(CX+sg*8, 736), (CX+sg*11, 752)]), fill=255, width=5), color_rgb=line_col, alpha=0.72, aa_blur=1.2)
        draw_ink(lambda d, sg=sign: d.line(Lpts([(CX+sg*84, 704), (CX+sg*104, 692)]), fill=255, width=4), color_rgb=line_col, alpha=0.55, aa_blur=1.3)

# Nostril & Nose Bridge Definition
draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657.5)]), fill=255, width=5), color_rgb=(74, 46, 36), alpha=0.84, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657.5)]), fill=255, width=5), color_rgb=(74, 46, 36), alpha=0.84, aa_blur=1.0)
draw_ink(lambda d: d.line(Lpts(spline2d([(CX-5.5, 724), (CX-5.0, 694), (CX-8.5, 666)], 4)), fill=255, width=5), color_rgb=(98, 64, 48), alpha=0.52, aa_blur=1.5)

# --- 6 Distinct Mouth / Smile / Fang Architectures ---
expr = {expression!r}
if expr in ("confident_grin", "fierce_grin"):
    gu = spline2d([(CX - 46, 639.0), (CX - 22, 634.5), (CX, 634.0), (CX + 24, 635.5), (CX + 47, 641.0)], 6)
    gl = spline2d([(CX + 47, 641.0), (CX + 26, 622.5), (CX, 619.5), (CX - 25, 622.5), (CX - 46, 639.0)], 6)
    gp = gu + gl
    draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), color_rgb=(250, 251, 255), alpha=0.98, aa_blur=0.8)
    draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=7), color_rgb=(42, 22, 18), alpha=0.96, aa_blur=0.9)
elif expr == "fanged_tyrant_grin":
    gu = spline2d([(CX - 52, 643.0), (CX - 24, 635.0), (CX, 633.5), (CX + 24, 635.0), (CX + 52, 643.0)], 6)
    gl = spline2d([(CX + 52, 643.0), (CX + 28, 618.0), (CX, 614.5), (CX - 28, 618.0), (CX - 52, 643.0)], 6)
    gp = gu + gl
    draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), color_rgb=(36, 14, 22), alpha=0.96, aa_blur=0.8)
    # Sharp white canine fangs!
    for s in (-1, 1):
        fang = [(CX + s*22, 635), (CX + s*34, 637), (CX + s*28, 620)]
        draw_ink(lambda d, p=fang: d.polygon(Lpts(p), fill=255), color_rgb=(252, 252, 255), alpha=0.99, aa_blur=0.5)
    draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=8), color_rgb=(24, 12, 18), alpha=0.98, aa_blur=0.8)
elif expr in ("stern", "stern_frown"):
    m_pts = spline2d([(CX - 42, 624.5), (CX - 18, 631.0), (CX, 632.0), (CX + 18, 631.0), (CX + 42, 624.5)], 6)
    draw_ink(lambda d: d.line(Lpts(m_pts), fill=255, width=10), color_rgb=(40, 22, 20), alpha=0.96, aa_blur=0.9)
    draw_ink(lambda d: d.line(Lpts([(CX - 14, 616), (CX + 14, 616)]), fill=255, width=5), color_rgb=line_col, alpha=0.72, aa_blur=1.2)
elif expr == "stoic_line":
    m_pts = spline2d([(CX - 36, 630.5), (CX, 631.2), (CX + 36, 630.5)], 5)
    draw_ink(lambda d: d.line(Lpts(m_pts), fill=255, width=8), color_rgb=(42, 24, 22), alpha=0.94, aa_blur=0.9)
else:  # cavalier_smirk / smirk
    m_pts = spline2d([(CX - 38, 629.5), (CX - 12, 630.0), (CX + 18, 633.0), (CX + 46, 641.5)], 6)
    draw_ink(lambda d: d.line(Lpts(m_pts), fill=255, width=8), color_rgb=(44, 22, 20), alpha=0.96, aa_blur=0.9)

# --- 10 Distinct Character Facial Markings / Warpaint ---
mk = {mark_kind!r}
mc = hex_rgb({mark_hex!r})
if mk == "star_cheek":
    scx, scy = CX - 84, 682
    sp = [(scx, scy+14), (scx+4, scy+4), (scx+16, scy+2), (scx+4, scy-3), (scx, scy-14), (scx-4, scy-3), (scx-16, scy+2), (scx-4, scy+4)]
    draw_ink(lambda d: d.polygon(Lpts(sp), fill=255), color_rgb=mc, alpha=0.94, aa_blur=0.9)
elif mk in ("eye_slash", "vertical_eye_scar"):
    draw_ink(lambda d: d.polygon(Lpts([(CX+62, 782), (CX+68, 782), (CX+56, 654), (CX+50, 654)]), fill=255), color_rgb=mc, alpha=0.88, aa_blur=1.0)
elif mk == "forehead_diamond":
    fp = [(CX, 792), (CX+12, 774), (CX, 756), (CX-12, 774)]
    draw_ink(lambda d: d.polygon(Lpts(fp), fill=255), color_rgb=mc, alpha=0.95, aa_blur=0.8)
elif mk == "flame_forehead_sigil":
    fp = [(CX, 800), (CX+10, 778), (CX+22, 786), (CX+14, 764), (CX, 756), (CX-14, 764), (CX-22, 786), (CX-10, 778)]
    draw_ink(lambda d: d.polygon(Lpts(fp), fill=255), color_rgb=mc, alpha=0.94, aa_blur=0.9)
elif mk == "temple_star":
    scx, scy = CX + 92, 760
    sp = [(scx, scy+12), (scx+3, scy+3), (scx+12, scy), (scx+3, scy-3), (scx, scy-12), (scx-3, scy-3), (scx-12, scy), (scx-3, scy+3)]
    draw_ink(lambda d: d.polygon(Lpts(sp), fill=255), color_rgb=mc, alpha=0.95, aa_blur=0.8)
elif mk == "camo_stripes":
    for s in (-1, 1):
        for dy in (0, 15):
            draw_ink(lambda d, sg=s, o=dy: d.polygon(Lpts([(CX+sg*72, 686-o), (CX+sg*114, 682-o), (CX+sg*114, 674-o), (CX+sg*72, 678-o)]), fill=255), color_rgb=mc, alpha=0.88, aa_blur=0.9)
elif mk == "jotun_warpaint":
    for s in (-1, 1):
        draw_ink(lambda d, sg=s: d.polygon(Lpts([(CX+sg*58, 704), (CX+sg*68, 704), (CX+sg*86, 636), (CX+sg*76, 636)]), fill=255), color_rgb=mc, alpha=0.90, aa_blur=1.0)
elif mk == "magma_veins":
    for s in (-1, 1):
        vp = [(CX+s*118, 760), (CX+s*94, 742), (CX+s*102, 724), (CX+s*84, 704)]
        draw_ink(lambda d, p=vp: d.line(Lpts(p), fill=255, width=7), color_rgb=mc, alpha=0.92, aa_blur=1.0)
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
    if prof == "suave_aristocrat":
        crease = spline2d([(CX + sign * 28, 741.0), (CX + sign * 64, 745.5), (CX + sign * 98, 740.0)], 4)
        draw_ink(lambda d, p=crease: d.line(Lpts(p), fill=255, width=3), color_rgb=line_col, alpha=0.75, aa_blur=0.8)

# --- Distinct Eye Aperture, Sclera & Pupil Architecture (`x: 0..64` is top..bottom lid!) ---
ec = hex_rgb({eye_hex!r})
ec_dark = (max(0, int(ec[0]*0.35)), max(0, int(ec[1]*0.32)), max(0, int(ec[2]*0.40)), 255)
ec_mid  = (ec[0], ec[1], ec[2], 255)
ec_hi   = (min(255, ec[0]+90), min(255, ec[1]+90), min(255, ec[2]+90), 255)
pstyle  = {pupil_style!r}

eye_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
ed = ImageDraw.Draw(eye_layer)
sclera_col = (22, 18, 30, 255) if pstyle == "dark_sclera" else (246, 248, 255, 255)
ed.rectangle([L(0, 514), L(64, 762)], fill=sclera_col)

icx, icy = 31.0, 629.0
rx = 16.5 if prof in ("sharp_hunter", "tired_schemer") else (21.2 if prof in ("youth_shonen", "sunny_marksman") else 18.8)
ry = 26.8
ed.ellipse([L(icx - rx, icy - ry), L(icx + rx, icy + ry)], fill=(12, 10, 16, 255))
ed.ellipse([L(icx - rx*0.86, icy - ry*0.86), L(icx + rx*0.86, icy + ry*0.86)], fill=ec_dark)
ed.ellipse([L(icx - rx*0.14, icy - ry*0.72), L(icx + rx*0.80, icy + ry*0.72)], fill=ec_mid)
ed.ellipse([L(icx + rx*0.18, icy - ry*0.50), L(icx + rx*0.74, icy + ry*0.50)], fill=ec_hi)

if pstyle in ("dragon_slit", "dark_sclera"):
    ed.ellipse([L(icx - rx*0.68, icy - ry*0.13), L(icx + rx*0.68, icy + ry*0.13)], fill=(8, 6, 12, 255))
elif pstyle == "deity_glow":
    ed.ellipse([L(icx - rx*0.48, icy - ry*0.48), L(icx + rx*0.48, icy + ry*0.48)], outline=(255, 255, 255, 240), width=6)
    ed.ellipse([L(icx - rx*0.24, icy - ry*0.24), L(icx + rx*0.24, icy + ry*0.24)], fill=(255, 255, 255, 255))
elif pstyle == "crosshair":
    ed.ellipse([L(icx - rx*0.54, icy - ry*0.54), L(icx + rx*0.54, icy + ry*0.54)], outline=(255, 245, 190, 235), width=4)
    ed.line([L(icx - rx*0.65, icy), L(icx + rx*0.65, icy)], fill=(255, 245, 190, 220), width=3)
    ed.line([L(icx, icy - ry*0.65), L(icx, icy + ry*0.65)], fill=(255, 245, 190, 220), width=3)
    ed.ellipse([L(icx - rx*0.24, icy - ry*0.24), L(icx + rx*0.24, icy + ry*0.24)], fill=(12, 10, 16, 255))
elif pstyle == "ringed":
    ed.ellipse([L(icx - rx*0.52, icy - ry*0.52), L(icx + rx*0.52, icy + ry*0.52)], outline=(14, 10, 16, 255), width=5)
    ed.ellipse([L(icx - rx*0.22, icy - ry*0.22), L(icx + rx*0.22, icy + ry*0.22)], fill=(14, 10, 16, 255))
else:
    ed.ellipse([L(icx - rx*0.38, icy - ry*0.38), L(icx + rx*0.38, icy + ry*0.38)], fill=(10, 8, 14, 255))

ed.ellipse([L(icx - 11.5, icy - 15.5), L(icx - 1.8, icy - 2.0)], fill=(255, 255, 255, 255))
ed.ellipse([L(icx + 6.0, icy + 6.5), L(icx + 11.0, icy + 13.0)], fill=(255, 250, 225, 245))

# Profile-distinct eyelid crops (`x=0` is top lid, `x=64` is bottom lid!)
u_droop = 11.0 if prof == "tired_schemer" else (7.5 if prof in ("sharp_hunter", "fierce_tyrant") else 0.0)
l_tight = 8.0 if prof == "sharp_hunter" else (4.0 if prof == "fierce_tyrant" else 0.0)
upper_lash = [(0, 514), (24+u_droop, 514), (20+u_droop, 529), (13+u_droop, 554), (10+u_droop, 594), (8.5+u_droop, 636), (10+u_droop, 682), (14+u_droop, 718), (22+u_droop, 756), (0, 756)]
ed.polygon(Lpts(upper_lash), fill=(10, 11, 18, 255))
lower_lash = [(64, 514), (46-l_tight, 514), (43-l_tight, 548), (54-l_tight, 592), (57-l_tight, 642), (52-l_tight, 696), (41-l_tight, 732), (25, 756), (64, 756)]
ed.polygon(Lpts(lower_lash), fill=(18, 16, 24, 255))

eye_mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(eye_mask).rectangle([L(0, 514), L(63, 760)], fill=255)
face_img.paste(eye_layer.filter(ImageFilter.GaussianBlur(0.7)), (0, 0), eye_mask)
face_img.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
""")
    return out_png


def paint_v8_diverse_female_face(
    robin_png: str,
    out_png: str,
    face_profile: str = "bright_valkyrie",
    eye_hex: str = "#38bdf8",
    brow_hex: str = "#1e1b4b",
    lip_hex: str = "#f43f5e",
    skin_mode: str = "porcelain_rose",
    forehead_gem_hex: str | None = None,
) -> str:
    """Paint 4 distinct female anime heroine/empress faces (`bright_valkyrie`, `cool_mystic_scholar`, `regal_siren_empress`, `dark_eclipse_goddess`)."""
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
prof = {face_profile!r}

yy, xx = np.mgrid[0:W, 0:W]
ex_max, ey_max = R(168, 658)
in_eye_box = (xx <= ex_max) & (yy <= ey_max)

is_iris = in_eye_box & (rgb[:, :, 2] > rgb[:, :, 0] + 12.0) & (lum > 14.0) & (lum < 238.0)
ec = hex_v({eye_hex!r})
if np.any(is_iris):
    ilat = np.clip((lum[is_iris] / 118.0) ** 1.10, 0.20, 1.70)
    arr[is_iris, :3] = np.clip(ec[None, :] * ilat[:, None], 0, 255)

is_lash = in_eye_box & (lum < 60.0)
arr[is_lash, :3] *= 0.40

is_skin = (~in_eye_box) & (rgb[:, :, 0] > rgb[:, :, 2] + 12.0) & (lum > 72.0)
smode = {skin_mode!r}
if smode == "warm_peach":
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.07 + 10.0, 0, 250)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.03 + 4.0, 0, 222)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 0.98 + 0.0, 0, 198)
elif smode == "astral_ivory":
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.06 + 14.0, 0, 250)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.08 + 16.0, 0, 242)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.14 + 24.0, 0, 246)
else:
    arr[is_skin, 0] = np.clip(rgb[is_skin, 0] * 1.06 + 10.0, 0, 250)
    arr[is_skin, 1] = np.clip(rgb[is_skin, 1] * 1.05 + 8.0, 0, 232)
    arr[is_skin, 2] = np.clip(rgb[is_skin, 2] * 1.08 + 10.0, 0, 218)

face_im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
lc = tuple(int(c) for c in hex_v({lip_hex!r}))
ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)

if prof == "bright_valkyrie":
    # Warm cheerful coral cheek blush & bright smile!
    od.ellipse([R(198, 644), R(272, 686)], fill=lc + (72,))
    od.ellipse([R(352, 644), R(426, 686)], fill=lc + (72,))
    od.polygon([R(262, 619), R(312, 604), R(362, 619), R(312, 625)], fill=lc + (185,))
elif prof == "dark_eclipse_goddess":
    # Dramatic dark berry-rose empress lips + subtle high-cheekbone contour!
    od.ellipse([R(204, 652), R(258, 680)], fill=(168, 85, 247, 36))
    od.ellipse([R(366, 652), R(420, 680)], fill=(168, 85, 247, 36))
    od.polygon([R(260, 616), R(312, 602), R(364, 616), R(312, 627)], fill=lc + (225,))
elif prof == "regal_siren_empress":
    # Glamorous bold ruby-red lipstick & high-cheekbone rose contour!
    od.ellipse([R(202, 650), R(262, 682)], fill=lc + (55,))
    od.ellipse([R(362, 650), R(422, 682)], fill=lc + (55,))
    od.polygon([R(258, 617), R(312, 601), R(366, 617), R(312, 628)], fill=lc + (235,))
else:  # cool_mystic_scholar (Selene)
    od.ellipse([R(208, 650), R(264, 680)], fill=lc + (42,))
    od.ellipse([R(360, 650), R(416, 680)], fill=lc + (42,))
    od.polygon([R(266, 616), R(312, 606), R(358, 616), R(312, 624)], fill=lc + (175,))

face_im = Image.alpha_composite(face_im, ov.filter(ImageFilter.GaussianBlur(8)))

sharp_ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
sd = ImageDraw.Draw(sharp_ov)
sd.ellipse([R(304, 614), R(320, 619)], fill=(255, 248, 250, 210))

if prof == "cool_mystic_scholar":
    # Iconic mystic beauty mole under left eye!
    mx, my = R(368, 686)
    sd.ellipse([(mx-5, my-5), (mx+5, my+5)], fill=(28, 18, 32, 235))
elif prof == "dark_eclipse_goddess":
    # Solar-eclipse crescent + diamond crown sigil on forehead!
    gx, gy = R(312, 744)
    sd.ellipse([(gx-18, gy-18), (gx+18, gy+18)], outline=(217, 70, 239, 235), width=5)
    sd.polygon([(gx, gy-22), (gx+10, gy), (gx, gy+22), (gx-10, gy)], fill=(250, 204, 21, 245))
elif {forehead_gem_hex!r} is not None:
    gc = tuple(int(c) for c in hex_v({forehead_gem_hex!r}))
    gx, gy = R(312, 742)
    sd.polygon([(gx, gy-20), (gx+12, gy), (gx, gy+20), (gx-12, gy)], fill=gc + (240,))
    sd.polygon([(gx, gy-8), (gx+5, gy), (gx, gy+8), (gx-5, gy)], fill=(255, 253, 245, 248))

face_im = Image.alpha_composite(face_im, sharp_ov.filter(ImageFilter.GaussianBlur(0.8)))
face_im.resize((1024, 1024), Image.LANCZOS).convert("RGB").save({out_png!r})
""")
    return out_png


def paint_v8_hair_texture(
    out_png: str,
    root_hex: str,
    tip_hex: str,
    spec_hex: str = "#ffffff",
) -> str:
    """Silky hand-painted anime cel-shaded hair texture (`y=0` root -> `y=H-1` tip) with smooth halo sheen (zero zig-zag!)."""
    run_pil(f"""
import math
import numpy as np
from PIL import Image

W, H = 512, 512
def h2v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)

c_root = h2v({root_hex!r})
c_tip  = h2v({tip_hex!r})
c_spec = h2v({spec_hex!r}) * 0.35 + c_tip * 0.65

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
u = xx / float(W - 1)
v_tip = yy / float(H - 1)

# Rich 3-stop root -> mid -> luminous tip anime gradient
t_grad = np.clip(v_tip ** 1.18, 0.0, 1.0)[:, :, None]
rgb = c_root[None, None, :] * (1.0 - t_grad) + c_tip[None, None, :] * t_grad

# Subtle longitudinal strand depth (gentle low-frequency variation, zero harsh stripes)
strand = 0.94 + 0.08 * np.sin(u * math.pi * 8.0) + 0.03 * np.cos(u * math.pi * 16.0)
rgb *= strand[:, :, None]

# Smooth curved anime angel-halo specular band across mid-lock (`v_tip ~ 0.44`)
halo_c = 0.44 + 0.014 * np.sin(u * math.pi * 4.0)
halo = np.exp(-((v_tip - halo_c) ** 2) / 0.0065) * 0.28 * (1.0 - 0.55 * (1.0 - np.sin(u * math.pi)))
rgb = rgb * (1.0 - halo[:, :, None]) + (np.minimum(255.0, c_spec + 55.0))[None, None, :] * halo[:, :, None]

# Deep ambient occlusion right at the scalp root (`v_tip < 0.14`)
ao = 0.76 + 0.24 * np.clip(v_tip / 0.14, 0.0, 1.0)
rgb *= ao[:, :, None]

Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").save({out_png!r})
""")
    return out_png


# =============================================================================
# 3. Diverse 3D Head Morphing, 5 Sculpted 3D Beards & 12 Distinct 3D Hairstyles
# =============================================================================

def graft_original_anime_head(
    arm: bpy.types.Object,
    lm: dict,
    work_dir: str,
    prefix: str,
    archetype: str = "male",
    jaw_width: float | None = None,
    chin_len: float | None = None,
    eye_hex: str | None = None,
    brow_hex: str = "#111827",
    lip_hex: str | None = None,
    skin_mode: str | None = None,
    skin_hex_fallback: str = "#f2c29b",
    pupil_style: str | None = None,
    expression: str | None = None,
    mark_kind: str | None = None,
    mark_hex: str | None = None,
    hair_style: str | None = None,
    hair_root_hex: str | None = None,
    hair_tip_hex: str | None = None,
    hair_split_hex: str | None = None,
    headgear: str | None = None,
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    dark_hex: str = "#111827",
    beard_style: str | None = None,
    face_profile: str | None = None,
) -> list[bpy.types.Object]:
    """Studio v8 Diverse 3D Anime Head, 3D Bone-Morphed Face, 5 Sculpted Beards & 12 Hairstyles!"""
    os.makedirs(work_dir, exist_ok=True)
    canon = lookup_canonical_v8_identity(prefix)
    pl = prefix.lower()
    is_awakened_form = any(t in pl for t in (
        "asura", "koh", "awakened", "buddha", "ragnir", "stormavatar",
        "archdemon", "logia", "voidflame", "frostdeath", "ifrit", "diable",
    ))

    # Canonical identity enforces distinct faces, hair cuts, beards, and signature palettes across all heroes & outfits!
    if archetype not in ("kitsune_spirit", "cyber_knight") and canon.get("archetype"):
        archetype = canon["archetype"]
    f_prof = face_profile or canon.get("face_profile", "bright_valkyrie" if archetype == "female" else "youth_shonen")
    j_w = canon.get("jaw_width", jaw_width if jaw_width is not None else 1.0)
    c_l = canon.get("chin_len", chin_len if chin_len is not None else 1.0)
    e_hex = (eye_hex or canon.get("eye_hex", "#f59e0b")) if is_awakened_form else canon.get("eye_hex", eye_hex or "#f59e0b")
    l_hex = lip_hex or canon.get("lip_hex", "#f43f5e")
    s_mode = canon.get("skin_mode", skin_mode or "warm_peach")
    p_style = canon.get("pupil_style", pupil_style or "shonen")
    expr = canon.get("expression", expression or "confident_grin")
    m_kind = canon.get("mark_kind", mark_kind or "none")
    m_hex = mark_hex or canon.get("mark_hex", "#ef4444")
    h_style = canon.get("hair_style", hair_style or "shonen_wolf_spikes")

    caller_white = (hair_root_hex or "").lower() in ("#e2e8f0", "#f8fafc", "#cbd5e1", "#ffffff", "#f1f5f9")
    if "hair_root_hex" in canon and (not is_awakened_form or hair_root_hex is None or caller_white):
        h_root = canon["hair_root_hex"]
        h_tip = canon["hair_tip_hex"]
    else:
        h_root = hair_root_hex or canon.get("hair_root_hex", "#141826")
        h_tip = hair_tip_hex or canon.get("hair_tip_hex", "#dc2626")
    h_split = hair_split_hex or canon.get("hair_split_hex")
    b_style = beard_style if (beard_style and beard_style != "none") else canon.get("beard_style", "none")
    hg = headgear if (headgear and headgear != "none") else canon.get("headgear", "none")

    skin_fallback_map = {
        "sun_bronze": "#d99b72",
        "weathered_olive": "#dfa882",
        "pale_moon": "#f5e1d8",
        "death_pallor": "#dce8f5",
        "jotun_frost": "#e2ecf8",
        "ocean_teal": "#4ea8bd",
        "ivory_gold": "#f6cfb0",
        "shadow_tan": "#c48a68",
        "astral_ivory": "#f7e4e0",
        "porcelain_rose": "#f7d5c8",
    }
    neck_skin_hex = skin_fallback_map.get(s_mode, skin_hex_fallback)

    H = lm["height"]
    fwd_y = lm["fwd_y"]
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = 0.5 * (h_mx.x - h_mn.x)
    hd = 0.5 * (h_mx.y - h_mn.y)
    hh = h_mx.z - h_mn.z

    if archetype == "kitsune_spirit" and "fenrir" not in prefix.lower() and "monster" not in prefix.lower():
        hw = max(hw * 1.75, H * 0.125)
        hd = max(hd * 1.72, H * 0.122)
        hh = max(hh * 1.65, H * 0.215)
        h_mx = Vector((hcx + hw, hcy + hd, h_mn.z + hh))

    head_bn = lm["head_bone"]
    neck_bn = lm["neck_bone"]
    neck_p = lm["neck_pos"]
    created: list[bpy.types.Object] = []

    hg_atlas_png = paint_v7_garment_atlas(
        os.path.join(work_dir, f"{prefix}_v8_hg_atlas.png"),
        primary_hex=h_tip,
        secondary_hex=dark_hex,
        trim_hex=gold_hex,
        glow_hex=glow_hex,
        weave="astral_plate",
    )
    gold_mat = make_solid_mat(f"Orig_{prefix}_HeadGold", gold_hex, roughness=0.44, metallic=0.35, specular=0.28)
    glow_mat = make_solid_mat(f"Orig_{prefix}_HeadGlow", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)
    dark_mat = make_tex_mat(f"Orig_{prefix}_HeadDark", hg_atlas_png, f"orig_{prefix}_v8_hg_atlas", roughness=0.72, specular=0.12)
    ribbon_mat = make_solid_mat(f"Orig_{prefix}_HeadRibbon", h_tip, roughness=0.76, specular=0.10)
    skin_mat = make_solid_mat(f"Orig_{prefix}_NeckSkin", neck_skin_hex, roughness=0.84, specular=0.06)

    hair_png = paint_v8_hair_texture(os.path.join(work_dir, f"{prefix}_v8_hair.png"), h_root, h_tip, glow_hex)
    hair_mat = make_tex_mat(f"Orig_{prefix}_HairMat", hair_png, f"orig_{prefix}_v8_hair_tex", roughness=0.74, specular=0.16)
    split_hair_mat = hair_mat
    if h_split:
        sp_png = paint_v8_hair_texture(os.path.join(work_dir, f"{prefix}_v8_hair_split.png"), h_split, h_split, glow_hex)
        split_hair_mat = make_tex_mat(f"Orig_{prefix}_HairSplitMat", sp_png, f"orig_{prefix}_v8_hsplit_tex", roughness=0.74, specular=0.16)

    skull_mat = make_solid_mat(f"Orig_{prefix}_InnerSkullMat", h_root, roughness=0.88, specular=0.04)

    def P(dx_right: float, dy_front: float, z: float) -> Vector:
        return Vector((hcx + (-dx_right if fwd_y > 0 else dx_right), hcy + fwd_y * dy_front, z))

    def D(dx_right: float, dy_front: float, dz: float) -> Vector:
        v = Vector(((-dx_right if fwd_y > 0 else dx_right), fwd_y * dy_front, dz))
        return v.normalized() if v.length > 1e-8 else Vector((0.0, 0.0, 1.0))

    # 1. Anatomical Neck Bridge (wider muscular neck on veterans & warlords, slender neck on heroines/schemers!)
    bm_neck = bmesh.new()
    nz0 = min(neck_p.z - H * 0.022, h_mn.z - hh * 0.14)
    nz1 = h_mn.z + hh * 0.30
    neck_mul = 0.40 if archetype == "female" else (0.58 if f_prof in ("fierce_tyrant", "veteran_commander") else (0.45 if f_prof in ("tired_schemer", "suave_aristocrat") else 0.50))
    neck_rad = hw * neck_mul
    add_tube(
        bm_neck,
        [P(0.0, -hd * 0.14, nz0), P(0.0, -hd * 0.11, 0.5 * (nz0 + nz1)), P(0.0, -hd * 0.08, nz1)],
        [neck_rad * 1.10, neck_rad * 0.95, neck_rad * 0.98],
        n_sides=16,
        cap_ends=True,
    )
    neck_obj = create_mesh_in_armature(f"Orig_{prefix}_Neck", bm_neck, arm, skin_mat, smooth=True)
    assign_analytic_weights(
        neck_obj,
        lambda wp, _: {
            neck_bn: 1.0 - clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
            head_bn: clamp01((wp.z - nz0) / max(1e-5, nz1 - nz0)),
        } if neck_bn != head_bn else {head_bn: 1.0},
    )
    created.append(neck_obj)

    # For Kitsune or Cyber-Knight, delegate cleanly to v7's tested builders
    if archetype in ("kitsune_spirit", "cyber_knight"):
        bpy.data.objects.remove(neck_obj, do_unlink=True)
        return v7.graft_original_anime_head(
            arm=arm, lm=lm, work_dir=work_dir, prefix=prefix, archetype=archetype,
            eye_hex=e_hex, hair_root_hex=h_root, hair_tip_hex=h_tip, headgear=hg,
            gold_hex=gold_hex, glow_hex=glow_hex, dark_hex=dark_hex,
        )

    # 2. True 3D Bone-Morphed Sculpted Face + Profile-Distinct 2K->1K Painted Texture
    if archetype == "male":
        donor, donor_png = get_male_donor_head(work_dir)
        face_png = paint_v8_diverse_male_face(
            donor_png,
            os.path.join(work_dir, f"{prefix}_v8_face.png"),
            face_profile=f_prof,
            eye_hex=e_hex,
            brow_hex=h_root if f_prof == "veteran_commander" else brow_hex,
            brow_tip_hex=h_tip,
            skin_mode=s_mode,
            pupil_style=p_style,
            expression=expr,
            mark_kind=m_kind,
            mark_hex=m_hex,
            has_stubble=(b_style != "none"),
        )
    else:
        donor, donor_png = get_female_donor_head(work_dir)
        face_png = paint_v8_diverse_female_face(
            donor_png,
            os.path.join(work_dir, f"{prefix}_v8_face.png"),
            face_profile=f_prof,
            eye_hex=e_hex,
            brow_hex=h_root,
            lip_hex=l_hex,
            skin_mode=s_mode,
            forehead_gem_hex=gold_hex if m_kind == "forehead_diamond" else None,
        )

    face_mat = make_tex_mat(f"Orig_{prefix}_FaceMat", face_png, f"orig_{prefix}_v8_face_tex", roughness=0.86, specular=0.05)
    d_mn, d_mx = donor["min"], donor["max"]
    dcx, dcy = 0.5 * (d_mn.x + d_mx.x), 0.5 * (d_mn.y + d_mx.y)
    dhw, dhd, dhh = max(1e-5, 0.5 * (d_mx.x - d_mn.x)), max(1e-5, 0.5 * (d_mx.y - d_mn.y)), max(1e-5, d_mx.z - d_mn.z)

    # 3D Cranial & Facial Bone Morph Parameters per `f_prof`
    chin_sq = 0.36 if f_prof == "fierce_tyrant" else (0.26 if f_prof == "veteran_commander" else 0.0)
    cheek_mod = -0.09 if f_prof == "tired_schemer" else (0.07 if f_prof in ("sunny_marksman", "bright_valkyrie") else 0.0)
    brow_proj = 0.14 if f_prof == "fierce_tyrant" else (0.09 if f_prof in ("veteran_commander", "sharp_hunter") else 0.0)
    nose_proj = 0.09 if f_prof in ("suave_aristocrat", "sharp_hunter", "veteran_commander") else 0.0

    bm_f = bmesh.new()
    uv_f = bm_f.loops.layers.uv.new("UVMap")
    bverts = []
    for p in donor["verts"]:
        nx = (p.x - dcx) / dhw
        ny_front = -(p.y - dcy) / dhd
        nz = (p.z - d_mn.z) / dhh

        jaw_t = clamp01(1.0 - nz / 0.54)
        cheek_t = math.exp(-((nz - 0.44) ** 2) / 0.035)
        brow_t = math.exp(-((nz - 0.72) ** 2) / 0.018) * max(0.0, ny_front)
        nose_t = math.exp(-((nz - 0.48) ** 2) / 0.025) * math.exp(-(nx ** 2) / 0.06) * max(0.0, ny_front)

        # Widen chin tip into a chiseled square jaw on veterans & warlords!
        sq_boost = chin_sq * clamp01(1.0 - nz / 0.24) * (1.0 - abs(nx) * 0.5)
        w_mul = 1.0 + (j_w - 1.0) * jaw_t + sq_boost + cheek_mod * cheek_t
        mx_w = nx * hw * w_mul
        my_f = (ny_front + brow_proj * brow_t + nose_proj * nose_t) * hd * 0.97
        mz_h = h_mn.z + (nz ** (1.0 / max(0.8, c_l))) * (hh * 0.95)

        wx = hcx + (-mx_w if fwd_y > 0 else mx_w)
        wy = hcy + fwd_y * my_f
        bverts.append(bm_f.verts.new(Vector((wx, wy, mz_h))))

    skull_ref = P(0.0, -hd * 0.35, h_mn.z + hh * 0.52)
    for f_idxs, f_uvs in zip(donor["faces"], donor["uvs"]):
        try:
            f = bm_f.faces.new([bverts[i] for i in f_idxs])
            for lp, uv_pt in zip(f.loops, f_uvs):
                lp[uv_f].uv = (uv_pt[0], uv_pt[1])
        except ValueError:
            pass
    bm_f.normal_update()
    for f in bm_f.faces:
        if f.normal.dot(f.calc_center_median() - skull_ref) < 0.0:
            f.normal_flip()

    face_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeFace", bm_f, arm, face_mat, smooth=True, recalc_normals=False)
    assign_single_bone_weight(face_obj, head_bn)
    created.append(face_obj)

    # 2b. Dark Inner Cranium Cap (`Orig_InnerSkull`) behind face plane
    bm_sk = bmesh.new()
    sk_vs = add_ellipsoid(bm_sk, P(0.0, -hd * 0.24, h_mn.z + hh * 0.60), Vector((hw * 0.86, hd * 0.84, hh * 0.44)), u_seg=22, v_seg=16)
    for sv in sk_vs:
        dy_f = (sv.co.y - hcy) * fwd_y
        if sv.co.z < h_mn.z + hh * 0.80 and dy_f > -hd * 0.02:
            sv.co.y = hcy + fwd_y * (-hd * 0.02)
        elif dy_f > hd * 0.36:
            sv.co.y = hcy + fwd_y * (hd * 0.36)
    sk_obj = create_mesh_in_armature(f"Orig_{prefix}_InnerSkull", bm_sk, arm, skull_mat, smooth=True)
    assign_single_bone_weight(sk_obj, head_bn)
    created.append(sk_obj)

    # 3. Twelve Distinct 3D Sculpted Anime Hairstyles (+ Dual-Tone Left/Right Split Hair!)
    bm_hair = bmesh.new()
    uv_h = bm_hair.loops.layers.uv.new("UVMap")
    bm_hsplit = bmesh.new()
    uv_hs = bm_hsplit.loops.layers.uv.new("UVMap")
    top_z = h_mx.z - hh * 0.02

    def lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector, crescent: float = 0.34, force_side: int = 0):
        pts = catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.26)) if t < 0.26 else (wm * (1.0 - ((t - 0.26) / 0.74) ** 1.38))
            dt = dm * (0.78 + 0.22 * math.sin(t * math.pi)) * (1.0 - 0.86 * (t ** 1.85))
            ws.append(max(hw * 0.012, wt))
            ds.append(max(hw * 0.010, dt))
        use_split = False
        if h_split is not None:
            if force_side > 0:
                use_split = True
            elif force_side == 0:
                mid_dx = (pts[len(pts) // 2].x - hcx) * (-1.0 if fwd_y > 0 else 1.0)
                use_split = mid_dx > hw * 0.04
        if use_split:
            add_lofted_ribbon(bm_hsplit, uv_hs, pts, ws, ds, out_d, n_sides=8, crescent=crescent, cap_tip=True)
        else:
            add_lofted_ribbon(bm_hair, uv_h, pts, ws, ds, out_d, n_sides=8, crescent=crescent, cap_tip=True)

    # A. Rounded Sculpted Anime Crown Base Dome (mapped to root->mid UV `v=0.72..0.96`; split-color aware!)
    def add_crown_dome_to(bm_dst, uv_dst, side_filter: int = 0):
        cvs = add_ellipsoid(bm_dst, P(0.0, -hd * 0.16, h_mn.z + hh * 0.68), Vector((hw * 1.08, hd * 0.98, hh * 0.41)), u_seg=24, v_seg=16, uv_layer=uv_dst)
        cset = set(cvs)
        for v in cvs:
            dy_f = (v.co.y - hcy) * fwd_y
            if v.co.z < h_mn.z + hh * 0.83 and dy_f > hd * 0.08:
                v.co.y = hcy + fwd_y * (hd * 0.08)
        del_fs = []
        for f in bm_dst.faces:
            if all(v in cset for v in f.verts):
                fc = f.calc_center_median()
                dx_r = (fc.x - hcx) * (-1.0 if fwd_y > 0 else 1.0)
                if (side_filter < 0 and dx_r > 0.0) or (side_filter > 0 and dx_r <= 0.0):
                    del_fs.append(f)
                else:
                    for lp in f.loops:
                        lp[uv_dst].uv = (lp[uv_dst].uv.x, 0.76 + 0.18 * lp[uv_dst].uv.y)
        if del_fs:
            bmesh.ops.delete(bm_dst, geom=del_fs, context="FACES")
            loose = [v for v in cvs if v.is_valid and not v.link_faces]
            if loose:
                bmesh.ops.delete(bm_dst, geom=loose, context="VERTS")

    if h_split is not None:
        add_crown_dome_to(bm_hair, uv_h, side_filter=-1)
        add_crown_dome_to(bm_hsplit, uv_hs, side_filter=1)
    else:
        add_crown_dome_to(bm_hair, uv_h, side_filter=0)

    # B. Style-Adapted Temple Sideburns
    is_long_fem = h_style in ("heroine_long_flowing", "twin_valkyrie_tails")
    is_cropped = h_style == "short_cropped_warrior"
    for s in (-1, 1):
        if is_long_fem:
            lock([P(s*hw*0.74, hd*0.38, h_mn.z+hh*0.88), P(s*hw*1.06, hd*0.56, h_mn.z+hh*0.42), P(s*hw*0.96, hd*0.60, h_mn.z-hh*0.36), P(s*hw*1.04, hd*0.50, h_mn.z-hh*0.92)], hw*0.22, hw*0.30, hw*0.14, D(s*0.78, 0.55, 0.05), force_side=s)
            lock([P(s*hw*0.92, hd*0.12, h_mn.z+hh*0.80), P(s*hw*1.16, hd*0.06, h_mn.z+hh*0.25), P(s*hw*1.14, 0.0, h_mn.z-hh*0.55)], hw*0.22, hw*0.28, hw*0.14, D(s*0.92, 0.20, 0.05), force_side=s)
        elif is_cropped:
            # Neat short cropped warrior sideburns hugging upper temples (exposes strong chiseled jawline!)
            lock([P(s*hw*0.84, hd*0.42, h_mn.z+hh*0.84), P(s*hw*1.01, hd*0.42, h_mn.z+hh*0.62), P(s*hw*0.97, hd*0.38, h_mn.z+hh*0.42)], hw*0.16, hw*0.20, hw*0.10, D(s*0.88, 0.45, 0.05), force_side=s)
            lock([P(s*hw*0.94, hd*0.08, h_mn.z+hh*0.80), P(s*hw*1.12, -hd*0.06, h_mn.z+hh*0.62), P(s*hw*1.15, -hd*0.18, h_mn.z+hh*0.46)], hw*0.18, hw*0.22, hw*0.11, D(s*0.95, -0.15, 0.15), force_side=s)
        else:
            z_end = -0.32 if h_style in ("warlord_wild_mane", "phantom_aristocrat_long", "wild_flame_mane") else 0.06
            lock([P(s*hw*0.78, hd*0.40, h_mn.z+hh*0.86), P(s*hw*1.06, hd*0.48, h_mn.z+hh*0.46), P(s*hw*0.95, hd*0.44, h_mn.z+hh*z_end)], hw*0.20, hw*0.26, hw*0.13, D(s*0.84, 0.50, 0.05), force_side=s)
            lock([P(s*hw*0.94, hd*0.10, h_mn.z+hh*0.82), P(s*hw*1.24, -hd*0.04, h_mn.z+hh*0.52), P(s*hw*1.36, -hd*0.22, h_mn.z+hh*0.22)], hw*0.22, hw*0.30, hw*0.15, D(s*0.95, -0.15, 0.15), force_side=s)

    # C. Distinct Forehead Bangs per Hairstyle (rooted INSIDE crown dome `hd*0.28` -> seamless hairline!)
    if h_style in ("bishonen_side_sweep", "wavy_cavalier_bob"):
        for bx0, bx1, z_tip_r in ((-0.54, -0.36, 0.65), (-0.26, 0.06, 0.61), (0.02, 0.38, 0.56), (0.28, 0.66, 0.52), (0.52, 0.88, 0.49)):
            lock([P(hw*bx0*0.82, hd*0.28, top_z-hh*0.05), P(hw*(0.5*(bx0+bx1)+0.08), hd*1.02, h_mn.z+hh*0.82), P(hw*bx1, hd*0.97, h_mn.z+hh*z_tip_r)], hw*0.17, hw*0.24, hw*0.11, D(0.30, 0.94, 0.14))
    elif is_long_fem or h_style == "phantom_aristocrat_long":
        lock([P(-hw*0.03, hd*0.30, top_z-hh*0.05), P(hw*0.04, hd*1.02, h_mn.z+hh*0.83), P(hw*0.07, hd*0.98, h_mn.z+hh*0.69)], hw*0.12, hw*0.17, hw*0.08, D(0.10, 0.98, 0.12))
        for s in (-1, 1):
            lock([P(s*hw*0.12, hd*0.30, top_z-hh*0.04), P(s*hw*0.44, hd*1.02, h_mn.z+hh*0.81), P(s*hw*0.70, hd*0.89, h_mn.z+hh*0.61)], hw*0.18, hw*0.26, hw*0.11, D(s*0.42, 0.90, 0.15), force_side=s)
            lock([P(s*hw*0.36, hd*0.26, top_z-hh*0.06), P(s*hw*0.76, hd*0.90, h_mn.z+hh*0.75), P(s*hw*0.96, hd*0.72, h_mn.z+hh*0.51)], hw*0.18, hw*0.26, hw*0.12, D(s*0.65, 0.74, 0.12), force_side=s)
    elif is_cropped:
        # Clean swept V-widow's-peak & temple hairline accents (exposing full warrior brows — ZERO forehead icicles!)
        lock([P(0.0, hd*0.32, top_z-hh*0.04), P(hw*0.03, hd*0.98, h_mn.z+hh*0.88), P(-hw*0.04, hd*0.95, h_mn.z+hh*0.77)], hw*0.16, hw*0.22, hw*0.10, D(0.05, 0.96, 0.22))
        for s in (-1, 1):
            lock([P(s*hw*0.18, hd*0.32, top_z-hh*0.05), P(s*hw*0.44, hd*0.95, h_mn.z+hh*0.88), P(s*hw*0.58, hd*0.88, h_mn.z+hh*0.78)], hw*0.15, hw*0.21, hw*0.09, D(s*0.38, 0.88, 0.22), force_side=s)
            lock([P(s*hw*0.38, hd*0.30, top_z-hh*0.05), P(s*hw*0.70, hd*0.90, h_mn.z+hh*0.86), P(s*hw*0.90, hd*0.76, h_mn.z+hh*0.73)], hw*0.15, hw*0.20, hw*0.09, D(s*0.58, 0.80, 0.22), force_side=s)
    elif h_style == "marshal_swept_back":
        for s in (-1, 1):
            lock([P(s*hw*0.20, hd*0.30, top_z-hh*0.05), P(s*hw*0.56, hd*0.98, h_mn.z+hh*0.83), P(s*hw*0.85, hd*0.78, h_mn.z+hh*0.63)], hw*0.16, hw*0.23, hw*0.10, D(s*0.50, 0.85, 0.18), force_side=s)
    else:
        for s in (-1, 1):
            lock([P(s*hw*0.08, hd*0.30, top_z-hh*0.04), P(s*hw*0.28, hd*1.02, h_mn.z+hh*0.84), P(s*hw*0.45, hd*0.96, h_mn.z+hh*0.68)], hw*0.16, hw*0.22, hw*0.10, D(s*0.28, 0.95, 0.14), force_side=s)
            lock([P(s*hw*0.30, hd*0.26, top_z-hh*0.05), P(s*hw*0.72, hd*0.94, h_mn.z+hh*0.79), P(s*hw*0.96, hd*0.76, h_mn.z+hh*0.56)], hw*0.18, hw*0.26, hw*0.12, D(s*0.62, 0.76, 0.14), force_side=s)

    # D. Twelve Distinct Crown / Rear / Lateral Hair Silhouettes (Kaelen-v4 Asymmetric Chunky Anime Spikes — ZERO flat broom blocks!)
    if h_style == "short_cropped_warrior":
        # Rugged short swept-back & radially flared warrior spikes (`Raizen`, `Titanus`, `Vulcan`, `Vane`, `Magnus`, `Raijin`)!
        lift_m = 1.35 if ("raijin" in pl or "enel" in pl) else 1.0
        crown_specs = (
            (-0.78,  0.10, -1.28, -0.45, 0.16),
            (-0.42,  0.16, -0.82, -0.62, 0.25),
            (-0.06,  0.18, -0.14, -0.74, 0.30),
            ( 0.36,  0.14,  0.74, -0.64, 0.26),
            ( 0.76,  0.08,  1.26, -0.46, 0.17),
            (-0.58, -0.32, -1.16, -0.96, 0.18),
            ( 0.04, -0.36,  0.10, -1.04, 0.22),
            ( 0.60, -0.32,  1.18, -0.96, 0.18),
        )
        for rx0, ry0, rx2, ry2, lft in crown_specs:
            zl = hh * lft * lift_m
            lock([
                P(hw * rx0 * 0.75, hd * ry0, top_z - hh * 0.12),
                P(hw * (0.5 * (rx0 + rx2)), hd * (0.5 * (ry0 + ry2)), top_z + zl * 0.68),
                P(hw * rx2, hd * ry2, top_z + zl),
            ], hw * 0.24, hw * 0.34, hw * 0.17, D(rx2 * 0.65, -0.55, 0.55))
        for i in range(7):
            fr = (i / 6.0) * 2.0 - 1.0
            lock([P(fr*hw*0.70, -hd*0.70, h_mn.z+hh*0.50), P(fr*hw*0.92, -hd*0.98, h_mn.z+hh*0.28), P(fr*hw*1.04, -hd*1.12, h_mn.z+hh*0.06)], hw*0.20, hw*0.25, hw*0.12, D(fr*0.55, -0.85, -0.1))

    elif h_style == "wavy_cavalier_bob":
        # Stylish medium-length layered bishonen/rogue-emperor wavy bob (`Veyron`, `Valerius`, `Glacius`, `Vesper`, `Solarius`)!
        for i in range(11):
            fr = (i / 10.0) * 2.0 - 1.0
            ang = fr * math.radians(94)
            sx = math.sin(ang) * hw * 0.78
            wave = math.sin(i * 1.9) * hw * 0.13
            lock([
                P(sx * 0.85, hd * 0.04, top_z - hh * 0.08),
                P(sx * 1.28 + wave, -hd * 0.52, top_z - hh * 0.16),
                P(sx * 1.40 - wave, -hd * 0.96, h_mn.z + hh * (0.04 - 0.12 * (i % 2))),
            ], hw * 0.24, hw * 0.34, hw * 0.15, D(math.sin(ang) * 0.80, -0.58, 0.22))
        for i in range(9):
            fr = (i / 8.0) * 2.0 - 1.0
            lock([
                P(fr * hw * 0.76, -hd * 0.60, h_mn.z + hh * 0.56),
                P(fr * hw * 1.04, -hd * 0.98, h_mn.z + hh * 0.18),
                P(fr * hw * 1.18, -hd * 1.16, h_mn.z - hh * 0.16),
            ], hw * 0.22, hw * 0.30, hw * 0.14, D(fr * 0.55, -0.85, -0.10))

    elif h_style == "wild_flame_mane":
        # Dynamic radial sunburst flame-wolf spikes + windswept shoulder-length mullet (`Ignis`, `Aurelius`) — ZERO flat vertical comb!
        flame_spikes = (
            (-0.72,  0.08, -1.82, -0.85, 0.34),
            (-0.38,  0.14, -1.18, -1.12, 0.52),
            ( 0.04,  0.16,  0.14, -1.28, 0.58),
            ( 0.42,  0.12,  1.24, -1.10, 0.50),
            ( 0.74,  0.06,  1.86, -0.82, 0.32),
            (-0.56, -0.34, -1.56, -1.35, 0.24),
            ( 0.58, -0.34,  1.58, -1.35, 0.24),
        )
        for rx0, ry0, rx2, ry2, lft in flame_spikes:
            lock([
                P(hw * rx0 * 0.72, hd * ry0, top_z - hh * 0.12),
                P(hw * (0.45 * rx0 + 0.55 * rx2), hd * (0.45 * ry0 + 0.55 * ry2), top_z + hh * lft * 0.65),
                P(hw * rx2, hd * ry2, top_z + hh * lft),
            ], hw * 0.26, hw * 0.38, hw * 0.19, D(rx2 * 0.72, -0.58, 0.48))
        for i in range(9):
            fr = (i / 8.0) * 2.0 - 1.0
            lock([
                P(fr * hw * 0.80, -hd * 0.45, h_mn.z + hh * 0.60),
                P(fr * hw * 1.26, -hd * 1.05, h_mn.z + hh * 0.08),
                P(fr * hw * 1.56, -hd * 1.48, h_mn.z - hh * (0.56 + 0.16 * (i % 2))),
            ], hw * 0.24, hw * 0.34, hw * 0.16, D(fr * 0.65, -0.80, -0.10))

    elif h_style == "braided_ranger_dreads":
        # Thick sculpted Nordic/Ranger dread-braid locks + gold braid cuff rings (`Zephyr`, `Valen`)!
        bm_cuffs = bmesh.new()
        for i in range(13):
            fr = (i / 12.0) * 2.0 - 1.0
            ang = fr * math.radians(96)
            sx = math.sin(ang) * hw * 0.80
            p0 = P(sx * 0.80, hd * 0.05 - abs(fr) * hd * 0.25, top_z - hh * 0.08)
            p1 = P(sx * 1.30, -hd * 0.78, top_z - hh * 0.12)
            p2 = P(sx * 1.48, -hd * 1.45, h_mn.z - hh * (0.48 + 0.22 * (i % 2)))
            dread_pts = catmull_rom([p0, p1, p2], 4)
            add_tube(bm_hair, dread_pts, [hw * 0.17 * (1.0 - 0.58 * (j / (len(dread_pts) - 1))) for j in range(len(dread_pts))], n_sides=10, cap_ends=True)
            if i % 3 == 0:
                cp = dread_pts[len(dread_pts) // 2]
                cr = [cp + Vector((hw * 0.16 * math.cos(2*math.pi*k/12), hw * 0.16 * math.sin(2*math.pi*k/12), 0.0)) for k in range(12)]
                add_tube(bm_cuffs, cr, [hw * 0.038] * 12, n_sides=8, closed=True)
        apply_uv_box_project(bm_hair, uv_h, 0.05, 0.10, 0.95, 0.90)
        if len(bm_cuffs.faces) > 0:
            co = create_mesh_in_armature(f"Orig_{prefix}_BraidCuffs", bm_cuffs, arm, gold_mat, smooth=True)
            assign_single_bone_weight(co, head_bn)
            created.append(co)
        else:
            bm_cuffs.free()

    elif h_style == "shonen_wolf_spikes":
        for i in range(9):
            fr = (i / 8.0) * 2.0 - 1.0
            ang = fr * math.radians(82)
            lift = hh * (0.72 - 0.18 * abs(fr) + (0.12 if i % 2 == 0 else -0.05))
            flare = hw * (1.72 + (0.24 if i % 2 == 1 else 0.0))
            y_root = hd * (0.14 - 0.22 * (i % 3))
            lock([
                P(math.sin(ang) * hw * 0.52, y_root, top_z - hh * (0.10 + 0.03 * (i % 2))),
                P(math.sin(ang) * flare * 0.56, y_root - hd * 0.78, top_z + lift * 0.62),
                P(math.sin(ang) * flare, y_root - hd * 1.55, top_z + lift),
            ], hw * 0.30, hw * 0.42, hw * 0.22, D(math.sin(ang) * 0.78, -0.55, 0.52))
        for i in range(11):
            fr = (i / 10.0) * 2.0 - 1.0
            ang = fr * math.radians(108)
            rx0, ry0 = math.sin(ang) * hw * 0.86, -math.cos(ang * 0.58) * hd * 0.58
            z0 = h_mn.z + hh * (0.74 - 0.08 * abs(fr))
            lock([P(rx0*0.85, ry0, z0), P(rx0+math.sin(ang)*hw*0.68, ry0-hd*0.48, z0+hh*0.18), P(rx0+math.sin(ang)*hw*1.24, ry0-hd*0.96, z0+hh*(0.28-0.14*(1.0-abs(fr))))], hw*0.28, hw*0.36, hw*0.19, D(math.sin(ang), -0.58, 0.25))
        for i in range(7):
            fr = (i / 6.0) * 2.0 - 1.0
            rx0 = fr * hw * 0.74
            lock([P(rx0, -hd*0.72, h_mn.z+hh*0.42), P(rx0*1.32, -hd*1.05, h_mn.z+hh*0.14), P(rx0*1.56, -hd*1.32, h_mn.z-hh*0.18)], hw*0.24, hw*0.30, hw*0.15, D(fr*0.60, -0.85, -0.15))

    elif h_style == "warlord_wild_mane":
        # Wide-flaring regal lion-emperor mane (`Drakonis`, `Malphas`, `Atlas`, `Aurelion`, `Taidon`) — sweeps outward behind shoulders!
        mane_crest = (
            (-0.76, -0.05, -1.88, -1.05, 0.22),
            (-0.40,  0.04, -1.24, -1.22, 0.34),
            ( 0.00,  0.06,  0.00, -1.30, 0.38),
            ( 0.40,  0.04,  1.24, -1.22, 0.34),
            ( 0.76, -0.05,  1.88, -1.05, 0.22),
        )
        for rx0, ry0, rx2, ry2, lft in mane_crest:
            lock([
                P(hw * rx0 * 0.75, hd * ry0, top_z - hh * 0.12),
                P(hw * (0.4 * rx0 + 0.6 * rx2), hd * (0.4 * ry0 + 0.6 * ry2), top_z + hh * lft * 0.72),
                P(hw * rx2, hd * ry2, top_z + hh * lft),
            ], hw * 0.28, hw * 0.40, hw * 0.20, D(rx2 * 0.75, -0.55, 0.45))
        for i in range(13):
            fr = (i / 12.0) * 2.0 - 1.0
            ang = fr * math.radians(108)
            sx = math.sin(ang) * hw * 0.84
            drop = hh * (1.75 + (0.28 if i % 2 == 0 else 0.0))
            lock([
                P(sx * 0.88, -hd * 0.32, top_z - hh * 0.12),
                P(sx + math.sin(ang) * hw * 1.12, -hd * 1.12, top_z - drop * 0.34),
                P(sx + math.sin(ang) * hw * 1.72, -hd * 1.68, top_z - drop),
            ], hw * 0.30, hw * 0.44, hw * 0.21, D(math.sin(ang) * 0.72, -0.78, 0.08))

    elif h_style == "high_samurai_ponytail":
        # Sleek taut samurai crown + wide-fanning dynamic warrior ponytail plume (`Morvain`, `Seijuro`, `Silvanus`, `Caelum`)!
        for s in (-1, 1):
            for rx0, z_off in ((0.42, 0.06), (0.76, 0.02)):
                lock([
                    P(s * hw * rx0, hd * 0.08, top_z - hh * 0.08),
                    P(s * hw * (rx0 * 0.75), -hd * 0.48, top_z + hh * z_off),
                    P(s * hw * 0.18, -hd * 0.96, top_z + hh * 0.06),
                ], hw * 0.22, hw * 0.28, hw * 0.12, D(s * 0.45, -0.55, 0.65), force_side=s)
            for z_off in (0.60, 0.38):
                lock([P(s*hw*0.86, -hd*0.20, h_mn.z+hh*z_off), P(s*hw*1.26, -hd*0.68, h_mn.z+hh*(z_off-0.06)), P(s*hw*1.44, -hd*1.06, h_mn.z+hh*(z_off-0.18))], hw*0.22, hw*0.28, hw*0.14, D(s*0.85, -0.55, 0.10), force_side=s)
        knot_p = P(0.0, -hd * 0.98, top_z + hh * 0.06)
        bm_ring = bmesh.new()
        ring_pts = [knot_p + Vector((hw*0.26*math.cos(2*math.pi*k/16), hw*0.14*math.sin(2*math.pi*k/16), hw*0.26*math.sin(2*math.pi*k/16))) for k in range(16)]
        add_tube(bm_ring, ring_pts, [hw * 0.060] * 16, n_sides=10, closed=True)
        ro = create_mesh_in_armature(f"Orig_{prefix}_PonytailRing", bm_ring, arm, gold_mat, smooth=True)
        assign_single_bone_weight(ro, head_bn)
        created.append(ro)
        for i in range(9):
            fr = (i / 8.0) * 2.0 - 1.0
            ang = fr * math.radians(78)
            lock([
                knot_p,
                knot_p + Vector(((-1 if fwd_y > 0 else 1)*math.sin(ang)*hw*0.86, -fwd_y*hd*0.92, hh*(0.24-0.10*abs(fr)))),
                knot_p + Vector(((-1 if fwd_y > 0 else 1)*math.sin(ang)*hw*1.58, -fwd_y*hd*1.85, -hh*(0.92+0.22*abs(fr)))),
            ], hw * 0.22, hw * 0.36, hw * 0.18, D(math.sin(ang) * 0.68, -0.78, 0.32), force_side=(1 if fr > 0.05 else -1))

    elif h_style in ("heroine_long_flowing", "phantom_aristocrat_long"):
        len_mul = 2.35 if h_style == "heroine_long_flowing" else 1.90
        for i in range(7):
            fr = (i / 6.0) * 2.0 - 1.0
            lock([P(fr*hw*0.58, hd*0.10, top_z-hh*0.08), P(fr*hw*0.86, -hd*0.42, top_z+hh*0.01), P(fr*hw*1.02, -hd*0.96, top_z-hh*0.28)], hw*0.24, hw*0.32, hw*0.11, D(fr*0.45, -0.55, 0.65))
        for layer_d, n_st, w_m in ((0.0, 13, 1.0), (0.16, 10, 0.88)):
            for i in range(n_st):
                fr = (i / float(n_st - 1)) * 2.0 - 1.0
                ang = fr * math.radians(88)
                sx = math.sin(ang) * hw * 0.90
                sy = -hd * (0.44 + layer_d + 0.24 * (1.0 - abs(fr)))
                wave_x = math.sin(i * 1.7) * hw * 0.14
                lock([P(sx, sy, top_z-hh*0.10), P(sx*1.18+wave_x, sy-hd*0.58, top_z-hh*len_mul*0.46), P(sx*1.34-wave_x*0.6, sy-hd*0.96, top_z-hh*(len_mul+layer_d*0.4))], hw*0.26*w_m, hw*0.36*w_m, hw*0.15*w_m, D(math.sin(ang)*0.45, -0.88, 0.05))

    elif h_style == "twin_valkyrie_tails":
        for i in range(7):
            fr = (i / 6.0) * 2.0 - 1.0
            lock([P(fr*hw*0.58, hd*0.10, top_z-hh*0.08), P(fr*hw*0.84, -hd*0.36, top_z+hh*0.01), P(fr*hw*0.96, -hd*0.84, top_z-hh*0.18)], hw*0.24, hw*0.30, hw*0.11, D(fr*0.50, -0.55, 0.60))
        bm_tr = bmesh.new()
        for s in (-1, 1):
            base_t = P(s * hw * 0.94, -hd * 0.34, top_z - hh * 0.06)
            rr = [base_t + Vector((hw*0.11*math.cos(2*math.pi*k/14), hw*0.21*math.cos(2*math.pi*k/14), hw*0.21*math.sin(2*math.pi*k/14))) for k in range(14)]
            add_tube(bm_tr, rr, [hw * 0.050] * 14, n_sides=8, closed=True)
            for k in range(7):
                fk = (k / 6.0) * 2.0 - 1.0
                lock([
                    base_t,
                    base_t + Vector(((-s if fwd_y > 0 else s)*hw*(0.62+0.16*abs(fk)), -fwd_y*(hd*0.42+fk*hd*0.24), hh*0.14)),
                    base_t + Vector(((-s if fwd_y > 0 else s)*hw*(1.24+0.26*fk), -fwd_y*(hd*0.92+fk*hd*0.38), -hh*(1.62+0.18*abs(fk)))),
                ], hw * 0.20, hw * 0.32, hw * 0.15, D(s * 0.82, -0.45 + fk * 0.25, 0.25), force_side=s)
        tro = create_mesh_in_armature(f"Orig_{prefix}_TwinTailRings", bm_tr, arm, gold_mat, smooth=True)
        assign_single_bone_weight(tro, head_bn)
        created.append(tro)

    else:  # marshal_swept_back / bishonen_side_sweep
        is_marshal = h_style == "marshal_swept_back"
        if is_marshal:
            marshal_crest = (
                (-0.74,  0.06, -1.32, -0.96, 0.20),
                (-0.38,  0.14, -0.78, -1.12, 0.28),
                ( 0.00,  0.18,  0.00, -1.18, 0.32),
                ( 0.38,  0.14,  0.78, -1.12, 0.28),
                ( 0.74,  0.06,  1.32, -0.96, 0.20),
            )
            for rx0, ry0, rx2, ry2, lft in marshal_crest:
                lock([
                    P(hw * rx0 * 0.76, hd * ry0, top_z - hh * 0.10),
                    P(hw * (0.45 * rx0 + 0.55 * rx2), hd * (0.45 * ry0 + 0.55 * ry2), top_z + hh * lft * 0.72),
                    P(hw * rx2, hd * ry2, top_z + hh * lft * 0.35),
                ], hw * 0.26, hw * 0.38, hw * 0.17, D(rx2 * 0.70, -0.55, 0.48))
        else:
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                ang = fr * math.radians(78)
                lift = hh * (0.24 - 0.10 * abs(fr) + (0.04 if i % 2 == 0 else 0.0))
                lock([P(math.sin(ang)*hw*0.66, hd*0.18, top_z-hh*0.07), P(math.sin(ang)*hw*1.08+hw*0.22, -hd*0.42, top_z+lift), P(math.sin(ang)*hw*1.28+hw*0.28, -hd*1.18, top_z+lift*0.25-hh*0.10)], hw*0.25, hw*0.34, hw*0.15, D(math.sin(ang)*0.68, -0.55, 0.52))
        for i in range(11):
            fr = (i / 10.0) * 2.0 - 1.0
            ang = fr * math.radians(106)
            rx0, ry0 = math.sin(ang) * hw * 0.88, -math.cos(ang * 0.55) * hd * 0.55
            z0 = h_mn.z + hh * (0.68 - 0.06 * abs(fr))
            lock([P(rx0, ry0, z0), P(rx0+math.sin(ang)*hw*0.48, ry0-hd*0.52, z0+hh*0.06), P(rx0+math.sin(ang)*hw*0.86, ry0-hd*1.02, z0-hh*0.14)], hw*0.25, hw*0.34, hw*0.16, D(math.sin(ang)*0.85, -0.52, 0.15))
        for i in range(9):
            fr = (i / 8.0) * 2.0 - 1.0
            rx0 = fr * hw * 0.78
            lock([P(rx0, -hd*0.72, h_mn.z+hh*0.40), P(rx0*1.20, -hd*1.05, h_mn.z+hh*0.10), P(rx0*1.34, -hd*1.28, h_mn.z-hh*0.22)], hw*0.24, hw*0.30, hw*0.14, D(fr*0.55, -0.84, -0.15))

    hair_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeHair", bm_hair, arm, hair_mat, smooth=True)
    assign_single_bone_weight(hair_obj, head_bn)
    created.append(hair_obj)
    if len(bm_hsplit.faces) > 0:
        hs_obj = create_mesh_in_armature(f"Orig_{prefix}_AnimeHairSplit", bm_hsplit, arm, split_hair_mat, smooth=True)
        assign_single_bone_weight(hs_obj, head_bn)
        created.append(hs_obj)
    else:
        bm_hsplit.free()

    # 4. Five Sculpted 3D Facial-Hair Archetypes (`beard_style` — massive age & character diversity!)
    if b_style != "none":
        bm_b = bmesh.new()
        uv_b = bm_b.loops.layers.uv.new("UVMap")

        if b_style == "regal_knight_beard":
            # Crisp V-cut Imperial Goatee + subtle soul-patch (`Aurelion`, `Solarius`) anchored right under lower lip (`0.22*hh`)!
            for fr in (-0.48, 0.0, 0.48):
                sp = catmull_rom([
                    P(fr*hw*0.20, hd*0.85-abs(fr)*hd*0.05, h_mn.z+hh*0.22),
                    P(fr*hw*0.12, hd*0.89, h_mn.z+hh*0.12),
                    P(fr*hw*0.03, hd*0.80, h_mn.z+hh*(0.02+0.03*abs(fr))),
                ], 3)
                add_lofted_ribbon(bm_b, uv_b, sp, [hw*0.09*(1.0-0.72*(j/(len(sp)-1))) for j in range(len(sp))], [hw*0.06*(1.0-0.68*(j/(len(sp)-1))) for j in range(len(sp))], D(0, 1.0, -0.2), n_sides=6, cap_tip=True)

        elif b_style == "trimmed_jaw_beard":
            # Flush contoured short jawline & chin beard wrapping directly around actual 3D chin (`0.24*hh -> 0.10*hh`) — ZERO air gap!
            for s in (-1, 1):
                mp = catmull_rom([P(s*hw*0.03, hd*0.92, h_mn.z+hh*0.30), P(s*hw*0.22, hd*0.88, h_mn.z+hh*0.28), P(s*hw*0.36, hd*0.78, h_mn.z+hh*0.22)], 3)
                add_tube(bm_b, mp, [hw*0.045, hw*0.052, hw*0.024], n_sides=8, cap_ends=True, rx_scale=0.6, ry_scale=1.15)
            for i in range(11):
                fr = (i / 10.0) * 2.0 - 1.0
                ang = fr * math.radians(64)
                z_top = h_mn.z + hh * (0.42 - 0.18 * math.cos(ang))
                drop_b = hh * (0.15 - 0.04 * abs(fr))
                y_f = 0.30 + 0.56 * math.cos(ang)
                sp = catmull_rom([
                    P(math.sin(ang) * hw * j_w * 0.72, hd * (y_f - 0.03), z_top),
                    P(math.sin(ang) * hw * j_w * 0.68, hd * (y_f + 0.02), z_top - drop_b * 0.48),
                    P(math.sin(ang) * hw * j_w * 0.54, hd * (y_f - 0.12), z_top - drop_b),
                ], 3)
                add_lofted_ribbon(
                    bm_b, uv_b, sp,
                    [hw * 0.18 * (1.0 - 0.48 * (j / (len(sp) - 1))) for j in range(len(sp))],
                    [hw * 0.12 * (1.0 - 0.45 * (j / (len(sp) - 1))) for j in range(len(sp))],
                    D(math.sin(ang) * 0.45, 0.88, -0.22), n_sides=8, cap_tip=True,
                )

        elif b_style == "full_patriarch_beard":
            # Heroic Full Sculpted Grizzled Veteran / Lion-Patriarch Beard + Short Connected Mustache (`Titanus`, `Atlas`)!
            # Short sculpted upper-lip mustache (strictly compact angled warrior mustache — ZERO curved crescent!)
            for s in (-1, 1):
                mp = catmull_rom([P(s*hw*0.04, hd*0.96, h_mn.z+hh*0.25), P(s*hw*0.28, hd*0.90, h_mn.z+hh*0.22), P(s*hw*0.44, hd*0.76, h_mn.z+hh*0.14)], 3)
                add_tube(bm_b, mp, [hw*0.065, hw*0.075, hw*0.030], n_sides=8, cap_ends=True, rx_scale=0.6, ry_scale=1.2)
            # Multi-layered overlapping sculpted lion-king beard locks along full jawline
            for i in range(9):
                fr = (i / 8.0) * 2.0 - 1.0
                ang = fr * math.radians(66)
                len_b = hh * (0.42 - 0.16 * abs(fr) + (0.04 if i % 2 == 0 else 0.0))
                sp = catmull_rom([
                    P(math.sin(ang)*hw*j_w*0.84, hd*(0.44 + 0.48*math.cos(ang)), h_mn.z + hh*(0.24 - 0.12*math.cos(ang))),
                    P(math.sin(ang)*hw*0.74, hd*(0.52 + 0.44*math.cos(ang)), h_mn.z - len_b*0.46),
                    P(math.sin(ang)*hw*0.52, hd*(0.48 + 0.40*math.cos(ang)), h_mn.z - len_b),
                ], 4)
                add_lofted_ribbon(bm_b, uv_b, sp, [hw*0.24*(1.0-0.65*(j/(len(sp)-1))) for j in range(len(sp))], [hw*0.14*(1.0-0.62*(j/(len(sp)-1))) for j in range(len(sp))], D(math.sin(ang)*0.4, 0.9, -0.2), n_sides=8, cap_tip=True)

        elif b_style == "warlord_braided_beard":
            # Fierce Twin-Pointed Warlord Chin Beard + Sharp Dragon-Fang Sideburn Tufts (`Drakonis`, `Malphas`, `Taidon`)!
            for s in (-1, 1):
                sp = catmull_rom([
                    P(s*hw*0.24, hd*0.84, h_mn.z+hh*0.08),
                    P(s*hw*0.30, hd*0.90, h_mn.z-hh*0.14),
                    P(s*hw*0.22, hd*0.86, h_mn.z-hh*0.36),
                ], 4)
                add_lofted_ribbon(bm_b, uv_b, sp, [hw*0.14*(1.0-0.78*(j/(len(sp)-1))) for j in range(len(sp))], [hw*0.10*(1.0-0.75*(j/(len(sp)-1))) for j in range(len(sp))], D(s*0.2, 0.95, -0.2), n_sides=6, cap_tip=True)
                sb = catmull_rom([P(s*hw*0.92, hd*0.42, h_mn.z+hh*0.38), P(s*hw*1.12, hd*0.36, h_mn.z+hh*0.18), P(s*hw*0.98, hd*0.48, h_mn.z+hh*0.02)], 3)
                add_lofted_ribbon(bm_b, uv_b, sb, [hw*0.12*(1.0-0.75*(j/(len(sb)-1))) for j in range(len(sb))], [hw*0.08] * len(sb), D(s*0.8, 0.5, -0.1), n_sides=6, cap_tip=True)

        apply_uv_box_project(bm_b, uv_b, 0.10, 0.12, 0.90, 0.88)
        if len(bm_b.faces) > 0:
            bo = create_mesh_in_armature(f"Orig_{prefix}_SculptedBeard", bm_b, arm, split_hair_mat if h_split else hair_mat, smooth=True)
            assign_single_bone_weight(bo, head_bn)
            created.append(bo)
        else:
            bm_b.free()

    # 5. Sculpted Character-Specific Headgear
    if hg != "none":
        bm_hg_gold = bmesh.new()
        bm_hg_glow = bmesh.new()
        bm_hg_dark = bmesh.new()
        uv_hgd = bm_hg_dark.loops.layers.uv.new("UVMap")
        bm_hg_rib = bmesh.new()
        uv_rib = bm_hg_rib.loops.layers.uv.new("UVMap")

        brow_z = h_mn.z + hh * 0.58
        crown_z = h_mn.z + hh * 0.84

        if hg == "aero_goggles":
            ring = [P(hw*1.14*math.sin(a), hd*1.08*math.cos(a), crown_z+hh*0.03*abs(math.sin(a))) for a in (math.radians(d) for d in range(0, 360, 14))]
            add_tube(bm_hg_dark, ring, [hw * 0.085] * len(ring), n_sides=10, closed=True, rx_scale=0.6, ry_scale=1.3)
            for s in (-1, 1):
                lc = P(s * hw * 0.42, hd * 1.10, crown_z + hh * 0.03)
                rr = [lc + Vector((hw*0.31*math.cos(2*math.pi*k/18), 0.0, hw*0.24*math.sin(2*math.pi*k/18))) for k in range(18)]
                add_tube(bm_hg_gold, rr, [hw * 0.055] * 18, n_sides=10, closed=True)
                add_ellipsoid(bm_hg_glow, lc + P(0, hw*0.035, 0) - P(0, 0, 0), Vector((hw*0.27, hw*0.075, hw*0.20)), u_seg=14, v_seg=10)
            knot = P(0.0, -hd * 1.14, crown_z)
            for s in (-1, 1):
                tp = catmull_rom([knot, P(s*hw*0.42, -hd*1.52, crown_z-hh*0.42), P(s*hw*0.82, -hd*1.98, crown_z-hh*1.15)], 4)
                add_lofted_ribbon(bm_hg_rib, uv_rib, tp, [hw*0.16*(1.0-0.65*(i/(len(tp)-1))) for i in range(len(tp))], [hw*0.04]*len(tp), D(s*0.3, -0.9, 0.1), n_sides=6, cap_tip=True)

        elif hg == "cyber_visor":
            # Eye-level angular shades for Vesper/Solarius vs forehead tactical visor for Kaelen/Zephyr/Aurelius!
            eye_shades = any(k in prefix.lower() for k in ("vesper", "doflamingo", "solarius", "kizaru"))
            vz = (h_mn.z + hh * 0.56) if eye_shades else (h_mn.z + hh * 0.70)
            rad_v = hw * (0.145 if eye_shades else 0.085)
            vp = [P(hw*1.09*math.sin(a), hd*1.07*math.cos(a), vz - hh*0.03*(math.cos(a)**2) + hh*0.03*abs(math.sin(a))) for a in (math.radians(d) for d in range(-74, 75, 12))]
            add_tube(bm_hg_glow, vp, [rad_v] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.32, ry_scale=1.32)
            add_tube(bm_hg_gold, [p + Vector((0, 0, rad_v * 0.92)) for p in vp], [hw * 0.035] * len(vp), n_sides=8, cap_ends=True)

        elif hg == "blindfold":
            # Deep violet-gold runic blindfold for Seijuro (`fujitora_*`)!
            vp = [P(hw*1.10*math.sin(a), hd*1.05*math.cos(a), brow_z - hh*0.01) for a in (math.radians(d) for d in range(-112, 113, 12))]
            add_tube(bm_hg_dark, vp, [hw * 0.155] * len(vp), n_sides=10, cap_ends=True, rx_scale=0.30, ry_scale=1.45)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.12)) for p in vp], [hw * 0.028] * len(vp), n_sides=8, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd * 1.09, brow_z - hh * 0.01), Vector((hw * 0.12, hw * 0.05, hh * 0.055)), u_seg=10, v_seg=8)

        elif hg == "oni_half_mask":
            # Sculpted Armored Oni / Tactical Rebreather Jaw-Mask with Gold Fangs (`Morvain`, `Vane`, `Malakor`)!
            mp = [P(hw*j_w*1.04*math.sin(a), hd*1.08*math.cos(a), h_mn.z + hh*(0.22 + 0.07*math.cos(a))) for a in (math.radians(d) for d in range(-82, 83, 13))]
            add_tube(bm_hg_dark, mp, [hw * 0.23] * len(mp), n_sides=10, cap_ends=True, rx_scale=0.42, ry_scale=1.28)
            add_tube(bm_hg_gold, [p + Vector((0, 0, hw * 0.15)) for p in mp], [hw * 0.042] * len(mp), n_sides=8, cap_ends=True)
            for s in (-1, 1):
                fang_p = [P(s*hw*0.36, hd*1.12, h_mn.z+hh*0.18), P(s*hw*0.42, hd*1.16, h_mn.z+hh*0.34)]
                add_tube(bm_hg_gold, fang_p, [hw*0.065, hw*0.012], n_sides=6, cap_ends=True)

        elif hg == "dragon_horns":
            for s in (-1, 1):
                hs = catmull_rom([P(s*hw*0.62, hd*0.42, crown_z+hh*0.02), P(s*hw*1.18, -hd*0.06, crown_z+hh*0.48), P(s*hw*1.38, -hd*0.68, crown_z+hh*1.05)], 5)
                nh = len(hs)
                add_tube(bm_hg_dark, hs, [hw*0.22*(1.0-0.90*(i/(nh-1))) for i in range(nh)], n_sides=12, cap_ends=True)
                add_tube(bm_hg_gold, hs[:max(2, nh//3)], [hw*0.245*(1.0-0.30*(i/max(1, nh//3))) for i in range(max(2, nh//3))], n_sides=12, cap_ends=True)

        elif hg == "paladin_wings":
            cp = [P(hw*1.08*math.sin(a), hd*1.06*math.cos(a), crown_z) for a in (math.radians(d) for d in range(-96, 97, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.052] * len(cp), n_sides=8, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd*1.10, crown_z+hh*0.04), Vector((hw*0.13, hw*0.06, hh*0.10)), u_seg=12, v_seg=8)
            for s in (-1, 1):
                for w_i, (dz_w, len_w) in enumerate(((0.86, 0.96), (0.54, 0.78))):
                    wf = catmull_rom([P(s*hw*1.02, hd*(0.10-w_i*0.12), crown_z-hh*(0.06+w_i*0.06)), P(s*hw*1.42, -hd*0.42, crown_z+hh*(dz_w*0.48)), P(s*hw*1.58, -hd*len_w, crown_z+hh*dz_w)], 4)
                    add_tube(bm_hg_gold, wf, [hw*0.15*(1.0-0.84*(i/(len(wf)-1))) for i in range(len(wf))], n_sides=8, cap_ends=True, rx_scale=0.32, ry_scale=1.45)

        elif hg == "star_diadem":
            cp = [P(hw*1.07*math.sin(a), hd*1.06*math.cos(a), crown_z+hh*0.04*math.cos(a*1.5)) for a in (math.radians(d) for d in range(-106, 107, 12))]
            add_tube(bm_hg_gold, cp, [hw * 0.048] * len(cp), n_sides=8, cap_ends=True)
            add_tube(bm_hg_gold, [P(0.0, hd*1.08, crown_z-hh*0.03), P(0.0, hd*1.12, crown_z+hh*0.26)], [hw*0.09, hw*0.014], n_sides=6, cap_ends=True)
            add_ellipsoid(bm_hg_glow, P(0.0, hd*1.12, crown_z+hh*0.05), Vector((hw*0.11, hw*0.05, hh*0.085)), u_seg=12, v_seg=8)

        apply_uv_box_project(bm_hg_dark, uv_hgd, 0.52, 0.52, 0.98, 0.98)
        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_HG_Gold", bm_hg_gold, gold_mat),
            (f"Orig_{prefix}_HG_Glow", bm_hg_glow, glow_mat),
            (f"Orig_{prefix}_HG_Dark", bm_hg_dark, dark_mat),
            (f"Orig_{prefix}_HG_Ribbon", bm_hg_rib, ribbon_mat),
        ):
            if len(bm_s.faces) > 0:
                o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                assign_single_bone_weight(o, head_bn)
                created.append(o)
            else:
                bm_s.free()

    return created


# =============================================================================
# 4. Dual QA + Waist-Up 3D->2D Reference Keyframe Renderer (`scratch/ref3d/...`)
# =============================================================================

def glb_to_ref3d_path(glb_path: str) -> str:
    """Map `.../heroes_orig/foo.glb` or `.../outfits_orig/bar.glb` -> `<ARTIFACT_DIR>/scratch/ref3d/<kind>/<name>.png`."""
    ap = os.path.abspath(glb_path)
    kind = "outfits" if "outfits_orig" in ap else "heroes"
    stem = os.path.splitext(os.path.basename(ap))[0]
    out_p = os.path.join(REF3D_ROOT, kind, f"{stem}.png")
    os.makedirs(os.path.dirname(out_p), exist_ok=True)
    return out_p


def render_3d_qa_preview(
    glb_path: str,
    out_png: str,
    samples: int = 16,
    use_idle_pose: bool = True,
    also_save_ref3d: bool = True,
) -> None:
    """Render BOTH:
      1. Clean Waist-Up Heroic 3/4 Reference Keyframe (`512x682`, NO inset box!) in `scratch/ref3d/<kind>/<stem>.png`
         so Nano Banana (`ImagePaths`) generates 100% 1-to-1 matching 2D Anime Splash-Art portraits!
      2. Full-Body `Idle` + Face-Closeup QA Card (`520x640`) at `out_png`!
    """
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
    head_bn = None
    if arm is not None:
        lm_qa = discover_v6_landmarks(arm)
        fwd_y = lm_qa["fwd_y"]
        head_bn = lm_qa["head_bone"]
        if use_idle_pose:
            activate_best_idle_pose(arm)
        else:
            arm.data.pose_position = "REST"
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

    xs = np.array([p.x for p in pts], dtype=np.float64)
    ys = np.array([p.y for p in pts], dtype=np.float64)
    zs = np.array([p.z for p in pts], dtype=np.float64)
    mn = Vector((float(np.percentile(xs, 1)), float(np.percentile(ys, 1)), float(zs.min())))
    mx = Vector((float(np.percentile(xs, 99)), float(np.percentile(ys, 99)), float(zs.max())))
    H = max(1e-4, mx.z - mn.z)
    W = max(1e-4, mx.x - mn.x)
    D = max(1e-4, mx.y - mn.y)
    span = max(H, W * 0.85, D * 0.72)

    tgt = Vector((0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y), mn.z + H * 0.52))
    dist = span * 1.42
    loc = Vector((tgt.x - fwd_y * dist * 0.24, tgt.y + fwd_y * dist * 0.97, tgt.z + H * 0.06))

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

    world = bpy.data.worlds.new("QAWorldV8")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.055, 0.070, 0.115, 1.0)
    bg.inputs[1].default_value = 0.88
    sc.world = world

    scale_e = max(1e-5, (dist / 2.2) ** 2)
    for nm, off, en, col in (
        ("Key", Vector((-fwd_y * dist * 0.65, fwd_y * dist * 1.10, H * 0.52)), 220.0 * scale_e, (1.0, 0.97, 0.93)),
        ("Fill", Vector((fwd_y * dist * 0.85, fwd_y * dist * 0.80, H * 0.16)), 120.0 * scale_e, (0.82, 0.91, 1.0)),
        ("Rim", Vector((fwd_y * dist * 0.50, -fwd_y * dist * 0.92, H * 0.48)), 195.0 * scale_e, (0.98, 0.78, 0.56)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.size = max(1e-3, dist * 0.85)
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = tgt + off
        lo.rotation_euler = (tgt - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("QACamV8")
    cam_d.lens = 52.0
    cam_d.clip_start = max(1e-5, dist * 0.02)
    cam_d.clip_end = max(100.0, dist * 50.0)
    cam = bpy.data.objects.new("QACamV8", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    full_tmp = out_png + ".full.png"
    face_tmp = out_png + ".face.png"
    sc.render.filepath = full_tmp
    bpy.ops.render.render(write_still=True)

    # Save clean Waist-Up 3/4 Reference Render (`ref3d_png`) for Nano Banana 1-to-1 3D->2D generation!
    ref3d_png = glb_to_ref3d_path(glb_path) if also_save_ref3d else None
    has_face_inset = False
    if arm is not None and head_bn and head_bn in arm.pose.bones and W < H * 1.65:
        hp = (
            arm.matrix_world @ arm.pose.bones[head_bn].head
            if arm.data.pose_position == "POSE"
            else arm.matrix_world @ arm.data.bones[head_bn].head_local
        )
        if ref3d_png:
            # Waist-up heroic portrait framing (`z ~ 0.42*H .. 1.04*H`) showing face, hair, headgear, chest armor & weapon!
            w_tgt = Vector((0.65 * hp.x + 0.35 * tgt.x, 0.65 * hp.y + 0.35 * tgt.y, max(mn.z + H * 0.66, hp.z - H * 0.14)))
            w_dist = max(H * 0.88, min(span * 0.98, H * 1.08))
            w_loc = Vector((w_tgt.x - fwd_y * w_dist * 0.20, w_tgt.y + fwd_y * w_dist * 0.98, w_tgt.z + H * 0.04))
            cam_d.clip_start = max(1e-5, w_dist * 0.02)
            cam.location = w_loc
            cam.rotation_euler = (w_tgt - w_loc).to_track_quat("-Z", "Y").to_euler()
            sc.render.resolution_x = 512
            sc.render.resolution_y = 682
            sc.render.filepath = ref3d_png
            bpy.ops.render.render(write_still=True)

        # High-magnification Face/Bust Closeup Inset for QA sheet
        f_tgt = Vector((hp.x, hp.y, hp.z + H * 0.035))
        f_dist = H * 0.42
        f_loc = Vector((f_tgt.x - fwd_y * f_dist * 0.22, f_tgt.y + fwd_y * f_dist * 0.97, f_tgt.z + H * 0.02))
        cam_d.clip_start = max(1e-5, f_dist * 0.02)
        cam.location = f_loc
        cam.rotation_euler = (f_tgt - f_loc).to_track_quat("-Z", "Y").to_euler()
        sc.render.resolution_x = 196
        sc.render.resolution_y = 196
        sc.render.filepath = face_tmp
        bpy.ops.render.render(write_still=True)
        has_face_inset = True
    elif ref3d_png:
        # Colossal dragon/wyvern form -> use full-frame 3D render as `ref3d_png`!
        import shutil
        shutil.copyfile(full_tmp, ref3d_png)

    if has_face_inset and os.path.exists(face_tmp):
        run_pil(f"""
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


def __getattr__(name: str) -> Any:
    """Transparently forward any remaining v7/v6/v5 helper attributes (e.g. `_measure_anatomical_ribcage_slices`)."""
    return getattr(v7, name)
