#!/usr/bin/env python3
"""Studio v5 Batch Builder — Part 1: Raizen (Zoro, 10 GLBs) & Part 2: Veyron (Sanji, 9 GLBs).

Builds 19 high-detail rigged Original-IP 3D anime `.glb` models + 19 viral `512x640` Cycles
Key-Visual portraits (`samples=18`) at the approved Hero #1 (`build_kaelen_orig_v4.py`) standard:
  - 100% isolated from live production (`public/models/heroes_orig/`, `public/models/outfits_orig/`,
    `public/assets/portraits_orig/`).
  - 100% preserves real sculpted 3D character meshes, 5-finger hands, katanas, suits, armatures,
    and all embedded combat animation actions via `orig_studio_v5_kit.resolve_source_glb(...)`.
  - Strips copyrighted One Piece props & motifs (all Sanji cigarette meshes `< 250 verts`, curly
    spiral eyebrows & chin goatee, Germa "3" cape badge, Elbaf bone goggles, Zoro pirate forehead
    bandana, moss-green marimo hair & temple tufts, diagonal Mihawk chest scar), restyles 2K->1K
    cel-shaded textures with natural warm anime skin protection, and attaches bespoke rigged 3D
    wolf-cut samurai / swept chevalier hair crowns, high gold-piped sovereign collars, diadems,
    cyber-visors, dragon horns, royal capes, elemental halos, and `#141020` manga ink outlines.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from typing import Any

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as kit

ROOT_DIR = kit.ROOT_DIR
WORK_DIR = "/tmp/v5_batch_swords_kicks"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v5_batch_swords_kicks.png"

HERO_ORIG_DIR = os.path.join(ROOT_DIR, "public/models/heroes_orig")
OUTFIT_ORIG_DIR = os.path.join(ROOT_DIR, "public/models/outfits_orig")
PORTRAIT_ORIG_DIR = os.path.join(ROOT_DIR, "public/assets/portraits_orig")


# =============================================================================
# Complete 19-Model Specification Table (10 Raizen + 9 Veyron)
# =============================================================================

SPECS: list[dict[str, Any]] = [
    # -------------------------------------------------------------------------
    # PART 1: RAIZEN — Tam Tuyệt Kiếm Thánh (10 GLBs + 10 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "zoro_fishman",
        "char": "raizen",
        "src_glb": "zoro_fishman.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_fishman.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "zoro_fishman.jpg"),
        "accent": "#10b981",
        "secondary": "#38bdf8",
        "coat_hex": "#111827",
        "sash_hex": "#059669",
        "pants_hex": "#0b1120",
        "gold_hex": "#eab308",
        "glow_hex": "#10b981",
        "hair_root": "#b6c5da",
        "hair_tip": "#10b981",
        "hair_style": "tempest_spiky",
        "headgear": "star_diadem",
        "collar_hex": "#111827",
        "add_collar": True,
        "halo_kind": "none",
    },
    {
        "slug": "zoro_asura_fishman",
        "char": "raizen",
        "src_glb": "zoro_asura_fishman.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_asura_fishman.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "forms/zoro_asura_fishman.jpg"),
        "accent": "#a855f7",
        "secondary": "#ec4899",
        "coat_hex": "#1a1033",
        "sash_hex": "#9333ea",
        "pants_hex": "#120b24",
        "gold_hex": "#f59e0b",
        "glow_hex": "#d946ef",
        "hair_root": "#c8b6e2",
        "hair_tip": "#9333ea",
        "hair_style": "solar_flames",
        "headgear": "dragon_horns",
        "collar_hex": "#1e1136",
        "add_collar": True,
        "halo_kind": "thunder_ring",
        "is_asura": True,
    },
    {
        "slug": "zoro_koh_fishman",
        "char": "raizen",
        "src_glb": "zoro_koh_fishman.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_koh_fishman.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "forms/zoro_koh_fishman.jpg"),
        "accent": "#22c55e",
        "secondary": "#facc15",
        "coat_hex": "#062c21",
        "sash_hex": "#eab308",
        "pants_hex": "#091815",
        "gold_hex": "#facc15",
        "glow_hex": "#22c55e",
        "hair_root": "#b8d4c8",
        "hair_tip": "#16a34a",
        "hair_style": "solar_flames",
        "headgear": "star_diadem",
        "collar_hex": "#063729",
        "add_collar": True,
        "halo_kind": "solar_ribbon",
    },
    {
        "slug": "zoro_pre_ts",
        "char": "raizen",
        "src_glb": "zoro_pre_ts.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_pre_ts.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "zoro_pre_ts.jpg"),
        "accent": "#22c55e",
        "secondary": "#0ea5e9",
        "coat_hex": "#1e40af",      # azure-navy & silver-white swordsman tunic
        "sash_hex": "#059669",      # dark-emerald sash
        "pants_hex": "#0f172a",     # midnight-navy trousers
        "gold_hex": "#eab308",
        "glow_hex": "#0ea5e9",
        "hair_root": "#b6c5da",
        "hair_tip": "#0d9488",
        "hair_style": "tempest_spiky",
        "headgear": "none",
        "collar_hex": "#0f294a",
        "add_collar": True,
        "halo_kind": "none",
        "is_pre_ts": True,
    },
    {
        "slug": "zoro_pre_ts_classic",
        "char": "raizen",
        "src_glb": "zoro_pre_ts_classic.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_pre_ts_classic.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "forms/zoro_pre_ts_classic.jpg"),
        "accent": "#14b8a6",
        "secondary": "#eab308",
        "coat_hex": "#162033",      # midnight-obsidian tactical swordsman tunic
        "sash_hex": "#0d9488",      # emerald-teal haramaki sash
        "pants_hex": "#0b1120",     # obsidian trousers & battle bandana
        "gold_hex": "#eab308",
        "glow_hex": "#2dd4bf",
        "hair_root": "#b4c3d8",
        "hair_tip": "#0d9488",
        "hair_style": "tempest_spiky",
        "headgear": "cyber_visor",
        "collar_hex": "#0f172a",
        "add_collar": True,
        "halo_kind": "none",
        "is_pre_ts": True,
        "keep_bandana": True,
    },
    {
        "slug": "zoro_asura",
        "char": "raizen",
        "src_glb": "zoro_asura.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "zoro_asura.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "forms/zoro_asura.jpg"),
        "accent": "#9333ea",
        "secondary": "#f43f5e",
        "coat_hex": "#3b0a28",      # deep crimson-violet phantom tunic
        "sash_hex": "#9333ea",      # royal violet sash
        "pants_hex": "#170b29",     # dark phantom violet-obsidian pants
        "gold_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "hair_root": "#cfb8dc",
        "hair_tip": "#e11d48",
        "hair_style": "solar_flames",
        "headgear": "dragon_horns",
        "collar_hex": "#3b0a28",
        "add_collar": True,
        "halo_kind": "star_crest",
        "is_asura": True,
    },
    {
        "slug": "zoro_egghead_ssg",
        "char": "raizen",
        "src_glb": "zoro_egghead_ssg.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "zoro_egghead_ssg.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/zoro_egghead_ssg.jpg"),
        "accent": "#06b6d4",
        "secondary": "#38bdf8",
        "coat_hex": "#0f172a",
        "sash_hex": "#0891b2",
        "pants_hex": "#090d16",
        "gold_hex": "#38bdf8",
        "glow_hex": "#22d3ee",
        "hair_root": "#b8cadc",
        "hair_tip": "#0891b2",
        "hair_style": "tempest_spiky",
        "headgear": "cyber_visor",
        "collar_hex": "#0f172a",
        "add_collar": False,        # already has sculpted 3D ZoroSSG tech collar
        "halo_kind": "none",
    },
    {
        "slug": "zoro_elbaf_viking",
        "char": "raizen",
        "src_glb": "zoro_elbaf_viking.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "zoro_elbaf_viking.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/zoro_elbaf_viking.jpg"),
        "accent": "#dc2626",
        "secondary": "#f59e0b",
        "coat_hex": "#1f2430",
        "sash_hex": "#b91c1c",
        "pants_hex": "#131620",
        "gold_hex": "#f59e0b",
        "glow_hex": "#ef4444",
        "hair_root": "#bdbfc9",
        "hair_tip": "#dc2626",
        "hair_style": "tempest_spiky",
        "headgear": "dragon_horns",
        "collar_hex": "#7f1d1d",
        "add_collar": False,        # already has sculpted 3D FurMantle around neck
        "halo_kind": "none",
    },
    {
        "slug": "zoro_onigashima_coat",
        "char": "raizen",
        "src_glb": "zoro_onigashima_coat.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "zoro_onigashima_coat.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/zoro_onigashima_coat.jpg"),
        "accent": "#e11d48",
        "secondary": "#f59e0b",
        "coat_hex": "#16111f",
        "sash_hex": "#be123c",
        "pants_hex": "#0d0b14",
        "gold_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "hair_root": "#c2c4d2",
        "hair_tip": "#e11d48",
        "hair_style": "tempest_spiky",
        "headgear": "star_diadem",
        "collar_hex": "#1f1024",
        "add_collar": True,
        "halo_kind": "none",
    },
    {
        "slug": "zoro_skypiea_goggles",
        "char": "raizen",
        "src_glb": "zoro_skypiea_goggles.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "zoro_skypiea_goggles.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/zoro_skypiea_goggles.jpg"),
        "accent": "#0ea5e9",
        "secondary": "#facc15",
        "coat_hex": "#1d4ed8",
        "sash_hex": "#eab308",
        "pants_hex": "#0f172a",
        "gold_hex": "#facc15",
        "glow_hex": "#38bdf8",
        "hair_root": "#b8c9dc",
        "hair_tip": "#0284c7",
        "hair_style": "tempest_spiky",
        "headgear": "none",         # uses enhanced sculpted 3D Zoro_Skypiea aero-goggles
        "collar_hex": "#1e3a8a",
        "add_collar": True,
        "halo_kind": "none",
        "is_pre_ts": True,
    },

    # -------------------------------------------------------------------------
    # PART 2: VEYRON — Hỏa Cước Công Tử (9 GLBs + 9 Portraits)
    # -------------------------------------------------------------------------
    {
        "slug": "sanji_fishman",
        "char": "veyron",
        "src_glb": "sanji_fishman.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "sanji_fishman.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "sanji_fishman.jpg"),
        "accent": "#38bdf8",
        "secondary": "#f59e0b",
        "suit_hex": "#0f295c",
        "shirt_hex": "#e0f2fe",
        "tie_hex": "#f59e0b",
        "gold_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "hair_root": "#b8c8dc",
        "hair_tip": "#0284c7",
        "headgear": "none",
        "collar_hex": "#0f295c",
        "add_collar": True,
        "halo_kind": "star_crest",
    },
    {
        "slug": "sanji_pre_ts",
        "char": "veyron",
        "src_glb": "sanji_pre_ts.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "sanji_pre_ts.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "sanji_pre_ts.jpg"),
        "accent": "#f59e0b",
        "secondary": "#3b82f6",
        "suit_hex": "#181224",
        "shirt_hex": "#991b1b",
        "tie_hex": "#eab308",
        "gold_hex": "#eab308",
        "glow_hex": "#f59e0b",
        "hair_root": "#bdc9db",
        "hair_tip": "#2563eb",
        "headgear": "none",
        "collar_hex": "#7f1d1d",
        "add_collar": True,
        "halo_kind": "none",
        "is_pre_ts": True,
    },
    {
        "slug": "sanji_pre_ts_classic",
        "char": "veyron",
        "src_glb": "sanji_pre_ts_classic.glb",
        "is_outfit": False,
        "out_glb": os.path.join(HERO_ORIG_DIR, "sanji_pre_ts_classic.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "forms/sanji_pre_ts_classic.jpg"),
        "accent": "#f97316",
        "secondary": "#ef4444",
        "suit_hex": "#7f1d1d",
        "shirt_hex": "#1f1218",
        "tie_hex": "#f59e0b",
        "gold_hex": "#fbbf24",
        "glow_hex": "#fb923c",
        "hair_root": "#cbbfb8",
        "hair_tip": "#ea580c",
        "headgear": "cyber_visor",
        "collar_hex": "#991b1b",
        "add_collar": True,
        "halo_kind": "solar_ribbon",
        "is_pre_ts": True,
    },
    {
        "slug": "sanji_elbaf_viking",
        "char": "veyron",
        "src_glb": "sanji_elbaf_viking.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_elbaf_viking.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_elbaf_viking.jpg"),
        "accent": "#38bdf8",
        "secondary": "#f59e0b",
        "suit_hex": "#1e3a8a",
        "shirt_hex": "#e0f2fe",
        "tie_hex": "#f59e0b",
        "gold_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "hair_root": "#b8c8dc",
        "hair_tip": "#0284c7",
        "headgear": "dragon_horns",
        "collar_hex": "#1e3a8a",
        "add_collar": True,
        "halo_kind": "none",
        "is_cake": True,
    },
    {
        "slug": "sanji_mr_prince",
        "char": "veyron",
        "src_glb": "sanji_mr_prince.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_mr_prince.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_mr_prince.jpg"),
        "accent": "#38bdf8",
        "secondary": "#eab308",
        "suit_hex": "#dce7f5",      # white-cobalt & gold gala vest/suit
        "shirt_hex": "#1d4ed8",     # royal cobalt dress shirt
        "tie_hex": "#eab308",
        "gold_hex": "#eab308",
        "glow_hex": "#22d3ee",
        "hair_root": "#bccbe0",
        "hair_tip": "#0284c7",
        "headgear": "cyber_visor",
        "collar_hex": "#1e40af",
        "add_collar": True,
        "halo_kind": "none",
        "is_pre_ts": True,
    },
    {
        "slug": "sanji_onigashima_suit",
        "char": "veyron",
        "src_glb": "sanji_onigashima_suit.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_onigashima_suit.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_onigashima_suit.jpg"),
        "accent": "#e11d48",
        "secondary": "#f59e0b",
        "suit_hex": "#6b1028",      # preserve crisp burgundy-gold velvet aristocrat suit
        "shirt_hex": "#18101c",
        "tie_hex": "#f59e0b",
        "gold_hex": "#f59e0b",
        "glow_hex": "#f43f5e",
        "hair_root": "#c6c2d1",
        "hair_tip": "#e11d48",
        "headgear": "none",
        "collar_hex": "#5c0d22",
        "add_collar": True,
        "halo_kind": "none",
        "preserve_suit_tex": True,
    },
    {
        "slug": "sanji_stealth_black",
        "char": "veyron",
        "src_glb": "sanji_stealth_black.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_stealth_black.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_stealth_black.jpg"),
        "accent": "#22d3ee",
        "secondary": "#a855f7",
        "suit_hex": "#15112a",
        "shirt_hex": "#6d28d9",
        "tie_hex": "#22d3ee",
        "gold_hex": "#38bdf8",
        "glow_hex": "#22d3ee",
        "hair_root": "#b6c7dc",
        "hair_tip": "#06b6d4",
        "headgear": "cyber_visor",
        "collar_hex": "#1e1538",
        "add_collar": True,
        "halo_kind": "thunder_ring",
    },
    {
        "slug": "sanji_wano_sangoro",
        "char": "veyron",
        "src_glb": "sanji_wano_sangoro.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_wano_sangoro.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_wano_sangoro.jpg"),
        "accent": "#38bdf8",
        "secondary": "#f59e0b",
        "suit_hex": "#0369a1",
        "shirt_hex": "#fef3c7",
        "tie_hex": "#f59e0b",
        "gold_hex": "#f59e0b",
        "glow_hex": "#38bdf8",
        "hair_root": "#c2cad8",
        "hair_tip": "#d97706",
        "headgear": "star_diadem",
        "collar_hex": "#1e3a8a",
        "add_collar": False,        # kimono collar + flared sleeves already frame shoulders cleanly
        "halo_kind": "none",
    },
    {
        "slug": "sanji_whole_cake_suit",
        "char": "veyron",
        "src_glb": "sanji_whole_cake_suit.glb",
        "is_outfit": True,
        "out_glb": os.path.join(OUTFIT_ORIG_DIR, "sanji_whole_cake_suit.glb"),
        "out_portrait": os.path.join(PORTRAIT_ORIG_DIR, "outfits/sanji_whole_cake_suit.jpg"),
        "accent": "#ef4444",
        "secondary": "#facc15",
        "suit_hex": "#eef2f9",      # royal white-gold prince suit
        "shirt_hex": "#fef3c7",
        "tie_hex": "#dc2626",
        "gold_hex": "#eab308",
        "glow_hex": "#facc15",
        "hair_root": "#c8c5d0",
        "hair_tip": "#d97706",
        "headgear": "star_diadem",
        "collar_hex": "#991b1b",
        "add_collar": True,
        "halo_kind": "none",
        "add_prince_cape": True,
    },
]


# =============================================================================
# UV Masking, True Cranium Landmarks & Mesh Hygiene Helpers
# =============================================================================

def poly_uv_mask(objs: list[bpy.types.Object], w: int, h: int, grow: int = 2) -> np.ndarray:
    """Fast rasterizer of active UV triangles of `objs` into a `(h, w)` boolean mask (PIL y-down!)."""
    out = np.zeros((h, w), dtype=bool)
    for o in objs:
        if o is None or o.type != "MESH" or o.data.uv_layers.active is None:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        for tri in me.loop_triangles:
            pts = []
            for li in tri.loops:
                u = (uv[li].uv.x % 1.0) * w
                y = (1.0 - (uv[li].uv.y % 1.0)) * h
                pts.append((u, y))
            p = np.array(pts, dtype=np.float32)
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-6:
                continue
            sgn = 1.0 if area > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                elen = max(math.hypot(float(edge[0]), float(edge[1])), 1e-6)
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / elen
                inside &= dist >= -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


def clean_scene_and_strip_copyright_props(spec: dict[str, Any]) -> None:
    """Remove unused Icosphere helpers and copyrighted One Piece props safely."""
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        dn = o.data.name.lower()
        on = o.name.lower()
        n_verts = len(o.data.vertices)

        if o.name.startswith("Icosphere") and not o.vertex_groups:
            bpy.data.objects.remove(o, do_unlink=True)
            continue

        # CRITICAL SANJI COPYRIGHT STRIP: cigarette mesh (< 250 verts) & Germa "3" badge
        if spec["char"] == "veyron":
            is_cig = (
                ("cigarette" in dn)
                or ("cigarette" in on)
                or (o.name in ("Object_11", "Object_9") and n_verts < 250)
            )
            if is_cig:
                print(f"  [Strip] Deleted Sanji cigarette mesh: {o.name} ({o.data.name}, {n_verts} verts)")
                bpy.data.objects.remove(o, do_unlink=True)
                continue
            if "stealth3badge" in on or "stealth3badge" in dn:
                print(f"  [Strip] Deleted Germa 3 badge: {o.name}")
                bpy.data.objects.remove(o, do_unlink=True)
                continue
            if spec["slug"] == "sanji_mr_prince" and ("glassesframe" in on or "glasseslens" in on):
                bpy.data.objects.remove(o, do_unlink=True)
                continue

        if spec["slug"] == "zoro_elbaf_viking" and "visorgoggles" in on:
            print(f"  [Strip] Deleted Elbaf bone goggles: {o.name}")
            bpy.data.objects.remove(o, do_unlink=True)
            continue


def strip_post_ts_zoro_pirate_bandana(spec: dict[str, Any], lm: dict[str, Any]) -> None:
    """Remove Zoro's pirate bandana or marimo buzz-cut hair mesh (except `keep_bandana`) after cranium
    measurement so Raizen's full 3D Wolf-Cut Samurai Hairstyle & bangs shine cleanly!"""
    if spec["char"] != "raizen" or spec.get("keep_bandana"):
        return
    removed = []
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        dn = o.data.name.lower()
        if (
            dn.startswith("bandana_pl_zoro_atta01")
            or dn.startswith("hair_bandana_pl_zoro_atta01")
            or dn.startswith("hair_pl_zoro_2yaf01")
        ):
            removed.append(o.name)
            if o in lm["hair_objs"]:
                lm["hair_objs"].remove(o)
            bpy.data.objects.remove(o, do_unlink=True)
    if removed:
        print(f"  [Strip] Replaced base marimo hair/bandana {removed} with full 3D Wolf-Cut Samurai Hair!")


def decimate_dense_subsurf_accessories() -> None:
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            continue
        n_poly = len(o.data.polygons)
        if n_poly <= 5500:
            continue
        ratio = max(0.18, min(0.65, 3600.0 / float(n_poly)))
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        mod = o.modifiers.new("SlimDecimate", "DECIMATE")
        mod.ratio = ratio
        while o.modifiers[0] != mod:
            bpy.ops.object.modifier_move_up(modifier=mod.name)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        kit.set_smooth(o)


def measure_true_cranium_landmarks(arm: bpy.types.Object) -> dict[str, Any]:
    """Discover rig landmarks while locking `head_min`/`head_max` strictly to the primary cranium!"""
    lm = kit.discover_rig_landmarks(arm)
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Icosphere")]

    face_objs = [
        o for o in meshes
        if ("face_normal" in o.data.name.lower() or "face_nomal" in o.data.name.lower())
        and "l_face" not in o.data.name.lower()
        and "r_face" not in o.data.name.lower()
    ]
    hair_objs = [
        o for o in meshes
        if (
            o.data.name.lower().startswith("hair_")
            or o.data.name.lower().startswith("bandana_pl_zoro_atta01")
        )
    ]

    cran_pts: list[Vector] = []
    for o in face_objs + hair_objs:
        mw = o.matrix_world
        cran_pts.extend(mw @ v.co for v in o.data.vertices)

    if face_objs and not hair_objs:
        f_pts = [o.matrix_world @ v.co for o in face_objs for v in o.data.vertices]
        f_min_z = min(p.z for p in f_pts)
        f_cx = 0.5 * (min(p.x for p in f_pts) + max(p.x for p in f_pts))
        f_w = max(0.08, max(p.x for p in f_pts) - min(p.x for p in f_pts))
        for o in meshes:
            if "body_pl_sanji" in o.data.name.lower():
                mw = o.matrix_world
                for v in o.data.vertices:
                    wp = mw @ v.co
                    if wp.z >= f_min_z and abs(wp.x - f_cx) <= f_w * 0.90:
                        cran_pts.append(wp)

    if len(cran_pts) >= 20:
        h_mn = Vector((min(p.x for p in cran_pts), min(p.y for p in cran_pts), min(p.z for p in cran_pts)))
        h_mx = Vector((max(p.x for p in cran_pts), max(p.y for p in cran_pts), max(p.z for p in cran_pts)))
        lm["head_min"] = h_mn
        lm["head_max"] = h_mx
        lm["cx"] = 0.5 * (h_mn.x + h_mx.x)

    foot_z = lm["bbox_min"].z
    lm["height"] = max(0.5, lm["head_max"].z - foot_z)
    lm["face_objs"] = face_objs
    lm["hair_objs"] = hair_objs

    # Ensure primary face mesh normals point strictly OUTWARD (front of face = away from rear skull)!
    cran_c = 0.5 * (lm["head_min"] + lm["head_max"])
    cran_rear = Vector((cran_c.x, lm["head_max"].y, cran_c.z))
    for fo in face_objs:
        me = fo.data
        if len(me.polygons) == 0:
            continue
        mw = fo.matrix_world
        m3 = mw.to_3x3()
        dot_acc = 0.0
        for p in me.polygons:
            out_v = (mw @ p.center) - cran_rear
            n_w = m3 @ p.normal
            dot_acc += out_v.dot(n_w) * max(p.area, 1e-6)
        if dot_acc < 0.0:
            print(f"  [Normals] Flipping inward face normals outward on {fo.name} ({fo.data.name})")
            bm_f = bmesh.new()
            bm_f.from_mesh(me)
            bmesh.ops.reverse_faces(bm_f, faces=list(bm_f.faces))
            bm_f.to_mesh(me)
            bm_f.free()
            kit.set_smooth(fo)

    return lm


# =============================================================================
# Vivid Non-Blowout Platinum-Silver -> Elemental Tip Hair Texture Painter
# =============================================================================

def paint_vivid_platinum_hair_texture(out_png: str, root_hex: str, tip_hex: str, accent_hex: str) -> str:
    """Paint high-contrast cel-shaded Silver-Platinum -> Elemental Tip strand texture (zero white blowout!)."""
    r0, g0, b0 = kit.hex_rgb255(root_hex)
    r1, g1, b1 = kit.hex_rgb255(tip_hex)
    ra, ga, ba = kit.hex_rgb255(accent_hex)
    kit.run_pil(f"""
import math
import numpy as np
from PIL import Image

hw = 512
yy, xx = np.mgrid[0:hw, 0:hw].astype(np.float32) / float(hw)
sw = (
    0.52 * np.sin(xx * math.pi * 16.0 + np.sin(yy * math.pi * 3.0) * 0.45)
    + 0.30 * np.sin(xx * math.pi * 34.0)
    + 0.18 * np.cos(xx * math.pi * 8.0)
)
sn = np.clip(sw * 0.5 + 0.5, 0.0, 1.0)
# Crisp anime angel-ring specular band near upper-mid lock
halo = np.exp(-((yy - 0.28 - 0.025 * np.sin(xx * math.pi * 6.0)) / 0.065) ** 2) * (0.40 + 0.60 * sn)
# Deep cel-shaded side-edge AO so every lock separates cleanly against neighbors!
ao = 0.62 + 0.38 * (np.sin(xx * math.pi) ** 0.55)
strand_sh = 0.80 + 0.24 * sn
# Vivid elemental tip gradient across outer 54% of each lock!
tip_t = np.clip((yy - 0.42) / 0.54, 0.0, 1.0) ** 1.12

rr = ({r0} * strand_sh + halo * 34.0 + {ra} * 0.06) * ao
gr = ({g0} * strand_sh + halo * 36.0 + {ga} * 0.06) * ao
br = ({b0} * strand_sh + halo * 40.0 + {ba} * 0.06) * ao

rt = ({r1} * (0.78 + 0.30 * sn)) * ao
gt = ({g1} * (0.78 + 0.30 * sn)) * ao
bt = ({b1} * (0.78 + 0.30 * sn)) * ao

hr = np.clip(rr * (1.0 - tip_t) + rt * tip_t, 0, 238)
hg = np.clip(gr * (1.0 - tip_t) + gt * tip_t, 0, 240)
hb = np.clip(br * (1.0 - tip_t) + bt * tip_t, 0, 246)
Image.fromarray(np.stack([hr, hg, hb], axis=-1).astype(np.uint8), "RGB").save({out_png!r})
""")
    return out_png


# =============================================================================
# Precision 1024px Studio Texture Atelier (Raizen & Veyron)
# =============================================================================

def convert_mat_to_lit_anime_bsdf(mat: bpy.types.Material, new_img: bpy.types.Image, prefix: str) -> None:
    mat.use_nodes = True
    mat.name = f"Orig_{prefix}_{mat.name}"[:60]
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = new_img
    tex.extension = "REPEAT"
    bsdf.inputs["Roughness"].default_value = 0.84
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.10
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def restyle_raizen_textures(spec: dict[str, Any], lm: dict[str, Any], sdir: str) -> None:
    W = 1024
    slug = spec["slug"]
    # On `zoro_onigashima_coat`, swap pre-tinted `bandai_tex_zoro_onigashima_coat_tex` back to clean `tex_zoro_fishman`
    # before our v5 palette pass so neck/clavicle skin is 100% pristine!
    if slug == "zoro_onigashima_coat":
        clean_z = next((im for im in bpy.data.images if "tex_zoro_fishman" in im.name.lower()), None)
        if clean_z is not None:
            for mat in bpy.data.materials:
                if mat.use_nodes:
                    for nd in mat.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and nd.image and "onigashima_coat_tex" in nd.image.name.lower():
                            nd.image = clean_z
    face_mask = poly_uv_mask(lm["face_objs"], W, W, grow=2)
    hair_mask = poly_uv_mask(lm["hair_objs"], W, W, grow=2)
    np.save(os.path.join(sdir, "face_mask.npy"), face_mask)
    np.save(os.path.join(sdir, "hair_mask.npy"), hair_mask)

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or "orig_" in img.name.lower():
            continue
        iname = img.name.lower()

        if "bareshoulderskin" in iname:
            for mat in bpy.data.materials:
                if mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image == img for n in mat.node_tree.nodes):
                    convert_mat_to_lit_anime_bsdf(mat, img, slug)
            continue

        src_p = os.path.join(sdir, f"src_{idx}.png")
        dst_p = os.path.join(sdir, f"dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        is_weapon_sheet = ("weapon" in iname)
        is_asura_spectral = ("_asura" in iname and "basecolor_asura" in iname)
        is_skypiea_slot = any(k in iname for k in ("skypieanavytank", "emeraldharamaki", "darkhunterpants", "darkcombatboots"))
        is_pre_ts = bool(spec.get("is_pre_ts", False))

        slot_target = ""
        if "skypieanavytank" in iname:
            slot_target = spec["coat_hex"]
        elif "emeraldharamaki" in iname:
            slot_target = spec["sash_hex"]
        elif "darkhunterpants" in iname:
            slot_target = spec["pants_hex"]
        elif "darkcombatboots" in iname:
            slot_target = "#0b0f19"

        kit.run_pil(f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 1024
sdir = {sdir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

coat_c  = hex_v({spec['coat_hex']!r})
sash_c  = hex_v({spec['sash_hex']!r})
pants_c = hex_v({spec['pants_hex']!r})
gold_c  = hex_v({spec['gold_hex']!r})
glow_c  = hex_v({spec['glow_hex']!r})
h_root  = hex_v({spec['hair_root']!r})
h_tip   = hex_v({spec['hair_tip']!r})

if {is_skypiea_slot!r}:
    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
    tcol = hex_v({slot_target!r})
    ref = max(float(np.percentile(lum, 58)), 0.12)
    sh = np.clip(lum / ref, 0.42, 1.35)
    out = np.clip(tcol[None, None, :] * sh[..., None], 0.0, 1.0)
    res = np.concatenate([out, arr[..., 3:4]], axis=-1)
    Image.fromarray((res * 255).astype(np.uint8), "RGBA").save({dst_p!r})
elif {is_weapon_sheet!r}:
    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    cmax = rgb.max(-1); cmin = rgb.min(-1); delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
    lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
    hue = np.zeros_like(cmax)
    mr = (delta > 1e-4) & (cmax == rgb[...,0])
    mg = (delta > 1e-4) & (cmax == rgb[...,1]) & (~mr)
    mb = (delta > 1e-4) & (~mr) & (~mg)
    hue[mr] = (60.0 * ((rgb[mr,1] - rgb[mr,2]) / delta[mr])) % 360.0
    hue[mg] = 60.0 * (((rgb[mg,2] - rgb[mg,0]) / delta[mg]) + 2.0)
    hue[mb] = 60.0 * (((rgb[mb,0] - rgb[mb,1]) / delta[mb]) + 4.0)
    out = rgb.copy()
    m_gold = (sat > 0.28) & (hue >= 34.0) & (hue <= 70.0)
    m_col  = (sat > 0.24) & (~m_gold)
    if np.any(m_col):
        ref = max(float(np.percentile(lum[m_col], 58)), 0.16)
        sh = np.clip(lum[m_col] / ref, 0.38, 1.38)
        target_w = 0.55 * glow_c + 0.45 * sash_c
        out[m_col] = np.clip(target_w[None, :] * sh[:, None], 0.0, 1.0)
    if np.any(m_gold):
        ref = max(float(np.percentile(lum[m_gold], 58)), 0.20)
        sh = np.clip(lum[m_gold] / ref, 0.45, 1.35)
        out[m_gold] = np.clip(gold_c[None, :] * sh[:, None], 0.0, 1.0)
    res = np.concatenate([out, arr[..., 3:4]], axis=-1)
    Image.fromarray((res * 255).astype(np.uint8), "RGBA").resize((512, 512), Image.LANCZOS).save({dst_p!r})
else:
    # 100% erase diagonal Mihawk chest scar + baked dark-brown bandana forehead shadow on Post-TS Zoro!
    if (not {is_pre_ts!r}) and (not {is_asura_spectral!r}):
        box_skin = np.array(im.crop((int(W*0.684), int(W*0.848), int(W*0.708), int(W*0.888))), dtype=np.float32)
        sc_rgb = tuple(int(round(c)) for c in box_skin[..., :3].mean(axis=(0, 1)))
        pm = Image.new("L", (W, W), 0)
        ImageDraw.Draw(pm).line([(int(W*0.696), int(W*0.794)), (int(W*0.792), int(W*0.912))], fill=255, width=int(W*0.048))
        # Also restore clean bare neck/clavicle skin on pre-tinted haori sheets (`zoro_onigashima_coat`)
        if {slug!r} == "zoro_onigashima_coat":
            ImageDraw.Draw(pm).ellipse([(int(W*0.682), int(W*0.742)), (int(W*0.786), int(W*0.832))], fill=255)
            ImageDraw.Draw(pm).rectangle([(int(W*0.285), int(W*0.382)), (int(W*0.492), int(W*0.482))], fill=255)
        pm = pm.filter(ImageFilter.GaussianBlur(7))
        im.paste(Image.new("RGBA", (W, W), sc_rgb + (255,)), (0, 0), pm)

        # Clean away baked dark-brown bandana forehead shadow (u=[0.122..0.418], y=[0.705..0.802])
        face_sk = np.array(im.crop((int(W*0.150), int(W*0.600), int(W*0.220), int(W*0.642))), dtype=np.float32)
        fsk_rgb = tuple(int(round(c)) for c in face_sk[..., :3].mean(axis=(0, 1)))
        fm = Image.new("L", (W, W), 0)
        ImageDraw.Draw(fm).rectangle([(int(W*0.122), int(W*0.706)), (int(W*0.418), int(W*0.802))], fill=255)
        fm = fm.filter(ImageFilter.GaussianBlur(6))
        im.paste(Image.new("RGBA", (W, W), fsk_rgb + (255,)), (0, 0), fm)
        # Reinforce crisp fierce Sword-Saint anime eyebrows at brow ridge (y ~ 0.703)
        bm_f = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        bdf = ImageDraw.Draw(bm_f)
        bdf.polygon([(int(W*0.244), int(W*0.698)), (int(W*0.152), int(W*0.710)), (int(W*0.152), int(W*0.717)), (int(W*0.244), int(W*0.705))], fill=(26, 22, 28, 240))
        bdf.polygon([(int(W*0.288), int(W*0.698)), (int(W*0.382), int(W*0.710)), (int(W*0.382), int(W*0.717)), (int(W*0.288), int(W*0.705))], fill=(26, 22, 28, 240))
        im = Image.alpha_composite(im, bm_f.filter(ImageFilter.GaussianBlur(0.8)))

    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)

    face_m = np.load(os.path.join(sdir, "face_mask.npy"))
    hair_m = np.load(os.path.join(sdir, "hair_mask.npy"))

    cmax = rgb.max(-1); cmin = rgb.min(-1); delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
    lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
    hue = np.zeros_like(cmax)
    mr = (delta > 1e-4) & (cmax == rgb[...,0])
    mg = (delta > 1e-4) & (cmax == rgb[...,1]) & (~mr)
    mb = (delta > 1e-4) & (~mr) & (~mg)
    hue[mr] = (60.0 * ((rgb[mr,1] - rgb[mr,2]) / delta[mr])) % 360.0
    hue[mg] = 60.0 * (((rgb[mg,2] - rgb[mg,0]) / delta[mg]) + 2.0)
    hue[mb] = 60.0 * (((rgb[mb,0] - rgb[mb,1]) / delta[mb]) + 4.0)

    def tint(base, mask, col, contrast=0.80, lift=0.0):
        if not np.any(mask):
            return
        rl = lum[mask]
        ref = max(float(np.percentile(rl, 58)), 0.14)
        sh = np.clip(rl / ref, 0.38, 1.34)
        sh = 1.0 + (sh - 1.0) * contrast + lift
        base[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

    out = rgb.copy()

    # Exact hair & temple green sideburn detection (ZERO overlap with sleeve cuff at y=0.73..0.855!)
    if {is_pre_ts!r}:
        temple_box = (((xx >= 0.09) & (xx <= 0.13)) | ((xx >= 0.41) & (xx <= 0.45))) & (yy >= 0.61) & (yy <= 0.73)
        is_green_px = (hue >= 72.0) & (hue <= 165.0) & (sat >= 0.20)
        m_all_hair = (hair_m & (lum > 0.08)) | (temple_box & is_green_px)
    else:
        temple_box = (((xx >= 0.10) & (xx <= 0.145)) | ((xx >= 0.415) & (xx <= 0.455))) & (yy >= 0.62) & (yy <= 0.72)
        # Only actual bright lime moss-hair L-island at bottom-center-right, never sleeve at y<0.862!
        moss_island = ((xx >= 0.50) & (xx <= 0.542) & (yy >= 0.830)) | ((xx >= 0.50) & (xx <= 0.682) & (yy >= 0.864))
        is_green_px = (hue >= 68.0) & (hue <= 165.0) & (sat >= 0.22)
        m_all_hair = ((hair_m | moss_island) & is_green_px) | (temple_box & is_green_px)

    if {is_asura_spectral!r}:
        m_spec = lum > 0.07
        tint(out, m_spec, 0.55 * glow_c + 0.45 * sash_c, contrast=0.84)
    else:
        is_skin = (
            (hue >= 8.0) & (hue <= 46.0) & (sat >= 0.08) & (sat <= 0.72)
            & (lum >= 0.34) & (rgb[...,0] > rgb[...,1] * 1.02) & (rgb[...,1] > rgb[...,2] * 1.01)
        )
        # Protect Post-TS & Pre-TS chest/neck/arm skin islands ONLY where pixels are actual warm skin!
        # (Prevents protecting dark green bleed on pre-tinted outfits like `zoro_onigashima_coat`!)
        chest_skin_box = (
            ((xx >= 0.675) & (xx <= 0.795) & (yy >= 0.74) & (yy <= 0.94) & is_skin)
            | ((xx >= 0.71) & (yy >= 0.48) & (yy <= 0.84) & is_skin)
        )
        is_eye_area = (xx < 0.50) & (yy >= 0.48)
        is_ink = lum < 0.07
        protected = is_ink | ((face_m | is_skin | chest_skin_box) & (~m_all_hair)) | (is_eye_area & (~m_all_hair))

        if {is_pre_ts!r}:
            m_katana = (xx < 0.50) & (yy < 0.485) & (~is_ink)
            m_k_gold = m_katana & (sat > 0.25) & (hue >= 32.0) & (hue <= 70.0)
            m_k_wrap = m_katana & (sat > 0.22) & (~m_k_gold)
            tint(out, m_k_gold, gold_c, contrast=0.85)
            tint(out, m_k_wrap, sash_c, contrast=0.82)

            m_garment = (~protected) & (~m_all_hair) & (xx >= 0.50)
            m_sash = m_garment & (hue >= 80.0) & (hue <= 170.0) & (sat >= 0.20)
            m_shirt = m_garment & (~m_sash) & (lum >= 0.45) & (sat < 0.25)
            m_pants = m_garment & (~m_sash) & (~m_shirt)
            # Add subtle cel-shaded silver-azure fold gradient on flat shirt UV islands!
            if np.any(m_shirt):
                fold_sh = 0.84 + 0.16 * np.sin((xx * 18.0 + yy * 10.0) * math.pi)
                # Two-tone azure-navy & silver-white tunic trim!
                trim_band = ((xx >= 0.50) & (xx <= 0.545)) | ((yy >= 0.49) & (yy <= 0.58))
                s_silver = np.array([0.86, 0.91, 0.97], dtype=np.float32)
                for ch_i in range(3):
                    val_c = np.where(trim_band, s_silver[ch_i], coat_c[ch_i]) * fold_sh
                    out[..., ch_i] = np.where(m_shirt, np.clip(val_c, 0.0, 0.95), out[..., ch_i])
            tint(out, m_sash, sash_c, contrast=0.84)
            tint(out, m_pants, pants_c, contrast=0.76, lift=0.04)
        else:
            m_garment = (~protected) & (~m_all_hair)
            m_sash = m_garment & ((hue <= 24.0) | (hue >= 332.0)) & (sat >= 0.30)
            # Include both green haori AND light inner lapel/sleeve trim in `m_coat` so zero white lapel bleed occurs!
            m_coat = m_garment & (~m_sash) & (
                ((hue >= 75.0) & (hue <= 175.0) & (sat >= 0.14))
                | ((xx >= 0.50) & (lum >= 0.38) & (sat < 0.22))
            )
            m_gold = m_garment & (~m_sash) & (~m_coat) & (sat >= 0.32) & (hue >= 34.0) & (hue <= 68.0)
            m_pants = m_garment & (~m_sash) & (~m_coat) & (~m_gold)

            tint(out, m_coat, coat_c, contrast=0.82, lift=0.04)
            tint(out, m_sash, sash_c, contrast=0.85)
            tint(out, m_gold, gold_c, contrast=0.86)
            tint(out, m_pants, pants_c, contrast=0.78, lift=0.03)

    if np.any(m_all_hair):
        hair_blend = 0.76 * h_root + 0.24 * h_tip
        tint(out, m_all_hair, hair_blend, contrast=0.70)

    res = np.concatenate([out, arr[..., 3:4]], axis=-1)
    Image.fromarray((np.clip(res, 0.0, 1.0) * 255).astype(np.uint8), "RGBA").save({dst_p!r})
""")
        new_img = kit.load_packed_image(dst_p, f"orig_{slug}_tex_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image == img for n in mat.node_tree.nodes):
                convert_mat_to_lit_anime_bsdf(mat, new_img, slug)


def restyle_veyron_textures(spec: dict[str, Any], lm: dict[str, Any], sdir: str) -> None:
    W = 1024
    slug = spec["slug"]
    face_mask = poly_uv_mask(lm["face_objs"], W, W, grow=2)
    np.save(os.path.join(sdir, "face_mask.npy"), face_mask)

    is_pre_ts = bool(spec.get("is_pre_ts", False))
    is_cake = bool(spec.get("is_cake", False))
    preserve_suit = bool(spec.get("preserve_suit_tex", False))
    is_wano = (slug == "sanji_wano_sangoro")
    is_whole_cake = (slug == "sanji_whole_cake_suit")

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or "orig_" in img.name.lower():
            continue
        iname = img.name.lower()
        src_p = os.path.join(sdir, f"src_{idx}.png")
        dst_p = os.path.join(sdir, f"dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        is_kimono_stripes = ("kimonostripimg" in iname)
        is_gloves_only = ("gloves" in iname or "sangorohands" in iname or "hands_tex" in iname)
        is_nordic_cape = ("nordiccape" in iname)
        is_wine_suit_sheet = ("onigashimawinesuit" in iname)

        kit.run_pil(f"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W = 1024
sdir = {sdir!r}
im = Image.open({src_p!r}).convert("RGBA").resize((W, W), Image.LANCZOS)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

suit_c  = hex_v({spec['suit_hex']!r})
shirt_c = hex_v({spec['shirt_hex']!r})
tie_c   = hex_v({spec['tie_hex']!r})
gold_c  = hex_v({spec['gold_hex']!r})
glow_c  = hex_v({spec['glow_hex']!r})
h_root  = hex_v({spec['hair_root']!r})
h_tip   = hex_v({spec['hair_tip']!r})

if {is_kimono_stripes!r}:
    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    cmax = rgb.max(-1); cmin = rgb.min(-1)
    sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
    out = np.where((sat > 0.25)[..., None], suit_c[None, None, :], shirt_c[None, None, :])
    edge = np.abs(np.gradient(sat.astype(np.float32), axis=1)) > 0.08
    out[edge] = gold_c
    res = np.concatenate([out, arr[..., 3:4]], axis=-1)
    Image.fromarray((np.clip(res, 0.0, 1.0) * 255).astype(np.uint8), "RGBA").resize((512, 512), Image.LANCZOS).save({dst_p!r})
elif {is_gloves_only!r}:
    arr = np.asarray(im, dtype=np.float32) / 255.0
    if {is_whole_cake!r}:
        rgb = arr[..., :3]
        lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
        m_dark = lum < 0.25
        if np.any(m_dark):
            sh = np.clip(lum[m_dark] / max(float(np.percentile(lum[m_dark], 60)), 0.05), 0.72, 1.08)
            rgb[m_dark] = np.clip(np.array([0.94, 0.95, 0.98], dtype=np.float32)[None, :] * sh[:, None], 0.0, 1.0)
        arr[..., :3] = rgb
    Image.fromarray((np.clip(arr, 0.0, 1.0) * 255).astype(np.uint8), "RGBA").resize((512, 512), Image.LANCZOS).save({dst_p!r})
else:
    if not ({is_wine_suit_sheet!r} or {is_nordic_cape!r}):
        def sample_skin(u0, y0, u1, y1):
            crop = np.array(im.crop((int(W*u0), int(W*y0), int(W*u1), int(W*y1))), dtype=np.float32)
            return tuple(int(round(c)) for c in crop[..., :3].mean(axis=(0, 1)))

        def soft_fill(box_uy, col_rgb, blur_px=7):
            u0, y0, u1, y1 = box_uy
            m = Image.new("L", (W, W), 0)
            ImageDraw.Draw(m).ellipse([(int(W*u0), int(W*y0)), (int(W*u1), int(W*y1))], fill=255)
            m = m.filter(ImageFilter.GaussianBlur(blur_px))
            im.paste(Image.new("RGBA", (W, W), col_rgb + (255,)), (0, 0), m)

        sk_fore = sample_skin(0.16, 0.795, 0.27, 0.835)
        sk_chin = sample_skin(0.26, 0.560, 0.33, 0.600)

        # Erase ONLY the chin-tip black triangle goatee (stop strictly below mouth at y=0.585!)
        soft_fill((0.168, 0.525, 0.246, 0.585), sk_chin, blur_px=6)
        # Softly clean under-lip stubble dots (y=0.604..0.630) without touching mouth line at y=0.596!
        soft_fill((0.168, 0.604, 0.246, 0.632), sk_chin, blur_px=5)

        if {is_pre_ts!r} or {is_cake!r}:
            soft_fill((0.115, 0.710, 0.345, 0.795), sk_fore, blur_px=7)
            soft_fill((0.020, 0.915, 0.165, 0.985), sk_fore, blur_px=6)
            soft_fill((0.200, 0.915, 0.375, 0.985), sk_fore, blur_px=6)
            b_cy = 0.736
            b_lx0, b_lx1 = 0.195, 0.125
            b_rx0, b_rx1 = 0.245, 0.320
            m_y, m_x0, m_x1 = 0.593, 0.180, 0.252
        else:
            soft_fill((0.085, 0.728, 0.345, 0.796), sk_fore, blur_px=7)
            soft_fill((0.295, 0.925, 0.465, 0.985), sk_fore, blur_px=6)
            b_cy = 0.742
            b_lx0, b_lx1 = 0.180, 0.098
            b_rx0, b_rx1 = 0.236, 0.318
            m_y, m_x0, m_x1 = 0.597, 0.172, 0.244

        # Draw sleek aristocratic silver-slate chevalier eyebrows + crisp confident anime smirk!
        bm = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bm)
        brow_col = (46, 54, 72, 240)
        bd.polygon([
            (int(W*b_lx0), int(W*(b_cy - 0.004))),
            (int(W*b_lx1), int(W*(b_cy + 0.012))),
            (int(W*b_lx1), int(W*(b_cy + 0.019))),
            (int(W*b_lx0), int(W*(b_cy + 0.005))),
        ], fill=brow_col)
        bd.polygon([
            (int(W*b_rx0), int(W*(b_cy - 0.004))),
            (int(W*b_rx1), int(W*(b_cy + 0.012))),
            (int(W*b_rx1), int(W*(b_cy + 0.019))),
            (int(W*b_rx0), int(W*(b_cy + 0.005))),
        ], fill=brow_col)
        # Charismatic anime chevalier smirk line
        bd.line([
            (int(W*m_x0), int(W*(m_y - 0.003))),
            (int(W*(0.5*(m_x0+m_x1))), int(W*m_y)),
            (int(W*m_x1), int(W*(m_y - 0.005))),
        ], fill=(56, 30, 24, 235), width=max(2, int(W*0.0032)))
        im = Image.alpha_composite(im, bm.filter(ImageFilter.GaussianBlur(0.8)))

    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / float(W)
    face_m = np.load(os.path.join(sdir, "face_mask.npy"))

    cmax = rgb.max(-1); cmin = rgb.min(-1); delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
    lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
    hue = np.zeros_like(cmax)
    mr = (delta > 1e-4) & (cmax == rgb[...,0])
    mg = (delta > 1e-4) & (cmax == rgb[...,1]) & (~mr)
    mb = (delta > 1e-4) & (~mr) & (~mg)
    hue[mr] = (60.0 * ((rgb[mr,1] - rgb[mr,2]) / delta[mr])) % 360.0
    hue[mg] = 60.0 * (((rgb[mg,2] - rgb[mg,0]) / delta[mg]) + 2.0)
    hue[mb] = 60.0 * (((rgb[mb,0] - rgb[mb,1]) / delta[mb]) + 4.0)

    def tint(base, mask, col, contrast=0.78, lift=0.0):
        if not np.any(mask):
            return
        rl = lum[mask]
        ref = max(float(np.percentile(rl, 58)), 0.10)
        sh = np.clip(rl / ref, 0.42, 1.32)
        sh = 1.0 + (sh - 1.0) * contrast + lift
        base[mask] = np.clip(col[None, :] * sh[:, None], 0.0, 1.0)

    out = rgb.copy()

    # Top-Right Quadrant = 100% Sanji's Sculpted Hair -> Rich Cel-Shaded Platinum-Silver (zero white blowout!)
    m_hair = (xx >= 0.50) & (yy < 0.496) & (lum > 0.06)
    if np.any(m_hair):
        rl = lum[m_hair]
        ref = max(float(np.percentile(rl, 62)), 0.22)
        norm_l = np.clip(rl / ref, 0.54, 1.15)
        plat = 0.78 * h_root + 0.22 * h_tip
        out[m_hair] = np.clip(plat[None, :] * norm_l[:, None], 0.0, 0.93)

    if {is_nordic_cape!r}:
        m_cape = (xx < 0.50) & (yy < 0.44) & (lum > 0.05)
        tint(out, m_cape, suit_c, contrast=0.82, lift=0.04)
    elif not {preserve_suit!r}:
        is_skin = (
            (hue >= 8.0) & (hue <= 44.0) & (sat >= 0.14) & (sat <= 0.76)
            & (lum >= 0.34) & (rgb[...,0] > rgb[...,1] * 1.04) & (rgb[...,1] > rgb[...,2] * 1.04)
        )
        hand_skin_box = ((xx >= 0.72) & (yy >= 0.86)) | ((xx >= 0.88) & (yy >= 0.60))
        is_ink = lum < 0.05
        protected = face_m | (xx < 0.50) | m_hair | is_ink | (is_skin & hand_skin_box)
        m_suit_quad = (~protected) & (xx >= 0.50) & (yy >= 0.498)

        if {is_wano!r}:
            m_yel = m_suit_quad & (sat > 0.28) & (hue >= 28.0) & (hue <= 75.0)
            m_wht = m_suit_quad & (~m_yel) & (lum > 0.65)
            m_drk = m_suit_quad & (~m_yel) & (~m_wht)
            tint(out, m_yel, suit_c, contrast=0.75)
            tint(out, m_wht, shirt_c, contrast=0.65)
            tint(out, m_drk, hex_v("#0f172a"), contrast=0.75)
        elif {is_whole_cake!r}:
            m_pinstripe = m_suit_quad & (lum >= 0.55)
            m_charcoal  = m_suit_quad & (lum < 0.55)
            tint(out, m_charcoal, suit_c, contrast=0.35, lift=0.02)
            tint(out, m_pinstripe, gold_c, contrast=0.55)
        else:
            m_btn = m_suit_quad & (sat > 0.32) & (hue >= 36.0) & (hue <= 72.0) & (lum > 0.35)
            m_shirt = m_suit_quad & (~m_btn) & (
                ((lum >= 0.48) & (sat < 0.28))
                | ((sat >= 0.28) & (~((hue >= 210.0) & (hue <= 265.0) & (lum < 0.28))))
            )
            m_jacket = m_suit_quad & (~m_btn) & (~m_shirt)
            tint(out, m_jacket, suit_c, contrast=0.76, lift=0.06)
            tint(out, m_shirt, shirt_c, contrast=0.76)
            tint(out, m_btn, gold_c, contrast=0.84)

    res = np.concatenate([out, arr[..., 3:4]], axis=-1)
    Image.fromarray((np.clip(res, 0.0, 1.0) * 255).astype(np.uint8), "RGBA").save({dst_p!r})
""")
        new_img = kit.load_packed_image(dst_p, f"orig_{slug}_tex_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes and any(n.type == "TEX_IMAGE" and n.image == img for n in mat.node_tree.nodes):
                convert_mat_to_lit_anime_bsdf(mat, new_img, slug)


def restyle_outfit_solid_materials(spec: dict[str, Any]) -> None:
    slug = spec["slug"]

    def set_bsdf(mat_sub: str, col_hex: str, rough: float = 0.65, metal: float = 0.0,
                 em_hex: str | None = None, em_str: float = 0.0) -> None:
        for mat in bpy.data.materials:
            if mat_sub.lower() in mat.name.lower() and mat.use_nodes:
                bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bsdf is None:
                    continue
                bsdf.inputs["Base Color"].default_value = kit.hex_lin(col_hex)
                bsdf.inputs["Roughness"].default_value = rough
                bsdf.inputs["Metallic"].default_value = metal
                if "Emission Color" in bsdf.inputs:
                    if em_hex and em_str > 0.0:
                        bsdf.inputs["Emission Color"].default_value = kit.hex_lin(em_hex)
                        bsdf.inputs["Emission Strength"].default_value = em_str
                    else:
                        bsdf.inputs["Emission Strength"].default_value = 0.0

    if slug == "zoro_egghead_ssg":
        set_bsdf("ZoroSSG_Yellow", "#06b6d4", rough=0.32, metal=0.25, em_hex="#22d3ee", em_str=0.85)
        set_bsdf("ZoroSSG_White", "#f1f5f9", rough=0.45, metal=0.10)
    elif slug == "zoro_elbaf_viking":
        set_bsdf("ZoroElbaf_Cloak", "#881337", rough=0.78)
        set_bsdf("ZoroElbaf_CreamFur", "#33292f", rough=0.88)
        set_bsdf("ZoroElbaf_Harness", "#d97706", rough=0.38, metal=0.65)
    elif slug == "zoro_onigashima_coat":
        set_bsdf("Zoro_CrimsonObi", "#be123c", rough=0.62)
        set_bsdf("Zoro_BrassButton", "#f59e0b", rough=0.28, metal=0.78)
    elif slug == "zoro_skypiea_goggles":
        set_bsdf("Zoro_GoggleBrass", "#facc15", rough=0.26, metal=0.82)
        set_bsdf("Zoro_GoggleCyanLens", "#38bdf8", rough=0.16, em_hex="#38bdf8", em_str=1.9)
        set_bsdf("Zoro_GoggleStrap", "#172554", rough=0.68)
    elif slug == "sanji_pre_ts_classic":
        set_bsdf("Sanji_PreTS_DiableJambe", "#f97316", rough=0.25, em_hex="#fb923c", em_str=2.1)
    elif slug == "sanji_elbaf_viking":
        set_bsdf("SanjiElbaf_Fur", "#dce6f2", rough=0.86)
        set_bsdf("SanjiElbaf_Gold", "#f59e0b", rough=0.28, metal=0.80)
        set_bsdf("SanjiElbaf_Sword", "#38bdf8", rough=0.28, metal=0.72, em_hex="#38bdf8", em_str=0.45)
    elif slug == "sanji_mr_prince":
        set_bsdf("MrPrince_AlabastaScarf", "#1d4ed8", rough=0.64)
    elif slug == "sanji_onigashima_suit":
        set_bsdf("Sanji_GoldTie", "#f59e0b", rough=0.30, metal=0.65)
    elif slug == "sanji_stealth_black":
        set_bsdf("Stealth_CapeBlack", "#130f26", rough=0.72)
        set_bsdf("Stealth_CapeYellow", "#7c3aed", rough=0.58, em_hex="#6d28d9", em_str=0.25)
        set_bsdf("Stealth_GoldBelt", "#22d3ee", rough=0.28, metal=0.65, em_hex="#22d3ee", em_str=0.75)
        set_bsdf("Stealth_NinjaMask", "#0f0d1f", rough=0.72)
        set_bsdf("Stealth_RedVisor", "#22d3ee", rough=0.15, em_hex="#22d3ee", em_str=2.0)
    elif slug == "sanji_wano_sangoro":
        set_bsdf("Sangoro_CreamObi", "#1e3a8a", rough=0.62)
        set_bsdf("Sangoro_TopknotHair", "#b8c8dc", rough=0.75)
        set_bsdf("Sangoro_TopknotTie", "#f59e0b", rough=0.30, metal=0.75)
        set_bsdf("Sangoro_GetaStrap", "#f59e0b", rough=0.55)
    elif slug == "sanji_whole_cake_suit":
        set_bsdf("Sanji_CrimsonRose", "#dc2626", rough=0.50)
        set_bsdf("Sanji_GoldPin", "#facc15", rough=0.25, metal=0.82)


# =============================================================================
# Bespoke 3D Wolf-Cut Samurai Hair (Raizen) & Swept Chevalier Hair (Veyron)
# =============================================================================

def attach_raizen_wolf_cut_hair(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    hair_mat: bpy.types.Material,
    style: str = "tempest_spiky",
    build_skullcap_and_bangs: bool = True,
) -> bpy.types.Object:
    """Build multi-layered 3D Shonen Wolf-Cut Samurai Spikes (modelled after Kaelen v4 hair!).

    - When Post-TS pirate bandana is removed (`build_skullcap_and_bangs=True`), includes a fitted
      rear/upper hair skullcap sitting strictly ABOVE the eyebrows + parted Shonen forehead bangs
      so Raizen's fierce Sword-Saint eyes & brows shine openly with zero white bulb dome!
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.06, (h_mx.x - h_mn.x) * 0.5)
    hd = max(0.06, (h_mx.y - h_mn.y) * 0.5)
    hh = max(0.09, h_mx.z - h_mn.z)
    top_z = h_mx.z - hh * 0.06

    def add_lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
        pts = kit.catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.26)) if t < 0.26 else (wm * (1.0 - ((t - 0.26) / 0.74) ** 1.42))
            dt = dm * (0.78 + 0.22 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.85))
            ws.append(max(0.001, wt))
            ds.append(max(0.001, dt))
        kit.add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=8, crescent=0.34, cap_tip=True)

    if build_skullcap_and_bangs:
        # Fitted low-profile hair skullcap covering top & back of cranium while leaving full face/brows open!
        cap_c = Vector((cx, cy + hd * 0.08, h_mn.z + hh * 0.62))
        cap_vs = kit.add_ellipsoid(
            bm, cap_c, Vector((hw * 0.98, hd * 0.94, hh * 0.38)), u_seg=22, v_seg=14, uv_layer=uv
        )
        brow_safe_z = h_mn.z + hh * 0.63
        face_safe_y = cy - hd * 0.38
        for v in cap_vs:
            # Never drop over front forehead/eyebrows!
            if v.co.y < face_safe_y and v.co.z < brow_safe_z:
                t_up = (face_safe_y - v.co.y) / max(hd * 0.6, 1e-4)
                v.co.z = max(v.co.z, brow_safe_z + t_up * hh * 0.08)
            # Force skullcap UVs into upper-root platinum zone (`v > 0.62`) so cap never shows tip stripe seams
        vset = set(cap_vs)
        for f in bm.faces:
            if f.verts[0] in vset:
                for lp in f.loops:
                    lp[uv].uv = (lp[uv].uv.x, 0.75 + 0.20 * lp[uv].uv.y)

        # Parted Shonen Wolf-Cut Forehead & Temple Bangs (frame brows without covering eyes!)
        bang_specs = [
            # Left-parted side-swept bangs
            (-0.18, -0.58, 0.76, 0.56),
            (-0.46, -0.92, 0.74, 0.44),
            # Center-right dynamic split bang
            ( 0.08,  0.28, 0.77, 0.60),
            # Right-parted side-swept bangs
            ( 0.34,  0.72, 0.75, 0.52),
            ( 0.56,  1.00, 0.72, 0.40),
        ]
        for x0_f, x1_f, z0_f, z1_f in bang_specs:
            p0 = Vector((cx + x0_f * hw, cy - hd * 0.72, h_mn.z + hh * z0_f))
            pm = Vector((cx + (0.45 * x0_f + 0.55 * x1_f) * hw, cy - hd * (0.98 - 0.14 * abs(x1_f)), h_mn.z + hh * (0.55 * z0_f + 0.45 * z1_f)))
            p1 = Vector((cx + x1_f * hw, cy - hd * (0.94 - 0.24 * abs(x1_f)), h_mn.z + hh * z1_f))
            add_lock([p0, pm, p1], hw * 0.15, hw * 0.21, hw * 0.10, Vector((x1_f * 0.4, -0.9, 0.15)))

    # Tier 1: Front-Upper Crown Spikes (radiate organically from inner skull whorl!)
    whorl = Vector((cx, cy + hd * 0.08, top_z - hh * 0.20))
    n_front = 7
    for i in range(n_front):
        frac = (i / float(n_front - 1)) * 2.0 - 1.0
        ang = frac * math.radians(68)
        lift = hh * (0.64 - 0.14 * abs(frac) + (0.14 if style == "solar_flames" else 0.0) + (0.07 if i % 2 == 1 else -0.03))
        flare = math.sin(ang) * hw * 1.18
        fwd = -hd * (0.10 - 0.32 * abs(frac))
        p0 = whorl + Vector((math.sin(ang) * hw * 0.36, -hd * 0.18, hh * 0.04))
        pm = p0 + Vector((flare * 0.52, fwd * 0.4 + hd * 0.18, lift * 0.62))
        p1 = p0 + Vector((flare, fwd + hd * 0.45, lift))
        add_lock([p0, pm, p1], hw * 0.22, hw * 0.30, hw * 0.16, Vector((math.sin(ang) * 0.7, -0.3, 0.65)))

    # Tier 2: Tall Swept-Back Heroic Samurai Mane Spikes
    n_rear = 9
    for i in range(n_rear):
        frac = (i / float(n_rear - 1)) * 2.0 - 1.0
        ang = frac * math.radians(84)
        lift = hh * (0.58 - 0.20 * abs(frac) + (0.18 if style == "solar_flames" else 0.0) + (0.09 if i % 2 == 0 else 0.0))
        flare = math.sin(ang) * hw * 1.38
        back = hd * (0.88 + 0.24 * (1.0 - abs(frac)))
        p0 = whorl + Vector((math.sin(ang) * hw * 0.42, hd * 0.12, 0.0))
        pm = p0 + Vector((flare * 0.55, back * 0.48, lift * 0.64))
        p1 = p0 + Vector((flare, back, lift))
        add_lock([p0, pm, p1], hw * 0.23, hw * 0.31, hw * 0.17, Vector((math.sin(ang) * 0.75, 0.55, 0.45)))

    # Tier 3: Lateral Wolf-Cut Temple & Cheek-Framing Side Locks + Samurai Nape Spikes
    for s in (-1.0, 1.0):
        # Cheek-framing front-side wolf lock
        add_lock([
            Vector((cx + s * hw * 0.94, cy - hd * 0.34, h_mn.z + hh * 0.58)),
            Vector((cx + s * hw * 1.12, cy - hd * 0.38, h_mn.z + hh * 0.26)),
            Vector((cx + s * hw * 1.02, cy - hd * 0.32, h_mn.z - hh * 0.06)),
        ], hw * 0.15, hw * 0.20, hw * 0.11, Vector((s, -0.35, 0.0)))
        # Outward mid wolf flare
        add_lock([
            Vector((cx + s * hw * 0.86, cy + hd * 0.04, h_mn.z + hh * 0.64)),
            Vector((cx + s * hw * 1.34, cy + hd * 0.30, h_mn.z + hh * 0.52)),
            Vector((cx + s * hw * 1.66, cy + hd * 0.66, h_mn.z + hh * 0.36)),
        ], hw * 0.19, hw * 0.26, hw * 0.14, Vector((s, 0.30, 0.25)))
        # Lower samurai wolf-tail nape flare
        add_lock([
            Vector((cx + s * hw * 0.72, cy + hd * 0.48, h_mn.z + hh * 0.36)),
            Vector((cx + s * hw * 1.14, cy + hd * 0.84, h_mn.z + hh * 0.08)),
            Vector((cx + s * hw * 1.34, cy + hd * 1.16, h_mn.z - hh * 0.22)),
        ], hw * 0.18, hw * 0.24, hw * 0.13, Vector((s * 0.75, 0.65, -0.1)))

    for k in range(5):
        frac = (k / 4.0) * 2.0 - 1.0
        add_lock([
            Vector((cx + frac * hw * 0.54, cy + hd * 0.68, h_mn.z + hh * 0.38)),
            Vector((cx + frac * hw * 0.76, cy + hd * 1.02, h_mn.z + hh * 0.08)),
            Vector((cx + frac * hw * 0.90, cy + hd * 1.28, h_mn.z - hh * 0.24)),
        ], hw * 0.17, hw * 0.23, hw * 0.12, Vector((frac * 0.4, 0.9, -0.1)))

    hair_obj = kit.create_mesh_in_armature("Orig_RaizenWolfHair", bm, arm, hair_mat, smooth=True)
    kit.assign_single_bone_weight(hair_obj, lm["head_bone"])
    return hair_obj


def attach_veyron_chevalier_hair(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    hair_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Attach organic, radially-swept Platinum-Silver Chevalier locks rooted INSIDE the crown whorl!

    Avoids any flat vertical 'picket-fence fan' on top of the head — locks emerge naturally from
    the central crown whorl and sweep asymmetrically outward & backward with varied lengths.
    """
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.08, (h_mx.x - h_mn.x) * 0.5)
    hd = max(0.08, (h_mx.y - h_mn.y) * 0.5)
    hh = max(0.10, h_mx.z - h_mn.z)
    whorl = Vector((cx - hw * 0.08, cy + hd * 0.14, h_mx.z - hh * 0.28))

    def lock(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
        pts = kit.catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.28)) if t < 0.28 else (wm * (1.0 - ((t - 0.28) / 0.72) ** 1.45))
            dt = dm * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.85))
            ws.append(max(0.001, wt))
            ds.append(max(0.001, dt))
        kit.add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=8, crescent=0.33, cap_tip=True)

    # Asymmetric wind-swept chevalier crown locks (varied pitch & sweeping flair, rooted inside whorl!)
    crown_arcs = [
        # (dx0, dy0, dx_tip, dy_tip, dz_tip, width_mul)
        (-0.22, -0.05, -1.28,  0.55,  0.26, 0.95),
        (-0.12,  0.00, -0.92,  0.72,  0.42, 1.00),
        ( 0.00, -0.04, -0.34,  0.78,  0.52, 1.05),  # tall central-left cowlick plume
        ( 0.08, -0.02,  0.32,  0.82,  0.56, 1.08),  # primary swept chevalier crest plume
        ( 0.18,  0.02,  0.94,  0.74,  0.44, 1.02),
        ( 0.28,  0.04,  1.38,  0.58,  0.28, 0.95),
        ( 0.34,  0.08,  1.52,  0.48,  0.06, 0.88),
    ]
    for dx0, dy0, dxt, dyt, dzt, wmul in crown_arcs:
        p0 = whorl + Vector((dx0 * hw, dy0 * hd, 0.0))
        pm = whorl + Vector(((0.35 * dx0 + 0.55 * dxt) * hw, (0.35 * dy0 + 0.48 * dyt) * hd, (dzt * 0.68 + 0.08) * hh))
        p1 = whorl + Vector((dxt * hw, dyt * hd, dzt * hh))
        lock([p0, pm, p1], hw * 0.20 * wmul, hw * 0.27 * wmul, hw * 0.14 * wmul, Vector((dxt * 0.5, 0.55, 0.6)))

    # Sleek tapered temple-back & nape feathers hugging the sides of the head
    for s in (-1.0, 1.0):
        lock([
            Vector((cx + s * hw * 0.82, cy + hd * 0.04, h_mn.z + hh * 0.62)),
            Vector((cx + s * hw * 1.18, cy + hd * 0.34, h_mn.z + hh * 0.46)),
            Vector((cx + s * hw * 1.36, cy + hd * 0.72, h_mn.z + hh * 0.26)),
        ], hw * 0.16, hw * 0.22, hw * 0.12, Vector((s, 0.35, 0.15)))
        lock([
            Vector((cx + s * hw * 0.74, cy + hd * 0.32, h_mn.z + hh * 0.44)),
            Vector((cx + s * hw * 1.04, cy + hd * 0.68, h_mn.z + hh * 0.18)),
            Vector((cx + s * hw * 1.14, cy + hd * 1.02, h_mn.z - hh * 0.08)),
        ], hw * 0.15, hw * 0.21, hw * 0.11, Vector((s * 0.8, 0.6, -0.05)))

    obj = kit.create_mesh_in_armature("Orig_VeyronChevalierHair", bm, arm, hair_mat, smooth=True)
    kit.assign_single_bone_weight(obj, lm["head_bone"])
    return obj


def solidify_collar_objects(objs: list[bpy.types.Object], thickness_m: float) -> None:
    for o in objs:
        if o.type == "MESH" and "stormcollar" in o.name.lower():
            for mat in o.data.materials:
                if mat:
                    mat.use_backface_culling = False
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            mod = o.modifiers.new("CollarSolid", "SOLIDIFY")
            mod.thickness = thickness_m
            mod.offset = 0.0
            while o.modifiers[0] != mod:
                bpy.ops.object.modifier_move_up(modifier=mod.name)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            kit.set_smooth(o)


def attach_royal_prince_cape(
    arm: bpy.types.Object,
    lm: dict[str, Any],
    cape_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    H = lm["height"]
    cx = lm["cx"]
    neck_p = lm["neck_pos"]
    chest_p = lm["chest_pos"]

    bm = bmesh.new()
    bm_g = bmesh.new()
    n_cols, n_rows = 16, 10
    z_top = neck_p.z - H * 0.035
    z_bot = lm["bbox_min"].z + H * 0.24
    y_sh = chest_p.y + H * 0.055

    grid = []
    bot_row_pts = []
    left_edge_pts = []
    right_edge_pts = []
    for ir in range(n_rows + 1):
        tr = ir / float(n_rows)
        w_half = H * (0.145 + 0.145 * (tr ** 0.85))
        y_base = y_sh + H * (0.025 + 0.115 * (tr ** 1.15))
        z = z_top * (1.0 - tr) + z_bot * tr
        row = []
        for ic in range(n_cols + 1):
            tc = (ic / float(n_cols)) * 2.0 - 1.0
            pleat = math.cos(tc * math.pi * 4.0) * H * 0.012 * tr
            wrap_y = -(1.0 - tc * tc) * H * 0.015 + (0.0 if tr > 0.2 else -abs(tc) * H * 0.045 * (1.0 - tr / 0.2))
            pt = Vector((cx + tc * w_half, y_base + pleat + wrap_y, z))
            row.append(bm.verts.new(pt))
            if ir == n_rows:
                bot_row_pts.append(pt)
            if ic == 0:
                left_edge_pts.append(pt)
            elif ic == n_cols:
                right_edge_pts.append(pt)
        grid.append(row)

    for ir in range(n_rows):
        for ic in range(n_cols):
            bm.faces.new((grid[ir][ic], grid[ir][ic + 1], grid[ir + 1][ic + 1], grid[ir + 1][ic]))

    kit.add_tube(bm_g, bot_row_pts, [H * 0.0055] * len(bot_row_pts), n_sides=8, cap_ends=True)
    kit.add_tube(bm_g, left_edge_pts, [H * 0.0045] * len(left_edge_pts), n_sides=8, cap_ends=True)
    kit.add_tube(bm_g, right_edge_pts, [H * 0.0045] * len(right_edge_pts), n_sides=8, cap_ends=True)
    for s in (-1.0, 1.0):
        clasp_p = Vector((cx + s * H * 0.105, chest_p.y - H * 0.045, z_top + H * 0.005))
        kit.add_ellipsoid(bm_g, clasp_p, Vector((H * 0.020, H * 0.014, H * 0.020)), u_seg=14, v_seg=10)

    cape_mat.use_backface_culling = False
    cape_o = kit.create_mesh_in_armature("Orig_RoyalPrinceCape", bm, arm, cape_mat, smooth=True)
    solidify_mod = cape_o.modifiers.new("CapeSolid", "SOLIDIFY")
    solidify_mod.thickness = H * 0.004
    bpy.context.view_layer.objects.active = cape_o
    bpy.ops.object.select_all(action="DESELECT")
    cape_o.select_set(True)
    while cape_o.modifiers[0] != solidify_mod:
        bpy.ops.object.modifier_move_up(modifier=solidify_mod.name)
    bpy.ops.object.modifier_apply(modifier=solidify_mod.name)
    kit.set_smooth(cape_o)

    gold_o = kit.create_mesh_in_armature("Orig_PrinceCapeGold", bm_g, arm, gold_mat, smooth=True)
    for o in (cape_o, gold_o):
        kit.assign_single_bone_weight(o, lm["chest_bone"])
    return [cape_o, gold_o]


# =============================================================================
# Bone-Locked Adaptive Cycles Anime Key-Visual Portrait Renderer (512x640 JPEG)
# =============================================================================

def render_heroic_bust_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str,
    secondary_hex: str,
    samples: int = 18,
    work_dir: str = WORK_DIR,
    is_asura: bool = False,
) -> None:
    os.makedirs(work_dir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    kit.setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None and bpy.data.actions:
        idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        sc.frame_set(int(0.5 * (idle_act.frame_range[0] + idle_act.frame_range[1])))
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]

    face_objs = [
        o for o in meshes
        if ("face_normal" in o.data.name.lower() or "face_nomal" in o.data.name.lower())
        and "l_face" not in o.data.name.lower()
        and "r_face" not in o.data.name.lower()
    ]
    hair_and_head_objs = [
        o for o in meshes
        if any(k in o.name.lower() or k in o.data.name.lower() for k in ("orig_", "hair", "bandana", "face_no"))
        and "halo" not in o.name.lower()
        and "cape" not in o.name.lower()
        and "collar" not in o.name.lower()
    ]

    all_pts: list[Vector] = []
    head_pts: list[Vector] = []
    face_pts: list[Vector] = []
    orig_hair_pts: list[Vector] = []

    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        v_world = [mw @ v.co for v in me.vertices]
        all_pts.extend(v_world)
        if o in hair_and_head_objs:
            head_pts.extend(v_world)
        if o in face_objs:
            face_pts.extend(v_world)
        if "orig_raizenwolfhair" in o.name.lower() or "orig_veyronchevalierhair" in o.name.lower():
            orig_hair_pts.extend(v_world)
        ev.to_mesh_clear()

    # Pure geometric nose forward vector: front face centroid minus rear 3D crown hair centroid!
    # 100% immune to inner mouth bags or polygon winding differences!
    nose_vec = Vector((0.0, -1.0, 0.0))
    if face_pts and orig_hair_pts:
        fc = sum(face_pts, Vector((0.0, 0.0, 0.0))) / float(len(face_pts))
        hc = sum(orig_hair_pts, Vector((0.0, 0.0, 0.0))) / float(len(orig_hair_pts))
        d_xy = Vector((fc.x - hc.x, fc.y - hc.y, 0.0))
        if d_xy.length > 1e-4:
            nose_vec = d_xy.normalized()
    elif face_pts and head_pts:
        fc = sum(face_pts, Vector((0.0, 0.0, 0.0))) / float(len(face_pts))
        hc = sum(head_pts, Vector((0.0, 0.0, 0.0))) / float(len(head_pts))
        d_xy = Vector((fc.x - hc.x, fc.y - hc.y, 0.0))
        if d_xy.length > 1e-4:
            nose_vec = d_xy.normalized()

    foot_z = min(p.z for p in all_pts)
    if head_pts:
        top_z = max(p.z for p in head_pts)
        hx = sum(p.x for p in head_pts) / len(head_pts)
        hy = sum(p.y for p in head_pts) / len(head_pts)
    else:
        top_z = max(p.z for p in all_pts)
        hx = 0.5 * (min(p.x for p in all_pts) + max(p.x for p in all_pts))
        hy = 0.5 * (min(p.y for p in all_pts) + max(p.y for p in all_pts))

    if arm is not None:
        head_bn = kit.find_bone_name(arm, ["Head_Face", "Head", "neck"])
        chest_bn = kit.find_bone_name(arm, ["Body_Chest", "Chest", "Body_Belly", "Spine"])
        hp = arm.matrix_world @ arm.pose.bones[head_bn].head
        cp = arm.matrix_world @ arm.pose.bones[chest_bn].head
        H_body = max(0.5, top_z - foot_z)
        anchor_xy = 0.68 * hp + 0.32 * cp
        tgt = Vector((anchor_xy.x, anchor_xy.y, top_z - H_body * (0.24 if is_asura else 0.215)))
    else:
        H_body = max(0.5, top_z - foot_z)
        tgt = Vector((hx, hy, top_z - H_body * 0.22))

    ang_off = math.radians(-11.0)
    ca, sa = math.cos(ang_off), math.sin(ang_off)
    cam_dir = Vector((nose_vec.x * ca - nose_vec.y * sa, nose_vec.x * sa + nose_vec.y * ca, 0.0)).normalized()
    right_dir = Vector((-cam_dir.y, cam_dir.x, 0.0)).normalized()

    dist = H_body * (0.98 if is_asura else 0.78)
    loc = tgt + cam_dir * dist + Vector((0.0, 0.0, H_body * 0.02))

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.035
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 2
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.cycles.transparent_max_bounces = 4
    sc.render.film_transparent = True
    sc.render.resolution_x = 640
    sc.render.resolution_y = 800
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.22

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

    scale_e = (dist / 2.2) ** 2
    add_light("Key",     tgt + cam_dir * (dist * 1.15) - right_dir * (dist * 0.75) + Vector((0, 0, H_body * 0.42)), 188.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.92))
    add_light("Fill",    tgt + cam_dir * (dist * 0.90) + right_dir * (dist * 0.95) + Vector((0, 0, H_body * 0.12)),  92.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt - cam_dir * (dist * 0.95) + right_dir * (dist * 0.68) + Vector((0, 0, H_body * 0.40)), 210.0 * scale_e, dist * 0.65, (0.42 + 0.58 * ar, 0.38 + 0.62 * ag, 0.38 + 0.62 * ab))
    add_light("RimCool", tgt - cam_dir * (dist * 0.88) - right_dir * (dist * 0.70) + Vector((0, 0, H_body * 0.30)), 170.0 * scale_e, dist * 0.65, (0.42 + 0.58 * sr, 0.48 + 0.52 * sg, 0.52 + 0.48 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = 56.0
    cam_d.clip_start = max(0.01, dist * 0.05)
    cam_d.clip_end = max(50.0, dist * 25.0)
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    rgba_png = os.path.join(work_dir, f"fg_{os.path.basename(portrait_path)[:-4]}.png")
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
r_bg = 12.0 + (0.44 * ar + 0.18 * sr) * core
g_bg = 14.0 + (0.44 * ag + 0.18 * sg) * core
b_bg = 26.0 + (0.44 * ab + 0.24 * sb) * core

rays1 = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.45)) ** 3.1
rays2 = (0.5 + 0.5 * np.cos(ang * 9.0 - 0.70)) ** 2.8
ray_mask = np.exp(-((dist - 0.48) / 0.58) ** 2) * (1.0 - np.exp(-(dist / 0.15) ** 2))
side_t = np.clip((nx + 0.35 - ny * 0.30) * 0.85, 0.0, 1.0)

r_bg += ray_mask * (rays1 * (ar * 0.56 * side_t + sr * 0.36 * (1.0 - side_t)) + rays2 * ar * 0.22)
g_bg += ray_mask * (rays1 * (ag * 0.56 * side_t + sg * 0.36 * (1.0 - side_t)) + rays2 * ag * 0.22)
b_bg += ray_mask * (rays1 * (ab * 0.56 * side_t + sb * 0.36 * (1.0 - side_t)) + rays2 * ab * 0.22)

bg_img = Image.fromarray(np.clip(np.stack([r_bg, g_bg, b_bg], axis=-1), 0, 255).astype(np.uint8), "RGB").convert("RGBA")

rng = random.Random({seed_val})
fx = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
fxd = ImageDraw.Draw(fx)
for _ in range(10):
    x0 = rng.randint(-80, PW + 80)
    y0 = rng.randint(50, PH - 40)
    dx = rng.randint(80, 190) * (1 if rng.random() < 0.5 else -1)
    dy = -abs(dx) * rng.uniform(0.75, 1.25)
    c_st = (ar, ag, ab, rng.randint(45, 95)) if rng.random() < 0.55 else (sr, sg, sb, rng.randint(45, 95))
    fxd.line([(x0, y0), (x0 + dx, y0 + dy)], fill=c_st, width=rng.randint(2, 4))
for _ in range(42):
    sx, sy = rng.randint(20, PW - 20), rng.randint(20, PH - 40)
    rad = rng.uniform(1.5, 4.5)
    al = rng.randint(95, 225)
    col = (min(255, ar + 45), min(255, ag + 45), min(255, ab + 45), al) if rng.random() < 0.58 else (min(255, sr + 45), min(255, sg + 45), min(255, sb + 45), al)
    fxd.ellipse([(sx - rad, sy - rad), (sx + rad, sy + rad)], fill=col)
bg_img = Image.alpha_composite(bg_img, fx.filter(ImageFilter.GaussianBlur(1.2)))

fg = Image.open({rgba_png!r}).convert("RGBA").resize((PW, PH), Image.LANCZOS)
alpha_np = np.array(fg.split()[3])
ys, xs = np.where(alpha_np > 16)
if len(ys) > 100:
    y_min, y_max = int(ys.min()), int(ys.max())
    x_min, x_max = int(xs.min()), int(xs.max())
    if y_min > int(PH * 0.12) or y_min < int(PH * 0.015):
        shift_y = int(PH * 0.05) - y_min
        shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
        shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        shifted.paste(fg, (max(-PW//5, min(PW//5, shift_x)), shift_y))
        fg = shifted

alpha_ch = fg.split()[3]
rim = Image.new("RGBA", (PW, PH), (min(255, int(ar*0.7 + sr*0.3 + 42)), min(255, int(ag*0.7 + sg*0.3 + 42)), min(255, int(ab*0.7 + sb*0.3 + 42)), 0))
rim.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(12)).point(lambda p: int(p * 0.48)))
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
# Single-Model Studio v5 Build & Export Pipeline
# =============================================================================

def build_one_model(spec: dict[str, Any], samples: int = 18) -> None:
    slug = spec["slug"]
    sdir = os.path.join(WORK_DIR, slug)
    os.makedirs(sdir, exist_ok=True)

    src_path = kit.resolve_source_glb(spec["src_glb"], is_outfit=spec["is_outfit"])
    print(f"\n======================================================================")
    print(f"[v5 Build] {slug} ({spec['char'].upper()}) <- {src_path}")
    print(f"======================================================================", flush=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # 1. Strip unused Icosphere & copyrighted One Piece props (cigarettes, Germa 3, bone goggles)
    clean_scene_and_strip_copyright_props(spec)
    decimate_dense_subsurf_accessories()
    bpy.context.view_layer.update()

    # 2. Measure exact cranium landmarks, then strip Post-TS Zoro's pirate forehead bandana!
    lm = measure_true_cranium_landmarks(arm)
    strip_post_ts_zoro_pirate_bandana(spec, lm)
    H = lm["height"]

    # 3. Repaint cel-shaded textures & unify Principled BSDF materials
    if spec["char"] == "raizen":
        restyle_raizen_textures(spec, lm, sdir)
    else:
        restyle_veyron_textures(spec, lm, sdir)
    restyle_outfit_solid_materials(spec)

    # 4. Paint high-contrast Platinum-Silver -> Elemental Tip hair texture & build shared materials
    hair_png = paint_vivid_platinum_hair_texture(
        os.path.join(sdir, f"orig_{slug}_hair.png"),
        root_hex=spec["hair_root"],
        tip_hex=spec["hair_tip"],
        accent_hex=spec["accent"],
    )
    hair_mat = kit.make_tex_mat(
        f"Orig_{slug}_HairMat", hair_png, f"orig_{slug}_hair_img", roughness=0.84, specular=0.10
    )
    gold_mat = kit.make_solid_mat(
        f"Orig_{slug}_GoldMat", spec["gold_hex"], roughness=0.28, metallic=0.80, specular=0.50
    )
    glow_mat = kit.make_solid_mat(
        f"Orig_{slug}_GlowMat", spec["glow_hex"], roughness=0.18, specular=0.42,
        emission_hex=spec["glow_hex"], emission_strength=1.9
    )
    dark_mat = kit.make_solid_mat(
        f"Orig_{slug}_DarkMat", "#121524", roughness=0.56, specular=0.22
    )
    collar_mat = kit.make_solid_mat(
        f"Orig_{slug}_CollarMat", spec["collar_hex"], roughness=0.72, specular=0.16, double_sided=True
    )
    outline_mat = kit.make_solid_mat(
        f"Orig_{slug}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True
    )

    # 5. Attach bespoke 3D Original-IP Anime Hair Crown
    if spec["char"] == "raizen":
        need_cap = not bool(spec.get("keep_bandana"))
        attach_raizen_wolf_cut_hair(
            arm, lm, hair_mat,
            style=spec.get("hair_style", "tempest_spiky"),
            build_skullcap_and_bangs=need_cap,
        )
    else:
        attach_veyron_chevalier_hair(arm, lm, hair_mat)

    # 6. Attach sculpted 3D Headgear (`star_diadem`, `cyber_visor`, `dragon_horns`, `aero_goggles`)
    hg_kind = spec.get("headgear", "none")
    if hg_kind and hg_kind != "none":
        lm_hg = dict(lm)
        # Position cyber_visor shades right across eye level on Mr Prince & Stealth Black!
        if hg_kind == "cyber_visor" and slug in ("sanji_mr_prince", "sanji_stealth_black"):
            hh_orig = lm["head_max"].z - lm["head_min"].z
            lm_hg["head_max"] = lm["head_max"] - Vector((0.0, 0.0, hh_orig * 0.24))
            lm_hg["head_min"] = lm["head_min"] - Vector((0.0, 0.0, hh_orig * 0.06))
        kit.attach_headgear_crest_or_visor(
            arm, lm_hg, gold_mat=gold_mat, glow_mat=glow_mat, dark_mat=dark_mat,
            kind=hg_kind, prefix=f"Orig_{slug}"
        )

    # 7. Attach 3D High Sovereign Storm Collar & Floating Elemental Back Halo / Hagoromo Ribbon
    add_collar = bool(spec.get("add_collar", True))
    halo_kind = spec.get("halo_kind", "none")
    if add_collar or (halo_kind and halo_kind != "none"):
        col_objs = kit.attach_sovereign_collar_and_halo(
            arm, lm, main_mat=collar_mat, gold_mat=gold_mat, glow_mat=glow_mat,
            add_collar=add_collar, halo_kind=halo_kind, prefix=f"Orig_{slug}"
        )
        solidify_collar_objects(col_objs, thickness_m=H * 0.0045)

    # 8. Optional Royal Crimson & Gold Prince Cape (Crystal Citadel Veyron #19)
    if spec.get("add_prince_cape"):
        cape_mat = kit.make_solid_mat(
            f"Orig_{slug}_RoyalCrimsonCape", "#991b1b", roughness=0.74, specular=0.14, double_sided=True
        )
        attach_royal_prince_cape(arm, lm, cape_mat, gold_mat)

    # 9. Add crisp `#141020` inverted-hull manga ink outlines scaled proportionally to `H`!
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    h_cx = 0.5 * (h_mn.x + h_mx.x)
    hw = max(0.06, (h_mx.x - h_mn.x) * 0.5)
    hd = max(0.06, (h_mx.y - h_mn.y) * 0.5)
    hh = max(0.09, h_mx.z - h_mn.z)

    def face_outline_filter(w: Vector, _v) -> bool:
        in_front_eye_nose = (
            abs(w.x - h_cx) < hw * 0.72
            and w.y < h_mn.y + hd * 0.58
            and w.z > h_mn.z + hh * 0.24
        )
        return not in_front_eye_nose

    target_meshes = [
        o for o in list(bpy.data.objects)
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and "glow" not in o.name.lower()
        and "lens" not in o.name.lower()
        and "visor" not in o.name.lower()
        and not o.data.name.lower().startswith("hair_pl_zoro_2yaf01")
    ]
    for mo in target_meshes:
        dn = mo.data.name.lower()
        is_face = ("face_normal" in dn or "face_nomal" in dn or "l_face" in dn or "r_face" in dn)
        if is_face:
            vfilt = face_outline_filter if mo in lm["face_objs"] else None
            kit.add_inverted_hull_outline(
                mo, thickness_m=H * 0.0011, outline_mat=outline_mat, arm=arm,
                vert_filter=vfilt, max_polys=6000
            )
        else:
            kit.add_inverted_hull_outline(
                mo, thickness_m=H * 0.0020, outline_mat=outline_mat, arm=arm, max_polys=6000
            )

    # 10. Export Draco L6 + WEBP Rigged GLB preserving all 8 combat actions!
    sz_bytes = kit.export_rigged_glb(arm, spec["out_glb"])
    print(f"  [GLB] Exported {spec['out_glb']} ({sz_bytes // 1024} KB, actions={len(bpy.data.actions)})", flush=True)

    # 11. Render Viral 512x640 Cycles Key-Visual Portrait from the exported GLB!
    render_heroic_bust_portrait(
        glb_path=spec["out_glb"],
        portrait_path=spec["out_portrait"],
        accent_hex=spec["accent"],
        secondary_hex=spec["secondary"],
        samples=samples,
        work_dir=sdir,
        is_asura=bool(spec.get("is_asura", False)),
    )
    p_kb = os.path.getsize(spec["out_portrait"]) // 1024
    print(f"  [Portrait] Rendered {spec['out_portrait']} ({p_kb} KB)", flush=True)


def compose_full_qa_grid() -> None:
    items = [(f"{i+1:02d}_{sp['slug']}", sp["out_portrait"]) for i, sp in enumerate(SPECS)]
    kit.compose_portrait_qa_grid(items, QA_GRID_PNG, cols=5)


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="Comma-separated slugs to build (default: all 19)")
    ap.add_argument("--samples", type=int, default=18, help="Cycles samples per portrait (default: 18)")
    ap.add_argument("--grid-only", action="store_true", help="Only compose the 19-portrait QA grid")
    ap.add_argument("--skip-grid", action="store_true", help="Skip QA grid composition (for parallel shards)")
    args = ap.parse_args(argv)

    os.makedirs(WORK_DIR, exist_ok=True)
    if not args.grid_only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        selected = [sp for sp in SPECS if (not wanted or sp["slug"] in wanted)]
        if not selected:
            raise SystemExit(f"No specs matched --only={args.only!r}")
        for sp in selected:
            build_one_model(sp, samples=args.samples)

    if not args.skip_grid:
        compose_full_qa_grid()
        print(f"\n[DONE] Completed Swords & Kicks v5 batch! QA Grid -> {QA_GRID_PNG}", flush=True)


if __name__ == "__main__":
    main()
