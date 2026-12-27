#!/usr/bin/env python3
"""Batch 2 Original-IP Cel-Shaded 3D Hero & Form Builder (18 GLBs + 18 512x640 Portraits).

Run with:
  /home/mhai/.local/bin/blender --background --python "/home/mhai/One piece game/scripts/build_orig_batch_2.py"
"""

from __future__ import annotations

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import orig_anime_kit as _kit  # noqa: E402
from orig_anime_kit import (  # noqa: E402
    HERO_ORIG_DIR,
    PORTRAIT_ORIG_DIR,
    OrigCharSpec,
    RigContext,
    build_original_character,
    catmull_rom,
    clamp,
    run_pil,
    slot_uv_center,
)

SCRATCH_DIR = "/home/mhai/.gemini/antigravity/brain/6754b99d-e4fa-493a-b252-1babc275d1d7/scratch"


# ---------------------------------------------------------------------------
# Runtime scale-invariance & Bip001 collapsed-origin bone wrappers
# (applied in-memory so `scripts/orig_anime_kit.py` stays 100% untouched on disk).
# ---------------------------------------------------------------------------

_orig_load_and_purge_donor = _kit.load_and_purge_donor


def _patched_load_and_purge_donor(donor_rel_path: str) -> RigContext:
    ctx = _orig_load_and_purge_donor(donor_rel_path)
    H = ctx.height
    z0 = ctx.mn.z
    anat = ctx.anat
    bwh = ctx.bone_world_head
    bwt = ctx.bone_world_tail
    repaired = False

    def is_collapsed(bname: str | None) -> bool:
        if not bname or bname not in bwh:
            return True
        p = bwh[bname]
        return abs(p.x - ctx.cx) < 0.02 * H and (p.z - z0) < 0.035 * H

    def find_non_collapsed(pats: list[str], exclude: list[str] = []) -> str | None:
        for pat in pats:
            pl = pat.lower()
            for bn in ctx.bones_by_name:
                low = bn.lower()
                if any(ex in low for ex in exclude):
                    continue
                if pl in low and not is_collapsed(bn):
                    return bn
        return None

    # Strip zero-length `_0` nub suffix when real parent bone exists
    for k in ("chest", "head"):
        bn = anat.get(k, "")
        if bn.endswith("_0") and bn[:-2] in ctx.bones_by_name:
            anat[k] = bn[:-2]
            repaired = True

    # Repair Bip001 Neck pivot collapsed to ground below chest (e.g., chopper_monster)
    if "neck" in anat and "chest" in anat:
        if bwh[anat["neck"]].z < bwh[anat["chest"]].z - 0.01 * H:
            anat["neck"] = anat["chest"]
            repaired = True

    # Repair Bip001 rigs whose main limb bones sit at (0,0,0) while Twist / BN_* deform bones hold true pose
    fallbacks: dict[str, tuple[list[str], list[str]]] = {
        "uarm_l": (["luparmtwist_", "luparmtwist", "bn_arm_l01"], ["twist1"]),
        "farm_l": (["l foretwist_", "l foretwist", "bn_arm_l04"], ["twist1"]),
        "hand_l": (["bn_arm_l07"], []),
        "uarm_r": (["ruparmtwist_", "ruparmtwist", "bn_arm_r01"], ["twist1"]),
        "farm_r": (["r foretwist_", "r foretwist", "bn_arm_r04"], ["twist1"]),
        "hand_r": (["bn_arm_r07"], []),
        "thigh_l": (["lthightwist_", "lthightwist", "bn_cal_l01"], ["twist1"]),
        "calf_l": (["lcalftwist_", "lcalftwist", "bn_cal_l04"], ["twist1"]),
        "foot_l": (["bn_cal_l07"], []),
        "toe_l": (["bn_toe_l1"], []),
        "thigh_r": (["rthightwist_", "rthightwist", "bn_cal_r01"], ["twist1"]),
        "calf_r": (["rcalftwist_", "rcalftwist", "bn_cal_r04"], ["twist1"]),
        "foot_r": (["bn_cal_r07"], []),
        "toe_r": (["bn_toe_r1"], []),
    }
    for key, (pats, ex) in fallbacks.items():
        if is_collapsed(anat.get(key)):
            fb = find_non_collapsed(pats, ex)
            if fb:
                anat[key] = fb
                repaired = True

    if repaired:
        if "toe_l" in anat and "foot_l" in anat:
            dy = bwh[anat["toe_l"]].y - bwh[anat["foot_l"]].y
            if abs(dy) > H * 0.015:
                ctx.fwd_y = -1.0 if dy < 0 else 1.0

        # Rebuild clean deform_segments using non-collapsed deform chains!
        segs: list[tuple[str, Vector, Vector, float]] = []
        used: set[str] = set()

        def add_seg(b0: str | None, p1_target: Vector | None, rad_m: float) -> None:
            if not b0 or b0 not in bwh or is_collapsed(b0):
                return
            p0 = bwh[b0]
            p1 = p1_target if (p1_target is not None and (p1_target - p0).length >= 1e-6) else bwt[b0]
            segs.append((b0, p0.copy(), p1.copy(), rad_m * H))
            used.add(b0)

        # Torso column
        torso_pairs = [
            ("pelvis", "spine", 0.14),
            ("spine", "chest", 0.14),
            ("chest", "head" if anat.get("neck") == anat.get("chest") else "neck", 0.13),
        ]
        for k0, k1, rm in torso_pairs:
            b0, b1 = anat.get(k0), anat.get(k1)
            add_seg(b0, bwh[b1] if (b1 and b1 in bwh and b1 != b0) else None, rm)

        for ck, uk in [("clav_l", "uarm_l"), ("clav_r", "uarm_r")]:
            bc, bu = anat.get(ck), anat.get(uk)
            if bc and not is_collapsed(bc):
                add_seg(bc, bwh[bu] if (bu and bu in bwh) else None, 0.07)

        # Check for BN_Arm / BN_Cal 7-bone chains (e.g., robin_pre_ts)
        bn_chains = [
            ("bn_arm_l0", 0.058),
            ("bn_arm_r0", 0.058),
            ("bn_cal_l0", 0.075),
            ("bn_cal_r0", 0.075),
        ]
        has_bn_chain = False
        for prefix, rm in bn_chains:
            chain = sorted(
                [bn for bn in ctx.bones_by_name if prefix in bn.lower() and not is_collapsed(bn)],
                key=lambda s: s.lower(),
            )
            if len(chain) >= 3:
                has_bn_chain = True
                for idx_c, bc in enumerate(chain):
                    nxt = bwh[chain[idx_c + 1]] if idx_c + 1 < len(chain) else None
                    add_seg(bc, nxt, rm)

        if not has_bn_chain:
            # Detect steep A-pose arms hanging close to waist/cape so arm capsules don't grab cape/vest vertices!
            ul_b, hl_b, pl_b = anat.get("uarm_l"), anat.get("hand_l"), anat.get("pelvis")
            steep_apose = (
                ul_b in bwh
                and hl_b in bwh
                and pl_b in bwh
                and (bwh[ul_b].z - bwh[hl_b].z) > 0.14 * H
            )
            arm_rm = 0.028 if steep_apose else 0.060
            hand_rm = 0.024 if steep_apose else 0.055

            # Include intermediate Spine1 if present (e.g., Bip001 Spine1 between Spine and Spine2)
            sp1 = find_non_collapsed(["bip001 spine1"])
            if sp1 and sp1 != anat.get("spine") and sp1 != anat.get("chest"):
                add_seg(sp1, bwh[anat["chest"]] if anat.get("chest") in bwh else None, 0.15)

            # Standard or Bip001 Twist + Twist1 deform chains
            limb_specs = [
                (["luparmtwist_", "luparmtwist"], "uarm_l", "farm_l", arm_rm),
                (["l foretwist_", "l foretwist"], "farm_l", "hand_l", hand_rm),
                (["ruparmtwist_", "ruparmtwist"], "uarm_r", "farm_r", arm_rm),
                (["r foretwist_", "r foretwist"], "farm_r", "hand_r", hand_rm),
                (["lthightwist_", "lthightwist"], "thigh_l", "calf_l", 0.075),
                (["lcalftwist_", "lcalftwist"], "calf_l", "foot_l", 0.065),
                (["rthightwist_", "rthightwist"], "thigh_r", "calf_r", 0.075),
                (["rcalftwist_", "rcalftwist"], "calf_r", "foot_r", 0.065),
            ]
            for tw_pats, k0, k1, rm in limb_specs:
                b0 = anat.get(k0)
                b1 = anat.get(k1)
                tw1 = find_non_collapsed([p.rstrip("_") + "1" for p in tw_pats])
                if b0 and tw1 and b0 != tw1:
                    add_seg(b0, bwh[tw1], rm)
                    add_seg(tw1, bwh[b1] if (b1 and b1 in bwh) else None, rm)
                elif b0:
                    add_seg(b0, bwh[b1] if (b1 and b1 in bwh) else None, rm)

        for fk, tk in [("foot_l", "toe_l"), ("foot_r", "toe_r")]:
            bf, bt = anat.get(fk), anat.get(tk)
            add_seg(bf, bwh[bt] if (bt and bt in bwh) else None, 0.060)

        ul_b2, hl_b2 = anat.get("uarm_l"), anat.get("hand_l")
        hand_leaf_rm = 0.024 if (ul_b2 in bwh and hl_b2 in bwh and (bwh[ul_b2].z - bwh[hl_b2].z) > 0.14 * H) else 0.055
        for leaf_k, rm in [("hand_l", hand_leaf_rm), ("hand_r", hand_leaf_rm), ("foot_l", 0.065), ("foot_r", 0.065), ("toe_l", 0.050), ("toe_r", 0.050)]:
            bl = anat.get(leaf_k)
            if bl and bl not in used and not is_collapsed(bl):
                add_seg(bl, None, rm)

        for b_list_key in ("tails", "wings_l", "wings_r"):
            for bn in ctx.extra_bones[b_list_key]:
                if bn not in used and not is_collapsed(bn):
                    add_seg(bn, None, 0.05)

        ctx.deform_segments = segs

    return ctx


def _scale_safe_map_bm_faces_to_slot(
    bm: bmesh.types.BMesh,
    faces: list,
    slot_name: str,
    z_min: float,
    z_max: float,
) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    u0, v0, u1, v1 = slot_uv_center(slot_name)
    dz = max(1e-7, z_max - z_min)
    for f in faces:
        for loop in f.loops:
            co = loop.vert.co
            tz = clamp((co.z - z_min) / dz, 0.0, 1.0)
            tx = 0.5 + 0.42 * math.sin(co.x * 7.0 + co.y * 5.0)
            loop[uv_layer].uv = (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * tz)


def _scale_safe_ortho_frame(
    tangent: Vector,
    fwd_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> tuple[Vector, Vector]:
    t = tangent.normalized() if tangent.length > 1e-9 else Vector((0.0, 0.0, 1.0))
    ref = fwd_hint if abs(t.dot(fwd_hint)) < 0.92 else Vector((1.0, 0.0, 0.0))
    side = t.cross(ref).normalized()
    front = side.cross(t).normalized()
    return side, front


def _scale_safe_add_segmented_limb_tube(
    bm: bmesh.types.BMesh,
    path_pts: list[Vector],
    radii_xy: list[tuple[float, float]],
    seg_slots: list[str],
    sides: int = 14,
    fwd_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> list:
    n = len(path_pts)
    if n < 2:
        return []
    rings: list[list] = []
    all_faces: list = []

    prev_side: Vector | None = None
    for i, pt in enumerate(path_pts):
        tan = (
            (path_pts[1] - path_pts[0])
            if i == 0
            else ((path_pts[-1] - path_pts[-2]) if i == n - 1 else (path_pts[i + 1] - path_pts[i - 1]))
        )
        side, front = _scale_safe_ortho_frame(tan, fwd_hint)
        if prev_side is not None and side.dot(prev_side) < 0:
            side = -side
            front = -front
        prev_side = side

        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        ring_verts = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            pos = pt + side * (math.cos(ang) * rx) + front * (math.sin(ang) * ry)
            ring_verts.append(bm.verts.new(pos))
        rings.append(ring_verts)

    raw_zmin = min(p.z for p in path_pts)
    raw_zmax = max(p.z for p in path_pts)
    z_pad = max(1e-6, (raw_zmax - raw_zmin) * 0.05)
    g_zmin = raw_zmin - z_pad
    g_zmax = raw_zmax + z_pad

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        slot = seg_slots[min(i, len(seg_slots) - 1)]
        seg_faces = []
        for s in range(sides):
            sn = (s + 1) % sides
            try:
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                seg_faces.append(f)
                all_faces.append(f)
            except ValueError:
                pass
        _scale_safe_map_bm_faces_to_slot(bm, seg_faces, slot, g_zmin, g_zmax)

    c0 = bm.verts.new(path_pts[0])
    cap0_faces = []
    for s in range(sides):
        sn = (s + 1) % sides
        try:
            f = bm.faces.new((c0, rings[0][sn], rings[0][s]))
            cap0_faces.append(f)
            all_faces.append(f)
        except ValueError:
            pass
    _scale_safe_map_bm_faces_to_slot(bm, cap0_faces, seg_slots[0], path_pts[0].z - z_pad, path_pts[0].z + z_pad)

    c1 = bm.verts.new(path_pts[-1])
    cap1_faces = []
    for s in range(sides):
        sn = (s + 1) % sides
        try:
            f = bm.faces.new((c1, rings[-1][s], rings[-1][sn]))
            cap1_faces.append(f)
            all_faces.append(f)
        except ValueError:
            pass
    _scale_safe_map_bm_faces_to_slot(bm, cap1_faces, seg_slots[-1], path_pts[-1].z - z_pad, path_pts[-1].z + z_pad)
    return all_faces


def _scale_safe_add_lofted_tube(
    bm: bmesh.types.BMesh,
    path_pts: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_name: str,
    sides: int = 14,
    fwd_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> list:
    return _scale_safe_add_segmented_limb_tube(
        bm,
        path_pts,
        radii_xy,
        [slot_name] * max(1, len(path_pts) - 1),
        sides=sides,
        fwd_hint=fwd_hint,
    )


def _scale_safe_add_open_garment_shell(
    bm: bmesh.types.BMesh,
    ring_centers: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_outer: str,
    slot_trim: str | None = None,
    arc_start: float = -0.34 * math.pi,
    arc_end: float = 1.34 * math.pi,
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
        ro_row, ri_row = [], []
        in_rx = max(rx * 0.25, rx - thickness)
        in_ry = max(ry * 0.25, ry - thickness)
        for s in range(segs + 1):
            t = s / float(segs)
            ang = arc_start + (arc_end - arc_start) * t
            dx = math.cos(ang)
            dy_back = math.sin(ang) * (-fwd_y)
            po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
            pi = Vector((c.x + dx * in_rx, c.y + dy_back * in_ry, c.z))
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
                    else bm.faces.new((inner_grid[i][segs], outer_grid[i][segs], outer_grid[i + 1][segs], inner_grid[i + 1][segs]))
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
    z_pad = max(1e-6, (max(zs) - min(zs)) * 0.08)
    z0, z1 = min(zs) - z_pad, max(zs) + z_pad
    _scale_safe_map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
    _scale_safe_map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
    return faces


def _scale_safe_add_hair_lock(
    bm: bmesh.types.BMesh,
    ctrl: list[Vector],
    w0: float,
    t0: float,
    slot: str = "hair",
) -> None:
    pts = catmull_rom(ctrl, 3)
    n = max(1, len(pts) - 1)
    rads = []
    for i in range(len(pts)):
        u = i / float(n)
        profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
        rads.append((max(w0 * 0.07, w0 * profile), max(t0 * 0.07, t0 * profile)))
    _scale_safe_add_lofted_tube(bm, pts, rads, slot, sides=6)


def _scale_safe_finalize_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    subsurf_levels: int = 1,
) -> bpy.types.Object:
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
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


_kit.load_and_purge_donor = _patched_load_and_purge_donor
_kit.map_bm_faces_to_slot = _scale_safe_map_bm_faces_to_slot
_kit._ortho_frame = _scale_safe_ortho_frame
_kit.add_segmented_limb_tube = _scale_safe_add_segmented_limb_tube
_kit.add_lofted_tube = _scale_safe_add_lofted_tube
_kit.add_open_garment_shell = _scale_safe_add_open_garment_shell
_kit._add_hair_lock = _scale_safe_add_hair_lock
_kit.finalize_mesh_obj = _scale_safe_finalize_mesh_obj


def get_batch_2_specs() -> list[OrigCharSpec]:
    return [
        # 1. nami_pre_ts — Lyra Sky-Current Navigator
        OrigCharSpec(
            slug="nami_pre_ts",
            donor_glb="models/heroes/nami_pre_ts.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "nami_pre_ts.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "nami_pre_ts.jpg"),
            archetype="female",
            gender="female",
            skin_hex="#fbd3bc",
            hair_hex="#ea580c",
            hair_tip_hex="#fbbf24",
            eye_hex="#38bdf8",
            primary_hex="#f8fafc",
            secondary_hex="#0284c7",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#1e3a8a",
            weapon_hex="#e2e8f0",
            glow_hex="#38bdf8",
            eye_style="heroine_jewel",
            mouth_style="serene_smile",
            hair_style="twin_waves",
            headgear="none",
            garment="valkyrie_corset_skirt",
            trouser_style="battle_skirt",
            weapon="weather_staff",
            bg_top_hex="#0c4a6e",
            bg_bot_hex="#0f172a",
        ),
        # 2. nami_storm — Lyra Tempest Valkyrie
        OrigCharSpec(
            slug="nami_storm",
            donor_glb="models/heroes/nami_storm.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "nami_storm.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "nami_storm.jpg"),
            archetype="female",
            gender="female",
            skin_hex="#fbd3bc",
            hair_hex="#f97316",
            hair_tip_hex="#fde047",
            eye_hex="#38bdf8",
            primary_hex="#06b6d4",
            secondary_hex="#1d4ed8",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#1e3a8a",
            weapon_hex="#e2e8f0",
            glow_hex="#38bdf8",
            eye_style="heroine_jewel",
            mouth_style="serene_smile",
            hair_style="long_wavy",
            headgear="valkyrie_circlet",
            garment="tropical_resort",
            trouser_style="battle_skirt",
            weapon="weather_staff",
            bg_top_hex="#083344",
            bg_bot_hex="#172554",
        ),
        # 3. usopp_sogeking — Zephyr Hawk-Star Marksman (ZERO sun spikes!)
        OrigCharSpec(
            slug="usopp_sogeking",
            donor_glb="models/heroes/usopp_sogeking.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "usopp_sogeking.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "usopp_sogeking.jpg"),
            archetype="humanoid",
            gender="male",
            skin_hex="#dfa682",
            hair_hex="#1e1b4b",
            eye_hex="#facc15",
            primary_hex="#1d4ed8",
            secondary_hex="#b91c1c",  # crimson marksman_scarf_cape + trousers
            accent_hex="#facc15",
            inner_hex="#e2e8f0",      # sleek silver visor plate on falcon_visor_mask
            boot_hex="#1e293b",
            weapon_hex="#cbd5e1",
            glow_hex="#38bdf8",
            eye_style="shonen_fierce",
            mouth_style="confident_grin",
            hair_style="wild_spiky",
            headgear="falcon_visor_mask",
            garment="open_vest_sash",
            cape_style="marksman_scarf_cape",
            trouser_style="tapered",
            weapon="star_crossbow",
            bg_top_hex="#172554",
            bg_bot_hex="#450a0a",
        ),
        # 4. usopp_fishman — Zephyr Sylvan Deadeye
        OrigCharSpec(
            slug="usopp_fishman",
            donor_glb="models/heroes/usopp_fishman.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "usopp_fishman.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "usopp_fishman.jpg"),
            archetype="humanoid",
            gender="male",
            skin_hex="#dfa682",
            hair_hex="#1e1b4b",
            eye_hex="#22c55e",
            primary_hex="#15803d",
            secondary_hex="#854d0e",
            accent_hex="#facc15",
            inner_hex="#fef3c7",
            boot_hex="#422006",
            weapon_hex="#cbd5e1",
            glow_hex="#22c55e",
            eye_style="shonen_fierce",
            mouth_style="confident_grin",
            hair_style="ronin_wolfcut",
            headgear="aviator_goggles",
            garment="open_vest_sash",
            trouser_style="cropped_cuffed",
            weapon="star_crossbow",
            bg_top_hex="#052e16",
            bg_bot_hex="#1c1917",
        ),
        # 5. chopper_pre_ts — Poko Spirit-Fawn Alchemist (ZERO pink X hat!)
        OrigCharSpec(
            slug="chopper_pre_ts",
            donor_glb="models/heroes/chopper_pre_ts.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "chopper_pre_ts.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "chopper_pre_ts.jpg"),
            archetype="chibi",
            gender="beast",
            skin_hex="#e6a972",
            hair_hex="#b45309",
            eye_hex="#38bdf8",
            primary_hex="#059669",
            secondary_hex="#1e3a8a",
            accent_hex="#facc15",
            inner_hex="#ecfdf5",
            boot_hex="#451a03",
            glow_hex="#38bdf8",
            eye_style="shonen_fierce",
            mouth_style="confident_grin",
            hair_style="wild_spiky",
            headgear="spirit_antler_hood",
            garment="open_vest_sash",
            trouser_style="shorts_greaves",
            bg_top_hex="#064e3b",
            bg_bot_hex="#0f172a",
        ),
        # 6. chopper_base — Poko Primal Spirit Shifter (Base) (ZERO pink X hat!)
        OrigCharSpec(
            slug="chopper_base",
            donor_glb="models/heroes/chopper_base.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "chopper_base.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "chopper_base.jpg"),
            archetype="chibi",
            gender="beast",
            skin_hex="#e6a972",
            hair_hex="#b45309",
            eye_hex="#38bdf8",
            primary_hex="#2563eb",
            secondary_hex="#1e293b",
            accent_hex="#facc15",
            inner_hex="#eff6ff",
            boot_hex="#451a03",
            glow_hex="#fde047",
            eye_style="shonen_fierce",
            mouth_style="confident_grin",
            hair_style="wild_spiky",
            headgear="spirit_antler_hood",
            garment="open_vest_sash",
            trouser_style="shorts_greaves",
            bg_top_hex="#1e3a8a",
            bg_bot_hex="#0f172a",
        ),
        # 7. chopper_monster — Poko Colossal Rune Behemoth
        OrigCharSpec(
            slug="chopper_monster",
            donor_glb="models/heroes/chopper_monster.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "chopper_monster.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "chopper_monster.jpg"),
            archetype="beast_hybrid",
            gender="beast",
            muscle_scale=1.35,
            skin_hex="#92400e",
            hair_hex="#451a03",
            eye_hex="#ef4444",
            primary_hex="#78350f",
            secondary_hex="#991b1b",
            accent_hex="#facc15",
            inner_hex="#fef08a",
            boot_hex="#292524",
            glow_hex="#ef4444",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            hair_style="wild_spiky",
            headgear="horned_helm",
            garment="titan_warlord_armor",
            trouser_style="war_kilt",
            bg_top_hex="#450a0a",
            bg_bot_hex="#1c1917",
        ),
        # 8. robin_pre_ts — Selene Astral Archivist
        OrigCharSpec(
            slug="robin_pre_ts",
            donor_glb="models/heroes/robin_pre_ts.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "robin_pre_ts.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "robin_pre_ts.jpg"),
            archetype="female",
            gender="female",
            skin_hex="#f8d4be",
            hair_hex="#1e1b4b",
            hair_tip_hex="#6d28d9",
            eye_hex="#38bdf8",
            primary_hex="#3b0764",
            secondary_hex="#18181b",
            accent_hex="#c084fc",
            inner_hex="#2e1065",
            boot_hex="#09090b",
            glow_hex="#c084fc",
            eye_style="heroine_jewel",
            mouth_style="serene_smile",
            hair_style="long_wavy",
            headgear="lotus_tiara",
            garment="long_battle_coat",
            trouser_style="tailored_slacks",
            bg_top_hex="#2e1065",
            bg_bot_hex="#09090b",
        ),
        # 9. robin_fishman — Selene Night-Lotus Sorceress
        OrigCharSpec(
            slug="robin_fishman",
            donor_glb="models/heroes/robin_fishman.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "robin_fishman.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "robin_fishman.jpg"),
            archetype="female",
            gender="female",
            skin_hex="#f8d4be",
            hair_hex="#17152b",
            hair_tip_hex="#a855f7",
            eye_hex="#38bdf8",
            primary_hex="#1e3a8a",
            secondary_hex="#be185d",
            accent_hex="#facc15",
            inner_hex="#fdf4ff",
            boot_hex="#1e1b4b",
            glow_hex="#a855f7",
            eye_style="heroine_jewel",
            mouth_style="serene_smile",
            hair_style="long_wavy",
            headgear="lotus_tiara",
            garment="imperial_gown",
            cape_style="abyssal_wings",
            trouser_style="battle_skirt",
            bg_top_hex="#1e1b4b",
            bg_bot_hex="#4a044e",
        ),
        # 10. franky_pre_ts — Magnus Aether-Forge Brawler
        OrigCharSpec(
            slug="franky_pre_ts",
            donor_glb="models/heroes/franky_pre_ts.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "franky_pre_ts.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "franky_pre_ts.jpg"),
            archetype="mecha",
            gender="mecha",
            muscle_scale=1.22,
            skin_hex="#f1c2a5",
            hair_hex="#06b6d4",
            hair_tip_hex="#e2e8f0",
            eye_hex="#22d3ee",
            primary_hex="#dc2626",
            secondary_hex="#1e293b",
            accent_hex="#38bdf8",
            inner_hex="#f8fafc",
            boot_hex="#0f172a",
            glow_hex="#22d3ee",
            eye_style="cyber_visor",
            mouth_style="confident_grin",
            face_mark="cyber_lines",
            hair_style="cyber_crest",
            garment="open_vest_sash",
            trouser_style="shorts_greaves",
            bg_top_hex="#083344",
            bg_bot_hex="#450a0a",
        ),
        # 11. franky_cyborg — Magnus Centurion Mecha
        OrigCharSpec(
            slug="franky_cyborg",
            donor_glb="models/heroes/franky_cyborg.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "franky_cyborg.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "franky_cyborg.jpg"),
            archetype="mecha",
            gender="mecha",
            muscle_scale=1.32,
            skin_hex="#f1c2a5",
            hair_hex="#0284c7",
            eye_hex="#38bdf8",
            primary_hex="#dc2626",
            secondary_hex="#0f172a",
            accent_hex="#facc15",
            inner_hex="#e2e8f0",
            boot_hex="#0f172a",
            glow_hex="#38bdf8",
            eye_style="cyber_visor",
            mouth_style="confident_grin",
            face_mark="cyber_lines",
            hair_style="cyber_crest",
            garment="titan_warlord_armor",
            trouser_style="shorts_greaves",
            bg_top_hex="#1e293b",
            bg_bot_hex="#7f1d1d",
        ),
        # 12. franky_general_shogun — Magnus Shogun Titan Mecha
        OrigCharSpec(
            slug="franky_general_shogun",
            donor_glb="models/heroes/franky_general_shogun.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "franky_general_shogun.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/franky_general_shogun.jpg"),
            archetype="mecha",
            gender="mecha",
            muscle_scale=1.40,
            skin_hex="#cbd5e1",
            hair_hex="#38bdf8",
            eye_hex="#38bdf8",
            primary_hex="#1d4ed8",
            secondary_hex="#b91c1c",
            accent_hex="#facc15",
            inner_hex="#e2e8f0",
            boot_hex="#0f172a",
            weapon_hex="#e2e8f0",
            glow_hex="#38bdf8",
            eye_style="cyber_visor",
            mouth_style="stern_line",
            face_mark="cyber_lines",
            hair_style="cyber_crest",
            headgear="horned_helm",
            garment="titan_warlord_armor",
            trouser_style="tapered",
            weapon="single_saber",
            bg_top_hex="#1e3a8a",
            bg_bot_hex="#450a0a",
        ),
        # 13. brook_pre_ts — Noctis Nocturne Duelist (ZERO afro!)
        OrigCharSpec(
            slug="brook_pre_ts",
            donor_glb="models/heroes/brook_pre_ts.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "brook_pre_ts.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "brook_pre_ts.jpg"),
            archetype="humanoid",
            gender="male",
            skin_hex="#e2e8f0",
            hair_hex="#f1f5f9",
            hair_tip_hex="#818cf8",
            eye_hex="#22d3ee",
            primary_hex="#1e1b4b",
            secondary_hex="#0f172a",
            accent_hex="#38bdf8",
            inner_hex="#f8fafc",
            boot_hex="#09090b",
            weapon_hex="#e2e8f0",
            glow_hex="#22d3ee",
            eye_style="phantom_glow",
            mouth_style="stoic_smirk",
            hair_style="symphony_mane",
            headgear="conductor_bicorne",
            garment="cavalier_suit",
            trouser_style="tailored_slacks",
            weapon="rapier_cane",
            bg_top_hex="#0f172a",
            bg_bot_hex="#1e1b4b",
        ),
        # 14. brook_soul — Noctis Frost-Soul Maestro (ZERO afro!)
        OrigCharSpec(
            slug="brook_soul",
            donor_glb="models/heroes/brook_soul.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "brook_soul.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "brook_soul.jpg"),
            archetype="humanoid",
            gender="male",
            skin_hex="#e0f2fe",
            hair_hex="#f1f5f9",
            hair_tip_hex="#a855f7",
            eye_hex="#67e8f9",
            primary_hex="#581c87",
            secondary_hex="#881337",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#18181b",
            weapon_hex="#e0f2fe",
            glow_hex="#67e8f9",
            eye_style="phantom_glow",
            mouth_style="stoic_smirk",
            hair_style="symphony_mane",
            headgear="astral_crown",
            garment="cavalier_suit",
            cape_style="feather_plume_cloak",
            trouser_style="tailored_slacks",
            weapon="rapier_cane",
            bg_top_hex="#3b0764",
            bg_bot_hex="#083344",
        ),
        # 15. boa_empress — Seraphina Serpent-Star Empress (+ QA sheet in scratch!)
        OrigCharSpec(
            slug="boa_empress",
            donor_glb="models/heroes/boa_empress.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "boa_empress.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "boa_empress.jpg"),
            qa_path=os.path.join(SCRATCH_DIR, "qa_boa_empress.jpg"),
            archetype="female",
            gender="female",
            skin_hex="#fce2d2",
            hair_hex="#0f172a",
            hair_tip_hex="#312e81",
            eye_hex="#38bdf8",
            primary_hex="#be123c",
            secondary_hex="#4c1d95",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#881337",
            glow_hex="#f43f5e",
            eye_style="heroine_jewel",
            mouth_style="serene_smile",
            hair_style="long_wavy",
            headgear="lotus_tiara",
            garment="imperial_gown",
            cape_style="admiral_coat",
            trouser_style="battle_skirt",
            bg_top_hex="#4c0519",
            bg_bot_hex="#1e1b4b",
        ),
        # 16. lucci_base — Caelum White-Aegis Phantom
        OrigCharSpec(
            slug="lucci_base",
            donor_glb="models/heroes/lucci_base.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "lucci_base.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "lucci_base.jpg"),
            archetype="humanoid",
            gender="male",
            skin_hex="#f5cba7",
            hair_hex="#111827",
            eye_hex="#dc2626",
            primary_hex="#f8fafc",
            secondary_hex="#e2e8f0",
            accent_hex="#eab308",
            inner_hex="#f8fafc",
            boot_hex="#0f172a",
            glow_hex="#eab308",
            eye_style="stoic_blade",
            mouth_style="stoic_smirk",
            face_mark="goatee_sharp",
            hair_style="long_wavy",
            headgear="assassin_crest_hat",
            garment="cavalier_suit",
            cape_style="admiral_coat",
            trouser_style="tailored_slacks",
            back_prop="shoulder_falcon",
            bg_top_hex="#1e293b",
            bg_bot_hex="#09090b",
        ),
        # 17. lucci_hybrid — Caelum Golden Shadow-Panther
        OrigCharSpec(
            slug="lucci_hybrid",
            donor_glb="models/heroes/lucci_hybrid.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "lucci_hybrid.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/lucci_hybrid.jpg"),
            archetype="beast_hybrid",
            gender="beast",
            muscle_scale=1.24,
            skin_hex="#f59e0b",
            hair_hex="#111827",
            eye_hex="#ef4444",
            primary_hex="#f59e0b",
            secondary_hex="#f8fafc",
            accent_hex="#eab308",
            inner_hex="#f8fafc",
            boot_hex="#0f172a",
            glow_hex="#ef4444",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            face_mark="goatee_sharp",
            hair_style="long_wavy",
            garment="shirtless_sash",
            trouser_style="tailored_slacks",
            bg_top_hex="#451a03",
            bg_bot_hex="#09090b",
        ),
        # 18. lucci_awakened — Caelum Void-Flame Panther
        OrigCharSpec(
            slug="lucci_awakened",
            donor_glb="models/heroes/lucci_awakened.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "lucci_awakened.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/lucci_awakened.jpg"),
            archetype="beast_hybrid",
            gender="beast",
            muscle_scale=1.18,
            skin_hex="#fbbf24",
            hair_hex="#1e1b4b",
            hair_tip_hex="#a855f7",
            eye_hex="#ef4444",
            primary_hex="#d97706",
            secondary_hex="#f8fafc",
            accent_hex="#a855f7",
            inner_hex="#f8fafc",
            boot_hex="#0f172a",
            glow_hex="#a855f7",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            face_mark="goatee_sharp",
            hair_style="solar_flames",
            garment="shirtless_sash",
            cape_style="flame_cloud_stole",
            trouser_style="tailored_slacks",
            bg_top_hex="#2e1065",
            bg_bot_hex="#1c1917",
        ),
    ]


def build_portraits_qa_grid(specs: list[OrigCharSpec], grid_out_path: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(grid_out_path)), exist_ok=True)
    items = [
        {"slug": s.slug, "path": s.portrait_path}
        for s in specs
        if s.portrait_path and os.path.isfile(s.portrait_path)
    ]
    run_pil(f"""
import json
from PIL import Image, ImageDraw

items = json.loads({json.dumps(items)!r})
cols, rows = 6, 3
tw, th = 256, 320
sheet = Image.new("RGB", (cols * tw, rows * th), (15, 23, 42))
dr = ImageDraw.Draw(sheet)
for idx, it in enumerate(items):
    c = idx % cols
    r = idx // cols
    im = Image.open(it["path"]).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    sheet.paste(im, (c * tw, r * th))
    dr.rectangle([(c * tw, r * th), (c * tw + tw - 1, r * th + 22)], fill=(10, 14, 26))
    dr.text((c * tw + 8, r * th + 5), f"{{idx + 1}}. {{it['slug']}}", fill=(250, 204, 21))
sheet.save({grid_out_path!r}, "JPEG", quality=90)
""")


def main() -> None:
    all_specs = get_batch_2_specs()
    only_filter: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        if "--only" in extra:
            oi = extra.index("--only")
            if oi + 1 < len(extra):
                only_filter = {s.strip() for s in extra[oi + 1].split(",") if s.strip()}

    specs = [s for s in all_specs if (only_filter is None or s.slug in only_filter)]
    print(f"[build_orig_batch_2] Building {len(specs)} Original-IP Batch 2 heroes & forms...")
    results = []
    for idx, spec in enumerate(specs, start=1):
        print(f"[{idx}/{len(specs)}] Sculpting {spec.slug} from donor {spec.donor_glb}...")
        res = build_original_character(spec)
        results.append(res)

    grid_qa = os.path.join(SCRATCH_DIR, "qa_batch_2_portraits_grid.jpg")
    build_portraits_qa_grid(all_specs, grid_qa)
    print(f"[build_orig_batch_2] Saved 18-portrait QA contact sheet -> {grid_qa}")
    print(f"[build_orig_batch_2] Completed {len(results)} characters successfully!")


if __name__ == "__main__":
    main()
