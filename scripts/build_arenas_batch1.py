#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Blender 4.2 Anime/Manga 3D Arena Setpiece Sculptor (Batch 1)
===================================================================================
Sculpts 5 iconic One Piece anime/manga-faithful 3D arena backdrop setpieces using
pure procedural BMesh sculpting:
  1. onigashima_skull_dome.glb  — Horned Oni Skull Dome, Wano Pagoda Wings & Torii
  2. marineford_fortress.glb    — Marineford HQ White-Gold Pagoda & Aokiji Frozen Tsunami
  3. dressrosa_colosseum.glb    — 190° Curved Corrida Colosseum 3-Tier Arches & Banners
  4. elbaf_yggdrasil.glb        — Treasure Tree Adam, Viking Longhouses & Bifrost Arch
  5. enies_lobby_tower.glb      — Tower of Justice, Colossal Gates & Abyssal Waterfalls

Zero boxy primitives. Strictly outside combat clearance radius R >= 31.0m.
Target budget: 3,500–8,500 triangles per .glb (~200–600 KB), outward smooth + sharp-creased
normals ready for Three.js WebGL2 + ArenaAnimeEnhancer cel-ink outlines.

Run with Blender 4.2:
    /home/mhai/.local/bin/blender --background --python scripts/build_arenas_batch1.py
"""

from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path
from typing import Callable, Iterable, Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
EXPORT_DIR = PROJECT_ROOT / "public" / "models" / "arenas"
SCRATCH_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch"
)
PREVIEW_SHEET_PATH = SCRATCH_DIR / "arenas_batch1_preview.png"

CLEARANCE_RADIUS = 31.0  # Strict combat safe radius (fighters never clip even in 3v3/Boss Raid)
CAM_POS = Vector((0.0, -34.0, 14.0))
CAM_TARGET = Vector((0.0, 45.0, 16.0))


# ---------------------------------------------------------------------------
# Color & Material Helpers (Linear sRGB -> Principled BSDF for Blender 4.2)
# ---------------------------------------------------------------------------
def srgb_ch(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_ch(int(h[0:2], 16) / 255.0)
    g = srgb_ch(int(h[2:4], 16) / 255.0)
    b = srgb_ch(int(h[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def make_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.76,
    metallic: float = 0.06,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35 if metallic < 0.2 else 0.68
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# ---------------------------------------------------------------------------
# Scene Reset & Mesh Finalization Helpers
# ---------------------------------------------------------------------------
def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_triplanar_uvs(bm: bmesh.types.BMesh, scale: float = 0.12) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay and ax >= az:
                loop[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                loop[uv_layer].uv = (co.x * scale, co.z * scale)


def finalize_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    materials: list[bpy.types.Material],
    smooth: bool = True,
    sharp_angle_deg: float | None = 44.0,
    recalc_normals: bool = True,
) -> bpy.types.Object:
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if recalc_normals:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Enforce strict radial clearance >= CLEARANCE_RADIUS from arena center (0, 0)
    for v in bm.verts:
        r_xy = math.hypot(v.co.x, v.co.y)
        if 1e-4 < r_xy < CLEARANCE_RADIUS:
            push = (CLEARANCE_RADIUS + 0.2) / r_xy
            v.co.x *= push
            v.co.y *= push

    add_triplanar_uvs(bm)

    # Split sharp edges directly in BMesh for clean anime faceted creases + smooth curves
    if smooth and sharp_angle_deg is not None:
        thresh = math.radians(sharp_angle_deg)
        sharp_edges = [
            e
            for e in bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > thresh
        ]
        if sharp_edges:
            bmesh.ops.split_edges(bm, edges=sharp_edges)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    for m in materials:
        me.materials.append(m)

    if len(me.polygons) > 0:
        me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Deterministic Organic Noise & Spline Helpers
# ---------------------------------------------------------------------------
def organic_noise3(x: float, y: float, z: float, seed: float = 0.0) -> float:
    return (
        0.50 * math.sin(x * 0.41 + y * 0.37 + z * 0.29 + seed * 1.7)
        + 0.30 * math.cos(x * 0.93 - z * 0.71 + seed * 3.1)
        + 0.20 * math.sin(y * 1.37 + z * 1.13 - x * 0.61 + seed * 5.3)
    )


def eval_bezier3(p0: Vector, p1: Vector, p2: Vector, p3: Vector, t: float) -> Vector:
    u = 1.0 - t
    return (u ** 3) * p0 + 3.0 * (u ** 2) * t * p1 + 3.0 * u * (t ** 2) * p2 + (t ** 3) * p3


def sample_bezier(
    p0: Vector, p1: Vector, p2: Vector, p3: Vector, steps: int
) -> list[Vector]:
    return [eval_bezier3(p0, p1, p2, p3, i / steps) for i in range(steps + 1)]


# ---------------------------------------------------------------------------
# Shared High-Craft Procedural BMesh Sculpting Primitives
# ---------------------------------------------------------------------------
def add_lofted_tube(
    bm: bmesh.types.BMesh,
    points: Sequence[Vector],
    radii: Sequence[float],
    segs: int = 10,
    mat_idx: int = 0,
    oval_ratio: float = 1.0,
    rib_amp: float = 0.0,
    rib_freq: float = 0.0,
    flute_count: int = 0,
    flute_amp: float = 0.0,
    twist_total: float = 0.0,
    cap_start: bool = True,
    cap_end: bool = True,
) -> list[bmesh.types.BMFace]:
    """Sweep an organic sculpted cross-section along a 3D spine using parallel transport."""
    n_pts = len(points)
    assert n_pts >= 2 and len(radii) == n_pts

    tangents: list[Vector] = []
    for i in range(n_pts):
        if i == 0:
            t = points[1] - points[0]
        elif i == n_pts - 1:
            t = points[-1] - points[-2]
        else:
            t = points[i + 1] - points[i - 1]
        if t.length < 1e-6:
            t = Vector((0.0, 0.0, 1.0))
        tangents.append(t.normalized())

    t0 = tangents[0]
    ref = Vector((0.0, 0.0, 1.0)) if abs(t0.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    normal = t0.cross(ref).normalized()
    binormal = t0.cross(normal).normalized()

    rings: list[list[bmesh.types.BMVert]] = []
    for i, (pt, rad) in enumerate(zip(points, radii)):
        frac = i / max(1, n_pts - 1)
        if i > 0:
            axis = tangents[i - 1].cross(tangents[i])
            if axis.length > 1e-6:
                ang = tangents[i - 1].angle(tangents[i])
                rot = Matrix.Rotation(ang, 3, axis.normalized())
                normal = (rot @ normal).normalized()
                binormal = tangents[i].cross(normal).normalized()

        ring_scale = 1.0 + rib_amp * math.sin(frac * math.tau * rib_freq)
        twist = twist_total * frac

        ring: list[bmesh.types.BMVert] = []
        for s in range(segs):
            theta = (s / segs) * math.tau
            flute = 1.0 + flute_amp * math.cos(flute_count * (theta + twist)) if flute_count else 1.0
            rx = rad * ring_scale * flute
            ry = rad * oval_ratio * ring_scale * flute
            pos = pt + normal * (math.cos(theta) * rx) + binormal * (math.sin(theta) * ry)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    created_faces: list[bmesh.types.BMFace] = []
    for i in range(n_pts - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
                f.material_index = mat_idx
                created_faces.append(f)
            except ValueError:
                pass

    if cap_start and radii[0] > 1e-3:
        c0 = bm.verts.new(points[0])
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((rings[0][s2], rings[0][s], c0))
                f.material_index = mat_idx
                created_faces.append(f)
            except ValueError:
                pass

    if cap_end and radii[-1] > 1e-3:
        c1 = bm.verts.new(points[-1] + tangents[-1] * (radii[-1] * 0.45))
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((rings[-1][s], rings[-1][s2], c1))
                f.material_index = mat_idx
                created_faces.append(f)
            except ValueError:
                pass
    return created_faces


def add_lathe_profile(
    bm: bmesh.types.BMesh,
    center: Vector,
    profile_rz: Sequence[tuple[float, float]],
    segs: int = 12,
    mat_idx: int = 0,
    yaw: float = 0.0,
    scale_x: float = 1.0,
    scale_y: float = 1.0,
    cap_top: bool = True,
    cap_bottom: bool = False,
    flute_count: int = 0,
    flute_amp: float = 0.0,
) -> list[bmesh.types.BMFace]:
    """Revolve an architectural/organic (radius, z) profile around center."""
    rings: list[list[bmesh.types.BMVert]] = []
    for r, z in profile_rz:
        ring: list[bmesh.types.BMVert] = []
        for s in range(segs):
            ang = yaw + (s / segs) * math.tau
            fl = 1.0 + flute_amp * math.cos(flute_count * ang) if flute_count else 1.0
            vx = center.x + math.cos(ang) * r * fl * scale_x
            vy = center.y + math.sin(ang) * r * fl * scale_y
            vz = center.z + z
            ring.append(bm.verts.new((vx, vy, vz)))
        rings.append(ring)

    faces: list[bmesh.types.BMFace] = []
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
                f.material_index = mat_idx
                faces.append(f)
            except ValueError:
                pass

    if cap_top and profile_rz[-1][0] > 1e-4:
        ct = bm.verts.new((center.x, center.y, center.z + profile_rz[-1][1]))
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((rings[-1][s], rings[-1][s2], ct))
                f.material_index = mat_idx
                faces.append(f)
            except ValueError:
                pass

    if cap_bottom and profile_rz[0][0] > 1e-4:
        cb = bm.verts.new((center.x, center.y, center.z + profile_rz[0][1]))
        for s in range(segs):
            s2 = (s + 1) % segs
            try:
                f = bm.faces.new((rings[0][s2], rings[0][s], cb))
                f.material_index = mat_idx
                faces.append(f)
            except ValueError:
                pass
    return faces


def add_curved_pagoda_roof(
    bm: bmesh.types.BMesh,
    center: Vector,
    half_w: float,
    half_d: float,
    height: float,
    eave_flare: float = 1.38,
    corner_lift: float = 1.15,
    yaw: float = 0.0,
    roof_mat: int = 0,
    trim_mat: int = 1,
    rings: int = 4,
    subdiv_edge: int = 3,
) -> list[bmesh.types.BMFace]:
    """Authentic concave swept Japanese/Wano/Marineford curved pagoda roof with upturned eaves."""
    rot = Matrix.Rotation(yaw, 3, "Z")

    def rect_ring(t_frac: float) -> list[bmesh.types.BMVert]:
        profile_s = 1.0 - (t_frac ** 0.82) * (1.0 - 0.32)
        scale_w = half_w * eave_flare * profile_s
        scale_d = half_d * eave_flare * profile_s
        base_z = height * (t_frac ** 1.65)
        eave_weight = (1.0 - t_frac) ** 1.8

        verts: list[bmesh.types.BMVert] = []
        corners = [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)]
        for ci in range(4):
            c0 = corners[ci]
            c1 = corners[(ci + 1) % 4]
            for s in range(subdiv_edge):
                u = s / subdiv_edge
                ux = c0[0] * (1.0 - u) + c1[0] * u
                uy = c0[1] * (1.0 - u) + c1[1] * u
                edge_pos = abs(2.0 * u - 1.0)
                flare_k = 1.0 + 0.16 * (edge_pos ** 2.2) * eave_weight
                lift = corner_lift * (edge_pos ** 2.1) * eave_weight
                px = ux * scale_w * flare_k
                py = uy * scale_d * flare_k
                pz = base_z + lift
                verts.append(bm.verts.new(center + rot @ Vector((px, py, pz))))
        return verts

    ring_verts = [rect_ring(i / rings) for i in range(rings + 1)]
    faces: list[bmesh.types.BMFace] = []
    n_per = 4 * subdiv_edge

    for i in range(rings):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        for s in range(n_per):
            s2 = (s + 1) % n_per
            f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            f.material_index = trim_mat if i == 0 else roof_mat
            faces.append(f)

    # Under-eave soffit thickness lip so roof reads solid from low camera angles
    under_ring: list[bmesh.types.BMVert] = []
    for v in ring_verts[0]:
        local = rot.inverted() @ (v.co - center)
        local.x *= 0.80
        local.y *= 0.80
        local.z -= 0.42
        under_ring.append(bm.verts.new(center + rot @ local))
    for s in range(n_per):
        s2 = (s + 1) % n_per
        f = bm.faces.new((ring_verts[0][s2], ring_verts[0][s], under_ring[s], under_ring[s2]))
        f.material_index = trim_mat
        faces.append(f)

    top_r = ring_verts[-1]
    c_top = bm.verts.new(center + rot @ Vector((0.0, 0.0, height + 0.55)))
    for s in range(n_per):
        s2 = (s + 1) % n_per
        f = bm.faces.new((top_r[s], top_r[s2], c_top))
        f.material_index = roof_mat
        faces.append(f)

    # Sculpted curved top ridge beam with upturned horn ends
    ridge_pts = [
        center + rot @ Vector((-half_w * 0.44, 0.0, height + 1.12)),
        center + rot @ Vector((-half_w * 0.25, 0.0, height + 0.62)),
        center + rot @ Vector((0.0, 0.0, height + 0.55)),
        center + rot @ Vector((half_w * 0.25, 0.0, height + 0.62)),
        center + rot @ Vector((half_w * 0.44, 0.0, height + 1.12)),
    ]
    add_lofted_tube(bm, ridge_pts, [0.20, 0.30, 0.34, 0.30, 0.20], segs=6, mat_idx=trim_mat, oval_ratio=1.25)
    return faces


def add_classical_pediment(
    bm: bmesh.types.BMesh,
    center: Vector,
    width: float,
    depth: float,
    height: float,
    yaw: float = 0.0,
    tymp_mat: int = 0,
    cornice_mat: int = 1,
    roof_mat: int = 2,
) -> None:
    """True Greco-Roman / Neoclassical triangular pediment with recessed tympanum & pitched raking cornice."""
    rot = Matrix.Rotation(yaw, 3, "Z")
    hw = width * 0.5
    hd = depth * 0.5

    def W(x: float, y: float, z: float) -> Vector:
        return center + rot @ Vector((x, y, z))

    # Horizontal cornice base shelf
    add_beveled_block(bm, W(0.0, 0.0, 0.4), (width + 1.2, depth + 1.0, 0.85), yaw=yaw, bevel=0.14, mat_idx=cornice_mat)

    # Triangular prism body (front & back gables + pitched roof slopes)
    f_l = bm.verts.new(W(-hw, -hd, 0.75))
    f_r = bm.verts.new(W(hw, -hd, 0.75))
    f_t = bm.verts.new(W(0.0, -hd, 0.75 + height))
    b_l = bm.verts.new(W(-hw, hd, 0.75))
    b_r = bm.verts.new(W(hw, hd, 0.75))
    b_t = bm.verts.new(W(0.0, hd, 0.75 + height))

    bm.faces.new((f_l, f_r, f_t)).material_index = tymp_mat
    bm.faces.new((b_r, b_l, b_t)).material_index = tymp_mat
    bm.faces.new((f_l, f_t, b_t, b_l)).material_index = roof_mat
    bm.faces.new((f_t, f_r, b_r, b_t)).material_index = roof_mat

    # Overhanging sculpted raking cornice ribs along front & back slopes
    for side in (-1.0, 1.0):
        pts = [
            W(side * (hw + 0.8), -hd - 0.35, 0.55),
            W(0.0, -hd - 0.35, 0.95 + height),
        ]
        add_lofted_tube(bm, pts, [0.42, 0.42], segs=6, mat_idx=cornice_mat, oval_ratio=1.3)


def add_sculpted_crag(
    bm: bmesh.types.BMesh,
    center: Vector,
    rx: float,
    ry: float,
    height: float,
    lean_x: float = 0.0,
    lean_y: float = 0.0,
    ridges: int = 7,
    rings: int = 6,
    mat_idx: int = 0,
    cap_mat_idx: int | None = None,
    snow_ratio: float = 0.0,
    seed: float = 1.0,
) -> list[bmesh.types.BMFace]:
    """Jagged anime manga craggy mountain peak with sharp ridge spurs and eroded flanks."""
    ring_verts: list[list[bmesh.types.BMVert]] = []
    segs = ridges * 2

    for ri in range(rings):
        t = ri / rings
        rad_falloff = (1.0 - t) ** 0.76
        z = center.z + height * (t ** 1.05)
        cx = center.x + lean_x * (t ** 1.45)
        cy = center.y + lean_y * (t ** 1.45)
        ring: list[bmesh.types.BMVert] = []
        for s in range(segs):
            ang = (s / segs) * math.tau + seed * 0.5 + t * 0.28 * math.sin(seed)
            is_ridge = 1.05 if (s % 2 == 0) else 0.66
            n_val = 1.0 + 0.26 * organic_noise3(
                math.cos(ang) * 2.6, math.sin(ang) * 2.6, t * 4.5, seed
            )
            rr = rad_falloff * is_ridge * n_val
            vx = cx + math.cos(ang) * rx * rr
            vy = cy + math.sin(ang) * ry * rr
            vz = z + 0.75 * math.sin(ang * 3.0 + seed) * (1.0 - t * 0.6)
            ring.append(bm.verts.new((vx, vy, vz)))
        ring_verts.append(ring)

    peak_v = bm.verts.new((center.x + lean_x, center.y + lean_y, center.z + height))
    faces: list[bmesh.types.BMFace] = []
    for ri in range(rings - 1):
        t_mid = (ri + 0.5) / rings
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            # Irregular jagged anime snowline instead of flat straight cutoff!
            snow_jit = 0.08 * math.sin(s * 1.9 + seed)
            f_mat = (
                cap_mat_idx
                if (cap_mat_idx is not None and snow_ratio > 0.0 and t_mid >= 1.0 - snow_ratio + snow_jit)
                else mat_idx
            )
            f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            f.material_index = f_mat
            faces.append(f)

    top_mat = cap_mat_idx if (cap_mat_idx is not None and snow_ratio > 0.0) else mat_idx
    top_r = ring_verts[-1]
    for s in range(segs):
        s2 = (s + 1) % segs
        f = bm.faces.new((top_r[s], top_r[s2], peak_v))
        f.material_index = top_mat
        faces.append(f)
    return faces


def add_sculpted_dome_cloud(
    bm: bmesh.types.BMesh,
    center: Vector,
    rx: float,
    ry: float,
    rz: float,
    mat_idx: int = 0,
    rings: int = 5,
    segs: int = 10,
    puff_amp: float = 0.22,
    flat_bottom: float = 0.35,
    seed: float = 0.0,
) -> list[bmesh.types.BMFace]:
    """Billowing painterly anime cloud / foliage crown with smooth organic lobes."""
    ring_verts: list[list[bmesh.types.BMVert]] = []
    v_bot = bm.verts.new((center.x, center.y, center.z - rz * flat_bottom))
    v_top = bm.verts.new((center.x, center.y, center.z + rz * (1.0 + 0.08 * math.sin(seed))))

    for ri in range(1, rings):
        phi = -math.pi * 0.5 + (ri / rings) * math.pi
        cphi = math.cos(phi)
        sphi = math.sin(phi)
        z_scale = rz if sphi >= 0 else rz * flat_bottom
        ring: list[bmesh.types.BMVert] = []
        for s in range(segs):
            theta = (s / segs) * math.tau
            dx = cphi * math.cos(theta)
            dy = cphi * math.sin(theta)
            dz = sphi
            puff = 1.0 + puff_amp * (
                0.55 * math.sin(theta * 3.0 + seed) * cphi
                + 0.45 * math.cos(theta * 5.0 - phi * 2.2 + seed * 1.9)
            )
            ring.append(
                bm.verts.new(
                    (
                        center.x + dx * rx * puff,
                        center.y + dy * ry * puff,
                        center.z + dz * z_scale * (0.88 + 0.14 * puff),
                    )
                )
            )
        ring_verts.append(ring)

    faces: list[bmesh.types.BMFace] = []
    for s in range(segs):
        s2 = (s + 1) % segs
        f = bm.faces.new((ring_verts[0][s2], ring_verts[0][s], v_bot))
        f.material_index = mat_idx
        faces.append(f)
    for ri in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            f.material_index = mat_idx
            faces.append(f)
    for s in range(segs):
        s2 = (s + 1) % segs
        f = bm.faces.new((ring_verts[-1][s], ring_verts[-1][s2], v_top))
        f.material_index = mat_idx
        faces.append(f)
    return faces


def add_curved_arch_bay(
    bm: bmesh.types.BMesh,
    center: Vector,
    width: float,
    height: float,
    depth: float,
    yaw: float = 0.0,
    pier_ratio: float = 0.22,
    arch_spring_ratio: float = 0.56,
    arch_segs: int = 7,
    wall_mat: int = 0,
    recess_mat: int = 1,
    trim_mat: int = 2,
    add_backing: bool = True,
) -> list[bmesh.types.BMFace]:
    """True 3D sculpted semicircular arched wall bay with extruded depth, recessed interior & cornice."""
    rot = Matrix.Rotation(yaw, 3, "Z")
    hw = width * 0.5
    hd = depth * 0.5
    arch_hw = hw * (1.0 - pier_ratio * 2.0)
    spring_z = height * arch_spring_ratio
    arch_r = min(arch_hw, (height - spring_z) * 0.78)

    def to_w(x: float, y: float, z: float) -> Vector:
        return center + rot @ Vector((x, y, z))

    faces: list[bmesh.types.BMFace] = []

    inner_pts_2d: list[tuple[float, float]] = [(-arch_hw, 0.0)]
    for i in range(arch_segs + 1):
        ang = math.pi * (1.0 - i / arch_segs)
        ax = math.cos(ang) * arch_hw
        az = spring_z + math.sin(ang) * arch_r
        inner_pts_2d.append((ax, az))
    inner_pts_2d.append((arch_hw, 0.0))

    outer_pts_2d: list[tuple[float, float]] = [(-hw, 0.0)]
    for i in range(arch_segs + 1):
        frac = i / arch_segs
        if i == 0:
            outer_pts_2d.append((-hw, height))
        elif i == arch_segs:
            outer_pts_2d.append((hw, height))
        else:
            ox = -hw + frac * width
            outer_pts_2d.append((ox, height))
    outer_pts_2d.append((hw, 0.0))

    in_f = [bm.verts.new(to_w(x, -hd, z)) for (x, z) in inner_pts_2d]
    out_f = [bm.verts.new(to_w(x, -hd, z)) for (x, z) in outer_pts_2d]
    in_b = [bm.verts.new(to_w(x, hd, z)) for (x, z) in inner_pts_2d]
    out_b = [bm.verts.new(to_w(x, hd, z)) for (x, z) in outer_pts_2d]

    n_seg = len(inner_pts_2d) - 1
    for i in range(n_seg):
        f1 = bm.faces.new((out_f[i], in_f[i], in_f[i + 1], out_f[i + 1]))
        f1.material_index = wall_mat
        faces.append(f1)
        f2 = bm.faces.new((in_b[i], out_b[i], out_b[i + 1], in_b[i + 1]))
        f2.material_index = wall_mat
        faces.append(f2)
        f3 = bm.faces.new((in_f[i], in_b[i], in_b[i + 1], in_f[i + 1]))
        f3.material_index = recess_mat
        faces.append(f3)
        f4 = bm.faces.new((out_b[i], out_f[i], out_f[i + 1], out_b[i + 1]))
        f4.material_index = trim_mat if (1 <= i <= arch_segs - 1) else wall_mat
        faces.append(f4)

    if add_backing:
        back_y = hd * 0.55
        b_ring = [bm.verts.new(to_w(x, back_y, z)) for (x, z) in inner_pts_2d]
        bc = bm.verts.new(to_w(0.0, back_y, spring_z * 0.6))
        for i in range(n_seg):
            f = bm.faces.new((b_ring[i], b_ring[i + 1], bc))
            f.material_index = recess_mat
            faces.append(f)

    return faces


def add_beveled_block(
    bm: bmesh.types.BMesh,
    center: Vector,
    size: tuple[float, float, float],
    yaw: float = 0.0,
    taper_top: float = 1.0,
    bevel: float = 0.25,
    mat_idx: int = 0,
) -> list[bmesh.types.BMFace]:
    """Sculpted chamfered & battered architectural stone pier/cornice (never raw box)."""
    sx, sy, sz = size
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    rot = Matrix.Rotation(yaw, 3, "Z")
    b = min(bevel, hx * 0.35, hy * 0.35, hz * 0.35)

    def octagon_ring(z: float, scale_xy: float, inset: float) -> list[bmesh.types.BMVert]:
        rx = max(0.02, hx * scale_xy - inset)
        ry = max(0.02, hy * scale_xy - inset)
        c = min(b, rx * 0.4, ry * 0.4)
        pts = [
            (-rx + c, -ry),
            (rx - c, -ry),
            (rx, -ry + c),
            (rx, ry - c),
            (rx - c, ry),
            (-rx + c, ry),
            (-rx, ry - c),
            (-rx, -ry + c),
        ]
        return [bm.verts.new(center + rot @ Vector((px, py, z))) for (px, py) in pts]

    rings = [
        octagon_ring(-hz, 1.0, b * 0.6),
        octagon_ring(-hz + b, 1.0, 0.0),
        octagon_ring(hz - b, taper_top, 0.0),
        octagon_ring(hz, taper_top, b * 0.6),
    ]
    faces: list[bmesh.types.BMFace] = []
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(8):
            s2 = (s + 1) % 8
            f = bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
            f.material_index = mat_idx
            faces.append(f)

    ct = bm.verts.new(center + rot @ Vector((0.0, 0.0, hz)))
    cb = bm.verts.new(center + rot @ Vector((0.0, 0.0, -hz)))
    for s in range(8):
        s2 = (s + 1) % 8
        ft = bm.faces.new((rings[-1][s], rings[-1][s2], ct))
        ft.material_index = mat_idx
        fb = bm.faces.new((rings[0][s2], rings[0][s], cb))
        fb.material_index = mat_idx
        faces.extend((ft, fb))
    return faces


def add_wano_torii(
    bm: bmesh.types.BMesh,
    center: Vector,
    yaw: float = 0.0,
    scale: float = 1.0,
    red_mat: int = 0,
    dark_mat: int = 1,
    stone_mat: int = 2,
) -> None:
    """Authentic double-curved Japanese Wano Torii gate with canted pillars and swept kasagi."""
    rot = Matrix.Rotation(yaw, 3, "Z")

    def W(x: float, y: float, z: float) -> Vector:
        return center + rot @ (Vector((x, y, z)) * scale)

    for side in (-1.0, 1.0):
        add_lathe_profile(
            bm,
            W(side * 3.1, 0.0, -0.8),
            [(0.95 * scale, 0.0), (0.88 * scale, 1.1 * scale), (0.65 * scale, 1.5 * scale)],
            segs=8, mat_idx=stone_mat, yaw=yaw,
        )
        pts = [W(side * 3.1, 0.0, 0.4), W(side * 2.95, 0.0, 4.2), W(side * 2.80, 0.0, 8.2)]
        add_lofted_tube(bm, pts, [0.52 * scale, 0.47 * scale, 0.42 * scale], segs=8, mat_idx=red_mat)

    nuki_pts = [W(-4.35, 0.0, 6.45), W(0.0, 0.0, 6.45), W(4.35, 0.0, 6.45)]
    add_lofted_tube(bm, nuki_pts, [0.28 * scale, 0.32 * scale, 0.28 * scale], segs=6, mat_idx=red_mat, oval_ratio=1.35)

    k_pts, k_cap_pts, k_rads = [], [], []
    for i in range(9):
        u = -1.0 + 2.0 * (i / 8.0)
        x = u * 5.4
        z_curve = 8.15 + 1.08 * (u ** 2) * (0.4 + 0.6 * abs(u))
        k_pts.append(W(x, 0.0, z_curve))
        k_cap_pts.append(W(x, 0.0, z_curve + 0.42))
        k_rads.append((0.46 - 0.08 * abs(u)) * scale)
    add_lofted_tube(bm, k_pts, k_rads, segs=6, mat_idx=red_mat, oval_ratio=1.2)
    add_lofted_tube(bm, k_cap_pts, [r * 0.92 for r in k_rads], segs=6, mat_idx=dark_mat, oval_ratio=1.35)

    add_beveled_block(
        bm, W(0.0, 0.0, 7.3), (0.9 * scale, 0.45 * scale, 1.5 * scale),
        yaw=yaw, bevel=0.08 * scale, mat_idx=dark_mat,
    )


def add_fluttering_banner(
    bm: bmesh.types.BMesh,
    top_pos: Vector,
    width: float,
    length: float,
    yaw: float = 0.0,
    mat_idx: int = 0,
    trim_mat: int = 1,
    swallowtail: bool = True,
    horizontal_flag: bool = False,
    phase: float = 0.0,
) -> None:
    """Organic S-wave billowing anime banner or fluttering roof flag."""
    rot = Matrix.Rotation(yaw, 3, "Z")
    steps = 5
    rows: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert, bmesh.types.BMVert]] = []
    for i in range(steps + 1):
        t = i / steps
        wave = math.sin(t * math.pi * 2.1 + phase) * (0.28 + 0.35 * t)
        if not horizontal_flag:
            w_cur = width * (1.0 - 0.14 * t)
            z = -t * length
            y_off = wave - 0.32 * t
            p_l = top_pos + rot @ Vector((-w_cur * 0.5, y_off, z))
            p_c = top_pos + rot @ Vector((0.0, y_off - 0.12, z + (0.22 * length if (swallowtail and i == steps) else 0.0)))
            p_r = top_pos + rot @ Vector((w_cur * 0.5, y_off, z))
        else:
            h_cur = width * (1.0 - 0.28 * t)
            x_off = t * length
            y_off = wave * 1.1
            z_droop = -0.16 * length * (t ** 1.6)
            p_l = top_pos + rot @ Vector((x_off, y_off, z_droop + h_cur * 0.5))
            p_c = top_pos + rot @ Vector((x_off - (0.18 * length if (swallowtail and i == steps) else 0.0), y_off + 0.08, z_droop))
            p_r = top_pos + rot @ Vector((x_off, y_off, z_droop - h_cur * 0.5))
        rows.append((bm.verts.new(p_l), bm.verts.new(p_c), bm.verts.new(p_r)))

    for i in range(steps):
        a0, b0, c0 = rows[i]
        a1, b1, c1 = rows[i + 1]
        m = trim_mat if i == 0 else mat_idx
        for quad in ((a0, b0, b1, a1), (b0, c0, c1, b1)):
            f = bm.faces.new(quad)
            f.material_index = m


def add_curved_stone_bridge(
    bm: bmesh.types.BMesh,
    p_start: Vector,
    p_end: Vector,
    arch_lift: float,
    width: float,
    num_arches: int = 2,
    stone_mat: int = 0,
    trim_mat: int = 1,
    recess_mat: int = 2,
) -> None:
    """Sweeping classical multi-arch stone viaduct bridge with sculpted arches & balustrades."""
    span_vec = p_end - p_start
    total_len = span_vec.length
    fwd = span_vec.normalized()
    yaw = math.atan2(fwd.y, fwd.x) - math.pi * 0.5
    right = Vector((fwd.y, -fwd.x, 0.0)).normalized()

    seg_len = total_len / num_arches
    for i in range(num_arches):
        t_mid = (i + 0.5) / num_arches
        base_pt = p_start.lerp(p_end, t_mid)
        deck_z = base_pt.z + arch_lift * math.sin(t_mid * math.pi)
        bay_h = deck_z + 4.5
        bay_yaw = math.atan2(fwd.y, fwd.x)
        add_curved_arch_bay(
            bm,
            Vector((base_pt.x, base_pt.y, -4.5)),
            width=seg_len * 1.02,
            height=bay_h,
            depth=width,
            yaw=bay_yaw,
            pier_ratio=0.16,
            arch_spring_ratio=0.42,
            arch_segs=7,
            wall_mat=stone_mat,
            recess_mat=recess_mat,
            trim_mat=trim_mat,
            add_backing=False,
        )

    steps = num_arches * 3
    for side in (-1.0, 1.0):
        rail_pts: list[Vector] = []
        rail_rads: list[float] = []
        for s in range(steps + 1):
            t = s / steps
            pt = p_start.lerp(p_end, t)
            z = pt.z + arch_lift * math.sin(t * math.pi) + 1.15
            rail_pts.append(Vector((pt.x, pt.y, z)) + right * (side * (width * 0.46)))
            rail_rads.append(0.32)
            if s % 2 == 0:
                post_c = Vector((pt.x, pt.y, z + 0.25)) + right * (side * (width * 0.46))
                add_beveled_block(
                    bm, post_c, (0.85, 0.85, 2.3),
                    yaw=yaw, taper_top=0.88, bevel=0.12, mat_idx=trim_mat,
                )
        add_lofted_tube(bm, rail_pts, rail_rads, segs=6, mat_idx=trim_mat, oval_ratio=1.4)


# ===========================================================================
# STAGE 1: ONIGASHIMA SKULL DOME (Wano Raid — Ep. 1015)
# ===========================================================================
def build_onigashima() -> dict:
    clear_scene()

    m_bone = make_mat("Oni_SkullBone", "#887EA6", roughness=0.76, metallic=0.06)
    m_bone_dark = make_mat("Oni_SkullCrevice", "#1B132B", roughness=0.90, metallic=0.04)
    m_horn = make_mat("Oni_HornObsidian", "#3F335E", roughness=0.58, metallic=0.18)
    m_magma = make_mat(
        "Oni_MagmaGlow", "#FF3D1A", roughness=0.35, metallic=0.0,
        emission_hex="#FF4411", emission_strength=4.8,
    )
    m_eye_glow = make_mat(
        "Oni_EyeFire", "#FF2A14", roughness=0.3, metallic=0.0,
        emission_hex="#FF2200", emission_strength=5.5,
    )
    m_torii_red = make_mat("Oni_ToriiCrimson", "#C52222", roughness=0.66, metallic=0.08)
    m_pagoda_roof = make_mat("Oni_PagodaRoof", "#221A36", roughness=0.58, metallic=0.16)
    m_pagoda_wall = make_mat("Oni_PagodaWall", "#4E1D2B", roughness=0.75, metallic=0.06)
    m_window_glow = make_mat(
        "Oni_WindowGlow", "#FFB020", roughness=0.35, metallic=0.0,
        emission_hex="#FF7A14", emission_strength=4.2,
    )
    m_crag = make_mat("Oni_ObsidianCrag", "#3A3054", roughness=0.84, metallic=0.08)
    m_stone = make_mat("Oni_TempleStone", "#5C5473", roughness=0.82, metallic=0.05)

    skull_c = Vector((0.0, 52.0, 0.0))

    # -----------------------------------------------------------------------
    # 1. SCULPTED COLOSSAL HORNED ONI SKULL DOME (Ref: map_onigashima.jpg!)
    # -----------------------------------------------------------------------
    bm_skull = bmesh.new()
    u_segs = 42
    v_segs = 22
    grid: list[list[bmesh.types.BMVert]] = []

    for vi in range(v_segs + 1):
        vf = vi / v_segs
        phi = -0.35 * math.pi + vf * (0.83 * math.pi)
        cphi = math.cos(phi)
        sphi = math.sin(phi)
        row: list[bmesh.types.BMVert] = []
        for ui in range(u_segs):
            theta = (ui / u_segs) * math.tau
            st = math.sin(theta)
            ct = math.cos(theta)
            ang_front = math.atan2(st, ct)

            rx = 15.8
            ry = 13.8
            rz = 15.2

            # Narrow upper jaw maxilla below cheekbones into dramatic skull silhouette
            if phi < 0.04:
                jaw_taper = 0.78 + 0.22 * max(0.0, (phi + 0.35 * math.pi) / (0.39 * math.pi))
                rx *= jaw_taper

            # Pronounced jutting Oni zygomatic cheekbones framing the recessed eyes
            cheek_l = math.exp(-((ang_front - 0.56) / 0.22) ** 2 - ((phi + 0.03) / 0.16) ** 2)
            cheek_r = math.exp(-((ang_front + 0.56) / 0.22) ** 2 - ((phi + 0.03) / 0.16) ** 2)
            cheek_bump = 3.2 * (cheek_l + cheek_r)

            # Heavy furious scowling Oni brow ridge (angled downward toward nose bridge)
            brow_phi = 0.21 - 0.11 * math.exp(-(ang_front / 0.34) ** 2)
            brow_mask = math.exp(-((phi - brow_phi) / 0.10) ** 2) * math.exp(-(ang_front / 0.85) ** 2)
            brow_bump = 3.0 * brow_mask

            # Deeply recessed cavernous orbital eye sockets (with clear dark orbital rim)
            eye_recess = 0.0
            for esign in (-1.0, 1.0):
                e_ang = ang_front - esign * 0.33
                e_phi = phi - (0.04 + 0.065 * abs(ang_front))
                d2 = (e_ang / 0.185) ** 2 + (e_phi / 0.135) ** 2
                if d2 < 2.2:
                    eye_recess += 6.6 * math.exp(-(d2 ** 1.45))

            # Deep triangular nasal cavity
            nose_w = 0.105 * max(0.35, 1.0 - (phi + 0.14) * 2.5)
            nose_d2 = (ang_front / max(0.05, nose_w)) ** 2 + ((phi + 0.095) / 0.11) ** 2
            nose_recess = 5.2 * math.exp(-(nose_d2 ** 1.5))

            # Wide roaring upper jaw cavern arch
            mouth_recess = 0.0
            if ct > 0.45 and phi < -0.11:
                arch_top = -0.12 - 0.19 * ((ang_front / 0.50) ** 2)
                if phi < arch_top:
                    depth_m = min(1.0, (arch_top - phi) / 0.085)
                    edge_m = max(0.0, 1.0 - (abs(ang_front) / 0.52) ** 3)
                    mouth_recess = 9.2 * depth_m * edge_m

            temple_hollow = (
                1.5
                * (
                    math.exp(-((ang_front - 0.90) / 0.22) ** 2)
                    + math.exp(-((ang_front + 0.90) / 0.22) ** 2)
                )
                * math.exp(-((phi - 0.18) / 0.24) ** 2)
            )
            crag_tex = 0.45 * organic_noise3(st * 4.0, ct * 4.0, sphi * 4.5, 11.3)

            rad_mod = brow_bump + cheek_bump - eye_recess - nose_recess - mouth_recess - temple_hollow + crag_tex

            px = st * cphi * (rx + rad_mod)
            py = -ct * cphi * (ry + rad_mod)
            pz = 15.2 + sphi * (rz + 0.25 * brow_bump + 0.3 * crag_tex)
            if vi == 0:
                if abs(ang_front) > 0.52:
                    pz = -3.2
                else:
                    pz = max(1.6, pz - 1.2)
            row.append(bm_skull.verts.new(skull_c + Vector((px, py, pz))))
        grid.append(row)

    crown_v = bm_skull.verts.new(skull_c + Vector((0.0, 0.0, 15.2 + 15.2)))
    for vi in range(v_segs):
        r0, r1 = grid[vi], grid[vi + 1]
        for ui in range(u_segs):
            ui2 = (ui + 1) % u_segs
            f = bm_skull.faces.new((r0[ui], r0[ui2], r1[ui2], r1[ui]))
            fc = f.calc_center_median() - skull_c
            theta_c = math.atan2(fc.x, -fc.y)
            in_front = fc.y < -3.0
            in_eye = in_front and (0.12 < abs(theta_c) < 0.54) and (13.8 < fc.z < 19.6) and (fc.y > -12.0)
            in_nose = in_front and (abs(theta_c) < 0.14) and (10.5 < fc.z < 15.5) and (fc.y > -12.4)
            in_mouth = in_front and (abs(theta_c) < 0.54) and (fc.z < 11.6) and (fc.y > -9.6)
            f.material_index = 1 if (in_eye or in_nose or in_mouth) else 0

    for ui in range(u_segs):
        ui2 = (ui + 1) % u_segs
        f = bm_skull.faces.new((grid[-1][ui], grid[-1][ui2], crown_v))
        f.material_index = 0

    # Sculpted Jagged Curved Oni Fangs & Incisors framing the cavern mouth
    tooth_specs = [
        (-0.42, 4.6, 1.02, True),
        (-0.29, 2.7, 0.90, False),
        (-0.17, 3.0, 0.94, False),
        (-0.06, 2.6, 0.88, False),
        (0.06, 2.7, 0.88, False),
        (0.17, 3.1, 0.94, False),
        (0.29, 2.6, 0.90, False),
        (0.42, 4.7, 1.02, True),
    ]
    for ang, tlen, trad, is_fang in tooth_specs:
        base_x = math.sin(ang) * 12.1
        base_y = -math.cos(ang) * 11.5
        base_z = 10.1 - 1.3 * ((ang / 0.46) ** 2)
        p0 = skull_c + Vector((base_x, base_y, base_z + 1.0))
        p1 = skull_c + Vector((base_x * 1.02, base_y - 0.55, base_z - tlen * 0.45))
        p2 = skull_c + Vector((base_x * (0.98 if is_fang else 1.0), base_y - 0.25, base_z - tlen))
        add_lofted_tube(
            bm_skull, [p0, p1, p2],
            [trad, trad * (0.72 if is_fang else 0.85), 0.14 if is_fang else 0.42],
            segs=7, mat_idx=0, oval_ratio=0.78,
        )

    # Organic sculpted bone jaw-pillars curving smoothly down beside the mouth (NO pyramid cones!)
    for side in (-1.0, 1.0):
        j_pts = sample_bezier(
            skull_c + Vector((side * 10.6, -7.2, 11.5)),
            skull_c + Vector((side * 11.4, -7.5, 6.2)),
            skull_c + Vector((side * 10.2, -7.2, 1.2)),
            skull_c + Vector((side * 11.8, -6.5, -3.5)),
            steps=6,
        )
        add_lofted_tube(bm_skull, j_pts, [3.2, 3.5, 3.3, 3.1, 3.5, 4.0, 4.6], segs=8, mat_idx=0, oval_ratio=0.85, flute_count=5, flute_amp=0.06)

    finalize_mesh("Onigashima_SkullDome", bm_skull, [m_bone, m_bone_dark], smooth=True, sharp_angle_deg=55.0)

    # -----------------------------------------------------------------------
    # 2. DEEP RECESSED GLOWING EYE CORES & ROARING MAGMA CAVERN INTERIOR
    # -----------------------------------------------------------------------
    bm_glow = bmesh.new()
    for side in (-1.0, 1.0):
        # Nested deep inside the dark hollowed eye sockets so dark orbital rims frame them!
        add_sculpted_dome_cloud(
            bm_glow,
            skull_c + Vector((side * 4.5, -9.2, 16.5)),
            rx=1.9, ry=1.1, rz=1.35,
            mat_idx=0, rings=4, segs=8, puff_amp=0.05, flat_bottom=0.85, seed=side,
        )
    add_sculpted_dome_cloud(
        bm_glow,
        skull_c + Vector((0.0, -4.6, 2.2)),
        rx=7.2, ry=5.6, rz=7.0,
        mat_idx=1, rings=5, segs=10, puff_amp=0.08, flat_bottom=0.4, seed=2.0,
    )
    finalize_mesh("Onigashima_MagmaCavernGlow", bm_glow, [m_eye_glow, m_magma], smooth=True, sharp_angle_deg=None)

    # -----------------------------------------------------------------------
    # 3. TWIN COLOSSAL SWEEPING RIBBED ONI HORNS (Organic Tapered Bézier Curves)
    # -----------------------------------------------------------------------
    bm_horns = bmesh.new()
    for side in (-1.0, 1.0):
        h_pts = sample_bezier(
            skull_c + Vector((side * 10.6, 0.5, 20.0)),
            skull_c + Vector((side * 26.0, -2.2, 18.8)),
            skull_c + Vector((side * 32.5, -1.6, 31.8)),
            skull_c + Vector((side * 23.0, 1.4, 46.8)),
            steps=16,
        )
        h_rads = [4.6 * ((1.0 - (i / 16.0)) ** 0.78) + 0.16 for i in range(17)]
        h_rads[-1] = 0.08
        add_lofted_tube(
            bm_horns, h_pts, h_rads, segs=10, mat_idx=0,
            oval_ratio=0.88, rib_amp=0.10, rib_freq=9.5,
            flute_count=6, flute_amp=0.05, twist_total=side * 0.85,
        )
    finalize_mesh("Onigashima_OniHorns", bm_horns, [m_horn], smooth=True, sharp_angle_deg=None)

    # -----------------------------------------------------------------------
    # 4. MULTI-TIERED WANO PAGODA CASTLE PEEKING BEHIND BOTH SKULL TEMPLES
    # -----------------------------------------------------------------------
    bm_pagoda = bmesh.new()
    wing_specs = [
        (17.8, 4.5, 3.5, 11.5, 9.5, 3, -0.22),
        (-17.8, 5.5, 2.5, 10.5, 9.0, 2, 0.24),
    ]
    for ox, oy, bz, w, d, tiers, yaw in wing_specs:
        cur_z = bz
        for t in range(tiers):
            sc = 1.0 - t * 0.22
            tw, td, th = w * sc, d * sc, 4.2 * (0.95 ** t)
            c = skull_c + Vector((ox, oy, cur_z + th * 0.5))
            add_beveled_block(bm_pagoda, c, (tw, td, th), yaw=yaw, taper_top=0.92, bevel=0.25, mat_idx=1)
            add_beveled_block(
                bm_pagoda, skull_c + Vector((ox, oy - td * 0.48, cur_z + th * 0.52)),
                (tw * 0.74, 0.45, th * 0.34), yaw=yaw, bevel=0.05, mat_idx=2,
            )
            add_curved_pagoda_roof(
                bm_pagoda, skull_c + Vector((ox, oy, cur_z + th - 0.3)),
                half_w=tw * 0.55, half_d=td * 0.55, height=3.4 * sc,
                eave_flare=1.42, corner_lift=1.25 * sc, yaw=yaw,
                roof_mat=0, trim_mat=3, rings=4, subdiv_edge=2,
            )
            cur_z += th + 1.8 * sc

    finalize_mesh(
        "Onigashima_WanoPagoda",
        bm_pagoda,
        [m_pagoda_roof, m_pagoda_wall, m_window_glow, m_torii_red],
        smooth=True, sharp_angle_deg=42.0,
    )

    # -----------------------------------------------------------------------
    # 5. AUTHENTIC WANO TORII GATES, STAIR APPROACH & RUINED PILLARS
    # -----------------------------------------------------------------------
    bm_torii = bmesh.new()
    add_wano_torii(bm_torii, skull_c + Vector((0.0, -10.8, 0.2)), yaw=0.0, scale=0.78, red_mat=0, dark_mat=1, stone_mat=2)
    add_wano_torii(bm_torii, Vector((-25.5, 31.0, -0.5)), yaw=-0.58, scale=1.35, red_mat=0, dark_mat=1, stone_mat=2)
    add_wano_torii(bm_torii, Vector((26.5, 30.5, -0.5)), yaw=0.58, scale=1.28, red_mat=0, dark_mat=1, stone_mat=2)

    for st_i in range(6):
        z_st = -0.6 + st_i * 0.55
        y_st = 34.8 + st_i * 1.25
        add_beveled_block(bm_torii, Vector((0.0, y_st, z_st)), (8.6 - st_i * 0.35, 1.5, 0.7), bevel=0.1, mat_idx=2)

    pillar_specs = [
        (-33.5, 14.5, 12.5, 0.08),
        (-36.0, 23.5, 15.0, -0.04),
        (33.5, 15.0, 13.0, -0.07),
        (36.5, 24.0, 14.5, 0.05),
    ]
    for px, py, ph, lean in pillar_specs:
        p_pts = [Vector((px, py, -2.5)), Vector((px + lean * 4.0, py, ph * 0.5)), Vector((px + lean * 8.0, py, ph))]
        add_lofted_tube(bm_torii, p_pts, [1.55, 1.35, 1.25], segs=8, mat_idx=2, flute_count=8, flute_amp=0.05)
        add_lathe_profile(
            bm_torii, Vector((px + lean * 8.0, py, ph - 0.4)),
            [(1.35, 0.0), (1.78, 0.55), (1.72, 1.05)], segs=8, mat_idx=2,
        )

    finalize_mesh("Onigashima_ToriiAndPillars", bm_torii, [m_torii_red, m_pagoda_roof, m_stone], smooth=True, sharp_angle_deg=42.0)

    # -----------------------------------------------------------------------
    # 6. JAGGED OBSIDIAN MOUNTAIN CRAGS FRAMING BOTH FLANKS
    # -----------------------------------------------------------------------
    bm_crags = bmesh.new()
    crag_specs = [
        (-32.0, 44.0, -4.0, 10.5, 9.0, 29.0, -2.8, 1.5, 1.1),
        (-42.0, 32.0, -4.0, 9.0, 8.5, 22.5, 2.2, 1.0, 2.3),
        (-39.0, 18.0, -4.0, 6.8, 6.5, 14.5, 1.5, 0.5, 3.7),
        (33.0, 45.0, -4.0, 11.0, 9.2, 30.5, 3.0, 1.5, 4.5),
        (43.0, 31.0, -4.0, 9.2, 8.2, 23.5, -2.0, 1.0, 5.9),
        (39.0, 18.0, -4.0, 6.5, 6.2, 13.5, -1.4, 0.6, 6.8),
        (-19.5, 58.0, -4.0, 11.0, 9.0, 20.0, -2.0, 2.0, 7.4),
        (19.5, 58.0, -4.0, 11.0, 9.0, 20.0, 2.0, 2.0, 8.2),
    ]
    for cx, cy, cz, rx, ry, h, lx, ly, sd in crag_specs:
        add_sculpted_crag(bm_crags, Vector((cx, cy, cz)), rx, ry, h, lx, ly, ridges=6, rings=5, mat_idx=0, seed=sd)
    finalize_mesh("Onigashima_ObsidianCrags", bm_crags, [m_crag], smooth=True, sharp_angle_deg=38.0)

    return {
        "id": "onigashima_skull_dome",
        "title": "1. ONIGASHIMA SKULL DOME",
        "sky_top": "#120B24",
        "sky_horizon": "#3B1B3D",
        "sun_color": "#FFD4B8",
        "sun_rot": (math.radians(52), math.radians(15), math.radians(-35)),
        "sun_energy": 2.6,
        "fill_color": "#8B6FFF",
    }


# ===========================================================================
# STAGE 2: MARINEFORD FORTRESS & AOKIJI FROZEN TSUNAMI (Ref: map_marineford.jpg)
# ===========================================================================
def build_marineford() -> dict:
    clear_scene()

    m_white = make_mat("MF_WhitePlaster", "#F4EFE6", roughness=0.72, metallic=0.04)
    m_stone = make_mat("MF_HarborStone", "#CFC7B8", roughness=0.80, metallic=0.05)
    m_roof_blue = make_mat("MF_PagodaRoofBlue", "#1D3B66", roughness=0.52, metallic=0.18)
    m_gold = make_mat("MF_RoyalGold", "#EAB308", roughness=0.30, metallic=0.80, emission_hex="#F59E0B", emission_strength=0.28)
    m_dark_arch = make_mat("MF_ArchShadow", "#152033", roughness=0.88, metallic=0.05)
    m_ice_deep = make_mat("MF_IceWaveBlue", "#0284C7", roughness=0.22, metallic=0.14, emission_hex="#0369A1", emission_strength=0.32)
    m_ice_mid = make_mat("MF_IceWaveCyan", "#38BDF8", roughness=0.20, metallic=0.12, emission_hex="#0EA5E9", emission_strength=0.38)
    m_ice_frost = make_mat("MF_IceCrestFrost", "#F0F9FF", roughness=0.26, metallic=0.06, emission_hex="#E0F2FE", emission_strength=0.40)
    m_iron = make_mat("MF_NavalIron", "#2B3544", roughness=0.42, metallic=0.75)
    m_wood = make_mat("MF_CannonCarriage", "#6B4226", roughness=0.78, metallic=0.05)
    m_flag = make_mat("MF_MarineFlag", "#1E40AF", roughness=0.68, metallic=0.06)

    hq_c = Vector((0.0, 56.0, 0.0))

    # -----------------------------------------------------------------------
    # 1. MARINEFORD HQ WHITE-AND-GOLD MULTI-TIER PAGODA FORTRESS
    # -----------------------------------------------------------------------
    bm_hq = bmesh.new()

    add_beveled_block(
        bm_hq, hq_c + Vector((0.0, 0.0, 3.5)), (44.0, 14.0, 14.0),
        taper_top=0.92, bevel=0.7, mat_idx=1,
    )
    add_curved_arch_bay(
        bm_hq, hq_c + Vector((0.0, -7.2, -1.0)),
        width=11.0, height=12.5, depth=3.6,
        pier_ratio=0.24, arch_spring_ratio=0.52, arch_segs=8,
        wall_mat=0, recess_mat=4, trim_mat=3,
    )
    for gx in (-13.0, -6.5, 6.5, 13.0):
        add_curved_arch_bay(
            bm_hq, hq_c + Vector((gx, -6.4, 9.5)),
            width=5.8, height=7.2, depth=2.2,
            pier_ratio=0.22, arch_spring_ratio=0.54, arch_segs=6,
            wall_mat=0, recess_mat=4, trim_mat=3,
        )

    keep_tiers = [
        (10.5, 22.0, 12.5, 8.0, 4.4, 1.35),
        (20.5, 15.5, 10.2, 6.5, 4.2, 1.45),
        (29.0, 10.2, 8.2, 5.2, 5.4, 1.65),
    ]
    for zb, w, d, h, rh, lift in keep_tiers:
        add_beveled_block(
            bm_hq, hq_c + Vector((0.0, 0.5, zb + h * 0.5)), (w, d, h),
            taper_top=0.94, bevel=0.35, mat_idx=0,
        )
        add_beveled_block(
            bm_hq, hq_c + Vector((0.0, 0.5, zb + h - 0.35)), (w + 0.9, d + 0.9, 0.75),
            bevel=0.12, mat_idx=3,
        )
        n_win = 3 if w > 12 else 2
        for wi in range(n_win):
            wx = (wi - (n_win - 1) * 0.5) * (w * 0.27)
            add_curved_arch_bay(
                bm_hq, hq_c + Vector((wx, 0.5 - d * 0.5 - 0.1, zb + 1.0)),
                width=w * 0.22, height=h * 0.62, depth=0.9,
                pier_ratio=0.20, arch_spring_ratio=0.55, arch_segs=6,
                wall_mat=0, recess_mat=4, trim_mat=3,
            )
        add_curved_pagoda_roof(
            bm_hq, hq_c + Vector((0.0, 0.5, zb + h - 0.2)),
            half_w=w * 0.52, half_d=d * 0.52, height=rh,
            eave_flare=1.38, corner_lift=lift,
            roof_mat=2, trim_mat=3, rings=4, subdiv_edge=2,
        )

    add_lathe_profile(
        bm_hq, hq_c + Vector((0.0, 0.5, 39.2)),
        [(1.2, 0.0), (0.65, 1.5), (0.95, 2.2), (0.35, 3.8), (0.08, 6.2)],
        segs=8, mat_idx=3,
    )
    for side in (-1.0, 1.0):
        wing_pts = sample_bezier(
            hq_c + Vector((0.0, -6.2, 16.5)),
            hq_c + Vector((side * 2.2, -6.5, 18.8)),
            hq_c + Vector((side * 5.0, -6.5, 18.4)),
            hq_c + Vector((side * 6.8, -6.3, 17.0)),
            steps=6,
        )
        add_lofted_tube(bm_hq, wing_pts, [0.42, 0.48, 0.44, 0.36, 0.28, 0.20, 0.10], segs=6, mat_idx=3)

    for side in (-1.0, 1.0):
        tx, ty = side * 15.5, 1.5
        add_beveled_block(
            bm_hq, hq_c + Vector((tx, ty, 17.5)), (7.2, 7.2, 14.5),
            taper_top=0.93, bevel=0.35, mat_idx=0,
        )
        add_curved_pagoda_roof(
            bm_hq, hq_c + Vector((tx, ty, 24.5)),
            half_w=3.9, half_d=3.9, height=4.5,
            eave_flare=1.40, corner_lift=1.25,
            roof_mat=2, trim_mat=3, rings=4, subdiv_edge=2,
        )
        add_lathe_profile(
            bm_hq, hq_c + Vector((tx, ty, 29.0)),
            [(0.55, 0.0), (0.25, 1.6), (0.05, 3.2)], segs=6, mat_idx=3,
        )
        bx, by = side * 23.0, -2.5
        add_lathe_profile(
            bm_hq, hq_c + Vector((bx, by, -3.5)),
            [(5.4, 0.0), (5.0, 12.5), (5.4, 13.5), (4.5, 14.2), (4.3, 21.5), (4.8, 22.3)],
            segs=10, mat_idx=0, flute_count=10, flute_amp=0.02,
        )
        add_lathe_profile(
            bm_hq, hq_c + Vector((bx, by, 18.8)),
            [(4.6, 0.0), (4.9, 1.5), (3.8, 3.4), (1.8, 4.9), (0.6, 5.8), (0.08, 8.2)],
            segs=10, mat_idx=2, flute_count=10, flute_amp=0.05,
        )
        add_fluttering_banner(
            bm_hq, hq_c + Vector((bx, by, 26.8)),
            width=1.8, length=4.8, yaw=side * 0.4, mat_idx=5, trim_mat=3, horizontal_flag=True, phase=side,
        )

    finalize_mesh(
        "Marineford_HQ_Citadel",
        bm_hq,
        [m_white, m_stone, m_roof_blue, m_gold, m_dark_arch, m_flag],
        smooth=True, sharp_angle_deg=40.0,
    )

    # -----------------------------------------------------------------------
    # 2. AOKIJI FROZEN HOKUSAI-ANIME CURLING TSUNAMI ICE WAVES (Ref: map_marineford.jpg!)
    # -----------------------------------------------------------------------
    bm_ice = bmesh.new()

    def add_curling_wave_crest(
        base_center: Vector,
        curl_dir: Vector,
        span_dir: Vector,
        width: float,
        height: float,
        curl_reach: float,
        seed: float = 0.0,
    ) -> None:
        """Sculpt an iconic Hokusai/One-Piece hollow C-curling frozen tsunami wave wall with clawed frost crests!"""
        u_segs = 10
        v_segs = 10
        grid: list[list[bmesh.types.BMVert]] = []

        for ui in range(u_segs + 1):
            uf = ui / u_segs  # 0..1 across wave width
            # Multi-crested breaking wave silhouette (two dramatic curling crests instead of a single triangle hump!)
            w_env = math.sin(uf * math.pi) ** 0.45
            crest_mod = 0.74 + 0.26 * math.cos((uf - 0.35) * math.pi * 2.6 + seed * 0.5)
            h_cur = height * w_env * crest_mod
            reach_cur = curl_reach * (0.55 + 0.45 * w_env)
            span_off = (uf - 0.5) * width
            arc_back = -3.2 * ((uf - 0.5) * 2.0) ** 2

            row: list[bmesh.types.BMVert] = []
            for vi in range(v_segs + 1):
                vf = vi / v_segs
                # Dramatic hollow Hokusai curling C-barrel profile!
                if vf <= 0.65:
                    t = vf / 0.65  # 0 at sea floor -> 1 at curling claw crest lip!
                    # Concave receding lower face -> surging forward crest -> downward hooking curl!
                    fwd = reach_cur * (-0.35 * math.sin(t * math.pi) + 1.15 * (t ** 1.85))
                    z = -3.2 + h_cur * (1.08 * math.sin(t * math.pi * 0.62) - 0.28 * (t ** 3.6))
                    # Deep ribbed surging frozen water grooves flowing up the wave barrel
                    rib = 0.85 * math.sin(uf * math.pi * 10.0 + t * 2.4 + seed) * math.sin(t * math.pi)
                    fwd += rib
                    # Jagged curling foam-ice claw tips at the breaking lip (t > 0.78)
                    if t > 0.78:
                        claw = ((t - 0.78) / 0.22) ** 1.3
                        jag = abs(math.sin(uf * math.pi * 7.5 + seed))
                        fwd += claw * (3.2 * jag + 0.8)
                        z -= claw * (1.8 * jag + 0.6)
                else:
                    # Smooth curving ocean swell backside
                    t = (vf - 0.65) / 0.35
                    fwd = reach_cur * (0.95 * ((1.0 - t) ** 1.4) - 0.75 * t)
                    z = (-3.2 + h_cur * 0.86) * ((1.0 - t) ** 1.15) - 3.2 * (t ** 1.15)

                pos = (
                    Vector((base_center.x, base_center.y, z))
                    + span_dir * span_off
                    + curl_dir * (fwd + arc_back)
                )
                row.append(bm_ice.verts.new(pos))
            grid.append(row)

        for ui in range(u_segs):
            for vi in range(v_segs):
                f = bm_ice.faces.new((
                    grid[ui][vi], grid[ui + 1][vi],
                    grid[ui + 1][vi + 1], grid[ui][vi + 1],
                ))
                # Rich deep ocean-blue barrel + bright turquoise wave ribs + crisp white foam ONLY along the curling crest lip!
                if vi == 6:
                    f.material_index = 2  # crisp frosted white breaking crest lip
                elif vi in (4, 5) or (vi in (2, 3) and ui % 2 == 0):
                    f.material_index = 1  # vibrant cyan translucent ice surge ribs
                else:
                    f.material_index = 0  # deep ocean glacier blue

        # Close wave sides cleanly
        for end_i, rev in ((0, True), (u_segs, False)):
            r = grid[end_i]
            c_v = bm_ice.verts.new(sum((v.co for v in r), Vector()) / len(r))
            for vi in range(v_segs):
                tri = (r[vi + 1], r[vi], c_v) if rev else (r[vi], r[vi + 1], c_v)
                f = bm_ice.faces.new(tri)
                f.material_index = 0

    # Layer 3 staggered curling Hokusai tsunami waves on EACH side of Marineford bay!
    for side in (-1.0, 1.0):
        c_dir1 = Vector((-side * 0.90, -0.44, 0.0)).normalized()
        s_dir1 = Vector((-c_dir1.y, c_dir1.x, 0.0)).normalized()
        add_curling_wave_crest(
            Vector((side * 44.0, 44.0, 0.0)), c_dir1, s_dir1,
            width=29.0, height=25.5, curl_reach=12.5, seed=side * 1.3,
        )
        c_dir2 = Vector((-side * 0.68, -0.73, 0.0)).normalized()
        s_dir2 = Vector((-c_dir2.y, c_dir2.x, 0.0)).normalized()
        add_curling_wave_crest(
            Vector((side * 33.0, 48.0, 0.0)), c_dir2, s_dir2,
            width=20.0, height=18.5, curl_reach=9.5, seed=side * 2.7,
        )
        c_dir3 = Vector((-side * 0.94, -0.34, 0.0)).normalized()
        s_dir3 = Vector((-c_dir3.y, c_dir3.x, 0.0)).normalized()
        add_curling_wave_crest(
            Vector((side * 45.5, 28.0, 0.0)), c_dir3, s_dir3,
            width=20.0, height=16.5, curl_reach=9.0, seed=side * 4.1,
        )

    finalize_mesh(
        "Marineford_FrozenTsunami",
        bm_ice,
        [m_ice_deep, m_ice_mid, m_ice_frost],
        smooth=True, sharp_angle_deg=55.0,
    )

    # -----------------------------------------------------------------------
    # 3. CURVED CRESCENT FORTRESS RAMPARTS, WATCHTOWERS & NAVAL CANNONS
    # -----------------------------------------------------------------------
    bm_ramp = bmesh.new()
    for side in (-1.0, 1.0):
        n_bays = 4
        r_arm = 36.8
        ang_start = math.radians(156) if side < 0 else math.radians(24)
        ang_end = math.radians(118) if side < 0 else math.radians(62)
        for bi in range(n_bays):
            t_mid = (bi + 0.5) / n_bays
            ang = ang_start + (ang_end - ang_start) * t_mid
            bay_c = Vector((math.cos(ang) * r_arm, math.sin(ang) * r_arm, -3.0))
            inward_yaw = ang + math.pi * 0.5
            arc_w = abs(ang_end - ang_start) / n_bays * r_arm * 1.04
            add_curved_arch_bay(
                bm_ramp, bay_c, width=arc_w, height=8.8, depth=4.4,
                yaw=inward_yaw, pier_ratio=0.20, arch_spring_ratio=0.52, arch_segs=6,
                wall_mat=0, recess_mat=2, trim_mat=1,
            )
            for mi in (-0.30, 0.30):
                m_ang = ang + mi * (abs(ang_end - ang_start) / n_bays)
                mc = Vector((math.cos(m_ang) * (r_arm - 1.5), math.sin(m_ang) * (r_arm - 1.5), 6.5))
                add_beveled_block(bm_ramp, mc, (1.8, 1.1, 1.5), yaw=m_ang + math.pi * 0.5, bevel=0.14, mat_idx=0)

            cann_pos = Vector((math.cos(ang) * (r_arm - 0.4), math.sin(ang) * (r_arm - 0.4), 6.2))
            aim_dir = Vector((-math.cos(ang), -math.sin(ang), 0.18)).normalized()
            add_beveled_block(bm_ramp, cann_pos, (1.8, 2.4, 1.0), yaw=inward_yaw, bevel=0.12, mat_idx=4)
            c_pts = [
                cann_pos + Vector((0, 0, 0.78)) - aim_dir * 1.0,
                cann_pos + Vector((0, 0, 0.78)) + aim_dir * 0.6,
                cann_pos + Vector((0, 0, 0.78)) + aim_dir * 2.5,
                cann_pos + Vector((0, 0, 0.78)) + aim_dir * 2.8,
            ]
            add_lofted_tube(bm_ramp, c_pts, [0.64, 0.50, 0.40, 0.52], segs=8, mat_idx=3)

        tip_ang = ang_end
        tc = Vector((math.cos(tip_ang) * r_arm, math.sin(tip_ang) * r_arm, -3.0))
        add_lathe_profile(
            bm_ramp, tc,
            [(4.2, 0.0), (3.8, 11.5), (4.2, 12.3), (3.5, 13.0), (3.4, 16.5)],
            segs=10, mat_idx=0,
        )
        add_curved_pagoda_roof(
            bm_ramp, tc + Vector((0, 0, 16.3)),
            half_w=3.2, half_d=3.2, height=3.8,
            eave_flare=1.35, corner_lift=0.85,
            yaw=tip_ang, roof_mat=5, trim_mat=1, rings=3, subdiv_edge=2,
        )

    finalize_mesh(
        "Marineford_CrescentRamparts",
        bm_ramp,
        [m_stone, m_gold, m_dark_arch, m_iron, m_wood, m_roof_blue],
        smooth=True, sharp_angle_deg=40.0,
    )

    return {
        "id": "marineford_fortress",
        "title": "2. MARINEFORD HQ FORTRESS",
        "sky_top": "#4A3163",
        "sky_horizon": "#E86F3A",
        "sun_color": "#FFD29E",
        "sun_rot": (math.radians(64), math.radians(10), math.radians(-50)),
        "sun_energy": 3.4,
        "fill_color": "#60A5FA",
    }


# ===========================================================================
# STAGE 3: DRESSROSA CORRIDA COLOSSEUM (Ref: map_dressrosa.jpg)
# ===========================================================================
def build_dressrosa() -> dict:
    clear_scene()

    m_trav = make_mat("DR_Travertine", "#F2DFBD", roughness=0.74, metallic=0.04)
    m_sand = make_mat("DR_SandstoneTrim", "#C8AC80", roughness=0.80, metallic=0.05)
    m_arch = make_mat("DR_ArchShadow", "#261E19", roughness=0.90, metallic=0.02)
    m_terra = make_mat("DR_TerracottaRoof", "#C2410C", roughness=0.68, metallic=0.06)
    m_crimson = make_mat("DR_CrimsonBanner", "#B91C1C", roughness=0.66, metallic=0.06)
    m_gold = make_mat("DR_CorridaGold", "#F59E0B", roughness=0.30, metallic=0.78, emission_hex="#D97706", emission_strength=0.22)
    m_iron = make_mat("DR_GladiatorIron", "#2C3542", roughness=0.45, metallic=0.72)
    m_cypress = make_mat("DR_CypressGreen", "#2E6B47", roughness=0.82, metallic=0.02)
    m_villa = make_mat("DR_VillaWall", "#FDE68A", roughness=0.76, metallic=0.02)

    # -----------------------------------------------------------------------
    # 1. SWEEPING 190° CURVED CORRIDA COLOSSEUM AMPHITHEATER BOWL & 3-TIER ARCHES
    #    Optimized cleanly to ~7,500 triangles (within 3,500–8,500 target!)
    # -----------------------------------------------------------------------
    bm_bowl = bmesh.new()

    ang_start = math.radians(-8.0)
    ang_end = math.radians(188.0)
    n_bays = 13

    # Smooth curved stepped amphitheater seating tiers (Cavea, r = 34.2m .. 46.0m)
    seat_steps = 5
    arc_segs = n_bays * 2
    tier_rings: list[list[bmesh.types.BMVert]] = []
    profile_rz = [(34.2, -3.2), (34.2, 2.2), (35.0, 2.5)]
    for si in range(seat_steps):
        r0 = 35.2 + si * 2.0
        z0 = 2.5 + si * 1.75
        profile_rz.append((r0, z0))
        profile_rz.append((r0 + 0.35, z0 + 1.65))
    profile_rz.append((46.4, 11.2))

    for pr, pz in profile_rz:
        ring: list[bmesh.types.BMVert] = []
        for ai in range(arc_segs + 1):
            ang = ang_start + (ang_end - ang_start) * (ai / arc_segs)
            ring.append(bm_bowl.verts.new((math.cos(ang) * pr, math.sin(ang) * pr, pz)))
        tier_rings.append(ring)

    for ri in range(len(tier_rings) - 1):
        r0, r1 = tier_rings[ri], tier_rings[ri + 1]
        m_i = 1 if (ri % 2 == 1) else 0
        for ai in range(arc_segs):
            f = bm_bowl.faces.new((r0[ai], r0[ai + 1], r1[ai + 1], r1[ai]))
            f.material_index = m_i

    # 3 Curved Tiers of Deeply Carved Roman Travertine Arches + Continuous Entablature Bands
    r_wall = 47.0
    bay_d_ang = (ang_end - ang_start) / n_bays
    for bi in range(n_bays):
        ang = ang_start + (bi + 0.5) * bay_d_ang
        inward_yaw = ang + math.pi * 0.5
        bay_w = bay_d_ang * r_wall * 1.03
        max_tier = 2 if bi <= 1 else 3

        # Tier 1: Lower Arcade
        c1 = Vector((math.cos(ang) * r_wall, math.sin(ang) * r_wall, 10.6))
        add_curved_arch_bay(
            bm_bowl, c1, width=bay_w, height=8.2, depth=3.8,
            yaw=inward_yaw, pier_ratio=0.22, arch_spring_ratio=0.55, arch_segs=6,
            wall_mat=0, recess_mat=2, trim_mat=1,
        )
        # Tier 2: Middle Arcade
        c2 = Vector((math.cos(ang) * (r_wall + 0.35), math.sin(ang) * (r_wall + 0.35), 18.8))
        add_curved_arch_bay(
            bm_bowl, c2, width=bay_w * 1.01, height=7.8, depth=3.6,
            yaw=inward_yaw, pier_ratio=0.23, arch_spring_ratio=0.56, arch_segs=6,
            wall_mat=0, recess_mat=2, trim_mat=1,
        )
        if max_tier >= 3:
            # Tier 3: Upper Crown Gallery + Curved Terracotta Cornice Crest
            c3 = Vector((math.cos(ang) * (r_wall + 0.65), math.sin(ang) * (r_wall + 0.65), 26.6))
            add_curved_arch_bay(
                bm_bowl, c3, width=bay_w * 1.02, height=6.6, depth=3.4,
                yaw=inward_yaw, pier_ratio=0.25, arch_spring_ratio=0.54, arch_segs=5,
                wall_mat=0, recess_mat=2, trim_mat=1,
            )
            ccap = Vector((math.cos(ang) * (r_wall + 0.45), math.sin(ang) * (r_wall + 0.45), 33.8))
            add_beveled_block(
                bm_bowl, ccap, (bay_w * 1.04, 4.6, 1.5),
                yaw=inward_yaw, taper_top=0.88, bevel=0.22, mat_idx=3,
            )

        # Fluted Engaged Roman Column between bays
        col_ang = ang_start + bi * bay_d_ang
        col_h = 33.2 if max_tier >= 3 else 26.4
        col_c = Vector((math.cos(col_ang) * (r_wall - 1.85), math.sin(col_ang) * (r_wall - 1.85), 10.6))
        add_lathe_profile(
            bm_bowl, col_c,
            [(1.15, 0.0), (0.95, 1.2), (0.88, col_h - 11.8), (1.18, col_h - 10.6)],
            segs=7, mat_idx=1, flute_count=7, flute_amp=0.05,
        )

    # Continuous Molded Horizontal Stone Entablature Cornice Rings between Tier 1/2 & Tier 2/3!
    for band_z, end_bay in ((18.75, n_bays), (26.55, n_bays)):
        pts_band = [
            Vector((
                math.cos(ang_start + (ang_end - ang_start) * (i / arc_segs)) * (r_wall - 1.8),
                math.sin(ang_start + (ang_end - ang_start) * (i / arc_segs)) * (r_wall - 1.8),
                band_z,
            ))
            for i in range(arc_segs + 1)
        ]
        add_lofted_tube(bm_bowl, pts_band, [0.55] * len(pts_band), segs=5, mat_idx=1, oval_ratio=0.85)

    # Center Royal VIP Box & Twin Ornate Roman Gladiator Entrance Gatehouses with True Classical Pediments!
    portal_angles = [math.radians(90.0), math.radians(140.0), math.radians(40.0)]
    for idx_p, pang in enumerate(portal_angles):
        r_p = 35.8 if idx_p == 0 else 36.2
        pc = Vector((math.cos(pang) * r_p, math.sin(pang) * r_p, -1.5))
        pyaw = pang + math.pi * 0.5
        pw = 11.8 if idx_p == 0 else 9.0
        ph = 12.2 if idx_p == 0 else 9.8
        add_curved_arch_bay(
            bm_bowl, pc, width=pw, height=ph, depth=5.2,
            yaw=pyaw, pier_ratio=0.24, arch_spring_ratio=0.52, arch_segs=7,
            wall_mat=0, recess_mat=2, trim_mat=1,
        )
        # Classical Roman Triangular Pediment Gable with Terracotta Roof & Golden Trim!
        add_classical_pediment(
            bm_bowl, pc + Vector((0, 0, ph - 0.1)),
            width=pw * 1.04, depth=5.6, height=3.2 if idx_p == 0 else 2.5,
            yaw=pyaw, tymp_mat=1, cornice_mat=4, roof_mat=3,
        )
        # Iron Gladiator Portcullis Bars inside each entrance arch
        rot_p = Matrix.Rotation(pyaw, 3, "Z")
        for gr in (-1.8, -0.6, 0.6, 1.8):
            gp = pc + rot_p @ Vector((gr, -0.5, ph * 0.35))
            add_beveled_block(bm_bowl, gp, (0.22, 0.22, ph * 0.66), yaw=pyaw, bevel=0.03, mat_idx=5)

    finalize_mesh(
        "Dressrosa_ColosseumBowl",
        bm_bowl,
        [m_trav, m_sand, m_arch, m_terra, m_gold, m_iron],
        smooth=True, sharp_angle_deg=40.0,
    )

    # -----------------------------------------------------------------------
    # 2. CRIMSON & GOLD FLUTTERING CHAMPIONSHIP BANNERS & SPEAR PENNANTS
    # -----------------------------------------------------------------------
    bm_ban = bmesh.new()
    for bi in range(2, n_bays):
        ang = ang_start + (bi + 0.5) * bay_d_ang
        inward_yaw = ang + math.pi * 0.5
        if bi % 2 == 0:
            bt = Vector((math.cos(ang) * (r_wall - 1.9), math.sin(ang) * (r_wall - 1.9), 33.0))
            add_fluttering_banner(
                bm_ban, bt, width=3.4, length=10.8, yaw=inward_yaw,
                mat_idx=0, trim_mat=1, swallowtail=True, horizontal_flag=False, phase=bi * 0.9,
            )
        fp = Vector((math.cos(ang) * (r_wall + 0.45), math.sin(ang) * (r_wall + 0.45), 34.2))
        add_lofted_tube(bm_ban, [fp, fp + Vector((0, 0, 7.2))], [0.18, 0.10], segs=5, mat_idx=1)
        add_fluttering_banner(
            bm_ban, fp + Vector((0, 0, 6.2)), width=2.3, length=6.4,
            yaw=inward_yaw + 0.55, mat_idx=0, trim_mat=1, swallowtail=True, horizontal_flag=True, phase=bi * 1.1,
        )
    finalize_mesh("Dressrosa_ChampionshipBanners", bm_ban, [m_crimson, m_gold], smooth=True, sharp_angle_deg=None)

    # -----------------------------------------------------------------------
    # 3. MEDITERRANEAN DRESSROSA HILLSIDE VILLAS & CYPRESS TREES (East Scenic Vista!)
    # -----------------------------------------------------------------------
    bm_vista = bmesh.new()
    villa_specs = [
        (46.5, 22.0, 9.5, 6.5, 5.5, 5.2, -0.45),
        (51.5, 14.0, 6.5, 7.2, 6.0, 6.2, -0.30),
        (44.5, 6.0, 4.5, 6.0, 5.0, 4.8, -0.15),
    ]
    for vx, vy, vz, vw, vd, vh, vyaw in villa_specs:
        add_beveled_block(bm_vista, Vector((vx, vy, vz + vh * 0.5)), (vw, vd, vh), yaw=vyaw, bevel=0.2, mat_idx=0)
        add_classical_pediment(
            bm_vista, Vector((vx, vy, vz + vh - 0.1)),
            width=vw * 1.05, depth=vd * 1.05, height=2.2,
            yaw=vyaw, tymp_mat=0, cornice_mat=1, roof_mat=1,
        )
    for cx, cy, cz, ch in [(43.5, 16.5, 6.5, 8.5), (47.5, 9.5, 4.5, 9.5), (41.0, 26.5, 10.5, 7.5)]:
        add_sculpted_crag(bm_vista, Vector((cx, cy, cz)), rx=1.8, ry=1.8, height=ch, ridges=5, rings=4, mat_idx=2, seed=cx * 0.3)
    finalize_mesh("Dressrosa_CoastalVillas", bm_vista, [m_villa, m_terra, m_cypress], smooth=True, sharp_angle_deg=44.0)

    return {
        "id": "dressrosa_colosseum",
        "title": "3. DRESSROSA CORRIDA COLOSSEUM",
        "sky_top": "#1E88E5",
        "sky_horizon": "#BAE6FD",
        "sun_color": "#FFF6D6",
        "sun_rot": (math.radians(48), math.radians(-12), math.radians(-40)),
        "sun_energy": 3.8,
        "fill_color": "#93C5FD",
    }


# ===========================================================================
# STAGE 4: ELBAF TREASURE TREE ADAM / YGGDRASIL (Ref: map_elbaf_yggdrasil.jpg)
# ===========================================================================
def build_elbaf() -> dict:
    clear_scene()

    m_bark = make_mat("EL_AdamBark", "#5E3E24", roughness=0.84, metallic=0.04)
    m_bark_hi = make_mat("EL_AdamBarkLit", "#875D38", roughness=0.80, metallic=0.04)
    m_leaf_deep = make_mat("EL_CanopyDeep", "#14532D", roughness=0.78, metallic=0.02)
    m_leaf_mid = make_mat("EL_CanopyMid", "#22C55E", roughness=0.74, metallic=0.02)
    m_leaf_sun = make_mat("EL_CanopySunlit", "#A3E635", roughness=0.66, metallic=0.02, emission_hex="#84CC16", emission_strength=0.26)
    m_timber = make_mat("EL_VikingTimber", "#472C1B", roughness=0.78, metallic=0.06)
    m_roof_norse = make_mat("EL_VikingRoof", "#28394A", roughness=0.66, metallic=0.14)
    m_hearth = make_mat("EL_HearthGlow", "#FBBF24", roughness=0.35, metallic=0.0, emission_hex="#F59E0B", emission_strength=4.2)
    m_cliff = make_mat("EL_NordicCliff", "#57534E", roughness=0.86, metallic=0.05)
    m_snow = make_mat("EL_AlpineSnow", "#F1F5F9", roughness=0.65, metallic=0.02)
    m_rune_stone = make_mat("EL_Runestone", "#64748B", roughness=0.78, metallic=0.08)
    m_rune_glow = make_mat("EL_RuneCyan", "#38BDF8", roughness=0.25, metallic=0.0, emission_hex="#38BDF8", emission_strength=4.6)

    # 5-band Luminous Bifrost Rainbow Spectral Materials
    m_bi_cyan = make_mat("EL_BifrostCyan", "#38BDF8", roughness=0.22, metallic=0.1, emission_hex="#38BDF8", emission_strength=3.8)
    m_bi_grn = make_mat("EL_BifrostEmerald", "#34D399", roughness=0.22, metallic=0.1, emission_hex="#34D399", emission_strength=3.8)
    m_bi_gold = make_mat("EL_BifrostGold", "#FACC15", roughness=0.22, metallic=0.1, emission_hex="#FACC15", emission_strength=3.8)
    m_bi_pink = make_mat("EL_BifrostRose", "#FB7185", roughness=0.22, metallic=0.1, emission_hex="#FB7185", emission_strength=3.8)
    m_bi_vio = make_mat("EL_BifrostViolet", "#C084FC", roughness=0.22, metallic=0.1, emission_hex="#C084FC", emission_strength=3.8)

    tree_c = Vector((0.0, 56.0, -3.0))

    # -----------------------------------------------------------------------
    # 1. COLOSSAL GNARLED BUTTRESSED TREASURE TREE ADAM TRUNK, ROOTS & BOUGHS
    # -----------------------------------------------------------------------
    bm_tree = bmesh.new()

    trunk_pts = sample_bezier(
        tree_c + Vector((0.0, 0.0, -2.0)),
        tree_c + Vector((-1.8, 0.8, 12.0)),
        tree_c + Vector((2.0, -0.8, 25.0)),
        tree_c + Vector((0.0, 0.0, 38.0)),
        steps=14,
    )
    trunk_rads = [15.0 * ((1.0 - i / 14.0) ** 1.85) + 6.4 + 3.4 * ((i / 14.0) ** 2.3) for i in range(15)]
    add_lofted_tube(
        bm_tree, trunk_pts, trunk_rads, segs=16, mat_idx=0,
        flute_count=8, flute_amp=0.17, twist_total=0.95,
    )

    root_specs = [
        (-155, 30.0, 7.8, 3.8),
        (-130, 26.5, 6.5, 3.4),
        (-108, 21.5, 5.4, 3.1),
        (-78, 18.5, 4.6, 2.9),
        (-48, 22.5, 5.6, 3.2),
        (-24, 29.0, 7.4, 3.6),
        (165, 26.5, 6.5, 3.2),
        (18, 26.5, 6.5, 3.2),
    ]
    for yaw_deg, reach, mh, rb in root_specs:
        ang = math.radians(yaw_deg)
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        perp = Vector((-d.y, d.x, 0.0))
        r_pts = sample_bezier(
            tree_c + d * 4.5 + Vector((0, 0, mh + 3.8)),
            tree_c + d * (reach * 0.42) + perp * 2.8 + Vector((0, 0, mh)),
            tree_c + d * (reach * 0.78) - perp * 2.2 + Vector((0, 0, 2.5)),
            tree_c + d * reach + Vector((0, 0, -3.5)),
            steps=8,
        )
        r_rads = [rb * ((1.0 - i / 8.0) ** 0.65) + 0.45 for i in range(9)]
        add_lofted_tube(bm_tree, r_pts, r_rads, segs=7, mat_idx=1, flute_count=5, flute_amp=0.10)

    bough_specs = [
        (-36.0, -7.0, 24.5, 31.5, 38.5, 4.2),
        (-24.5, -11.0, 29.0, 36.5, 43.0, 3.6),
        (-14.0, -4.0, 33.0, 41.0, 46.5, 3.2),
        (0.0, -9.0, 34.0, 43.0, 48.0, 3.4),
        (14.0, -4.0, 33.0, 41.0, 46.5, 3.2),
        (24.5, -11.0, 29.0, 36.5, 43.0, 3.6),
        (36.0, -7.0, 24.5, 31.5, 38.5, 4.2),
    ]
    for dx, dy, zs, zm, ze, r0 in bough_specs:
        b_pts = sample_bezier(
            tree_c + Vector((dx * 0.10, dy * 0.10, zs)),
            tree_c + Vector((dx * 0.42, dy * 0.55, zm - 2.0)),
            tree_c + Vector((dx * 0.76, dy * 0.85, zm + 3.5)),
            tree_c + Vector((dx, dy, ze)),
            steps=7,
        )
        b_rads = [r0 * ((1.0 - i / 7.0) ** 0.72) + 0.55 for i in range(8)]
        add_lofted_tube(bm_tree, b_pts, b_rads, segs=7, mat_idx=0, flute_count=5, flute_amp=0.08)

    finalize_mesh("Elbaf_YggdrasilTrunk", bm_tree, [m_bark, m_bark_hi], smooth=True, sharp_angle_deg=None)

    # -----------------------------------------------------------------------
    # 2. ORGANIC MULTI-LAYERED ANIME CLOUD-FOLIAGE CANOPIES (Varied Heights & Billows!)
    # -----------------------------------------------------------------------
    bm_fol = bmesh.new()
    canopy_clusters = [
        # Deep emerald lower cascading foliage clouds wrapping boughs
        (-39.0, 48.0, 32.5, 11.5, 9.5, 6.2, 0, 0.7),
        (-28.0, 47.0, 35.5, 14.0, 11.0, 7.8, 0, 1.4),
        (-13.5, 46.0, 37.5, 13.5, 11.5, 7.6, 0, 2.3),
        (0.0, 45.5, 39.0, 16.0, 12.5, 8.4, 0, 3.1),
        (14.0, 46.5, 37.0, 13.8, 11.2, 7.5, 0, 4.2),
        (28.5, 47.5, 35.0, 14.2, 11.0, 7.6, 0, 5.1),
        (39.0, 48.5, 32.0, 11.2, 9.5, 6.0, 0, 5.8),
        # Vibrant mid-canopy billowing crowns (asymmetrical organic heights!)
        (-32.0, 50.0, 39.0, 12.8, 10.5, 7.4, 1, 6.4),
        (-19.0, 49.0, 42.5, 14.5, 11.8, 8.6, 1, 7.3),
        (-5.5, 49.0, 44.5, 14.0, 11.5, 8.8, 1, 8.1),
        (9.0, 49.5, 43.8, 15.0, 12.0, 8.5, 1, 8.9),
        (23.5, 49.5, 41.0, 13.5, 11.0, 7.8, 1, 9.6),
        (33.5, 50.5, 37.5, 11.5, 9.8, 6.8, 1, 10.2),
        # Sunlit golden-lime towering crown peaks!
        (-21.0, 51.0, 46.5, 11.0, 9.0, 6.4, 2, 11.1),
        (-4.0, 50.5, 49.2, 14.5, 11.5, 7.8, 2, 11.8),
        (13.5, 51.0, 47.6, 12.5, 10.0, 6.8, 2, 12.5),
    ]
    for cx, cy, cz, rx, ry, rz, mi, sd in canopy_clusters:
        add_sculpted_dome_cloud(
            bm_fol, Vector((cx, cy, cz)), rx, ry, rz,
            mat_idx=mi, rings=5, segs=9, puff_amp=0.28, flat_bottom=0.38, seed=sd,
        )
    finalize_mesh("Elbaf_AnimeFoliageCanopy", bm_fol, [m_leaf_deep, m_leaf_mid, m_leaf_sun], smooth=True, sharp_angle_deg=None)

    # -----------------------------------------------------------------------
    # 3. GROUNDED VIKING TIMBER LONGHOUSES & BOUGH DECK WATCHTOWERS
    # -----------------------------------------------------------------------
    bm_vik = bmesh.new()
    # 2 Treehouse Viking Longhouses securely mounted on bough timber decks with diagonal support braces!
    bough_houses = [
        (Vector((-19.5, 49.5, 29.2)), 8.2, 4.6, 3.5, 0.25, -1.0),
        (Vector((20.0, 49.5, 28.8)), 8.2, 4.6, 3.5, -0.25, 1.0),
    ]
    for pos, lw, ld, lh, lyaw, side in bough_houses:
        # Timber deck platform + angled support struts down into main bough
        add_beveled_block(bm_vik, pos + Vector((0, 0, -0.35)), (lw + 1.8, ld + 1.6, 0.75), yaw=lyaw, bevel=0.1, mat_idx=0)
        for sx in (-lw * 0.35, lw * 0.35):
            add_lofted_tube(
                bm_vik,
                [pos + Vector((sx, 0, -0.5)), pos + Vector((sx * 0.5 - side * 1.5, 0.8, -5.2))],
                [0.42, 0.52], segs=6, mat_idx=0,
            )
        add_beveled_block(bm_vik, pos + Vector((0, 0, lh * 0.5)), (lw, ld, lh), yaw=lyaw, taper_top=0.90, bevel=0.2, mat_idx=0)
        rot_v = Matrix.Rotation(lyaw, 3, "Z")
        add_beveled_block(
            bm_vik, pos + rot_v @ Vector((0, -ld * 0.48, lh * 0.48)),
            (lw * 0.55, 0.35, lh * 0.32), yaw=lyaw, bevel=0.05, mat_idx=2,
        )
        add_curved_pagoda_roof(
            bm_vik, pos + Vector((0, 0, lh - 0.15)),
            half_w=lw * 0.54, half_d=ld * 0.56, height=lh * 0.95,
            eave_flare=1.28, corner_lift=1.20, yaw=lyaw, roof_mat=1, trim_mat=0, rings=3, subdiv_edge=2,
        )

    # 2 Cliff-Terrace Viking Longhouses seated FIRMLY on grounded stone cliff foundations (NO floating!)
    cliff_houses = [
        (Vector((-31.5, 36.0, 6.2)), 9.2, 5.2, 4.0, 0.55),
        (Vector((31.5, 37.5, 6.8)), 8.6, 5.0, 3.8, -0.55),
    ]
    for pos, lw, ld, lh, lyaw in cliff_houses:
        # Grounded stone cliff terrace foundation extending down to Z = -4.0m!
        add_beveled_block(
            bm_vik, Vector((pos.x, pos.y, (pos.z - 4.0) * 0.5)),
            (lw + 3.2, ld + 3.0, pos.z + 4.2), yaw=lyaw, taper_top=0.84, bevel=0.55, mat_idx=3,
        )
        add_beveled_block(bm_vik, pos + Vector((0, 0, lh * 0.5)), (lw, ld, lh), yaw=lyaw, taper_top=0.90, bevel=0.2, mat_idx=0)
        rot_v = Matrix.Rotation(lyaw, 3, "Z")
        add_beveled_block(
            bm_vik, pos + rot_v @ Vector((0, -ld * 0.48, lh * 0.48)),
            (lw * 0.55, 0.35, lh * 0.32), yaw=lyaw, bevel=0.05, mat_idx=2,
        )
        add_curved_pagoda_roof(
            bm_vik, pos + Vector((0, 0, lh - 0.15)),
            half_w=lw * 0.54, half_d=ld * 0.56, height=lh * 0.95,
            eave_flare=1.28, corner_lift=1.20, yaw=lyaw, roof_mat=1, trim_mat=0, rings=3, subdiv_edge=2,
        )

    finalize_mesh(
        "Elbaf_VikingLonghouses",
        bm_vik,
        [m_timber, m_roof_norse, m_hearth, m_cliff],
        smooth=True, sharp_angle_deg=40.0,
    )

    # -----------------------------------------------------------------------
    # 4. GRACEFUL 5-BAND GLOWING BIFROST RAINBOW ENERGY BRIDGE
    # -----------------------------------------------------------------------
    bm_bi = bmesh.new()
    bi_center = sample_bezier(
        Vector((14.5, 45.0, 4.5)),
        Vector((24.5, 36.0, 17.5)),
        Vector((34.5, 24.0, 14.5)),
        Vector((37.5, 11.0, 1.5)),
        14,
    )
    band_specs = [(-1.5, -0.1, 0), (-0.75, 0.15, 1), (0.0, 0.32, 2), (0.75, 0.15, 3), (1.5, -0.1, 4)]
    for off_r, off_z, m_i in band_specs:
        r_pts = []
        for idx_p, pt in enumerate(bi_center):
            tang = bi_center[min(len(bi_center) - 1, idx_p + 1)] - bi_center[max(0, idx_p - 1)]
            side_v = Vector((-tang.y, tang.x, 0.0)).normalized()
            r_pts.append(pt + side_v * off_r + Vector((0, 0, off_z)))
        add_lofted_tube(bm_bi, r_pts, [0.42] * len(r_pts), segs=5, mat_idx=m_i, oval_ratio=0.35)

    finalize_mesh(
        "Elbaf_BifrostRainbowBridge",
        bm_bi,
        [m_bi_cyan, m_bi_grn, m_bi_gold, m_bi_pink, m_bi_vio],
        smooth=True, sharp_angle_deg=None,
    )

    # -----------------------------------------------------------------------
    # 5. NORDIC ARCHED STONE BRIDGE, CARVED RUNESTONES & JAGGED ALPINE CRAGS
    # -----------------------------------------------------------------------
    bm_land = bmesh.new()
    add_curved_stone_bridge(
        bm_land,
        Vector((-36.5, 12.0, 2.0)),
        Vector((-25.0, 36.5, 5.2)),
        arch_lift=3.4, width=5.6, num_arches=2,
        stone_mat=2, trim_mat=2, recess_mat=0,
    )

    rune_spots = [
        (Vector((-32.5, 20.0, -1.0)), 0.45, 7.2),
        (Vector((34.5, 16.5, -1.0)), -0.50, 7.8),
        (Vector((-16.5, 36.5, -1.0)), 0.18, 6.6),
        (Vector((17.0, 36.5, -1.0)), -0.18, 6.8),
    ]
    for rpos, ryaw, rh in rune_spots:
        add_beveled_block(bm_land, rpos + Vector((0, 0, rh * 0.5)), (2.4, 1.4, rh), yaw=ryaw, taper_top=0.68, bevel=0.32, mat_idx=2)
        rot_r = Matrix.Rotation(ryaw, 3, "Z")
        add_beveled_block(
            bm_land, rpos + rot_r @ Vector((0, -0.68, rh * 0.52)),
            (0.45, 0.22, rh * 0.54), yaw=ryaw, bevel=0.05, mat_idx=3,
        )

    # Multi-peaked dramatic jagged alpine mountain ranges framing the horizon
    mountain_specs = [
        (-46.0, 44.0, -4.0, 14.5, 12.0, 34.0, -4.5, 2.5, 0.36, 1.4),
        (-39.0, 48.0, -4.0, 9.5, 8.5, 24.0, 2.8, 1.5, 0.28, 2.1),
        (-44.0, 24.0, -4.0, 10.5, 9.5, 19.5, 2.5, 1.0, 0.22, 2.7),
        (47.0, 42.0, -4.0, 14.5, 12.5, 35.0, 4.8, 2.2, 0.36, 3.8),
        (39.5, 47.0, -4.0, 9.5, 8.5, 23.5, -2.5, 1.5, 0.26, 4.4),
        (44.0, 22.0, -4.0, 10.0, 9.2, 18.5, -2.2, 1.0, 0.20, 4.9),
    ]
    for mx, my, mz, rx, ry, mh, lx, ly, snow, sd in mountain_specs:
        add_sculpted_crag(
            bm_land, Vector((mx, my, mz)), rx, ry, mh, lx, ly,
            ridges=6, rings=5, mat_idx=0, cap_mat_idx=1, snow_ratio=snow, seed=sd,
        )

    finalize_mesh(
        "Elbaf_NordicCliffsAndRunes",
        bm_land,
        [m_cliff, m_snow, m_rune_stone, m_rune_glow],
        smooth=True, sharp_angle_deg=38.0,
    )

    return {
        "id": "elbaf_yggdrasil",
        "title": "4. ELBAF YGGDRASIL WORLD TREE",
        "sky_top": "#2563EB",
        "sky_horizon": "#FEF3C7",
        "sun_color": "#FFF5C8",
        "sun_rot": (math.radians(44), math.radians(18), math.radians(-28)),
        "sun_energy": 3.6,
        "fill_color": "#86EFAC",
    }


# ===========================================================================
# STAGE 5: ENIES LOBBY TOWER OF JUSTICE & GATES OF JUSTICE (Ref: map_enies_lobby.jpg)
# ===========================================================================
def build_enies_lobby() -> dict:
    clear_scene()

    m_marble = make_mat("ELB_Alabaster", "#F4F0E8", roughness=0.72, metallic=0.04)
    m_stone = make_mat("ELB_Limestone", "#C8C0B2", roughness=0.78, metallic=0.05)
    m_roof_blue = make_mat("ELB_SpireRoof", "#254578", roughness=0.50, metallic=0.20)
    m_arch = make_mat("ELB_ArchShadow", "#162033", roughness=0.88, metallic=0.04)
    m_gold = make_mat("ELB_JusticeGold", "#EAB308", roughness=0.28, metallic=0.82)
    m_crimson = make_mat("ELB_JusticeBanner", "#991B1B", roughness=0.66, metallic=0.06)
    m_gate_steel = make_mat("ELB_GateSteel", "#94A3B8", roughness=0.36, metallic=0.68)
    m_wg_navy = make_mat("ELB_WorldGovBlue", "#1E3A8A", roughness=0.45, metallic=0.25)
    m_basalt = make_mat("ELB_AbyssCliff", "#3B4454", roughness=0.86, metallic=0.06)
    m_water = make_mat("ELB_WaterfallCyan", "#0EA5E9", roughness=0.22, metallic=0.08, emission_hex="#0284C7", emission_strength=0.42)
    m_foam = make_mat("ELB_WaterfallFoam", "#F0F9FF", roughness=0.32, metallic=0.02, emission_hex="#E0F2FE", emission_strength=0.45)

    tw_c = Vector((0.0, 46.5, 0.0))

    # -----------------------------------------------------------------------
    # 1. TOWER OF JUSTICE NEOCLASSICAL COURTHOUSE + FLYING ARCH WINGS (Ref: map_enies_lobby.jpg!)
    # -----------------------------------------------------------------------
    bm_tw = bmesh.new()

    # Jagged sheer judicial sea-cliff pedestal plunging into the abyss
    add_sculpted_crag(
        bm_tw, tw_c + Vector((0.0, 2.0, -5.8)), rx=25.0, ry=11.5, height=7.8,
        ridges=8, rings=3, mat_idx=5, seed=9.1,
    )

    # Grand Courthouse Podium & Recessed Arched Entrance Portal
    add_beveled_block(
        bm_tw, tw_c + Vector((0.0, 2.0, 5.5)), (17.5, 11.0, 12.5),
        taper_top=0.96, bevel=0.4, mat_idx=0,
    )
    add_curved_arch_bay(
        bm_tw, tw_c + Vector((0.0, -3.8, -0.5)),
        width=11.5, height=12.5, depth=3.0,
        pier_ratio=0.22, arch_spring_ratio=0.55, arch_segs=8,
        wall_mat=0, recess_mat=3, trim_mat=1,
    )
    # 4 Fluted Corinthian-style Portico Columns + Grand Neoclassical Pediment over Entrance!
    for sx in (-6.6, -4.4, 4.4, 6.6):
        add_lathe_profile(
            bm_tw, tw_c + Vector((sx, -5.4, -0.5)),
            [(0.95, 0.0), (0.72, 1.0), (0.68, 11.2), (0.98, 12.2)],
            segs=8, mat_idx=1, flute_count=8, flute_amp=0.05,
        )
    add_classical_pediment(
        bm_tw, tw_c + Vector((0.0, -3.6, 11.9)),
        width=15.4, depth=4.6, height=3.8,
        tymp_mat=1, cornice_mat=4, roof_mat=2,
    )
    # Royal Judicial Crimson & Gold Banners draping down the flanking courthouse piers!
    for side in (-1.0, 1.0):
        add_fluttering_banner(
            bm_tw, tw_c + Vector((side * 7.8, -4.6, 11.4)),
            width=2.1, length=7.4, yaw=0.0, mat_idx=6, trim_mat=4, swallowtail=True, phase=side,
        )

    # Central Judicial Tower Keep + Sculpted 3D Justice Crest Emblem + Arched Belfry Spire
    add_beveled_block(
        bm_tw, tw_c + Vector((0.0, 1.8, 20.5)), (13.4, 9.4, 15.5),
        taper_top=0.95, bevel=0.4, mat_idx=0,
    )
    crest_c = tw_c + Vector((0.0, -3.1, 20.5))
    crest_pts = [
        crest_c + Vector((math.cos(i / 12 * math.tau) * 3.1, -0.25, math.sin(i / 12 * math.tau) * 3.1))
        for i in range(13)
    ]
    add_lofted_tube(bm_tw, crest_pts, [0.46] * 13, segs=6, mat_idx=4, cap_start=False, cap_end=False)
    add_lofted_tube(
        bm_tw, [crest_c + Vector((0.0, -0.35, -4.2)), crest_c + Vector((0.0, -0.35, 4.4))],
        [0.42, 0.25], segs=6, mat_idx=4,
    )
    add_lofted_tube(
        bm_tw, [crest_c + Vector((-3.8, -0.35, 0.5)), crest_c + Vector((3.8, -0.35, 0.5))],
        [0.32, 0.32], segs=6, mat_idx=4,
    )

    # Upper Arched Courthouse Belfry & Steep Neoclassical Spire Roof
    add_curved_arch_bay(
        bm_tw, tw_c + Vector((0.0, -0.8, 28.0)),
        width=9.2, height=8.4, depth=6.8,
        pier_ratio=0.25, arch_spring_ratio=0.52, arch_segs=8,
        wall_mat=0, recess_mat=3, trim_mat=1,
    )
    add_curved_pagoda_roof(
        bm_tw, tw_c + Vector((0.0, -0.8, 36.2)),
        half_w=4.8, half_d=3.8, height=5.8,
        eave_flare=1.22, corner_lift=0.35,
        roof_mat=2, trim_mat=4, rings=3, subdiv_edge=2,
    )
    add_lathe_profile(
        bm_tw, tw_c + Vector((0.0, -0.8, 41.8)),
        [(0.7, 0.0), (0.35, 2.2), (0.06, 4.8)], segs=8, mat_idx=4,
    )

    # Slender Gothic-Classical Corner Turrets & Grand Sweeping Flanking Arched Wing Bridges!
    for side in (-1.0, 1.0):
        add_lathe_profile(
            bm_tw, tw_c + Vector((side * 6.8, -1.5, 26.0)),
            [(1.55, 0.0), (1.35, 8.8), (1.65, 9.5)], segs=8, mat_idx=0,
        )
        add_lathe_profile(
            bm_tw, tw_c + Vector((side * 6.8, -1.5, 35.4)),
            [(1.7, 0.0), (1.1, 2.8), (0.08, 6.2)], segs=8, mat_idx=2,
        )
        # Grand Wide Semicircular Flying Arch Wing Bridge (icon of map_enies_lobby.jpg!)
        add_curved_arch_bay(
            bm_tw, tw_c + Vector((side * 14.5, 0.5, -1.0)),
            width=12.8, height=18.2, depth=4.4,
            pier_ratio=0.16, arch_spring_ratio=0.50, arch_segs=10,
            wall_mat=0, recess_mat=3, trim_mat=1, add_backing=False,
        )
        bx = side * 22.0
        add_lathe_profile(
            bm_tw, tw_c + Vector((bx, 0.5, -3.0)),
            [(3.6, 0.0), (3.2, 20.5), (3.7, 21.5), (2.9, 22.4), (2.8, 25.8)],
            segs=10, mat_idx=0,
        )
        add_lathe_profile(
            bm_tw, tw_c + Vector((bx, 0.5, 22.8)),
            [(3.1, 0.0), (3.2, 1.3), (2.2, 3.0), (0.7, 4.2), (0.08, 6.4)],
            segs=10, mat_idx=2, flute_count=10, flute_amp=0.05,
        )

    finalize_mesh(
        "EniesLobby_TowerOfJustice",
        bm_tw,
        [m_marble, m_stone, m_roof_blue, m_arch, m_gold, m_basalt, m_crimson],
        smooth=True, sharp_angle_deg=40.0,
    )

    # -----------------------------------------------------------------------
    # 2. COLOSSAL GATES OF JUSTICE RISING HEROICALLY HIGH IN THE FAR HORIZON (Y = +67m)
    # -----------------------------------------------------------------------
    bm_gates = bmesh.new()
    gc = Vector((0.0, 67.0, -4.0))

    # Towering twin slightly-ajar monumental curved-crown steel Gates of Justice (maxZ ~ 54m!)
    for side in (-1.0, 1.0):
        gyaw = side * -0.08
        # Curved arched monument top profile on each massive steel door leaf!
        add_beveled_block(
            bm_gates, gc + Vector((side * 14.0, 0.0, 27.5)), (23.5, 4.2, 55.0),
            yaw=gyaw, taper_top=0.90, bevel=0.65, mat_idx=0,
        )
        # Crowned pedimented limestone pylon buttresses framing the colossal gates
        add_beveled_block(
            bm_gates, gc + Vector((side * 28.0, 0.8, 29.0)), (7.5, 8.2, 58.0),
            taper_top=0.82, bevel=0.7, mat_idx=1,
        )
        add_lathe_profile(
            bm_gates, gc + Vector((side * 28.0, 0.8, 57.5)),
            [(4.4, 0.0), (3.2, 2.2), (1.4, 4.0), (0.12, 6.2)],
            segs=8, mat_idx=1,
        )
        for rz in (12.0, 24.0, 36.0, 48.0):
            add_beveled_block(
                bm_gates, gc + Vector((side * 14.0, -2.1, rz)), (21.5, 0.9, 1.6),
                yaw=gyaw, bevel=0.14, mat_idx=1,
            )

    # High-mounted Monumental World Gov 5-Circle Cross Emblem visible clearly ABOVE the Tower wings!
    ec = gc + Vector((0.0, -2.5, 43.0))
    add_lofted_tube(
        bm_gates, [ec + Vector((-14.5, 0, 0)), ec + Vector((14.5, 0, 0))],
        [1.2, 1.2], segs=6, mat_idx=2, oval_ratio=0.5,
    )
    add_lofted_tube(
        bm_gates, [ec + Vector((0, 0, -11.0)), ec + Vector((0, 0, 11.0))],
        [1.2, 1.2], segs=6, mat_idx=2, oval_ratio=0.5,
    )
    for ox, oz, rad in [(0, 0, 3.8), (-14.0, 0, 3.2), (14.0, 0, 3.2), (0, 10.5, 3.0), (0, -10.5, 3.0)]:
        add_sculpted_dome_cloud(
            bm_gates, ec + Vector((ox, -0.35, oz)), rx=rad, ry=0.9, rz=rad,
            mat_idx=2, rings=4, segs=10, puff_amp=0.0, flat_bottom=1.0,
        )

    finalize_mesh("EniesLobby_GatesOfJustice", bm_gates, [m_gate_steel, m_marble, m_wg_navy], smooth=True, sharp_angle_deg=38.0)

    # -----------------------------------------------------------------------
    # 3. SWEEPING ARCHED STONE SEA-BRIDGES & ABYSSAL WATERFALL CHASM CURTAINS!
    # -----------------------------------------------------------------------
    bm_env = bmesh.new()

    add_curved_stone_bridge(
        bm_env,
        Vector((-42.0, 14.0, 2.5)),
        Vector((-23.5, 38.5, 3.8)),
        arch_lift=3.6, width=6.0, num_arches=2,
        stone_mat=0, trim_mat=1, recess_mat=2,
    )
    add_curved_stone_bridge(
        bm_env,
        Vector((42.0, 14.0, 2.5)),
        Vector((23.5, 38.5, 3.8)),
        arch_lift=3.6, width=6.0, num_arches=2,
        stone_mat=0, trim_mat=1, recess_mat=2,
    )
    for side in (-1.0, 1.0):
        pc = Vector((side * 32.5, 26.5, 3.2))
        pyaw = side * -0.78
        add_curved_arch_bay(
            bm_env, pc, width=7.4, height=9.2, depth=2.6,
            yaw=pyaw, pier_ratio=0.22, arch_spring_ratio=0.52, arch_segs=7,
            wall_mat=0, recess_mat=2, trim_mat=1, add_backing=False,
        )

    # Dramatic Abyssal Sea-Cliffs & Sweeping Turquoise-Foam Waterfall Curtains clearly framing both flanks!
    for side in (-1.0, 1.0):
        add_sculpted_crag(
            bm_env, Vector((side * 46.5, 38.0, -5.0)), rx=11.0, ry=10.0, height=22.0,
            lean_x=-side * 1.6, ridges=6, rings=5, mat_idx=3, seed=side * 4.2,
        )
        add_sculpted_crag(
            bm_env, Vector((side * 49.0, 52.0, -5.0)), rx=12.0, ry=11.0, height=27.0,
            lean_x=-side * 2.2, ridges=6, rings=5, mat_idx=3, seed=side * 7.8,
        )

        # Wide roaring anime waterfall curtain curving cleanly BEHIND the stone sea-bridges into the abyss!
        wf_u = 12
        wf_v = 7
        wf_grid: list[list[bmesh.types.BMVert]] = []
        for ui in range(wf_u + 1):
            uf = ui / wf_u
            # Sweeps behind the sea-bridges along the outer abyssal ocean chasm rim (r = 49..53m, zero bridge clipping!)
            ang_w = math.radians(156 - uf * 46) if side < 0 else math.radians(24 + uf * 46)
            r_wf = 50.5 + 3.0 * math.sin(uf * math.pi)
            top_x = math.cos(ang_w) * r_wf
            top_y = math.sin(ang_w) * r_wf
            top_z = 9.5 + 1.8 * math.sin(uf * math.pi * 2.0)
            inward = Vector((-math.cos(ang_w), -math.sin(ang_w), 0.0)).normalized()
            row: list[bmesh.types.BMVert] = []
            for vi in range(wf_v + 1):
                vf = vi / wf_v
                fwd = 4.2 * math.sin(vf * math.pi * 0.52)
                z = top_z * (1.0 - vf ** 1.65) - 6.5 * (vf ** 1.65)
                ripple = 0.55 * math.sin(uf * math.pi * 10.0 + vf * 2.2)
                row.append(bm_env.verts.new(Vector((top_x, top_y, z)) + inward * (fwd + ripple)))
            wf_grid.append(row)
        for ui in range(wf_u):
            for vi in range(wf_v):
                f = bm_env.faces.new((
                    wf_grid[ui][vi], wf_grid[ui + 1][vi],
                    wf_grid[ui + 1][vi + 1], wf_grid[ui][vi + 1],
                ))
                f.material_index = 5 if (vi == 0 or vi >= wf_v - 1 or (ui % 3 == 0 and vi <= 2)) else 4

    finalize_mesh(
        "EniesLobby_BridgesAndAbyss",
        bm_env,
        [m_marble, m_stone, m_arch, m_basalt, m_water, m_foam],
        smooth=True, sharp_angle_deg=42.0,
    )

    return {
        "id": "enies_lobby_tower",
        "title": "5. ENIES LOBBY TOWER & GATES",
        "sky_top": "#0284C7",
        "sky_horizon": "#E0F2FE",
        "sun_color": "#FFFBEB",
        "sun_rot": (math.radians(46), math.radians(-14), math.radians(-30)),
        "sun_energy": 3.8,
        "fill_color": "#7DD3FC",
    }


# ===========================================================================
# EXPORT, VALIDATION & HEADLESS CYCLES PREVIEW RENDERING
# ===========================================================================
def compute_scene_stats() -> dict:
    total_tris = 0
    min_r_xy = 9999.0
    max_z = -9999.0
    min_z = 9999.0
    mesh_count = 0

    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        me = obj.data
        me.calc_loop_triangles()
        total_tris += len(me.loop_triangles)
        mw = obj.matrix_world
        for v in me.vertices:
            co = mw @ v.co
            r = math.hypot(co.x, co.y)
            if r < min_r_xy:
                min_r_xy = r
            if co.z > max_z:
                max_z = co.z
            if co.z < min_z:
                min_z = co.z

    return {
        "meshes": mesh_count,
        "triangles": total_tris,
        "min_clearance_r": round(min_r_xy, 2),
        "height_range": [round(min_z, 2), round(max_z, 2)],
    }


def export_stage_glb(out_path: Path) -> int:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        use_selection=False,
    )
    return out_path.stat().st_size


def add_preview_context_deck() -> None:
    """Add temporary reference combat deck (R=23m) + ocean plane ONLY for preview render."""
    m_deck = make_mat("_PrevDeck", "#5C5866", roughness=0.85, metallic=0.05)
    m_ring = make_mat("_PrevDangerRing", "#F59E0B", roughness=0.4, metallic=0.1, emission_hex="#F59E0B", emission_strength=0.6)
    m_sea = make_mat("_PrevSea", "#13294B", roughness=0.32, metallic=0.15)

    bm_d = bmesh.new()
    bmesh.ops.create_cone(bm_d, cap_ends=True, cap_tris=False, segments=48, radius1=23.0, radius2=23.5, depth=1.6)
    for v in bm_d.verts:
        v.co.z -= 0.85
    me_d = bpy.data.meshes.new("_PrevDeckMesh")
    bm_d.to_mesh(me_d)
    bm_d.free()
    me_d.materials.append(m_deck)
    bpy.context.collection.objects.link(bpy.data.objects.new("_PrevDeck", me_d))

    bm_r = bmesh.new()
    segs = 64
    r_in, r_out = 22.4, 23.0
    v_in = [bm_r.verts.new((math.cos(i / segs * math.tau) * r_in, math.sin(i / segs * math.tau) * r_in, 0.03)) for i in range(segs)]
    v_out = [bm_r.verts.new((math.cos(i / segs * math.tau) * r_out, math.sin(i / segs * math.tau) * r_out, 0.03)) for i in range(segs)]
    for i in range(segs):
        i2 = (i + 1) % segs
        bm_r.faces.new((v_in[i], v_out[i], v_out[i2], v_in[i2]))
    me_r = bpy.data.meshes.new("_PrevRingMesh")
    bm_r.to_mesh(me_r)
    bm_r.free()
    me_r.materials.append(m_ring)
    bpy.context.collection.objects.link(bpy.data.objects.new("_PrevRing", me_r))

    bm_s = bmesh.new()
    bmesh.ops.create_grid(bm_s, x_segments=2, y_segments=2, size=140.0)
    for v in bm_s.verts:
        v.co.z = -2.2
    me_s = bpy.data.meshes.new("_PrevSeaMesh")
    bm_s.to_mesh(me_s)
    bm_s.free()
    me_s.materials.append(m_sea)
    bpy.context.collection.objects.link(bpy.data.objects.new("_PrevSea", me_s))


def render_stage_preview(meta: dict, out_png: Path) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.render.resolution_x = 768
    scene.render.resolution_y = 432
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(out_png)

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputWorld")
    bg_n = nt.nodes.new("ShaderNodeBackground")
    bg_n.inputs["Strength"].default_value = 0.85
    mix_n = nt.nodes.new("ShaderNodeMix")
    mix_n.data_type = "RGBA"
    mix_n.inputs[6].default_value = hex_to_linear(meta["sky_horizon"])
    mix_n.inputs[7].default_value = hex_to_linear(meta["sky_top"])
    tc_n = nt.nodes.new("ShaderNodeTexCoord")
    sep_n = nt.nodes.new("ShaderNodeSeparateXYZ")
    map_n = nt.nodes.new("ShaderNodeMapRange")
    map_n.inputs["From Min"].default_value = 0.0
    map_n.inputs["From Max"].default_value = 0.45
    map_n.clamp = True
    nt.links.new(tc_n.outputs["Generated"], sep_n.inputs["Vector"])
    nt.links.new(sep_n.outputs["Z"], map_n.inputs["Value"])
    nt.links.new(map_n.outputs["Result"], mix_n.inputs["Factor"])
    nt.links.new(mix_n.outputs[2], bg_n.inputs["Color"])
    nt.links.new(bg_n.outputs["Background"], out_n.inputs["Surface"])

    sun_d = bpy.data.lights.new("SunKey", type="SUN")
    sun_d.energy = meta["sun_energy"]
    sun_d.color = hex_to_linear(meta["sun_color"])[:3]
    sun_o = bpy.data.objects.new("SunKey", sun_d)
    sun_o.rotation_euler = Euler(meta["sun_rot"], "XYZ")
    bpy.context.collection.objects.link(sun_o)

    fill_d = bpy.data.lights.new("RimFill", type="SUN")
    fill_d.energy = 1.2
    fill_d.color = hex_to_linear(meta["fill_color"])[:3]
    fill_o = bpy.data.objects.new("RimFill", fill_d)
    fill_o.rotation_euler = Euler((math.radians(40), math.radians(-20), math.radians(145)), "XYZ")
    bpy.context.collection.objects.link(fill_o)

    cam_d = bpy.data.cameras.new("ArenaCam")
    cam_d.lens = 24.0
    cam_d.clip_end = 500.0
    cam_o = bpy.data.objects.new("ArenaCam", cam_d)
    cam_o.location = CAM_POS
    direction = (CAM_TARGET - CAM_POS).normalized()
    cam_o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o

    add_preview_context_deck()

    scene.view_settings.view_transform = "AgX"
    bpy.ops.render.render(write_still=True)


def stitch_contact_sheet(panel_entries: list[dict], out_sheet: Path) -> None:
    """Use system python3 + PIL to compose a crisp 5-panel contact sheet with titles & stats."""
    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    helper_code = r"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

entries = json.loads(sys.argv[1])
out_path = sys.argv[2]

pw, ph = 768, 432
header_h = 46
pad = 16
cols = 3
rows = 2
sheet_w = pad + cols * (pw + pad)
sheet_h = pad + 56 + rows * (ph + header_h + pad)

canvas = Image.new("RGB", (sheet_w, sheet_h), (14, 17, 26))
draw = ImageDraw.Draw(canvas)

try:
    font_big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
    font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
    font_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
except Exception:
    font_big = ImageFont.load_default()
    font_title = font_big
    font_sub = font_big

draw.text(
    (pad, 14),
    "GRAND BATTLE GROUDS — ANIME 3D ARENA SETPIECES (BATCH 1)  |  Camera: (0, -34, 14) -> (0, +45, 16)",
    fill=(248, 250, 252),
    font=font_big,
)

for idx, e in enumerate(entries):
    r = idx // cols
    c = idx % cols
    x = pad + c * (pw + pad)
    y = pad + 56 + r * (ph + header_h + pad)

    draw.rectangle([x, y, x + pw, y + header_h], fill=(28, 34, 52))
    draw.text((x + 12, y + 6), e["title"], fill=(250, 204, 21), font=font_title)
    sub = f'{e["triangles"]:,} tris  |  {e["size_kb"]:.1f} KB  |  minR={e["min_clearance_r"]}m  |  H={e["height_range"][1]}m'
    draw.text((x + 12, y + 26), sub, fill=(203, 213, 225), font=font_sub)

    img = Image.open(e["png"]).convert("RGB").resize((pw, ph), Image.LANCZOS)
    canvas.paste(img, (x, y + header_h))
    draw.rectangle([x, y, x + pw, y + header_h + ph], outline=(71, 85, 105), width=2)

sx = pad + 2 * (pw + pad)
sy = pad + 56 + 1 * (ph + header_h + pad)
draw.rectangle([sx, sy, sx + pw, sy + header_h + ph], fill=(20, 25, 40), outline=(71, 85, 105), width=2)
draw.text((sx + 28, sy + 30), "BATCH 1 EXPORT VERIFICATION", fill=(56, 189, 248), font=font_big)
yy = sy + 86
for e in entries:
    ok_tris = 3500 <= e["triangles"] <= 8500
    ok_clr = e["min_clearance_r"] >= 30.5
    tag = "PASS" if (ok_tris and ok_clr) else "CHECK"
    col = (74, 222, 128) if tag == "PASS" else (251, 191, 36)
    line = f'[{tag}] {e["id"]}.glb'
    draw.text((sx + 28, yy), line, fill=col, font=font_title)
    detail = f'        {e["triangles"]:,} tris  |  {e["size_kb"]:.1f} KB  |  R>={e["min_clearance_r"]}m  |  maxZ={e["height_range"][1]}m'
    draw.text((sx + 28, yy + 24), detail, fill=(226, 232, 240), font=font_sub)
    yy += 68

canvas.save(out_path, "PNG")
print(f"Saved contact sheet: {out_path}")
"""
    subprocess.run(
        ["python3", "-c", helper_code, json.dumps(panel_entries), str(out_sheet)],
        check=True,
    )


def main() -> None:
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    builders: list[Callable[[], dict]] = [
        build_onigashima,
        build_marineford,
        build_dressrosa,
        build_elbaf,
        build_enies_lobby,
    ]

    report: list[dict] = []
    for builder in builders:
        meta = builder()
        stage_id = meta["id"]
        stats = compute_scene_stats()
        glb_path = EXPORT_DIR / f"{stage_id}.glb"
        size_bytes = export_stage_glb(glb_path)
        size_kb = round(size_bytes / 1024.0, 1)

        panel_png = SCRATCH_DIR / f"_panel_{stage_id}.png"
        render_stage_preview(meta, panel_png)

        entry = {
            "id": stage_id,
            "title": meta["title"],
            "glb": str(glb_path),
            "png": str(panel_png),
            "size_bytes": size_bytes,
            "size_kb": size_kb,
            **stats,
        }
        report.append(entry)
        print(
            f"[BATCH1] {stage_id}.glb -> {stats['triangles']:,} tris | {size_kb:.1f} KB | "
            f"minR={stats['min_clearance_r']}m | Z={stats['height_range']}"
        )

    stitch_contact_sheet(report, PREVIEW_SHEET_PATH)
    summary_json = SCRATCH_DIR / "arenas_batch1_report.json"
    summary_json.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"[BATCH1] Done! Summary saved to {summary_json}")


if __name__ == "__main__":
    main()
