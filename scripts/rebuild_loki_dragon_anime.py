#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Anime Blender 4.2 Sculptor (V2 Sakuga Polish)
==========================================================================
Prince Loki — Form 4: Apex Mythical Zoan Black-Violet Thunder Dragon Níðhöggr
Output: /home/mhai/One piece game/public/models/heroes/loki_dragon.glb

Coordinate Convention (matches all GRAND BATTLE GROUDS hero GLBs):
  - Forward : -Y in Blender  (+Z in glTF / Three.js)
  - Left    : +X in Blender  (+X in glTF / Three.js) -> Iconic Bandaged Ancient Giant Horn!
  - Right   : -X in Blender  (-X in glTF / Three.js)
  - Up      : +Z in Blender  (+Y in glTF / Three.js)
  - Ground  : Z = 0.000 (all 4 clawed dragon feet solidly planted on Z = 0)

Run headless:
  blender --background --python "/home/mhai/One piece game/scripts/rebuild_loki_dragon_anime.py"
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
OUTPUT_GLB = PROJECT_ROOT / "public/models/heroes/loki_dragon.glb"
DEFAULT_PREVIEW_DIR = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch"
)


# ---------------------------------------------------------------------------
# Math & Spline Utilities
# ---------------------------------------------------------------------------
def catmull_rom(p0: Vector, p1: Vector, p2: Vector, p3: Vector, t: float) -> Vector:
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def sample_spline(pts: list[Vector], samples_per_seg: int = 4) -> list[Vector]:
    n = len(pts)
    if n < 2:
        return list(pts)
    out: list[Vector] = []
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            out.append(catmull_rom(p0, p1, p2, p3, t))
    out.append(pts[-1].copy())
    return out


def sample_scalar_spline(vals: list[float], samples_per_seg: int = 4) -> list[float]:
    n = len(vals)
    if n < 2:
        return list(vals)
    out: list[float] = []
    for i in range(n - 1):
        v0 = vals[max(0, i - 1)]
        v1 = vals[i]
        v2 = vals[i + 1]
        v3 = vals[min(n - 1, i + 2)]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            t2 = t * t
            t3 = t2 * t
            val = 0.5 * (
                (2.0 * v1)
                + (-v0 + v2) * t
                + (2.0 * v0 - 5.0 * v1 + 4.0 * v2 - v3) * t2
                + (-v0 + 3.0 * v1 - 3.0 * v2 + v3) * t3
            )
            out.append(max(0.003, val))
    out.append(max(0.003, vals[-1]))
    return out


def compute_frames(
    points: list[Vector], up_hint: Vector = Vector((0.0, 0.0, 1.0))
) -> list[tuple[Vector, Vector, Vector]]:
    """Parallel-transport frames (tangent, right, up) along a 3D polyline."""
    n = len(points)
    tangents: list[Vector] = []
    for i in range(n):
        if i == 0:
            t = (points[1] - points[0]).normalized()
        elif i == n - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0.0, 1.0, 0.0))
        tangents.append(t)

    frames: list[tuple[Vector, Vector, Vector]] = []
    t0 = tangents[0]
    hint = up_hint.copy()
    if abs(t0.dot(hint)) > 0.94:
        hint = Vector((0.0, -1.0, 0.0))
    r0 = t0.cross(hint)
    if r0.length < 1e-6:
        r0 = Vector((1.0, 0.0, 0.0))
    r0.normalize()
    u0 = r0.cross(t0).normalized()
    frames.append((t0, r0, u0))

    for i in range(1, n):
        t_prev, r_prev, u_prev = frames[-1]
        t_cur = tangents[i]
        rot_axis = t_prev.cross(t_cur)
        if rot_axis.length > 1e-6:
            dot = max(-1.0, min(1.0, t_prev.dot(t_cur)))
            angle = math.acos(dot)
            q = Quaternion(rot_axis.normalized(), angle)
            r_cur = (q @ r_prev).normalized()
            u_cur = (q @ u_prev).normalized()
        else:
            r_cur = r_prev.copy()
            u_cur = u_prev.copy()
        r_cur = (r_cur - t_cur * r_cur.dot(t_cur)).normalized()
        u_cur = r_cur.cross(t_cur).normalized()
        frames.append((t_cur, r_cur, u_cur))
    return frames


# ---------------------------------------------------------------------------
# Procedural Anime Texture Generators (Vectorized NumPy -> Packed PNGs)
# ---------------------------------------------------------------------------
def make_packed_image(name: str, rgba: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    h, w, _ = rgba.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    flat = np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel()
    img.pixels.foreach_set(flat)
    img.pack()
    return img


def generate_textures() -> dict[str, bpy.types.Image]:
    tex: dict[str, bpy.types.Image] = {}

    # 1. Obsidian-Violet Diamond Anime Dragon Scales (Albedo + Normal, 512x512 seamless)
    size = 512
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)
    nx, ny = 14.0, 14.0
    u = xx * nx
    v = yy * ny
    row = np.floor(v)
    u_shift = u + 0.5 * (row % 2.0)
    fu = (u_shift % 1.0) - 0.5
    fv = (v % 1.0) - 0.5
    d1 = np.abs(fu) * 1.15 + np.abs(fv) * 0.92
    u2 = u + 0.5 * ((row + 1.0) % 2.0)
    fu2 = (u2 % 1.0) - 0.5
    fv2 = ((v + 0.5) % 1.0) - 0.5
    d2 = np.abs(fu2) * 1.15 + np.abs(fv2) * 0.92

    h1 = np.clip(1.0 - d1 * 1.65, 0.0, 1.0)
    h2 = np.clip(1.0 - d2 * 1.65, 0.0, 1.0)
    scale_h = np.maximum(h1, h2)
    ridge = np.power(scale_h, 0.62)
    crease = np.clip((scale_h - 0.14) / 0.20, 0.0, 1.0)

    mottle = 0.5 + 0.5 * np.sin(xx * math.tau * 3.0 + np.cos(yy * math.tau * 2.0))
    # Deep rich obsidian-violet #14101f with crisp manga scale highlights & ink grooves
    r = (0.022 + 0.052 * ridge + 0.016 * mottle * ridge) * (0.34 + 0.66 * crease)
    g = (0.016 + 0.036 * ridge + 0.008 * mottle * ridge) * (0.34 + 0.66 * crease)
    b = (0.044 + 0.104 * ridge + 0.028 * mottle * ridge) * (0.38 + 0.62 * crease)
    a = np.ones_like(r)
    tex["scales_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Scales_Albedo", np.stack([r, g, b, a], axis=-1), "sRGB"
    )

    gx = (np.roll(ridge, -1, axis=1) - np.roll(ridge, 1, axis=1)) * 2.8
    gy = (np.roll(ridge, -1, axis=0) - np.roll(ridge, 1, axis=0)) * 2.8
    nz = np.ones_like(gx)
    inv_len = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    tex["scales_normal"] = make_packed_image(
        "Tex_Nidhoggr_Scales_Normal",
        np.stack([(-gx * inv_len) * 0.5 + 0.5, (-gy * inv_len) * 0.5 + 0.5, (nz * inv_len) * 0.5 + 0.5, a], axis=-1),
        "Non-Color",
    )

    # 2. Deep Royal-Plum -> Crimson-Violet Veined Wing Membrane (512x512)
    edge_dark = np.clip(np.minimum(xx, 1.0 - xx) * 2.0, 0.0, 1.0)
    center_glow = np.power(edge_dark, 0.52) * np.clip(0.32 + 0.88 * yy, 0.0, 1.0)
    rim_shadow = 1.0 - 0.42 * np.power(np.clip((yy - 0.76) / 0.24, 0.0, 1.0), 1.5)

    # Branching organic leather wing veins + stretch tension lines
    v1 = np.abs(np.sin((xx * 6.5 + 0.14 * np.sin(yy * 13.0)) * math.pi))
    v2 = np.abs(np.sin(((xx - 0.5) * 12.0 + yy * 4.2 + 0.22 * np.cos(xx * 8.0)) * math.pi))
    vein_mask = np.clip(
        (np.exp(-24.0 * v1 * v1) * 0.80 + np.exp(-32.0 * v2 * v2) * 0.48) * (0.38 + 0.62 * yy),
        0.0,
        1.0,
    )
    stretch = 0.5 + 0.5 * np.sin(yy * 50.0 + 2.5 * np.sin(xx * math.tau * 2.0))

    # Rich royal-plum #4d1459 -> luminous crimson-violet #9d2a78 -> dark plum ink veins
    wr = (0.17 + 0.48 * center_glow + 0.025 * stretch) * rim_shadow * (1.0 - 0.52 * vein_mask)
    wg = (0.036 + 0.092 * center_glow + 0.008 * stretch) * rim_shadow * (1.0 - 0.56 * vein_mask)
    wb = (0.21 + 0.30 * center_glow + 0.018 * stretch) * rim_shadow * (1.0 - 0.38 * vein_mask)
    tex["wing_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Wing_Albedo", np.stack([wr, wg, wb, a], axis=-1), "sRGB"
    )

    wh = vein_mask * 0.82 + stretch * 0.14
    wgx = (np.roll(wh, -1, axis=1) - np.roll(wh, 1, axis=1)) * 2.6
    wgy = (np.roll(wh, -1, axis=0) - np.roll(wh, 1, axis=0)) * 2.6
    wnz = np.ones_like(wgx)
    winv = 1.0 / np.sqrt(wgx * wgx + wgy * wgy + wnz * wnz)
    tex["wing_normal"] = make_packed_image(
        "Tex_Nidhoggr_Wing_Normal",
        np.stack([(-wgx * winv) * 0.5 + 0.5, (-wgy * winv) * 0.5 + 0.5, (wnz * winv) * 0.5 + 0.5, a], axis=-1),
        "Non-Color",
    )

    # 3. Blazing Golden Vertical-Slit Serpent Eye with Pitch-Black Sclera (256x256)
    es = 256
    ey, ex = np.mgrid[0:es, 0:es].astype(np.float32) / float(es)
    cx = (ex - 0.5) * 2.0
    cy = (ey - 0.5) * 2.0
    rad = np.sqrt(cx * cx + cy * cy)
    ang = np.arctan2(cy, cx)

    iris_mask = np.clip((0.64 - rad) / 0.07, 0.0, 1.0)
    streaks = 0.5 + 0.5 * np.sin(ang * 20.0 + rad * 10.0) * np.cos(ang * 8.0 - rad * 6.0)
    # Razor-sharp vertical serpent slit pupil
    slit_r = np.sqrt((cx / 0.098) ** 2 + (cy / 0.54) ** 2)
    pupil_mask = np.clip((slit_r - 0.90) / 0.14, 0.0, 1.0)

    t_rad = np.clip(rad / 0.62, 0.0, 1.0)
    er = (1.00 * (1.0 - 0.10 * t_rad) + 0.14 * streaks) * iris_mask * pupil_mask + 0.012 * (1.0 - iris_mask)
    eg = (0.92 * (1.0 - 0.56 * t_rad) + 0.10 * streaks) * iris_mask * pupil_mask + 0.008 * (1.0 - iris_mask)
    eb = (0.24 * (1.0 - 0.90 * t_rad)) * iris_mask * pupil_mask + 0.020 * (1.0 - iris_mask)
    ea = np.ones_like(er)
    tex["eye_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Eye_Albedo", np.stack([er, eg, eb, ea], axis=-1), "sRGB"
    )

    # 4. Left Horn Layered Ivory Cloth Bandage Texture (256x256)
    bs = 256
    by, bx = np.mgrid[0:bs, 0:bs].astype(np.float32) / float(bs)
    weave = 0.5 + 0.5 * np.sin(bx * math.tau * 38.0) * np.sin(by * math.tau * 38.0)
    seam = np.exp(-36.0 * np.sin(by * math.pi * 3.0) ** 2)
    dirt = 0.5 + 0.5 * np.sin(bx * math.tau * 4.0 + np.sin(by * math.tau * 3.0))
    br = (0.89 - 0.06 * weave - 0.07 * dirt) * (1.0 - 0.44 * seam)
    bg = (0.85 - 0.06 * weave - 0.08 * dirt) * (1.0 - 0.46 * seam)
    bb = (0.77 - 0.05 * weave - 0.09 * dirt) * (1.0 - 0.44 * seam)
    ba = np.ones_like(br)
    tex["bandage_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Bandage_Albedo", np.stack([br, bg, bb, ba], axis=-1), "sRGB"
    )
    bh = weave * 0.24 - seam * 0.88
    bgx = (np.roll(bh, -1, axis=1) - np.roll(bh, 1, axis=1)) * 2.4
    bgy = (np.roll(bh, -1, axis=0) - np.roll(bh, 1, axis=0)) * 2.4
    bnz = np.ones_like(bgx)
    binv = 1.0 / np.sqrt(bgx * bgx + bgy * bgy + bnz * bnz)
    tex["bandage_normal"] = make_packed_image(
        "Tex_Nidhoggr_Bandage_Normal",
        np.stack([(-bgx * binv) * 0.5 + 0.5, (-bgy * binv) * 0.5 + 0.5, (bnz * binv) * 0.5 + 0.5, ba], axis=-1),
        "Non-Color",
    )

    # 5. Pale Silver-Lavender Ventral Armor Scutes Texture (256x256)
    s_edge = np.exp(-40.0 * np.minimum(by, 1.0 - by) ** 2)
    s_side = np.clip(1.0 - np.abs(bx - 0.5) * 1.38, 0.38, 1.0)
    grain = 0.5 + 0.5 * np.sin(bx * math.tau * 16.0 + by * 4.0)
    sr = (0.78 * s_side + 0.03 * grain) * (1.0 - 0.50 * s_edge)
    sg = (0.74 * s_side + 0.025 * grain) * (1.0 - 0.52 * s_edge)
    sb = (0.85 * s_side + 0.03 * grain) * (1.0 - 0.44 * s_edge)
    tex["ventral_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Ventral_Albedo", np.stack([sr, sg, sb, ba], axis=-1), "sRGB"
    )

    # 6. Striated Ancient Giant Horn Keratin Texture (256x256)
    flute = 0.5 + 0.5 * np.sin(bx * math.tau * 14.0)
    rings = 0.5 + 0.5 * np.sin(by * math.tau * 22.0 + 0.3 * np.sin(bx * math.tau * 6.0))
    tip_dark = 1.0 - 0.62 * np.power(by, 1.25)
    hr = (0.095 + 0.075 * flute + 0.040 * rings) * tip_dark
    hg = (0.080 + 0.062 * flute + 0.034 * rings) * tip_dark
    hb = (0.135 + 0.105 * flute + 0.050 * rings) * tip_dark
    tex["horn_albedo"] = make_packed_image(
        "Tex_Nidhoggr_Horn_Albedo", np.stack([hr, hg, hb, ba], axis=-1), "sRGB"
    )
    hh = flute * 0.55 + rings * 0.45
    hgx = (np.roll(hh, -1, axis=1) - np.roll(hh, 1, axis=1)) * 2.1
    hgy = (np.roll(hh, -1, axis=0) - np.roll(hh, 1, axis=0)) * 2.1
    hnz = np.ones_like(hgx)
    hinv = 1.0 / np.sqrt(hgx * hgx + hgy * hgy + hnz * hnz)
    tex["horn_normal"] = make_packed_image(
        "Tex_Nidhoggr_Horn_Normal",
        np.stack([(-hgx * hinv) * 0.5 + 0.5, (-hgy * hinv) * 0.5 + 0.5, (hnz * hinv) * 0.5 + 0.5, ba], axis=-1),
        "Non-Color",
    )

    return tex


# ---------------------------------------------------------------------------
# Anime-Cel PBR Material Builder
# ---------------------------------------------------------------------------
def build_materials(tex: dict[str, bpy.types.Image]) -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {}

    def create_pbr(
        name: str,
        base_color: tuple[float, float, float, float],
        roughness: float = 0.58,
        metallic: float = 0.06,
        emissive_color: tuple[float, float, float, float] | None = None,
        emissive_strength: float = 0.0,
        albedo_tex: bpy.types.Image | None = None,
        normal_tex: bpy.types.Image | None = None,
        normal_strength: float = 0.55,
        emissive_tex: bpy.types.Image | None = None,
        double_sided: bool = False,
        uv_scale: tuple[float, float] = (1.0, 1.0),
    ) -> bpy.types.Material:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = not double_sided
        nt = mat.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (450, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (120, 0)
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.30

        if emissive_color is not None and emissive_strength > 0.0:
            bsdf.inputs["Emission Color"].default_value = emissive_color
            bsdf.inputs["Emission Strength"].default_value = emissive_strength

        if albedo_tex or normal_tex or emissive_tex:
            tex_coord = nt.nodes.new("ShaderNodeTexCoord")
            tex_coord.location = (-680, 0)
            if uv_scale != (1.0, 1.0):
                mapping = nt.nodes.new("ShaderNodeMapping")
                mapping.location = (-480, 0)
                mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
                nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])
                uv_out = mapping.outputs["Vector"]
            else:
                uv_out = tex_coord.outputs["UV"]

            if albedo_tex:
                img_node = nt.nodes.new("ShaderNodeTexImage")
                img_node.location = (-240, 200)
                img_node.image = albedo_tex
                nt.links.new(uv_out, img_node.inputs["Vector"])
                nt.links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])

            if emissive_tex:
                e_node = nt.nodes.new("ShaderNodeTexImage")
                e_node.location = (-240, -60)
                e_node.image = emissive_tex
                nt.links.new(uv_out, e_node.inputs["Vector"])
                nt.links.new(e_node.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = emissive_strength

            if normal_tex:
                n_img = nt.nodes.new("ShaderNodeTexImage")
                n_img.location = (-280, -320)
                n_img.image = normal_tex
                nt.links.new(uv_out, n_img.inputs["Vector"])
                n_map = nt.nodes.new("ShaderNodeNormalMap")
                n_map.location = (-40, -320)
                n_map.inputs["Strength"].default_value = normal_strength
                nt.links.new(n_img.outputs["Color"], n_map.inputs["Color"])
                nt.links.new(n_map.outputs["Normal"], bsdf.inputs["Normal"])

        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    mats["obsidian_scales"] = create_pbr(
        "Nidhoggr_ObsidianScales",
        (0.050, 0.036, 0.088, 1.0),
        roughness=0.64,
        metallic=0.06,
        albedo_tex=tex["scales_albedo"],
        normal_tex=tex["scales_normal"],
        normal_strength=0.68,
        uv_scale=(3.5, 5.5),
    )

    # Dark matte-satin obsidian armor (low metallic so NO grey flat specular blotches on snout/skull!)
    mats["dark_armor"] = create_pbr(
        "Nidhoggr_DarkPlateArmor",
        (0.062, 0.046, 0.108, 1.0),
        roughness=0.56,
        metallic=0.10,
        albedo_tex=tex["scales_albedo"],
        normal_tex=tex["scales_normal"],
        normal_strength=0.45,
        uv_scale=(2.0, 2.0),
    )

    mats["ventral_scutes"] = create_pbr(
        "Nidhoggr_VentralScutes",
        (0.76, 0.72, 0.84, 1.0),
        roughness=0.52,
        metallic=0.05,
        albedo_tex=tex["ventral_albedo"],
    )

    mats["jotun_horns"] = create_pbr(
        "Nidhoggr_JotunHorns",
        (0.095, 0.082, 0.138, 1.0),
        roughness=0.42,
        metallic=0.12,
        albedo_tex=tex["horn_albedo"],
        normal_tex=tex["horn_normal"],
        normal_strength=0.58,
    )

    mats["left_horn_bandage"] = create_pbr(
        "Nidhoggr_LeftHornBandage",
        (0.89, 0.85, 0.77, 1.0),
        roughness=0.86,
        metallic=0.0,
        albedo_tex=tex["bandage_albedo"],
        normal_tex=tex["bandage_normal"],
        normal_strength=0.58,
        double_sided=True,
    )

    mats["wing_membrane"] = create_pbr(
        "Nidhoggr_WingMembrane",
        (0.46, 0.11, 0.44, 1.0),
        roughness=0.56,
        metallic=0.03,
        emissive_color=(0.38, 0.08, 0.34, 1.0),
        emissive_strength=0.30,
        albedo_tex=tex["wing_albedo"],
        normal_tex=tex["wing_normal"],
        normal_strength=0.55,
        double_sided=True,
    )

    mats["wing_bones"] = create_pbr(
        "Nidhoggr_WingBones",
        (0.062, 0.046, 0.105, 1.0),
        roughness=0.52,
        metallic=0.12,
        albedo_tex=tex["scales_albedo"],
        normal_tex=tex["scales_normal"],
        normal_strength=0.45,
        uv_scale=(1.6, 4.0),
    )

    mats["dragon_eye"] = create_pbr(
        "Nidhoggr_DragonEyes",
        (1.0, 0.82, 0.18, 1.0),
        roughness=0.12,
        metallic=0.0,
        emissive_color=(1.0, 0.78, 0.14, 1.0),
        emissive_strength=4.0,
        albedo_tex=tex["eye_albedo"],
        emissive_tex=tex["eye_albedo"],
    )

    mats["ragnarok_gold"] = create_pbr(
        "Nidhoggr_RagnarokGold",
        (1.0, 0.84, 0.22, 1.0),
        roughness=0.20,
        metallic=0.08,
        emissive_color=(1.0, 0.76, 0.12, 1.0),
        emissive_strength=4.5,
    )

    mats["ragnarok_violet"] = create_pbr(
        "Nidhoggr_RagnarokViolet",
        (0.54, 0.12, 1.0, 1.0),
        roughness=0.22,
        metallic=0.08,
        emissive_color=(0.56, 0.08, 1.0, 1.0),
        emissive_strength=2.5,
    )

    mats["dorsal_blades"] = create_pbr(
        "Nidhoggr_DorsalBlades",
        (0.20, 0.08, 0.36, 1.0),
        roughness=0.40,
        metallic=0.22,
        emissive_color=(0.30, 0.08, 0.54, 1.0),
        emissive_strength=0.48,
    )

    mats["ivory_fangs"] = create_pbr(
        "Nidhoggr_IvoryFangs",
        (0.93, 0.89, 0.80, 1.0),
        roughness=0.28,
        metallic=0.04,
    )

    mats["ivory_talons"] = create_pbr(
        "Nidhoggr_RazorTalons",
        (0.85, 0.80, 0.71, 1.0),
        roughness=0.34,
        metallic=0.06,
    )

    mats["mouth_cavern"] = create_pbr(
        "Nidhoggr_MouthCavern",
        (0.18, 0.025, 0.09, 1.0),
        roughness=0.46,
        metallic=0.0,
        double_sided=True,
    )

    mats["serpent_tongue"] = create_pbr(
        "Nidhoggr_ForkedTongue",
        (0.66, 0.13, 0.27, 1.0),
        roughness=0.32,
        metallic=0.0,
    )

    mats["nostril_void"] = create_pbr(
        "Nidhoggr_NostrilVoid",
        (0.015, 0.010, 0.024, 1.0),
        roughness=0.90,
        metallic=0.0,
    )

    return mats


# ---------------------------------------------------------------------------
# High-Craft BMesh Anatomical Sculpting Primitives
# ---------------------------------------------------------------------------
def ensure_uv_layer(bm: bmesh.types.BMesh):
    uv = bm.loops.layers.uv.active
    if uv is None:
        uv = bm.loops.layers.uv.new("UVMap")
    return uv


def add_lofted_tube(
    bm: bmesh.types.BMesh,
    points: list[Vector],
    profiles: list[list[tuple[float, float]]],
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    cap_start: bool = True,
    cap_end: bool = True,
    sharp_indices: set[int] | None = None,
    uv_v_scale: float = 1.0,
    smooth: bool = True,
) -> list[list[bmesh.types.BMVert]]:
    uv_layer = ensure_uv_layer(bm)
    frames = compute_frames(points, up_hint)
    rings: list[list[bmesh.types.BMVert]] = []
    n_pts = len(points)
    n_seg = len(profiles[0])

    arc = [0.0]
    for i in range(1, n_pts):
        arc.append(arc[-1] + (points[i] - points[i - 1]).length)
    total_len = max(1e-5, arc[-1])

    for pt, (_, right, up), prof in zip(points, frames, profiles):
        ring = [bm.verts.new(pt + right * px + up * pz) for px, pz in prof]
        rings.append(ring)

    for i in range(n_pts - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        v0 = (arc[i] / total_len) * uv_v_scale
        v1 = (arc[i + 1] / total_len) * uv_v_scale
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            u0 = j / float(n_seg)
            u1 = (j + 1) / float(n_seg)
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.smooth = smooth
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

    if sharp_indices:
        for i in range(n_pts - 1):
            for j in sharp_indices:
                e = bm.edges.get((rings[i][j % n_seg], rings[i + 1][j % n_seg]))
                if e is not None:
                    e.smooth = False

    if cap_start and len(rings[0]) >= 3:
        center = sum((v.co for v in rings[0]), Vector()) / len(rings[0])
        cv = bm.verts.new(center)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                f = bm.faces.new((rings[0][jn], rings[0][j], cv))
                f.smooth = smooth
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass

    if cap_end and len(rings[-1]) >= 3:
        center = sum((v.co for v in rings[-1]), Vector()) / len(rings[-1])
        cv = bm.verts.new(center)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                f = bm.faces.new((rings[-1][j], rings[-1][jn], cv))
                f.smooth = smooth
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, uv_v_scale)
            except ValueError:
                pass

    return rings


def make_dragon_body_profile(
    rx: float,
    rz: float,
    dorsal_keel: float = 0.18,
    ventral_flat: float = 0.22,
    flank_pinch: float = 0.08,
    n_seg: int = 16,
) -> list[tuple[float, float]]:
    prof: list[tuple[float, float]] = []
    for k in range(n_seg):
        theta = (k / float(n_seg)) * math.tau
        sx = math.sin(theta)
        cz = math.cos(theta)
        x = sx * rx
        z = cz * rz

        if cz > 0.52:
            peak = ((cz - 0.52) / 0.48) ** 1.55
            z += rz * dorsal_keel * peak
            x *= 1.0 - 0.22 * peak

        if abs(cz) < 0.45:
            mid = 1.0 - abs(cz) / 0.45
            x *= 1.0 + flank_pinch * mid

        if cz < -0.48:
            bot = ((-cz) - 0.48) / 0.52
            z += rz * ventral_flat * bot
            x *= 1.0 - 0.06 * bot

        prof.append((x, z))
    return prof


def make_limb_profile(
    rx: float,
    rz: float,
    muscle_ridge: float = 0.15,
    n_seg: int = 12,
) -> list[tuple[float, float]]:
    """Chiseled, shredded anime muscular limb cross-section (ZERO spheres/sausages!)."""
    prof: list[tuple[float, float]] = []
    for k in range(n_seg):
        theta = (k / float(n_seg)) * math.tau
        sx = math.sin(theta)
        cz = math.cos(theta)
        facet = 1.0 + muscle_ridge * (0.55 * math.cos(2.0 * theta) + 0.35 * math.cos(3.0 * theta))
        prof.append((sx * rx * facet, cz * rz * facet))
    return prof


def add_curved_blade(
    bm: bmesh.types.BMesh,
    base_pos: Vector,
    forward_dir: Vector,
    up_dir: Vector,
    length: float,
    base_width: float,
    base_thick: float,
    sweep_back: float = 0.35,
    curve_side: float = 0.0,
    segs: int = 5,
) -> None:
    uv_layer = ensure_uv_layer(bm)
    f_dir = forward_dir.normalized()
    u_dir = (up_dir - f_dir * up_dir.dot(f_dir)).normalized()
    r_dir = f_dir.cross(u_dir).normalized()

    rings: list[list[bmesh.types.BMVert]] = []
    for i in range(segs):
        t = i / float(segs)
        pos = (
            base_pos
            + u_dir * (length * t)
            - f_dir * (length * sweep_back * (t * t))
            + r_dir * (length * curve_side * (t * t))
        )
        taper = (1.0 - t) ** 0.72
        w = base_width * taper
        th = base_thick * taper
        rings.append([
            bm.verts.new(pos + f_dir * w * 0.55),
            bm.verts.new(pos + r_dir * th * 0.50),
            bm.verts.new(pos - f_dir * w * 0.45),
            bm.verts.new(pos - r_dir * th * 0.50),
        ])

    tip_pos = (
        base_pos
        + u_dir * length
        - f_dir * (length * sweep_back)
        + r_dir * (length * curve_side)
    )
    v_tip = bm.verts.new(tip_pos)

    for i in range(segs - 1):
        v0 = i / float(segs)
        v1 = (i + 1) / float(segs)
        for j in range(4):
            jn = (j + 1) % 4
            f = bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
            f.smooth = False
            f.loops[0][uv_layer].uv = (j * 0.25, v0)
            f.loops[1][uv_layer].uv = ((j + 1) * 0.25, v0)
            f.loops[2][uv_layer].uv = ((j + 1) * 0.25, v1)
            f.loops[3][uv_layer].uv = (j * 0.25, v1)

    for j in range(4):
        jn = (j + 1) % 4
        f = bm.faces.new((rings[-1][j], rings[-1][jn], v_tip))
        f.smooth = False
        f.loops[0][uv_layer].uv = (j * 0.25, 0.9)
        f.loops[1][uv_layer].uv = ((j + 1) * 0.25, 0.9)
        f.loops[2][uv_layer].uv = (0.5, 1.0)

    f_base = bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
    f_base.smooth = False
    for lp in f_base.loops:
        lp[uv_layer].uv = (0.5, 0.0)


def add_beveled_armor_plate(
    bm: bmesh.types.BMesh,
    center: Vector,
    right: Vector,
    forward: Vector,
    normal: Vector,
    width: float,
    length: float,
    thickness: float,
    arch: float = 0.08,
    point_front: float = 0.14,
) -> None:
    uv_layer = ensure_uv_layer(bm)
    r = right.normalized()
    f = forward.normalized()
    n = normal.normalized()

    hw = width * 0.5
    hl = length * 0.5
    top_pts = [
        center - r * hw - f * hl + n * (thickness * 0.45 - arch),
        center - f * hl + n * (thickness + arch * 0.35),
        center + r * hw - f * hl + n * (thickness * 0.45 - arch),
        center - r * (hw * 0.92) + f * hl + n * (thickness * 0.30 - arch * 0.9),
        center + f * (hl + point_front * length) + n * (thickness * 0.85 + arch * 0.25),
        center + r * (hw * 0.92) + f * hl + n * (thickness * 0.30 - arch * 0.9),
    ]
    bot_pts = [
        center - r * (hw * 1.04) - f * (hl * 1.04) - n * (arch * 1.1),
        center - f * (hl * 1.04) - n * (thickness * 0.15),
        center + r * (hw * 1.04) - f * (hl * 1.04) - n * (arch * 1.1),
        center - r * (hw * 0.96) + f * (hl * 1.04) - n * (arch * 1.0),
        center + f * (hl + point_front * length * 1.05) - n * (thickness * 0.10),
        center + r * (hw * 0.96) + f * (hl * 1.04) - n * (arch * 1.0),
    ]
    tv = [bm.verts.new(p) for p in top_pts]
    bv = [bm.verts.new(p) for p in bot_pts]

    uv_top = [(0.05, 0.05), (0.5, 0.05), (0.95, 0.05), (0.08, 0.92), (0.5, 0.98), (0.92, 0.92)]

    for quad_idx in [(0, 1, 4, 3), (1, 2, 5, 4)]:
        fc = bm.faces.new(tuple(tv[k] for k in quad_idx))
        fc.smooth = False
        for lp, k in zip(fc.loops, quad_idx):
            lp[uv_layer].uv = uv_top[k]

    for a_i, b_i in [(0, 1), (1, 2), (2, 5), (5, 4), (4, 3), (3, 0)]:
        fc = bm.faces.new((bv[a_i], bv[b_i], tv[b_i], tv[a_i]))
        fc.smooth = False
        fc.loops[0][uv_layer].uv = (0.1, 0.0)
        fc.loops[1][uv_layer].uv = (0.9, 0.0)
        fc.loops[2][uv_layer].uv = (0.9, 0.18)
        fc.loops[3][uv_layer].uv = (0.1, 0.18)


def add_curved_fang(
    bm: bmesh.types.BMesh,
    root: Vector,
    direction: Vector,
    curve_dir: Vector,
    length: float,
    radius: float,
    segs: int = 4,
    sides: int = 6,
) -> None:
    d = direction.normalized()
    c = curve_dir - d * curve_dir.dot(d)
    c = c.normalized() if c.length > 1e-5 else Vector((0.0, 1.0, 0.0))
    pts = []
    profs = []
    for i in range(segs + 1):
        t = i / float(segs)
        pos = root + d * (length * t) + c * (length * 0.25 * t * t)
        pts.append(pos)
        r = max(0.002, radius * ((1.0 - t) ** 0.86))
        prof = [
            (math.sin((k / float(sides)) * math.tau) * r * 0.82, math.cos((k / float(sides)) * math.tau) * r * 1.18)
            for k in range(sides)
        ]
        profs.append(prof)
    add_lofted_tube(bm, pts, profs, up_hint=c, cap_start=True, cap_end=True, smooth=True)


def add_tapered_lightning_arc(
    bm: bmesh.types.BMesh,
    pts: list[Vector],
    mid_radius: float = 0.016,
    taper_both_ends: bool = True,
) -> None:
    """Razor-sharp, sleek tapered anime lightning arc (crisp diamond cross-section, zero clunky pipes)."""
    n = len(pts)
    profs = []
    for i in range(n):
        t = i / float(max(1, n - 1))
        if taper_both_ends:
            env = math.sin(t * math.pi) ** 0.65
            r = max(0.0025, mid_radius * env)
        else:
            r = max(0.0025, mid_radius * (1.0 - 0.88 * t))
        profs.append([(0.0, r * 1.15), (r * 0.85, 0.0), (0.0, -r * 1.15), (-r * 0.85, 0.0)])
    add_lofted_tube(bm, pts, profs, cap_start=True, cap_end=True, smooth=False)


def finalize_bmesh_object(
    bm: bmesh.types.BMesh,
    name: str,
    material: bpy.types.Material,
    split_sharp: bool = True,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material)

    if split_sharp:
        mod = obj.modifiers.new("SharpSplit", "EDGE_SPLIT")
        mod.use_edge_angle = False
        mod.use_edge_sharp = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)

    return obj


# ---------------------------------------------------------------------------
# 1. Unified Sculpted Heroic Dragon Body (Muscular S-Neck + Broad Chest + S-Tail)
# ---------------------------------------------------------------------------
BODY_CTRL_PTS = [
    Vector((0.0, -2.18, 3.88)),   # 0: Occiput / skull junction
    Vector((0.0, -2.02, 3.54)),   # 1: High muscular upper neck
    Vector((0.0, -1.78, 3.00)),   # 2: S-curve mid neck
    Vector((0.0, -1.44, 2.50)),   # 3: Powerful lower neck sweep
    Vector((0.0, -0.94, 2.18)),   # 4: Broad heroic chest keel!
    Vector((0.0, -0.28, 2.12)),   # 5: Deep predatory ribcage
    Vector((0.0, +0.36, 2.00)),   # 6: Tapered rear ribs
    Vector((0.0, +0.88, 1.90)),   # 7: Lean shredded feline waist
    Vector((0.0, +1.38, 1.86)),   # 8: Powerful muscular pelvis/haunches
    Vector((0.04, +1.92, 1.64)),  # 9: Tail root
    Vector((+0.36, +2.68, 1.26)), # 10: S-tail right sweep
    Vector((+0.20, +3.58, 1.08)), # 11: S-tail low apex
    Vector((-0.34, +4.42, 1.38)), # 12: S-tail left whip rise
    Vector((-0.46, +5.04, 1.98)), # 13: Curled raised whip
    Vector((-0.16, +5.34, 2.48)), # 14: Tail mace tip anchor
]
# Broad heroic chest + stronger muscular S-neck + lean waist + powerful haunches!
BODY_RX = [0.30, 0.36, 0.44, 0.60, 0.94, 0.98, 0.72, 0.54, 0.74, 0.48, 0.33, 0.24, 0.165, 0.105, 0.052]
BODY_RZ = [0.31, 0.38, 0.47, 0.63, 0.88, 0.92, 0.68, 0.53, 0.66, 0.46, 0.33, 0.24, 0.170, 0.110, 0.056]


def build_dragon_body_and_scutes(mats: dict[str, bpy.types.Material]):
    pts = sample_spline(BODY_CTRL_PTS, samples_per_seg=3)
    rxs = sample_scalar_spline(BODY_RX, samples_per_seg=3)
    rzs = sample_scalar_spline(BODY_RZ, samples_per_seg=3)

    bm_body = bmesh.new()
    profs = []
    n_pts = len(pts)
    for i, (rx, rz) in enumerate(zip(rxs, rzs)):
        t = i / float(n_pts - 1)
        keel = 0.20 if t < 0.65 else 0.25
        vflat = 0.24 if t < 0.58 else 0.15
        pinch = 0.09 if 0.20 < t < 0.58 else 0.05
        profs.append(
            make_dragon_body_profile(rx, rz, dorsal_keel=keel, ventral_flat=vflat, flank_pinch=pinch, n_seg=16)
        )

    add_lofted_tube(
        bm_body,
        pts,
        profs,
        up_hint=Vector((0.0, 0.0, 1.0)),
        cap_start=True,
        cap_end=True,
        sharp_indices={0},
        uv_v_scale=4.0,
        smooth=True,
    )

    bm_armor = bmesh.new()
    frames = compute_frames(pts, Vector((0.0, 0.0, 1.0)))

    # Overlapping armored obsidian dorsal scutes along neck, thoracic hump & tail
    for i in range(2, n_pts - 4, 2):
        pt = pts[i]
        tang, right, up = frames[i]
        rx, rz = rxs[i], rzs[i]
        t = i / float(n_pts - 1)
        if t > 0.86:
            continue
        plate_w = rx * (1.16 if t < 0.55 else 0.96)
        plate_l = 0.36 if t < 0.60 else 0.26
        plate_th = 0.072 if t < 0.60 else 0.048
        add_beveled_armor_plate(
            bm_armor,
            center=pt + up * (rz * 1.00),
            right=right,
            forward=-tang,
            normal=up,
            width=plate_w,
            length=plate_l,
            thickness=plate_th,
            arch=0.14 * rx,
            point_front=0.22,
        )

    # Chiseled lateral pectoral/ribcage armor plates (L & R)
    for side in (-1.0, 1.0):
        for idx in (10, 12, 14, 16, 18):
            pt = pts[idx]
            tang, right, up = frames[idx]
            rx, rz = rxs[idx], rzs[idx]
            s_dir = right * side
            out_n = (s_dir * 0.88 + up * 0.32).normalized()
            add_beveled_armor_plate(
                bm_armor,
                center=pt + s_dir * (rx * 0.93) + up * (rz * 0.12),
                right=up,
                forward=-tang,
                normal=out_n,
                width=rz * 0.72,
                length=0.40,
                thickness=0.060,
                arch=0.045,
                point_front=0.20,
            )

    # Iconic Wide Pale Silver-Lavender Segmented Ventral Throat, Chest & Belly Armor Scutes!
    bm_ventral = bmesh.new()
    for i in range(1, n_pts - 3):
        t = i / float(n_pts - 1)
        if t > 0.62 and (i % 2 == 1):
            continue
        pt = pts[i]
        tang, right, up = frames[i]
        rx, rz = rxs[i], rzs[i]
        v_pos = pt - up * (rz * 0.78)
        scute_w = rx * (1.42 if t < 0.28 else (1.32 if t < 0.58 else 1.08))
        scute_l = 0.20 if t < 0.28 else (0.30 if t < 0.58 else 0.24)
        scute_th = 0.062 if t < 0.58 else 0.040
        add_beveled_armor_plate(
            bm_ventral,
            center=v_pos,
            right=right,
            forward=tang,
            normal=-up,
            width=scute_w,
            length=scute_l,
            thickness=scute_th,
            arch=0.15 * rx,
            point_front=0.10,
        )

    body_obj = finalize_bmesh_object(bm_body, "Nidhoggr_Dragon_Body", mats["obsidian_scales"], split_sharp=True)
    armor_obj = finalize_bmesh_object(bm_armor, "Nidhoggr_DorsalArmor", mats["dark_armor"], split_sharp=True)
    ventral_obj = finalize_bmesh_object(bm_ventral, "Nidhoggr_VentralScutes", mats["ventral_scutes"], split_sharp=True)
    return body_obj, armor_obj, ventral_obj, pts, frames, rxs, rzs


# ---------------------------------------------------------------------------
# 2. Fierce Angular Oda Anime Dragon Skull, Jaws, Eyes, Fangs, Forked Tongue & Bandaged Horn
# ---------------------------------------------------------------------------
HEAD_PIVOT = Vector((0.0, -2.18, 3.92))
HEAD_PITCH = math.radians(-10.0)
JAW_LOCAL_PIVOT = Vector((0.0, -0.06, -0.20))
JAW_OPEN_ANGLE = math.radians(33.0)


def head_to_world(local_pt: Vector) -> Vector:
    rot = Matrix.Rotation(HEAD_PITCH, 3, "X")
    return HEAD_PIVOT + (rot @ local_pt)


def head_dir_to_world(local_dir: Vector) -> Vector:
    rot = Matrix.Rotation(HEAD_PITCH, 3, "X")
    return (rot @ local_dir).normalized()


def jaw_to_world(jaw_pt: Vector) -> Vector:
    j_rot = Matrix.Rotation(JAW_OPEN_ANGLE, 3, "X")
    h_pt = JAW_LOCAL_PIVOT + (j_rot @ jaw_pt)
    return head_to_world(h_pt)


def jaw_dir_to_world(jaw_dir: Vector) -> Vector:
    j_rot = Matrix.Rotation(JAW_OPEN_ANGLE, 3, "X")
    return head_dir_to_world(j_rot @ jaw_dir)


def build_skull_and_face(mats: dict[str, bpy.types.Material]):
    bm_skull = bmesh.new()
    bm_jaw = bmesh.new()
    bm_mouth = bmesh.new()
    bm_tongue = bmesh.new()
    bm_fangs = bmesh.new()
    bm_eyes = bmesh.new()
    bm_nostrils = bmesh.new()
    bm_gold = bmesh.new()
    bm_violet = bmesh.new()
    bm_horns = bmesh.new()
    bm_bandage = bmesh.new()

    # --- A. BROADER, FIERCER ANGULAR ODA ANIME DRAGON SKULL & CROCODILIAN SNOUT ---
    # 18% broader, sculpted rounded-angular crocodilian muzzle tip (ZERO flat grey nose cap!)
    skull_slices = [
        # (y, top_z, brow_x, brow_z, cheek_x, cheek_z, lip_x, lip_z, palate_z)
        (+0.22, +0.39, 0.29, +0.32, 0.43, +0.07, 0.38, -0.16, -0.11),  # 0: Occiput collar
        (-0.08, +0.46, 0.40, +0.39, 0.56, +0.09, 0.47, -0.15, -0.06),  # 1: Wide cranial temples & cheekbones
        (-0.36, +0.41, 0.45, +0.35, 0.50, +0.06, 0.43, -0.12, -0.02),  # 2: Rear orbital brow overhang
        (-0.62, +0.34, 0.35, +0.30, 0.41, +0.05, 0.38, -0.10, -0.01),  # 3: Mid-orbit deep eye socket
        (-0.88, +0.29, 0.25, +0.24, 0.34, +0.05, 0.32, -0.09, -0.01),  # 4: Pre-orbital snout pinch
        (-1.14, +0.26, 0.22, +0.22, 0.32, +0.06, 0.29, -0.09, -0.01),  # 5: Broad muscular maxilla
        (-1.36, +0.24, 0.21, +0.20, 0.30, +0.07, 0.26, -0.07, +0.00),  # 6: Flared crocodilian nostril box
        (-1.47, +0.16, 0.14, +0.14, 0.20, +0.04, 0.18, -0.05, +0.01),  # 7: Beveled muzzle front rim
        (-1.53, +0.08, 0.06, +0.07, 0.09, +0.02, 0.08, -0.02, +0.02),  # 8: Rounded-angular nose tip (no flat disc!)
    ]

    uv_skull = ensure_uv_layer(bm_skull)
    skull_rings: list[list[bmesh.types.BMVert]] = []
    for si, (y, tz, bx, bz, cx, cz, lx, lz, pz) in enumerate(skull_slices):
        sock_in = 0.095 if si in (2, 3) else 0.0
        ring_local = [
            Vector((0.0, y, tz)),
            Vector((bx, y, bz)),
            Vector((cx - sock_in, y, cz + 0.07)),
            Vector((cx, y, cz - 0.04)),
            Vector((lx, y, lz)),
            Vector((lx * 0.72, y, pz)),
            Vector((0.0, y, pz + 0.05)),
            Vector((-lx * 0.72, y, pz)),
            Vector((-lx, y, lz)),
            Vector((-cx, y, cz - 0.04)),
            Vector((-(cx - sock_in), y, cz + 0.07)),
            Vector((-bx, y, bz)),
        ]
        skull_rings.append([bm_skull.verts.new(head_to_world(p)) for p in ring_local])

    n_s = len(skull_rings)
    n_k = 12
    sharp_skull_cols = {0, 1, 3, 4, 8, 9, 11}
    for i in range(n_s - 1):
        v0 = i / float(n_s - 1)
        v1 = (i + 1) / float(n_s - 1)
        for j in range(n_k):
            jn = (j + 1) % n_k
            f = bm_skull.faces.new(
                (skull_rings[i][j], skull_rings[i][jn], skull_rings[i + 1][jn], skull_rings[i + 1][j])
            )
            f.smooth = (i >= n_s - 2) or (j not in (0, 11, 4, 5, 6, 7))
            f.loops[0][uv_skull].uv = (j / float(n_k), v0)
            f.loops[1][uv_skull].uv = ((j + 1) / float(n_k), v0)
            f.loops[2][uv_skull].uv = ((j + 1) / float(n_k), v1)
            f.loops[3][uv_skull].uv = (j / float(n_k), v1)

    for i in range(n_s - 2):
        for j in sharp_skull_cols:
            e = bm_skull.edges.get((skull_rings[i][j], skull_rings[i + 1][j]))
            if e:
                e.smooth = False

    for ring, rev in ((skull_rings[0], True), (skull_rings[-1], False)):
        ctr = sum((v.co for v in ring), Vector()) / len(ring)
        cv = bm_skull.verts.new(ctr)
        for j in range(n_k):
            jn = (j + 1) % n_k
            verts = (ring[jn], ring[j], cv) if rev else (ring[j], ring[jn], cv)
            f = bm_skull.faces.new(verts)
            f.smooth = True
            f.loops[0][uv_skull].uv = (j / float(n_k), 0.95)
            f.loops[1][uv_skull].uv = ((j + 1) / float(n_k), 0.95)
            f.loops[2][uv_skull].uv = (0.5, 1.0)

    # Fierce Sculpted Brow Blades + Angry Eyelid Hoods + Twin Nasal Horn Crests + Dark Sculpted Nostrils!
    for side in (-1.0, 1.0):
        # Heavy overhanging angry supraorbital brow blade (smooth sculpted obsidian with crisp sharp crest)
        brow_pts = [
            head_to_world(Vector((side * 0.28, -0.88, +0.27))),
            head_to_world(Vector((side * 0.40, -0.64, +0.31))),
            head_to_world(Vector((side * 0.49, -0.36, +0.39))),
            head_to_world(Vector((side * 0.46, -0.08, +0.44))),
            head_to_world(Vector((side * 0.36, +0.16, +0.45))),
        ]
        brow_profs = [
            [(0.0, 0.042), (0.042, 0.0), (0.0, -0.032), (-0.042, 0.0)],
            [(0.0, 0.075), (0.070, 0.0), (0.0, -0.050), (-0.070, 0.0)],
            [(0.0, 0.090), (0.078, 0.0), (0.0, -0.058), (-0.078, 0.0)],
            [(0.0, 0.068), (0.058, 0.0), (0.0, -0.044), (-0.058, 0.0)],
            [(0.0, 0.015), (0.015, 0.0), (0.0, -0.010), (-0.015, 0.0)],
        ]
        add_lofted_tube(bm_skull, brow_pts, brow_profs, cap_start=True, cap_end=True, sharp_indices={0}, smooth=True)

        # Sculpted angry upper & lower scaly eyelid rims tightly framing the glowing golden eye!
        lid_u_pts = [
            head_to_world(Vector((side * 0.34, -0.60, +0.16))),
            head_to_world(Vector((side * 0.42, -0.49, +0.24))),
            head_to_world(Vector((side * 0.46, -0.35, +0.25))),
        ]
        lid_l_pts = [
            head_to_world(Vector((side * 0.34, -0.59, +0.13))),
            head_to_world(Vector((side * 0.41, -0.48, +0.09))),
            head_to_world(Vector((side * 0.45, -0.35, +0.13))),
        ]
        lid_prof = [[(math.sin(k / 6.0 * math.tau) * 0.030, math.cos(k / 6.0 * math.tau) * 0.028) for k in range(6)]] * 3
        add_lofted_tube(bm_skull, lid_u_pts, lid_prof, cap_start=True, cap_end=True, smooth=True)
        add_lofted_tube(bm_skull, lid_l_pts, lid_prof, cap_start=True, cap_end=True, smooth=True)

        # Twin Nasal Horn Crests + Flared Crocodilian Nostril Cowls + Dark Pitch-Black Nostril Cavities!
        add_curved_blade(
            bm_skull,
            base_pos=head_to_world(Vector((side * 0.16, -1.22, +0.24))),
            forward_dir=head_dir_to_world(Vector((0.0, -1.0, 0.0))),
            up_dir=head_dir_to_world(Vector((side * 0.24, 0.44, 0.86))),
            length=0.25,
            base_width=0.16,
            base_thick=0.072,
            sweep_back=0.36,
            segs=4,
        )
        add_beveled_armor_plate(
            bm_skull,
            center=head_to_world(Vector((side * 0.22, -1.36, +0.19))),
            right=head_dir_to_world(Vector((0.0, -1.0, 0.0))),
            forward=head_dir_to_world(Vector((side * 0.35, 0.45, 0.82))),
            normal=head_dir_to_world(Vector((side * 0.72, -0.35, 0.60))),
            width=0.16,
            length=0.16,
            thickness=0.052,
            arch=0.025,
            point_front=0.20,
        )
        # Pitch-black slit nostril cavity tucked right under the nostril cowl
        bmesh.ops.create_icosphere(
            bm_nostrils,
            subdivisions=1,
            radius=0.042,
            matrix=Matrix.Translation(head_to_world(Vector((side * 0.19, -1.42, +0.15))))
            @ Matrix.Diagonal((0.75, 1.35, 0.65, 1.0)),
        )

        # 3 Swept-Back Cheekbone / Jaw-Angle Horn Spines (Signature Oda Dragon Ruff!)
        cheek_specs = [
            (Vector((side * 0.48, -0.24, +0.06)), Vector((side * 0.68, 0.70, 0.22)), 0.68, 0.15, 0.072),
            (Vector((side * 0.46, -0.14, -0.06)), Vector((side * 0.75, 0.65, 0.00)), 0.62, 0.14, 0.068),
            (Vector((side * 0.38, -0.06, -0.18)), Vector((side * 0.64, 0.72, -0.18)), 0.48, 0.12, 0.058),
        ]
        for bpos, udir, blen, bw, bth in cheek_specs:
            add_curved_blade(
                bm_skull,
                base_pos=head_to_world(bpos),
                forward_dir=head_dir_to_world(Vector((0.0, -1.0, 0.0))),
                up_dir=head_dir_to_world(udir),
                length=blen,
                base_width=bw,
                base_thick=bth,
                sweep_back=0.22,
                segs=4,
            )

        # Dramatic Spiky Obsidian Oda Head-Mane Crown Ruff (7 layered jagged blades per side!)
        mane_specs = [
            (Vector((side * 0.12, +0.02, +0.44)), Vector((side * 0.16, 0.56, 0.82)), 0.78, 0.20, 0.078),
            (Vector((side * 0.26, +0.06, +0.38)), Vector((side * 0.34, 0.58, 0.72)), 0.86, 0.21, 0.080),
            (Vector((side * 0.38, +0.12, +0.26)), Vector((side * 0.54, 0.60, 0.56)), 0.82, 0.20, 0.078),
            (Vector((side * 0.44, +0.18, +0.10)), Vector((side * 0.68, 0.62, 0.34)), 0.76, 0.19, 0.074),
            (Vector((side * 0.40, +0.26, -0.08)), Vector((side * 0.70, 0.64, 0.10)), 0.66, 0.17, 0.068),
            (Vector((side * 0.34, +0.36, -0.26)), Vector((side * 0.64, 0.68, -0.08)), 0.56, 0.15, 0.062),
            (Vector((side * 0.26, +0.46, -0.44)), Vector((side * 0.56, 0.72, -0.14)), 0.48, 0.14, 0.056),
        ]
        for bpos, udir, blen, bw, bth in mane_specs:
            add_curved_blade(
                bm_skull,
                base_pos=head_to_world(bpos),
                forward_dir=head_dir_to_world(Vector((0.0, -1.0, 0.0))),
                up_dir=head_dir_to_world(udir),
                length=blen,
                base_width=bw,
                base_thick=bth,
                sweep_back=0.25,
                segs=4,
            )

    # Central nasal-crest serrated armor ridge + crown apex fin
    for idx_n, (ny, nz, nlen) in enumerate([
        (+0.02, +0.44, 0.52),
        (-0.26, +0.40, 0.34),
        (-0.56, +0.33, 0.28),
        (-0.84, +0.28, 0.24),
        (-1.10, +0.25, 0.20),
    ]):
        add_curved_blade(
            bm_skull,
            base_pos=head_to_world(Vector((0.0, ny, nz))),
            forward_dir=head_dir_to_world(Vector((0.0, -1.0, 0.0))),
            up_dir=head_dir_to_world(Vector((0.0, 0.52, 0.85))),
            length=nlen,
            base_width=0.16 - idx_n * 0.015,
            base_thick=0.068,
            sweep_back=0.35,
            segs=4,
        )

    # --- B. BLAZING GOLDEN VERTICAL-SLIT SERPENT EYES + SLEEK ANIME EYE FLAME RIBBONS ---
    uv_eye = ensure_uv_layer(bm_eyes)
    for side in (-1.0, 1.0):
        eye_center = head_to_world(Vector((side * 0.365, -0.49, +0.175)))
        fwd_w = head_dir_to_world(Vector((side * 0.66, -0.75, -0.05)))
        up_w = head_dir_to_world(Vector((0.0, 0.08, 1.0)))
        right_w = fwd_w.cross(up_w).normalized()
        up_w = right_w.cross(fwd_w).normalized()

        r_h, r_v, r_d = 0.112, 0.082, 0.060
        lat_segs, lon_segs = 6, 14
        eye_rings = []
        v_apex = bm_eyes.verts.new(eye_center + fwd_w * r_d)
        for la in range(1, lat_segs + 1):
            phi = (la / float(lat_segs)) * (math.pi * 0.62)
            ring = []
            for lo in range(lon_segs):
                th = (lo / float(lon_segs)) * math.tau
                lx = math.cos(th) * math.sin(phi)
                lz = math.sin(th) * math.sin(phi)
                ld = math.cos(phi)
                co = eye_center + right_w * (lx * r_h) + up_w * (lz * r_v) + fwd_w * (ld * r_d)
                ring.append((bm_eyes.verts.new(co), 0.5 + lx * 0.48, 0.5 + lz * 0.48))
            eye_rings.append(ring)

        for lo in range(lon_segs):
            ln = (lo + 1) % lon_segs
            v1, u1, w1 = eye_rings[0][lo]
            v2, u2, w2 = eye_rings[0][ln]
            f = bm_eyes.faces.new((v_apex, v1, v2))
            f.smooth = True
            f.loops[0][uv_eye].uv = (0.5, 0.5)
            f.loops[1][uv_eye].uv = (u1, w1)
            f.loops[2][uv_eye].uv = (u2, w2)
        for la in range(lat_segs - 1):
            for lo in range(lon_segs):
                ln = (lo + 1) % lon_segs
                va, ua, wa = eye_rings[la][lo]
                vb, ub, wb = eye_rings[la][ln]
                vc, uc, wc = eye_rings[la + 1][ln]
                vd, ud, wd = eye_rings[la + 1][lo]
                f = bm_eyes.faces.new((va, vd, vc, vb))
                f.smooth = True
                f.loops[0][uv_eye].uv = (ua, wa)
                f.loops[1][uv_eye].uv = (ud, wd)
                f.loops[2][uv_eye].uv = (uc, wc)
                f.loops[3][uv_eye].uv = (ub, wb)

        # 3 Sweeping, razor-tapered golden anime eye-flame ribbons arching back off the angry brow!
        flame_curves = [
            (
                [
                    head_to_world(Vector((side * 0.41, -0.40, +0.19))),
                    head_to_world(Vector((side * 0.50, -0.24, +0.27))),
                    head_to_world(Vector((side * 0.56, -0.04, +0.40))),
                    head_to_world(Vector((side * 0.52, +0.18, +0.58))),
                ],
                0.020,
            ),
            (
                [
                    head_to_world(Vector((side * 0.42, -0.34, +0.23))),
                    head_to_world(Vector((side * 0.52, -0.16, +0.36))),
                    head_to_world(Vector((side * 0.59, +0.06, +0.46))),
                ],
                0.014,
            ),
            (
                [
                    head_to_world(Vector((side * 0.40, -0.43, +0.16))),
                    head_to_world(Vector((side * 0.49, -0.26, +0.21))),
                    head_to_world(Vector((side * 0.55, -0.08, +0.28))),
                ],
                0.012,
            ),
        ]
        for fpts, frad in flame_curves:
            add_tapered_lightning_arc(bm_gold, sample_spline(fpts, 3), mid_radius=frad, taper_both_ends=True)

    # --- C. ARTICULATED ROARING LOWER JAW + ARMORED CHIN PLATES & CHIN-BEARD SPIKES ---
    jaw_slices = [
        (+0.08, 0.42, +0.07, -0.22, 0.26, -0.10),
        (-0.26, 0.40, +0.06, -0.21, 0.25, -0.11),
        (-0.62, 0.34, +0.05, -0.19, 0.21, -0.10),
        (-0.98, 0.27, +0.04, -0.17, 0.16, -0.08),
        (-1.24, 0.20, +0.05, -0.16, 0.11, -0.05),
        (-1.35, 0.12, +0.03, -0.11, 0.05, -0.02),
    ]
    uv_jaw = ensure_uv_layer(bm_jaw)
    jaw_rings: list[list[bmesh.types.BMVert]] = []
    for y, ox, tz, bz, ix, fz in jaw_slices:
        ring_j = [
            Vector((0.0, y, fz)),
            Vector((ix, y, tz - 0.02)),
            Vector((ox, y, tz)),
            Vector((ox * 0.96, y, bz * 0.55)),
            Vector((ox * 0.58, y, bz)),
            Vector((0.0, y, bz - 0.025)),
            Vector((-ox * 0.58, y, bz)),
            Vector((-ox * 0.96, y, bz * 0.55)),
            Vector((-ox, y, tz)),
            Vector((-ix, y, tz - 0.02)),
        ]
        jaw_rings.append([bm_jaw.verts.new(jaw_to_world(p)) for p in ring_j])

    nj = len(jaw_rings)
    nk = 10
    for i in range(nj - 1):
        v0 = i / float(nj - 1)
        v1 = (i + 1) / float(nj - 1)
        for j in range(nk):
            jn = (j + 1) % nk
            f = bm_jaw.faces.new((jaw_rings[i][j], jaw_rings[i][jn], jaw_rings[i + 1][jn], jaw_rings[i + 1][j]))
            f.smooth = j in (0, 9) or (i == nj - 2)
            f.loops[0][uv_jaw].uv = (j / float(nk), v0)
            f.loops[1][uv_jaw].uv = ((j + 1) / float(nk), v0)
            f.loops[2][uv_jaw].uv = ((j + 1) / float(nk), v1)
            f.loops[3][uv_jaw].uv = (j / float(nk), v1)

    for ring, rev in ((jaw_rings[0], True), (jaw_rings[-1], False)):
        ctr = sum((v.co for v in ring), Vector()) / len(ring)
        cv = bm_jaw.verts.new(ctr)
        for j in range(nk):
            jn = (j + 1) % nk
            verts = (ring[jn], ring[j], cv) if rev else (ring[j], ring[jn], cv)
            f = bm_jaw.faces.new(verts)
            f.smooth = True
            for lp in f.loops:
                lp[uv_jaw].uv = (0.5, 0.5)

    # Fierce Armored Chin-Beard Spikes (canon Oda dragon detail!)
    for cx, cy, clen in [
        (0.0, -1.20, 0.28),
        (0.16, -1.02, 0.24),
        (-0.16, -1.02, 0.24),
        (0.26, -0.72, 0.21),
        (-0.26, -0.72, 0.21),
    ]:
        add_curved_blade(
            bm_jaw,
            base_pos=jaw_to_world(Vector((cx, cy, -0.17))),
            forward_dir=jaw_dir_to_world(Vector((0.0, -1.0, 0.0))),
            up_dir=jaw_dir_to_world(Vector((cx * 0.4, 0.45, -0.88))),
            length=clen,
            base_width=0.105,
            base_thick=0.052,
            sweep_back=0.24,
            segs=3,
        )

    # --- D. AIRTIGHT RECESSED CRIMSON-VIOLET MOUTH CAVERN + CHEEK JAW-HINGE MEMBRANES + RAGNAROK CORE ---
    # Deep airtight gullet dome (completely seals back of mouth cavity against sky/background!)
    gullet_pts = [
        head_to_world(Vector((0.0, -0.32, -0.19))),
        head_to_world(Vector((0.0, -0.04, -0.21))),
        head_to_world(Vector((0.0, +0.24, -0.28))),
    ]
    gullet_profs = [
        [(math.sin(k / 12.0 * math.tau) * rx, math.cos(k / 12.0 * math.tau) * rz) for k in range(12)]
        for rx, rz in [(0.37, 0.28), (0.35, 0.27), (0.16, 0.14)]
    ]
    add_lofted_tube(bm_mouth, gullet_pts, gullet_profs, cap_start=False, cap_end=True, smooth=True)

    # Muscular crimson jaw cheek-flaps sealing upper & lower jaw corners cleanly (zero side gaps!)
    uv_m = ensure_uv_layer(bm_mouth)
    for side in (-1.0, 1.0):
        u_back = head_to_world(Vector((side * 0.38, +0.04, -0.10)))
        u_mid = head_to_world(Vector((side * 0.36, -0.30, -0.08)))
        u_fwd = head_to_world(Vector((side * 0.33, -0.62, -0.07)))
        l_back = jaw_to_world(Vector((side * 0.37, +0.04, +0.03)))
        l_mid = jaw_to_world(Vector((side * 0.34, -0.28, +0.02)))
        l_fwd = jaw_to_world(Vector((side * 0.29, -0.56, +0.02)))
        inward_x = Vector((-side * 0.045, 0.0, 0.0))
        m_back = u_back.lerp(l_back, 0.5) + inward_x
        m_mid = u_mid.lerp(l_mid, 0.5) + inward_x * 0.85
        m_fwd = u_fwd.lerp(l_fwd, 0.5) + inward_x * 0.5

        grid_c = [
            [bm_mouth.verts.new(u_back), bm_mouth.verts.new(u_mid), bm_mouth.verts.new(u_fwd)],
            [bm_mouth.verts.new(m_back), bm_mouth.verts.new(m_mid), bm_mouth.verts.new(m_fwd)],
            [bm_mouth.verts.new(l_back), bm_mouth.verts.new(l_mid), bm_mouth.verts.new(l_fwd)],
        ]
        for r_i in range(2):
            for c_i in range(2):
                fc = bm_mouth.faces.new(
                    (grid_c[r_i][c_i], grid_c[r_i][c_i + 1], grid_c[r_i + 1][c_i + 1], grid_c[r_i + 1][c_i])
                )
                fc.smooth = True
                for lp in fc.loops:
                    lp[uv_m].uv = (0.5, 0.5)

        ug_pts = [
            head_to_world(Vector((side * 0.35, -0.38, -0.09))),
            head_to_world(Vector((side * 0.30, -0.88, -0.07))),
            head_to_world(Vector((side * 0.21, -1.32, -0.05))),
        ]
        ug_profs = [[(math.sin(k / 6.0 * math.tau) * 0.048, math.cos(k / 6.0 * math.tau) * 0.035) for k in range(6)]] * 3
        add_lofted_tube(bm_mouth, ug_pts, ug_profs, cap_start=True, cap_end=True, smooth=True)

        lg_pts = [
            jaw_to_world(Vector((side * 0.32, -0.26, +0.02))),
            jaw_to_world(Vector((side * 0.26, -0.82, +0.01))),
            jaw_to_world(Vector((side * 0.16, -1.20, +0.02))),
        ]
        lg_profs = [[(math.sin(k / 6.0 * math.tau) * 0.044, math.cos(k / 6.0 * math.tau) * 0.032) for k in range(6)]] * 3
        add_lofted_tube(bm_mouth, lg_pts, lg_profs, cap_start=True, cap_end=True, smooth=True)

    # Deeply recessed saturated violet-purple Ragnarok Thunder Core inside the gullet cavern!
    core_center = head_to_world(Vector((0.0, -0.06, -0.19)))
    bmesh.ops.create_icosphere(
        bm_violet,
        subdivisions=2,
        radius=0.115,
        matrix=Matrix.Translation(core_center) @ Matrix.Diagonal((1.05, 1.35, 0.90, 1.0)),
    )
    for side in (-1.0, 1.0):
        t_spark = [
            head_to_world(Vector((side * 0.03, -0.06, -0.18))),
            head_to_world(Vector((side * 0.12, -0.24, -0.15))),
            head_to_world(Vector((side * 0.08, -0.40, -0.21))),
            head_to_world(Vector((side * 0.14, -0.56, -0.17))),
        ]
        add_tapered_lightning_arc(bm_gold, t_spark, mid_radius=0.010, taper_both_ends=True)

    # --- E. ONE SLEEK ORGANIC CURVED FORKED SERPENT-DRAGON TONGUE (ZERO STRAY STICKS!) ---
    t_main_ctrl = [
        jaw_to_world(Vector((0.0, -0.16, -0.02))),
        jaw_to_world(Vector((0.0, -0.48, +0.05))),
        jaw_to_world(Vector((0.01, -0.86, +0.09))),
        jaw_to_world(Vector((0.02, -1.18, +0.04))),
        jaw_to_world(Vector((0.01, -1.36, -0.06))),  # clean organic bifurcation just past front fangs!
    ]
    t_pts = sample_spline(t_main_ctrl, samples_per_seg=3)
    t_profs = []
    for i in range(len(t_pts)):
        u = i / float(len(t_pts) - 1)
        w = 0.135 * (1.0 - 0.56 * u)
        h = 0.052 * (1.0 - 0.52 * u)
        prof = []
        for k in range(10):
            th = (k / 10.0) * math.tau
            sx, cz = math.sin(th), math.cos(th)
            groove = 0.72 if cz > 0.75 else 1.0
            prof.append((sx * w, cz * h * groove))
        t_profs.append(prof)
    add_lofted_tube(bm_tongue, t_pts, t_profs, cap_start=True, cap_end=False, smooth=True)

    # TWO sleek curving serpent-fork tips starting seamlessly inside the bifurcation tip!
    for fside in (-1.0, 1.0):
        fork_ctrl = [
            jaw_to_world(Vector((0.01 + fside * 0.022, -1.33, -0.05))),
            jaw_to_world(Vector((0.01 + fside * 0.062, -1.48, -0.14))),
            jaw_to_world(Vector((0.01 + fside * 0.120, -1.61, -0.21))),
            jaw_to_world(Vector((0.01 + fside * 0.155, -1.68, -0.19))),
        ]
        f_pts = sample_spline(fork_ctrl, samples_per_seg=3)
        f_profs = []
        for i in range(len(f_pts)):
            u = i / float(len(f_pts) - 1)
            rw = max(0.004, 0.036 * ((1.0 - u) ** 0.86))
            rh = max(0.003, 0.022 * ((1.0 - u) ** 0.86))
            f_profs.append([(math.sin(k / 6.0 * math.tau) * rw, math.cos(k / 6.0 * math.tau) * rh) for k in range(6)])
        add_lofted_tube(bm_tongue, f_pts, f_profs, cap_start=True, cap_end=True, smooth=True)

    # --- F. CURVED TAPERED IVORY SABER FANGS (UPPER & LOWER ROWS) ---
    upper_teeth = [
        (0.07, -1.42, -0.05, 0.13, 0.025),
        (0.19, -1.32, -0.06, 0.30, 0.048),  # HERO UPPER SABER FANG!
        (0.25, -1.14, -0.08, 0.20, 0.036),
        (0.28, -0.95, -0.08, 0.175, 0.032),
        (0.31, -0.76, -0.09, 0.155, 0.029),
        (0.34, -0.58, -0.10, 0.135, 0.026),
        (0.36, -0.40, -0.11, 0.110, 0.022),
    ]
    for side in (-1.0, 1.0):
        for tx, ty, tz, tlen, trad in upper_teeth:
            add_curved_fang(
                bm_fangs,
                root=head_to_world(Vector((side * tx, ty, tz + 0.02))),
                direction=head_dir_to_world(Vector((side * 0.04, -0.10, -1.0))),
                curve_dir=head_dir_to_world(Vector((-side * 0.12, 0.92, 0.0))),
                length=tlen,
                radius=trad,
                segs=4,
                sides=6,
            )

    lower_teeth = [
        (0.06, -1.26, +0.02, 0.11, 0.023),
        (0.16, -1.17, +0.02, 0.25, 0.042),  # HERO LOWER TUSK!
        (0.22, -0.98, +0.01, 0.165, 0.031),
        (0.26, -0.78, +0.02, 0.145, 0.028),
        (0.29, -0.58, +0.02, 0.125, 0.025),
        (0.32, -0.38, +0.03, 0.100, 0.021),
    ]
    for side in (-1.0, 1.0):
        for tx, ty, tz, tlen, trad in lower_teeth:
            add_curved_fang(
                bm_fangs,
                root=jaw_to_world(Vector((side * tx, ty, tz - 0.02))),
                direction=jaw_dir_to_world(Vector((side * 0.05, -0.08, +1.0))),
                curve_dir=jaw_dir_to_world(Vector((-side * 0.14, 0.90, 0.0))),
                length=tlen,
                radius=trad,
                segs=4,
                sides=6,
            )

    # --- G. COLOSSAL SWEEPING ANCIENT GIANT HORNS + LAYERED BANDAGED LEFT HORN (+X)! ---
    left_horn_pts: list[Vector] = []
    left_horn_rads: list[float] = []
    for side in (-1.0, 1.0):
        h_ctrl = [
            head_to_world(Vector((side * 0.24, -0.02, +0.34))),
            head_to_world(Vector((side * 0.64, +0.10, +0.38))),
            head_to_world(Vector((side * 1.08, +0.28, +0.64))),
            head_to_world(Vector((side * 1.32, +0.48, +1.14))),
            head_to_world(Vector((side * 1.24, +0.62, +1.64))),
            head_to_world(Vector((side * 0.96, +0.68, +2.00))),
        ]
        h_rads_ctrl = [0.205, 0.180, 0.150, 0.110, 0.062, 0.012]
        h_pts = sample_spline(h_ctrl, samples_per_seg=3)
        h_rads = sample_scalar_spline(h_rads_ctrl, samples_per_seg=3)
        if side > 0:
            left_horn_pts = h_pts
            left_horn_rads = h_rads

        h_profs = []
        for idx_h, r in enumerate(h_rads):
            t_h = idx_h / float(len(h_rads) - 1)
            ring_bump = 1.0 + 0.055 * math.sin(t_h * math.pi * 18.0) * (1.0 - t_h * 0.7)
            prof = []
            for k in range(12):
                ang = (k / 12.0) * math.tau
                flute = 1.0 + 0.042 * math.cos(ang * 5.0)
                prof.append(
                    (math.sin(ang) * r * ring_bump * flute * 1.08, math.cos(ang) * r * ring_bump * flute * 0.94)
                )
            h_profs.append(prof)
        add_lofted_tube(bm_horns, h_pts, h_profs, cap_start=True, cap_end=True, uv_v_scale=1.0, smooth=True)

        # Smooth sculpted dark-obsidian horn pedestal collar seamlessly joining skull crown
        collar_pts = h_pts[0:3]
        collar_profs = [
            [(math.sin(k / 10.0 * math.tau) * (r * 1.18), math.cos(k / 10.0 * math.tau) * (r * 1.12)) for k in range(10)]
            for r in h_rads[0:3]
        ]
        add_lofted_tube(bm_skull, collar_pts, collar_profs, cap_start=True, cap_end=True, smooth=True)

    # ICONIC LAYERED IVORY CLOTH BANDAGES ON LEFT HORN (+X) + 3 BOLD FLOWING FRAYED TAILS!
    lh_frames = compute_frames(left_horn_pts, Vector((0.0, 0.0, 1.0)))
    wrap_indices = list(range(3, 10))
    uv_band = ensure_uv_layer(bm_bandage)
    for wi, idx in enumerate(wrap_indices):
        p_a = left_horn_pts[idx]
        p_b = left_horn_pts[idx + 1]
        r_a = left_horn_rads[idx]
        r_b = left_horn_rads[idx + 1]
        t_a, rgt_a, up_a = lh_frames[idx]
        t_b, rgt_b, up_b = lh_frames[idx + 1]

        thick_a = 0.024 + 0.009 * (wi % 2)
        thick_b = 0.030 + 0.009 * ((wi + 1) % 2)
        seg_dir = (p_b - p_a).normalized()
        pa_ext = p_a - seg_dir * 0.026
        pb_ext = p_b + seg_dir * 0.026

        ring_a, ring_m, ring_b = [], [], []
        p_mid = (pa_ext + pb_ext) * 0.5
        r_mid = (r_a + r_b) * 0.5
        t_mid = (t_a + t_b).normalized()
        rgt_mid = (rgt_a + rgt_b).normalized()
        up_mid = (up_a + up_b).normalized()

        for k in range(12):
            ang = (k / 12.0) * math.tau
            slant = 0.025 * math.sin(ang + wi * 0.95)
            sx, cz = math.sin(ang), math.cos(ang)
            rad_a = r_a + thick_a
            rad_m = r_mid + max(thick_a, thick_b) + 0.011
            rad_b = r_b + thick_b

            ring_a.append(bm_bandage.verts.new(pa_ext + t_a * slant + rgt_a * (sx * rad_a * 1.08) + up_a * (cz * rad_a * 0.96)))
            ring_m.append(bm_bandage.verts.new(p_mid + t_mid * slant + rgt_mid * (sx * rad_m * 1.08) + up_mid * (cz * rad_m * 0.96)))
            ring_b.append(bm_bandage.verts.new(pb_ext + t_b * slant + rgt_b * (sx * rad_b * 1.08) + up_b * (cz * rad_b * 0.96)))

        for k in range(12):
            kn = (k + 1) % 12
            u0, u1 = k / 12.0, (k + 1) / 12.0
            for fverts, v_pair in [
                ((ring_a[k], ring_a[kn], ring_m[kn], ring_m[k]), (0.04, 0.50)),
                ((ring_m[k], ring_m[kn], ring_b[kn], ring_b[k]), (0.50, 0.96)),
            ]:
                fc = bm_bandage.faces.new(fverts)
                fc.smooth = True
                fc.loops[0][uv_band].uv = (u0, v_pair[0])
                fc.loops[1][uv_band].uv = (u1, v_pair[0])
                fc.loops[2][uv_band].uv = (u1, v_pair[1])
                fc.loops[3][uv_band].uv = (u0, v_pair[1])

    # 3 Bold Flowing Frayed Cloth Bandage Tails fluttering in the storm wind!
    tail_anchors = [
        (left_horn_pts[8], Vector((0.46, 0.50, 0.04)), 0.92, 0.115),
        (left_horn_pts[6], Vector((0.52, 0.62, -0.18)), 1.08, 0.125),
        (left_horn_pts[4], Vector((0.36, 0.56, -0.30)), 0.72, 0.095),
    ]
    for anchor, drift, tlen, width in tail_anchors:
        d_norm = drift.normalized()
        side_v = Vector((0.0, 0.0, 1.0)).cross(d_norm)
        side_v = side_v.normalized() if side_v.length > 1e-4 else Vector((1.0, 0.0, 0.0))
        up_v = d_norm.cross(side_v).normalized()

        ribbon_rows = []
        n_r = 8
        for ri in range(n_r):
            u = ri / float(n_r - 1)
            wave = math.sin(u * math.pi * 2.2) * 0.10 * u
            flutter = math.cos(u * math.pi * 1.7) * 0.07 * u
            cur_w = width * (1.0 - 0.68 * (u ** 1.35))
            c_pt = anchor + d_norm * (tlen * u) + up_v * wave + side_v * flutter
            v_l = bm_bandage.verts.new(c_pt - up_v * (cur_w * 0.5))
            v_m = bm_bandage.verts.new(c_pt + side_v * 0.018)
            v_r = bm_bandage.verts.new(c_pt + up_v * (cur_w * 0.5))
            ribbon_rows.append((v_l, v_m, v_r, u))

        for ri in range(n_r - 1):
            vl0, vm0, vr0, u0 = ribbon_rows[ri]
            vl1, vm1, vr1, u1 = ribbon_rows[ri + 1]
            for fverts, uv_pair in [
                ((vl0, vm0, vm1, vl1), (0.0, 0.5)),
                ((vm0, vr0, vr1, vm1), (0.5, 1.0)),
            ]:
                fc = bm_bandage.faces.new(fverts)
                fc.smooth = True
                fc.loops[0][uv_band].uv = (uv_pair[0], u0)
                fc.loops[1][uv_band].uv = (uv_pair[1], u0)
                fc.loops[2][uv_band].uv = (uv_pair[1], u1)
                fc.loops[3][uv_band].uv = (uv_pair[0], u1)

    skull_obj = finalize_bmesh_object(bm_skull, "Nidhoggr_SkullArmor", mats["dark_armor"], split_sharp=True)
    jaw_obj = finalize_bmesh_object(bm_jaw, "Nidhoggr_LowerJaw", mats["dark_armor"], split_sharp=True)
    mouth_obj = finalize_bmesh_object(bm_mouth, "Nidhoggr_MouthCavern", mats["mouth_cavern"], split_sharp=False)
    tongue_obj = finalize_bmesh_object(bm_tongue, "Nidhoggr_ForkedTongue", mats["serpent_tongue"], split_sharp=False)
    fangs_obj = finalize_bmesh_object(bm_fangs, "Nidhoggr_IvoryFangs", mats["ivory_fangs"], split_sharp=False)
    eyes_obj = finalize_bmesh_object(bm_eyes, "Nidhoggr_Eyes", mats["dragon_eye"], split_sharp=False)
    nostrils_obj = finalize_bmesh_object(bm_nostrils, "Nidhoggr_Nostrils", mats["nostril_void"], split_sharp=False)
    horns_obj = finalize_bmesh_object(bm_horns, "Nidhoggr_JotunHorns", mats["jotun_horns"], split_sharp=False)
    bandage_obj = finalize_bmesh_object(bm_bandage, "Nidhoggr_LeftHornBandage", mats["left_horn_bandage"], split_sharp=False)
    return {
        "skull": skull_obj,
        "jaw": jaw_obj,
        "mouth": mouth_obj,
        "tongue": tongue_obj,
        "fangs": fangs_obj,
        "eyes": eyes_obj,
        "nostrils": nostrils_obj,
        "horns": horns_obj,
        "bandage": bandage_obj,
        "bm_gold": bm_gold,
        "bm_violet": bm_violet,
    }


# ---------------------------------------------------------------------------
# 3. Four Powerful Shredded Predatory Quadruped Dragon Legs + Grounded Talons (Z = 0)
# ---------------------------------------------------------------------------
def build_predatory_legs(mats: dict[str, bpy.types.Material]):
    bm_limbs = bmesh.new()
    bm_armor = bmesh.new()
    bm_talons = bmesh.new()

    def build_clawed_paw(paw_center: Vector, side: float):
        paw_pts = [
            paw_center + Vector((0.0, +0.20, +0.18)),
            paw_center + Vector((0.0, +0.02, +0.14)),
            paw_center + Vector((0.0, -0.18, +0.11)),
        ]
        paw_profs = [
            make_dragon_body_profile(0.25, 0.13, dorsal_keel=0.06, ventral_flat=0.38, n_seg=10),
            make_dragon_body_profile(0.30, 0.13, dorsal_keel=0.05, ventral_flat=0.42, n_seg=10),
            make_dragon_body_profile(0.26, 0.11, dorsal_keel=0.04, ventral_flat=0.42, n_seg=10),
        ]
        add_lofted_tube(bm_limbs, paw_pts, paw_profs, cap_start=True, cap_end=True, smooth=True)

        toe_specs = [
            (side * 34.0, 0.40, 0.080, 0.36),
            (side * 6.0, 0.48, 0.088, 0.40),
            (-side * 18.0, 0.41, 0.080, 0.36),
            (-side * 58.0, 0.29, 0.070, 0.28),
        ]
        for yaw_deg, tlen, trad, clen in toe_specs:
            yaw = math.radians(yaw_deg)
            tdir = Vector((math.sin(yaw), -math.cos(yaw), 0.0)).normalized()
            p0 = paw_center + tdir * 0.17 + Vector((0.0, 0.0, 0.115))
            p1 = paw_center + tdir * (0.17 + tlen * 0.52) + Vector((0.0, 0.0, 0.145))
            p2 = paw_center + tdir * (0.17 + tlen) + Vector((0.0, 0.0, 0.064))
            add_lofted_tube(
                bm_limbs,
                [p0, p1, p2],
                [
                    make_limb_profile(trad, trad * 0.88, 0.10, n_seg=8),
                    make_limb_profile(trad * 0.92, trad * 0.84, 0.10, n_seg=8),
                    make_limb_profile(trad * 0.72, trad * 0.68, 0.08, n_seg=8),
                ],
                cap_start=True,
                cap_end=True,
                smooth=True,
            )

            talon_pts = [
                p2 - tdir * 0.03 + Vector((0.0, 0.0, 0.008)),
                p2 + tdir * (clen * 0.48) + Vector((0.0, 0.0, 0.030)),
                p2 + tdir * (clen * 0.84) + Vector((0.0, 0.0, -0.028)),
                p2 + tdir * clen + Vector((0.0, 0.0, -0.064)),
            ]
            talon_pts = [Vector((p.x, p.y, max(0.001, p.z))) for p in talon_pts]
            talon_profs = [
                [(0.0, tr * 1.18), (tr * 0.75, 0.0), (0.0, -tr * 0.88), (-tr * 0.75, 0.0)]
                for tr in (trad * 0.74, trad * 0.58, trad * 0.32, 0.006)
            ]
            add_lofted_tube(bm_talons, talon_pts, talon_profs, cap_start=True, cap_end=True, smooth=False)

    for side in (-1.0, 1.0):
        # --- POWERFUL CHISELED FORELEG (35% beefier shredded feline/draconic musculature!) ---
        fl_ctrl = [
            Vector((side * 0.76, -0.78, 2.42)),  # 0: Embedded scapula / shoulder ridge
            Vector((side * 1.14, -0.74, 1.98)),  # 1: Shredded broad deltoid shoulder
            Vector((side * 1.32, -0.48, 1.50)),  # 2: Muscular upper arm / triceps
            Vector((side * 1.36, -0.42, 1.24)),  # 3: Angular spurred elbow
            Vector((side * 1.32, -0.76, 0.80)),  # 4: Thick armored muscular forearm
            Vector((side * 1.26, -1.06, 0.34)),  # 5: Sinewy strong wrist
            Vector((side * 1.26, -1.26, 0.12)),  # 6: Broad anchored wrist-paw
        ]
        fl_rx = [0.44, 0.38, 0.31, 0.25, 0.27, 0.19, 0.22]
        fl_rz = [0.54, 0.44, 0.35, 0.29, 0.30, 0.20, 0.19]
        fl_pts = sample_spline(fl_ctrl, samples_per_seg=3)
        fl_rxs = sample_scalar_spline(fl_rx, samples_per_seg=3)
        fl_rzs = sample_scalar_spline(fl_rz, samples_per_seg=3)
        fl_profs = [make_limb_profile(rx, rz, 0.14, n_seg=12) for rx, rz in zip(fl_rxs, fl_rzs)]
        add_lofted_tube(bm_limbs, fl_pts, fl_profs, up_hint=Vector((0.0, -1.0, 0.0)), cap_start=True, cap_end=True, smooth=True)

        # Chiseled Shoulder-Blade Pauldron + Elbow Blade + Forearm Fin Spikes!
        add_beveled_armor_plate(
            bm_armor,
            center=Vector((side * 1.24, -0.76, 2.08)),
            right=Vector((0.0, -1.0, 0.0)),
            forward=Vector((side * 0.25, 0.15, -0.95)),
            normal=Vector((side * 0.88, -0.22, 0.42)),
            width=0.64,
            length=0.70,
            thickness=0.088,
            arch=0.075,
            point_front=0.28,
        )
        add_curved_blade(
            bm_armor,
            base_pos=Vector((side * 1.38, -0.34, 1.24)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.26, 0.88, 0.40)),
            length=0.52,
            base_width=0.17,
            base_thick=0.082,
            sweep_back=0.18,
            segs=4,
        )
        for fy, fz, flen in [(-0.58, 0.96, 0.34), (-0.82, 0.62, 0.26)]:
            add_curved_blade(
                bm_armor,
                base_pos=Vector((side * 1.40, fy, fz)),
                forward_dir=Vector((0.0, -1.0, 0.0)),
                up_dir=Vector((side * 0.35, 0.82, 0.42)),
                length=flen,
                base_width=0.13,
                base_thick=0.058,
                sweep_back=0.22,
                segs=3,
            )

        build_clawed_paw(Vector((side * 1.26, -1.30, 0.0)), side)

        # --- POWERFUL SHREDDED HINDLEG ---
        hl_ctrl = [
            Vector((side * 0.64, +1.24, 1.88)),  # 0: Embedded hip haunch
            Vector((side * 1.06, +0.98, 1.56)),  # 1: Shredded athletic thigh
            Vector((side * 1.28, +0.62, 1.14)),  # 2: Forward angular knee
            Vector((side * 1.30, +1.08, 0.86)),  # 3: Sinewy muscular calf
            Vector((side * 1.28, +1.46, 0.66)),  # 4: Sharp spurred hock
            Vector((side * 1.24, +1.24, 0.30)),  # 5: Taut metatarsal cannon
            Vector((side * 1.24, +0.98, 0.12)),  # 6: Grounded hind-paw ankle
        ]
        hl_rx = [0.42, 0.37, 0.28, 0.23, 0.19, 0.18, 0.21]
        hl_rz = [0.58, 0.48, 0.32, 0.27, 0.23, 0.19, 0.18]
        hl_pts = sample_spline(hl_ctrl, samples_per_seg=3)
        hl_rxs = sample_scalar_spline(hl_rx, samples_per_seg=3)
        hl_rzs = sample_scalar_spline(hl_rz, samples_per_seg=3)
        hl_profs = [make_limb_profile(rx, rz, 0.14, n_seg=12) for rx, rz in zip(hl_rxs, hl_rzs)]
        add_lofted_tube(bm_limbs, hl_pts, hl_profs, up_hint=Vector((0.0, -1.0, 0.0)), cap_start=True, cap_end=True, smooth=True)

        add_beveled_armor_plate(
            bm_armor,
            center=Vector((side * 1.16, +1.02, 1.62)),
            right=Vector((0.0, -1.0, 0.0)),
            forward=Vector((side * 0.22, -0.35, -0.90)),
            normal=Vector((side * 0.90, 0.18, 0.38)),
            width=0.62,
            length=0.66,
            thickness=0.080,
            arch=0.068,
            point_front=0.26,
        )
        add_curved_blade(
            bm_armor,
            base_pos=Vector((side * 1.30, +1.50, 0.68)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.18, 0.90, 0.35)),
            length=0.44,
            base_width=0.14,
            base_thick=0.068,
            sweep_back=0.15,
            segs=3,
        )

        build_clawed_paw(Vector((side * 1.24, +0.96, 0.0)), side)

    limbs_obj = finalize_bmesh_object(bm_limbs, "Nidhoggr_MuscularLimbs", mats["obsidian_scales"], split_sharp=False)
    limb_armor_obj = finalize_bmesh_object(bm_armor, "Nidhoggr_LimbArmor", mats["dark_armor"], split_sharp=True)
    talons_obj = finalize_bmesh_object(bm_talons, "Nidhoggr_DragonClaws", mats["ivory_talons"], split_sharp=True)
    return limbs_obj, limb_armor_obj, talons_obj


# ---------------------------------------------------------------------------
# 4. Majestic 5-Finger Sculpted Anime Dragon Wings (~11.2m Span!)
# ---------------------------------------------------------------------------
def build_majestic_wings(mats: dict[str, bpy.types.Material]):
    bm_bones = bmesh.new()
    bm_claws = bmesh.new()
    bm_mem = bmesh.new()
    uv_mem = ensure_uv_layer(bm_mem)

    def add_scalloped_membrane_bay(
        curve_a: list[Vector],
        curve_b: list[Vector],
        scallop_depth: float = 0.36,
        camber_y: float = 0.26,
        u_steps: int = 7,
        v_steps: int = 6,
        side: float = 1.0,
    ):
        def eval_poly(poly: list[Vector], t: float) -> Vector:
            if len(poly) == 1:
                return poly[0].copy()
            f = t * (len(poly) - 1)
            i0 = min(len(poly) - 2, max(0, int(math.floor(f))))
            frac = f - i0
            return poly[i0].lerp(poly[i0 + 1], frac)

        root_mid = (curve_a[0] + curve_b[0]) * 0.5
        tip_mid = (curve_a[-1] + curve_b[-1]) * 0.5
        inward_dir = root_mid - tip_mid
        inward_dir = inward_dir.normalized() if inward_dir.length > 1e-5 else Vector((-side, 0.0, 0.0))

        grid: list[list[bmesh.types.BMVert]] = []
        for iv in range(v_steps + 1):
            v = iv / float(v_steps)
            pa = eval_poly(curve_a, v)
            pb = eval_poly(curve_b, v)
            row: list[bmesh.types.BMVert] = []
            for iu in range(u_steps + 1):
                u = iu / float(u_steps)
                arch_u = math.sin(u * math.pi)
                scallop = inward_dir * (scallop_depth * arch_u * (v ** 1.75))
                billow = Vector((0.0, camber_y * arch_u * math.sin(v * math.pi * 0.85), 0.0))
                pos = pa.lerp(pb, u) + scallop + billow
                row.append(bm_mem.verts.new(pos))
            grid.append(row)

        for iv in range(v_steps):
            v0 = iv / float(v_steps)
            v1 = (iv + 1) / float(v_steps)
            for iu in range(u_steps):
                u0 = iu / float(u_steps)
                u1 = (iu + 1) / float(u_steps)
                if side > 0:
                    verts = (grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu])
                    uvs = ((u0, v0), (u1, v0), (u1, v1), (u0, v1))
                else:
                    verts = (grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1])
                    uvs = ((u0, v0), (u0, v1), (u1, v1), (u1, v0))
                try:
                    fc = bm_mem.faces.new(verts)
                    fc.smooth = True
                    for lp, uv_co in zip(fc.loops, uvs):
                        lp[uv_mem].uv = uv_co
                except ValueError:
                    pass

    for side in (-1.0, 1.0):
        p_shld = Vector((side * 0.68, -0.50, 2.58))
        p_elbow = Vector((side * 1.56, -0.02, 2.98))
        p_wrist = Vector((side * 3.00, -0.46, 4.98))

        arm_ctrl = [
            p_shld,
            Vector((side * 1.12, -0.26, 2.78)),
            p_elbow,
            Vector((side * 2.28, -0.26, 4.08)),
            p_wrist,
        ]
        arm_rads = [0.26, 0.19, 0.17, 0.145, 0.13]
        arm_pts = sample_spline(arm_ctrl, samples_per_seg=3)
        arm_r = sample_scalar_spline(arm_rads, samples_per_seg=3)
        arm_profs = [make_limb_profile(r * 1.12, r * 0.88, 0.15, n_seg=10) for r in arm_r]
        add_lofted_tube(bm_bones, arm_pts, arm_profs, cap_start=True, cap_end=True, smooth=True)

        # Elbow spur + leading wing-arm armor scutes
        add_curved_blade(
            bm_bones,
            base_pos=p_elbow,
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.35, 0.85, -0.35)),
            length=0.48,
            base_width=0.15,
            base_thick=0.068,
            sweep_back=0.18,
            segs=3,
        )

        # Towering Curved Wing Thumb-Claw (Alula)
        thumb_pts = [
            p_wrist + Vector((0.0, -0.04, 0.04)),
            p_wrist + Vector((side * 0.12, -0.24, 0.35)),
            p_wrist + Vector((side * 0.18, -0.46, 0.58)),
            p_wrist + Vector((side * 0.12, -0.62, 0.68)),
        ]
        thumb_profs = [
            [(0.0, r * 1.2), (r * 0.84, 0.0), (0.0, -r * 0.9), (-r * 0.84, 0.0)]
            for r in (0.095, 0.072, 0.038, 0.006)
        ]
        add_lofted_tube(bm_claws, thumb_pts, thumb_profs, cap_start=True, cap_end=True, smooth=False)
        add_curved_blade(
            bm_claws,
            base_pos=p_wrist + Vector((-side * 0.06, -0.02, 0.06)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((-side * 0.25, -0.45, 0.85)),
            length=0.30,
            base_width=0.095,
            base_thick=0.052,
            sweep_back=0.25,
            segs=3,
        )

        # 5 Graceful Curved Bony Wing-Fingers (Total wingspan ~11.15m!)
        finger_ctrl_list = [
            [
                p_wrist,
                Vector((side * 3.88, -0.34, 5.48)),
                Vector((side * 4.82, -0.04, 5.58)),
                Vector((side * 5.52, +0.34, 4.88)),
            ],
            [
                p_wrist,
                Vector((side * 3.96, -0.06, 4.82)),
                Vector((side * 4.80, +0.48, 4.28)),
                Vector((side * 5.36, +1.04, 3.48)),
            ],
            [
                p_wrist,
                Vector((side * 3.66, +0.12, 4.06)),
                Vector((side * 4.22, +0.76, 3.20)),
                Vector((side * 4.60, +1.34, 2.26)),
            ],
            [
                p_wrist,
                Vector((side * 3.22, +0.16, 3.50)),
                Vector((side * 3.46, +0.82, 2.50)),
                Vector((side * 3.54, +1.38, 1.58)),
            ],
            [
                p_wrist,
                Vector((side * 2.70, +0.18, 3.16)),
                Vector((side * 2.56, +0.74, 2.26)),
                Vector((side * 2.38, +1.22, 1.42)),
            ],
        ]
        finger_base_r = [0.088, 0.072, 0.065, 0.058, 0.052]

        sampled_fingers: list[list[Vector]] = []
        for f_idx, (f_ctrl, r0) in enumerate(zip(finger_ctrl_list, finger_base_r)):
            f_pts = sample_spline(f_ctrl, samples_per_seg=3)
            sampled_fingers.append(f_pts)
            n_fp = len(f_pts)
            f_profs = []
            for k in range(n_fp):
                u = k / float(n_fp - 1)
                knuckle = 1.0 + 0.25 * math.exp(-((u - 0.44) / 0.08) ** 2)
                r = max(0.012, r0 * ((1.0 - 0.82 * u) ** 0.85) * knuckle)
                f_profs.append(
                    [(math.sin(a / 6.0 * math.tau) * r, math.cos(a / 6.0 * math.tau) * r) for a in range(6)]
                )
            add_lofted_tube(bm_bones, f_pts, f_profs, cap_start=True, cap_end=True, smooth=True)

            tip_dir = (f_pts[-1] - f_pts[-2]).normalized()
            add_curved_blade(
                bm_claws,
                base_pos=f_pts[-1] - tip_dir * 0.05,
                forward_dir=Vector((0.0, -1.0, 0.0)),
                up_dir=tip_dir,
                length=0.24 if f_idx < 2 else 0.17,
                base_width=0.048,
                base_thick=0.030,
                sweep_back=0.08,
                segs=2,
            )

        for b_i, sc in enumerate([0.36, 0.38, 0.38, 0.34]):
            add_scalloped_membrane_bay(
                sampled_fingers[b_i],
                sampled_fingers[b_i + 1],
                scallop_depth=sc,
                camber_y=0.25,
                u_steps=7,
                v_steps=6,
                side=side,
            )

        flank_curve = sample_spline(
            [
                p_wrist,
                p_elbow,
                Vector((side * 1.04, +0.18, 2.40)),
                Vector((side * 0.72, +0.68, 1.88)),
            ],
            samples_per_seg=3,
        )
        add_scalloped_membrane_bay(
            sampled_fingers[4],
            flank_curve,
            scallop_depth=0.46,
            camber_y=0.22,
            u_steps=7,
            v_steps=6,
            side=side,
        )

        pro_a = sample_spline([p_shld, Vector((side * 1.68, -0.58, 3.72)), p_wrist], samples_per_seg=2)
        pro_b = sample_spline([p_shld, p_elbow, p_wrist], samples_per_seg=2)
        add_scalloped_membrane_bay(pro_a, pro_b, scallop_depth=0.0, camber_y=0.08, u_steps=3, v_steps=4, side=side)

    bones_obj = finalize_bmesh_object(bm_bones, "Nidhoggr_WingBones", mats["wing_bones"], split_sharp=False)
    claws_obj = finalize_bmesh_object(bm_claws, "Nidhoggr_WingClaws", mats["ivory_talons"], split_sharp=True)
    mem_obj = finalize_bmesh_object(bm_mem, "Nidhoggr_Wing_Membranes", mats["wing_membrane"], split_sharp=False)
    return bones_obj, claws_obj, mem_obj


# ---------------------------------------------------------------------------
# 5. Bold Continuous Dorsal Spine Crest + Spiked Tail Mace + Sleek Ragnarok Lightning
# ---------------------------------------------------------------------------
def build_dorsal_crest_mace_and_lightning(
    body_pts: list[Vector],
    body_frames: list[tuple[Vector, Vector, Vector]],
    body_rxs: list[float],
    body_rzs: list[float],
    bm_gold: bmesh.types.BMesh,
    bm_violet: bmesh.types.BMesh,
    mats: dict[str, bpy.types.Material],
):
    bm_crest = bmesh.new()
    bm_mace = bmesh.new()

    n = len(body_pts)
    # Taller, bolder continuous serrated obsidian-violet dorsal spine fins from crown down to tail mace!
    for i in range(1, n - 2):
        t = i / float(n - 1)
        if t < 0.02:
            continue
        if 0.22 < t < 0.78 and (i % 2 == 1):
            continue

        pt = body_pts[i]
        tang, right, up = body_frames[i]
        rz = body_rzs[i]

        if t < 0.24:
            h_len = 0.78 + 0.16 * math.sin(t / 0.24 * math.pi)
            bw = 0.25
            bth = 0.080
        elif t < 0.56:
            h_len = 0.84 - 0.22 * ((t - 0.24) / 0.32)
            bw = 0.27
            bth = 0.086
        else:
            u_tail = (t - 0.56) / 0.44
            h_len = max(0.22, 0.58 * (1.0 - 0.58 * u_tail))
            bw = max(0.11, 0.19 * (1.0 - 0.42 * u_tail))
            bth = max(0.038, 0.064 * (1.0 - 0.42 * u_tail))

        add_curved_blade(
            bm_crest,
            base_pos=pt + up * (rz * 0.94),
            forward_dir=-tang,
            up_dir=(up * 0.84 + tang * 0.50).normalized(),
            length=h_len,
            base_width=bw,
            base_thick=bth,
            sweep_back=0.36,
            segs=4,
        )

    # Colossal Spiked Norse Bladed Tail Mace Tip!
    tip_pt = body_pts[-1]
    t_tang, t_right, t_up = body_frames[-1]
    add_curved_blade(
        bm_mace,
        base_pos=tip_pt - t_tang * 0.10,
        forward_dir=t_up,
        up_dir=t_tang,
        length=1.02,
        base_width=0.26,
        base_thick=0.16,
        sweep_back=0.05,
        segs=4,
    )
    for fside in (-1.0, 1.0):
        add_curved_blade(
            bm_mace,
            base_pos=tip_pt - t_tang * 0.18 + t_right * (fside * 0.07),
            forward_dir=-t_tang,
            up_dir=(t_right * (fside * 0.84) + t_tang * 0.54).normalized(),
            length=0.78,
            base_width=0.30,
            base_thick=0.085,
            sweep_back=0.32,
            segs=4,
        )
        add_curved_blade(
            bm_mace,
            base_pos=tip_pt - t_tang * 0.46 + t_right * (fside * 0.07),
            forward_dir=-t_tang,
            up_dir=(t_right * (fside * 0.78) - t_tang * 0.42).normalized(),
            length=0.42,
            base_width=0.16,
            base_thick=0.062,
            sweep_back=0.20,
            segs=3,
        )

    bmesh.ops.create_icosphere(
        bm_gold,
        subdivisions=1,
        radius=0.085,
        matrix=Matrix.Translation(tip_pt + t_tang * 0.16) @ Matrix.Diagonal((1.4, 0.85, 1.4, 1.0)),
    )

    # Sleek, Sharp, Tapered Ragnarok Violet-Gold Lightning Crackle Arcs hugging the dorsal spine crest!
    # Broken into 4 dynamic overlapping anime lightning arcs (tapered sharply to needle points!)
    arc_ranges = [(2, 11, True), (9, 20, False), (18, 29, True), (27, n - 5, False)]
    for start_i, end_i, is_gold in arc_ranges:
        pts_a = []
        for k, idx in enumerate(range(start_i, min(end_i, n - 2))):
            pt = body_pts[idx]
            tang, right, up = body_frames[idx]
            rz = body_rzs[idx]
            zig = (1.0 if (k % 2 == 0) else -1.0) * (0.09 if is_gold else 0.11)
            lift = rz * 1.12 + (0.08 if k % 3 == 1 else 0.02)
            pts_a.append(pt + up * lift + right * zig)
        if len(pts_a) >= 3:
            add_tapered_lightning_arc(
                bm_gold if is_gold else bm_violet,
                pts_a,
                mid_radius=0.017 if is_gold else 0.016,
                taper_both_ends=True,
            )

    # Sharp branching sparks leaping off upper shoulders & tail mace!
    for idx_sp, side_s, is_g in [(7, 1.0, True), (13, -1.0, False), (19, 1.0, False), (25, -1.0, True)]:
        if idx_sp < n:
            pt = body_pts[idx_sp]
            tang, right, up = body_frames[idx_sp]
            rz = body_rzs[idx_sp]
            sp = [
                pt + up * (rz * 1.02),
                pt + up * (rz * 1.32) + right * (side_s * 0.22) - tang * 0.08,
                pt + up * (rz * 1.22) + right * (side_s * 0.42) + tang * 0.10,
                pt + up * (rz * 1.50) + right * (side_s * 0.56) + tang * 0.04,
            ]
            add_tapered_lightning_arc(
                bm_gold if is_g else bm_violet, sp, mid_radius=0.015, taper_both_ends=False
            )

    crest_obj = finalize_bmesh_object(bm_crest, "Nidhoggr_DorsalCrest", mats["dorsal_blades"], split_sharp=True)
    mace_obj = finalize_bmesh_object(bm_mace, "Nidhoggr_TailMace", mats["dark_armor"], split_sharp=True)
    gold_obj = finalize_bmesh_object(bm_gold, "Nidhoggr_RagnarokLightningGold", mats["ragnarok_gold"], split_sharp=False)
    violet_obj = finalize_bmesh_object(bm_violet, "Nidhoggr_RagnarokCoreViolet", mats["ragnarok_violet"], split_sharp=False)
    return crest_obj, mace_obj, gold_obj, violet_obj


# ---------------------------------------------------------------------------
# 6. Ground Enforcement & Clean Dragon Armature + Analytical Smooth Skinning
# ---------------------------------------------------------------------------
def snap_model_to_ground(mesh_objs: list[bpy.types.Object]) -> float:
    min_z = 1e9
    for obj in mesh_objs:
        for v in obj.data.vertices:
            wz = (obj.matrix_world @ v.co).z
            if wz < min_z:
                min_z = wz
    if abs(min_z) > 1e-5:
        dz = -min_z
        for obj in mesh_objs:
            for v in obj.data.vertices:
                v.co.z += dz
            obj.data.update()
        return dz
    return 0.0


def build_armature_and_skin(mesh_objs: list[bpy.types.Object], z_shift: float = 0.0) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("NidhoggrArmature_data")
    arm_obj = bpy.data.objects.new("NidhoggrArmature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name: str, head: tuple[float, float, float], tail: tuple[float, float, float], parent_name: str | None = None):
        b = eb.new(name)
        b.head = Vector((head[0], head[1], head[2] + z_shift))
        b.tail = Vector((tail[0], tail[1], tail[2] + z_shift))
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = False
        return b

    add_bone("Hips", (0.0, 1.36, 1.86), (0.0, 0.72, 1.92), None)
    add_bone("Spine", (0.0, 0.72, 1.92), (0.0, -0.30, 2.12), "Hips")
    add_bone("Chest", (0.0, -0.30, 2.12), (0.0, -1.24, 2.38), "Spine")
    add_bone("Neck", (0.0, -1.24, 2.38), (0.0, -1.86, 3.18), "Chest")
    add_bone("Neck2", (0.0, -1.86, 3.18), (0.0, -2.18, 3.92), "Neck")
    add_bone("Head", (0.0, -2.18, 3.92), (0.0, -3.45, 3.74), "Neck2")
    j_piv = head_to_world(JAW_LOCAL_PIVOT)
    j_tip = jaw_to_world(Vector((0.0, -1.22, -0.05)))
    add_bone("Jaw", (j_piv.x, j_piv.y, j_piv.z), (j_tip.x, j_tip.y, j_tip.z), "Head")

    for side, sfx in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"Wing_{sfx}", (side * 0.68, -0.50, 2.58), (side * 1.56, -0.02, 2.98), "Chest")
        add_bone(f"WingArm_{sfx}", (side * 1.56, -0.02, 2.98), (side * 3.00, -0.46, 4.98), f"Wing_{sfx}")
        add_bone(f"WingTip_{sfx}", (side * 3.00, -0.46, 4.98), (side * 5.25, +0.42, 4.12), f"WingArm_{sfx}")

    for side, sfx in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"UpperArm_{sfx}", (side * 1.08, -0.74, 2.02), (side * 1.36, -0.42, 1.24), "Chest")
        add_bone(f"LowerArm_{sfx}", (side * 1.36, -0.42, 1.24), (side * 1.26, -1.10, 0.30), f"UpperArm_{sfx}")
        add_bone(f"Hand_{sfx}", (side * 1.26, -1.10, 0.30), (side * 1.26, -1.62, 0.04), f"LowerArm_{sfx}")

    for side, sfx in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"UpperLeg_{sfx}", (side * 0.98, 1.02, 1.60), (side * 1.28, 0.62, 1.14), "Hips")
        add_bone(f"LowerLeg_{sfx}", (side * 1.28, 0.62, 1.14), (side * 1.28, 1.40, 0.58), f"UpperLeg_{sfx}")
        add_bone(f"Foot_{sfx}", (side * 1.28, 1.40, 0.58), (side * 1.24, 0.90, 0.04), f"LowerLeg_{sfx}")

    add_bone("Tail_1", (0.0, 1.44, 1.84), (0.34, 2.66, 1.26), "Hips")
    add_bone("Tail_2", (0.34, 2.66, 1.26), (0.18, 3.60, 1.08), "Tail_1")
    add_bone("Tail_3", (0.18, 3.60, 1.08), (-0.36, 4.48, 1.42), "Tail_2")
    add_bone("Tail_4", (-0.36, 4.48, 1.42), (-0.16, 5.45, 2.58), "Tail_3")

    bone_segs: dict[str, tuple[Vector, Vector]] = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
    bpy.ops.object.mode_set(mode="OBJECT")

    def dist_to_seg(p: Vector, a: Vector, b: Vector) -> float:
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    def weight_mesh_group(obj: bpy.types.Object, allowed_bones: list[str], sigma: float = 0.55):
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vgs = {bn: obj.vertex_groups.new(name=bn) for bn in allowed_bones}
        if len(allowed_bones) == 1:
            vgs[allowed_bones[0]].add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
            return

        inv_2s2 = 1.0 / (2.0 * sigma * sigma)
        for v in obj.data.vertices:
            co = v.co
            scores = [(math.exp(-(dist_to_seg(co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in allowed_bones]
            scores.sort(key=lambda x: x[0], reverse=True)
            top = scores[:3]
            tot = sum(w for w, _ in top)
            if tot < 1e-8:
                vgs[top[0][1]].add([v.index], 1.0, "REPLACE")
            else:
                for w, bn in top:
                    if w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")

    spine_chain = ["Hips", "Spine", "Chest", "Neck", "Neck2", "Tail_1", "Tail_2", "Tail_3", "Tail_4"]

    for obj in mesh_objs:
        nm = obj.name
        if nm in ("Nidhoggr_SkullArmor", "Nidhoggr_Eyes", "Nidhoggr_Nostrils", "Nidhoggr_JotunHorns", "Nidhoggr_LeftHornBandage"):
            weight_mesh_group(obj, ["Head"])
        elif nm in ("Nidhoggr_LowerJaw", "Nidhoggr_ForkedTongue"):
            weight_mesh_group(obj, ["Jaw"])
        elif nm == "Nidhoggr_MouthCavern":
            weight_mesh_group(obj, ["Head", "Jaw"], sigma=0.24)
        elif nm == "Nidhoggr_IvoryFangs":
            obj.parent = arm_obj
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm_obj
            vg_h = obj.vertex_groups.new(name="Head")
            vg_j = obj.vertex_groups.new(name="Jaw")
            for v in obj.data.vertices:
                dh = dist_to_seg(v.co, *bone_segs["Head"])
                dj = dist_to_seg(v.co, *bone_segs["Jaw"])
                (vg_j if dj < dh * 0.92 else vg_h).add([v.index], 1.0, "REPLACE")
        elif nm in ("Nidhoggr_WingBones", "Nidhoggr_WingClaws", "Nidhoggr_Wing_Membranes"):
            obj.parent = arm_obj
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm_obj
            wing_names = ["Chest", "Wing_L", "WingArm_L", "WingTip_L", "Wing_R", "WingArm_R", "WingTip_R"]
            vgs = {bn: obj.vertex_groups.new(name=bn) for bn in wing_names}
            inv_2s2 = 1.0 / (2.0 * 0.88 * 0.88)
            for v in obj.data.vertices:
                sfx = "L" if v.co.x >= 0.0 else "R"
                cands = [f"Wing_{sfx}", f"WingArm_{sfx}", f"WingTip_{sfx}"]
                if abs(v.co.x) < 1.25:
                    cands.append("Chest")
                scores = [(math.exp(-(dist_to_seg(v.co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in cands]
                scores.sort(key=lambda x: x[0], reverse=True)
                top = scores[:3]
                tot = sum(w for w, _ in top)
                for w, bn in top:
                    if tot > 1e-8 and w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")
        elif nm in ("Nidhoggr_MuscularLimbs", "Nidhoggr_LimbArmor", "Nidhoggr_DragonClaws"):
            obj.parent = arm_obj
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm_obj
            leg_names = [
                "Chest", "Hips",
                "UpperArm_L", "LowerArm_L", "Hand_L",
                "UpperArm_R", "LowerArm_R", "Hand_R",
                "UpperLeg_L", "LowerLeg_L", "Foot_L",
                "UpperLeg_R", "LowerLeg_R", "Foot_R",
            ]
            vgs = {bn: obj.vertex_groups.new(name=bn) for bn in leg_names}
            inv_2s2 = 1.0 / (2.0 * 0.36 * 0.36)
            for v in obj.data.vertices:
                sfx = "L" if v.co.x >= 0.0 else "R"
                if v.co.y < 0.15:
                    cands = [f"UpperArm_{sfx}", f"LowerArm_{sfx}", f"Hand_{sfx}"]
                    if abs(v.co.x) < 1.00 and v.co.z > 1.75:
                        cands.append("Chest")
                else:
                    cands = [f"UpperLeg_{sfx}", f"LowerLeg_{sfx}", f"Foot_{sfx}"]
                    if abs(v.co.x) < 0.90 and v.co.z > 1.50:
                        cands.append("Hips")
                scores = [(math.exp(-(dist_to_seg(v.co, *bone_segs[bn]) ** 2) * inv_2s2), bn) for bn in cands]
                scores.sort(key=lambda x: x[0], reverse=True)
                top = scores[:2]
                tot = sum(w for w, _ in top)
                for w, bn in top:
                    if tot > 1e-8 and w / tot > 0.01:
                        vgs[bn].add([v.index], w / tot, "REPLACE")
        elif nm == "Nidhoggr_TailMace":
            weight_mesh_group(obj, ["Tail_4"])
        elif nm in ("Nidhoggr_RagnarokLightningGold", "Nidhoggr_RagnarokCoreViolet"):
            weight_mesh_group(obj, ["Head"] + spine_chain, sigma=0.45)
        else:
            weight_mesh_group(obj, spine_chain, sigma=0.52)

    return arm_obj


# ---------------------------------------------------------------------------
# 7. Embedded Smooth Dragon Animations (9 NLA Clips)
# ---------------------------------------------------------------------------
def build_animations(arm_obj: bpy.types.Object) -> None:
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def clear_pose():
        for b in pb:
            b.location = (0.0, 0.0, 0.0)
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int, bone_list: list[str]):
        for bn in bone_list:
            if bn in pb:
                pb[bn].keyframe_insert(data_path="rotation_euler", frame=frame)
                if bn == "Hips":
                    pb[bn].keyframe_insert(data_path="location", frame=frame)

    def make_action(name: str, length: int, pose_fn, animated_bones: list[str], step: int = 4):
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
            key_all(fr, animated_bones)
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

    all_anim_bones = [
        "Hips", "Spine", "Chest", "Neck", "Neck2", "Head", "Jaw",
        "Wing_L", "WingArm_L", "WingTip_L", "Wing_R", "WingArm_R", "WingTip_R",
        "UpperArm_L", "LowerArm_L", "UpperArm_R", "LowerArm_R",
        "UpperLeg_L", "LowerLeg_L", "UpperLeg_R", "LowerLeg_R",
        "Tail_1", "Tail_2", "Tail_3", "Tail_4",
    ]

    def pose_idle(p, t):
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau - 0.8)
        p["Chest"].rotation_euler = (0.03 * s, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.04 * s, 0.0, 0.03 * math.sin(t * math.tau * 0.5))
        p["Neck2"].rotation_euler = (0.03 * s, 0.0, -0.02 * s)
        p["Head"].rotation_euler = (-0.03 * s, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.06 * (0.5 - 0.5 * math.cos(t * math.tau)), 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.06 * s, 0.04 * s)
        p["WingArm_L"].rotation_euler = (0.0, 0.08 * s2, 0.0)
        p["WingTip_L"].rotation_euler = (0.0, 0.06 * s2, 0.0)
        p["Wing_R"].rotation_euler = (0.0, -0.06 * s, -0.04 * s)
        p["WingArm_R"].rotation_euler = (0.0, -0.08 * s2, 0.0)
        p["WingTip_R"].rotation_euler = (0.0, -0.06 * s2, 0.0)
        p["Tail_1"].rotation_euler = (0.0, 0.0, 0.12 * s)
        p["Tail_2"].rotation_euler = (0.03 * s2, 0.0, 0.16 * s2)
        p["Tail_3"].rotation_euler = (-0.04 * s, 0.0, -0.18 * s)
        p["Tail_4"].rotation_euler = (0.05 * s2, 0.0, -0.14 * s2)

    def pose_run(p, t):
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        p["Hips"].location = (0.0, 0.0, 0.14 * abs(s))
        p["Spine"].rotation_euler = (0.14 * c, 0.0, 0.08 * s)
        p["Chest"].rotation_euler = (-0.12 * c, 0.0, -0.08 * s)
        p["Neck"].rotation_euler = (0.16, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.14, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.12 + 0.06 * abs(s), 0.0, 0.0)
        p["UpperArm_L"].rotation_euler = (0.42 * s, 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (-0.42 * s, 0.0, 0.0)
        p["UpperLeg_L"].rotation_euler = (-0.40 * s, 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (0.40 * s, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.24 * c, -0.16)
        p["Wing_R"].rotation_euler = (0.0, -0.24 * c, 0.16)
        p["Tail_1"].rotation_euler = (0.0, 0.0, 0.22 * s)
        p["Tail_2"].rotation_euler = (0.0, 0.0, -0.24 * c)

    def pose_attack(p, t):
        w = math.sin(min(1.0, t / 0.35) * math.pi) if t < 0.35 else 0.0
        st = math.sin(((t - 0.30) / 0.45) * math.pi) if 0.30 <= t <= 0.75 else 0.0
        p["Spine"].rotation_euler = (-0.18 * w + 0.22 * st, 0.0, 0.16 * w - 0.20 * st)
        p["Chest"].rotation_euler = (-0.16 * w + 0.18 * st, 0.0, 0.14 * w - 0.18 * st)
        p["Neck"].rotation_euler = (-0.28 * w + 0.36 * st, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.15 * w + 0.18 * st, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.34 * w - 0.12 * st, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.28 * w + 0.34 * st, 0.22 * st)
        p["Wing_R"].rotation_euler = (0.0, 0.28 * w - 0.34 * st, -0.22 * st)
        p["Tail_1"].rotation_euler = (0.0, 0.0, -0.35 * w + 0.48 * st)
        p["Tail_2"].rotation_euler = (0.0, 0.0, 0.45 * st)

    def pose_skill(p, t):
        arc = math.sin(t * math.pi)
        roar = math.sin(max(0.0, (t - 0.25) / 0.75) * math.pi)
        p["Chest"].rotation_euler = (-0.24 * arc, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.34 * arc, 0.0, 0.0)
        p["Neck2"].rotation_euler = (-0.16 * arc, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.18 * roar, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.42 * roar, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.40 * arc, 0.28 * roar)
        p["WingArm_L"].rotation_euler = (0.0, -0.22 * roar, 0.0)
        p["Wing_R"].rotation_euler = (0.0, 0.40 * arc, -0.28 * roar)
        p["WingArm_R"].rotation_euler = (0.0, 0.22 * roar, 0.0)
        p["Tail_1"].rotation_euler = (0.18 * arc, 0.0, 0.28 * math.sin(t * math.tau))
        p["Tail_3"].rotation_euler = (0.24 * roar, 0.0, -0.32 * math.sin(t * math.tau))

    def pose_guard(p, t):
        s = math.sin(t * math.tau)
        p["Chest"].rotation_euler = (0.12, 0.0, 0.0)
        p["Neck"].rotation_euler = (0.18, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.18, 0.28 + 0.04 * s, -0.46)
        p["WingArm_L"].rotation_euler = (0.0, 0.26, -0.32)
        p["Wing_R"].rotation_euler = (0.18, -0.28 - 0.04 * s, 0.46)
        p["WingArm_R"].rotation_euler = (0.0, -0.26, 0.32)

    def pose_dash(p, t):
        s = math.sin(t * math.tau)
        p["Spine"].rotation_euler = (0.22, 0.0, 0.0)
        p["Neck"].rotation_euler = (0.28, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.22, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.16 * s, -0.52)
        p["Wing_R"].rotation_euler = (0.0, -0.16 * s, 0.52)

    def pose_jump(p, t):
        arc = math.sin(t * math.pi)
        p["Chest"].rotation_euler = (-0.22 * arc, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.48 * math.cos(t * math.pi), 0.18 * arc)
        p["Wing_R"].rotation_euler = (0.0, 0.48 * math.cos(t * math.pi), -0.18 * arc)

    def pose_hit(p, t):
        arc = math.sin(t * math.pi)
        p["Chest"].rotation_euler = (-0.26 * arc, 0.0, 0.12 * arc)
        p["Neck"].rotation_euler = (-0.30 * arc, 0.0, -0.14 * arc)
        p["Jaw"].rotation_euler = (0.26 * arc, 0.0, 0.0)

    idle_act = make_action("idle", 72, pose_idle, all_anim_bones, step=6)
    make_action("run", 28, pose_run, all_anim_bones, step=4)
    make_action("dash", 20, pose_dash, all_anim_bones, step=4)
    make_action("jump", 24, pose_jump, all_anim_bones, step=4)
    make_action("guard", 32, pose_guard, all_anim_bones, step=8)
    make_action("attack", 24, pose_attack, all_anim_bones, step=3)
    make_action("skill", 36, pose_skill, all_anim_bones, step=4)
    make_action("ultimate", 44, pose_skill, all_anim_bones, step=4)
    make_action("hit", 16, pose_hit, all_anim_bones, step=4)

    arm_obj.animation_data.action = idle_act
    bpy.context.scene.frame_set(0)
    clear_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ---------------------------------------------------------------------------
# 8. Metrics, GLB Export & 5-Angle Verification Render
# ---------------------------------------------------------------------------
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


def render_5_angle_preview(preview_dir: Path) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 768
    scene.render.resolution_y = 576
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.09, 0.08, 0.14, 1.0)
        bg.inputs[1].default_value = 1.20

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=5.8, depth=0.04, location=(0.0, 0.4, -0.02))
    floor = bpy.context.active_object
    floor.name = "_PreviewFloor"
    fmat = bpy.data.materials.new("_PreviewFloorMat")
    fmat.use_nodes = True
    fbsdf = fmat.node_tree.nodes.get("Principled BSDF")
    fbsdf.inputs["Base Color"].default_value = (0.07, 0.06, 0.11, 1.0)
    fbsdf.inputs["Roughness"].default_value = 0.72
    floor.data.materials.append(fmat)

    light_specs = [
        ("_Key", (-7.5, -10.5, 9.5), 3600.0, (1.0, 0.96, 0.92), 2.5),
        ("_Fill", (8.5, -7.5, 5.2), 1700.0, (0.74, 0.80, 1.0), 3.0),
        ("_Rim", (0.5, 9.5, 7.5), 2800.0, (0.86, 0.58, 1.0), 2.2),
        ("_FaceKey", (-2.0, -6.5, 4.5), 620.0, (1.0, 0.95, 0.88), 1.2),
    ]
    for lname, loc, energy, col, rad in light_specs:
        ld = bpy.data.lights.new(lname, type="POINT")
        ld.energy = energy
        ld.color = col
        ld.shadow_soft_size = rad
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        scene.collection.objects.link(lo)

    cam_data = bpy.data.cameras.new("_PreviewCam")
    cam_data.clip_start = 0.05
    cam_data.clip_end = 150.0
    cam_obj = bpy.data.objects.new("_PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def look_at(pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 36.0):
        cam_data.lens = lens
        cam_obj.location = Vector(pos)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    preview_dir.mkdir(parents=True, exist_ok=True)
    views = [
        ("01_hero_34_front.png", (-8.0, -10.0, 4.7), (0.0, 0.2, 2.65), 36.0),
        ("02_face_bandaged_horn.png", (1.95, -5.55, 4.45), (0.20, -2.55, 4.02), 50.0),
        ("03_dead_front.png", (0.0, -13.0, 3.6), (0.0, 0.0, 2.75), 36.0),
        ("04_side_profile.png", (11.4, 0.6, 3.3), (0.0, 0.6, 2.60), 38.0),
        ("05_back_34.png", (7.8, 9.8, 5.2), (0.0, 0.5, 2.55), 36.0),
    ]
    for fname, pos, tgt, lens in views:
        look_at(pos, tgt, lens)
        scene.render.filepath = str(preview_dir / fname)
        bpy.ops.render.render(write_still=True)

    for tmp_name in ("_PreviewFloor", "_PreviewCam", "_Key", "_Fill", "_Rim", "_FaceKey"):
        o = bpy.data.objects.get(tmp_name)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)


def main():
    render_preview = "--render-preview" in sys.argv
    preview_dir = DEFAULT_PREVIEW_DIR
    for idx, arg in enumerate(sys.argv):
        if arg == "--preview-dir" and idx + 1 < len(sys.argv):
            preview_dir = Path(sys.argv[idx + 1])

    bpy.ops.wm.read_factory_settings(use_empty=True)

    tex = generate_textures()
    mats = build_materials(tex)

    body_obj, dorsal_armor_obj, ventral_obj, b_pts, b_frames, b_rxs, b_rzs = build_dragon_body_and_scutes(mats)
    head_parts = build_skull_and_face(mats)
    limbs_obj, limb_armor_obj, talons_obj = build_predatory_legs(mats)
    wing_bones_obj, wing_claws_obj, wing_mem_obj = build_majestic_wings(mats)
    crest_obj, mace_obj, gold_obj, violet_obj = build_dorsal_crest_mace_and_lightning(
        b_pts, b_frames, b_rxs, b_rzs, head_parts["bm_gold"], head_parts["bm_violet"], mats
    )

    mesh_objs = [
        body_obj,
        dorsal_armor_obj,
        ventral_obj,
        head_parts["skull"],
        head_parts["jaw"],
        head_parts["mouth"],
        head_parts["tongue"],
        head_parts["fangs"],
        head_parts["eyes"],
        head_parts["nostrils"],
        head_parts["horns"],
        head_parts["bandage"],
        limbs_obj,
        limb_armor_obj,
        talons_obj,
        wing_bones_obj,
        wing_claws_obj,
        wing_mem_obj,
        crest_obj,
        mace_obj,
        gold_obj,
        violet_obj,
    ]

    z_shift = snap_model_to_ground(mesh_objs)
    arm_obj = build_armature_and_skin(mesh_objs, z_shift=z_shift)
    build_animations(arm_obj)

    metrics = measure_scene(mesh_objs)
    print(
        f"[Nidhoggr] BUILT: meshes={metrics['meshes']} verts={metrics['verts']} "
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
    print(f"[Nidhoggr] EXPORTED GLB: {OUTPUT_GLB} ({size_kb:.1f} KB)", flush=True)

    if render_preview:
        render_5_angle_preview(preview_dir)


if __name__ == "__main__":
    main()
