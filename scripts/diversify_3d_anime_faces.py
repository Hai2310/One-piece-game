#!/usr/bin/env python3
"""
Studio v9 34-Character 3D Facial Diversity, Cranial Proportion Fix & 2D-Matched Face/Prop Sculptor
(`scripts/diversify_3d_anime_faces.py`)

Directly solves: "các mặt các tướng tôi thấy nhìn rất giống nhau hãy làm đa dạng đi"

Root Causes Fixed Across All 126 Original-IP `.glb` Models:
  1. Eliminates Funhouse-Mirror Head Stretching/Squashing:
     Normalizes every hero's `Orig_*_AnimeFace` (+ `InnerSkull`, `AnimeHair`, `SculptedBeard`, `HG_*`, and `*_Outline`)
     from stretched `1.8x-2.2x` horse-faces or squashed `0.65x` wide heads into intentional, character-specific
     golden-ratio 3D anime cranial proportions (`aspect = 1.05 .. 1.23`), plus slims Astralia's oversized torso
     into her regal Valkyrie Empress silhouette.
  2. True 3D Facial Bone Morphing per Hero:
     Sculpts distinct 3D jaw squareness vs sharp V-taper, cheekbone prominence/hollows, 3D eye-socket slant
     (`-6°` gentle to `+14°` fierce cat-eye/predator slant), chin length, and brow-ridge overhang.
  3. Signature 2D-Matched 3D Facial Props & Mustaches Rigged to `Head` Bone:
     - `Seijuro`: 3D Dark-Violet Cloth Kensai Blindfold across eyes + forehead X-scar.
     - `Morvain`: 3D Black & Gold Fanged Oni Half-Mask over lower jaw/mouth.
     - `Vesper`: 3D Sharp Winged Crimson-Mirror Visor Glasses.
     - `Solarius`: 3D Golden-Amber Tinted Admiral Shades.
     - `Magnus`: 3D Neon-Cyan Cyber Visor Shades.
     - `Atlas`: 3D Grand Upward-Sweeping White Crescent Patriarch Mustache.
     - `Aurelion`: 3D Bold Upward-Curling Black Sovereign Conqueror Mustache.
     - `Drakonis`: 3D Twin Sweeping Dragon-Emperor Mustache Whiskers.
     - `Taidon`: 3D Twin Ivory Sea-Dragon Lower Tusks.
  4. 34 Radically Distinct Hand-Painted 1024x1024 Face Textures (Both Male AND Female!):
     Unique eye apertures, sclera types, iris rings, eyelid droop/wing-liner, curled/forked/bushy/blade eyebrows,
     closed-scarred left eye (`Raizen`), 3 left-eye claw scars (`Valerius`), freckles (`Ignis`), dark eye-bags
     (`Kurogane`), hollow phantom skull sockets (`Noctis`), Jotun warpaint (`Valen`), age lines, stubble, and mouths!
"""

from __future__ import annotations

import argparse
import glob
import math
import os
import subprocess
import sys
import tempfile
from typing import Any

PROTECTED_GLBS = {
    "kaelen_gale_vanguard.glb",
}

# =============================================================================
# 34-Character Distinct 3D Cranial + Facial Identity Profiles
# =============================================================================
HERO_FACE_SPECS: list[tuple[tuple[str, ...], dict[str, Any]]] = [
    (("kaelen",), {
        "gender": "M", "aspect": 1.13, "head_scale": 1.0,
        "jaw_pinch": -0.04, "jaw_square": 0.04, "cheek": 0.04, "eye_slant": 0.02, "brow_depth": 0.04,
        "eye_style": "shonen_wide", "eye_hex": "#f59e0b", "brow_style": "notched_shonen", "brow_hex": "#111827",
        "skin": "warm_peach", "mouth": "bright_grin", "mark": "star_cheek", "mark_hex": "#ef4444",
    }),
    (("raizen",), {
        "gender": "M", "aspect": 1.15, "head_scale": 0.98,
        "jaw_pinch": 0.05, "jaw_square": 0.14, "cheek": 0.02, "eye_slant": 0.09, "brow_depth": 0.11,
        "eye_style": "kensai_one_scarred", "eye_hex": "#10b981", "brow_style": "razor_blade", "brow_hex": "#052e16",
        "skin": "weathered_olive", "mouth": "stern_clench", "mark": "left_eye_shut_scar", "mark_hex": "#8b4536",
    }),
    (("veyron",), {
        "gender": "M", "aspect": 1.04, "head_scale": 0.98, "recal_chin_widen": 0.24,
        "jaw_pinch": -0.02, "jaw_square": 0.04, "cheek": 0.02, "eye_slant": 0.04, "brow_depth": 0.03,
        "eye_style": "half_lidded_cool", "eye_hex": "#38bdf8", "brow_style": "curled_spiral", "brow_hex": "#d97706",
        "skin": "ivory_gold", "mouth": "suave_smirk", "mark": "chin_goatee_tuft", "mark_hex": "#92400e",
    }),
    (("lyra",), {
        "gender": "F", "aspect": 1.06, "head_scale": 0.98,
        "jaw_pinch": -0.10, "jaw_square": -0.04, "cheek": 0.09, "eye_slant": -0.02, "brow_depth": 0.0,
        "eye_style": "sparkle_round", "eye_hex": "#38bdf8", "brow_style": "soft_arch", "brow_hex": "#c2410c",
        "skin": "warm_peach", "mouth": "sweet_coral_smile", "lip_hex": "#fb7185", "mark": "rosy_blush",
    }),
    (("zephyr",), {
        "gender": "M", "aspect": 1.11, "head_scale": 0.99,
        "jaw_pinch": -0.06, "jaw_square": 0.02, "cheek": 0.07, "eye_slant": -0.03, "brow_depth": 0.04,
        "eye_style": "crosshair_round", "eye_hex": "#f59e0b", "brow_style": "bushy_expressive", "brow_hex": "#3f1d06",
        "skin": "sun_bronze", "mouth": "adventurer_grin", "mark": "nose_band_camo", "mark_hex": "#84cc16",
    }),
    (("selene",), {
        "gender": "F", "aspect": 1.21, "head_scale": 0.95,
        "jaw_pinch": -0.16, "jaw_square": -0.06, "cheek": -0.05, "eye_slant": 0.06, "brow_depth": 0.02,
        "eye_style": "mystic_almond", "eye_hex": "#a855f7", "brow_style": "sleek_scholar", "brow_hex": "#1e1b4b",
        "skin": "astral_ivory", "mouth": "poised_plum", "lip_hex": "#9d174d", "mark": "beauty_mole_bridge",
    }),
    (("seraphina",), {
        "gender": "F", "aspect": 1.17, "head_scale": 0.95,
        "jaw_pinch": -0.22, "jaw_square": -0.08, "cheek": 0.06, "eye_slant": 0.12, "brow_depth": 0.02,
        "eye_style": "siren_cateye", "eye_hex": "#f43f5e", "brow_style": "imperial_wing", "brow_hex": "#4c0519",
        "skin": "porcelain_rose", "mouth": "glossy_ruby", "lip_hex": "#e11d48", "mark": "forehead_ruby", "mark_hex": "#f43f5e",
    }),
    (("astralia",), {
        "gender": "F", "aspect": 1.16, "head_scale": 0.92, "slim_torso": True,
        "jaw_pinch": -0.15, "jaw_square": -0.04, "cheek": 0.05, "eye_slant": 0.10, "brow_depth": 0.03,
        "eye_style": "eclipse_gothic", "eye_hex": "#e879f9", "brow_style": "imperial_wing", "brow_hex": "#581c87",
        "skin": "astral_ivory", "mouth": "dark_berry_empress", "lip_hex": "#831843", "mark": "eclipse_tiara_sigil", "mark_hex": "#fbbf24",
    }),
    (("magnus",), {
        "gender": "M", "aspect": 1.10, "head_scale": 1.02,
        "jaw_pinch": 0.14, "jaw_square": 0.26, "cheek": 0.05, "eye_slant": 0.04, "brow_depth": 0.12,
        "eye_style": "cyber_ring", "eye_hex": "#22d3ee", "brow_style": "thick_block", "brow_hex": "#1e3a8a",
        "skin": "sun_bronze", "mouth": "bold_cyborg_grin", "mark": "cyber_nose_plate", "mark_hex": "#38bdf8",
        "prop": "cyber_visor", "prop_hex": "#06b6d4",
    }),
    (("noctis",), {
        "gender": "M", "aspect": 1.23, "head_scale": 0.94,
        "jaw_pinch": -0.24, "jaw_square": -0.08, "cheek": -0.14, "eye_slant": 0.05, "brow_depth": 0.09,
        "eye_style": "phantom_skull_glow", "eye_hex": "#67e8f9", "brow_style": "thin_gothic", "brow_hex": "#0f172a",
        "skin": "death_pallor", "mouth": "stitched_reaper_smirk", "mark": "skull_hollow_stitches", "mark_hex": "#1e293b",
    }),
    (("taidon",), {
        "gender": "M", "aspect": 1.05, "head_scale": 1.08,
        "jaw_pinch": 0.22, "jaw_square": 0.32, "cheek": 0.10, "eye_slant": 0.08, "brow_depth": 0.16,
        "eye_style": "dragon_slit_fierce", "eye_hex": "#fbbf24", "brow_style": "oni_double_cloud", "brow_hex": "#fde047",
        "skin": "ocean_teal", "mouth": "martial_scowl", "mark": "gill_lightning_scar", "mark_hex": "#38bdf8",
        "prop": "sea_dragon_tusks",
    }),
    (("caelum",), {
        "gender": "M", "aspect": 1.19, "head_scale": 0.96,
        "jaw_pinch": -0.12, "jaw_square": 0.04, "cheek": -0.04, "eye_slant": 0.10, "brow_depth": 0.07,
        "eye_style": "predator_narrow", "eye_hex": "#fbbf24", "brow_style": "assassin_fork", "brow_hex": "#0f172a",
        "skin": "pale_moon", "mouth": "cold_assassin", "mark": "imperial_goatee_line", "mark_hex": "#0f172a",
    }),
    (("vane",), {
        "gender": "M", "aspect": 1.13, "head_scale": 1.0,
        "jaw_pinch": 0.10, "jaw_square": 0.20, "cheek": 0.02, "eye_slant": 0.06, "brow_depth": 0.12,
        "eye_style": "grizzled_hunter", "eye_hex": "#38bdf8", "brow_style": "veteran_bushy", "brow_hex": "#64748b",
        "skin": "weathered_olive", "mouth": "veteran_grit", "mark": "forehead_diag_scar", "mark_hex": "#7c4a3a",
        "stubble": True, "age_lines": True,
    }),
    (("kurogane",), {
        "gender": "M", "aspect": 1.20, "head_scale": 0.95,
        "jaw_pinch": -0.16, "jaw_square": -0.02, "cheek": -0.09, "eye_slant": 0.06, "brow_depth": 0.05,
        "eye_style": "sleepless_tactician", "eye_hex": "#f59e0b", "brow_style": "thin_low", "brow_hex": "#090d16",
        "skin": "pale_moon", "mouth": "calculating_smirk", "mark": "dark_eyebags_sideburns", "mark_hex": "#111827",
    }),
    (("ignis",), {
        "gender": "M", "aspect": 1.05, "head_scale": 0.98,
        "jaw_pinch": -0.08, "jaw_square": 0.04, "cheek": 0.03, "eye_slant": 0.05, "brow_depth": 0.06,
        "eye_style": "blazing_ring", "eye_hex": "#ff5500", "brow_style": "wild_flame", "brow_hex": "#290d04",
        "skin": "sun_bronze", "mouth": "roguish_smirk_teeth", "mark": "freckles_and_flame", "mark_hex": "#fb923c",
    }),
    (("raijin",), {
        "gender": "M", "aspect": 1.18, "head_scale": 0.96,
        "jaw_pinch": -0.10, "jaw_square": 0.0, "cheek": -0.03, "eye_slant": 0.03, "brow_depth": 0.04,
        "eye_style": "pupil_less_god", "eye_hex": "#38bdf8", "brow_style": "divine_thin", "brow_hex": "#fde047",
        "skin": "ivory_gold", "mouth": "arrogant_deity_smirk", "mark": "thunder_third_eye", "mark_hex": "#fde047",
    }),
    (("malakor",), {
        "gender": "M", "aspect": 1.11, "head_scale": 1.02,
        "jaw_pinch": 0.14, "jaw_square": 0.24, "cheek": -0.08, "eye_slant": 0.09, "brow_depth": 0.15,
        "eye_style": "dark_sclera_demon", "eye_hex": "#c084fc", "brow_style": "jagged_oni", "brow_hex": "#1e0938",
        "skin": "death_pallor", "mouth": "venom_fangs", "mark": "venom_veins", "mark_hex": "#9333ea",
        "prop": "oni_half_mask", "prop_hex": "#1e1035",
    }),
    (("aurelius",), {
        "gender": "M", "aspect": 1.18, "head_scale": 0.96,
        "jaw_pinch": -0.08, "jaw_square": 0.03, "cheek": 0.0, "eye_slant": -0.03, "brow_depth": 0.04,
        "eye_style": "sleepy_phoenix", "eye_hex": "#2dd4bf", "brow_style": "relaxed_gold", "brow_hex": "#b45309",
        "skin": "warm_peach", "mouth": "easygoing_grin", "mark": "chin_stubble_gold", "mark_hex": "#92400e",
    }),
    (("vesper",), {
        "gender": "M", "aspect": 1.19, "head_scale": 0.96,
        "jaw_pinch": -0.14, "jaw_square": 0.02, "cheek": -0.04, "eye_slant": 0.11, "brow_depth": 0.06,
        "eye_style": "predator_narrow", "eye_hex": "#f43f5e", "brow_style": "razor_blade", "brow_hex": "#881337",
        "skin": "ivory_gold", "mouth": "manic_noble_grin", "mark": "temple_vein", "mark_hex": "#be123c",
        "prop": "crimson_visor_shades", "prop_hex": "#e11d48",
    }),
    (("solarius",), {
        "gender": "M", "aspect": 1.20, "head_scale": 0.97,
        "jaw_pinch": -0.04, "jaw_square": 0.10, "cheek": -0.04, "eye_slant": -0.02, "brow_depth": 0.06,
        "eye_style": "half_lidded_cool", "eye_hex": "#fbbf24", "brow_style": "thin_low", "brow_hex": "#451a03",
        "skin": "weathered_olive", "mouth": "pursed_ironic", "mark": "none",
        "stubble": True, "age_lines": True, "prop": "amber_admiral_shades", "prop_hex": "#f59e0b",
    }),
    (("vulcan",), {
        "gender": "M", "aspect": 1.11, "head_scale": 1.02,
        "jaw_pinch": 0.16, "jaw_square": 0.28, "cheek": 0.03, "eye_slant": 0.08, "brow_depth": 0.15,
        "eye_style": "dark_sclera_demon", "eye_hex": "#ff4500", "brow_style": "veteran_bushy", "brow_hex": "#18181b",
        "skin": "sun_bronze", "mouth": "ruthless_scowl", "mark": "magma_burn_scar", "mark_hex": "#ea580c",
        "stubble": True, "age_lines": True,
    }),
    (("glacius",), {
        "gender": "M", "aspect": 1.19, "head_scale": 0.97,
        "jaw_pinch": -0.06, "jaw_square": 0.06, "cheek": -0.03, "eye_slant": -0.02, "brow_depth": 0.05,
        "eye_style": "sleepy_phoenix", "eye_hex": "#7dd3fc", "brow_style": "sleek_scholar", "brow_hex": "#172554",
        "skin": "pale_moon", "mouth": "calm_line", "mark": "frost_cheek_rime", "mark_hex": "#38bdf8",
    }),
    (("morvain",), {
        "gender": "M", "aspect": 1.16, "head_scale": 0.98,
        "jaw_pinch": 0.04, "jaw_square": 0.14, "cheek": -0.03, "eye_slant": 0.11, "brow_depth": 0.12,
        "eye_style": "dragon_slit_fierce", "eye_hex": "#ef4444", "brow_style": "jagged_oni", "brow_hex": "#7f1d1d",
        "skin": "weathered_olive", "mouth": "venom_fangs", "mark": "eye_aura_slash", "mark_hex": "#ef4444",
        "prop": "oni_half_mask", "prop_hex": "#111322",
    }),
    (("seijuro",), {
        "gender": "M", "aspect": 1.13, "head_scale": 0.99,
        "jaw_pinch": 0.10, "jaw_square": 0.22, "cheek": 0.02, "eye_slant": 0.0, "brow_depth": 0.11,
        "eye_style": "pupil_less_god", "eye_hex": "#e9d5ff", "brow_style": "veteran_bushy", "brow_hex": "#475569",
        "skin": "weathered_olive", "mouth": "solemn_sage", "mark": "crossed_x_forehead_scar", "mark_hex": "#7c4a3a",
        "stubble": True, "age_lines": True, "prop": "kensai_blindfold", "prop_hex": "#3b1d6e",
    }),
    (("drakonis",), {
        "gender": "M", "aspect": 1.08, "head_scale": 1.04,
        "jaw_pinch": 0.20, "jaw_square": 0.30, "cheek": 0.08, "eye_slant": 0.11, "brow_depth": 0.16,
        "eye_style": "dark_sclera_demon", "eye_hex": "#fbbf24", "brow_style": "jagged_oni", "brow_hex": "#0f172a",
        "skin": "sun_bronze", "mouth": "venom_fangs", "mark": "azure_dragon_scales", "mark_hex": "#38bdf8",
        "age_lines": True, "prop": "dragon_whisker_mustache", "prop_hex": "#0f172a",
    }),
    (("auron",), {
        "gender": "M", "aspect": 1.13, "head_scale": 0.98,
        "jaw_pinch": 0.12, "jaw_square": 0.22, "cheek": 0.04, "eye_slant": 0.04, "brow_depth": 0.10,
        "eye_style": "blazing_ring", "eye_hex": "#38bdf8", "brow_style": "veteran_bushy", "brow_hex": "#b45309",
        "skin": "ivory_gold", "mouth": "solemn_sage", "mark": "gold_spectacles_crest", "mark_hex": "#fbbf24",
        "age_lines": True,
    }),
    (("valerius",), {
        "gender": "M", "aspect": 1.17, "head_scale": 0.97,
        "jaw_pinch": -0.05, "jaw_square": 0.10, "cheek": 0.01, "eye_slant": 0.06, "brow_depth": 0.07,
        "eye_style": "grizzled_hunter", "eye_hex": "#ef4444", "brow_style": "razor_blade", "brow_hex": "#7f1d1d",
        "skin": "warm_peach", "mouth": "suave_smirk", "mark": "triple_claw_eye_scar", "mark_hex": "#8c2d2d",
        "stubble": True,
    }),
    (("titanus",), {
        "gender": "M", "aspect": 1.11, "head_scale": 1.02,
        "jaw_pinch": 0.18, "jaw_square": 0.28, "cheek": 0.06, "eye_slant": 0.03, "brow_depth": 0.14,
        "eye_style": "grizzled_hunter", "eye_hex": "#60a5fa", "brow_style": "veteran_bushy", "brow_hex": "#e2e8f0",
        "skin": "sun_bronze", "mouth": "booming_hero_grin", "mark": "left_eye_vertical_scar", "mark_hex": "#7c4a3a",
        "stubble": True, "age_lines": True,
    }),
    (("atlas",), {
        "gender": "M", "aspect": 1.10, "head_scale": 1.04,
        "jaw_pinch": 0.22, "jaw_square": 0.34, "cheek": 0.08, "eye_slant": 0.06, "brow_depth": 0.16,
        "eye_style": "blazing_ring", "eye_hex": "#38bdf8", "brow_style": "veteran_bushy", "brow_hex": "#f8fafc",
        "skin": "sun_bronze", "mouth": "solemn_sage", "mark": "none",
        "age_lines": True, "prop": "white_crescent_mustache", "prop_hex": "#f8fafc",
    }),
    (("malphas",), {
        "gender": "M", "aspect": 1.08, "head_scale": 1.04,
        "jaw_pinch": 0.20, "jaw_square": 0.28, "cheek": 0.09, "eye_slant": 0.08, "brow_depth": 0.15,
        "eye_style": "dark_sclera_demon", "eye_hex": "#a855f7", "brow_style": "jagged_oni", "brow_hex": "#090514",
        "skin": "shadow_tan", "mouth": "gap_tooth_tyrant_grin", "mark": "venom_veins", "mark_hex": "#a855f7",
        "stubble": True, "age_lines": True,
    }),
    (("silvanus",), {
        "gender": "M", "aspect": 1.16, "head_scale": 0.97,
        "jaw_pinch": 0.04, "jaw_square": 0.14, "cheek": -0.02, "eye_slant": 0.03, "brow_depth": 0.08,
        "eye_style": "grizzled_hunter", "eye_hex": "#fbbf24", "brow_style": "veteran_bushy", "brow_hex": "#cbd5e1",
        "skin": "ivory_gold", "mouth": "suave_smirk", "mark": "right_scar_and_glasses", "mark_hex": "#fbbf24",
        "stubble": True, "age_lines": True,
    }),
    (("aurelion",), {
        "gender": "M", "aspect": 1.14, "head_scale": 0.99,
        "jaw_pinch": 0.10, "jaw_square": 0.20, "cheek": 0.04, "eye_slant": 0.06, "brow_depth": 0.11,
        "eye_style": "blazing_ring", "eye_hex": "#f59e0b", "brow_style": "wild_flame", "brow_hex": "#111827",
        "skin": "sun_bronze", "mouth": "booming_hero_grin", "mark": "none",
        "stubble": True, "prop": "sovereign_black_mustache", "prop_hex": "#111827",
    }),
    (("valen",), {
        "gender": "M", "aspect": 1.13, "head_scale": 1.0,
        "jaw_pinch": 0.10, "jaw_square": 0.20, "cheek": 0.04, "eye_slant": 0.10, "brow_depth": 0.13,
        "eye_style": "dragon_slit_fierce", "eye_hex": "#22d3ee", "brow_style": "jagged_oni", "brow_hex": "#64748b",
        "skin": "jotun_frost", "mouth": "venom_fangs", "mark": "jotun_eye_warpaint", "mark_hex": "#1d4ed8",
    }),
]


def lookup_hero_face_spec(fname: str) -> dict[str, Any] | None:
    fl = fname.lower()
    for keys, spec in HERO_FACE_SPECS:
        if any(fl.startswith(k) or f"_{k}_" in fl for k in keys):
            return dict(spec)
    return None


def paint_distinct_face_png_via_system_pil(src_png: str, dst_png: str, spec: dict[str, Any]) -> None:
    """Repaints a 1024x1024 face texture using system Python PIL so every hero has radically distinct eyes, brows, scars, & mouth."""
    import json

    helper_code = r"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src_png, dst_png, spec_json = sys.argv[1], sys.argv[2], sys.argv[3]
spec = json.loads(spec_json)
gender = spec.get("gender", "M")

im = Image.open(src_png).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
W = 1024

def hex_rgb(h, fb=(245, 158, 11)):
    if not h: return fb
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

ec = hex_rgb(spec.get("eye_hex", "#f59e0b"))
bc = hex_rgb(spec.get("brow_hex", "#111827"))
mc = hex_rgb(spec.get("mark_hex", "#ef4444"))
lc = hex_rgb(spec.get("lip_hex", "#f43f5e"))
estyle = spec.get("eye_style", "shonen_wide")
bstyle = spec.get("brow_style", "notched_shonen")
mstyle = spec.get("mouth", "bright_grin")
mark = spec.get("mark", "none")

if gender == "M":
    # Male UV space (`Orig_*_v8_face` cropped from Law UV `[0.0..0.44, 0.48..0.88]` -> 1024x1024):
    # Eye quad strip lies on left column `x: 0..146, y: 290..856`! Face canvas is `x: 150..1000, y: 80..960`.
    u0, u1 = 0.0, 0.44
    v0, v1 = 0.48, 0.88
    def L(ox, oy):
        return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
                (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)
    def Lpts(seq):
        return [L(x, y) for x, y in seq]

    def sample_skin(ox0, oy0, ox1, oy1):
        p0, p1 = L(ox0, oy0), L(ox1, oy1)
        x0, x1 = sorted((max(0, int(p0[0])), min(W-1, int(p1[0]))))
        y0, y1 = sorted((max(0, int(p0[1])), min(W-1, int(p1[1]))))
        box = np.array(im.crop((x0, y0, max(x0+2, x1), max(y0+2, y1))), dtype=np.float32)
        return tuple(int(round(c)) for c in box[:, :, :3].mean(axis=(0, 1)))

    def soft_patch(draw_fn, col, blur_px=12, alpha=1.0):
        m = Image.new("L", (W, W), 0)
        draw_fn(ImageDraw.Draw(m))
        if blur_px > 0: m = m.filter(ImageFilter.GaussianBlur(blur_px))
        if alpha < 0.999: m = m.point(lambda p: int(p * alpha))
        im.paste(Image.new("RGBA", (W, W), col + (255,)), (0, 0), m)

    def draw_ink(draw_fn, col=(14, 15, 22), alpha=1.0, blur_px=0.6):
        m = Image.new("L", (W, W), 0)
        draw_fn(ImageDraw.Draw(m))
        if blur_px > 0: m = m.filter(ImageFilter.GaussianBlur(blur_px))
        if alpha < 0.999: m = m.point(lambda p: int(p * alpha))
        im.paste(Image.new("RGBA", (W, W), col + (255,)), (0, 0), m)

    SKIN_CHEEK = sample_skin(152, 662, 205, 692)
    SKIN_FORE  = sample_skin(165, 774, 220, 794)
    SKIN_CHIN  = sample_skin(170, 582, 202, 606)
    SKIN_JAW   = sample_skin(126, 562, 154, 592)
    SHAD = tuple(max(0, int(c * 0.66)) for c in SKIN_CHEEK)
    DEEP = tuple(max(0, int(c * 0.46)) for c in SKIN_CHEEK)
    CX = 254.5

    # Clean wipe of old painted brows, mouth, & forehead marks while keeping smooth skin tone
    soft_patch(lambda d: d.polygon(Lpts([(98, 730), (412, 730), (416, 845), (94, 845)]), fill=255), SKIN_FORE, blur_px=14, alpha=0.98)
    soft_patch(lambda d: d.ellipse([L(162, 575), L(346, 650)], fill=255), SKIN_CHIN, blur_px=12, alpha=0.98)
    soft_patch(lambda d: d.ellipse([L(142, 670), L(236, 725)], fill=255), SKIN_CHEEK, blur_px=10, alpha=0.90)
    soft_patch(lambda d: d.ellipse([L(272, 670), L(366, 725)], fill=255), SKIN_CHEEK, blur_px=10, alpha=0.90)

    # Distinct Nose & Cheekbone Sculpt Shading
    soft_patch(lambda d: d.polygon(Lpts([(CX-13, 664), (CX-3, 666), (CX-4, 732), (CX-15, 726)]), fill=255), SHAD, blur_px=6, alpha=0.45)
    draw_ink(lambda d: d.line(Lpts([(CX-11, 660), (CX-4.5, 657)]), fill=255, width=3), col=(62, 38, 28), alpha=0.88)
    draw_ink(lambda d: d.line(Lpts([(CX+11, 660), (CX+4.5, 657)]), fill=255, width=3), col=(62, 38, 28), alpha=0.88)

    if spec.get("stubble"):
        stub = tuple(max(0, int(c * 0.52)) for c in SKIN_JAW)
        soft_patch(lambda d: d.polygon(Lpts([(148, 535), (362, 535), (346, 642), (164, 642)]), fill=255), stub, blur_px=10, alpha=0.48)

    if spec.get("age_lines"):
        for sg in (-1, 1):
            draw_ink(lambda d, s=sg: d.line(Lpts([(CX+s*30, 665), (CX+s*55, 628)]), fill=255, width=4), col=DEEP, alpha=0.75, blur_px=0.9)
            draw_ink(lambda d, s=sg: d.line(Lpts([(CX+s*88, 706), (CX+s*110, 692)]), fill=255, width=3), col=DEEP, alpha=0.65, blur_px=0.9)
            draw_ink(lambda d, s=sg: d.line(Lpts([(CX+s*9, 736), (CX+s*12, 755)]), fill=255, width=4), col=DEEP, alpha=0.78, blur_px=0.8)

    # Special Gothic Hollow Eye Sockets for Noctis (`skull_hollow_stitches`)
    if mark == "skull_hollow_stitches":
        for sg in (-1, 1):
            soft_patch(lambda d, s=sg: d.ellipse([L(CX + (14 if s>0 else -112), 688), L(CX + (112 if s>0 else -14), 752)], fill=255), (14, 18, 30), blur_px=8, alpha=0.88)
            draw_ink(lambda d, s=sg: d.line(Lpts([(CX+s*52, 634), (CX+s*94, 650)]), fill=255, width=3), col=(20, 26, 38), alpha=0.9)
            for k in range(3):
                px = CX + sg * (60 + k * 12)
                draw_ink(lambda d, x=px: d.line(Lpts([(x, 635), (x, 648)]), fill=255, width=2), col=(20, 26, 38), alpha=0.9)

    if mark == "dark_eyebags_sideburns":
        for sg in (-1, 1):
            soft_patch(lambda d, s=sg: d.ellipse([L(CX + (22 if s>0 else -105), 698), L(CX + (105 if s>0 else -22), 724)], fill=255), (38, 32, 46), blur_px=6, alpha=0.72)
        draw_ink(lambda d: d.polygon(Lpts([(CX-14, 594), (CX+14, 594), (CX+9, 566), (CX-9, 566)]), fill=255), col=(15, 18, 26), alpha=0.95)

    # --- 9 Radically Distinct Eyebrow Styles ---
    for sg in (-1, 1):
        if bstyle == "curled_spiral":
            pts = [(CX+sg*20, 748), (CX+sg*58, 764), (CX+sg*102, 768), (CX+sg*116, 760)]
            draw_ink(lambda d, p=pts: d.line(Lpts(p), fill=255, width=6), col=bc)
            # Signature inner spiral curl!
            sp_c = L(CX+sg*24, 756)
            draw_ink(lambda d, c=sp_c: d.arc([(c[0]-11, c[1]-11), (c[0]+11, c[1]+11)], 0, 300, fill=255, width=4), col=bc)
        elif bstyle == "razor_blade":
            p = [(CX+sg*10, 737), (CX+sg*62, 748), (CX+sg*118, 760), (CX+sg*114, 750), (CX+sg*58, 739), (CX+sg*10, 730)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
        elif bstyle == "veteran_bushy":
            p = [(CX+sg*10, 744), (CX+sg*50, 766), (CX+sg*100, 776), (CX+sg*120, 766), (CX+sg*96, 746), (CX+sg*46, 738), (CX+sg*10, 729)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
        elif bstyle == "jagged_oni":
            p = [(CX+sg*8, 733), (CX+sg*46, 756), (CX+sg*94, 780), (CX+sg*122, 774), (CX+sg*92, 752), (CX+sg*44, 738), (CX+sg*8, 724)]
            fk = [(CX+sg*68, 764), (CX+sg*104, 790), (CX+sg*92, 766)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
            draw_ink(lambda d, q=fk: d.polygon(Lpts(q), fill=255), col=ec)
        elif bstyle == "oni_double_cloud":
            p = [(CX+sg*10, 738), (CX+sg*52, 768), (CX+sg*108, 782), (CX+sg*122, 768), (CX+sg*88, 746), (CX+sg*10, 726)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
        elif bstyle == "assassin_fork":
            p = [(CX+sg*16, 742), (CX+sg*62, 768), (CX+sg*110, 758), (CX+sg*98, 750), (CX+sg*60, 758), (CX+sg*16, 735)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
        elif bstyle in ("thin_low", "thin_gothic", "divine_thin", "relaxed_gold"):
            p = [(CX+sg*16, 745), (CX+sg*64, 752), (CX+sg*110, 755), (CX+sg*108, 748), (CX+sg*62, 745), (CX+sg*16, 739)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)
        else:
            p = [(CX+sg*13, 745), (CX+sg*54, 760), (CX+sg*100, 770), (CX+sg*118, 763), (CX+sg*94, 750), (CX+sg*13, 734)]
            draw_ink(lambda d, q=p: d.polygon(Lpts(q), fill=255), col=bc)

    # Upper eye-socket liner on face canvas
    for sg in (-1, 1):
        if estyle == "kensai_one_scarred" and sg == 1:
            # Raizen's iconic scarred-shut eye!
            shut = [(CX+24, 718), (CX+64, 721), (CX+104, 717)]
            draw_ink(lambda d, p=shut: d.line(Lpts(p), fill=255, width=6), col=(22, 16, 18))
            scar = [(CX+66, 782), (CX+73, 782), (CX+58, 650), (CX+51, 650)]
            draw_ink(lambda d, p=scar: d.polygon(Lpts(p), fill=255), col=mc, alpha=0.92)
        else:
            rim = [(CX+sg*22, 732), (CX+sg*62, 738), (CX+sg*104, 731)]
            draw_ink(lambda d, p=rim: d.line(Lpts(p), fill=255, width=5), col=(12, 13, 20))

    # --- 10 Distinct Mouth / Smile / Fang Styles ---
    if mstyle in ("bright_grin", "adventurer_grin", "booming_hero_grin", "bold_cyborg_grin"):
        w_m = 54 if mstyle == "booming_hero_grin" else 46
        gp = [(CX-w_m, 640), (CX, 634), (CX+w_m, 640), (CX+w_m*0.6, 618), (CX, 615), (CX-w_m*0.6, 618)]
        draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), col=(250, 252, 255))
        draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=5), col=(36, 18, 16))
    elif mstyle == "roguish_smirk_teeth":
        gp = [(CX-42, 635), (CX+10, 634), (CX+48, 644), (CX+30, 622), (CX-14, 623)]
        draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), col=(250, 252, 255))
        draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=5), col=(38, 18, 16))
    elif mstyle in ("venom_fangs", "manic_noble_grin", "gap_tooth_tyrant_grin"):
        gp = [(CX-52, 643), (CX, 633), (CX+52, 643), (CX+30, 615), (CX, 612), (CX-30, 615)]
        draw_ink(lambda d: d.polygon(Lpts(gp), fill=255), col=(34, 12, 18))
        if mstyle == "gap_tooth_tyrant_grin":
            draw_ink(lambda d: d.polygon(Lpts([(CX-40,637),(CX+40,637),(CX+28,617),(CX-28,617)]), fill=255), col=(248, 246, 236))
            draw_ink(lambda d: d.rectangle([L(CX-14, 625), L(CX-2, 638)], fill=255), col=(28, 12, 16))
            draw_ink(lambda d: d.rectangle([L(CX+12, 616), L(CX+23, 628)], fill=255), col=(28, 12, 16))
        else:
            for s in (-1, 1):
                fg = [(CX+s*20, 635), (CX+s*34, 638), (CX+s*27, 618)]
                draw_ink(lambda d, p=fg: d.polygon(Lpts(p), fill=255), col=(252, 252, 255))
        draw_ink(lambda d: d.line(Lpts(gp + [gp[0]]), fill=255, width=5), col=(22, 10, 14))
    elif mstyle in ("ruthless_scowl", "martial_scowl", "veteran_grit"):
        mp = [(CX-44, 621), (CX-18, 631), (CX+18, 631), (CX+44, 621)]
        draw_ink(lambda d: d.line(Lpts(mp), fill=255, width=6), col=(36, 18, 18))
        draw_ink(lambda d: d.line(Lpts([(CX-15, 613), (CX+15, 613)]), fill=255, width=3), col=DEEP, alpha=0.8)
    elif mstyle in ("stern_clench", "cold_assassin", "calm_line", "solemn_sage", "pursed_ironic"):
        w_l = 26 if mstyle == "pursed_ironic" else 38
        mp = [(CX-w_l, 629), (CX, 631), (CX+w_l, 629)]
        draw_ink(lambda d: d.line(Lpts(mp), fill=255, width=5), col=(38, 20, 20))
    else:
        mp = [(CX-36, 628), (CX+10, 630), (CX+46, 641)]
        draw_ink(lambda d: d.line(Lpts(mp), fill=255, width=5), col=(38, 20, 20))

    # --- Signature Scars, Freckles, Warpaint & Spectacles ---
    if mark == "freckles_and_flame":
        for fx, fy in ((-68,678),(-54,672),(-78,668),(68,678),(54,672),(78,668),(-12,676),(12,676)):
            p = L(CX+fx, fy)
            draw_ink(lambda d, c=p: d.ellipse([(c[0]-2.5,c[1]-2.5),(c[0]+2.5,c[1]+2.5)], fill=255), col=(135, 72, 42), alpha=0.85)
        fp = [(CX, 798), (CX+12, 774), (CX, 754), (CX-12, 774)]
        draw_ink(lambda d: d.polygon(Lpts(fp), fill=255), col=mc)
    elif mark == "triple_claw_eye_scar":
        for off in (-11, 0, 11):
            sp = [(CX+52+off, 780), (CX+57+off, 780), (CX+42+off, 658), (CX+37+off, 658)]
            draw_ink(lambda d, p=sp: d.polygon(Lpts(p), fill=255), col=mc, alpha=0.92)
    elif mark in ("left_eye_vertical_scar", "forehead_diag_scar"):
        sp = [(CX+58, 784), (CX+65, 784), (CX+48, 652), (CX+41, 652)]
        draw_ink(lambda d, p=sp: d.polygon(Lpts(p), fill=255), col=mc, alpha=0.90)
    elif mark == "crossed_x_forehead_scar":
        draw_ink(lambda d: d.line(Lpts([(CX-65, 804), (CX+45, 742)]), fill=255, width=6), col=mc, alpha=0.9)
        draw_ink(lambda d: d.line(Lpts([(CX-45, 744), (CX+58, 802)]), fill=255, width=6), col=mc, alpha=0.9)
    elif mark == "jotun_eye_warpaint":
        for s in (-1, 1):
            wp = [(CX+s*44, 742), (CX+s*84, 742), (CX+s*96, 636), (CX+s*68, 636)]
            draw_ink(lambda d, p=wp: d.polygon(Lpts(p), fill=255), col=mc, alpha=0.88)
    elif mark in ("right_scar_and_glasses", "gold_spectacles_crest"):
        if mark == "right_scar_and_glasses":
            draw_ink(lambda d: d.line(Lpts([(CX-58, 784), (CX-52, 655)]), fill=255, width=5), col=(135, 82, 68), alpha=0.9)
        for s in (-1, 1):
            c0, c1 = L(CX + (22 if s>0 else -106), 690), L(CX + (106 if s>0 else -22), 738)
            x0, x1 = sorted((c0[0], c1[0])); y0, y1 = sorted((c0[1], c1[1]))
            draw_ink(lambda d, b=(x0,y0,x1,y1): d.ellipse(b, outline=255, width=4), col=mc, alpha=0.95)
        draw_ink(lambda d: d.line(Lpts([(CX-22, 716), (CX+22, 716)]), fill=255, width=4), col=mc)
    elif mark == "nose_band_camo":
        draw_ink(lambda d: d.polygon(Lpts([(CX-22, 696), (CX+22, 696), (CX+22, 682), (CX-22, 682)]), fill=255), col=(238, 228, 205))
        for s in (-1, 1):
            draw_ink(lambda d, sg=s: d.line(Lpts([(CX+sg*70, 678), (CX+sg*112, 672)]), fill=255, width=6), col=mc)
    elif mark == "cyber_nose_plate":
        draw_ink(lambda d: d.polygon(Lpts([(CX-15, 718), (CX+15, 718), (CX+18, 662), (CX-18, 662)]), fill=255), col=(148, 163, 184))
    elif mark == "thunder_third_eye":
        fp = [(CX, 796), (CX+13, 774), (CX, 752), (CX-13, 774)]
        draw_ink(lambda d: d.polygon(Lpts(fp), fill=255), col=mc)
    elif mark in ("venom_veins", "magma_burn_scar"):
        for s in (-1, 1):
            vp = [(CX+s*118, 764), (CX+s*92, 742), (CX+s*102, 720), (CX+s*80, 698)]
            draw_ink(lambda d, p=vp: d.line(Lpts(p), fill=255, width=5), col=mc, alpha=0.9)
    elif mark == "azure_dragon_scales":
        for s in (-1, 1):
            for dy in (0, 15, 30):
                px, py = CX + s*98, 674 + dy
                dp = [(px, py+7), (px+7, py), (px, py-7), (px-7, py)]
                draw_ink(lambda d, p=dp: d.polygon(Lpts(p), fill=255), col=mc, alpha=0.88)

    # --- Repaint 3D Eye Quad (`x: 0..64, y: 514..762`) with Radically Distinct Eye Geometries! ---
    eye_layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ed = ImageDraw.Draw(eye_layer)
    is_dark_sclera = estyle in ("dark_sclera_demon", "phantom_skull_glow")
    sclera = (14, 12, 22, 255) if is_dark_sclera else (246, 248, 255, 255)
    ed.rectangle([L(0, 514), L(64, 762)], fill=sclera)

    icx, icy = 31.0, 629.0
    rx = 13.5 if estyle in ("predator_narrow", "kensai_one_scarred", "sleepless_tactician") else (22.0 if estyle in ("shonen_wide", "crosshair_round") else 17.5)
    ry = 26.5
    ec_dark = (int(ec[0]*0.32), int(ec[1]*0.30), int(ec[2]*0.38), 255)
    ec_hi = (min(255, ec[0]+95), min(255, ec[1]+95), min(255, ec[2]+95), 255)

    if estyle == "phantom_skull_glow":
        ed.ellipse([L(icx-9, icy-11), L(icx+9, icy+11)], fill=ec + (255,))
        ed.ellipse([L(icx-4, icy-5), L(icx+4, icy+5)], fill=(255, 255, 255, 255))
    elif estyle == "pupil_less_god":
        ed.ellipse([L(icx-rx, icy-ry), L(icx+rx, icy+ry)], fill=ec + (255,))
        ed.ellipse([L(icx-rx*0.58, icy-ry*0.58), L(icx+rx*0.58, icy+ry*0.58)], fill=(240, 252, 255, 255))
    else:
        ed.ellipse([L(icx-rx, icy-ry), L(icx+rx, icy+ry)], fill=(10, 10, 16, 255))
        ed.ellipse([L(icx-rx*0.85, icy-ry*0.85), L(icx+rx*0.85, icy+ry*0.85)], fill=ec_dark)
        ed.ellipse([L(icx-rx*0.18, icy-ry*0.72), L(icx+rx*0.78, icy+ry*0.72)], fill=ec + (255,))
        ed.ellipse([L(icx+rx*0.15, icy-ry*0.48), L(icx+rx*0.72, icy+ry*0.48)], fill=ec_hi)

        if estyle in ("dragon_slit_fierce", "dark_sclera_demon", "predator_narrow"):
            # Vertical dragon/cat slit pupil (`x` is vertical top..bottom -> long along x, razor thin along y!)
            ed.ellipse([L(icx-rx*0.72, icy-ry*0.12), L(icx+rx*0.72, icy+ry*0.12)], fill=(6, 4, 10, 255))
        elif estyle == "crosshair_round":
            ed.ellipse([L(icx-rx*0.54, icy-ry*0.54), L(icx+rx*0.54, icy+ry*0.54)], outline=(255, 248, 200, 240), width=2)
            ed.line([L(icx-rx*0.68, icy), L(icx+rx*0.68, icy)], fill=(255, 248, 200, 230), width=2)
            ed.line([L(icx, icy-ry*0.68), L(icx, icy+ry*0.68)], fill=(255, 248, 200, 230), width=2)
            ed.ellipse([L(icx-rx*0.22, icy-ry*0.22), L(icx+rx*0.22, icy+ry*0.22)], fill=(10, 8, 14, 255))
        elif estyle in ("blazing_ring", "cyber_ring"):
            ed.ellipse([L(icx-rx*0.54, icy-ry*0.54), L(icx+rx*0.54, icy+ry*0.54)], outline=(12, 10, 16, 255), width=3)
            ed.ellipse([L(icx-rx*0.22, icy-ry*0.22), L(icx+rx*0.22, icy+ry*0.22)], fill=(12, 10, 16, 255))
        else:
            ed.ellipse([L(icx-rx*0.38, icy-ry*0.38), L(icx+rx*0.38, icy+ry*0.38)], fill=(10, 8, 14, 255))

        ed.ellipse([L(icx-10.5, icy-14.5), L(icx-2.0, icy-2.5)], fill=(255, 255, 255, 255))

    # Distinct Eyelid Crop (`x=0` top lid, `x=64` bottom lid!)
    droop = 16.5 if estyle in ("sleepy_phoenix", "half_lidded_cool") else (12.5 if estyle in ("sleepless_tactician", "predator_narrow", "kensai_one_scarred") else (8.0 if estyle in ("grizzled_hunter", "dark_sclera_demon") else 0.0))
    tight = 10.5 if estyle in ("predator_narrow", "kensai_one_scarred", "dragon_slit_fierce") else (5.5 if estyle == "grizzled_hunter" else 0.0)
    u_lid = [(0, 514), (22+droop, 514), (11+droop, 566), (8.5+droop, 634), (13+droop, 716), (22+droop, 758), (0, 758)]
    l_lid = [(64, 514), (47-tight, 514), (55-tight, 610), (52-tight, 696), (28, 758), (64, 758)]
    ed.polygon(Lpts(u_lid), fill=(10, 11, 18, 255))
    ed.polygon(Lpts(l_lid), fill=(16, 15, 22, 255))

    em = Image.new("L", (W, W), 0)
    ImageDraw.Draw(em).rectangle([L(0, 514), L(63, 760)], fill=255)
    im.paste(eye_layer, (0, 0), em)

else:
    # Female UV space (`Orig_*_v8_face` from Robin UV `[0.0..0.46, 0.54..0.82]` -> 1024x1024):
    # Differentiate the 4 heroines dramatically via eyeshadow, winged liner, brow color/arch, blush, & lip shape!
    u0, u1 = 0.0, 0.46
    v0, v1 = 0.54, 0.82
    def R(ox, oy):
        return ((ox - u0 * 1024.0) / ((u1 - u0) * 1024.0) * W,
                (oy - (1.0 - v1) * 1024.0) / ((v1 - v0) * 1024.0) * W)
    def Rpts(seq):
        return [R(x, y) for x, y in seq]

    ov = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)

    if estyle == "sparkle_round":  # Lyra
        od.ellipse([R(196, 646), R(274, 688)], fill=(251, 113, 133, 95))
        od.ellipse([R(350, 646), R(428, 688)], fill=(251, 113, 133, 95))
        od.polygon(Rpts([(258, 618), (312, 600), (366, 618), (312, 628)]), fill=lc + (220,))
    elif estyle == "siren_cateye":  # Seraphina
        # Bold ruby eyeshadow & winged cat-eye liner + glossy crimson lips + ruby forehead gem
        for sx in (-1, 1):
            cx_e = 312 + sx * 68
            od.ellipse([R(cx_e-34, 686), R(cx_e+34, 718)], fill=(225, 29, 72, 75))
            od.polygon(Rpts([(cx_e+sx*24, 706), (cx_e+sx*48, 722), (cx_e+sx*30, 698)]), fill=(18, 8, 16, 235))
        od.polygon(Rpts([(254, 617), (312, 598), (370, 617), (312, 630)]), fill=lc + (245,))
        gx, gy = R(312, 744)
        od.polygon([(gx, gy-14), (gx+9, gy), (gx, gy+14), (gx-9, gy)], fill=mc + (245,))
    elif estyle == "eclipse_gothic":  # Astralia
        # Dramatic dark-violet gothic eyeshadow, eclipse golden crown sigil, & deep berry-crimson lips
        for sx in (-1, 1):
            cx_e = 312 + sx * 68
            od.ellipse([R(cx_e-36, 684), R(cx_e+36, 720)], fill=(126, 34, 206, 95))
            od.polygon(Rpts([(cx_e+sx*22, 706), (cx_e+sx*50, 724), (cx_e+sx*28, 696)]), fill=(15, 6, 24, 240))
        od.polygon(Rpts([(256, 616), (312, 599), (368, 616), (312, 629)]), fill=lc + (240,))
        gx, gy = R(312, 746)
        od.ellipse([(gx-14, gy-14), (gx+14, gy+14)], outline=mc + (240,), width=4)
        od.polygon([(gx, gy-18), (gx+8, gy), (gx, gy+18), (gx-8, gy)], fill=mc + (250,))
    else:  # Selene (`mystic_almond`)
        for sx in (-1, 1):
            cx_e = 312 + sx * 68
            od.ellipse([R(cx_e-32, 688), R(cx_e+32, 714)], fill=(99, 102, 241, 55))
        od.polygon(Rpts([(264, 616), (312, 604), (360, 616), (312, 625)]), fill=lc + (205,))
        mx, my = R(368, 684)
        od.ellipse([(mx-3.5, my-3.5), (mx+3.5, my+3.5)], fill=(24, 14, 28, 245))

    im = Image.alpha_composite(im, ov.filter(ImageFilter.GaussianBlur(1.2)))

im.convert("RGB").save(dst_png, quality=94)
"""
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as tf:
        tf.write(helper_code)
        script_path = tf.name
    try:
        subprocess.run(
            ["/usr/bin/python3", script_path, src_png, dst_png, json.dumps(spec)],
            check=True,
        )
    finally:
        if os.path.exists(script_path):
            os.remove(script_path)


def hex_to_rgba(h: str, a: float = 1.0) -> tuple[float, float, float, float]:
    h = h.lstrip("#")
    vals = []
    for c in (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0):
        vals.append(((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92)
    return (vals[0], vals[1], vals[2], a)


def make_prop_mat(name: str, hex_col: str, metallic: float = 0.2, roughness: float = 0.45, emission: float = 0.0):
    import bpy

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    rgba = hex_to_rgba(hex_col)
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = rgba
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission
    return mat


def attach_signature_3d_face_prop(
    spec: dict[str, Any],
    face_obj,
    arm,
    head_bone_name: str,
    center,
    lat_axis,
    fwd_axis,
    up_axis,
    w_face: float,
    d_face: float,
    h_face: float,
    z_chin: float,
) -> None:
    """Builds clean, organic, subdivided 3D signature blindfolds, Oni half-masks, visors, & mustaches rigged to Head!"""
    import bmesh
    import bpy
    from mathutils import Vector

    prop = spec.get("prop")
    if not prop:
        return

    # Remove any old face prop from prior run
    for old in list(bpy.data.objects):
        if old.type == "MESH" and old.name.startswith("Orig_FaceProp_"):
            bpy.data.objects.remove(old, do_unlink=True)

    inv_face_mw = face_obj.matrix_world.inverted()

    def P(u_lat: float, v_fwd: float, w_up: float) -> Vector:
        return (
            Vector((center.x, center.y, z_chin))
            + lat_axis * (u_lat * w_face * 0.5)
            + fwd_axis * (v_fwd * d_face * 0.5)
            + up_axis * (w_up * h_face)
        )

    def build_obj(name: str, bm, mat, subdiv_lvl: int = 1):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for v in bm.verts:
            v.co = inv_face_mw @ v.co
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = True
        obj = bpy.data.objects.new(name, me)
        obj.data.materials.append(mat)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = face_obj.parent
        obj.matrix_parent_inverse = face_obj.matrix_parent_inverse.copy()
        obj.matrix_basis = face_obj.matrix_basis.copy()
        if arm is not None:
            if obj.parent is None:
                obj.parent = arm
                obj.matrix_parent_inverse = arm.matrix_world.inverted()
            vg = obj.vertex_groups.new(name=head_bone_name)
            vg.add(list(range(len(me.vertices))), 1.0, "REPLACE")
            if subdiv_lvl > 0:
                bpy.context.view_layer.objects.active = obj
                sub = obj.modifiers.new(name="SmoothProp", type="SUBSURF")
                sub.levels = subdiv_lvl
                sub.render_levels = subdiv_lvl
                bpy.ops.object.modifier_apply(modifier=sub.name)
                vg_sub = obj.vertex_groups.get(head_bone_name) or obj.vertex_groups.new(name=head_bone_name)
                vg_sub.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
            amod = obj.modifiers.new(name="Armature", type="ARMATURE")
            amod.object = arm
        return obj

    phex = spec.get("prop_hex", "#1e1b4b")

    if prop == "kensai_blindfold":
        # Curved cloth blindfold band wrapping smoothly from left temple across eyes (`w_up ~ 0.48`) to right temple!
        bm = bmesh.new()
        rings = 16
        band_h = 0.135
        for i in range(rings + 1):
            ang = -math.pi * 0.56 + (i / rings) * math.pi * 1.12
            su = math.sin(ang) * 1.05
            cv = math.cos(ang) * 1.06
            w_mid = 0.48 + 0.018 * math.cos(ang)
            v_bot = bm.verts.new(P(su, cv, w_mid - band_h * 0.5))
            v_top = bm.verts.new(P(su, cv, w_mid + band_h * 0.5))
            if i > 0:
                bm.faces.new([prev_bot, v_bot, v_top, prev_top])
            prev_bot, prev_top = v_bot, v_top
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=w_face * 0.035)
        mat = make_prop_mat("Orig_BlindfoldMat", phex, metallic=0.05, roughness=0.72)
        build_obj("Orig_FaceProp_Blindfold", bm, mat, subdiv_lvl=1)

    elif prop == "oni_half_mask":
        # Contoured samurai/Oni lower face guard covering jaw, cheeks, & mouth (`w_up = 0.01..0.38`, exposing fierce eyes above!)
        bm = bmesh.new()
        cols, rows = 12, 6
        grid = []
        for r in range(rows + 1):
            tv = r / rows  # 0 = chin tip, 1 = nose bridge / cheekbones
            w_up = 0.01 + tv * 0.37
            width_t = 0.44 + 0.62 * math.sin(tv * math.pi * 0.68)
            row_vs = []
            for c in range(cols + 1):
                ang = -math.pi * 0.50 + (c / cols) * math.pi * 1.00
                su = math.sin(ang) * width_t * 1.05
                cv = math.cos(ang) * (0.84 + 0.28 * math.sin(tv * math.pi * 0.7))
                row_vs.append(bm.verts.new(P(su, cv, w_up)))
            grid.append(row_vs)
        for r in range(rows):
            for c in range(cols):
                bm.faces.new([grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]])
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=w_face * 0.04)
        mat = make_prop_mat("Orig_OniMaskMat", phex, metallic=0.55, roughness=0.34)
        build_obj("Orig_FaceProp_OniMask", bm, mat, subdiv_lvl=1)

        # Twin golden Oni fangs on the mask!
        bm_f = bmesh.new()
        for sg in (-1, 1):
            b0 = bm_f.verts.new(P(sg * 0.34, 1.06, 0.14))
            b1 = bm_f.verts.new(P(sg * 0.46, 1.00, 0.16))
            b2 = bm_f.verts.new(P(sg * 0.38, 1.12, 0.17))
            tip = bm_f.verts.new(P(sg * 0.41, 1.14, 0.29))
            bm_f.faces.new([b0, b1, tip])
            bm_f.faces.new([b1, b2, tip])
            bm_f.faces.new([b2, b0, tip])
        gold_m = make_prop_mat("Orig_OniFangGoldMat", "#fbbf24", metallic=0.86, roughness=0.22)
        build_obj("Orig_FaceProp_OniFangsGold", bm_f, gold_m, subdiv_lvl=1)

    elif prop in ("crimson_visor_shades", "amber_admiral_shades", "cyber_visor"):
        # Sleek curved anime visor/sunglasses across eye line (`w_up = 0.43..0.56`)
        bm = bmesh.new()
        wing_lift = 0.08 if prop == "crimson_visor_shades" else (0.035 if prop == "cyber_visor" else 0.01)
        segs = 14
        for i in range(segs + 1):
            fr = (i / segs) * 2.0 - 1.0  # -1..1
            ang = fr * math.pi * 0.46
            su = math.sin(ang) * 1.05
            cv = math.cos(ang) * 1.08
            notch = 0.04 * math.exp(-(fr * fr) / 0.03)
            lift = abs(fr) * wing_lift
            v_b = bm.verts.new(P(su, cv, 0.42 + notch + lift))
            v_t = bm.verts.new(P(su, cv, 0.55 + lift * 1.25))
            if i > 0:
                bm.faces.new([pb, v_b, v_t, pt])
            pb, pt = v_b, v_t
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=w_face * 0.03)
        emis = 1.45 if prop == "cyber_visor" else 0.35
        mat = make_prop_mat("Orig_VisorMat", phex, metallic=0.75, roughness=0.18, emission=emis)
        build_obj("Orig_FaceProp_Visor", bm, mat, subdiv_lvl=1)

    elif prop in ("white_crescent_mustache", "sovereign_black_mustache", "dragon_whisker_mustache"):
        # Iconic 3D swept tapering anime mustache anchored on the philtrum under the nose (`w_up ~ 0.235`)!
        bm = bmesh.new()
        span = 1.72 if prop == "white_crescent_mustache" else (1.48 if prop == "dragon_whisker_mustache" else 1.15)
        curl_up = 0.30 if prop == "white_crescent_mustache" else (0.16 if prop == "sovereign_black_mustache" else -0.18)
        thick_base = 0.080 if prop == "white_crescent_mustache" else 0.052
        for sg in (-1, 1):
            n_st = 10
            prev_ring = None
            for s in range(n_st + 1):
                t = s / n_st
                u = sg * (0.02 + (t ** 0.92) * span)
                v = 1.08 - (t ** 1.4) * 0.36
                w = 0.235 + (t ** 1.7) * curl_up
                rad = max(0.008, thick_base * (1.0 - (t ** 1.35) * 0.92))
                c_pt = P(u, v, w)
                ring = []
                for k in range(8):
                    ka = (k / 8) * math.pi * 2
                    off = up_axis * (math.sin(ka) * rad * h_face) + fwd_axis * (math.cos(ka) * rad * d_face * 0.7)
                    ring.append(bm.verts.new(c_pt + off))
                if prev_ring is not None:
                    for k in range(8):
                        kn = (k + 1) % 8
                        bm.faces.new([prev_ring[k], ring[k], ring[kn], prev_ring[kn]])
                prev_ring = ring
        mat = make_prop_mat("Orig_MustacheMat", phex, metallic=0.08, roughness=0.55)
        build_obj("Orig_FaceProp_Mustache", bm, mat, subdiv_lvl=1)

    elif prop == "sea_dragon_tusks":
        bm = bmesh.new()
        for sg in (-1, 1):
            b0 = bm.verts.new(P(sg * 0.32, 0.98, 0.13))
            b1 = bm.verts.new(P(sg * 0.44, 0.92, 0.14))
            b2 = bm.verts.new(P(sg * 0.36, 1.06, 0.16))
            tip = bm.verts.new(P(sg * 0.42, 1.12, 0.28))
            bm.faces.new([b0, b1, tip])
            bm.faces.new([b1, b2, tip])
            bm.faces.new([b2, b0, tip])
        mat = make_prop_mat("Orig_TusksMat", "#fefce8", metallic=0.15, roughness=0.35)
        build_obj("Orig_FaceProp_Tusks", bm, mat, subdiv_lvl=1)


def process_glb(glb_path: str, recalibrate_only: bool = False) -> str:
    import bpy
    from mathutils import Vector

    fname = os.path.basename(glb_path)
    if fname in PROTECTED_GLBS:
        return "protected"
    spec = lookup_hero_face_spec(fname)
    if spec is None:
        return "no_spec"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    bpy.context.view_layer.update()

    face_obj = next(
        (
            o
            for o in bpy.data.objects
            if o.type == "MESH"
            and ("AnimeFace" in o.name or "HeadFace" in o.name)
            and "outline" not in o.name.lower()
        ),
        None,
    )
    if face_obj is None:
        return "no_face_mesh"

    skull_obj = next(
        (
            o
            for o in bpy.data.objects
            if o.type == "MESH" and "InnerSkull" in o.name and "outline" not in o.name.lower()
        ),
        None,
    )
    neck_obj = next(
        (
            o
            for o in bpy.data.objects
            if o.type == "MESH" and "_neck" in o.name.lower() and "outline" not in o.name.lower()
        ),
        None,
    )
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)

    # Find TRUE dominant Head bone name driving `face_obj` (NEVER `vertex_groups[0]` which is `_rootJoint`!)
    vg_weights: dict[int, float] = {}
    for v in face_obj.data.vertices:
        for g in v.groups:
            vg_weights[g.group] = vg_weights.get(g.group, 0.0) + g.weight
    if vg_weights:
        best_gi = max(vg_weights, key=vg_weights.get)
        head_bone_name = face_obj.vertex_groups[best_gi].name
    elif len(face_obj.vertex_groups) > 0:
        head_bone_name = face_obj.vertex_groups[-1].name
    else:
        head_bone_name = "Head"

    HEAD_PART_TOKENS = (
        "animeface",
        "headface",
        "innerskull",
        "animehair",
        "sculptedbeard",
        "ponytailring",
        "_hg_",
        "goggle",
        "headband",
    )

    # Measure true body height below head (strictly excluding Blender glTF `Icosphere` bone widget and head parts!)
    scene_objs = set(bpy.context.scene.objects)
    body_zs = []
    for o in bpy.data.objects:
        if (
            o in scene_objs
            and o.type == "MESH"
            and o.name != "Icosphere"
            and "icosphere" not in o.name.lower()
            and "outline" not in o.name.lower()
            and not o.name.startswith("Orig_FaceProp_")
            and not any(tok in o.name.lower() for tok in HEAD_PART_TOKENS)
            and (arm is None or o.parent == arm or o.name.startswith("Orig_"))
        ):
            for v in o.data.vertices:
                body_zs.append((o.matrix_world @ v.co).z)
    if not body_zs:
        return "empty"
    z_floor, z_body_top = min(body_zs), max(body_zs)

    # Optional torso slimming for Astralia (`bigmom` base mesh -> regal Valkyrie Empress!)
    if spec.get("slim_torso") and not recalibrate_only:
        H_body = max(1e-5, z_body_top - z_floor)
        for o in bpy.data.objects:
            if o in scene_objs and o.type == "MESH" and not o.name.startswith("Orig_") and o.name != "Icosphere":
                xs = [v.co.x for v in o.data.vertices]
                cx_m = 0.5 * (min(xs) + max(xs)) if xs else 0.0
                for v in o.data.vertices:
                    rel_h = ((o.matrix_world @ v.co).z - z_floor) / H_body
                    if 0.20 < rel_h < 0.96:
                        waist_bell = math.sin(((rel_h - 0.20) / 0.76) * math.pi)
                        slim_x = 1.0 - 0.34 * waist_bell
                        slim_y = 1.0 - 0.36 * waist_bell
                        v.co.x = cx_m + (v.co.x - cx_m) * slim_x
                        v.co.y *= slim_y
                o.data.update()

    # Determine exact local head coordinate basis (`lat_axis`, `fwd_axis`, `up_axis = +Z`)
    up_axis = Vector((0.0, 0.0, 1.0))
    f_pts = [face_obj.matrix_world @ v.co for v in face_obj.data.vertices]
    f_center = sum(f_pts, Vector((0.0, 0.0, 0.0))) / max(1, len(f_pts))
    if skull_obj is not None and len(skull_obj.data.vertices) > 0:
        s_pts = [skull_obj.matrix_world @ v.co for v in skull_obj.data.vertices]
        s_center = sum(s_pts, Vector((0.0, 0.0, 0.0))) / len(s_pts)
        delta_xy = Vector((f_center.x - s_center.x, f_center.y - s_center.y, 0.0))
        fwd_axis = delta_xy.normalized() if delta_xy.length > 1e-6 else Vector((0.0, -1.0, 0.0))
    else:
        fwd_axis = Vector((0.0, -1.0, 0.0))
    lat_axis = fwd_axis.cross(up_axis).normalized()

    # Measure current `Orig_*_AnimeFace` dimensions along (`lat_axis`, `fwd_axis`, `up_axis`)
    u_vals = [(p - f_center).dot(lat_axis) for p in f_pts]
    v_vals = [(p - f_center).dot(fwd_axis) for p in f_pts]
    z_vals = [p.z for p in f_pts]
    cur_w = max(1e-6, max(u_vals) - min(u_vals))
    cur_d = max(1e-6, max(v_vals) - min(v_vals))
    cur_h = max(1e-6, max(z_vals) - min(z_vals))
    z_chin = min(z_vals)
    u_mid = 0.5 * (min(u_vals) + max(u_vals))
    v_mid = 0.5 * (min(v_vals) + max(v_vals))
    head_origin = f_center + lat_axis * u_mid + fwd_axis * v_mid
    head_origin.z = z_chin

    # Measure untouched `Orig_*_Neck` lateral width & top Z as ground-truth anatomical anchor!
    neck_w = 0.0
    z_neck_top = z_chin
    if neck_obj is not None and len(neck_obj.data.vertices) > 0:
        n_pts = [neck_obj.matrix_world @ v.co for v in neck_obj.data.vertices]
        n_u = [(p - f_center).dot(lat_axis) for p in n_pts]
        neck_w = max(1e-6, max(n_u) - min(n_u))
        z_neck_top = max(p.z for p in n_pts)

    H_shoulder_neck = max(1e-5, max(z_neck_top, z_chin) - z_floor)

    # Compute ideal non-stretched, non-squashed anime head width & height in the exact armature world unit!
    aspect = float(spec.get("aspect", 1.14))
    hscale = float(spec.get("head_scale", 1.0))
    jaw_pinch = float(spec.get("jaw_pinch", 0.0))
    jaw_sq = float(spec.get("jaw_square", 0.0))
    cheek = float(spec.get("cheek", 0.0))
    eye_slant = float(spec.get("eye_slant", 0.0))
    brow_depth = float(spec.get("brow_depth", 0.0))

    anat_h = H_shoulder_neck * (0.144 if spec.get("slim_torso") else 0.154) * hscale
    anat_w = anat_h / aspect
    if neck_w > 0.0:
        min_neck_mul = 1.92 if spec.get("gender") == "F" else 1.66
        max_neck_mul = 2.48 if spec.get("gender") == "F" else 2.38
        anat_w = max(neck_w * min_neck_mul, min(neck_w * max_neck_mul, anat_w))

    target_h = anat_w * aspect
    if recalibrate_only:
        widening = max(1.0, 1.0 + max(0.0, cheek) * 0.85, 1.0 + max(0.0, jaw_sq) * 0.72)
        target_w = anat_w * widening
    else:
        target_w = anat_w
    target_d = anat_w * 0.74

    scale_lat = target_w / cur_w
    scale_vert = target_h / cur_h
    scale_fwd = target_d / cur_d

    # Collect ALL head-attached `Orig_*` meshes so hair, skull, face, beard, headgear & outlines scale together seamlessly!
    head_meshes = [
        o
        for o in bpy.data.objects
        if o.type == "MESH"
        and o.name.startswith("Orig_")
        and any(tok in o.name.lower() for tok in HEAD_PART_TOKENS)
    ]

    recal_chin_widen = float(spec.get("recal_chin_widen", 0.0)) if recalibrate_only else 0.0
    for obj in head_meshes:
        mw = obj.matrix_world
        inv_mw = mw.inverted()
        is_any_face = "animeface" in obj.name.lower() or "headface" in obj.name.lower()
        is_face_shell = is_any_face and not recalibrate_only
        for vert in obj.data.vertices:
            wp = mw @ vert.co
            rel = wp - head_origin
            lu = rel.dot(lat_axis) * scale_lat
            lv = rel.dot(fwd_axis) * scale_fwd
            lz = rel.z * scale_vert

            if is_any_face and recal_chin_widen > 0.0:
                nz = max(0.0, min(1.3, lz / max(1e-6, target_h)))
                jaw_zone = max(0.0, 1.0 - nz / 0.48)
                lu *= 1.0 + recal_chin_widen * jaw_zone

            if is_face_shell:
                # Normalized coordinates within the face (`nu in [-1..1]`, `nz in [0..1]`)
                nu = lu / max(1e-6, target_w * 0.5)
                nz = max(0.0, min(1.3, lz / max(1e-6, target_h)))

                # 1. Distinct Jaw Pinch / V-Line vs Broad Square Masculine Jaw
                jaw_zone = max(0.0, 1.0 - nz / 0.52)
                sq_corner = jaw_sq * max(0.0, 1.0 - abs(nz - 0.18) / 0.22) * (0.4 + 0.6 * abs(nu))
                cheek_zone = cheek * math.exp(-((nz - 0.46) ** 2) / 0.028)
                lu *= 1.0 + jaw_pinch * jaw_zone + sq_corner + cheek_zone

                # 2. 3D Eye-Socket Slant (fierce cat-eye/predator upward slant vs gentle downward outer tilt!)
                eye_band = math.exp(-((nz - 0.63) ** 2) / 0.022)
                lz += eye_slant * target_h * (abs(nu) - 0.35) * eye_band

                # 3. 3D Heroic Brow-Ridge Overhang
                brow_band = math.exp(-((nz - 0.74) ** 2) / 0.015) * max(0.0, lv / max(1e-6, target_d * 0.5))
                lv += brow_depth * target_d * 0.5 * brow_band

            new_wp = head_origin + lat_axis * lu + fwd_axis * lv + up_axis * lz
            vert.co = inv_mw @ new_wp
        obj.data.update()

    # Attach 2D-matched 3D signature blindfold / Oni half-mask / visor / mustache / tusks!
    attach_signature_3d_face_prop(
        spec=spec,
        face_obj=face_obj,
        arm=arm,
        head_bone_name=head_bone_name,
        center=head_origin,
        lat_axis=lat_axis,
        fwd_axis=fwd_axis,
        up_axis=up_axis,
        w_face=target_w,
        d_face=target_d,
        h_face=target_h,
        z_chin=head_origin.z,
    )

    if not recalibrate_only:
        # Repaint the packed face image texture (`*face*`) with hero-unique eyes, brows, scars, & mouth!
        face_imgs = [
            im
            for im in bpy.data.images
            if "face" in im.name.lower() and im.size[0] > 0 and im.size[1] > 0
        ]
        if not face_imgs:
            for mat in face_obj.data.materials:
                if mat and mat.use_nodes:
                    for nd in mat.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and getattr(nd, "image", None) is not None:
                            face_imgs.append(nd.image)

        for fimg in face_imgs:
            with tempfile.TemporaryDirectory() as td:
                src_p = os.path.join(td, "src_face.png")
                dst_p = os.path.join(td, "dst_face.png")
                fimg.filepath_raw = src_p
                fimg.file_format = "PNG"
                fimg.save()
                paint_distinct_face_png_via_system_pil(src_p, dst_p, spec)
                new_im = bpy.data.images.load(dst_p)
                fimg.scale(new_im.size[0], new_im.size[1])
                fimg.pixels[:] = new_im.pixels[:]
                fimg.update()
                try:
                    fimg.pack()
                except Exception:
                    pass
                bpy.data.images.remove(new_im)

    tmp_out = f"{glb_path}.face_tmp.glb"
    bpy.ops.export_scene.gltf(
        filepath=tmp_out,
        export_format="GLB",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_tangents=False,
        export_materials="EXPORT",
        export_animations=True,
        export_skins=True,
        export_morph=True,
        export_lights=False,
        export_cameras=False,
    )
    os.replace(tmp_out, glb_path)
    return f"ok (w={cur_w:.4f}->{target_w:.4f}, h={cur_h:.4f}->{target_h:.4f}, neck_w={neck_w:.4f}, prop={spec.get('prop','none')})"


def main() -> None:
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--shard", type=int, default=0)
    ap.add_argument("--num-shards", type=int, default=1)
    ap.add_argument("--start-index", type=int, default=1)
    ap.add_argument("--only", type=str, default="")
    ap.add_argument("--filter-prefixes", type=str, default="")
    ap.add_argument("--recalibrate-only", action="store_true")
    args = ap.parse_args(argv)

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for stale in glob.glob(os.path.join(root, "public/models/*_orig/*.face_tmp.glb")):
        try:
            os.remove(stale)
        except OSError:
            pass
    if args.only:
        targets = [os.path.join(root, args.only)]
    else:
        targets = sorted(
            glob.glob(os.path.join(root, "public/models/heroes_orig/*.glb"))
            + glob.glob(os.path.join(root, "public/models/outfits_orig/*.glb"))
        )
        targets = [p for p in targets if os.path.basename(p) not in PROTECTED_GLBS]
        if args.filter_prefixes:
            pfxs = tuple(x.strip().lower() for x in args.filter_prefixes.split(",") if x.strip())
            targets = [p for p in targets if os.path.basename(p).lower().startswith(pfxs)]
        targets = [p for i, p in enumerate(targets) if i % args.num_shards == args.shard]

    print(
        f"[Face Diversify Shard {args.shard + 1}/{args.num_shards}] Upgrading {len(targets)} GLBs (start={args.start_index}, recalibrate_only={args.recalibrate_only}) ...",
        flush=True,
    )
    for idx, p in enumerate(targets, 1):
        if idx < args.start_index:
            continue
        status = process_glb(p, recalibrate_only=args.recalibrate_only)
        print(f"  [{idx}/{len(targets)}] {os.path.basename(p)}: {status}", flush=True)
    print(f"[Face Diversify Shard {args.shard + 1}/{args.num_shards}] DONE!", flush=True)


if __name__ == "__main__":
    main()
