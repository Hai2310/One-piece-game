#!/usr/bin/env python3
"""Studio v7 Pilot Showcase — Sculpt & Render 8 Diverse Flagship Archetypes in Combat `Idle` Pose + Face Closeup!

Covers every major rig scale (`0.03m` .. `2.4m`), facing (`-Y` and `+Y`), gender/species archetype
(`male`, `female`, `kitsune_spirit`), hairstyle (`shonen_wolf_spikes`, `marshal_swept_back`,
`warlord_wild_mane`, `heroine_long_flowing`), and upper-body class silhouette (`dragon_warlord_plate`,
`cyber_exo_harness`, `samurai_ronin_haramaki`, `paladin_winged_cuirass`, `valkyrie_corset_mantle`,
`kitsune_shawl_collar`, `vanguard_open_coat`)!
"""

from __future__ import annotations

import os
import sys

import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v7_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v7_pilot_showcase"
QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v7_pilot_8_archetypes.png"


def build_pilot_hero(src_glb_name: str, out_glb_rel: str, prefix: str, is_outfit: bool, cfg: dict) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    src_path = v7.resolve_source_glb(src_glb_name, is_outfit=is_outfit)
    out_glb = v7.assert_safe_out(os.path.join(v7.ROOT_DIR, out_glb_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v7.discover_v7_landmarks(arm)

    v7.strip_canon_head_and_props(arm, lm, extra_remove_obj_names=cfg.get("extra_remove", ()))

    if cfg.get("taper_torso"):
        wt, ct = cfg["taper_torso"]
        v7.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)

    if cfg.get("wipe_patterns"):
        v7.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", False),
        )
    else:
        v7.restyle_scene_textures(
            os.path.join(WORK_DIR, prefix),
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            skin_tint_hex=cfg.get("skin_tint_hex"),
            preserve_skin=cfg.get("preserve_skin", True),
            erase_boxes_uv=cfg.get("erase_boxes_uv"),
        )

    v7.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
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
        mark_hex=cfg.get("mark_hex", "#ef4444"),
        hair_style=cfg.get("hair_style", "shonen_wolf_spikes"),
        hair_root_hex=cfg.get("hair_root_hex", "#141826"),
        hair_tip_hex=cfg.get("hair_tip_hex", "#dc2626"),
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["secondary_hex"],
        beard_style=cfg.get("beard_style", "none"),
    )

    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg.get("cuirass_style", "astral_plate"),
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=cfg.get("add_storm_collar", True),
        work_dir=WORK_DIR,
    )

    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["primary_hex"],
        belt_hex=cfg["secondary_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.24),
        work_dir=WORK_DIR,
    )

    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg["secondary_hex"],
        accent_hex=cfg["primary_hex"],
        trim_hex=cfg["accent_hex"],
        add_bracers=cfg.get("add_bracers", True),
        add_greaves=cfg.get("add_greaves", True),
        bladed_fins=cfg.get("bladed_fins", False),
        work_dir=WORK_DIR,
    )

    if cfg.get("weapon_kind"):
        v7.reshape_canon_weapon_into_astral_arm(
            arm,
            lm,
            prefix,
            blade_hex=cfg["glow_hex"],
            gold_hex=cfg["accent_hex"],
            dark_hex=cfg["secondary_hex"],
            kind=cfg["weapon_kind"],
            delete_old_weapon_mesh=cfg.get("delete_old_weapon", False),
        )

    out_mat = v7.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        v7.add_v7_outline(mo, out_mat, arm, lm["height"])

    sz = v7.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_v7_{prefix}.png")
    v7.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True)
    print(f"[Studio v7 Pilot] {out_glb_rel} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (cfg["label"], qa_png)


def main() -> None:
    cards: list[tuple[str, str]] = []

    # 1. Kaelen Storm-Titan T4 (`luffy_gear4_boundman.glb`)
    cards.append(build_pilot_hero(
        "luffy_gear4_boundman.glb",
        "public/models/heroes_orig/luffy_gear4_boundman.glb",
        "Kaelen_StormTitan_T4",
        False,
        {
            "label": "1. Kaelen (Storm-Titan T4)",
            "extra_remove": ("object_9", "object_12", "object_13", "object_22", "nuno", "hat"),
            "taper_torso": (0.56, 0.82),
            "primary_hex": "#b91c1c",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#1e293b",
            "glow_hex": "#38bdf8",
            "preserve_skin": False,
            "wipe_patterns": True,
            "jaw_width": 1.04,
            "eye_hex": "#f59e0b",
            "pupil_style": "ringed",
            "expression": "fierce_grin",
            "mark_kind": "star_cheek",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#1e1b4b",
            "hair_tip_hex": "#f59e0b",
            "headgear": "cyber_visor",
            "cuirass_style": "dragon_warlord_plate",
            "bladed_fins": True,
        },
    ))

    # 2. Kaelen Crimson-Viper T4 (`luffy_gear4_snakeman.glb`)
    cards.append(build_pilot_hero(
        "luffy_gear4_snakeman.glb",
        "public/models/heroes_orig/luffy_gear4_snakeman.glb",
        "Kaelen_CrimsonViper_T4",
        False,
        {
            "label": "2. Kaelen (Crimson-Viper T4)",
            "extra_remove": ("object_9", "object_12", "object_13", "hat"),
            "primary_hex": "#e11d48",
            "secondary_hex": "#0f172a",
            "accent_hex": "#c084fc",
            "cuirass_hex": "#1e1b4b",
            "glow_hex": "#f43f5e",
            "preserve_skin": False,
            "wipe_patterns": True,
            "jaw_width": 0.98,
            "eye_hex": "#f43f5e",
            "expression": "smirk",
            "mark_kind": "lightning_cheek",
            "mark_hex": "#f43f5e",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#1e1b4b",
            "hair_tip_hex": "#fb7185",
            "headgear": "cyber_visor",
            "cuirass_style": "cyber_exo_harness",
            "bladed_fins": True,
        },
    ))

    # 3. Raizen Tri-Blade Kensai (`zoro_fishman.glb`)
    cards.append(build_pilot_hero(
        "zoro_fishman.glb",
        "public/models/heroes_orig/zoro_fishman.glb",
        "Raizen_TriBlade",
        False,
        {
            "label": "3. Raizen (Samurai Haramaki)",
            "primary_hex": "#059669",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#064e3b",
            "glow_hex": "#34d399",
            "preserve_skin": True,
            "jaw_width": 1.03,
            "eye_hex": "#10b981",
            "expression": "stern",
            "mark_kind": "eye_slash",
            "mark_hex": "#34d399",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#0f172a",
            "hair_tip_hex": "#10b981",
            "headgear": "none",
            "cuirass_style": "samurai_ronin_haramaki",
            "skirt_len_ratio": 0.26,
        },
    ))

    # 4. Auron Zenith Paladin (`sengoku_base.glb` — 0.030m rig, tests Marshal Swept-Back 360 Hair & Winged Cuirass!)
    cards.append(build_pilot_hero(
        "sengoku_base.glb",
        "public/models/heroes_orig/sengoku_base.glb",
        "Auron_ZenithPaladin",
        False,
        {
            "label": "4. Auron (Paladin Winged Plate)",
            "primary_hex": "#1d4ed8",
            "secondary_hex": "#f8fafc",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#f1f5f9",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "wipe_patterns": True,
            "jaw_width": 1.08,
            "eye_hex": "#38bdf8",
            "expression": "stern",
            "mark_kind": "forehead_diamond",
            "mark_hex": "#f59e0b",
            "hair_style": "marshal_swept_back",
            "hair_root_hex": "#b45309",
            "hair_tip_hex": "#fde047",
            "headgear": "paladin_wings",
            "cuirass_style": "paladin_winged_cuirass",
            "skirt_len_ratio": 0.24,
        },
    ))

    # 5. Lyra Storm-Weaver Valkyrie (`nami_storm.glb` — tests Female Face + Hime Hair + Valkyrie Mantle & Sleek Boots!)
    cards.append(build_pilot_hero(
        "nami_storm.glb",
        "public/models/heroes_orig/nami_storm.glb",
        "Lyra_StormValkyrie",
        False,
        {
            "label": "5. Lyra (Valkyrie Storm-Weaver)",
            "archetype": "female",
            "primary_hex": "#2563eb",
            "secondary_hex": "#0f172a",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#1d4ed8",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "eye_hex": "#38bdf8",
            "lip_hex": "#fb7185",
            "skin_mode": "porcelain_rose",
            "mark_kind": "forehead_diamond",
            "hair_style": "heroine_long_flowing",
            "hair_root_hex": "#6d28d9",
            "hair_tip_hex": "#f472b6",
            "headgear": "star_diadem",
            "cuirass_style": "valkyrie_corset_mantle",
            "skirt_len_ratio": 0.20,
        },
    ))

    # 6. Drakonis Dragon-Emperor (`kaido_base.glb` — tests Dragon-Scale V-Taper Plate + Wild Mane + Star Halberd!)
    cards.append(build_pilot_hero(
        "kaido_base.glb",
        "public/models/heroes_orig/kaido_base.glb",
        "Drakonis_DragonEmperor",
        False,
        {
            "label": "6. Drakonis (Dragon Warlord)",
            "extra_remove": ("object_10", "object_11"),
            "primary_hex": "#0284c7",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#0f172a",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "wipe_patterns": True,
            "jaw_width": 1.15,
            "eye_hex": "#f59e0b",
            "pupil_style": "dragon_slit",
            "expression": "stern",
            "mark_kind": "dragon_scales",
            "mark_hex": "#38bdf8",
            "hair_style": "warlord_wild_mane",
            "hair_root_hex": "#cbd5e1",
            "hair_tip_hex": "#38bdf8",
            "headgear": "dragon_horns",
            "cuirass_style": "dragon_warlord_plate",
            "skirt_len_ratio": 0.26,
            "weapon_kind": "star_halberd",
            "delete_old_weapon": True,
        },
    ))

    # 7. Aurelion Supreme Sovereign (`roger_king.glb` — +Y facing, 0.030m rig, preserves `wuqi_bone01_076` cutlass!)
    cards.append(build_pilot_hero(
        "roger_king.glb",
        "public/models/heroes_orig/roger_king.glb",
        "Aurelion_SupremeSovereign",
        False,
        {
            "label": "7. Aurelion (+Y Sovereign Coat)",
            "primary_hex": "#b91c1c",
            "secondary_hex": "#0f172a",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#7f1d1d",
            "glow_hex": "#f59e0b",
            "preserve_skin": True,
            "wipe_patterns": True,
            "jaw_width": 1.08,
            "eye_hex": "#f59e0b",
            "expression": "fierce_grin",
            "mark_kind": "forehead_diamond",
            "mark_hex": "#fbbf24",
            "hair_style": "warlord_wild_mane",
            "hair_root_hex": "#111827",
            "hair_tip_hex": "#dc2626",
            "headgear": "paladin_wings",
            "beard_style": "regal_knight_beard",
            "cuirass_style": "vanguard_open_coat",
            "skirt_len_ratio": 0.24,
        },
    ))

    # 8. Poko Kitsune Spirit-Alchemist (`chopper_base.glb` — tests Kitsune Jewel Eyes + Explorer Capelet, NO tummy barrel!)
    cards.append(build_pilot_hero(
        "chopper_base.glb",
        "public/models/heroes_orig/chopper_base.glb",
        "Poko_Alchemist",
        False,
        {
            "label": "8. Poko (Kitsune Alchemist)",
            "archetype": "kitsune_spirit",
            "primary_hex": "#0284c7",
            "secondary_hex": "#1e293b",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#0284c7",
            "glow_hex": "#38bdf8",
            "preserve_skin": False,
            "wipe_patterns": True,
            "eye_hex": "#0ea5e9",
            "hair_tip_hex": "#38bdf8",
            "headgear": "star_diadem",
            "cuirass_style": "kitsune_shawl_collar",
            "skirt_len_ratio": 0.0,
            "add_bracers": False,
            "add_greaves": False,
        },
    ))

    v7.compose_portrait_qa_grid(cards, QA_GRID, cols=4)
    print(f"[Studio v7 Pilot] Wrote 8-hero contact sheet -> {QA_GRID}")


if __name__ == "__main__":
    main()
