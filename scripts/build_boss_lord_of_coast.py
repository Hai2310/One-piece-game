#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — River Boss 2: Hai Vuong Can Bo — Lord of the Coast (Kinkai no Nushi, Episode 1!)
========================================================================================================
Sculpts, rigs, and animates an anime-faithful 3D One Piece Lord of the Coast Boss `.glb` in Blender 4.2+:
  Output GLB : /home/mhai/One piece game/public/models/bosses/lord_of_the_coast.glb
  Preview PNG: /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/lord_of_coast_preview.png

Coordinate Convention (matches all GRAND BATTLE GROUNDS GLBs with `export_yup=True`):
  - Forward    : -Y in Blender  (+Z in glTF / Three.js)
  - Left/Right : +X / -X
  - Up         : +Z in Blender  (+Y in glTF / Three.js)
  - Grounded   : min Z = 0.0, total height ~4.60m

Armature (`SeaKingArmature`, 14 bones):
  Root, Spine_1, Spine_2, Spine_3, Neck_1, Neck_2, Head, Jaw_Lower,
  Fin_L, Fin_R, Tail_1, Tail_2, Tail_3, Tail_4

Animations (3 NLA clips):
  idle (48f), attack (26f), roar (34f)
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
OUTPUT_GLB = PROJECT_ROOT / "public/models/bosses/lord_of_the_coast.glb"
PREVIEW_PNG = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/lord_of_coast_preview.png"
)


# ---------------------------------------------------------------------------
# Color & Procedural Anime Texture Helpers
# ---------------------------------------------------------------------------
def hex_srgb(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float, float]:
    def conv(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (conv(rgb[0]), conv(rgb[1]), conv(rgb[2]), 1.0)


def make_packed_image(name: str, rgba: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    h, w, _ = rgba.shape
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def generate_seaking_textures() -> dict[str, bpy.types.Image]:
    """Generate compact 256x256 procedural anime textures (sea-serpent scales, gill fins, ocean foam)."""
    size = 256
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)

    # 1. Emerald-Teal Scaled Sea King Hide (#0d9488 -> #0f766e with diamond scale pattern!)
    sx = xx * 18.0
    sy = yy * 26.0
    # Staggered diamond scales
    row_shift = 0.5 * (np.floor(sy) % 2.0)
    fx = (sx + row_shift) % 1.0 - 0.5
    fy = sy % 1.0 - 0.5
    scale_d = np.sqrt((fx * 1.45) ** 2 + (fy * 1.15) ** 2)
    scale_edge = np.clip((scale_d - 0.42) / 0.14, 0.0, 1.0)
    scale_hi = np.clip(1.0 - scale_d / 0.52, 0.0, 1.0)

    c_deep = np.array(hex_srgb("#0b4f4a"), dtype=np.float32)
    c_mid = np.array(hex_srgb("#0f766e"), dtype=np.float32)
    c_hi = np.array(hex_srgb("#14b8a6"), dtype=np.float32)
    # Dark dorsal stripe mottling along length
    stripe = 0.5 + 0.5 * np.sin(yy * math.tau * 7.0 + np.sin(xx * math.tau * 3.0) * 0.6)
    base = c_mid[None, None, :] * (0.78 + 0.22 * stripe[..., None])
    base = base * (1.0 - scale_edge[..., None] * 0.45) + c_deep[None, None, :] * (scale_edge[..., None] * 0.45)
    base = base * (1.0 - scale_hi[..., None] * 0.25) + c_hi[None, None, :] * (scale_hi[..., None] * 0.25)
    scales_rgba = np.concatenate([np.clip(base, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_scales = make_packed_image("SeaKingScalesTex", scales_rgba, "sRGB")

    # 2. Flaring Golden-Coral Gill Fin & Dorsal Webbing Gradient (#f59e0b -> #ea580c -> #dc2626 tips)
    ray = 0.5 + 0.5 * np.sin(xx * math.tau * 10.0)
    c_gold = np.array(hex_srgb("#facc15"), dtype=np.float32)
    c_amber = np.array(hex_srgb("#f97316"), dtype=np.float32)
    c_coral = np.array(hex_srgb("#dc2626"), dtype=np.float32)
    t1 = np.clip(yy / 0.55, 0.0, 1.0)[..., None]
    t2 = np.clip((yy - 0.50) / 0.50, 0.0, 1.0)[..., None]
    fin_rgb = c_gold[None, None, :] * (1.0 - t1) + c_amber[None, None, :] * t1
    fin_rgb = fin_rgb * (1.0 - t2) + c_coral[None, None, :] * t2
    fin_rgb = np.clip(fin_rgb * (0.86 + 0.18 * ray[..., None]), 0.0, 1.0)
    fin_rgba = np.concatenate([fin_rgb, np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_fin = make_packed_image("SeaKingFinTex", fin_rgba, "sRGB")

    # 3. Swirling Ocean Water Vortex Base (#0369a1 -> #06b6d4 -> #e0f2fe foam streaks)
    swirl = 0.5 + 0.5 * np.sin(xx * math.tau * 6.0 + yy * math.tau * 4.0)
    foam = np.clip((yy - 0.58) / 0.35 + (swirl - 0.5) * 0.4, 0.0, 1.0)[..., None]
    c_sea = np.array(hex_srgb("#0369a1"), dtype=np.float32)
    c_turq = np.array(hex_srgb("#06b6d4"), dtype=np.float32)
    c_foam = np.array(hex_srgb("#f0f9ff"), dtype=np.float32)
    w_rgb = c_sea[None, None, :] * (1.0 - swirl[..., None]) + c_turq[None, None, :] * swirl[..., None]
    w_rgb = w_rgb * (1.0 - foam * 0.72) + c_foam[None, None, :] * (foam * 0.72)
    w_rgba = np.concatenate([np.clip(w_rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_water = make_packed_image("SeaKingWaterTex", w_rgba, "sRGB")

    return {"scales": img_scales, "fin": img_fin, "water": img_water}


def make_pbr_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.55,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    image: bpy.types.Image | None = None,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.48

    if image is not None:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = image
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_srgb(hex_color))

    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(hex_srgb(emission_hex))
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


def build_materials(tex: dict[str, bpy.types.Image]) -> dict[str, bpy.types.Material]:
    return {
        "scales": make_pbr_mat("SeaKing_EmeraldScales", "#0d9488", roughness=0.46, image=tex["scales"]),
        "scales_dark": make_pbr_mat("SeaKing_DeepTeal", "#064e3b", roughness=0.52),
        "belly": make_pbr_mat("SeaKing_CreamGoldBelly", "#fef3c7", roughness=0.58),
        "belly_groove": make_pbr_mat("SeaKing_AmberGroove", "#b45309", roughness=0.66),
        "fin_coral": make_pbr_mat(
            "SeaKing_CoralGillFin", "#f97316", roughness=0.45, emission_hex="#ea580c", emission_strength=0.14, image=tex["fin"]
        ),
        "fin_spine": make_pbr_mat("SeaKing_GoldSpine", "#f59e0b", roughness=0.42),
        "dorsal_web": make_pbr_mat("SeaKing_EmeraldGoldWeb", "#10b981", roughness=0.48),
        "fang": make_pbr_mat("SeaKing_IvoryFang", "#ffffff", roughness=0.22),
        "eye_glow": make_pbr_mat(
            "SeaKing_CrimsonAmberEye", "#ef4444", roughness=0.18, emission_hex="#f97316", emission_strength=3.4
        ),
        "eye_iris": make_pbr_mat(
            "SeaKing_AmberRing", "#facc15", roughness=0.20, emission_hex="#facc15", emission_strength=2.8
        ),
        "pupil": make_pbr_mat("SeaKing_SlitPupil", "#09040a", roughness=0.25),
        "mouth": make_pbr_mat("SeaKing_MawCavern", "#450a0a", roughness=0.65),
        "tongue": make_pbr_mat("SeaKing_Tongue", "#be123c", roughness=0.40),
        "water": make_pbr_mat(
            "SeaKing_OceanSwirl", "#06b6d4", roughness=0.24, emission_hex="#0891b2", emission_strength=0.15, image=tex["water"]
        ),
        "foam": make_pbr_mat(
            "SeaKing_WhiteFoam", "#f0f9ff", roughness=0.38, emission_hex="#e0f2fe", emission_strength=0.22
        ),
    }


# ---------------------------------------------------------------------------
# Smooth Organic BMesh Sculpting Helpers
# ---------------------------------------------------------------------------
def build_mesh_obj(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, smooth: bool = True) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def eval_catmull_rom(pts: list[Vector], t: float) -> Vector:
    n = len(pts) - 1
    u = max(0.0, min(1.0, t)) * n
    i = min(n - 1, int(u))
    f = u - i
    p0 = pts[max(0, i - 1)]
    p1 = pts[i]
    p2 = pts[min(n, i + 1)]
    p3 = pts[min(n, i + 2)]
    f2 = f * f
    f3 = f2 * f
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * f
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f3
    )


def compute_parallel_frames(points: list[Vector], init_side: Vector = Vector((1.0, 0.0, 0.0))) -> list[tuple[Vector, Vector, Vector]]:
    """Returns list of (tangent, side_x, dorsal_up) smoothly transported along a 3D spline."""
    n = len(points)
    frames = []
    prev_side = init_side.normalized()
    for i in range(n):
        if i == 0:
            tang = (points[1] - points[0]).normalized()
        elif i == n - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[i + 1] - points[i - 1]).normalized()
        if tang.length < 1e-6:
            tang = Vector((0.0, 0.0, 1.0))
        # Project prev_side perpendicular to tang for twist-free parallel transport
        side = prev_side - tang * prev_side.dot(tang)
        if side.length < 1e-5:
            side = Vector((1.0, 0.0, 0.0)).cross(tang)
        side.normalize()
        prev_side = side
        # dorsal_up points toward the back/top of the serpent; ventral is -dorsal_up!
        dorsal = tang.cross(side).normalized()
        frames.append((tang, side, dorsal))
    return frames


def add_loft_along_frames(
    bm: bmesh.types.BMesh,
    pts: list[Vector],
    frames: list[tuple[Vector, Vector, Vector]],
    radii: list[tuple[float, float]],
    n_seg: int = 20,
    cap_start: bool = True,
    cap_end: bool = True,
    profile_fn=None,
) -> list[list[bmesh.types.BMVert]]:
    """Sweep a smooth textured tube along precomputed (tang, side, dorsal) frames."""
    uv_layer = bm.loops.layers.uv.verify()
    rings: list[list[bmesh.types.BMVert]] = []
    n_rings = len(pts)
    for i in range(n_rings):
        c = pts[i]
        _, side, dorsal = frames[i]
        rx, rd = radii[i]
        rv = []
        for s in range(n_seg):
            ang = (s / float(n_seg)) * math.tau
            ca = math.cos(ang)
            sa = math.sin(ang)
            sx, sd = (1.0, 1.0)
            if profile_fn is not None:
                sx, sd = profile_fn(ang, i)
            pt = c + side * (rx * sx * ca) + dorsal * (rd * sd * sa)
            rv.append(bm.verts.new(pt))
        rings.append(rv)

    for i in range(n_rings - 1):
        v0 = i / max(1.0, float(n_rings - 1))
        v1 = (i + 1) / max(1.0, float(n_rings - 1))
        r0, r1 = rings[i], rings[i + 1]
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            u0 = s / float(n_seg)
            u1 = (s + 1) / float(n_seg)
            try:
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    loop[uv_layer].uv = uv
            except ValueError:
                pass

    if cap_start:
        cv = bm.verts.new(pts[0])
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            try:
                f = bm.faces.new((cv, rings[0][sn], rings[0][s]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass
    if cap_end:
        cv = bm.verts.new(pts[-1])
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            try:
                f = bm.faces.new((cv, rings[-1][s], rings[-1][sn]))
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 1.0)
            except ValueError:
                pass
    return rings


def add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: tuple[float, float, float],
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    u_seg: int = 14,
    v_seg: int = 10,
) -> list[bmesh.types.BMVert]:
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    verts = ret["verts"]
    mat = Matrix.Translation(center) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((*radii, 1.0))
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    uv_layer = bm.loops.layers.uv.verify()
    for v in verts:
        for lp in v.link_loops:
            p = v.co - center
            u = 0.5 + math.atan2(p.y, p.x) / math.tau
            vv = 0.5 + p.z / max(0.01, 2.0 * radii[2])
            lp[uv_layer].uv = (u, max(0.0, min(1.0, vv)))
    return verts


def add_tapered_spike(
    bm: bmesh.types.BMesh,
    pts: list[Vector],
    radii: list[tuple[float, float]],
    n_seg: int = 8,
) -> None:
    frames = compute_parallel_frames(pts)
    add_loft_along_frames(bm, pts, frames, radii, n_seg=n_seg, cap_start=True, cap_end=True)


def add_webbed_fin_strip(
    bm: bmesh.types.BMesh,
    base_pts: list[Vector],
    tip_pts: list[Vector],
    thickness: float = 0.032,
) -> None:
    """Create a thick double-sided organic webbed fin blade between base_pts and tip_pts."""
    uv_layer = bm.loops.layers.uv.verify()
    n = len(base_pts)
    side_a_base, side_b_base = [], []
    side_a_tip, side_b_tip = [], []

    for i in range(n):
        b = base_pts[i]
        t = tip_pts[i]
        up_v = (t - b).normalized()
        if i == 0:
            fwd = (base_pts[1] - base_pts[0]).normalized()
        elif i == n - 1:
            fwd = (base_pts[-1] - base_pts[-2]).normalized()
        else:
            fwd = (base_pts[i + 1] - base_pts[i - 1]).normalized()
        nrm = fwd.cross(up_v)
        if nrm.length < 1e-5:
            nrm = Vector((1.0, 0.0, 0.0))
        nrm.normalize()
        th_b = thickness * 0.55
        th_t = thickness * 0.16
        side_a_base.append(bm.verts.new(b + nrm * th_b))
        side_b_base.append(bm.verts.new(b - nrm * th_b))
        side_a_tip.append(bm.verts.new(t + nrm * th_t))
        side_b_tip.append(bm.verts.new(t - nrm * th_t))

    for i in range(n - 1):
        u0 = i / max(1.0, float(n - 1))
        u1 = (i + 1) / max(1.0, float(n - 1))
        quads = [
            ((side_a_base[i], side_a_base[i + 1], side_a_tip[i + 1], side_a_tip[i]), ((u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0))),
            ((side_b_base[i + 1], side_b_base[i], side_b_tip[i], side_b_tip[i + 1]), ((u1, 0.0), (u0, 0.0), (u0, 1.0), (u1, 1.0))),
            ((side_a_tip[i], side_a_tip[i + 1], side_b_tip[i + 1], side_b_tip[i]), ((u0, 1.0), (u1, 1.0), (u1, 1.0), (u0, 1.0))),
            ((side_b_base[i], side_b_base[i + 1], side_a_base[i + 1], side_a_base[i]), ((u0, 0.0), (u1, 0.0), (u1, 0.0), (u0, 0.0))),
        ]
        for verts, uvs in quads:
            try:
                f = bm.faces.new(verts)
                for lp, uv in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass


# ---------------------------------------------------------------------------
# 1. Swirling Sculpted Ocean-Foam Splash Vortex Base (Grounded at Z = 0.0)
# ---------------------------------------------------------------------------
def build_ocean_vortex_base(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    bm_water = bmesh.new()
    uv_w = bm_water.loops.layers.uv.verify()

    # Concentric swirling vortex wave disk (Z = 0.0..0.38m, radius 1.88m)
    n_ang = 32
    ring_radii = [0.15, 0.55, 0.98, 1.38, 1.72, 1.92]
    ring_z_base = [0.34, 0.30, 0.22, 0.16, 0.08, 0.00]
    rings = []
    for ri, (rad, zb) in enumerate(zip(ring_radii, ring_z_base)):
        rv = []
        for s in range(n_ang):
            ang = (s / float(n_ang)) * math.tau
            swirl = 0.065 * math.sin(ang * 5.0 + ri * 0.9) * (1.0 if ri not in (0, 5) else 0.0)
            r_mod = rad * (1.0 + 0.06 * math.cos(ang * 4.0 - ri * 0.6))
            x = r_mod * math.cos(ang)
            y = 0.25 + r_mod * math.sin(ang) * 1.12
            z = max(0.0, zb + swirl)
            rv.append(bm_water.verts.new(Vector((x, y, z))))
        rings.append(rv)

    for ri in range(len(rings) - 1):
        v0 = ri / float(len(rings) - 1)
        v1 = (ri + 1) / float(len(rings) - 1)
        for s in range(n_ang):
            sn = (s + 1) % n_ang
            u0 = s / float(n_ang)
            u1 = (s + 1) / float(n_ang)
            f = bm_water.faces.new((rings[ri][s], rings[ri][sn], rings[ri + 1][sn], rings[ri + 1][s]))
            for lp, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uv_w].uv = uv
    # Flat closed bottom disc at Z=0.0
    c_bot = bm_water.verts.new(Vector((0.0, 0.25, 0.0)))
    for s in range(n_ang):
        sn = (s + 1) % n_ang
        f = bm_water.faces.new((c_bot, rings[-1][sn], rings[-1][s]))
        for lp in f.loops:
            lp[uv_w].uv = (0.5, 0.0)

    water_obj = build_mesh_obj("SeaKing_OceanVortex", bm_water, mats["water"])

    # Sculpted Dynamic Curling White Ocean-Foam Splash Crests bursting around the base!
    bm_foam = bmesh.new()
    # 14 smooth liquid curling anime splash waves fanning out around the serpent's entry & tail emergence
    for k in range(14):
        ang = (k / 14.0) * math.tau + 0.14
        ca, sa = math.cos(ang), math.sin(ang)
        r_in = 0.68 + 0.10 * (k % 2)
        h_peak = 0.42 + 0.16 * (k % 3)
        ctrl = [
            Vector((r_in * ca, 0.22 + r_in * sa * 1.08, 0.10)),
            Vector(((r_in + 0.26) * ca, 0.22 + (r_in + 0.26) * sa * 1.08, h_peak * 0.72)),
            Vector(((r_in + 0.56) * ca, 0.22 + (r_in + 0.56) * sa * 1.08, h_peak * 1.02)),
            Vector(((r_in + 0.80) * ca, 0.22 + (r_in + 0.80) * sa * 1.08, h_peak * 0.78)),
            Vector(((r_in + 0.92) * ca, 0.22 + (r_in + 0.92) * sa * 1.08, h_peak * 0.42)),
        ]
        s_pts = [eval_catmull_rom(ctrl, i / 6.0) for i in range(7)]
        s_rads = [
            (0.24, 0.15),
            (0.21, 0.13),
            (0.17, 0.10),
            (0.13, 0.08),
            (0.09, 0.055),
            (0.05, 0.032),
            (0.014, 0.012),
        ]
        add_tapered_spike(bm_foam, s_pts, s_rads, n_seg=9)
    # Frothy white collar ring hugging where the serpent bursts through the water
    collar_pts = []
    for s in range(25):
        ang = (s / 24.0) * math.tau
        collar_pts.append(
            Vector((0.86 * math.cos(ang), 0.18 + 0.94 * math.sin(ang), 0.28 + 0.06 * math.sin(ang * 6.0)))
        )
    c_frames = compute_parallel_frames(collar_pts, init_side=Vector((0.0, 0.0, 1.0)))
    add_loft_along_frames(bm_foam, collar_pts, c_frames, [(0.16, 0.18) for _ in collar_pts], n_seg=10, cap_start=False, cap_end=False)

    foam_obj = build_mesh_obj("SeaKing_OceanFoamSplash", bm_foam, mats["foam"])
    return {"water": water_obj, "foam": foam_obj}


# ---------------------------------------------------------------------------
# 2. Towering S-Curved Armored Sea Serpent Body, Segmented Belly Plates & Dorsal Crest
# ---------------------------------------------------------------------------
def build_serpent_body_and_tail(mats: dict[str, bpy.types.Material]) -> dict:
    # --- A. Main Towering S-Curved Torso & Neck Spine (from ocean base up to Head at Z ~3.88m!) ---
    body_ctrl = [
        Vector((0.00, 0.22, 0.14)),   # Emerging from vortex
        Vector((0.00, -0.34, 1.08)),  # Forward lower muscular chest swell
        Vector((0.00, 0.02, 1.98)),   # Mid S-arch sweeping back
        Vector((0.00, 0.42, 2.86)),   # Upper dramatic cobra S-arch!
        Vector((0.00, -0.02, 3.64)),  # Cresting neck forward
        Vector((0.00, -0.82, 3.84)),  # Head base junction (facing -Y!)
    ]
    n_body = 24
    body_pts = [eval_catmull_rom(body_ctrl, i / float(n_body - 1)) for i in range(n_body)]
    body_frames = compute_parallel_frames(body_pts, init_side=Vector((1.0, 0.0, 0.0)))

    # Muscular tapering thickness along body -> slender cobra neck -> thickened skull base
    body_radii = []
    for i in range(n_body):
        t = i / float(n_body - 1)
        rx = 0.64 * (1.0 - 0.36 * t) + 0.08 * math.sin(t * math.pi)
        rd = 0.60 * (1.0 - 0.34 * t) + 0.06 * math.sin(t * math.pi)
        if t > 0.85:
            rx *= 0.92
            rd *= 0.90
        body_radii.append((rx, rd))

    def serpent_profile(ang: float, idx: int) -> tuple[float, float]:
        # ang=0:+X(side), ang=pi/2:+dorsal(back), ang=3pi/2:-dorsal(front/ventral belly!)
        dorsal = max(0.0, math.sin(ang))
        ventral = max(0.0, -math.sin(ang))
        # Subtle dorsal keel ridge & flattened armored belly face
        return (1.0 + 0.05 * abs(math.cos(ang)), 1.0 + 0.10 * (dorsal ** 2) - 0.08 * (ventral ** 2))

    bm_body = bmesh.new()
    add_loft_along_frames(bm_body, body_pts, body_frames, body_radii, n_seg=20, cap_start=True, cap_end=True, profile_fn=serpent_profile)
    body_split_counts = {"body": len(bm_body.verts)}

    # --- B. Sweeping Coiled Serpent Tail bursting out behind the vortex! ---
    tail_ctrl = [
        Vector((0.00, 0.32, 0.22)),
        Vector((0.36, 0.96, 0.56)),
        Vector((0.78, 1.54, 1.32)),
        Vector((0.44, 2.00, 2.10)),
        Vector((-0.14, 2.22, 2.72)),
        Vector((-0.36, 2.38, 3.18)),
    ]
    n_tail = 20
    tail_pts = [eval_catmull_rom(tail_ctrl, i / float(n_tail - 1)) for i in range(n_tail)]
    tail_frames = compute_parallel_frames(tail_pts, init_side=Vector((1.0, 0.0, 0.0)))
    tail_radii = []
    for i in range(n_tail):
        t = i / float(n_tail - 1)
        r = 0.54 * ((1.0 - t) ** 0.72) + 0.06
        tail_radii.append((r * 0.96, r * 1.05))
    add_loft_along_frames(bm_body, tail_pts, tail_frames, tail_radii, n_seg=16, cap_start=True, cap_end=True)

    body_obj = build_mesh_obj("SeaKing_SerpentBody", bm_body, mats["scales"])

    # --- C. Distinct Segmented Pale Cream-Gold Armored Belly Plates + Amber Groove Bands ---
    bm_belly = bmesh.new()
    bm_grooves = bmesh.new()

    def build_belly_plates(pts: list[Vector], frames: list[tuple[Vector, Vector, Vector]], radii: list[tuple[float, float]], count: int, flip_ventral: float = -1.0):
        for k in range(count):
            t = 0.04 + 0.92 * (k / float(max(1, count - 1)))
            f_idx = t * (len(pts) - 1)
            i0 = min(len(pts) - 2, int(f_idx))
            lt = f_idx - i0
            c = pts[i0].lerp(pts[i0 + 1], lt)
            tang, side, dorsal = frames[i0]
            rx = radii[i0][0] * (1.0 - lt) + radii[i0 + 1][0] * lt
            rd = radii[i0][1] * (1.0 - lt) + radii[i0 + 1][1] * lt
            ventral = dorsal * flip_ventral  # Points toward the front/underside of the serpent!

            # Curved segmented ventral plate hugging the front-underside arc
            plate_w = rx * 0.86
            plate_h = 0.135 if count > 14 else 0.10
            # Build 5-point curved arc scute bar
            arc_pts = []
            for a_i in range(5):
                u = (a_i / 4.0) * 2.0 - 1.0  # -1..+1
                ang = u * 0.85
                p = c + side * (plate_w * math.sin(ang)) + ventral * (rd * 0.94 * math.cos(ang))
                arc_pts.append(p)
            arc_frames = compute_parallel_frames(arc_pts, init_side=tang)
            arc_rads = [(plate_h * (0.95 - 0.25 * abs(a_i - 2) / 2.0), 0.075) for a_i in range(5)]
            add_loft_along_frames(bm_belly, arc_pts, arc_frames, arc_rads, n_seg=8, cap_start=True, cap_end=True)

            # Dark amber groove rib tucked between plates for crisp anime segmentation!
            if k < count - 1:
                g_pts = [p + tang * (plate_h * 0.82) - ventral * 0.015 for p in arc_pts]
                add_loft_along_frames(bm_grooves, g_pts, arc_frames, [(0.026, 0.045) for _ in g_pts], n_seg=6, cap_start=True, cap_end=True)

    build_belly_plates(body_pts, body_frames, body_radii, count=18, flip_ventral=-1.0)
    body_split_counts["belly"] = len(bm_belly.verts)
    body_split_counts["grooves"] = len(bm_grooves.verts)
    build_belly_plates(tail_pts[1:-2], tail_frames[1:-2], tail_radii[1:-2], count=11, flip_ventral=-1.0)

    belly_obj = build_mesh_obj("SeaKing_BellyPlates", bm_belly, mats["belly"])
    grooves_obj = build_mesh_obj("SeaKing_BellyGrooves", bm_grooves, mats["belly_groove"])

    # --- D. Continuous Serrated Golden-Emerald Spiny Dorsal Fin Crest (Head -> Neck -> Spine -> Tail Tip!) ---
    bm_dorsal_spines = bmesh.new()
    bm_dorsal_web = bmesh.new()

    def build_dorsal_crest(pts: list[Vector], frames: list[tuple[Vector, Vector, Vector]], radii: list[tuple[float, float]], h_scale: float, start_i: int = 1):
        web_base = []
        web_tip = []
        for i in range(start_i, len(pts)):
            t = i / float(max(1, len(pts) - 1))
            c = pts[i]
            tang, side, dorsal = frames[i]
            _, rd = radii[i]
            base_p = c + dorsal * (rd * 0.90)
            # Jagged scalloped saw-tooth fin silhouette!
            jag = 1.0 + 0.30 * (1.0 if i % 2 == 0 else -0.35)
            spine_h = h_scale * (0.55 + 0.45 * math.sin(t * math.pi)) * jag
            tip_p = base_p + dorsal * spine_h - tang * (spine_h * 0.30)
            web_base.append(base_p - dorsal * 0.04)
            web_tip.append(tip_p)
            # Bony golden spine ray along every ridge
            if i % 2 == 0 or i == len(pts) - 1:
                mid_p = base_p.lerp(tip_p, 0.52) + dorsal * 0.03
                add_tapered_spike(
                    bm_dorsal_spines,
                    [base_p - dorsal * 0.05, mid_p, tip_p + dorsal * 0.05],
                    [(0.048, 0.040), (0.030, 0.024), (0.007, 0.007)],
                    n_seg=6,
                )
        if len(web_base) >= 2:
            add_webbed_fin_strip(bm_dorsal_web, web_base, web_tip, thickness=0.044)

    build_dorsal_crest(body_pts, body_frames, body_radii, h_scale=0.40, start_i=2)
    body_split_counts["dorsal_spines"] = len(bm_dorsal_spines.verts)
    body_split_counts["dorsal_web"] = len(bm_dorsal_web.verts)
    build_dorsal_crest(tail_pts, tail_frames, tail_radii, h_scale=0.38, start_i=1)

    # Dramatic sweeping Caudal Tail Fin Fan at the very end of the serpent tail!
    t_end = tail_pts[-1]
    t_tang, t_side, t_dors = tail_frames[-1]
    caudal_base = []
    caudal_tip = []
    for k in range(7):
        u = (k / 6.0) * 2.0 - 1.0  # -1..+1
        ang = u * 0.92
        dir_v = (t_tang * math.cos(ang) + t_dors * math.sin(ang)).normalized()
        bp = t_end - t_tang * 0.16 + t_dors * (u * 0.08)
        len_f = 0.68 * (0.72 + 0.45 * abs(u))  # Forked sea-king tail blade!
        tp = bp + dir_v * len_f
        caudal_base.append(bp)
        caudal_tip.append(tp)
        if k in (0, 2, 4, 6):
            add_tapered_spike(bm_dorsal_spines, [bp, bp.lerp(tp, 0.55), tp], [(0.042, 0.034), (0.024, 0.020), (0.006, 0.006)], n_seg=6)
    add_webbed_fin_strip(bm_dorsal_web, caudal_base, caudal_tip, thickness=0.038)

    dorsal_spines_obj = build_mesh_obj("SeaKing_DorsalSpines", bm_dorsal_spines, mats["fin_spine"])
    dorsal_web_obj = build_mesh_obj("SeaKing_DorsalWeb", bm_dorsal_web, mats["dorsal_web"])

    return {
        "body": body_obj,
        "belly": belly_obj,
        "grooves": grooves_obj,
        "dorsal_spines": dorsal_spines_obj,
        "dorsal_web": dorsal_web_obj,
        "body_pts": body_pts,
        "tail_pts": tail_pts,
        "body_split_counts": body_split_counts,
    }


# ---------------------------------------------------------------------------
# 3. Iconic Episode 1 Crocodilian-Eel Sea King Head, Articulated Jaw, Fangs, Eyes & Flaring Gill Fins
# ---------------------------------------------------------------------------
def build_seaking_head_and_fins(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    # Head base attaches smoothly to neck at (0, -0.82, 3.84) and thrusts forward to Y ~-2.18!
    # --- A. Broad Elongated Crocodilian-Eel Upper Skull & Snout (100% Head) ---
    bm_head = bmesh.new()
    snout_pts = [
        Vector((0.0, -0.68, 3.84)),  # Occiput / back of skull
        Vector((0.0, -0.96, 3.96)),  # Broad armored cranium / eye sockets
        Vector((0.0, -1.32, 3.98)),  # Mid-bridge snout
        Vector((0.0, -1.72, 3.93)),  # Elongated predatory crocodilian snout
        Vector((0.0, -2.04, 3.90)),  # Broad flared snout tip
        Vector((0.0, -2.18, 3.86)),  # Rounded snout nose
    ]
    snout_frames = compute_parallel_frames(snout_pts, init_side=Vector((1.0, 0.0, 0.0)))
    snout_radii = [
        (0.54, 0.44),
        (0.58, 0.42),
        (0.46, 0.30),
        (0.39, 0.23),
        (0.35, 0.19),
        (0.24, 0.13),
    ]

    def skull_profile(ang: float, idx: int) -> tuple[float, float]:
        # Notice for snout_pts going -Y: tang=(0,-1,0), side=(1,0,0), dorsal=tang x side = (0,0,+1) UP!
        top = max(0.0, math.sin(ang))
        bot = max(0.0, -math.sin(ang))
        # Flat broad crocodilian upper palate on bottom, armored angular ridges on top!
        return (1.0 + 0.08 * abs(math.cos(ang)), 1.0 + 0.16 * (top ** 1.6) - 0.38 * (bot ** 1.3))

    add_loft_along_frames(bm_head, snout_pts, snout_frames, snout_radii, n_seg=18, cap_start=True, cap_end=True, profile_fn=skull_profile)

    # Fierce scowling overhanging armored brow ridges + raised crocodilian nostril bosses + cheek plates!
    for side in (-1.0, 1.0):
        # Heavy furrowed scowling brow ridge (iconic Lord of the Coast furious glare!)
        brow_pts = [
            Vector((side * 0.24, -1.38, 4.16)),
            Vector((side * 0.46, -1.16, 4.30)),
            Vector((side * 0.56, -0.84, 4.28)),
        ]
        add_tapered_spike(bm_head, brow_pts, [(0.11, 0.08), (0.14, 0.11), (0.09, 0.08)], n_seg=8)
        # Raised snout nostril turret near tip
        add_ellipsoid(bm_head, Vector((side * 0.18, -1.96, 4.08)), (0.10, 0.12, 0.085), u_seg=10, v_seg=8)
        # Heavy jaw-hinge armored cheek ridge
        add_ellipsoid(
            bm_head,
            Vector((side * 0.50, -0.92, 3.74)),
            (0.18, 0.24, 0.16),
            rot_euler=(0.0, 0.0, side * -0.25),
            u_seg=10,
            v_seg=8,
        )
    # Central nasal horn-ridge along the top of the snout
    for ny, nz, nr in ((-1.48, 4.20, 0.09), (-1.74, 4.14, 0.075), (-1.94, 4.08, 0.06)):
        add_ellipsoid(bm_head, Vector((0.0, ny, nz)), (nr, nr * 1.4, nr * 0.85), u_seg=8, v_seg=6)

    head_obj = build_mesh_obj("SeaKing_UpperSkull", bm_head, mats["scales"])

    # --- B. Recessed Crimson Mouth Cavern + Nostril Pits (Head) ---
    bm_mouth = bmesh.new()
    add_ellipsoid(bm_mouth, Vector((0.0, -1.38, 3.74)), (0.34, 0.56, 0.15), u_seg=14, v_seg=8)
    for side in (-1.0, 1.0):
        add_ellipsoid(bm_mouth, Vector((side * 0.19, -2.02, 4.10)), (0.042, 0.045, 0.036), u_seg=8, v_seg=6)
    mouth_obj = build_mesh_obj("SeaKing_MouthCavern", bm_mouth, mats["mouth"])

    # --- C. Piercing Glowing Crimson-Amber Slitted Eyes (Head) ---
    bm_eyes = bmesh.new()
    bm_pupils = bmesh.new()
    for side in (-1.0, 1.0):
        eye_c = Vector((side * 0.45, -1.16, 4.10))
        add_ellipsoid(
            bm_eyes,
            eye_c,
            (0.115, 0.145, 0.110),
            rot_euler=(0.0, side * 0.22, side * -0.32),
            u_seg=12,
            v_seg=8,
        )
        # Sharp vertical reptilian black slit pupil!
        pup_c = eye_c + Vector((side * 0.088, -0.058, 0.005))
        add_ellipsoid(
            bm_pupils,
            pup_c,
            (0.036, 0.032, 0.086),
            rot_euler=(0.0, side * 0.18, side * -0.32),
            u_seg=8,
            v_seg=6,
        )
    eyes_obj = build_mesh_obj("SeaKing_GlowingEyes", bm_eyes, mats["eye_glow"])
    pupils_obj = build_mesh_obj("SeaKing_SlitPupils", bm_pupils, mats["pupil"])

    # --- D. Separate Articulated Lower Jaw (`Jaw_Lower`) + Cream Chin Plates + Serpent Tongue ---
    bm_jaw = bmesh.new()
    jaw_pts = [
        Vector((0.0, -0.90, 3.58)),  # Jaw hinge
        Vector((0.0, -1.24, 3.48)),
        Vector((0.0, -1.64, 3.46)),
        Vector((0.0, -1.96, 3.50)),
        Vector((0.0, -2.10, 3.54)),  # Armored upturned lower chin tip
    ]
    jaw_frames = compute_parallel_frames(jaw_pts, init_side=Vector((1.0, 0.0, 0.0)))
    jaw_radii = [(0.44, 0.20), (0.40, 0.18), (0.34, 0.16), (0.28, 0.14), (0.19, 0.11)]
    add_loft_along_frames(bm_jaw, jaw_pts, jaw_frames, jaw_radii, n_seg=16, cap_start=True, cap_end=True)
    jaw_obj = build_mesh_obj("SeaKing_LowerJaw", bm_jaw, mats["scales"])

    # Pale cream-gold armored chin plates along underside of Lower Jaw
    bm_jaw_chin = bmesh.new()
    for ny, nz, rx in ((-1.10, 3.35, 0.32), (-1.38, 3.32, 0.29), (-1.66, 3.32, 0.25), (-1.90, 3.37, 0.20)):
        add_ellipsoid(bm_jaw_chin, Vector((0.0, ny, nz)), (rx, 0.14, 0.075), u_seg=10, v_seg=6)
    jaw_chin_obj = build_mesh_obj("SeaKing_JawChinPlates", bm_jaw_chin, mats["belly"])

    # Sculpted fleshy crimson serpent tongue inside Lower Jaw
    bm_tongue = bmesh.new()
    t_pts = [
        Vector((0.0, -1.04, 3.60)),
        Vector((0.0, -1.38, 3.62)),
        Vector((0.0, -1.72, 3.60)),
        Vector((0.0, -1.94, 3.64)),
    ]
    t_frames = compute_parallel_frames(t_pts, init_side=Vector((1.0, 0.0, 0.0)))
    add_loft_along_frames(bm_tongue, t_pts, t_frames, [(0.19, 0.075), (0.16, 0.068), (0.11, 0.050), (0.03, 0.025)], n_seg=10)
    tongue_obj = build_mesh_obj("SeaKing_Tongue", bm_tongue, mats["tongue"])

    # --- E. Rows of Razor-Sharp Glistening White Conical Fangs (Upper -> Head, Lower -> Jaw_Lower!) ---
    bm_upper_fangs = bmesh.new()
    # 18 razor-sharp upper fangs lining both sides & front of upper snout!
    upper_fang_specs = [
        # (x_abs, y, z_base, length, rad)
        (0.11, -2.10, 3.78, 0.23, 0.044),  # Front giant canine!
        (0.24, -1.98, 3.78, 0.26, 0.048),  # Massive primary curved Sea King fang!
        (0.31, -1.80, 3.79, 0.19, 0.038),
        (0.34, -1.62, 3.80, 0.21, 0.040),
        (0.37, -1.44, 3.80, 0.18, 0.036),
        (0.41, -1.26, 3.79, 0.17, 0.035),
        (0.44, -1.10, 3.78, 0.15, 0.032),
        (0.04, -2.14, 3.78, 0.16, 0.032),  # Front incisors
    ]
    for side in (-1.0, 1.0):
        for xa, fy, fz, flen, frad in upper_fang_specs:
            p0 = Vector((side * xa, fy, fz))
            p1 = p0 + Vector((side * 0.015, -0.015, -flen * 0.55))
            p2 = p0 + Vector((side * -0.01, 0.025, -flen))
            add_tapered_spike(bm_upper_fangs, [p0, p1, p2], [(frad, frad * 0.9), (frad * 0.58, frad * 0.55), (0.005, 0.005)], n_seg=7)
    upper_fangs_obj = build_mesh_obj("SeaKing_UpperFangs", bm_upper_fangs, mats["fang"])

    bm_lower_fangs = bmesh.new()
    lower_fang_specs = [
        (0.14, -2.02, 3.59, 0.24, 0.044),  # Front upward-jutting lower canine!
        (0.24, -1.86, 3.57, 0.20, 0.038),
        (0.29, -1.68, 3.56, 0.18, 0.036),
        (0.33, -1.50, 3.56, 0.17, 0.035),
        (0.36, -1.32, 3.57, 0.16, 0.033),
        (0.39, -1.15, 3.58, 0.14, 0.030),
        (0.05, -2.05, 3.59, 0.15, 0.030),
    ]
    for side in (-1.0, 1.0):
        for xa, fy, fz, flen, frad in lower_fang_specs:
            p0 = Vector((side * xa, fy, fz))
            p1 = p0 + Vector((side * 0.015, -0.012, flen * 0.55))
            p2 = p0 + Vector((side * -0.01, 0.020, flen))
            add_tapered_spike(bm_lower_fangs, [p0, p1, p2], [(frad, frad * 0.9), (frad * 0.58, frad * 0.55), (0.005, 0.005)], n_seg=7)
    lower_fangs_obj = build_mesh_obj("SeaKing_LowerFangs", bm_lower_fangs, mats["fang"])

    # --- F. Iconic Flaring Jagged Golden-Coral Gill Fins / Cheek Crests (`Fin_L` & `Fin_R`!) ---
    def build_gill_fin_side(side: float, suffix: str) -> tuple[bpy.types.Object, bpy.types.Object]:
        bm_web = bmesh.new()
        bm_rays = bmesh.new()

        # 6 dramatic spiky flaring rays fanning outward & backward from cheek/upper neck!
        ray_specs = [
            # (base_xyz, tip_xyz, base_r)
            ((0.46, -0.92, 4.18), (1.12, -0.64, 4.62), 0.058),  # Tall upper crown ear-fin spike (reaches ~4.62m!)
            ((0.50, -0.84, 4.02), (1.36, -0.50, 4.32), 0.056),  # Wide sweeping upper-mid cheek crest!
            ((0.52, -0.78, 3.84), (1.42, -0.36, 3.94), 0.055),  # Widest iconic Lord of the Coast cheek flare!
            ((0.48, -0.74, 3.66), (1.28, -0.26, 3.56), 0.050),
            ((0.44, -0.68, 3.48), (1.06, -0.18, 3.22), 0.044),
            ((0.40, -0.58, 3.30), (0.82, -0.10, 2.94), 0.038),
        ]
        base_pts = []
        tip_pts = []
        for (bx, by, bz), (tx, ty, tz), br in ray_specs:
            bp = Vector((side * bx, by, bz))
            tp = Vector((side * tx, ty, tz))
            mp = bp.lerp(tp, 0.55) + Vector((side * 0.04, -0.06, 0.04))
            base_pts.append(bp)
            tip_pts.append(tp)
            add_tapered_spike(bm_rays, [bp, mp, tp], [(br, br * 0.85), (br * 0.58, br * 0.50), (0.008, 0.008)], n_seg=7)

        # Interleave scalloped concave web tips between each bony ray for iconic anime jagged fin look!
        scallop_base = []
        scallop_tip = []
        for i in range(len(base_pts)):
            scallop_base.append(base_pts[i])
            scallop_tip.append(tip_pts[i])
            if i < len(base_pts) - 1:
                mb = base_pts[i].lerp(base_pts[i + 1], 0.5)
                mt = mb.lerp(tip_pts[i].lerp(tip_pts[i + 1], 0.5), 0.72)  # Deep scalloped notch!
                scallop_base.append(mb)
                scallop_tip.append(mt)
        add_webbed_fin_strip(bm_web, scallop_base, scallop_tip, thickness=0.042)

        web_obj = build_mesh_obj(f"SeaKing_GillFinWeb_{suffix}", bm_web, mats["fin_coral"])
        rays_obj = build_mesh_obj(f"SeaKing_GillFinRays_{suffix}", bm_rays, mats["fin_spine"])
        return web_obj, rays_obj

    fin_web_l, fin_rays_l = build_gill_fin_side(1.0, "L")
    fin_web_r, fin_rays_r = build_gill_fin_side(-1.0, "R")

    return {
        "head": head_obj,
        "mouth": mouth_obj,
        "eyes": eyes_obj,
        "pupils": pupils_obj,
        "jaw": jaw_obj,
        "jaw_chin": jaw_chin_obj,
        "tongue": tongue_obj,
        "upper_fangs": upper_fangs_obj,
        "lower_fangs": lower_fangs_obj,
        "fin_web_l": fin_web_l,
        "fin_rays_l": fin_rays_l,
        "fin_web_r": fin_web_r,
        "fin_rays_r": fin_rays_r,
    }


# ---------------------------------------------------------------------------
# 4. Full 14-Bone Serpentine Armature (`SeaKingArmature`) + Smooth Spline Skinning
# ---------------------------------------------------------------------------
def dist_to_seg(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    denom = ab.length_squared
    if denom < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def build_seaking_armature_and_skin(
    parts: dict, body_pts: list[Vector], tail_pts: list[Vector], body_split_counts: dict[str, int]
) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("SeaKingArmature")
    arm_obj = bpy.data.objects.new("SeaKingArmature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    ebones = arm_data.edit_bones

    # Sample spine bone joints cleanly along the exact S-curve body & tail splines!
    def bpt(frac: float) -> Vector:
        idx = frac * (len(body_pts) - 1)
        i0 = min(len(body_pts) - 2, int(idx))
        return body_pts[i0].lerp(body_pts[i0 + 1], idx - i0)

    def tpt(frac: float) -> Vector:
        idx = frac * (len(tail_pts) - 1)
        i0 = min(len(tail_pts) - 2, int(idx))
        return tail_pts[i0].lerp(tail_pts[i0 + 1], idx - i0)

    bone_defs: list[tuple[str, Vector, Vector, str | None, Vector]] = [
        ("Root", Vector((0.0, 0.22, 0.0)), Vector((0.0, 0.22, 0.34)), None, Vector((0.0, -1.0, 0.0))),
        ("Spine_1", bpt(0.05), bpt(0.24), "Root", Vector((0.0, -1.0, 0.0))),
        ("Spine_2", bpt(0.24), bpt(0.45), "Spine_1", Vector((0.0, -1.0, 0.0))),
        ("Spine_3", bpt(0.45), bpt(0.66), "Spine_2", Vector((0.0, -1.0, 0.0))),
        ("Neck_1", bpt(0.66), bpt(0.84), "Spine_3", Vector((0.0, -1.0, 0.0))),
        ("Neck_2", bpt(0.84), bpt(1.00), "Neck_1", Vector((0.0, -1.0, 0.0))),
        # Head points forward (-Y) with +Z up so +X pitches snout UP, -X pitches snout DOWN
        ("Head", Vector((0.0, -0.82, 3.84)), Vector((0.0, -2.05, 3.88)), "Neck_2", Vector((0.0, 0.0, 1.0))),
        # Jaw_Lower hinges beneath skull with +Z up so -X OPENS jaw WIDE DOWNWARD!
        ("Jaw_Lower", Vector((0.0, -0.94, 3.58)), Vector((0.0, -2.04, 3.52)), "Head", Vector((0.0, 0.0, 1.0))),
        # Flaring cheek gill fins (parented to Head so they track every lunge & roar!)
        ("Fin_L", Vector((0.46, -0.80, 3.84)), Vector((1.35, -0.40, 3.96)), "Head", Vector((0.0, 0.0, 1.0))),
        ("Fin_R", Vector((-0.46, -0.80, 3.84)), Vector((-1.35, -0.40, 3.96)), "Head", Vector((0.0, 0.0, 1.0))),
        # Coiled serpent tail chain (4 segments from Root out to caudal fin blade!)
        ("Tail_1", tpt(0.02), tpt(0.28), "Root", Vector((0.0, 0.0, 1.0))),
        ("Tail_2", tpt(0.28), tpt(0.54), "Tail_1", Vector((0.0, 0.0, 1.0))),
        ("Tail_3", tpt(0.54), tpt(0.80), "Tail_2", Vector((0.0, 0.0, 1.0))),
        ("Tail_4", tpt(0.80), tpt(1.00), "Tail_3", Vector((0.0, 0.0, 1.0))),
    ]

    bone_segs: dict[str, tuple[Vector, Vector]] = {}
    for bname, h, t, pname, align_v in bone_defs:
        eb = ebones.new(bname)
        eb.head = h
        eb.tail = t
        eb.align_roll(align_v)
        if pname is not None:
            eb.parent = ebones[pname]
            eb.use_connect = False
        bone_segs[bname] = (h.copy(), t.copy())

    bpy.ops.object.mode_set(mode="OBJECT")

    def bind_rigid(obj: bpy.types.Object, bone_name: str):
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    def bind_chain_smooth(obj: bpy.types.Object, body_vert_limit: int, sigma: float = 0.54):
        """
        Exact vertex-index split skinning: vertices < body_vert_limit bind strictly to body_chain,
        and vertices >= body_vert_limit bind strictly to tail_chain — ZERO cross-chain tearing ever!
        """
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        body_chain = ["Root", "Spine_1", "Spine_2", "Spine_3", "Neck_1", "Neck_2", "Head"]
        tail_chain = ["Root", "Tail_1", "Tail_2", "Tail_3", "Tail_4"]
        all_b = list(dict.fromkeys(body_chain + tail_chain))
        vgs = {bn: obj.vertex_groups.new(name=bn) for bn in all_b}
        inv_2s2 = 1.0 / (2.0 * sigma * sigma)

        for v in obj.data.vertices:
            co = v.co
            chain = body_chain if v.index < body_vert_limit else tail_chain
            scores = [(math.exp(-(dist_to_seg(co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in chain]
            scores.sort(key=lambda x: x[0], reverse=True)
            top = scores[:3]
            tot = sum(w for w, _ in top)
            if tot < 1e-8:
                vgs[top[0][1]].add([v.index], 1.0, "REPLACE")
            else:
                for w, bn in top:
                    if w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")

    # Ocean splash vortex stays grounded cleanly on Root
    bind_rigid(parts["water"], "Root")
    bind_rigid(parts["foam"], "Root")

    # Rigid head attachments (snout, eyes, pupils, upper fangs, mouth cavern)
    for key in ("head", "mouth", "eyes", "pupils", "upper_fangs"):
        bind_rigid(parts[key], "Head")

    # Rigid articulated Lower Jaw attachments (mandible, chin plates, tongue, lower fangs!)
    for key in ("jaw", "jaw_chin", "tongue", "lower_fangs"):
        bind_rigid(parts[key], "Jaw_Lower")

    # Flaring cheek gill fins (independent Fin_L and Fin_R!)
    for key in ("fin_web_l", "fin_rays_l"):
        bind_rigid(parts[key], "Fin_L")
    for key in ("fin_web_r", "fin_rays_r"):
        bind_rigid(parts[key], "Fin_R")

    # Smooth serpentine spine/tail chain skinning with exact index partitioning
    for key in ("body", "belly", "grooves", "dorsal_spines", "dorsal_web"):
        bind_chain_smooth(parts[key], body_split_counts[key], sigma=0.52)

    return arm_obj


# ---------------------------------------------------------------------------
# 5. Three Fluid Synchronized NLA Animations (`idle`, `attack`, `roar`)
# ---------------------------------------------------------------------------
def build_seaking_animations(arm_obj: bpy.types.Object) -> None:
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    anim_bones = [
        "Root", "Spine_1", "Spine_2", "Spine_3", "Neck_1", "Neck_2",
        "Head", "Jaw_Lower", "Fin_L", "Fin_R",
        "Tail_1", "Tail_2", "Tail_3", "Tail_4",
    ]

    def clear_pose():
        for b in pb:
            b.location = (0.0, 0.0, 0.0)
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int):
        for bn in anim_bones:
            pb[bn].keyframe_insert(data_path="rotation_euler", frame=frame)
            if bn == "Root":
                pb[bn].keyframe_insert(data_path="location", frame=frame)

    def make_action(name: str, length: int, pose_fn, step: int = 4):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        frames = list(range(0, length + 1, step))
        if frames[-1] != length:
            frames.append(length)
        for fr in frames:
            t = fr / float(length)
            clear_pose()
            pose_fn(pb, t)
            key_all(fr)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, act)
        strip.action_frame_start = 0
        strip.action_frame_end = length
        return act

    def pose_idle(p, t: float):
        # Hypnotic figure-8 marine serpent sway + flaring cheek gill-fins + rhythmic jaw snap!
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        p["Spine_1"].rotation_euler = (0.05 * s, 0.04 * c, 0.10 * s)
        p["Spine_2"].rotation_euler = (-0.06 * s, -0.05 * c, 0.12 * c)
        p["Spine_3"].rotation_euler = (0.06 * c, 0.04 * s, -0.14 * s)
        p["Neck_1"].rotation_euler = (-0.07 * s, 0.05 * c, -0.10 * c)
        p["Neck_2"].rotation_euler = (0.08 * s, -0.04 * c, 0.12 * s)
        p["Head"].rotation_euler = (-0.04 * s, 0.0, -0.08 * s)
        # Rhythmic predatory jaw snapping!
        p["Jaw_Lower"].rotation_euler = (-0.16 - 0.14 * max(0.0, s2), 0.0, 0.0)
        # Rhythmic gill-fin flaring!
        p["Fin_L"].rotation_euler = (0.0, 0.0, 0.16 * s)
        p["Fin_R"].rotation_euler = (0.0, 0.0, -0.16 * s)
        # Undulating serpentine tail wave
        p["Tail_1"].rotation_euler = (0.05 * s, 0.0, 0.18 * s)
        p["Tail_2"].rotation_euler = (-0.06 * c, 0.0, 0.24 * c)
        p["Tail_3"].rotation_euler = (0.07 * s, 0.0, -0.26 * s)
        p["Tail_4"].rotation_euler = (-0.08 * c, 0.0, -0.22 * c)

    def pose_attack(p, t: float):
        # 0..0.38: coil neck back tight with jaws opening wide!
        # 0.38..0.64: explosive forward fanged Sea-King LUNGE BITE snapping jaws SHUT!
        # 0.64..1.00: whip-recoil recovery with sweeping tail counterbalance!
        if t < 0.38:
            coil = math.sin((t / 0.38) * (math.pi * 0.5))
            lunge = 0.0
            bite_shut = 0.0
        elif t < 0.66:
            u = (t - 0.38) / 0.28
            coil = math.cos(u * (math.pi * 0.5))
            lunge = math.sin(u * (math.pi * 0.5))
            bite_shut = max(0.0, (u - 0.45) / 0.55)
        else:
            u = (t - 0.66) / 0.34
            coil = 0.0
            lunge = math.cos(u * (math.pi * 0.5))
            bite_shut = lunge * 0.5

        p["Spine_1"].rotation_euler = (-0.18 * coil + 0.22 * lunge, 0.0, 0.08 * coil)
        p["Spine_2"].rotation_euler = (-0.28 * coil + 0.32 * lunge, 0.0, -0.10 * coil)
        p["Spine_3"].rotation_euler = (-0.26 * coil + 0.34 * lunge, 0.0, 0.06 * lunge)
        p["Neck_1"].rotation_euler = (-0.24 * coil + 0.30 * lunge, 0.0, 0.0)
        p["Neck_2"].rotation_euler = (-0.12 * coil + 0.18 * lunge, 0.0, 0.0)
        p["Head"].rotation_euler = (0.28 * coil - 0.22 * lunge, 0.0, 0.0)
        # Open wide during coil & strike start, then SNAP SHUT on impact!
        jaw_open = 0.62 * coil + 0.52 * lunge * (1.0 - bite_shut) - 0.06 * bite_shut
        p["Jaw_Lower"].rotation_euler = (-jaw_open, 0.0, 0.0)
        # Cheek gill fins flare forward aggressively during bite!
        p["Fin_L"].rotation_euler = (0.0, 0.0, -0.25 * coil + 0.38 * lunge)
        p["Fin_R"].rotation_euler = (0.0, 0.0, 0.25 * coil - 0.38 * lunge)
        # Counterbalance tail whip
        p["Tail_1"].rotation_euler = (0.18 * coil - 0.24 * lunge, 0.0, -0.26 * coil + 0.32 * lunge)
        p["Tail_2"].rotation_euler = (0.22 * coil - 0.28 * lunge, 0.0, -0.34 * coil + 0.40 * lunge)
        p["Tail_3"].rotation_euler = (0.16 * lunge, 0.0, 0.36 * lunge)
        p["Tail_4"].rotation_euler = (-0.20 * lunge, 0.0, -0.30 * lunge)

    def pose_roar(p, t: float):
        # 0..0.24: dip coil -> 0.24..0.78: REAR HIGH out of the waves, spread cheek fins WIDE, jaws WIDE open roaring!
        dip = math.sin(min(1.0, t / 0.24) * math.pi) if t < 0.24 else 0.0
        roar = math.sin(min(1.0, max(0.0, (t - 0.16) / 0.82)) * math.pi)
        tremor = 0.03 * math.sin(t * math.tau * 5.0) * roar

        p["Spine_1"].rotation_euler = (0.10 * dip - 0.08 * roar, 0.0, tremor)
        p["Spine_2"].rotation_euler = (0.12 * dip - 0.10 * roar, 0.0, -tremor)
        p["Spine_3"].rotation_euler = (0.08 * dip - 0.08 * roar, 0.0, tremor)
        p["Neck_1"].rotation_euler = (0.10 * dip - 0.06 * roar, 0.0, 0.0)
        p["Neck_2"].rotation_euler = (-0.05 * roar, 0.0, 0.0)
        # Pitch snout proudly forward-and-up (~18 deg) so both glowing eyes & roaring fangs face the river!
        p["Head"].rotation_euler = (-0.08 * dip + 0.18 * roar + tremor, 0.0, 0.0)
        # Massive Episode 1 Sea King roar — Jaw flung WIDE open!
        p["Jaw_Lower"].rotation_euler = (-0.70 * roar - 0.06 * abs(tremor), 0.0, 0.0)
        # Spread golden-coral cheek gill fins WIDE forward-outward!
        p["Fin_L"].rotation_euler = (0.0, 0.0, 0.44 * roar)
        p["Fin_R"].rotation_euler = (0.0, 0.0, -0.44 * roar)
        # Dramatic arching coiled tail behind!
        p["Tail_1"].rotation_euler = (-0.16 * roar, 0.0, 0.26 * roar)
        p["Tail_2"].rotation_euler = (-0.20 * roar, 0.0, -0.30 * roar)
        p["Tail_3"].rotation_euler = (0.16 * roar, 0.0, 0.32 * roar)
        p["Tail_4"].rotation_euler = (0.20 * roar, 0.0, -0.26 * roar)

    make_action("idle", 48, pose_idle, step=4)
    make_action("attack", 26, pose_attack, step=3)
    make_action("roar", 34, pose_roar, step=3)

    # Clear active action so glTF NLA_TRACKS export emits ONLY the exact 3 clips!
    arm_obj.animation_data.action = None
    bpy.context.scene.frame_set(0)
    clear_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ---------------------------------------------------------------------------
# 6. Ground Snap, Metrics & 2-View Studio Contact Sheet Render (Low-RAM Cycles)
# ---------------------------------------------------------------------------
def snap_to_ground(mesh_objs: list[bpy.types.Object]) -> float:
    min_z = 1e9
    for o in mesh_objs:
        for v in o.data.vertices:
            wz = (o.matrix_world @ v.co).z
            if wz < min_z:
                min_z = wz
    if abs(min_z) > 1e-5:
        for o in mesh_objs:
            for v in o.data.vertices:
                v.co.z -= min_z
            o.data.update()
    return -min_z


def measure_scene(mesh_objs: list[bpy.types.Object]) -> dict:
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    total_tris = 0
    total_verts = 0
    for obj in mesh_objs:
        me = obj.data
        me.calc_loop_triangles()
        total_tris += len(me.loop_triangles)
        total_verts += len(me.vertices)
        for v in me.vertices:
            wc = obj.matrix_world @ v.co
            min_co.x = min(min_co.x, wc.x); max_co.x = max(max_co.x, wc.x)
            min_co.y = min(min_co.y, wc.y); max_co.y = max(max_co.y, wc.y)
            min_co.z = min(min_co.z, wc.z); max_co.z = max(max_co.z, wc.z)
    dims = max_co - min_co
    return {
        "meshes": len(mesh_objs),
        "verts": total_verts,
        "tris": total_tris,
        "min": (min_co.x, min_co.y, min_co.z),
        "max": (max_co.x, max_co.y, max_co.z),
        "dims": (dims.x, dims.y, dims.z),
    }


def render_contact_sheet(arm_obj: bpy.types.Object, out_png: Path) -> None:
    """Render a crisp 2-view studio contact sheet (Front 3/4 Idle + Action Roar Pose) with low RAM."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.cycles.samples = 18
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("_StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.04, 0.11, 0.18, 1.0)
        bg.inputs[1].default_value = 1.15

    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=4.2, depth=0.04, location=(0.0, 0.3, -0.02))
    floor = bpy.context.active_object
    floor.name = "_StudioFloor"
    fmat = make_pbr_mat("_FloorMat", "#0a2239", roughness=0.45)
    floor.data.materials.append(fmat)

    lights = [
        ("_Key", (-5.2, -7.2, 6.8), 2400.0, (1.0, 0.97, 0.92), 1.8),
        ("_Fill", (5.8, -5.2, 4.2), 1200.0, (0.72, 0.90, 1.0), 2.2),
        ("_Rim", (1.2, 6.8, 5.8), 2000.0, (0.52, 0.92, 1.0), 1.6),
        ("_Face", (-1.5, -5.0, 4.3), 550.0, (1.0, 0.96, 0.88), 1.0),
    ]
    for lname, loc, energy, col, rad in lights:
        ld = bpy.data.lights.new(lname, type="POINT")
        ld.energy = energy
        ld.color = col
        ld.shadow_soft_size = rad
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("_StudioCam")
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("_StudioCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def look_at(pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 36.0):
        cam_data.lens = lens
        cam_obj.location = Vector(pos)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    tmp1 = Path("/tmp/seaking_view1.png")
    tmp2 = Path("/tmp/seaking_view2.png")

    # View 1: Front 3/4 Hero View (Idle pose frame 10)
    arm_obj.animation_data.action = bpy.data.actions.get("idle")
    scene.frame_set(10)
    look_at((-4.6, -7.2, 3.0), (0.0, 0.25, 2.25), lens=36.0)
    scene.render.filepath = str(tmp1)
    bpy.ops.render.render(write_still=True)

    # View 2: Action Roar Pose View (Roar peak frame 20)
    arm_obj.animation_data.action = bpy.data.actions.get("roar")
    scene.frame_set(20)
    look_at((4.8, -6.8, 3.25), (0.0, 0.15, 2.45), lens=35.0)
    scene.render.filepath = str(tmp2)
    bpy.ops.render.render(write_still=True)

    # Stitch side-by-side 1280x640 contact sheet
    img1 = bpy.data.images.load(str(tmp1))
    img2 = bpy.data.images.load(str(tmp2))
    w, h = img1.size[0], img1.size[1]
    arr1 = np.array(img1.pixels[:], dtype=np.float32).reshape((h, w, 4))
    arr2 = np.array(img2.pixels[:], dtype=np.float32).reshape((h, w, 4))
    div = np.zeros((h, 4, 4), dtype=np.float32)
    div[:, :, 0:3] = 0.25
    div[:, :, 3] = 1.0
    combined = np.concatenate([arr1, div, arr2], axis=1)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    out_img = bpy.data.images.new("_ContactSheet", width=combined.shape[1], height=h, alpha=True)
    out_img.pixels.foreach_set(combined.ravel())
    out_img.filepath_raw = str(out_png)
    out_img.file_format = "PNG"
    out_img.save()

    for p in (tmp1, tmp2):
        if p.exists():
            p.unlink()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    tex = generate_seaking_textures()
    mats = build_materials(tex)

    parts: dict[str, bpy.types.Object] = {}
    parts.update(build_ocean_vortex_base(mats))
    body_res = build_serpent_body_and_tail(mats)
    body_pts = body_res.pop("body_pts")
    tail_pts = body_res.pop("tail_pts")
    body_split_counts = body_res.pop("body_split_counts")
    parts.update(body_res)
    parts.update(build_seaking_head_and_fins(mats))

    mesh_objs = list(parts.values())
    snap_to_ground(mesh_objs)

    arm_obj = build_seaking_armature_and_skin(parts, body_pts, tail_pts, body_split_counts)
    build_seaking_animations(arm_obj)

    metrics = measure_scene(mesh_objs)
    print(
        f"[LordOfCoast] BUILT: meshes={metrics['meshes']} verts={metrics['verts']} "
        f"tris={metrics['tris']} min={tuple(round(v, 3) for v in metrics['min'])} "
        f"max={tuple(round(v, 3) for v in metrics['max'])} "
        f"dims(X,Y,Z)={tuple(round(v, 3) for v in metrics['dims'])}",
        flush=True,
    )

    OUTPUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in mesh_objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_def_bones=False,
    )

    size_kb = OUTPUT_GLB.stat().st_size / 1024.0
    print(f"[LordOfCoast] EXPORTED GLB: {OUTPUT_GLB} ({size_kb:.1f} KB)", flush=True)

    render_contact_sheet(arm_obj, PREVIEW_PNG)
    print(f"[LordOfCoast] PREVIEW SAVED: {PREVIEW_PNG}", flush=True)


if __name__ == "__main__":
    main()
