#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Canon One Piece Devil Fruit 3D Blender Sculptor & Renderer
================================================================================
Generates anime-accurate 3D Devil Fruits for all 28 Devil Fruit fighters using
Blender 4.2.23 (`bpy` + `bmesh` + Cycles RGBA transparent renders + anime outlines)
with true raised 3D Karakusa spiral reliefs, coiled T-stems, Hagoromo clouds,
Flames, Dragon Scales, Leopard Rosettes, Quake Cracks, Heart Room, Mushroom Cap, etc.

Usage:
    /home/mhai/.local/bin/blender --background --python scripts/build_devil_fruits_blender.py
"""

from __future__ import annotations

import math
import os
import sys
from pathlib import Path
from typing import Callable

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "public" / "assets" / "devil_fruits"
GLB_DIR = ROOT_DIR / "public" / "models" / "devil_fruits"
WORK_SAMPLES = 22
RENDER_RES = 384


def hex_to_rgba(h: str, a: float = 1.0) -> tuple[float, float, float, float]:
    h = h.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # sRGB -> Linear approximation for crisp Blender colors
    return (pow(r, 2.2), pow(g, 2.2), pow(b, 2.2), a)


def make_anime_mat(
    name: str,
    base_hex: str,
    secondary_hex: str | None = None,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    roughness: float = 0.28,
    metallic: float = 0.06,
    coat: float = 0.55,
    subsurface: float = 0.18,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    out.location = (420, 0)

    c1 = hex_to_rgba(base_hex, 1.0)
    if secondary_hex:
        c2 = hex_to_rgba(secondary_hex, 1.0)
        # Keep rich blended default_value on Base Color so glTF exporter writes faithful anime colors
        blended = tuple(c1[i] * 0.78 + c2[i] * 0.22 for i in range(4))
        bsdf.inputs["Base Color"].default_value = blended
        lw = nodes.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.42
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs[6].default_value = c1
        mix.inputs[7].default_value = c2
        links.new(lw.outputs["Facing"], mix.inputs[0])
        links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = c1

    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.14
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_outline_mat() -> bpy.types.Material:
    mat = bpy.data.materials.new("AnimeOutlineMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    geom = nodes.new("ShaderNodeNewGeometry")
    transp = nodes.new("ShaderNodeBsdfTransparent")
    holdout = nodes.new("ShaderNodeBsdfDiffuse")
    holdout.inputs["Color"].default_value = (0.012, 0.014, 0.025, 1.0)
    mix = nodes.new("ShaderNodeMixShader")

    # Inverted hull has normals pointing inward: Backfacing=1 is NEAR camera (must be Transparent),
    # while Backfacing=0 is the FAR shell rim around the silhouette (Dark Anime Ink)!
    links.new(geom.outputs["Backfacing"], mix.inputs["Fac"])
    links.new(holdout.outputs["BSDF"], mix.inputs[1])
    links.new(transp.outputs["BSDF"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def add_anime_outline(obj: bpy.types.Object, outline_mat: bpy.types.Material, thickness: float = 0.032) -> None:
    if obj.type != "MESH":
        return
    dup = obj.copy()
    dup.data = obj.data.copy()
    dup.name = obj.name + "_Outline"
    bpy.context.collection.objects.link(dup)
    dup.data.materials.clear()
    dup.data.materials.append(outline_mat)
    # Push vertices outward along smooth normals FIRST, then flip faces inward for crisp rim
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(dup.data)
    bm.free()


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render_studio() -> None:
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = WORK_SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 6
    sc.render.resolution_x = RENDER_RES
    sc.render.resolution_y = RENDER_RES
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.05

    sc.world = bpy.data.worlds.new("DFWorld")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.35, 0.38, 0.48, 1.0)
    bg.inputs[1].default_value = 0.55

    # Camera framed cleanly around origin
    cam_data = bpy.data.cameras.new("DFCam")
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new("DFCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -3.55, 0.72)
    direction = Vector((0.0, 0.0, 0.10)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam_obj

    # Studio 3-point Anime Lighting (Warm Key + Cool Sky Fill + Vivid Rim)
    def add_area(name: str, loc: tuple[float, float, float], energy: float, size: float, color: tuple[float, float, float]):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_area("KeyLight", (2.4, -2.8, 3.0), 175.0, 2.2, (1.0, 0.96, 0.90))
    add_area("FillLight", (-2.6, -2.1, 0.8), 65.0, 2.8, (0.72, 0.86, 1.0))
    add_area("RimLight", (-1.5, 2.8, 2.4), 140.0, 1.8, (1.0, 0.92, 0.78))


def create_curve_tube(
    name: str,
    pts: list[Vector],
    radius: float,
    mat: bpy.types.Material,
    taper_tips: bool = True,
) -> bpy.types.Object:
    curve_data = bpy.data.curves.new(name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = 14
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 4
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(pts) - 1)
    n = len(pts)
    for idx, p in enumerate(pts):
        spline.points[idx].co = (p.x, p.y, p.z, 1.0)
        if taper_tips and n >= 4:
            u = idx / float(n - 1)
            w = math.sin(u * math.pi) ** 0.45
            spline.points[idx].radius = max(0.28, w)
    spline.use_endpoint_u = True

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def project_to_surface(p: Vector, rx: float, ry: float, rz: float, offset: float = 0.03) -> Vector:
    # Normalize onto ellipsoid surface + small outward relief
    nx = p.x / max(0.01, rx)
    ny = p.y / max(0.01, ry)
    nz = p.z / max(0.01, rz)
    length = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
    ux, uy, uz = nx / length, ny / length, nz / length
    return Vector((ux * (rx + offset), uy * (ry + offset), uz * (rz + offset)))


def add_karakusa_swirls(
    prefix: str,
    rx: float,
    ry: float,
    rz: float,
    swirl_mat: bpy.types.Material,
    tube_r: float = 0.038,
) -> None:
    """Adds raised 3D One Piece Karakusa S-curls clinging tightly to the front & side faces of a fruit."""
    swirl_configs = [
        # Front-Left main spiral
        (-0.35, 0.25, 0.38, 1.0, 0.08),
        # Front-Right counter spiral
        (0.42, -0.18, 0.34, -1.0, 0.25),
        # Lower Center curl
        (-0.08, -0.48, 0.28, 1.0, -0.45),
        # Side-Left wing curl
        (-0.88, 0.05, 0.26, -1.0, 0.2),
        # Side-Right wing curl
        (0.88, 0.08, 0.26, 1.0, -0.2),
        # Back-Left spiral (for full 360-degree 3D inspection)
        (2.45, 0.22, 0.36, -1.0, 0.15),
        # Back-Right spiral
        (-2.35, -0.18, 0.34, 1.0, -0.25),
        # Back-Center lower curl
        (2.98, 0.02, 0.28, -1.0, 0.4),
    ]
    for idx, (az_off, el_off, span, dir_s, rot) in enumerate(swirl_configs):
        pts: list[Vector] = []
        steps = 22
        for k in range(steps):
            t = k / float(steps - 1)
            # Archimedean spiral in local tangent (du, dv)
            ang = t * math.pi * 2.55 * dir_s + rot
            rad = span * (1.0 - t * 0.78)
            du = math.cos(ang) * rad + az_off
            dv = math.sin(ang) * rad + el_off
            # Map (du, dv) onto sphere facing -Y camera
            theta = du * 1.15 - math.pi * 0.5
            phi = max(-1.15, min(1.15, dv * 1.15))
            raw = Vector((
                math.cos(phi) * math.cos(theta) * rx,
                math.cos(phi) * math.sin(theta) * ry,
                math.sin(phi) * rz,
            ))
            pts.append(project_to_surface(raw, rx, ry, rz, offset=tube_r * 0.55))
        create_curve_tube(f"{prefix}_Swirl_{idx}", pts, tube_r, swirl_mat, taper_tips=True)


def add_canon_t_stem(
    prefix: str,
    top_z: float,
    stem_mat: bpy.types.Material,
    style: str = "T_COIL",
) -> None:
    """Adds canonical One Piece coiled T-shaped Devil Fruit stem (or horn/crown stem)."""
    if style == "HORN":
        pts = [
            Vector((0.0, 0.0, top_z - 0.04)),
            Vector((0.04, -0.02, top_z + 0.16)),
            Vector((0.18, -0.03, top_z + 0.30)),
            Vector((0.34, 0.02, top_z + 0.24)),
            Vector((0.26, 0.04, top_z + 0.14)),
        ]
        create_curve_tube(f"{prefix}_StemHorn", pts, 0.052, stem_mat, taper_tips=True)
        return

    if style == "FLAME":
        pts1 = [
            Vector((0.0, 0.0, top_z - 0.03)),
            Vector((-0.03, -0.02, top_z + 0.18)),
            Vector((0.14, 0.0, top_z + 0.34)),
            Vector((0.30, -0.02, top_z + 0.25)),
            Vector((0.18, -0.02, top_z + 0.15)),
        ]
        pts2 = [
            Vector((0.0, 0.0, top_z + 0.08)),
            Vector((-0.14, -0.02, top_z + 0.24)),
            Vector((-0.24, 0.01, top_z + 0.18)),
        ]
        create_curve_tube(f"{prefix}_FlameStemA", pts1, 0.048, stem_mat, taper_tips=True)
        create_curve_tube(f"{prefix}_FlameStemB", pts2, 0.036, stem_mat, taper_tips=True)
        return

    # Classic One Piece coiled T-stem
    trunk = [
        Vector((0.0, 0.0, top_z - 0.05)),
        Vector((0.0, -0.01, top_z + 0.10)),
        Vector((-0.01, -0.01, top_z + 0.24)),
    ]
    create_curve_tube(f"{prefix}_StemTrunk", trunk, 0.054, stem_mat, taper_tips=False)
    cross = [
        Vector((-0.26, 0.02, top_z + 0.18)),
        Vector((-0.14, -0.01, top_z + 0.25)),
        Vector((0.0, -0.01, top_z + 0.24)),
        Vector((0.18, -0.02, top_z + 0.26)),
        Vector((0.28, -0.02, top_z + 0.17)),
        Vector((0.22, -0.01, top_z + 0.09)),
        Vector((0.13, -0.01, top_z + 0.14)),
    ]
    create_curve_tube(f"{prefix}_StemT", cross, 0.044, stem_mat, taper_tips=True)


def build_uv_sphere(
    name: str,
    rx: float,
    ry: float,
    rz: float,
    mat: bpy.types.Material,
    outline_mat: bpy.types.Material,
    lobes: int = 0,
    lobe_depth: float = 0.0,
    location: tuple[float, float, float] = (0, 0, 0),
    outline_thickness: float = 0.028,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1.0)
    for v in bm.verts:
        scale_r = 1.0
        if lobes > 0 and lobe_depth != 0.0:
            ang = math.atan2(v.co.y, v.co.x)
            eq_mask = max(0.0, 1.0 - abs(v.co.z) ** 1.4)
            scale_r += abs(math.cos(ang * (lobes / 2.0))) * lobe_depth * eq_mask
        v.co.x *= rx * scale_r
        v.co.y *= ry * scale_r
        v.co.z *= rz
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.data.materials.append(mat)
    add_anime_outline(obj, outline_mat, thickness=outline_thickness)
    return obj


def add_hagoromo_cloud_ring(
    name: str,
    cloud_mat: bpy.types.Material,
    outline_mat: bpy.types.Material,
    radius: float = 0.98,
    puffs: int = 32,
    puff_scale: float = 0.21,
    tilt_deg: tuple[float, float, float] = (18.0, -24.0, 0.0),
) -> None:
    """Adds a lush, continuous overlapping anime Hagoromo Awakening cloud scarf framing the Devil Fruit."""
    rot = Euler((math.radians(tilt_deg[0]), math.radians(tilt_deg[1]), math.radians(tilt_deg[2])), "XYZ").to_matrix()
    for i in range(puffs):
        t = (i / float(puffs)) * math.pi * 2.0
        # Keep front-center clear by dipping low in front (-Y) and rising high behind (+Y)
        wave_z = math.sin(t) * 0.45 - 0.10
        p = rot @ Vector((math.cos(t) * radius, math.sin(t) * radius * 0.78, wave_z))
        p.y += 0.16
        r = puff_scale * (0.88 + 0.24 * abs(math.sin(i * 1.35)))
        # No heavy outline per puff so overlapping clouds merge cleanly!
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1.0)
        for v in bm.verts:
            v.co.x *= r * 1.18
            v.co.y *= r * 0.88
            v.co.z *= r * 0.96
        me = bpy.data.meshes.new(f"{name}_PuffMesh_{i}")
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = True
        ob = bpy.data.objects.new(f"{name}_Puff_{i}", me)
        bpy.context.collection.objects.link(ob)
        ob.location = (p.x, p.y, p.z)
        ob.data.materials.append(cloud_mat)


# ==================== BESPOKE CANON ANIME DEVIL FRUIT BUILDERS ====================

def sculpt_luffy(is_nika: bool, outline_mat: bpy.types.Material) -> None:
    body_mat = make_anime_mat(
        "GomuBody",
        "#6d28d9" if not is_nika else "#7c3aed",
        "#a855f7" if not is_nika else "#e9d5ff",
        emission_hex="#c084fc" if is_nika else "#7c3aed",
        emission_strength=0.42 if is_nika else 0.14,
        roughness=0.22,
        coat=0.75,
    )
    swirl_mat = make_anime_mat(
        "GomuSwirl",
        "#f3e8ff" if is_nika else "#d8b4fe",
        "#ffffff",
        emission_hex="#f3e8ff",
        emission_strength=0.55 if is_nika else 0.18,
        roughness=0.25,
    )
    stem_mat = make_anime_mat("GomuStem", "#4ade80", "#fde047", roughness=0.35)

    build_uv_sphere("GomuOrb", 0.76, 0.76, 0.73, body_mat, outline_mat, lobes=6, lobe_depth=0.06)
    add_karakusa_swirls("Gomu", 0.78, 0.78, 0.73, swirl_mat, tube_r=0.042)
    add_canon_t_stem("Gomu", 0.72, stem_mat, style="T_COIL")

    if is_nika:
        cloud_mat = make_anime_mat(
            "NikaCloud",
            "#e0e7ff",
            "#ffffff",
            emission_hex="#f3e8ff",
            emission_strength=0.72,
            roughness=0.35,
        )
        add_hagoromo_cloud_ring("NikaCloud", cloud_mat, outline_mat, radius=1.06, puffs=32, puff_scale=0.185)


def sculpt_ace_flame(outline_mat: bpy.types.Material) -> None:
    body_mat = make_anime_mat(
        "MeraBody",
        "#ea580c",
        "#fbbf24",
        emission_hex="#f97316",
        emission_strength=0.52,
        roughness=0.24,
        coat=0.7,
    )
    flame_swirl_mat = make_anime_mat(
        "MeraSwirl",
        "#fef08a",
        "#ffffff",
        emission_hex="#fde047",
        emission_strength=0.85,
        roughness=0.2,
    )
    stem_mat = make_anime_mat("MeraStem", "#facc15", "#ef4444", emission_hex="#f59e0b", emission_strength=0.4)

    build_uv_sphere("MeraCore", 0.75, 0.75, 0.78, body_mat, outline_mat, lobes=8, lobe_depth=0.11)
    add_karakusa_swirls("Mera", 0.78, 0.78, 0.78, flame_swirl_mat, tube_r=0.04)
    add_canon_t_stem("Mera", 0.76, stem_mat, style="FLAME")

    # Sculpt upward swirling flame tongues gripping the fruit
    for i in range(6):
        ang = (i / 6.0) * math.pi * 2.0 + 0.3
        pts = [
            Vector((math.cos(ang) * 0.76, math.sin(ang) * 0.76, -0.25)),
            Vector((math.cos(ang + 0.35) * 0.90, math.sin(ang + 0.35) * 0.90, 0.15)),
            Vector((math.cos(ang + 0.75) * 0.74, math.sin(ang + 0.75) * 0.74, 0.62)),
            Vector((math.cos(ang + 1.05) * 0.42, math.sin(ang + 1.05) * 0.42, 0.95)),
        ]
        create_curve_tube(f"MeraTongue_{i}", pts, 0.055, flame_swirl_mat, taper_tips=True)


def sculpt_law_ope(outline_mat: bpy.types.Material) -> None:
    heart_mat = make_anime_mat(
        "OpeHeart",
        "#b91c1c",
        "#fb7185",
        emission_hex="#ef4444",
        emission_strength=0.48,
        roughness=0.18,
        coat=0.88,
    )
    swirl_mat = make_anime_mat("OpeSwirl", "#ffe4e6", "#fda4af", emission_hex="#fecdd3", emission_strength=0.32)
    stem_mat = make_anime_mat("OpeStem", "#22c55e", "#86efac")
    room_mat = make_anime_mat(
        "OpeRoom",
        "#22d3ee",
        "#a5f3fc",
        emission_hex="#06b6d4",
        emission_strength=0.95,
        alpha=0.22,
        roughness=0.1,
    )

    # True 3D parametric Heart mesh!
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=38, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Morph sphere into lush anime Heart silhouette facing -Y
        z_lift = 0.38 * (abs(x) ** 0.75) - 0.12 * (1.0 - z * z)
        taper = 1.0 - max(0.0, -z) * 0.62
        v.co.x = x * 0.86 * taper
        v.co.y = y * 0.56 * (0.65 + 0.35 * max(0.0, z + 0.6))
        v.co.z = z * 0.74 + z_lift - 0.08
    mesh = bpy.data.meshes.new("OpeHeartMesh")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new("OpeHeart", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(heart_mat)
    add_anime_outline(obj, outline_mat, thickness=0.026)

    # Raised spirals across front AND back heart lobes for 360-degree rotation
    for y_dir in (-1.0, 1.0):
        for side in (-1.0, 1.0):
            pts = []
            for k in range(18):
                t = k / 17.0
                ang = t * math.pi * 2.2 * side
                rad = 0.25 * (1.0 - t * 0.75)
                pts.append(Vector((side * 0.34 + math.cos(ang) * rad, y_dir * (0.49 - 0.07 * t), 0.22 + math.sin(ang) * rad)))
            create_curve_tube(f"OpeLobeSwirl_{int(y_dir)}_{int(side)}", pts, 0.032, swirl_mat, taper_tips=True)

    add_canon_t_stem("Ope", 0.58, stem_mat, style="T_COIL")

    # Cyan ROOM ring encircling the heart
    room_pts = [
        Vector((math.cos(i / 36.0 * math.pi * 2) * 1.15, math.sin(i / 36.0 * math.pi * 2) * 0.78, 0.12 * math.sin(i / 36.0 * math.pi * 4)))
        for i in range(37)
    ]
    create_curve_tube("OpeRoomRing", room_pts, 0.022, room_mat, taper_tips=False)


def sculpt_kaido_dragon(outline_mat: bpy.types.Material) -> None:
    scale_mat = make_anime_mat(
        "SeiryuScale",
        "#0d9488",
        "#2dd4bf",
        emission_hex="#2dd4bf",
        emission_strength=0.42,
        roughness=0.25,
        coat=0.75,
    )
    gold_mat = make_anime_mat("SeiryuGold", "#f59e0b", "#fef08a", emission_hex="#fbbf24", emission_strength=0.28)
    build_uv_sphere("SeiryuCore", 0.70, 0.70, 0.82, scale_mat, outline_mat)

    # Sculpt 3D shingled Dragon Scales around the azure fruit
    rows = 5
    for r in range(rows):
        phi = -0.82 + (r / float(rows - 1)) * 1.64
        cols = 10 if abs(phi) < 0.55 else 7
        for c in range(cols):
            theta = (c + 0.5 * (r % 2)) / float(cols) * math.pi * 2.0
            sx = math.cos(phi) * math.cos(theta) * 0.68
            sy = math.cos(phi) * math.sin(theta) * 0.68
            sz = math.sin(phi) * 0.80
            bm_sc = bmesh.new()
            bmesh.ops.create_uvsphere(bm_sc, u_segments=22, v_segments=14, radius=1.0)
            for v in bm_sc.verts:
                v.co.x *= 0.21
                v.co.y *= 0.068
                v.co.z *= 0.24
            m_sc = bpy.data.meshes.new(f"SeiryuScaleMesh_{r}_{c}")
            bm_sc.to_mesh(m_sc)
            bm_sc.free()
            for poly in m_sc.polygons:
                poly.use_smooth = True
            scale_obj = bpy.data.objects.new(f"SeiryuScale_{r}_{c}", m_sc)
            bpy.context.collection.objects.link(scale_obj)
            scale_obj.location = (sx, sy, sz)
            scale_obj.data.materials.append(scale_mat)
            normal = Vector((sx / 0.7, sy / 0.7, sz / 0.8)).normalized()
            scale_obj.rotation_euler = normal.to_track_quat("Y", "Z").to_euler()

    add_karakusa_swirls("Seiryu", 0.75, 0.75, 0.82, gold_mat, tube_r=0.03)
    add_canon_t_stem("Seiryu", 0.82, gold_mat, style="HORN")


def sculpt_lucci_leopard(outline_mat: bpy.types.Material) -> None:
    zoan_mat = make_anime_mat(
        "LeopardBody",
        "#d97706",
        "#fef08a",
        emission_hex="#f59e0b",
        emission_strength=0.18,
        roughness=0.26,
        coat=0.65,
    )
    spot_mat = make_anime_mat("LeopardSpots", "#0f172a", "#334155", roughness=0.4)
    gold_swirl = make_anime_mat("LeopardSwirl", "#fde047", "#ffffff", emission_hex="#fbbf24", emission_strength=0.35)
    dark_cloud_mat = make_anime_mat(
        "LucciDarkCloud",
        "#090d16",
        "#7e22ce",
        emission_hex="#9333ea",
        emission_strength=0.35,
        roughness=0.45,
    )

    build_uv_sphere("LeopardCore", 0.65, 0.65, 0.84, zoan_mat, outline_mat, lobes=5, lobe_depth=0.04)

    # 3D Raised Leopard Rosette Spots wrapping full 360 torso
    spots = [
        (-0.36, -0.56, 0.26), (0.32, -0.58, 0.22), (-0.04, -0.66, -0.04),
        (-0.42, -0.50, -0.30), (0.38, -0.52, -0.28), (-0.64, 0.02, 0.14), (0.64, 0.04, 0.10),
        (-0.34, 0.56, 0.24), (0.34, 0.56, 0.22), (0.02, 0.65, -0.02),
        (-0.40, 0.50, -0.28), (0.38, 0.50, -0.28),
    ]
    for i, loc in enumerate(spots):
        build_uv_sphere(f"Spot_{i}", 0.14, 0.09, 0.14, spot_mat, outline_mat, location=loc, outline_thickness=0.012)

    add_karakusa_swirls("Leopard", 0.67, 0.67, 0.84, gold_swirl, tube_r=0.032)
    add_canon_t_stem("Leopard", 0.84, gold_swirl, style="T_COIL")
    add_hagoromo_cloud_ring("LucciHagoromo", dark_cloud_mat, outline_mat, radius=1.02, puffs=30, puff_scale=0.175, tilt_deg=(70, 12, 0))


def sculpt_chopper_mushroom(is_monster: bool, outline_mat: bpy.types.Material) -> None:
    cap_mat = make_anime_mat(
        "HitoCap",
        "#ef4444" if not is_monster else "#b91c1c",
        "#fda4af" if not is_monster else "#fbbf24",
        emission_hex="#ef4444",
        emission_strength=0.38 if is_monster else 0.28,
        roughness=0.22,
        coat=0.75,
    )
    stalk_mat = make_anime_mat(
        "HitoStalk",
        "#fffbeb",
        "#fde68a",
        emission_hex="#fef3c7",
        emission_strength=0.26,
        roughness=0.34,
    )
    swirl_mat = make_anime_mat("HitoSwirl", "#ffffff", "#ffe4e6", emission_hex="#ffffff", emission_strength=0.45)

    # Rounded Mushroom Stalk with outward normals cleanly recalc'd
    stalk_obj = build_uv_sphere(
        "MushroomStalk",
        0.30,
        0.30,
        0.48,
        stalk_mat,
        outline_mat,
        location=(0.0, 0.0, -0.34),
        outline_thickness=0.024,
    )

    # Iconic Dome Mushroom Cap
    bm2 = bmesh.new()
    bmesh.ops.create_uvsphere(bm2, u_segments=48, v_segments=32, radius=1.0)
    for v in bm2.verts:
        if v.co.z < -0.15:
            v.co.z = -0.15 - (v.co.z + 0.15) * 0.25
        v.co.x *= 0.92
        v.co.y *= 0.92
        v.co.z = v.co.z * 0.68 + 0.22
    cap_mesh = bpy.data.meshes.new("MushroomCap")
    bm2.to_mesh(cap_mesh)
    bm2.free()
    for p in cap_mesh.polygons:
        p.use_smooth = True
    cap_obj = bpy.data.objects.new("MushroomCap", cap_mesh)
    bpy.context.collection.objects.link(cap_obj)
    cap_obj.data.materials.append(cap_mat)
    add_anime_outline(cap_obj, outline_mat, thickness=0.028)

    # Cream Dots & Spirals wrapping around Mushroom Cap (front + back)
    for idx, (dx, dy, dz) in enumerate([
        (-0.46, -0.70, 0.32), (0.44, -0.72, 0.28), (0.0, -0.62, 0.62), (-0.75, -0.15, 0.30), (0.76, -0.12, 0.28),
        (-0.44, 0.70, 0.32), (0.46, 0.70, 0.28), (0.0, 0.62, 0.62),
    ]):
        build_uv_sphere(f"CapSpot_{idx}", 0.16, 0.12, 0.16, swirl_mat, outline_mat, location=(dx, dy, dz), outline_thickness=0.012)

    if is_monster:
        aura_mat = make_anime_mat("MonsterAmber", "#f59e0b", "#fef08a", emission_hex="#f59e0b", emission_strength=0.65)
        add_hagoromo_cloud_ring("MonsterRing", aura_mat, outline_mat, radius=1.12, puffs=14, puff_scale=0.14)


def sculpt_robin_flower(outline_mat: bpy.types.Material) -> None:
    petal_mat = make_anime_mat("HanaPetal", "#ec4899", "#f5d0fe", emission_hex="#d946ef", emission_strength=0.25, roughness=0.24, coat=0.7)
    core_mat = make_anime_mat("HanaCore", "#f59e0b", "#fef08a", emission_hex="#fbbf24", emission_strength=0.3)
    build_uv_sphere("HanaCenter", 0.44, 0.44, 0.42, core_mat, outline_mat)

    for i in range(6):
        ang = (i / 6.0) * math.pi * 2.0
        px = math.cos(ang) * 0.56
        py = math.sin(ang) * 0.42
        pz = 0.08 * math.cos(ang * 2.0)
        p_obj = build_uv_sphere(
            f"HanaPetal_{i}",
            0.34,
            0.22,
            0.42,
            petal_mat,
            outline_mat,
            location=(px, py - 0.06, pz),
            outline_thickness=0.02,
        )
        p_obj.rotation_euler = (math.radians(32), 0.0, ang + math.pi * 0.5)
    add_canon_t_stem("Hana", 0.44, make_anime_mat("HanaStem", "#4ade80", "#bbf7d0"), style="T_COIL")


def sculpt_generic_canon_fruit(
    key: str,
    primary: str,
    secondary: str,
    swirl_hex: str,
    stem_hex: str,
    outline_mat: bpy.types.Material,
    shape: str = "SPHERE",
    emission_strength: float = 0.25,
    extra_fx: str | None = None,
) -> None:
    body_mat = make_anime_mat(
        f"{key}_Body",
        primary,
        secondary,
        emission_hex=primary,
        emission_strength=emission_strength,
        roughness=0.22,
        coat=0.75,
    )
    swirl_mat = make_anime_mat(f"{key}_Swirl", swirl_hex, "#ffffff", emission_hex=swirl_hex, emission_strength=0.35)
    stem_mat = make_anime_mat(f"{key}_Stem", stem_hex, "#fef08a")

    rx, ry, rz, lobes, depth = 0.76, 0.76, 0.76, 6, 0.05
    if shape == "PEAR":
        rx, ry, rz, lobes, depth = 0.68, 0.68, 0.86, 5, 0.04
    elif shape == "PINEAPPLE":
        rx, ry, rz, lobes, depth = 0.68, 0.68, 0.84, 10, 0.07
    elif shape == "CRYSTAL":
        rx, ry, rz, lobes, depth = 0.74, 0.74, 0.80, 6, 0.12

    build_uv_sphere(f"{key}_Orb", rx, ry, rz, body_mat, outline_mat, lobes=lobes, lobe_depth=depth)
    add_karakusa_swirls(key, rx + 0.02, ry + 0.02, rz, swirl_mat, tube_r=0.038)
    add_canon_t_stem(key, rz - 0.02, stem_mat, style="HORN" if extra_fx == "DRAGON" else "T_COIL")

    if extra_fx == "GRAVITY":
        ring_mat = make_anime_mat(f"{key}_Ring", "#c084fc", "#ffffff", emission_hex="#a855f7", emission_strength=0.7)
        ring_pts = [
            Vector((math.cos(i / 36.0 * math.pi * 2) * 1.15, math.sin(i / 36.0 * math.pi * 2) * 0.75, math.sin(i / 36.0 * math.pi * 2) * 0.35))
            for i in range(37)
        ]
        create_curve_tube(f"{key}_GravityRing", ring_pts, 0.028, ring_mat, taper_tips=False)
    elif extra_fx == "RAIJIN":
        bolt_mat = make_anime_mat(f"{key}_Bolt", "#fde047", "#ffffff", emission_hex="#facc15", emission_strength=0.95)
        ring_pts = [Vector((math.cos(i / 36.0 * math.pi * 2) * 1.10, 0.08, math.sin(i / 36.0 * math.pi * 2) * 1.10)) for i in range(37)]
        create_curve_tube(f"{key}_RaijinHalo", ring_pts, 0.026, bolt_mat, taper_tips=False)
        for idx, ang in enumerate([1.57, 3.66, 5.76]):
            build_uv_sphere(f"{key}_Tomoe_{idx}", 0.13, 0.11, 0.13, bolt_mat, outline_mat, location=(math.cos(ang) * 1.10, 0.06, math.sin(ang) * 1.10), outline_thickness=0.015)
    elif extra_fx == "QUAKE":
        crack_mat = make_anime_mat(f"{key}_Crack", "#ffffff", "#e0f2fe", emission_hex="#ffffff", emission_strength=1.1)
        for idx, pts in enumerate([
            [Vector((-0.55, -0.58, 0.38)), Vector((-0.14, -0.80, 0.08)), Vector((0.28, -0.76, -0.24))],
            [Vector((0.46, -0.62, 0.32)), Vector((0.02, -0.82, 0.02)), Vector((-0.34, -0.68, -0.40))],
        ]):
            create_curve_tube(f"{key}_Crack_{idx}", pts, 0.028, crack_mat, taper_tips=True)
    elif extra_fx == "STRINGS":
        str_mat = make_anime_mat(f"{key}_Str", "#ffffff", "#f43f5e", emission_hex="#fb7185", emission_strength=0.5)
        for idx, tilt in enumerate([-0.35, 0.25, -0.85]):
            pts = [
                Vector((math.cos(i / 28.0 * math.pi * 2) * 0.82, math.sin(i / 28.0 * math.pi * 2) * 0.82, math.sin(i / 28.0 * math.pi * 2 + tilt) * 0.36))
                for i in range(29)
            ]
            create_curve_tube(f"{key}_String_{idx}", pts, 0.018, str_mat, taper_tips=False)
    elif extra_fx == "PHOTON":
        ray_mat = make_anime_mat(f"{key}_Ray", "#fef08a", "#ffffff", emission_hex="#fde047", emission_strength=1.15)
        for i in range(8):
            ang = (i / 8.0) * math.pi * 2.0
            create_curve_tube(
                f"{key}_Ray_{i}",
                [Vector((math.cos(ang) * 0.82, 0.0, math.sin(ang) * 0.82)), Vector((math.cos(ang) * 1.18, 0.0, math.sin(ang) * 1.18))],
                0.022,
                ray_mat,
                taper_tips=True,
            )
    elif extra_fx == "MAGMA":
        lava_mat = make_anime_mat(f"{key}_Lava", "#ef4444", "#fde047", emission_hex="#f97316", emission_strength=1.0)
        for i in range(4):
            ang = -1.9 + i * 0.45
            pts = [
                Vector((math.cos(ang) * 0.72, math.sin(ang) * 0.72, 0.32)),
                Vector((math.cos(ang + 0.12) * 0.81, math.sin(ang + 0.12) * 0.81, -0.05)),
                Vector((math.cos(ang - 0.08) * 0.76, math.sin(ang - 0.08) * 0.76, -0.48)),
            ]
            create_curve_tube(f"{key}_LavaVein_{i}", pts, 0.044, lava_mat, taper_tips=True)
    elif extra_fx == "CLOUD":
        c_mat = make_anime_mat(f"{key}_Smoke", "#f8fafc", "#cbd5e1", emission_hex="#e2e8f0", emission_strength=0.25)
        add_hagoromo_cloud_ring(f"{key}_Smoke", c_mat, outline_mat, radius=0.95, puffs=12, puff_scale=0.17)
    elif extra_fx == "SOUL":
        prom = make_anime_mat(f"{key}_Prom", "#f97316", "#fde047", emission_hex="#fb923c", emission_strength=0.95)
        zeus = make_anime_mat(f"{key}_Zeus", "#e0f2fe", "#38bdf8", emission_hex="#7dd3fc", emission_strength=0.5)
        build_uv_sphere(f"{key}_PromOrb", 0.22, 0.22, 0.22, prom, outline_mat, location=(0.95, -0.25, 0.42), outline_thickness=0.015)
        build_uv_sphere(f"{key}_ZeusOrb", 0.24, 0.20, 0.18, zeus, outline_mat, location=(-0.92, -0.22, 0.35), outline_thickness=0.015)
    elif extra_fx == "DRAGON":
        bolt = make_anime_mat(f"{key}_Bolt", "#c084fc", "#38bdf8", emission_hex="#a855f7", emission_strength=0.9)
        add_hagoromo_cloud_ring(f"{key}_Aura", bolt, outline_mat, radius=1.05, puffs=10, puff_scale=0.14)


def prepare_and_export_glb(glb_path: Path) -> None:
    """Strips Cycles-only outlines/lights, unlinks LayerWeight for crisp PBR BaseColor, converts curves to meshes, and exports GLB."""
    # Remove Cycles-only outline hulls, cameras & lights before GLB export
    for obj in list(bpy.data.objects):
        if obj.name.endswith("_Outline") or obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)

    # Unlink procedural LayerWeight nodes from Base Color so glTF reads rich blended BaseColorFactor
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        base_in = bsdf.inputs.get("Base Color")
        if base_in and base_in.is_linked:
            for link in list(base_in.links):
                mat.node_tree.links.remove(link)

    # Convert all 3D NURBS/Bezier Karakusa swirl & coiled stem curves into polygonal meshes
    curves = [o for o in bpy.data.objects if o.type == "CURVE"]
    if curves:
        bpy.ops.object.select_all(action="DESELECT")
        for c_obj in curves:
            c_obj.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target="MESH")
        for obj in curves:
            if obj.type == "MESH" and obj.data:
                for poly in obj.data.polygons:
                    poly.use_smooth = True

    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )


def build_all_devil_fruits() -> None:
    args = set(sys.argv[sys.argv.index("--") + 1 :]) if "--" in sys.argv else set(sys.argv[1:])
    glb_only = "--glb-only" in args
    png_only = "--png-only" in args
    do_png = not glb_only
    do_glb = not png_only

    if do_png:
        os.makedirs(OUT_DIR, exist_ok=True)
    if do_glb:
        os.makedirs(GLB_DIR, exist_ok=True)

    specs: list[tuple[str, Callable[[bpy.types.Material], None]]] = [
        ("luffy", lambda om: sculpt_luffy(False, om)),
        ("luffy_post_ts", lambda om: sculpt_luffy(True, om)),
        ("ace_flame", sculpt_ace_flame),
        ("law_surgeon", sculpt_law_ope),
        ("kaido", sculpt_kaido_dragon),
        ("lucci_cp0", sculpt_lucci_leopard),
        ("chopper_pre_ts", lambda om: sculpt_chopper_mushroom(False, om)),
        ("chopper_monster", lambda om: sculpt_chopper_mushroom(True, om)),
        ("robin_pre_ts", sculpt_robin_flower),
        ("robin_bloom", sculpt_robin_flower),
        ("loki_elbaf", lambda om: sculpt_generic_canon_fruit("loki", "#3b0764", "#c084fc", "#38bdf8", "#a855f7", om, "DRAGON", 0.45, "DRAGON")),
        ("whitebeard_quake", lambda om: sculpt_generic_canon_fruit("gura", "#0284c7", "#e0f2fe", "#ffffff", "#bae6fd", om, "SPHERE", 0.35, "QUAKE")),
        ("blackbeard_dark", lambda om: sculpt_generic_canon_fruit("yami", "#1e1b4b", "#6b21a8", "#c084fc", "#a855f7", om, "PINEAPPLE", 0.38, "QUAKE")),
        ("bigmom_soul", lambda om: sculpt_generic_canon_fruit("soru", "#db2777", "#fda4af", "#fde047", "#f472b6", om, "SPHERE", 0.3, "SOUL")),
        ("sengoku_buddha", lambda om: sculpt_generic_canon_fruit("daibutsu", "#d97706", "#fef08a", "#ffffff", "#fbbf24", om, "PEAR", 0.45, "PHOTON")),
        ("katakuri_mochi", lambda om: sculpt_generic_canon_fruit("mochi", "#f472b6", "#fce7f3", "#ffffff", "#db2777", om, "SPHERE", 0.22, None)),
        ("fujitora_gravity", lambda om: sculpt_generic_canon_fruit("zushi", "#4c1d95", "#a78bfa", "#e9d5ff", "#7c3aed", om, "SPHERE", 0.3, "GRAVITY")),
        ("enel_god", lambda om: sculpt_generic_canon_fruit("goro", "#0284c7", "#38bdf8", "#fde047", "#facc15", om, "SPHERE", 0.38, "RAIJIN")),
        ("magellan_venom", lambda om: sculpt_generic_canon_fruit("doku", "#581c87", "#d946ef", "#f0abfc", "#c026d3", om, "PEAR", 0.34, None)),
        ("smoker_white", lambda om: sculpt_generic_canon_fruit("moku", "#64748b", "#f8fafc", "#ffffff", "#94a3b8", om, "SPHERE", 0.2, "CLOUD")),
        ("marco_phoenix", lambda om: sculpt_generic_canon_fruit("tori", "#0284c7", "#2dd4bf", "#fde047", "#38bdf8", om, "PINEAPPLE", 0.42, "CLOUD")),
        ("doflamingo_string", lambda om: sculpt_generic_canon_fruit("ito", "#fbcfe8", "#ffffff", "#f43f5e", "#ec4899", om, "PEAR", 0.24, "STRINGS")),
        ("kizaru_light", lambda om: sculpt_generic_canon_fruit("pika", "#eab308", "#fef9c3", "#ffffff", "#fde047", om, "CRYSTAL", 0.52, "PHOTON")),
        ("akainu_magma", lambda om: sculpt_generic_canon_fruit("magu", "#1c0a09", "#dc2626", "#fb923c", "#ef4444", om, "SPHERE", 0.3, "MAGMA")),
        ("aokiji_frost", lambda om: sculpt_generic_canon_fruit("hie", "#06b6d4", "#e0f2fe", "#ffffff", "#67e8f9", om, "CRYSTAL", 0.34, None)),
        ("boa_empress", lambda om: sculpt_generic_canon_fruit("mero", "#be185d", "#fbcfe8", "#ffffff", "#fb7185", om, "PEAR", 0.28, None)),
        ("brook_pre_ts", lambda om: sculpt_generic_canon_fruit("yomi", "#65a30d", "#ecfccb", "#67e8f9", "#4ade80", om, "SPHERE", 0.24, "CLOUD")),
        ("brook_soul", lambda om: sculpt_generic_canon_fruit("yomi_soul", "#06b6d4", "#d9f99d", "#ffffff", "#22d3ee", om, "SPHERE", 0.35, "CLOUD")),
    ]

    shared_alias = {"robin_bloom": "robin_pre_ts"}
    rendered_pngs: dict[str, Path] = {}
    exported_glbs: dict[str, Path] = {}

    for fid, builder in specs:
        png_path = OUT_DIR / f"{fid}.png"
        glb_path = GLB_DIR / f"{fid}.glb"

        if fid in shared_alias:
            alias = shared_alias[fid]
            if do_png and alias in rendered_pngs:
                png_path.write_bytes(rendered_pngs[alias].read_bytes())
                print(f"[blender-df] Aliased {png_path.name}")
            if do_glb and alias in exported_glbs:
                glb_path.write_bytes(exported_glbs[alias].read_bytes())
                print(f"[blender-df] Aliased {glb_path.name}")
            continue

        clear_scene()
        if do_png:
            setup_render_studio()
        om = make_outline_mat()
        builder(om)

        if do_png:
            sc = bpy.context.scene
            sc.render.filepath = str(png_path)
            bpy.ops.render.render(write_still=True)
            rendered_pngs[fid] = png_path
            print(f"[blender-df] Rendered {png_path.name} ({png_path.stat().st_size} bytes)")

        if do_glb:
            prepare_and_export_glb(glb_path)
            exported_glbs[fid] = glb_path
            print(f"[blender-df] Exported {glb_path.name} ({glb_path.stat().st_size} bytes)")


if __name__ == "__main__":
    build_all_devil_fruits()
    print("[blender-df] ALL 28 CANON DEVIL FRUITS COMPLETE!")
