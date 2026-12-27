#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — MOBA Anime Jungle Monsters Builder (Blender 4.2 LTS)
===========================================================================
Procedurally sculpts (rich multi-part bmesh silhouettes), rigs, bakes 60-frame
looping `Idle` animations, adds thin inverted-hull `*_Outline` manga ink shells,
exports Draco L6 + WebP GLBs (<= 450 KB each, grounded at Z=0, facing -Y Blender
/ +Z glTF), and renders a 6-panel Workbench QA contact sheet.

Outputs:
  1) public/models/monsters/moba_red_buff_magma_titan.glb
  2) public/models/monsters/moba_blue_buff_frost_leviathan.glb
  3) public/models/monsters/moba_jungle_wolf_pack.glb
  4) public/models/monsters/moba_giant_reef_crab.glb
  5) public/models/monsters/moba_humandrill_swordsman.glb
  6) public/models/monsters/moba_sea_ostrich.glb

Run:
  /home/mhai/.local/bin/blender -b --factory-startup --python "scripts/build_moba_monsters_blender.py"
"""

from __future__ import annotations

import json
import math
import os
import subprocess
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector
from mathutils.kdtree import KDTree

PROJECT_ROOT = Path("/home/mhai/One piece game")
OUT_DIR = PROJECT_ROOT / "public/models/monsters"
QA_SHEET_PATH = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/moba_monsters_qa.png"
)
MAX_BYTES = 450 * 1024  # 460,800 bytes strict cap

N_FRAMES = 60
FPS = 30
OUTLINE_SCALE = 0.0045
INK_HEX = "#0b0814"


# ---------------------------------------------------------------------------
# Color, Procedural Texture & Anime Material Helpers
# ---------------------------------------------------------------------------
def hex_srgb(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float, float]:
    def conv(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (conv(rgb[0]), conv(rgb[1]), conv(rgb[2]), 1.0)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_packed_image(name: str, rgba: np.ndarray) -> bpy.types.Image:
    h, w, _ = rgba.shape
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def tex_vertical_gradient(
    name: str,
    bot_hex: str,
    mid_hex: str,
    top_hex: str,
    stripe_hex: str | None = None,
    stripe_freq: float = 0.0,
    noise_amp: float = 0.02,
    size: int = 128,
    seed: int = 7,
) -> bpy.types.Image:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    c0 = np.array(hex_srgb(bot_hex))
    c1 = np.array(hex_srgb(mid_hex))
    c2 = np.array(hex_srgb(top_hex))

    t_low = np.clip(yy * 2.0, 0.0, 1.0)[..., None]
    t_high = np.clip((yy - 0.5) * 2.0, 0.0, 1.0)[..., None]
    col = np.where(yy[..., None] < 0.5, c0 * (1.0 - t_low) + c1 * t_low, c1 * (1.0 - t_high) + c2 * t_high)

    if stripe_hex is not None and stripe_freq > 0.0:
        cs = np.array(hex_srgb(stripe_hex))
        band = 0.5 + 0.5 * np.sin((yy * stripe_freq + np.sin(xx * math.tau * 2.0) * 0.08) * math.tau)
        mask = np.clip((band - 0.68) * 4.5, 0.0, 1.0)[..., None]
        col = col * (1.0 - mask) + cs * mask

    if noise_amp > 0.0:
        # Smooth organic sine-wave painterly grain (zero pixelation!)
        ph1, ph2 = rng.uniform(0.0, math.tau, 2)
        wave = (
            np.sin(xx * math.tau * 5.0 + ph1) * np.cos(yy * math.tau * 5.0 + ph2) * 0.6
            + np.sin((xx + yy) * math.tau * 9.0 + ph2) * 0.4
        )
        col = np.clip(col + wave[..., None] * noise_amp, 0.0, 1.0)

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = col
    return make_packed_image(name, rgba)


def tex_cracked_lava(
    name: str, crust_hex: str = "#3a1612", crack_hex: str = "#fb923c", hot_hex: str = "#fef08a", size: int = 256, seed: int = 11
) -> bpy.types.Image:
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    f = (
        np.abs(np.sin(xx * math.tau * 3.0 + np.sin(yy * math.tau * 2.0) * 1.4))
        * np.abs(np.cos(yy * math.tau * 3.0 + np.cos(xx * math.tau * 2.5) * 1.2))
    )
    crack = np.clip(1.0 - f * 3.6, 0.0, 1.0)
    core = np.clip(1.0 - f * 7.8, 0.0, 1.0)
    c_crust = np.array(hex_srgb(crust_hex))
    c_crack = np.array(hex_srgb(crack_hex))
    c_hot = np.array(hex_srgb(hot_hex))
    col = c_crust * (1.0 - crack[..., None]) + c_crack * crack[..., None]
    col = col * (1.0 - core[..., None]) + c_hot * core[..., None]
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(col, 0.0, 1.0)
    return make_packed_image(name, rgba)


def tex_runic_scales(name: str, base_hex: str, dark_hex: str, rune_hex: str, size: int = 256) -> bpy.types.Image:
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    c_base = np.array(hex_srgb(base_hex))
    c_dark = np.array(hex_srgb(dark_hex))
    c_rune = np.array(hex_srgb(rune_hex))

    chev = np.abs(np.sin((yy * 6.0 + np.abs(xx - 0.5) * 2.2) * math.tau))
    scale_t = np.clip(yy * 0.60 + (1.0 - chev) * 0.40, 0.0, 1.0)[..., None]
    col = c_dark * (1.0 - scale_t) + c_base * scale_t

    # Prominent luminous cyan runic chevrons across whole width
    rib_wave = np.clip(np.sin((yy * 7.0 - np.abs(xx - 0.5) * 1.8) * math.tau) - 0.45, 0.0, 1.0) * 1.9
    spine_glow = np.exp(-((xx - 0.5) * 5.0) ** 2) * 0.75
    rune_mask = np.clip(np.maximum(rib_wave, spine_glow), 0.0, 1.0)[..., None]
    col = col * (1.0 - rune_mask) + c_rune * rune_mask

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(col, 0.0, 1.0)
    return make_packed_image(name, rgba)


def tex_coral_shell(name: str, size: int = 256, seed: int = 23) -> bpy.types.Image:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    c_deep = np.array(hex_srgb("#881337"))
    c_mid = np.array(hex_srgb("#dc2626"))
    c_hi = np.array(hex_srgb("#fb923c"))
    c_spot = np.array(hex_srgb("#fef08a"))

    grad = np.clip(yy * 0.8 + 0.2 * np.sin(xx * math.tau * 2.0), 0.0, 1.0)[..., None]
    col = c_deep * (1.0 - grad) + c_mid * grad
    ridge = np.clip(np.sin(yy * math.tau * 4.0) - 0.6, 0.0, 1.0)[..., None] * 1.3
    col = col * (1.0 - ridge * 0.45) + c_hi * (ridge * 0.45)

    for _ in range(18):
        sx, sy = rng.uniform(0.08, 0.92, 2)
        sr = rng.uniform(0.025, 0.052)
        d = np.sqrt((xx - sx) ** 2 + (yy - sy) ** 2)
        m = np.clip(1.0 - d / sr, 0.0, 1.0)[..., None] ** 2
        col = col * (1.0 - m * 0.7) + c_spot * (m * 0.7)

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(col, 0.0, 1.0)
    return make_packed_image(name, rgba)


def tex_feather_plumage(name: str, size: int = 256) -> bpy.types.Image:
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    c_dark = np.array(hex_srgb("#d97706"))
    c_gold = np.array(hex_srgb("#fbbf24"))
    c_light = np.array(hex_srgb("#fef3c7"))

    # Soft longitudinal feather streaks (no concentric bullseye!)
    streak = 0.5 + 0.5 * np.sin(xx * math.tau * 14.0 + np.sin(yy * math.tau * 3.0) * 1.2)
    grad = np.clip(yy * 0.75 + streak * 0.25, 0.0, 1.0)[..., None]
    col = c_dark * (1.0 - grad) + c_gold * grad
    belly_hi = np.clip(np.exp(-((xx - 0.5) * 2.6) ** 2) * (0.45 + 0.55 * yy), 0.0, 1.0)[..., None]
    col = col * (1.0 - belly_hi * 0.45) + c_light * (belly_hi * 0.45)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(col, 0.0, 1.0)
    return make_packed_image(name, rgba)


def tex_steel_blade(name: str, size: int = 128) -> bpy.types.Image:
    yy, xx = np.mgrid[0:size, 0:size] / float(size)
    c_spine = np.array(hex_srgb("#334155"))
    c_mid = np.array(hex_srgb("#64748b"))
    c_edge = np.array(hex_srgb("#e2e8f0"))
    # xx=0/0.5 is cutting edge on 6-pt airfoil blade
    edge_t = np.clip(np.abs(np.cos(xx * math.tau)) ** 1.4, 0.0, 1.0)[..., None]
    col = c_spine * (1.0 - edge_t) + c_mid * edge_t
    sharp = np.clip((edge_t - 0.65) * 2.8, 0.0, 1.0)
    col = col * (1.0 - sharp) + c_edge * sharp
    col = np.clip(col + 0.06 * yy[..., None], 0.0, 1.0)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = col
    return make_packed_image(name, rgba)


def make_anime_mat(
    name: str,
    base_hex: str = "#ffffff",
    roughness: float = 0.84,
    metallic: float = 0.0,
    specular: float = 0.12,
    albedo_tex: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
    emissive_strength: float = 0.0,
    emissive_tex: bpy.types.Image | None = None,
    alpha: float = 1.0,
    backface_culling: bool = True,
) -> bpy.types.Material:
    metallic = min(float(metallic), 0.06)
    roughness = max(float(roughness), 0.78)
    specular = min(float(specular), 0.16)

    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = backface_culling

    lin_col = srgb_to_linear(hex_srgb(base_hex))
    mat.diffuse_color = lin_col

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)

    bsdf.inputs["Base Color"].default_value = lin_col
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.0
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"

    if albedo_tex is not None:
        img_node = nt.nodes.new("ShaderNodeTexImage")
        img_node.location = (-260, 140)
        img_node.image = albedo_tex
        nt.links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_strength > 0.0 and (emissive_hex is not None or emissive_tex is not None):
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
        if emissive_tex is not None:
            em_node = nt.nodes.new("ShaderNodeTexImage")
            em_node.location = (-260, -140)
            em_node.image = emissive_tex
            nt.links.new(em_node.outputs["Color"], bsdf.inputs["Emission Color"])
        elif emissive_hex is not None:
            bsdf.inputs["Emission Color"].default_value = srgb_to_linear(hex_srgb(emissive_hex))

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_ink_outline_mat(name: str = "Anime_Ink_Outline") -> bpy.types.Material:
    return make_anime_mat(
        name=name,
        base_hex=INK_HEX,
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
        backface_culling=True,
    )


# ---------------------------------------------------------------------------
# Sculpting & Rigging BMesh Primitives
# ---------------------------------------------------------------------------
def create_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    arm_obj: bpy.types.Object | None = None,
    bone_name: str | None = None,
    smooth: bool = True,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = smooth
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if arm_obj is not None:
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        if bone_name is not None:
            vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
            idx = [v.index for v in obj.data.vertices]
            if idx:
                vg.add(idx, 1.0, "REPLACE")
    return obj


def append_bm(dst: bmesh.types.BMesh, src: bmesh.types.BMesh) -> None:
    tmp = bpy.data.meshes.new("_tmp_append")
    src.to_mesh(tmp)
    src.free()
    dst.from_mesh(tmp)
    bpy.data.meshes.remove(tmp)


def build_lofted_bmesh(
    rings_spec: list[dict],
    segs: int = 16,
    cap_start: bool = True,
    cap_end: bool = True,
    group_map: dict[str, int] | None = None,
) -> bmesh.types.BMesh:
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    deform = bm.verts.layers.deform.verify() if group_map else None

    rings: list[list[bmesh.types.BMVert]] = []
    n_rings = len(rings_spec)
    for spec in rings_spec:
        c = Vector(spec["center"])
        rx = float(spec["rx"])
        ry = float(spec["ry"])
        rot_m = Euler(spec.get("rot_euler", (0.0, 0.0, 0.0)), "XYZ").to_matrix()
        ridge_amp = float(spec.get("ridge_amp", 0.0))
        ridge_freq = int(spec.get("ridge_freq", 6))
        squash_front = float(spec.get("squash_front", 1.0))
        squash_back = float(spec.get("squash_back", 1.0))

        ring_verts: list[bmesh.types.BMVert] = []
        for si in range(segs):
            ang = (si / segs) * math.tau
            ca, sa = math.cos(ang), math.sin(ang)
            r_mod = 1.0 + ridge_amp * math.cos(ang * ridge_freq)
            sy = ry * (squash_front if sa < 0.0 else squash_back)
            local = Vector((ca * rx * r_mod, sa * sy * r_mod, 0.0))
            v = bm.verts.new(c + rot_m @ local)
            if deform is not None and "weights" in spec:
                for bname, w in spec["weights"]:
                    if bname in group_map and w > 1e-4:
                        v[deform][group_map[bname]] = w
            ring_verts.append(v)
        rings.append(ring_verts)

    for ri in range(n_rings - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0, v1 = ri / max(1, n_rings - 1), (ri + 1) / max(1, n_rings - 1)
        for si in range(segs):
            si2 = (si + 1) % segs
            f = bm.faces.new((r0[si], r0[si2], r1[si2], r1[si]))
            u0, u1 = si / segs, (si + 1) / segs
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv

    if cap_start and rings:
        spec0 = rings_spec[0]
        c0_pos = Vector(spec0["center"]) + Euler(spec0.get("rot_euler", (0.0, 0.0, 0.0)), "XYZ").to_matrix() @ Vector((0, 0, -min(spec0["rx"], spec0["ry"]) * 0.18))
        vc0 = bm.verts.new(c0_pos)
        if deform is not None and "weights" in spec0:
            for bname, w in spec0["weights"]:
                if bname in group_map and w > 1e-4:
                    vc0[deform][group_map[bname]] = w
        for si in range(segs):
            si2 = (si + 1) % segs
            f = bm.faces.new((rings[0][si2], rings[0][si], vc0))
            for lp in f.loops:
                lp[uv_layer].uv = (si / segs, 0.0)

    if cap_end and rings:
        spec1 = rings_spec[-1]
        c1_pos = Vector(spec1["center"]) + Euler(spec1.get("rot_euler", (0.0, 0.0, 0.0)), "XYZ").to_matrix() @ Vector((0, 0, min(spec1["rx"], spec1["ry"]) * 0.18))
        vc1 = bm.verts.new(c1_pos)
        if deform is not None and "weights" in spec1:
            for bname, w in spec1["weights"]:
                if bname in group_map and w > 1e-4:
                    vc1[deform][group_map[bname]] = w
        for si in range(segs):
            si2 = (si + 1) % segs
            f = bm.faces.new((rings[-1][si], rings[-1][si2], vc1))
            for lp in f.loops:
                lp[uv_layer].uv = (si / segs, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def build_swept_tube_bmesh(
    points: list[Vector],
    radii: list[float],
    radial_segs: int = 12,
    ventral_ref: Vector = Vector((0.0, -1.0, 0.0)),
    aspect_xy: tuple[float, float] = (1.0, 1.0),
    cap_start: bool = True,
    cap_end: bool = True,
    round_tip: bool = False,
    bone_chain: list[str] | None = None,
    group_map: dict[str, int] | None = None,
) -> bmesh.types.BMesh:
    pts = [Vector(p) for p in points]
    rads = [float(r) for r in radii]
    if round_tip and len(pts) >= 2:
        t_end = (pts[-1] - pts[-2]).normalized()
        r_end = rads[-1]
        pts.append(pts[-1] + t_end * (r_end * 0.45))
        rads.append(r_end * 0.65)
        pts.append(pts[-1] + t_end * (r_end * 0.35))
        rads.append(r_end * 0.25)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    deform = bm.verts.layers.deform.verify() if (bone_chain and group_map) else None
    n_rings = len(pts)

    tangents = []
    for i in range(n_rings):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_rings - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0.0, 0.0, 1.0))
        tangents.append(t)

    rings: list[list[bmesh.types.BMVert]] = []
    prev_up = None
    for i in range(n_rings):
        t = tangents[i]
        if prev_up is None:
            v_proj = ventral_ref - t * ventral_ref.dot(t)
            if v_proj.length < 1e-4:
                alt = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.9 else Vector((1.0, 0.0, 0.0))
                v_proj = alt - t * alt.dot(t)
        else:
            v_proj = prev_up - t * prev_up.dot(t)
            if v_proj.length < 1e-4:
                v_proj = ventral_ref - t * ventral_ref.dot(t)
        v_dir = v_proj.normalized()
        prev_up = v_dir
        side_dir = t.cross(v_dir).normalized()

        weights: list[tuple[int, float]] = []
        if deform is not None and bone_chain and group_map:
            s = i / max(1, n_rings - 1)
            k = len(bone_chain)
            if k == 1:
                weights = [(group_map[bone_chain[0]], 1.0)]
            else:
                scaled = s * (k - 1)
                idx0 = min(k - 2, int(math.floor(scaled)))
                frac = scaled - idx0
                w1 = frac * frac * (3.0 - 2.0 * frac)
                w0 = 1.0 - w1
                weights = [(group_map[bone_chain[idx0]], w0), (group_map[bone_chain[idx0 + 1]], w1)]

        r = rads[i]
        ring = []
        for j in range(radial_segs):
            theta = (j / radial_segs) * math.tau
            offset = side_dir * (math.cos(theta) * r * aspect_xy[0]) + v_dir * (math.sin(theta) * r * aspect_xy[1])
            v = bm.verts.new(pts[i] + offset)
            if deform is not None:
                for gid, w in weights:
                    if w > 1e-4:
                        v[deform][gid] = w
            ring.append(v)
        rings.append(ring)

    for i in range(n_rings - 1):
        r0, r1 = rings[i], rings[i + 1]
        v0, v1 = i / max(1, n_rings - 1), (i + 1) / max(1, n_rings - 1)
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            u0, u1 = j / radial_segs, (j + 1) / radial_segs
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv

    if cap_start and rings:
        c0 = bm.verts.new(pts[0])
        if deform is not None and bone_chain and group_map:
            c0[deform][group_map[bone_chain[0]]] = 1.0
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((rings[0][jn], rings[0][j], c0))
            for lp in f.loops:
                lp[uv_layer].uv = (j / radial_segs, 0.0)

    if cap_end and rings:
        c1 = bm.verts.new(pts[-1])
        if deform is not None and bone_chain and group_map:
            c1[deform][group_map[bone_chain[-1]]] = 1.0
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((rings[-1][j], rings[-1][jn], c1))
            for lp in f.loops:
                lp[uv_layer].uv = (j / radial_segs, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def add_ellipsoid_bmesh(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: Vector,
    segs_u: int = 16,
    segs_v: int = 10,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    rot_m = Euler(rot_euler, "XYZ").to_matrix()
    uv_layer = bm.loops.layers.uv.verify()
    top_v = bm.verts.new(center + rot_m @ Vector((0.0, 0.0, radii.z)))
    bot_v = bm.verts.new(center + rot_m @ Vector((0.0, 0.0, -radii.z)))
    rings = []
    for iv in range(1, segs_v):
        phi = math.pi * (iv / segs_v)
        sp, cp = math.sin(phi), math.cos(phi)
        ring = []
        for iu in range(segs_u):
            theta = math.tau * (iu / segs_u)
            local = Vector((math.cos(theta) * sp * radii.x, math.sin(theta) * sp * radii.y, cp * radii.z))
            ring.append(bm.verts.new(center + rot_m @ local))
        rings.append(ring)

    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        f = bm.faces.new((top_v, rings[0][iu], rings[0][iu2]))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / segs_u, 1.0)
    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        v0, v1 = 1.0 - (iv + 1) / segs_v, 1.0 - (iv + 2) / segs_v
        for iu in range(segs_u):
            iu2 = (iu + 1) % segs_u
            f = bm.faces.new((r0[iu], r1[iu], r1[iu2], r0[iu2]))
            for lp, uv in zip(f.loops, [(iu / segs_u, v0), (iu / segs_u, v1), ((iu + 1) / segs_u, v1), ((iu + 1) / segs_u, v0)]):
                lp[uv_layer].uv = uv
    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        f = bm.faces.new((rings[-1][iu], bot_v, rings[-1][iu2]))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / segs_u, 0.0)


def build_faceted_crystal_bmesh(
    base_pos: Vector,
    dir_vec: Vector,
    length: float,
    radius: float,
    sides: int = 6,
) -> bmesh.types.BMesh:
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    d = dir_vec.normalized()
    up_ref = Vector((0.0, 1.0, 0.0)) if abs(d.y) < 0.85 else Vector((1.0, 0.0, 0.0))
    ax1 = d.cross(up_ref).normalized()
    ax2 = d.cross(ax1).normalized()

    r_pts = [
        (0.0, radius * 0.88),
        (0.18, radius * 1.05),
        (0.72, radius * 0.82),
        (0.92, radius * 0.36),
    ]
    rings = []
    for t_frac, rr in r_pts:
        c = base_pos + d * (length * t_frac)
        ring = []
        for s in range(sides):
            ang = (s / sides) * math.tau
            p = c + (ax1 * math.cos(ang) + ax2 * math.sin(ang)) * rr
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(len(rings) - 1):
        for s in range(sides):
            sn = (s + 1) % sides
            f = bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
            for lp, uv in zip(f.loops, [(s / sides, i / 3), (sn / sides, i / 3), (sn / sides, (i + 1) / 3), (s / sides, (i + 1) / 3)]):
                lp[uv_layer].uv = uv

    v_bot = bm.verts.new(base_pos - d * (radius * 0.15))
    v_tip = bm.verts.new(base_pos + d * length)
    for s in range(sides):
        sn = (s + 1) % sides
        fb = bm.faces.new((rings[0][sn], rings[0][s], v_bot))
        for lp in fb.loops:
            lp[uv_layer].uv = (s / sides, 0.0)
        ft = bm.faces.new((rings[-1][s], rings[-1][sn], v_tip))
        for lp in ft.loops:
            lp[uv_layer].uv = (s / sides, 1.0)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def build_curved_blade_bmesh(
    points: list[Vector],
    widths: list[float],
    thicknesses: list[float],
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    bone_chain: list[str] | None = None,
    group_map: dict[str, int] | None = None,
) -> bmesh.types.BMesh:
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    deform = bm.verts.layers.deform.verify() if (bone_chain and group_map) else None
    n = len(points)
    rings = []
    for i in range(n):
        if i == 0:
            t = (points[1] - points[0]).normalized()
        elif i == n - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        side = t.cross(up_hint)
        if side.length < 1e-4:
            side = t.cross(Vector((1.0, 0.0, 0.0)))
        side.normalize()
        up = side.cross(t).normalized()

        w = widths[i]
        th = thicknesses[i]
        profile = [
            (w * 0.5, 0.0),
            (w * 0.18, th * 0.5),
            (-w * 0.18, th * 0.5),
            (-w * 0.5, 0.0),
            (-w * 0.18, -th * 0.5),
            (w * 0.18, -th * 0.5),
        ]
        weights = []
        if deform is not None and bone_chain and group_map:
            s = i / max(1, n - 1)
            k = len(bone_chain)
            if k == 1:
                weights = [(group_map[bone_chain[0]], 1.0)]
            else:
                sc = s * (k - 1)
                idx0 = min(k - 2, int(math.floor(sc)))
                frac = sc - idx0
                weights = [(group_map[bone_chain[idx0]], 1.0 - frac), (group_map[bone_chain[idx0 + 1]], frac)]

        ring = []
        for px, py in profile:
            v = bm.verts.new(points[i] + side * px + up * py)
            if deform is not None:
                for gid, wt in weights:
                    if wt > 1e-4:
                        v[deform][gid] = wt
            ring.append(v)
        rings.append(ring)

    segs = 6
    for i in range(n - 1):
        v0, v1 = i / max(1, n - 1), (i + 1) / max(1, n - 1)
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
            for lp, uv in zip(f.loops, [(s / segs, v0), (sn / segs, v0), (sn / segs, v1), (s / segs, v1)]):
                lp[uv_layer].uv = uv
    c0 = bm.verts.new(points[0])
    c1 = bm.verts.new(points[-1])
    if deform is not None and bone_chain and group_map:
        c0[deform][group_map[bone_chain[0]]] = 1.0
        c1[deform][group_map[bone_chain[-1]]] = 1.0
    for s in range(segs):
        sn = (s + 1) % segs
        f0 = bm.faces.new((rings[0][sn], rings[0][s], c0))
        for lp in f0.loops:
            lp[uv_layer].uv = (s / segs, 0.0)
        f1 = bm.faces.new((rings[-1][s], rings[-1][sn], c1))
        for lp in f1.loops:
            lp[uv_layer].uv = (s / segs, 1.0)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def create_armature(name: str, bones_spec: list[tuple[str, Vector, Vector, str | None]]) -> tuple[bpy.types.Object, dict[str, int]]:
    arm_data = bpy.data.armatures.new(name + "_ArmData")
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    edit_bones = {}
    for bname, head, tail, parent_name in bones_spec:
        eb = arm_data.edit_bones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + Vector((0.0, 0.0, 0.1))
        if parent_name and parent_name in edit_bones:
            eb.parent = edit_bones[parent_name]
            eb.use_connect = False
        edit_bones[bname] = eb

    bpy.ops.object.mode_set(mode="OBJECT")
    group_map = {bname: idx for idx, (bname, _, _, _) in enumerate(bones_spec)}
    return arm_obj, group_map


def create_weighted_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    arm_obj: bpy.types.Object,
    bones_spec: list[tuple[str, Vector, Vector, str | None]],
    smooth: bool = True,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = smooth
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    for bname, _, _, _ in bones_spec:
        obj.vertex_groups.new(name=bname)
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    return obj


def build_skinned_outline_shell(
    source_obj: bpy.types.Object,
    outline_name: str,
    thickness: float,
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    out_obj = source_obj.copy()
    out_obj.name = outline_name
    out_obj.data = source_obj.data.copy()
    out_obj.data.name = outline_name + "_Mesh"
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = source_obj.parent

    bm = bmesh.new()
    bm.from_mesh(out_obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()

    bm_smooth = bm.copy()
    bmesh.ops.remove_doubles(bm_smooth, verts=list(bm_smooth.verts), dist=1e-4)
    bm_smooth.normal_update()

    kd = KDTree(len(bm_smooth.verts))
    smooth_norms = []
    for i, sv in enumerate(bm_smooth.verts):
        kd.insert(sv.co, i)
        smooth_norms.append(sv.normal.copy())
    kd.balance()
    bm_smooth.free()

    for v in bm.verts:
        _, idx, dist = kd.find(v.co)
        n = smooth_norms[idx] if (dist < 1e-3 and smooth_norms[idx].length > 1e-6) else v.normal
        if n.length > 1e-6:
            v.co = v.co + n.normalized() * thickness

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(out_obj.data)
    bm.free()

    for poly in out_obj.data.polygons:
        poly.use_smooth = True
    out_obj.data.materials.clear()
    out_obj.data.materials.append(outline_mat)
    return out_obj


def add_outlines_to_monster(
    mesh_objs: list[bpy.types.Object],
    ink_mat: bpy.types.Material,
    outline_thickness: float,
    skip_keywords: tuple[str, ...] = ("Eye", "Core", "Fang", "ClawTip"),
    half_keywords: tuple[str, ...] = ("Horn", "Crystal", "Spire", "Feather", "Tail", "Ear", "Stalk", "Claw", "Leg", "Sword", "Beak"),
) -> list[bpy.types.Object]:
    outlines = []
    for obj in mesh_objs:
        if any(k.lower() in obj.name.lower() for k in skip_keywords):
            continue
        t = outline_thickness * (0.55 if any(k.lower() in obj.name.lower() for k in half_keywords) else 1.0)
        out_obj = build_skinned_outline_shell(obj, obj.name + "_Outline", t, ink_mat)
        outlines.append(out_obj)
    return outlines


def normalize_monster_to_ground(arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> float:
    bpy.context.view_layer.update()
    mn_z = min(v.co.z for o in mesh_objs if o.type == "MESH" for v in o.data.vertices)
    mx_z = max(v.co.z for o in mesh_objs if o.type == "MESH" for v in o.data.vertices)
    if abs(mn_z) > 1e-5:
        dz = -mn_z
        for o in mesh_objs:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += dz
                o.data.update()
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.mode_set(mode="EDIT")
        for eb in arm_obj.data.edit_bones:
            eb.head.z += dz
            eb.tail.z += dz
        bpy.ops.object.mode_set(mode="OBJECT")
        mx_z += dz
    return mx_z


def bake_idle_action(arm_obj: bpy.types.Object, pose_fn) -> bpy.types.Action:
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start = 0
    sc.frame_end = N_FRAMES

    act = bpy.data.actions.new("Idle")
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    for f in range(0, N_FRAMES + 1, 2):
        phase = math.tau * (f / float(N_FRAMES))
        pose_fn(arm_obj.pose.bones, phase, f)

    for fc in act.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"

    bpy.ops.object.mode_set(mode="OBJECT")
    return act


def export_monster_glb(filepath: Path, arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> int:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_def_bones=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )
    size_bytes = filepath.stat().st_size
    tris = sum(len(o.data.polygons) for o in mesh_objs if o.type == "MESH" and "_Outline" not in o.name)
    print(f"[EXPORT] {filepath.name}: {size_bytes / 1024:.1f} KB ({size_bytes} B), body_faces={tris}", flush=True)
    if size_bytes > MAX_BYTES:
        raise RuntimeError(f"{filepath.name} exceeds 450 KB cap ({size_bytes} > {MAX_BYTES})")
    return size_bytes


# ---------------------------------------------------------------------------
# 1. RED BUFF: MAGMA TITAN (Hỏa Viêm Cự Thú)
# ---------------------------------------------------------------------------
def build_red_buff_magma_titan() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("MagmaTitan_Outline")
    mat_obsidian = make_anime_mat(
        "Magma_Obsidian",
        "#251d2b",
        roughness=0.83,
        metallic=0.05,
        specular=0.14,
        albedo_tex=tex_vertical_gradient("Magma_Obsidian_Tex", "#18131d", "#2c2234", "#463752", noise_amp=0.03, seed=1),
    )
    mat_basalt = make_anime_mat(
        "Magma_Basalt",
        "#4b3230",
        roughness=0.86,
        metallic=0.0,
        specular=0.11,
        albedo_tex=tex_vertical_gradient("Magma_Basalt_Tex", "#2e1e1e", "#4b3230", "#6b433d", noise_amp=0.03, seed=2),
    )
    lava_tex = tex_cracked_lava("Magma_Lava_Tex", crust_hex="#7c2d12", crack_hex="#fb923c", hot_hex="#fef08a", seed=3)
    mat_lava = make_anime_mat(
        "Magma_Core",
        "#fb923c",
        roughness=0.79,
        metallic=0.0,
        specular=0.12,
        albedo_tex=lava_tex,
        emissive_tex=lava_tex,
        emissive_strength=2.8,
    )
    mat_horn = make_anime_mat(
        "Magma_Horn",
        "#9a3412",
        roughness=0.80,
        metallic=0.02,
        specular=0.14,
        albedo_tex=tex_vertical_gradient("Magma_Horn_Tex", "#261619", "#c2410c", "#fde047", noise_amp=0.02, seed=4),
    )
    mat_eye = make_anime_mat(
        "Magma_Eye",
        "#fef08a",
        roughness=0.78,
        metallic=0.0,
        specular=0.14,
        emissive_hex="#fde047",
        emissive_strength=3.8,
    )

    bones_spec = [
        ("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), None),
        ("Pelvis", (0.0, 0.0, 0.92), (0.0, 0.0, 1.18), "Root"),
        ("Spine", (0.0, 0.0, 1.18), (0.0, -0.04, 1.52), "Pelvis"),
        ("Chest", (0.0, -0.04, 1.52), (0.0, -0.10, 2.02), "Spine"),
        ("Neck", (0.0, -0.12, 2.02), (0.0, -0.22, 2.18), "Chest"),
        ("Head", (0.0, -0.22, 2.18), (0.0, -0.34, 2.48), "Neck"),
        ("Shoulder_L", (-0.42, -0.06, 1.92), (-0.78, -0.08, 1.92), "Chest"),
        ("UpperArm_L", (-0.78, -0.08, 1.92), (-0.96, -0.14, 1.38), "Shoulder_L"),
        ("Forearm_L", (-0.96, -0.14, 1.38), (-1.04, -0.30, 0.88), "UpperArm_L"),
        ("Hand_L", (-1.04, -0.30, 0.88), (-1.06, -0.38, 0.62), "Forearm_L"),
        ("Shoulder_R", (0.42, -0.06, 1.92), (0.78, -0.08, 1.92), "Chest"),
        ("UpperArm_R", (0.78, -0.08, 1.92), (0.96, -0.14, 1.38), "Shoulder_R"),
        ("Forearm_R", (0.96, -0.14, 1.38), (1.04, -0.30, 0.88), "UpperArm_R"),
        ("Hand_R", (1.04, -0.30, 0.88), (1.06, -0.38, 0.62), "Forearm_R"),
        ("Thigh_L", (-0.36, 0.04, 0.94), (-0.44, -0.06, 0.50), "Pelvis"),
        ("Shin_L", (-0.44, -0.06, 0.50), (-0.44, 0.08, 0.14), "Thigh_L"),
        ("Foot_L", (-0.44, 0.08, 0.14), (-0.44, -0.24, 0.04), "Shin_L"),
        ("Thigh_R", (0.36, 0.04, 0.94), (0.44, -0.06, 0.50), "Pelvis"),
        ("Shin_R", (0.44, -0.06, 0.50), (0.44, 0.08, 0.14), "Thigh_R"),
        ("Foot_R", (0.44, 0.08, 0.14), (0.44, -0.24, 0.04), "Shin_R"),
    ]
    arm_obj, gmap = create_armature("MagmaTitan_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []

    # 1. Sculpted Muscular Gorilla Torso
    torso_rings = [
        {"center": (0.0, 0.04, 0.86), "rx": 0.44, "ry": 0.34, "weights": [("Pelvis", 1.0)]},
        {"center": (0.0, 0.02, 1.08), "rx": 0.48, "ry": 0.38, "weights": [("Pelvis", 0.65), ("Spine", 0.35)]},
        {"center": (0.0, -0.02, 1.32), "rx": 0.56, "ry": 0.44, "ridge_amp": 0.04, "ridge_freq": 6, "weights": [("Spine", 0.7), ("Chest", 0.3)]},
        {"center": (0.0, -0.07, 1.62), "rx": 0.74, "ry": 0.52, "ridge_amp": 0.05, "ridge_freq": 6, "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.10, 1.88), "rx": 0.82, "ry": 0.50, "ridge_amp": 0.04, "ridge_freq": 4, "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.08, 2.08), "rx": 0.52, "ry": 0.38, "weights": [("Chest", 0.85), ("Neck", 0.15)]},
    ]
    bm_torso = build_lofted_bmesh(torso_rings, segs=18, group_map=gmap)
    mesh_objs.append(create_weighted_mesh_obj("Titan_Torso", bm_torso, mat_basalt, arm_obj, bones_spec))

    # 2. Parted Obsidian Chest & Back Armor Plates (leaving sternum wide open for glowing core!)
    bm_armor = bmesh.new()
    for sgn in (-1.0, 1.0):
        pec_rings = [
            {"center": (sgn * 0.38, -0.44, 1.56), "rx": 0.22, "ry": 0.12, "rot_euler": (0.18, 0.0, sgn * -0.42)},
            {"center": (sgn * 0.48, -0.46, 1.76), "rx": 0.28, "ry": 0.15, "rot_euler": (0.08, 0.0, sgn * -0.38)},
            {"center": (sgn * 0.52, -0.40, 1.96), "rx": 0.26, "ry": 0.14, "rot_euler": (-0.12, 0.0, sgn * -0.30)},
        ]
        append_bm(bm_armor, build_lofted_bmesh(pec_rings, segs=10))
        back_rings = [
            {"center": (sgn * 0.28, 0.34, 1.48), "rx": 0.22, "ry": 0.12},
            {"center": (sgn * 0.38, 0.38, 1.78), "rx": 0.30, "ry": 0.16},
            {"center": (sgn * 0.32, 0.30, 2.02), "rx": 0.22, "ry": 0.12},
        ]
        append_bm(bm_armor, build_lofted_bmesh(back_rings, segs=10))
    for kz, ky, kr in [(1.46, 0.44, 0.10), (1.72, 0.48, 0.13), (1.96, 0.40, 0.11)]:
        append_bm(bm_armor, build_faceted_crystal_bmesh(Vector((0.0, ky, kz)), Vector((0.0, 0.6, 0.8)), kr * 3.4, kr, sides=5))
    mesh_objs.append(create_mesh_obj("Titan_ObsidianArmor", bm_armor, mat_obsidian, arm_obj, "Chest"))

    # 3. Bold Glowing Molten Chest Core & 4 Pairs of Proud Lava Ribs
    bm_core = bmesh.new()
    add_ellipsoid_bmesh(bm_core, Vector((0.0, -0.52, 1.74)), Vector((0.26, 0.19, 0.28)), segs_u=16, segs_v=10)
    # Central magma sternum seam down to belly
    sternum_pts = [Vector((0.0, -0.54, 1.56)), Vector((0.0, -0.46, 1.32)), Vector((0.0, -0.38, 1.12))]
    append_bm(bm_core, build_swept_tube_bmesh(sternum_pts, [0.11, 0.09, 0.07], radial_segs=10, round_tip=True))
    for ri in range(4):
        rz = 1.16 + ri * 0.145
        rw = 0.50 + ri * 0.06
        fy = -0.43 - ri * 0.03
        for sgn in (-1.0, 1.0):
            rib_pts = [
                Vector((sgn * 0.08, fy, rz + 0.04)),
                Vector((sgn * (rw * 0.72), fy + 0.08, rz + 0.02)),
                Vector((sgn * (rw * 1.06), -0.14, rz)),
                Vector((sgn * (rw * 0.90), 0.20, rz + 0.04)),
            ]
            append_bm(bm_core, build_swept_tube_bmesh(rib_pts, [0.052, 0.062, 0.054, 0.035], radial_segs=8, round_tip=True))
    mesh_objs.append(create_mesh_obj("Titan_MagmaCore", bm_core, mat_lava, arm_obj, "Chest"))

    # 4. Spiked Lava Pauldrons
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bm_p = bmesh.new()
        p_rings = [
            {"center": (sgn * 0.64, -0.06, 1.78), "rx": 0.26, "ry": 0.30, "rot_euler": (0.0, sgn * 0.3, 0.0)},
            {"center": (sgn * 0.80, -0.06, 1.98), "rx": 0.38, "ry": 0.38, "ridge_amp": 0.08, "ridge_freq": 6, "rot_euler": (0.0, sgn * 0.45, 0.0)},
            {"center": (sgn * 0.92, -0.06, 2.12), "rx": 0.24, "ry": 0.26, "rot_euler": (0.0, sgn * 0.55, 0.0)},
        ]
        append_bm(bm_p, build_lofted_bmesh(p_rings, segs=12))
        for ang, ln in [(-0.2, 0.46), (0.35, 0.52), (0.9, 0.38)]:
            sp_base = Vector((sgn * 0.82, -0.06 + math.sin(ang) * 0.12, 2.06))
            sp_dir = Vector((sgn * 0.72, math.sin(ang) * 0.35, 0.78))
            append_bm(bm_p, build_faceted_crystal_bmesh(sp_base, sp_dir, ln, 0.11, sides=5))
        mesh_objs.append(create_mesh_obj(f"Titan_Pauldron_{side}", bm_p, mat_obsidian, arm_obj, f"Shoulder_{side}"))

        bm_plava = bmesh.new()
        add_ellipsoid_bmesh(bm_plava, Vector((sgn * 0.76, -0.14, 1.88)), Vector((0.26, 0.26, 0.15)), segs_u=12, segs_v=8)
        mesh_objs.append(create_mesh_obj(f"Titan_PauldronLava_{side}", bm_plava, mat_lava, arm_obj, f"Shoulder_{side}"))

    # 5. Fierce Horned Volcanic Helm + Blazing Yellow Eyes
    bm_head = bmesh.new()
    h_rings = [
        {"center": (0.0, -0.22, 2.04), "rx": 0.24, "ry": 0.22},
        {"center": (0.0, -0.32, 2.22), "rx": 0.27, "ry": 0.28, "ridge_amp": 0.05, "ridge_freq": 6},
        {"center": (0.0, -0.30, 2.42), "rx": 0.28, "ry": 0.26, "ridge_amp": 0.06, "ridge_freq": 8},
        {"center": (0.0, -0.26, 2.56), "rx": 0.18, "ry": 0.18},
    ]
    append_bm(bm_head, build_lofted_bmesh(h_rings, segs=14))
    jaw_rings = [
        {"center": (0.0, -0.44, 2.10), "rx": 0.22, "ry": 0.16},
        {"center": (0.0, -0.48, 2.22), "rx": 0.24, "ry": 0.18},
    ]
    append_bm(bm_head, build_lofted_bmesh(jaw_rings, segs=10))
    for sgn in (-1.0, 1.0):
        brow_pts = [Vector((sgn * 0.04, -0.58, 2.34)), Vector((sgn * 0.16, -0.54, 2.39)), Vector((sgn * 0.27, -0.44, 2.43))]
        append_bm(bm_head, build_swept_tube_bmesh(brow_pts, [0.045, 0.055, 0.040], radial_segs=8, round_tip=True))
    mesh_objs.append(create_mesh_obj("Titan_HeadHelm", bm_head, mat_obsidian, arm_obj, "Head"))

    bm_horns = bmesh.new()
    for sgn in (-1.0, 1.0):
        horn_pts = [
            Vector((sgn * 0.20, -0.28, 2.42)),
            Vector((sgn * 0.42, -0.32, 2.52)),
            Vector((sgn * 0.56, -0.42, 2.70)),
            Vector((sgn * 0.50, -0.54, 2.90)),
        ]
        append_bm(bm_horns, build_swept_tube_bmesh(horn_pts, [0.10, 0.082, 0.052, 0.016], radial_segs=8, round_tip=True))
    mesh_objs.append(create_mesh_obj("Titan_Horns", bm_horns, mat_horn, arm_obj, "Head"))

    bm_eyes = bmesh.new()
    for sgn in (-1.0, 1.0):
        add_ellipsoid_bmesh(
            bm_eyes,
            Vector((sgn * 0.11, -0.56, 2.30)),
            Vector((0.068, 0.042, 0.040)),
            segs_u=10,
            segs_v=6,
            rot_euler=(0.0, sgn * 0.24, sgn * -0.18),
        )
    mesh_objs.append(create_mesh_obj("Titan_Eyes", bm_eyes, mat_eye, arm_obj, "Head"))

    # 6. Heavy Gorilla Arms & Magma Gauntlets
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        arm_pts = [
            Vector((sgn * 0.72, -0.08, 1.88)),
            Vector((sgn * 0.88, -0.10, 1.62)),
            Vector((sgn * 0.96, -0.14, 1.38)),
            Vector((sgn * 1.02, -0.22, 1.12)),
            Vector((sgn * 1.05, -0.30, 0.88)),
        ]
        bm_arm = build_swept_tube_bmesh(
            arm_pts,
            [0.24, 0.26, 0.22, 0.25, 0.27],
            radial_segs=12,
            bone_chain=[f"UpperArm_{side}", f"Forearm_{side}"],
            group_map=gmap,
        )
        mesh_objs.append(create_weighted_mesh_obj(f"Titan_Arm_{side}", bm_arm, mat_basalt, arm_obj, bones_spec))

        bm_fist = bmesh.new()
        f_rings = [
            {"center": (sgn * 1.05, -0.30, 0.96), "rx": 0.28, "ry": 0.26, "ridge_amp": 0.06, "ridge_freq": 6},
            {"center": (sgn * 1.07, -0.35, 0.76), "rx": 0.32, "ry": 0.30, "ridge_amp": 0.07, "ridge_freq": 6},
            {"center": (sgn * 1.05, -0.37, 0.56), "rx": 0.24, "ry": 0.24},
        ]
        append_bm(bm_fist, build_lofted_bmesh(f_rings, segs=12))
        for fi in range(4):
            fy = -0.46 + fi * 0.095
            f_pts = [
                Vector((sgn * 1.14, fy, 0.60)),
                Vector((sgn * 1.08, fy - 0.04, 0.46)),
                Vector((sgn * 0.92, fy - 0.02, 0.48)),
            ]
            append_bm(bm_fist, build_swept_tube_bmesh(f_pts, [0.068, 0.062, 0.052], radial_segs=8, round_tip=True))
        mesh_objs.append(create_mesh_obj(f"Titan_Gauntlet_{side}", bm_fist, mat_obsidian, arm_obj, f"Hand_{side}"))

        bm_k = bmesh.new()
        add_ellipsoid_bmesh(bm_k, Vector((sgn * 1.20, -0.42, 0.74)), Vector((0.15, 0.22, 0.16)), segs_u=10, segs_v=6)
        mesh_objs.append(create_mesh_obj(f"Titan_GauntletLava_{side}", bm_k, mat_lava, arm_obj, f"Hand_{side}"))

    # 7. Thick Basalt Legs, Armored Knees & Sculpted Toed Feet
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        leg_pts = [
            Vector((sgn * 0.36, 0.04, 0.96)),
            Vector((sgn * 0.42, -0.02, 0.70)),
            Vector((sgn * 0.44, -0.06, 0.50)),
            Vector((sgn * 0.44, 0.02, 0.30)),
            Vector((sgn * 0.44, 0.06, 0.12)),
        ]
        bm_leg = build_swept_tube_bmesh(
            leg_pts,
            [0.28, 0.25, 0.22, 0.24, 0.20],
            radial_segs=12,
            bone_chain=[f"Thigh_{side}", f"Shin_{side}"],
            group_map=gmap,
        )
        mesh_objs.append(create_weighted_mesh_obj(f"Titan_Leg_{side}", bm_leg, mat_basalt, arm_obj, bones_spec))

        bm_knee = bmesh.new()
        k_rings = [
            {"center": (sgn * 0.44, -0.24, 0.42), "rx": 0.16, "ry": 0.10},
            {"center": (sgn * 0.44, -0.28, 0.54), "rx": 0.19, "ry": 0.12},
            {"center": (sgn * 0.44, -0.22, 0.64), "rx": 0.14, "ry": 0.09},
        ]
        append_bm(bm_knee, build_lofted_bmesh(k_rings, segs=10))
        mesh_objs.append(create_mesh_obj(f"Titan_KneeArmor_{side}", bm_knee, mat_obsidian, arm_obj, f"Thigh_{side}"))

        bm_foot = bmesh.new()
        ft_rings = [
            {"center": (sgn * 0.44, -0.04, 0.01), "rx": 0.23, "ry": 0.28},
            {"center": (sgn * 0.44, -0.02, 0.12), "rx": 0.21, "ry": 0.24},
            {"center": (sgn * 0.44, 0.04, 0.20), "rx": 0.17, "ry": 0.18},
        ]
        append_bm(bm_foot, build_lofted_bmesh(ft_rings, segs=12))
        for ti in (-1, 0, 1):
            tx = sgn * 0.44 + ti * 0.12
            toe_pts = [Vector((tx, -0.22, 0.08)), Vector((tx + ti * 0.02, -0.36, 0.05)), Vector((tx + ti * 0.03, -0.44, 0.03))]
            append_bm(bm_foot, build_swept_tube_bmesh(toe_pts, [0.068, 0.058, 0.040], radial_segs=8, round_tip=True))
        mesh_objs.append(create_mesh_obj(f"Titan_Foot_{side}", bm_foot, mat_obsidian, arm_obj, f"Foot_{side}"))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(mesh_objs, ink_mat, total_h * OUTLINE_SCALE)
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        heave = math.sin(ph)
        pump = math.sin(ph * 2.0)
        p["Pelvis"].location = Vector((0.0, 0.0, heave * 0.028))
        p["Spine"].rotation_euler = Euler((heave * 0.05, 0.0, 0.0), "XYZ")
        p["Chest"].rotation_euler = Euler((-0.04 + heave * 0.08, 0.0, math.sin(ph) * 0.03), "XYZ")
        p["Head"].rotation_euler = Euler((-heave * 0.06, 0.0, math.sin(ph) * 0.09), "XYZ")
        p["Shoulder_L"].rotation_euler = Euler((0.0, -heave * 0.07, 0.0), "XYZ")
        p["Shoulder_R"].rotation_euler = Euler((0.0, heave * 0.07, 0.0), "XYZ")
        p["UpperArm_L"].rotation_euler = Euler((-0.12 + math.sin(ph) * 0.10, -0.06, 0.0), "XYZ")
        p["Forearm_L"].rotation_euler = Euler((-0.24 - math.sin(ph) * 0.16, 0.0, 0.0), "XYZ")
        p["Hand_L"].rotation_euler = Euler((pump * 0.10, 0.0, 0.0), "XYZ")
        p["UpperArm_R"].rotation_euler = Euler((-0.12 - math.sin(ph) * 0.10, 0.06, 0.0), "XYZ")
        p["Forearm_R"].rotation_euler = Euler((-0.24 + math.sin(ph) * 0.16, 0.0, 0.0), "XYZ")
        p["Hand_R"].rotation_euler = Euler((-pump * 0.10, 0.0, 0.0), "XYZ")
        p["Thigh_L"].rotation_euler = Euler((-heave * 0.05, 0.0, 0.0), "XYZ")
        p["Shin_L"].rotation_euler = Euler((heave * 0.05, 0.0, 0.0), "XYZ")
        p["Thigh_R"].rotation_euler = Euler((-heave * 0.05, 0.0, 0.0), "XYZ")
        p["Shin_R"].rotation_euler = Euler((heave * 0.05, 0.0, 0.0), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_red_buff_magma_titan.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 2. BLUE BUFF: FROST-SEA LEVIATHAN (Băng Long Cổ Thú)
# ---------------------------------------------------------------------------
def build_blue_buff_frost_leviathan() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("FrostLeviathan_Outline")
    mat_sapphire = make_anime_mat(
        "Frost_Sapphire",
        "#1d4ed8",
        roughness=0.80,
        metallic=0.04,
        specular=0.15,
        albedo_tex=tex_vertical_gradient("Frost_Sapphire_Tex", "#0f172a", "#1d4ed8", "#38bdf8", noise_amp=0.02, seed=5),
    )
    mat_armor = make_anime_mat(
        "Frost_Armor",
        "#0f172a",
        roughness=0.79,
        metallic=0.06,
        specular=0.16,
        albedo_tex=tex_vertical_gradient("Frost_Armor_Tex", "#0b1120", "#1e3a8a", "#60a5fa", noise_amp=0.02, seed=6),
    )
    runic_tex = tex_runic_scales("Frost_Runic_Tex", base_hex="#38bdf8", dark_hex="#0c4a6e", rune_hex="#cffafe")
    mat_belly = make_anime_mat(
        "Frost_RunicBelly",
        "#67e8f9",
        roughness=0.78,
        metallic=0.0,
        specular=0.14,
        albedo_tex=runic_tex,
        emissive_tex=runic_tex,
        emissive_strength=1.8,
    )
    ice_tex = tex_vertical_gradient("Frost_Ice_Tex", "#0284c7", "#7dd3fc", "#f0f9ff", noise_amp=0.015, seed=7)
    mat_ice = make_anime_mat(
        "Frost_IceCrystal",
        "#bae6fd",
        roughness=0.78,
        metallic=0.02,
        specular=0.16,
        albedo_tex=ice_tex,
        emissive_hex="#38bdf8",
        emissive_strength=0.75,
    )
    mat_eye = make_anime_mat(
        "Frost_Eye",
        "#67e8f9",
        roughness=0.78,
        metallic=0.0,
        specular=0.14,
        emissive_hex="#22d3ee",
        emissive_strength=3.8,
    )
    mat_vortex = make_anime_mat(
        "Frost_VortexBase",
        "#38bdf8",
        roughness=0.80,
        metallic=0.0,
        specular=0.12,
        albedo_tex=tex_runic_scales("Frost_Vortex_Tex", "#38bdf8", "#0f172a", "#bae6fd"),
        emissive_hex="#0ea5e9",
        emissive_strength=1.2,
    )

    # Dynamic S-curved hovering sea-dragon guardian (body Z >= 0.45, rune pedestal Z=0..0.12)
    bones_spec = [
        ("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.30), None),
        ("Body_Core", (0.0, 0.22, 0.72), (0.0, -0.04, 1.24), "Root"),
        ("Chest", (0.0, -0.04, 1.24), (0.0, -0.32, 1.66), "Body_Core"),
        ("Neck", (0.0, -0.32, 1.66), (0.0, -0.38, 1.98), "Chest"),
        ("Head", (0.0, -0.38, 1.98), (0.0, -0.78, 2.02), "Neck"),
        ("Wing_L", (-0.34, -0.22, 1.48), (-1.28, 0.16, 1.72), "Chest"),
        ("Wing_R", (0.34, -0.22, 1.48), (1.28, 0.16, 1.72), "Chest"),
        ("Tail_1", (0.0, 0.22, 0.72), (0.0, 0.68, 0.62), "Body_Core"),
        ("Tail_2", (0.0, 0.68, 0.62), (0.0, 1.18, 0.88), "Tail_1"),
        ("Tail_Fluke", (0.0, 1.18, 0.88), (0.0, 1.64, 1.18), "Tail_2"),
    ]
    arm_obj, gmap = create_armature("FrostLeviathan_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []

    # 1. Grounded Icy Rune Vortex Ring at Z=0..0.10
    bm_ring = bmesh.new()
    uv_l = bm_ring.loops.layers.uv.verify()
    n_seg = 28
    r_in, r_out = [], []
    for i in range(n_seg):
        a = (i / n_seg) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        w = 0.02 * math.sin(a * 4.0)
        r_in.append(bm_ring.verts.new((ca * 0.50, sa * 0.50 + 0.15, 0.03 + w)))
        r_out.append(bm_ring.verts.new((ca * 0.90, sa * 0.90 + 0.15, 0.00)))
    for i in range(n_seg):
        in2 = (i + 1) % n_seg
        f = bm_ring.faces.new((r_in[i], r_out[i], r_out[in2], r_in[in2]))
        for lp, uv in zip(f.loops, [(i / n_seg, 0.2), (i / n_seg, 0.9), (in2 / n_seg, 0.9), (in2 / n_seg, 0.2)]):
            lp[uv_l].uv = uv
    for k in range(4):
        ka = k * math.pi * 0.5 + 0.4
        append_bm(
            bm_ring,
            build_faceted_crystal_bmesh(
                Vector((math.cos(ka) * 0.72, math.sin(ka) * 0.72 + 0.15, 0.01)),
                Vector((math.cos(ka) * 0.3, math.sin(ka) * 0.3, 0.9)),
                0.20,
                0.068,
                sides=5,
            ),
        )
    mesh_objs.append(create_mesh_obj("Leviathan_FrostRing", bm_ring, mat_vortex, arm_obj, "Root"))

    # 2. Dramatic S-Curved Sea-Dragon Body & Rising Tail
    body_pts = [
        Vector((0.0, 1.24, 0.92)),
        Vector((0.0, 0.94, 0.70)),
        Vector((0.0, 0.58, 0.58)),
        Vector((0.0, 0.20, 0.72)),
        Vector((0.0, -0.08, 1.12)),
        Vector((0.0, -0.32, 1.54)),
        Vector((0.0, -0.36, 1.84)),
        Vector((0.0, -0.44, 2.02)),
    ]
    body_rads = [0.10, 0.16, 0.23, 0.32, 0.38, 0.36, 0.25, 0.22]
    bm_body = build_swept_tube_bmesh(
        body_pts,
        body_rads,
        radial_segs=16,
        aspect_xy=(1.12, 0.92),
        bone_chain=["Tail_2", "Tail_1", "Body_Core", "Chest", "Neck", "Head"],
        group_map=gmap,
    )
    mesh_objs.append(create_weighted_mesh_obj("Leviathan_Body", bm_body, mat_sapphire, arm_obj, bones_spec))

    # 3. Prominent Luminous Cyan Runic Belly Plates along Chest & Throat
    bm_belly = bmesh.new()
    belly_rings = [
        {"center": (0.0, 0.08, 0.68), "rx": 0.20, "ry": 0.12, "rot_euler": (0.85, 0.0, 0.0), "weights": [("Tail_1", 0.5), ("Body_Core", 0.5)]},
        {"center": (0.0, -0.24, 0.98), "rx": 0.30, "ry": 0.15, "rot_euler": (0.55, 0.0, 0.0), "weights": [("Body_Core", 0.8), ("Chest", 0.2)]},
        {"center": (0.0, -0.48, 1.38), "rx": 0.35, "ry": 0.16, "rot_euler": (0.42, 0.0, 0.0), "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.54, 1.68), "rx": 0.26, "ry": 0.14, "rot_euler": (0.28, 0.0, 0.0), "weights": [("Chest", 0.5), ("Neck", 0.5)]},
        {"center": (0.0, -0.52, 1.90), "rx": 0.17, "ry": 0.10, "rot_euler": (0.25, 0.0, 0.0), "weights": [("Neck", 1.0)]},
    ]
    append_bm(bm_belly, build_lofted_bmesh(belly_rings, segs=12, group_map=gmap))
    mesh_objs.append(create_weighted_mesh_obj("Leviathan_RunicBelly", bm_belly, mat_belly, arm_obj, bones_spec))

    # 4. Fierce Armored Dragon Brow, Snout, Cheek Fins & Glowing Cyan Eyes
    bm_head = bmesh.new()
    h_rings = [
        {"center": (0.0, -0.38, 2.02), "rx": 0.23, "ry": 0.20, "rot_euler": (1.42, 0.0, 0.0)},
        {"center": (0.0, -0.58, 2.04), "rx": 0.25, "ry": 0.21, "rot_euler": (1.48, 0.0, 0.0), "ridge_amp": 0.06, "ridge_freq": 6},
        {"center": (0.0, -0.82, 1.98), "rx": 0.15, "ry": 0.13, "rot_euler": (1.56, 0.0, 0.0)},
        {"center": (0.0, -1.00, 1.94), "rx": 0.08, "ry": 0.07, "rot_euler": (1.60, 0.0, 0.0)},
    ]
    append_bm(bm_head, build_lofted_bmesh(h_rings, segs=14))
    for sgn in (-1.0, 1.0):
        brow_pts = [Vector((sgn * 0.04, -0.84, 2.10)), Vector((sgn * 0.20, -0.60, 2.20)), Vector((sgn * 0.36, -0.18, 2.34))]
        append_bm(bm_head, build_swept_tube_bmesh(brow_pts, [0.048, 0.075, 0.022], radial_segs=8, round_tip=True))
        cheek_pts = [Vector((sgn * 0.22, -0.60, 1.96)), Vector((sgn * 0.40, -0.36, 2.00)), Vector((sgn * 0.48, -0.06, 2.06))]
        append_bm(bm_head, build_swept_tube_bmesh(cheek_pts, [0.048, 0.055, 0.016], radial_segs=7, round_tip=True))
    mesh_objs.append(create_mesh_obj("Leviathan_HeadArmor", bm_head, mat_armor, arm_obj, "Head"))

    bm_eyes = bmesh.new()
    for sgn in (-1.0, 1.0):
        add_ellipsoid_bmesh(
            bm_eyes,
            Vector((sgn * 0.16, -0.72, 2.06)),
            Vector((0.058, 0.048, 0.036)),
            segs_u=10,
            segs_v=6,
            rot_euler=(0.0, sgn * 0.18, sgn * -0.45),
        )
    mesh_objs.append(create_mesh_obj("Leviathan_Eyes", bm_eyes, mat_eye, arm_obj, "Head"))

    # 5. Five Prominent Faceted Crystalline Ice Spires Along Dorsal Ridge
    spire_defs = [
        (Vector((0.0, -0.38, 2.16)), Vector((0.0, 0.25, 0.96)), 0.48, 0.10, "Head"),
        (Vector((0.0, -0.18, 1.88)), Vector((0.0, 0.48, 0.88)), 0.64, 0.13, "Neck"),
        (Vector((0.0, -0.04, 1.56)), Vector((0.0, 0.62, 0.78)), 0.72, 0.14, "Chest"),
        (Vector((0.0, 0.14, 1.18)), Vector((0.0, 0.76, 0.65)), 0.60, 0.12, "Body_Core"),
        (Vector((0.0, 0.42, 0.80)), Vector((0.0, 0.62, 0.78)), 0.50, 0.11, "Tail_1"),
    ]
    for idx, (pos, dvec, ln, rad, bname) in enumerate(spire_defs):
        bm_sp = build_faceted_crystal_bmesh(pos, dvec, ln, rad, sides=6)
        mesh_objs.append(create_mesh_obj(f"Leviathan_IceSpire_{idx}", bm_sp, mat_ice, arm_obj, bname, smooth=False))

    # 6. Sweeping Sculpted Manta-Dragon Pectoral Wing-Fins
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bm_w = bmesh.new()
        for fi, (fy, fz, fl, fw) in enumerate([(-0.22, 1.48, 1.18, 0.42), (-0.06, 1.38, 0.94, 0.34)]):
            w_pts = [
                Vector((sgn * 0.32, fy, fz)),
                Vector((sgn * (0.32 + fl * 0.36), fy + 0.08, fz + 0.16)),
                Vector((sgn * (0.32 + fl * 0.74), fy + 0.28, fz + 0.26)),
                Vector((sgn * (0.32 + fl), fy + 0.46, fz + 0.12)),
            ]
            append_bm(
                bm_w,
                build_curved_blade_bmesh(
                    w_pts,
                    [fw * 0.85, fw * 1.1, fw * 0.8, 0.06],
                    [0.09, 0.07, 0.045, 0.018],
                    up_hint=Vector((0.0, 0.0, 1.0)),
                ),
            )
        rib_pts = [
            Vector((sgn * 0.32, -0.30, 1.50)),
            Vector((sgn * 0.76, -0.18, 1.66)),
            Vector((sgn * 1.20, 0.08, 1.76)),
            Vector((sgn * 1.50, 0.30, 1.62)),
        ]
        append_bm(bm_w, build_swept_tube_bmesh(rib_pts, [0.075, 0.062, 0.044, 0.016], radial_segs=8, round_tip=True))
        mesh_objs.append(create_mesh_obj(f"Leviathan_WingFin_{side}", bm_w, mat_ice, arm_obj, f"Wing_{side}"))

    # 7. Wide Swept Bifurcated Tail Fluke
    bm_fluke = bmesh.new()
    for sgn in (-1.0, 1.0):
        fluke_pts = [
            Vector((0.0, 1.22, 0.90)),
            Vector((sgn * 0.24, 1.44, 1.04)),
            Vector((sgn * 0.52, 1.66, 1.22)),
            Vector((sgn * 0.72, 1.84, 1.38)),
        ]
        append_bm(
            bm_fluke,
            build_curved_blade_bmesh(
                fluke_pts,
                [0.18, 0.28, 0.24, 0.05],
                [0.06, 0.045, 0.03, 0.015],
                up_hint=Vector((0.0, 0.0, 1.0)),
            ),
        )
    mesh_objs.append(create_mesh_obj("Leviathan_TailFluke", bm_fluke, mat_ice, arm_obj, "Tail_Fluke"))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(mesh_objs, ink_mat, total_h * OUTLINE_SCALE, skip_keywords=("Eye", "FrostRing"))
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        bob = math.sin(ph) * 0.07
        p["Body_Core"].location = Vector((0.0, 0.0, bob))
        p["Body_Core"].rotation_euler = Euler((math.sin(ph) * 0.04, math.cos(ph) * 0.05, 0.0), "XYZ")
        p["Chest"].rotation_euler = Euler((math.sin(ph - 0.5) * 0.05, math.cos(ph - 0.5) * 0.04, 0.0), "XYZ")
        p["Neck"].rotation_euler = Euler((-math.sin(ph - 0.8) * 0.06, 0.0, math.sin(ph) * 0.06), "XYZ")
        p["Head"].rotation_euler = Euler((math.sin(ph) * 0.05, 0.0, -math.sin(ph) * 0.05), "XYZ")
        p["Wing_L"].rotation_euler = Euler((0.0, math.sin(ph) * 0.18, math.cos(ph) * 0.08), "XYZ")
        p["Wing_R"].rotation_euler = Euler((0.0, -math.sin(ph) * 0.18, -math.cos(ph) * 0.08), "XYZ")
        p["Tail_1"].rotation_euler = Euler((math.sin(ph - 0.6) * 0.08, 0.0, math.cos(ph - 0.6) * 0.14), "XYZ")
        p["Tail_2"].rotation_euler = Euler((math.sin(ph - 1.3) * 0.10, 0.0, math.cos(ph - 1.3) * 0.18), "XYZ")
        p["Tail_Fluke"].rotation_euler = Euler((math.sin(ph - 2.0) * 0.12, 0.0, math.cos(ph - 2.0) * 0.22), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_blue_buff_frost_leviathan.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 3. JUNGLE WOLF PACK (Bầy Sói Quân Vương): 1 Alpha + 2 Pack Pups
# ---------------------------------------------------------------------------
def build_single_wolf(
    prefix: str,
    offset: Vector,
    yaw: float,
    scale: float,
    mat_fur: bpy.types.Material,
    mat_ruff: bpy.types.Material,
    mat_eye: bpy.types.Material,
    mat_fang: bpy.types.Material,
    mat_nose: bpy.types.Material,
    arm_obj: bpy.types.Object,
    bones_spec: list[tuple[str, Vector, Vector, str | None]],
    gmap: dict[str, int],
) -> list[bpy.types.Object]:
    rot_m = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()

    def xf(pt: tuple[float, float, float]) -> Vector:
        return offset + rot_m @ (Vector(pt) * scale)

    objs: list[bpy.types.Object] = []

    spine_pts = [xf((0.0, 0.56, 0.66)), xf((0.0, 0.20, 0.68)), xf((0.0, -0.16, 0.74)), xf((0.0, -0.46, 0.78))]
    bm_body = build_swept_tube_bmesh(
        spine_pts,
        [0.19 * scale, 0.16 * scale, 0.24 * scale, 0.23 * scale],
        radial_segs=14,
        aspect_xy=(0.86, 1.14),
        round_tip=True,
        bone_chain=[f"{prefix}_Pelvis", f"{prefix}_Chest"],
        group_map=gmap,
    )
    objs.append(create_weighted_mesh_obj(f"{prefix}_Body", bm_body, mat_fur, arm_obj, bones_spec))

    # Full Layered Anime Neck Ruff / Mane
    bm_ruff = bmesh.new()
    neck_pts = [xf((0.0, -0.44, 0.78)), xf((0.0, -0.58, 0.94)), xf((0.0, -0.68, 1.04))]
    append_bm(bm_ruff, build_swept_tube_bmesh(neck_pts, [0.22 * scale, 0.20 * scale, 0.15 * scale], radial_segs=12))
    for k in range(10):
        ang = (k / 10.0) * math.tau
        base = xf((math.cos(ang) * 0.16, -0.50 + math.sin(ang) * 0.08, 0.88 + math.sin(ang) * 0.07))
        d = rot_m @ Vector((math.cos(ang) * 0.68, 0.72, 0.35 + math.sin(ang) * 0.25))
        append_bm(bm_ruff, build_faceted_crystal_bmesh(base, d, 0.24 * scale, 0.058 * scale, sides=5))
    objs.append(create_mesh_obj(f"{prefix}_NeckRuff", bm_ruff, mat_ruff, arm_obj, f"{prefix}_Chest"))

    # Elongated Lupine Head + Snout + Lower Jaw
    bm_head = bmesh.new()
    head_rings = [
        {"center": xf((0.0, -0.66, 1.04)), "rx": 0.15 * scale, "ry": 0.15 * scale, "rot_euler": (1.40, 0.0, yaw)},
        {"center": xf((0.0, -0.80, 1.04)), "rx": 0.17 * scale, "ry": 0.16 * scale, "rot_euler": (1.45, 0.0, yaw), "ridge_amp": 0.06, "ridge_freq": 6},
        {"center": xf((0.0, -0.96, 1.00)), "rx": 0.095 * scale, "ry": 0.088 * scale, "rot_euler": (1.52, 0.0, yaw)},
        {"center": xf((0.0, -1.12, 0.97)), "rx": 0.058 * scale, "ry": 0.055 * scale, "rot_euler": (1.55, 0.0, yaw)},
    ]
    append_bm(bm_head, build_lofted_bmesh(head_rings, segs=12))
    jaw_pts = [xf((0.0, -0.78, 0.94)), xf((0.0, -0.95, 0.91)), xf((0.0, -1.08, 0.90))]
    append_bm(bm_head, build_swept_tube_bmesh(jaw_pts, [0.075 * scale, 0.058 * scale, 0.036 * scale], radial_segs=8, round_tip=True))
    for sgn in (-1.0, 1.0):
        ck_base = xf((sgn * 0.14, -0.76, 1.00))
        ck_dir = rot_m @ Vector((sgn * 0.72, 0.65, -0.10))
        append_bm(bm_head, build_faceted_crystal_bmesh(ck_base, ck_dir, 0.17 * scale, 0.048 * scale, sides=4))
    objs.append(create_mesh_obj(f"{prefix}_Head", bm_head, mat_fur, arm_obj, f"{prefix}_Head"))

    bm_ears = bmesh.new()
    for sgn in (-1.0, 1.0):
        eb = xf((sgn * 0.11, -0.74, 1.15))
        ed = rot_m @ Vector((sgn * 0.25, 0.12, 0.95))
        append_bm(bm_ears, build_faceted_crystal_bmesh(eb, ed, 0.22 * scale, 0.062 * scale, sides=4))
    objs.append(create_mesh_obj(f"{prefix}_Ear", bm_ears, mat_ruff, arm_obj, f"{prefix}_Head"))

    bm_nose = bmesh.new()
    add_ellipsoid_bmesh(bm_nose, xf((0.0, -1.14, 0.98)), Vector((0.042, 0.040, 0.032)) * scale, segs_u=10, segs_v=6, rot_euler=(0, 0, yaw))
    objs.append(create_mesh_obj(f"{prefix}_Nose", bm_nose, mat_nose, arm_obj, f"{prefix}_Head"))

    bm_fangs = bmesh.new()
    for sgn in (-1.0, 1.0):
        append_bm(
            bm_fangs,
            build_faceted_crystal_bmesh(xf((sgn * 0.038, -1.07, 0.94)), rot_m @ Vector((0.0, -0.12, -1.0)), 0.062 * scale, 0.015 * scale, sides=4),
        )
        append_bm(
            bm_fangs,
            build_faceted_crystal_bmesh(xf((sgn * 0.032, -1.05, 0.90)), rot_m @ Vector((0.0, -0.12, 1.0)), 0.045 * scale, 0.012 * scale, sides=4),
        )
    objs.append(create_mesh_obj(f"{prefix}_Fangs", bm_fangs, mat_fang, arm_obj, f"{prefix}_Head"))

    bm_eyes = bmesh.new()
    for sgn in (-1.0, 1.0):
        add_ellipsoid_bmesh(
            bm_eyes,
            xf((sgn * 0.095, -0.89, 1.08)),
            Vector((0.032, 0.034, 0.024)) * scale,
            segs_u=10,
            segs_v=6,
            rot_euler=(0.0, sgn * 0.2, yaw + sgn * -0.4),
        )
    objs.append(create_mesh_obj(f"{prefix}_Eye", bm_eyes, mat_eye, arm_obj, f"{prefix}_Head"))

    # 4 Anatomical Jointed Legs with Muscular Haunches/Shoulders & Paws
    leg_configs = [
        ("FL", (-0.17, -0.44, 0.72), (-0.18, -0.48, 0.42), (-0.19, -0.42, 0.16), (-0.19, -0.50, 0.04), f"{prefix}_Chest", [0.125, 0.074, 0.056, 0.068]),
        ("FR", (0.17, -0.44, 0.72), (0.18, -0.48, 0.42), (0.19, -0.42, 0.16), (0.19, -0.50, 0.04), f"{prefix}_Chest", [0.125, 0.074, 0.056, 0.068]),
        ("BL", (-0.17, 0.48, 0.68), (-0.18, 0.64, 0.40), (-0.18, 0.50, 0.18), (-0.18, 0.40, 0.04), f"{prefix}_Pelvis", [0.145, 0.082, 0.054, 0.068]),
        ("BR", (0.17, 0.48, 0.68), (0.18, 0.64, 0.40), (0.18, 0.50, 0.18), (0.18, 0.40, 0.04), f"{prefix}_Pelvis", [0.145, 0.082, 0.054, 0.068]),
    ]
    for ltag, p0, p1, p2, p3, bname, rlist in leg_configs:
        pts = [xf(p0), xf(p1), xf(p2), xf(p3)]
        bm_l = build_swept_tube_bmesh(pts, [r * scale for r in rlist], radial_segs=10, round_tip=True)
        paw_c = xf((p3[0], p3[1] - 0.04, 0.035))
        add_ellipsoid_bmesh(bm_l, paw_c, Vector((0.068, 0.095, 0.035)) * scale, segs_u=10, segs_v=6, rot_euler=(0, 0, yaw))
        objs.append(create_mesh_obj(f"{prefix}_Leg_{ltag}", bm_l, mat_fur, arm_obj, bname))

    # Curved S-Arched Bushy Tail
    tail_pts = [
        xf((0.0, 0.56, 0.68)),
        xf((0.0, 0.78, 0.62)),
        xf((0.0, 0.98, 0.76)),
        xf((0.0, 1.06, 0.96)),
    ]
    bm_tail = build_swept_tube_bmesh(
        tail_pts,
        [0.075 * scale, 0.125 * scale, 0.105 * scale, 0.035 * scale],
        radial_segs=10,
        round_tip=True,
        bone_chain=[f"{prefix}_Tail"],
        group_map=gmap,
    )
    objs.append(create_mesh_obj(f"{prefix}_Tail", bm_tail, mat_ruff, arm_obj, f"{prefix}_Tail"))
    return objs


def build_jungle_wolf_pack() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("WolfPack_Outline")
    mat_alpha_fur = make_anime_mat(
        "Wolf_AlphaFur",
        "#3b4759",
        roughness=0.88,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Wolf_AlphaFur_Tex", "#1e293b", "#3b4759", "#64748b", noise_amp=0.02, seed=10),
    )
    mat_alpha_ruff = make_anime_mat(
        "Wolf_AlphaRuff",
        "#cbd5e1",
        roughness=0.86,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Wolf_AlphaRuff_Tex", "#64748b", "#cbd5e1", "#f1f5f9", noise_amp=0.02, seed=11),
    )
    mat_pup_fur = make_anime_mat(
        "Wolf_PupFur",
        "#293548",
        roughness=0.88,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Wolf_PupFur_Tex", "#0f172a", "#293548", "#475569", noise_amp=0.02, seed=12),
    )
    mat_pup_ruff = make_anime_mat(
        "Wolf_PupRuff",
        "#94a3b8",
        roughness=0.86,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Wolf_PupRuff_Tex", "#475569", "#94a3b8", "#e2e8f0", noise_amp=0.02, seed=13),
    )
    mat_eye = make_anime_mat("Wolf_AmberEye", "#fbbf24", roughness=0.78, metallic=0.0, specular=0.14, emissive_hex="#f59e0b", emissive_strength=3.2)
    mat_fang = make_anime_mat("Wolf_Fang", "#f8fafc", roughness=0.78, metallic=0.0, specular=0.15)
    mat_nose = make_anime_mat("Wolf_Nose", "#0f172a", roughness=0.78, metallic=0.0, specular=0.14)

    def wolf_bones(prefix: str, off: Vector, yaw: float, sc: float) -> list[tuple[str, Vector, Vector, str | None]]:
        rm = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
        p = lambda pt: off + rm @ (Vector(pt) * sc)
        return [
            (f"{prefix}_Pelvis", p((0.0, 0.30, 0.68)), p((0.0, 0.0, 0.72)), "Root"),
            (f"{prefix}_Chest", p((0.0, -0.15, 0.74)), p((0.0, -0.48, 0.84)), f"{prefix}_Pelvis"),
            (f"{prefix}_Head", p((0.0, -0.62, 1.00)), p((0.0, -1.04, 1.02)), f"{prefix}_Chest"),
            (f"{prefix}_Tail", p((0.0, 0.56, 0.68)), p((0.0, 0.98, 0.88)), f"{prefix}_Pelvis"),
        ]

    pack_defs = [
        ("Alpha", Vector((0.0, -0.22, 0.0)), 0.0, 1.15, mat_alpha_fur, mat_alpha_ruff),
        ("PupL", Vector((-0.98, 0.24, 0.0)), 0.22, 0.74, mat_pup_fur, mat_pup_ruff),
        ("PupR", Vector((0.98, 0.24, 0.0)), -0.22, 0.74, mat_pup_fur, mat_pup_ruff),
    ]
    bones_spec: list[tuple[str, Vector, Vector, str | None]] = [("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), None)]
    for prefix, off, yaw, sc, _, _ in pack_defs:
        bones_spec.extend(wolf_bones(prefix, off, yaw, sc))

    arm_obj, gmap = create_armature("WolfPack_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []
    for prefix, off, yaw, sc, mf, mr in pack_defs:
        mesh_objs.extend(build_single_wolf(prefix, off, yaw, sc, mf, mr, mat_eye, mat_fang, mat_nose, arm_obj, bones_spec, gmap))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(
        mesh_objs,
        ink_mat,
        total_h * OUTLINE_SCALE,
        skip_keywords=("Eye", "Fang", "Nose"),
        half_keywords=("Ear", "Tail", "Leg", "NeckRuff"),
    )
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        p["Alpha_Chest"].rotation_euler = Euler((math.sin(ph) * 0.04, 0.0, 0.0), "XYZ")
        p["Alpha_Head"].rotation_euler = Euler((math.sin(ph * 2.0) * 0.04, math.sin(ph) * 0.05, math.sin(ph) * 0.10), "XYZ")
        p["Alpha_Tail"].rotation_euler = Euler((math.sin(ph) * 0.06, 0.0, math.sin(ph * 2.0) * 0.16), "XYZ")
        for tag, shift, sgn in (("PupL", 1.1, 1.0), ("PupR", 2.3, -1.0)):
            p[f"{tag}_Chest"].rotation_euler = Euler((math.sin(ph * 2.0 + shift) * 0.04, 0.0, 0.0), "XYZ")
            p[f"{tag}_Head"].rotation_euler = Euler((math.sin(ph + shift) * 0.05, sgn * 0.04, math.cos(ph + shift) * 0.12), "XYZ")
            p[f"{tag}_Tail"].rotation_euler = Euler((0.04, 0.0, math.sin(ph * 3.0 + shift) * 0.24), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_jungle_wolf_pack.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 4. GIANT REEF CRAB (Cua Đá San Hô Khổng Lồ)
# ---------------------------------------------------------------------------
def build_giant_reef_crab() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("ReefCrab_Outline")
    mat_carapace = make_anime_mat(
        "Crab_Carapace",
        "#dc2626",
        roughness=0.80,
        metallic=0.02,
        specular=0.14,
        albedo_tex=tex_coral_shell("Crab_Carapace_Tex"),
    )
    mat_belly = make_anime_mat(
        "Crab_Belly",
        "#fed7aa",
        roughness=0.84,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Crab_Belly_Tex", "#fdba74", "#fed7aa", "#fff7ed", noise_amp=0.015, seed=15),
    )
    mat_claw = make_anime_mat(
        "Crab_ClawOrange",
        "#f59e0b",
        roughness=0.79,
        metallic=0.03,
        specular=0.15,
        albedo_tex=tex_vertical_gradient("Crab_Claw_Tex", "#c2410c", "#f59e0b", "#fde047", noise_amp=0.02, seed=16),
    )
    crystal_tex = tex_vertical_gradient("Crab_Crystal_Tex", "#0f766e", "#14b8a6", "#99f6e4", noise_amp=0.015, seed=17)
    mat_crystal = make_anime_mat(
        "Crab_TurquoiseCrystal",
        "#2dd4bf",
        roughness=0.78,
        metallic=0.02,
        specular=0.16,
        albedo_tex=crystal_tex,
        emissive_hex="#14b8a6",
        emissive_strength=0.65,
    )
    mat_barnacle = make_anime_mat("Crab_Barnacle", "#cbd5e1", roughness=0.88, metallic=0.0, specular=0.10)
    mat_eye = make_anime_mat("Crab_Eye", "#fde047", roughness=0.78, metallic=0.0, specular=0.14, emissive_hex="#fbbf24", emissive_strength=3.0)

    bones_spec = [
        ("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), None),
        ("Body", (0.0, 0.0, 0.56), (0.0, -0.10, 0.92), "Root"),
        ("EyeStalk_L", (-0.18, -0.50, 0.88), (-0.22, -0.58, 1.12), "Body"),
        ("EyeStalk_R", (0.18, -0.50, 0.88), (0.22, -0.58, 1.12), "Body"),
        ("Arm_L", (-0.54, -0.32, 0.58), (-0.96, -0.64, 0.78), "Body"),
        ("Claw_L", (-0.96, -0.64, 0.78), (-0.78, -1.04, 0.94), "Arm_L"),
        ("ClawLower_L", (-0.88, -0.78, 0.72), (-0.70, -1.06, 0.74), "Claw_L"),
        ("Arm_R", (0.54, -0.32, 0.58), (0.96, -0.64, 0.78), "Body"),
        ("Claw_R", (0.96, -0.64, 0.78), (0.78, -1.04, 0.94), "Arm_R"),
        ("ClawLower_R", (0.88, -0.78, 0.72), (0.70, -1.06, 0.74), "Claw_R"),
    ]
    arm_obj, gmap = create_armature("ReefCrab_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []

    cara_rings = [
        {"center": (0.0, 0.02, 0.44), "rx": 0.56, "ry": 0.44},
        {"center": (0.0, 0.00, 0.56), "rx": 0.82, "ry": 0.62, "ridge_amp": 0.05, "ridge_freq": 10},
        {"center": (0.0, 0.02, 0.72), "rx": 0.78, "ry": 0.58, "ridge_amp": 0.04, "ridge_freq": 8},
        {"center": (0.0, 0.04, 0.88), "rx": 0.54, "ry": 0.42},
        {"center": (0.0, 0.06, 0.98), "rx": 0.24, "ry": 0.20},
    ]
    bm_cara = build_lofted_bmesh(cara_rings, segs=20)
    for sgn in (-1.0, 1.0):
        for k, (ay, az, ln) in enumerate([(-0.24, 0.62, 0.22), (0.04, 0.64, 0.26), (0.28, 0.60, 0.20)]):
            append_bm(
                bm_cara,
                build_faceted_crystal_bmesh(Vector((sgn * 0.72, ay, az)), Vector((sgn * 0.9, -0.2 + k * 0.2, 0.25)), ln, 0.065, sides=5),
            )
    # Front brow horn spikes & mandibles
    for sgn in (-1.0, 1.0):
        append_bm(bm_cara, build_faceted_crystal_bmesh(Vector((sgn * 0.24, -0.54, 0.62)), Vector((sgn * 0.2, -0.9, 0.2)), 0.14, 0.04, sides=4))
    mesh_objs.append(create_mesh_obj("Crab_Carapace", bm_cara, mat_carapace, arm_obj, "Body"))

    bm_belly = bmesh.new()
    add_ellipsoid_bmesh(bm_belly, Vector((0.0, -0.02, 0.44)), Vector((0.52, 0.42, 0.14)), segs_u=14, segs_v=8)
    mesh_objs.append(create_mesh_obj("Crab_BellyPlate", bm_belly, mat_belly, arm_obj, "Body"))

    bm_crys = bmesh.new()
    crystal_specs = [
        (Vector((-0.24, 0.14, 0.88)), Vector((-0.25, 0.15, 0.95)), 0.58, 0.12),
        (Vector((-0.38, 0.06, 0.82)), Vector((-0.45, 0.10, 0.88)), 0.42, 0.095),
        (Vector((0.28, 0.18, 0.86)), Vector((0.30, 0.20, 0.92)), 0.50, 0.11),
        (Vector((0.06, 0.24, 0.88)), Vector((0.05, 0.28, 0.94)), 0.44, 0.09),
        (Vector((-0.10, -0.10, 0.94)), Vector((-0.12, -0.06, 0.98)), 0.36, 0.08),
    ]
    for pos, dv, ln, rad in crystal_specs:
        append_bm(bm_crys, build_faceted_crystal_bmesh(pos, dv, ln, rad, sides=6))
    mesh_objs.append(create_mesh_obj("Crab_TurquoiseCrystals", bm_crys, mat_crystal, arm_obj, "Body", smooth=False))

    bm_barn = bmesh.new()
    for bx, by, bz, br in [(0.42, -0.10, 0.82, 0.08), (0.34, -0.22, 0.80, 0.065), (-0.42, -0.16, 0.78, 0.075)]:
        b_rings = [
            {"center": (bx, by, bz), "rx": br, "ry": br},
            {"center": (bx, by, bz + br * 1.1), "rx": br * 0.62, "ry": br * 0.62},
        ]
        append_bm(bm_barn, build_lofted_bmesh(b_rings, segs=8))
    mesh_objs.append(create_mesh_obj("Crab_Barnacles", bm_barn, mat_barnacle, arm_obj, "Body"))

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        stalk_pts = [Vector((sgn * 0.16, -0.52, 0.82)), Vector((sgn * 0.20, -0.58, 0.98)), Vector((sgn * 0.22, -0.60, 1.10))]
        bm_st = build_swept_tube_bmesh(stalk_pts, [0.052, 0.042, 0.058], radial_segs=10, round_tip=True)
        mesh_objs.append(create_mesh_obj(f"Crab_EyeStalk_{side}", bm_st, mat_carapace, arm_obj, f"EyeStalk_{side}"))
        bm_ey = bmesh.new()
        add_ellipsoid_bmesh(bm_ey, Vector((sgn * 0.22, -0.64, 1.11)), Vector((0.052, 0.052, 0.052)), segs_u=10, segs_v=8)
        mesh_objs.append(create_mesh_obj(f"Crab_Eye_{side}", bm_ey, mat_eye, arm_obj, f"EyeStalk_{side}"))

    # 8 Jointed Legs Planted Firmly at Z=0
    bm_legs = bmesh.new()
    leg_y_offsets = [-0.22, -0.02, 0.18, 0.36]
    for sgn in (-1.0, 1.0):
        for li, ly in enumerate(leg_y_offsets):
            spread_x = 1.14 if li in (1, 2) else 1.00
            y_fan = (li - 1.5) * 0.24
            pts = [
                Vector((sgn * 0.66, ly, 0.52)),
                Vector((sgn * (spread_x * 0.85), ly + y_fan * 0.4, 0.70)),
                Vector((sgn * spread_x, ly + y_fan * 0.75, 0.44)),
                Vector((sgn * (spread_x * 0.96), ly + y_fan * 0.9, 0.18)),
                Vector((sgn * (spread_x * 0.92), ly + y_fan, 0.02)),
            ]
            append_bm(bm_legs, build_swept_tube_bmesh(pts, [0.088, 0.075, 0.062, 0.046, 0.020], radial_segs=9, round_tip=True))
    mesh_objs.append(create_mesh_obj("Crab_Legs", bm_legs, mat_carapace, arm_obj, "Body"))

    # Massive Serrated Orange-Gold Pincer Claws in Battle-Guard Pose
    for side, sgn, c_scale in (("L", -1.0, 1.08), ("R", 1.0, 0.98)):
        arm_pts = [
            Vector((sgn * 0.54, -0.32, 0.58)),
            Vector((sgn * 0.84, -0.46, 0.68)),
            Vector((sgn * 0.96, -0.64, 0.78)),
        ]
        bm_arm = build_swept_tube_bmesh(arm_pts, [0.12, 0.14, 0.15], radial_segs=10, round_tip=True)
        mesh_objs.append(create_mesh_obj(f"Crab_Arm_{side}", bm_arm, mat_carapace, arm_obj, f"Arm_{side}"))

        bm_cu = bmesh.new()
        palm_pts = [
            Vector((sgn * 0.96, -0.64, 0.78)),
            Vector((sgn * 0.92, -0.86, 0.88)),
            Vector((sgn * 0.78, -1.08, 0.96)),
            Vector((sgn * 0.58, -1.24, 0.92)),
        ]
        append_bm(bm_cu, build_swept_tube_bmesh(palm_pts, [0.16 * c_scale, 0.25 * c_scale, 0.14 * c_scale, 0.04 * c_scale], radial_segs=12, aspect_xy=(0.82, 1.2), round_tip=True))
        for ti in range(3):
            tp = Vector((sgn * (0.76 - ti * 0.06), -1.04 - ti * 0.07, 0.87))
            append_bm(bm_cu, build_faceted_crystal_bmesh(tp, Vector((0.0, -0.1, -1.0)), 0.08 * c_scale, 0.028 * c_scale, sides=4))
        mesh_objs.append(create_mesh_obj(f"Crab_ClawUpper_{side}", bm_cu, mat_claw, arm_obj, f"Claw_{side}"))

        bm_cl = bmesh.new()
        low_pts = [
            Vector((sgn * 0.88, -0.78, 0.72)),
            Vector((sgn * 0.76, -0.98, 0.68)),
            Vector((sgn * 0.60, -1.16, 0.76)),
        ]
        append_bm(bm_cl, build_swept_tube_bmesh(low_pts, [0.10 * c_scale, 0.08 * c_scale, 0.03 * c_scale], radial_segs=10, round_tip=True))
        for ti in range(2):
            tp = Vector((sgn * (0.74 - ti * 0.06), -0.98 - ti * 0.08, 0.74))
            append_bm(bm_cl, build_faceted_crystal_bmesh(tp, Vector((0.0, -0.1, 1.0)), 0.068 * c_scale, 0.025 * c_scale, sides=4))
        mesh_objs.append(create_mesh_obj(f"Crab_ClawLower_{side}", bm_cl, mat_claw, arm_obj, f"ClawLower_{side}"))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(mesh_objs, ink_mat, total_h * OUTLINE_SCALE, skip_keywords=("Eye",))
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        bob = math.sin(ph * 2.0) * 0.035
        p["Body"].location = Vector((0.0, 0.0, bob))
        p["Body"].rotation_euler = Euler((math.sin(ph * 2.0) * 0.04, math.sin(ph) * 0.04, 0.0), "XYZ")
        p["EyeStalk_L"].rotation_euler = Euler((math.sin(ph * 2.0) * 0.10, 0.0, math.cos(ph) * 0.10), "XYZ")
        p["EyeStalk_R"].rotation_euler = Euler((-math.sin(ph * 2.0) * 0.10, 0.0, -math.cos(ph) * 0.10), "XYZ")
        snap_l = max(0.0, math.sin(ph)) ** 2
        snap_r = max(0.0, math.sin(ph + math.pi)) ** 2
        p["Arm_L"].rotation_euler = Euler((snap_l * 0.16, 0.0, snap_l * 0.08), "XYZ")
        p["Claw_L"].rotation_euler = Euler((snap_l * 0.18, 0.0, 0.0), "XYZ")
        p["ClawLower_L"].rotation_euler = Euler((-0.26 * math.sin(ph * 2.0), 0.0, 0.0), "XYZ")
        p["Arm_R"].rotation_euler = Euler((snap_r * 0.16, 0.0, -snap_r * 0.08), "XYZ")
        p["Claw_R"].rotation_euler = Euler((snap_r * 0.18, 0.0, 0.0), "XYZ")
        p["ClawLower_R"].rotation_euler = Euler((-0.26 * math.sin(ph * 2.0 + 1.2), 0.0, 0.0), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_giant_reef_crab.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 5. HUMANDRILL SWORDSMAN (Khỉ Đầu Chó Kiếm Sĩ)
# ---------------------------------------------------------------------------
def build_humandrill_swordsman() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("Humandrill_Outline")
    mat_fur = make_anime_mat(
        "Humandrill_Fur",
        "#3c3345",
        roughness=0.86,
        metallic=0.0,
        specular=0.11,
        albedo_tex=tex_vertical_gradient("Humandrill_Fur_Tex", "#241e2b", "#3c3345", "#5c4e69", noise_amp=0.02, seed=21),
    )
    mat_cloak = make_anime_mat(
        "Humandrill_Cloak",
        "#991b1b",
        roughness=0.84,
        metallic=0.0,
        specular=0.10,
        albedo_tex=tex_vertical_gradient("Humandrill_Cloak_Tex", "#b91c1c", "#7f1d1d", "#1e3a8a", noise_amp=0.02, seed=22),
    )
    mat_gold = make_anime_mat(
        "Humandrill_Gold",
        "#eab308",
        roughness=0.78,
        metallic=0.05,
        specular=0.16,
        albedo_tex=tex_vertical_gradient("Humandrill_Gold_Tex", "#a16207", "#facc15", "#fef08a", noise_amp=0.015, seed=23),
    )
    mat_blue_crest = make_anime_mat("Humandrill_BlueCrest", "#3b82f6", roughness=0.82, metallic=0.0, specular=0.12)
    mat_red_muzzle = make_anime_mat("Humandrill_RedMuzzle", "#ef4444", roughness=0.82, metallic=0.0, specular=0.12)
    mat_eye = make_anime_mat("Humandrill_RedEye", "#ef4444", roughness=0.78, metallic=0.0, specular=0.14, emissive_hex="#ef4444", emissive_strength=3.6)
    mat_fang = make_anime_mat("Humandrill_Fang", "#f8fafc", roughness=0.78, metallic=0.0, specular=0.14)
    mat_steel = make_anime_mat(
        "Humandrill_DarkSteel",
        "#94a3b8",
        roughness=0.78,
        metallic=0.06,
        specular=0.16,
        albedo_tex=tex_steel_blade("Humandrill_Steel_Tex"),
    )
    mat_boots = make_anime_mat("Humandrill_Boots", "#27272a", roughness=0.84, metallic=0.02, specular=0.12)

    bones_spec = [
        ("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), None),
        ("Pelvis", (0.0, 0.0, 0.88), (0.0, 0.0, 1.12), "Root"),
        ("Chest", (0.0, 0.0, 1.12), (0.0, -0.04, 1.62), "Pelvis"),
        ("Neck", (0.0, -0.04, 1.62), (0.0, -0.08, 1.76), "Chest"),
        ("Head", (0.0, -0.08, 1.76), (0.0, -0.14, 2.04), "Neck"),
        ("Cloak_Back", (0.0, 0.22, 1.56), (0.0, 0.44, 0.62), "Chest"),
        ("UpperArm_L", (-0.42, -0.02, 1.54), (-0.64, -0.06, 1.24), "Chest"),
        ("Forearm_L", (-0.64, -0.06, 1.24), (-0.54, -0.34, 1.04), "UpperArm_L"),
        ("UpperArm_R", (0.42, -0.02, 1.54), (0.64, -0.08, 1.22), "Chest"),
        ("Forearm_R", (0.64, -0.08, 1.22), (0.50, -0.34, 1.06), "UpperArm_R"),
        ("Hand_R", (0.50, -0.34, 1.06), (0.42, -0.44, 1.04), "Forearm_R"),
        ("Thigh_L", (-0.22, 0.0, 0.88), (-0.28, -0.06, 0.48), "Pelvis"),
        ("Shin_L", (-0.28, -0.06, 0.48), (-0.30, 0.04, 0.12), "Thigh_L"),
        ("Thigh_R", (0.22, 0.0, 0.88), (0.28, -0.06, 0.48), "Pelvis"),
        ("Shin_R", (0.28, -0.06, 0.48), (0.30, 0.04, 0.12), "Thigh_R"),
    ]
    arm_obj, gmap = create_armature("Humandrill_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []

    torso_rings = [
        {"center": (0.0, 0.02, 0.84), "rx": 0.28, "ry": 0.22, "weights": [("Pelvis", 1.0)]},
        {"center": (0.0, 0.00, 1.08), "rx": 0.30, "ry": 0.24, "weights": [("Pelvis", 0.5), ("Chest", 0.5)]},
        {"center": (0.0, -0.02, 1.36), "rx": 0.43, "ry": 0.31, "ridge_amp": 0.04, "ridge_freq": 6, "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.04, 1.58), "rx": 0.48, "ry": 0.32, "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.06, 1.72), "rx": 0.24, "ry": 0.20, "weights": [("Chest", 0.5), ("Neck", 0.5)]},
    ]
    bm_torso = build_lofted_bmesh(torso_rings, segs=16, group_map=gmap)
    mesh_objs.append(create_weighted_mesh_obj("Humandrill_Torso", bm_torso, mat_fur, arm_obj, bones_spec))

    # Gold Waist Sash + Draped Hip Tails
    bm_sash = bmesh.new()
    sash_rings = [
        {"center": (0.0, 0.00, 0.90), "rx": 0.32, "ry": 0.26},
        {"center": (0.0, -0.01, 1.05), "rx": 0.34, "ry": 0.27, "ridge_amp": 0.04, "ridge_freq": 8},
    ]
    append_bm(bm_sash, build_lofted_bmesh(sash_rings, segs=16))
    for sgn in (-1.0, 1.0):
        t_pts = [Vector((sgn * 0.22, -0.18, 0.90)), Vector((sgn * 0.30, -0.22, 0.70)), Vector((sgn * 0.34, -0.20, 0.48))]
        append_bm(bm_sash, build_curved_blade_bmesh(t_pts, [0.11, 0.13, 0.06], [0.025, 0.02, 0.012], up_hint=Vector((0.0, -1.0, 0.0))))
    mesh_objs.append(create_mesh_obj("Humandrill_GoldSash", bm_sash, mat_gold, arm_obj, "Pelvis"))

    # Tattered Crimson-Navy Warlord Cloak (flared wider so crimson cape silhouette frames torso!)
    bm_cloak = bmesh.new()
    cowl_rings = [
        {"center": (0.0, 0.02, 1.44), "rx": 0.54, "ry": 0.36, "ridge_amp": 0.06, "ridge_freq": 8, "weights": [("Chest", 1.0)]},
        {"center": (0.0, -0.02, 1.62), "rx": 0.48, "ry": 0.32, "weights": [("Chest", 1.0)]},
    ]
    append_bm(bm_cloak, build_lofted_bmesh(cowl_rings, segs=16, group_map=gmap))
    for pi in range(-2, 3):
        px = pi * 0.22
        len_mod = 0.42 + (abs(pi) % 2) * 0.16
        c_pts = [
            Vector((px, 0.20, 1.56)),
            Vector((px * 1.24, 0.34, 1.18)),
            Vector((px * 1.44, 0.46, 0.78)),
            Vector((px * 1.56, 0.52, len_mod)),
        ]
        append_bm(
            bm_cloak,
            build_curved_blade_bmesh(
                c_pts,
                [0.26, 0.30, 0.26, 0.07],
                [0.04, 0.035, 0.028, 0.015],
                up_hint=Vector((0.0, 1.0, 0.0)),
                bone_chain=["Chest", "Cloak_Back"],
                group_map=gmap,
            ),
        )
    mesh_objs.append(create_weighted_mesh_obj("Humandrill_Cloak", bm_cloak, mat_cloak, arm_obj, bones_spec))

    # Sculpted Baboon Head + Mane + Mandrill Crest
    bm_head = bmesh.new()
    add_ellipsoid_bmesh(bm_head, Vector((0.0, -0.10, 1.90)), Vector((0.22, 0.24, 0.22)), segs_u=16, segs_v=10)
    for sgn in (-1.0, 1.0):
        for kz, ky in [(1.82, -0.10), (1.94, -0.06), (2.04, -0.12)]:
            append_bm(bm_head, build_faceted_crystal_bmesh(Vector((sgn * 0.19, ky, kz)), Vector((sgn * 0.85, 0.35, 0.3)), 0.19, 0.058, sides=4))
    append_bm(bm_head, build_faceted_crystal_bmesh(Vector((0.0, -0.04, 2.08)), Vector((0.0, 0.45, 0.90)), 0.22, 0.08, sides=5))
    mesh_objs.append(create_mesh_obj("Humandrill_Head", bm_head, mat_fur, arm_obj, "Head"))

    bm_muzzle = bmesh.new()
    mz_pts = [Vector((0.0, -0.24, 1.87)), Vector((0.0, -0.36, 1.83)), Vector((0.0, -0.45, 1.79))]
    append_bm(bm_muzzle, build_swept_tube_bmesh(mz_pts, [0.12, 0.10, 0.075], radial_segs=10, round_tip=True))
    mesh_objs.append(create_mesh_obj("Humandrill_Muzzle", bm_muzzle, mat_red_muzzle, arm_obj, "Head"))

    bm_cheek = bmesh.new()
    for sgn in (-1.0, 1.0):
        for ri in range(2):
            c_pts = [Vector((sgn * (0.10 + ri * 0.03), -0.25, 1.88 - ri * 0.04)), Vector((sgn * (0.16 + ri * 0.03), -0.36, 1.80 - ri * 0.03))]
            append_bm(bm_cheek, build_swept_tube_bmesh(c_pts, [0.040, 0.030], radial_segs=8, round_tip=True))
    mesh_objs.append(create_mesh_obj("Humandrill_BlueCrest", bm_cheek, mat_blue_crest, arm_obj, "Head"))

    bm_fangs = bmesh.new()
    for sgn in (-1.0, 1.0):
        append_bm(bm_fangs, build_faceted_crystal_bmesh(Vector((sgn * 0.048, -0.42, 1.75)), Vector((0.0, -0.1, -1.0)), 0.060, 0.016, sides=4))
    mesh_objs.append(create_mesh_obj("Humandrill_Fangs", bm_fangs, mat_fang, arm_obj, "Head"))

    bm_eyes = bmesh.new()
    for sgn in (-1.0, 1.0):
        add_ellipsoid_bmesh(bm_eyes, Vector((sgn * 0.095, -0.30, 1.93)), Vector((0.040, 0.032, 0.026)), segs_u=10, segs_v=6, rot_euler=(0, sgn * 0.22, sgn * -0.15))
    mesh_objs.append(create_mesh_obj("Humandrill_Eye", bm_eyes, mat_eye, arm_obj, "Head"))

    # Arms
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        a_pts = [
            Vector((sgn * 0.42, -0.02, 1.52)),
            Vector((sgn * 0.62, -0.06, 1.24)),
            Vector((sgn * 0.50, -0.32, 1.06)),
            Vector((sgn * 0.40, -0.42, 1.02)),
        ]
        bm_a = build_swept_tube_bmesh(
            a_pts,
            [0.14, 0.12, 0.11, 0.09],
            radial_segs=10,
            round_tip=True,
            bone_chain=[f"UpperArm_{side}", f"Forearm_{side}"],
            group_map=gmap,
        )
        mesh_objs.append(create_weighted_mesh_obj(f"Humandrill_Arm_{side}", bm_a, mat_fur, arm_obj, bones_spec))

    # Oversized Curved Dark-Steel Anime Greatsword + Gold Crossguard
    hilt_base = Vector((0.40, -0.44, 0.98))
    sw_dir = Vector((-0.62, -0.22, 0.75)).normalized()
    bm_hilt = bmesh.new()
    h_pts = [hilt_base - sw_dir * 0.24, hilt_base + sw_dir * 0.14]
    append_bm(bm_hilt, build_swept_tube_bmesh(h_pts, [0.038, 0.042], radial_segs=8, round_tip=True))
    add_ellipsoid_bmesh(bm_hilt, hilt_base - sw_dir * 0.26, Vector((0.065, 0.065, 0.065)), segs_u=10, segs_v=6)
    cg_center = hilt_base + sw_dir * 0.16
    cg_perp = sw_dir.cross(Vector((0.0, -1.0, 0.0))).normalized()
    cg_pts = [cg_center - cg_perp * 0.25 + sw_dir * 0.04, cg_center, cg_center + cg_perp * 0.25 + sw_dir * 0.04]
    append_bm(bm_hilt, build_swept_tube_bmesh(cg_pts, [0.044, 0.068, 0.044], radial_segs=8, round_tip=True))
    mesh_objs.append(create_mesh_obj("Humandrill_SwordGuard", bm_hilt, mat_gold, arm_obj, "Hand_R"))

    blade_pts = [
        cg_center + sw_dir * 0.04,
        cg_center + sw_dir * 0.52 + Vector((0.02, -0.04, 0.04)),
        cg_center + sw_dir * 1.05 + Vector((0.08, -0.08, 0.12)),
        cg_center + sw_dir * 1.48 + Vector((0.20, -0.10, 0.22)),
        cg_center + sw_dir * 1.72 + Vector((0.34, -0.12, 0.28)),
    ]
    bm_blade = build_curved_blade_bmesh(
        blade_pts,
        [0.16, 0.22, 0.24, 0.18, 0.02],
        [0.038, 0.036, 0.032, 0.022, 0.008],
        up_hint=Vector((0.0, -1.0, 0.0)),
    )
    mesh_objs.append(create_mesh_obj("Humandrill_Greatsword", bm_blade, mat_steel, arm_obj, "Hand_R", smooth=False))

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        l_pts = [Vector((sgn * 0.22, 0.0, 0.88)), Vector((sgn * 0.28, -0.06, 0.48)), Vector((sgn * 0.30, 0.04, 0.26))]
        bm_l = build_swept_tube_bmesh(l_pts, [0.16, 0.13, 0.10], radial_segs=10, bone_chain=[f"Thigh_{side}", f"Shin_{side}"], group_map=gmap)
        mesh_objs.append(create_weighted_mesh_obj(f"Humandrill_Leg_{side}", bm_l, mat_fur, arm_obj, bones_spec))

        bm_boot = bmesh.new()
        b_rings = [
            {"center": (sgn * 0.30, -0.04, 0.01), "rx": 0.12, "ry": 0.20},
            {"center": (sgn * 0.30, -0.02, 0.12), "rx": 0.11, "ry": 0.16},
            {"center": (sgn * 0.30, 0.02, 0.32), "rx": 0.12, "ry": 0.12},
        ]
        append_bm(bm_boot, build_lofted_bmesh(b_rings, segs=12))
        mesh_objs.append(create_mesh_obj(f"Humandrill_Boot_{side}", bm_boot, mat_boots, arm_obj, f"Shin_{side}"))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(mesh_objs, ink_mat, total_h * OUTLINE_SCALE, skip_keywords=("Eye", "Fang"))
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        b = math.sin(ph)
        p["Pelvis"].location = Vector((0.0, 0.0, b * 0.025))
        p["Chest"].rotation_euler = Euler((b * 0.05, 0.0, math.sin(ph) * 0.04), "XYZ")
        p["Head"].rotation_euler = Euler((-b * 0.04, 0.0, math.cos(ph) * 0.08), "XYZ")
        p["Cloak_Back"].rotation_euler = Euler((0.08 + math.sin(ph * 2.0) * 0.07, 0.0, math.cos(ph) * 0.04), "XYZ")
        p["UpperArm_R"].rotation_euler = Euler((b * 0.08, 0.0, -0.04), "XYZ")
        p["Forearm_R"].rotation_euler = Euler((-0.10 + b * 0.10, 0.0, 0.0), "XYZ")
        p["Hand_R"].rotation_euler = Euler((math.sin(ph * 2.0) * 0.06, 0.0, b * 0.05), "XYZ")
        p["UpperArm_L"].rotation_euler = Euler((-b * 0.08, 0.0, 0.05), "XYZ")
        p["Forearm_L"].rotation_euler = Euler((-0.12 - b * 0.08, 0.0, 0.0), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_humandrill_swordsman.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 6. GRAND LINE SEA OSTRICH (Đà Điểu Biển)
# ---------------------------------------------------------------------------
def build_sea_ostrich() -> Path:
    reset_scene()
    ink_mat = make_ink_outline_mat("SeaOstrich_Outline")
    mat_plumage = make_anime_mat(
        "Ostrich_Plumage",
        "#f59e0b",
        roughness=0.84,
        metallic=0.0,
        specular=0.12,
        albedo_tex=tex_feather_plumage("Ostrich_Plumage_Tex"),
    )
    mat_ruff = make_anime_mat(
        "Ostrich_CreamRuff",
        "#fef3c7",
        roughness=0.84,
        metallic=0.0,
        specular=0.11,
        albedo_tex=tex_vertical_gradient("Ostrich_Ruff_Tex", "#fbbf24", "#fef3c7", "#fffbeb", noise_amp=0.015, seed=34),
    )
    mat_wing = make_anime_mat(
        "Ostrich_WingTip",
        "#ea580c",
        roughness=0.84,
        metallic=0.0,
        specular=0.12,
        albedo_tex=tex_vertical_gradient("Ostrich_Wing_Tex", "#c2410c", "#fbbf24", "#fef3c7", noise_amp=0.015, seed=31),
    )
    mat_legs_beak = make_anime_mat(
        "Ostrich_OrangeScale",
        "#ea580c",
        roughness=0.80,
        metallic=0.0,
        specular=0.14,
        albedo_tex=tex_vertical_gradient("Ostrich_Scale_Tex", "#9a3412", "#ea580c", "#fb923c", noise_amp=0.02, seed=32),
    )
    mat_crest = make_anime_mat(
        "Ostrich_RedCrest",
        "#dc2626",
        roughness=0.82,
        metallic=0.0,
        specular=0.12,
        albedo_tex=tex_vertical_gradient("Ostrich_Crest_Tex", "#991b1b", "#ef4444", "#fde047", noise_amp=0.015, seed=33),
    )
    mat_eye = make_anime_mat("Ostrich_Eye", "#22d3ee", roughness=0.78, metallic=0.0, specular=0.14, emissive_hex="#38bdf8", emissive_strength=2.6)
    mat_claw = make_anime_mat("Ostrich_Claw", "#1e293b", roughness=0.80, metallic=0.04, specular=0.14)

    bones_spec = [
        ("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), None),
        ("Pelvis", (0.0, 0.08, 0.96), (0.0, -0.10, 1.06), "Root"),
        ("Chest", (0.0, -0.10, 1.06), (0.0, -0.34, 1.24), "Pelvis"),
        ("Neck_1", (0.0, -0.34, 1.24), (0.0, -0.38, 1.56), "Chest"),
        ("Neck_2", (0.0, -0.38, 1.56), (0.0, -0.34, 1.88), "Neck_1"),
        ("Head", (0.0, -0.34, 1.88), (0.0, -0.58, 1.92), "Neck_2"),
        ("Wing_L", (-0.34, -0.06, 1.14), (-0.54, 0.28, 1.10), "Chest"),
        ("Wing_R", (0.34, -0.06, 1.14), (0.54, 0.28, 1.10), "Chest"),
        ("Tail", (0.0, 0.34, 1.02), (0.0, 0.84, 1.22), "Pelvis"),
        ("Thigh_L", (-0.22, 0.04, 0.96), (-0.24, 0.14, 0.56), "Pelvis"),
        ("Shin_L", (-0.24, 0.14, 0.56), (-0.24, -0.04, 0.12), "Thigh_L"),
        ("Thigh_R", (0.22, 0.04, 0.96), (0.24, 0.14, 0.56), "Pelvis"),
        ("Shin_R", (0.24, 0.14, 0.56), (0.24, -0.04, 0.12), "Thigh_R"),
    ]
    arm_obj, gmap = create_armature("SeaOstrich_Armature", bones_spec)
    mesh_objs: list[bpy.types.Object] = []

    body_pts = [
        Vector((0.0, 0.44, 1.00)),
        Vector((0.0, 0.22, 1.02)),
        Vector((0.0, -0.06, 1.08)),
        Vector((0.0, -0.30, 1.18)),
        Vector((0.0, -0.44, 1.28)),
    ]
    bm_body = build_swept_tube_bmesh(
        body_pts,
        [0.18, 0.34, 0.40, 0.32, 0.18],
        radial_segs=16,
        aspect_xy=(0.94, 1.06),
        round_tip=True,
        bone_chain=["Pelvis", "Chest"],
        group_map=gmap,
    )
    mesh_objs.append(create_weighted_mesh_obj("Ostrich_Body", bm_body, mat_plumage, arm_obj, bones_spec))

    # Fluffy Cream-Gold Breast & Neck-Base Feather Ruff
    bm_ruff = bmesh.new()
    for k in range(7):
        ang = (k - 3) * 0.38
        rp = [
            Vector((math.sin(ang) * 0.16, -0.38 + abs(k - 3) * 0.02, 1.24)),
            Vector((math.sin(ang) * 0.24, -0.46 + abs(k - 3) * 0.03, 1.10)),
            Vector((math.sin(ang) * 0.22, -0.42 + abs(k - 3) * 0.04, 0.96)),
        ]
        append_bm(bm_ruff, build_curved_blade_bmesh(rp, [0.12, 0.14, 0.04], [0.04, 0.03, 0.015], up_hint=Vector((0, -1, 0))))
    mesh_objs.append(create_mesh_obj("Ostrich_BreastRuff", bm_ruff, mat_ruff, arm_obj, "Chest"))

    neck_pts = [
        Vector((0.0, -0.34, 1.22)),
        Vector((0.0, -0.42, 1.42)),
        Vector((0.0, -0.34, 1.64)),
        Vector((0.0, -0.30, 1.82)),
        Vector((0.0, -0.36, 1.94)),
    ]
    bm_neck = build_swept_tube_bmesh(
        neck_pts,
        [0.14, 0.105, 0.092, 0.088, 0.11],
        radial_segs=12,
        bone_chain=["Neck_1", "Neck_2", "Head"],
        group_map=gmap,
    )
    mesh_objs.append(create_weighted_mesh_obj("Ostrich_Neck", bm_neck, mat_plumage, arm_obj, bones_spec))

    bm_head = bmesh.new()
    add_ellipsoid_bmesh(bm_head, Vector((0.0, -0.40, 1.94)), Vector((0.125, 0.16, 0.12)), segs_u=14, segs_v=8)
    mesh_objs.append(create_mesh_obj("Ostrich_Head", bm_head, mat_plumage, arm_obj, "Head"))

    bm_beak = bmesh.new()
    bk_up = [Vector((0.0, -0.48, 1.95)), Vector((0.0, -0.62, 1.92)), Vector((0.0, -0.76, 1.89))]
    append_bm(bm_beak, build_swept_tube_bmesh(bk_up, [0.068, 0.044, 0.012], radial_segs=8, aspect_xy=(1.1, 0.7), round_tip=True))
    bk_lo = [Vector((0.0, -0.48, 1.90)), Vector((0.0, -0.60, 1.89)), Vector((0.0, -0.70, 1.88))]
    append_bm(bm_beak, build_swept_tube_bmesh(bk_lo, [0.052, 0.032, 0.008], radial_segs=8, aspect_xy=(1.0, 0.55), round_tip=True))
    mesh_objs.append(create_mesh_obj("Ostrich_Beak", bm_beak, mat_legs_beak, arm_obj, "Head"))

    bm_crest = bmesh.new()
    for ox, oz in [(0.0, 2.02), (-0.05, 1.98), (0.05, 1.98)]:
        c_pts = [Vector((ox, -0.38, oz)), Vector((ox * 1.4, -0.22, oz + 0.12)), Vector((ox * 1.8, -0.06, oz + 0.08))]
        append_bm(bm_crest, build_curved_blade_bmesh(c_pts, [0.06, 0.08, 0.015], [0.025, 0.018, 0.008], up_hint=Vector((0, 0, 1))))
    mesh_objs.append(create_mesh_obj("Ostrich_Crest", bm_crest, mat_crest, arm_obj, "Head"))

    bm_eyes = bmesh.new()
    for sgn in (-1.0, 1.0):
        add_ellipsoid_bmesh(bm_eyes, Vector((sgn * 0.098, -0.45, 1.97)), Vector((0.030, 0.034, 0.028)), segs_u=10, segs_v=6)
    mesh_objs.append(create_mesh_obj("Ostrich_Eye", bm_eyes, mat_eye, arm_obj, "Head"))

    # Wide Overlapping Wing-Feathers
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bm_w = bmesh.new()
        for fi in range(5):
            ang_z = -0.12 + fi * 0.14
            w_pts = [
                Vector((sgn * 0.34, -0.14 + fi * 0.06, 1.20 - fi * 0.04)),
                Vector((sgn * (0.52 + fi * 0.03), 0.10 + fi * 0.06, 1.18 - fi * 0.05 + ang_z * 0.12)),
                Vector((sgn * (0.58 + fi * 0.02), 0.42 + fi * 0.06, 1.10 - fi * 0.05)),
            ]
            append_bm(bm_w, build_curved_blade_bmesh(w_pts, [0.18, 0.22, 0.05], [0.045, 0.03, 0.01], up_hint=Vector((sgn, 0.0, 0.45))))
        mesh_objs.append(create_mesh_obj(f"Ostrich_Wing_{side}", bm_w, mat_wing, arm_obj, f"Wing_{side}"))

    # Lush 7-Plume Fanned Tail
    bm_tail = bmesh.new()
    for ti in range(-3, 4):
        tx = ti * 0.11
        t_pts = [
            Vector((tx * 0.45, 0.38, 1.02)),
            Vector((tx * 1.45, 0.66, 1.16 + (3 - abs(ti)) * 0.045)),
            Vector((tx * 2.25, 0.94, 1.28 + (3 - abs(ti)) * 0.065)),
        ]
        append_bm(bm_tail, build_curved_blade_bmesh(t_pts, [0.12, 0.17, 0.04], [0.035, 0.025, 0.01], up_hint=Vector((0, 0, 1))))
    mesh_objs.append(create_mesh_obj("Ostrich_TailPlumes", bm_tail, mat_wing, arm_obj, "Tail"))

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        th_pts = [Vector((sgn * 0.22, 0.04, 0.96)), Vector((sgn * 0.24, 0.10, 0.72)), Vector((sgn * 0.24, 0.14, 0.56))]
        bm_th = build_swept_tube_bmesh(th_pts, [0.17, 0.14, 0.085], radial_segs=12, round_tip=True)
        mesh_objs.append(create_mesh_obj(f"Ostrich_Thigh_{side}", bm_th, mat_plumage, arm_obj, f"Thigh_{side}"))

        sh_pts = [Vector((sgn * 0.24, 0.14, 0.58)), Vector((sgn * 0.24, 0.04, 0.32)), Vector((sgn * 0.24, -0.04, 0.08))]
        bm_sh = build_swept_tube_bmesh(sh_pts, [0.065, 0.052, 0.058], radial_segs=10)
        for dx in (-0.08, 0.08):
            t_pts = [Vector((sgn * 0.24, -0.04, 0.06)), Vector((sgn * 0.24 + dx * 0.6, -0.18, 0.045)), Vector((sgn * 0.24 + dx, -0.32, 0.035))]
            append_bm(bm_sh, build_swept_tube_bmesh(t_pts, [0.045, 0.036, 0.024], radial_segs=8, round_tip=True))
        mesh_objs.append(create_mesh_obj(f"Ostrich_Shin_{side}", bm_sh, mat_legs_beak, arm_obj, f"Shin_{side}"))

        bm_cl = bmesh.new()
        for dx in (-0.08, 0.08):
            append_bm(bm_cl, build_faceted_crystal_bmesh(Vector((sgn * 0.24 + dx, -0.32, 0.035)), Vector((dx * 0.2, -1.0, -0.15)), 0.085, 0.020, sides=4))
        mesh_objs.append(create_mesh_obj(f"Ostrich_ClawTip_{side}", bm_cl, mat_claw, arm_obj, f"Shin_{side}"))

    total_h = normalize_monster_to_ground(arm_obj, mesh_objs)
    outlines = add_outlines_to_monster(
        mesh_objs,
        ink_mat,
        total_h * OUTLINE_SCALE,
        skip_keywords=("Eye", "ClawTip"),
        half_keywords=("Crest", "Beak", "Wing", "Tail", "Shin"),
    )
    mesh_objs.extend(outlines)

    def pose_idle(p, ph, _f):
        strut = math.sin(ph * 2.0)
        sway = math.sin(ph)
        p["Pelvis"].location = Vector((sway * 0.02, 0.0, strut * 0.025))
        p["Pelvis"].rotation_euler = Euler((strut * 0.04, sway * 0.04, 0.0), "XYZ")
        p["Neck_1"].rotation_euler = Euler((strut * 0.08, 0.0, sway * 0.06), "XYZ")
        p["Neck_2"].rotation_euler = Euler((-strut * 0.10, 0.0, -sway * 0.04), "XYZ")
        p["Head"].rotation_euler = Euler((strut * 0.06, 0.0, math.sin(ph) * 0.14), "XYZ")
        flut = max(0.0, math.sin(ph * 2.0)) * 0.22
        p["Wing_L"].rotation_euler = Euler((0.05, -flut, -0.10 - flut * 0.6), "XYZ")
        p["Wing_R"].rotation_euler = Euler((0.05, flut, 0.10 + flut * 0.6), "XYZ")
        p["Tail"].rotation_euler = Euler((strut * 0.10, 0.0, sway * 0.08), "XYZ")

    bake_idle_action(arm_obj, pose_idle)
    out_path = OUT_DIR / "moba_sea_ostrich.glb"
    export_monster_glb(out_path, arm_obj, mesh_objs)
    return out_path


# ---------------------------------------------------------------------------
# 6-Panel Workbench Visual QA Renderer (Re-imports exported GLBs!)
# ---------------------------------------------------------------------------
def sync_untextured_diffuse_for_workbench() -> None:
    for mat in bpy.data.materials:
        if not mat or not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        has_img = any(n.type == "TEX_IMAGE" and n.image is not None for n in nt.nodes)
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        if not has_img:
            em_str = bsdf.inputs.get("Emission Strength")
            em_col = bsdf.inputs.get("Emission Color")
            if em_str and em_col and float(em_str.default_value) > 1.0:
                mat.diffuse_color = tuple(em_col.default_value)
            else:
                mat.diffuse_color = tuple(bsdf.inputs["Base Color"].default_value)


def render_6panel_qa(entries: list[tuple[str, Path]]) -> None:
    QA_SHEET_PATH.parent.mkdir(parents=True, exist_ok=True)
    panel_w, panel_h = 560, 560
    panel_files: list[tuple[str, str]] = []

    for idx, (label, glb_path) in enumerate(entries):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(glb_path))
        sync_untextured_diffuse_for_workbench()

        sc = bpy.context.scene
        arms = [o for o in sc.objects if o.type == "ARMATURE"]
        meshes = [o for o in sc.objects if o.type == "MESH" and o.name != "Icosphere"]
        body_meshes = [o for o in meshes if "outline" not in o.name.lower()] or meshes

        if arms:
            arm = arms[0]
            idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0] if bpy.data.actions else None)
            if idle_act:
                if not arm.animation_data:
                    arm.animation_data_create()
                arm.animation_data.action = idle_act
                f0, f1 = idle_act.frame_range
                sc.frame_set(int((f0 + f1) * 0.35))
        bpy.context.view_layer.update()

        dg = bpy.context.evaluated_depsgraph_get()
        pts = []
        for o in body_meshes:
            eo = o.evaluated_get(dg)
            me = eo.to_mesh()
            mw = eo.matrix_world
            pts.extend([mw @ v.co for v in me.vertices])
            eo.to_mesh_clear()

        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        sz = mx - mn
        center = (mn + mx) * 0.5
        span = max(sz.x, sz.y, sz.z, 0.5)

        cam = bpy.data.objects.new("QACam", bpy.data.cameras.new("QACam"))
        sc.collection.objects.link(cam)
        sc.camera = cam
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = span * 1.18
        cam.data.clip_start = 0.01
        cam.data.clip_end = span * 30.0

        dist = span * 3.8
        cam.location = center + Vector((dist * 0.44, -dist * 0.88, dist * 0.22))
        direction = (center - cam.location).normalized()
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")

        sc.render.engine = "BLENDER_WORKBENCH"
        sc.display.shading.color_type = "TEXTURE"
        sc.display.shading.light = "STUDIO"
        sc.display.shading.show_backface_culling = True
        if hasattr(sc.display.shading, "show_specular_highlight"):
            sc.display.shading.show_specular_highlight = False
        sc.render.film_transparent = True
        sc.render.resolution_x = panel_w
        sc.render.resolution_y = panel_h

        tmp_png = f"/tmp/moba_monster_qa_{idx}_{os.getpid()}.png"
        sc.render.filepath = tmp_png
        bpy.ops.render.render(write_still=True)

        kb = glb_path.stat().st_size / 1024.0
        full_label = f"{label}  ({kb:.0f} KB | Z:[{mn.z:.2f},{mx.z:.2f}])"
        panel_files.append((full_label, tmp_png))

    py_comp = f"""
import os
from PIL import Image, ImageDraw
panels = {json.dumps(panel_files)}
pw, ph = {panel_w}, {panel_h}
sheet = Image.new("RGBA", (pw * 3, ph * 2), (20, 27, 42, 255))
draw = ImageDraw.Draw(sheet)
coords = [(0, 0), (pw, 0), (pw * 2, 0), (0, ph), (pw, ph), (pw * 2, ph)]
for (x0, y0), (label, p) in zip(coords, panels):
    im = Image.open(p).convert("RGBA")
    sheet.alpha_composite(im, (x0, y0))
    draw.rectangle([(x0 + 8, y0 + 8), (x0 + pw - 8, y0 + 34)], fill=(12, 17, 28, 200))
    draw.text((x0 + 16, y0 + 14), label, fill=(250, 204, 21, 255))
    os.remove(p)
draw.line([(pw, 0), (pw, ph * 2)], fill=(71, 85, 105, 255), width=2)
draw.line([(pw * 2, 0), (pw * 2, ph * 2)], fill=(71, 85, 105, 255), width=2)
draw.line([(0, ph), (pw * 3, ph)], fill=(71, 85, 105, 255), width=2)
sheet.convert("RGB").save({str(QA_SHEET_PATH)!r})
"""
    subprocess.run(["python3", "-c", py_comp], check=True)
    print(f"[QA] Saved 6-panel Workbench contact sheet -> {QA_SHEET_PATH}", flush=True)


def main() -> None:
    entries = [
        ("1. RED BUFF: MAGMA TITAN", build_red_buff_magma_titan()),
        ("2. BLUE BUFF: FROST LEVIATHAN", build_blue_buff_frost_leviathan()),
        ("3. JUNGLE WOLF PACK", build_jungle_wolf_pack()),
        ("4. GIANT REEF CRAB", build_giant_reef_crab()),
        ("5. HUMANDRILL SWORDSMAN", build_humandrill_swordsman()),
        ("6. GRAND LINE SEA OSTRICH", build_sea_ostrich()),
    ]
    render_6panel_qa(entries)


if __name__ == "__main__":
    main()
