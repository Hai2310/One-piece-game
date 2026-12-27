#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — River Boss 1: Ma Nhan Khong Lo Oars (Special Zombie #900, Thriller Bark Arc)
====================================================================================================
Sculpts, rigs, and animates an anime-faithful 3D One Piece Oars Boss `.glb` in Blender 4.2+:
  Output GLB : /home/mhai/One piece game/public/models/bosses/oars_thriller_bark.glb
  Preview PNG: /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/oars_boss_preview.png

Coordinate Convention (matches all GRAND BATTLE GROUNDS GLBs with `export_yup=True`):
  - Forward    : -Y in Blender  (+Z in glTF / Three.js)
  - Left/Right : +X / -X
  - Up         : +Z in Blender  (+Y in glTF / Three.js)
  - Grounded   : min Z = 0.0, total height ~4.40m

Armature (`OarsArmature`, 20 bones):
  Hips, Spine, Chest, Neck, Head, Jaw,
  Shoulder_L/R, UpperArm_L/R, LowerArm_L/R, Hand_L/R,
  UpperLeg_L/R, LowerLeg_L/R, Foot_L/R

Animations (4 NLA clips):
  idle (48f), attack (28f), roar (34f), walk (28f)
"""

from __future__ import annotations

import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
OUTPUT_GLB = PROJECT_ROOT / "public/models/bosses/oars_thriller_bark.glb"
PREVIEW_PNG = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/oars_boss_preview.png"
)


# ---------------------------------------------------------------------------
# Color & Texture Helpers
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


def generate_oars_textures() -> dict[str, bpy.types.Image]:
    """Generate compact 256x256 procedural anime textures (crimson giant skin & dark kilt cloth)."""
    size = 256
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)

    # 1. Crimson Giant Skin with subtle organic sine-mottle & Oda anime shading variation
    wave1 = np.sin(xx * math.tau * 3.0 + np.cos(yy * math.tau * 2.0) * 0.9)
    wave2 = np.cos(yy * math.tau * 5.0 - np.sin(xx * math.tau * 4.0) * 0.7)
    mottle = 0.5 + 0.25 * wave1 + 0.25 * wave2
    base_hi = np.array(hex_srgb("#dc2626"), dtype=np.float32)
    base_lo = np.array(hex_srgb("#991b1b"), dtype=np.float32)
    skin_rgb = base_lo[None, None, :] * (1.0 - mottle[..., None]) + base_hi[None, None, :] * mottle[..., None]
    # Vertical muscle-warmth highlight near top of UV
    skin_rgb = np.clip(skin_rgb * (0.90 + 0.18 * yy[..., None]), 0.0, 1.0)
    skin_rgba = np.concatenate([skin_rgb, np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_skin = make_packed_image("OarsSkinTex", skin_rgba, "sRGB")

    # 2. Tattered Dark-Indigo / Charcoal Kilt Weave Texture
    weave = 0.5 + 0.35 * np.sin(xx * math.tau * 28.0) * np.sin(yy * math.tau * 28.0)
    fray = 0.5 + 0.5 * np.sin(xx * math.tau * 6.0 + yy * math.tau * 3.0)
    c_dark = np.array(hex_srgb("#171530"), dtype=np.float32)
    c_mid = np.array(hex_srgb("#2b2654"), dtype=np.float32)
    cloth_rgb = c_dark[None, None, :] * (1.0 - (0.35 * weave + 0.35 * fray)[..., None]) + c_mid[None, None, :] * (
        0.35 * weave + 0.35 * fray
    )[..., None]
    # Subtle worn crimson lower border band near v < 0.16
    band = np.clip((0.18 - yy) / 0.06, 0.0, 1.0) * (1.0 - np.clip((0.06 - yy) / 0.04, 0.0, 1.0))
    trim_col = np.array(hex_srgb("#7f1d1d"), dtype=np.float32)
    cloth_rgb = cloth_rgb * (1.0 - band[..., None] * 0.65) + trim_col[None, None, :] * (band[..., None] * 0.65)
    cloth_rgba = np.concatenate([np.clip(cloth_rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_cloth = make_packed_image("OarsClothTex", cloth_rgba, "sRGB")

    # 3. Ivory Horn Ribbed Gradient Texture (creamy ivory base -> weathered slate-ivory tip)
    rib = 0.5 + 0.5 * np.sin(yy * math.tau * 16.0)
    c_base = np.array(hex_srgb("#e7dfd1"), dtype=np.float32)
    c_mid_h = np.array(hex_srgb("#f8fafc"), dtype=np.float32)
    c_tip = np.array(hex_srgb("#cbd5e1"), dtype=np.float32)
    t_tip = np.clip((yy - 0.55) / 0.45, 0.0, 1.0)[..., None]
    t_base = np.clip(yy / 0.25, 0.0, 1.0)[..., None]
    horn_rgb = c_base[None, None, :] * (1.0 - t_base) + c_mid_h[None, None, :] * t_base
    horn_rgb = horn_rgb * (1.0 - t_tip) + c_tip[None, None, :] * t_tip
    # Dark bone striations near base
    rib_strength = (1.0 - np.clip(yy / 0.65, 0.0, 1.0)) * 0.16
    horn_rgb = np.clip(horn_rgb * (1.0 - rib_strength[..., None] * rib[..., None]), 0.0, 1.0)
    horn_rgba = np.concatenate([horn_rgb, np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_horn = make_packed_image("OarsHornTex", horn_rgba, "sRGB")

    return {"skin": img_skin, "cloth": img_cloth, "horn": img_horn}


def make_pbr_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.62,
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
        bsdf.inputs["Specular IOR Level"].default_value = 0.35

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
        "skin": make_pbr_mat("Oars_CrimsonSkin", "#c81e1e", roughness=0.62, image=tex["skin"]),
        "skin_dark": make_pbr_mat("Oars_DarkCrimson", "#7f1d1d", roughness=0.68),
        "feet_obsidian": make_pbr_mat("Oars_ObsidianFeet", "#450a0a", roughness=0.70),
        "hair_gold": make_pbr_mat("Oars_GoldenMane", "#eab308", roughness=0.58),
        "hair_shade": make_pbr_mat("Oars_GoldenManeDeep", "#ca8a04", roughness=0.62),
        "horn": make_pbr_mat("Oars_IvoryHorn", "#f8fafc", roughness=0.44, image=tex["horn"]),
        "tusk": make_pbr_mat("Oars_IvoryTusk", "#fefce8", roughness=0.35),
        "eye_glow": make_pbr_mat(
            "Oars_AmberEyeGlow", "#facc15", roughness=0.22, emission_hex="#facc15", emission_strength=3.6
        ),
        "pupil": make_pbr_mat("Oars_InkBlack", "#0f070a", roughness=0.35),
        "mouth": make_pbr_mat("Oars_MouthCavern", "#2b0509", roughness=0.78),
        "tongue": make_pbr_mat("Oars_Tongue", "#9f1239", roughness=0.45),
        "stitch": make_pbr_mat("Oars_SurgicalStitch", "#18181b", roughness=0.65),
        "scar_seam": make_pbr_mat("Oars_ScarSeam", "#4c0519", roughness=0.70),
        "kilt": make_pbr_mat("Oars_TatteredKilt", "#1e1b4b", roughness=0.74, image=tex["cloth"]),
        "belt_leather": make_pbr_mat("Oars_BeltLeather", "#1f2937", roughness=0.68),
        "gold_skull": make_pbr_mat(
            "Oars_GoldSkull", "#f59e0b", roughness=0.32, metallic=0.82, emission_hex="#b45309", emission_strength=0.18
        ),
        "iron": make_pbr_mat("Oars_IronShackle", "#334155", roughness=0.36, metallic=0.86),
        "claw": make_pbr_mat("Oars_ClawIvory", "#1e1b18", roughness=0.42),
        "shadow_wisp": make_pbr_mat(
            "Oars_MoriaShadow", "#581c87", roughness=0.35, emission_hex="#9333ea", emission_strength=1.55
        ),
    }


# ---------------------------------------------------------------------------
# Smooth Organic BMesh Sculpting Primitives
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


def add_loft_tube(
    bm: bmesh.types.BMesh,
    rings_spec: list[tuple[Vector, float, float, Vector | None]],
    n_seg: int = 16,
    cap_start: bool = True,
    cap_end: bool = True,
    profile_fn=None,
) -> list[list[bmesh.types.BMVert]]:
    """
    Sweeps a smooth organic elliptical/custom-profile tube along a 3D spine.
    rings_spec: list of (center: Vector, rx: float, ry: float, up_hint: Vector|None)
    profile_fn(angle_rad, ring_idx) -> (scale_x, scale_y) optional anatomical sculpting modulator.
    """
    uv_layer = bm.loops.layers.uv.verify()
    n_rings = len(rings_spec)
    rings: list[list[bmesh.types.BMVert]] = []

    prev_nrm = None
    for i, (center, rx, ry, up_hint) in enumerate(rings_spec):
        if i == 0:
            tang = (rings_spec[1][0] - center).normalized()
        elif i == n_rings - 1:
            tang = (center - rings_spec[i - 1][0]).normalized()
        else:
            tang = (rings_spec[i + 1][0] - rings_spec[i - 1][0]).normalized()
        if tang.length < 1e-6:
            tang = Vector((0.0, 0.0, 1.0))

        if up_hint is not None:
            ref = up_hint
        else:
            ref = Vector((0.0, -1.0, 0.0)) if abs(tang.dot(Vector((0.0, -1.0, 0.0)))) < 0.92 else Vector((1.0, 0.0, 0.0))

        # Build clean orthonormal frame (side_x, fwd_y) perpendicular to tang
        side_x = tang.cross(ref)
        if side_x.length < 1e-5:
            side_x = tang.cross(Vector((1.0, 0.0, 0.0)))
        side_x.normalize()
        if prev_nrm is not None and side_x.dot(prev_nrm) < 0.0:
            side_x = -side_x
        prev_nrm = side_x
        fwd_y = side_x.cross(tang).normalized()

        ring_verts = []
        for s in range(n_seg):
            ang = (s / float(n_seg)) * math.tau
            ca = math.cos(ang)
            sa = math.sin(ang)
            sx, sy = (1.0, 1.0)
            if profile_fn is not None:
                sx, sy = profile_fn(ang, i)
            pt = center + side_x * (rx * sx * ca) + fwd_y * (ry * sy * sa)
            ring_verts.append(bm.verts.new(pt))
        rings.append(ring_verts)

    for i in range(n_rings - 1):
        v0 = i / max(1.0, float(n_rings - 1))
        v1 = (i + 1) / max(1.0, float(n_rings - 1))
        r0 = rings[i]
        r1 = rings[i + 1]
        for s in range(n_seg):
            s_next = (s + 1) % n_seg
            u0 = s / float(n_seg)
            u1 = (s + 1) / float(n_seg)
            try:
                f = bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))
                for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    loop[uv_layer].uv = uv
            except ValueError:
                pass

    if cap_start and len(rings[0]) >= 3:
        c_v = bm.verts.new(rings_spec[0][0])
        for s in range(n_seg):
            s_next = (s + 1) % n_seg
            try:
                f = bm.faces.new((c_v, rings[0][s_next], rings[0][s]))
                for loop in f.loops:
                    loop[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass

    if cap_end and len(rings[-1]) >= 3:
        c_v = bm.verts.new(rings_spec[-1][0])
        for s in range(n_seg):
            s_next = (s + 1) % n_seg
            try:
                f = bm.faces.new((c_v, rings[-1][s], rings[-1][s_next]))
                for loop in f.loops:
                    loop[uv_layer].uv = (0.5, 1.0)
            except ValueError:
                pass

    return rings


def add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: tuple[float, float, float],
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    u_seg: int = 16,
    v_seg: int = 10,
) -> list[bmesh.types.BMVert]:
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    verts = ret["verts"]
    mat = Matrix.Translation(center) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((*radii, 1.0))
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    uv_layer = bm.loops.layers.uv.verify()
    for v in verts:
        for loop in v.link_loops:
            p = (v.co - center)
            u = 0.5 + math.atan2(p.y, p.x) / math.tau
            vv = 0.5 + p.z / max(0.01, 2.0 * radii[2])
            loop[uv_layer].uv = (u, max(0.0, min(1.0, vv)))
    return verts


def add_curved_spike(
    bm: bmesh.types.BMesh,
    pts: list[Vector],
    radii: list[tuple[float, float]],
    n_seg: int = 8,
) -> None:
    """Create a tapered curved spike/hair lock/tusk/horn/wisp ending in a crisp tip."""
    spec = [(p, rx, ry, None) for p, (rx, ry) in zip(pts, radii)]
    add_loft_tube(bm, spec, n_seg=n_seg, cap_start=True, cap_end=True)


def add_box_bar(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    thickness: float,
    depth: float | None = None,
) -> None:
    """Create a crisp oriented rectangular bar between p0 and p1 (great for X-stitches and bars)."""
    if depth is None:
        depth = thickness
    vec = p1 - p0
    length = vec.length
    if length < 1e-5:
        return
    mid = (p0 + p1) * 0.5
    z_axis = vec.normalized()
    ref = Vector((0.0, -1.0, 0.0)) if abs(z_axis.dot(Vector((0.0, -1.0, 0.0)))) < 0.9 else Vector((1.0, 0.0, 0.0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()
    rot = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
    mat = Matrix.Translation(mid) @ rot @ Matrix.Diagonal((thickness, depth, length, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=mat, verts=ret["verts"])


def add_torus_ring(
    bm: bmesh.types.BMesh,
    center: Vector,
    axis: Vector,
    major_r: float,
    minor_r: float,
    major_seg: int = 18,
    minor_seg: int = 8,
) -> None:
    """Build a solid 3D torus ring (iron shackle cuff or chain link) oriented around `axis`."""
    z_ax = axis.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(z_ax.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    x_ax = ref.cross(z_ax).normalized()
    y_ax = z_ax.cross(x_ax).normalized()

    rings = []
    for i in range(major_seg):
        theta = (i / float(major_seg)) * math.tau
        radial = x_ax * math.cos(theta) + y_ax * math.sin(theta)
        ring_c = center + radial * major_r
        rv = []
        for j in range(minor_seg):
            phi = (j / float(minor_seg)) * math.tau
            pt = ring_c + radial * (minor_r * math.cos(phi)) + z_ax * (minor_r * math.sin(phi))
            rv.append(bm.verts.new(pt))
        rings.append(rv)

    for i in range(major_seg):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_seg]
        for j in range(minor_seg):
            jn = (j + 1) % minor_seg
            try:
                bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            except ValueError:
                pass


# ---------------------------------------------------------------------------
# 1. Sculpt Oars Massive Hunched Ancient Giant Torso, Arms, Legs & Feet
# ---------------------------------------------------------------------------
def build_oars_body(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    # --- A. Massive Hunched Barrel Torso + Pecs + Belly + Trapezius Hump ---
    bm_torso = bmesh.new()

    def torso_profile(ang: float, idx: int) -> tuple[float, float]:
        # ang=0 is +X (left), ang=pi/2 is -Y (front), ang=pi is -X (right), ang=3pi/2 is +Y (back)
        front = max(0.0, math.sin(ang))
        back = max(0.0, -math.sin(ang))
        sx, sy = 1.0, 1.0
        # Sculpted pectoral cleft & chest bulge on rings 5..7
        if idx in (5, 6, 7):
            pec_lobes = math.sin(2.0 * ang) ** 2 * front
            sy += 0.14 * pec_lobes
            sx += 0.06 * abs(math.cos(ang))
        # Scarred protruding giant belly on rings 2..4
        if idx in (2, 3, 4):
            sy += 0.16 * (front ** 1.4)
        # Hunched muscular upper back / trapezius ridge on rings 6..9
        if idx in (6, 7, 8, 9):
            sy += 0.14 * (back ** 1.3)
        return (sx, sy)

    torso_rings = [
        # (center, width_rx, depth_ry, up_hint)
        (Vector((0.0, 0.08, 1.28)), 0.56, 0.44, Vector((0.0, -1.0, 0.0))),  # Pelvis base
        (Vector((0.0, 0.06, 1.54)), 0.68, 0.54, Vector((0.0, -1.0, 0.0))),  # Hips / belt line
        (Vector((0.0, 0.01, 1.82)), 0.74, 0.60, Vector((0.0, -1.0, 0.0))),  # Lower belly
        (Vector((0.0, -0.04, 2.12)), 0.78, 0.64, Vector((0.0, -1.0, 0.0))),  # Mid belly
        (Vector((0.0, -0.06, 2.42)), 0.84, 0.62, Vector((0.0, -1.0, 0.0))),  # Ribcage
        (Vector((0.0, -0.08, 2.72)), 0.94, 0.65, Vector((0.0, -1.0, 0.0))),  # Lower chest
        (Vector((0.0, -0.10, 3.00)), 0.98, 0.66, Vector((0.0, -1.0, 0.0))),  # Massive barrel pecs
        (Vector((0.0, -0.11, 3.24)), 0.86, 0.58, Vector((0.0, -1.0, 0.0))),  # Upper shoulders
        (Vector((0.0, -0.14, 3.44)), 0.54, 0.44, Vector((0.0, -1.0, 0.0))),  # Thick bull trap neck
        (Vector((0.0, -0.24, 3.56)), 0.36, 0.34, Vector((0.0, -1.0, 0.0))),  # Neck into skull
    ]
    add_loft_tube(bm_torso, torso_rings, n_seg=22, cap_start=True, cap_end=True, profile_fn=torso_profile)

    # Sculpted muscular pectoral slabs, trapezius ridge, and broad deltoid caps
    for side in (-1.0, 1.0):
        # Bulging pectoral plate
        add_ellipsoid(
            bm_torso,
            Vector((side * 0.42, -0.58, 2.84)),
            (0.42, 0.24, 0.30),
            rot_euler=(0.12, side * -0.15, side * 0.24),
            u_seg=14,
            v_seg=10,
        )
        # Huge hunched trapezius shoulder mound
        add_ellipsoid(
            bm_torso,
            Vector((side * 0.48, 0.08, 3.30)),
            (0.46, 0.42, 0.32),
            rot_euler=(0.25, side * -0.35, 0.0),
            u_seg=14,
            v_seg=9,
        )
        # Rib/latissimus flank bulge
        add_ellipsoid(
            bm_torso,
            Vector((side * 0.72, 0.05, 2.55)),
            (0.28, 0.36, 0.42),
            rot_euler=(0.0, side * 0.14, 0.0),
            u_seg=12,
            v_seg=8,
        )
    # Sculpted protruding belly dome & abs bands
    add_ellipsoid(bm_torso, Vector((0.0, -0.54, 2.02)), (0.56, 0.30, 0.42), u_seg=16, v_seg=10)
    for row_z, row_y, row_rx in ((2.38, -0.65, 0.22), (2.15, -0.71, 0.24)):
        for side in (-1.0, 1.0):
            add_ellipsoid(bm_torso, Vector((side * 0.21, row_y, row_z)), (row_rx, 0.12, 0.13), u_seg=10, v_seg=8)

    torso_obj = build_mesh_obj("Oars_Torso", bm_torso, mats["skin"])

    # --- B. Massive Gorilla-Like Arms & Clawed Giant Fists ---
    bm_arms = bmesh.new()
    bm_claws = bmesh.new()

    for side in (-1.0, 1.0):
        # Giant deltoid cap
        add_ellipsoid(
            bm_arms,
            Vector((side * 1.08, -0.08, 3.04)),
            (0.38, 0.38, 0.36),
            rot_euler=(0.0, side * 0.20, 0.0),
            u_seg=14,
            v_seg=10,
        )
        # Thick muscular arm loft: shoulder -> bicep -> elbow -> huge gorilla forearm -> wrist
        arm_rings = [
            (Vector((side * 1.04, -0.08, 2.98)), 0.32, 0.32, Vector((0.0, -1.0, 0.0))),
            (Vector((side * 1.24, -0.10, 2.66)), 0.31, 0.33, Vector((0.0, -1.0, 0.0))),  # Bicep peak
            (Vector((side * 1.34, -0.12, 2.32)), 0.28, 0.29, Vector((0.0, -1.0, 0.0))),  # Elbow
            (Vector((side * 1.44, -0.26, 1.98)), 0.34, 0.36, Vector((0.0, -1.0, 0.0))),  # Huge Popeye/Oars forearm!
            (Vector((side * 1.46, -0.40, 1.62)), 0.31, 0.33, Vector((0.0, -1.0, 0.0))),  # Lower forearm
            (Vector((side * 1.42, -0.50, 1.36)), 0.24, 0.25, Vector((0.0, -1.0, 0.0))),  # Wrist
        ]
        add_loft_tube(bm_arms, arm_rings, n_seg=16, cap_start=True, cap_end=True)

        # Massive Giant Palm / Fist
        palm_c = Vector((side * 1.38, -0.56, 1.14))
        add_ellipsoid(
            bm_arms,
            palm_c,
            (0.24, 0.25, 0.24),
            rot_euler=(0.22, side * -0.12, side * 0.15),
            u_seg=12,
            v_seg=10,
        )
        # 4 curled muscular fingers + opposing thumb with fierce dark claws
        for f_idx, (fy_off, fz_off, fx_off) in enumerate(
            [(-0.14, -0.12, 0.08), (-0.05, -0.16, 0.05), (0.04, -0.15, 0.02), (0.12, -0.11, -0.02)]
        ):
            p0 = palm_c + Vector((side * fx_off, fy_off - 0.05, fz_off))
            p1 = p0 + Vector((side * -0.05, -0.08, -0.15))
            p2 = p1 + Vector((side * -0.13, -0.02, -0.06))
            add_curved_spike(bm_arms, [p0, p1, p2], [(0.068, 0.068), (0.058, 0.058), (0.042, 0.042)], n_seg=8)
            # Claw tip
            c_tip = p2 + Vector((side * -0.10, 0.02, 0.03))
            add_curved_spike(bm_claws, [p2, (p2 + c_tip) * 0.5, c_tip], [(0.038, 0.034), (0.024, 0.020), (0.005, 0.005)], n_seg=6)

        # Opposing thick giant thumb
        t0 = palm_c + Vector((side * -0.16, -0.14, 0.02))
        t1 = t0 + Vector((side * -0.10, -0.14, -0.10))
        t2 = t1 + Vector((side * -0.02, -0.06, -0.09))
        add_curved_spike(bm_arms, [t0, t1, t2], [(0.075, 0.072), (0.062, 0.058), (0.046, 0.044)], n_seg=8)
        t_tip = t2 + Vector((side * 0.04, -0.02, -0.07))
        add_curved_spike(bm_claws, [t2, (t2 + t_tip) * 0.5, t_tip], [(0.040, 0.036), (0.024, 0.022), (0.005, 0.005)], n_seg=6)

    arms_obj = build_mesh_obj("Oars_Arms", bm_arms, mats["skin"])
    claws_obj = build_mesh_obj("Oars_Claws", bm_claws, mats["claw"])

    # --- C. Heavy Planted Giant Legs & Obsidian-Soled Feet (Grounded at Z = 0.0) ---
    bm_legs = bmesh.new()
    bm_feet = bmesh.new()

    for side in (-1.0, 1.0):
        leg_rings = [
            (Vector((side * 0.42, 0.04, 1.48)), 0.36, 0.36, Vector((0.0, -1.0, 0.0))),  # Hip socket
            (Vector((side * 0.50, -0.02, 1.14)), 0.34, 0.36, Vector((0.0, -1.0, 0.0))),  # Thick quad
            (Vector((side * 0.56, -0.08, 0.80)), 0.28, 0.30, Vector((0.0, -1.0, 0.0))),  # Knee
            (Vector((side * 0.58, 0.02, 0.50)), 0.30, 0.33, Vector((0.0, -1.0, 0.0))),  # Massive calf
            (Vector((side * 0.58, 0.00, 0.22)), 0.23, 0.25, Vector((0.0, -1.0, 0.0))),  # Ankle
        ]
        add_loft_tube(bm_legs, leg_rings, n_seg=16, cap_start=True, cap_end=True)

        # Broad stomping giant foot (flat sole at Z = 0.0)
        foot_rings = [
            (Vector((side * 0.58, 0.20, 0.14)), 0.24, 0.14, Vector((0.0, 0.0, 1.0))),   # Heel
            (Vector((side * 0.59, -0.04, 0.16)), 0.26, 0.16, Vector((0.0, 0.0, 1.0))),  # Arch
            (Vector((side * 0.60, -0.34, 0.12)), 0.29, 0.12, Vector((0.0, 0.0, 1.0))),  # Forefoot
            (Vector((side * 0.61, -0.50, 0.08)), 0.24, 0.08, Vector((0.0, 0.0, 1.0))),  # Toe pad
        ]
        add_loft_tube(bm_feet, foot_rings, n_seg=14, cap_start=True, cap_end=True)
        # 4 sculpted giant toes per foot
        for ti, tx_off in enumerate((-0.16, -0.05, 0.06, 0.16)):
            toe_c = Vector((side * 0.61 + side * tx_off, -0.54 + abs(tx_off) * 0.18, 0.08))
            add_ellipsoid(bm_feet, toe_c, (0.062, 0.10, 0.072), u_seg=8, v_seg=6)
        # Flatten any bottom vertex below Z=0.0 cleanly onto Z=0.0
        for v in bm_feet.verts:
            if v.co.z < 0.0:
                v.co.z = 0.0

    legs_obj = build_mesh_obj("Oars_Legs", bm_legs, mats["skin"])
    feet_obj = build_mesh_obj("Oars_Feet", bm_feet, mats["feet_obsidian"])

    return {
        "torso": torso_obj,
        "arms": arms_obj,
        "claws": claws_obj,
        "legs": legs_obj,
        "feet": feet_obj,
    }


# ---------------------------------------------------------------------------
# 2. Sculpt Oars Iconic Head, Articulated Jaw, Tusks, Glowing Eyes, Golden Mane & Giant Bull Horns
# ---------------------------------------------------------------------------
def build_oars_head_and_horns(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    # Head sits forward on the hunched shoulders at Z ~3.55, Y ~-0.36
    head_c = Vector((0.0, -0.36, 3.56))

    # --- A. Upper Cranium, Fierce Brow Ridge, Wide Nose, Cheekbones ---
    bm_head = bmesh.new()
    # Main wide oni cranium
    add_ellipsoid(bm_head, head_c + Vector((0.0, 0.02, 0.06)), (0.44, 0.42, 0.36), u_seg=20, v_seg=14)
    # Heavy overhanging scowling brow ridge (iconic Oars fierce glare!)
    for side in (-1.0, 1.0):
        add_ellipsoid(
            bm_head,
            head_c + Vector((side * 0.19, -0.34, 0.16)),
            (0.20, 0.12, 0.085),
            rot_euler=(0.15, side * -0.28, side * 0.22),
            u_seg=12,
            v_seg=8,
        )
        # Pronounced upper cheekbones framing the wide roaring grin
        add_ellipsoid(
            bm_head,
            head_c + Vector((side * 0.30, -0.28, -0.04)),
            (0.16, 0.16, 0.13),
            rot_euler=(0.0, 0.0, side * -0.25),
            u_seg=12,
            v_seg=8,
        )
        # Pointed giant ears peeking through the golden mane
        add_ellipsoid(
            bm_head,
            head_c + Vector((side * 0.44, 0.02, 0.04)),
            (0.10, 0.08, 0.14),
            rot_euler=(0.0, side * 0.32, side * -0.2),
            u_seg=8,
            v_seg=6,
        )
    # Wide flared oni nose bridge + nostrils ridge
    add_ellipsoid(bm_head, head_c + Vector((0.0, -0.40, 0.03)), (0.14, 0.12, 0.095), u_seg=12, v_seg=8)
    for side in (-1.0, 1.0):
        add_ellipsoid(bm_head, head_c + Vector((side * 0.095, -0.43, -0.01)), (0.065, 0.065, 0.055), u_seg=8, v_seg=6)
    # Upper lip arch (curves over the upper fangs)
    lip_pts = [
        head_c + Vector((-0.34, -0.22, -0.15)),
        head_c + Vector((-0.22, -0.37, -0.10)),
        head_c + Vector((0.00, -0.43, -0.08)),
        head_c + Vector((0.22, -0.37, -0.10)),
        head_c + Vector((0.34, -0.22, -0.15)),
    ]
    add_loft_tube(bm_head, [(p, 0.065, 0.065, Vector((0.0, 0.0, 1.0))) for p in lip_pts], n_seg=10)
    head_obj = build_mesh_obj("Oars_Head", bm_head, mats["skin"])

    # --- B. Dark Mouth Cavern + Nostril Cavities + Brow Ink Lines ---
    bm_mouth = bmesh.new()
    add_ellipsoid(bm_mouth, head_c + Vector((0.0, -0.28, -0.20)), (0.31, 0.22, 0.17), u_seg=14, v_seg=10)
    for side in (-1.0, 1.0):
        add_ellipsoid(bm_mouth, head_c + Vector((side * 0.075, -0.48, -0.025)), (0.032, 0.025, 0.028), u_seg=8, v_seg=6)
    mouth_obj = build_mesh_obj("Oars_MouthCavern", bm_mouth, mats["mouth"])

    # --- C. Glowing Bright Amber-Yellow Eyes + Piercing Pupils ---
    bm_eyes = bmesh.new()
    bm_pupils = bmesh.new()
    for side in (-1.0, 1.0):
        eye_c = head_c + Vector((side * 0.17, -0.37, 0.085))
        add_ellipsoid(
            bm_eyes,
            eye_c,
            (0.082, 0.055, 0.052),
            rot_euler=(0.0, side * -0.18, side * 0.20),
            u_seg=12,
            v_seg=8,
        )
        # Pinpoint intense dark pupil + dark eye-socket rim
        pup_c = eye_c + Vector((side * 0.01, -0.048, -0.004))
        add_ellipsoid(bm_pupils, pup_c, (0.028, 0.022, 0.034), u_seg=8, v_seg=6)
        # Fierce dark anime eyeliner brow crease above eye
        add_box_bar(
            bm_pupils,
            head_c + Vector((side * 0.06, -0.425, 0.105)),
            head_c + Vector((side * 0.28, -0.36, 0.165)),
            0.024,
            0.024,
        )
    eyes_obj = build_mesh_obj("Oars_AmberEyes", bm_eyes, mats["eye_glow"])
    pupils_obj = build_mesh_obj("Oars_PupilsInk", bm_pupils, mats["pupil"])

    # --- D. Articulated Lower Jaw + Fleshy Tongue (100% weighted to Jaw bone!) ---
    bm_jaw = bmesh.new()
    jaw_pts = [
        head_c + Vector((-0.34, -0.14, -0.22)),
        head_c + Vector((-0.26, -0.34, -0.33)),
        head_c + Vector((0.00, -0.44, -0.37)),
        head_c + Vector((0.26, -0.34, -0.33)),
        head_c + Vector((0.34, -0.14, -0.22)),
    ]
    add_loft_tube(bm_jaw, [(p, 0.105, 0.115, Vector((0.0, 0.0, 1.0))) for p in jaw_pts], n_seg=12)
    # Heavy jutting chin plate
    add_ellipsoid(bm_jaw, head_c + Vector((0.0, -0.38, -0.37)), (0.28, 0.17, 0.13), u_seg=14, v_seg=8)
    # Floor of mouth
    add_ellipsoid(bm_jaw, head_c + Vector((0.0, -0.26, -0.32)), (0.26, 0.20, 0.08), u_seg=10, v_seg=6)
    jaw_obj = build_mesh_obj("Oars_LowerJaw", bm_jaw, mats["skin"])

    bm_tongue = bmesh.new()
    add_ellipsoid(
        bm_tongue,
        head_c + Vector((0.0, -0.32, -0.27)),
        (0.15, 0.18, 0.055),
        rot_euler=(0.18, 0.0, 0.0),
        u_seg=10,
        v_seg=6,
    )
    tongue_obj = build_mesh_obj("Oars_Tongue", bm_tongue, mats["tongue"])

    # --- E. Upper Sharp Teeth (Head) & HUGE Curved Ivory Lower Tusks + Lower Teeth (Jaw) ---
    bm_upper_teeth = bmesh.new()
    for tx in (-0.21, -0.13, -0.045, 0.045, 0.13, 0.21):
        ty = -0.43 + (tx * tx) * 1.4
        base = head_c + Vector((tx, ty, -0.12))
        is_fang = abs(tx) > 0.15
        tip_drop = -0.135 if is_fang else -0.095
        rad = 0.038 if is_fang else 0.034
        add_curved_spike(
            bm_upper_teeth,
            [base, base + Vector((0.0, -0.015, tip_drop * 0.55)), base + Vector((0.0, -0.005, tip_drop))],
            [(rad, rad * 0.85), (rad * 0.72, rad * 0.65), (0.006, 0.006)],
            n_seg=7,
        )
    upper_teeth_obj = build_mesh_obj("Oars_UpperTeeth", bm_upper_teeth, mats["tusk"])

    bm_lower_tusks = bmesh.new()
    # Two MASSIVE iconic Oars curved ivory lower tusks jutting up past his upper lip!
    for side in (-1.0, 1.0):
        tusk_pts = [
            head_c + Vector((side * 0.24, -0.37, -0.31)),
            head_c + Vector((side * 0.28, -0.47, -0.20)),
            head_c + Vector((side * 0.26, -0.52, -0.04)),
            head_c + Vector((side * 0.21, -0.50, 0.11)),
        ]
        tusk_rads = [(0.068, 0.065), (0.056, 0.054), (0.036, 0.034), (0.008, 0.008)]
        add_curved_spike(bm_lower_tusks, tusk_pts, tusk_rads, n_seg=10)
    # 4 sturdy lower incisors between the giant tusks
    for tx in (-0.125, -0.042, 0.042, 0.125):
        ty = -0.42 + (tx * tx) * 1.2
        base = head_c + Vector((tx, ty, -0.31))
        add_curved_spike(
            bm_lower_tusks,
            [base, base + Vector((0.0, -0.012, 0.045)), base + Vector((0.0, -0.004, 0.082))],
            [(0.032, 0.028), (0.024, 0.022), (0.008, 0.008)],
            n_seg=7,
        )
    lower_tusks_obj = build_mesh_obj("Oars_LowerTusks", bm_lower_tusks, mats["tusk"])

    # --- F. MASSIVE TWIN CURVED IVORY BULL HORNS (Sweeping Outward & High Upward!) ---
    bm_horns = bmesh.new()
    for side in (-1.0, 1.0):
        # Sweeps out from temple -> forward/outward -> curving high up to Z ~4.38m!
        horn_pts = [
            head_c + Vector((side * 0.33, -0.06, 0.18)),
            head_c + Vector((side * 0.62, -0.14, 0.20)),
            head_c + Vector((side * 0.92, -0.24, 0.30)),
            head_c + Vector((side * 1.12, -0.32, 0.50)),
            head_c + Vector((side * 1.18, -0.34, 0.72)),
            head_c + Vector((side * 1.10, -0.28, 0.86)),
        ]
        horn_rads = [
            (0.145, 0.145),
            (0.125, 0.122),
            (0.102, 0.098),
            (0.075, 0.072),
            (0.042, 0.040),
            (0.010, 0.010),
        ]
        add_curved_spike(bm_horns, horn_pts, horn_rads, n_seg=14)
    horns_obj = build_mesh_obj("Oars_GiantBullHorns", bm_horns, mats["horn"])

    # --- G. Wild Spiky Golden-Blond Mane & Flowing Back Hair (Head) + Beard Fringe (Jaw) ---
    bm_mane = bmesh.new()
    # Thick golden mane crown cap
    add_ellipsoid(bm_mane, head_c + Vector((0.0, 0.14, 0.14)), (0.48, 0.44, 0.36), u_seg=14, v_seg=10)

    # Exploding anime hair spikes around forehead, temples, crown, and cascading down back!
    mane_spikes = [
        # Crown top spikes (tall, wild golden silhouette!)
        ((0.00, -0.10, 0.36), (0.00, -0.08, 0.60), (0.00, 0.02, 0.80), 0.14),
        ((-0.18, -0.12, 0.34), (-0.28, -0.14, 0.56), (-0.38, -0.06, 0.74), 0.13),
        ((0.18, -0.12, 0.34), (0.28, -0.14, 0.56), (0.38, -0.06, 0.74), 0.13),
        ((-0.10, 0.12, 0.38), (-0.18, 0.24, 0.62), (-0.24, 0.38, 0.76), 0.14),
        ((0.10, 0.12, 0.38), (0.18, 0.24, 0.62), (0.24, 0.38, 0.76), 0.14),
        # Side lion-mane spikes flaring outward beneath the horns
        ((-0.38, -0.08, 0.06), (-0.64, -0.12, 0.04), (-0.84, -0.04, -0.06), 0.13),
        ((0.38, -0.08, 0.06), (0.64, -0.12, 0.04), (0.84, -0.04, -0.06), 0.13),
        ((-0.36, -0.12, -0.12), (-0.60, -0.18, -0.22), (-0.76, -0.14, -0.38), 0.12),
        ((0.36, -0.12, -0.12), (0.60, -0.18, -0.22), (0.76, -0.14, -0.38), 0.12),
        # Long cascading jagged golden locks flowing down upper back & shoulders
        ((0.00, 0.32, 0.26), (0.00, 0.62, 0.06), (0.00, 0.78, -0.38), 0.18),
        ((-0.24, 0.30, 0.24), (-0.42, 0.56, 0.02), (-0.54, 0.72, -0.44), 0.16),
        ((0.24, 0.30, 0.24), (0.42, 0.56, 0.02), (0.54, 0.72, -0.44), 0.16),
        ((-0.36, 0.22, 0.10), (-0.60, 0.44, -0.18), (-0.74, 0.56, -0.62), 0.15),
        ((0.36, 0.22, 0.10), (0.60, 0.44, -0.18), (0.74, 0.56, -0.62), 0.15),
        ((-0.14, 0.36, 0.02), (-0.22, 0.68, -0.32), (-0.28, 0.80, -0.82), 0.17),
        ((0.14, 0.36, 0.02), (0.22, 0.68, -0.32), (0.28, 0.80, -0.82), 0.17),
        # Wild forehead bangs framing brow
        ((-0.08, -0.32, 0.28), (-0.14, -0.44, 0.26), (-0.18, -0.48, 0.18), 0.07),
        ((0.08, -0.32, 0.28), (0.14, -0.44, 0.26), (0.18, -0.48, 0.18), 0.07),
    ]
    for p0, p1, p2, r0 in mane_spikes:
        pts = [head_c + Vector(p0), head_c + Vector(p1), head_c + Vector(p2)]
        rads = [(r0, r0 * 0.78), (r0 * 0.68, r0 * 0.52), (0.012, 0.012)]
        add_curved_spike(bm_mane, pts, rads, n_seg=7)
    mane_obj = build_mesh_obj("Oars_GoldenMane", bm_mane, mats["hair_gold"])

    # Spiky Golden Chin Beard Fringe (weighted to Jaw!)
    bm_beard = bmesh.new()
    beard_spikes = [
        ((0.00, -0.42, -0.40), (0.00, -0.48, -0.56), (0.00, -0.46, -0.72), 0.10),
        ((-0.14, -0.38, -0.38), (-0.20, -0.44, -0.54), (-0.24, -0.42, -0.68), 0.09),
        ((0.14, -0.38, -0.38), (0.20, -0.44, -0.54), (0.24, -0.42, -0.68), 0.09),
        ((-0.26, -0.30, -0.34), (-0.36, -0.34, -0.48), (-0.42, -0.30, -0.60), 0.085),
        ((0.26, -0.30, -0.34), (0.36, -0.34, -0.48), (0.42, -0.30, -0.60), 0.085),
    ]
    for p0, p1, p2, r0 in beard_spikes:
        pts = [head_c + Vector(p0), head_c + Vector(p1), head_c + Vector(p2)]
        rads = [(r0, r0 * 0.72), (r0 * 0.62, r0 * 0.48), (0.010, 0.010)]
        add_curved_spike(bm_beard, pts, rads, n_seg=6)
    beard_obj = build_mesh_obj("Oars_GoldenBeard", bm_beard, mats["hair_shade"])

    return {
        "head": head_obj,
        "mouth": mouth_obj,
        "eyes": eyes_obj,
        "pupils": pupils_obj,
        "jaw": jaw_obj,
        "tongue": tongue_obj,
        "upper_teeth": upper_teeth_obj,
        "lower_tusks": lower_tusks_obj,
        "horns": horns_obj,
        "mane": mane_obj,
        "beard": beard_obj,
    }


# ---------------------------------------------------------------------------
# 3. Thriller Bark Moria Details: Stitches, Tattered Kilt, Gold Skull Belt, Shackles & Shadow Wisps
# ---------------------------------------------------------------------------
def build_oars_thriller_bark_gear(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    # --- A. Heavy Dark Surgical Cross-Stitching (`X` Stitch Bands) across Chest, Belly & Arms ---
    bm_stitch = bmesh.new()

    def add_stitch_seam(pts: list[Vector], n_crosses: int, cross_w: float = 0.085, bar_t: float = 0.024):
        # Main dark seam line
        add_loft_tube(bm_stitch, [(p, bar_t * 0.65, bar_t * 0.65, None) for p in pts], n_seg=6)
        # X-cross surgical staple bars along seam
        for k in range(n_crosses):
            frac = (k + 0.5) / float(n_crosses)
            seg_f = frac * (len(pts) - 1)
            si = min(len(pts) - 2, int(seg_f))
            lt = seg_f - si
            c = pts[si].lerp(pts[si + 1], lt)
            tang = (pts[si + 1] - pts[si]).normalized()
            # Outward normal approximation from torso/limb axis
            out = Vector((c.x, c.y, 0.0))
            if out.length < 0.05:
                out = Vector((0.0, -1.0, 0.0))
            out.normalize()
            perp = tang.cross(out).normalized()
            c_out = c + out * 0.014
            # Draw crisp X cross
            a1 = c_out - tang * (cross_w * 0.45) - perp * (cross_w * 0.55)
            b1 = c_out + tang * (cross_w * 0.45) + perp * (cross_w * 0.55)
            a2 = c_out - tang * (cross_w * 0.45) + perp * (cross_w * 0.55)
            b2 = c_out + tang * (cross_w * 0.45) - perp * (cross_w * 0.55)
            add_box_bar(bm_stitch, a1, b1, bar_t, bar_t * 0.85)
            add_box_bar(bm_stitch, a2, b2, bar_t, bar_t * 0.85)

    # Diagonal torso/abdomen zombie surgical seam (classic Special Zombie #900!)
    add_stitch_seam(
        [
            Vector((-0.54, -0.76, 3.04)),
            Vector((-0.26, -0.84, 2.74)),
            Vector((0.06, -0.86, 2.40)),
            Vector((0.35, -0.84, 2.06)),
            Vector((0.56, -0.66, 1.78)),
        ],
        n_crosses=7,
        cross_w=0.125,
        bar_t=0.030,
    )
    # Horizontal scar stitch across right chest pec
    add_stitch_seam(
        [
            Vector((0.16, -0.84, 2.92)),
            Vector((0.46, -0.83, 2.94)),
            Vector((0.76, -0.66, 2.92)),
        ],
        n_crosses=4,
        cross_w=0.105,
        bar_t=0.026,
    )
    # Arm surgical seam wrapping front-outer bicep on both arms
    for side in (-1.0, 1.0):
        add_stitch_seam(
            [
                Vector((side * 1.12, -0.44, 2.66)),
                Vector((side * 1.44, -0.34, 2.60)),
                Vector((side * 1.56, -0.06, 2.54)),
            ],
            n_crosses=4,
            cross_w=0.095,
            bar_t=0.024,
        )
    stitches_obj = build_mesh_obj("Oars_SurgicalStitches", bm_stitch, mats["stitch"], smooth=False)

    # --- B. Tattered Dark-Indigo / Charcoal Giant Loincloth Kilt ---
    bm_kilt = bmesh.new()
    uv_layer = bm_kilt.loops.layers.uv.verify()
    n_seg = 28
    # Build flared 4-ring skirt from waist (Z=1.64) down to jagged tattered hem (Z=0.82..1.08)
    kilt_rows = []
    row_specs = [
        (1.66, 0.74, 0.60, 0.0),
        (1.42, 0.80, 0.65, 0.0),
        (1.16, 0.88, 0.70, 0.04),
        (0.92, 0.94, 0.75, 0.14),  # Jagged tattered bottom edge!
    ]
    for ri, (rz, rx, ry, jag_amp) in enumerate(row_specs):
        ring_v = []
        for s in range(n_seg):
            ang = (s / float(n_seg)) * math.tau
            # Create dramatic jagged cloth tatters around the hem & slight thigh-slits at sides
            jag = jag_amp * (math.sin(ang * 7.0) * 0.6 + math.cos(ang * 13.0) * 0.4)
            side_slit = 0.16 * (abs(math.cos(ang)) ** 3) if ri == 3 else 0.0
            x = rx * math.cos(ang)
            y = 0.03 + ry * math.sin(ang)
            z = rz + jag + side_slit
            ring_v.append(bm_kilt.verts.new(Vector((x, y, z))))
        kilt_rows.append(ring_v)

    # Solidify cloth subtly by creating outer + inner shell (clean double-sided WebGL2 rendering!)
    for ri in range(len(kilt_rows) - 1):
        v0 = 1.0 - ri / float(len(kilt_rows) - 1)
        v1 = 1.0 - (ri + 1) / float(len(kilt_rows) - 1)
        r0 = kilt_rows[ri]
        r1 = kilt_rows[ri + 1]
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            u0 = s / float(n_seg)
            u1 = (s + 1) / float(n_seg)
            f = bm_kilt.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv_layer].uv = uv

    # Add solidify thickness directly via bmesh solidify/extrude so backfaces never disappear in Three.js
    geom_res = bmesh.ops.extrude_face_region(bm_kilt, geom=bm_kilt.faces[:])
    extruded_verts = [e for e in geom_res["geom"] if isinstance(e, bmesh.types.BMVert)]
    for v in extruded_verts:
        rad = Vector((v.co.x, v.co.y - 0.03, 0.0))
        if rad.length > 0.05:
            v.co -= rad.normalized() * 0.045
    kilt_obj = build_mesh_obj("Oars_TatteredKilt", bm_kilt, mats["kilt"])

    # --- C. Heavy Studded Waist Belt + Gilded Skull-and-Crossbones Buckle ---
    bm_belt = bmesh.new()
    belt_pts = []
    for s in range(25):
        ang = (s / 24.0) * math.tau
        belt_pts.append(Vector((0.77 * math.cos(ang), 0.03 + 0.63 * math.sin(ang), 1.62)))
    add_loft_tube(bm_belt, [(p, 0.085, 0.115, Vector((0.0, 0.0, 1.0))) for p in belt_pts], n_seg=10, cap_start=False, cap_end=False)
    belt_obj = build_mesh_obj("Oars_Belt", bm_belt, mats["belt_leather"])

    bm_skull = bmesh.new()
    buckle_c = Vector((0.0, -0.66, 1.62))
    # Ornate octagonal gold backing medallion
    add_ellipsoid(bm_skull, buckle_c, (0.24, 0.08, 0.22), u_seg=12, v_seg=8)
    # Sculpted Jolly Roger skull cranium + jaw
    add_ellipsoid(bm_skull, buckle_c + Vector((0.0, -0.075, 0.045)), (0.145, 0.075, 0.13), u_seg=12, v_seg=8)
    add_ellipsoid(bm_skull, buckle_c + Vector((0.0, -0.080, -0.075)), (0.095, 0.065, 0.065), u_seg=10, v_seg=6)
    # Crossed bones behind the skull!
    add_box_bar(
        bm_skull,
        buckle_c + Vector((-0.26, -0.03, -0.17)),
        buckle_c + Vector((0.26, -0.03, 0.17)),
        0.048,
        0.042,
    )
    add_box_bar(
        bm_skull,
        buckle_c + Vector((-0.26, -0.03, 0.17)),
        buckle_c + Vector((0.26, -0.03, -0.17)),
        0.048,
        0.042,
    )
    for sx in (-0.26, 0.26):
        for sz in (-0.17, 0.17):
            add_ellipsoid(bm_skull, buckle_c + Vector((sx, -0.035, sz)), (0.046, 0.042, 0.046), u_seg=8, v_seg=6)
    # Gold belt studs circling the waist
    for s in range(12):
        ang = (s / 12.0) * math.tau
        if math.sin(ang) < -0.78:
            continue
        stud_p = Vector((0.83 * math.cos(ang), 0.03 + 0.69 * math.sin(ang), 1.62))
        add_ellipsoid(bm_skull, stud_p, (0.042, 0.042, 0.042), u_seg=8, v_seg=6)
    skull_obj = build_mesh_obj("Oars_GoldSkullBuckle", bm_skull, mats["gold_skull"])

    # Dark recessed skull eye sockets + nasal triangle on the gold buckle
    bm_skull_ink = bmesh.new()
    for side in (-1.0, 1.0):
        add_ellipsoid(bm_skull_ink, buckle_c + Vector((side * 0.055, -0.145, 0.04)), (0.036, 0.025, 0.038), u_seg=8, v_seg=6)
    add_ellipsoid(bm_skull_ink, buckle_c + Vector((0.0, -0.148, -0.015)), (0.020, 0.020, 0.028), u_seg=6, v_seg=5)
    skull_ink_obj = build_mesh_obj("Oars_SkullBuckleEyes", bm_skull_ink, mats["pupil"])

    # --- D. Heavy Iron Shackles & Dangling Chains (Wrists & Ankles) ---
    bm_wrist_iron = bmesh.new()
    for side in (-1.0, 1.0):
        wrist_c = Vector((side * 1.43, -0.47, 1.44))
        wrist_ax = Vector((side * -0.12, -0.35, -0.92)).normalized()
        add_torus_ring(bm_wrist_iron, wrist_c, wrist_ax, major_r=0.268, minor_r=0.064, major_seg=18, minor_seg=8)
        # Rivet bolts on cuff
        for k in range(6):
            ka = (k / 6.0) * math.tau
            riv = wrist_c + Vector((0.325 * math.cos(ka), 0.325 * math.sin(ka), 0.0))
            add_ellipsoid(bm_wrist_iron, riv, (0.030, 0.030, 0.030), u_seg=6, v_seg=5)
        # 3 dangling heavy iron chain links hanging off outer wrist shackle!
        link_base = wrist_c + Vector((side * 0.31, 0.0, -0.05))
        for li in range(3):
            lc = link_base + Vector((side * 0.02 * li, 0.0, -0.13 * (li + 1)))
            ax = Vector((1.0, 0.0, 0.0)) if li % 2 == 0 else Vector((0.0, 1.0, 0.0))
            add_torus_ring(bm_wrist_iron, lc, ax, major_r=0.088, minor_r=0.026, major_seg=12, minor_seg=6)
    wrist_iron_obj = build_mesh_obj("Oars_WristShackles", bm_wrist_iron, mats["iron"])

    bm_ankle_iron = bmesh.new()
    for side in (-1.0, 1.0):
        ankle_c = Vector((side * 0.58, 0.00, 0.30))
        add_torus_ring(bm_ankle_iron, ankle_c, Vector((0.0, 0.0, 1.0)), major_r=0.258, minor_r=0.062, major_seg=18, minor_seg=8)
        # 2 short broken chain links trailing off outer ankle
        for li in range(2):
            lc = ankle_c + Vector((side * (0.31 + 0.10 * li), 0.04 * li, -0.07 * (li + 1)))
            ax = Vector((0.0, 1.0, 0.0)) if li % 2 == 0 else Vector((1.0, 0.0, 0.0))
            add_torus_ring(bm_ankle_iron, lc, ax, major_r=0.078, minor_r=0.024, major_seg=12, minor_seg=6)
    ankle_iron_obj = build_mesh_obj("Oars_AnkleShackles", bm_ankle_iron, mats["iron"])

    # --- E. Subtle Purple-Obsidian Moria Shadow Wisps (Curling around Shoulders & Horns!) ---
    bm_shadow = bmesh.new()
    for side in (-1.0, 1.0):
        # Shoulder rising shadow flame curl
        wisp_sh = [
            Vector((side * 0.92, 0.24, 3.10)),
            Vector((side * 1.22, 0.18, 3.44)),
            Vector((side * 1.08, 0.08, 3.78)),
            Vector((side * 1.26, 0.02, 4.08)),
            Vector((side * 1.15, 0.12, 4.30)),
        ]
        add_curved_spike(
            bm_shadow,
            wisp_sh,
            [(0.095, 0.045), (0.082, 0.038), (0.062, 0.028), (0.036, 0.018), (0.008, 0.008)],
            n_seg=6,
        )
        # Lower back curling shadow tendril
        wisp_bk = [
            Vector((side * 0.64, 0.44, 2.54)),
            Vector((side * 0.98, 0.56, 2.86)),
            Vector((side * 1.18, 0.48, 3.22)),
            Vector((side * 1.05, 0.36, 3.52)),
        ]
        add_curved_spike(
            bm_shadow,
            wisp_bk,
            [(0.078, 0.036), (0.062, 0.028), (0.040, 0.018), (0.007, 0.007)],
            n_seg=6,
        )
        # Horn-base shadow ribbon spiral
        wisp_hn = [
            Vector((side * 0.58, -0.44, 3.72)),
            Vector((side * 0.88, -0.52, 3.94)),
            Vector((side * 1.06, -0.62, 4.20)),
            Vector((side * 0.98, -0.54, 4.40)),
        ]
        add_curved_spike(
            bm_shadow,
            wisp_hn,
            [(0.056, 0.028), (0.045, 0.022), (0.028, 0.014), (0.006, 0.006)],
            n_seg=6,
        )
    shadow_obj = build_mesh_obj("Oars_MoriaShadowWisps", bm_shadow, mats["shadow_wisp"])

    return {
        "stitches": stitches_obj,
        "kilt": kilt_obj,
        "belt": belt_obj,
        "skull": skull_obj,
        "skull_ink": skull_ink_obj,
        "wrist_iron": wrist_iron_obj,
        "ankle_iron": ankle_iron_obj,
        "shadow": shadow_obj,
    }


# ---------------------------------------------------------------------------
# 4. Full 20-Bone Skeletal Armature (`OarsArmature`) + Clean Segment Weighting
# ---------------------------------------------------------------------------
def dist_to_seg(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    denom = ab.length_squared
    if denom < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def build_oars_armature_and_skin(parts: dict[str, bpy.types.Object]) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("OarsArmature")
    arm_obj = bpy.data.objects.new("OarsArmature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    ebones = arm_data.edit_bones

    # (name, head, tail, parent_name, roll_align_vec)
    bone_defs: list[tuple[str, Vector, Vector, str | None, Vector]] = [
        ("Hips", Vector((0.0, 0.04, 1.52)), Vector((0.0, 0.00, 1.98)), None, Vector((0.0, -1.0, 0.0))),
        ("Spine", Vector((0.0, 0.00, 1.98)), Vector((0.0, -0.06, 2.58)), "Hips", Vector((0.0, -1.0, 0.0))),
        ("Chest", Vector((0.0, -0.06, 2.58)), Vector((0.0, -0.12, 3.22)), "Spine", Vector((0.0, -1.0, 0.0))),
        ("Neck", Vector((0.0, -0.12, 3.22)), Vector((0.0, -0.26, 3.52)), "Chest", Vector((0.0, -1.0, 0.0))),
        ("Head", Vector((0.0, -0.26, 3.52)), Vector((0.0, -0.36, 4.18)), "Neck", Vector((0.0, -1.0, 0.0))),
        # Jaw pivots at back-of-jaw hinge (0, -0.44, 3.38) -> chin (0, -0.82, 3.22), +Z roll UP so rot_x < 0 opens DOWN!
        ("Jaw", Vector((0.0, -0.44, 3.38)), Vector((0.0, -0.82, 3.22)), "Head", Vector((0.0, 0.0, 1.0))),
    ]

    for sfx, side in (("L", 1.0), ("R", -1.0)):
        bone_defs.extend(
            [
                (
                    f"Shoulder_{sfx}",
                    Vector((side * 0.34, -0.10, 3.08)),
                    Vector((side * 1.06, -0.08, 3.00)),
                    "Chest",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"UpperArm_{sfx}",
                    Vector((side * 1.06, -0.08, 3.00)),
                    Vector((side * 1.34, -0.12, 2.32)),
                    f"Shoulder_{sfx}",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"LowerArm_{sfx}",
                    Vector((side * 1.34, -0.12, 2.32)),
                    Vector((side * 1.42, -0.50, 1.38)),
                    f"UpperArm_{sfx}",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"Hand_{sfx}",
                    Vector((side * 1.42, -0.50, 1.38)),
                    Vector((side * 1.36, -0.60, 0.96)),
                    f"LowerArm_{sfx}",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"UpperLeg_{sfx}",
                    Vector((side * 0.44, 0.04, 1.46)),
                    Vector((side * 0.56, -0.08, 0.80)),
                    "Hips",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"LowerLeg_{sfx}",
                    Vector((side * 0.56, -0.08, 0.80)),
                    Vector((side * 0.58, 0.00, 0.20)),
                    f"UpperLeg_{sfx}",
                    Vector((0.0, -1.0, 0.0)),
                ),
                (
                    f"Foot_{sfx}",
                    Vector((side * 0.58, 0.00, 0.20)),
                    Vector((side * 0.61, -0.50, 0.08)),
                    f"LowerLeg_{sfx}",
                    Vector((0.0, 0.0, 1.0)),
                ),
            ]
        )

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

    def bind_smooth(obj: bpy.types.Object, allowed_bones: list[str], sigma: float = 0.34, max_inf: int = 3):
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vgs = {bn: obj.vertex_groups.new(name=bn) for bn in allowed_bones}
        inv_2s2 = 1.0 / (2.0 * sigma * sigma)
        for v in obj.data.vertices:
            co = v.co
            scores = [(math.exp(-(dist_to_seg(co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in allowed_bones]
            scores.sort(key=lambda x: x[0], reverse=True)
            top = scores[:max_inf]
            tot = sum(w for w, _ in top)
            if tot < 1e-8:
                vgs[top[0][1]].add([v.index], 1.0, "REPLACE")
            else:
                for w, bn in top:
                    if w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")

    def bind_sided(obj: bpy.types.Object, per_side_bones_fn, sigma: float = 0.30, max_inf: int = 2):
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        all_b = set(per_side_bones_fn("L") + per_side_bones_fn("R"))
        vgs = {bn: obj.vertex_groups.new(name=bn) for bn in all_b}
        inv_2s2 = 1.0 / (2.0 * sigma * sigma)
        for v in obj.data.vertices:
            sfx = "L" if v.co.x >= 0.0 else "R"
            cands = per_side_bones_fn(sfx)
            scores = [(math.exp(-(dist_to_seg(v.co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in cands]
            scores.sort(key=lambda x: x[0], reverse=True)
            top = scores[:max_inf]
            tot = sum(w for w, _ in top)
            if tot < 1e-8:
                vgs[top[0][1]].add([v.index], 1.0, "REPLACE")
            else:
                for w, bn in top:
                    if w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")

    # Rigid head attachments (ZERO tearing on horns, eyes, mane, teeth!)
    for key in ("head", "mouth", "eyes", "pupils", "upper_teeth", "horns", "mane"):
        bind_rigid(parts[key], "Head")

    # Rigid articulated jaw attachments (lower jaw, giant tusks, tongue, beard!)
    for key in ("jaw", "tongue", "lower_tusks", "beard"):
        bind_rigid(parts[key], "Jaw")

    # Belt & skull buckle move solidly with Hips
    for key in ("belt", "skull", "skull_ink"):
        bind_rigid(parts[key], "Hips")

    # Torso & abdominal stitches
    bind_smooth(parts["torso"], ["Hips", "Spine", "Chest", "Neck"], sigma=0.40, max_inf=3)
    bind_smooth(parts["kilt"], ["Hips", "UpperLeg_L", "UpperLeg_R"], sigma=0.42, max_inf=3)

    # Stitches: torso stitches -> spine chain; outer arm stitches -> UpperArm_L/R
    st_obj = parts["stitches"]
    st_obj.parent = arm_obj
    st_obj.modifiers.new("Armature", "ARMATURE").object = arm_obj
    st_bones = ["Hips", "Spine", "Chest", "UpperArm_L", "UpperArm_R"]
    st_vgs = {bn: st_obj.vertex_groups.new(name=bn) for bn in st_bones}
    for v in st_obj.data.vertices:
        if abs(v.co.x) > 0.95:
            bn = "UpperArm_L" if v.co.x > 0.0 else "UpperArm_R"
            st_vgs[bn].add([v.index], 1.0, "REPLACE")
        else:
            scores = [(math.exp(-(dist_to_seg(v.co, *bone_segs[bn]) ** 2) / (2.0 * 0.36 * 0.36)), bn) for bn in ("Hips", "Spine", "Chest")]
            scores.sort(key=lambda x: x[0], reverse=True)
            tot = sum(w for w, _ in scores[:2])
            for w, bn in scores[:2]:
                if tot > 1e-8 and w / tot > 0.01:
                    st_vgs[bn].add([v.index], w / tot, "REPLACE")

    # Arms & Claws (sided, zero cross-body bleeding)
    bind_sided(
        parts["arms"],
        lambda s: ["Chest", f"Shoulder_{s}", f"UpperArm_{s}", f"LowerArm_{s}", f"Hand_{s}"],
        sigma=0.28,
        max_inf=2,
    )
    bind_sided(parts["claws"], lambda s: [f"Hand_{s}"], sigma=0.25, max_inf=1)
    bind_sided(parts["wrist_iron"], lambda s: [f"LowerArm_{s}"], sigma=0.25, max_inf=1)

    # Legs, Feet & Ankle Shackles
    bind_sided(
        parts["legs"],
        lambda s: ["Hips", f"UpperLeg_{s}", f"LowerLeg_{s}", f"Foot_{s}"],
        sigma=0.26,
        max_inf=2,
    )
    bind_sided(parts["feet"], lambda s: [f"Foot_{s}"], sigma=0.25, max_inf=1)
    bind_sided(parts["ankle_iron"], lambda s: [f"LowerLeg_{s}"], sigma=0.25, max_inf=1)

    # Moria Shadow Wisps: upper horn wisps -> Head, shoulder wisps -> Chest/Shoulder_L/R
    sh_obj = parts["shadow"]
    sh_obj.parent = arm_obj
    sh_obj.modifiers.new("Armature", "ARMATURE").object = arm_obj
    sh_vgs = {bn: sh_obj.vertex_groups.new(name=bn) for bn in ("Head", "Chest", "Shoulder_L", "Shoulder_R")}
    for v in sh_obj.data.vertices:
        if v.co.y < -0.20 and v.co.z > 3.60:
            sh_vgs["Head"].add([v.index], 1.0, "REPLACE")
        else:
            sfx = "L" if v.co.x >= 0.0 else "R"
            sh_vgs[f"Shoulder_{sfx}"].add([v.index], 0.65, "REPLACE")
            sh_vgs["Chest"].add([v.index], 0.35, "REPLACE")

    return arm_obj


# ---------------------------------------------------------------------------
# 5. Four Fluid Synchronized NLA Animations (`idle`, `attack`, `roar`, `walk`)
# ---------------------------------------------------------------------------
def build_oars_animations(arm_obj: bpy.types.Object) -> None:
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    anim_bones = [
        "Hips", "Spine", "Chest", "Neck", "Head", "Jaw",
        "Shoulder_L", "UpperArm_L", "LowerArm_L", "Hand_L",
        "Shoulder_R", "UpperArm_R", "LowerArm_R", "Hand_R",
        "UpperLeg_L", "LowerLeg_L", "Foot_L",
        "UpperLeg_R", "LowerLeg_R", "Foot_R",
    ]

    def clear_pose():
        for b in pb:
            b.location = (0.0, 0.0, 0.0)
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int):
        for bn in anim_bones:
            pb[bn].keyframe_insert(data_path="rotation_euler", frame=frame)
            if bn == "Hips":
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

    # Note on verified local bone axes (align_roll):
    # - Hips/Spine/Chest/Neck/Head: +X tilts forward, -X leans back, +Y rolls/twists around spine!
    # - Jaw: -X opens jaw DOWNWARD wide!
    # - Arms (UpperArm/LowerArm): +X swings arm FORWARD/UP, +Z spreads L outward / -Z spreads R outward!
    # - Legs: UpperLeg +X raises thigh forward; LowerLeg -X bends knee backward!

    def pose_idle(p, t: float):
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        s2 = math.sin(t * math.tau * 2.0)
        # Menacing hunched breathing heave
        p["Hips"].location = (0.0, 0.0, -0.05 + 0.05 * s)
        p["Spine"].rotation_euler = (0.06 + 0.04 * s, 0.0, 0.02 * c)
        p["Chest"].rotation_euler = (0.08 - 0.05 * s, 0.0, -0.02 * c)
        p["Neck"].rotation_euler = (-0.06 + 0.04 * s, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.04 - 0.03 * s, 0.08 * c, 0.0)
        # Rhythmic menacing jaw snap
        p["Jaw"].rotation_euler = (-0.14 - 0.12 * max(0.0, s2), 0.0, 0.0)
        # Flexing gorilla arms
        p["Shoulder_L"].rotation_euler = (0.0, 0.0, 0.05 * s)
        p["Shoulder_R"].rotation_euler = (0.0, 0.0, -0.05 * s)
        p["UpperArm_L"].rotation_euler = (0.14 + 0.08 * s, 0.0, 0.14 + 0.05 * c)
        p["LowerArm_L"].rotation_euler = (0.28 + 0.10 * s, 0.0, 0.0)
        p["Hand_L"].rotation_euler = (0.15 + 0.08 * s, 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (0.14 - 0.06 * s, 0.0, -0.14 - 0.05 * c)
        p["LowerArm_R"].rotation_euler = (0.28 - 0.08 * s, 0.0, 0.0)
        p["Hand_R"].rotation_euler = (0.15 - 0.08 * s, 0.0, 0.0)
        # Slight heavy stance knee flex
        p["UpperLeg_L"].rotation_euler = (0.08 - 0.03 * s, 0.0, 0.04)
        p["LowerLeg_L"].rotation_euler = (-0.12 + 0.04 * s, 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (0.08 - 0.03 * s, 0.0, -0.04)
        p["LowerLeg_R"].rotation_euler = (-0.12 + 0.04 * s, 0.0, 0.0)

    def pose_attack(p, t: float):
        # 0..0.42: massive overhead windup twisting & raising BOTH giant arms high!
        # 0.42..0.72: explosive double-fist earth-shatter slam forward!
        # 0.72..1.00: brutal impact hold & return to stance
        if t < 0.42:
            w = math.sin((t / 0.42) * (math.pi * 0.5))
            slam = 0.0
        elif t < 0.70:
            u = (t - 0.42) / 0.28
            w = math.cos(u * (math.pi * 0.5))
            slam = math.sin(u * (math.pi * 0.5))
        else:
            u = (t - 0.70) / 0.30
            w = 0.0
            slam = math.cos(u * (math.pi * 0.5))

        p["Hips"].location = (0.0, -0.18 * slam + 0.08 * w, 0.14 * w - 0.24 * slam)
        p["Spine"].rotation_euler = (-0.26 * w + 0.36 * slam, 0.14 * w - 0.12 * slam, 0.0)
        p["Chest"].rotation_euler = (-0.28 * w + 0.34 * slam, 0.16 * w - 0.14 * slam, 0.0)
        p["Neck"].rotation_euler = (-0.16 * w + 0.12 * slam, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.14 * w - 0.10 * slam, 0.0, 0.0)
        p["Jaw"].rotation_euler = (-0.42 * w - 0.52 * slam, 0.0, 0.0)
        # Raise BOTH huge arms high overhead during windup, then crush downward & forward!
        p["Shoulder_L"].rotation_euler = (0.20 * w + 0.18 * slam, 0.0, 0.22 * w - 0.10 * slam)
        p["Shoulder_R"].rotation_euler = (0.20 * w + 0.18 * slam, 0.0, -0.22 * w + 0.10 * slam)
        p["UpperArm_L"].rotation_euler = (2.15 * w + 0.85 * slam, 0.0, 0.28 * w - 0.12 * slam)
        p["LowerArm_L"].rotation_euler = (0.55 * w + 0.22 * slam, 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (2.05 * w + 0.95 * slam, 0.0, -0.28 * w + 0.12 * slam)
        p["LowerArm_R"].rotation_euler = (0.55 * w + 0.22 * slam, 0.0, 0.0)
        # Heavy braced legs
        p["UpperLeg_L"].rotation_euler = (0.28 * slam - 0.08 * w, 0.0, 0.08)
        p["LowerLeg_L"].rotation_euler = (-0.36 * slam, 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (0.22 * slam - 0.06 * w, 0.0, -0.08)
        p["LowerLeg_R"].rotation_euler = (-0.28 * slam, 0.0, 0.0)

    def pose_roar(p, t: float):
        # 0..0.28: crouch coil -> 0.28..0.76: throw head & chest back, Jaw WIDE open, arms spread wide!
        coil = math.sin(min(1.0, t / 0.28) * math.pi) if t < 0.28 else 0.0
        roar = math.sin(min(1.0, max(0.0, (t - 0.20) / 0.78)) * math.pi)
        tremor = 0.04 * math.sin(t * math.tau * 5.0) * roar

        p["Hips"].location = (0.0, 0.08 * roar, -0.16 * coil + 0.12 * roar)
        p["Spine"].rotation_euler = (0.20 * coil - 0.22 * roar, 0.0, tremor)
        p["Chest"].rotation_euler = (0.18 * coil - 0.28 * roar, 0.0, -tremor)
        p["Neck"].rotation_euler = (0.12 * coil - 0.24 * roar, 0.0, 0.0)
        p["Head"].rotation_euler = (0.10 * coil - 0.26 * roar + tremor, 0.0, 0.0)
        # Terrifying wide open roaring maw!
        p["Jaw"].rotation_euler = (-0.64 * roar - 0.08 * abs(tremor), 0.0, 0.0)
        # Spread giant arms wide & back in terrifying Thriller Bark shadow roar!
        p["Shoulder_L"].rotation_euler = (-0.15 * roar, 0.0, 0.28 * roar)
        p["Shoulder_R"].rotation_euler = (-0.15 * roar, 0.0, -0.28 * roar)
        p["UpperArm_L"].rotation_euler = (0.35 * coil + 0.45 * roar, 0.0, 0.78 * roar)
        p["LowerArm_L"].rotation_euler = (0.62 * coil + 0.48 * roar, 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (0.35 * coil + 0.45 * roar, 0.0, -0.78 * roar)
        p["LowerArm_R"].rotation_euler = (0.62 * coil + 0.48 * roar, 0.0, 0.0)
        p["UpperLeg_L"].rotation_euler = (0.24 * coil + 0.08 * roar, 0.0, 0.10 * roar)
        p["LowerLeg_L"].rotation_euler = (-0.34 * coil - 0.12 * roar, 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (0.24 * coil + 0.08 * roar, 0.0, -0.10 * roar)
        p["LowerLeg_R"].rotation_euler = (-0.34 * coil - 0.12 * roar, 0.0, 0.0)

    def pose_walk(p, t: float):
        # Heavy ground-shaking giant Vanguard march!
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        stomp = abs(s)
        p["Hips"].location = (0.06 * c, 0.0, -0.10 + 0.12 * stomp)
        p["Hips"].rotation_euler = (0.04, 0.10 * s, 0.06 * c)
        p["Spine"].rotation_euler = (0.12 + 0.05 * stomp, -0.14 * s, -0.05 * c)
        p["Chest"].rotation_euler = (0.10 - 0.04 * stomp, -0.16 * s, -0.06 * c)
        p["Neck"].rotation_euler = (-0.08, 0.06 * s, 0.0)
        p["Head"].rotation_euler = (-0.06, 0.08 * s, 0.0)
        p["Jaw"].rotation_euler = (-0.16 - 0.10 * stomp, 0.0, 0.0)
        # Alternating stomping legs
        p["UpperLeg_L"].rotation_euler = (0.48 * s + 0.08, 0.0, 0.05)
        p["LowerLeg_L"].rotation_euler = (-0.55 * max(0.0, c) - 0.08, 0.0, 0.0)
        p["Foot_L"].rotation_euler = (0.18 * max(0.0, c), 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (-0.48 * s + 0.08, 0.0, -0.05)
        p["LowerLeg_R"].rotation_euler = (-0.55 * max(0.0, -c) - 0.08, 0.0, 0.0)
        p["Foot_R"].rotation_euler = (0.18 * max(0.0, -c), 0.0, 0.0)
        # Heavy counter-swinging giant arms
        p["UpperArm_L"].rotation_euler = (-0.44 * s + 0.18, 0.0, 0.16)
        p["LowerArm_L"].rotation_euler = (0.34 + 0.18 * max(0.0, -s), 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (0.44 * s + 0.18, 0.0, -0.16)
        p["LowerArm_R"].rotation_euler = (0.34 + 0.18 * max(0.0, s), 0.0, 0.0)

    make_action("idle", 48, pose_idle, step=4)
    make_action("attack", 28, pose_attack, step=4)
    make_action("roar", 34, pose_roar, step=3)
    make_action("walk", 28, pose_walk, step=4)

    # Clear active action so glTF NLA_TRACKS export emits ONLY the exact 4 clips!
    arm_obj.animation_data.action = None
    bpy.context.scene.frame_set(0)
    clear_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ---------------------------------------------------------------------------
# 6. Metrics, Ground Snap & 2-View Studio Contact Sheet Render (Low-RAM Cycles)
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
        bg.inputs[0].default_value = (0.07, 0.05, 0.12, 1.0)
        bg.inputs[1].default_value = 1.15

    # Studio pedestal floor
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=3.8, depth=0.04, location=(0.0, 0.0, -0.02))
    floor = bpy.context.active_object
    floor.name = "_StudioFloor"
    fmat = make_pbr_mat("_FloorMat", "#18122b", roughness=0.72)
    floor.data.materials.append(fmat)

    lights = [
        ("_Key", (-4.8, -6.8, 6.2), 2200.0, (1.0, 0.96, 0.90), 1.8),
        ("_Fill", (5.5, -5.0, 3.8), 1100.0, (0.76, 0.82, 1.0), 2.2),
        ("_Rim", (0.8, 6.2, 5.2), 1800.0, (0.88, 0.56, 1.0), 1.6),
        ("_Face", (-1.0, -4.5, 4.0), 500.0, (1.0, 0.94, 0.86), 1.0),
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

    def look_at(pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 40.0):
        cam_data.lens = lens
        cam_obj.location = Vector(pos)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # Disable NLA temporarily to pose exact preview frames cleanly via action assignment
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    tmp1 = Path("/tmp/oars_view1.png")
    tmp2 = Path("/tmp/oars_view2.png")

    # View 1: Front 3/4 Hero View (Idle pose frame 12)
    arm_obj.animation_data.action = bpy.data.actions.get("idle")
    scene.frame_set(12)
    look_at((-3.4, -7.2, 2.75), (0.0, -0.1, 2.15), lens=38.0)
    scene.render.filepath = str(tmp1)
    bpy.ops.render.render(write_still=True)

    # View 2: Action Roar Pose View (Roar peak frame 20)
    arm_obj.animation_data.action = bpy.data.actions.get("roar")
    scene.frame_set(20)
    look_at((3.3, -6.9, 2.95), (0.0, -0.1, 2.25), lens=38.0)
    scene.render.filepath = str(tmp2)
    bpy.ops.render.render(write_still=True)

    # Stitch side-by-side 1280x640 contact sheet using Blender's built-in image + numpy (no PIL needed!)
    img1 = bpy.data.images.load(str(tmp1))
    img2 = bpy.data.images.load(str(tmp2))
    w, h = img1.size[0], img1.size[1]
    arr1 = np.array(img1.pixels[:], dtype=np.float32).reshape((h, w, 4))
    arr2 = np.array(img2.pixels[:], dtype=np.float32).reshape((h, w, 4))
    # Subtle 4px divider line between panels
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

    tex = generate_oars_textures()
    mats = build_materials(tex)

    parts = {}
    parts.update(build_oars_body(mats))
    parts.update(build_oars_head_and_horns(mats))
    parts.update(build_oars_thriller_bark_gear(mats))

    mesh_objs = list(parts.values())
    snap_to_ground(mesh_objs)

    arm_obj = build_oars_armature_and_skin(parts)
    build_oars_animations(arm_obj)

    metrics = measure_scene(mesh_objs)
    print(
        f"[Oars] BUILT: meshes={metrics['meshes']} verts={metrics['verts']} "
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
    print(f"[Oars] EXPORTED GLB: {OUTPUT_GLB} ({size_kb:.1f} KB)", flush=True)

    render_contact_sheet(arm_obj, PREVIEW_PNG)
    print(f"[Oars] PREVIEW SAVED: {PREVIEW_PNG}", flush=True)


if __name__ == "__main__":
    main()
