#!/usr/bin/env python3
"""Hero Batch 4 Sculptor: 17 Copyright-Free Original-IP Cel-Shaded 3D Hero/Form GLBs + 512x640 Portraits.

Covers Emperors, Dragons, Jotun & Sea Sovereigns:
  1. kaido_base         (Drakonis Azure-Dragon Overlord)
  2. kaido_hybrid       (Drakonis Azure Scale Hybrid)
  3. kaido_dragon       (Drakonis Sky-Serpent Dragon)
  4. kaido_flamedragon  (Drakonis Solar-Magma Dragon)
  5. bigmom_soul        (Astralia Soul-Eclipse Matriarch)
  6. bigmom_awakened    (Astralia Solar-Storm Matriarch)
  7. loki_base          (Valen Jotun Black-Thunder Prince)
  8. loki_ragnir        (Valen Unchained Black-Thunder Runelord)
  9. loki_hybrid        (Valen Abyssal Wyvern Hybrid)
 10. loki_dragon        (Valen Abyssal Wyvern Colossus)
 11. shanks_crimson     (Valerius Scarlet-Blade Sovereign — golden star mark, zero triple claw scar)
 12. garp_fist          (Titanus Galaxy-Fist Paragon)
 13. whitebeard_quake   (Atlas Sky-Quake Sovereign — vertical braided titan beard, zero boomerang crescent)
 14. blackbeard_yonko   (Malphas Void-Quake Tyrant — void tricorne with gold band, zero skull)
 15. rayleigh_dark      (Silvanus Silver-Eclipse Grandmaster)
 16. rayleigh_haki      (Silvanus Crimson Sovereign Eclipse)
 17. roger_king         (Aurelion Supreme Sea Sovereign — sovereign circlet + trimmed royal beard, zero curled mustache / skull hat)
"""

from __future__ import annotations

import json
import math
import os
import re
import sys
import time

import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_anime_kit as kit  # noqa: E402
from orig_anime_kit import (  # noqa: E402
    HERO_ORIG_DIR,
    PORTRAIT_ORIG_DIR,
    OrigCharSpec,
    RigContext,
    add_lofted_tube,
    add_segmented_limb_tube,
    build_anime_head_object,
    catmull_rom,
    finalize_mesh_obj,
    map_bm_faces_to_slot,
)

QA_DIR = "/home/mhai/.gemini/antigravity/brain/b86a7cf2-5acb-416b-bfc6-c216e1facfb8/scratch"


# ------------------------------------------------------------------ Runtime Scale & Serpentine Rig Enhancements
# Applied purely in-memory so `orig_anime_kit.py` on disk remains 100% untouched.

_ORIG_LOAD_AND_PURGE = kit.load_and_purge_donor
_ORIG_BUILD_DRAGON = kit.build_dragon_colossus


def _scale_safe_open_garment_shell(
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
    """Scale-invariant closed-wall 3D open-front coat/cape/skirt shell (supports cm-scaled 0.02m rigs)."""
    n = len(ring_centers)
    if n < 2:
        return []
    outer_grid: list[list] = []
    inner_grid: list[list] = []
    faces: list = []

    for i, c in enumerate(ring_centers):
        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        ro_row, ri_row = [], []
        for s in range(segs + 1):
            t = s / float(segs)
            ang = arc_start + (arc_end - arc_start) * t
            dx = math.cos(ang)
            dy_back = math.sin(ang) * (-fwd_y)
            po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
            pi = Vector((c.x + dx * max(rx * 0.25, rx - thickness), c.y + dy_back * max(ry * 0.25, ry - thickness), c.z))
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
    pad = max(1e-4, (max(zs) - min(zs)) * 0.05)
    z0, z1 = min(zs) - pad, max(zs) + pad
    map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
    map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
    return faces


def _scale_safe_hair_lock(
    bm: bmesh.types.BMesh,
    ctrl: list[Vector],
    w0: float,
    t0: float,
    slot: str = "hair",
) -> None:
    """Scale-invariant tapered 3D anime hair lock (prevents giant hair locks on 0.02m rigs)."""
    pts = catmull_rom(ctrl, 3)
    n = max(1, len(pts) - 1)
    rads = []
    for i in range(len(pts)):
        u = i / float(n)
        profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
        rads.append((max(w0 * 0.08, w0 * profile), max(t0 * 0.08, t0 * profile)))
    add_lofted_tube(bm, pts, rads, slot, sides=6)


def _clean_load_and_purge_donor(donor_rel_path: str) -> RigContext:
    """Clean tail chain end-bones & floor-collapsed arm joints so hybrids/humanoids never stretch."""
    ctx = _ORIG_LOAD_AND_PURGE(donor_rel_path)

    # 1. Repair donor rigs where an arm joint was collapsed to the floor/origin (z < z0 + 0.25 * H),
    # e.g. one-armed Shanks (`LArm_Fore_035` / `LHand_Palm_037` at z~0) or Roger (`Bip001 L/R Forearm` at z~0).
    z_floor_cut = ctx.mn.z + 0.25 * ctx.height
    pelvis_b = ctx.anat.get("pelvis")
    cx_sym = ctx.bone_world_head[pelvis_b].x if pelvis_b and pelvis_b in ctx.bone_world_head else ctx.cx
    collapsed_arm_bones: set[str] = set()

    for side_s, opp_s in [("l", "r"), ("r", "l")]:
        ub = ctx.anat.get(f"uarm_{side_s}")
        fb = ctx.anat.get(f"farm_{side_s}")
        hb = ctx.anat.get(f"hand_{side_s}")
        opp_fb = ctx.anat.get(f"farm_{opp_s}")
        opp_hb = ctx.anat.get(f"hand_{opp_s}")

        if hb and ctx.bone_world_head[hb].z < z_floor_cut:
            collapsed_arm_bones.add(hb)
            if opp_hb and ctx.bone_world_head[opp_hb].z >= z_floor_cut:
                oh = ctx.bone_world_head[opp_hb]
                ctx.bone_world_head[hb] = Vector((2.0 * cx_sym - oh.x, oh.y, oh.z))
            elif ub:
                upos = ctx.bone_world_head[ub]
                sgn = 1.0 if side_s == "l" else -1.0
                ctx.bone_world_head[hb] = upos + Vector((sgn * 0.22 * ctx.height, 0.0, 0.0))

        if fb and ctx.bone_world_head[fb].z < z_floor_cut:
            collapsed_arm_bones.add(fb)
            if ub and hb and hb not in collapsed_arm_bones:
                ctx.bone_world_head[fb] = ctx.bone_world_head[ub].lerp(ctx.bone_world_head[hb], 0.50)
            elif opp_fb and ctx.bone_world_head[opp_fb].z >= z_floor_cut:
                of = ctx.bone_world_head[opp_fb]
                ctx.bone_world_head[fb] = Vector((2.0 * cx_sym - of.x, of.y, of.z))
            elif ub and hb:
                ctx.bone_world_head[fb] = ctx.bone_world_head[ub].lerp(ctx.bone_world_head[hb], 0.50)

    if collapsed_arm_bones:
        arm_keys = {
            ctx.anat.get(k)
            for k in ("clav_l", "uarm_l", "farm_l", "hand_l", "clav_r", "uarm_r", "farm_r", "hand_r")
            if ctx.anat.get(k)
        }
        ctx.deform_segments = [seg for seg in ctx.deform_segments if seg[0] not in arm_keys]
        for side_s in ("l", "r"):
            cb = ctx.anat.get(f"clav_{side_s}")
            ub = ctx.anat.get(f"uarm_{side_s}")
            fb = ctx.anat.get(f"farm_{side_s}")
            hb = ctx.anat.get(f"hand_{side_s}")
            if cb and ub and cb not in collapsed_arm_bones:
                ctx.deform_segments.append((cb, ctx.bone_world_head[cb].copy(), ctx.bone_world_head[ub].copy(), 0.07 * ctx.height))
            if ub and fb and ub not in collapsed_arm_bones:
                p_end = (
                    ctx.bone_world_head[hb].copy()
                    if (fb in collapsed_arm_bones and hb in collapsed_arm_bones and hb)
                    else ctx.bone_world_head[fb].copy()
                )
                ctx.deform_segments.append((ub, ctx.bone_world_head[ub].copy(), p_end, 0.065 * ctx.height))
            if fb and hb and fb not in collapsed_arm_bones:
                ctx.deform_segments.append((fb, ctx.bone_world_head[fb].copy(), ctx.bone_world_head[hb].copy(), 0.055 * ctx.height))
                if hb not in collapsed_arm_bones:
                    ctx.deform_segments.append((hb, ctx.bone_world_head[hb].copy(), ctx.bone_world_tail[hb].copy(), 0.055 * ctx.height))
            elif ub and hb and fb in collapsed_arm_bones and hb not in collapsed_arm_bones:
                ctx.deform_segments.append((hb, ctx.bone_world_head[fb].copy(), ctx.bone_world_head[hb].copy(), 0.055 * ctx.height))

    # 2. Clean dummy vertical end-bones from beast-hybrid tail chains
    raw_tails = ctx.extra_bones.get("tails", [])
    if raw_tails:
        old_tail_set = set(raw_tails)
        clean_tails = [bn for bn in raw_tails if "end" not in bn.lower()]
        ctx.extra_bones["tails"] = clean_tails

        ctx.deform_segments = [seg for seg in ctx.deform_segments if seg[0] not in old_tail_set]
        if len(clean_tails) >= 2:
            last_dir = (ctx.bone_world_head[clean_tails[-1]] - ctx.bone_world_head[clean_tails[-2]])
            if last_dir.length < 1e-4:
                last_dir = Vector((0.0, -ctx.fwd_y * 0.12 * ctx.height, 0.0))
            ctx.bone_world_tail[clean_tails[-1]] = ctx.bone_world_head[clean_tails[-1]] + last_dir * 0.85
            for i in range(len(clean_tails)):
                bn = clean_tails[i]
                p0 = ctx.bone_world_head[bn].copy()
                p1 = ctx.bone_world_head[clean_tails[i + 1]].copy() if i + 1 < len(clean_tails) else ctx.bone_world_tail[bn].copy()
                ctx.deform_segments.append((bn, p0, p1, 0.022 * ctx.height))
    return ctx


def _serpentine_build_dragon_colossus(ctx: RigContext, spec: OrigCharSpec, face_mat, body_mat):
    """Build a continuous coiled Eastern Sky-Dragon when `Body_01..Body_23` serpentine chain is present."""
    bone_names = [b.name for b in ctx.arm.data.bones]
    body_chain = sorted(
        [bn for bn in bone_names if re.match(r"^Body_\d+_", bn)],
        key=lambda s: int(re.match(r"^Body_(\d+)_", s).group(1)),
    )
    if len(body_chain) < 6:
        return _ORIG_BUILD_DRAGON(ctx, spec, face_mat, body_mat)

    neck_chain = sorted(
        [bn for bn in bone_names if re.match(r"^Head_Neck_\d+_", bn)],
        key=lambda s: int(re.match(r"^Head_Neck_(\d+)_", s).group(1)),
        reverse=True,
    )
    head_bone = ctx.anat.get("head") or "Head_Face_043"
    chest_bone = ctx.anat.get("chest")
    pelvis_bone = ctx.anat.get("pelvis")

    spine_bones: list[str] = []
    if head_bone in ctx.bones_by_name:
        spine_bones.append(head_bone)
    spine_bones.extend(neck_chain)
    if chest_bone and chest_bone not in spine_bones:
        spine_bones.append(chest_bone)
    if pelvis_bone and pelvis_bone not in spine_bones:
        spine_bones.append(pelvis_bone)
    spine_bones.extend(body_chain)

    bm_body = bmesh.new()
    dragon_segs: list[tuple[str, Vector, Vector, float]] = []

    spine_pts = [ctx.bone_world_head[bn].copy() for bn in spine_bones]
    if len(spine_pts) >= 2:
        tail_ext = spine_pts[-1] + (spine_pts[-1] - spine_pts[-2]) * 0.9
        spine_pts.append(tail_ext)

    # Characteristic dragon body radius (~0.17m on Kaido dragon's 7m coiled body)
    base_r = max(0.14, ctx.height * 0.28)
    n_seg = len(spine_pts) - 1
    spine_rads: list[tuple[float, float]] = []
    for i in range(len(spine_pts)):
        u = i / float(max(1, n_seg))
        taper = 0.72 + 0.36 * math.sin(min(1.0, u * 1.35) * math.pi) if u < 0.55 else max(0.14, 1.0 - ((u - 0.55) / 0.45) ** 1.15 * 0.86)
        r_i = base_r * taper
        spine_rads.append((r_i, r_i * 0.96))

    # 1. Continuous Serpentine Dragon Body + Golden Belly Scale Ridge + Dorsal Mane Spines
    add_segmented_limb_tube(
        bm_body,
        spine_pts,
        spine_rads,
        ["primary"] * n_seg,
        sides=14,
    )
    belly_pts = [p - Vector((0.0, 0.0, rad[1] * 0.62)) for p, rad in zip(spine_pts, spine_rads)]
    belly_rads = [(rad[0] * 0.58, rad[1] * 0.42) for rad in spine_rads]
    add_segmented_limb_tube(
        bm_body,
        belly_pts,
        belly_rads,
        ["inner"] * n_seg,
        sides=10,
    )

    fin_slot = "glow" if "flame" in spec.slug else "gold_metal"
    for i in range(len(spine_bones)):
        bn = spine_bones[i]
        p0 = spine_pts[i]
        p1 = spine_pts[i + 1]
        r_i = spine_rads[i][0]
        dragon_segs.append((bn, p0.copy(), p1.copy(), r_i * 1.45))
        if i % 2 == 1 and i < len(spine_bones) - 1:
            mid = (p0 + p1) * 0.5 + Vector((0.0, 0.0, r_i * 0.78))
            tip = mid + Vector((0.0, 0.08, r_i * 1.05))
            add_lofted_tube(bm_body, [mid, tip], [(r_i * 0.24, r_i * 0.42), (r_i * 0.03, r_i * 0.05)], fin_slot, sides=6)

    # 2. Four Clawed Sky-Dragon Limbs + Cloud Flame Tufts
    limb_chains = [
        [ctx.anat.get("uarm_l"), ctx.anat.get("farm_l"), ctx.anat.get("hand_l")],
        [ctx.anat.get("uarm_r"), ctx.anat.get("farm_r"), ctx.anat.get("hand_r")],
        [ctx.anat.get("thigh_l"), ctx.anat.get("calf_l"), ctx.anat.get("foot_l")],
        [ctx.anat.get("thigh_r"), ctx.anat.get("calf_r"), ctx.anat.get("foot_r")],
    ]
    for chain in limb_chains:
        valid = [bn for bn in chain if bn and bn in ctx.bone_world_head]
        if len(valid) >= 2:
            lpts = [ctx.bone_world_head[bn].copy() for bn in valid]
            claw_dir = (lpts[-1] - lpts[-2]).normalized() if (lpts[-1] - lpts[-2]).length > 1e-4 else Vector((0.0, 0.0, -1.0))
            lpts.append(lpts[-1] + claw_dir * (base_r * 0.75))
            lr = base_r * 0.56
            lrads = [(lr * 1.05, lr), (lr * 0.86, lr * 0.84), (lr * 0.72, lr * 0.68), (lr * 0.22, lr * 0.22)][: len(lpts)]
            lslots = (["primary"] * max(1, len(lpts) - 2)) + ["gold_metal"]
            add_segmented_limb_tube(bm_body, lpts, lrads, lslots[: len(lpts) - 1], sides=10)
            for j, bn in enumerate(valid):
                dragon_segs.append((bn, lpts[j].copy(), lpts[j + 1].copy(), lr * 1.25))
            # Flame cloud tuft at shoulder/hip
            c0 = lpts[0] + Vector((0.0, 0.0, lr * 0.4))
            c1 = c0 + Vector((claw_dir.x * base_r * 0.55, 0.12, base_r * 0.65))
            add_lofted_tube(bm_body, [c0, c1], [(lr * 0.58, lr * 0.58), (lr * 0.12, lr * 0.12)], "glow", sides=8)

    # 3. Flowing Golden Dragon Whiskers
    for prefix in ("l_beard_", "r_beard_"):
        wbones = sorted(
            [bn for bn in bone_names if bn.startswith(prefix) and "end" not in bn.lower()],
            key=lambda s: int(re.search(r"_(\d+)_", s).group(1)),
        )
        if len(wbones) >= 3:
            wpts = [ctx.bone_world_head[bn].copy() for bn in wbones]
            wrads = [(base_r * 0.18 * (1.0 - 0.75 * (k / max(1, len(wpts) - 1))), base_r * 0.16 * (1.0 - 0.75 * (k / max(1, len(wpts) - 1)))) for k in range(len(wpts))]
            add_lofted_tube(bm_body, wpts, wrads, "accent", sides=6)
            for j in range(len(wbones) - 1):
                dragon_segs.append((wbones[j], wpts[j].copy(), wpts[j + 1].copy(), base_r * 0.35))

    hc = ctx.bone_world_head[head_bone]
    hr = base_r * 1.28
    spec_head = OrigCharSpec(
        **{
            **spec.__dict__,
            "archetype": "dragon",
            "headgear": "horned_helm",
            "hair_style": "solar_flames" if "flame" in spec.slug else "lion_mane",
        }
    )
    face_obj, head_acc_obj = build_anime_head_object(ctx, spec_head, hc, hr, face_mat, body_mat)
    body_obj = finalize_mesh_obj(f"Orig_{spec.slug}_DragonBody", bm_body, body_mat, subsurf_levels=1)
    return body_obj, face_obj, head_acc_obj, dragon_segs


kit.add_open_garment_shell = _scale_safe_open_garment_shell
kit._add_hair_lock = _scale_safe_hair_lock
kit.load_and_purge_donor = _clean_load_and_purge_donor
kit.build_dragon_colossus = _serpentine_build_dragon_colossus


# ------------------------------------------------------------------ All 17 Batch 4 Blueprints


def get_batch_4_specs() -> list[OrigCharSpec]:
    return [
        # 1. kaido_base — Drakonis Azure-Dragon Overlord
        OrigCharSpec(
            slug="kaido_base",
            donor_glb="models/heroes/kaido_base.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "kaido_base.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "kaido_base.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_kaido_base.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.34,
            skin_hex="#d9a17c",
            hair_hex="#111827",
            hair_tip_hex="#1f2937",
            eye_hex="#f59e0b",
            primary_hex="#3b0764",
            secondary_hex="#4c1d95",
            accent_hex="#facc15",
            inner_hex="#e2e8f0",
            boot_hex="#18181b",
            weapon_hex="#334155",
            glow_hex="#a855f7",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            face_mark="none",
            hair_style="lion_mane",
            facial_hair="braided_beard",
            headgear="horned_helm",
            garment="shirtless_sash",
            cape_style="royal_fur_cape",
            trouser_style="baggy_hakama",
            weapon="star_tetsubo",
            bg_top_hex="#0f172a",
            bg_bot_hex="#2e1065",
        ),
        # 2. kaido_hybrid — Drakonis Azure Scale Hybrid
        OrigCharSpec(
            slug="kaido_hybrid",
            donor_glb="models/heroes/kaido_hybrid.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "kaido_hybrid.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/kaido_hybrid.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_kaido_hybrid.jpg"),
            archetype="beast_hybrid",
            gender="beast",
            muscle_scale=1.36,
            skin_hex="#0284c7",
            hair_hex="#111827",
            hair_tip_hex="#38bdf8",
            eye_hex="#f59e0b",
            primary_hex="#0369a1",
            secondary_hex="#4c1d95",
            accent_hex="#facc15",
            inner_hex="#e0f2fe",
            boot_hex="#0f172a",
            weapon_hex="#334155",
            glow_hex="#a855f7",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            face_mark="none",
            hair_style="lion_mane",
            facial_hair="braided_beard",
            headgear="horned_helm",
            garment="shirtless_sash",
            cape_style="royal_fur_cape",
            trouser_style="baggy_hakama",
            weapon="star_tetsubo",
            bg_top_hex="#082f49",
            bg_bot_hex="#3b0764",
        ),
        # 3. kaido_dragon — Drakonis Sky-Serpent Dragon
        OrigCharSpec(
            slug="kaido_dragon",
            donor_glb="models/heroes/kaido_dragon.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "kaido_dragon.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/kaido_dragon.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_kaido_dragon.jpg"),
            archetype="dragon",
            gender="beast",
            skin_hex="#0284c7",
            hair_hex="#0c4a6e",
            hair_tip_hex="#38bdf8",
            eye_hex="#facc15",
            primary_hex="#0284c7",
            secondary_hex="#0c4a6e",
            accent_hex="#facc15",
            inner_hex="#fef3c7",
            glow_hex="#38bdf8",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            bg_top_hex="#082f49",
            bg_bot_hex="#0369a1",
        ),
        # 4. kaido_flamedragon — Drakonis Solar-Magma Dragon
        OrigCharSpec(
            slug="kaido_flamedragon",
            donor_glb="models/heroes/kaido_flamedragon.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "kaido_flamedragon.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/kaido_flamedragon.jpg"),
            archetype="dragon",
            gender="beast",
            skin_hex="#ea580c",
            hair_hex="#f97316",
            hair_tip_hex="#fef08a",
            eye_hex="#fef08a",
            primary_hex="#ea580c",
            secondary_hex="#991b1b",
            accent_hex="#fde047",
            inner_hex="#fef08a",
            glow_hex="#fef08a",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            bg_top_hex="#450a0a",
            bg_bot_hex="#9a3412",
        ),
        # 5. bigmom_soul — Astralia Soul-Eclipse Matriarch
        OrigCharSpec(
            slug="bigmom_soul",
            donor_glb="models/heroes/bigmom_soul.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "bigmom_soul.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "bigmom_soul.jpg"),
            archetype="female",
            gender="female",
            muscle_scale=1.18,
            skin_hex="#fce7f3",
            hair_hex="#f472b6",
            hair_tip_hex="#fde047",
            eye_hex="#e11d48",
            primary_hex="#be185d",
            secondary_hex="#581c87",
            accent_hex="#facc15",
            inner_hex="#fdf2f8",
            boot_hex="#3b0764",
            weapon_hex="#f8fafc",
            glow_hex="#f472b6",
            eye_style="heroine_jewel",
            mouth_style="confident_grin",
            hair_style="long_wavy",
            headgear="astral_crown",
            garment="imperial_gown",
            cape_style="royal_fur_cape",
            weapon="greatsword",
            bg_top_hex="#3b0764",
            bg_bot_hex="#831843",
        ),
        # 6. bigmom_awakened — Astralia Solar-Storm Matriarch
        OrigCharSpec(
            slug="bigmom_awakened",
            donor_glb="models/heroes/bigmom_awakened.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "bigmom_awakened.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/bigmom_awakened.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_bigmom_awakened.jpg"),
            archetype="female",
            gender="female",
            muscle_scale=1.22,
            skin_hex="#fce7f3",
            hair_hex="#f97316",
            hair_tip_hex="#fef08a",
            eye_hex="#facc15",
            primary_hex="#9f1239",
            secondary_hex="#4c0519",
            accent_hex="#facc15",
            inner_hex="#fef08a",
            boot_hex="#3b0764",
            weapon_hex="#fef08a",
            glow_hex="#38bdf8",
            eye_style="phantom_glow",
            mouth_style="fierce_fangs",
            hair_style="solar_flames",
            headgear="astral_crown",
            garment="imperial_gown",
            weapon="greatsword",
            back_prop="solar_storm_orbs",
            bg_top_hex="#450a0a",
            bg_bot_hex="#7c2d12",
        ),
        # 7. loki_base — Valen Jotun Black-Thunder Prince
        OrigCharSpec(
            slug="loki_base",
            donor_glb="models/heroes/loki_base.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "loki_base.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "loki_base.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.28,
            skin_hex="#e8c8b5",
            hair_hex="#f472b6",
            hair_tip_hex="#e2e8f0",
            eye_hex="#a855f7",
            primary_hex="#581c87",
            secondary_hex="#1e1b4b",
            accent_hex="#facc15",
            inner_hex="#e2e8f0",
            boot_hex="#0f172a",
            weapon_hex="#94a3b8",
            glow_hex="#a855f7",
            eye_style="blindfold_rune",
            mouth_style="stoic_smirk",
            hair_style="braided_titan",
            headgear="horned_helm",
            garment="viking_fur_cape",
            cape_style="royal_fur_cape",
            weapon="thunder_warhammer",
            bg_top_hex="#0f172a",
            bg_bot_hex="#3b0764",
        ),
        # 8. loki_ragnir — Valen Unchained Black-Thunder Runelord
        OrigCharSpec(
            slug="loki_ragnir",
            donor_glb="models/heroes/loki_ragnir.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "loki_ragnir.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/loki_ragnir.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.30,
            skin_hex="#e8c8b5",
            hair_hex="#f472b6",
            hair_tip_hex="#e2e8f0",
            eye_hex="#ef4444",
            primary_hex="#581c87",
            secondary_hex="#1e1b4b",
            accent_hex="#facc15",
            inner_hex="#e2e8f0",
            boot_hex="#09090b",
            weapon_hex="#cbd5e1",
            glow_hex="#ef4444",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            hair_style="braided_titan",
            headgear="horned_helm",
            garment="viking_fur_cape",
            cape_style="flame_cloud_stole",
            weapon="thunder_warhammer",
            bg_top_hex="#18181b",
            bg_bot_hex="#7f1d1d",
        ),
        # 9. loki_hybrid — Valen Abyssal Wyvern Hybrid
        OrigCharSpec(
            slug="loki_hybrid",
            donor_glb="models/heroes/loki_hybrid.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "loki_hybrid.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/loki_hybrid.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_loki_hybrid.jpg"),
            archetype="beast_hybrid",
            gender="beast",
            muscle_scale=1.34,
            skin_hex="#1e1b4b",
            hair_hex="#a855f7",
            hair_tip_hex="#facc15",
            eye_hex="#facc15",
            primary_hex="#312e81",
            secondary_hex="#18181b",
            accent_hex="#facc15",
            inner_hex="#fef08a",
            boot_hex="#09090b",
            weapon_hex="#cbd5e1",
            glow_hex="#facc15",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            hair_style="solar_flames",
            headgear="horned_helm",
            garment="viking_fur_cape",
            cape_style="abyssal_wings",
            weapon="thunder_warhammer",
            bg_top_hex="#09090b",
            bg_bot_hex="#312e81",
        ),
        # 10. loki_dragon — Valen Abyssal Wyvern Colossus
        OrigCharSpec(
            slug="loki_dragon",
            donor_glb="models/heroes/loki_dragon.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "loki_dragon.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/loki_dragon.jpg"),
            archetype="dragon",
            gender="beast",
            skin_hex="#18181b",
            hair_hex="#3b0764",
            hair_tip_hex="#facc15",
            eye_hex="#facc15",
            primary_hex="#18181b",
            secondary_hex="#3b0764",
            accent_hex="#facc15",
            inner_hex="#fef08a",
            glow_hex="#facc15",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            bg_top_hex="#09090b",
            bg_bot_hex="#3b0764",
        ),
        # 11. shanks_crimson — Valerius Scarlet-Blade Sovereign (ZERO triple claw scar!)
        OrigCharSpec(
            slug="shanks_crimson",
            donor_glb="models/heroes/shanks_crimson.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "shanks_crimson.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "shanks_crimson.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_shanks_crimson.jpg"),
            archetype="humanoid",
            gender="male",
            muscle_scale=1.08,
            skin_hex="#f3c6a8",
            hair_hex="#b91c1c",
            hair_tip_hex="#ef4444",
            eye_hex="#dc2626",
            primary_hex="#f8fafc",
            secondary_hex="#1e293b",
            accent_hex="#dc2626",
            inner_hex="#facc15",
            boot_hex="#18181b",
            weapon_hex="#e2e8f0",
            glow_hex="#ef4444",
            eye_style="stoic_blade",
            mouth_style="stoic_smirk",
            face_mark="star_cheek",
            hair_style="ronin_wolfcut",
            facial_hair="trimmed_royal",
            garment="open_vest_sash",
            cape_style="royal_fur_cape",
            trouser_style="cropped_cuffed",
            weapon="single_saber",
            bg_top_hex="#1e1b4b",
            bg_bot_hex="#7f1d1d",
        ),
        # 12. garp_fist — Titanus Galaxy-Fist Paragon
        OrigCharSpec(
            slug="garp_fist",
            donor_glb="models/heroes/garp_fist.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "garp_fist.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "garp_fist.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_garp_fist.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.28,
            skin_hex="#e7b89a",
            hair_hex="#e2e8f0",
            hair_tip_hex="#f8fafc",
            eye_hex="#f59e0b",
            primary_hex="#18181b",
            secondary_hex="#27272a",
            accent_hex="#facc15",
            inner_hex="#991b1b",
            boot_hex="#09090b",
            glow_hex="#f59e0b",
            eye_style="elder_stern",
            mouth_style="confident_grin",
            hair_style="wild_spiky",
            facial_hair="trimmed_royal",
            garment="cavalier_suit",
            cape_style="admiral_coat",
            trouser_style="tailored_slacks",
            weapon="none",
            bg_top_hex="#0f172a",
            bg_bot_hex="#312e81",
        ),
        # 13. whitebeard_quake — Atlas Sky-Quake Sovereign (ZERO boomerang crescent mustache!)
        OrigCharSpec(
            slug="whitebeard_quake",
            donor_glb="models/heroes/whitebeard_quake.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "whitebeard_quake.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "whitebeard_quake.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_whitebeard_quake.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.35,
            skin_hex="#e5b293",
            hair_hex="#fef08a",
            hair_tip_hex="#f8fafc",
            eye_hex="#f59e0b",
            primary_hex="#f8fafc",
            secondary_hex="#1e3a8a",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#18181b",
            weapon_hex="#e2e8f0",
            glow_hex="#38bdf8",
            eye_style="elder_stern",
            mouth_style="stern_line",
            hair_style="lion_mane",
            facial_hair="braided_beard",
            headgear="sovereign_circlet",
            garment="shirtless_sash",
            cape_style="admiral_coat",
            trouser_style="tapered",
            weapon="celestial_halberd",
            bg_top_hex="#0c4a6e",
            bg_bot_hex="#1e3a8a",
        ),
        # 14. blackbeard_yonko — Malphas Void-Quake Tyrant (ZERO skull hat!)
        OrigCharSpec(
            slug="blackbeard_yonko",
            donor_glb="models/heroes/blackbeard_yonko.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "blackbeard_yonko.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "blackbeard_yonko.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_blackbeard_yonko.jpg"),
            archetype="titan",
            gender="male",
            muscle_scale=1.32,
            skin_hex="#c68b65",
            hair_hex="#0f172a",
            hair_tip_hex="#312e81",
            eye_hex="#a855f7",
            primary_hex="#18181b",
            secondary_hex="#581c87",
            accent_hex="#eab308",
            inner_hex="#7e22ce",
            boot_hex="#09090b",
            glow_hex="#a855f7",
            eye_style="beast_slit",
            mouth_style="fierce_fangs",
            hair_style="lion_mane",
            facial_hair="full_dark_beard",
            headgear="void_tricorne",
            garment="long_battle_coat",
            cape_style="feather_plume_cloak",
            trouser_style="baggy_hakama",
            weapon="none",
            bg_top_hex="#09090b",
            bg_bot_hex="#3b0764",
        ),
        # 15. rayleigh_dark — Silvanus Silver-Eclipse Grandmaster
        OrigCharSpec(
            slug="rayleigh_dark",
            donor_glb="models/heroes/rayleigh_dark.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "rayleigh_dark.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "rayleigh_dark.jpg"),
            archetype="humanoid",
            gender="male",
            muscle_scale=1.10,
            skin_hex="#eec1a4",
            hair_hex="#cbd5e1",
            hair_tip_hex="#f8fafc",
            eye_hex="#facc15",
            primary_hex="#0f766e",
            secondary_hex="#1e293b",
            accent_hex="#facc15",
            inner_hex="#cbd5e1",
            boot_hex="#18181b",
            weapon_hex="#e2e8f0",
            glow_hex="#2dd4bf",
            eye_style="elder_stern",
            mouth_style="stoic_smirk",
            face_mark="eclipse_brow",
            hair_style="long_wavy",
            facial_hair="trimmed_royal",
            garment="ronin_haori",
            cape_style="royal_fur_cape",
            trouser_style="cropped_cuffed",
            weapon="single_saber",
            bg_top_hex="#0f172a",
            bg_bot_hex="#134e4a",
        ),
        # 16. rayleigh_haki — Silvanus Crimson Sovereign Eclipse
        OrigCharSpec(
            slug="rayleigh_haki",
            donor_glb="models/heroes/rayleigh_haki.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "rayleigh_haki.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/rayleigh_haki.jpg"),
            archetype="humanoid",
            gender="male",
            muscle_scale=1.12,
            skin_hex="#eec1a4",
            hair_hex="#e2e8f0",
            hair_tip_hex="#ef4444",
            eye_hex="#ef4444",
            primary_hex="#991b1b",
            secondary_hex="#18181b",
            accent_hex="#facc15",
            inner_hex="#fecaca",
            boot_hex="#09090b",
            weapon_hex="#fca5a5",
            glow_hex="#dc2626",
            eye_style="elder_stern",
            mouth_style="stoic_smirk",
            face_mark="eclipse_brow",
            hair_style="long_wavy",
            facial_hair="trimmed_royal",
            garment="ronin_haori",
            cape_style="flame_cloud_stole",
            trouser_style="cropped_cuffed",
            weapon="single_saber",
            bg_top_hex="#18181b",
            bg_bot_hex="#7f1d1d",
        ),
        # 17. roger_king — Aurelion Supreme Sea Sovereign (ZERO curled pirate mustache / ZERO skull bicorne!)
        OrigCharSpec(
            slug="roger_king",
            donor_glb="models/heroes/roger_king.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "roger_king.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "roger_king.jpg"),
            qa_path=os.path.join(QA_DIR, "qa_roger_king.jpg"),
            archetype="humanoid",
            gender="male",
            muscle_scale=1.16,
            skin_hex="#eec0a2",
            hair_hex="#111827",
            hair_tip_hex="#1f2937",
            eye_hex="#f59e0b",
            primary_hex="#b91c1c",
            secondary_hex="#1e3a8a",
            accent_hex="#facc15",
            inner_hex="#f8fafc",
            boot_hex="#18181b",
            weapon_hex="#fef08a",
            glow_hex="#f59e0b",
            eye_style="shonen_fierce",
            mouth_style="confident_grin",
            hair_style="lion_mane",
            facial_hair="trimmed_royal",
            headgear="sovereign_circlet",
            garment="long_battle_coat",
            cape_style="admiral_coat",
            trouser_style="tapered",
            weapon="supreme_cutlass",
            bg_top_hex="#1e1b4b",
            bg_bot_hex="#7f1d1d",
        ),
    ]


def main() -> None:
    t0 = time.time()
    only_slugs: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        if "--only" in extra:
            oi = extra.index("--only")
            if oi + 1 < len(extra):
                only_slugs = {s.strip() for s in extra[oi + 1].split(",") if s.strip()}

    specs = [s for s in get_batch_4_specs() if (only_slugs is None or s.slug in only_slugs)]
    results = []
    for idx, spec in enumerate(specs, start=1):
        print(f"\n=== [{idx}/{len(specs)}] Building {spec.slug} ===")
        res = kit.build_original_character(spec)
        results.append(res)

    elapsed = round(time.time() - t0, 1)
    print(f"\n[build_orig_batch_4] Completed {len(results)} characters in {elapsed}s:")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
