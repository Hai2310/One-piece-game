#!/usr/bin/env python3
"""Studio v7 — Batch C: Beasts, Alchemists, Phantoms, Martial Dragons & War-Mecha (15 GLBs).

Upgrades all 15 rigged 3D `.glb` models in Batch C to Studio v7 AAA Original-IP 3D anime quality
using `orig_studio_v7_kit as v7` (2K->1K painted cel-shaded garment/hair/eye atlases, 36-44 lock
360-degree sculpted hair, BVH-fitted class upper garments, limb-profiled bracers & Kaelen-v4 boots,
and dynamic `Idle`-pose + Face-Closeup 3D Cycles QA cards):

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
  - Never touches `orig_studio_v5_kit.py`, `orig_studio_v6_kit.py`, `orig_studio_v7_kit.py`,
    `dist/`, `public/models/heroes/`, `public/models/outfits/`, `public/assets/portraits/`,
    `public/assets/portraits_orig/`, or `luffy_post_ts.glb`.
  - Uses `/tmp/v8_qa_batch_c` as `WORK_DIR` and renders the 5x3 `Idle` + Face-Closeup QA sheet to
    `/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v8_3d_beasts_mecha.png`.
"""

from __future__ import annotations

import glob
import math
import os
import sys
import tempfile

import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v5_kit as v5  # noqa: E402
import orig_studio_v8_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v8_qa_batch_c"
QA_DIR = "/tmp/v8_qa_batch_c"
QA_GRID_PNG = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v8_3d_beasts_mecha.png"

ALLOWED_OUT_DIRS = (
    os.path.abspath(os.path.join(v7.ROOT_DIR, "public/models/heroes_orig")) + os.sep,
    os.path.abspath(os.path.join(v7.ROOT_DIR, "public/models/outfits_orig")) + os.sep,
)


def safe_batch_c_out(rel_path: str) -> str:
    ap = v7.assert_safe_out(os.path.join(v7.ROOT_DIR, rel_path))
    if not any(ap.startswith(d) for d in ALLOWED_OUT_DIRS) or not ap.endswith(".glb"):
        raise RuntimeError(f"SAFETY BLOCK: Output must be a .glb inside heroes_orig/ or outfits_orig/: {ap}")
    if os.path.basename(ap) == "luffy_post_ts.glb":
        raise RuntimeError("SAFETY BLOCK: Never touch luffy_post_ts.glb!")
    return ap


def clean_prefix_work_cache(prefix: str) -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    for fp in glob.glob(os.path.join(WORK_DIR, f"{prefix}_v7_*.png")):
        try:
            os.remove(fp)
        except OSError:
            pass


def load_base_scene(src_glb_name: str, prefix: str, is_outfit: bool = False) -> tuple[bpy.types.Object, dict]:
    clean_prefix_work_cache(prefix)
    src_path = v7.resolve_source_glb(src_glb_name, is_outfit=is_outfit)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    lm = v7.discover_v7_landmarks(arm)

    # Guard rigs whose Neck bone head sits at floor/root origin (`chopper_base`, `chopper_monster`, etc.)
    H = lm["height"]
    if lm["neck_pos"].z < lm["chest_pos"].z or lm["neck_pos"].z < lm["head_pos"].z - H * 0.24:
        lm["neck_pos"] = lm["chest_pos"].lerp(lm["head_pos"], 0.68)
        lm["neck_bone"] = lm["head_bone"]
    return arm, lm


def mesh_world_bbox(obj: bpy.types.Object) -> tuple[Vector, Vector]:
    mw = obj.matrix_world
    pts = [mw @ v.co for v in obj.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def finalize_and_qa(
    arm: bpy.types.Object,
    lm: dict,
    out_glb_rel: str,
    prefix: str,
    label: str | None = None,
    samples: int = 16,
) -> tuple[str, str]:
    out_glb = safe_batch_c_out(out_glb_rel)
    out_mat = v7.make_solid_mat(
        f"Orig_{prefix}_OutlineMat",
        "#141020",
        roughness=1.0,
        specular=0.0,
        backface_culling=True,
    )
    for mo in [o for o in list(bpy.data.objects) if o.type == "MESH" and "outline" not in o.name.lower()]:
        # Skip small emissive gems / 2K Kitsune jewel eyes so eyes stay bright and un-rimmed
        if any(k in mo.name.lower() for k in ("glow", "eye", "visor", "pupil", "catchlight")) and len(mo.data.polygons) < 460:
            continue
        v7.add_v7_outline(mo, out_mat, arm, lm["height"])

    sz = v7.export_rigged_glb(arm, out_glb)
    qa_tag = label or prefix
    qa_png = os.path.join(QA_DIR, f"qa_{qa_tag}.png")
    v7.render_3d_qa_preview(out_glb, qa_png, samples=samples, use_idle_pose=True)
    print(f"[Studio v7 Batch C] Exported {out_glb_rel} ({sz / 1024:.0f} KB) -> {qa_png}")
    return (qa_tag, qa_png)


def set_mat_bsdf(
    mat: bpy.types.Material,
    hex_col: str,
    roughness: float = 0.65,
    metallic: float = 0.15,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    clear_textures: bool = False,
) -> None:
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
    bsdf.inputs["Base Color"].default_value = v7.hex_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = min(0.18, bsdf.inputs["Specular IOR Level"].default_value)
    if "Emission Color" in bsdf.inputs:
        if emission_hex and emission_strength > 0.0:
            bsdf.inputs["Emission Color"].default_value = v7.hex_lin(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        else:
            bsdf.inputs["Emission Strength"].default_value = 0.0


# =============================================================================
# Shared Bespoke 3D Sculpted Helpers for Fenrir Behemoth & Magnus Pelvis Armor
# =============================================================================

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

    fur_mat = v7.make_solid_mat(f"Orig_{prefix}_FenrirEarFur", fur_hex, roughness=0.78)
    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_FenrirHornGold", gold_hex, roughness=0.40, metallic=0.42)
    crys_mat = v7.make_solid_mat(f"Orig_{prefix}_FenrirCrystal", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.85)
    dark_mat = v7.make_solid_mat(f"Orig_{prefix}_FenrirHornObsidian", dark_hex, roughness=0.52, metallic=0.28)

    bm_ear = bmesh.new()
    bm_gld = bmesh.new()
    bm_cry = bmesh.new()
    bm_drk = bmesh.new()

    circ = [
        Vector((hcx + hw * 1.06 * math.sin(a), hcy + fwd_y * hd * 0.96 * math.cos(a), crown_z))
        for a in (math.radians(d) for d in range(-95, 96, 12))
    ]
    v7.add_tube(bm_gld, circ, [hw * 0.07] * len(circ), n_sides=8, cap_ends=True)
    v7.add_ellipsoid(bm_cry, Vector((hcx, hcy + fwd_y * hd * 1.02, crown_z + hh * 0.05)), Vector((hw * 0.16, hd * 0.08, hh * 0.12)), u_seg=12, v_seg=8)

    for s in (-1, 1):
        # 1. Swept-back white-silver Fenrir Wolf Ears
        ear_pts = v7.catmull_rom([
            Vector((hcx + s * hw * 0.78, hcy - fwd_y * hd * 0.08, crown_z - hh * 0.04)),
            Vector((hcx + s * hw * 1.48, hcy - fwd_y * hd * 0.35, crown_z + hh * 0.52)),
            Vector((hcx + s * hw * 1.85, hcy - fwd_y * hd * 0.68, crown_z + hh * 0.96)),
        ], 4)
        v7.add_tube(bm_ear, ear_pts, [hw * 0.34, hw * 0.04], n_sides=10, cap_ends=True, rx_scale=0.60, ry_scale=1.25)

        # 2. Swept Golden-Obsidian Runic Dragon Horns
        dhorn = v7.catmull_rom([
            Vector((hcx + s * hw * 0.72, hcy + fwd_y * hd * 0.18, crown_z + hh * 0.04)),
            Vector((hcx + s * hw * 1.65, hcy - fwd_y * hd * 0.12, crown_z + hh * 0.65)),
            Vector((hcx + s * hw * 2.15, hcy - fwd_y * hd * 0.62, crown_z + hh * 1.45)),
        ], 4)
        nd = len(dhorn)
        v7.add_tube(bm_drk, dhorn, [hw * 0.24, hw * 0.025], n_sides=10, cap_ends=True)
        v7.add_tube(bm_gld, dhorn[: max(2, nd // 2)], [hw * 0.27, hw * 0.17], n_sides=10, cap_ends=True)

        # 3. Towering Branched Glowing Cyan Crystal Antlers
        cbeam = v7.catmull_rom([
            Vector((hcx + s * hw * 0.48, hcy + fwd_y * hd * 0.12, crown_z + hh * 0.10)),
            Vector((hcx + s * hw * 1.18, hcy + fwd_y * hd * 0.04, crown_z + hh * 0.95)),
            Vector((hcx + s * hw * 1.62, hcy - fwd_y * hd * 0.24, crown_z + hh * 2.05)),
        ], 4)
        nc = len(cbeam)
        v7.add_tube(bm_gld, cbeam[: max(2, nc // 4)], [hw * 0.24, hw * 0.18], n_sides=8, cap_ends=True)
        v7.add_tube(bm_cry, cbeam, [hw * 0.20, hw * 0.028], n_sides=6, cap_ends=True)

        tine1 = v7.catmull_rom([
            cbeam[nc // 3],
            cbeam[nc // 3] + Vector((s * hw * 0.35, fwd_y * hd * 0.42, hh * 0.48)),
            cbeam[nc // 3] + Vector((s * hw * 0.48, fwd_y * hd * 0.55, hh * 0.98)),
        ], 3)
        v7.add_tube(bm_cry, tine1, [hw * 0.13, hw * 0.02], n_sides=6, cap_ends=True)

        tine2 = v7.catmull_rom([
            cbeam[(2 * nc) // 3],
            cbeam[(2 * nc) // 3] + Vector((-s * hw * 0.12, fwd_y * hd * 0.12, hh * 0.55)),
            cbeam[(2 * nc) // 3] + Vector((-s * hw * 0.22, fwd_y * hd * 0.08, hh * 1.05)),
        ], 3)
        v7.add_tube(bm_cry, tine2, [hw * 0.11, hw * 0.016], n_sides=6, cap_ends=True)

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, sm in (
        (f"Orig_{prefix}_FenrirEars", bm_ear, fur_mat, True),
        (f"Orig_{prefix}_FenrirHornGold", bm_gld, gold_mat, True),
        (f"Orig_{prefix}_FenrirHornDark", bm_drk, dark_mat, True),
        (f"Orig_{prefix}_FenrirCrystalAntlers", bm_cry, crys_mat, False),
    ):
        if len(bm_s.faces) > 0:
            o = v7.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=sm)
            v7.assign_single_bone_weight(o, head_bn)
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_sleek_pelvis_armor_apron(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    main_hex: str = "#b91c1c",
    dark_hex: str = "#0f172a",
    gold_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
) -> list[bpy.types.Object]:
    """Attach a UV-textured cel-shaded 360-degree pelvis exo-girdle + front heraldic tabard apron (ZERO speedo, ZERO boxy thigh blocks!)."""
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    pelvis_z = lm["pelvis_pos"].z
    sl = v7._measure_anatomical_ribcage_slices(lm, pelvis_z - H * 0.04, pelvis_z + H * 0.04, 3)[1]
    wcx, wcy = sl[0], sl[1]
    rx = max(H * 0.090, sl[2] * 1.06)
    ry = max(H * 0.072, sl[3] * 1.08)

    z_top = pelvis_z + H * 0.028
    z_bot = pelvis_z - H * 0.105
    hz = z_top - z_bot

    atlas_png = v7.paint_v7_garment_atlas(
        os.path.join(WORK_DIR, f"{prefix}_v7_pelvis_atlas.png"),
        primary_hex=main_hex,
        secondary_hex=dark_hex,
        trim_hex=gold_hex,
        glow_hex=glow_hex,
        weave="cyber_hex",
    )
    atlas_mat = v7.make_tex_mat(f"Orig_{prefix}_PelvisAtlasMat", atlas_png, f"orig_{prefix}_v7_pelvis_tex", roughness=0.66, specular=0.14, double_sided=True)
    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_PelvisGold", gold_hex, roughness=0.40, metallic=0.40, specular=0.26)
    glow_mat = v7.make_solid_mat(f"Orig_{prefix}_PelvisGlow", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("pelvis", "hips", "thigh", "upleg", "upperleg", "spine"))
    } or None

    bm_girdle = bmesh.new()
    uv_g = bm_girdle.loops.layers.uv.new("UVMap")
    bm_tabard = bmesh.new()
    uv_t = bm_tabard.loops.layers.uv.new("UVMap")
    bm_gold = bmesh.new()
    bm_glow = bmesh.new()

    # 1. Contoured 360-degree armored exo-pelvis shorts/girdle shell mapped to Q2 dark armor
    n_seg = 24
    ring_specs = [
        (z_bot, 0.86, 0.86),
        (z_bot + hz * 0.42, 1.03, 1.02),
        (z_bot + hz * 0.80, 1.05, 1.04),
        (z_top, 1.01, 1.01),
    ]
    r_verts = []
    for rz, sx, sy in ring_specs:
        rv = [
            bm_girdle.verts.new(Vector((wcx + rx * sx * math.cos(2 * math.pi * k / n_seg), wcy + ry * sy * math.sin(2 * math.pi * k / n_seg), rz)))
            for k in range(n_seg)
        ]
        r_verts.append(rv)
    for ri in range(len(r_verts) - 1):
        r0, r1 = r_verts[ri], r_verts[ri + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm_girdle.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm_girdle.faces.new(list(reversed(r_verts[0])))
    bm_girdle.faces.new(r_verts[-1])
    bmesh.ops.recalc_face_normals(bm_girdle, faces=list(bm_girdle.faces))
    v7.apply_uv_box_project(bm_girdle, uv_g, 0.52, 0.52, 0.98, 0.98)

    # 2. Tapered Front Center Mecha-Heraldic Tabard Flap (mapped to Q1 with Golden Diamond Filigree Hem!)
    apron_h = H * 0.20
    n_rows = 6
    t_rows = []
    edge_l, edge_r = [], []
    for ir in range(n_rows):
        tv = ir / float(n_rows - 1)
        w_half = rx * (0.34 + 0.10 * tv) * (1.0 - 0.35 * max(0.0, (tv - 0.75) / 0.25))
        pz = z_top - H * 0.012 - apron_h * tv
        py = wcy + fwd_y * (ry * (1.06 + 0.06 * tv))
        row = [
            bm_tabard.verts.new(Vector((wcx - w_half, py - fwd_y * H * 0.006, pz))),
            bm_tabard.verts.new(Vector((wcx, py + fwd_y * H * 0.004, pz - (H * 0.016 if ir == n_rows - 1 else 0.0)))),
            bm_tabard.verts.new(Vector((wcx + w_half, py - fwd_y * H * 0.006, pz))),
        ]
        t_rows.append(row)
        edge_l.append(row[0].co.copy())
        edge_r.append(row[2].co.copy())
    for ir in range(n_rows - 1):
        v0_uv = 0.96 - 0.43 * (ir / float(n_rows - 1))
        v1_uv = 0.96 - 0.43 * ((ir + 1) / float(n_rows - 1))
        for ic in range(2):
            u0_uv = 0.06 + 0.19 * ic
            u1_uv = 0.06 + 0.19 * (ic + 1)
            f = bm_tabard.faces.new((t_rows[ir][ic], t_rows[ir][ic + 1], t_rows[ir + 1][ic + 1], t_rows[ir + 1][ic]))
            f.loops[0][uv_t].uv = (u0_uv, v0_uv)
            f.loops[1][uv_t].uv = (u1_uv, v0_uv)
            f.loops[2][uv_t].uv = (u1_uv, v1_uv)
            f.loops[3][uv_t].uv = (u0_uv, v1_uv)
    bmesh.ops.recalc_face_normals(bm_tabard, faces=list(bm_tabard.faces))
    v7.add_tube(bm_gold, edge_l, [H * 0.0036] * len(edge_l), n_sides=6, cap_ends=True)
    v7.add_tube(bm_gold, edge_r, [H * 0.0036] * len(edge_r), n_sides=6, cap_ends=True)
    v7.add_ellipsoid(
        bm_glow,
        Vector((wcx, wcy + fwd_y * (ry * 1.10), z_top - apron_h * 0.28)),
        Vector((H * 0.012, H * 0.006, H * 0.016)),
        u_seg=10,
        v_seg=8,
    )

    created: list[bpy.types.Object] = []
    for nm_s, bm_s, mat_s, w_mode in (
        (f"Orig_{prefix}_PelvisGirdle", bm_girdle, atlas_mat, "pelvis"),
        (f"Orig_{prefix}_PelvisGlow", bm_glow, glow_mat, "pelvis"),
        (f"Orig_{prefix}_PelvisTabard", bm_tabard, atlas_mat, "kdtree"),
        (f"Orig_{prefix}_PelvisGold", bm_gold, gold_mat, "kdtree"),
    ):
        if len(bm_s.faces) > 0:
            o = v7.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            if w_mode == "pelvis":
                v7.assign_single_bone_weight(o, lm["pelvis_bone"])
            else:
                v7.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
            created.append(o)
        else:
            bm_s.free()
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
    eye_hex: str,
    hair_tip_hex: str,
    glow_hex: str,
    headgear: str = "star_diadem",
    extra_remove: tuple[str, ...] = (),
) -> tuple[str, str]:
    arm, lm = load_base_scene(src_glb, prefix=prefix, is_outfit=is_outfit)
    H = lm["height"]

    # 1. Strip Chopper's hat, helmet, face & tanuki head completely
    v7.strip_canon_head_and_props(arm, lm, extra_remove_obj_names=extra_remove)

    # 2. Pure cel-shaded snow-white Kitsune fur body (`secondary_hex`) + dark slate hooves (`lum < 0.16`):
    #    Eliminates 100% of Chopper's post-TS vertical tank-top stripes, horizontal shirt bands & backpack 'X'!
    skip_imgs = v7.collect_protected_non_albedo_images()
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.name in skip_imgs or "orig_" in img.name.lower():
            continue
        tmp_src = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        tmp_dst = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name
        img.filepath_raw = tmp_src
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({tmp_src!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
ao = np.clip(np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(18)), dtype=np.float32) / 255.0, 0.42, 1.0)
cel = 0.65 * ao + 0.35 * (np.round(ao * 3.0) / 3.0)
sh = (0.78 + 0.30 * cel)[..., None]

arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]

def hv(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

s_c = hv({secondary_hex!r})
d_c = hv("#1e293b")

is_hoof = lum < 0.16
out = s_c[None, None, :] * sh
out[is_hoof] = d_c[None, :] * np.clip(sh[is_hoof], 0.55, 1.0)

res = np.concatenate([np.clip(out, 0.0, 1.0), arr[..., 3:4]], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({tmp_dst!r})
""")
        new_img = v7.load_packed_image(tmp_dst, f"orig_{prefix}_poko_fur_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = new_img
                    elif nd.type == "BSDF_PRINCIPLED" and "Orig_" not in mat.name:
                        nd.inputs["Roughness"].default_value = max(0.78, nd.inputs["Roughness"].default_value)
        for tp in (tmp_src, tmp_dst):
            if os.path.exists(tp):
                os.remove(tp)

    # Restyle any procedural outfit materials (Astro pods)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "crimsonsode" in ml:
            set_mat_bsdf(mat, primary_hex, roughness=0.58, metallic=0.22)
        elif "holocyan" in ml:
            set_mat_bsdf(mat, glow_hex, roughness=0.22, metallic=0.08, emission_hex=glow_hex, emission_strength=1.65)
        elif "headsetpod" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.55, metallic=0.20)

    # 3. Seat Poko's Kitsune head snugly above his shoulders (preventing tall giraffe-neck gap on post-TS rigs)
    # while preserving `head_max - head_min` so `v7` applies its 1:4 cute mascot scaling cleanly!
    lm_kitsune = dict(lm)
    h_span_z = lm["head_max"].z - lm["head_min"].z
    target_hmin_z = min(lm["head_min"].z, lm["neck_pos"].z + H * 0.012)
    dz = target_hmin_z - lm["head_min"].z
    if dz < 0.0:
        lm_kitsune["head_min"] = Vector((lm["head_min"].x, lm["head_min"].y, target_hmin_z))
        lm_kitsune["head_max"] = Vector((lm["head_max"].x, lm["head_max"].y, target_hmin_z + h_span_z))

    # 4. Graft `archetype="kitsune_spirit"` with 2K painted sparkling jewel eyes & crystal antlers!
    v7.graft_original_anime_head(
        arm,
        lm_kitsune,
        WORK_DIR,
        prefix,
        archetype="kitsune_spirit",
        eye_hex=eye_hex,
        hair_root_hex="#f8fafc",
        hair_tip_hex=hair_tip_hex,
        headgear=headgear,
        gold_hex=accent_hex,
        glow_hex=glow_hex,
        dark_hex="#0f172a",
        skin_hex_fallback="#f8fafc",
    )

    # Measure Poko's true chubby chibi shoulder & waist outer envelope so `kitsune_shawl_collar` and waist belt
    # drape cleanly OUTSIDE his round body (without monkey-patching `v7._measure_anatomical_ribcage_slices`!)
    body_pts: list[Vector] = []
    cx = lm["cx"]
    for bo in bpy.data.objects:
        if bo.type == "MESH" and not bo.name.startswith("Orig_") and "outline" not in bo.name.lower():
            bmw = bo.matrix_world
            vgs_b = [g.name.lower() for g in bo.vertex_groups]
            arm_gis_b = {i for i, nm in enumerate(vgs_b) if any(k in nm for k in ("arm", "fore", "hand", "finger"))}
            for bv in bo.data.vertices:
                if sum(g.weight for g in bv.groups if g.group in arm_gis_b) > 0.35:
                    continue
                wp = bmw @ bv.co
                if abs(wp.x - cx) <= H * 0.34:
                    body_pts.append(wp)

    # 5. Cute tailored `kitsune_shawl_collar` explorer capelet + waist belt clasp (NO tummy bucket, NO bracers/greaves!)
    shawl_objs = v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        style="kitsune_shawl_collar",
        add_pauldrons=False,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    belt_objs = v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=primary_hex,
        belt_hex="#0f172a",
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        skirt_len_ratio=0.0,
        work_dir=WORK_DIR,
    )

    def _conform_shawl_and_belt_outside_chibi_body(
        objs: list[bpy.types.Object],
        pad: float,
        drape_drop_scale: float = 1.0,
    ) -> None:
        if len(body_pts) < 12 or not objs:
            return
        cur_pts = [o.matrix_world @ v.co for o in objs if o.type == "MESH" for v in o.data.vertices]
        if not cur_pts:
            return
        z_top_c = max(p.z for p in cur_pts)
        for o in objs:
            if o.type != "MESH":
                continue
            omw = o.matrix_world
            oinv = omw.inverted()
            is_shawl = any(k in o.name for k in ("UpperGarment", "UpperTrim"))
            extra_pad = pad + (H * 0.007 if "Trim" in o.name or "Glow" in o.name else 0.0)
            for v in o.data.vertices:
                wp = omw @ v.co
                if drape_drop_scale > 1.0 and is_shawl and wp.z < z_top_c - H * 0.022:
                    wp.z = (z_top_c - H * 0.022) - ((z_top_c - H * 0.022) - wp.z) * drape_drop_scale
                # Measure Poko's actual spherical chibi body cross-section at THIS exact vertex height `wp.z`!
                z_band = [p for p in body_pts if abs(p.z - wp.z) <= H * 0.038]
                if len(z_band) >= 6:
                    cy_z = 0.5 * (min(p.y for p in z_band) + max(p.y for p in z_band))
                    bx = max(abs(p.x - cx) for p in z_band) + extra_pad
                    by = max(abs(p.y - cy_z) for p in z_band) + extra_pad
                    dx = wp.x - cx
                    dy = wp.y - cy_z
                    ang = math.atan2(dy, dx)
                    # Push vertex radially outside the body ellipse `(bx, by)` at angle `ang`
                    ell_r = 1.0 / max(1e-4, math.sqrt((math.cos(ang) / max(1e-4, bx)) ** 2 + (math.sin(ang) / max(1e-4, by)) ** 2))
                    cur_r = math.hypot(dx, dy)
                    if cur_r < ell_r:
                        wp.x = cx + ell_r * math.cos(ang)
                        wp.y = cy_z + ell_r * math.sin(ang)
                v.co = oinv @ wp
            o.data.update()

    _conform_shawl_and_belt_outside_chibi_body(shawl_objs, pad=H * 0.020, drape_drop_scale=1.60)
    _conform_shawl_and_belt_outside_chibi_body(belt_objs, pad=H * 0.016, drape_drop_scale=1.0)
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        accent_hex=primary_hex,
        trim_hex=accent_hex,
        add_bracers=False,
        add_greaves=False,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_glb_rel, prefix)


# =============================================================================
# 3 & 15: POKO — Celestial & Armored Primal Fenrir Behemoth (2 GLBs)
# =============================================================================

def build_poko_fenrir_behemoth(
    src_glb: str,
    out_glb_rel: str,
    prefix: str,
    label: str,
    is_outfit: bool,
    primary_hex: str,
    cuirass_hex: str,
    skirt_hex: str,
    accent_hex: str = "#f59e0b",
    glow_hex: str = "#38bdf8",
) -> tuple[str, str]:
    # IMPORTANT: `prefix` uses `"Fenrir_*"` (without `"poko"` / `"kitsune"`) so `v7` preserves titan proportions,
    # `dragon_warlord_plate` V-taper armor, battle-skirt, bracers, and knee-high battle boots!
    arm, lm = load_base_scene(src_glb, prefix=prefix, is_outfit=is_outfit)

    # 1. Surgically strip ONLY Chopper's tiny top-hat, metal antler brace, reindeer ears & flat reindeer antlers
    # from `Object_9` / `Body_11306*`, keeping `Object_7` / `0_Face_11306*` (roaring beast face) intact!
    body_obj = bpy.data.objects.get("Object_9") or next(
        (o for o in bpy.data.objects if o.type == "MESH" and "body_11306" in o.data.name.lower()),
        None,
    )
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

    # Taper bloated inner furry ribcage slightly so `dragon_warlord_plate` wraps cleanly with zero fur poke-through
    v7.taper_bloated_torso_mesh(arm, lm, waist_taper=0.78, chest_taper=0.84)

    # Save original beast face image before `wipe_canon_body_patterns` so we preserve crisp fangs/mouth & paint glowing cyan Fenrir eyes
    face_obj = bpy.data.objects.get("Object_7") or next(
        (o for o in bpy.data.objects if o.type == "MESH" and "face_11306" in o.data.name.lower()),
        None,
    )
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

    # 2. Wipe brown reindeer fur & backpack 'X' into majestic white-silver Fenrir fur (`#f1f5f9`)
    v7.wipe_canon_body_patterns(primary_hex, "#f1f5f9", accent_hex, preserve_skin=False)

    if face_orig_tmp and os.path.exists(face_orig_tmp) and face_mat_ref is not None:
        face_dst = os.path.join(WORK_DIR, f"{prefix}_fenrir_face.png")
        v7.run_pil(f"""
import numpy as np
from PIL import Image, ImageFilter

im = Image.open({face_orig_tmp!r}).convert("RGBA").resize((1024, 1024), Image.LANCZOS)
ao = np.clip(np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0, 0.28, 1.0)
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
lum = 0.299*rgb[...,0] + 0.587*rgb[...,1] + 0.114*rgb[...,2]
cmax = rgb.max(axis=-1)
sat = np.where(cmax > 1e-4, (cmax - rgb.min(axis=-1)) / np.maximum(cmax, 1e-4), 0.0)

fur = np.array([0.93, 0.96, 0.99], dtype=np.float32)[None, None, :] * (0.70 + 0.42 * ao)[..., None]
out = np.clip(fur, 0.0, 1.0)

is_dark = lum < 0.18
is_fang = (lum > 0.80) & (sat < 0.14)
is_eye = (rgb[..., 2] > rgb[..., 0] * 1.08) & (lum > 0.15) & (lum < 0.85)
out[is_dark] = np.array([0.07, 0.09, 0.15], dtype=np.float32)
out[is_fang] = np.array([0.98, 0.99, 1.00], dtype=np.float32)
out[is_eye]  = np.array([0.22, 0.74, 0.98], dtype=np.float32)

res = np.concatenate([out, arr[..., 3:4]], axis=-1)
Image.fromarray((res * 255.0).astype(np.uint8), "RGBA").save({face_dst!r})
""")
        f_img = v7.load_packed_image(face_dst, f"orig_{prefix}_fenrir_face")
        for nd in face_mat_ref.node_tree.nodes:
            if nd.type == "TEX_IMAGE":
                nd.image = f_img
        os.remove(face_orig_tmp)

    # Restyle Wano outfit procedural mane/cloud materials if present
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "wanomanea" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.72, metallic=0.08)
        elif "wanomaneb" in ml:
            set_mat_bsdf(mat, primary_hex, roughness=0.62, metallic=0.20)
        elif "awakenedclouda" in ml:
            set_mat_bsdf(mat, glow_hex, roughness=0.24, emission_hex=glow_hex, emission_strength=1.5)
        elif "awakenedcloudb" in ml:
            set_mat_bsdf(mat, accent_hex, roughness=0.28, emission_hex=accent_hex, emission_strength=1.2)

    # 3. Attach giant glowing cyan crystal antlers + golden-obsidian dragon horns + Fenrir wolf ears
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

    # 4. Studio v7 Chiseled Dragon-Warlord Multi-Plate Cuirass, Horned Pauldrons, Filigree Battle Skirt & Boots!
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        style="dragon_warlord_plate",
        add_pauldrons=True,
        add_storm_collar=False,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=skirt_hex,
        belt_hex="#0f172a",
        trim_hex=accent_hex,
        glow_hex=glow_hex,
        skirt_len_ratio=0.23,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cuirass_hex,
        accent_hex=primary_hex,
        trim_hex=accent_hex,
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_glb_rel, prefix, label=label)


# =============================================================================
# 4, 5, 6: MAGNUS — Aether-Forge Brawler, Centurion Mecha & War-Mecha Shogun
# =============================================================================

def build_magnus_pre_ts() -> tuple[str, str]:
    prefix = "Magnus_AetherBrawler"
    out_rel = "public/models/heroes_orig/franky_pre_ts.glb"
    arm, lm = load_base_scene("franky_pre_ts.glb", prefix=prefix, is_outfit=False)

    face_ref = bpy.data.objects.get("Object_16")
    lm_head = dict(lm)
    if face_ref is not None:
        fmn, fmx = mesh_world_bbox(face_ref)
        lm_head["head_min"] = Vector((fmn.x - 0.012, fmn.y - 0.005, fmn.z - 0.01))
        lm_head["head_max"] = Vector((fmx.x + 0.012, fmx.y + 0.075, fmx.z + 0.01))

    # 1. Strip blue pompadour, canon face, metal nose & sunglasses completely
    v7.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=("Object_3", "Object_14", "Object_15", "Object_16", "Object_17"),
    )

    # 2. Core-only torso taper (`|x - cx| <= 0.44` blending smoothly to 1.0 at `|x - cx| == 0.56`)
    #    Tucks bloated open Hawaiian shirt cleanly inside `cyber_exo_harness` while keeping shoulders & elbows 100% connected!
    cx_m = lm["cx"]
    cy_m = 0.5 * (lm["chest_pos"].y + lm["pelvis_pos"].y)
    pz_m = lm["pelvis_pos"].z - lm["height"] * 0.05
    nz_m = lm["neck_pos"].z + lm["height"] * 0.02
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or obj.name.startswith("Orig_"):
            continue
        omw = obj.matrix_world
        oinv = omw.inverted()
        for v in obj.data.vertices:
            wp = omw @ v.co
            ax = abs(wp.x - cx_m)
            if pz_m <= wp.z <= nz_m and ax < 0.56:
                edge_keep = v7.clamp01((ax - 0.36) / 0.20)
                mul_x = 0.56 + 0.44 * edge_keep
                mul_y = 0.54 + 0.46 * edge_keep
                wp.x = cx_m + (wp.x - cx_m) * mul_x
                wp.y = cy_m + (wp.y - cy_m) * mul_y
                v.co = oinv @ wp
        obj.data.update()

    # 3. Wipe bare torso, speedo & blue forearm star tattoos (`★`) 100% into uniform sleek obsidian exo-bodysuit!
    v7.wipe_canon_body_patterns("#0f172a", "#0f172a", "#0f172a", preserve_skin=False)
    for mat in bpy.data.materials:
        if "tanskin" in mat.name.lower():
            set_mat_bsdf(mat, "#0f172a", roughness=0.60, metallic=0.35)

    # 4. Graft heroic Aether-Forge Brawler `archetype="male"` + `shonen_wolf_spikes` cobalt-gold hair + `cyber_visor`!
    v7.graft_original_anime_head(
        arm,
        lm_head,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=1.10,
        eye_hex="#38bdf8",
        brow_hex="#1e3a8a",
        skin_mode="sun_bronze",
        skin_hex_fallback="#d89e78",
        expression="fierce_grin",
        mark_kind="lightning_cheek",
        mark_hex="#38bdf8",
        hair_style="shonen_wolf_spikes",
        hair_root_hex="#1d4ed8",
        hair_tip_hex="#fbbf24",
        headgear="cyber_visor",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 5. Segmented `cyber_exo_harness` + sleek pelvis armor + battle skirt + boots (`add_bracers=False`!)
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#1e3a8a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="cyber_exo_harness",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    attach_sleek_pelvis_armor_apron(
        arm,
        lm,
        prefix,
        main_hex="#1d4ed8",
        dark_hex="#0f172a",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e3a8a",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.25,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#1d4ed8",
        trim_hex="#f59e0b",
        add_bracers=False,
        add_greaves=True,
        work_dir=WORK_DIR,
    )

    # Bridge the source rip's open elbow-chain gap (`Object_10` -> `Object_8`) with sleek articulated cyber-elbow joints
    # (strictly elbow-joint sleeves, NOT forearm bracers!) so arms stay 100% connected in `Idle` & combat animations!
    amw_m = arm.matrix_world
    joint_mat = v7.make_solid_mat(f"Orig_{prefix}_ElbowJoint", "#0f172a", roughness=0.52, metallic=0.45)
    ring_mat = v7.make_solid_mat(f"Orig_{prefix}_ElbowGold", "#f59e0b", roughness=0.38, metallic=0.55)
    for side_s, abn, fbn, hbn in (
        ("L", lm["l_arm_bone"], lm["l_fore_bone"], lm.get("l_hand_bone")),
        ("R", lm["r_arm_bone"], lm["r_fore_bone"], lm.get("r_hand_bone")),
    ):
        if not abn or not fbn or abn not in arm.data.bones or fbn not in arm.data.bones:
            continue
        p_sh = amw_m @ arm.data.bones[abn].head_local
        p_el = amw_m @ arm.data.bones[fbn].head_local
        p_wr = (amw_m @ arm.data.bones[hbn].head_local) if (hbn and hbn in arm.data.bones) else (amw_m @ arm.data.bones[fbn].tail_local)
        p_a = p_sh.lerp(p_el, 0.28)
        p_b = p_el.lerp(p_wr, 0.56)
        bm_j = bmesh.new()
        bm_jr = bmesh.new()
        v7.add_tube(bm_j, [p_a, p_el, p_b], [0.115, 0.096, 0.135], n_sides=14, cap_ends=True)
        v7.add_ellipsoid(bm_jr, p_el, Vector((0.108, 0.108, 0.108)), u_seg=14, v_seg=10)
        for nm_j, bm_x, mat_x in (
            (f"Orig_{prefix}_ElbowSleeve_{side_s}", bm_j, joint_mat),
            (f"Orig_{prefix}_ElbowRing_{side_s}", bm_jr, ring_mat),
        ):
            oj = v7.create_mesh_in_armature(nm_j, bm_x, arm, mat_x, smooth=True)
            ax_v = p_b - p_a
            ax_l2 = max(1e-6, ax_v.length_squared)
            v7.assign_analytic_weights(
                oj,
                lambda wp, _i, pa=p_a, av=ax_v, l2=ax_l2, b0=abn, b1=fbn: {
                    b0: 1.0 - v7.clamp01((wp - pa).dot(av) / l2),
                    b1: v7.clamp01((wp - pa).dot(av) / l2),
                },
            )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_magnus_cyborg() -> tuple[str, str]:
    prefix = "Magnus_CenturionMecha"
    out_rel = "public/models/heroes_orig/franky_cyborg.glb"
    arm, lm = load_base_scene("franky_cyborg.glb", prefix=prefix, is_outfit=False)

    # 1. Surgically strip central head/pompadour while reassigning spherical shoulder domes to `upper_arm.L/R`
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

    # 2. Wipe red-star arms, yellow `BF-37 ★` shoulder letters & speedo 100% into dark gunmetal-obsidian mecha chassis!
    v7.wipe_canon_body_patterns("#1e293b", "#0f172a", "#1e293b", preserve_skin=False)

    # 3. Graft Studio v7 Gundam-style segmented `archetype="cyber_knight"` helmet + V-fin antennae!
    lm_helm = dict(lm)
    lm_helm["head_min"] = Vector((cx - 0.132, -0.155, 1.47))
    lm_helm["head_max"] = Vector((cx + 0.132, 0.125, 1.78))
    v7.graft_original_anime_head(
        arm,
        lm_helm,
        WORK_DIR,
        prefix,
        archetype="cyber_knight",
        hair_tip_hex="#b91c1c",
        dark_hex="#1e293b",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        skin_hex_fallback="#1e293b",
    )

    # 4. Crimson-Obsidian `cyber_exo_harness` + sleek pelvis armor + battle skirt + boots (`add_bracers=False`!)
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#b91c1c",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="cyber_exo_harness",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    attach_sleek_pelvis_armor_apron(
        arm,
        lm,
        prefix,
        main_hex="#b91c1c",
        dark_hex="#0f172a",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#991b1b",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.26,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#b91c1c",
        trim_hex="#f59e0b",
        add_bracers=False,
        add_greaves=True,
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_magnus_general_shogun() -> tuple[str, str]:
    prefix = "Magnus_WarMechaShogun"
    out_rel = "public/models/heroes_orig/franky_general_shogun.glb"
    arm, lm = load_base_scene("franky_general_shogun.glb", prefix=prefix, is_outfit=False)

    # 1. Strip ALL `Head`-weighted faces on `GeneralFranky_Mesh` (removes Franky Shogun crescent horn & robot grin!)
    # AND delete `GF_WhiteMark` shoulder mark faces while tucking central cockpit chest slightly inward for `cyber_exo_harness`!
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

    # Taper central boxy robot torso slightly so Studio v7 `cyber_exo_harness` sits cleanly over the cockpit!
    v7.taper_bloated_torso_mesh(arm, lm, waist_taper=0.72, chest_taper=0.76)

    # 2. Repaint mecha into Pearl-White, Centurion Crimson, Imperial Gold & Blazing Sky-Cyan War-Mecha!
    palette = {
        "GF_RoyalBlue":   ("#f8fafc", 0.46, 0.22, None, 0.0),
        "GF_CobaltArmor": ("#b91c1c", 0.44, 0.42, None, 0.0),
        "GF_CrimsonRed":  ("#dc2626", 0.42, 0.40, None, 0.0),
        "GF_GoldTrim":    ("#f59e0b", 0.34, 0.65, "#fbbf24", 0.18),
        "GF_DarkSteel":   ("#0f172a", 0.50, 0.58, None, 0.0),
        "GF_SilverSteel": ("#e2e8f0", 0.32, 0.78, None, 0.0),
        "GF_CockpitTeal": ("#0284c7", 0.22, 0.25, "#38bdf8", 1.75),
        "GF_VisorGlow":   ("#38bdf8", 0.18, 0.10, "#67e8f9", 2.30),
        "GF_WhiteMark":   ("#b91c1c", 0.44, 0.42, None, 0.0),
    }
    for mat in bpy.data.materials:
        spec = palette.get(mat.name)
        if spec is not None:
            set_mat_bsdf(mat, spec[0], roughness=spec[1], metallic=spec[2], emission_hex=spec[3], emission_strength=spec[4])

    # 3. Graft Studio v7 Gundam-style segmented `archetype="cyber_knight"` Mecha Helmet + V-fin antennae!
    lm_shogun_helm = dict(lm)
    lm_shogun_helm["head_min"] = Vector((-0.165, -0.175, 1.79))
    lm_shogun_helm["head_max"] = Vector((0.165, 0.165, 2.09))
    v7.graft_original_anime_head(
        arm,
        lm_shogun_helm,
        WORK_DIR,
        prefix,
        archetype="cyber_knight",
        hair_tip_hex="#dc2626",
        dark_hex="#b91c1c",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        skin_hex_fallback="#0f172a",
    )

    # 4. Studio v7 `cyber_exo_harness` Chest Armor + Back Aether Star-Crest Halo + Battle Skirt (`add_bracers=False`!)
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#b91c1c",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="cyber_exo_harness",
        add_pauldrons=False,  # Keep massive spiked Gundam mecha shoulder domes clean!
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )

    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_HaloGold", "#f59e0b", roughness=0.34, metallic=0.65)
    glow_mat = v7.make_solid_mat(f"Orig_{prefix}_HaloCyanGlow", "#38bdf8", roughness=0.20, emission_hex="#67e8f9", emission_strength=2.1)
    crim_mat = v7.make_solid_mat(f"Orig_{prefix}_HaloCrimson", "#b91c1c", roughness=0.44, metallic=0.40)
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
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#b91c1c",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.22,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#b91c1c",
        trim_hex="#f59e0b",
        add_bracers=False,
        add_greaves=False,  # Keep giant Gundam mecha legs & feet intact!
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 7 & 8: NOCTIS — Nocturne Phantom Duelist & Frost-Soul Death-Knight
# =============================================================================

def build_noctis_pre_ts() -> tuple[str, str]:
    prefix = "Noctis_PhantomDuelist"
    out_rel = "public/models/heroes_orig/brook_pre_ts.glb"
    arm, lm = load_base_scene("brook_pre_ts.glb", prefix=prefix, is_outfit=False)

    # 1. Strip Brook's round afro, top-hat & comical skull face completely
    v7.strip_canon_head_and_props(arm, lm)

    # 2. Wipe bone hands & body into midnight-indigo & obsidian Gothic duelist regalia
    v7.wipe_canon_body_patterns("#1e1b4b", "#0f172a", "#cbd5e1", preserve_skin=False)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "purple" in ml:
            set_mat_bsdf(mat, "#1e1b4b", roughness=0.56, metallic=0.30)
        elif "shikomizue_gold" in ml or ("gold" in ml and "brook" in ml):
            set_mat_bsdf(mat, "#cbd5e1", roughness=0.32, metallic=0.72, emission_hex="#38bdf8", emission_strength=0.65)

    # 3. Graft aristocratic vampire-duelist `archetype="male"` (`phantom_aristocrat_long`, high-contrast dark brows!)
    v7.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="pale_moon",
        skin_hex_fallback="#e2e8f0",
        eye_hex="#38bdf8",
        brow_hex="#1e1b4b",
        pupil_style="ringed",
        expression="smirk",
        mark_kind="eye_slash",
        mark_hex="#38bdf8",
        hair_style="phantom_aristocrat_long",
        hair_root_hex="#1e1b4b",
        hair_tip_hex="#e2e8f0",
        headgear="cyber_visor",
        gold_hex="#cbd5e1",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Studio v7 `vanguard_open_coat` (BVH-fitted peaked lapels + storm collar + baldric) + Gothic coat-skirt + boots!
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#312e81",
        trim_hex="#cbd5e1",
        glow_hex="#38bdf8",
        style="vanguard_open_coat",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e1b4b",
        belt_hex="#0f172a",
        trim_hex="#cbd5e1",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.28,
        work_dir=WORK_DIR,
    )
    # `Bip001 L/R Forearm` in `brook_pre_ts.glb` has collapsed FBX bone head at origin -> `add_bracers=False`
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#312e81",
        trim_hex="#cbd5e1",
        add_bracers=False,
        add_greaves=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_noctis_soul() -> tuple[str, str]:
    prefix = "Noctis_FrostDeathKnight"
    out_rel = "public/models/heroes_orig/brook_soul.glb"
    arm, lm = load_base_scene("brook_soul.glb", prefix=prefix, is_outfit=False)

    # 1. Strip `Object_3` (skull face), `Object_4` (giant afro), `Object_5` (crown/glasses) & `Object_6` (feather boa)
    v7.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=("Object_3", "Object_4", "Object_5", "Object_6"),
    )

    # 2. Wipe bone hands/ribcage & floral pants into dark-sapphire & ice-silver Death-Knight attire
    v7.wipe_canon_body_patterns("#1d4ed8", "#0f172a", "#e2e8f0", preserve_skin=False)

    # 3. Graft pale moonlight `archetype="male"` (`phantom_aristocrat_long`, `star_diadem`, sharp dark brows!)
    v7.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="pale_moon",
        skin_hex_fallback="#e2e8f0",
        eye_hex="#38bdf8",
        brow_hex="#1e293b",
        pupil_style="ringed",
        expression="stern",
        mark_kind="forehead_diamond",
        mark_hex="#38bdf8",
        hair_style="phantom_aristocrat_long",
        hair_root_hex="#cbd5e1",
        hair_tip_hex="#38bdf8",
        headgear="star_diadem",
        gold_hex="#e2e8f0",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Studio v7 `vanguard_open_coat` + pleated Frost-Sapphire battle-skirt + glove-tight bracers & Kaelen-v4 boots!
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#1e3a8a",
        trim_hex="#e2e8f0",
        glow_hex="#38bdf8",
        style="vanguard_open_coat",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e3a8a",
        belt_hex="#0f172a",
        trim_hex="#e2e8f0",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.28,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#1d4ed8",
        trim_hex="#e2e8f0",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 9: TAIDON — Sea-Dragon Martial Grandmaster (`jinbe_tide.glb`)
# =============================================================================

def build_taidon_tide() -> tuple[str, str]:
    prefix = "Taidon_SeaDragonMaster"
    out_rel = "public/models/heroes_orig/jinbe_tide.glb"
    arm, lm = load_base_scene("jinbe_tide.glb", prefix=prefix, is_outfit=False)

    # 1. Surgically strip Jinbe's whale-shark head, tusks, side-curls & topknot inside central cranium cylinder
    # while reassigning outer swirling tidal dragon-wave splash vertices from `head` to `chest`!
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

    # 2. Taper Jinbe's bloated front belly & obi-knot cleanly into an athletic V-taper Grandmaster martial kimono
    # while preserving the dramatic swirling ocean dragon-wave splash behind and beside him (`y > cy + 0.25`)!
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
            if 0.36 <= wp.z <= 1.48 and abs(wp.x - cx) <= 0.46 and wp.y <= cy + 0.24:
                back_blend = v7.clamp01((wp.y - (cy + 0.08)) / 0.16)
                side_blend = v7.clamp01((abs(wp.x - cx) - 0.36) / 0.10)
                keep = max(back_blend, side_blend)
                mul_x = 0.60 + 0.40 * keep
                mul_y = 0.46 + 0.54 * keep
                wp.x = cx + (wp.x - cx) * mul_x
                wp.y = cy + (wp.y - cy) * mul_y
                v.co = invi @ wp
        body_in.data.update()

    # 3. Wipe floral kimono & red sun chest tattoo -> harmonious two-tone cel-shaded sea-jade kimono + azure ocean waves!
    v7.wipe_canon_body_patterns("#0d9488", "#115e59", "#0d9488", preserve_skin=False)
    wave_mat = v7.make_solid_mat(
        f"Orig_{prefix}_TidalDragonWave",
        "#0284c7",
        roughness=0.32,
        metallic=0.12,
        emission_hex="#38bdf8",
        emission_strength=0.42,
    )
    if body_in is not None and body_in.type == "MESH":
        body_in.data.materials.append(wave_mat)
        wave_mi = len(body_in.data.materials) - 1
        mwi = body_in.matrix_world
        for poly in body_in.data.polygons:
            pc = mwi @ poly.center
            if pc.y > cy + 0.25 or abs(pc.x - cx) > 0.48 or pc.z < 0.22:
                poly.material_index = wave_mi

    lm_taidon = dict(lm)
    lm_taidon["neck_pos"] = Vector((cx, cy, 1.38))
    lm_taidon["head_min"] = Vector((cx - 0.116, cy - 0.126, 1.43))
    lm_taidon["head_max"] = Vector((cx + 0.116, cy + 0.126, 1.68))

    # 4. Graft broad-jawed draconic `archetype="male"` (`warlord_wild_mane`, `dragon_horns`, `dragon_slit`)
    v7.graft_original_anime_head(
        arm,
        lm_taidon,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=1.16,
        skin_mode="sun_bronze",
        skin_hex_fallback="#d69e78",
        eye_hex="#2dd4bf",
        brow_hex="#0f172a",
        pupil_style="dragon_slit",
        expression="stern",
        mark_kind="dragon_scales",
        mark_hex="#2dd4bf",
        hair_style="warlord_wild_mane",
        hair_root_hex="#e2e8f0",
        hair_tip_hex="#2dd4bf",
        headgear="dragon_horns",
        gold_hex="#f59e0b",
        glow_hex="#2dd4bf",
        dark_hex="#0f172a",
    )

    # 5. Studio v7 `samurai_ronin_haramaki` (crisscrossed 3D kimono `eri` V-lapels + 3-tier samurai `sode`, ZERO barrel!)
    taidon_upper = v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm_taidon,
        prefix,
        armor_hex="#0f766e",
        trim_hex="#f59e0b",
        glow_hex="#2dd4bf",
        style="samurai_ronin_haramaki",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    # Nudge crisscrossed `eri` V-lapels slightly forward so gold-piped lapels sit 100% proud of the kimono folds!
    for uo in taidon_upper:
        if uo.type == "MESH" and ("UpperGarment" in uo.name or "UpperTrim" in uo.name):
            umw, uinv = uo.matrix_world, uo.matrix_world.inverted()
            for uv_v in uo.data.vertices:
                wp = umw @ uv_v.co
                if (wp.y - cy) * lm["fwd_y"] > 0.02:
                    wp.y += lm["fwd_y"] * 0.026
                    uv_v.co = uinv @ wp
            uo.data.update()
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm_taidon,
        prefix,
        skirt_hex="#0f766e",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#2dd4bf",
        skirt_len_ratio=0.26,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm_taidon,
        prefix,
        armor_hex="#0f172a",
        accent_hex="#0d9488",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


# =============================================================================
# 10, 11, 12: CAELUM — White-Aegis Assassin & Obsidian/Void-Flame Panther
# =============================================================================

def build_caelum_base() -> tuple[str, str]:
    prefix = "Caelum_WhiteAegis"
    out_rel = "public/models/heroes_orig/lucci_base.glb"
    arm, lm = load_base_scene("lucci_base.glb", prefix=prefix, is_outfit=False)

    lm_caelum = dict(lm)
    lm_caelum["head_min"] = Vector((-0.092, -0.110, 1.688))
    lm_caelum["head_max"] = Vector((0.092, 0.094, 1.912))

    # 1. Strip canon head, wavy hair, goatee, top-hat & CP0 lapel rose completely
    v7.strip_canon_head_and_props(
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

    # 2. Wipe suit & cape textures into pristine White-and-Gold Aegis Templar regalia
    v7.wipe_canon_body_patterns("#f8fafc", "#e2e8f0", "#f59e0b", preserve_skin=False)
    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "gold" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.38, metallic=0.65)
        elif "capeinner" in ml or "shirtlilac" in ml or "handskin" in ml:
            set_mat_bsdf(mat, "#0f172a", roughness=0.64, metallic=0.18)
        elif "whitelapels" in ml or "hatwhite" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.68, metallic=0.06)
        elif "beltwhite" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.40, metallic=0.55)

    # 3. Graft sharp `archetype="male"` (`high_samurai_ponytail`, golden dragon-slit eyes, sharp dark brows)
    v7.graft_original_anime_head(
        arm,
        lm_caelum,
        WORK_DIR,
        prefix,
        archetype="male",
        jaw_width=0.96,
        skin_mode="ivory_gold",
        skin_hex_fallback="#f2cbb0",
        eye_hex="#f59e0b",
        brow_hex="#1e293b",
        pupil_style="dragon_slit",
        expression="stern",
        mark_kind="eye_slash",
        mark_hex="#f59e0b",
        hair_style="high_samurai_ponytail",
        hair_root_hex="#e2e8f0",
        hair_tip_hex="#475569",
        headgear="star_diadem",
        gold_hex="#f59e0b",
        glow_hex="#38bdf8",
        dark_hex="#0f172a",
    )

    # 4. Studio v7 `vanguard_open_coat` (preserves open white suit & flowing cape, ZERO white barrel!) + filigree skirt & boots!
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        style="vanguard_open_coat",
        add_pauldrons=True,
        add_storm_collar=True,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#f8fafc",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex="#38bdf8",
        skirt_len_ratio=0.26,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#f8fafc",
        accent_hex="#0f172a",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=True,
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    return finalize_and_qa(arm, lm, out_rel, prefix)


def build_caelum_panther(is_awakened: bool) -> tuple[str, str]:
    src_glb = "lucci_awakened.glb" if is_awakened else "lucci_hybrid.glb"
    out_rel = f"public/models/heroes_orig/{src_glb}"
    prefix = "Caelum_VoidFlamePanther" if is_awakened else "Caelum_ObsidianPanther"
    glow_hex = "#e879f9" if is_awakened else "#a855f7"
    flame_hex = "#f43f5e" if is_awakened else "#a855f7"

    arm, lm = load_base_scene(src_glb, prefix=prefix, is_outfit=False)

    # 1. Keep fierce sculpted panther head & mane clean! Strip CP0 `BeastGoatee` & One Piece `HagoromoCloud`!
    for o in list(bpy.data.objects):
        nl = o.name.lower()
        if "beastgoatee" in nl or "hagoromocloud" in nl:
            bpy.data.objects.remove(o, do_unlink=True)

    # 2. Wipe yellow fur & black leopard spots 100% into uniform sleek jet-black Obsidian / Void Shadow-Panther fur!
    v7.wipe_canon_body_patterns("#141224", "#141224", "#141224", preserve_skin=False)

    flame_png = v7.paint_v7_hair_texture(
        os.path.join(WORK_DIR, f"{prefix}_v7_astral_flame.png"),
        "#1e1b4b",
        flame_hex,
        glow_hex,
    )
    flame_img = v7.load_packed_image(flame_png, f"orig_{prefix}_v7_flame_tex")

    for mat in bpy.data.materials:
        ml = mat.name.lower()
        if "eyeamber" in ml or "eyecrimson" in ml:
            set_mat_bsdf(mat, flame_hex, roughness=0.16, metallic=0.05, emission_hex=flame_hex, emission_strength=2.3, clear_textures=True)
        elif "eyegold" in ml:
            set_mat_bsdf(mat, "#fbbf24", roughness=0.16, metallic=0.10, emission_hex="#fbbf24", emission_strength=2.2, clear_textures=True)
        elif "hairflame" in ml or "hairmane" in ml or "hagoromo" in ml:
            if mat.use_nodes:
                has_tex = False
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE":
                        nd.image = flame_img
                        has_tex = True
                    elif nd.type == "BSDF_PRINCIPLED":
                        nd.inputs["Roughness"].default_value = 0.56
                        if "Emission Color" in nd.inputs:
                            nd.inputs["Emission Color"].default_value = v7.hex_lin(glow_hex)
                            nd.inputs["Emission Strength"].default_value = 1.25 if is_awakened else 0.50
                if not has_tex:
                    set_mat_bsdf(mat, "#2e1065", roughness=0.56, emission_hex=glow_hex, emission_strength=1.1)
        elif "claws" in ml or "hakiobsidian" in ml:
            set_mat_bsdf(mat, "#3b0764", roughness=0.28, metallic=0.45, emission_hex=glow_hex, emission_strength=1.20)
        elif "earcream" in ml or "earinner" in ml:
            set_mat_bsdf(mat, "#1e1b4b", roughness=0.72, clear_textures=True)
        elif "sashwhite" in ml or "belt" in ml:
            set_mat_bsdf(mat, "#f8fafc", roughness=0.62, metallic=0.10, clear_textures=True)
        elif "gold" in ml:
            set_mat_bsdf(mat, "#f59e0b", roughness=0.36, metallic=0.68, clear_textures=True)
        elif "trousers" in ml:
            set_mat_bsdf(mat, "#0f172a", roughness=0.70, metallic=0.08, clear_textures=True)

    # 3. Attach Glowing Violet-Gold Panther Crown Horns & Diadem Crest strictly above panther eyes!
    lm_panther_head = dict(lm)
    if is_awakened:
        lm_panther_head["head_min"] = Vector((-0.145, -0.27, 2.00))
        lm_panther_head["head_max"] = Vector((0.145, -0.01, 2.25))
    else:
        lm_panther_head["head_min"] = Vector((-0.145, -0.20, 2.01))
        lm_panther_head["head_max"] = Vector((0.145, 0.06, 2.27))

    eye_objs = [o for o in bpy.data.objects if o.type == "MESH" and "eye" in o.name.lower() and not o.name.startswith("Orig_")]
    if eye_objs:
        eye_top_z = max(mesh_world_bbox(eo)[1].z for eo in eye_objs)
        hh_p = lm_panther_head["head_max"].z - lm_panther_head["head_min"].z
        min_safe_hmin_z = (eye_top_z + 0.038) - 0.82 * hh_p
        if lm_panther_head["head_min"].z < min_safe_hmin_z:
            dz_p = min_safe_hmin_z - lm_panther_head["head_min"].z
            lm_panther_head["head_min"] = lm_panther_head["head_min"] + Vector((0, 0, dz_p))
            lm_panther_head["head_max"] = lm_panther_head["head_max"] + Vector((0, 0, dz_p))

    gold_mat = v7.make_solid_mat(f"Orig_{prefix}_CrownGold", "#f59e0b", roughness=0.36, metallic=0.68)
    horn_glow_mat = v7.make_solid_mat(f"Orig_{prefix}_CrownGlow", glow_hex, roughness=0.20, emission_hex=glow_hex, emission_strength=1.9)
    horn_dark_mat = v7.make_solid_mat(f"Orig_{prefix}_CrownVoid", "#2e1065", roughness=0.46, metallic=0.40)
    white_mat = v7.make_solid_mat(f"Orig_{prefix}_AegisWhite", "#f8fafc", roughness=0.58, metallic=0.12)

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

    # 4. Studio v7 Upper Garment:
    #    - `lucci_hybrid`: `vanguard_open_coat` showcasing his sculpted obsidian panther chest framed by gold-piped lapels & baldric!
    #    - `lucci_awakened`: `dragon_warlord_plate` in void-obsidian & gold with 3-tier horned dragon pauldrons!
    if is_awakened:
        v7.taper_bloated_torso_mesh(arm, lm, waist_taper=0.84, chest_taper=0.88)
    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex="#1e1b4b" if is_awakened else "#f8fafc",
        trim_hex="#f59e0b",
        glow_hex=glow_hex,
        style="dragon_warlord_plate" if is_awakened else "vanguard_open_coat",
        add_pauldrons=True,
        add_storm_collar=False,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex="#1e1b4b" if is_awakened else "#f8fafc",
        belt_hex="#0f172a",
        trim_hex="#f59e0b",
        glow_hex=glow_hex,
        skirt_len_ratio=0.25,
        work_dir=WORK_DIR,
    )
    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex="#1e1b4b" if is_awakened else "#f8fafc",
        accent_hex="#0f172a",
        trim_hex="#f59e0b",
        add_bracers=True,
        add_greaves=False,  # Keep sleek clawed beast paws/shins visible!
        bladed_fins=True,
        work_dir=WORK_DIR,
    )

    # 5. Awakened Void-Flame Panther-God: Floating Violet-Crimson Celestial Flame Ribbon Halo
    if is_awakened:
        rib_glow = v7.make_solid_mat(
            f"Orig_{prefix}_CelestialFlameRibbon",
            "#f43f5e",
            roughness=0.20,
            emission_hex="#c084fc",
            emission_strength=2.0,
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
# Main Batch C Runner (All 15 GLBs + 5x3 `Idle` + Face-Closeup QA Sheet)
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
            cuirass_hex="#1d4ed8",
            eye_hex="#0284c7",
            hair_tip_hex="#f59e0b",
            glow_hex="#38bdf8",
            headgear="star_diadem",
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
            eye_hex="#0ea5e9",
            hair_tip_hex="#38bdf8",
            glow_hex="#38bdf8",
            headgear="paladin_wings",
        )),
        ("03_Fenrir_Behemoth", lambda: build_poko_fenrir_behemoth(
            "chopper_monster.glb",
            "public/models/heroes_orig/chopper_monster.glb",
            "03_Fenrir_Behemoth",
            label="03_Fenrir_Behemoth",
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
            cuirass_hex="#7f1d1d",
            eye_hex="#e11d48",
            hair_tip_hex="#dc2626",
            glow_hex="#38bdf8",
            headgear="paladin_wings",
            extra_remove=("Chopper_KabutoMaedateCrest", "Chopper_SamuraiSode"),
        )),
        ("14_Poko_AstroKitsune", lambda: build_poko_kitsune(
            "chopper_egghead_astro.glb",
            "public/models/outfits_orig/chopper_egghead_astro.glb",
            "14_Poko_AstroKitsune",
            is_outfit=True,
            primary_hex="#0ea5e9",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            cuirass_hex="#0369a1",
            eye_hex="#0ea5e9",
            hair_tip_hex="#38bdf8",
            glow_hex="#38bdf8",
            headgear="cyber_visor",
            extra_remove=("Chopper_AstroEarPod", "Chopper_AstroHoloRing"),
        )),
        ("15_Fenrir_Samurai", lambda: build_poko_fenrir_behemoth(
            "chopper_wano_monster.glb",
            "public/models/outfits_orig/chopper_wano_monster.glb",
            "15_Fenrir_Samurai",
            label="15_Fenrir_Samurai",
            is_outfit=True,
            primary_hex="#e2e8f0",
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

    v7.compose_portrait_qa_grid(previews, QA_GRID_PNG, cols=5)
    print(f"[Studio v7 Batch C] Completed Batch C build & QA sheet -> {QA_GRID_PNG}")


if __name__ == "__main__":
    import traceback
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
