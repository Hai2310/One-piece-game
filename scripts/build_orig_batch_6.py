#!/usr/bin/env python3
"""Batch 6 Original-IP Cel-Shaded 3D Outfit & Portrait Builder (28 Outfits).

Covers wardrobes for:
  - Selene (5): robin_summer_resort, robin_wano_geisha, robin_elbaf_scholar, robin_holiday_violet, robin_demonio_armor
  - Seraphina (3): boa_summer_empress, boa_amazon_purple, boa_stampede_gown
  - Kurogane (2): law_onigashima_cloak, law_punk_hazard_coat
  - Ignis (2): ace_wano_ronin, ace_alabasta_cloak
  - Raijin (2): enel_moon_emperor, enel_skypiea_gold
  - Morvain (2): katakuri_crimson_biker, katakuri_tea_party
  - Seijuro (2): fujitora_nebula_admiral, fujitora_dressrosa_yukata
  - Malakor (2): magellan_crimson_warden, magellan_iron_warden
  - Auron (2): sengoku_golden_nirvana, sengoku_prime_admiral
  - Malphas (3): blackbeard_hachinosu_king, blackbeard_marineford_coat, blackbeard_pre_ts
  - Valerius (1): shanks_elbaf_cape
  - Valen (2): loki_elbaf_prince, loki_golden_jotun
"""

from __future__ import annotations

import os
import sys
import time

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from dataclasses import replace

import bmesh
import bpy
from mathutils import Vector

import orig_anime_kit as oak  # noqa: E402
from orig_anime_kit import (  # noqa: E402
    OUTFIT_ORIG_DIR,
    PORTRAIT_ORIG_DIR,
    OrigCharSpec,
    build_original_character,
)


def _install_scale_invariant_patches() -> None:
    """Keep 0.01x FBX-unit donor rigs (Katakuri, Sengoku, Shanks, H ~ 0.018m) proportional without touching orig_anime_kit.py."""

    def _map_bm_faces_to_slot(bm: bmesh.types.BMesh, faces: list, slot_name: str, z_min: float, z_max: float) -> None:
        uv_layer = bm.loops.layers.uv.verify()
        u0, v0, u1, v1 = oak.slot_uv_center(slot_name)
        dz = max(1e-7, z_max - z_min)
        inv_scale = 7.0 if dz > 0.2 else (7.0 / max(1e-4, dz))
        for f in faces:
            for loop in f.loops:
                co = loop.vert.co
                tz = oak.clamp((co.z - z_min) / dz, 0.0, 1.0)
                tx = 0.5 + 0.42 * (
                    __import__("math").sin(co.x * inv_scale + co.y * (inv_scale * 0.71))
                )
                loop[uv_layer].uv = (u0 + (u1 - u0) * tx, v0 + (v1 - v0) * tz)

    def _add_open_garment_shell(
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
        import math

        n = len(ring_centers)
        if n < 2:
            return []
        outer_grid: list[list] = []
        inner_grid: list[list] = []
        faces: list = []

        for i, c in enumerate(ring_centers):
            rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
            inner_rx = max(rx * 0.18, rx - thickness)
            inner_ry = max(ry * 0.18, ry - thickness)
            ro_row, ri_row = [], []
            for s in range(segs + 1):
                t = s / float(segs)
                ang = arc_start + (arc_end - arc_start) * t
                dx = math.cos(ang)
                dy_back = math.sin(ang) * (-fwd_y)
                po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
                pi = Vector((c.x + dx * inner_rx, c.y + dy_back * inner_ry, c.z))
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
        z_pad = max(1e-6, (max(zs) - min(zs)) * 0.10)
        z0, z1 = min(zs) - z_pad, max(zs) + z_pad
        oak.map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
        oak.map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
        return faces

    def _add_hair_lock(
        bm: bmesh.types.BMesh,
        ctrl: list[Vector],
        w0: float,
        t0: float,
        slot: str = "hair",
    ) -> None:
        import math

        pts = oak.catmull_rom(ctrl, 3)
        n = max(1, len(pts) - 1)
        rads = []
        for i in range(len(pts)):
            u = i / float(n)
            profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
            rads.append((max(w0 * 0.08, w0 * profile), max(t0 * 0.08, t0 * profile)))
        oak.add_lofted_tube(bm, pts, rads, slot, sides=6)

    def _finalize_mesh_obj(
        name: str,
        bm: bmesh.types.BMesh,
        mat: bpy.types.Material,
        subsurf_levels: int = 1,
    ) -> bpy.types.Object:
        if len(bm.verts) > 0:
            zs = [v.co.z for v in bm.verts]
            z_span = max(zs) - min(zs)
            merge_dist = 1e-5 if z_span > 0.2 else max(1e-8, z_span * 1e-5)
        else:
            merge_dist = 1e-5
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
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

    orig_build_body = oak.build_humanoid_body_and_outfit
    orig_world_bbox = oak._world_bbox
    orig_bind_rigid = oak.bind_rigid_to_bone
    orig_bind_capsule = oak.bind_capsule_smooth_to_armature
    orig_create_outline = oak.create_solidify_ink_outline

    def _safe_world_bbox(objs: list):
        if objs:
            if any("BodyOutfit" in o.name for o in objs):
                core = [
                    o for o in objs
                    if not any(w in o.name for w in ("_Polearm", "_Blade", "_HeavyWeapon", "_Katana", "_StarBow"))
                ]
                if core:
                    objs = core
            elif not any(o.name.startswith("Orig_") for o in objs):
                rigged = [o for o in objs if o.find_armature() is not None or len(o.vertex_groups) > 0]
                if rigged:
                    objs = rigged
        return orig_world_bbox(objs)

    def _normalize_obj_to_arm_local(obj: bpy.types.Object, arm: bpy.types.Object) -> None:
        from mathutils import Matrix

        arm_inv = arm.matrix_world.inverted_safe()
        sx, sy, sz = arm_inv.to_scale()
        if abs(sx - 1.0) < 1e-3 and abs(sy - 1.0) < 1e-3 and abs(sz - 1.0) < 1e-3 and arm_inv.to_translation().length < 1e-4:
            return
        obj.data.transform(arm_inv)
        if arm_inv.determinant() < 0:
            obj.data.flip_normals()
        obj.data.update()
        obj.parent = arm
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.matrix_basis = Matrix.Identity(4)

    def _patched_bind_rigid(obj: bpy.types.Object, arm, bone_name: str) -> None:
        orig_bind_rigid(obj, arm, bone_name)
        _normalize_obj_to_arm_local(obj, arm)

    def _is_origin_parked_larm(ctx) -> bool:
        f_l, p_b = ctx.anat.get("farm_l"), ctx.anat.get("pelvis")
        if f_l in ctx.bone_world_head and p_b in ctx.bone_world_head:
            return ctx.bone_world_head[f_l].z < (ctx.bone_world_head[p_b].z - 0.18 * ctx.height)
        return False

    def _patched_bind_capsule(obj: bpy.types.Object, ctx, custom_segments=None) -> None:
        if custom_segments is None and _is_origin_parked_larm(ctx):
            skip_l = {ctx.anat.get(k) for k in ("uarm_l", "farm_l", "hand_l")}
            custom_segments = [seg for seg in ctx.deform_segments if seg[0] not in skip_l]
        orig_bind_capsule(obj, ctx, custom_segments=custom_segments)
        _normalize_obj_to_arm_local(obj, ctx.arm)

    def _patched_create_outline(src_obj: bpy.types.Object, outline_mat: bpy.types.Material, thickness: float) -> bpy.types.Object:
        arm = src_obj.parent
        scale_mult = 1.0
        if arm is not None:
            s = arm.matrix_world.inverted_safe().to_scale()
            avg_s = (abs(s.x) + abs(s.y) + abs(s.z)) / 3.0
            if abs(avg_s - 1.0) >= 1e-3:
                scale_mult = avg_s
        return orig_create_outline(src_obj, outline_mat, thickness * scale_mult)

    def _build_humanoid_body_and_outfit(ctx, spec: OrigCharSpec, body_mat: bpy.types.Material):
        # Repair Bandai one-armed rigs where LArm_Fore / LHand_Palm are parked at world origin (0,0,0) between the feet
        if _is_origin_parked_larm(ctx):
            skip_l = {ctx.anat.get(k) for k in ("clav_l", "uarm_l", "farm_l", "hand_l")}
            ctx.deform_segments[:] = [seg for seg in ctx.deform_segments if seg[0] not in skip_l]
            u_l = ctx.anat.get("uarm_l")
            f_l = ctx.anat.get("farm_l")
            h_l = ctx.anat.get("hand_l")
            if u_l in ctx.bone_world_head:
                ua = ctx.bone_world_head[u_l]
                H = ctx.height
                if f_l:
                    ctx.bone_world_head[f_l] = ua + Vector((0.035 * H, 0.0, -0.135 * H))
                if h_l:
                    ctx.bone_world_head[h_l] = ua + Vector((0.045 * H, ctx.fwd_y * 0.015 * H, -0.255 * H))
        # Ensure female tropical_resort outfits wear a chic primary_hex resort bodice + sarong skirt instead of a bare skin torso
        effective_spec = (
            replace(spec, garment="valkyrie_corset_skirt")
            if (spec.gender == "female" and spec.garment == "tropical_resort")
            else spec
        )
        return orig_build_body(ctx, effective_spec, body_mat)

    oak._world_bbox = _safe_world_bbox
    oak.bind_rigid_to_bone = _patched_bind_rigid
    oak.bind_capsule_smooth_to_armature = _patched_bind_capsule
    oak.create_solidify_ink_outline = _patched_create_outline
    oak.map_bm_faces_to_slot = _map_bm_faces_to_slot
    oak.add_open_garment_shell = _add_open_garment_shell
    oak._add_hair_lock = _add_hair_lock
    oak.finalize_mesh_obj = _finalize_mesh_obj
    oak.build_humanoid_body_and_outfit = _build_humanoid_body_and_outfit


_install_scale_invariant_patches()

OUTFIT_PORTRAIT_DIR = os.path.join(PORTRAIT_ORIG_DIR, "outfits")
QA_SAMPLE_STEMS = {
    "robin_demonio_armor",
    "boa_amazon_purple",
    "enel_moon_emperor",
    "sengoku_golden_nirvana",
    "shanks_elbaf_cape",
    "loki_golden_jotun",
}


def _outfit_spec(stem: str, **kwargs) -> OrigCharSpec:
    qa_path = f"/tmp/orig_batch6_qa/{stem}_qa.jpg" if stem in QA_SAMPLE_STEMS else None
    return OrigCharSpec(
        slug=stem,
        donor_glb=f"models/outfits/{stem}.glb",
        out_glb=os.path.join(OUTFIT_ORIG_DIR, f"{stem}.glb"),
        portrait_path=os.path.join(OUTFIT_PORTRAIT_DIR, f"{stem}.jpg"),
        qa_path=qa_path,
        **kwargs,
    )


BATCH_6_SPECS: list[OrigCharSpec] = [
    # =========================================================================
    # A. Selene (5 Outfits — female, raven-violet hair)
    # =========================================================================
    _outfit_spec(
        "robin_summer_resort",
        archetype="female",
        gender="female",
        skin_hex="#fbe3d3",
        hair_hex="#1e1533",
        hair_tip_hex="#7e22ce",
        eye_hex="#7c3aed",
        eye_style="cyber_visor",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="none",
        garment="tropical_resort",
        cape_style="none",
        trouser_style="battle_skirt",
        primary_hex="#9333ea",
        secondary_hex="#3b0764",
        accent_hex="#facc15",
        inner_hex="#faf5ff",
        boot_hex="#4c1d95",
        glow_hex="#e879f9",
        bg_top_hex="#2e1065",
        bg_bot_hex="#7e22ce",
    ),
    _outfit_spec(
        "robin_wano_geisha",
        archetype="female",
        gender="female",
        skin_hex="#fbe3d3",
        hair_hex="#1e1533",
        hair_tip_hex="#6d28d9",
        eye_hex="#7c3aed",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="high_ponytail",
        headgear="lotus_tiara",
        garment="imperial_gown",
        cape_style="none",
        trouser_style="battle_skirt",
        primary_hex="#f8fafc",
        secondary_hex="#e11d48",
        accent_hex="#facc15",
        inner_hex="#ffe4e6",
        boot_hex="#9f1239",
        glow_hex="#fb7185",
        bg_top_hex="#4c0519",
        bg_bot_hex="#881337",
    ),
    _outfit_spec(
        "robin_elbaf_scholar",
        archetype="female",
        gender="female",
        skin_hex="#fbe3d3",
        hair_hex="#1e1533",
        hair_tip_hex="#7e22ce",
        eye_hex="#7c3aed",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="valkyrie_circlet",
        garment="viking_fur_cape",
        cape_style="royal_fur_cape",
        trouser_style="shorts_greaves",
        primary_hex="#581c87",
        secondary_hex="#3b0764",
        accent_hex="#facc15",
        inner_hex="#f5f3ff",
        boot_hex="#2e1065",
        glow_hex="#c084fc",
        bg_top_hex="#1e1b4b",
        bg_bot_hex="#3b0764",
    ),
    _outfit_spec(
        "robin_holiday_violet",
        archetype="female",
        gender="female",
        skin_hex="#fbe3d3",
        hair_hex="#1e1533",
        hair_tip_hex="#7e22ce",
        eye_hex="#7c3aed",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="syndicate_fedora",
        garment="long_battle_coat",
        cape_style="none",
        trouser_style="battle_skirt",
        primary_hex="#6d28d9",
        secondary_hex="#ede9fe",
        accent_hex="#facc15",
        inner_hex="#faf5ff",
        boot_hex="#3b0764",
        glow_hex="#a855f7",
        bg_top_hex="#2e1065",
        bg_bot_hex="#4c1d95",
    ),
    _outfit_spec(
        "robin_demonio_armor",
        archetype="female",
        gender="female",
        skin_hex="#f3d8e8",
        hair_hex="#581c87",
        hair_tip_hex="#e11d48",
        eye_hex="#f43f5e",
        eye_style="phantom_glow",
        mouth_style="fierce_fangs",
        hair_style="solar_flames",
        headgear="horned_helm",
        garment="imperial_gown",
        cape_style="demon_wings",
        trouser_style="battle_skirt",
        primary_hex="#9f1239",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        inner_hex="#3b0764",
        boot_hex="#09090b",
        glow_hex="#e11d48",
        bg_top_hex="#18040e",
        bg_bot_hex="#3b0764",
    ),

    # =========================================================================
    # B. Seraphina (3 Outfits — female, obsidian-sapphire long_wavy)
    # =========================================================================
    _outfit_spec(
        "boa_summer_empress",
        archetype="female",
        gender="female",
        skin_hex="#fde5d6",
        hair_hex="#0f172a",
        hair_tip_hex="#1d4ed8",
        eye_hex="#2563eb",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="lotus_tiara",
        garment="tropical_resort",
        cape_style="none",
        trouser_style="battle_skirt",
        primary_hex="#dc2626",
        secondary_hex="#991b1b",
        accent_hex="#facc15",
        inner_hex="#fef2f2",
        boot_hex="#7f1d1d",
        glow_hex="#fbbf24",
        bg_top_hex="#450a0a",
        bg_bot_hex="#7c2d12",
    ),
    _outfit_spec(
        "boa_amazon_purple",
        archetype="female",
        gender="female",
        skin_hex="#fde5d6",
        hair_hex="#0f172a",
        hair_tip_hex="#1d4ed8",
        eye_hex="#2563eb",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="lotus_tiara",
        garment="imperial_gown",
        cape_style="admiral_coat",
        trouser_style="battle_skirt",
        primary_hex="#7e22ce",
        secondary_hex="#3b0764",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#581c87",
        glow_hex="#c084fc",
        bg_top_hex="#2e1065",
        bg_bot_hex="#581c87",
    ),
    _outfit_spec(
        "boa_stampede_gown",
        archetype="female",
        gender="female",
        skin_hex="#fde5d6",
        hair_hex="#0f172a",
        hair_tip_hex="#1d4ed8",
        eye_hex="#2563eb",
        eye_style="heroine_jewel",
        mouth_style="serene_smile",
        hair_style="long_wavy",
        headgear="astral_crown",
        garment="imperial_gown",
        cape_style="feather_plume_cloak",
        trouser_style="battle_skirt",
        primary_hex="#a855f7",
        secondary_hex="#581c87",
        accent_hex="#facc15",
        inner_hex="#faf5ff",
        boot_hex="#4c1d95",
        glow_hex="#e879f9",
        bg_top_hex="#1e1b4b",
        bg_bot_hex="#4c1d95",
    ),

    # =========================================================================
    # C1. Kurogane (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "law_onigashima_cloak",
        archetype="humanoid",
        gender="male",
        skin_hex="#f3cdb6",
        hair_hex="#111827",
        eye_hex="#eab308",
        eye_style="stoic_blade",
        mouth_style="stoic_smirk",
        face_mark="goatee_sharp",
        hair_style="ronin_wolfcut",
        headgear="arctic_fur_hood",
        garment="long_battle_coat",
        cape_style="feather_plume_cloak",
        trouser_style="tailored_slacks",
        weapon="spatial_nodachi",
        primary_hex="#eab308",
        secondary_hex="#18181b",
        accent_hex="#f59e0b",
        inner_hex="#f8fafc",
        boot_hex="#09090b",
        weapon_hex="#e2e8f0",
        glow_hex="#38bdf8",
        bg_top_hex="#0f172a",
        bg_bot_hex="#422006",
    ),
    _outfit_spec(
        "law_punk_hazard_coat",
        archetype="humanoid",
        gender="male",
        skin_hex="#f3cdb6",
        hair_hex="#111827",
        eye_hex="#eab308",
        eye_style="stoic_blade",
        mouth_style="stoic_smirk",
        face_mark="goatee_sharp",
        hair_style="ronin_wolfcut",
        headgear="arctic_fur_hood",
        garment="long_battle_coat",
        cape_style="none",
        trouser_style="tailored_slacks",
        weapon="spatial_nodachi",
        primary_hex="#0f172a",
        secondary_hex="#1e293b",
        accent_hex="#f59e0b",
        inner_hex="#f1f5f9",
        boot_hex="#09090b",
        weapon_hex="#e2e8f0",
        glow_hex="#38bdf8",
        bg_top_hex="#090d16",
        bg_bot_hex="#1e293b",
    ),

    # =========================================================================
    # C2. Ignis (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "ace_wano_ronin",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.06,
        skin_hex="#f4c5a8",
        hair_hex="#18181b",
        hair_tip_hex="#ea580c",
        eye_hex="#ea580c",
        eye_style="shonen_fierce",
        mouth_style="confident_grin",
        face_mark="flame_cheek",
        hair_style="wild_spiky",
        headgear="ronin_bamboo_kasa",
        garment="ronin_haori",
        cape_style="none",
        trouser_style="baggy_hakama",
        primary_hex="#ea580c",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        inner_hex="#fef3c7",
        boot_hex="#27272a",
        glow_hex="#fb923c",
        bg_top_hex="#431407",
        bg_bot_hex="#7c2d12",
    ),
    _outfit_spec(
        "ace_alabasta_cloak",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.06,
        skin_hex="#f4c5a8",
        hair_hex="#18181b",
        hair_tip_hex="#ea580c",
        eye_hex="#ea580c",
        eye_style="shonen_fierce",
        mouth_style="confident_grin",
        face_mark="flame_cheek",
        hair_style="wild_spiky",
        headgear="aviator_goggles",
        garment="long_battle_coat",
        cape_style="marksman_scarf_cape",
        trouser_style="shorts_greaves",
        primary_hex="#f8fafc",
        secondary_hex="#9a3412",
        accent_hex="#f97316",
        inner_hex="#ffedd5",
        boot_hex="#292524",
        glow_hex="#fb923c",
        bg_top_hex="#431407",
        bg_bot_hex="#9a3412",
    ),

    # =========================================================================
    # C3. Raijin (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "enel_moon_emperor",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.08,
        skin_hex="#f3cbb2",
        hair_hex="#fde047",
        eye_hex="#38bdf8",
        eye_style="noble_sharp",
        mouth_style="stoic_smirk",
        face_mark="eclipse_brow",
        hair_style="slick_back",
        headgear="astral_crown",
        garment="long_battle_coat",
        cape_style="none",
        trouser_style="baggy_hakama",
        weapon="thunder_polearm",
        back_prop="thunder_halo_ring",
        primary_hex="#e0f2fe",
        secondary_hex="#0c4a6e",
        accent_hex="#38bdf8",
        inner_hex="#f8fafc",
        boot_hex="#075985",
        weapon_hex="#bae6fd",
        glow_hex="#38bdf8",
        bg_top_hex="#082f49",
        bg_bot_hex="#0369a1",
    ),
    _outfit_spec(
        "enel_skypiea_gold",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.08,
        skin_hex="#f3cbb2",
        hair_hex="#fde047",
        eye_hex="#38bdf8",
        eye_style="noble_sharp",
        mouth_style="stoic_smirk",
        face_mark="eclipse_brow",
        hair_style="slick_back",
        headgear="astral_crown",
        garment="ronin_haori",
        cape_style="none",
        trouser_style="baggy_hakama",
        weapon="thunder_polearm",
        back_prop="thunder_halo_ring",
        primary_hex="#facc15",
        secondary_hex="#f8fafc",
        accent_hex="#f59e0b",
        inner_hex="#fef9c3",
        boot_hex="#ca8a04",
        weapon_hex="#fef08a",
        glow_hex="#38bdf8",
        bg_top_hex="#1e1b4b",
        bg_bot_hex="#713f12",
    ),

    # =========================================================================
    # C4. Morvain (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "katakuri_crimson_biker",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.15,
        torso_taper=0.92,
        skin_hex="#eec2a8",
        hair_hex="#881337",
        hair_tip_hex="#e11d48",
        eye_hex="#e11d48",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        face_mark="dual_war_stripes",
        hair_style="spiky_warlord",
        headgear="none",
        garment="titan_warlord_armor",
        cape_style="none",
        trouser_style="tapered",
        weapon="star_trident",
        primary_hex="#991b1b",
        secondary_hex="#18181b",
        accent_hex="#f43f5e",
        inner_hex="#f8fafc",
        boot_hex="#09090b",
        weapon_hex="#e2e8f0",
        glow_hex="#fb7185",
        bg_top_hex="#180409",
        bg_bot_hex="#4c0519",
    ),
    _outfit_spec(
        "katakuri_tea_party",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.15,
        torso_taper=0.92,
        skin_hex="#eec2a8",
        hair_hex="#881337",
        hair_tip_hex="#e11d48",
        eye_hex="#e11d48",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        face_mark="dual_war_stripes",
        hair_style="spiky_warlord",
        headgear="none",
        garment="cavalier_suit",
        cape_style="royal_fur_cape",
        trouser_style="tailored_slacks",
        weapon="star_trident",
        primary_hex="#f8fafc",
        secondary_hex="#881337",
        accent_hex="#facc15",
        inner_hex="#ffe4e6",
        boot_hex="#18181b",
        weapon_hex="#f1f5f9",
        glow_hex="#f43f5e",
        bg_top_hex="#2e0716",
        bg_bot_hex="#881337",
    ),

    # =========================================================================
    # C5. Seijuro (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "fujitora_nebula_admiral",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.10,
        skin_hex="#ecc0a5",
        hair_hex="#1e1b2e",
        eye_hex="#c084fc",
        eye_style="blindfold_rune",
        mouth_style="stern_line",
        hair_style="buzz_marshal",
        headgear="none",
        garment="ronin_haori",
        cape_style="admiral_coat",
        trouser_style="baggy_hakama",
        weapon="cane_katana",
        primary_hex="#312e81",
        secondary_hex="#1e1b4b",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#0f172a",
        weapon_hex="#e9d5ff",
        glow_hex="#c084fc",
        bg_top_hex="#0f0a2c",
        bg_bot_hex="#312e81",
    ),
    _outfit_spec(
        "fujitora_dressrosa_yukata",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.10,
        skin_hex="#ecc0a5",
        hair_hex="#1e1b2e",
        eye_hex="#c084fc",
        eye_style="blindfold_rune",
        mouth_style="stern_line",
        hair_style="buzz_marshal",
        headgear="none",
        garment="ronin_haori",
        cape_style="none",
        trouser_style="baggy_hakama",
        weapon="cane_katana",
        primary_hex="#581c87",
        secondary_hex="#2e1065",
        accent_hex="#facc15",
        inner_hex="#f3e8ff",
        boot_hex="#18181b",
        weapon_hex="#e2e8f0",
        glow_hex="#a855f7",
        bg_top_hex="#1e1b4b",
        bg_bot_hex="#581c87",
    ),

    # =========================================================================
    # C6. Malakor (2 Outfits — titan)
    # =========================================================================
    _outfit_spec(
        "magellan_crimson_warden",
        archetype="titan",
        gender="male",
        muscle_scale=1.16,
        skin_hex="#e4c2b2",
        hair_hex="#18181b",
        eye_hex="#ef4444",
        eye_style="elder_stern",
        mouth_style="stern_line",
        facial_hair="trimmed_royal",
        hair_style="slick_back",
        headgear="horned_helm",
        garment="titan_warlord_armor",
        cape_style="demon_wings",
        trouser_style="tapered",
        primary_hex="#991b1b",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        inner_hex="#450a0a",
        boot_hex="#09090b",
        glow_hex="#ef4444",
        bg_top_hex="#1c0404",
        bg_bot_hex="#7f1d1d",
    ),
    _outfit_spec(
        "magellan_iron_warden",
        archetype="titan",
        gender="male",
        muscle_scale=1.16,
        skin_hex="#e4c2b2",
        hair_hex="#18181b",
        eye_hex="#c084fc",
        eye_style="elder_stern",
        mouth_style="stern_line",
        facial_hair="trimmed_royal",
        hair_style="slick_back",
        headgear="horned_helm",
        garment="titan_warlord_armor",
        cape_style="demon_wings",
        trouser_style="tapered",
        primary_hex="#334155",
        secondary_hex="#1e1b4b",
        accent_hex="#a855f7",
        inner_hex="#475569",
        boot_hex="#0f172a",
        glow_hex="#c084fc",
        bg_top_hex="#0f172a",
        bg_bot_hex="#3b0764",
    ),

    # =========================================================================
    # C7. Auron (2 Outfits)
    # =========================================================================
    _outfit_spec(
        "sengoku_golden_nirvana",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.16,
        skin_hex="#f6c97a",
        hair_hex="#1c1917",
        eye_hex="#fef08a",
        eye_style="elder_stern",
        mouth_style="stern_line",
        facial_hair="braided_beard",
        hair_style="lion_mane",
        headgear="astral_crown",
        garment="titan_warlord_armor",
        cape_style="admiral_coat",
        trouser_style="tailored_slacks",
        back_prop="thunder_halo_ring",
        primary_hex="#f59e0b",
        secondary_hex="#78350f",
        accent_hex="#fef08a",
        inner_hex="#f8fafc",
        boot_hex="#451a03",
        glow_hex="#fde047",
        bg_top_hex="#422006",
        bg_bot_hex="#b45309",
    ),
    _outfit_spec(
        "sengoku_prime_admiral",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.14,
        skin_hex="#f0c3a8",
        hair_hex="#18181b",
        eye_hex="#d97706",
        eye_style="elder_stern",
        mouth_style="stern_line",
        facial_hair="full_dark_beard",
        hair_style="buzz_marshal",
        headgear="marshal_visor_cap",
        garment="cavalier_suit",
        cape_style="admiral_coat",
        trouser_style="tailored_slacks",
        primary_hex="#0f172a",
        secondary_hex="#1e293b",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#09090b",
        glow_hex="#fbbf24",
        bg_top_hex="#090d16",
        bg_bot_hex="#1e293b",
    ),

    # =========================================================================
    # C8. Malphas (3 Outfits — titan)
    # =========================================================================
    _outfit_spec(
        "blackbeard_hachinosu_king",
        archetype="titan",
        gender="male",
        muscle_scale=1.18,
        skin_hex="#d9a683",
        hair_hex="#141218",
        eye_hex="#a855f7",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        facial_hair="full_dark_beard",
        hair_style="lion_mane",
        headgear="void_tricorne",
        garment="titan_warlord_armor",
        cape_style="feather_plume_cloak",
        trouser_style="baggy_hakama",
        primary_hex="#18181b",
        secondary_hex="#4c1d95",
        accent_hex="#facc15",
        inner_hex="#9333ea",
        boot_hex="#09090b",
        glow_hex="#c084fc",
        bg_top_hex="#0f0720",
        bg_bot_hex="#3b0764",
    ),
    _outfit_spec(
        "blackbeard_marineford_coat",
        archetype="titan",
        gender="male",
        muscle_scale=1.18,
        skin_hex="#d9a683",
        hair_hex="#141218",
        eye_hex="#a855f7",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        facial_hair="full_dark_beard",
        hair_style="lion_mane",
        headgear="void_tricorne",
        garment="long_battle_coat",
        cape_style="admiral_coat",
        trouser_style="tapered",
        primary_hex="#7f1d1d",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        inner_hex="#18181b",
        boot_hex="#09090b",
        glow_hex="#9333ea",
        bg_top_hex="#180404",
        bg_bot_hex="#2e1065",
    ),
    _outfit_spec(
        "blackbeard_pre_ts",
        archetype="titan",
        gender="male",
        muscle_scale=1.16,
        skin_hex="#d9a683",
        hair_hex="#141218",
        eye_hex="#a855f7",
        eye_style="beast_slit",
        mouth_style="confident_grin",
        facial_hair="full_dark_beard",
        hair_style="lion_mane",
        headgear="forehead_band",
        garment="open_vest_sash",
        cape_style="none",
        trouser_style="cropped_cuffed",
        primary_hex="#991b1b",
        secondary_hex="#1e293b",
        accent_hex="#f59e0b",
        inner_hex="#f8fafc",
        boot_hex="#18181b",
        glow_hex="#a855f7",
        bg_top_hex="#1c1917",
        bg_bot_hex="#450a0a",
    ),

    # =========================================================================
    # C9. Valerius (1 Outfit)
    # =========================================================================
    _outfit_spec(
        "shanks_elbaf_cape",
        archetype="humanoid",
        gender="male",
        muscle_scale=1.08,
        skin_hex="#f3c7ad",
        hair_hex="#b91c1c",
        hair_tip_hex="#ef4444",
        eye_hex="#dc2626",
        eye_style="stoic_blade",
        mouth_style="confident_grin",
        face_mark="star_cheek",
        hair_style="ronin_wolfcut",
        headgear="none",
        garment="viking_fur_cape",
        cape_style="royal_fur_cape",
        trouser_style="cropped_cuffed",
        weapon="single_saber",
        primary_hex="#18181b",
        secondary_hex="#0f172a",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#1c1917",
        weapon_hex="#e2e8f0",
        glow_hex="#ef4444",
        bg_top_hex="#180909",
        bg_bot_hex="#450a0a",
    ),

    # =========================================================================
    # C10. Valen (2 Outfits — titan)
    # =========================================================================
    _outfit_spec(
        "loki_elbaf_prince",
        archetype="titan",
        gender="male",
        muscle_scale=1.18,
        skin_hex="#f1c6ad",
        hair_hex="#9f1239",
        hair_tip_hex="#fb7185",
        eye_hex="#f97316",
        eye_style="blindfold_rune",
        mouth_style="confident_grin",
        hair_style="braided_titan",
        headgear="horned_helm",
        garment="viking_fur_cape",
        cape_style="royal_fur_cape",
        trouser_style="war_kilt",
        weapon="thunder_warhammer",
        primary_hex="#991b1b",
        secondary_hex="#18181b",
        accent_hex="#facc15",
        inner_hex="#f8fafc",
        boot_hex="#1c1917",
        weapon_hex="#cbd5e1",
        glow_hex="#f97316",
        bg_top_hex="#1c0808",
        bg_bot_hex="#7f1d1d",
    ),
    _outfit_spec(
        "loki_golden_jotun",
        archetype="titan",
        gender="male",
        muscle_scale=1.20,
        skin_hex="#f4c9af",
        hair_hex="#f59e0b",
        hair_tip_hex="#fef9c3",
        eye_hex="#f59e0b",
        eye_style="beast_slit",
        mouth_style="fierce_fangs",
        hair_style="solar_flames",
        headgear="horned_helm",
        garment="titan_warlord_armor",
        cape_style="flame_cloud_stole",
        trouser_style="war_kilt",
        weapon="thunder_warhammer",
        primary_hex="#facc15",
        secondary_hex="#f8fafc",
        accent_hex="#f59e0b",
        inner_hex="#ffffff",
        boot_hex="#78350f",
        weapon_hex="#fef08a",
        glow_hex="#fef9c3",
        bg_top_hex="#422006",
        bg_bot_hex="#ca8a04",
    ),
]


def main() -> None:
    t0 = time.time()
    os.makedirs(OUTFIT_ORIG_DIR, exist_ok=True)
    os.makedirs(OUTFIT_PORTRAIT_DIR, exist_ok=True)

    raw_only = os.environ.get("ORIG_ONLY", "")
    if "--only" in sys.argv:
        oi = sys.argv.index("--only")
        if oi + 1 < len(sys.argv):
            raw_only = sys.argv[oi + 1]
    only_slugs = {s.strip() for s in raw_only.split(",") if s.strip()}
    specs = [s for s in BATCH_6_SPECS if (not only_slugs or s.slug in only_slugs)]

    print(f"[build_orig_batch_6] Building {len(specs)} / {len(BATCH_6_SPECS)} Original-IP outfits...")
    results = []
    for idx, spec in enumerate(specs, 1):
        ts = time.time()
        print(f"\n--- [{idx}/{len(specs)}] {spec.slug} (donor={spec.donor_glb}) ---")
        res = build_original_character(spec)
        dt = time.time() - ts
        print(f"    -> Done in {dt:.1f}s ({res['size_kb']} KB, bones={res['bones']}, actions={res['actions']})")
        results.append(res)

    elapsed = time.time() - t0
    print(f"\n[build_orig_batch_6] COMPLETE: {len(results)} outfits built in {elapsed:.1f}s.")


if __name__ == "__main__":
    main()
