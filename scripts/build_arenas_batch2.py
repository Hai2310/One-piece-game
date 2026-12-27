#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Blender 4.2 Anime Arena Sculptor (Batch 2: 6 Iconic One Piece Stages)
===========================================================================================

Sculpts 6 true anime/manga-faithful 3D backdrop arena setpieces (ZERO boxy primitives!)
and exports clean, game-ready `.glb` files into `public/models/arenas/`:

  1. egghead_labophase.glb     — Dr. Vegapunk Giant Split Egg-Head Dome + Island Clouds + Orbital Rings
  2. skypiea_shandora.glb      — Golden City of Shandora Belfry + Golden Bell + Giant Jack Beanstalk
  3. impel_down_inferno.glb    — Impel Down Lv.4 Blazing Hell Gothic Arches + Cauldron + Forged Chains
  4. whole_cake_mirror.glb     — Whole Cake Patisserie Chateau + Brûlée Baroque Mirrors + Macaron Arches
  5. grandline_pirate_cove.glb — Carved Limestone Sea Arch + Curved Pirate Galleon + Lighthouse + Palms
  6. shibuya_neo_crossing.glb  — Stylized Chamfered Neo-Shibuya + Monorail + Curved Holos + Cyber-Torii

Also renders a labeled 6-panel Cycles preview contact sheet from the exact in-game camera
angle `(0, -34, 14)` looking toward `(0, +45, 16)` (Blender Z-up coordinates) so every
silhouette, proportion, and clearance is visually verified.

Usage:
    /home/mhai/.local/bin/blender --background --python scripts/build_arenas_batch2.py
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Callable, Sequence

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------

PROJECT_ROOT = Path("/home/mhai/One piece game")
OUTPUT_DIR = PROJECT_ROOT / "public" / "models" / "arenas"
PREVIEW_OUT = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/arenas_batch2_preview.png"
)
TEMP_PANELS_DIR = PREVIEW_OUT.parent / "_batch2_panels"

MIN_CLEARANCE_RADIUS = 30.5  # Strictly outside 30m expanded 3v3 / Boss Raid combat ring
TARGET_MIN_TRIS = 3500
TARGET_MAX_TRIS = 8500


# ---------------------------------------------------------------------------
# Color & Material Helpers (Blender 4.2 Principled BSDF -> Three.js glTF PBR)
# ---------------------------------------------------------------------------

def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_anime_material(
    name: str,
    base_hex: str,
    *,
    roughness: float = 0.55,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    double_sided: bool = False,
) -> bpy.types.Material:
    """Create a vibrant Toei One Piece PBR material compatible with glTF 2.0 & Three.js."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided

    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")

    bsdf.inputs["Base Color"].default_value = hex_to_rgba(base_hex)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.55 if metallic < 0.2 else 0.78

    if emission_hex is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    else:
        bsdf.inputs["Emission Strength"].default_value = 0.0

    return mat


class Palette:
    """Ordered material list indexed cleanly by semantic name for a single arena."""

    def __init__(self) -> None:
        self.materials: list[bpy.types.Material] = []
        self.index: dict[str, int] = {}

    def add(
        self,
        key: str,
        base_hex: str,
        *,
        roughness: float = 0.55,
        metallic: float = 0.0,
        emission_hex: str | None = None,
        emission_strength: float = 0.0,
        double_sided: bool = False,
    ) -> int:
        idx = len(self.materials)
        mat = make_anime_material(
            key,
            base_hex,
            roughness=roughness,
            metallic=metallic,
            emission_hex=emission_hex,
            emission_strength=emission_strength,
            double_sided=double_sided,
        )
        self.materials.append(mat)
        self.index[key] = idx
        return idx

    def __getitem__(self, key: str) -> int:
        return self.index[key]


# ---------------------------------------------------------------------------
# Scene Cleanup & Mesh Finalization
# ---------------------------------------------------------------------------

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def finalize_bmesh_object(
    bm: bmesh.types.BMesh,
    name: str,
    palette: Palette,
) -> bpy.types.Object:
    """Clean normals, verify outward orientation, create Mesh object with materials."""
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    for mat in palette.materials:
        mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Core BMesh Anime Sculpting Toolkit (ZERO Boxy Primitives!)
# ---------------------------------------------------------------------------

def _safe_face(bm: bmesh.types.BMesh, verts: Sequence[bmesh.types.BMVert], mat_idx: int, smooth: bool) -> None:
    clean = []
    for v in verts:
        if not clean or clean[-1] != v:
            clean.append(v)
    if len(clean) >= 2 and clean[0] == clean[-1]:
        clean.pop()
    if len(clean) < 3:
        return
    try:
        f = bm.faces.new(clean)
        f.material_index = mat_idx
        f.smooth = smooth
    except ValueError:
        pass


def circle_profile(n: int, rx: float = 1.0, ry: float = 1.0, phase: float = 0.0) -> list[tuple[float, float]]:
    return [
        (rx * math.cos(phase + 2.0 * math.pi * i / n), ry * math.sin(phase + 2.0 * math.pi * i / n))
        for i in range(n)
    ]


def fluted_profile(n: int, r: float = 1.0, flute_amp: float = 0.12, flutes: int = 8) -> list[tuple[float, float]]:
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        rad = r * (1.0 + flute_amp * math.cos(flutes * a))
        pts.append((rad * math.cos(a), rad * math.sin(a)))
    return pts


def chamfered_rect_profile(w: float, d: float, chamfer: float = 0.25) -> list[tuple[float, float]]:
    """Stylized chamfered octagon (8 vertices) — crisp beveled anime silhouette, never a flat box."""
    hw, hd = w * 0.5, d * 0.5
    c = min(hw, hd) * chamfer
    return [
        (hw - c, -hd),
        (hw, -hd + c),
        (hw, hd - c),
        (hw - c, hd),
        (-hw + c, hd),
        (-hw, hd - c),
        (-hw, -hd + c),
        (-hw + c, -hd),
    ]


def pointed_arch_profile(w: float, h: float) -> list[tuple[float, float]]:
    """Beveled gothic rib cross-section."""
    hw, hh = w * 0.5, h * 0.5
    return [
        (0.0, hh),
        (hw * 0.72, hh * 0.45),
        (hw, -hh * 0.25),
        (hw * 0.55, -hh),
        (-hw * 0.55, -hh),
        (-hw, -hh * 0.25),
        (-hw * 0.72, hh * 0.45),
    ]


def add_lofted_tube(
    bm: bmesh.types.BMesh,
    points: Sequence[Vector],
    profile: Sequence[tuple[float, float]],
    *,
    scales: Sequence[float] | Sequence[tuple[float, float]] | None = None,
    twist_angles: Sequence[float] | None = None,
    mat_idx: int = 0,
    smooth: bool = True,
    cap_start: bool = True,
    cap_end: bool = True,
    closed_loop: bool = False,
) -> None:
    """
    Sweep an arbitrary 2D profile along a 3D spline using parallel transport (Bishop frames)
    so curved tubes, vines, chains, arches, horns, and rails never twist-pinch!
    """
    n_pts = len(points)
    if n_pts < 2:
        return
    m = len(profile)

    tangents: list[Vector] = []
    for i in range(n_pts):
        if closed_loop:
            t = points[(i + 1) % n_pts] - points[(i - 1) % n_pts]
        elif i == 0:
            t = points[1] - points[0]
        elif i == n_pts - 1:
            t = points[-1] - points[-2]
        else:
            t = points[i + 1] - points[i - 1]
        if t.length < 1e-6:
            t = Vector((0.0, 0.0, 1.0))
        else:
            t.normalize()
        tangents.append(t)

    t0 = tangents[0]
    up = Vector((0.0, 0.0, 1.0)) if abs(t0.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    normal = t0.cross(up).normalized()
    binormal = t0.cross(normal).normalized()

    frames: list[tuple[Vector, Vector]] = [(normal, binormal)]
    for i in range(1, n_pts):
        t_prev = tangents[i - 1]
        t_cur = tangents[i]
        axis = t_prev.cross(t_cur)
        if axis.length > 1e-6:
            dot = max(-1.0, min(1.0, t_prev.dot(t_cur)))
            angle = math.acos(dot)
            rot = Matrix.Rotation(angle, 3, axis.normalized())
            normal = (rot @ normal).normalized()
            binormal = t_cur.cross(normal).normalized()
        frames.append((normal, binormal))

    rings: list[list[bmesh.types.BMVert]] = []
    for i in range(n_pts):
        p = points[i]
        n_vec, b_vec = frames[i]
        if scales is None:
            sx, sy = 1.0, 1.0
        else:
            sc = scales[i]
            if isinstance(sc, (tuple, list)):
                sx, sy = float(sc[0]), float(sc[1])
            else:
                sx = sy = float(sc)

        tw = twist_angles[i] if twist_angles is not None else 0.0
        ct, st = math.cos(tw), math.sin(tw)

        ring: list[bmesh.types.BMVert] = []
        for px, py in profile:
            rx = px * sx
            ry = py * sy
            ux = rx * ct - ry * st
            uy = rx * st + ry * ct
            pos = p + n_vec * ux + b_vec * uy
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    seg_count = n_pts if closed_loop else n_pts - 1
    for i in range(seg_count):
        r0 = rings[i]
        r1 = rings[(i + 1) % n_pts]
        for j in range(m):
            jn = (j + 1) % m
            _safe_face(bm, (r0[j], r0[jn], r1[jn], r1[j]), mat_idx, smooth)

    if not closed_loop:
        if cap_start:
            _safe_face(bm, list(reversed(rings[0])), mat_idx, smooth=False)
        if cap_end:
            _safe_face(bm, rings[-1], mat_idx, smooth=False)


def add_lathe(
    bm: bmesh.types.BMesh,
    center: Vector,
    rz_profile: Sequence[tuple[float, float]],
    *,
    segs: int = 20,
    mat_idx: int = 0,
    smooth: bool = True,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    scale_xy: tuple[float, float] = (1.0, 1.0),
    warp_fn: Callable[[float, float, float], tuple[float, float, float]] | None = None,
    cap_bottom: bool = True,
    cap_top: bool = True,
) -> None:
    """Revolve an (r, z) silhouette curve into a sculpted 3D surface of revolution."""
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    sx, sy = scale_xy
    rings: list[list[bmesh.types.BMVert]] = []

    for r_base, z_base in rz_profile:
        if r_base < 1e-4:
            local = Vector((0.0, 0.0, z_base))
            v = bm.verts.new(center + (rot_m @ local))
            rings.append([v])
        else:
            ring: list[bmesh.types.BMVert] = []
            for s in range(segs):
                ang = 2.0 * math.pi * s / segs
                r = r_base
                z = z_base
                if warp_fn is not None:
                    r, z, ang = warp_fn(ang, r, z)
                local = Vector((r * sx * math.cos(ang), r * sy * math.sin(ang), z))
                ring.append(bm.verts.new(center + (rot_m @ local)))
            rings.append(ring)

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        if len(r0) == 1 and len(r1) == 1:
            continue
        elif len(r0) == 1:
            pole = r0[0]
            for s in range(segs):
                sn = (s + 1) % segs
                _safe_face(bm, (pole, r1[sn], r1[s]), mat_idx, smooth)
        elif len(r1) == 1:
            pole = r1[0]
            for s in range(segs):
                sn = (s + 1) % segs
                _safe_face(bm, (r0[s], r0[sn], pole), mat_idx, smooth)
        else:
            for s in range(segs):
                sn = (s + 1) % segs
                _safe_face(bm, (r0[s], r0[sn], r1[sn], r1[s]), mat_idx, smooth)

    if cap_bottom and len(rings[0]) > 1:
        _safe_face(bm, list(reversed(rings[0])), mat_idx, smooth=False)
    if cap_top and len(rings[-1]) > 1:
        _safe_face(bm, rings[-1], mat_idx, smooth=False)


def add_sculpted_cloud_puff(
    bm: bmesh.types.BMesh,
    center: Vector,
    rx: float,
    ry: float,
    rz: float,
    *,
    segs_u: int = 10,
    segs_v: int = 5,
    flat_bottom: float = 0.55,
    seed: int = 0,
    mat_idx: int = 0,
) -> None:
    """Sculpted Oda/Toei anime cumulus puff with undulating billowing domes & softly flattened base."""
    rings: list[list[bmesh.types.BMVert]] = []
    p1 = seed * 1.73 + 0.4
    p2 = seed * 2.91 + 1.1

    def puff_pos(u: float, v: float) -> Vector:
        cv = math.cos(v)
        sv = math.sin(v)
        upper_w = max(0.0, sv + 0.35)
        billow = 1.0 + 0.14 * upper_w * math.sin(3.0 * u + p1) + 0.08 * math.cos(5.0 * u - p2) * cv
        x = rx * cv * math.cos(u) * billow
        y = ry * cv * math.sin(u) * billow
        z = rz * sv * (flat_bottom if sv < 0.0 else (1.0 + 0.10 * math.sin(2.0 * u + p2) * cv))
        return center + Vector((x, y, z))

    v_bot = bm.verts.new(center + Vector((0.0, 0.0, -rz * flat_bottom)))
    v_top = bm.verts.new(center + Vector((0.0, 0.0, rz * 1.05)))

    for iv in range(1, segs_v):
        lat = -0.5 * math.pi + math.pi * iv / segs_v
        ring = [bm.verts.new(puff_pos(2.0 * math.pi * iu / segs_u, lat)) for iu in range(segs_u)]
        rings.append(ring)

    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        _safe_face(bm, (v_bot, rings[0][iun], rings[0][iu]), mat_idx, smooth=True)
    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            _safe_face(bm, (r0[iu], r0[iun], r1[iun], r1[iu]), mat_idx, smooth=True)
    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        _safe_face(bm, (rings[-1][iu], rings[-1][iun], v_top), mat_idx, smooth=True)


def add_sculpted_rock(
    bm: bmesh.types.BMesh,
    base_center: Vector,
    rx: float,
    ry: float,
    height: float,
    *,
    segs_u: int = 12,
    segs_v: int = 7,
    taper_top: float = 0.28,
    strata: float = 0.14,
    jagged: float = 0.22,
    lean: tuple[float, float] = (0.0, 0.0),
    flat_top: bool = False,
    seed: int = 0,
    mat_idx: int = 0,
    cap_mat_idx: int | None = None,
    smooth: bool = False,
) -> None:
    """
    Anime/manga sculpted geological cliff, limestone sea-stack, or obsidian volcanic fang.
    Horizontal strata ridges + angular vertical crags + organic lean + optional lush grass cap!
    """
    rings: list[list[bmesh.types.BMVert]] = []
    s1 = seed * 1.37 + 0.5
    s2 = seed * 2.71 + 1.9
    lx, ly = lean

    for iv in range(segs_v + 1):
        t = iv / segs_v
        if flat_top:
            rad_t = 1.0 - (1.0 - taper_top) * (t ** 1.25)
        else:
            rad_t = (1.0 - t) ** 0.72 * (1.0 - taper_top) + taper_top * (1.0 - t * 0.85)
        # Geological horizontal strata ledges
        strata_mod = 1.0 + strata * math.sin(t * math.pi * 6.0 + s1)
        z = height * t
        cx = base_center.x + lx * (t ** 1.4)
        cy = base_center.y + ly * (t ** 1.4)

        ring: list[bmesh.types.BMVert] = []
        for iu in range(segs_u):
            ang = 2.0 * math.pi * iu / segs_u
            crag = (
                1.0
                + jagged * math.sin(3.0 * ang + s1 + t * 2.2)
                + (jagged * 0.55) * math.cos(5.0 * ang - s2 - t * 3.1)
            )
            r_x = rx * rad_t * strata_mod * crag
            r_y = ry * rad_t * strata_mod * crag
            ring.append(bm.verts.new(Vector((cx + r_x * math.cos(ang), cy + r_y * math.sin(ang), base_center.z + z))))
        rings.append(ring)

    for iv in range(segs_v):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            _safe_face(bm, (r0[iu], r0[iun], r1[iun], r1[iu]), mat_idx, smooth=smooth)

    _safe_face(bm, list(reversed(rings[0])), mat_idx, smooth=False)

    if flat_top:
        top_mat = cap_mat_idx if cap_mat_idx is not None else mat_idx
        top_center = bm.verts.new(
            Vector((base_center.x + lx, base_center.y + ly, base_center.z + height * 1.06))
        )
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            _safe_face(bm, (rings[-1][iu], rings[-1][iun], top_center), top_mat, smooth=True)
    else:
        apex = bm.verts.new(
            Vector((base_center.x + lx * 1.05, base_center.y + ly * 1.05, base_center.z + height * 1.12))
        )
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            _safe_face(bm, (rings[-1][iu], rings[-1][iun], apex), mat_idx, smooth=smooth)


def add_curved_arch(
    bm: bmesh.types.BMesh,
    p_left: Vector,
    p_right: Vector,
    apex_height: float,
    profile: Sequence[tuple[float, float]],
    *,
    segs: int = 16,
    scale_fn: Callable[[float], float] | None = None,
    pointed: float = 0.0,
    mat_idx: int = 0,
    smooth: bool = True,
) -> None:
    """Build a smooth semicircular or pointed gothic arch between p_left and p_right."""
    pts: list[Vector] = []
    scales: list[float] = []
    mid = (p_left + p_right) * 0.5
    half_vec = (p_right - p_left) * 0.5
    for i in range(segs + 1):
        t = i / segs
        ang = math.pi * (1.0 - t)
        x_factor = math.cos(ang)
        y_arch = math.sin(ang)
        if pointed > 0.0:
            y_arch = y_arch * (1.0 - pointed) + (1.0 - abs(2.0 * t - 1.0)) ** 0.85 * pointed
        p = mid + half_vec * x_factor + Vector((0.0, 0.0, apex_height * y_arch))
        pts.append(p)
        scales.append(scale_fn(t) if scale_fn else 1.0)
    add_lofted_tube(bm, pts, profile, scales=scales, mat_idx=mat_idx, smooth=smooth)


def add_forged_chain_catenary(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    sag: float,
    link_count: int,
    *,
    link_len: float = 2.6,
    link_width: float = 1.15,
    tube_rad: float = 0.30,
    mat_idx: int = 0,
) -> None:
    """True interlocking 3D forged iron chain links alternating 90° along a catenary curve!"""
    tube_prof = circle_profile(5, tube_rad, tube_rad)

    def cat_pt(t: float) -> Vector:
        base = p0.lerp(p1, t)
        base.z -= 4.0 * sag * t * (1.0 - t)
        return base

    hl = link_len * 0.5
    hw = link_width * 0.5
    loop_local: list[Vector] = []
    for a_deg in (-60, -20, 20, 60):
        a = math.radians(a_deg)
        loop_local.append(Vector((hl * 0.48 + hw * math.cos(a), hw * math.sin(a), 0.0)))
    for a_deg in (120, 160, 200, 240):
        a = math.radians(a_deg)
        loop_local.append(Vector((-hl * 0.48 + hw * math.cos(a), hw * math.sin(a), 0.0)))

    for i in range(link_count):
        t = (i + 0.5) / link_count
        c = cat_pt(t)
        tang = (cat_pt(min(1.0, t + 0.02)) - cat_pt(max(0.0, t - 0.02))).normalized()
        up = Vector((0.0, 0.0, 1.0)) if abs(tang.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        side = tang.cross(up).normalized()
        ortho = tang.cross(side).normalized()
        if i % 2 == 1:
            side, ortho = ortho, -side

        world_pts = [c + tang * lp.x + side * lp.y + ortho * lp.z for lp in loop_local]
        add_lofted_tube(
            bm,
            world_pts,
            tube_prof,
            mat_idx=mat_idx,
            smooth=True,
            cap_start=False,
            cap_end=False,
            closed_loop=True,
        )


def add_curved_ribbon(
    bm: bmesh.types.BMesh,
    grid_rows: list[list[Vector]],
    *,
    mat_idx: int = 0,
    smooth: bool = True,
) -> None:
    """Create a curved sculpted quad surface (billowing sails, banners, leaves, magma streams)."""
    v_grid = [[bm.verts.new(p) for p in row] for row in grid_rows]
    for r in range(len(v_grid) - 1):
        for c in range(len(v_grid[r]) - 1):
            _safe_face(
                bm,
                (v_grid[r][c], v_grid[r][c + 1], v_grid[r + 1][c + 1], v_grid[r + 1][c]),
                mat_idx,
                smooth,
            )


def add_curved_slab(
    bm: bmesh.types.BMesh,
    center: Vector,
    rot_euler: tuple[float, float, float],
    width: float,
    height: float,
    thickness: float,
    *,
    curve_angle: float = 0.0,
    segs_x: int = 6,
    mat_front: int = 0,
    mat_back: int | None = None,
    smooth: bool = True,
) -> None:
    """Curved or beveled floating screen / billboard / architectural fin with clean real thickness."""
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    mb = mat_back if mat_back is not None else mat_front
    front_top, front_bot, back_top, back_bot = [], [], [], []
    ht = thickness * 0.5
    hh = height * 0.5

    for i in range(segs_x + 1):
        u = (i / segs_x) - 0.5
        if abs(curve_angle) > 1e-4:
            rad = width / curve_angle
            ang = u * curve_angle
            cx = rad * math.sin(ang)
            cy = rad * (math.cos(ang) - 1.0)
            nx = math.sin(ang)
            ny = math.cos(ang)
        else:
            cx, cy = u * width, 0.0
            nx, ny = 0.0, 1.0

        p_ft = center + (rot_m @ Vector((cx - nx * ht, cy - ny * ht, hh)))
        p_fb = center + (rot_m @ Vector((cx - nx * ht, cy - ny * ht, -hh)))
        p_bt = center + (rot_m @ Vector((cx + nx * ht, cy + ny * ht, hh)))
        p_bb = center + (rot_m @ Vector((cx + nx * ht, cy + ny * ht, -hh)))
        front_top.append(bm.verts.new(p_ft))
        front_bot.append(bm.verts.new(p_fb))
        back_top.append(bm.verts.new(p_bt))
        back_bot.append(bm.verts.new(p_bb))

    for i in range(segs_x):
        _safe_face(bm, (front_bot[i], front_bot[i + 1], front_top[i + 1], front_top[i]), mat_front, smooth)
        _safe_face(bm, (back_bot[i + 1], back_bot[i], back_top[i], back_top[i + 1]), mb, smooth)
        _safe_face(bm, (front_top[i], front_top[i + 1], back_top[i + 1], back_top[i]), mb, False)
        _safe_face(bm, (back_bot[i], back_bot[i + 1], front_bot[i + 1], front_bot[i]), mb, False)

    _safe_face(bm, (back_bot[0], front_bot[0], front_top[0], back_top[0]), mb, False)
    _safe_face(bm, (front_bot[-1], back_bot[-1], back_top[-1], front_top[-1]), mb, False)


# ---------------------------------------------------------------------------
# Stage 1: EGGHEAD LABOPHASE (Dr. Vegapunk Giant Split Egg-Head Dome)
# ---------------------------------------------------------------------------

def build_egghead_labophase() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_egg_white = pal.add("Egghead_PearlWhite", "#f4f8ff", roughness=0.22, metallic=0.08)
    m_egg_trim = pal.add("Egghead_SlateTech", "#334b6e", roughness=0.34, metallic=0.48)
    m_cloud_top = pal.add("Egghead_IslandCloud", "#eef6ff", roughness=0.84)
    m_cloud_shade = pal.add("Egghead_CloudShadow", "#b7dcff", roughness=0.86)
    m_cyan_glow = pal.add(
        "Egghead_CyanCore", "#22d3ee", roughness=0.16, emission_hex="#00e5ff", emission_strength=2.6
    )
    m_magenta_glow = pal.add(
        "Egghead_MagentaNeon", "#f472b6", roughness=0.18, emission_hex="#ec4899", emission_strength=2.3
    )
    m_gold_glow = pal.add(
        "Egghead_AtomicGold", "#facc15", roughness=0.22, metallic=0.68, emission_hex="#fbbf24", emission_strength=1.5
    )
    m_glass = pal.add("Egghead_CyberGlass", "#196191", roughness=0.12, metallic=0.58)
    m_rock_island = pal.add("Egghead_SkyCliff", "#8b6d5c", roughness=0.82)
    m_grass = pal.add("Egghead_BioGrass", "#4ade80", roughness=0.72)

    bm = bmesh.new()

    # 1. Sculpted Billowing Island Cloud Strata curving across north horizon (R >= 34m)
    cloud_specs = [
        ((0.0, 50.5, 4.8), 18.0, 11.0, 8.0, m_cloud_top),
        ((-12.5, 48.0, 3.6), 11.5, 8.5, 6.6, m_cloud_top),
        ((12.5, 48.0, 3.6), 11.5, 8.5, 6.6, m_cloud_top),
        ((-6.5, 44.0, 1.8), 9.0, 6.5, 5.0, m_cloud_shade),
        ((6.5, 44.0, 1.6), 9.0, 6.5, 5.0, m_cloud_shade),
        ((0.0, 42.5, 1.2), 10.0, 6.0, 4.6, m_cloud_top),
        ((-23.5, 44.0, 2.5), 10.5, 7.5, 5.5, m_cloud_top),
        ((23.5, 44.0, 2.5), 10.5, 7.5, 5.5, m_cloud_top),
        ((-34.5, 36.0, 3.0), 11.0, 8.5, 6.2, m_cloud_top),
        ((34.5, 35.0, 3.0), 11.0, 8.5, 6.2, m_cloud_top),
        ((-42.5, 28.0, 1.0), 9.0, 7.0, 5.0, m_cloud_shade),
        ((42.5, 28.0, 1.0), 9.0, 7.0, 5.0, m_cloud_shade),
        ((-24.0, 58.0, 14.0), 11.0, 7.0, 6.2, m_cloud_top),
        ((25.0, 58.0, 15.0), 11.5, 7.2, 6.4, m_cloud_top),
    ]
    for idx, (pos, rx, ry, rz, mat_i) in enumerate(cloud_specs):
        add_sculpted_cloud_puff(bm, Vector(pos), rx, ry, rz, segs_u=9, segs_v=5, seed=idx + 1, mat_idx=mat_i)

    # 2. HERO: Dr. Vegapunk Giant Split Egg-Head Dome (TRUE smooth rounded ovoid dome!)
    egg_c = Vector((0.0, 50.5, 9.0))
    egg_h = 31.5
    egg_rx = 13.6

    # Stepped circular Labophase floating collar deck at base of the Egg
    collar_prof = [
        (0.0, -0.8),
        (14.8, -0.2),
        (16.4, 1.3),
        (16.2, 2.6),
        (14.6, 3.3),
        (13.2, 3.5),
    ]
    add_lathe(bm, egg_c, collar_prof, segs=22, mat_idx=m_egg_trim, smooth=True)
    add_lathe(
        bm,
        egg_c + Vector((0.0, 0.0, 1.5)),
        [(16.4, -0.35), (16.65, 0.0), (16.4, 0.35)],
        segs=22,
        mat_idx=m_cyan_glow,
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )

    def egg_rad_from_z(z: float) -> float:
        """True mathematical ovoid egg curve — plump lower belly & SILKY ROUNDED domed top (no pointy cone!)."""
        u = max(-0.995, min(0.995, (2.0 * z / egg_h) - 1.0))  # -1 at bottom, +1 at rounded apex
        sphere_r = math.sqrt(max(0.0, 1.0 - u * u))
        # Subtle ovoid narrowing at top hemisphere while keeping smooth hemispherical tangent at u -> 1
        ovoid = 1.0 - 0.14 * u
        return egg_rx * sphere_r * ovoid

    def split_cut_z(ang: float) -> float:
        diag = 2.4 * math.cos(ang + 0.25)
        zig = 1.35 * math.sin(6.0 * ang) + 0.55 * math.cos(12.0 * ang)
        return 16.0 + diag + zig

    egg_segs = 26
    # Lower Egg Basin (Z = 2.6 -> jagged split rim)
    lower_rings: list[list[bmesh.types.BMVert]] = []
    lower_inner_rings: list[list[bmesh.types.BMVert]] = []
    n_lo = 6
    for iv in range(n_lo + 1):
        frac = iv / n_lo
        ring_out = []
        ring_in = []
        for s in range(egg_segs):
            ang = 2.0 * math.pi * s / egg_segs
            z_max = split_cut_z(ang)
            z_cur = 2.6 + (z_max - 2.6) * frac
            rad = egg_rad_from_z(z_cur)
            ring_out.append(bm.verts.new(egg_c + Vector((rad * math.cos(ang), rad * math.sin(ang), z_cur))))
            if iv >= n_lo - 1:
                r_in = max(1.0, rad - 1.15)
                ring_in.append(bm.verts.new(egg_c + Vector((r_in * math.cos(ang), r_in * math.sin(ang), z_cur - 0.1))))
        lower_rings.append(ring_out)
        if iv >= n_lo - 1:
            lower_inner_rings.append(ring_in)

    for iv in range(n_lo):
        r0, r1 = lower_rings[iv], lower_rings[iv + 1]
        for s in range(egg_segs):
            sn = (s + 1) % egg_segs
            _safe_face(bm, (r0[s], r0[sn], r1[sn], r1[s]), m_egg_white, smooth=True)
    for s in range(egg_segs):
        sn = (s + 1) % egg_segs
        _safe_face(bm, (lower_rings[-1][s], lower_rings[-1][sn], lower_inner_rings[-1][sn], lower_inner_rings[-1][s]), m_cyan_glow, smooth=False)
        _safe_face(bm, (lower_inner_rings[-1][s], lower_inner_rings[-1][sn], lower_inner_rings[0][sn], lower_inner_rings[0][s]), m_egg_trim, smooth=True)

    # Upper Split Eggshell Cap (cosine-spaced rings near apex so dome crown is lush & rounded!)
    cap_offset = Vector((1.1, 0.4, 3.3))
    cap_rot = Euler((0.06, -0.14, 0.0), "XYZ").to_matrix().to_4x4()
    upper_rings: list[list[bmesh.types.BMVert]] = []
    upper_rim_in: list[bmesh.types.BMVert] = []
    # Cosine-clustered upper dome fractions -> smooth spherical curvature right over the top!
    hi_fracs = [0.0, 0.24, 0.48, 0.69, 0.85, 0.94, 0.985]
    for iv, frac in enumerate(hi_fracs):
        ring = []
        for s in range(egg_segs):
            ang = 2.0 * math.pi * s / egg_segs
            z_min = split_cut_z(ang)
            z_cur = z_min + (egg_h - z_min) * frac
            rad = egg_rad_from_z(z_cur)
            local = Vector((rad * math.cos(ang), rad * math.sin(ang), z_cur))
            ring.append(bm.verts.new(egg_c + cap_offset + (cap_rot @ local)))
            if iv == 0:
                r_in = max(1.0, rad - 1.15)
                loc_in = Vector((r_in * math.cos(ang), r_in * math.sin(ang), z_cur + 0.15))
                upper_rim_in.append(bm.verts.new(egg_c + cap_offset + (cap_rot @ loc_in)))
        upper_rings.append(ring)

    cap_apex = bm.verts.new(egg_c + cap_offset + (cap_rot @ Vector((0.0, 0.0, egg_h))))
    for iv in range(len(upper_rings) - 1):
        r0, r1 = upper_rings[iv], upper_rings[iv + 1]
        for s in range(egg_segs):
            sn = (s + 1) % egg_segs
            _safe_face(bm, (r0[s], r0[sn], r1[sn], r1[s]), m_egg_white, smooth=True)
    for s in range(egg_segs):
        sn = (s + 1) % egg_segs
        _safe_face(bm, (upper_rings[-1][s], upper_rings[-1][sn], cap_apex), m_egg_white, smooth=True)
        _safe_face(bm, (upper_rim_in[s], upper_rim_in[sn], upper_rings[0][sn], upper_rings[0][s]), m_cyan_glow, smooth=False)

    # Glowing Cyan-Turquoise Orbital Energy Core inside the Split Egg
    core_c = egg_c + Vector((0.3, 0.0, 18.2))
    core_prof = [(5.9 * math.sin(math.pi * i / 10), 5.9 * math.cos(math.pi * i / 10)) for i in range(11)]
    add_lathe(bm, core_c, list(reversed(core_prof)), segs=18, mat_idx=m_cyan_glow, smooth=True, cap_bottom=False, cap_top=False)

    # Sleek Arched Neon Structural Dome Ribs hugging the Eggshell (cyan & magenta, honoring map_egghead_island.jpg!)
    rib_prof = circle_profile(6, 0.52, 0.52)
    for k, rib_ang in enumerate((-2.35, -1.68, -0.95, -0.35)):
        rib_pts = []
        for iv in range(9):
            z = 2.8 + 12.2 * (iv / 8.0)
            r = egg_rad_from_z(z) + 0.50
            rib_pts.append(egg_c + Vector((r * math.cos(rib_ang), r * math.sin(rib_ang), z)))
        add_lofted_tube(
            bm,
            rib_pts,
            rib_prof,
            mat_idx=m_magenta_glow if k % 2 == 0 else m_cyan_glow,
            smooth=True,
        )

    # 3. Tilted Glowing Cyan-Gold Atomic Orbital Rings circling the Split Egg
    def add_orbital_ring(radius_x: float, radius_y: float, rot: tuple[float, float, float], tube_r: float, mat_i: int) -> None:
        rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
        ring_pts = [
            core_c + (rot_m @ Vector((radius_x * math.cos(2.0 * math.pi * i / 26), radius_y * math.sin(2.0 * math.pi * i / 26), 0.0)))
            for i in range(26)
        ]
        add_lofted_tube(
            bm,
            ring_pts,
            circle_profile(6, tube_r, tube_r * 0.65),
            mat_idx=mat_i,
            smooth=True,
            closed_loop=True,
        )
        for node_ang in (0.35, math.pi + 0.35):
            nc = core_c + (rot_m @ Vector((radius_x * math.cos(node_ang), radius_y * math.sin(node_ang), 0.0)))
            np_prof = [(1.25 * math.sin(math.pi * j / 6), 1.25 * math.cos(math.pi * j / 6)) for j in range(7)]
            add_lathe(bm, nc, list(reversed(np_prof)), segs=10, mat_idx=m_gold_glow, smooth=True, cap_bottom=False, cap_top=False)

    add_orbital_ring(21.5, 16.5, (0.48, 0.36, 0.15), 0.42, m_cyan_glow)
    add_orbital_ring(19.5, 15.5, (-0.42, -0.44, -0.2), 0.38, m_gold_glow)

    # 4. Rounded Retro-Futuristic Labophase Dome Towers (true rounded hemispherical domes, NOT pointed rockets!)
    def add_labophase_tower(base: Vector, radius: float, height: float, antenna_h: float) -> None:
        add_sculpted_rock(
            bm,
            base + Vector((0.0, 0.0, -7.5)),
            radius * 1.45,
            radius * 1.35,
            7.8,
            segs_u=9,
            segs_v=4,
            taper_top=1.05,
            jagged=0.18,
            flat_top=True,
            seed=int(abs(base.x)),
            mat_idx=m_rock_island,
            cap_mat_idx=m_grass,
        )
        # Stepped white terrace base collar
        t_prof = [
            (radius * 1.56, 0.0),
            (radius * 1.58, 0.9),
            (radius * 1.38, 1.3),
            (radius * 1.25, 2.2),
            (radius * 1.02, 2.5),
        ]
        add_lathe(bm, base, t_prof, segs=16, mat_idx=m_egg_white, smooth=True)
        add_lathe(
            bm,
            base + Vector((0.0, 0.0, 0.45)),
            [(radius * 1.58, -0.22), (radius * 1.66, 0.0), (radius * 1.58, 0.22)],
            segs=16,
            mat_idx=m_cyan_glow,
            smooth=True,
            cap_bottom=False,
            cap_top=False,
        )
        # Smooth Retro-Futuristic Cylinder + True Hemispherical Dome Cap (matching map_egghead_island.jpg!)
        h_body = height * 0.72
        dome_r = radius * 0.90
        body_prof = [
            (radius * 1.0, 2.4),
            (radius * 0.97, h_body * 0.48),
            (radius * 0.93, h_body * 0.68),
            (radius * 0.91, h_body),
            (dome_r * math.cos(0.32), h_body + dome_r * math.sin(0.32)),
            (dome_r * math.cos(0.68), h_body + dome_r * math.sin(0.68)),
            (dome_r * math.cos(1.05), h_body + dome_r * math.sin(1.05)),
            (dome_r * math.cos(1.36), h_body + dome_r * math.sin(1.36)),
            (0.0, h_body + dome_r),
        ]
        add_lathe(bm, base, body_prof, segs=16, mat_idx=m_egg_white, smooth=True, cap_top=False)
        # Panoramic cyan-glass visor band + sleek slate horizon collar
        visor_prof = [
            (radius * 0.95, h_body * 0.72),
            (radius * 0.98, h_body * 0.75),
            (radius * 0.98, h_body * 0.90),
            (radius * 0.95, h_body * 0.93),
        ]
        add_lathe(bm, base, visor_prof, segs=16, mat_idx=m_glass, smooth=True, cap_bottom=False, cap_top=False)
        add_lathe(
            bm,
            base + Vector((0.0, 0.0, h_body * 0.48)),
            [(radius * 0.98, -0.26), (radius * 1.03, 0.0), (radius * 0.98, 0.26)],
            segs=16,
            mat_idx=m_egg_trim,
            smooth=True,
            cap_bottom=False,
            cap_top=False,
        )
        # Twin retro-futuristic dome antennas
        ant_z = h_body + dome_r - 0.2
        ant_prof = [(radius * 0.09, ant_z), (radius * 0.035, ant_z + antenna_h * 0.8), (0.0, ant_z + antenna_h)]
        add_lathe(bm, base, ant_prof, segs=6, mat_idx=m_egg_trim, smooth=True, cap_top=False)

    add_labophase_tower(Vector((-32.0, 36.0, 5.5)), 5.4, 23.0, 5.2)
    add_labophase_tower(Vector((33.0, 35.0, 6.0)), 5.2, 24.5, 5.6)
    add_labophase_tower(Vector((-42.5, 45.0, 4.0)), 4.0, 16.5, 4.0)
    add_labophase_tower(Vector((43.0, 44.0, 4.5)), 4.2, 17.8, 4.4)

    # 5. Sleek Curved Futuristic Monorail Tubes & Glowing Energy Bridges
    def add_monorail_tube(p0: Vector, p1: Vector, arch_z: float, curve_y: float) -> None:
        pts = [
            p0.lerp(p1, i / 10) + Vector((0.0, curve_y * math.sin(math.pi * i / 10), arch_z * math.sin(math.pi * i / 10)))
            for i in range(11)
        ]
        add_lofted_tube(bm, pts, circle_profile(8, 1.35, 0.82), mat_idx=m_egg_white, smooth=True)
        add_lofted_tube(
            bm,
            [p + Vector((0.0, 0.0, -0.82)) for p in pts],
            circle_profile(5, 0.42, 0.28),
            mat_idx=m_magenta_glow,
            smooth=True,
        )

    add_monorail_tube(Vector((-30.0, 35.5, 9.5)), Vector((-13.5, 48.0, 11.2)), 3.4, -3.5)
    add_monorail_tube(Vector((31.0, 34.5, 10.0)), Vector((13.5, 48.0, 11.2)), 3.6, -3.5)

    # 6. Floating Holographic Concentric Data Rings
    for hc, hrot, r1, r2, m1, m2 in [
        (Vector((-24.0, 44.0, 32.0)), (1.35, 0.25, 0.4), 5.6, 3.6, m_cyan_glow, m_magenta_glow),
        (Vector((25.0, 44.0, 31.0)), (1.30, -0.28, -0.35), 5.2, 3.3, m_magenta_glow, m_cyan_glow),
    ]:
        rm = Euler(hrot, "XYZ").to_matrix().to_4x4()
        for rr, mi in ((r1, m1), (r2, m2)):
            rpts = [hc + (rm @ Vector((rr * math.cos(2.0 * math.pi * i / 18), rr * math.sin(2.0 * math.pi * i / 18), 0.0))) for i in range(18)]
            add_lofted_tube(bm, rpts, circle_profile(5, 0.24, 0.24), mat_idx=mi, smooth=True, closed_loop=True)

    obj = finalize_bmesh_object(bm, "egghead_labophase", pal)
    meta = {
        "title": "1. Egghead Labophase",
        "sky_top": "#0ea5e9",
        "sky_horizon": "#bae6fd",
        "sun_color": "#fff8e7",
        "sun_energy": 3.8,
        "rim_color": "#38bdf8",
        "deck_color": "#e0f2fe",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Stage 2: SKYPIEA SHANDORA (Golden Bell Belfry + Giant Jack Beanstalk + Sea of Clouds)
# ---------------------------------------------------------------------------

def build_skypiea_shandora() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_gold_bright = pal.add(
        "Shandora_PureGold", "#facc15", roughness=0.22, metallic=0.88, emission_hex="#f59e0b", emission_strength=0.18
    )
    m_gold_bell = pal.add(
        "Shandora_SacredBellGold", "#fde047", roughness=0.18, metallic=0.92, emission_hex="#fbbf24", emission_strength=0.35
    )
    m_gold_stone = pal.add("Shandora_AztecStoneGold", "#d99b38", roughness=0.58, metallic=0.30)
    m_gold_dark = pal.add("Shandora_BronzeCarving", "#9a6319", roughness=0.48, metallic=0.65)
    m_bean_bark = pal.add("Shandora_GiantJackVine", "#15803d", roughness=0.68)
    m_bean_leaf = pal.add("Shandora_EmeraldLeaf", "#22c55e", roughness=0.52, double_sided=True)
    m_moss = pal.add("Shandora_JungleMoss", "#4d9a2a", roughness=0.78)
    m_cloud_white = pal.add("Shandora_SeaOfClouds", "#f8fcff", roughness=0.84)
    m_cloud_blue = pal.add("Shandora_CloudShade", "#bae6fd", roughness=0.86)

    bm = bmesh.new()

    # 1. Billowing White Sea of Clouds across the horizon arc (R >= 34m)
    clouds = [
        ((0.0, 50.0, 2.2), 18.0, 11.0, 7.0, m_cloud_white),
        ((-15.0, 46.0, 1.5), 12.5, 8.5, 6.0, m_cloud_white),
        ((16.0, 46.0, 1.5), 12.5, 8.5, 6.0, m_cloud_white),
        ((-28.0, 39.0, 0.8), 11.0, 8.0, 5.4, m_cloud_blue),
        ((29.0, 39.0, 0.8), 11.0, 8.0, 5.4, m_cloud_blue),
        ((-38.0, 30.0, 0.2), 10.0, 7.5, 4.8, m_cloud_white),
        ((38.0, 30.0, 0.2), 10.0, 7.5, 4.8, m_cloud_white),
        ((-6.0, 41.0, 0.0), 10.0, 6.5, 4.4, m_cloud_white),
        ((8.5, 41.5, 0.2), 10.5, 6.8, 4.5, m_cloud_white),
        ((-26.0, 57.0, 12.0), 12.0, 7.5, 7.0, m_cloud_white),
        ((28.0, 57.0, 13.0), 12.5, 7.5, 7.2, m_cloud_white),
    ]
    for idx, (pos, rx, ry, rz, mi) in enumerate(clouds):
        add_sculpted_cloud_puff(bm, Vector(pos), rx, ry, rz, segs_u=9, segs_v=5, seed=idx + 20, mat_idx=mi)

    # 2. HERO CENTER-RIGHT: Golden City of Shandora Belfry & Colossal Golden Bell
    bc = Vector((5.0, 50.0, 4.0))

    terrace_prof = [
        (14.5, -4.0),
        (14.0, 1.0),
        (12.2, 1.4),
        (11.8, 3.6),
        (10.0, 4.0),
        (9.6, 6.2),
        (8.6, 6.5),
    ]
    add_lathe(bm, bc, terrace_prof, segs=8, mat_idx=m_gold_stone, smooth=False)

    col_span = 6.2
    col_h = 21.5
    col_z0 = bc.z + 6.2
    pillar_positions = [
        Vector((bc.x - col_span, bc.y - col_span * 0.72, col_z0)),
        Vector((bc.x + col_span, bc.y - col_span * 0.72, col_z0)),
        Vector((bc.x - col_span, bc.y + col_span * 0.72, col_z0)),
        Vector((bc.x + col_span, bc.y + col_span * 0.72, col_z0)),
    ]
    fluted_col_prof = fluted_profile(14, 1.35, flute_amp=0.10, flutes=7)
    for pp in pillar_positions:
        add_lathe(bm, pp, [(2.3, 0.0), (2.1, 1.5), (1.7, 2.2), (1.45, 2.8)], segs=8, mat_idx=m_gold_dark, smooth=False)
        pts = [pp + Vector((0.0, 0.0, 2.6 + (col_h - 4.8) * i / 5)) for i in range(6)]
        sc = [1.0 - 0.14 * (i / 5) for i in range(6)]
        add_lofted_tube(bm, pts, fluted_col_prof, scales=sc, mat_idx=m_gold_bright, smooth=True)
        add_lathe(
            bm,
            pp + Vector((0.0, 0.0, col_h - 2.3)),
            [(1.28, 0.0), (1.75, 0.7), (2.35, 1.5), (2.55, 2.3)],
            segs=8,
            mat_idx=m_gold_bright,
            smooth=False,
        )

    arch_z = col_z0 + col_h - 0.2
    arch_prof = chamfered_rect_profile(2.1, 1.8, 0.28)
    for i0, i1 in ((0, 1), (2, 3), (0, 2), (1, 3)):
        p0 = Vector((pillar_positions[i0].x, pillar_positions[i0].y, arch_z))
        p1 = Vector((pillar_positions[i1].x, pillar_positions[i1].y, arch_z))
        add_curved_arch(bm, p0, p1, 4.6, arch_prof, segs=10, mat_idx=m_gold_bright, smooth=False)

    roof_base = Vector((bc.x, bc.y, arch_z + 3.4))
    roof_prof = [
        (9.2, 0.0),
        (9.5, 1.2),
        (7.8, 1.6),
        (7.4, 3.2),
        (5.6, 3.6),
        (5.1, 5.2),
        (3.8, 6.4),
        (2.4, 7.8),
        (1.0, 9.2),
        (0.35, 10.6),
        (0.0, 11.4),
    ]
    add_lathe(bm, roof_base, roof_prof, segs=12, mat_idx=m_gold_bright, smooth=False, cap_top=False)
    for pp in pillar_positions:
        fc = Vector((pp.x, pp.y, arch_z + 3.8))
        add_lathe(bm, fc, [(1.1, 0.0), (1.25, 0.9), (0.65, 2.2), (0.0, 3.6)], segs=8, mat_idx=m_gold_dark, smooth=False, cap_top=False)

    # COLOSSAL SCULPTED GOLDEN BELL OF SHANDORA
    bell_top = Vector((bc.x, bc.y, arch_z + 1.8))
    add_lathe(
        bm,
        bell_top + Vector((0.0, 0.0, -2.2)),
        [(0.95, 2.4), (1.65, 1.8), (2.2, 0.6), (1.8, 0.0)],
        segs=12,
        mat_idx=m_gold_dark,
        smooth=True,
    )
    bell_prof = [
        (0.0, 11.6),
        (2.1, 11.3),
        (3.15, 10.2),
        (3.45, 8.6),
        (3.75, 8.4),
        (3.55, 8.1),
        (3.85, 5.6),
        (4.35, 3.4),
        (4.75, 3.15),
        (4.55, 2.9),
        (5.25, 1.4),
        (5.85, 0.35),
        (5.65, 0.0),
        (4.75, 0.15),
        (3.60, 1.8),
        (0.0, 2.4),
    ]
    add_lathe(
        bm,
        bell_top + Vector((0.0, 0.0, -13.6)),
        list(reversed(bell_prof)),
        segs=24,
        mat_idx=m_gold_bell,
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )
    clapper_prof = [
        (0.0, 2.6),
        (0.45, 2.2),
        (0.38, 0.9),
        (1.05, 0.1),
        (1.18, -0.55),
        (0.75, -1.2),
        (0.0, -1.55),
    ]
    add_lathe(
        bm,
        bell_top + Vector((0.0, 0.0, -14.2)),
        list(reversed(clapper_prof)),
        segs=12,
        mat_idx=m_gold_dark,
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )

    # 3. HERO COMPANION: Sweeping Organic S-Coiling Emerald Giant Jack Beanstalk (up to Z = 50m!)
    bean_segs = 22
    bean_prof = fluted_profile(10, 1.0, flute_amp=0.14, flutes=5)
    for strand_idx, (phase, base_r) in enumerate(((0.0, 3.2), (math.pi, 2.3))):
        pts = []
        scales = []
        twists = []
        for i in range(bean_segs + 1):
            t = i / bean_segs
            # Dramatic sweeping S-curve rising from left clouds, bowing gracefully behind Belfry!
            cx = -25.0 + 18.0 * math.sin(t * 2.55) + 9.0 * (t ** 1.3)
            cy = 43.0 + 14.5 * t - 2.0 * math.sin(t * math.pi)
            cz = -2.0 + 51.0 * t
            coil_r = (2.1 - 0.9 * t) * (1.0 if strand_idx == 0 else 1.25)
            ang = phase + t * 4.5 * math.pi
            pts.append(Vector((cx + coil_r * math.cos(ang), cy + coil_r * math.sin(ang), cz)))
            scales.append(base_r * (1.10 - 0.58 * t))
            twists.append(t * 5.0 * math.pi)
        add_lofted_tube(
            bm,
            pts,
            bean_prof,
            scales=scales,
            twist_angles=twists,
            mat_idx=m_bean_bark,
            smooth=True,
        )

    # Lush sculpted arched emerald leaves bursting outward from Giant Jack!
    def add_giant_leaf(root: Vector, yaw: float, pitch: float, length: float, width: float) -> None:
        rm = Euler((pitch, 0.0, yaw), "XYZ").to_matrix().to_4x4()
        grid: list[list[Vector]] = []
        for ir in range(6):
            u = ir / 5.0
            w = width * math.sin(math.pi * (u ** 0.72))
            arch_z = length * 0.25 * math.sin(math.pi * u) - length * 0.24 * (u ** 2)
            row = [
                root + (rm @ Vector((-w, length * u, arch_z + w * 0.18))),
                root + (rm @ Vector((0.0, length * u, arch_z - w * 0.10))),
                root + (rm @ Vector((w, length * u, arch_z + w * 0.18))),
            ]
            grid.append(row)
        add_curved_ribbon(bm, grid, mat_idx=m_bean_leaf, smooth=True)

    leaf_specs = [
        (Vector((-17.5, 45.0, 10.5)), -1.25, 0.22, 13.5, 4.2),
        (Vector((-10.5, 47.5, 16.5)), 0.75, 0.20, 13.0, 4.0),
        (Vector((-9.5, 50.0, 24.5)), -1.55, 0.28, 13.5, 4.1),
        (Vector((-7.0, 52.0, 31.5)), 0.65, 0.24, 12.0, 3.8),
        (Vector((-11.0, 54.5, 38.5)), -1.35, 0.32, 11.5, 3.5),
        (Vector((-6.5, 56.0, 45.0)), 0.85, 0.28, 10.5, 3.2),
    ]
    for root, yaw, pitch, llen, lwid in leaf_specs:
        add_giant_leaf(root, yaw, pitch, llen, lwid)

    # 4. Weathered Stepped Mesoamerican Golden Ruin Arches, Hanging Vines & Jungle Moss!
    def add_mesoamerican_ruin(p_a: Vector, p_b: Vector, col_h: float, arch_rise: float, moss_seed: int) -> None:
        c_prof = fluted_profile(10, 1.35, flute_amp=0.10, flutes=6)
        for p in (p_a, p_b):
            add_lathe(bm, p + Vector((0.0, 0.0, -3.5)), [(2.3, 0.0), (2.05, 3.5), (1.55, 4.3)], segs=8, mat_idx=m_gold_stone, smooth=False)
            pts = [p + Vector((0.0, 0.0, 0.7 + (col_h - 1.3) * i / 3)) for i in range(4)]
            add_lofted_tube(bm, pts, c_prof, mat_idx=m_gold_stone, smooth=True)
            add_lathe(bm, p + Vector((0.0, 0.0, col_h - 0.8)), [(1.4, 0.0), (2.15, 0.8), (2.35, 1.5)], segs=8, mat_idx=m_gold_bright, smooth=False)
        # Carved inner arch curve
        add_curved_arch(
            bm,
            p_a + Vector((0.0, 0.0, col_h + 0.5)),
            p_b + Vector((0.0, 0.0, col_h + 0.5)),
            arch_rise,
            chamfered_rect_profile(2.0, 1.8, 0.26),
            segs=10,
            mat_idx=m_gold_stone,
            smooth=False,
        )
        # Stepped Mesoamerican temple frieze entablature crowning the arch (like map_skypiea_shandora.jpg!)
        dir_ab = (p_b - p_a).normalized()
        ent_pts = [
            p_a - dir_ab * 1.6 + Vector((0.0, 0.0, col_h + arch_rise + 0.9)),
            (p_a + p_b) * 0.5 + Vector((0.0, 0.0, col_h + arch_rise + 1.4)),
            p_b + dir_ab * 1.6 + Vector((0.0, 0.0, col_h + arch_rise + 0.9)),
        ]
        add_lofted_tube(bm, ent_pts, chamfered_rect_profile(2.6, 2.2, 0.24), mat_idx=m_gold_bright, smooth=False)
        # Sculpted stepped broken frieze crest & lush draped moss canopy + hanging jungle vine curtains!
        mid_top = (p_a + p_b) * 0.5 + Vector((0.0, 0.0, col_h + arch_rise + 2.4))
        add_sculpted_cloud_puff(bm, mid_top - dir_ab * 2.2, 3.6, 2.5, 1.8, segs_u=8, segs_v=4, seed=moss_seed, mat_idx=m_moss)
        add_sculpted_cloud_puff(bm, mid_top + dir_ab * 2.0, 3.2, 2.3, 1.5, segs_u=8, segs_v=4, seed=moss_seed + 7, mat_idx=m_bean_leaf)
        # 3 sculpted hanging jungle vine tendrils draping down inside the ruin arch!
        for frac, vlen in ((0.28, 4.8), (0.52, 3.6), (0.74, 5.2)):
            vp = p_a.lerp(p_b, frac) + Vector((0.0, -0.5, col_h + arch_rise * math.sin(math.pi * frac) + 0.6))
            v_pts = [vp + Vector((0.35 * math.sin(k * 1.4), 0.0, -vlen * k / 4)) for k in range(5)]
            add_lofted_tube(bm, v_pts, circle_profile(4, 0.28, 0.28), scales=[1.0, 0.8, 0.6, 0.4, 0.15], mat_idx=m_bean_bark, smooth=True)

    add_mesoamerican_ruin(Vector((-35.5, 32.0, 0.5)), Vector((-24.5, 39.5, 0.5)), 12.5, 4.4, 101)
    add_mesoamerican_ruin(Vector((25.0, 39.5, 0.5)), Vector((36.0, 32.0, 0.5)), 13.0, 4.6, 102)

    # Extra weathered broken golden Aztec columns flanking the ruins
    for px, py, ph, sd in [
        (-40.5, 23.0, 10.5, 103),
        (40.5, 22.5, 11.5, 104),
        (-19.5, 37.5, 8.2, 105),
        (20.0, 37.5, 9.2, 106),
    ]:
        p = Vector((px, py, 0.0))
        add_lathe(bm, p + Vector((0.0, 0.0, -3.5)), [(1.9, 0.0), (1.75, 3.6), (1.25, 4.3)], segs=8, mat_idx=m_gold_stone, smooth=False)
        pts = [p + Vector((0.0, 0.0, 0.7 + (ph - 1.2) * i / 3)) for i in range(4)]
        add_lofted_tube(bm, pts, fluted_profile(10, 1.18, 0.09, 5), mat_idx=m_gold_bright, smooth=True)
        add_lathe(bm, p + Vector((0.0, 0.0, ph - 0.6)), [(1.2, 0.0), (1.85, 0.8), (1.95, 1.4)], segs=8, mat_idx=m_gold_dark, smooth=False)
        add_sculpted_cloud_puff(bm, p + Vector((0.0, 0.0, ph + 1.1)), 2.0, 1.7, 1.2, segs_u=7, segs_v=4, seed=sd, mat_idx=m_moss)

    obj = finalize_bmesh_object(bm, "skypiea_shandora", pal)
    meta = {
        "title": "2. Skypiea Golden Shandora",
        "sky_top": "#0284c7",
        "sky_horizon": "#e0f7ff",
        "sun_color": "#fff4cc",
        "sun_energy": 4.2,
        "rim_color": "#fde047",
        "deck_color": "#fef08a",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Stage 3: IMPEL DOWN INFERNO (Level 4 Blazing Hell — Arches + Cauldron + Chains)
# ---------------------------------------------------------------------------

def build_impel_down_inferno() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_obsidian = pal.add("Impel_ObsidianBasalt", "#1f1d2b", roughness=0.78, metallic=0.14)
    m_fortress = pal.add("Impel_GothicStone", "#3a2d38", roughness=0.72, metallic=0.18)
    m_iron = pal.add("Impel_ForgedIron", "#2b2c36", roughness=0.38, metallic=0.84)
    m_iron_rust = pal.add("Impel_SpikedIronRim", "#54362a", roughness=0.44, metallic=0.74)
    m_lava_hot = pal.add(
        "Impel_MoltenCore", "#fde047", roughness=0.18, emission_hex="#ffaa00", emission_strength=3.4, double_sided=True
    )
    m_lava_red = pal.add(
        "Impel_MagmaGlow", "#ef4444", roughness=0.26, emission_hex="#ff3300", emission_strength=2.4, double_sided=True
    )
    m_lantern = pal.add(
        "Impel_LanternFlame", "#fbbf24", roughness=0.16, emission_hex="#ff8800", emission_strength=3.2
    )

    bm = bmesh.new()

    # 1. Monumental Curved Jagged Obsidian-Basalt Gothic Fortress Arches (strictly R >= 33m!)
    arch_rib_prof = pointed_arch_profile(4.2, 4.8)
    add_curved_arch(
        bm,
        Vector((-29.0, 53.0, -3.0)),
        Vector((29.0, 53.0, -3.0)),
        46.5,
        arch_rib_prof,
        segs=16,
        pointed=0.32,
        mat_idx=m_fortress,
        smooth=False,
    )
    add_curved_arch(
        bm,
        Vector((-15.5, 55.5, -2.0)),
        Vector((15.5, 55.5, -2.0)),
        26.0,
        chamfered_rect_profile(3.4, 3.2, 0.26),
        segs=14,
        pointed=0.18,
        mat_idx=m_fortress,
        smooth=False,
    )
    bridge_pts = [Vector((-27.0 + 54.0 * i / 10, 54.5 + 2.2 * math.sin(math.pi * i / 10), 25.5)) for i in range(11)]
    add_lofted_tube(bm, bridge_pts, chamfered_rect_profile(3.2, 3.6, 0.22), mat_idx=m_fortress, smooth=False)

    # Flanking curved gothic dungeon arches on Left & Right with vertical forged iron prison bars!
    flank_arches = [
        (Vector((-43.0, 31.5, -2.0)), Vector((-26.0, 47.5, -2.0)), 27.5),
        (Vector((26.0, 47.5, -2.0)), Vector((43.0, 31.5, -2.0)), 27.5),
    ]
    for pa, pb, h_arch in flank_arches:
        add_curved_arch(bm, pa, pb, h_arch, pointed_arch_profile(3.2, 3.6), segs=12, pointed=0.30, mat_idx=m_fortress, smooth=False)
        # Forged iron prison gate bars spanning inside the gothic dungeon arch (like map_impel_down.jpg!)
        for k in (0.25, 0.42, 0.58, 0.75):
            bp = pa.lerp(pb, k)
            top_z = -2.0 + h_arch * math.sin(math.pi * k) * 0.88
            add_lofted_tube(
                bm,
                [Vector((bp.x, bp.y, -2.0)), Vector((bp.x, bp.y, top_z))],
                circle_profile(5, 0.34, 0.34),
                mat_idx=m_iron,
                smooth=False,
            )

    # Hanging volcanic stalactites under grand vault
    for sx, sy, sz, sh in [
        (-12.5, 52.5, 37.0, 7.5),
        (-4.5, 52.0, 42.0, 8.8),
        (5.0, 52.2, 41.5, 8.2),
        (13.0, 52.5, 36.0, 7.0),
    ]:
        add_sculpted_rock(
            bm,
            Vector((sx, sy, sz)),
            1.6,
            1.5,
            -sh,
            segs_u=7,
            segs_v=3,
            taper_top=0.05,
            jagged=0.25,
            seed=int(abs(sx) * 3),
            mat_idx=m_obsidian,
        )

    # 2. HERO CENTER: Giant Spiked Iron Furnace Cauldron glowing with Molten Magma (0, 46.5, 0..20 -> minR >= 33m!)
    caul_c = Vector((0.0, 46.5, 0.0))
    # Glowing fiery hellfire magma hearth bed cradling the cauldron base!
    add_lathe(
        bm,
        caul_c + Vector((0.0, 0.0, -3.5)),
        [(13.2, 0.0), (11.8, 3.6), (8.2, 5.2), (0.0, 5.8)],
        segs=16,
        mat_idx=m_lava_red,
        smooth=True,
        cap_top=False,
    )
    # Sculpted bulging forged-iron cauldron silhouette with bold flared spiked rim
    caul_prof = [
        (0.0, 3.4),
        (6.4, 4.0),
        (9.3, 6.4),
        (10.7, 9.8),
        (10.3, 13.2),
        (9.6, 15.0),
        (11.3, 16.6),
        (11.6, 17.5),
        (10.3, 17.9),
        (8.9, 16.8),
        (8.6, 14.8),
    ]
    add_lathe(bm, caul_c, caul_prof, segs=22, mat_idx=m_iron, smooth=True, cap_top=False)
    for band_z, band_r in ((7.8, 10.45), (12.2, 10.65)):
        add_lathe(
            bm,
            caul_c + Vector((0.0, 0.0, band_z)),
            [(band_r, -0.45), (band_r + 0.50, 0.0), (band_r, 0.45)],
            segs=22,
            mat_idx=m_iron_rust,
            smooth=False,
            cap_bottom=False,
            cap_top=False,
        )
    # 12 Bold Forged Iron Spikes radiating heroically around the cauldron rim!
    for i in range(12):
        ang = 2.0 * math.pi * i / 12
        sp_pos = caul_c + Vector((11.1 * math.cos(ang), 11.1 * math.sin(ang), 17.1))
        dir_v = Vector((math.cos(ang) * 0.78, math.sin(ang) * 0.78, 0.64)).normalized()
        pts = [sp_pos, sp_pos + dir_v * 1.8, sp_pos + dir_v * 4.0]
        add_lofted_tube(bm, pts, circle_profile(6, 0.82, 0.82), scales=[1.0, 0.52, 0.06], mat_idx=m_iron_rust, smooth=False)

    # Boiling glowing molten orange-gold magma dome bubbling over the cauldron!
    magma_prof = [
        (9.2, 15.8),
        (8.0, 17.1),
        (5.2, 18.4),
        (2.2, 19.3),
        (0.0, 19.6),
    ]
    add_lathe(bm, caul_c, magma_prof, segs=18, mat_idx=m_lava_hot, smooth=True, cap_bottom=False, cap_top=False)

    # Organic meandering glowing lava overflow drips (thin wavy molten streams, NOT stiff vertical bars!)
    for spill_ang, phase, drip_len in ((-2.05, 0.3, 9.5), (-1.48, 1.7, 11.8), (-1.02, 2.9, 7.8)):
        pts = []
        scales = []
        for ir in range(7):
            u = ir / 6.0
            ang = spill_ang + 0.09 * math.sin(u * math.pi * 2.5 + phase)
            z = 17.5 - drip_len * u
            r = 11.45 - 0.65 * (u ** 1.4) + 0.35 * math.sin(u * math.pi)
            pts.append(caul_c + Vector((r * math.cos(ang), r * math.sin(ang), z)))
            scales.append((0.78 - 0.48 * u) * (1.0 + 0.25 * math.sin(u * math.pi * 3.0)))
        add_lofted_tube(bm, pts, circle_profile(5, 0.75, 0.42), scales=scales, mat_idx=m_lava_hot, smooth=True)

    # 3. COLOSSAL DIAGONAL INTERLOCKING FORGED IRON CHAINS spanning across the abyss!
    add_forged_chain_catenary(
        bm,
        Vector((-26.0, 51.5, 34.5)),
        Vector((-10.2, 46.0, 17.0)),
        sag=2.4,
        link_count=10,
        link_len=2.8,
        link_width=1.25,
        tube_rad=0.34,
        mat_idx=m_iron,
    )
    add_forged_chain_catenary(
        bm,
        Vector((26.0, 51.5, 34.5)),
        Vector((10.2, 46.0, 17.0)),
        sag=2.4,
        link_count=10,
        link_len=2.8,
        link_width=1.25,
        tube_rad=0.34,
        mat_idx=m_iron,
    )
    add_forged_chain_catenary(
        bm,
        Vector((-37.0, 38.0, 29.5)),
        Vector((14.0, 53.5, 38.5)),
        sag=6.5,
        link_count=14,
        link_len=3.4,
        link_width=1.45,
        tube_rad=0.36,
        mat_idx=m_iron,
    )
    add_forged_chain_catenary(
        bm,
        Vector((37.0, 38.0, 29.5)),
        Vector((-14.0, 53.5, 38.5)),
        sag=6.8,
        link_count=14,
        link_len=3.4,
        link_width=1.45,
        tube_rad=0.36,
        mat_idx=m_iron,
    )

    # 4. Jagged Volcanic Obsidian Spires & Sculpted Multi-Stream Glowing Lava Waterfalls (strictly R >= 33m!)
    spires = [
        ((-34.5, 44.0, -4.0), 6.2, 5.5, 34.5, (3.0, -1.2), 310),
        ((34.5, 44.0, -4.0), 6.4, 5.6, 36.0, (-3.2, -1.2), 311),
        ((-43.5, 30.5, -4.0), 5.6, 5.2, 26.5, (3.8, -1.5), 312),
        ((43.5, 30.5, -4.0), 5.8, 5.2, 28.0, (-3.6, -1.5), 313),
        ((-24.0, 55.0, -4.0), 6.0, 5.0, 38.5, (1.8, 0.0), 314),
        ((24.0, 55.0, -4.0), 6.2, 5.0, 39.5, (-1.8, 0.0), 315),
    ]
    for pos, rx, ry, h, lean, sd in spires:
        add_sculpted_rock(
            bm,
            Vector(pos),
            rx,
            ry,
            h,
            segs_u=8,
            segs_v=5,
            taper_top=0.08,
            strata=0.10,
            jagged=0.28,
            lean=lean,
            seed=sd,
            mat_idx=m_obsidian,
        )

    # Sculpted curved glowing magma waterfalls (red outer magma stream + yellow-hot inner core stream!)
    def add_lava_waterfall(top: Vector, bot: Vector, r_outer: float, r_inner: float, sway: float) -> None:
        pts_out = []
        pts_in = []
        scales_o = []
        scales_i = []
        for ir in range(8):
            u = ir / 7.0
            p = top.lerp(bot, u)
            p.x += sway * math.sin(u * math.pi * 2.0)
            p.y -= 1.6 * math.sin(math.pi * u)
            pts_out.append(p)
            pts_in.append(p + Vector((0.0, -r_outer * 0.45, 0.0)))
            s_grow = 0.72 + 0.55 * u
            scales_o.append((r_outer * s_grow, r_outer * 0.45 * s_grow))
            scales_i.append((r_inner * s_grow, r_inner * 0.40 * s_grow))
        add_lofted_tube(bm, pts_out, circle_profile(6, 1.0, 1.0), scales=scales_o, mat_idx=m_lava_red, smooth=True)
        add_lofted_tube(bm, pts_in, circle_profile(5, 1.0, 1.0), scales=scales_i, mat_idx=m_lava_hot, smooth=True)

    add_lava_waterfall(Vector((0.0, 57.5, 36.5)), Vector((0.0, 54.5, -3.0)), 1.9, 1.0, 0.6)
    add_lava_waterfall(Vector((-36.0, 38.0, 21.5)), Vector((-33.5, 34.5, -3.0)), 1.7, 0.85, 1.1)
    add_lava_waterfall(Vector((36.0, 38.0, 21.5)), Vector((33.5, 34.5, -3.0)), 1.7, 0.85, -1.1)

    # Hanging Glowing Forged Prison Lanterns suspended under flanking gothic arches
    for lx, ly, lz in [
        (-34.5, 38.5, 19.5),
        (-29.0, 44.0, 22.5),
        (29.0, 44.0, 22.5),
        (34.5, 38.5, 19.5),
    ]:
        lc = Vector((lx, ly, lz))
        add_lathe(bm, lc, [(0.0, 2.3), (1.2, 1.35), (1.0, 1.1)], segs=8, mat_idx=m_iron, smooth=False)
        add_lathe(bm, lc, [(0.95, 1.1), (1.15, 0.2), (0.90, -1.0), (0.0, -1.4)], segs=8, mat_idx=m_lantern, smooth=True)

    obj = finalize_bmesh_object(bm, "impel_down_inferno", pal)
    meta = {
        "title": "3. Impel Down Blazing Hell",
        "sky_top": "#1c0912",
        "sky_horizon": "#7c1d10",
        "sun_color": "#ff9e5e",
        "sun_energy": 2.8,
        "rim_color": "#ff4500",
        "deck_color": "#475569",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Stage 4: WHOLE CAKE MIRROR WORLD (Patisserie Chateau + Brûlée Baroque Mirrors + Macarons)
# ---------------------------------------------------------------------------

def build_whole_cake_mirror() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_cream = pal.add("WholeCake_WhippedCream", "#fff5f7", roughness=0.30)
    m_pink_frost = pal.add("WholeCake_StrawberryFrost", "#f472b6", roughness=0.28)
    m_lavender = pal.add("WholeCake_LavenderMist", "#c084fc", roughness=0.78)
    m_waffle = pal.add("WholeCake_CaramelWaffle", "#e09f5a", roughness=0.52)
    m_choco = pal.add("WholeCake_DarkChocolate", "#4a2518", roughness=0.34)
    m_mint_cream = pal.add("WholeCake_PastelPeach", "#fdba74", roughness=0.35)
    m_baroque_gold = pal.add(
        "WholeCake_BaroqueGold", "#fbbf24", roughness=0.22, metallic=0.88, emission_hex="#f59e0b", emission_strength=0.20
    )
    # Glossy reflective violet-periwinkle Mirror World glass + luminous cyan reflection sheen!
    m_mirror_glass = pal.add(
        "WholeCake_MirrorGlass",
        "#6366f1",
        roughness=0.06,
        metallic=0.62,
        emission_hex="#4f46e5",
        emission_strength=0.45,
    )
    m_mirror_sheen = pal.add(
        "WholeCake_MirrorSheen",
        "#e0f2fe",
        roughness=0.05,
        metallic=0.40,
        emission_hex="#a5f3fc",
        emission_strength=1.55,
    )
    m_cloud_purple = pal.add("WholeCake_MirrorCloud", "#8b3aa6", roughness=0.84)

    bm = bmesh.new()

    # 1. Dreamy Mirror World Cotton-Candy & Violet Mist Cloud Ring (trimmed poly budget)
    mist_clouds = [
        ((0.0, 52.0, 1.5), 18.0, 10.5, 6.2, m_lavender),
        ((-16.0, 47.0, 1.2), 12.0, 8.2, 5.4, m_cloud_purple),
        ((16.0, 47.0, 1.2), 12.0, 8.2, 5.4, m_cloud_purple),
        ((-30.0, 39.0, 0.8), 11.0, 7.6, 5.2, m_lavender),
        ((30.0, 39.0, 0.8), 11.0, 7.6, 5.2, m_lavender),
        ((-40.0, 29.0, 0.4), 9.5, 7.0, 4.8, m_cloud_purple),
        ((40.0, 29.0, 0.4), 9.5, 7.0, 4.8, m_cloud_purple),
    ]
    for idx, (pos, rx, ry, rz, mi) in enumerate(mist_clouds):
        add_sculpted_cloud_puff(bm, Vector(pos), rx, ry, rz, segs_u=8, segs_v=4, seed=idx + 40, mat_idx=mi)

    # 2. HERO CENTER: Whole Cake Patisserie Chateau with Swirled Frosting Dome Turrets
    cc = Vector((0.0, 52.0, 1.5))

    def add_swirl_frosting_dome(base: Vector, radius: float, height: float, mat_i: int, segs: int = 14) -> None:
        prof = []
        n_rings = 7
        for i in range(n_rings + 1):
            t = i / n_rings
            r = radius * ((1.0 - t) ** 0.78) * (1.0 + 0.14 * math.sin(math.pi * t))
            prof.append((r, height * t))

        def swirl_warp(ang: float, r: float, z: float) -> tuple[float, float, float]:
            t = z / max(0.001, height)
            flute = 1.0 + 0.13 * math.sin(6.0 * (ang - t * 3.8)) * (1.0 - 0.5 * t)
            return (r * flute, z, ang)

        add_lathe(bm, base, prof, segs=segs, mat_idx=mat_i, smooth=True, warp_fn=swirl_warp, cap_top=False)
        add_lathe(
            bm,
            base + Vector((0.0, 0.0, height)),
            [(0.0, 0.0), (radius * 0.22, radius * 0.22), (0.0, radius * 0.48)],
            segs=6,
            mat_idx=m_baroque_gold,
            smooth=True,
            cap_bottom=False,
            cap_top=False,
        )

    def scallop_warp(ang: float, r: float, z: float) -> tuple[float, float, float]:
        drip = -0.95 * abs(math.sin(7.0 * ang)) if z > 7.8 else 0.0
        return (r * (1.0 + 0.04 * math.cos(14.0 * ang)), z + drip, ang)

    add_lathe(bm, cc, [(14.0, -3.0), (13.6, 9.2), (12.0, 9.8)], segs=18, mat_idx=m_waffle, smooth=True)
    add_lathe(
        bm,
        cc,
        [(14.25, 7.6), (14.4, 9.5), (12.8, 10.4), (10.8, 10.6)],
        segs=18,
        mat_idx=m_cream,
        smooth=True,
        warp_fn=scallop_warp,
    )
    # Tier 2: Pastel Pink Patisserie Rotunda + Scalloped Cream Drip Collar
    add_lathe(
        bm,
        cc + Vector((0.0, 0.0, 10.2)),
        [(10.6, 0.0), (10.3, 8.8), (11.1, 9.6), (9.4, 10.4)],
        segs=16,
        mat_idx=m_pink_frost,
        smooth=True,
    )
    add_lathe(
        bm,
        cc + Vector((0.0, 0.0, 10.2)),
        [(10.8, 7.6), (11.2, 9.4), (9.8, 10.2)],
        segs=16,
        mat_idx=m_cream,
        smooth=True,
        warp_fn=scallop_warp,
        cap_bottom=False,
    )
    # Tier 3: Cream Gallery Drum & Grand Central Swirled Frosting Dome
    add_lathe(
        bm,
        cc + Vector((0.0, 0.0, 20.0)),
        [(7.6, 0.0), (7.4, 6.2), (8.2, 7.0), (7.2, 7.5)],
        segs=16,
        mat_idx=m_cream,
        smooth=True,
    )
    add_swirl_frosting_dome(cc + Vector((0.0, 0.0, 27.2)), 7.6, 15.8, m_pink_frost, segs=16)

    # Arched Golden-Rimmed Fairytale Chateau Portal & Windows facing the arena!
    add_curved_arch(
        bm,
        cc + Vector((-3.4, -13.6, 0.8)),
        cc + Vector((3.4, -13.6, 0.8)),
        6.2,
        circle_profile(5, 0.55, 0.55),
        segs=8,
        mat_idx=m_baroque_gold,
        smooth=True,
    )
    for tx, ty, tz, tr, th, d_mat in [
        (-11.8, 49.0, 8.5, 3.4, 12.0, m_cream),
        (11.8, 49.0, 8.5, 3.4, 12.0, m_cream),
        (-16.5, 53.0, 2.5, 3.8, 15.0, m_mint_cream),
        (16.5, 53.0, 2.5, 3.8, 15.0, m_mint_cream),
    ]:
        tc = Vector((tx, ty, tz))
        add_lathe(bm, tc, [(tr, -2.0), (tr * 0.94, th), (tr * 1.12, th + 1.0)], segs=12, mat_idx=m_waffle, smooth=True)
        add_swirl_frosting_dome(tc + Vector((0.0, 0.0, th + 0.9)), tr * 1.12, tr * 2.5, d_mat, segs=12)

    # 3. TWO SNUGLY PACKED CURVED MACARON ARCHES (continuous stacked macarons with crisp cream filling!)
    def add_macaron_arch(p_left: Vector, p_right: Vector, rise: float, count: int, rad: float) -> None:
        mid = (p_left + p_right) * 0.5
        half = (p_right - p_left) * 0.5
        shell_mats = [m_pink_frost, m_lavender, m_mint_cream, m_cream]
        for i in range(count):
            t = (i + 0.5) / count
            ang = math.pi * (1.0 - t)
            c = mid + half * math.cos(ang) + Vector((0.0, 0.0, rise * math.sin(ang)))
            # Exact smooth derivative along arch so macarons stack flush without flipping!
            tang = (half * math.sin(ang) + Vector((0.0, 0.0, rise * math.cos(ang)))).normalized()
            q = Vector((0.0, 0.0, 1.0)).rotation_difference(tang)
            eul = tuple(q.to_euler("XYZ"))
            s_mat = shell_mats[i % len(shell_mats)]
            mac_prof = [
                (0.0, -rad * 0.68),
                (rad * 0.85, -rad * 0.58),
                (rad * 1.05, -rad * 0.25),
                (rad * 0.96, -rad * 0.16),
            ]
            add_lathe(bm, c, mac_prof, segs=9, mat_idx=s_mat, smooth=True, rot_euler=eul, cap_bottom=False, cap_top=False)
            add_lathe(
                bm,
                c,
                [(rad * 0.96, -rad * 0.16), (rad * 1.08, 0.0), (rad * 0.96, rad * 0.16)],
                segs=9,
                mat_idx=m_cream,
                smooth=True,
                rot_euler=eul,
                cap_bottom=False,
                cap_top=False,
            )
            top_prof = [
                (rad * 0.96, rad * 0.16),
                (rad * 1.05, rad * 0.25),
                (rad * 0.85, rad * 0.58),
                (0.0, rad * 0.68),
            ]
            add_lathe(bm, c, top_prof, segs=9, mat_idx=s_mat, smooth=True, rot_euler=eul, cap_bottom=False, cap_top=False)

    add_macaron_arch(Vector((-34.0, 32.0, 0.2)), Vector((-19.5, 43.0, 0.2)), 17.8, 12, 2.55)
    add_macaron_arch(Vector((19.5, 43.0, 0.2)), Vector((34.0, 32.0, 0.2)), 17.8, 12, 2.55)

    # 4. SEVEN GIANT TILTED BAROQUE GOLD-FRAMED BRÛLÉE FLOATING MIRRORS (with reflective violet glass + cyan glint!)
    def add_baroque_mirror(center: Vector, rot_euler: tuple[float, float, float], w: float, h: float) -> None:
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        hw, hh = w * 0.5, h * 0.5

        loop_2d = [
            (0.0, hh * 1.14),
            (hw * 0.50, hh * 1.04),
            (hw * 0.93, hh * 0.95),
            (hw * 1.06, hh * 0.58),
            (hw * 0.96, 0.0),
            (hw * 1.05, -hh * 0.60),
            (hw * 0.93, -hh * 0.96),
            (hw * 0.45, -hh * 1.04),
            (0.0, -hh * 1.09),
            (-hw * 0.45, -hh * 1.04),
            (-hw * 0.93, -hh * 0.96),
            (-hw * 1.05, -hh * 0.60),
            (-hw * 0.96, 0.0),
            (-hw * 1.06, hh * 0.58),
            (-hw * 0.93, hh * 0.95),
            (-hw * 0.50, hh * 1.04),
        ]
        frame_pts = [center + (rot_m @ Vector((px, 0.0, pz))) for px, pz in loop_2d]
        frame_scales = [1.38 if idx in (0, 2, 6, 8, 10, 14) else 0.92 for idx in range(len(loop_2d))]
        add_lofted_tube(
            bm,
            frame_pts,
            circle_profile(5, w * 0.088, w * 0.068),
            scales=frame_scales,
            mat_idx=m_baroque_gold,
            smooth=True,
            closed_loop=True,
        )
        add_lathe(
            bm,
            center + (rot_m @ Vector((0.0, 0.0, hh * 1.12))),
            [(w * 0.14, 0.0), (w * 0.23, w * 0.13), (w * 0.08, w * 0.28), (0.0, w * 0.38)],
            segs=6,
            mat_idx=m_baroque_gold,
            smooth=True,
            rot_euler=rot_euler,
            cap_top=False,
        )
        # Deep reflective violet-blue mirror glass panel
        front_ring = [bm.verts.new(center + (rot_m @ Vector((px * 0.88, -0.22, pz * 0.89)))) for px, pz in loop_2d]
        back_ring = [bm.verts.new(center + (rot_m @ Vector((px * 0.88, 0.26, pz * 0.89)))) for px, pz in loop_2d]
        f_mid = bm.verts.new(center + (rot_m @ Vector((0.0, -0.24, 0.0))))
        b_mid = bm.verts.new(center + (rot_m @ Vector((0.0, 0.28, 0.0))))
        n_l = len(loop_2d)
        for i in range(n_l):
            inext = (i + 1) % n_l
            _safe_face(bm, (f_mid, front_ring[i], front_ring[inext]), m_mirror_glass, smooth=True)
            _safe_face(bm, (b_mid, back_ring[inext], back_ring[i]), m_baroque_gold, smooth=False)

        # Classic anime diagonal luminous cyan-white glass reflection streak across the mirror!
        g1 = [
            center + (rot_m @ Vector((-hw * 0.62, -0.32, hh * 0.10))),
            center + (rot_m @ Vector((-hw * 0.34, -0.32, hh * 0.10))),
            center + (rot_m @ Vector((hw * 0.42, -0.32, hh * 0.72))),
            center + (rot_m @ Vector((hw * 0.14, -0.32, hh * 0.72))),
        ]
        _safe_face(bm, [bm.verts.new(p) for p in g1], m_mirror_sheen, smooth=False)
        g2 = [
            center + (rot_m @ Vector((-hw * 0.56, -0.32, -hh * 0.52))),
            center + (rot_m @ Vector((-hw * 0.38, -0.32, -hh * 0.52))),
            center + (rot_m @ Vector((hw * 0.56, -0.32, hh * 0.24))),
            center + (rot_m @ Vector((hw * 0.38, -0.32, hh * 0.24))),
        ]
        _safe_face(bm, [bm.verts.new(p) for p in g2], m_mirror_sheen, smooth=False)

    mirror_specs = [
        (Vector((-31.0, 26.5, 16.0)), (0.14, 0.22, -0.68), 6.8, 11.2),
        (Vector((-23.5, 39.0, 26.5)), (-0.12, -0.18, -0.40), 7.6, 12.5),
        (Vector((-12.5, 38.5, 15.5)), (0.10, 0.14, -0.22), 5.6, 9.2),
        (Vector((12.5, 38.5, 16.5)), (0.10, -0.15, 0.22), 5.8, 9.5),
        (Vector((23.5, 39.0, 27.0)), (-0.12, 0.20, 0.40), 7.8, 12.8),
        (Vector((31.5, 26.5, 16.5)), (0.14, -0.22, 0.68), 6.8, 11.4),
        (Vector((0.0, 39.5, 29.5)), (-0.18, 0.08, 0.0), 6.2, 10.2),
    ]
    for pos, rot, mw, mh in mirror_specs:
        add_baroque_mirror(pos, rot, mw, mh)

    # 5. Curved Candy-Cane Pillars & Spiral Peppermint Meringue Spires on Outer Flanks
    def add_candy_cane(base: Vector, height: float, yaw: float, radius: float) -> None:
        rm = Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4()
        pts = [base + (rm @ Vector((0.0, 0.0, height * i / 5))) for i in range(6)]
        hook_r = radius * 3.1
        for j in range(1, 7):
            a = math.pi * j / 6.0
            pts.append(base + (rm @ Vector((hook_r * (1.0 - math.cos(a)), 0.0, height + hook_r * math.sin(a)))))
        add_lofted_tube(
            bm,
            pts,
            fluted_profile(7, radius, flute_amp=0.10, flutes=3),
            twist_angles=[i * 0.75 for i in range(len(pts))],
            mat_idx=m_pink_frost,
            smooth=True,
        )

    add_candy_cane(Vector((-38.5, 25.0, -2.0)), 14.0, 0.4, 0.95)
    add_candy_cane(Vector((38.5, 25.0, -2.0)), 14.5, math.pi - 0.4, 0.95)
    add_swirl_frosting_dome(Vector((-41.0, 34.5, 0.0)), 3.2, 22.0, m_cream, segs=10)
    add_swirl_frosting_dome(Vector((41.0, 34.5, 0.0)), 3.2, 23.0, m_cream, segs=10)

    for ch_pos, ch_rot in [
        (Vector((-35.0, 39.5, 7.5)), (0.12, 0.16, -0.45)),
        (Vector((35.5, 39.0, 7.0)), (0.10, -0.18, 0.45)),
    ]:
        add_curved_slab(bm, ch_pos, ch_rot, 6.2, 11.5, 1.4, curve_angle=0.18, segs_x=4, mat_front=m_choco, smooth=False)

    obj = finalize_bmesh_object(bm, "whole_cake_mirror", pal)
    meta = {
        "title": "4. Whole Cake Mirror World",
        "sky_top": "#3b0764",
        "sky_horizon": "#c026d3",
        "sun_color": "#fde8ff",
        "sun_energy": 3.4,
        "rim_color": "#e879f9",
        "deck_color": "#fce7f3",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Stage 5: GRAND LINE PIRATE COVE (Limestone Sea Arch + Galleon + Lighthouse + Palms)
# ---------------------------------------------------------------------------

def build_grandline_pirate_cove() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_limestone = pal.add("GrandLine_OchreLimestone", "#d99b52", roughness=0.80)
    m_cliff_shade = pal.add("GrandLine_WeatheredCliff", "#9e6838", roughness=0.84)
    m_grass = pal.add("GrandLine_TropicalGrass", "#4d9a2a", roughness=0.72)
    m_hull_wood = pal.add("GrandLine_GalleonOak", "#6b3a1e", roughness=0.60)
    m_hull_dark = pal.add("GrandLine_TimberRibs", "#452310", roughness=0.68)
    m_hull_trim = pal.add("GrandLine_PirateGold", "#eab308", roughness=0.26, metallic=0.82)
    m_sail_white = pal.add("GrandLine_CanvasSail", "#fff8eb", roughness=0.74, double_sided=True)
    m_pirate_red = pal.add("GrandLine_CrimsonStripe", "#dc2626", roughness=0.50, double_sided=True)
    m_lighthouse_white = pal.add("GrandLine_LighthouseStone", "#f5f5f4", roughness=0.62)
    m_lantern_glow = pal.add(
        "GrandLine_BeaconAmber", "#fde047", roughness=0.15, emission_hex="#ffaa00", emission_strength=3.4
    )
    m_palm_trunk = pal.add("GrandLine_PalmBark", "#8c5c34", roughness=0.80)
    m_palm_frond = pal.add("GrandLine_PalmFrond", "#16a34a", roughness=0.54, double_sided=True)
    m_sea_foam = pal.add("GrandLine_OceanFoam", "#e0f7ff", roughness=0.45)
    m_cloud = pal.add("GrandLine_SummerCloud", "#fffdf7", roughness=0.86)

    bm = bmesh.new()

    # 1. Organic Stratified Coastal Limestone Sea-Stacks & Natural Sea Arch (richer geological sculpt!)
    add_sculpted_rock(
        bm,
        Vector((-25.5, 48.0, -4.0)),
        7.8,
        6.8,
        24.5,
        segs_u=15,
        segs_v=8,
        taper_top=0.62,
        strata=0.16,
        jagged=0.22,
        lean=(2.0, 0.0),
        flat_top=True,
        seed=501,
        mat_idx=m_limestone,
        cap_mat_idx=m_grass,
    )
    add_sculpted_rock(
        bm,
        Vector((-5.5, 50.5, -4.0)),
        7.0,
        6.2,
        21.8,
        segs_u=15,
        segs_v=8,
        taper_top=0.58,
        strata=0.16,
        jagged=0.24,
        lean=(-1.8, 0.0),
        flat_top=True,
        seed=502,
        mat_idx=m_limestone,
        cap_mat_idx=m_grass,
    )
    # Sweeping Natural Weathered Limestone Sea Arch bridging the two sea stacks
    sea_arch_prof = fluted_profile(12, 3.3, flute_amp=0.16, flutes=6)
    add_curved_arch(
        bm,
        Vector((-24.0, 48.0, 14.0)),
        Vector((-6.5, 50.5, 12.8)),
        11.6,
        sea_arch_prof,
        segs=14,
        scale_fn=lambda t: 1.18 - 0.30 * math.sin(math.pi * t),
        mat_idx=m_limestone,
        smooth=False,
    )
    add_sculpted_cloud_puff(bm, Vector((-15.5, 49.0, 25.8)), 6.6, 3.8, 2.4, segs_u=10, segs_v=5, seed=503, mat_idx=m_grass)

    # Outer flanking coastal limestone headlands & jagged foreground bay boulders
    add_sculpted_rock(
        bm,
        Vector((-38.5, 31.0, -4.0)),
        10.8,
        9.4,
        22.0,
        segs_u=15,
        segs_v=8,
        taper_top=0.72,
        strata=0.16,
        jagged=0.20,
        flat_top=True,
        seed=504,
        mat_idx=m_limestone,
        cap_mat_idx=m_grass,
    )
    add_sculpted_rock(
        bm,
        Vector((-31.0, 39.0, -4.0)),
        7.0,
        6.4,
        15.2,
        segs_u=13,
        segs_v=6,
        taper_top=0.68,
        strata=0.15,
        jagged=0.22,
        flat_top=True,
        seed=505,
        mat_idx=m_cliff_shade,
        cap_mat_idx=m_grass,
    )
    add_sculpted_rock(
        bm,
        Vector((35.0, 39.0, -4.0)),
        11.0,
        9.6,
        17.6,
        segs_u=15,
        segs_v=8,
        taper_top=0.74,
        strata=0.16,
        jagged=0.20,
        flat_top=True,
        seed=506,
        mat_idx=m_limestone,
        cap_mat_idx=m_grass,
    )
    add_sculpted_rock(
        bm,
        Vector((42.0, 27.5, -4.0)),
        8.6,
        7.6,
        15.5,
        segs_u=13,
        segs_v=6,
        taper_top=0.65,
        strata=0.15,
        jagged=0.22,
        flat_top=True,
        seed=507,
        mat_idx=m_cliff_shade,
        cap_mat_idx=m_grass,
    )
    # Coastal sea boulders & white ocean foam collars around the bay rocks
    for bx, by, br, bh, bsd in [
        (-28.0, 33.5, 4.2, 6.5, 511),
        (-13.0, 42.5, 3.6, 5.2, 512),
        (24.0, 38.0, 4.4, 6.8, 513),
    ]:
        add_sculpted_rock(bm, Vector((bx, by, -4.0)), br, br * 0.85, bh, segs_u=10, segs_v=5, taper_top=0.35, jagged=0.24, seed=bsd, mat_idx=m_cliff_shade)
        add_sculpted_cloud_puff(bm, Vector((bx, by, -0.5)), br * 1.35, br * 1.15, 0.9, segs_u=8, segs_v=3, seed=bsd + 5, mat_idx=m_sea_foam)

    # 2. HERO CENTER-RIGHT: Detailed Curved-Hull Pirate Galleon anchored proudly in the bay!
    ship_o = Vector((9.0, 43.0, -1.8))  # Settled cleanly down into the bay waterline!
    ship_rot = Euler((0.0, 0.0, -0.52), "XYZ").to_matrix().to_4x4()

    def s_pt(x: float, y: float, z: float) -> Vector:
        return ship_o + (ship_rot @ Vector((x, y, z)))

    # Swirling white ocean wave wake hugging the galleon's waterline
    for wx, wy, wrx, wry, wsd in [
        (9.0, -1.5, 6.5, 3.5, 520),
        (-2.0, -3.5, 7.5, 3.8, 521),
        (-10.0, -2.0, 5.5, 3.2, 522),
    ]:
        add_sculpted_cloud_puff(bm, s_pt(wx, wy, 1.0), wrx, wry, 1.1, segs_u=9, segs_v=4, seed=wsd, mat_idx=m_sea_foam)

    # Lofted double-curved oak galleon hull along 10 keel stations (rich planked belly + high carved sterncastle!)
    stations = [
        (-12.2, 2.8, 1.4, 9.6),   # high carved sterncastle transom
        (-10.2, 3.8, 0.0, 8.8),
        (-7.0, 4.4, -1.8, 6.6),
        (-3.0, 4.8, -2.2, 5.2),
        (1.5, 4.8, -2.2, 5.0),
        (5.5, 4.2, -1.8, 5.6),
        (8.8, 3.1, -1.0, 6.4),
        (11.2, 1.8, 0.2, 7.2),
        (13.0, 0.6, 1.8, 7.8),
        (14.2, 0.08, 3.6, 8.2),   # proud swept prow
    ]
    hull_rings: list[list[bmesh.types.BMVert]] = []
    for sx, hb, kz, dz in stations:
        rib = [
            s_pt(sx, -hb, dz),
            s_pt(sx, -hb * 1.10, (dz + kz) * 0.54),
            s_pt(sx, -hb * 0.72, kz + (dz - kz) * 0.16),
            s_pt(sx, 0.0, kz),
            s_pt(sx, hb * 0.72, kz + (dz - kz) * 0.16),
            s_pt(sx, hb * 1.10, (dz + kz) * 0.54),
            s_pt(sx, hb, dz),
            s_pt(sx, 0.0, dz - 0.65),
        ]
        hull_rings.append([bm.verts.new(p) for p in rib])

    for i in range(len(hull_rings) - 1):
        r0, r1 = hull_rings[i], hull_rings[i + 1]
        for j in range(8):
            jn = (j + 1) % 8
            mat_i = m_hull_trim if (j == 0 or j == 5) and i <= 2 else (m_hull_dark if j in (2, 3) else m_hull_wood)
            _safe_face(bm, (r0[j], r0[jn], r1[jn], r1[j]), mat_i, smooth=True)
    _safe_face(bm, list(reversed(hull_rings[0])), m_hull_wood, smooth=False)
    _safe_face(bm, hull_rings[-1], m_hull_trim, smooth=False)

    # Sweeping curved golden gunwale rail & side timber rub-strake ribbons along both sides of hull!
    for side in (-1.0, 1.0):
        rail_pts = [s_pt(sx, side * (hb + 0.18), dz + 0.25) for sx, hb, _, dz in stations[:-1]]
        add_lofted_tube(bm, rail_pts, circle_profile(5, 0.32, 0.28), mat_idx=m_hull_trim, smooth=True)
        # Mid-hull dark oak rib wale band
        wale_pts = [s_pt(sx, side * (hb * 1.09), (dz + kz) * 0.54) for sx, hb, kz, dz in stations[1:-1]]
        add_lofted_tube(bm, wale_pts, circle_profile(5, 0.28, 0.24), mat_idx=m_hull_dark, smooth=True)

    # Golden ornamental stern cabin glow windows & carved golden prow figurehead crest!
    add_curved_slab(
        bm,
        s_pt(-12.35, 0.0, 7.2),
        (0.0, 0.0, -0.52 + math.pi * 0.5),
        4.8,
        2.1,
        0.55,
        curve_angle=0.38,
        segs_x=4,
        mat_front=m_lantern_glow,
        mat_back=m_hull_trim,
    )
    # Sculpted golden lion/dragon prow figurehead crest beneath bowsprit!
    add_lathe(
        bm,
        s_pt(13.8, 0.0, 7.6),
        [(0.0, -1.2), (1.1, -0.4), (1.35, 0.5), (0.85, 1.4), (0.0, 1.9)],
        segs=10,
        mat_idx=m_hull_trim,
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )
    # Sweeping bowsprit spar + triangular curved jib foresail!
    bow_pts = [s_pt(11.5, 0.0, 7.2), s_pt(16.0, 0.0, 9.0), s_pt(20.5, 0.0, 11.0)]
    add_lofted_tube(bm, bow_pts, circle_profile(6, 0.44, 0.44), scales=[1.0, 0.72, 0.35], mat_idx=m_hull_wood, smooth=True)
    # Curved triangular jib staysail catching the Grand Line wind!
    jib_grid = []
    for ir in range(5):
        v = ir / 4.0
        p_stay = s_pt(8.0 + 11.5 * v, 0.0, 19.5 - 8.8 * v)
        p_clew = s_pt(9.0 + 1.5 * v, 2.2 * math.sin(math.pi * v), 10.5 + 1.0 * v)
        p_mid = p_stay.lerp(p_clew, 0.5) + (ship_rot @ Vector((0.6, 1.5 * math.sin(math.pi * v), 0.2)))
        jib_grid.append([p_stay, p_mid, p_clew])
    add_curved_ribbon(bm, jib_grid, mat_idx=m_sail_white, smooth=True)

    # Grand Mainmast, Foremast & Stern Mizzenmast + Crow's Nests + Lush Billowing Curved Sails!
    def add_mast_and_sail(
        mx: float,
        base_z: float,
        mast_h: float,
        sail_w: float,
        sail_h: float,
        sail_z: float,
        has_topsail: bool = False,
    ) -> None:
        m_pts = [s_pt(mx, 0.0, base_z + mast_h * i / 4) for i in range(5)]
        add_lofted_tube(bm, m_pts, circle_profile(7, 0.50, 0.50), scales=[1.0 - 0.55 * (i / 4) for i in range(5)], mat_idx=m_hull_wood, smooth=True)
        add_lathe(
            bm,
            s_pt(mx, 0.0, base_z + mast_h * 0.80),
            [(0.7, 0.0), (1.45, 0.45), (1.68, 1.5), (1.35, 1.6)],
            segs=10,
            mat_idx=m_hull_trim,
            smooth=True,
        )
        # Main lower square sail + yardarm
        for sw, sh, sz in (
            [(sail_w, sail_h, sail_z), (sail_w * 0.72, sail_h * 0.58, sail_z + sail_h * 0.82)]
            if has_topsail
            else [(sail_w, sail_h, sail_z)]
        ):
            ya_pts = [s_pt(mx, -sw * 0.56 + sw * 1.12 * i / 4, sz + sh * 0.5) for i in range(5)]
            add_lofted_tube(bm, ya_pts, circle_profile(5, 0.25, 0.25), scales=[0.6, 0.9, 1.0, 0.9, 0.6], mat_idx=m_hull_wood, smooth=True)
            grid = []
            for ir in range(6):
                v = ir / 5.0
                z = sz + sh * (0.5 - v)
                belly_v = math.sin(math.pi * v)
                row = []
                for ic in range(6):
                    u = (ic / 5.0) - 0.5
                    y = u * sw * (1.0 + 0.14 * v)
                    belly_u = math.cos(u * math.pi)
                    x = mx + 0.55 + 3.4 * belly_v * belly_u
                    row.append(s_pt(x, y, z))
                grid.append(row)
            v_grid = [[bm.verts.new(p) for p in row] for row in grid]
            for r in range(5):
                sm = m_pirate_red if r == 2 else m_sail_white
                for c in range(5):
                    _safe_face(bm, (v_grid[r][c], v_grid[r][c + 1], v_grid[r + 1][c + 1], v_grid[r + 1][c]), sm, smooth=True)

    add_mast_and_sail(0.5, 4.8, 25.5, 12.6, 9.6, 13.8, has_topsail=True)   # Grand Mainmast with Mainsail + Topsail!
    add_mast_and_sail(7.6, 5.4, 19.0, 8.8, 7.6, 13.6, has_topsail=False)   # Foremast
    add_mast_and_sail(-7.8, 7.2, 16.5, 7.2, 6.2, 15.2, has_topsail=False)  # Stern Mizzenmast

    # Fluttering curved crimson pirate pennant streaming from top of mainmast
    pen_grid = []
    for ir in range(5):
        u = ir / 4.0
        half_h = 1.45 * (1.0 - 0.88 * u)
        px = 0.5 - 6.0 * u
        py = 0.85 * math.sin(u * math.pi * 2.0)
        pen_grid.append([s_pt(px, py, 29.8 - half_h), s_pt(px, py, 29.8 + half_h)])
    add_curved_ribbon(bm, pen_grid, mat_idx=m_pirate_red, smooth=True)

    # 3. Classic Curved Coastal Stone Lighthouse on Right Limestone Headland (34.5, 39.0, 12..39)
    lh_c = Vector((34.5, 39.0, 12.2))
    stripe_bands = [
        (0.0, 3.6, 3.85, 3.48, m_lighthouse_white),
        (3.6, 7.2, 3.48, 3.12, m_pirate_red),
        (7.2, 11.0, 3.12, 2.76, m_lighthouse_white),
        (11.0, 14.5, 2.76, 2.46, m_pirate_red),
        (14.5, 17.6, 2.46, 2.26, m_lighthouse_white),
    ]
    for z0, z1, r0, r1, mi in stripe_bands:
        add_lathe(bm, lh_c, [(r0, z0), (r1, z1)], segs=16, mat_idx=mi, smooth=True, cap_bottom=(z0 == 0.0), cap_top=False)
    add_lathe(
        bm,
        lh_c + Vector((0.0, 0.0, 17.6)),
        [(2.26, 0.0), (3.20, 0.8), (3.30, 1.55), (2.90, 1.65), (2.22, 1.35)],
        segs=16,
        mat_idx=m_lighthouse_white,
        smooth=True,
    )
    add_lathe(
        bm,
        lh_c + Vector((0.0, 0.0, 18.9)),
        [(2.18, 0.0), (2.24, 3.3), (2.12, 3.6)],
        segs=14,
        mat_idx=m_lantern_glow,
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )
    add_lathe(
        bm,
        lh_c + Vector((0.0, 0.0, 22.3)),
        [(2.68, 0.0), (2.42, 1.1), (1.58, 2.3), (0.48, 3.2), (0.0, 4.7)],
        segs=14,
        mat_idx=m_pirate_red,
        smooth=True,
        cap_top=False,
    )

    # 4. Leaning Curved Tropical Palm Trees with Lush Drooping Fronds!
    def add_palm_tree(base: Vector, lean_dir: Vector, height: float, seed: int) -> None:
        ld = lean_dir.normalized()
        pts = [base + Vector((0.0, 0.0, height * i / 6.0)) + ld * (height * 0.35 * ((i / 6.0) ** 1.6)) for i in range(7)]
        scales = [1.0 - 0.56 * (i / 6.0) for i in range(7)]
        add_lofted_tube(bm, pts, circle_profile(7, 0.70, 0.70), scales=scales, mat_idx=m_palm_trunk, smooth=True)
        crown = pts[-1]
        n_fronds = 8
        for fi in range(n_fronds):
            ang = 2.0 * math.pi * fi / n_fronds + seed * 0.45
            flen = height * 0.48 + (fi % 2) * 0.9
            fwid = 1.35
            dir_xy = Vector((math.cos(ang), math.sin(ang), 0.0))
            side_xy = Vector((-math.sin(ang), math.cos(ang), 0.0))
            grid = []
            for ir in range(5):
                u = ir / 4.0
                w = fwid * math.sin(math.pi * (u ** 0.72))
                z_off = flen * 0.34 * math.sin(math.pi * u * 0.85) - flen * 0.48 * (u ** 2.0)
                c = crown + dir_xy * (flen * u) + Vector((0.0, 0.0, z_off))
                grid.append([c - side_xy * w + Vector((0, 0, -0.28 * w)), c, c + side_xy * w + Vector((0, 0, -0.28 * w))])
            add_curved_ribbon(bm, grid, mat_idx=m_palm_frond, smooth=True)

    palm_specs = [
        (Vector((-35.0, 29.0, 17.5)), Vector((1.0, -0.35, 0.0)), 11.8, 1),
        (Vector((-40.5, 32.5, 17.0)), Vector((0.7, 0.5, 0.0)), 10.2, 2),
        (Vector((-28.5, 38.0, 10.5)), Vector((0.8, -0.5, 0.0)), 9.8, 3),
        (Vector((40.0, 26.5, 11.0)), Vector((-1.0, -0.3, 0.0)), 11.5, 4),
        (Vector((30.5, 38.0, 13.0)), Vector((-0.8, -0.5, 0.0)), 9.6, 5),
        (Vector((-24.5, 47.0, 20.0)), Vector((0.9, -0.4, 0.0)), 8.8, 6),
    ]
    for pbase, plean, ph, ps in palm_specs:
        add_palm_tree(pbase, plean, ph, ps)

    # 5. Towering Bright One Piece Summer Cumulus Clouds
    summer_clouds = [
        ((-18.0, 61.5, 22.0), 12.0, 6.5, 10.8),
        ((-11.0, 63.0, 31.5), 8.8, 5.5, 9.5),
        ((18.0, 61.5, 24.5), 12.2, 6.5, 10.2),
        ((26.5, 60.5, 18.0), 9.8, 5.5, 7.8),
    ]
    for idx, (pos, rx, ry, rz) in enumerate(summer_clouds):
        add_sculpted_cloud_puff(bm, Vector(pos), rx, ry, rz, segs_u=10, segs_v=5, seed=idx + 60, mat_idx=m_cloud)

    obj = finalize_bmesh_object(bm, "grandline_pirate_cove", pal)
    meta = {
        "title": "5. Grand Line Pirate Cove",
        "sky_top": "#0284c7",
        "sky_horizon": "#7dd3fc",
        "sun_color": "#fff7d6",
        "sun_energy": 4.2,
        "rim_color": "#38bdf8",
        "deck_color": "#f3d5a5",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Stage 6: SHIBUYA NEO CROSSING (Stylized Cyberpunk Towers + Monorail + Holos + Cyber-Torii)
# ---------------------------------------------------------------------------

def build_shibuya_neo_crossing() -> tuple[bpy.types.Object, dict]:
    pal = Palette()
    m_indigo_steel = pal.add("Shibuya_IndigoFacade", "#1e2645", roughness=0.38, metallic=0.55)
    m_cyber_glass = pal.add("Shibuya_NightGlass", "#17335c", roughness=0.14, metallic=0.72)
    m_concrete = pal.add("Shibuya_ViaductSteel", "#334155", roughness=0.58, metallic=0.38)
    m_cyan_neon = pal.add(
        "Shibuya_CyanNeon", "#22d3ee", roughness=0.15, emission_hex="#00f0ff", emission_strength=2.8
    )
    m_magenta_neon = pal.add(
        "Shibuya_MagentaNeon", "#f43f5e", roughness=0.15, emission_hex="#ff2a85", emission_strength=2.8
    )
    m_amber_neon = pal.add(
        "Shibuya_AmberNeon", "#fb923c", roughness=0.18, emission_hex="#ff7b00", emission_strength=2.4
    )
    m_violet_holo = pal.add(
        "Shibuya_VioletHolo", "#c084fc", roughness=0.16, emission_hex="#a855f7", emission_strength=2.5
    )
    m_screen_dark = pal.add(
        "Shibuya_HoloScreenBase", "#1d1b4b", roughness=0.14, metallic=0.45, emission_hex="#312e81", emission_strength=0.75
    )
    m_torii_dark = pal.add("Shibuya_ToriiObsidian", "#15192b", roughness=0.28, metallic=0.78)

    bm = bmesh.new()

    # 1. HERO FOREGROUND: Stylized Anime Neon Cyber-Torii Arch at (0, 38.0, 0..24)
    tc = Vector((0.0, 38.0, -1.0))
    p_prof = chamfered_rect_profile(2.3, 2.3, 0.30)
    for side in (-1.0, 1.0):
        add_lathe(
            bm,
            tc + Vector((side * 9.8, 0.0, 0.0)),
            [(2.4, 0.0), (2.1, 2.2), (1.55, 3.2)],
            segs=8,
            mat_idx=m_torii_dark,
            smooth=False,
        )
        pts = [
            tc + Vector((side * 9.8, 0.0, 2.5)),
            tc + Vector((side * 9.1, 0.0, 12.0)),
            tc + Vector((side * 8.4, 0.0, 21.0)),
        ]
        add_lofted_tube(bm, pts, p_prof, scales=[1.0, 0.92, 0.86], mat_idx=m_torii_dark, smooth=False)
        n_pts = [p + Vector((0.0, -1.18, 0.0)) for p in pts]
        add_lofted_tube(bm, n_pts, circle_profile(5, 0.28, 0.20), mat_idx=m_cyan_neon, smooth=True)

    kasagi_pts = []
    kasagi_scales = []
    for i in range(13):
        u = (i / 12.0) * 2.0 - 1.0
        x = u * 14.8
        z = 21.2 + 2.9 * (u ** 2) + 0.90 * (abs(u) ** 3)
        kasagi_pts.append(tc + Vector((x, 0.0, z)))
        kasagi_scales.append(1.18 if abs(u) > 0.7 else 1.0)
    add_lofted_tube(
        bm,
        kasagi_pts,
        chamfered_rect_profile(2.6, 2.4, 0.28),
        scales=kasagi_scales,
        mat_idx=m_torii_dark,
        smooth=False,
    )
    add_lofted_tube(
        bm,
        [p + Vector((0.0, -1.25, 0.55)) for p in kasagi_pts],
        circle_profile(5, 0.38, 0.26),
        mat_idx=m_magenta_neon,
        smooth=True,
    )
    nuki_pts = [tc + Vector((-11.8 + 23.6 * i / 8, 0.0, 16.5 + 0.7 * ((i / 4.0 - 1.0) ** 2))) for i in range(9)]
    add_lofted_tube(bm, nuki_pts, chamfered_rect_profile(1.4, 1.5, 0.25), mat_idx=m_torii_dark, smooth=False)
    add_lofted_tube(
        bm,
        [p + Vector((0.0, -0.78, 0.0)) for p in nuki_pts],
        circle_profile(4, 0.26, 0.20),
        mat_idx=m_cyan_neon,
        smooth=True,
    )
    add_lathe(
        bm,
        tc + Vector((0.0, -0.35, 18.8)),
        [(0.0, -2.2), (1.80, 0.0), (0.0, 2.2)],
        segs=4,
        mat_idx=m_magenta_neon,
        smooth=False,
        cap_bottom=False,
        cap_top=False,
    )

    # 2. ARCHED ELEVATED MONORAIL HIGHWAY + Sleek Illuminated Bullet Monorail Train!
    mono_angles = [math.radians(-62.0 + 124.0 * i / 18) for i in range(19)]
    mono_pts = [Vector((43.0 * math.sin(a), 43.0 * math.cos(a), 10.2)) for a in mono_angles]
    viaduct_prof = [(-2.6, 0.9), (2.6, 0.9), (2.3, -0.5), (1.3, -1.2), (-1.3, -1.2), (-2.3, -0.5)]
    add_lofted_tube(bm, mono_pts, viaduct_prof, mat_idx=m_concrete, smooth=True)
    front_rail = [Vector((40.3 * math.sin(a), 40.3 * math.cos(a), 11.15)) for a in mono_angles]
    add_lofted_tube(bm, front_rail, circle_profile(4, 0.26, 0.26), mat_idx=m_cyan_neon, smooth=True)

    for p_ang in (-0.82, -0.42, 0.42, 0.82):
        px, py = 43.0 * math.sin(p_ang), 43.0 * math.cos(p_ang)
        add_lofted_tube(
            bm,
            [Vector((px, py, -3.0)), Vector((px, py, 6.2)), Vector((px, py, 9.2))],
            chamfered_rect_profile(2.1, 2.4, 0.28),
            scales=[1.15, 0.82, 1.35],
            mat_idx=m_concrete,
            smooth=False,
        )

    # Prominent Aerodynamic Bullet Monorail Train gliding gracefully along the left-center viaduct!
    t_angs = [math.radians(-38.0 + 26.0 * i / 8) for i in range(9)]
    train_pts = [Vector((42.5 * math.sin(a), 42.5 * math.cos(a), 12.6)) for a in t_angs]
    train_scales = [0.42, 0.90, 1.05, 1.05, 1.05, 1.05, 1.05, 0.90, 0.42]
    add_lofted_tube(
        bm,
        train_pts,
        chamfered_rect_profile(3.1, 2.8, 0.36),
        scales=train_scales,
        mat_idx=m_indigo_steel,
        smooth=True,
    )
    add_lofted_tube(
        bm,
        [Vector((40.7 * math.sin(a), 40.7 * math.cos(a), 12.85)) for a in t_angs[1:-1]],
        circle_profile(4, 0.38, 0.28),
        mat_idx=m_amber_neon,
        smooth=True,
    )
    add_lofted_tube(
        bm,
        [Vector((40.7 * math.sin(a), 40.7 * math.cos(a), 13.75)) for a in t_angs[1:-1]],
        circle_profile(4, 0.22, 0.22),
        mat_idx=m_cyan_neon,
        smooth=True,
    )

    # 3. HERO STYLIZED ANGLED BEVELED CYBERPUNK SKYSCRAPERS (chamfered blades + lit window louvers!)
    def add_stylized_cyber_tower(
        base: Vector,
        w: float,
        d: float,
        height: float,
        yaw: float,
        slant_top: float,
        neon_mat: int,
        win_mat: int,
        tiers: int = 3,
    ) -> None:
        rm = Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4()
        prof = chamfered_rect_profile(w, d, 0.30)

        tier_h = height / tiers
        for ti in range(tiers):
            sc = 1.0 - 0.14 * ti
            z0 = -2.0 if ti == 0 else ti * tier_h
            z1 = (ti + 1) * tier_h
            pts = [base + (rm @ Vector((0.0, 0.0, z0))), base + (rm @ Vector((0.0, 0.0, z1 - 0.5)))]
            add_lofted_tube(bm, pts, prof, scales=[sc, sc * 0.96], mat_idx=m_indigo_steel, smooth=False)
            # Glossy dark glass facade core
            g_pts = [base + (rm @ Vector((0.0, 0.0, z0 + tier_h * 0.24))), base + (rm @ Vector((0.0, 0.0, z0 + tier_h * 0.78)))]
            add_lofted_tube(bm, g_pts, prof, scales=[sc * 1.015, sc * 1.005], mat_idx=m_cyber_glass, smooth=False)
            # Glowing architectural neon setback collar + glowing mid-tier window louver ribbon!
            for z_band, m_band, rad_b in (
                (z1 - 0.45, neon_mat, 0.26),
                (z0 + tier_h * 0.50, win_mat, 0.20),
            ):
                ring_pts = [base + (rm @ Vector((px * sc * 1.03, py * sc * 1.03, z_band))) for px, py in prof]
                add_lofted_tube(bm, ring_pts, circle_profile(4, rad_b, rad_b * 0.8), mat_idx=m_band, smooth=True, closed_loop=True)

        # Slanted angled anime blade crown fin
        top_sc = 1.0 - 0.14 * (tiers - 1)
        crown_base_z = height - 0.8
        crown_ring_lo = [bm.verts.new(base + (rm @ Vector((px * top_sc * 0.94, py * top_sc * 0.94, crown_base_z)))) for px, py in prof]
        crown_ring_hi = [
            bm.verts.new(
                base + (rm @ Vector((px * top_sc * 0.52, py * top_sc * 0.52, crown_base_z + 4.8 + slant_top * (px / max(1.0, w)))))
            )
            for px, py in prof
        ]
        for j in range(8):
            jn = (j + 1) % 8
            _safe_face(bm, (crown_ring_lo[j], crown_ring_lo[jn], crown_ring_hi[jn], crown_ring_hi[j]), m_cyber_glass, smooth=False)
        _safe_face(bm, crown_ring_hi, m_indigo_steel, smooth=False)
        add_lathe(
            bm,
            base + Vector((0.0, 0.0, crown_base_z + 4.5)),
            [(0.42, 0.0), (0.18, 5.5), (0.0, 9.2)],
            segs=6,
            mat_idx=neon_mat,
            smooth=False,
            cap_top=False,
        )

    add_stylized_cyber_tower(Vector((-14.5, 53.5, 0.0)), 11.2, 10.0, 38.0, 0.18, 4.2, m_cyan_neon, m_amber_neon, tiers=3)
    add_stylized_cyber_tower(Vector((14.5, 54.0, 0.0)), 11.8, 10.2, 40.5, -0.20, -4.5, m_magenta_neon, m_cyan_neon, tiers=3)
    add_stylized_cyber_tower(Vector((0.0, 58.5, 0.0)), 10.5, 9.5, 34.0, 0.0, 3.6, m_violet_holo, m_cyan_neon, tiers=3)
    add_stylized_cyber_tower(Vector((-31.0, 44.5, 0.0)), 11.5, 10.5, 29.5, 0.36, 3.2, m_amber_neon, m_magenta_neon, tiers=3)
    add_stylized_cyber_tower(Vector((-41.5, 32.0, 0.0)), 9.2, 8.8, 23.5, 0.62, 2.6, m_magenta_neon, m_cyan_neon, tiers=2)

    # Iconic Curved Cylindrical "Neo-Shibuya 109" Drum Tower on Right Flank
    drum_c = Vector((30.5, 43.0, -2.0))
    drum_prof = [
        (7.4, 0.0),
        (7.2, 10.0),
        (7.7, 11.0),
        (6.8, 11.8),
        (6.6, 22.0),
        (7.1, 23.0),
        (6.1, 24.0),
        (5.6, 31.0),
        (4.2, 33.5),
        (0.0, 35.0),
    ]
    add_lathe(bm, drum_c, drum_prof, segs=18, mat_idx=m_indigo_steel, smooth=True, cap_top=False)
    for bz, br, bm_i in ((10.8, 7.82, m_cyan_neon), (17.5, 6.85, m_magenta_neon), (23.0, 7.22, m_amber_neon), (28.5, 6.0, m_violet_holo)):
        add_lathe(
            bm,
            drum_c + Vector((0.0, 0.0, bz)),
            [(br, -0.55), (br + 0.25, 0.0), (br, 0.55)],
            segs=18,
            mat_idx=bm_i,
            smooth=True,
            cap_bottom=False,
            cap_top=False,
        )
    add_stylized_cyber_tower(Vector((41.5, 31.5, 0.0)), 9.4, 8.6, 25.0, -0.60, -2.8, m_cyan_neon, m_amber_neon, tiers=2)

    # 4. Sweeping Curved Glass-and-Neon Sky-Bridges spanning boldly between the skyscrapers!
    def add_skybridge(p0: Vector, p1: Vector, rise: float, glow_m: int) -> None:
        pts = [p0.lerp(p1, i / 8) + Vector((0.0, 0.0, rise * math.sin(math.pi * i / 8))) for i in range(9)]
        add_lofted_tube(bm, pts, chamfered_rect_profile(2.8, 2.4, 0.30), mat_idx=m_cyber_glass, smooth=True)
        add_lofted_tube(bm, [p + Vector((0.0, -1.45, -0.75)) for p in pts], circle_profile(4, 0.30, 0.30), mat_idx=glow_m, smooth=True)
        add_lofted_tube(bm, [p + Vector((0.0, -1.45, 0.75)) for p in pts], circle_profile(4, 0.24, 0.24), mat_idx=glow_m, smooth=True)

    add_skybridge(Vector((-27.0, 45.5, 22.0)), Vector((-16.0, 50.5, 24.5)), 2.5, m_cyan_neon)
    add_skybridge(Vector((16.0, 50.5, 25.0)), Vector((27.5, 44.5, 22.5)), 2.6, m_magenta_neon)

    # 5. INTRICATE CURVED HOLOGRAPHIC BILLBOARD FRAMES (dark indigo holo-screen + glowing neon frame + cyber graphic bars!)
    def add_cyber_holo_billboard(
        center: Vector,
        rot_euler: tuple[float, float, float],
        w: float,
        h: float,
        curv: float,
        frame_mat: int,
        accent_mat: int,
    ) -> None:
        rm = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        # Curved dark holographic display backing
        add_curved_slab(
            bm,
            center + Vector((0.0, 0.25, 0.0)),
            rot_euler,
            w,
            h,
            0.42,
            curve_angle=curv,
            segs_x=6,
            mat_front=m_screen_dark,
            mat_back=m_torii_dark,
            smooth=True,
        )
        # Glowing curved upper & lower neon frame borders + mid holographic cyber-graphic emblem bars!
        for z_frac, bar_w_frac, bar_h, b_mat in [
            (0.49, 1.04, 0.42, frame_mat),
            (-0.49, 1.04, 0.42, frame_mat),
            (0.18, 0.72, 0.55, accent_mat),
            (-0.14, 0.84, 0.38, frame_mat),
        ]:
            add_curved_slab(
                bm,
                center + (rm @ Vector((0.0, -0.08, h * z_frac))),
                rot_euler,
                w * bar_w_frac,
                bar_h,
                0.28,
                curve_angle=curv * bar_w_frac,
                segs_x=5,
                mat_front=b_mat,
                smooth=True,
            )
        # Left & right vertical glowing side rails of the billboard frame
        for sx in (-0.50, 0.50):
            ang = sx * curv
            rad = w / max(0.01, curv)
            cx = rad * math.sin(ang)
            cy = rad * (math.cos(ang) - 1.0)
            p_top = center + (rm @ Vector((cx, cy - 0.12, h * 0.50)))
            p_bot = center + (rm @ Vector((cx, cy - 0.12, -h * 0.50)))
            add_lofted_tube(bm, [p_bot, p_top], circle_profile(4, 0.24, 0.24), mat_idx=frame_mat, smooth=True)

    holo_specs = [
        (Vector((-26.0, 41.5, 19.5)), (0.0, 0.0, -0.45), 11.4, 6.2, 0.45, m_magenta_neon, m_cyan_neon),
        (Vector((-36.5, 31.5, 18.0)), (0.0, 0.0, -0.75), 9.6, 5.8, 0.38, m_cyan_neon, m_amber_neon),
        (Vector((25.5, 38.5, 18.5)), (0.0, 0.0, 0.52), 11.8, 6.4, 0.55, m_cyan_neon, m_magenta_neon),
        (Vector((36.5, 30.5, 17.5)), (0.0, 0.0, 0.78), 9.5, 5.8, 0.38, m_amber_neon, m_magenta_neon),
        (Vector((-14.0, 47.5, 30.5)), (0.0, 0.0, -0.18), 8.2, 10.5, 0.26, m_violet_holo, m_cyan_neon),
        (Vector((14.0, 48.0, 32.0)), (0.0, 0.0, 0.18), 8.5, 11.0, 0.28, m_magenta_neon, m_amber_neon),
    ]
    for hpos, hrot, hw, hh, hcurv, fmat, amat in holo_specs:
        add_cyber_holo_billboard(hpos, hrot, hw, hh, hcurv, fmat, amat)

    obj = finalize_bmesh_object(bm, "shibuya_neo_crossing", pal)
    meta = {
        "title": "6. Shibuya Neo Crossing",
        "sky_top": "#07091a",
        "sky_horizon": "#2e1065",
        "sun_color": "#a5b4fc",
        "sun_energy": 1.8,
        "rim_color": "#f43f5e",
        "deck_color": "#475569",
    }
    return obj, meta


# ---------------------------------------------------------------------------
# Geometry Validation, GLB Export & In-Game Camera Preview Render
# ---------------------------------------------------------------------------

def measure_object_stats(obj: bpy.types.Object) -> dict:
    mesh = obj.data
    mesh.calc_loop_triangles()
    tri_count = len(mesh.loop_triangles)
    verts = mesh.vertices
    min_r = min(math.hypot(v.co.x, v.co.y) for v in verts)
    max_r = max(math.hypot(v.co.x, v.co.y) for v in verts)
    min_z = min(v.co.z for v in verts)
    max_z = max(v.co.z for v in verts)
    min_x = min(v.co.x for v in verts)
    max_x = max(v.co.x for v in verts)
    min_y = min(v.co.y for v in verts)
    max_y = max(v.co.y for v in verts)
    return {
        "tris": tri_count,
        "verts": len(verts),
        "min_r": min_r,
        "max_r": max_r,
        "min_z": min_z,
        "max_z": max_z,
        "bbox": ((min_x, min_y, min_z), (max_x, max_y, max_z)),
    }


def export_glb(obj: bpy.types.Object, filepath: Path) -> int:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )
    return filepath.stat().st_size


def setup_preview_environment_and_render(
    arena_obj: bpy.types.Object,
    meta: dict,
    out_png: Path,
    res_x: int = 800,
    res_y: int = 450,
) -> None:
    """
    Render the arena from the EXACT in-game camera angle:
      Camera at (0, -34, 14) looking toward (0, +45, 16) in Blender coords.
    Adds a temporary preview-only combat ring disk (radius 23m at Z=0 + 30m safety ring)
    and stage-accurate sky gradient + anime key/rim lighting.
    """
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 18
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.15

    world = bpy.data.worlds.new(name="PreviewWorld")
    scene.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes
    wl = world.node_tree.links
    wn.clear()
    n_tex = wn.new("ShaderNodeTexCoord")
    n_sep = wn.new("ShaderNodeSeparateXYZ")
    n_ramp = wn.new("ShaderNodeValToRGB")
    n_ramp.color_ramp.elements[0].position = 0.0
    n_ramp.color_ramp.elements[0].color = hex_to_rgba(meta["sky_horizon"])
    n_ramp.color_ramp.elements[1].position = 0.48
    n_ramp.color_ramp.elements[1].color = hex_to_rgba(meta["sky_top"])
    n_bg = wn.new("ShaderNodeBackground")
    n_bg.inputs["Strength"].default_value = 1.15
    n_out = wn.new("ShaderNodeOutputWorld")
    wl.new(n_tex.outputs["Generated"], n_sep.inputs["Vector"])
    wl.new(n_sep.outputs["Z"], n_ramp.inputs["Fac"])
    wl.new(n_ramp.outputs["Color"], n_bg.inputs["Color"])
    wl.new(n_bg.outputs["Background"], n_out.inputs["Surface"])

    cam_data = bpy.data.cameras.new("GameCam")
    cam_data.lens = 28.0
    cam_data.clip_start = 0.5
    cam_data.clip_end = 500.0
    cam_obj = bpy.data.objects.new("GameCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_loc = Vector((0.0, -34.0, 14.0))
    target = Vector((0.0, 45.0, 16.0))
    cam_obj.location = cam_loc
    cam_obj.rotation_euler = (target - cam_loc).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    sun_d = bpy.data.lights.new("SunKey", type="SUN")
    sun_d.energy = meta["sun_energy"]
    sun_d.color = hex_to_rgba(meta["sun_color"])[:3]
    sun_d.angle = math.radians(3.5)
    sun_o = bpy.data.objects.new("SunKey", sun_d)
    bpy.context.collection.objects.link(sun_o)
    sun_o.rotation_euler = Euler((math.radians(48.0), math.radians(15.0), math.radians(-32.0)), "XYZ")

    rim_d = bpy.data.lights.new("RimLight", type="SUN")
    rim_d.energy = 1.6
    rim_d.color = hex_to_rgba(meta["rim_color"])[:3]
    rim_o = bpy.data.objects.new("RimLight", rim_d)
    bpy.context.collection.objects.link(rim_o)
    rim_o.rotation_euler = Euler((math.radians(35.0), math.radians(-20.0), math.radians(145.0)), "XYZ")

    # Preview-only circular combat deck (radius 23m at Z=0) + 30m safety boundary ring
    deck_bm = bmesh.new()
    deck_pal = Palette()
    m_deck = deck_pal.add("PreviewDeck", meta["deck_color"], roughness=0.65)
    m_ring = deck_pal.add("PreviewSafetyRing", "#38bdf8", roughness=0.3, emission_hex="#38bdf8", emission_strength=1.4)
    add_lathe(deck_bm, Vector((0.0, 0.0, 0.0)), [(23.0, -0.8), (23.0, 0.0), (0.0, 0.0)], segs=36, mat_idx=m_deck, smooth=True, cap_top=False)
    ring30 = [Vector((30.0 * math.cos(2.0 * math.pi * i / 48), 30.0 * math.sin(2.0 * math.pi * i / 48), 0.05)) for i in range(48)]
    add_lofted_tube(deck_bm, ring30, circle_profile(4, 0.18, 0.06), mat_idx=m_ring, smooth=True, closed_loop=True)
    finalize_bmesh_object(deck_bm, "_preview_deck", deck_pal)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------------------
# Pure-Numpy Contact Sheet Stitcher with Crisp Bitmap Labels
# ---------------------------------------------------------------------------

FONT_5X7: dict[str, list[str]] = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
    ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
    "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
    "/": ["00001", "00010", "00100", "00100", "01000", "10000", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def draw_text(canvas: np.ndarray, text: str, x0: int, y0: int, scale: int = 2, color=(1.0, 0.98, 0.92, 1.0)) -> None:
    h, w, _ = canvas.shape
    cx = x0
    for ch in text.upper():
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        for ry, row in enumerate(glyph):
            for rx, bit in enumerate(row):
                if bit == "1":
                    py0 = y0 + ry * scale
                    px0 = cx + rx * scale
                    if 0 <= py0 and py0 + scale <= h and 0 <= px0 and px0 + scale <= w:
                        canvas[py0 : py0 + scale, px0 : px0 + scale] = color
        cx += 6 * scale


def stitch_contact_sheet(panel_records: list[dict], out_path: Path) -> None:
    pw, ph = 800, 450
    pad = 16
    bar_h = 40
    header_h = 54
    cols, rows = 3, 2
    total_w = cols * pw + (cols + 1) * pad
    total_h = header_h + rows * (ph + bar_h) + (rows + 1) * pad

    canvas = np.zeros((total_h, total_w, 4), dtype=np.float32)
    canvas[:, :] = (0.055, 0.068, 0.105, 1.0)

    draw_text(
        canvas,
        "GRAND BATTLE GROUDS - ANIME ARENAS BATCH 2 - CAM (0,-34,14)->(0,45,16)",
        pad + 8,
        16,
        scale=3,
        color=(0.98, 0.85, 0.32, 1.0),
    )

    for idx, rec in enumerate(panel_records):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (pw + pad)
        y0 = header_h + pad + r * (ph + bar_h + pad)

        canvas[y0 : y0 + bar_h, x0 : x0 + pw] = (0.10, 0.13, 0.20, 1.0)
        label = f"{rec['title']} | {rec['tris']} TRIS | {rec['kb']:.0f}KB | R>={rec['min_r']:.1f}M"
        draw_text(canvas, label, x0 + 10, y0 + 13, scale=2, color=(0.94, 0.97, 1.0, 1.0))

        img = bpy.data.images.load(str(rec["panel_png"]))
        arr = np.array(img.pixels[:], dtype=np.float32).reshape((img.size[1], img.size[0], 4))
        arr = np.flipud(arr)
        canvas[y0 + bar_h : y0 + bar_h + ph, x0 : x0 + pw] = arr[:ph, :pw]
        bpy.data.images.remove(img)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_img = bpy.data.images.new("ArenasBatch2ContactSheet", width=total_w, height=total_h, alpha=True)
    out_img.pixels.foreach_set(np.flipud(canvas).ravel())
    out_img.filepath_raw = str(out_path)
    out_img.file_format = "PNG"
    out_img.save()
    bpy.data.images.remove(out_img)


# ---------------------------------------------------------------------------
# Main Pipeline Execution
# ---------------------------------------------------------------------------

STAGES: list[tuple[str, Callable[[], tuple[bpy.types.Object, dict]]]] = [
    ("egghead_labophase", build_egghead_labophase),
    ("skypiea_shandora", build_skypiea_shandora),
    ("impel_down_inferno", build_impel_down_inferno),
    ("whole_cake_mirror", build_whole_cake_mirror),
    ("grandline_pirate_cove", build_grandline_pirate_cove),
    ("shibuya_neo_crossing", build_shibuya_neo_crossing),
]


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TEMP_PANELS_DIR.mkdir(parents=True, exist_ok=True)

    panel_records: list[dict] = []
    warnings: list[str] = []

    print("\n" + "=" * 84)
    print("GRAND BATTLE GROUDS — Blender 4.2 Anime Arena Sculptor (Batch 2: 6 Stages)")
    print("=" * 84)

    for slug, builder in STAGES:
        clear_scene()
        obj, meta = builder()
        stats = measure_object_stats(obj)
        glb_path = OUTPUT_DIR / f"{slug}.glb"
        size_bytes = export_glb(obj, glb_path)
        size_kb = size_bytes / 1024.0

        print(
            f"[OK] {slug}.glb | tris={stats['tris']:,} | verts={stats['verts']:,} "
            f"| size={size_kb:.1f} KB | minR={stats['min_r']:.2f}m | Z=[{stats['min_z']:.1f}, {stats['max_z']:.1f}]m"
        )

        if stats["min_r"] < MIN_CLEARANCE_RADIUS:
            warnings.append(f"{slug}: min_r={stats['min_r']:.2f}m < {MIN_CLEARANCE_RADIUS}m!")
        if not (TARGET_MIN_TRIS <= stats["tris"] <= TARGET_MAX_TRIS):
            warnings.append(f"{slug}: tris={stats['tris']} outside [{TARGET_MIN_TRIS}, {TARGET_MAX_TRIS}]!")

        panel_png = TEMP_PANELS_DIR / f"{slug}.png"
        setup_preview_environment_and_render(obj, meta, panel_png, res_x=800, res_y=450)
        panel_records.append(
            {
                "slug": slug,
                "title": meta["title"],
                "tris": stats["tris"],
                "kb": size_kb,
                "min_r": stats["min_r"],
                "max_z": stats["max_z"],
                "panel_png": panel_png,
            }
        )

    clear_scene()
    stitch_contact_sheet(panel_records, PREVIEW_OUT)
    print(f"\n[PREVIEW] Contact sheet saved: {PREVIEW_OUT}")

    if warnings:
        print("\n[WARNINGS]")
        for w in warnings:
            print(f"  ! {w}")
    else:
        print("\n[ALL CHECKS PASSED] Zero clearance violations & all triangle counts within target!")


if __name__ == "__main__":
    main()
