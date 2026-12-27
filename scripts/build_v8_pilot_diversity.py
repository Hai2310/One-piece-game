#!/usr/bin/env python3
"""Studio v8 Pilot Diversity Verification — 8 Maximally Distinct 3D Faces, Ages, Beards, Haircuts & Ref3D Keyframes!"""

from __future__ import annotations

import os
import sys

import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v8_kit as v8  # noqa: E402
from build_v7_batch_emperors import sculpt_astralia_valkyrie_silhouette  # noqa: E402

WORK_DIR = "/tmp/v8_pilot_diversity"
QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v8_pilot_8_diverse_faces.png"


def build_pilot(src_glb: str, out_rel: str, prefix: str, cfg: dict) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    src_path = v8.resolve_source_glb(src_glb, is_outfit=False)
    out_glb = v8.assert_safe_out(os.path.join(v8.ROOT_DIR, out_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v8.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v8.discover_v8_landmarks(arm)

    v8.strip_canon_head_and_props(arm, lm, extra_remove_obj_names=cfg.get("extra_remove", ()))

    if cfg.get("taper_torso"):
        wt, ct = cfg["taper_torso"]
        v8.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)
    if cfg.get("astralia_sculpt"):
        sculpt_astralia_valkyrie_silhouette(arm, lm)

    if cfg.get("wipe_patterns"):
        v8.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", True),
        )
    else:
        v8.restyle_scene_textures(
            os.path.join(WORK_DIR, prefix),
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", True),
        )

    v8.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype=cfg.get("archetype", "male"),
        gold_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["secondary_hex"],
    )

    v8.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg["cuirass_style"],
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=cfg.get("add_storm_collar", True),
        work_dir=WORK_DIR,
    )

    v8.attach_3d_waist_tassets_and_battle_skirt(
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

    v8.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg["secondary_hex"],
        accent_hex=cfg["primary_hex"],
        trim_hex=cfg["accent_hex"],
        add_bracers=cfg.get("add_bracers", True),
        add_greaves=cfg.get("add_greaves", True),
        work_dir=WORK_DIR,
    )

    if cfg.get("weapon_kind"):
        v8.reshape_canon_weapon_into_astral_arm(
            arm,
            lm,
            prefix,
            blade_hex=cfg["glow_hex"],
            gold_hex=cfg["accent_hex"],
            dark_hex=cfg["secondary_hex"],
            kind=cfg["weapon_kind"],
            delete_old_weapon_mesh=cfg.get("delete_old_weapon", False),
        )

    out_mat = v8.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        v8.add_v8_outline(mo, out_mat, arm, lm["height"])

    sz = v8.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_v8_{prefix}.png")
    v8.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True, also_save_ref3d=True)
    print(f"[Studio v8 Pilot] {out_rel} ({sz/1024:.0f} KB) -> ref3d={v8.glb_to_ref3d_path(out_glb)}")
    return (cfg["label"], qa_png)


def main() -> None:
    cards: list[tuple[str, str]] = []

    # 1. Ignis (`ace_flame.glb` — Wildfire Brawler, sun-bronze, vermilion-orange wild flame mane, crimson-gold dragon vest!)
    cards.append(build_pilot("ace_flame.glb", "public/models/heroes_orig/ace_flame.glb", "Ignis_SolarMaverick", {
        "label": "1. Ignis (Flame Mane Brawler)",
        "extra_remove": ("hat", "necklace", "bead", "knife", "dagger"),
        "primary_hex": "#b91c1c", "secondary_hex": "#1c1917", "accent_hex": "#f59e0b",
        "cuirass_hex": "#991b1b", "glow_hex": "#fb923c", "cuirass_style": "dragon_warlord_plate",
        "wipe_patterns": True, "preserve_skin": True,
    }))

    # 2. Morvain (`katakuri_mochi.glb` — Split Crimson/White Ponytail + Oni Fang Mask + Dark-Gold Warlord Plate!)
    cards.append(build_pilot("katakuri_mochi.glb", "public/models/heroes_orig/katakuri_mochi.glb", "Morvain_ForesightLancer", {
        "label": "2. Morvain (Split Hair + Oni Mask)",
        "extra_remove": ("scarf", "eri", "muffler"),
        "primary_hex": "#7f1d1d", "secondary_hex": "#18181b", "accent_hex": "#f59e0b",
        "cuirass_hex": "#1e1b2e", "glow_hex": "#ef4444", "cuirass_style": "dragon_warlord_plate",
        "wipe_patterns": True, "preserve_skin": True, "weapon_kind": "star_halberd", "delete_old_weapon": True,
    }))

    # 3. Seijuro (`fujitora_gravity.glb` — Mature Silver-Bearded Blind Sword-Saint + Silver Ponytail + Purple Haramaki!)
    cards.append(build_pilot("fujitora_gravity.glb", "public/models/heroes_orig/fujitora_gravity.glb", "Seijuro_GravityKensai", {
        "label": "3. Seijuro (Silver Beard + Blindfold)",
        "primary_hex": "#581c87", "secondary_hex": "#1e1b4b", "accent_hex": "#fbbf24",
        "cuirass_hex": "#3b0764", "glow_hex": "#c084fc", "cuirass_style": "samurai_ronin_haramaki",
        "add_bracers": False, "add_greaves": False, "skirt_len_ratio": 0.18,
    }))

    # 4. Astralia (`bigmom_soul.glb` — Gothic Silver-Magenta Valkyrie-Empress + Golden Winged Crown!)
    cards.append(build_pilot("bigmom_soul.glb", "public/models/heroes_orig/bigmom_soul.glb", "Astralia_EclipseEmpress", {
        "label": "4. Astralia (Gothic Eclipse Empress)",
        "archetype": "female", "extra_remove": ("hat", "napoleon", "bicorne"),
        "taper_torso": (0.52, 0.74), "astralia_sculpt": True,
        "primary_hex": "#4c1d95", "secondary_hex": "#0f0720", "accent_hex": "#fbbf24",
        "cuirass_hex": "#1e1b4b", "glow_hex": "#e879f9", "cuirass_style": "valkyrie_corset_mantle",
        "wipe_patterns": True, "preserve_skin": True, "skirt_len_ratio": 0.28,
    }))

    # 5. Titanus (`garp_fist.glb` — Grizzled Old Veteran + Full Sculpted 3D White Patriarch Beard + Cropped Iron Hair!)
    cards.append(build_pilot("garp_fist.glb", "public/models/heroes_orig/garp_fist.glb", "Titanus_GalaxyFist", {
        "label": "5. Titanus (Grizzled Veteran Beard)",
        "primary_hex": "#991b1b", "secondary_hex": "#0f172a", "accent_hex": "#fbbf24",
        "cuirass_hex": "#1e293b", "glow_hex": "#60a5fa", "cuirass_style": "paladin_winged_cuirass",
        "wipe_patterns": True, "preserve_skin": True,
    }))

    # 6. Malphas (`blackbeard_yonko.glb` — Dark-Sclera Fanged Void Tyrant + Pointed Dark-Lord Beard!)
    cards.append(build_pilot("blackbeard_yonko.glb", "public/models/heroes_orig/blackbeard_yonko.glb", "Malphas_VoidTyrant", {
        "label": "6. Malphas (Dark-Sclera Fanged Tyrant)",
        "extra_remove": ("hat", "tricorne", "pistol", "gun"),
        "taper_torso": (0.62, 0.84),
        "primary_hex": "#581c87", "secondary_hex": "#090514", "accent_hex": "#f59e0b",
        "cuirass_hex": "#181028", "glow_hex": "#a855f7", "cuirass_style": "dragon_warlord_plate",
        "wipe_patterns": True, "preserve_skin": True,
    }))

    # 7. Lyra (`nami_storm.glb` — Sunset-Tangerine Twin-Tails + Bright Heart-Shaped Valkyrie Face!)
    cards.append(build_pilot("nami_storm.glb", "public/models/heroes_orig/nami_storm.glb", "Lyra_StormValkyrie", {
        "label": "7. Lyra (Sunset Twin-Tails Valkyrie)",
        "archetype": "female",
        "primary_hex": "#1d4ed8", "secondary_hex": "#0f172a", "accent_hex": "#fbbf24",
        "cuirass_hex": "#2563eb", "glow_hex": "#38bdf8", "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
    }))

    # 8. Veyron (`sanji_fishman.glb` — Honey-Champagne Blonde Wavy Cavalier Bob + Fox-Eye Bishonen!)
    cards.append(build_pilot("sanji_fishman.glb", "public/models/heroes_orig/sanji_fishman.glb", "Veyron_SkyChevalier", {
        "label": "8. Veyron (Blonde Cavalier Bishonen)",
        "extra_remove": ("cigarette", "cigar", "tabako", "smoke"),
        "primary_hex": "#1e3a8a", "secondary_hex": "#0f172a", "accent_hex": "#fbbf24",
        "cuirass_hex": "#172554", "glow_hex": "#38bdf8", "cuirass_style": "vanguard_open_coat",
    }))

    v8.compose_portrait_qa_grid(cards, QA_GRID, cols=4)
    print(f"[Studio v8 Pilot] Wrote 8-hero diversity sheet -> {QA_GRID}")


if __name__ == "__main__":
    main()
