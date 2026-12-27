#!/usr/bin/env python3
"""Batch 5 Builder: 28 Copyright-Free Original-IP Cel-Shaded 3D Outfits & Portraits.

Covers wardrobes for:
  A. Kaelen (10 Outfits — raven-crimson wild_spiky hair, shonen_fierce amber eyes, zero straw hat)
  B. Raizen (4 Outfits — silver-emerald ronin_wolfcut, triple_katana)
  C. Veyron (6 Outfits — platinum-gold swept_cavalier)
  D. Lyra   (4 Outfits — female copper-amber hair, weather_staff)
  E. Zephyr (1 Outfit) & Poko (3 Outfits — chibi spirit & beast_hybrid behemoth)

Usage:
  /home/mhai/.local/bin/blender --background --python "/home/mhai/One piece game/scripts/build_orig_batch_5.py"
"""

from __future__ import annotations

import json
import os
import sys
import time

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bmesh
from mathutils import Vector

import orig_anime_kit  # noqa: E402
from orig_anime_kit import (  # noqa: E402
    OUTFIT_ORIG_DIR,
    PORTRAIT_ORIG_DIR,
    OrigCharSpec,
    build_original_character,
    catmull_rom,
    map_bm_faces_to_slot,
)


# ---------------------------------------------------------------------------
# Scale-Invariant Runtime Wrappers (for 0.01x FBX-scaled donor rigs such as
# `usopp_egghead_ssg.glb` and `chopper_wano_monster.glb`, without touching
# `scripts/orig_anime_kit.py` on disk).
# ---------------------------------------------------------------------------
def _scale_safe_add_hair_lock(
    bm: bmesh.types.BMesh,
    ctrl: list[Vector],
    w0: float,
    t0: float,
    slot: str = "hair",
) -> None:
    pts = catmull_rom(ctrl, 3)
    n = max(1, len(pts) - 1)
    min_w = min(0.004, w0 * 0.08)
    min_t = min(0.003, t0 * 0.08)
    rads = []
    for i in range(len(pts)):
        u = i / float(n)
        profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
        rads.append((max(min_w, w0 * profile), max(min_t, t0 * profile)))
    orig_anime_kit.add_lofted_tube(bm, pts, rads, slot, sides=6)


def _scale_safe_add_open_garment_shell(
    bm: bmesh.types.BMesh,
    ring_centers: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_outer: str,
    slot_trim: str | None = None,
    arc_start: float = -0.34 * 3.141592653589793,
    arc_end: float = 1.34 * 3.141592653589793,
    segs: int = 16,
    thickness: float = 0.014,
    fwd_y: float = -1.0,
) -> list:
    n = len(ring_centers)
    if n < 2:
        return []
    outer_grid: list[list] = []
    inner_grid: list[list] = []
    faces: list = []

    for i, c in enumerate(ring_centers):
        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        min_rx = min(0.02, rx * 0.35)
        min_ry = min(0.02, ry * 0.35)
        ro_row, ri_row = [], []
        for s in range(segs + 1):
            t = s / float(segs)
            ang = arc_start + (arc_end - arc_start) * t
            dx = math.cos(ang)
            dy_back = math.sin(ang) * (-fwd_y)
            po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
            pi = Vector((c.x + dx * max(min_rx, rx - thickness), c.y + dy_back * max(min_ry, ry - thickness), c.z))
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
                    else bm.faces.new((inner_grid[i][segs], outer_grid[i][segs], outer_grid[i + 1][segs], outer_grid[i + 1][segs]))
                )
                trim_faces.append(fe)
                faces.append(fe)
            except ValueError:
                pass

    for s in range(segs):
        try:
            ft = bm.faces.new((inner_grid[0][s], outer_grid[0][s], outer_grid[0][s + 1], inner_grid[0][s + 1]))
            fb = bm.faces.new((outer_grid[n - 1][s], inner_grid[n - 1][s], inner_grid[n - 1][s + 1], outer_grid[n - 1][s + 1]))
            trim_faces.extend([ft, fb])
            faces.extend([ft, fb])
        except ValueError:
            pass

    zs = [p.z for p in ring_centers]
    pad = max(1e-5, (max(zs) - min(zs)) * 0.08)
    z0, z1 = min(zs) - pad, max(zs) + pad
    map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
    map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
    return faces


_orig_load_and_purge = orig_anime_kit.load_and_purge_donor


def _behemoth_safe_load_and_purge(donor_rel_path: str):
    ctx = _orig_load_and_purge(donor_rel_path)
    # Fix top-heavy behemoth skeletons (e.g. chopper_wano_monster) where Spine1 & Neck bone-heads
    # start down at the lower belly while clavicles/upper-arms & Head sit high at the shoulders/cranium!
    ch_b = ctx.anat.get("chest")
    nk_b = ctx.anat.get("neck")
    hd_b = ctx.anat.get("head")
    pv_b = ctx.anat.get("pelvis")
    ul_b = ctx.anat.get("uarm_l")
    ur_b = ctx.anat.get("uarm_r")
    if ch_b and ul_b and ur_b:
        ch_p = ctx.bone_world_head[ch_b]
        sh_z = 0.5 * (ctx.bone_world_head[ul_b].z + ctx.bone_world_head[ur_b].z)
        pv_z = ctx.bone_world_head[pv_b].z if pv_b else (ctx.mn.z + 0.45 * ctx.height)
        hd_z = ctx.bone_world_head[hd_b].z if hd_b else (sh_z + 0.08 * ctx.height)
        if sh_z - ch_p.z > 0.16 * ctx.height:
            new_ch = Vector((ch_p.x, ch_p.y, pv_z + 0.72 * (sh_z - pv_z)))
            ctx.bone_world_head[ch_b] = new_ch
        if nk_b and nk_b != ch_b:
            nk_p = ctx.bone_world_head[nk_b]
            if sh_z - nk_p.z > 0.04 * ctx.height or (hd_z - nk_p.z) > 0.22 * ctx.height:
                new_nk = Vector((nk_p.x, nk_p.y, min(hd_z - 0.04 * ctx.height, max(sh_z + 0.015 * ctx.height, hd_z - 0.07 * ctx.height))))
                ctx.bone_world_head[nk_b] = new_nk
                fixed_segs = []
                for bname, p0, p1, rad in ctx.deform_segments:
                    if bname == nk_b:
                        fixed_segs.append((bname, nk_p.copy(), new_nk.copy(), rad * 1.65))
                    elif bname == ch_b:
                        fixed_segs.append((bname, ch_p.copy(), ctx.bone_world_head[ch_b].copy(), rad * 1.55))
                    else:
                        fixed_segs.append((bname, p0, p1, rad))
                ctx.deform_segments = fixed_segs
    return ctx


import math  # noqa: E402

def _scale_safe_finalize_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat,
    subsurf_levels: int = 1,
):
    import bpy
    if len(bm.verts) >= 2:
        zs = [v.co.z for v in bm.verts]
        span = max(zs) - min(zs)
    else:
        span = 1.0
    weld_dist = min(1e-5, max(1e-8, span * 1e-5))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld_dist)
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


orig_anime_kit._add_hair_lock = _scale_safe_add_hair_lock
orig_anime_kit.add_open_garment_shell = _scale_safe_add_open_garment_shell
orig_anime_kit.load_and_purge_donor = _behemoth_safe_load_and_purge
orig_anime_kit.finalize_mesh_obj = _scale_safe_finalize_mesh_obj

OUTFIT_PORTRAIT_DIR = os.path.join(PORTRAIT_ORIG_DIR, "outfits")
QA_TMP_DIR = "/tmp/orig_batch_5_qa"

QA_SAMPLE_STEMS = {
    "luffy_sabaody_return_v2",
    "luffy_onigashima_cape",
    "luffy_egghead_astro_v4",
    "zoro_onigashima_coat",
    "sanji_stealth_black",
    "nami_elbaf_valkyrie",
    "usopp_egghead_ssg",
    "chopper_egghead_astro",
    "chopper_wano_monster",
}


def make_outfit_spec(filename: str, **kwargs) -> OrigCharSpec:
    stem = os.path.splitext(filename)[0]
    qa_path = os.path.join(QA_TMP_DIR, f"{stem}_qa.jpg") if stem in QA_SAMPLE_STEMS else None
    return OrigCharSpec(
        slug=stem,
        donor_glb=f"models/outfits/{filename}",
        out_glb=os.path.join(OUTFIT_ORIG_DIR, filename),
        portrait_path=os.path.join(OUTFIT_PORTRAIT_DIR, f"{stem}.jpg"),
        qa_path=qa_path,
        **kwargs,
    )


KAELEN_BASE = dict(
    archetype="humanoid",
    gender="male",
    muscle_scale=1.0,
    torso_taper=1.0,
    head_scale=1.0,
    skin_hex="#f6cbb1",
    hair_hex="#181520",
    hair_tip_hex="#dc2626",
    eye_hex="#f59e0b",
    eye_style="shonen_fierce",
    mouth_style="confident_grin",
    face_mark="none",
    hair_style="wild_spiky",
    facial_hair="none",
)

RAIZEN_BASE = dict(
    archetype="humanoid",
    gender="male",
    muscle_scale=1.06,
    torso_taper=0.98,
    head_scale=1.0,
    skin_hex="#f3c6a8",
    hair_hex="#cbd5e1",
    hair_tip_hex="#10b981",
    eye_hex="#10b981",
    eye_style="stoic_blade",
    mouth_style="stoic_smirk",
    face_mark="none",
    hair_style="ronin_wolfcut",
    facial_hair="none",
    weapon="triple_katana",
    weapon_hex="#e2e8f0",
)

VEYRON_BASE = dict(
    archetype="humanoid",
    gender="male",
    muscle_scale=0.98,
    torso_taper=0.95,
    head_scale=1.0,
    skin_hex="#f6d0b8",
    hair_hex="#fde68a",
    hair_tip_hex="#f59e0b",
    eye_hex="#38bdf8",
    eye_style="noble_sharp",
    mouth_style="stoic_smirk",
    face_mark="goatee_sharp",
    hair_style="swept_cavalier",
    facial_hair="none",
)

LYRA_BASE = dict(
    archetype="female",
    gender="female",
    muscle_scale=0.96,
    torso_taper=0.94,
    head_scale=1.0,
    skin_hex="#fbd5c0",
    hair_hex="#ea580c",
    hair_tip_hex="#fbbf24",
    eye_hex="#f59e0b",
    eye_style="heroine_jewel",
    mouth_style="serene_smile",
    face_mark="none",
    facial_hair="none",
    weapon="weather_staff",
)


BATCH_5_SPECS: list[OrigCharSpec] = [
    # =========================================================================
    # A. Kaelen (10 Outfits — raven-crimson wild_spiky hair, shonen_fierce amber eyes, ZERO straw hat!)
    # =========================================================================
    # 1. Prism Isles Vanguard
    make_outfit_spec(
        "luffy_sabaody_return_v2.glb",
        **{
            **KAELEN_BASE,
            "headgear": "aviator_goggles",
            "garment": "open_vest_sash",
            "cape_style": "none",
            "trouser_style": "cropped_cuffed",
            "primary_hex": "#dc2626",
            "secondary_hex": "#1d4ed8",
            "accent_hex": "#facc15",
            "inner_hex": "#f8fafc",
            "boot_hex": "#27272a",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#1e1b4b",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 2. Frostfire Arctic Coat
    make_outfit_spec(
        "luffy_punk_hazard_v3.glb",
        **{
            **KAELEN_BASE,
            "headgear": "arctic_fur_hood",
            "garment": "long_battle_coat",
            "cape_style": "royal_fur_cape",
            "trouser_style": "cropped_cuffed",
            "primary_hex": "#dc2626",
            "secondary_hex": "#991b1b",
            "accent_hex": "#facc15",
            "inner_hex": "#f8fafc",
            "boot_hex": "#18181b",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#0f172a",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 3. Crimson Syndicate Boss
    make_outfit_spec(
        "luffy_whole_cake_suit_v3.glb",
        **{
            **KAELEN_BASE,
            "headgear": "syndicate_fedora",
            "garment": "cavalier_suit",
            "cape_style": "admiral_coat",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#881337",
            "secondary_hex": "#18181b",
            "accent_hex": "#facc15",
            "inner_hex": "#18181b",
            "boot_hex": "#09090b",
            "glow_hex": "#f43f5e",
            "bg_top_hex": "#18181b",
            "bg_bot_hex": "#4c0519",
        },
    ),
    # 4. Cloudblade Ronin
    make_outfit_spec(
        "luffy_wano_yukata_v3.glb",
        **{
            **KAELEN_BASE,
            "headgear": "forehead_band",
            "garment": "ronin_haori",
            "cape_style": "none",
            "trouser_style": "baggy_hakama",
            "weapon": "single_saber",
            "primary_hex": "#dc2626",
            "secondary_hex": "#312e81",
            "accent_hex": "#7c3aed",
            "inner_hex": "#f8fafc",
            "boot_hex": "#1e1b4b",
            "weapon_hex": "#e2e8f0",
            "glow_hex": "#a855f7",
            "bg_top_hex": "#1e1b4b",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 5. Sovereign Obsidian Mantle
    make_outfit_spec(
        "luffy_onigashima_cape.glb",
        **{
            **KAELEN_BASE,
            "headgear": "aviator_goggles",
            "garment": "open_vest_sash",
            "cape_style": "admiral_coat",
            "trouser_style": "cropped_cuffed",
            "primary_hex": "#dc2626",
            "secondary_hex": "#1e293b",
            "accent_hex": "#facc15",
            "inner_hex": "#18181b",
            "boot_hex": "#09090b",
            "glow_hex": "#f59e0b",
            "bg_top_hex": "#09090b",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 6. Neo-Aether Cyber Striker
    make_outfit_spec(
        "luffy_egghead_astro_v4.glb",
        **{
            **KAELEN_BASE,
            "eye_style": "cyber_visor",
            "face_mark": "cyber_lines",
            "headgear": "none",
            "garment": "astro_cyber_hoodie",
            "cape_style": "none",
            "trouser_style": "shorts_greaves",
            "primary_hex": "#f97316",
            "secondary_hex": "#0f172a",
            "accent_hex": "#facc15",
            "inner_hex": "#f8fafc",
            "boot_hex": "#0f172a",
            "glow_hex": "#22d3ee",
            "bg_top_hex": "#082f49",
            "bg_bot_hex": "#1e1b4b",
        },
    ),
    # 7. Solaria Arena Champion
    make_outfit_spec(
        "luffy_lucy_dressrosa_v3.glb",
        **{
            **KAELEN_BASE,
            "hair_hex": "#f8fafc",
            "hair_tip_hex": "#cbd5e1",
            "facial_hair": "braided_beard",
            "headgear": "horned_helm",
            "garment": "titan_warlord_armor",
            "cape_style": "royal_fur_cape",
            "trouser_style": "war_kilt",
            "primary_hex": "#f59e0b",
            "secondary_hex": "#dc2626",
            "accent_hex": "#facc15",
            "inner_hex": "#fef2f2",
            "boot_hex": "#451a03",
            "glow_hex": "#fbbf24",
            "bg_top_hex": "#451a03",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 8. Jotunheim Warlord
    make_outfit_spec(
        "luffy_elbaf_viking_v4.glb",
        **{
            **KAELEN_BASE,
            "headgear": "horned_helm",
            "garment": "viking_fur_cape",
            "cape_style": "royal_fur_cape",
            "trouser_style": "war_kilt",
            "primary_hex": "#dc2626",
            "secondary_hex": "#7f1d1d",
            "accent_hex": "#facc15",
            "inner_hex": "#fef3c7",
            "boot_hex": "#292524",
            "glow_hex": "#f59e0b",
            "bg_top_hex": "#1c1917",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 9. Astral Snow-Wolf Parka
    make_outfit_spec(
        "luffy_white_fur_jacket_v4.glb",
        **{
            **KAELEN_BASE,
            "headgear": "aviator_goggles",
            "garment": "long_battle_coat",
            "cape_style": "royal_fur_cape",
            "trouser_style": "tapered",
            "primary_hex": "#f8fafc",
            "secondary_hex": "#cbd5e1",
            "accent_hex": "#38bdf8",
            "inner_hex": "#ffffff",
            "boot_hex": "#0f172a",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#0c4a6e",
            "bg_bot_hex": "#1e293b",
        },
    ),
    # 10. Grand Gala Formal Suit
    make_outfit_spec(
        "luffy_strong_world_suit_v3.glb",
        **{
            **KAELEN_BASE,
            "headgear": "syndicate_fedora",
            "garment": "cavalier_suit",
            "cape_style": "feather_plume_cloak",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#b91c1c",
            "secondary_hex": "#18181b",
            "accent_hex": "#facc15",
            "inner_hex": "#18181b",
            "boot_hex": "#09090b",
            "glow_hex": "#f59e0b",
            "bg_top_hex": "#18181b",
            "bg_bot_hex": "#7f1d1d",
        },
    ),

    # =========================================================================
    # B. Raizen (4 Outfits — silver-emerald ronin_wolfcut, triple_katana)
    # =========================================================================
    # 11. Obsidian Swordmaster Haori
    make_outfit_spec(
        "zoro_onigashima_coat.glb",
        **{
            **RAIZEN_BASE,
            "headgear": "none",
            "garment": "ronin_haori",
            "cape_style": "none",
            "trouser_style": "baggy_hakama",
            "primary_hex": "#18181b",
            "secondary_hex": "#0f172a",
            "accent_hex": "#dc2626",
            "inner_hex": "#facc15",
            "boot_hex": "#09090b",
            "glow_hex": "#10b981",
            "bg_top_hex": "#09090b",
            "bg_bot_hex": "#450a0a",
        },
    ),
    # 12. Neo-Aether Cyber Ronin
    make_outfit_spec(
        "zoro_egghead_ssg.glb",
        **{
            **RAIZEN_BASE,
            "eye_style": "cyber_visor",
            "face_mark": "cyber_lines",
            "headgear": "none",
            "garment": "astro_cyber_hoodie",
            "cape_style": "none",
            "trouser_style": "tapered",
            "primary_hex": "#18181b",
            "secondary_hex": "#090d16",
            "accent_hex": "#22c55e",
            "inner_hex": "#e2e8f0",
            "boot_hex": "#18181b",
            "glow_hex": "#4ade80",
            "bg_top_hex": "#052e16",
            "bg_bot_hex": "#090d16",
        },
    ),
    # 13. Jotun Blade-Lord
    make_outfit_spec(
        "zoro_elbaf_viking.glb",
        **{
            **RAIZEN_BASE,
            "headgear": "horned_helm",
            "garment": "viking_fur_cape",
            "cape_style": "royal_fur_cape",
            "trouser_style": "war_kilt",
            "primary_hex": "#065f46",
            "secondary_hex": "#064e3b",
            "accent_hex": "#facc15",
            "inner_hex": "#ecfdf5",
            "boot_hex": "#1c1917",
            "glow_hex": "#34d399",
            "bg_top_hex": "#064e3b",
            "bg_bot_hex": "#1c1917",
        },
    ),
    # 14. Celestia Sky-Explorer
    make_outfit_spec(
        "zoro_skypiea_goggles.glb",
        **{
            **RAIZEN_BASE,
            "headgear": "aviator_goggles",
            "garment": "open_vest_sash",
            "cape_style": "none",
            "trouser_style": "tapered",
            "primary_hex": "#1e3a8a",
            "secondary_hex": "#0f172a",
            "accent_hex": "#38bdf8",
            "inner_hex": "#f8fafc",
            "boot_hex": "#1e293b",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#0c4a6e",
            "bg_bot_hex": "#172554",
        },
    ),

    # =========================================================================
    # C. Veyron (6 Outfits — platinum-gold swept_cavalier)
    # =========================================================================
    # 15. Phantom Exo-Armor
    make_outfit_spec(
        "sanji_stealth_black.glb",
        **{
            **VEYRON_BASE,
            "eye_style": "cyber_visor",
            "headgear": "falcon_visor_mask",
            "garment": "cavalier_suit",
            "cape_style": "marksman_scarf_cape",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#090d16",
            "secondary_hex": "#111827",
            "accent_hex": "#facc15",
            "inner_hex": "#1e293b",
            "boot_hex": "#090d16",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#090d16",
            "bg_bot_hex": "#1e293b",
        },
    ),
    # 16. Burgundy Royal Cavalier
    make_outfit_spec(
        "sanji_onigashima_suit.glb",
        **{
            **VEYRON_BASE,
            "headgear": "none",
            "garment": "cavalier_suit",
            "cape_style": "none",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#7f1d1d",
            "secondary_hex": "#450a0a",
            "accent_hex": "#facc15",
            "inner_hex": "#18181b",
            "boot_hex": "#18181b",
            "glow_hex": "#f97316",
            "bg_top_hex": "#450a0a",
            "bg_bot_hex": "#18181b",
        },
    ),
    # 17. Crystal Citadel Prince
    make_outfit_spec(
        "sanji_whole_cake_suit.glb",
        **{
            **VEYRON_BASE,
            "headgear": "none",
            "garment": "cavalier_suit",
            "cape_style": "admiral_coat",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#f8fafc",
            "secondary_hex": "#e2e8f0",
            "accent_hex": "#facc15",
            "inner_hex": "#dc2626",
            "boot_hex": "#1e293b",
            "glow_hex": "#fbbf24",
            "bg_top_hex": "#7f1d1d",
            "bg_bot_hex": "#1e293b",
        },
    ),
    # 18. Jotun Flame-Knight
    make_outfit_spec(
        "sanji_elbaf_viking.glb",
        **{
            **VEYRON_BASE,
            "headgear": "horned_helm",
            "garment": "viking_fur_cape",
            "cape_style": "royal_fur_cape",
            "trouser_style": "war_kilt",
            "primary_hex": "#1d4ed8",
            "secondary_hex": "#1e3a8a",
            "accent_hex": "#facc15",
            "inner_hex": "#f8fafc",
            "boot_hex": "#18181b",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#172554",
            "bg_bot_hex": "#0f172a",
        },
    ),
    # 19. Cloudblade Culinary Master
    make_outfit_spec(
        "sanji_wano_sangoro.glb",
        **{
            **VEYRON_BASE,
            "headgear": "forehead_band",
            "garment": "ronin_haori",
            "cape_style": "none",
            "trouser_style": "baggy_hakama",
            "primary_hex": "#f59e0b",
            "secondary_hex": "#1e293b",
            "accent_hex": "#f8fafc",
            "inner_hex": "#f8fafc",
            "boot_hex": "#18181b",
            "glow_hex": "#fbbf24",
            "bg_top_hex": "#451a03",
            "bg_bot_hex": "#1e293b",
        },
    ),
    # 20. Aurelia Mirage Operative
    make_outfit_spec(
        "sanji_mr_prince.glb",
        **{
            **VEYRON_BASE,
            "eye_style": "cyber_visor",
            "headgear": "none",
            "garment": "cavalier_suit",
            "cape_style": "marksman_scarf_cape",
            "trouser_style": "tailored_slacks",
            "primary_hex": "#1e3a8a",
            "secondary_hex": "#172554",
            "accent_hex": "#facc15",
            "inner_hex": "#bae6fd",
            "boot_hex": "#18181b",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#0c4a6e",
            "bg_bot_hex": "#451a03",
        },
    ),

    # =========================================================================
    # D. Lyra (4 Outfits — archetype="female", gender="female", copper-amber hair, weather_staff)
    # =========================================================================
    # 21. Azure Lagoon Resort
    make_outfit_spec(
        "nami_bikini_summer.glb",
        **{
            **LYRA_BASE,
            "hair_style": "long_wavy",
            "headgear": "none",
            "garment": "tropical_resort",
            "cape_style": "none",
            "trouser_style": "battle_skirt",
            "primary_hex": "#06b6d4",
            "secondary_hex": "#0284c7",
            "accent_hex": "#facc15",
            "inner_hex": "#f8fafc",
            "boot_hex": "#0284c7",
            "glow_hex": "#22d3ee",
            "bg_top_hex": "#083344",
            "bg_bot_hex": "#0369a1",
        },
    ),
    # 22. Cloudblade Storm Shinobi
    make_outfit_spec(
        "nami_onigashima_kunoichi.glb",
        **{
            **LYRA_BASE,
            "hair_style": "high_ponytail",
            "headgear": "forehead_band",
            "garment": "valkyrie_corset_skirt",
            "cape_style": "none",
            "trouser_style": "battle_skirt",
            "primary_hex": "#0284c7",
            "secondary_hex": "#0369a1",
            "accent_hex": "#ef4444",
            "inner_hex": "#f8fafc",
            "boot_hex": "#991b1b",
            "glow_hex": "#38bdf8",
            "bg_top_hex": "#0c4a6e",
            "bg_bot_hex": "#7f1d1d",
        },
    ),
    # 23. Jotunheim Storm Valkyrie
    make_outfit_spec(
        "nami_elbaf_valkyrie.glb",
        **{
            **LYRA_BASE,
            "hair_style": "long_wavy",
            "headgear": "valkyrie_circlet",
            "garment": "valkyrie_corset_skirt",
            "cape_style": "phoenix_wings",
            "trouser_style": "battle_skirt",
            "primary_hex": "#059669",
            "secondary_hex": "#047857",
            "accent_hex": "#facc15",
            "inner_hex": "#fef3c7",
            "boot_hex": "#78350f",
            "glow_hex": "#fde047",
            "bg_top_hex": "#064e3b",
            "bg_bot_hex": "#451a03",
        },
    ),
    # 24. Crystal Rose Gala
    make_outfit_spec(
        "nami_whole_cake_pink.glb",
        **{
            **LYRA_BASE,
            "hair_style": "long_wavy",
            "headgear": "lotus_tiara",
            "garment": "imperial_gown",
            "cape_style": "none",
            "trouser_style": "battle_skirt",
            "primary_hex": "#ec4899",
            "secondary_hex": "#be185d",
            "accent_hex": "#facc15",
            "inner_hex": "#fdf2f8",
            "boot_hex": "#9d174d",
            "glow_hex": "#f472b6",
            "bg_top_hex": "#500724",
            "bg_bot_hex": "#831843",
        },
    ),

    # =========================================================================
    # E. Zephyr (1 Outfit) & Poko (3 Outfits)
    # =========================================================================
    # 25. Neo-Aether Deadeye (Zephyr)
    make_outfit_spec(
        "usopp_egghead_ssg.glb",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.0,
        torso_taper=0.98,
        head_scale=1.0,
        skin_hex="#d99b72",
        hair_hex="#1c1917",
        hair_tip_hex="#eab308",
        eye_hex="#22d3ee",
        eye_style="cyber_visor",
        mouth_style="confident_grin",
        face_mark="cyber_lines",
        hair_style="wild_spiky",
        headgear="none",
        garment="astro_cyber_hoodie",
        cape_style="none",
        trouser_style="shorts_greaves",
        weapon="star_crossbow",
        primary_hex="#eab308",
        secondary_hex="#0f172a",
        accent_hex="#84cc16",
        inner_hex="#f8fafc",
        boot_hex="#0f172a",
        glow_hex="#22d3ee",
        bg_top_hex="#083344",
        bg_bot_hex="#365314",
    ),
    # 26. Cloudblade Spirit Samurai (Poko - Chibi)
    make_outfit_spec(
        "chopper_samurai_armor.glb",
        archetype="chibi",
        gender="beast",
        muscle_scale=1.05,
        torso_taper=1.05,
        head_scale=1.0,
        skin_hex="#e6a87c",
        hair_hex="#92400e",
        hair_tip_hex="#f59e0b",
        eye_hex="#0ea5e9",
        eye_style="shonen_fierce",
        mouth_style="joy_laugh",
        face_mark="star_cheek",
        hair_style="wild_spiky",
        headgear="horned_helm",
        garment="titan_warlord_armor",
        cape_style="none",
        trouser_style="shorts_greaves",
        primary_hex="#dc2626",
        secondary_hex="#1e293b",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#451a03",
        glow_hex="#f59e0b",
        bg_top_hex="#450a0a",
        bg_bot_hex="#1e1b4b",
    ),
    # 27. Neo-Aether Astro Spirit (Poko - Chibi)
    make_outfit_spec(
        "chopper_egghead_astro.glb",
        archetype="chibi",
        gender="beast",
        muscle_scale=1.02,
        torso_taper=1.05,
        head_scale=1.0,
        skin_hex="#e6a87c",
        hair_hex="#92400e",
        hair_tip_hex="#f472b6",
        eye_hex="#22d3ee",
        eye_style="shonen_fierce",
        mouth_style="joy_laugh",
        face_mark="star_cheek",
        hair_style="wild_spiky",
        headgear="spirit_antler_hood",
        garment="astro_cyber_hoodie",
        cape_style="none",
        trouser_style="shorts_greaves",
        primary_hex="#ec4899",
        secondary_hex="#1e1b4b",
        accent_hex="#facc15",
        inner_hex="#fdf2f8",
        boot_hex="#1e1b4b",
        glow_hex="#22d3ee",
        bg_top_hex="#500724",
        bg_bot_hex="#083344",
    ),
    # 28. Onikura War-Armor Behemoth (Poko - Beast Hybrid)
    make_outfit_spec(
        "chopper_wano_monster.glb",
        archetype="beast_hybrid",
        gender="beast",
        muscle_scale=1.35,
        torso_taper=1.08,
        head_scale=0.96,
        skin_hex="#92400e",
        hair_hex="#451a03",
        hair_tip_hex="#f59e0b",
        eye_hex="#facc15",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        face_mark="dual_war_stripes",
        hair_style="spiky_warlord",
        headgear="horned_helm",
        garment="titan_warlord_armor",
        cape_style="none",
        trouser_style="war_kilt",
        primary_hex="#1e1b4b",
        secondary_hex="#0f172a",
        accent_hex="#facc15",
        inner_hex="#f59e0b",
        boot_hex="#09090b",
        glow_hex="#f59e0b",
        bg_top_hex="#1e1b4b",
        bg_bot_hex="#451a03",
    ),
]


def main() -> None:
    t0 = time.time()
    force = "--force" in sys.argv
    os.makedirs(OUTFIT_ORIG_DIR, exist_ok=True)
    os.makedirs(OUTFIT_PORTRAIT_DIR, exist_ok=True)
    os.makedirs(QA_TMP_DIR, exist_ok=True)

    assert len(BATCH_5_SPECS) == 28, f"Expected 28 specs, got {len(BATCH_5_SPECS)}"

    results = []
    for idx, spec in enumerate(BATCH_5_SPECS, start=1):
        if (
            not force
            and os.path.exists(spec.out_glb)
            and os.path.getsize(spec.out_glb) > 50_000
            and spec.portrait_path
            and os.path.exists(spec.portrait_path)
            and os.path.getsize(spec.portrait_path) > 10_000
        ):
            size_kb = os.path.getsize(spec.out_glb) // 1024
            print(f"=== [{idx:02d}/28] Skipping {spec.slug} (already complete: {size_kb} KB) ===", flush=True)
            results.append({"slug": spec.slug, "out_glb": spec.out_glb, "size_kb": size_kb, "skipped": True})
            continue

        print(f"\n=== [{idx:02d}/28] Building {spec.slug} (donor: {spec.donor_glb}) ===", flush=True)
        info = build_original_character(spec)
        results.append(info)

    elapsed = time.time() - t0
    summary_path = os.path.join(QA_TMP_DIR, "batch_5_summary.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump({"count": len(results), "elapsed_sec": round(elapsed, 2), "items": results}, f, indent=2)

    print(f"\n[build_orig_batch_5] Completed all {len(results)}/28 outfits in {elapsed:.1f}s!", flush=True)


if __name__ == "__main__":
    main()
