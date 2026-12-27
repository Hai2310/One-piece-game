#!/usr/bin/env python3
"""Studio v6 — Complete Redesign of Kaelen Tier-4 Forms (`luffy_gear4_boundman`, `luffy_gear4_snakeman`),
Kaelen Solaria Gladiator Outfit (`luffy_lucy_dressrosa_v3`), plus Pilot Validation on `Drakonis` (`kaido_base`).
"""

from __future__ import annotations

import os
import sys

import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v6_kit as v6  # noqa: E402

WORK_DIR = "/tmp/v6_kaelen_tier4_pilot"
QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_kaelen_tier4_and_drakonis.png"


def build_one(
    src_glb_name: str,
    out_glb_rel: str,
    prefix: str,
    is_outfit: bool,
    cfg: dict,
) -> tuple[str, str]:
    os.makedirs(WORK_DIR, exist_ok=True)
    src_path = v6.resolve_source_glb(src_glb_name, is_outfit=is_outfit)
    out_glb = v6.assert_safe_out(os.path.join(v6.ROOT_DIR, out_glb_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v6.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v6.discover_v6_landmarks(arm)

    # 1. Strip canon head, face, hair, straw hat, whiskers, sashes/medals!
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=cfg.get("extra_remove", ()),
    )

    # 2. Optional torso V-taper sculpt (eliminates Boundman's bloated round belly!)
    if cfg.get("taper_torso"):
        wt, ct = cfg["taper_torso"]
        v6.taper_bloated_torso_mesh(arm, lm, waist_taper=wt, chest_taper=ct)

    # 3. Repaint remaining body/arm/coat textures
    if cfg.get("wipe_patterns"):
        v6.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", False),
        )
    else:
        v6.restyle_scene_textures(
            os.path.join(WORK_DIR, prefix),
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            skin_tint_hex=cfg.get("skin_tint_hex"),
            preserve_skin=cfg.get("preserve_skin", True),
            erase_boxes_uv=cfg.get("erase_boxes_uv"),
        )

    # 4. Graft Original-IP 3D Sculpted Anime Head + Hairstyle + Headgear
    v6.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype=cfg.get("archetype", "male"),
        jaw_width=cfg.get("jaw_width", 1.0),
        eye_hex=cfg["eye_hex"],
        brow_hex=cfg.get("brow_hex", "#111827"),
        skin_mode=cfg.get("skin_mode", "warm_peach"),
        skin_hex_fallback=cfg.get("skin_hex_fallback", "#f0c09a"),
        pupil_style=cfg.get("pupil_style", "shonen"),
        expression=cfg.get("expression", "smirk"),
        mark_kind=cfg.get("mark_kind", "star_cheek"),
        mark_hex=cfg.get("mark_hex", "#ef4444"),
        hair_style=cfg["hair_style"],
        hair_root_hex=cfg["hair_root_hex"],
        hair_tip_hex=cfg["hair_tip_hex"],
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg["secondary_hex"],
    )

    # 5. Contour-fit 3D Sculpted Torso Cuirass & Shoulder Pauldrons
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg.get("cuirass_style", "astral_plate"),
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=True,
    )

    # 6. Attach 3D Runic Belt + Pleated Split Battle-Coat Skirt
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["primary_hex"],
        belt_hex=cfg["secondary_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.24),
    )

    # 7. Attach 3D Armored Forearm Bracers & Shin Greaves
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg["secondary_hex"],
        accent_hex=cfg["primary_hex"],
        trim_hex=cfg["accent_hex"],
        add_bracers=True,
        add_greaves=True,
        bladed_fins=cfg.get("bladed_fins", False),
    )

    # 8. Optional Weapon Replacement / Astral Reshaping
    if cfg.get("weapon_kind"):
        v6.reshape_canon_weapon_into_astral_arm(
            arm,
            lm,
            prefix,
            blade_hex=cfg["glow_hex"],
            gold_hex=cfg["accent_hex"],
            dark_hex=cfg["secondary_hex"],
            kind=cfg["weapon_kind"],
            delete_old_weapon_mesh=cfg.get("delete_old_weapon", False),
        )

    # 9. Crisp `#141020` Inverted-Hull Manga Outlines
    out_mat = v6.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower()]:
        v6.add_v6_outline(mo, out_mat, arm, lm["height"])

    sz = v6.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{prefix}.png")
    v6.render_3d_qa_preview(out_glb, qa_png, samples=14)
    print(f"[Studio v6] Exported {out_glb_rel} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (prefix, qa_png)


def main() -> None:
    previews: list[tuple[str, str]] = []

    # 1. Kaelen Tier-4A: Storm-Titan Heavy Exo-Armor (replaces `luffy_gear4_boundman.glb` — 0% Boundman belly/face/Haki swirls!)
    previews.append(build_one(
        "luffy_gear4_boundman.glb",
        "public/models/heroes_orig/luffy_gear4_boundman.glb",
        "Kaelen_StormTitan_T4",
        False,
        {
            "extra_remove": ("object_9", "object_12", "object_13", "object_22", "nuno", "hat"),
            "taper_torso": (0.56, 0.82),
            "primary_hex": "#b91c1c",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#1e293b",
            "glow_hex": "#38bdf8",
            "skin_tint_hex": "#1e293b",   # Turns bare Boundman skin/arms into dark obsidian exo-armor bodysuit!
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
            "cuirass_style": "dragon_warlord",
            "bladed_fins": True,
        },
    ))

    # 2. Kaelen Tier-4B: Crimson-Viper Cyber-Blitz (replaces `luffy_gear4_snakeman.glb` — 0% Snakeman face/scar/Haki swirls!)
    previews.append(build_one(
        "luffy_gear4_snakeman.glb",
        "public/models/heroes_orig/luffy_gear4_snakeman.glb",
        "Kaelen_CrimsonViper_T4",
        False,
        {
            "extra_remove": ("object_9", "object_12", "object_13", "hat"),
            "primary_hex": "#e11d48",
            "secondary_hex": "#0f172a",
            "accent_hex": "#c084fc",
            "cuirass_hex": "#171532",
            "glow_hex": "#f43f5e",
            "skin_tint_hex": "#1e1b4b",   # Turns bare chest/arms into sleek midnight-violet stealth bodysuit!
            "preserve_skin": False,
            "wipe_patterns": True,
            "jaw_width": 0.98,
            "eye_hex": "#f43f5e",
            "pupil_style": "shonen",
            "expression": "smirk",
            "mark_kind": "lightning_cheek",
            "mark_hex": "#f43f5e",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#312e81",
            "hair_tip_hex": "#fb7185",
            "headgear": "cyber_visor",
            "cuirass_style": "sleek_vest",
            "bladed_fins": True,
        },
    ))

    # 3. Kaelen Outfit Upgrade: Solaria Valkyrie Gladiator (built cleanly on v5 Kaelen outfit, replacing Viking horns & glasses with Winged Diadem!)
    previews.append(build_one(
        "luffy_lucy_dressrosa_v3.glb",
        "public/models/outfits_orig/luffy_lucy_dressrosa_v3.glb",
        "Kaelen_SolariaGladiator",
        True,
        {
            "extra_remove": ("shield", "hat", "viking", "horn", "glass", "beard", "mustache"),
            "primary_hex": "#dc2626",
            "secondary_hex": "#1e293b",
            "accent_hex": "#fbbf24",
            "cuirass_hex": "#7f1d1d",
            "glow_hex": "#38bdf8",
            "preserve_skin": True,
            "jaw_width": 1.0,
            "eye_hex": "#f59e0b",
            "expression": "smirk",
            "mark_kind": "star_cheek",
            "hair_style": "shonen_wolf_spikes",
            "hair_root_hex": "#111827",
            "hair_tip_hex": "#dc2626",
            "headgear": "paladin_wings",
            "cuirass_style": "astral_plate",
        },
    ))

    # 4. Pilot Validation: Drakonis (replaces `kaido_base.glb` — removes Kaido face, whiskers, tattoo, belly stain, shimenawa & spiked club!)
    previews.append(build_one(
        "kaido_base.glb",
        "public/models/heroes_orig/kaido_base.glb",
        "Drakonis_DragonEmperor",
        False,
        {
            "extra_remove": ("object_10", "object_11"),
            "primary_hex": "#0284c7",
            "secondary_hex": "#0f172a",
            "accent_hex": "#f59e0b",
            "cuirass_hex": "#0f172a",
            "glow_hex": "#38bdf8",
            "skin_tint_hex": "#d9a27e",
            "preserve_skin": True,
            "wipe_patterns": True,
            "jaw_width": 1.16,
            "eye_hex": "#f59e0b",
            "pupil_style": "dragon_slit",
            "expression": "stern",
            "mark_kind": "dragon_scales",
            "mark_hex": "#38bdf8",
            "hair_style": "warlord_wild_mane",
            "hair_root_hex": "#e2e8f0",
            "hair_tip_hex": "#38bdf8",
            "headgear": "dragon_horns",
            "cuirass_style": "dragon_warlord",
            "skirt_len_ratio": 0.28,
            "weapon_kind": "star_halberd",
            "delete_old_weapon": True,
        },
    ))

    v6.compose_portrait_qa_grid(previews, QA_GRID, cols=4)


if __name__ == "__main__":
    main()
