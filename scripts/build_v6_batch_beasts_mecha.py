#!/usr/bin/env python3
"""Studio v6 — Batch C: Beasts, Alchemists, Phantoms, Martial Dragons & War-Mecha (15 GLBs).

Completely redesigns 15 rigged 3D `.glb` models into 100% copyright-free Original-IP 3D anime characters:
  Heroes & Forms (`public/models/heroes_orig/` — 12 GLBs):
    1. `chopper_pre_ts.glb`        -> Poko (Spirit-Fawn Kitsune Alchemist)
    2. `chopper_base.glb`          -> Poko (Primal Spirit Shifter)
    3. `chopper_monster.glb`       -> Poko (Celestial Fenrir Behemoth)
    4. `franky_pre_ts.glb`         -> Magnus (Aether-Forge Brawler)
    5. `franky_cyborg.glb`         -> Magnus (Centurion Mecha)
    6. `franky_general_shogun.glb` -> Magnus (Centurion War-Mecha Shogun)
    7. `brook_pre_ts.glb`          -> Noctis (Nocturne Phantom Duelist)
    8. `brook_soul.glb`            -> Noctis (Frost-Soul Death-Knight)
    9. `jinbe_tide.glb`            -> Taidon (Sea-Dragon Martial Grandmaster)
   10. `lucci_base.glb`            -> Caelum (White-Aegis Grand Assassin)
   11. `lucci_hybrid.glb`          -> Caelum (Obsidian Shadow-Panther)
   12. `lucci_awakened.glb`        -> Caelum (Void-Flame Panther-God)

  Outfits (`public/models/outfits_orig/` — 3 GLBs):
   13. `chopper_samurai_armor.glb` -> Poko Cloudblade Samurai Kitsune
   14. `chopper_egghead_astro.glb` -> Poko Neo-Aether Astro Kitsune
   15. `chopper_wano_monster.glb`  -> Poko Armored Primal Fenrir Behemoth

STRICT SAFETY:
  - Never touches `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, `public/assets/portraits_orig/`, or `model_manifest.json`.
  - Saves 3D QA renders to `/tmp/v6_qa_batch_c/` and composes
    `/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_beasts_mecha.png`.
"""

from __future__ import annotations

import math
import os
import sys
import tempfile

import bmesh
import bpy
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as v5  # noqa: E402
import orig_studio_v6_kit as v6  # noqa: E402

# Guard `add_tube` against 2-endpoint `[r0, r1]` radius lists passed with multi-point `catmull_rom` splines
# (e.g. `orig_studio_v6_kit.py` line 1335 in `kitsune_spirit`) without mutating shared kit files on disk.
_raw_add_tube = v5.add_tube


def _safe_add_tube(bm, pts, radii, *args, **kwargs):
    n = len(pts)
    if n >= 2 and len(radii) != n:
        if len(radii) >= 2:
            r0, r1 = float(radii[0]), float(radii[-1])
            radii = [r0 + (r1 - r0) * (i / float(n - 1)) for i in range(n)]
        elif len(radii) == 1:
            radii = [float(radii[0])] * n
    return _raw_add_tube(bm, pts, radii, *args, **kwargs)


v5.add_tube = _safe_add_tube
v6.add_tube = _safe_add_tube

# Configurable torso-slice filter so wide capes (`lucci_base`), coattails (`brook_pre_ts`), brawler arms (`franky_*`),
# ocean water waves (`jinbe_tide`), and round chibi bellies (`chopper_*`) get tailor-fitted 3D armor silhouettes!
_SLICE_CFG: dict[str, float | tuple[str, ...]] = {}


def _set_slice_cfg(
    max_rx_ratio: float = 0.26,
    max_ry_ratio: float = 0.22,
    clearance_ratio: float = 0.014,
    exclude_obj_tokens: tuple[str, ...] = ("coat", "cape", "draped", "cane", "sword", "weapon", "cloud", "hagoromo"),
) -> None:
    _SLICE_CFG["max_rx_ratio"] = max_rx_ratio
    _SLICE_CFG["max_ry_ratio"] = max_ry_ratio
    _SLICE_CFG["clearance_ratio"] = clearance_ratio
    _SLICE_CFG["exclude_obj_tokens"] = exclude_obj_tokens


def _filtered_measure_torso_slices(lm: dict, z_low: float, z_high: float, n_slices: int = 8) -> list[tuple[float, float, float, float]]:
    import numpy as np
    H = lm["height"]
    cx = lm["cx"]
    max_rx = H * float(_SLICE_CFG.get("max_rx_ratio", 0.26))
    max_ry = H * float(_SLICE_CFG.get("max_ry_ratio", 0.22))
    clear = H * float(_SLICE_CFG.get("clearance_ratio", 0.014))
    excl_toks = tuple(_SLICE_CFG.get("exclude_obj_tokens", ("coat", "cape", "draped", "cane", "sword")))

    arm_kws = ("arm", "fore", "hand", "palm", "finger", "weapon", "coat", "cloak", "cape", "wing", "tail", "bone_")
    body_pts: list[Vector] = []
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name.startswith("Orig_") or "outline" in o.name.lower():
            continue
        nl = o.name.lower()
        if any(t in nl for t in excl_toks):
            continue
        vgs = [g.name.lower() for g in o.vertex_groups]
        skip_gis = {i for i, nm in enumerate(vgs) if any(k in nm for k in arm_kws)}
        mw = o.matrix_world
        for v in o.data.vertices:
            if sum(g.weight for g in v.groups if g.group in skip_gis) > 0.30:
                continue
            wp = mw @ v.co
            if (
                z_low - H * 0.04 <= wp.z <= z_high + H * 0.04
                and abs(wp.x - cx) <= max_rx * 1.08
                and abs(wp.y - lm["chest_pos"].y) <= max_ry * 1.12
            ):
                body_pts.append(wp)

    slices: list[tuple[float, float, float, float]] = []
    dz = (z_high - z_low) / max(1, n_slices - 1)
    for i in range(n_slices):
        zc = z_low + dz * i
        band = [p for p in body_pts if abs(p.z - zc) <= max(dz * 0.85, H * 0.025)]
        if len(band) >= 8:
            xs = sorted(abs(p.x - cx) for p in band)
            cy_b = 0.5 * (np.percentile([p.y for p in band], 15) + np.percentile([p.y for p in band], 85))
            ys = sorted(abs(p.y - cy_b) for p in band)
            rx = float(xs[int(len(xs) * 0.92)]) + clear
            ry = float(ys[int(len(ys) * 0.92)]) + clear
            slices.append((
                cx,
                float(cy_b),
                max(H * 0.055, min(max_rx, rx)),
                max(H * 0.048, min(max_ry, ry)),
            ))
        else:
            t = i / max(1, n_slices - 1)
            slices.append((
                cx,
                lm["chest_pos"].y,
                min(max_rx, H * (0.082 + 0.028 * t)),
                min(max_ry, H * (0.066 + 0.020 * t)),
            ))
    return slices


v6._measure_torso_slices = _filtered_measure_torso_slices

QA_DIR = "/tmp/v6_qa_batch_c"
WORK_DIR = "/tmp/v6_work_batch_c"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_beasts_mecha.png"

ALLOWED_OUT_DIRS = (
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/heroes_orig")) + os.sep,
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/models/outfits_orig")) + os.sep,
)


def safe_batch_c_out(rel_path: str) -> str:
    ap = v6.assert_safe_out(os.path.join(v6.ROOT_DIR, rel_path))
    if not any(ap.startswith(d) for d in ALLOWED_OUT_DIRS) or not ap.endswith(".glb"):
        raise RuntimeError(f"SAFETY BLOCK: Output must be a .glb inside heroes_orig/ or outfits_orig/: {ap}")
    return ap


def load_base_scene(src_glb_name: str, is_outfit: bool = False) -> tuple[bpy.types.Object, dict]:
    os.makedirs(WORK_DIR, exist_ok=True)
    os.makedirs(QA_DIR, exist_ok=True)
    src_path = v6.resolve_source_glb(src_glb_name, is_outfit=is_outfit)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v6.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v6.discover_v6_landmarks(arm)

    # Guard rigs whose Neck bone head sits at floor/root origin (`chopper_base`, `chopper_monster`, etc.)
    H = lm["height"]
    if lm["neck_pos"].z < lm["chest_pos"].z or lm["neck_pos"].z < lm["head_pos"].z - H * 0.24:
        lm["neck_pos"] = lm["chest_pos"].lerp(lm["head_pos"], 0.68)
    return arm, lm


def mesh_world_bbox(obj: bpy.types.Object) -> tuple[Vector, Vector]:
    mw = obj.matrix_world
    pts = [mw @ v.co for v in obj.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def finalize_and_qa(arm: bpy.types.Object, lm: dict, out_glb_rel: str, prefix: str, samples: int = 12) -> tuple[str, str]:
    out_glb = safe_batch_c_out(out_glb_rel)
    out_mat = v6.make_solid_mat(
        f"Orig_{prefix}_OutlineMat",
        "#141020",
        roughness=1.0,
        specular=0.0,
        backface_culling=True,
    )
    for mo in [o for o in list(bpy.data.objects) if o.type == "MESH" and "outline" not in o.name.lower()]:
        # Skip tiny emissive pupils/gems so eyes stay crystal-bright
        if any(k in mo.name.lower() for k in ("glow", "eye", "visor", "pupil", "catchlight")) and len(mo.data.polygons) < 360:
            continue
        v6.add_v6_outline(mo, out_mat, arm, lm["height"])

    sz = v6.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(QA_DIR, f"qa_{prefix}.png")
    v6.render_3d_qa_preview(out_glb, qa_png, samples=samples)
    print(f"[Studio v6 Batch C] Exported {out_glb_rel} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (prefix, qa_png)


def set_mat_bsdf(mat: bpy.types.Material, hex_col: str, roughness: float = 0.55, metallic: float = 0.15,
                 emission_hex: str | None = None, emission_strength: float = 0.0, clear_textures: bool = False) -> None:
    if not mat.use_nodes:
        return
    nt = mat.node_tree
    if clear_textures:
        for nd in list(nt.nodes):
            if nd.type == "TEX_IMAGE":
                nt.nodes.remove(nd)
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    bsdf.inputs["Base Color"].default_value = v6.hex_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Emission Color" in bsdf.inputs:
        if emission_hex and emission_strength > 0.0:
            bsdf.inputs["Emission Color"].default_value = v6.hex_lin(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        else:
            bsdf.inputs["Emission Strength"].default_value = 0.0


# =============================================================================
# Shared Bespoke 3D Sculpted Helpers for Poko Kitsune, Fenrir & Magnus Mecha
# =============================================================================

def enhance_kitsune_face_and_antlers(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    dark_hex: str = "#0f172a",
) -> list[bpy.types.Object]:
    """Add expressive dark anime pupils, white specular eye catchlights, forehead star circlet & branched crystal tines to Poko's Kitsune head."""
    fwd_y = lm["fwd_y"]
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = 0.5 * (h_mx.x - h_mn.x)
    hd = 0.5 * (h_mx.y - h_mn.y)
    hh = h_mx.z - h_mn.z
    head_bn = lm["head_bone"]

    pupil_mat = v6.make_solid_mat(f"Orig_{prefix}_KitsunePupil", dark_hex, roughness=0.25)
    hi_mat = v6.make_solid_mat(f"Orig_{prefix}_KitsuneCatchlight", "#ffffff", roughness=0.10, emission_hex="#ffffff", emission_strength=1.8)
    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_KitsuneDiademGold", gold_hex, roughness=0.34, metallic=0.68)
    crys_mat = v6.make_solid_mat(f"Orig_{prefix}_KitsuneCrystalBranch", glow_hex, roughness=0.18, emission_hex=glow_hex, emission_strength=1.7)

    bm_pup = bmesh.new()
    bm_hi = bmesh.new()
    bm_gld = bmesh.new()
    bm_cry = bmesh.new()

    for s in (-1, 1):
        # Match Kitsune eye position from `orig_studio_v6_kit` (`hcx + s*hw*0.42, hcy + fwd_y*hd*0.82, h_mn.z + hh*0.52`)
        ecx = hcx + s * hw * 0.42
        ecy = hcy + fwd_y * hd * 0.89
        ecz = h_mn.z + hh * 0.52
        v6.add_ellipsoid(bm_pup, Vector((ecx, ecy, ecz)), Vector((hw * 0.105, hd * 0.055, hh * 0.092)), u_seg=12, v_seg=8)
        # Upper anime lash arc
        lash = [
            Vector((ecx - s * hw * 0.15, ecy - fwd_y * hd * 0.02, ecz + hh * 0.09)),
            Vector((ecx, ecy + fwd_y * hd * 0.01, ecz + hh * 0.135)),
            Vector((ecx + s * hw * 0.18, ecy - fwd_y * hd * 0.03, ecz + hh * 0.11)),
        ]
        v6.add_tube(bm_pup, lash, [hw * 0.024, hw * 0.032, hw * 0.016], n_sides=6, cap_ends=True)
        # Crisp white specular catchlight
        v6.add_ellipsoid(
            bm_hi,
            Vector((ecx - s * hw * 0.045, ecy + fwd_y * hd * 0.045, ecz + hh * 0.038)),
            Vector((hw * 0.042, hd * 0.025, hh * 0.034)),
            u_seg=10,
            v_seg=8,
        )

        # Golden antler base cuff + outer branched glowing cyan crystal antler tines!
        cuff_p0 = Vector((hcx + s * hw * 0.30, hcy + fwd_y * hd * 0.10, h_mn.z + hh * 0.90))
        cuff_p1 = Vector((hcx + s * hw * 0.43, hcy + fwd_y * hd * 0.06, h_mn.z + hh * 1.12))
        v6.add_tube(bm_gld, [cuff_p0, cuff_p1], [hw * 0.15, hw * 0.12], n_sides=8, cap_ends=True)

        branch_a = v6.catmull_rom([
            Vector((hcx + s * hw * 0.48, hcy + fwd_y * hd * 0.04, h_mn.z + hh * 1.24)),
            Vector((hcx + s * hw * 0.84, hcy + fwd_y * hd * 0.12, h_mn.z + hh * 1.54)),
            Vector((hcx + s * hw * 0.98, hcy - fwd_y * hd * 0.04, h_mn.z + hh * 1.88)),
        ], 3)
        v6.add_tube(bm_cry, branch_a, [hw * 0.10 * (1.0 - 0.84 * (i / (len(branch_a) - 1))) for i in range(len(branch_a))], n_sides=6, cap_ends=True)

        branch_b = v6.catmull_rom([
            Vector((hcx + s * hw * 0.48, hcy - fwd_y * hd * 0.08, h_mn.z + hh * 1.48)),
            Vector((hcx + s * hw * 0.26, hcy - fwd_y * hd * 0.16, h_mn.z + hh * 1.82)),
        ], 3)
        v6.add_tube(bm_cry, branch_b, [hw * 0.075 * (1.0 - 0.82 * (i / (len(branch_b) - 1))) for i in range(len(branch_b))], n_sides=6, cap_ends=True)

    # Cute dark kitsune nose & subtle smile line on snout tip
    v6.add_ellipsoid(bm_pup, Vector((hcx, hcy + fwd_y * hd * 1.24, h_mn.z + hh * 0.36)), Vector((hw * 0.09, hd * 0.07, hh * 0.055)), u_seg=10, v_seg=8)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, sm in (
        (f"Orig_{prefix}_KitsunePupils", bm_pup, pupil_mat, True),
        (f"Orig_{prefix}_KitsuneCatchlight", bm_hi, hi_mat, True),
        (f"Orig_{prefix}_KitsuneAntlerGold", bm_gld, gold_mat, True),
        (f"Orig_{prefix}_KitsuneCrystalTines", bm_cry, crys_mat, False),
    ):
        if len(bm_s.faces) > 0:
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=sm)
            v6.assign_single_bone_weight(o, head_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_behemoth_crystal_antlers_and_wolf_ears(
    arm: bpy.types.Object,
    lm_head: dict,
    prefix: str,
    fur_hex: str = "#f1f5f9",
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
    dark_hex: str = "#0f172a",
) -> list[bpy.types.Object]:
    """Scale-invariant giant glowing cyan crystal antlers + golden runic dragon horns + Fenrir wolf ears on `head_bone`."""
    fwd_y = lm_head["fwd_y"]
    h_mn, h_mx = lm_head["head_min"], lm_head["head_max"]
    hcx = 0.5 * (h_mn.x + h_mx.x)
    hcy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(1e-5, 0.5 * (h_mx.x - h_mn.x))
    hd = max(1e-5, 0.5 * (h_mx.y - h_mn.y))
    hh = max(1e-5, h_mx.z - h_mn.z)
    crown_z = h_mn.z + hh * 0.78
    head_bn = lm_head["head_bone"]

    fur_mat = v6.make_solid_mat(f"Orig_{prefix}_FenrirEarFur", fur_hex, roughness=0.75)
    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_FenrirHornGold", gold_hex, roughness=0.32, metallic=0.72)
    crys_mat = v6.make_solid_mat(f"Orig_{prefix}_FenrirCrystal", glow_hex, roughness=0.18, emission_hex=glow_hex, emission_strength=1.85)
    dark_mat = v6.make_solid_mat(f"Orig_{prefix}_FenrirHornObsidian", dark_hex, roughness=0.45, metallic=0.35)

    bm_ear = bmesh.new()
    bm_gld = bmesh.new()
    bm_cry = bmesh.new()
    bm_drk = bmesh.new()

    # Forehead runic golden crown circlet + glowing Fenrir diamond core
    circ = [
        Vector((hcx + hw * 1.06 * math.sin(a), hcy + fwd_y * hd * 0.96 * math.cos(a), crown_z))
        for a in (math.radians(d) for d in range(-95, 96, 12))
    ]
    v6.add_tube(bm_gld, circ, [hw * 0.07] * len(circ), n_sides=8, cap_ends=True)
    v6.add_ellipsoid(bm_cry, Vector((hcx, hcy + fwd_y * hd * 1.02, crown_z + hh * 0.05)), Vector((hw * 0.16, hd * 0.08, hh * 0.12)), u_seg=12, v_seg=8)

    for s in (-1, 1):
        # 1. Swept-back white-silver Fenrir Wolf Ears
        ear_pts = v6.catmull_rom([
            Vector((hcx + s * hw * 0.78, hcy - fwd_y * hd * 0.08, crown_z - hh * 0.04)),
            Vector((hcx + s * hw * 1.48, hcy - fwd_y * hd * 0.35, crown_z + hh * 0.52)),
            Vector((hcx + s * hw * 1.85, hcy - fwd_y * hd * 0.68, crown_z + hh * 0.96)),
        ], 4)
        v6.add_tube(bm_ear, ear_pts, [hw * 0.34 * (1.0 - 0.88 * (i / (len(ear_pts) - 1))) for i in range(len(ear_pts))], n_sides=10, cap_ends=True, rx_scale=0.60, ry_scale=1.25)

        # 2. Swept Golden-Obsidian Runic Dragon Horns
        dhorn = v6.catmull_rom([
            Vector((hcx + s * hw * 0.72, hcy + fwd_y * hd * 0.18, crown_z + hh * 0.04)),
            Vector((hcx + s * hw * 1.65, hcy - fwd_y * hd * 0.12, crown_z + hh * 0.65)),
            Vector((hcx + s * hw * 2.15, hcy - fwd_y * hd * 0.62, crown_z + hh * 1.45)),
        ], 4)
        nd = len(dhorn)
        v6.add_tube(bm_drk, dhorn, [hw * 0.24 * (1.0 - 0.88 * (i / (nd - 1))) for i in range(nd)], n_sides=10, cap_ends=True)
        v6.add_tube(bm_gld, dhorn[: max(2, nd // 2)], [hw * 0.27 * (1.0 - 0.35 * (i / max(1, nd // 2))) for i in range(max(2, nd // 2))], n_sides=10, cap_ends=True)

        # 3. Towering Branched Glowing Cyan Crystal Antlers!
        cbeam = v6.catmull_rom([
            Vector((hcx + s * hw * 0.48, hcy + fwd_y * hd * 0.12, crown_z + hh * 0.10)),
            Vector((hcx + s * hw * 1.18, hcy + fwd_y * hd * 0.04, crown_z + hh * 0.95)),
            Vector((hcx + s * hw * 1.62, hcy - fwd_y * hd * 0.24, crown_z + hh * 2.05)),
        ], 4)
        nc = len(cbeam)
        v6.add_tube(bm_gld, cbeam[: max(2, nc // 4)], [hw * 0.24 * (1.0 - 0.25 * (i / max(1, nc // 4))) for i in range(max(2, nc // 4))], n_sides=8, cap_ends=True)
        v6.add_tube(bm_cry, cbeam, [hw * 0.20 * (1.0 - 0.86 * (i / (nc - 1))) for i in range(nc)], n_sides=6, cap_ends=True)

        tine1 = v6.catmull_rom([
            cbeam[nc // 3],
            cbeam[nc // 3] + Vector((s * hw * 0.35, fwd_y * hd * 0.42, hh * 0.48)),
            cbeam[nc // 3] + Vector((s * hw * 0.48, fwd_y * hd * 0.55, hh * 0.98)),
        ], 3)
        v6.add_tube(bm_cry, tine1, [hw * 0.13 * (1.0 - 0.85 * (i / (len(tine1) - 1))) for i in range(len(tine1))], n_sides=6, cap_ends=True)

        tine2 = v6.catmull_rom([
            cbeam[(2 * nc) // 3],
            cbeam[(2 * nc) // 3] + Vector((-s * hw * 0.12, fwd_y * hd * 0.12, hh * 0.55)),
            cbeam[(2 * nc) // 3] + Vector((-s * hw * 0.22, fwd_y * hd * 0.08, hh * 1.05)),
        ], 3)
        v6.add_tube(bm_cry, tine2, [hw * 0.11 * (1.0 - 0.85 * (i / (len(tine2) - 1))) for i in range(len(tine2))], n_sides=6, cap_ends=True)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, sm in (
        (f"Orig_{prefix}_FenrirEars", bm_ear, fur_mat, True),
        (f"Orig_{prefix}_FenrirHornGold", bm_gld, gold_mat, True),
        (f"Orig_{prefix}_FenrirHornDark", bm_drk, dark_mat, True),
        (f"Orig_{prefix}_FenrirCrystalAntlers", bm_cry, crys_mat, False),
    ):
        if len(bm_s.faces) > 0:
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=sm)
            v6.assign_single_bone_weight(o, head_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_full_pelvis_armor_apron(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    main_hex: str = "#b91c1c",
    dark_hex: str = "#0f172a",
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
) -> list[bpy.types.Object]:
    """Attach a 360-degree watertight pelvis armor girdle + front center codpiece apron + upper thigh plates (ZERO speedo!)."""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    pelvis_z = lm["pelvis_pos"].z
    sl = v6._measure_torso_slices(lm, pelvis_z - H * 0.05, pelvis_z + H * 0.04, 3)
    wcx = lm["cx"]
    wcy = sl[1][1]
    rx = max(H * 0.095, sl[1][2] * 1.07)
    ry = max(H * 0.075, sl[1][3] * 1.09)

    z_top = pelvis_z + H * 0.035
    z_bot = pelvis_z - H * 0.115
    hz = z_top - z_bot
    z_mid = 0.5 * (z_top + z_bot)

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("pelvis", "hips", "thigh", "upleg", "upperleg", "spine"))
    } or None

    obs_mat = v6.make_solid_mat(f"Orig_{prefix}_PelvisDark", dark_hex, roughness=0.44, metallic=0.55)
    main_mat = v6.make_solid_mat(f"Orig_{prefix}_PelvisMain", main_hex, roughness=0.46, metallic=0.38)
    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_PelvisGold", gold_hex, roughness=0.34, metallic=0.68)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_PelvisGlow", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.7)

    bm_obs = bmesh.new()
    bm_mn = bmesh.new()
    bm_gld = bmesh.new()
    bm_glw = bmesh.new()

    # 1. Full 360-degree watertight armored pelvis girdle shell
    n_seg = 24
    ring_specs = [
        (z_bot, 0.88, 0.88),
        (z_bot + hz * 0.42, 1.05, 1.04),
        (z_bot + hz * 0.80, 1.08, 1.06),
        (z_top, 1.03, 1.02),
    ]
    r_verts = []
    for rz, sx, sy in ring_specs:
        rv = [
            bm_obs.verts.new(Vector((wcx + rx * sx * math.cos(2 * math.pi * k / n_seg), wcy + ry * sy * math.sin(2 * math.pi * k / n_seg), rz)))
            for k in range(n_seg)
        ]
        r_verts.append(rv)
    for ri in range(len(r_verts) - 1):
        r0, r1 = r_verts[ri], r_verts[ri + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm_obs.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm_obs.faces.new(list(reversed(r_verts[0])))
    bm_obs.faces.new(r_verts[-1])
    bmesh.ops.recalc_face_normals(bm_obs, faces=list(bm_obs.faces))

    # 2. Front Center Armored Tasset Apron (hangs down cleanly across the front split so pelvis & inner thighs are 100% armored!)
    apron_h = H * 0.21
    v6.add_bevel_box_bm(
        bm_mn,
        Vector((wcx, wcy + fwd_y * (ry * 1.06), z_top - apron_h * 0.52)),
        (rx * 0.68, H * 0.026, apron_h),
        bevel=H * 0.006,
    )
    v6.add_bevel_box_bm(
        bm_gld,
        Vector((wcx, wcy + fwd_y * (ry * 1.09), z_top - apron_h * 0.52)),
        (rx * 0.52, H * 0.014, apron_h * 0.84),
        bevel=H * 0.004,
    )
    v6.add_bevel_box_bm(
        bm_obs,
        Vector((wcx, wcy + fwd_y * (ry * 1.11), z_top - apron_h * 0.54)),
        (rx * 0.40, H * 0.012, apron_h * 0.72),
        bevel=H * 0.004,
    )
    v6.add_ellipsoid(
        bm_glw,
        Vector((wcx, wcy + fwd_y * (ry * 1.14), z_mid + hz * 0.12)),
        Vector((H * 0.018, H * 0.009, H * 0.024)),
        u_seg=12,
        v_seg=8,
    )

    # 3. Twin Front-Outer Thigh Plates (weighted smoothly via KDTree to thighs!)
    for s in (-1, 1):
        v6.add_bevel_box_bm(
            bm_mn,
            Vector((wcx + s * rx * 0.74, wcy + fwd_y * (ry * 0.76), z_bot - H * 0.045)),
            (rx * 0.52, ry * 0.52, H * 0.145),
            bevel=H * 0.006,
            rot_euler=(0.0, s * math.radians(-10), 0.0),
        )
        v6.add_bevel_box_bm(
            bm_gld,
            Vector((wcx + s * rx * 0.76, wcy + fwd_y * (ry * 0.96), z_bot - H * 0.045)),
            (rx * 0.36, H * 0.014, H * 0.115),
            bevel=H * 0.004,
            rot_euler=(0.0, s * math.radians(-10), 0.0),
        )

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, w_mode in (
        (f"Orig_{prefix}_PelvisGirdle", bm_obs, obs_mat, "pelvis"),
        (f"Orig_{prefix}_PelvisGlow", bm_glw, glow_mat, "pelvis"),
        (f"Orig_{prefix}_PelvisTassets", bm_mn, main_mat, "kdtree"),
        (f"Orig_{prefix}_PelvisGold", bm_gld, gold_mat, "kdtree"),
    ):
        if len(bm_s.faces) > 0:
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            if w_mode == "pelvis":
                v6.assign_single_bone_weight(o, lm["pelvis_bone"])
            else:
                v6.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_adaptive_brawler_bracers(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str = "#1e293b",
    accent_hex: str = "#b91c1c",
    trim_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
) -> list[bpy.types.Object]:
    """Measure actual oversized brawler/mecha forearm vertex radius and wrap outer armored gauntlet shields + reactor vents cleanly outside!"""
    H = lm["height"]
    amw = arm.matrix_world
    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]

    armor_mat = v6.make_solid_mat(f"Orig_{prefix}_GauntletBase", armor_hex, roughness=0.42, metallic=0.60)
    acc_mat = v6.make_solid_mat(f"Orig_{prefix}_GauntletPlate", accent_hex, roughness=0.42, metallic=0.45)
    trim_mat = v6.make_solid_mat(f"Orig_{prefix}_GauntletTrim", trim_hex, roughness=0.32, metallic=0.72)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_GauntletGlow", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.8)

    created: list[bpy.types.Object] = []
    for side, bn, hbn in (
        ("L", lm["l_fore_bone"], lm.get("l_hand_bone")),
        ("R", lm["r_fore_bone"], lm.get("r_hand_bone")),
    ):
        if not bn or bn not in arm.data.bones:
            continue
        bone = arm.data.bones[bn]
        p_head = amw @ bone.head_local
        p_tail = (amw @ arm.data.bones[hbn].head_local) if (hbn and hbn in arm.data.bones) else (amw @ bone.tail_local)
        seg = p_tail - p_head
        slen = seg.length
        if slen < H * 0.03:
            continue
        axis = seg.normalized()

        # Measure true 90th-percentile radial thickness of existing forearm vertices weighted to `bn`
        dists: list[float] = []
        for mo in src_meshes:
            vgs = [g.name for g in mo.vertex_groups]
            if bn not in vgs:
                continue
            gi = vgs.index(bn)
            mw = mo.matrix_world
            for v in mo.data.vertices:
                if any(g.group == gi and g.weight >= 0.35 for g in v.groups):
                    wp = mw @ v.co
                    t_proj = (wp - p_head).dot(axis) / slen
                    if 0.15 <= t_proj <= 0.85:
                        perp = (wp - (p_head + axis * (t_proj * slen))).length
                        dists.append(perp)
        dists.sort()
        r_true = dists[int(len(dists) * 0.72)] if len(dists) >= 12 else (H * 0.045)
        r0 = max(H * 0.040, min(H * 0.076, r_true * 1.03))
        r1 = max(H * 0.034, min(H * 0.068, r_true * 0.96))

        p0 = p_head + seg * 0.16
        p1 = p_head + seg * 0.86
        pm = 0.5 * (p0 + p1)

        bm_a = bmesh.new()
        bm_ac = bmesh.new()
        bm_tr = bmesh.new()
        bm_gl = bmesh.new()

        v6.add_tube(bm_a, [p0, pm, p1], [r0, 0.5 * (r0 + r1) * 1.04, r1], n_sides=16, cap_ends=True)
        out_dir = Vector((1.0 if pm.x >= lm["cx"] else -1.0, lm["fwd_y"] * 0.40, 0.25)).normalized()
        out_dir = (out_dir - axis * out_dir.dot(axis)).normalized()
        v6.add_tube(bm_ac, [p0 + out_dir * (r0 * 0.34), p1 + out_dir * (r1 * 0.34)], [r0 * 0.72, r1 * 0.70], n_sides=10, cap_ends=True)
        v6.add_tube(bm_gl, [p0 + out_dir * (r0 * 0.98), p1 + out_dir * (r1 * 0.96)], [H * 0.008, H * 0.008], n_sides=8, cap_ends=True)

        u_ax = axis.cross(Vector((0, 1, 0)))
        if u_ax.length < 1e-4:
            u_ax = axis.cross(Vector((1, 0, 0)))
        u_ax.normalize()
        v_ax = axis.cross(u_ax).normalized()
        for cp, cr in ((p0, r0 * 1.04), (p1, r1 * 1.04)):
            ring = [cp + u_ax * (cr * math.cos(2 * math.pi * k / 16)) + v_ax * (cr * math.sin(2 * math.pi * k / 16)) for k in range(16)]
            v6.add_tube(bm_tr, ring, [H * 0.0055] * 16, n_sides=8, closed=True)

        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_BrawlerBracer{side}_Base", bm_a, armor_mat),
            (f"Orig_{prefix}_BrawlerBracer{side}_Plate", bm_ac, acc_mat),
            (f"Orig_{prefix}_BrawlerBracer{side}_Trim", bm_tr, trim_mat),
            (f"Orig_{prefix}_BrawlerBracer{side}_Glow", bm_gl, glow_mat),
        ):
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            v6.assign_single_bone_weight(o, bn)
            created.append(o)
    return created


# =============================================================================
# 1, 2, 13, 14: POKO — Chibi Spirit-Fawn Kitsune Variants (4 GLBs)
# =============================================================================

def build_poko_kitsune(
    src_glb: str,
    out_glb_rel: str,
    prefix: str,
    is_outfit: bool,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    cuirass_hex: str,
    hair_tip_hex: str,
    glow_hex: str,
    headgear: str = "star_diadem",
    cuirass_style: str = "astral_plate",
    extra_remove: tuple[str, ...] = (),
) -> tuple[str, str]:
    arm, lm = load_base_scene(src_glb, is_outfit=is_outfit)
    _set_slice_cfg(max_rx_ratio=0.25, max_ry_ratio=0.24, clearance_ratio=0.038)

    # 1. Strip Chopper's hat, helmet, face & tanuki head completely!
    v6.strip_canon_head_and_props(arm, lm, extra_remove_obj_names=extra_remove)

    # 2. Wipe body texture (removes backpack 'X' & brown tanuki fur -> clean white-fur & Original-IP tunic!)
    v6.wipe_canon_body_patterns(primary_hex, secondary_hex, accent_hex, preserve_skin=False)

    # Restyle any procedural outfit materials (Samurai sode / Astro pods / test tubes)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "crimsonsode" in ml:
            set_mat_bsdf(mat, primary_hex, roughness=0.45, metallic=0.30)
        elif "holocyan" in ml:
            set_mat_bsdf(mat, glow_hex, roughness=0.20, metallic=0.10, emission_hex=glow_hex, emission_strength=1.8)
        elif "headsetpod" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.38, metallic=0.35)

    # 3. Set adorable proportional Spirit-Fawn Kitsune cranium box scaled to Poko's chibi body height!
    body_h = max(lm["height"] * 0.42, lm["head_pos"].z - lm["bbox_min"].z)
    hw = body_h * 0.23
    hd = body_h * 0.22
    hh = body_h * 0.36
    z0 = lm["head_pos"].z - body_h * 0.06
    lm_kitsune = dict(lm)
    lm_kitsune["head_min"] = Vector((lm["head_pos"].x - hw, lm["head_pos"].y - hd, z0))
    lm_kitsune["head_max"] = Vector((lm["head_pos"].x + hw, lm["head_pos"].y + hd, z0 + hh))

    # 4. Graft `archetype="kitsune_spirit"` + expressive pupils/catchlights & branched crystal antlers!
    v6.graft_original_anime_head(
        arm,
        lm_kitsune,
        WORK_DIR,
        prefix,
        archetype="kitsune_spirit",
        hair_root_hex="#f8fafc",
        hair_tip_hex=hair_tip_hex,
        headgear=headgear,
        gold_hex=accent_hex,
        glow_hex=glow_hex,
        dark_hex="#0f172a",
        skin_hex_fallback="#f8fafc",
    )
    enhance_kitsune_face_and_antlers(arm, lm_kitsune, prefix, gold_hex=accent_hex, glow_hex=glow_hex, dark_hex="#0f172a")

    # 5. Contour-fit 3D Apothecary / Spirit / Samurai / Astro Cuirass, Pauldrons & Battle Skirt!
    cuirass_objs = v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        style=cuirass_style,
        add_pauldrons=True,
        add_storm_collar=True,
    )
    # Give chibi Poko's round tummy generous forward clearance so zero white belly fur pokes through the cuirass!
    c_piv_x = lm["cx"]
    c_piv_y = lm["chest_pos"].y
    fwd_y = lm["fwd_y"]
    for co in cuirass_objs:
        if co is not None and any(k in co.name for k in ("_Cuirass", "_CuirassTrim", "_CuirassGlow")):
            mwc = co.matrix_world
            invc = mwc.inverted()
            for v in co.data.vertices:
                wp = mwc @ v.co
                wp.x = c_piv_x + (wp.x - c_piv_x) * 1.15
                wp.y = c_piv_y + (wp.y - c_piv_y) * 1.18 + fwd_y * (body_h * 0.025)
                v.co = invc @ wp
            co.data.update()
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=primary_hex,
        belt_hex="#0f172a",
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        skirt_len_ratio=0.16,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        accent_hex=primary_hex,
        trim_hex=accent_hex,
        add_bracers=True,
        add_greaves=True,
        bladed_fins=(cuirass_style == "dragon_warlord"),
    )

    return finalize_and_qa(arm, lm, out_glb_rel, prefix)


# =============================================================================
# 3 & 15: POKO — Celestial & Armored Primal Fenrir Behemoth (2 GLBs)
# =============================================================================

def build_poko_fenrir_behemoth(
    src_glb: str,
    out_glb_rel: str,
    prefix: str,
    is_outfit: bool,
    primary_hex: str,
    cuirass_hex: str,
    skirt_hex: str,
    accent_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
) -> tuple[str, str]:
    arm, lm = load_base_scene(src_glb, is_outfit=is_outfit)
    _set_slice_cfg(max_rx_ratio=0.26, max_ry_ratio=0.22, clearance_ratio=0.014)

    # 1. DO NOT put a human head on this giant beast!
    # Surgically strip ONLY Chopper's tiny top-hat, metal antler brace, reindeer ears & flat reindeer antlers
    # from `Object_9` (all vertices on `Object_9` weighted >= 0.45 to `Bip001 Head_016*`), keeping `Object_7` (roaring beast face) intact!
    body_obj = bpy.data.objects.get("Object_9")
    if body_obj is not None and body_obj.type == "MESH":
        head_gis = {
            i for i, g in enumerate(body_obj.vertex_groups)
            if "head" in g.name.lower() or "bone001" in g.name.lower()
        }
        if head_gis:
            bm = bmesh.new()
            bm.from_mesh(body_obj.data)
            bm.verts.ensure_lookup_table()
            dlay = bm.verts.layers.deform.active
            if dlay is not None:
                del_vs = [
                    v for v in bm.verts
                    if sum(w for gi, w in v[dlay].items() if gi in head_gis) >= 0.45
                ]
                if del_vs and len(del_vs) < len(bm.verts):
                    bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
                    loose = [v for v in bm.verts if not v.link_faces]
                    if loose and len(loose) < len(bm.verts):
                        bmesh.ops.delete(bm, geom=loose, context="VERTS")
                    bm.to_mesh(body_obj.data)
                    body_obj.data.update()
            bm.free()

    # Save original beast face image before `wipe_canon_body_patterns` so we can preserve crisp fangs/mouth & paint glowing cyan Fenrir eyes!
    face_obj = bpy.data.objects.get("Object_7")
    face_orig_tmp = None
    face_mat_ref = None
    if face_obj is not None and face_obj.data.materials:
        face_mat_ref = face_obj.data.materials[0]
        if face_mat_ref and face_mat_ref.use_nodes:
            tex_nd = next((n for n in face_mat_ref.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
            if tex_nd is not None:
                face_orig_tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
                tex_nd.image.filepath_raw = face_orig_tmp
                tex_nd.image.file_format = "PNG"
                try:
                    tex_nd.image.save()
                except Exception:
                    face_orig_tmp = None

    # 2. Wipe brown reindeer fur & backpack 'X' into majestic white-silver Fenrir fur (`#f1f5f9`)!
    v6.wipe_canon_body_patterns(primary_hex, "#f1f5f9", accent_hex, preserve_skin=False)

    # Restore fierce roaring Fenrir fangs, dark mouth interior & glowing cyan eyes on `Object_7` while keeping fur 100% white-silver!
    if face_orig_tmp and os.path.exists(face_orig_tmp) and face_mat_ref is not None:
        face_dst = os.path.join(WORK_DIR, f"{prefix}_fenrir_face.png")
        v6.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({face_orig_tmp!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
ao = np.clip(np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0, 0.28, 1.0)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
cmax = rgb.max(axis=-1)
sat = np.where(cmax > 1e-4, (cmax - rgb.min(axis=-1)) / np.maximum(cmax, 1e-4), 0.0)

# Base majestic white-silver Fenrir fur
fur = np.array([0.93, 0.96, 0.99], dtype=np.float32)[None, None, :] * (0.70 + 0.42 * ao)[..., None]
out = np.clip(fur, 0.0, 1.0)

# Preserve crisp dark mouth/nose/ink lines and pure white fangs
is_dark = lum < 0.18
is_fang = (lum > 0.80) & (sat < 0.14)
# Cool/blue eye iris pixels -> glowing sky-cyan Fenrir eyes!
is_eye = (rgb[..., 2] > rgb[..., 0] * 1.08) & (lum > 0.15) & (lum < 0.85)
out[is_dark] = np.array([0.07, 0.09, 0.15], dtype=np.float32)
out[is_fang] = np.array([0.98, 0.99, 1.00], dtype=np.float32)
out[is_eye]  = np.array([0.22, 0.74, 0.98], dtype=np.float32)

res = np.concatenate([out, arr[..., 3:4]], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({face_dst!r})
""")
        f_img = v6.load_packed_image(face_dst, f"orig_{prefix}_fenrir_face")
        for nd in face_mat_ref.node_tree.nodes:
            if nd.type == "TEX_IMAGE":
                nd.image = f_img
        os.remove(face_orig_tmp)

    # Restyle Wano outfit procedural mane/cloud materials if present
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "wanomanea" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.65, metallic=0.10)
        elif "wanomaneb" in ml:
            set_mat_bsdf(mat, primary_hex, roughness=0.55, metallic=0.25)
        elif "awakenedclouda" in ml:
            set_mat_bsdf(mat, glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.5)
        elif "awakenedcloudb" in ml:
            set_mat_bsdf(mat, accent_hex, roughness=0.26, emission_hex=accent_hex, emission_strength=1.2)

    # 3. Attach giant glowing cyan crystal antlers + golden-obsidian dragon horns + Fenrir wolf ears onto `head_bone`!
    lm_beast_head = dict(lm)
    if face_obj is not None:
        fmn, fmx = mesh_world_bbox(face_obj)
        lm_beast_head["head_min"] = fmn
        lm_beast_head["head_max"] = fmx
    attach_behemoth_crystal_antlers_and_wolf_ears(
        arm,
        lm_beast_head,
        prefix,
        fur_hex="#f1f5f9",
        gold_hex=accent_hex,
        glow_hex=glow_hex,
        dark_hex="#0f172a",
    )

    # 4. Heavy Runic Chest Cuirass, Horned Pauldrons, Battle Skirt & Limb Armor!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=False,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=skirt_hex,
        belt_hex="#0f172a",
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        skirt_len_ratio=0.23,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        accent_hex=primary_hex,
        trim_hex=accent_hex,
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
    )

    return finalize_and_qa(arm, lm, out_glb_rel, prefix)


# =============================================================================
# 4, 5, 6: MAGNUS — Aether-Forge Brawler, Centurion Mecha & War-Mecha Shogun
# =============================================================================

def build_magnus_pre_ts() -> tuple[str, str]:
    prefix = "Magnus_AetherBrawler"
    out_rel = "public/models/heroes_orig/franky_pre_ts.glb"
    arm, lm = load_base_scene("franky_pre_ts.glb", is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.145, max_ry_ratio=0.125, clearance_ratio=0.018)

    # Exact heroic anime face bounds matching `Object_16` (un-skewed by wide pompadour `Object_15`)
    face_ref = bpy.data.objects.get("Object_16")
    lm_head = dict(lm)
    if face_ref is not None:
        fmn, fmx = mesh_world_bbox(face_ref)
        lm_head["head_min"] = Vector((fmn.x - 0.012, fmn.y - 0.005, fmn.z - 0.01))
        lm_head["head_max"] = Vector((fmx.x + 0.012, fmx.y + 0.075, fmx.z + 0.01))

    # 1. Strip blue pompadour, canon face, metal nose & sunglasses completely!
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=("Object_3", "Object_14", "Object_15", "Object_16", "Object_17"),
    )

    # 2. Taper wide boxy open Hawaiian shirt inward into heroic V-taper brawler silhouette so 3D Aether-Forge cuirass wraps 100% outside!
    v6.taper_bloated_torso_mesh(arm, lm, waist_taper=0.66, chest_taper=0.74)

    # 3. Wipe bare torso, speedo & forearm stars into dark obsidian-bronze exo-bodysuit!
    v6.wipe_canon_body_patterns("#b45309", "#1e293b", "#38bdf8", preserve_skin=False)
    for mat in bpy.data.materials:
        if "tanskin" in mat.name.lower():
            set_mat_bsdf(mat, "#1e293b", roughness=0.44, metallic=0.58)

    # 3. Graft heroic Aether-Forge Brawler `archetype="male"` head + swept silver-cyan hair + cyber visor!
    v6.graft_original_anime_head(
        arm,
        lm_head,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=1.12,
        eye_hex="#38bdf8",
        brow_hex="#334155",
        skin_mode="sun_bronze",
        skin_hex_fallback="#d89e78",
        expression="fierce_grin",
        mark_kind="lightning_cheek",
        mark_hex="#38bdf8",
        hair_style="marshal_swept_back",
        hair_root_hex="#cbd5e1",
        hair_tip_hex="#38bdf8",
        headgear="cyber_visor",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        dark_hex="#1e293b",
    )

    # 4. Full Bronze-Obsidian & Cyan Aether-Forge Cuirass, Pauldrons, 100% Pelvis Armor (NO speedo!), Skirt, Adaptive Bracers & Boots!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#92400e",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    attach_full_pelvis_armor_apron(
        arm,
        lm,
        prefix,
        main_hex="#b45309",
        dark_hex="#1e293b",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#b45309",
        belt_hex="#1e293b",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.26,
    )
    attach_adaptive_brawler_bracers(
        arm,
        lm,
        prefix,
        armor_hex="#1e293b",
        accent_hex="#b45309",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#1e293b",
        accent_hex="#b45309",
        trim_hex="#f59e0b",
        add_bracers=False,
        add_greaves=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_magnus_cyborg() -> tuple[str, str]:
    prefix = "Magnus_CenturionMecha"
    out_rel = "public/models/heroes_orig/franky_cyborg.glb"
    arm, lm = load_base_scene("franky_cyborg.glb", is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.148, max_ry_ratio=0.118, clearance_ratio=0.014)

    # 1. Surgically strip ONLY central head/pompadour (`|x - cx| <= 0.138 and z >= 1.48`) while reassigning
    # giant spherical shoulder domes (`|x - cx| > 0.138`) from `head` to `upper_arm.L/R` so shoulders stay 100% watertight!
    cx = lm["cx"]
    head_bn = lm["head_bone"]
    l_arm = lm["l_arm_bone"] or lm["chest_bone"]
    r_arm = lm["r_arm_bone"] or lm["chest_bone"]
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        mw = obj.matrix_world
        vgs = [g.name for g in obj.vertex_groups]
        if head_bn not in vgs:
            continue
        h_gi = vgs.index(head_bn)
        if l_arm not in vgs:
            obj.vertex_groups.new(name=l_arm)
        if r_arm not in vgs:
            obj.vertex_groups.new(name=r_arm)
        vgs = [g.name for g in obj.vertex_groups]
        l_gi = vgs.index(l_arm)
        r_gi = vgs.index(r_arm)

        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active
        del_vs = []
        for v in bm.verts:
            wp = mw @ v.co
            if abs(wp.x - cx) <= 0.138 and wp.z >= 1.475:
                del_vs.append(v)
            elif dlay is not None and abs(wp.x - cx) > 0.138:
                dv = v[dlay]
                if h_gi in dv and dv[h_gi] > 0.01:
                    w_move = dv[h_gi]
                    del dv[h_gi]
                    t_gi = l_gi if (wp.x >= cx) else r_gi
                    dv[t_gi] = dv.get(t_gi, 0.0) + w_move
        if del_vs and len(del_vs) < len(bm.verts):
            bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
            loose = [v for v in bm.verts if not v.link_faces]
            if loose and len(loose) < len(bm.verts):
                bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
        bm.free()

    # 2. Wipe red-star arms, BF-37 letters & speedo into sleek obsidian mecha chassis!
    v6.wipe_canon_body_patterns("#b91c1c", "#0f172a", "#f59e0b", preserve_skin=False)

    # Commanding Valkyrie-Centurion mecha-knight helm bounds centered between the giant shoulders
    lm_helm = dict(lm)
    lm_helm["head_min"] = Vector((cx - 0.132, -0.155, 1.47))
    lm_helm["head_max"] = Vector((cx + 0.132, 0.125, 1.78))

    # 3. Graft `archetype="cyber_knight"` Valkyrie-Centurion Mecha Helmet!
    v6.graft_original_anime_head(
        arm,
        lm_helm,
        WORK_DIR,
        prefix,
        archetype="cyber_knight",
        dark_hex="#1e293b",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        skin_hex_fallback="#1e293b",
    )

    # 4. Heavy Crimson-Obsidian-Gold Centurion Reactor Cuirass, Dragon-Mech Pauldrons, 100% Pelvis/Thigh Armor & Limb Gauntlets!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#b91c1c",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    attach_full_pelvis_armor_apron(
        arm,
        lm,
        prefix,
        main_hex="#b91c1c",
        dark_hex="#0f172a",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#991b1b",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.28,
    )
    attach_adaptive_brawler_bracers(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#b91c1c",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#b91c1c",
        trim_hex="#f59e0b",
        add_bracers=False,
        add_greaves=True,
        bladed_fins=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_magnus_general_shogun() -> tuple[str, str]:
    prefix = "Magnus_WarMechaShogun"
    out_rel = "public/models/heroes_orig/franky_general_shogun.glb"
    arm, lm = load_base_scene("franky_general_shogun.glb", is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.165, max_ry_ratio=0.135, clearance_ratio=0.012)

    # 1. Keep giant mecha body & greatsword! Strip ALL `Head`-weighted faces on `GeneralFranky_Mesh` (removes both
    # Franky Shogun's crescent horn AND toothed robot grin!) AND delete `GF_WhiteMark` shoulder mark faces!
    mecha_obj = bpy.data.objects.get("GeneralFranky_Mesh")
    head_bn = lm["head_bone"]
    if mecha_obj is not None:
        vgs = [g.name for g in mecha_obj.vertex_groups]
        h_gi = vgs.index(head_bn) if head_bn in vgs else -1
        mark_mat_idxs = {i for i, m in enumerate(mecha_obj.data.materials) if m and "whitemark" in m.name.lower()}

        bm = bmesh.new()
        bm.from_mesh(mecha_obj.data)
        bm.faces.ensure_lookup_table()
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active

        del_faces = []
        for f in bm.faces:
            if f.material_index in mark_mat_idxs:
                del_faces.append(f)
                continue
            if h_gi >= 0 and dlay is not None:
                hw_f = sum(v[dlay].get(h_gi, 0.0) for v in f.verts) / max(1, len(f.verts))
                if hw_f >= 0.45:
                    del_faces.append(f)
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")
            loose = [v for v in bm.verts if not v.link_faces]
            if loose:
                bmesh.ops.delete(bm, geom=loose, context="VERTS")
            bm.to_mesh(mecha_obj.data)
            mecha_obj.data.update()
        bm.free()

    # 2. Repaint mecha into Crimson-White-Gold Centurion War-Mecha!
    palette = {
        "GF_RoyalBlue":   ("#f8fafc", 0.34, 0.25, None, 0.0),         # Crisp Pearl-White Gundam Plates
        "GF_CobaltArmor": ("#b91c1c", 0.34, 0.55, None, 0.0),         # Regal Centurion Crimson Armor
        "GF_CrimsonRed":  ("#dc2626", 0.32, 0.50, None, 0.0),         # Sovereign Scarlet Plates
        "GF_GoldTrim":    ("#f59e0b", 0.26, 0.84, "#fbbf24", 0.20),   # Polished Imperial Gold
        "GF_DarkSteel":   ("#0f172a", 0.42, 0.78, None, 0.0),         # Deep Obsidian Gunmetal
        "GF_SilverSteel": ("#e2e8f0", 0.28, 0.85, None, 0.0),         # Brushed Platinum Greatsword Steel
        "GF_CockpitTeal": ("#0284c7", 0.20, 0.30, "#38bdf8", 1.90),   # Blazing Sky-Cyan Aether Core
        "GF_VisorGlow":   ("#38bdf8", 0.16, 0.10, "#67e8f9", 2.50),   # Blazing Sky-Cyan Mecha Visor
        "GF_WhiteMark":   ("#b91c1c", 0.34, 0.55, None, 0.0),         # Seamless Crimson
    }
    for mat in bpy.data.materials:
        spec = palette.get(mat.name)
        if spec is not None:
            set_mat_bsdf(mat, spec[0], roughness=spec[1], metallic=spec[2], emission_hex=spec[3], emission_strength=spec[4])

    # 3. Graft closed-faceplate Valkyrie-Gundam `cyber_knight` Mecha Helmet + Tall Winged Golden V-Crest onto `Head`!
    lm_shogun_helm = dict(lm)
    lm_shogun_helm["head_min"] = Vector((-0.165, -0.175, 1.79))
    lm_shogun_helm["head_max"] = Vector((0.165, 0.165, 2.09))
    v6.graft_original_anime_head(
        arm,
        lm_shogun_helm,
        WORK_DIR,
        prefix,
        archetype="cyber_knight",
        dark_hex="#b91c1c",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        skin_hex_fallback="#0f172a",
    )

    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_Gold", "#f59e0b", roughness=0.26, metallic=0.84)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_CyanGlow", "#38bdf8", roughness=0.18, emission_hex="#67e8f9", emission_strength=2.3)
    crim_mat = v6.make_solid_mat(f"Orig_{prefix}_CrimsonPlate", "#b91c1c", roughness=0.34, metallic=0.52)

    fwd_y = lm["fwd_y"]
    bm_crest = bmesh.new()
    for s in (-1, 1):
        v_ant = v6.catmull_rom([
            Vector((s * 0.03, fwd_y * 0.175, 2.00)),
            Vector((s * 0.26, fwd_y * 0.14, 2.16)),
            Vector((s * 0.46, fwd_y * 0.07, 2.32)),
        ], 4)
        v6.add_tube(bm_crest, v_ant, [0.032 * (1.0 - 0.84 * (i / (len(v_ant) - 1))) for i in range(len(v_ant))], n_sides=8, cap_ends=True, rx_scale=0.35, ry_scale=1.45)
    o_vc = v6.create_mesh_in_armature(f"Orig_{prefix}_VCrestGold", bm_crest, arm, gold_mat, smooth=True)
    v6.assign_single_bone_weight(o_vc, head_bn)

    # 4. Sculpted Centurion Chest Reactor Core on `Chest` + Back Aether Star-Crest Halo!
    bm_cg = bmesh.new()
    bm_cc = bmesh.new()
    core_p = Vector((0.0, fwd_y * 0.275, 1.50))
    v6.add_ellipsoid(bm_cg, core_p, Vector((0.115, 0.042, 0.115)), u_seg=18, v_seg=12)
    v6.add_ellipsoid(bm_cc, core_p + Vector((0.0, fwd_y * 0.018, 0.0)), Vector((0.078, 0.034, 0.078)), u_seg=16, v_seg=10)
    for s in (-1, 1):
        v6.add_tube(
            bm_cg,
            [Vector((s * 0.28, fwd_y * 0.18, 1.72)), core_p, Vector((s * 0.18, fwd_y * 0.22, 1.24))],
            [0.018, 0.022, 0.016],
            n_sides=8,
            cap_ends=True,
        )
    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_ReactorFrame", bm_cg, gold_mat),
        (f"Orig_{prefix}_ReactorCore", bm_cc, glow_mat),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
        v6.assign_single_bone_weight(o, lm["chest_bone"])

    v5.attach_sovereign_collar_and_halo(
        arm,
        lm,
        crim_mat,
        gold_mat,
        glow_mat,
        add_collar=False,
        halo_kind="star_crest",
        prefix=f"Orig_{prefix}",
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#b91c1c",
        belt_hex="#f8fafc",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.22,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 7 & 8: NOCTIS — Nocturne Phantom Duelist & Frost-Soul Death-Knight
# =============================================================================

def build_noctis_pre_ts() -> tuple[str, str]:
    prefix = "Noctis_PhantomDuelist"
    out_rel = "public/models/heroes_orig/brook_pre_ts.glb"
    arm, lm = load_base_scene("brook_pre_ts.glb", is_outfit=False)
    # Slender aristocratic vampire-knight torso/waist (prevents wide coattails/hands from inflating skirt!)
    _set_slice_cfg(max_rx_ratio=0.068, max_ry_ratio=0.058, clearance_ratio=0.008)

    # 1. Strip Brook's round afro, top-hat & comical skull face completely!
    v6.strip_canon_head_and_props(arm, lm)

    # 2. Wipe bone hands & body into dark-silver Gothic armored suit!
    v6.wipe_canon_body_patterns("#1e1b4b", "#0f172a", "#cbd5e1", preserve_skin=False)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "purple" in ml:
            set_mat_bsdf(mat, "#1e1b4b", roughness=0.38, metallic=0.55)
        elif "shikomizue_gold" in ml or ("gold" in ml and "brook" in ml):
            set_mat_bsdf(mat, "#cbd5e1", roughness=0.25, metallic=0.80, emission_hex="#38bdf8", emission_strength=0.65)

    # 3. Graft handsome human vampire-knight `archetype="male"` (`pale_moon`, `phantom_aristocrat_long`, `cyber_visor`)!
    v6.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="pale_moon",
        skin_hex_fallback="#e2e8f0",
        eye_hex="#38bdf8",
        brow_hex="#64748b",
        pupil_style="ringed",
        expression="smirk",
        mark_kind="eye_slash",
        mark_hex="#38bdf8",
        hair_style="phantom_aristocrat_long",
        hair_root_hex="#f1f5f9",
        hair_tip_hex="#94a3b8",
        headgear="cyber_visor",
        gold_hex="#cbd5e1",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Midnight-Silver Gothic Symphony Cuirass, Pauldrons, Split Tailcoat Skirt & Armored Boots!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#1e1b4b",
        trim_hex="#cbd5e1",
        glow_hex="#38bdf8",
        style="astral_plate",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e1b4b",
        belt_hex="#0f172a",
        trim_hex="#cbd5e1",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.28,
    )
    # Note: `Bip001 L/R Forearm` in `brook_pre_ts.glb` has collapsed FBX bone head at (0,0,0) floor origin!
    # Use `add_bracers=False, add_greaves=True` so no floor-to-hand bracer tubes appear, and add sleek wrist cuffs at `Hand`!
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#1e1b4b",
        trim_hex="#cbd5e1",
        add_bracers=False,
        add_greaves=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_noctis_soul() -> tuple[str, str]:
    prefix = "Noctis_FrostDeathKnight"
    out_rel = "public/models/heroes_orig/brook_soul.glb"
    arm, lm = load_base_scene("brook_soul.glb", is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.088, max_ry_ratio=0.075, clearance_ratio=0.012)

    # 1. Strip `Object_3` (skull face), `Object_4` (giant afro), `Object_5` (crown/glasses) & `Object_6` (11,808-vert feather boa)!
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=("Object_3", "Object_4", "Object_5", "Object_6"),
    )

    # 2. Wipe bone hands/ribcage & floral pants into dark-sapphire & ice-silver Death-Knight armor!
    v6.wipe_canon_body_patterns("#1e3a8a", "#0f172a", "#e2e8f0", preserve_skin=False)

    # 3. Graft pale moonlight `archetype="male"` (`phantom_aristocrat_long`, `star_diadem`)!
    v6.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="pale_moon",
        skin_hex_fallback="#e2e8f0",
        eye_hex="#38bdf8",
        brow_hex="#94a3b8",
        pupil_style="ringed",
        expression="stern",
        mark_kind="forehead_diamond",
        mark_hex="#38bdf8",
        hair_style="phantom_aristocrat_long",
        hair_root_hex="#f8fafc",
        hair_tip_hex="#38bdf8",
        headgear="star_diadem",
        gold_hex="#e2e8f0",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Dark-Sapphire & Ice-Silver Gothic Plate Cuirass, Pauldrons, Battle Skirt & Armored Boots!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#172554",
        trim_hex="#e2e8f0",
        glow_hex="#38bdf8",
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e3a8a",
        belt_hex="#0f172a",
        trim_hex="#e2e8f0",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.28,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#1e3a8a",
        trim_hex="#e2e8f0",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 9: TAIDON — Sea-Dragon Martial Grandmaster (`jinbe_tide.glb`)
# =============================================================================

def build_taidon_tide() -> tuple[str, str]:
    prefix = "Taidon_SeaDragonMaster"
    out_rel = "public/models/heroes_orig/jinbe_tide.glb"
    arm, lm = load_base_scene("jinbe_tide.glb", is_outfit=False)
    # Tightly bound torso/waist slices inside core martial body so outer tidal water-wave splash doesn't bloat cuirass!
    _set_slice_cfg(max_rx_ratio=0.165, max_ry_ratio=0.150, clearance_ratio=0.022)

    # 1. Surgically strip Jinbe's whale-shark head, tusks, side-curls & topknot inside the central cranium cylinder
    # (`|x - cx| <= 0.33 and |y - cy| <= 0.33 and z >= 1.43`) while reassigning outer tidal dragon-wave splash vertices
    # (`|x - cx| > 0.33 or |y - cy| > 0.33`) from `head` to `chest` so the tidal wave behind him stays 100% watertight!
    cx = lm["cx"]
    cy = lm["head_pos"].y
    head_bn = lm["head_bone"]
    chest_bn = lm["chest_bone"]
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        mw = obj.matrix_world
        vgs = [g.name for g in obj.vertex_groups]
        if head_bn not in vgs:
            continue
        h_gi = vgs.index(head_bn)
        if chest_bn not in vgs:
            obj.vertex_groups.new(name=chest_bn)
            vgs = [g.name for g in obj.vertex_groups]
        c_gi = vgs.index(chest_bn)

        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.verts.ensure_lookup_table()
        dlay = bm.verts.layers.deform.active
        del_vs = []
        for v in bm.verts:
            wp = mw @ v.co
            if abs(wp.x - cx) <= 0.33 and abs(wp.y - cy) <= 0.33 and wp.z >= 1.43:
                del_vs.append(v)
            elif dlay is not None:
                dv = v[dlay]
                if h_gi in dv and dv[h_gi] > 0.01:
                    w_move = dv[h_gi]
                    del dv[h_gi]
                    dv[c_gi] = dv.get(c_gi, 0.0) + w_move
        if del_vs and len(del_vs) < len(bm.verts):
            bmesh.ops.delete(bm, geom=del_vs, context="VERTS")
            loose = [v for v in bm.verts if not v.link_faces]
            if loose and len(loose) < len(bm.verts):
                bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
        bm.free()

    # 2. Taper Jinbe's front kimono, embossed floral folds & giant obi-knot (`|x|<=0.46, y<=cy+0.24`) cleanly inward
    # into an athletic V-taper Grandmaster torso while keeping the rear/side swirling ocean dragon-wave (`y>cy+0.26`) dramatic!
    body_in = bpy.data.objects.get("input")
    if body_in is not None and body_in.type == "MESH":
        mwi = body_in.matrix_world
        invi = mwi.inverted()
        vgs_i = [g.name.lower() for g in body_in.vertex_groups]
        arm_gis_i = {i for i, nm in enumerate(vgs_i) if any(k in nm for k in ("arm", "fore", "hand"))}
        for v in body_in.data.vertices:
            if sum(g.weight for g in v.groups if g.group in arm_gis_i) > 0.32:
                continue
            wp = mwi @ v.co
            if 0.36 <= wp.z <= 1.44 and abs(wp.x - cx) <= 0.46 and wp.y <= cy + 0.24:
                back_blend = v6.clamp01((wp.y - (cy + 0.08)) / 0.16)
                side_blend = v6.clamp01((abs(wp.x - cx) - 0.36) / 0.10)
                keep = max(back_blend, side_blend)
                mul_x = 0.56 + 0.44 * keep
                mul_y = 0.42 + 0.58 * keep
                wp.x = cx + (wp.x - cx) * mul_x
                wp.y = cy + (wp.y - cy) * mul_y
                v.co = invi @ wp
        body_in.data.update()

    # 3. Wipe floral kimono & red sun chest tattoo, and tint ONLY the rear/base swirling tidal dragon-wave splash!
    v6.wipe_canon_body_patterns("#0d9488", "#0f172a", "#f59e0b", preserve_skin=False)
    wave_mat = v6.make_solid_mat(
        f"Orig_{prefix}_TidalDragonWave",
        "#0369a1",
        roughness=0.28,
        metallic=0.15,
        emission_hex="#0d9488",
        emission_strength=0.38,
    )
    if body_in is not None and body_in.type == "MESH":
        body_in.data.materials.append(wave_mat)
        wave_mi = len(body_in.data.materials) - 1
        mwi = body_in.matrix_world
        for poly in body_in.data.polygons:
            pc = mwi @ poly.center
            if pc.y > cy + 0.25 or abs(pc.x - cx) > 0.48 or pc.z < 0.22:
                poly.material_index = wave_mi

    # Broad heroic Grandmaster cranium box bridged cleanly into his muscular chest/storm-collar
    lm_taidon = dict(lm)
    lm_taidon["neck_pos"] = Vector((cx, cy, 1.38))
    lm_taidon["head_min"] = Vector((cx - 0.118, cy - 0.128, 1.43))
    lm_taidon["head_max"] = Vector((cx + 0.118, cy + 0.128, 1.68))

    # 3. Graft broad-jawed draconic `archetype="male"` (`jaw_width=1.18`, `dragon_slit`, `dragon_scales`, `warlord_wild_mane`, `dragon_horns`)!
    v6.graft_original_anime_head(
        arm,
        lm_taidon,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=1.18,
        skin_mode="sun_bronze",
        skin_hex_fallback="#d69e78",
        eye_hex="#2dd4bf",
        brow_hex="#0f172a",
        pupil_style="dragon_slit",
        expression="stern",
        mark_kind="dragon_scales",
        mark_hex="#2dd4bf",
        hair_style="warlord_wild_mane",
        hair_root_hex="#f8fafc",
        hair_tip_hex="#2dd4bf",
        headgear="dragon_horns",
        gold_hex="#f59e0b",
        glow_hex="#2dd4bf",
        dark_hex="#0f172a",
    )

    # 4. Jade-Gold Dragon-Scale Martial Cuirass, Horned Pauldrons, Armored Battle Hakama Skirt & Boots!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm_taidon,
        prefix,
        armor_hex="#0d9488",
        trim_hex="#f59e0b",
        glow_hex="#2dd4bf",
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm_taidon,
        prefix,
        skirt_hex="#0f766e",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#2dd4bf",
        skirt_len_ratio=0.28,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm_taidon,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#0d9488",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 10, 11, 12: CAELUM — White-Aegis Assassin & Obsidian/Void-Flame Panther
# =============================================================================

def build_caelum_base() -> tuple[str, str]:
    prefix = "Caelum_WhiteAegis"
    out_rel = "public/models/heroes_orig/lucci_base.glb"
    arm, lm = load_base_scene("lucci_base.glb", is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.098, max_ry_ratio=0.082, clearance_ratio=0.012)

    # Exact sharp assassin skull bounds from `Lucci_HeadFace` (prevents `Lucci_WavyHair` from inflating head 1.6x!)
    lm_caelum = dict(lm)
    lm_caelum["head_min"] = Vector((-0.092, -0.110, 1.688))
    lm_caelum["head_max"] = Vector((0.092, 0.094, 1.912))

    # 1. Hattori pigeon already stripped by `remove_dummy_icospheres_and_old_outlines()`;
    # strip canon head, wavy hair, goatee, top-hat & CP0 lapel rose completely!
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=(
            "Lucci_TopHat",
            "Lucci_TopHatBand",
            "Lucci_ChinGoateeTip",
            "Lucci_HeadFace",
            "Lucci_InnerSkull",
            "Lucci_WavyHair",
            "Lucci_LapelRose",
            "Lucci_LapelRoseCore",
            "Lucci_LapelRoseLeaves",
        ),
    )

    # 2. Wipe suit & cape textures into pristine White-and-Gold Aegis Templar regalia!
    v6.wipe_canon_body_patterns("#f8fafc", "#f1f5f9", "#f59e0b", preserve_skin=False)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "gold" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.30, metallic=0.80)
        elif "capeinner" in ml or "shirtlilac" in ml or "handskin" in ml:
            set_mat_bsdf(mat, "#0f172a", roughness=0.52, metallic=0.22)
        elif "whitelapels" in ml or "hatwhite" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.55, metallic=0.08)
        elif "beltwhite" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.34, metallic=0.68)

    # 3. Graft sharp `archetype="male"` (`jaw_width=0.96`, `dragon_slit`, `high_samurai_ponytail`)!
    v6.graft_original_anime_head(
        arm,
        lm_caelum,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="ivory_gold",
        skin_hex_fallback="#f2cbb0",
        eye_hex="#f59e0b",
        brow_hex="#475569",
        pupil_style="dragon_slit",
        expression="stern",
        mark_kind="eye_slash",
        mark_hex="#f59e0b",
        hair_style="high_samurai_ponytail",
        hair_root_hex="#f1f5f9",
        hair_tip_hex="#94a3b8",
        headgear="star_diadem",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Pristine White-and-Gold Aegis Templar Cuirass, Pauldrons, White-Gold Split Trench Skirt & Armored Boots!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="astral_plate",
        add_pauldrons=True,
        add_storm_collar=True,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#f8fafc",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.27,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        accent_hex="#0f172a",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_caelum_panther(is_awakened: bool) -> tuple[str, str]:
    src_glb = "lucci_awakened.glb" if is_awakened else "lucci_hybrid.glb"
    out_rel = f"public/models/heroes_orig/{src_glb}"
    prefix = "Caelum_VoidFlamePanther" if is_awakened else "Caelum_ObsidianPanther"
    glow_hex = "#e879f9" if is_awakened else "#a855f7"
    flame_hex = "#f43f5e" if is_awakened else "#a855f7"

    arm, lm = load_base_scene(src_glb, is_outfit=False)
    _set_slice_cfg(max_rx_ratio=0.165, max_ry_ratio=0.135, clearance_ratio=0.014)

    # 1. DO NOT replace panther beast head with human face!
    # Strip Lucci's trademark CP0 beast chin goatee (`Lucci_BeastGoatee`) and One Piece curly awakening smoke cloud (`Lucci_HagoromoCloud`)!
    for o in list(bpy.data.objects):
        nl = o.name.lower()
        if "beastgoatee" in nl or "hagoromocloud" in nl:
            bpy.data.objects.remove(o, do_unlink=True)

    # 2. Wipe yellow leopard spots (`preserve_skin=False`) into sleek jet-black Obsidian / Void Shadow-Panther fur!
    v6.wipe_canon_body_patterns("#1e1b4b", "#090d16", "#a855f7", preserve_skin=False)

    # Paint blazing violet-crimson / indigo-amethyst astral flame texture for `HairMane` & `TailFlame`
    flame_png = v6.paint_hair_gradient_texture(
        os.path.join(WORK_DIR, f"{prefix}_astral_flame.png"),
        "#1e1b4b",
        flame_hex,
        glow_hex,
    )
    flame_img = v6.load_packed_image(flame_png, f"orig_{prefix}_flame_tex")

    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "eyeamber" in ml or "eyecrimson" in ml:
            set_mat_bsdf(mat, flame_hex, roughness=0.15, metallic=0.05, emission_hex=flame_hex, emission_strength=2.3, clear_textures=True)
        elif "eyegold" in ml:
            set_mat_bsdf(mat, "#fbbf24", roughness=0.15, metallic=0.10, emission_hex="#fbbf24", emission_strength=2.2, clear_textures=True)
        elif "hairflame" in ml or "hairmane" in ml or "hagoromo" in ml:
            if mat.use_nodes:
                has_tex = False
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE":
                        nd.image = flame_img
                        has_tex = True
                    elif nd.type == "BSDF_PRINCIPLED":
                        nd.inputs["Roughness"].default_value = 0.45
                        if "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = v6.hex_lin(glow_hex)
                            nd.inputs["Emission Strength"].default_value = 1.35 if is_awakened else 0.55
                if not has_tex:
                    set_mat_bsdf(mat, "#2e1065", roughness=0.45, emission_hex=glow_hex, emission_strength=1.2)
        elif "claws" in ml or "hakiobsidian" in ml:
            set_mat_bsdf(mat, "#3b0764", roughness=0.24, metallic=0.55, emission_hex=glow_hex, emission_strength=1.25)
        elif "earcream" in ml or "earinner" in ml:
            set_mat_bsdf(mat, "#1e1b4b", roughness=0.65, clear_textures=True)
        elif "sashwhite" in ml or "belt" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.45, metallic=0.15, clear_textures=True)
        elif "gold" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.28, metallic=0.82, clear_textures=True)
        elif "trousers" in ml:
            set_mat_bsdf(mat, "#0f172a", roughness=0.62, metallic=0.12, clear_textures=True)

    # 3. Attach Glowing Violet-Gold Panther Crown Horns & Diadem Crest onto `Head` bone!
    lm_panther_head = dict(lm)
    if is_awakened:
        lm_panther_head["head_min"] = Vector((-0.145, -0.28, 1.95))
        lm_panther_head["head_max"] = Vector((0.145, -0.02, 2.21))
    else:
        lm_panther_head["head_min"] = Vector((-0.145, -0.20, 2.00))
        lm_panther_head["head_max"] = Vector((0.145, 0.06, 2.27))

    gold_mat = v6.make_solid_mat(f"Orig_{prefix}_CrownGold", "#f59e0b", roughness=0.28, metallic=0.82)
    horn_glow_mat = v6.make_solid_mat(f"Orig_{prefix}_CrownGlow", glow_hex, roughness=0.18, emission_hex=glow_hex, emission_strength=2.0)
    horn_dark_mat = v6.make_solid_mat(f"Orig_{prefix}_CrownVoid", "#2e1065", roughness=0.36, metallic=0.52)
    white_mat = v6.make_solid_mat(f"Orig_{prefix}_AegisWhite", "#f8fafc", roughness=0.45, metallic=0.18)

    v5.attach_headgear_crest_or_visor(
        arm,
        lm_panther_head,
        gold_mat,
        horn_glow_mat,
        horn_dark_mat,
        kind="dragon_horns",
        prefix=f"Orig_{prefix}_Horns",
    )
    v5.attach_headgear_crest_or_visor(
        arm,
        lm_panther_head,
        gold_mat,
        horn_glow_mat,
        horn_dark_mat,
        kind="star_diadem",
        prefix=f"Orig_{prefix}_Crest",
    )

    # 4. White-and-Gold Armored Shoulder Pauldrons, Chest Harness, Runic Waist Belt, Split White-Gold Battle Tassets & Bracers!
    v6.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        trim_hex="#f59e0b",
        glow_hex=glow_hex,
        style="dragon_warlord",
        add_pauldrons=True,
        add_storm_collar=False,
    )
    v6.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#f8fafc",
        belt_hex="#1e1b4b",
        trim_hex="#f59e0b",
        glow_hex=glow_hex,
        skirt_len_ratio=0.25,
    )
    v6.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        accent_hex="#1e1b4b",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=False,  # Keep sleek clawed beast paws/shins visible!
        bladed_fins=True,
    )

    # 5. Awakened Void-Flame Panther-God: Floating Violet-Crimson Celestial Flame Ribbon Halo!
    if is_awakened:
        rib_glow = v6.make_solid_mat(
            f"Orig_{prefix}_CelestialFlameRibbon",
            "#f43f5e",
            roughness=0.18,
            emission_hex="#c084fc",
            emission_strength=2.1,
        )
        v5.attach_sovereign_collar_and_halo(
            arm,
            lm,
            white_mat,
            gold_mat,
            rib_glow,
            add_collar=False,
            halo_kind="solar_ribbon",
            prefix=f"Orig_{prefix}",
        )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# Main Batch C Runner (All 15 GLBs + 5x3 QA Sheet)
# =============================================================================

def main() -> None:
    only_set: set[str] | None = None
    if "--" in sys.argv:
        extra_args = sys.argv[sys.argv.index("--") + 1 :]
        for idx, tok in enumerate(extra_args):
            if tok == "--only" and idx + 1 < len(extra_args):
                only_set = {s.strip().lower() for s in extra_args[idx + 1].split(",") if s.strip()}

    jobs = [
        ("01_Poko_Alchemist", lambda: build_poko_kitsune(
            "chopper_pre_ts.glb",
            "public/models/heroes_orig/chopper_pre_ts.glb",
            "01_Poko_Alchemist",
            is_outfit=False,
            primary_hex="#0284c7",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            cuirass_hex="#0284c7",
            hair_tip_hex="#f59e0b",
            glow_hex="#38bdf8",
            headgear="star_diadem",
            cuirass_style="astral_plate",
        )),
        ("02_Poko_SpiritShifter", lambda: build_poko_kitsune(
            "chopper_base.glb",
            "public/models/heroes_orig/chopper_base.glb",
            "02_Poko_SpiritShifter",
            is_outfit=False,
            primary_hex="#0ea5e9",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            cuirass_hex="#0369a1",
            hair_tip_hex="#0ea5e9",
            glow_hex="#38bdf8",
            headgear="paladin_wings",
            cuirass_style="astral_plate",
        )),
        ("03_Poko_FenrirBehemoth", lambda: build_poko_fenrir_behemoth(
            "chopper_monster.glb",
            "public/models/heroes_orig/chopper_monster.glb",
            "03_Poko_FenrirBehemoth",
            is_outfit=False,
            primary_hex="#0284c7",
            cuirass_hex="#0f172a",
            skirt_hex="#0284c7",
            accent_hex="#f59e0b",
            glow_hex="#38bdf8",
        )),
        ("Magnus_AetherBrawler", build_magnus_pre_ts),
        ("Magnus_CenturionMecha", build_magnus_cyborg),
        ("Magnus_WarMechaShogun", build_magnus_general_shogun),
        ("Noctis_PhantomDuelist", build_noctis_pre_ts),
        ("Noctis_FrostDeathKnight", build_noctis_soul),
        ("Taidon_SeaDragonMaster", build_taidon_tide),
        ("Caelum_WhiteAegis", build_caelum_base),
        ("Caelum_ObsidianPanther", lambda: build_caelum_panther(is_awakened=False)),
        ("Caelum_VoidFlamePanther", lambda: build_caelum_panther(is_awakened=True)),
        ("13_Poko_SamuraiKitsune", lambda: build_poko_kitsune(
            "chopper_samurai_armor.glb",
            "public/models/outfits_orig/chopper_samurai_armor.glb",
            "13_Poko_SamuraiKitsune",
            is_outfit=True,
            primary_hex="#b91c1c",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            cuirass_hex="#991b1b",
            hair_tip_hex="#dc2626",
            glow_hex="#38bdf8",
            headgear="paladin_wings",
            cuirass_style="dragon_warlord",
            extra_remove=("Chopper_KabutoMaedateCrest",),
        )),
        ("14_Poko_AstroKitsune", lambda: build_poko_kitsune(
            "chopper_egghead_astro.glb",
            "public/models/outfits_orig/chopper_egghead_astro.glb",
            "14_Poko_AstroKitsune",
            is_outfit=True,
            primary_hex="#38bdf8",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            cuirass_hex="#0284c7",
            hair_tip_hex="#38bdf8",
            glow_hex="#38bdf8",
            headgear="cyber_visor",
            cuirass_style="sleek_vest",
            extra_remove=("Chopper_AstroEarPod", "Chopper_AstroHoloRing"),
        )),
        ("15_Poko_SamuraiFenrir", lambda: build_poko_fenrir_behemoth(
            "chopper_wano_monster.glb",
            "public/models/outfits_orig/chopper_wano_monster.glb",
            "15_Poko_SamuraiFenrir",
            is_outfit=True,
            primary_hex="#b91c1c",
            cuirass_hex="#991b1b",
            skirt_hex="#7f1d1d",
            accent_hex="#f59e0b",
            glow_hex="#38bdf8",
        )),
    ]

    previews: list[tuple[str, str]] = []
    for label, fn in jobs:
        cached_png = os.path.join(QA_DIR, f"qa_{label}.png")
        if only_set is not None and label.lower() not in only_set and os.path.exists(cached_png):
            previews.append((label, cached_png))
        else:
            previews.append(fn())

    v6.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
    print(f"[Studio v6 Batch C] Completed Batch C build & QA sheet -> {QA_GRID_PNG}")


if __name__ == "__main__":
    import traceback
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
