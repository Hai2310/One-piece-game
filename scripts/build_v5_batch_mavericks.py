#!/usr/bin/env python3
"""Studio v5 Batch Builder: Elemental Mavericks & High Sea Wardens (19 GLBs + 19 Cycles Portraits).

Characters & Variants (100% isolated in `public/models/heroes_orig/`, `public/models/outfits_orig/`,
and `public/assets/portraits_orig/` — NEVER touches live production directories):
  1. Kurogane (Law): law_surgeon, law_onigashima_cloak, law_punk_hazard_coat (3)
  2. Ignis (Ace): ace_flame, ace_alabasta_cloak, ace_wano_ronin (3)
  3. Raijin (Enel): enel_god, enel_amaru, enel_moon_emperor, enel_skypiea_gold (4)
  4. Malakor (Magellan): magellan_venom, magellan_demon, magellan_crimson_warden, magellan_iron_warden (4)
  5. Aurelius (Marco): marco_phoenix (1)
  6. Vesper (Doflamingo): doflamingo_string (1)
  7. Morvain (Katakuri): katakuri_mochi, katakuri_crimson_biker, katakuri_tea_party (3)

Preserves 100% of real sculpted 3D character meshes, 5-finger hands, weapons/wings, armatures, and
combat animation clips while surgically stripping copyrighted One Piece props/tattoos/emblems and
attaching rigged Original-IP 3D anime spiky hair, visors/diadems/horns, sovereign collars, elemental
halos, and `#141020` inverted-hull manga ink outlines.
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
from dataclasses import dataclass, field

import bmesh
import bpy
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

WORK_DIR = "/tmp/v5_batch_mavericks"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_mavericks.png"
OUTLINE_HEX = "#141020"


@dataclass
class MaverickSpec:
    key: str
    family: str  # law | ace | enel | magellan | marco | doflamingo | katakuri
    src_filename: str
    is_outfit: bool
    out_glb_rel: str
    out_portrait_rel: str
    primary_hex: str
    secondary_hex: str
    accent_hex: str
    portrait_accent: str
    portrait_secondary: str
    hair_root_hex: str
    hair_tip_hex: str
    hair_style: str  # kurogane | ignis | raijin | amaru | aurelius | vesper | morvain | none
    headgear_kind: str  # brow_visor | eye_visor | aero_goggles | star_diadem | dragon_horns | archdemon_horns | none
    halo_kind: str  # thunder_ring | solar_ribbon | star_crest | dual_storm | dual_demon | none
    collar_hex: str
    gold_hex: str
    glow_hex: str
    dark_hex: str
    preserve_skin: bool = True
    skin_tint_hex: str | None = None
    cowl_gorget: bool = False
    solid_mat_overrides: dict[str, tuple[str, float, float, float]] = field(default_factory=dict)


SPECS: list[MaverickSpec] = [
    # 1. KUROGANE (Law — 3)
    MaverickSpec(
        key="law_surgeon",
        family="law",
        src_filename="law_surgeon.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/law_surgeon.glb",
        out_portrait_rel="public/assets/portraits_orig/law_surgeon.jpg",
        primary_hex="#0f766e",
        secondary_hex="#0f172a",
        accent_hex="#eab308",
        portrait_accent="#38bdf8",
        portrait_secondary="#14b8a6",
        hair_root_hex="#0b101d",
        hair_tip_hex="#22d3ee",
        hair_style="kurogane",
        headgear_kind="brow_visor",
        halo_kind="star_crest",
        collar_hex="#0f172a",
        gold_hex="#eab308",
        glow_hex="#38bdf8",
        dark_hex="#0b1120",
    ),
    MaverickSpec(
        key="law_onigashima_cloak",
        family="law",
        src_filename="law_onigashima_cloak.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/law_onigashima_cloak.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/law_onigashima_cloak.jpg",
        primary_hex="#5b21b6",
        secondary_hex="#0f172a",
        accent_hex="#22d3ee",
        portrait_accent="#8b5cf6",
        portrait_secondary="#22d3ee",
        hair_root_hex="#0b101d",
        hair_tip_hex="#22d3ee",
        hair_style="kurogane",
        headgear_kind="brow_visor",
        halo_kind="star_crest",
        collar_hex="#3b0764",
        gold_hex="#eab308",
        glow_hex="#22d3ee",
        dark_hex="#130f26",
    ),
    MaverickSpec(
        key="law_punk_hazard_coat",
        family="law",
        src_filename="law_punk_hazard_coat.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/law_punk_hazard_coat.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/law_punk_hazard_coat.jpg",
        primary_hex="#1e293b",
        secondary_hex="#0f172a",
        accent_hex="#38bdf8",
        portrait_accent="#38bdf8",
        portrait_secondary="#cbd5e1",
        hair_root_hex="#0b101d",
        hair_tip_hex="#38bdf8",
        hair_style="kurogane",
        headgear_kind="aero_goggles",
        halo_kind="none",
        collar_hex="#1e293b",
        gold_hex="#cbd5e1",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
        solid_mat_overrides={
            "LawPH_LongCoat": ("#111827", 0.80, 0.05, 0.0),
            "LawPH_DarkFur": ("#cbd5e1", 0.92, 0.0, 0.0),
        },
    ),

    # 2. IGNIS (Ace — 3)
    MaverickSpec(
        key="ace_flame",
        family="ace",
        src_filename="ace_flame.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/ace_flame.glb",
        out_portrait_rel="public/assets/portraits_orig/ace_flame.jpg",
        primary_hex="#c2410c",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        portrait_accent="#f97316",
        portrait_secondary="#facc15",
        hair_root_hex="#14111d",
        hair_tip_hex="#f97316",
        hair_style="ignis",
        headgear_kind="star_diadem",
        halo_kind="solar_ribbon",
        collar_hex="#7f1d1d",
        gold_hex="#eab308",
        glow_hex="#f97316",
        dark_hex="#18131e",
    ),
    MaverickSpec(
        key="ace_alabasta_cloak",
        family="ace",
        src_filename="ace_alabasta_cloak.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/ace_alabasta_cloak.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/ace_alabasta_cloak.jpg",
        primary_hex="#b91c1c",
        secondary_hex="#1c1917",
        accent_hex="#f59e0b",
        portrait_accent="#f59e0b",
        portrait_secondary="#dc2626",
        hair_root_hex="#14111d",
        hair_tip_hex="#f97316",
        hair_style="ignis",
        headgear_kind="star_diadem",
        halo_kind="solar_ribbon",
        collar_hex="#991b1b",
        gold_hex="#f59e0b",
        glow_hex="#fb923c",
        dark_hex="#1c1917",
        solid_mat_overrides={
            "Ace_AlabastaSandCloak": ("#991b1b", 0.82, 0.04, 0.0),
            "Ace_AlabastaNomadHoodWrap": ("#d97706", 0.74, 0.25, 0.0),
        },
    ),
    MaverickSpec(
        key="ace_wano_ronin",
        family="ace",
        src_filename="ace_wano_ronin.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/ace_wano_ronin.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/ace_wano_ronin.jpg",
        primary_hex="#dc2626",
        secondary_hex="#171723",
        accent_hex="#facc15",
        portrait_accent="#ef4444",
        portrait_secondary="#facc15",
        hair_root_hex="#14111d",
        hair_tip_hex="#facc15",
        hair_style="ignis",
        headgear_kind="star_diadem",
        halo_kind="solar_ribbon",
        collar_hex="#991b1b",
        gold_hex="#eab308",
        glow_hex="#f97316",
        dark_hex="#141320",
        solid_mat_overrides={
            "Ace_FlameRoninHaori": ("#b91c1c", 0.80, 0.06, 0.0),
        },
    ),

    # 3. RAIJIN (Enel — 4)
    MaverickSpec(
        key="enel_god",
        family="enel",
        src_filename="enel_god.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/enel_god.glb",
        out_portrait_rel="public/assets/portraits_orig/enel_god.jpg",
        primary_hex="#1d4ed8",
        secondary_hex="#1e1b4b",
        accent_hex="#facc15",
        portrait_accent="#38bdf8",
        portrait_secondary="#facc15",
        hair_root_hex="#e2e8f0",
        hair_tip_hex="#facc15",
        hair_style="raijin",
        headgear_kind="star_diadem",
        halo_kind="thunder_ring",
        collar_hex="#1e3a8a",
        gold_hex="#eab308",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    ),
    MaverickSpec(
        key="enel_amaru",
        family="enel",
        src_filename="enel_god.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/enel_amaru.glb",
        out_portrait_rel="public/assets/portraits_orig/forms/enel_amaru.jpg",
        primary_hex="#0284c7",
        secondary_hex="#0c4a6e",
        accent_hex="#facc15",
        portrait_accent="#facc15",
        portrait_secondary="#38bdf8",
        hair_root_hex="#38bdf8",
        hair_tip_hex="#fef08a",
        hair_style="amaru",
        headgear_kind="star_diadem",
        halo_kind="dual_storm",
        collar_hex="#0369a1",
        gold_hex="#facc15",
        glow_hex="#7dd3fc",
        dark_hex="#0c4a6e",
        preserve_skin=False,
        skin_tint_hex="#38bdf8",
    ),
    MaverickSpec(
        key="enel_moon_emperor",
        family="enel",
        src_filename="enel_moon_emperor.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/enel_moon_emperor.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/enel_moon_emperor.jpg",
        primary_hex="#6d28d9",
        secondary_hex="#1e1b4b",
        accent_hex="#eab308",
        portrait_accent="#a855f7",
        portrait_secondary="#38bdf8",
        hair_root_hex="#f1f5f9",
        hair_tip_hex="#c084fc",
        hair_style="raijin",
        headgear_kind="star_diadem",
        halo_kind="thunder_ring",
        collar_hex="#4c1d95",
        gold_hex="#eab308",
        glow_hex="#c084fc",
        dark_hex="#1e1b4b",
        solid_mat_overrides={
            "Enel_CelestialMantle": ("#4c1d95", 0.76, 0.12, 0.0),
            "Enel_PlatinumGoldStaff": ("#eab308", 0.28, 0.85, 0.0),
        },
    ),
    MaverickSpec(
        key="enel_skypiea_gold",
        family="enel",
        src_filename="enel_skypiea_gold.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/enel_skypiea_gold.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/enel_skypiea_gold.jpg",
        primary_hex="#eab308",
        secondary_hex="#1e293b",
        accent_hex="#38bdf8",
        portrait_accent="#facc15",
        portrait_secondary="#38bdf8",
        hair_root_hex="#fef9c3",
        hair_tip_hex="#f59e0b",
        hair_style="raijin",
        headgear_kind="star_diadem",
        halo_kind="thunder_ring",
        collar_hex="#b45309",
        gold_hex="#facc15",
        glow_hex="#38bdf8",
        dark_hex="#1e293b",
        solid_mat_overrides={
            "Enel_24KGoldenStaff": ("#facc15", 0.25, 0.88, 0.0),
        },
    ),

    # 4. MALAKOR (Magellan — 4)
    MaverickSpec(
        key="magellan_venom",
        family="magellan",
        src_filename="magellan_venom.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/magellan_venom.glb",
        out_portrait_rel="public/assets/portraits_orig/magellan_venom.jpg",
        primary_hex="#6b21a8",
        secondary_hex="#13111c",
        accent_hex="#eab308",
        portrait_accent="#a855f7",
        portrait_secondary="#ec4899",
        hair_root_hex="#13111c",
        hair_tip_hex="#a855f7",
        hair_style="none",
        headgear_kind="dragon_horns",
        halo_kind="thunder_ring",
        collar_hex="#3b0764",
        gold_hex="#eab308",
        glow_hex="#c084fc",
        dark_hex="#14111f",
    ),
    MaverickSpec(
        key="magellan_demon",
        family="magellan",
        src_filename="magellan_venom.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/magellan_demon.glb",
        out_portrait_rel="public/assets/portraits_orig/forms/magellan_demon.jpg",
        primary_hex="#9f1239",
        secondary_hex="#3b0764",
        accent_hex="#f59e0b",
        portrait_accent="#e11d48",
        portrait_secondary="#a855f7",
        hair_root_hex="#4c0519",
        hair_tip_hex="#f43f5e",
        hair_style="none",
        headgear_kind="archdemon_horns",
        halo_kind="dual_demon",
        collar_hex="#881337",
        gold_hex="#f59e0b",
        glow_hex="#fb7185",
        dark_hex="#3b0764",
        preserve_skin=False,
        skin_tint_hex="#e11d48",
    ),
    MaverickSpec(
        key="magellan_crimson_warden",
        family="magellan",
        src_filename="magellan_crimson_warden.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/magellan_crimson_warden.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/magellan_crimson_warden.jpg",
        primary_hex="#991b1b",
        secondary_hex="#14111a",
        accent_hex="#eab308",
        portrait_accent="#dc2626",
        portrait_secondary="#facc15",
        hair_root_hex="#181118",
        hair_tip_hex="#ef4444",
        hair_style="none",
        headgear_kind="dragon_horns",
        halo_kind="star_crest",
        collar_hex="#7f1d1d",
        gold_hex="#eab308",
        glow_hex="#ef4444",
        dark_hex="#171219",
    ),
    MaverickSpec(
        key="magellan_iron_warden",
        family="magellan",
        src_filename="magellan_iron_warden.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/magellan_iron_warden.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/magellan_iron_warden.jpg",
        primary_hex="#334155",
        secondary_hex="#0f172a",
        accent_hex="#10b981",
        portrait_accent="#10b981",
        portrait_secondary="#94a3b8",
        hair_root_hex="#0f172a",
        hair_tip_hex="#10b981",
        hair_style="none",
        headgear_kind="dragon_horns",
        halo_kind="thunder_ring",
        collar_hex="#1e293b",
        gold_hex="#94a3b8",
        glow_hex="#10b981",
        dark_hex="#0f172a",
        solid_mat_overrides={
            "Magellan_GoldSteelPauldron": ("#64748b", 0.34, 0.78, 0.0),
            "Magellan_SteelGauntlets": ("#475569", 0.36, 0.76, 0.0),
        },
    ),

    # 5. AURELIUS (Marco — 1)
    MaverickSpec(
        key="marco_phoenix",
        family="marco",
        src_filename="marco_phoenix.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/marco_phoenix.glb",
        out_portrait_rel="public/assets/portraits_orig/marco_phoenix.jpg",
        primary_hex="#0284c7",
        secondary_hex="#0f172a",
        accent_hex="#facc15",
        portrait_accent="#22d3ee",
        portrait_secondary="#facc15",
        hair_root_hex="#facc15",
        hair_tip_hex="#22d3ee",
        hair_style="aurelius",
        headgear_kind="star_diadem",
        halo_kind="solar_ribbon",
        collar_hex="#f8fafc",
        gold_hex="#eab308",
        glow_hex="#22d3ee",
        dark_hex="#0f172a",
    ),

    # 6. VESPER (Doflamingo — 1)
    MaverickSpec(
        key="doflamingo_string",
        family="doflamingo",
        src_filename="doflamingo_string.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/doflamingo_string.glb",
        out_portrait_rel="public/assets/portraits_orig/doflamingo_string.jpg",
        primary_hex="#9f1239",
        secondary_hex="#11131f",
        accent_hex="#eab308",
        portrait_accent="#e11d48",
        portrait_secondary="#a855f7",
        hair_root_hex="#f1f5f9",
        hair_tip_hex="#e11d48",
        hair_style="vesper",
        headgear_kind="eye_visor",
        halo_kind="star_crest",
        collar_hex="#881337",
        gold_hex="#eab308",
        glow_hex="#f43f5e",
        dark_hex="#11131f",
    ),

    # 7. MORVAIN (Katakuri — 3)
    MaverickSpec(
        key="katakuri_mochi",
        family="katakuri",
        src_filename="katakuri_mochi.glb",
        is_outfit=False,
        out_glb_rel="public/models/heroes_orig/katakuri_mochi.glb",
        out_portrait_rel="public/assets/portraits_orig/katakuri_mochi.jpg",
        primary_hex="#5b21b6",
        secondary_hex="#181826",
        accent_hex="#e11d48",
        portrait_accent="#ec4899",
        portrait_secondary="#8b5cf6",
        hair_root_hex="#cbd5e1",
        hair_tip_hex="#e11d48",
        hair_style="morvain",
        headgear_kind="none",
        halo_kind="star_crest",
        collar_hex="#1e1b2e",
        gold_hex="#cbd5e1",
        glow_hex="#ec4899",
        dark_hex="#11101d",
        cowl_gorget=True,
    ),
    MaverickSpec(
        key="katakuri_crimson_biker",
        family="katakuri",
        src_filename="katakuri_crimson_biker.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/katakuri_crimson_biker.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/katakuri_crimson_biker.jpg",
        primary_hex="#991b1b",
        secondary_hex="#14131d",
        accent_hex="#eab308",
        portrait_accent="#e11d48",
        portrait_secondary="#facc15",
        hair_root_hex="#e2e8f0",
        hair_tip_hex="#dc2626",
        hair_style="morvain",
        headgear_kind="none",
        halo_kind="star_crest",
        collar_hex="#7f1d1d",
        gold_hex="#eab308",
        glow_hex="#ef4444",
        dark_hex="#14131d",
        cowl_gorget=True,
        solid_mat_overrides={
            "Katakuri_SpikedPauldron": ("#7f1d1d", 0.45, 0.55, 0.0),
            "Katakuri_SilverSpike": ("#eab308", 0.28, 0.85, 0.0),
            "Katakuri_ConquerorMogura": ("#eab308", 0.30, 0.82, 0.0),
        },
    ),
    MaverickSpec(
        key="katakuri_tea_party",
        family="katakuri",
        src_filename="katakuri_tea_party.glb",
        is_outfit=True,
        out_glb_rel="public/models/outfits_orig/katakuri_tea_party.glb",
        out_portrait_rel="public/assets/portraits_orig/outfits/katakuri_tea_party.jpg",
        primary_hex="#e2e8f0",
        secondary_hex="#4c1d95",
        accent_hex="#c084fc",
        portrait_accent="#a855f7",
        portrait_secondary="#e2e8f0",
        hair_root_hex="#f8fafc",
        hair_tip_hex="#a855f7",
        hair_style="morvain",
        headgear_kind="none",
        halo_kind="star_crest",
        collar_hex="#e2e8f0",
        gold_hex="#eab308",
        glow_hex="#c084fc",
        dark_hex="#3b0764",
        cowl_gorget=True,
        solid_mat_overrides={
            "Katakuri_TeaPartyCoattails": ("#f1f5f9", 0.74, 0.08, 0.0),
        },
    ),
]


# =============================================================================
# Scene Scale Normalization (Handles 0.01 cm-scaled rigs like Katakuri cleanly!)
# =============================================================================

def normalize_rig_world_scale(arm: bpy.types.Object) -> list[tuple[bpy.types.Object, Vector, Vector]]:
    """Temporarily scale cm-unit root nodes to meter scale so all sculpting/outlines work in meters."""
    bpy.context.view_layer.update()
    sc_z = arm.matrix_world.to_scale().z
    saved: list[tuple[bpy.types.Object, Vector, Vector]] = []
    if sc_z < 0.15:
        factor = 1.0 / max(sc_z, 1e-5)
        root = arm
        while root.parent is not None:
            root = root.parent
        saved.append((root, root.scale.copy(), root.location.copy()))
        root.scale = root.scale * factor
        root.location = root.location * factor
        bpy.context.view_layer.update()
    return saved


def restore_rig_world_scale(saved: list[tuple[bpy.types.Object, Vector, Vector]]) -> None:
    for obj, orig_scale, orig_loc in saved:
        obj.scale = orig_scale
        obj.location = orig_loc
    bpy.context.view_layer.update()


# =============================================================================
# Surgical Mesh Copyright Stripping & True Face-Anchored Landmark Measurement
# =============================================================================

def delete_faces_where(obj: bpy.types.Object, pred) -> int:
    """Delete faces matching `pred(world_center, avg_u, avg_v, bm_face)` and clean loose verts."""
    if obj is None or obj.type != "MESH":
        return 0
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_l = bm.loops.layers.uv.active
    del_f = []
    for f in bm.faces:
        wc = mw @ f.calc_center_median()
        if uv_l is not None and len(f.loops) > 0:
            au = sum(lp[uv_l].uv.x for lp in f.loops) / len(f.loops)
            av = sum(lp[uv_l].uv.y for lp in f.loops) / len(f.loops)
        else:
            au, av = 0.0, 0.0
        if pred(wc, au, av, f, uv_l):
            del_f.append(f)
    n_del = len(del_f)
    if del_f:
        bmesh.ops.delete(bm, geom=del_f, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n_del


def strip_copyright_meshes_for_spec(spec: MaverickSpec, arm: bpy.types.Object) -> bpy.types.Object:
    """Surgically strip copyrighted hats/earrings/necklaces/tufts/sunglasses and return `face_obj`."""
    # Always remove stray Icosphere / non-rigged helper meshes
    for o in list(bpy.data.objects):
        if o.type == "MESH" and (o.name.startswith("Icosphere") or o.data.name.startswith("Icosphere")):
            bpy.data.objects.remove(o, do_unlink=True)

    def find_mesh(sub: str) -> bpy.types.Object | None:
        sub_l = sub.lower()
        for m in bpy.data.objects:
            if m.type != "MESH":
                continue
            if sub_l in m.name.lower() or sub_l in m.data.name.lower():
                return m
        return None

    def remove_matching(subs: list[str]) -> None:
        for o in list(bpy.data.objects):
            if o.type != "MESH":
                continue
            nl = (o.name + " " + o.data.name).lower()
            if any(s in nl for s in subs):
                bpy.data.objects.remove(o, do_unlink=True)

    if spec.family == "law":
        # 1. Delete spotted fur hat (`Object_12` / `hat_pl_law*`)
        remove_matching(["hat_pl_law", "object_12"])
        # 2. Strip gold hoop earrings on `Object_10` (`uv.x > 0.60`)
        face_obj = find_mesh("face_normal") or bpy.data.objects.get("Object_10")
        delete_faces_where(
            face_obj,
            lambda _wc, _au, _av, f, uv_l: uv_l is not None and any(lp[uv_l].uv.x > 0.60 for lp in f.loops),
        )
        return face_obj

    if spec.family == "ace":
        # 1. Delete orange cowboy hat + hanging cord + red bead necklace (`Object_15` / `hat_pl_ace*`),
        #    Wano straw amigasa hat (`Ace_WanoAmigasaCone`, `Ace_WanoAmigasaRim`), and blocky torus `Ace_AlabastaNeckScarf`
        remove_matching(["hat_pl_ace", "object_15", "amigasacone", "amigasarim", "alabastaneckscarf"])
        # 2. Strip any residual neck-bead faces on `body_pl_ace` (`Object_8`)
        body_obj = find_mesh("body_pl_ace") or bpy.data.objects.get("Object_8")
        delete_faces_where(
            body_obj,
            lambda wc, au, av, _f, _uv: wc.z > 2.62 and 0.58 <= au <= 0.80 and av <= 0.12,
        )
        return find_mesh("face_normal") or bpy.data.objects.get("Object_12")

    if spec.family == "enel":
        # 1. Strip Enel's iconic chest-length dangling earlobes AND white bandana/durag skullcap from `body_pl_enel` (`Object_7`)
        body_obj = find_mesh("body_pl_enel") or bpy.data.objects.get("Object_7")
        delete_faces_where(
            body_obj,
            lambda wc, au, av, _f, _uv: (
                (1.30 <= wc.z <= 1.89 and 0.40 <= au <= 0.50 and 0.22 <= av <= 0.50)
                or (wc.z >= 1.845 and 0.33 <= au <= 0.50 and 0.74 <= av <= 0.87)
            ),
        )
        return find_mesh("face_normal") or bpy.data.objects.get("Object_10")

    if spec.family == "magellan":
        # Delete Impel Down warden peaked cap (`Object_12` / `hat_pl_magellan*`)
        remove_matching(["hat_pl_magellan", "object_12"])
        return find_mesh("face_normal") or bpy.data.objects.get("Object_10")

    if spec.family == "marco":
        # Delete Marco's yellow pineapple hair tuft from `body_pl_marco` (`Object_6`)
        body_obj = find_mesh("body_pl_marco") or bpy.data.objects.get("Object_6")
        delete_faces_where(
            body_obj,
            lambda wc, au, av, _f, _uv: wc.z >= 1.98 and au >= 0.66 and av >= 0.50,
        )
        return find_mesh("face_normal") or bpy.data.objects.get("Object_9")

    if spec.family == "doflamingo":
        # Delete Doflamingo's trademark curved sunglasses (`Object_11` / `glass_pl_doflamingo*`)
        remove_matching(["glass_pl_doflamingo", "object_11"])
        return find_mesh("face_normal") or bpy.data.objects.get("Object_10")

    if spec.family == "katakuri":
        return find_mesh("face_normal") or bpy.data.objects.get("Object_11")

    raise ValueError(f"Unknown family: {spec.family}")


def measure_true_hero_landmarks(arm: bpy.types.Object, face_obj: bpy.types.Object) -> dict:
    """Measure exact cranium & torso landmarks directly from the largest connected face mesh island.

    Prevents wide coat collars, wings, hats, drums, or tall spears from distorting head/collar scale!
    """
    bpy.context.view_layer.update()
    mw = face_obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(face_obj.data)
    bm.verts.ensure_lookup_table()
    visited: set[int] = set()
    best_comp: list[Vector] = []
    for v in bm.verts:
        if v.index in visited:
            continue
        stack = [v]
        visited.add(v.index)
        comp_pts: list[Vector] = []
        while stack:
            cur = stack.pop()
            comp_pts.append(mw @ cur.co)
            for e in cur.link_edges:
                nb = e.other_vert(cur)
                if nb.index not in visited:
                    visited.add(nb.index)
                    stack.append(nb)
        if len(comp_pts) > len(best_comp):
            best_comp = comp_pts
    bm.free()

    if not best_comp:
        best_comp = [mw @ v.co for v in face_obj.data.vertices]

    f_mn = Vector((min(p.x for p in best_comp), min(p.y for p in best_comp), min(p.z for p in best_comp)))
    f_mx = Vector((max(p.x for p in best_comp), max(p.y for p in best_comp), max(p.z for p in best_comp)))

    fw = max(0.11, f_mx.x - f_mn.x)
    fh = max(0.11, f_mx.z - f_mn.z)
    cx = 0.5 * (f_mn.x + f_mx.x)
    y_front = f_mn.y
    y_back = f_mn.y + fw * 1.24
    crown_top_z = f_mn.z + fh * 1.08

    h_mn = Vector((cx - fw * 0.52, y_front, f_mn.z))
    h_mx = Vector((cx + fw * 0.52, y_back, crown_top_z))

    meshes = [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    all_pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    b_mn = Vector((min(p.x for p in all_pts), min(p.y for p in all_pts), min(p.z for p in all_pts)))
    b_mx = Vector((max(p.x for p in all_pts), max(p.y for p in all_pts), max(p.z for p in all_pts)))

    # True humanoid height from sole of boots to top of cranium (immune to spears/drums!)
    H_human = max(1.5, crown_top_z - b_mn.z)

    head_bn = kit.find_bone_name(arm, ["Head_Face", "Head", "head_0"])
    neck_bn = kit.find_bone_name(arm, ["Head_Neck", "Neck", head_bn])
    chest_bn = kit.find_bone_name(arm, ["Body_Chest", "UpperChest", "Chest", "Body_Belly", "Spine"])
    pelvis_bn = kit.find_bone_name(arm, ["Body_Pelvis", "Hips", "Pelvis", chest_bn])

    head_p = arm.matrix_world @ arm.data.bones[head_bn].head_local
    neck_b = arm.matrix_world @ arm.data.bones[neck_bn].head_local
    chest_b = arm.matrix_world @ arm.data.bones[chest_bn].head_local
    pelvis_p = arm.matrix_world @ arm.data.bones[pelvis_bn].head_local

    # Anchor neck_pos at base of neck / clavicles (`0.30*fh` below chin) so StormCollar never hits chin in pose!
    collar_z = min(f_mn.z - fh * 0.28, neck_b.z - fh * 0.08)
    neck_p = Vector((cx, y_front + fw * 0.66, collar_z))
    chest_p = Vector((cx, max(chest_b.y, y_front + fw * 0.58), f_mn.z - fh * 0.72))

    # Effective height for collar/halo proportions
    H_collar_eff = max(1.35, min(H_human, (fw * 0.64) / 0.062))

    return {
        "bbox_min": b_mn,
        "bbox_max": b_mx,
        "height": H_collar_eff,
        "human_height": H_human,
        "cx": cx,
        "fw": fw,
        "fh": fh,
        "face_min": f_mn,
        "face_max": f_mx,
        "eye_z": f_mn.z + fh * 0.54,
        "brow_z": f_mn.z + fh * 0.68,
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


# =============================================================================
# 2048px -> 1024px Bespoke Texture Atelier (Tattoo/Emblem Strip + Skin-Safe Cel Palette)
# =============================================================================

def paint_maverick_textures(spec: MaverickSpec, work_dir: str) -> None:
    """Surgically clean One Piece tattoos/emblems at 2048px and apply rich Original-IP cel palette."""
    os.makedirs(work_dir, exist_ok=True)
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        if img.name.lower().startswith("orig_"):
            continue
        src_p = os.path.join(work_dir, f"{spec.key}_src_{idx}.png")
        dst_p = os.path.join(work_dir, f"{spec.key}_dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        is_small_aux = max(img.size[0], img.size[1]) <= 256
        kit.run_pil(f"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im_orig = Image.open({src_p!r}).convert("RGBA")
if {is_small_aux!r}:
    W = 512
else:
    W = 2048
im = im_orig.resize((W, W), Image.LANCZOS)

def sample_rect(x0, y0, x1, y1):
    b = np.asarray(im.crop((int(x0*W), int(y0*W), max(int(x0*W)+2, int(x1*W)), max(int(y0*W)+2, int(y1*W)))), dtype=np.float32)
    return tuple(int(round(c)) for c in b[..., :3].mean(axis=(0, 1)))

def soft_patch(x0, y0, x1, y1, rgb_col, blur=14, ellipse=False):
    m = Image.new("L", (W, W), 0)
    d = ImageDraw.Draw(m)
    box = [(int(x0*W), int(y0*W)), (int(x1*W), int(y1*W))]
    if ellipse:
        d.ellipse(box, fill=255)
    else:
        d.rectangle(box, fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    im.paste(Image.new("RGBA", (W, W), rgb_col + (255,)), (0, 0), m)

def hex255(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

fam = {spec.family!r}
skey = {spec.key!r}

# -------------------------------------------------------------------------
# 1. Family-specific 2048px Copyright Strip (Jolly Rogers, Tattoos, Kanji)
# -------------------------------------------------------------------------
if not {is_small_aux!r}:
    if fam == "law":
        # Erase Corazon yellow smiley flag (top-left)
        soft_patch(0.185, 0.000, 0.455, 0.218, (20, 26, 40), blur=8)
        # Sample Law's chest/arm skin tone and erase Heart Pirates smiley chest/shoulder/hand tattoos & DEATH letters!
        law_skin = sample_rect(0.585, 0.635, 0.625, 0.705)
        soft_patch(0.498, 0.495, 0.582, 0.678, law_skin, blur=6, ellipse=False)
        soft_patch(0.625, 0.535, 0.698, 0.645, law_skin, blur=8, ellipse=False)
        soft_patch(0.700, 0.498, 0.782, 0.752, law_skin, blur=8, ellipse=False)
        soft_patch(0.498, 0.728, 0.695, 0.795, law_skin, blur=5, ellipse=False)
        hand_skin = sample_rect(0.930, 0.935, 0.990, 0.985)
        soft_patch(0.862, 0.852, 1.000, 1.000, hand_skin, blur=5, ellipse=False)
        # Clean Law's chin goatee on face island so Kurogane has a clean sharp Shonen jaw!
        chin_skin = sample_rect(0.155, 0.560, 0.195, 0.610)
        soft_patch(0.205, 0.505, 0.295, 0.590, chin_skin, blur=12, ellipse=True)
        # Replace yellow smiley hoodie/coat motifs with clean spatial tunic + diamond astral emblem!
        soft_patch(0.502, 0.795, 0.785, 0.998, (18, 28, 44), blur=8)
        if skey == "law_onigashima_cloak":
            soft_patch(0.580, 0.145, 0.745, 0.375, (22, 20, 40), blur=10)
            soft_patch(0.815, 0.010, 0.998, 0.495, (22, 20, 40), blur=10)
        # Paint glowing cyan-gold Spatial Astral Diamond crest on chest tunic
        dr = ImageDraw.Draw(im)
        cx_e, cy_e = int(0.630 * W), int(0.915 * W)
        dr.polygon([(cx_e, cy_e-56), (cx_e+46, cy_e), (cx_e, cy_e+56), (cx_e-46, cy_e)], fill=(234, 179, 8, 255))
        dr.polygon([(cx_e, cy_e-32), (cx_e+26, cy_e), (cx_e, cy_e+32), (cx_e-26, cy_e)], fill=(34, 211, 238, 255))

    elif fam == "ace":
        # 100% Erase Whitebeard cross/skull back tattoo (`x=0.730..0.803, y=0.546..0.672`) using adjacent upper-back skin!
        back_skin = sample_rect(0.736, 0.508, 0.792, 0.542)
        soft_patch(0.728, 0.546, 0.803, 0.672, back_skin, blur=7, ellipse=False)
        # 100% Erase painted red bead necklace & bull skull clasp baked onto chest/shoulder/back skin!
        chest_skin = sample_rect(0.640, 0.605, 0.680, 0.634)
        soft_patch(0.625, 0.636, 0.685, 0.708, chest_skin, blur=6, ellipse=False)
        soft_patch(0.680, 0.640, 0.735, 0.716, chest_skin, blur=6, ellipse=False)
        soft_patch(0.732, 0.668, 0.803, 0.710, back_skin, blur=6, ellipse=False)
        # 100% Erase "ASCE" left bicep tattoo (`x=0.654..0.728, y=0.722..0.786`) using adjacent arm skin!
        arm_skin = sample_rect(0.555, 0.725, 0.625, 0.775)
        soft_patch(0.652, 0.720, 0.729, 0.788, arm_skin, blur=6, ellipse=False)
        # Erase "A" silver belt buckle (`x=0.876..0.948, y=0.820..0.876`) & old hat beads -> clean dark obsidian-gold solar gear!
        soft_patch(0.876, 0.820, 0.948, 0.878, (32, 26, 38), blur=5, ellipse=False)
        soft_patch(0.505, 0.885, 0.872, 0.998, (26, 22, 32), blur=6, ellipse=False)
        dr = ImageDraw.Draw(im)
        dr.rectangle([(int(0.892*W), int(0.834*W)), (int(0.932*W), int(0.864*W))], fill=(234, 179, 8, 255))

    elif fam == "enel":
        # Strip bandana skull/pattern motifs on white headwrap -> clean celestial gold-white cloth
        soft_patch(0.335, 0.130, 0.500, 0.235, (232, 238, 248), blur=8)
        # Erase 3-tomoe drum markings (x=0.125..0.285, y=0.300..0.458) -> Pure Glowing Cyan-Gold Astral Lightning Orb!
        soft_patch(0.122, 0.298, 0.288, 0.462, (16, 28, 58), blur=6)
        orb = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        od = ImageDraw.Draw(orb)
        ox, oy = int(0.205 * W), int(0.380 * W)
        for rad, col in [
            (int(0.072*W), (250, 204, 21, 255)),
            (int(0.058*W), (14, 116, 144, 255)),
            (int(0.044*W), (56, 189, 248, 255)),
            (int(0.026*W), (254, 249, 195, 255)),
        ]:
            od.ellipse([(ox - rad, oy - rad), (ox + rad, oy + rad)], fill=col)
        # 4-point astral lightning star inside orb
        sr1, sr2 = int(0.064*W), int(0.014*W)
        od.polygon([
            (ox, oy-sr1), (ox+sr2, oy-sr2), (ox+sr1, oy), (ox+sr2, oy+sr2),
            (ox, oy+sr1), (ox-sr2, oy+sr2), (ox-sr1, oy), (ox-sr2, oy-sr2)
        ], fill=(255, 255, 255, 255))
        im = Image.alpha_composite(im, orb.filter(ImageFilter.GaussianBlur(1.5)))

    elif fam == "magellan":
        # Erase ALL Impel Down winged & hooked-cross insignias cleanly!
        soft_patch(0.502, 0.320, 0.574, 0.404, (24, 18, 36), blur=8)
        soft_patch(0.934, 0.106, 0.994, 0.174, (36, 18, 52), blur=6)
        soft_patch(0.728, 0.408, 0.920, 0.500, (28, 20, 40), blur=6)

    elif fam == "marco":
        # 100% Erase Whitebeard chest cross tattoo (`x=0.638..0.701, y=0.536..0.680`) with Marco's sampled bare chest skin!
        m_skin = sample_rect(0.646, 0.505, 0.695, 0.534)
        soft_patch(0.638, 0.536, 0.701, 0.680, m_skin, blur=7, ellipse=False)

    elif fam == "doflamingo":
        # Erase Donquixote red smiley emblem
        soft_patch(0.644, 0.448, 0.702, 0.500, (28, 22, 34), blur=6)

    elif fam == "katakuri":
        # Erase "CHARLOTTE" + horned skull back emblem using adjacent jacket cloth color (works for black, crimson, AND white tea_party coat!)
        j_col = sample_rect(0.932, 0.385, 0.968, 0.445)
        soft_patch(0.780, 0.342, 0.926, 0.476, j_col, blur=10)
        # Erase skull belt buckle -> clean metallic diamond warlord plate
        soft_patch(0.726, 0.776, 0.810, 0.860, (34, 30, 48), blur=6)
        # Clean stitched pelican-eel cheek scars on Katakuri's face island!
        k_cheek_l = sample_rect(0.115, 0.700, 0.175, 0.750)
        k_cheek_r = sample_rect(0.325, 0.700, 0.385, 0.750)
        soft_patch(0.075, 0.575, 0.220, 0.695, k_cheek_l, blur=10, ellipse=False)
        soft_patch(0.290, 0.575, 0.435, 0.695, k_cheek_r, blur=10, ellipse=False)

# -------------------------------------------------------------------------
# 2. Skin-Safe & Face-Safe Original-IP Cel-Shaded Palette Transformation
# -------------------------------------------------------------------------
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
in_face_quad = (xx < 0.502) & (yy >= 0.498) & (not {is_small_aux!r})

# Adaptive character skin detector: combines standard anime peach/tan skin + match to this hero's own cheek skin!
std_skin = (
    (hue >= 8.0) & (hue <= 45.0)
    & (sat >= 0.11) & (sat <= 0.56)
    & (lum >= 0.38)
    & (rgb[..., 0] > rgb[..., 1] * 1.03)
    & (rgb[..., 1] > rgb[..., 2] * 1.02)
)
if not {is_small_aux!r}:
    cheek_ref = rgb[int(0.66*W):int(0.74*W), int(0.18*W):int(0.32*W)]
    if cheek_ref.size > 0:
        c_mean = np.median(cheek_ref.reshape(-1, 3), axis=0)
        c_dist = np.linalg.norm(rgb - c_mean[None, None, :], axis=-1)
        adap_skin = (c_dist < 0.165) & (rgb[..., 0] > rgb[..., 2] + 0.025) & (sat < 0.54) & (lum > 0.34)
        core_body_skin = (std_skin | adap_skin) & (~in_face_quad)
    else:
        core_body_skin = std_skin & (~in_face_quad)
    # Dilate confirmed bare-skin islands so cel-shaded muscle/ab/armpit shadow grooves NEVER turn black or blue!
    if np.any(core_body_skin):
        sk_pil = Image.fromarray((core_body_skin.astype(np.uint8) * 255)).filter(ImageFilter.MaxFilter(49))
        sk_dil = np.asarray(sk_pil) > 127
        cel_skin_shadow = sk_dil & (rgb[..., 0] >= rgb[..., 2] - 0.02) & (lum >= 0.11) & (sat <= 0.79)
        is_skin = core_body_skin | cel_skin_shadow | in_face_quad
    else:
        is_skin = core_body_skin | in_face_quad
else:
    is_skin = std_skin

is_ink = lum < 0.085
is_eye_white = in_face_quad & (lum > 0.85) & (sat < 0.14)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

p_col = hex_v({spec.primary_hex!r})
s_col = hex_v({spec.secondary_hex!r})
a_col = hex_v({spec.accent_hex!r})

out_rgb = rgb.copy()

face_keep = np.zeros_like(is_ink, dtype=bool)
# Special face-quadrant polish before locking `in_face_quad`:
if not {is_small_aux!r}:
    if fam == "doflamingo" and {spec.preserve_skin!r}:
        # Convert Doflamingo's yellow blonde sideburns in face quadrant to sleek silver-white!
        m_yel_sb = in_face_quad & (hue >= 42.0) & (hue <= 76.0) & (sat > 0.34)
        if np.any(m_yel_sb):
            l_sb = lum[m_yel_sb]
            out_rgb[m_yel_sb] = np.clip(np.stack([l_sb*1.08, l_sb*1.10, l_sb*1.16], axis=-1), 0.0, 1.0)
    elif fam == "magellan":
        # Convert Magellan's cyan tear-streaks on face into intimidating glowing warlord runes!
        m_tear = in_face_quad & (rgb[..., 2] > rgb[..., 0] + 0.14) & (sat > 0.25)
        if np.any(m_tear):
            l_tr = np.clip(lum[m_tear] * 1.15, 0.25, 1.0)
            out_rgb[m_tear] = np.clip(a_col[None, :] * 0.35 + hex_v({spec.glow_hex!r})[None, :] * l_tr[:, None], 0.0, 1.0)
            face_keep = face_keep | m_tear

editable = (~is_ink) & (~is_eye_white)
if {spec.preserve_skin!r}:
    editable = editable & (~is_skin)
elif not {is_small_aux!r}:
    # Elemental/Archdemon forms (`enel_amaru`, `magellan_demon` built from crisp base textures):
    # Preserve dark facial ink lines, brows, lashes, fangs & grin (`lum < 0.32` inside face quad)!
    face_lines = in_face_quad & (lum < 0.32) & (~face_keep)
    if np.any(face_lines):
        out_rgb[face_lines] = hex_v({spec.dark_hex!r})[None, :] * 0.28
    # Tint white sclera (`lum > 0.80 & sat < 0.16` inside face quad) with radiant golden-amber god glow!
    eye_glow_m = in_face_quad & (lum > 0.80) & (sat < 0.16)
    if np.any(eye_glow_m):
        out_rgb[eye_glow_m] = np.clip(0.50 * np.ones(3, dtype=np.float32) + 0.50 * a_col, 0.0, 1.0)
    face_keep = face_keep | face_lines | eye_glow_m
    editable = editable & (~face_keep)

# Protect Enel's newly painted glowing cyan-gold Astral Lightning Orb (`x=0.12..0.29, y=0.29..0.47`)!
if fam == "enel" and not {is_small_aux!r}:
    in_orb = (xx >= 0.120) & (xx <= 0.290) & (yy >= 0.295) & (yy <= 0.465)
    editable = editable & (~in_orb)

m_accent = editable & (sat > 0.34) & (hue >= 36.0) & (hue <= 74.0) & (lum > 0.36)
m_sat = editable & (~m_accent) & (sat >= 0.21)
m_neut = editable & (~m_accent) & (sat < 0.21)

def tint_region(base_rgb, mask, target_rgb, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    reg_lum = lum[mask]
    ref = max(float(np.percentile(reg_lum, 58)), 0.16)
    sh = np.clip(reg_lum / ref, 0.36, 1.34)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    base_rgb[mask] = np.clip(target_rgb[None, :] * sh[:, None], 0.0, 1.0)

if np.any(m_sat):
    h_vals = hue[m_sat]
    med_h = float(np.median(h_vals))
    dist_h = np.minimum(np.abs(hue - med_h), 360.0 - np.abs(hue - med_h))
    m_prim = m_sat & (dist_h <= 58.0)
    m_sec_sat = m_sat & (dist_h > 58.0)
    tint_region(out_rgb, m_prim, p_col, contrast=0.82)
    tint_region(out_rgb, m_sec_sat, s_col, contrast=0.82)

if np.any(m_neut):
    m_light_n = m_neut & (lum >= 0.56)
    m_dark_n = m_neut & (lum < 0.56)
    light_target = np.clip(0.66 * np.ones(3, dtype=np.float32) + 0.34 * p_col, 0.0, 1.0)
    dark_target = np.clip(0.80 * s_col + 0.04 * np.ones(3, dtype=np.float32), 0.0, 1.0)
    tint_region(out_rgb, m_light_n, light_target, contrast=0.74)
    tint_region(out_rgb, m_dark_n, dark_target, contrast=0.80)

if np.any(m_accent):
    tint_region(out_rgb, m_accent, a_col, contrast=0.85)

# Family-specific couture overrides after base palette pass:
if fam == "doflamingo" and not {is_small_aux!r}:
    # 1. Transform pink flamingo feather coat (`x < 0.502, y < 0.502`) into deep Aristocratic Blood-Crimson & Obsidian Plumes!
    m_plume = (xx < 0.502) & (yy < 0.502) & (~is_ink)
    if np.any(m_plume):
        pl_lum = lum[m_plume]
        pl_ref = max(float(np.percentile(pl_lum, 62)), 0.20)
        t_pl = np.clip((pl_lum / pl_ref - 0.42) / 0.82, 0.0, 1.0) ** 1.15
        c_obs = np.array([0.09, 0.05, 0.11], dtype=np.float32)
        c_crim = np.array([0.68, 0.07, 0.20], dtype=np.float32)
        out_rgb[m_plume] = np.clip(c_obs[None, :] * (1.0 - t_pl[:, None]) + c_crim[None, :] * t_pl[:, None], 0.0, 1.0)
    # 2. Restyle Doflamingo's pastel shirt (`x=0.50..0.66, y=0.50..0.78`) into sleek dark obsidian-crimson vampire vest!
    m_d_shirt = (xx >= 0.502) & (xx <= 0.665) & (yy >= 0.500) & (yy <= 0.780) & (~is_ink) & (lum > 0.45)
    tint_region(out_rgb, m_d_shirt, np.array([0.13, 0.11, 0.19], dtype=np.float32), contrast=0.80)
    # 3. Ensure top-right yellow hair UV island (`x>0.50, y<0.38`) becomes crisp Platinum Silver-White!
    m_d_hair = (xx >= 0.50) & (yy <= 0.38) & (~is_ink) & (sat > 0.20)
    tint_region(out_rgb, m_d_hair, np.array([0.91, 0.93, 0.97], dtype=np.float32), contrast=0.65, lift=0.06)
elif fam == "marco" and not {is_small_aux!r}:
    # Ensure Marco's jacket (`x=0.50..0.85, y=0.50..0.72` where originally purple) is crisp White-Azure Commander Coat!
    m_m_coat = (xx >= 0.50) & (xx <= 0.85) & (yy >= 0.50) & (yy <= 0.72) & (hue >= 240.0) & (hue <= 345.0) & (sat > 0.18)
    tint_region(out_rgb, m_m_coat, np.array([0.86, 0.94, 0.99], dtype=np.float32), contrast=0.72, lift=0.05)

if {spec.skin_tint_hex!r} is not None:
    tint_region(out_rgb, is_skin & (~is_ink) & (~is_eye_white) & (~face_keep), hex_v({spec.skin_tint_hex!r}), contrast=0.88)
elif {spec.preserve_skin!r}:
    m_warm_skin = is_skin & (~in_face_quad) & (~is_ink) & (~is_eye_white)
    if np.any(m_warm_skin):
        out_rgb[m_warm_skin] = np.clip(out_rgb[m_warm_skin] * np.array([1.02, 1.005, 0.99], dtype=np.float32), 0.0, 1.0)

res = np.concatenate([out_rgb, alpha], axis=-1)
out_sz = 512 if {is_small_aux!r} else 1024
Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").resize((out_sz, out_sz), Image.LANCZOS).save({dst_p!r})
""")
        new_img = kit.load_packed_image(dst_p, f"orig_{spec.key}_tex_{idx}")
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.76, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.14, float(nd.inputs["Specular IOR Level"].default_value))

    # Also restyle any non-textured solid Principled BSDF materials (outfit cloaks/fur/pauldrons/staffs)!
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        has_tex = any(n.type == "TEX_IMAGE" for n in mat.node_tree.nodes)
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        matched = None
        for ov_key, ov_tuple in spec.solid_mat_overrides.items():
            if ov_key.lower() in mat.name.lower():
                matched = ov_tuple
                break
        if matched is not None:
            col_hex, rough, met, em_str = matched
            bsdf.inputs["Base Color"].default_value = kit.hex_lin(col_hex)
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = met
            if em_str > 0.0 and "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = kit.hex_lin(col_hex)
                bsdf.inputs["Emission Strength"].default_value = em_str
        elif not has_tex and "orig_" not in mat.name.lower():
            # Generic fallback for untextured outfit accent materials
            bsdf.inputs["Base Color"].default_value = kit.hex_lin(spec.primary_hex)
            bsdf.inputs["Roughness"].default_value = 0.76
        if not mat.name.startswith("Orig_"):
            mat.name = f"Orig_{spec.key}_{mat.name}"[:60]


# =============================================================================
# Multi-Tiered 3D Shonen Spiky Hair + Forehead Bangs + Headgear + Collar/Gorget
# =============================================================================

def attach_maverick_shonen_hair(
    arm: bpy.types.Object,
    lm: dict,
    hair_mat: bpy.types.Material,
    style: str,
    prefix: str,
) -> bpy.types.Object | None:
    """Build multi-tiered 3D diamond-crescent Shonen spiky hair + parted forehead bangs + temple locks."""
    if style == "none":
        return None

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = lm["cx"]
    hw = (h_mx.x - h_mn.x) * 0.50
    hd = (h_mx.y - h_mn.y) * 0.50
    hh = h_mx.z - h_mn.z
    cy = 0.5 * (h_mn.y + h_mx.y)
    y_front = h_mn.y
    brow_z = lm["brow_z"]
    top_z = h_mx.z - hh * 0.05

    def lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector, n_sides: int = 8):
        pts = kit.catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.26)) if t < 0.26 else (wm * (1.0 - ((t - 0.26) / 0.74) ** 1.42))
            dt = dm * (0.78 + 0.22 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.85))
            ws.append(max(0.001, wt))
            ds.append(max(0.001, dt))
        kit.add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=n_sides, crescent=0.33, cap_tip=True)

    # 1. Sculpted cranium hair dome covering crown, sides & back of head (strictly above/behind face plane!)
    dome_vs = kit.add_ellipsoid(
        bm,
        Vector((cx, cy + hd * 0.14, top_z - hh * 0.14)),
        Vector((hw * 1.05, hd * 0.94, hh * 0.44)),
        u_seg=22,
        v_seg=14,
        uv_layer=uv,
    )
    safe_front_y = y_front + hd * 0.34
    min_forehead_z = brow_z + hh * 0.11
    for v in dome_vs:
        if v.co.y < safe_front_y and v.co.z < min_forehead_z:
            v.co.y = safe_front_y
        # Keep root dome high in UV (root color!)
    for f in bm.faces:
        for lp in f.loops:
            lp[uv].uv = (lp[uv].uv.x, max(0.68, lp[uv].uv.y))

    is_flame = style in ("ignis", "raijin", "amaru", "aurelius")

    # 2. Tier-1 Upper Crown Spikes (13 wild anime silhouette spikes!)
    n_crown = 13
    for i in range(n_crown):
        frac = (i / float(n_crown - 1)) * 2.0 - 1.0
        ang = frac * math.radians(92)
        sx0 = cx + math.sin(ang) * hw * 0.66
        sy0 = cy + hd * 0.04 + abs(frac) * hd * 0.20
        alt = 0.16 if (i % 2 == 0) else -0.04
        if is_flame:
            lift = hh * (0.94 - 0.18 * abs(frac) + alt)
            flare = math.sin(ang) * hw * 1.12
            back = hd * (0.52 + 0.26 * (1.0 - abs(frac)))
            lock(
                [
                    Vector((sx0, sy0, top_z - hh * 0.10)),
                    Vector((sx0 + flare * 0.48, sy0 + back * 0.32, top_z + lift * 0.54)),
                    Vector((sx0 + flare * 0.86, sy0 + back * 0.78, top_z + lift)),
                ],
                hw * 0.27,
                hw * 0.36,
                hw * 0.20,
                Vector((math.sin(ang) * 0.72, 0.36, 0.62)),
            )
        else:
            lift = hh * (0.76 - 0.16 * abs(frac) + alt)
            flare = math.sin(ang) * hw * 1.24
            back = hd * (0.76 + 0.24 * (1.0 - abs(frac)))
            lock(
                [
                    Vector((sx0, sy0, top_z - hh * 0.10)),
                    Vector((sx0 + flare * 0.56, sy0 + back * 0.44, top_z + lift * 0.60)),
                    Vector((sx0 + flare, sy0 + back, top_z + lift)),
                ],
                hw * 0.26,
                hw * 0.34,
                hw * 0.19,
                Vector((math.sin(ang) * 0.78, 0.45, 0.52)),
            )

    # 3. Tier-2 Mid-Side & Rear Swept Spikes (9 spikes giving rich layered anime volume!)
    for i in range(9):
        frac = (i / 8.0) * 2.0 - 1.0
        ang = frac * math.radians(108)
        sx0 = cx + math.sin(ang) * hw * 0.84
        sy0 = cy + hd * 0.22 + (1.0 - abs(frac)) * hd * 0.42
        z0 = top_z - hh * 0.28
        flare = math.sin(ang) * hw * 1.18
        lift = hh * (0.34 if is_flame else 0.18) * (1.1 - 0.3 * abs(frac))
        lock(
            [
                Vector((sx0, sy0, z0)),
                Vector((sx0 + flare * 0.55, sy0 + hd * 0.46, z0 + lift * 0.6)),
                Vector((sx0 + flare, sy0 + hd * 0.88, z0 + lift)),
            ],
            hw * 0.22,
            hw * 0.29,
            hw * 0.16,
            Vector((math.sin(ang) * 0.85, 0.55, 0.25)),
        )

    # 4. Sculpted Parted Upper-Forehead Bangs & Cheek-Framing Temple Wolf-Locks (never occluding eyes or visors!)
    bang_specs = [
        (-0.82, -1.02, 0.16),
        (-0.42, -0.58, 0.25),
        ( 0.44,  0.62, 0.25),
        ( 0.82,  1.02, 0.16),
    ]
    for f0, f1, z_off in bang_specs:
        p_root = Vector((cx + f0 * hw * 0.78, y_front + hd * 0.38, top_z - hh * 0.06))
        p_mid = Vector((cx + (0.5 * (f0 + f1)) * hw * 0.90, y_front + hd * 0.10, brow_z + hh * (0.28 + z_off * 0.35)))
        p_tip = Vector((cx + f1 * hw * 0.98, y_front + hd * 0.02, brow_z + hh * z_off))
        lock([p_root, p_mid, p_tip], hw * 0.17, hw * 0.22, hw * 0.12, Vector((f1 * 0.4, -1.0, 0.30)))

    # Cheek-framing temple locks outside eyes
    for s in (-1.0, 1.0):
        t_root = Vector((cx + s * hw * 0.94, y_front + hd * 0.34, top_z - hh * 0.18))
        t_mid = Vector((cx + s * hw * 1.12, y_front + hd * 0.16, brow_z - hh * 0.10))
        t_tip = Vector((cx + s * hw * 1.04, y_front + hd * 0.10, h_mn.z + hh * 0.16))
        lock([t_root, t_mid, t_tip], hw * 0.16, hw * 0.21, hw * 0.12, Vector((s * 0.9, -0.45, 0.0)))

    obj = kit.create_mesh_in_armature(f"{prefix}_ShonenHair", bm, arm, hair_mat, smooth=True)
    kit.assign_single_bone_weight(obj, lm["head_bone"])
    return obj


def attach_maverick_headgear(
    arm: bpy.types.Object,
    lm: dict,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    kind: str,
    prefix: str,
) -> list[bpy.types.Object]:
    """Attach bespoke 3D visor, aero-goggles, star diadem, or runic dragon/archdemon horns."""
    if kind == "none":
        return []
    if kind in ("aero_goggles", "star_diadem", "dragon_horns"):
        return kit.attach_headgear_crest_or_visor(arm, lm, gold_mat, glow_mat, dark_mat, kind=kind, prefix=prefix)

    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = lm["cx"]
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = (h_mx.x - h_mn.x) * 0.52
    hd = (h_mx.y - h_mn.y) * 0.52
    hh = h_mx.z - h_mn.z

    bm_g = bmesh.new()
    bm_glow = bmesh.new()
    bm_d = bmesh.new()

    if kind in ("brow_visor", "eye_visor"):
        # `brow_visor` frames forehead right above Kurogane's eyes; `eye_visor` covers Vesper's eyes!
        vz = (h_mn.z + hh * 0.74) if kind == "brow_visor" else (h_mn.z + hh * 0.56)
        v_pts = [
            Vector((cx + hw * 1.12 * math.sin(a), cy - hd * 1.13 * math.cos(a), vz + hh * 0.03 * math.cos(a * 2.0)))
            for a in (math.radians(d) for d in range(-76, 77, 12))
        ]
        kit.add_tube(bm_glow, v_pts, [hw * 0.125] * len(v_pts), n_sides=10, cap_ends=True, rx_scale=0.34, ry_scale=1.36)
        kit.add_tube(bm_g, [p + Vector((0, 0, hw * 0.115)) for p in v_pts], [hw * 0.042] * len(v_pts), n_sides=8, cap_ends=True)
        kit.add_tube(bm_d, [p - Vector((0, 0, hw * 0.105)) for p in v_pts], [hw * 0.034] * len(v_pts), n_sides=8, cap_ends=True)

    elif kind == "archdemon_horns":
        crown_z = h_mn.z + hh * 0.80
        c_pts = [Vector((cx + hw * 1.06 * math.sin(a), cy - hd * 1.05 * math.cos(a), crown_z)) for a in (math.radians(d) for d in range(-115, 116, 14))]
        kit.add_tube(bm_g, c_pts, [hw * 0.065] * len(c_pts), n_sides=8, cap_ends=True)
        kit.add_ellipsoid(bm_glow, Vector((cx, cy - hd * 1.10, crown_z + hh * 0.04)), Vector((hw * 0.17, hw * 0.08, hh * 0.13)), u_seg=12, v_seg=8)
        for s in (-1, 1):
            h_spine = kit.catmull_rom([
                Vector((cx + s * hw * 0.74, cy - hd * 0.42, crown_z + hh * 0.02)),
                Vector((cx + s * hw * 1.65, cy - hd * 0.05, crown_z + hh * 0.58)),
                Vector((cx + s * hw * 2.05, cy + hd * 0.55, crown_z + hh * 1.35)),
            ], 4)
            nh = len(h_spine)
            kit.add_tube(bm_d, h_spine, [hw * 0.26 * (1.0 - 0.88 * (i / (nh - 1))) for i in range(nh)], n_sides=10, cap_ends=True)
            kit.add_tube(bm_glow, h_spine[nh // 4 : (3 * nh) // 4], [hw * 0.19 * (1.0 - 0.5 * (i / max(1, nh // 2))) for i in range(len(h_spine[nh // 4 : (3 * nh) // 4]))], n_sides=10, cap_ends=True)

    created = []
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


def attach_pose_safe_storm_collar(
    arm: bpy.types.Object,
    lm: dict,
    main_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    prefix: str,
) -> list[bpy.types.Object]:
    """Attach wide-open V-front Sovereign Storm Collar on shoulders/clavicles (never crosses chin in pose!)."""
    fw, fh, cx = lm["fw"], lm["fh"], lm["cx"]
    np_base = lm["neck_pos"]
    rx_b = fw * 0.68
    ry_b = fw * 0.60
    h_col = fh * 0.56
    n_a, n_z = 20, 3
    a0, a1 = math.radians(-95), math.radians(95)  # Leaves 170-deg open front V-neck in `-Y`!

    bm_c = bmesh.new()
    bm_cg = bmesh.new()
    grid = []
    top_r = []
    for iz in range(n_z + 1):
        tz = iz / float(n_z)
        row = []
        for ia in range(n_a + 1):
            ang = a0 + (a1 - a0) * (ia / float(n_a))
            bw = math.cos(ang) * 0.5 + 0.5
            fl = fw * 0.22 * (tz ** 1.15)
            x = cx + (rx_b + fl) * math.sin(ang)
            y = np_base.y + (ry_b + fl) * math.cos(ang)
            z = np_base.z + (h_col * (0.68 + 0.36 * bw)) * tz
            row.append(bm_c.verts.new(Vector((x, y, z))))
            if iz == n_z:
                top_r.append(Vector((x, y, z)))
        grid.append(row)
    for iz in range(n_z):
        for ia in range(n_a):
            bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
    kit.add_tube(bm_cg, top_r, [fw * 0.036] * len(top_r), n_sides=8, cap_ends=True)

    co = kit.create_mesh_in_armature(f"{prefix}_StormCollar", bm_c, arm, main_mat, smooth=True)
    cg = kit.create_mesh_in_armature(f"{prefix}_CollarGold", bm_cg, arm, gold_mat, smooth=True)
    for o in (co, cg):
        kit.assign_single_bone_weight(o, lm["chest_bone"])
    return [co, cg]


def attach_shadow_cowl_gorget(
    arm: bpy.types.Object,
    lm: dict,
    dark_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    prefix: str,
) -> list[bpy.types.Object]:
    """Attach sculpted front armored shadow-cowl jaw guard for Morvain (Katakuri)."""
    f_mn = lm["face_min"]
    fw, fh, cx = lm["fw"], lm["fh"], lm["cx"]
    y_c = f_mn.y + fw * 0.54
    rx = fw * 0.64
    ry = fw * 0.62
    z_bot = f_mn.z - fh * 0.14
    z_top = f_mn.z + fh * 0.26  # Covers lower jaw/mouth cleanly while keeping nose bridge & eyes 100% clear!

    bm_c = bmesh.new()
    bm_g = bmesh.new()
    n_a, n_z = 18, 3
    a0, a1 = math.radians(118), math.radians(242)  # Wraps across `-Y` front lower jaw!
    grid = []
    top_pts = []
    for iz in range(n_z + 1):
        tz = iz / float(n_z)
        row = []
        for ia in range(n_a + 1):
            ang = a0 + (a1 - a0) * (ia / float(n_a))
            front_peak = max(0.0, -math.cos(ang)) ** 1.4
            fl = fw * 0.08 * tz
            x = cx + (rx + fl) * math.sin(ang)
            y = y_c + (ry + fl) * math.cos(ang)
            z = z_bot + (z_top - z_bot + fh * 0.07 * front_peak) * tz
            row.append(bm_c.verts.new(Vector((x, y, z))))
            if iz == n_z:
                top_pts.append(Vector((x, y, z)))
        grid.append(row)
    for iz in range(n_z):
        for ia in range(n_a):
            bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
    kit.add_tube(bm_g, top_pts, [fw * 0.032] * len(top_pts), n_sides=8, cap_ends=True)

    o_c = kit.create_mesh_in_armature(f"{prefix}_ShadowCowl", bm_c, arm, dark_mat, smooth=True)
    o_g = kit.create_mesh_in_armature(f"{prefix}_ShadowCowlTrim", bm_g, arm, gold_mat, smooth=True)
    for o in (o_c, o_g):
        kit.assign_single_bone_weight(o, lm["head_bone"])
    return [o_c, o_g]


# =============================================================================
# Scale-Safe & Weapon-Immune Cycles Viral Anime Portrait Renderer (512x640 JPEG)
# =============================================================================

def render_maverick_viral_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    work_dir: str | None = None,
) -> None:
    """Render 512x640 Cycles portrait framed squarely on the posed anime face, hair, collar & bust.

    100% immune to long spears/nodachis/staffs triggering quadruped zoom-out or cm-unit rigs!
    """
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

    # Normalize cm-scaled armatures (like Katakuri 0.01) in the temporary render scene!
    if arm is not None:
        normalize_rig_world_scale(arm)
        if bpy.data.actions:
            idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            sc.frame_set(int(0.5 * (idle_act.frame_range[0] + idle_act.frame_range[1])))
    bpy.context.view_layer.update()

    # Determine posed head forward direction so camera ALWAYS faces hero's charismatic 3/4 front!
    fwd_xy = Vector((0.0, -1.0, 0.0))
    posed_head_p = None
    if arm is not None:
        head_bn = kit.find_bone_name(arm, ["Head_Face", "Head", "head_0"])
        pb = arm.pose.bones.get(head_bn)
        if pb is not None:
            posed_m = arm.matrix_world @ pb.matrix
            rest_m = arm.matrix_world @ pb.bone.matrix_local
            posed_head_p = posed_m.to_translation()
            r_delta = posed_m.to_3x3() @ rest_m.to_3x3().inverted()
            f3 = r_delta @ Vector((0.0, -1.0, 0.0))
            f_xy = Vector((f3.x, f3.y, 0.0))
            if f_xy.length > 0.15:
                fwd_xy = f_xy.normalized()

    dg = bpy.context.evaluated_depsgraph_get()
    all_meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    # Exclude handheld polearms/swords (`weapon*`, `spear*`, `staff*`) from camera bbox so framing stays tight on hero!
    body_meshes = [
        o for o in all_meshes
        if not any(w in (o.name + " " + o.data.name).lower() for w in ("weapon", "spear", "staff"))
    ] or all_meshes

    pts: list[Vector] = []
    head_gear_pts: list[Vector] = []
    for o in body_meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        opts = [mw @ v.co for v in me.vertices]
        pts.extend(opts)
        nl = (o.name + " " + o.data.name).lower()
        if any(k in nl for k in ("face", "shonenhair", "headgold", "headglow", "headdark", "hair")):
            head_gear_pts.extend(opts)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    H_char = max(0.5, mx.z - mn.z)

    # Top of head/hair/horns (prefer actual head+hair+horns top over high back drums!)
    top_z = max(p.z for p in head_gear_pts) if head_gear_pts else mx.z
    if posed_head_p is not None:
        hx, hy = posed_head_p.x, posed_head_p.y
        # Target sits slightly below chin/upper-collar so face, hair/horns, shoulders & collar fill the 4:5 card!
        head_top_span = max(H_char * 0.14, top_z - posed_head_p.z)
        tgt = Vector((hx, hy, top_z - max(H_char * 0.21, head_top_span * 1.35)))
    else:
        cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)
        tgt = Vector((cx, cy, top_z - H_char * 0.22))

    bust_span = max(H_char * 0.52, (top_z - tgt.z) * 2.25)
    dist = bust_span * 1.54

    # Slight 13-degree 3/4 heroic angle relative to `fwd_xy`
    right_xy = Vector((-fwd_xy.y, fwd_xy.x, 0.0)).normalized()
    cam_dir = (fwd_xy * 0.974 - right_xy * 0.225).normalized()
    loc = tgt + cam_dir * dist + Vector((0.0, 0.0, H_char * 0.02))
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
    sc.render.resolution_x = 640
    sc.render.resolution_y = 800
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
    add_light("Key",     tgt + (fwd_xy * 1.15 - right_xy * 0.75) * dist + Vector((0, 0, H_char * 0.45)), 198.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + (fwd_xy * 0.85 + right_xy * 0.95) * dist + Vector((0, 0, H_char * 0.12)),  96.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + (-fwd_xy * 0.95 + right_xy * 0.65) * dist + Vector((0, 0, H_char * 0.42)), 215.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + (-fwd_xy * 0.85 - right_xy * 0.70) * dist + Vector((0, 0, H_char * 0.32)), 170.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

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

PW, PH = 640, 800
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
    if y_min > int(PH * 0.14) or y_min < int(PH * 0.01):
        shift_y = int(PH * 0.05) - y_min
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
# Single Maverick Build & Full 19-Model Batch Runner
# =============================================================================

def build_one_maverick(spec: MaverickSpec) -> tuple[str, str, int]:
    t0 = time.time()
    model_work = os.path.join(WORK_DIR, spec.key)
    os.makedirs(model_work, exist_ok=True)

    src_glb = kit.resolve_source_glb(spec.src_filename, is_outfit=spec.is_outfit)
    out_glb = os.path.join(ROOT_DIR, spec.out_glb_rel)
    out_portrait = os.path.join(ROOT_DIR, spec.out_portrait_rel)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_glb)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # 1. Normalize cm-unit rigs (Katakuri) to meters during build
    saved_scale = normalize_rig_world_scale(arm)

    # 2. Surgically strip copyrighted props/meshes & measure exact face-anchored landmarks
    face_obj = strip_copyright_meshes_for_spec(spec, arm)
    lm = measure_true_hero_landmarks(arm, face_obj)

    # 3. Paint 2048->1024 copyright-clean Original-IP cel textures & solid outfit overrides
    paint_maverick_textures(spec, model_work)

    # 4. Create bespoke Original-IP materials for hair, headgear, collar, halo & `#141020` outlines
    prefix = f"Orig_{spec.key}"
    hair_png = os.path.join(model_work, f"orig_{spec.key}_hair.png")
    kit.paint_hair_gradient_texture(hair_png, spec.hair_root_hex, spec.hair_tip_hex, halo_hex=spec.glow_hex)
    hair_mat = kit.make_tex_mat(f"{prefix}_HairMat", hair_png, f"orig_{spec.key}_hair_img", roughness=0.86, specular=0.09)
    collar_mat = kit.make_solid_mat(f"{prefix}_CollarMat", spec.collar_hex, roughness=0.76, specular=0.14, double_sided=True)
    gold_mat = kit.make_solid_mat(f"{prefix}_GoldMat", spec.gold_hex, roughness=0.30, metallic=0.82, specular=0.50)
    glow_mat = kit.make_solid_mat(
        f"{prefix}_GlowMat",
        spec.glow_hex,
        roughness=0.22,
        specular=0.45,
        emission_hex=spec.glow_hex,
        emission_strength=2.1,
    )
    dark_mat = kit.make_solid_mat(f"{prefix}_DarkMat", spec.dark_hex, roughness=0.66, specular=0.20, double_sided=True)
    outline_mat = kit.make_solid_mat(f"{prefix}_OutlineMat", OUTLINE_HEX, roughness=1.0, specular=0.0, backface_culling=True)

    # 5. Attach rigged 3D Original-IP Shonen spiky hair, visor/diadem/horns, collar, gorget & elemental halo!
    if spec.family == "katakuri":
        # Unify Katakuri's base spiky hair mesh (`hair_pl_katakuri*`) with his new Silver-Crimson `hair_mat`!
        for mo in bpy.data.objects:
            if mo.type == "MESH" and "hair_pl_katakuri" in (mo.name + " " + mo.data.name).lower():
                mo.data.materials.clear()
                mo.data.materials.append(hair_mat)
    attach_maverick_shonen_hair(arm, lm, hair_mat, style=spec.hair_style, prefix=prefix)
    attach_maverick_headgear(arm, lm, gold_mat, glow_mat, dark_mat, kind=spec.headgear_kind, prefix=prefix)

    # Skip extra storm collar only on `law_punk_hazard_coat` which already wears a full wrap-around winter fur collar!
    if spec.key != "law_punk_hazard_coat":
        attach_pose_safe_storm_collar(arm, lm, collar_mat, gold_mat, prefix=prefix)

    if spec.halo_kind == "dual_storm":
        kit.attach_sovereign_collar_and_halo(arm, lm, collar_mat, gold_mat, glow_mat, add_collar=False, halo_kind="thunder_ring", prefix=prefix)
        kit.attach_sovereign_collar_and_halo(arm, lm, collar_mat, gold_mat, glow_mat, add_collar=False, halo_kind="solar_ribbon", prefix=f"{prefix}_Sub")
    elif spec.halo_kind == "dual_demon":
        kit.attach_sovereign_collar_and_halo(arm, lm, collar_mat, gold_mat, glow_mat, add_collar=False, halo_kind="star_crest", prefix=prefix)
        kit.attach_sovereign_collar_and_halo(arm, lm, collar_mat, gold_mat, glow_mat, add_collar=False, halo_kind="solar_ribbon", prefix=f"{prefix}_Sub")
    else:
        kit.attach_sovereign_collar_and_halo(arm, lm, collar_mat, gold_mat, glow_mat, add_collar=False, halo_kind=spec.halo_kind, prefix=prefix)

    if spec.cowl_gorget:
        attach_shadow_cowl_gorget(arm, lm, dark_mat, gold_mat, prefix=prefix)

    # 6. Add crisp `#141020` inverted-hull manga ink outlines proportional to true character height!
    thick_m = max(0.0022, lm["human_height"] * 0.00125)
    eye_cut_z = lm["face_min"].z + lm["fh"] * 0.36
    front_cut_y = lm["face_min"].y + lm["fw"] * 0.45

    target_meshes = [o for o in list(bpy.data.objects) if o.type == "MESH" and "outline" not in o.name.lower()]
    for mo in target_meshes:
        if mo == face_obj:
            # Outline jawline/ears cleanly while skipping eye & mouth decal planes!
            kit.add_inverted_hull_outline(
                mo,
                thick_m * 0.68,
                outline_mat,
                arm,
                vert_filter=lambda w, _v, ez=eye_cut_z, fy=front_cut_y: (w.z < ez) or (w.y > fy),
                max_polys=12000,
            )
        else:
            kit.add_inverted_hull_outline(mo, thick_m, outline_mat, arm, max_polys=12000)

    # 7. Restore original root transform (for Katakuri 0.01 compatibility) & export rigged Draco WebP GLB!
    restore_rig_world_scale(saved_scale)
    sz_bytes = kit.export_rigged_glb(arm, out_glb)

    # 8. Render viral 512x640 Cycles portrait (`samples=18`) from the exported `.glb`!
    render_maverick_viral_portrait(
        out_glb,
        out_portrait,
        accent_hex=spec.portrait_accent,
        secondary_hex=spec.portrait_secondary,
        samples=18,
        work_dir=model_work,
    )

    dt = time.time() - t0
    stamp_p = os.path.join(model_work, "done_v2.stamp")
    with open(stamp_p, "w", encoding="utf-8") as sf:
        sf.write(f"{sz_bytes}\n")
    print(f"[v5_mavericks] OK {spec.key:26s} -> GLB {sz_bytes // 1024:4d} KB | Portrait {os.path.getsize(out_portrait) // 1024:3d} KB ({dt:.1f}s)", flush=True)
    return out_glb, out_portrait, sz_bytes


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    only_keys: set[str] | None = None
    resume = False
    for arg in sys.argv:
        if arg.startswith("--only="):
            only_keys = {k.strip() for k in arg.split("=", 1)[1].split(",") if k.strip()}
        elif arg == "--resume":
            resume = True

    t_all = time.time()
    built = 0
    for spec in SPECS:
        if only_keys is not None and spec.key not in only_keys:
            continue
        stamp_p = os.path.join(WORK_DIR, spec.key, "done_v2.stamp")
        out_glb = os.path.join(ROOT_DIR, spec.out_glb_rel)
        out_portrait = os.path.join(ROOT_DIR, spec.out_portrait_rel)
        if resume and os.path.exists(stamp_p) and os.path.exists(out_glb) and os.path.exists(out_portrait):
            print(f"[v5_mavericks] SKIP (already v2 done) {spec.key}", flush=True)
            continue
        build_one_maverick(spec)
        built += 1

    qa_items = [(spec.key, os.path.join(ROOT_DIR, spec.out_portrait_rel)) for spec in SPECS]
    kit.compose_portrait_qa_grid(qa_items, QA_GRID_PNG, cols=5)
    print(f"\n[v5_mavericks] Finished {built} model(s) in {time.time() - t_all:.1f}s -> QA Grid: {QA_GRID_PNG}")


if __name__ == "__main__":
    main()
