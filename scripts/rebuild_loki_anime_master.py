#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Anime Blender 4.2 Sculptor for Prince Loki of Elbaf (v4.2 Masterpiece)
====================================================================================================
Faithful 1:1 Eiichiro Oda Vol. 111–112 (Ch. 1130–1142) anime/manga rebuild:
  1. public/models/heroes/loki_base.glb           (Form 1: Accursed Prince Loki)
  2. public/models/heroes/loki_ragnir.glb         (Form 2: Unchained Ragnir Thunder)
  3. public/models/heroes/loki_hybrid.glb         (Form 3: Hybrid Nidhoggr Prince)
  4. public/models/outfits/loki_elbaf_prince.glb  (Canon Elbaf Prince Outfit)

Coordinate convention (matches kaido_base.glb / luffy_post_ts.glb / UniversalAnimeModelLoader.ts):
  Blender Z-up: -Y = Front, +Y = Back, +Z = Up, +X = Anatomical Left (Viewer Right).
  glTF export (export_yup=True) maps Blender (X, Y, Z) -> glTF (X, Z, -Y), so Front becomes +Z.

Target Game-Ready Budget: 15,000–23,500 triangles per `.glb`, smooth normals + angle creases,
exact UniversalAnimeModelLoader.ts humanoid armature + 9 grounded combat NLA actions.
"""

from __future__ import annotations

import math
import shutil
import sys
import time
from pathlib import Path
from typing import Callable, Sequence

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

# ============================================================================
# PATHS & CONFIGURATION
# ============================================================================

REPO_ROOT = Path("/home/mhai/One piece game")
OUT_HEROES = REPO_ROOT / "public" / "models" / "heroes"
OUT_OUTFITS = REPO_ROOT / "public" / "models" / "outfits"
RENDER_DIR = Path("/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch")
CONTACT_HUMANOID = RENDER_DIR / "loki_anime_v4_humanoid.png"
CONTACT_FACE = RENDER_DIR / "loki_anime_v4_face.png"

FORMS = ("base", "ragnir", "hybrid")


# ============================================================================
# COLOR & MATERIAL UTILITIES (CLEAN ANIME PBR — ZERO BLOTCHY NOISE!)
# ============================================================================

def srgb_hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


def make_anime_material(
    name: str,
    hex_color: str,
    roughness: float = 0.65,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    specular: float = 0.35,
    coat_weight: float = 0.0,
    use_vertex_color: bool = False,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    col = srgb_hex_to_linear(hex_color)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = 0.25

    if use_vertex_color:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        vcol.location = (-360, 120)
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.location = (-130, 100)
        mix.inputs[6].default_value = col
        nt.links.new(vcol.outputs["Color"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    if emission_hex and emission_strength > 0.0:
        ecol = srgb_hex_to_linear(emission_hex)
        bsdf.inputs["Emission Color"].default_value = ecol
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_material_library(form: str) -> dict[str, bpy.types.Material]:
    is_ragnir = form == "ragnir"
    is_hybrid = form == "hybrid"

    rune_hex = "#38bdf8"
    rune_emit = 1.2
    if is_ragnir:
        rune_hex = "#67e8f9"
        rune_emit = 5.0
    elif is_hybrid:
        rune_hex = "#facc15"
        rune_emit = 5.2

    return {
        # Rich, warm athletic Oda anime tan skin — ZERO noise, crisp warm muscle shading!
        "skin": make_anime_material(
            "Loki_Skin", "#dc9e76", roughness=0.62, metallic=0.0, specular=0.24, use_vertex_color=True
        ),
        "hair_pink": make_anime_material(
            "Loki_HairPink", "#ec76ab", roughness=0.48, metallic=0.0, specular=0.38, use_vertex_color=True
        ),
        "hair_rose": make_anime_material(
            "Loki_HairRose", "#b84479", roughness=0.54, metallic=0.0, specular=0.32, use_vertex_color=True
        ),
        "helm_gunmetal": make_anime_material(
            "Loki_HelmGunmetal", "#1c212e", roughness=0.34, metallic=0.82, specular=0.55, coat_weight=0.25
        ),
        "brass": make_anime_material(
            "Loki_AntiqueBrass", "#cf9d34", roughness=0.28, metallic=0.88, specular=0.65
        ),
        "horn_obsidian": make_anime_material(
            "Loki_ObsidianHorn", "#151720", roughness=0.28, metallic=0.14, specular=0.55, coat_weight=0.35
        ),
        "bandage": make_anime_material(
            "Loki_BandageCloth", "#e4e1d8", roughness=0.84, metallic=0.0, specular=0.14, use_vertex_color=True
        ),
        "bandage_seam": make_anime_material(
            "Loki_BandageSeam", "#8a857c", roughness=0.88, metallic=0.0, specular=0.08
        ),
        "tattoo_crimson": make_anime_material(
            "Loki_CrimsonTattoo", "#8f1818", roughness=0.64, metallic=0.0, specular=0.18
        ),
        "leather_dark": make_anime_material(
            "Loki_DarkLeather", "#2a1b14", roughness=0.56, metallic=0.05, specular=0.35
        ),
        # Lush silver-grey wolf-fur pelt (matches loki_elbaf.jpg without blowing out pure white!)
        "fur_silver": make_anime_material(
            "Loki_WolfFurSilver", "#b8c0cf", roughness=0.86, metallic=0.0, specular=0.12, use_vertex_color=True
        ),
        "fur_violet": make_anime_material(
            "Loki_WolfFurViolet", "#591d87", roughness=0.84, metallic=0.0, specular=0.14, use_vertex_color=True
        ),
        "cloak_purple": make_anime_material(
            "Loki_RoyalCloak", "#431887", roughness=0.78, metallic=0.02, specular=0.18, use_vertex_color=True
        ),
        "cloak_lining": make_anime_material(
            "Loki_CloakLining", "#200d3f", roughness=0.88, metallic=0.0, specular=0.10
        ),
        "tabard_purple": make_anime_material(
            "Loki_TabardPurple", "#531da3", roughness=0.74, metallic=0.04, specular=0.22, use_vertex_color=True
        ),
        "trousers": make_anime_material(
            "Loki_TrousersDark", "#1b1826", roughness=0.72, metallic=0.02, specular=0.20, use_vertex_color=True
        ),
        "boots": make_anime_material(
            "Loki_BootLeather", "#231915", roughness=0.52, metallic=0.08, specular=0.35
        ),
        "boot_laces": make_anime_material(
            "Loki_BootLaces", "#a47f4e", roughness=0.78, metallic=0.0, specular=0.16
        ),
        "shackle_iron": make_anime_material(
            "Loki_IronShackle", "#343c4c", roughness=0.40, metallic=0.80, specular=0.55
        ),
        "ragnir_iron": make_anime_material(
            "Loki_RagnirIron", "#293040", roughness=0.34, metallic=0.84, specular=0.60
        ),
        "ragnir_rune": make_anime_material(
            "Loki_RagnirRuneGlow",
            rune_hex,
            roughness=0.20,
            metallic=0.10,
            emission_hex=rune_hex,
            emission_strength=rune_emit,
        ),
        "ragnir_wrap": make_anime_material(
            "Loki_RagnirShaftWrap", "#35251d", roughness=0.74, metallic=0.02, specular=0.20
        ),
        "teeth": make_anime_material(
            "Loki_FangedTeeth", "#f8f6f0", roughness=0.20, metallic=0.0, specular=0.55
        ),
        "tongue": make_anime_material(
            "Loki_TonguePink", "#e05a70", roughness=0.42, metallic=0.0, specular=0.45, use_vertex_color=True
        ),
        "mouth_dark": make_anime_material(
            "Loki_MouthDark", "#18050a", roughness=0.92, metallic=0.0, specular=0.04
        ),
        "goatee": make_anime_material(
            "Loki_GoateeDark", "#251520", roughness=0.82, metallic=0.0, specular=0.12
        ),
        # Hybrid Nidhoggr Dragon Materials
        "dragon_scale": make_anime_material(
            "Loki_NidhoggrScale",
            "#1a122c",
            roughness=0.30,
            metallic=0.44,
            specular=0.60,
            coat_weight=0.35,
            use_vertex_color=True,
        ),
        "dragon_ridge": make_anime_material(
            "Loki_NidhoggrRidge", "#311e54", roughness=0.34, metallic=0.52, specular=0.58
        ),
        "wing_membrane": make_anime_material(
            "Loki_WingMembrane", "#281145", roughness=0.56, metallic=0.08, specular=0.32, use_vertex_color=True
        ),
        "sclera_black": make_anime_material(
            "Loki_EyeBlackSclera", "#050509", roughness=0.14, metallic=0.0, specular=0.65
        ),
        "eye_gold": make_anime_material(
            "Loki_EyeGoldSerpentGlow",
            "#f59e0b",
            roughness=0.14,
            metallic=0.10,
            emission_hex="#fbbf24",
            emission_strength=4.5,
        ),
        "pupil_slit": make_anime_material(
            "Loki_EyeSlitPupil", "#040406", roughness=0.08, metallic=0.0, specular=0.35
        ),
        "claw_gold": make_anime_material(
            "Loki_DragonClawGold", "#d4a846", roughness=0.25, metallic=0.78, specular=0.65
        ),
        # Sculpted Anime Lightning VFX (names match shadow-exclude regex!)
        "lightning_cyan": make_anime_material(
            "Loki_LightningCyanGlow",
            "#7dd3fc",
            roughness=0.15,
            emission_hex="#38bdf8",
            emission_strength=6.5,
        ),
        "lightning_violet": make_anime_material(
            "Loki_LightningVioletGlow",
            "#c084fc",
            roughness=0.15,
            emission_hex="#a855f7",
            emission_strength=5.8,
        ),
        "lightning_gold": make_anime_material(
            "Loki_LightningGoldGlow",
            "#fde047",
            roughness=0.15,
            emission_hex="#facc15",
            emission_strength=6.5,
        ),
        "lightning_black": make_anime_material(
            "Loki_LightningBlackCore",
            "#0b0714",
            roughness=0.22,
            emission_hex="#4c1d95",
            emission_strength=1.2,
        ),
    }


# ============================================================================
# GEOMETRY & BMESH SCULPTING PRIMITIVES
# ============================================================================

def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def gauss(x: float, mu: float, sigma: float) -> float:
    d = (x - mu) / max(1e-6, sigma)
    return math.exp(-0.5 * d * d)


def compute_parallel_frames(
    pts: Sequence[Vector], up_hint: Vector = Vector((0.0, 0.0, 1.0))
) -> list[tuple[Vector, Vector, Vector]]:
    """Parallel-transport (Bishop) frames along a polyline — zero abrupt twisting."""
    n = len(pts)
    tangents: list[Vector] = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t.normalized() if t.length > 1e-7 else Vector((0.0, 0.0, 1.0)))

    t0 = tangents[0]
    ref = up_hint.normalized()
    if abs(t0.dot(ref)) > 0.94:
        ref = Vector((1.0, 0.0, 0.0)) if abs(t0.x) < 0.8 else Vector((0.0, 1.0, 0.0))
    n0 = (ref - t0 * ref.dot(t0)).normalized()
    b0 = t0.cross(n0).normalized()

    frames = [(t0, n0, b0)]
    prev_t, prev_n = t0, n0
    for i in range(1, n):
        ti = tangents[i]
        axis = prev_t.cross(ti)
        if axis.length > 1e-6:
            angle = math.acos(clamp(prev_t.dot(ti), -1.0, 1.0))
            rot = Quaternion(axis.normalized(), angle)
            ni = (rot @ prev_n).normalized()
        else:
            ni = prev_n.copy()
        ni = ni - ti * ni.dot(ti)
        ni = ni.normalized() if ni.length > 1e-6 else prev_n.copy()
        bi = ti.cross(ni).normalized()
        frames.append((ti, ni, bi))
        prev_t, prev_n = ti, ni
    return frames


def create_mesh_object(
    name: str,
    bm: bmesh.types.BMesh,
    material: bpy.types.Material,
    smooth: bool = True,
    recalc_normals: bool = True,
    shade_angle_deg: float | None = None,
    vcol_fn: Callable[[Vector, Vector], tuple[float, float, float, float]] | None = None,
) -> bpy.types.Object:
    if recalc_normals and len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))

    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(material)
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))

    if vcol_fn is not None:
        mesh.update()
        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        verts = mesh.vertices
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                v = verts[vi]
                col_attr.data[li].color = vcol_fn(v.co, v.normal)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    if shade_angle_deg is not None:
        bm2 = bmesh.new()
        bm2.from_mesh(mesh)
        thresh = math.radians(shade_angle_deg)
        for e in bm2.edges:
            if len(e.link_faces) == 2:
                e.smooth = e.calc_face_angle(0.0) <= thresh
        bm2.to_mesh(mesh)
        bm2.free()

    return obj


def loft_rings_into_bm(
    bm: bmesh.types.BMesh,
    rings: list[list[Vector]],
    close_u: bool = True,
    cap_start: bool = True,
    cap_end: bool = True,
) -> list[bmesh.types.BMFace]:
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    created_faces: list[bmesh.types.BMFace] = []
    n_rings = len(bm_rings)
    n_seg = len(bm_rings[0])
    u_count = n_seg if close_u else n_seg - 1

    for r in range(n_rings - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(u_count):
            j = (i + 1) % n_seg
            try:
                created_faces.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))
            except ValueError:
                pass

    if cap_start and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[0]), Vector()) / n_seg)
        r0 = bm_rings[0]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                created_faces.append(bm.faces.new((r0[j], r0[i], vc)))
            except ValueError:
                pass

    if cap_end and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[-1]), Vector()) / n_seg)
        r1 = bm_rings[-1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                created_faces.append(bm.faces.new((r1[i], r1[j], vc)))
            except ValueError:
                pass

    return created_faces


def add_swept_tube(
    bm: bmesh.types.BMesh,
    pts: Sequence[Vector],
    radii_n: Sequence[float],
    radii_b: Sequence[float] | None = None,
    n_seg: int = 8,
    profile: str = "circle",
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    cap_start: bool = True,
    cap_end: bool = True,
) -> list[bmesh.types.BMFace]:
    if radii_b is None:
        radii_b = radii_n
    frames = compute_parallel_frames(pts, up_hint=up_hint)
    rings: list[list[Vector]] = []
    for k, p in enumerate(pts):
        _, nvec, bvec = frames[k]
        rn, rb = radii_n[k], radii_b[k]
        ring: list[Vector] = []
        for s in range(n_seg):
            ang = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            if profile == "bevel_rect":
                xs = math.copysign(abs(ca) ** 0.45, ca)
                ys = math.copysign(abs(sa) ** 0.45, sa)
                offset = nvec * (xs * rn) + bvec * (ys * rb)
            elif profile == "diamond":
                xs = math.copysign(abs(ca) ** 0.80, ca)
                ys = math.copysign(abs(sa) ** 1.30, sa)
                offset = nvec * (xs * rn) + bvec * (ys * rb)
            else:
                offset = nvec * (ca * rn) + bvec * (sa * rb)
            ring.append(p + offset)
        rings.append(ring)
    return loft_rings_into_bm(bm, rings, close_u=True, cap_start=cap_start, cap_end=cap_end)


def add_swept_pointed_lock(
    bm: bmesh.types.BMesh,
    pts: Sequence[Vector],
    widths: Sequence[float],
    thicknesses: Sequence[float],
    n_seg: int = 6,
    up_hint: Vector = Vector((0.0, -1.0, 0.0)),
    twist_rad: float = 0.0,
) -> None:
    """Fast swept anime hair/fur/horn/claw lock terminating in a clean sharp tip."""
    frames = compute_parallel_frames(pts, up_hint=up_hint)
    bm_rings: list[list[bmesh.types.BMVert]] = []
    m = len(pts)
    for k in range(m - 1):
        p = pts[k]
        tvec, nvec, bvec = frames[k]
        if abs(twist_rad) > 1e-5:
            q = Quaternion(tvec, twist_rad * (k / max(1, m - 1)))
            nvec = (q @ nvec).normalized()
            bvec = (q @ bvec).normalized()
        w, th = widths[k], thicknesses[k]
        ring_v: list[bmesh.types.BMVert] = []
        for s in range(n_seg):
            ang = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            xs = math.copysign(abs(ca) ** 0.80, ca)
            ys = math.copysign(abs(sa) ** 1.25, sa)
            ring_v.append(bm.verts.new(p + nvec * (xs * w) + bvec * (ys * th)))
        bm_rings.append(ring_v)

    root_c = bm.verts.new(pts[0])
    for i in range(n_seg):
        j = (i + 1) % n_seg
        try:
            bm.faces.new((bm_rings[0][j], bm_rings[0][i], root_c))
        except ValueError:
            pass

    for r in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                pass

    tip_v = bm.verts.new(pts[-1])
    last_r = bm_rings[-1]
    for i in range(n_seg):
        j = (i + 1) % n_seg
        try:
            bm.faces.new((last_r[i], last_r[j], tip_v))
        except ValueError:
            pass


def add_uv_sphere(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: tuple[float, float, float],
    u_seg: int = 10,
    v_seg: int = 6,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
    )
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0, matrix=mat)


def add_torus_link(
    bm: bmesh.types.BMesh,
    center: Vector,
    rot_euler: tuple[float, float, float],
    major_rx: float,
    major_ry: float,
    minor_r: float,
    u_seg: int = 10,
    v_seg: int = 5,
    broken_gap: bool = False,
) -> None:
    rot_m = Euler(rot_euler, "XYZ").to_matrix()
    rings: list[list[Vector]] = []
    u_count = u_seg - 2 if broken_gap else u_seg
    for i in range(u_count):
        a = 2.0 * math.pi * i / u_seg
        cx, cy = major_rx * math.cos(a), major_ry * math.sin(a)
        tx, ty = -major_rx * math.sin(a), major_ry * math.cos(a)
        tlen = max(1e-6, math.hypot(tx, ty))
        nx, ny = ty / tlen, -tx / tlen
        ring: list[Vector] = []
        for j in range(v_seg):
            b = 2.0 * math.pi * j / v_seg
            cb, sb = math.cos(b), math.sin(b)
            local = Vector((cx + nx * minor_r * cb, cy + ny * minor_r * cb, minor_r * sb))
            ring.append(center + rot_m @ local)
        rings.append(ring)

    bm_rings = [[bm.verts.new(p) for p in r] for r in rings]
    n_r = len(bm_rings)
    pairs = [(r, (r + 1) % n_r) for r in range(n_r)] if not broken_gap else [(r, r + 1) for r in range(n_r - 1)]
    for r0i, r1i in pairs:
        r0, r1 = bm_rings[r0i], bm_rings[r1i]
        for j in range(v_seg):
            jn = (j + 1) % v_seg
            try:
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            except ValueError:
                pass
    if broken_gap:
        for end_r, rev in ((bm_rings[0], True), (bm_rings[-1], False)):
            c = bm.verts.new(sum((v.co for v in end_r), Vector()) / len(end_r))
            for j in range(v_seg):
                jn = (j + 1) % v_seg
                try:
                    bm.faces.new((end_r[jn], end_r[j], c) if rev else (end_r[j], end_r[jn], c))
                except ValueError:
                    pass


# ============================================================================
# SHARED PARAMETRIC ANATOMY SURFACES (ZERO CLIPPING / ZERO FLOATING!)
# ============================================================================

def sample_torso_surface(z: float, theta: float) -> tuple[Vector, Vector]:
    """
    Sculpted 8.2-head Oda Giant Prince torso surface for z in [1.13, 2.04].
    theta = 0 -> front (-Y), +pi/2 -> left (+X), pi -> back (+Y), -pi/2 -> right (-X).
    """
    profile_pts = [
        (1.13, 0.175, 0.125, 0.130, 0.000),
        (1.18, 0.186, 0.130, 0.136, 0.000),
        (1.24, 0.176, 0.126, 0.124, 0.002),
        (1.30, 0.168, 0.122, 0.118, 0.004),  # Lean V-taper athletic waist!
        (1.38, 0.184, 0.128, 0.122, 0.004),
        (1.48, 0.214, 0.140, 0.132, 0.002),
        (1.58, 0.248, 0.154, 0.142, -0.004),
        (1.68, 0.276, 0.172, 0.150, -0.010), # Heroic broad sculpted pecs & lats!
        (1.78, 0.278, 0.164, 0.146, -0.014),
        (1.85, 0.228, 0.124, 0.126, -0.010), # Muscular traps sloping into neck
        (1.91, 0.122, 0.088, 0.095, -0.004),
        (1.96, 0.082, 0.076, 0.080, -0.006),
        (2.04, 0.076, 0.072, 0.076, -0.012),
    ]

    zc = clamp(z, profile_pts[0][0], profile_pts[-1][0])
    idx = 0
    for i in range(len(profile_pts) - 1):
        if profile_pts[i][0] <= zc <= profile_pts[i + 1][0]:
            idx = i
            break
    z0, rx0, ryf0, ryb0, yc0 = profile_pts[idx]
    z1, rx1, ryf1, ryb1, yc1 = profile_pts[idx + 1]
    t = smoothstep(z0, z1, zc)
    rx = lerp(rx0, rx1, t)
    ry_f = lerp(ryf0, ryf1, t)
    ry_b = lerp(ryb0, ryb1, t)
    y_center = lerp(yc0, yc1, t)

    th = math.atan2(math.sin(theta), math.cos(theta))
    ath = abs(th)
    s, c = math.sin(th), math.cos(th)

    boxy = 0.07 * gauss(zc, 1.72, 0.14)
    rx_eff = rx * (1.0 + boxy * (math.sin(2.0 * th) ** 2))
    ry = ry_f if c >= 0.0 else ry_b

    x = rx_eff * s
    y = y_center - ry * c

    # Crisp Sculpted Oda Warrior Muscle Relief
    relief = 0.0
    pec_z = gauss(zc, 1.705, 0.066) * smoothstep(1.585, 1.630, zc) * (1.0 - smoothstep(1.78, 1.84, zc))
    pec_lobe = gauss(ath, 0.48, 0.34)
    sternum_cleft = gauss(ath, 0.0, 0.13) * gauss(zc, 1.69, 0.078)
    pec_under_crease = gauss(zc, 1.592, 0.022) * gauss(ath, 0.45, 0.40)
    relief += 0.032 * pec_z * pec_lobe - 0.016 * sternum_cleft - 0.012 * pec_under_crease

    clav = gauss(zc, 1.825, 0.018) * gauss(ath, 0.55, 0.42)
    relief += 0.010 * clav

    ab_col = gauss(ath, 0.22, 0.16)
    ab_center = gauss(ath, 0.0, 0.065) * smoothstep(1.30, 1.35, zc) * (1.0 - smoothstep(1.56, 1.62, zc))
    ab_tiers = (
        0.95 * gauss(zc, 1.535, 0.025)
        + 1.00 * gauss(zc, 1.460, 0.026)
        + 0.90 * gauss(zc, 1.380, 0.028)
    )
    relief += 0.017 * ab_col * ab_tiers - 0.009 * ab_center

    oblique = gauss(ath, 0.88, 0.24) * gauss(zc, 1.39, 0.085)
    serratus = gauss(ath, 1.08, 0.24) * gauss(zc, 1.56, 0.065)
    relief += 0.012 * oblique + 0.011 * serratus

    back_spine = gauss(ath, math.pi, 0.16) * smoothstep(1.26, 1.38, zc) * (1.0 - smoothstep(1.82, 1.90, zc))
    scapula = gauss(ath, 2.52, 0.34) * gauss(zc, 1.72, 0.095)
    lat_wing = gauss(ath, 1.65, 0.32) * gauss(zc, 1.66, 0.11)
    relief += -0.015 * back_spine + 0.016 * scapula + 0.012 * lat_wing

    scm = gauss(ath, 0.50, 0.22) * gauss(zc, 1.95, 0.055)
    relief += 0.008 * scm

    out_dir = Vector((s, -c, 0.0)).normalized()
    return Vector((x, y, zc)) + out_dir * relief, out_dir


def sample_head_surface(z: float, theta: float, open_mouth: bool = True) -> Vector:
    """
    Chiseled, angular Oda anime head (chin Z=2.018 -> skull crown Z=2.398).
    Features a WIDE wicked Oda grin opening, prominent sharp nose, high cheekbones,
    recessed fierce eye sockets & sharp angular jawline!
    """
    zc = clamp(z, 2.018, 2.398)
    u = (zc - 2.018) / (2.398 - 2.018)

    y_off = -0.018 + 0.024 * smoothstep(0.35, 0.85, u) - 0.014 * (1.0 - smoothstep(0.0, 0.30, u))

    if u < 0.04:
        t = u / 0.04
        rx = lerp(0.016, 0.048, t ** 0.72)
        ry_f = lerp(0.024, 0.102, t ** 0.65)
        ry_b = lerp(0.016, 0.046, t ** 0.7)
    elif u < 0.28:
        t = (u - 0.04) / 0.24
        rx = lerp(0.048, 0.098, t ** 0.85)
        ry_f = lerp(0.102, 0.118, smoothstep(0.0, 1.0, t))
        ry_b = lerp(0.046, 0.074, t)
    elif u < 0.62:
        t = (u - 0.28) / 0.34
        rx = lerp(0.098, 0.110, smoothstep(0.0, 1.0, t))
        ry_f = lerp(0.118, 0.118, t)
        ry_b = lerp(0.074, 0.120, smoothstep(0.0, 1.0, t))
    else:
        t = (u - 0.62) / 0.38
        dome = math.sqrt(max(0.0, 1.0 - (t ** 1.85)))
        rx = 0.110 * max(0.05, dome)
        ry_f = 0.118 * max(0.05, dome)
        ry_b = 0.120 * max(0.05, dome)

    th = math.atan2(math.sin(theta), math.cos(theta))
    ath = abs(th)
    s, c = math.sin(th), math.cos(th)
    ry = ry_f if c >= 0.0 else ry_b

    jaw_angle = gauss(u, 0.24, 0.10) * gauss(ath, 1.15, 0.34)
    rx_mod = rx + 0.009 * jaw_angle

    x = rx_mod * s
    y = y_off - ry * c

    # Sharp Oda Anime Facial Anatomy
    cheek = gauss(u, 0.40, 0.085) * gauss(ath, 0.66, 0.25)
    brow = gauss(u, 0.615, 0.042) * gauss(ath, 0.35, 0.40)
    eye_sock = gauss(u, 0.525, 0.052) * gauss(ath, 0.37, 0.21)
    # Sharp prominent sculpted anime nose bridge, tip & nostrils!
    nose_bridge = gauss(ath, 0.0, 0.085) * smoothstep(0.34, 0.38, u) * (1.0 - smoothstep(0.57, 0.64, u))
    nose_tip = gauss(ath, 0.0, 0.095) * gauss(u, 0.395, 0.032)
    nostril_wing = gauss(ath, 0.16, 0.065) * gauss(u, 0.372, 0.022)

    # WIDE Wicked Oda Fanged Grin Cavity (ear-to-ear menacing smile!)
    mouth_recess = 0.0
    if open_mouth:
        mu_mouth = 0.205 + 0.055 * (ath ** 2)  # Sweeps dramatically UP into wicked anime grin corners!
        m_v = gauss(u, mu_mouth, 0.058)
        m_h = 1.0 - smoothstep(0.56, 0.72, ath)
        mouth_recess = -0.036 * m_v * m_h
        upper_lip = 0.008 * gauss(u, mu_mouth + 0.088, 0.020) * m_h
        lower_lip = 0.009 * gauss(u, mu_mouth - 0.088, 0.022) * m_h
        mouth_recess += upper_lip + lower_lip

    chin_proj = 0.013 * gauss(u, 0.065, 0.048) * gauss(ath, 0.0, 0.28)

    radial_mod = (
        0.011 * cheek
        + 0.013 * brow
        - 0.018 * eye_sock
        + 0.022 * nose_bridge
        + 0.024 * nose_tip
        + 0.007 * nostril_wing
        + mouth_recess
        + chin_proj
    )

    out_v = Vector((s, -c, 0.0)).normalized()
    return Vector((x, y, zc)) + out_v * radial_mod


def sample_horn_curve(side: int, t: float) -> tuple[Vector, float]:
    """
    Massive sweeping Ancient Giant horns.
    side = +1 (LEFT horn -> viewer's RIGHT -> BANDAGED!), side = -1 (RIGHT horn -> obsidian).
    """
    p0 = Vector((side * 0.106, -0.016, 2.312))
    p1 = Vector((side * 0.305, -0.010, 2.275))
    p2 = Vector((side * 0.470, -0.040, 2.455))
    p3 = Vector((side * 0.340, -0.068, 2.768))

    u = 1.0 - t
    pos = (
        (u ** 3) * p0
        + 3.0 * (u ** 2) * t * p1
        + 3.0 * u * (t ** 2) * p2
        + (t ** 3) * p3
    )
    radius = 0.056 * ((1.0 - t) ** 0.78) + 0.003 * (1.0 - t)
    return pos, radius


# ============================================================================
# POSE SPECIFICATION PER FORM
# ============================================================================

def get_arm_joints(form: str) -> dict[str, Vector]:
    if form == "ragnir":
        return {
            "sh_l": Vector((0.308, -0.005, 1.815)),
            "el_l": Vector((0.440, 0.028, 1.468)),
            "wr_l": Vector((0.480, -0.108, 1.168)),
            "sh_r": Vector((-0.308, -0.005, 1.815)),
            "el_r": Vector((-0.495, -0.040, 1.625)),
            "wr_r": Vector((-0.575, -0.225, 1.885)),
        }
    elif form == "hybrid":
        return {
            "sh_l": Vector((0.314, -0.008, 1.818)),
            "el_l": Vector((0.448, 0.025, 1.468)),
            "wr_l": Vector((0.488, -0.165, 1.185)),
            "sh_r": Vector((-0.314, -0.008, 1.818)),
            "el_r": Vector((-0.448, 0.015, 1.475)),
            "wr_r": Vector((-0.508, -0.155, 1.170)),
        }
    else:
        return {
            "sh_l": Vector((0.308, -0.005, 1.815)),
            "el_l": Vector((0.418, 0.025, 1.455)),
            "wr_l": Vector((0.448, -0.095, 1.125)),
            "sh_r": Vector((-0.308, -0.005, 1.815)),
            "el_r": Vector((-0.428, 0.010, 1.465)),
            "wr_r": Vector((-0.468, -0.145, 1.155)),
        }


def get_leg_joints() -> dict[str, Vector]:
    """Confident, powerful athletic warrior stance (feet soles strictly at Z=0.000)."""
    return {
        "hip_l": Vector((0.140, 0.000, 1.180)),
        "knee_l": Vector((0.205, -0.032, 0.640)),
        "ankle_l": Vector((0.248, 0.008, 0.115)),
        "toe_l": Vector((0.302, -0.175, 0.045)),
        "hip_r": Vector((-0.140, 0.000, 1.180)),
        "knee_r": Vector((-0.205, -0.032, 0.640)),
        "ankle_r": Vector((-0.248, 0.008, 0.115)),
        "toe_r": Vector((-0.302, -0.175, 0.045)),
    }


def eval_arm_spline(sh: Vector, el: Vector, wr: Vector, u: float) -> Vector:
    if u <= 0.52:
        p_lin = sh.lerp(el, u / 0.52)
    else:
        p_lin = el.lerp(wr, (u - 0.52) / 0.48)
    p_bez = ((1.0 - u) ** 2) * sh + 2.0 * (1.0 - u) * u * el + (u ** 2) * wr
    return p_lin.lerp(p_bez, 0.28 * gauss(u, 0.52, 0.12))


def arm_radius_profile(u: float, is_hybrid: bool = False) -> tuple[float, float]:
    r = (
        0.094 * gauss(u, 0.08, 0.12)
        + 0.074 * gauss(u, 0.33, 0.16)
        + 0.052 * gauss(u, 0.52, 0.12)
        + 0.066 * gauss(u, 0.68, 0.14)
        + 0.044 * smoothstep(0.75, 1.0, u)
    )
    base = lerp(0.082, 0.044, u ** 0.9)
    rn = 0.55 * base + 0.58 * r
    rb = rn * (1.08 if u < 0.45 else 0.96)
    if is_hybrid:
        rn *= 1.06 if u < 0.22 else (1.04 if u > 0.55 else 1.0)
        rb *= 1.06 if u < 0.22 else (1.04 if u > 0.55 else 1.0)
    return rn, rb


# ============================================================================
# ANATOMICAL BODY BUILDERS
# ============================================================================

def skin_ao_color(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
    """
    Smooth, clean analytical anime muscle & facial depth shading (ZERO noise!).
    Adds rich warm bronze-terracotta tone inside pec under-shelf, sternum cleft,
    6-pack ab grooves, clavicle hollow, neck tendons, under-nose & under-chin shadows.
    """
    shade = 1.0
    z = co.z
    ax = abs(co.x)
    if co.y < 0.0:
        # Pectoral lower shelf & sternum cleft
        shade -= 0.19 * gauss(z, 1.592, 0.025) * gauss(ax, 0.115, 0.085)
        shade -= 0.15 * gauss(ax, 0.0, 0.026) * gauss(z, 1.69, 0.075)
        # Clavicle hollow
        shade -= 0.13 * gauss(z, 1.855, 0.024) * gauss(ax, 0.075, 0.065)
        # Sculpted 6-pack abs & linea alba
        shade -= 0.13 * gauss(ax, 0.0, 0.022) * smoothstep(1.32, 1.37, z) * (1.0 - smoothstep(1.56, 1.61, z))
        shade -= 0.12 * (gauss(z, 1.495, 0.013) + gauss(z, 1.420, 0.013)) * (1.0 - smoothstep(0.065, 0.115, ax))
        # Facial nose underside & cheekbone shadow so anime face pops cleanly!
        shade -= 0.18 * gauss(z, 2.148, 0.014) * gauss(ax, 0.0, 0.026)
        shade -= 0.10 * gauss(z, 2.135, 0.032) * gauss(ax, 0.072, 0.030)
        # Eye socket recess shading (makes Hybrid golden serpent eyes pop!)
        shade -= 0.22 * gauss(z, 2.214, 0.022) * gauss(ax, 0.042, 0.024)
    # Under-chin neck cast shadow & sternocleidomastoid groove
    shade -= 0.22 * gauss(z, 2.005, 0.032) * (1.0 - smoothstep(0.055, 0.105, ax))
    shade -= 0.10 * gauss(z, 1.935, 0.045) * gauss(ax, 0.0, 0.035)
    # Smooth directional downward shading
    if nrm.z < -0.18:
        shade -= 0.12 * min(1.0, (-nrm.z - 0.18) / 0.82)

    shade = clamp(shade, 0.66, 1.0)
    t = (shade - 0.66) / 0.34
    # Warm Oda terracotta-peach shadow (never grey/muddy!)
    r = lerp(0.84, 1.0, t)
    g = lerp(0.64, 1.0, t)
    b = lerp(0.56, 1.0, t)
    return (r, g, b, 1.0)


def build_torso(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    bm = bmesh.new()
    z_levels = [
        1.14, 1.19, 1.25, 1.31, 1.37, 1.42, 1.46, 1.50, 1.54,
        1.59, 1.64, 1.70, 1.76, 1.81, 1.86, 1.91, 1.96, 2.01, 2.04,
    ]
    n_seg = 22
    rings = [
        [sample_torso_surface(z, 2.0 * math.pi * i / n_seg)[0] for i in range(n_seg)]
        for z in z_levels
    ]
    loft_rings_into_bm(bm, rings, close_u=True, cap_start=True, cap_end=True)
    return create_mesh_object("Loki_Torso", bm, mats["skin"], smooth=True, vcol_fn=skin_ao_color)


def build_head_and_face(form: str, mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    is_hybrid = form == "hybrid"

    # 1. Sculpted Angular Oda Anime Head
    bm = bmesh.new()
    z_levels = [
        2.020, 2.038, 2.060, 2.082, 2.104, 2.126, 2.148, 2.170,
        2.192, 2.214, 2.238, 2.266, 2.300, 2.340, 2.375, 2.396,
    ]
    n_seg = 22
    rings = [
        [sample_head_surface(z, 2.0 * math.pi * i / n_seg, open_mouth=True) for i in range(n_seg)]
        for z in z_levels
    ]
    loft_rings_into_bm(bm, rings, close_u=True, cap_start=True, cap_end=True)

    # Sculpted ears
    for side in (-1, 1):
        add_uv_sphere(
            bm, Vector((side * 0.108, -0.002, 2.175)), (0.015, 0.022, 0.038),
            u_seg=7, v_seg=5, rot_euler=(0.12, side * 0.25, side * -0.18),
        )
    objs.append(create_mesh_object("Loki_HeadFace", bm, mats["skin"], smooth=True, vcol_fn=skin_ao_color))

    # 2. Wide Wicked Oda Grinning Mouth Interior + Crisp Dark Grin Lip Frame
    bm_m = bmesh.new()
    # Wide dark recessed mouth backing conforming inside the smile opening!
    m_rings: list[list[Vector]] = []
    for z_off in (-0.022, 0.0, +0.022):
        ring = []
        for s in range(11):
            a = lerp(-0.62, 0.62, s / 10.0)
            smile_lift = 0.022 * (a ** 2)
            p = sample_head_surface(2.096 + z_off * (1.0 - 0.45 * (a / 0.62) ** 2) + smile_lift, a, open_mouth=False)
            p.y += 0.016
            ring.append(p)
        m_rings.append(ring)
    loft_rings_into_bm(bm_m, m_rings, close_u=False, cap_start=False, cap_end=False)
    # Dark interior backing volume
    add_uv_sphere(bm_m, Vector((0.0, -0.092, 2.100)), (0.064, 0.028, 0.028), u_seg=10, v_seg=6)
    # Crisp dark anime mouth-corner outline rim (top & bottom lip contour lines!)
    for sign_l in (-1, 1):
        lip_pts = []
        for s in range(11):
            a = lerp(-0.64, 0.64, s / 10.0)
            smile_lift = 0.022 * (a ** 2)
            span = (1.0 - 0.85 * (a / 0.64) ** 2)
            zl = 2.096 + smile_lift + sign_l * (0.023 * span + 0.002)
            p = sample_head_surface(zl, a, open_mouth=False)
            p.y += 0.002
            lip_pts.append(p)
        add_swept_tube(bm_m, lip_pts, [0.0032] * len(lip_pts), [0.0032] * len(lip_pts), n_seg=5)
    objs.append(create_mesh_object("Loki_MouthInterior", bm_m, mats["mouth_dark"], smooth=True))

    # 3. Iconic Wide Gleaming Fanged Grin Teeth + 4 Prominent Razor Canines!
    bm_t = bmesh.new()
    for row_sign, z_base in ((+1, 2.114), (-1, 2.078)):
        arc_pts = []
        for i in range(11):
            a = lerp(-0.56, 0.56, i / 10.0)
            smile_lift = 0.020 * (a ** 2)
            p = sample_head_surface(z_base + smile_lift, a, open_mouth=False)
            p.y += 0.009
            arc_pts.append(p)
        add_swept_tube(
            bm_t, arc_pts, [0.0068] * len(arc_pts), [0.0045] * len(arc_pts),
            n_seg=6, profile="bevel_rect", up_hint=Vector((0.0, 0.0, 1.0)),
        )
        # 4 Prominent Razor-Sharp Oda Giant Fangs!
        for side in (-1, 1):
            a_f = side * 0.34
            smile_lift = 0.020 * (a_f ** 2)
            base_p = sample_head_surface(z_base + smile_lift, a_f, open_mouth=False)
            base_p.y += 0.006
            fang_len = 0.020 if row_sign == +1 else 0.015
            tip_p = base_p + Vector((side * 0.002, -0.004, -row_sign * fang_len))
            add_swept_pointed_lock(
                bm_t, [base_p, base_p.lerp(tip_p, 0.5), tip_p],
                [0.0058, 0.0038, 0.0006], [0.0048, 0.0032, 0.0006], n_seg=5,
            )
    objs.append(create_mesh_object("Loki_FangedTeeth", bm_t, mats["teeth"], smooth=True))

    # 4. Bold Sculpted Curled Oda Anime Tongue Sticking Wickedly Out (matching loki_elbaf.jpg 1:1!)
    bm_tg = bmesh.new()
    tongue_pts = [
        Vector((0.000, -0.095, 2.092)),
        Vector((0.010, -0.122, 2.090)),
        Vector((0.024, -0.144, 2.080)),
        Vector((0.036, -0.152, 2.066)),
        Vector((0.044, -0.149, 2.054)),
    ]
    add_swept_pointed_lock(
        bm_tg, tongue_pts,
        [0.028, 0.030, 0.026, 0.018, 0.004],
        [0.010, 0.0095, 0.0085, 0.006, 0.002],
        n_seg=8, up_hint=Vector((0.0, 0.0, 1.0)),
    )
    def tongue_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        # Subtle central tongue crease & moist highlight
        sh = 0.88 + 0.12 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
        return (min(1.0, sh * 1.05), sh * 0.90, sh * 0.94, 1.0)
    objs.append(create_mesh_object("Loki_TonguePink", bm_tg, mats["tongue"], smooth=True, vcol_fn=tongue_vcol))

    # 5. Clean Chin Goatee & Sharp Jawline Stubble hugging chin flush (ZERO floating neck triangle!)
    bm_g = bmesh.new()
    # Sculpted curved jawline stubble/goatee strip hugging the lower jaw & chin!
    g_rings: list[list[Vector]] = []
    for z_g, hw_rad in ((2.022, 0.42), (2.036, 0.54), (2.052, 0.64)):
        ring = []
        for s in range(9):
            a = lerp(-hw_rad, hw_rad, s / 8.0)
            p = sample_head_surface(z_g, a, open_mouth=False)
            nrm = Vector((math.sin(a), -math.cos(a), 0.0)).normalized()
            ring.append(p + nrm * 0.0026)
        g_rings.append(ring)
    loft_rings_into_bm(bm_g, g_rings, close_u=False, cap_start=False, cap_end=False)
    # Short pointed chin beard tuft projecting subtly FORWARD-down from chin tip (never floating on neck!)
    p_chin = sample_head_surface(2.024, 0.0, open_mouth=False)
    add_swept_pointed_lock(
        bm_g,
        [p_chin + Vector((0.0, 0.004, 0.014)), p_chin + Vector((0.0, -0.005, -0.006)), p_chin + Vector((0.0, -0.009, -0.024))],
        [0.024, 0.016, 0.002],
        [0.010, 0.007, 0.001],
        n_seg=5, up_hint=Vector((0.0, -1.0, 0.0)),
    )
    objs.append(create_mesh_object("Loki_Goatee", bm_g, mats["goatee"], smooth=True))

    # 6. Layered Crisscross White Cloth Eye-Bandages (+ Crisp Cloth-Fold Seam Lines!)
    bm_b = bmesh.new()
    bm_bs = bmesh.new()

    def add_bandage_strip(
        z_left: float,
        z_right: float,
        half_w: float,
        radial_off: float,
        theta_min: float = -math.pi,
        theta_max: float = math.pi,
        steps: int = 20,
        add_seam: bool = True,
    ) -> None:
        n_st = max(5, int(steps * abs(theta_max - theta_min) / (2.0 * math.pi)))
        rings_r: list[list[Vector]] = []
        seam_pts_top: list[Vector] = []
        seam_pts_bot: list[Vector] = []
        for k in range(n_st + 1):
            th = lerp(theta_min, theta_max, k / n_st)
            zc = lerp(z_right, z_left, (math.sin(th) + 1.0) * 0.5)
            w_off = radial_off + 0.0015 * math.sin(th * 3.0 + z_left * 18.0)
            p_top = sample_head_surface(zc + half_w, th, open_mouth=False)
            p_bot = sample_head_surface(zc - half_w, th, open_mouth=False)
            nrm = Vector((math.sin(th), -math.cos(th), 0.0)).normalized()
            p_to = p_top + nrm * (w_off + 0.0042)
            p_bo = p_bot + nrm * (w_off + 0.0042)
            rings_r.append([
                p_to, p_bo,
                p_bot + nrm * (w_off - 0.001),
                p_top + nrm * (w_off - 0.001),
            ])
            if add_seam and abs(th) < 1.35:
                seam_pts_top.append(p_to + nrm * 0.0010)
                seam_pts_bot.append(p_bo + nrm * 0.0010)
        loft_rings_into_bm(bm_b, rings_r, close_u=True, cap_start=True, cap_end=True)
        if add_seam and len(seam_pts_top) >= 3:
            add_swept_tube(bm_bs, seam_pts_top, [0.0016] * len(seam_pts_top), [0.0016] * len(seam_pts_top), n_seg=4)
            add_swept_tube(bm_bs, seam_pts_bot, [0.0016] * len(seam_pts_bot), [0.0016] * len(seam_pts_bot), n_seg=4)

    if not is_hybrid:
        # Iconic dramatic crisscrossing X-angle bandages (EXACT loki_elbaf.jpg layered cloth!)
        add_bandage_strip(2.178, 2.248, 0.017, 0.0045, add_seam=True)
        add_bandage_strip(2.252, 2.182, 0.017, 0.0085, add_seam=True)
        add_bandage_strip(2.212, 2.256, 0.015, 0.0062, add_seam=True)
        add_bandage_strip(2.240, 2.174, 0.015, 0.0115, add_seam=True)
    else:
        # Hybrid: Torn jagged cloth bandage remnants framing forehead & temples —
        # completely exposing the fierce black-sclera golden serpent eyes & sharp nose bridge!
        add_bandage_strip(2.256, 2.266, 0.013, 0.0055, add_seam=True)   # Forehead wrap under helm rim
        # Angled torn temple/cheek remnant only on outer cheeks (never a straight stripe across nose!)
        for side in (-1, 1):
            shred_a = [
                Vector((side * 0.088, -0.072, 2.248)),
                Vector((side * 0.148, -0.042, 2.244)),
                Vector((side * 0.215, 0.015, 2.212)),
                Vector((side * 0.268, 0.072, 2.172)),
            ]
            add_swept_tube(bm_b, shred_a, [0.014, 0.012, 0.009, 0.003], [0.0028, 0.0024, 0.0018, 0.001], n_seg=5)
            # Jagged torn cloth strip fluttering away from outer cheekbone
            shred_b = [
                Vector((side * 0.084, -0.078, 2.182)),
                Vector((side * 0.132, -0.052, 2.170)),
                Vector((side * 0.188, 0.005, 2.142)),
                Vector((side * 0.232, 0.062, 2.105)),
            ]
            add_swept_tube(bm_b, shred_b, [0.012, 0.010, 0.007, 0.0025], [0.0024, 0.0020, 0.0016, 0.001], n_seg=5)

    # Trailing cloth bandage ties behind ears
    for side in (-1, 1):
        tail_pts = [
            Vector((side * 0.106, 0.035, 2.215)),
            Vector((side * 0.148, 0.092, 2.172)),
            Vector((side * 0.190, 0.148, 2.115)),
            Vector((side * 0.215, 0.188, 2.062)),
        ]
        add_swept_tube(bm_b, tail_pts, [0.015, 0.014, 0.012, 0.009], [0.0032, 0.0028, 0.0024, 0.0018], n_seg=5)

    def bandage_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = 0.88 + 0.12 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
        if co.y > 0.02:
            sh *= 0.88
        return (sh, sh * 0.99, sh * 0.96, 1.0)

    objs.append(create_mesh_object("Loki_EyeBandages", bm_b, mats["bandage"], smooth=True, vcol_fn=bandage_vcol))
    if len(bm_bs.verts) > 0:
        objs.append(create_mesh_object("Loki_BandageSeams", bm_bs, mats["bandage_seam"], smooth=True))
    else:
        bm_bs.free()

    # 7. Hybrid Menacing Glowing Gold Vertical-Slit Serpent Eyes in Pitch-Black Sclera + Fierce Eyelid Brows!
    if is_hybrid:
        bm_sc = bmesh.new()
        bm_ir = bmesh.new()
        bm_sl = bmesh.new()
        for side in (-1, 1):
            eye_c = Vector((side * 0.044, -0.102, 2.212))
            # Wide menacing angled almond pitch-black sclera clearly framing the golden iris!
            add_uv_sphere(
                bm_sc, eye_c, (0.028, 0.015, 0.0145),
                u_seg=12, v_seg=8, rot_euler=(0.0, side * -0.22, side * -0.24),
            )
            # Fierce furrowed dark upper eyelid/brow ridge angling menacingly down toward nose bridge!
            brow_pts = [
                Vector((side * 0.016, -0.118, 2.222)),
                Vector((side * 0.044, -0.116, 2.230)),
                Vector((side * 0.076, -0.102, 2.236)),
            ]
            add_swept_tube(bm_sc, brow_pts, [0.006, 0.0075, 0.005], [0.006, 0.007, 0.005], n_seg=5)
            # Crisp glowing golden serpent iris (properly sized so dark black sclera surrounds it!)
            iris_c = eye_c + Vector((side * 0.001, -0.0115, -0.0005))
            add_uv_sphere(
                bm_ir, iris_c, (0.0105, 0.0058, 0.0105),
                u_seg=10, v_seg=6, rot_euler=(0.0, 0.0, side * -0.18),
            )
            # Bold razor-sharp vertical black dragon slit pupil!
            slit_c = iris_c + Vector((side * 0.0004, -0.0048, 0.0))
            add_uv_sphere(
                bm_sl, slit_c, (0.0026, 0.0030, 0.0102),
                u_seg=8, v_seg=5, rot_euler=(0.0, 0.0, side * -0.18),
            )

        objs.append(create_mesh_object("Loki_EyeBlackSclera", bm_sc, mats["sclera_black"], smooth=True))
        objs.append(create_mesh_object("Loki_EyeGoldSerpent", bm_ir, mats["eye_gold"], smooth=True))
        objs.append(create_mesh_object("Loki_EyeSlitPupil", bm_sl, mats["pupil_slit"], smooth=True))

    return objs


def build_viking_helmet_and_horns(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []

    # 1. Gunmetal Domed Viking Helmet
    bm_h = bmesh.new()
    z_rings = [2.256, 2.280, 2.312, 2.348, 2.382, 2.408, 2.426]
    n_seg = 22
    rings = []
    for k, z in enumerate(z_rings):
        frac = k / (len(z_rings) - 1)
        dome = math.sqrt(max(0.0, 1.0 - (frac ** 1.9)))
        rx = 0.126 * max(0.04, dome)
        ry = 0.140 * max(0.04, dome)
        ring = []
        for i in range(n_seg):
            th = 2.0 * math.pi * i / n_seg
            z_drop = -0.012 * max(0.0, math.cos(th)) * (1.0 - frac)
            ring.append(Vector((rx * math.sin(th), -0.002 - ry * math.cos(th), z + z_drop)))
        rings.append(ring)
    loft_rings_into_bm(bm_h, rings, close_u=True, cap_start=True, cap_end=True)
    objs.append(create_mesh_object("Loki_VikingHelm", bm_h, mats["helm_gunmetal"], smooth=True, shade_angle_deg=50.0))

    # 2. Riveted Antique Brass Brow Rim, Center Ridge, Crown Peak & Horn Sockets
    bm_br = bmesh.new()
    brow_pts = [
        Vector((0.129 * math.sin(2.0 * math.pi * i / 22), -0.002 - 0.143 * math.cos(2.0 * math.pi * i / 22), 2.258 - 0.012 * max(0.0, math.cos(2.0 * math.pi * i / 22))))
        for i in range(23)
    ]
    add_swept_tube(bm_br, brow_pts, [0.012] * len(brow_pts), [0.017] * len(brow_pts), n_seg=6, profile="bevel_rect")

    ridge_pts = [
        Vector((0.0, -0.002 - 0.145 * math.cos(lerp(-0.18, math.pi + 0.12, i / 10.0)), 2.260 + 0.174 * math.sin(lerp(-0.18, math.pi + 0.12, i / 10.0))))
        for i in range(11)
    ]
    add_swept_tube(bm_br, ridge_pts, [0.016] * len(ridge_pts), [0.012] * len(ridge_pts), n_seg=6, profile="bevel_rect", up_hint=Vector((1.0, 0.0, 0.0)))

    add_swept_pointed_lock(
        bm_br,
        [Vector((0.0, -0.055, 2.410)), Vector((0.0, -0.062, 2.460)), Vector((0.0, -0.066, 2.496))],
        [0.016, 0.010, 0.001], [0.022, 0.013, 0.001], n_seg=5, up_hint=Vector((1.0, 0.0, 0.0)),
    )

    for i in range(12):
        th = 2.0 * math.pi * i / 12
        p = Vector((0.138 * math.sin(th), -0.002 - 0.152 * math.cos(th), 2.258 - 0.012 * max(0.0, math.cos(th))))
        add_uv_sphere(bm_br, p, (0.0065, 0.0065, 0.0065), u_seg=5, v_seg=4)
    for i in range(1, 9, 2):
        add_uv_sphere(bm_br, ridge_pts[i] + Vector((0.0, -0.008 if i < 5 else 0.008, 0.008)), (0.0062, 0.0062, 0.0062), u_seg=5, v_seg=4)

    for side in (-1, 1):
        sock_pts = [sample_horn_curve(side, t)[0] for t in (0.00, 0.045, 0.088)]
        sock_r = [sample_horn_curve(side, t)[1] + 0.012 for t in (0.00, 0.045, 0.088)]
        add_swept_tube(bm_br, sock_pts, sock_r, sock_r, n_seg=10)
        fl_pts = [sample_horn_curve(side, t)[0] for t in (0.076, 0.096)]
        fl_r = [sample_horn_curve(side, t)[1] + 0.016 for t in (0.076, 0.096)]
        add_swept_tube(bm_br, fl_pts, fl_r, fl_r, n_seg=10)

    objs.append(create_mesh_object("Loki_HelmBrassTrim", bm_br, mats["brass"], smooth=True, shade_angle_deg=45.0))

    # 3. Massive Sweeping Obsidian Ancient Giant Horns
    bm_hn = bmesh.new()
    for side in (-1, 1):
        n_h = 15
        pts = [sample_horn_curve(side, k / (n_h - 1))[0] for k in range(n_h)]
        rads = [sample_horn_curve(side, k / (n_h - 1))[1] for k in range(n_h)]
        add_swept_pointed_lock(bm_hn, pts, rads, [r * 0.94 for r in rads], n_seg=10, up_hint=Vector((0.0, 0.0, 1.0)))
    objs.append(create_mesh_object("Loki_AncientGiantHorns", bm_hn, mats["horn_obsidian"], smooth=True))

    # 4. LEFT Horn (+X, Viewer's Right!) Layered Ivory Cloth Wraps + Flat Fluttering Cloth Ribbon Tail!
    bm_hb = bmesh.new()
    bm_hbs = bmesh.new()
    n_wraps = 7
    for w_idx in range(n_wraps):
        t_start = 0.16 + w_idx * 0.072
        t_end = t_start + 0.068
        w_pts = [sample_horn_curve(+1, lerp(t_start, t_end, sub / 2.0))[0] for sub in range(3)]
        w_r = [
            sample_horn_curve(+1, lerp(t_start, t_end, sub / 2.0))[1]
            + 0.0055 + 0.0020 * (1.0 if sub == 1 else 0.0) + (w_idx % 2) * 0.0014
            for sub in range(3)
        ]
        add_swept_tube(bm_hb, w_pts, w_r, [r * 0.96 for r in w_r], n_seg=10)
        # Subtle recessed cloth-edge seam ring between bandage wraps
        p_s, r_s = sample_horn_curve(+1, t_start)
        p_s2, _ = sample_horn_curve(+1, t_start + 0.006)
        add_swept_tube(bm_hbs, [p_s, p_s2], [r_s + 0.0052] * 2, [r_s + 0.0050] * 2, n_seg=10)

    # Broad flat cloth bandage ribbon tail (NOT a stiff icicle needle!)
    p_tail0, r_tail0 = sample_horn_curve(+1, 0.38)
    hb_tail = [
        p_tail0 + Vector((0.008, -0.012, -r_tail0 * 0.90)),
        p_tail0 + Vector((0.024, -0.014, -r_tail0 - 0.048)),
        p_tail0 + Vector((0.042, -0.006, -r_tail0 - 0.105)),
        p_tail0 + Vector((0.056, 0.006, -r_tail0 - 0.150)),
    ]
    add_swept_tube(
        bm_hb, hb_tail,
        [0.022, 0.021, 0.019, 0.016],
        [0.0038, 0.0034, 0.0030, 0.0024],
        n_seg=6, profile="bevel_rect", up_hint=Vector((0.0, -1.0, 0.0)),
    )

    objs.append(create_mesh_object("Loki_LeftHornBandage", bm_hb, mats["bandage"], smooth=True))
    objs.append(create_mesh_object("Loki_LeftHornBandageSeams", bm_hbs, mats["bandage_seam"], smooth=True))
    return objs


def build_hair_and_braids(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """
    Lush, voluminous Vol. 111–112 Wild Pink-Magenta Lion's Mane Hair (thick overlapping waves —
    ZERO spindly spider-legs!) + TWO THICK TIGHTLY-WOVEN SCULPTED FRONT BRAIDS (continuous core +
    12 tightly overlapping chevron plaits — ZERO disconnected jellybeans!).
    """
    objs: list[bpy.types.Object] = []
    bm_pink = bmesh.new()
    bm_rose = bmesh.new()
    bm_ties = bmesh.new()

    def add_hair_wave(
        bm: bmesh.types.BMesh,
        pts: list[Vector],
        w0: float,
        th0: float,
        twist: float = 0.0,
    ) -> None:
        m = len(pts)
        ws = []
        ths = []
        for k in range(m):
            f = k / max(1, m - 1)
            # Broad, luscious anime wave profile holding width to 65% length then sweeping cleanly to tip!
            taper = (math.sin(math.pi * min(1.0, f * 0.78 + 0.22)) ** 0.58) * (1.0 - f * 0.88)
            ws.append(max(0.004, w0 * taper))
            ths.append(max(0.0025, th0 * taper))
        add_swept_pointed_lock(bm, pts, ws, ths, n_seg=6, up_hint=Vector((0.0, -1.0, 0.0)), twist_rad=twist)

    # 1. Tucked Inner Hair Skull Cushion (prevents see-through gaps while staying hidden beneath layered locks!)
    mane_base_rings = []
    for z_m, rx, ry_b, y_sh in (
        (2.31, 0.115, 0.125, 0.028),
        (2.20, 0.145, 0.135, 0.042),
        (2.06, 0.175, 0.142, 0.062),
        (1.90, 0.185, 0.138, 0.088),
        (1.76, 0.155, 0.115, 0.115),
    ):
        ring = []
        for s in range(10):
            th = lerp(0.95, 2.0 * math.pi - 0.95, s / 9.0)
            ring.append(Vector((rx * math.sin(th), y_sh - ry_b * math.cos(th), z_m)))
        mane_base_rings.append(ring)
    loft_rings_into_bm(bm_rose, mane_base_rings, close_u=False, cap_start=False, cap_end=False)

    # 2. Lush Layered Sweeping Wild Pink-Magenta Anime Hair Waves (`#ec76ab` — matches loki_elbaf.jpg!)
    # Sculpted in rich overlapping S-waves cascading outward & gracefully DOWNWARD (zero flat horizontal needles,
    # zero bare dome from behind!).
    outer_waves = [
        # (side, root_x, root_z, mid1, mid2, end, width, thick)
        # Wild crown crest flames peeking behind the Viking helmet!
        (0, 0.00, 2.34, Vector((0.02, 0.14, 2.48)), Vector((0.05, 0.18, 2.55)), Vector((0.08, 0.21, 2.61)), 0.095, 0.038),
        (+1, 0.07, 2.33, Vector((0.14, 0.14, 2.45)), Vector((0.21, 0.18, 2.50)), Vector((0.26, 0.21, 2.54)), 0.090, 0.036),
        (-1, -0.07, 2.33, Vector((-0.14, 0.14, 2.45)), Vector((-0.21, 0.18, 2.50)), Vector((-0.26, 0.21, 2.54)), 0.090, 0.036),
        # Sweeping wild S-curved side-mane locks curling outward then gracefully DOWNWARD over shoulders!
        (+1, 0.10, 2.26, Vector((0.24, 0.09, 2.28)), Vector((0.36, 0.13, 2.19)), Vector((0.43, 0.18, 2.04)), 0.105, 0.036),
        (-1, -0.10, 2.26, Vector((-0.24, 0.09, 2.28)), Vector((-0.36, 0.13, 2.19)), Vector((-0.43, 0.18, 2.04)), 0.105, 0.036),
        (+1, 0.11, 2.20, Vector((0.27, 0.10, 2.16)), Vector((0.39, 0.15, 2.02)), Vector((0.45, 0.21, 1.84)), 0.112, 0.038),
        (-1, -0.11, 2.20, Vector((-0.27, 0.10, 2.16)), Vector((-0.39, 0.15, 2.02)), Vector((-0.45, 0.21, 1.84)), 0.112, 0.038),
        (+1, 0.10, 2.14, Vector((0.25, 0.13, 2.02)), Vector((0.35, 0.19, 1.85)), Vector((0.38, 0.25, 1.66)), 0.110, 0.038),
        (-1, -0.10, 2.14, Vector((-0.25, 0.13, 2.02)), Vector((-0.35, 0.19, 1.85)), Vector((-0.38, 0.25, 1.66)), 0.110, 0.038),
        # Full cascading layered back-mane waves (completely covers back of head with crisp anime locks!)
        (+1, 0.09, 2.30, Vector((0.20, 0.19, 2.14)), Vector((0.28, 0.25, 1.92)), Vector((0.31, 0.30, 1.66)), 0.118, 0.042),
        (-1, -0.09, 2.30, Vector((-0.20, 0.19, 2.14)), Vector((-0.28, 0.25, 1.92)), Vector((-0.31, 0.30, 1.66)), 0.118, 0.042),
        (+1, 0.05, 2.33, Vector((0.12, 0.22, 2.12)), Vector((0.17, 0.28, 1.86)), Vector((0.19, 0.33, 1.56)), 0.124, 0.044),
        (-1, -0.05, 2.33, Vector((-0.12, 0.22, 2.12)), Vector((-0.17, 0.28, 1.86)), Vector((-0.19, 0.33, 1.56)), 0.124, 0.044),
        (0, 0.00, 2.35, Vector((0.00, 0.24, 2.14)), Vector((0.01, 0.30, 1.86)), Vector((0.00, 0.35, 1.52)), 0.130, 0.046),
    ]
    for side, rx, rz, p1, p2, p3, w0, th0 in outer_waves:
        p0 = Vector((rx, 0.06, rz))
        add_hair_wave(bm_pink, [p0, p1, p2, p3], w0, th0, twist=side * 0.26)

    # 3. Deeper Rose-Magenta Under-Layer & Overlapping Mid-Back Locks (`#b84479`)
    under_waves = [
        (+1, 0.10, 2.22, Vector((0.22, 0.07, 2.10)), Vector((0.30, 0.12, 1.94)), Vector((0.33, 0.17, 1.76)), 0.095, 0.034),
        (-1, -0.10, 2.22, Vector((-0.22, 0.07, 2.10)), Vector((-0.30, 0.12, 1.94)), Vector((-0.33, 0.17, 1.76)), 0.095, 0.034),
        (+1, 0.07, 2.26, Vector((0.17, 0.21, 2.04)), Vector((0.23, 0.28, 1.80)), Vector((0.25, 0.33, 1.54)), 0.112, 0.038),
        (-1, -0.07, 2.26, Vector((-0.17, 0.21, 2.04)), Vector((-0.23, 0.28, 1.80)), Vector((-0.25, 0.33, 1.54)), 0.112, 0.038),
        (+1, 0.03, 2.28, Vector((0.08, 0.24, 2.00)), Vector((0.10, 0.30, 1.76)), Vector((0.11, 0.34, 1.48)), 0.116, 0.040),
        (-1, -0.03, 2.28, Vector((-0.08, 0.24, 2.00)), Vector((-0.10, 0.30, 1.76)), Vector((-0.11, 0.34, 1.48)), 0.116, 0.040),
    ]
    for side, rx, rz, p1, p2, p3, w0, th0 in under_waves:
        p0 = Vector((rx, 0.07, rz))
        add_hair_wave(bm_rose, [p0, p1, p2, p3], w0, th0, twist=side * 0.20)

    # 4. TWO THICK TIGHTLY-WOVEN SCULPTED FRONT BRAIDS (Continuous Core + 12 Overlapping Chevron Plaits!)
    for side in (-1, 1):
        # Smooth graceful drape resting right over collarbone & upper pec!
        braid_ctrl = [
            Vector((side * 0.104, -0.040, 2.200)),
            Vector((side * 0.126, -0.088, 2.045)),
            Vector((side * 0.140, -0.146, 1.885)),
            Vector((side * 0.144, -0.184, 1.725)),
            Vector((side * 0.132, -0.188, 1.628)),  # Hair-tie cuff
        ]

        def eval_braid(u: float) -> Vector:
            s = clamp(u, 0.0, 1.0) * (len(braid_ctrl) - 1)
            i = min(len(braid_ctrl) - 2, int(s))
            return braid_ctrl[i].lerp(braid_ctrl[i + 1], s - i)

        # Continuous inner braid core tube -> ZERO gaps between plaits!
        core_pts = [eval_braid(k / 9.0) for k in range(10)]
        core_r = [lerp(0.028, 0.019, k / 9.0) for k in range(10)]
        add_swept_tube(bm_rose, core_pts, core_r, [r * 0.85 for r in core_r], n_seg=7)

        # 11 Tightly Overlapping Interlocking Chevron Plait Lobes (real thick woven hair braid!)
        n_plaits = 11
        for k in range(n_plaits):
            u = (k + 0.3) / n_plaits
            c = eval_braid(u)
            c_next = eval_braid(min(1.0, u + 0.06))
            tang = (c_next - c).normalized()
            lat = tang.cross(Vector((0.0, -1.0, 0.0)))
            lat = lat.normalized() if lat.length > 1e-4 else Vector((1.0, 0.0, 0.0))
            taper = lerp(1.08, 0.78, u)
            alt = 1 if (k % 2 == 0) else -1
            # Overlapping angled chevron strand across the braid core
            p_a = c - lat * (alt * 0.016 * taper) - tang * (0.016 * taper) + Vector((0.0, -0.008, 0.0))
            p_m = c + Vector((0.0, -0.015 * taper, 0.0))
            p_b = c + lat * (alt * 0.017 * taper) + tang * (0.022 * taper) + Vector((0.0, -0.006, 0.0))
            add_swept_tube(
                bm_pink if (k % 2 == 0) else bm_rose,
                [p_a, p_m, p_b],
                [0.016 * taper, 0.020 * taper, 0.015 * taper],
                [0.012 * taper, 0.015 * taper, 0.011 * taper],
                n_seg=6,
            )

        # Metallic Dark-Iron & Antique-Gold Double Hair-Tie Cuff (`Z = 1.628`)
        tie_c = braid_ctrl[-1]
        add_swept_tube(
            bm_ties,
            [tie_c + Vector((0.0, 0.0, 0.018)), tie_c + Vector((0.0, 0.0, -0.018))],
            [0.024, 0.024], [0.022, 0.022], n_seg=8,
        )

        # Lush Multi-Strand Tapered Brush Tip below Hair-Tie (`Z = 1.61 -> 1.46`)
        for sub_idx, (dx, dy, dz) in enumerate(((0.0, -0.008, -0.150), (side * 0.024, -0.002, -0.125), (-side * 0.020, 0.004, -0.120))):
            tip_pts = [
                tie_c + Vector((0.0, 0.0, -0.008)),
                tie_c + Vector((dx * 0.45, dy - 0.006, dz * 0.42)),
                tie_c + Vector((dx * 0.82, dy, dz * 0.78)),
                tie_c + Vector((dx, dy + 0.006, dz)),
            ]
            add_hair_wave(bm_pink if sub_idx == 0 else bm_rose, tip_pts, 0.032 if sub_idx == 0 else 0.022, 0.015)

    def hair_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        f = clamp((co.z - 1.55) / 0.95, 0.0, 1.0)
        sh = lerp(0.84, 1.04, f)
        if nrm.z > 0.35:
            sh = min(1.08, sh + 0.06)
        return (min(1.0, sh), min(1.0, sh * 0.95), min(1.0, sh * 0.98), 1.0)

    objs.append(create_mesh_object("Loki_HairPinkMane", bm_pink, mats["hair_pink"], smooth=True, vcol_fn=hair_vcol))
    objs.append(create_mesh_object("Loki_HairRoseUnder", bm_rose, mats["hair_rose"], smooth=True, vcol_fn=hair_vcol))
    objs.append(create_mesh_object("Loki_BraidTies", bm_ties, mats["brass"], smooth=True))
    return objs


def build_arms_and_hands(form: str, mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    is_hybrid = form == "hybrid"
    joints = get_arm_joints(form)

    bm_skin_arms = bmesh.new()
    bm_scale_arms = bmesh.new()
    bm_ridge = bmesh.new()
    bm_hands_skin = bmesh.new()
    bm_claws = bmesh.new()

    for side_name, side in (("L", +1), ("R", -1)):
        sh = joints[f"sh_{side_name.lower()}"]
        el = joints[f"el_{side_name.lower()}"]
        wr = joints[f"wr_{side_name.lower()}"]

        n_arm = 14
        pts = [eval_arm_spline(sh, el, wr, lerp(-0.04, 1.02, k / (n_arm - 1))) for k in range(n_arm)]
        pts[0] = sh + Vector((-side * 0.065, 0.0, -0.015))
        frames = compute_parallel_frames(pts, up_hint=Vector((0.0, -1.0, 0.0)))

        n_seg = 10
        all_rings = []
        for k in range(n_arm):
            u = clamp(k / (n_arm - 1), 0.0, 1.0)
            rn, rb = arm_radius_profile(u, is_hybrid=is_hybrid)
            _, nv, bv = frames[k]
            all_rings.append([pts[k] + nv * (math.cos(2.0 * math.pi * s / n_seg) * rn) + bv * (math.sin(2.0 * math.pi * s / n_seg) * rb) for s in range(n_seg)])

        if not is_hybrid:
            loft_rings_into_bm(bm_skin_arms, all_rings, close_u=True, cap_start=True, cap_end=True)
        else:
            loft_rings_into_bm(bm_skin_arms, all_rings[:8], close_u=True, cap_start=True, cap_end=True)
            scale_rings = []
            for k in range(7, n_arm):
                u = clamp(k / (n_arm - 1), 0.0, 1.0)
                rn, rb = arm_radius_profile(u, is_hybrid=True)
                _, nv, bv = frames[k]
                bulge = 1.08 + 0.04 * math.sin(k * 1.9)
                scale_rings.append([pts[k] + nv * (math.cos(2.0 * math.pi * s / n_seg) * rn * bulge) + bv * (math.sin(2.0 * math.pi * s / n_seg) * rb * bulge) for s in range(n_seg)])
            loft_rings_into_bm(bm_scale_arms, scale_rings, close_u=True, cap_start=True, cap_end=True)

            # Dragon-scaled shoulder plate & dorsal forearm fin blades
            for k in (1, 2):
                out_v = Vector((side * 0.85, 0.15, 0.50)).normalized()
                add_uv_sphere(bm_scale_arms, pts[k] + out_v * 0.046, (0.068, 0.060, 0.040), u_seg=8, v_seg=5, rot_euler=(0.0, side * -0.45, 0.0))
            for k in (8, 10, 12):
                tv = frames[k][0]
                out_dir = Vector((side * 0.9, 0.35, 0.15)).normalized()
                add_swept_pointed_lock(
                    bm_ridge,
                    [pts[k] + out_dir * 0.044, pts[k] + out_dir * 0.075 - tv * 0.015, pts[k] + out_dir * 0.106 - tv * 0.036],
                    [0.017, 0.011, 0.001], [0.007, 0.005, 0.001], n_seg=4,
                )

        # Articulated 5-Finger Hand
        hand_bm = bm_scale_arms if is_hybrid else bm_hands_skin
        fore_dir = (wr - el).normalized()
        palm_in = Vector((-side * 0.82, -0.42, 0.15)).normalized()
        palm_in = (palm_in - fore_dir * palm_in.dot(fore_dir)).normalized()
        palm_side = fore_dir.cross(palm_in).normalized()
        if palm_side.y > 0.0:
            palm_side = -palm_side

        palm_rings = []
        for pf, pw, pt in ((0.0, 0.040, 0.026), (0.55, 0.048, 0.025), (1.0, 0.046, 0.020)):
            pc = wr + fore_dir * (0.008 + 0.088 * pf)
            palm_rings.append([
                pc
                + palm_side * (math.copysign(abs(math.cos(2.0 * math.pi * s / 8)) ** 0.55, math.cos(2.0 * math.pi * s / 8)) * pw)
                + palm_in * (math.copysign(abs(math.sin(2.0 * math.pi * s / 8)) ** 0.55, math.sin(2.0 * math.pi * s / 8)) * pt)
                for s in range(8)
            ])
        loft_rings_into_bm(hand_bm, palm_rings, close_u=True, cap_start=True, cap_end=True)

        is_right = side == -1
        curl = 1.15 if is_right else 0.55
        for lat_off, f_len, f_rad in ((-0.034, 0.078, 0.0115), (-0.011, 0.086, 0.0120), (0.012, 0.080, 0.0112), (0.033, 0.064, 0.0098)):
            knuckle = wr + fore_dir * 0.095 + palm_side * lat_off
            p1 = knuckle + (fore_dir * 0.72 + palm_in * (0.42 * curl)).normalized() * (f_len * 0.48)
            p2 = p1 + (fore_dir * (0.20 if is_right else 0.55) + palm_in * (0.85 * curl)).normalized() * (f_len * 0.36)
            p3 = p2 + (-fore_dir * (0.35 if is_right else -0.25) + palm_in * (0.90 * curl)).normalized() * (f_len * 0.28)
            add_swept_pointed_lock(
                hand_bm, [knuckle, p1, p2, p3],
                [f_rad, f_rad * 0.88, f_rad * 0.76, f_rad * 0.52],
                [f_rad * 0.90, f_rad * 0.80, f_rad * 0.68, f_rad * 0.46],
                n_seg=5, up_hint=palm_side,
            )
            if is_hybrid:
                cdir = (p3 - p2).normalized()
                add_swept_pointed_lock(bm_claws, [p3 - cdir * 0.004, p3 + cdir * 0.022, p3 + cdir * 0.048 + palm_in * 0.012], [0.0072, 0.0042, 0.0005], [0.0062, 0.0038, 0.0005], n_seg=4)

        th_base = wr + fore_dir * 0.038 - palm_side * 0.042 + palm_in * 0.012
        th_mid = th_base + (fore_dir * 0.55 - palm_side * 0.45 + palm_in * 0.65).normalized() * 0.048
        th_tip = th_mid + (fore_dir * 0.35 + palm_side * (0.45 if is_right else -0.10) + palm_in * 0.75).normalized() * 0.042
        add_swept_pointed_lock(hand_bm, [th_base, th_mid, th_tip], [0.0145, 0.0125, 0.0085], [0.0135, 0.0115, 0.0080], n_seg=5)
        if is_hybrid:
            cdir = (th_tip - th_mid).normalized()
            add_swept_pointed_lock(bm_claws, [th_tip, th_tip + cdir * 0.022, th_tip + cdir * 0.042], [0.0078, 0.0044, 0.0005], [0.0068, 0.0040, 0.0005], n_seg=4)

    objs.append(create_mesh_object("Loki_ArmsSkin", bm_skin_arms, mats["skin"], smooth=True, vcol_fn=skin_ao_color))
    if len(bm_hands_skin.verts) > 0:
        hand_mat = mats["leather_dark"] if form == "ragnir" else mats["skin"]
        objs.append(create_mesh_object("Loki_Hands", bm_hands_skin, hand_mat, smooth=True, vcol_fn=(None if form == "ragnir" else skin_ao_color)))
    else:
        bm_hands_skin.free()

    if len(bm_scale_arms.verts) > 0:
        def scale_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
            sh = 0.85 + 0.15 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
            return (sh, sh * 0.92, min(1.0, sh * 1.08), 1.0)
        objs.append(create_mesh_object("Loki_HybridScaledArms", bm_scale_arms, mats["dragon_scale"], smooth=True, vcol_fn=scale_vcol))
    else:
        bm_scale_arms.free()

    if len(bm_ridge.verts) > 0:
        objs.append(create_mesh_object("Loki_HybridArmRidges", bm_ridge, mats["dragon_ridge"], smooth=True))
    else:
        bm_ridge.free()

    if len(bm_claws.verts) > 0:
        objs.append(create_mesh_object("Loki_HybridDragonClaws", bm_claws, mats["claw_gold"], smooth=True))
    else:
        bm_claws.free()
    return objs


def build_legs_and_boots(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    lj = get_leg_joints()

    bm_pants = bmesh.new()
    bm_boots = bmesh.new()
    bm_laces = bmesh.new()
    bm_fur = bmesh.new()
    bm_brass = bmesh.new()

    # Pelvis seat
    pelvis_rings = [
        [Vector((rx * math.sin(2.0 * math.pi * s / 16), -ry * math.cos(2.0 * math.pi * s / 16), z)) for s in range(16)]
        for z, rx, ry in ((1.22, 0.194, 0.136), (1.16, 0.198, 0.140), (1.08, 0.184, 0.128))
    ]
    loft_rings_into_bm(bm_pants, pelvis_rings, close_u=True, cap_start=True, cap_end=True)

    for side_name, side in (("L", +1), ("R", -1)):
        hip = lj[f"hip_{side_name.lower()}"]
        knee = lj[f"knee_{side_name.lower()}"]
        ankle = lj[f"ankle_{side_name.lower()}"]
        toe = lj[f"toe_{side_name.lower()}"]

        # Stronger muscular athletic quads & calves in fitted dark Viking trousers!
        leg_specs = [
            (hip + Vector((0.0, 0.0, 0.02)), 0.124, 0.128),
            (hip.lerp(knee, 0.28), 0.120, 0.124),
            (hip.lerp(knee, 0.58), 0.106, 0.110),
            (hip.lerp(knee, 0.86), 0.086, 0.090),
            (knee, 0.080, 0.084),
            (knee.lerp(ankle, 0.25), 0.090, 0.094),
            (knee.lerp(ankle, 0.46), 0.082, 0.086),
        ]
        p_rings = []
        for p, rx, ry in leg_specs:
            p_rings.append([
                Vector((p.x + rx * math.sin(2.0 * math.pi * s / 12), p.y - ry * math.cos(2.0 * math.pi * s / 12) * (1.0 + 0.07 * max(0.0, math.cos(2.0 * math.pi * s / 12))), p.z))
                for s in range(12)
            ])
        loft_rings_into_bm(bm_pants, p_rings, close_u=True, cap_start=True, cap_end=True)

        # Strapped Knee Guard + Brass Rivets
        ks_pts = [Vector((knee.x + 0.088 * math.sin(2.0 * math.pi * s / 12), knee.y - 0.092 * math.cos(2.0 * math.pi * s / 12), knee.z)) for s in range(13)]
        add_swept_tube(bm_boots, ks_pts, [0.012] * len(ks_pts), [0.025] * len(ks_pts), n_seg=5, profile="bevel_rect")
        add_uv_sphere(bm_boots, knee + Vector((0.0, -0.078, 0.008)), (0.064, 0.032, 0.065), u_seg=8, v_seg=6)
        for rx_r, rz_r in ((-0.032, 0.024), (0.032, 0.024), (0.0, -0.028)):
            add_uv_sphere(bm_brass, knee + Vector((rx_r, -0.104, rz_r)), (0.008, 0.006, 0.008), u_seg=5, v_seg=4)

        # Heavy Laced Dark Leather Giant Viking Boot (sole strictly at Z=0.000!)
        bs_rings = []
        for p, rx, ry in (
            (knee.lerp(ankle, 0.44), 0.095, 0.098),
            (knee.lerp(ankle, 0.64), 0.090, 0.094),
            (knee.lerp(ankle, 0.84), 0.076, 0.084),
            (ankle + Vector((0.0, 0.0, 0.015)), 0.074, 0.084),
        ):
            bs_rings.append([Vector((p.x + rx * math.sin(2.0 * math.pi * s / 12), p.y - ry * math.cos(2.0 * math.pi * s / 12), p.z)) for s in range(12)])
        loft_rings_into_bm(bm_boots, bs_rings, close_u=True, cap_start=True, cap_end=True)

        foot_dir = (Vector((toe.x, toe.y, 0.0)) - Vector((ankle.x, ankle.y, 0.0))).normalized()
        foot_lat = Vector((-foot_dir.y, foot_dir.x, 0.0)).normalized()
        heel_p = Vector((ankle.x, ankle.y, 0.0)) - foot_dir * 0.072
        toe_tip = Vector((toe.x, toe.y, 0.0)) + foot_dir * 0.070

        f_rings = []
        for frac, fw, fz_top, fz_bot in (
            (0.00, 0.064, 0.118, 0.000),
            (0.24, 0.076, 0.132, 0.000),
            (0.52, 0.080, 0.112, 0.000),
            (0.78, 0.084, 0.088, 0.000),
            (0.93, 0.068, 0.066, 0.005),
            (1.00, 0.038, 0.042, 0.014),
        ):
            base_xy = heel_p.lerp(toe_tip, frac)
            ring = []
            for s in range(10):
                a = 2.0 * math.pi * s / 10
                ca, sa = math.cos(a), math.sin(a)
                lat_d = math.copysign(abs(ca) ** 0.65, ca) * fw
                if sa >= 0.0:
                    z_v = lerp(fz_bot + 0.025, fz_top, sa ** 0.78)
                else:
                    z_v = fz_bot if abs(ca) < 0.85 else lerp(fz_bot, fz_bot + 0.025, (abs(ca) - 0.85) / 0.15)
                ring.append(base_xy + foot_lat * lat_d + Vector((0.0, 0.0, z_v)))
            f_rings.append(ring)
        loft_rings_into_bm(bm_boots, f_rings, close_u=True, cap_start=True, cap_end=True)

        # Crisscross Front Boot Laces
        for lk in range(4):
            z_l0 = 0.165 + lk * 0.052
            z_l1 = z_l0 + 0.042
            p_base = knee.lerp(ankle, clamp((0.64 - z_l0) / (0.64 - 0.115), 0.45, 0.92))
            for diag in (-1, 1):
                lp0 = Vector((p_base.x + diag * 0.035, p_base.y - 0.090, z_l0))
                lp1 = Vector((p_base.x - diag * 0.035, p_base.y - 0.092, z_l1))
                add_swept_tube(bm_laces, [lp0, lp0.lerp(lp1, 0.5) + Vector((0.0, -0.006, 0.0)), lp1], [0.0062] * 3, [0.0042] * 3, n_seg=4)

        # Plush Shaggy Wolf-Fur Boot Cuff (integrated continuous pelt collar + shaggy rim!)
        cuff_c = knee.lerp(ankle, 0.43)
        cuff_rings = []
        for dz, rad_m in ((0.044, 0.098), (0.012, 0.122), (-0.024, 0.126), (-0.052, 0.104)):
            ring = []
            for s in range(14):
                a = 2.0 * math.pi * s / 14
                jag = 1.0 + (0.09 * math.sin(s * 3.0) if dz < 0.0 else 0.04 * math.cos(s * 2.0))
                ring.append(Vector((cuff_c.x + rad_m * jag * math.sin(a), cuff_c.y - rad_m * jag * math.cos(a), cuff_c.z + dz - (0.016 * abs(math.sin(s * 3.5)) if dz < -0.03 else 0.0))))
            cuff_rings.append(ring)
        loft_rings_into_bm(bm_fur, cuff_rings, close_u=True, cap_start=True, cap_end=True)

    def trouser_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = 0.85 + 0.15 * clamp(nrm.z * 0.4 + 0.6, 0.0, 1.0)
        return (sh, sh, sh, 1.0)

    def fur_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = 0.82 + 0.18 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
        return (sh * 0.96, sh * 0.97, min(1.0, sh * 1.02), 1.0)

    objs.append(create_mesh_object("Loki_VikingTrousers", bm_pants, mats["trousers"], smooth=True, vcol_fn=trouser_vcol))
    objs.append(create_mesh_object("Loki_VikingBoots", bm_boots, mats["boots"], smooth=True, shade_angle_deg=55.0))
    objs.append(create_mesh_object("Loki_BootLaces", bm_laces, mats["boot_laces"], smooth=True))
    objs.append(create_mesh_object("Loki_BootFurCuffs", bm_fur, mats["fur_silver"], smooth=True, vcol_fn=fur_vcol))
    objs.append(create_mesh_object("Loki_KneeGuardRivets", bm_brass, mats["brass"], smooth=True))
    return objs


# ============================================================================
# ICONIC VOL. 111–112 OUTFIT, TATTOOS, PLUSH WOLF-FUR MANTLE, CLOAK & SHACKLES
# ============================================================================

def build_crimson_tattoos(form: str, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """
    Sleek, razor-sharp crimson-red Norse tribal crescent tattoos (`#8f1818`) hugging
    Loki's pectorals, ribs & biceps flush at +2.6mm (matching loki_elbaf.jpg 1:1!).
    """
    bm = bmesh.new()

    def add_tapered_torso_ink(z_theta_hw: list[tuple[float, float, float]]) -> None:
        n = len(z_theta_hw)
        rings = []
        for k in range(n):
            z, th, hw = z_theta_hw[k]
            p, nrm = sample_torso_surface(z, th)
            if k == 0:
                p2, _ = sample_torso_surface(z_theta_hw[1][0], z_theta_hw[1][1])
                tang = p2 - p
            elif k == n - 1:
                p0, _ = sample_torso_surface(z_theta_hw[-2][0], z_theta_hw[-2][1])
                tang = p - p0
            else:
                p0, _ = sample_torso_surface(z_theta_hw[k - 1][0], z_theta_hw[k - 1][1])
                p2, _ = sample_torso_surface(z_theta_hw[k + 1][0], z_theta_hw[k + 1][1])
                tang = p2 - p0
            tang = tang.normalized() if tang.length > 1e-6 else Vector((0.0, 0.0, 1.0))
            side_v = nrm.cross(tang).normalized()
            p_l, p_r = p + side_v * hw, p - side_v * hw
            sl, nl = sample_torso_surface(p_l.z, math.atan2(p_l.x, -p_l.y))
            sr, nr = sample_torso_surface(p_r.z, math.atan2(p_r.x, -p_r.y))
            rings.append([sl + nl * 0.0026, sr + nr * 0.0026, sr - nr * 0.0012, sl - nl * 0.0012])
        loft_rings_into_bm(bm, rings, close_u=True, cap_start=True, cap_end=True)

    # Iconic sweeping Norse crescent arcs curving cleanly around both pecs (loki_elbaf.jpg!)
    for side in (-1, 1):
        # Sweeping outer pectoral crescent hook
        add_tapered_torso_ink([
            (1.785, side * 0.30, 0.004),
            (1.740, side * 0.46, 0.015),
            (1.682, side * 0.66, 0.017),
            (1.628, side * 0.70, 0.013),
            (1.592, side * 0.54, 0.005),
        ])
        # Inner curved flame/horn tribal stroke framing sternum/collarbone
        add_tapered_torso_ink([
            (1.790, side * 0.16, 0.003),
            (1.735, side * 0.26, 0.012),
            (1.672, side * 0.36, 0.013),
            (1.615, side * 0.32, 0.004),
        ])
        # Sleek lower lateral rib Norse stripe (Vol. 111 canon!)
        add_tapered_torso_ink([
            (1.600, side * 0.58, 0.004),
            (1.525, side * 0.56, 0.011),
            (1.445, side * 0.52, 0.010),
            (1.370, side * 0.46, 0.004),
        ])

    # Crisp Twin Crimson Bicep War-Bands hugging upper arms!
    joints = get_arm_joints(form)
    for side_name in ("L", "R"):
        sh = joints[f"sh_{side_name.lower()}"]
        el = joints[f"el_{side_name.lower()}"]
        wr = joints[f"wr_{side_name.lower()}"]
        pts_arm = [eval_arm_spline(sh, el, wr, k / 18.0) for k in range(19)]
        frames = compute_parallel_frames(pts_arm, up_hint=Vector((0.0, -1.0, 0.0)))
        for band_k, band_w in ((5, 0.013), (7, 0.009)):
            rn, rb = arm_radius_profile(band_k / 18.0, is_hybrid=(form == "hybrid"))
            tv, nv, bv = frames[band_k]
            c = pts_arm[band_k]
            r_top = [c + tv * band_w + nv * (math.cos(2.0 * math.pi * s / 10) * (rn + 0.0026)) + bv * (math.sin(2.0 * math.pi * s / 10) * (rb + 0.0026)) for s in range(10)]
            r_bot = [c - tv * band_w + nv * (math.cos(2.0 * math.pi * s / 10) * (rn + 0.0026)) + bv * (math.sin(2.0 * math.pi * s / 10) * (rb + 0.0026)) for s in range(10)]
            loft_rings_into_bm(bm, [r_bot, r_top], close_u=True, cap_start=False, cap_end=False)

    return create_mesh_object("Loki_CrimsonNorseTattoos", bm, mats["tattoo_crimson"], smooth=True)


def build_crossed_chest_straps_and_belt(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    bm_leather = bmesh.new()
    bm_brass = bmesh.new()
    bm_fur = bmesh.new()
    bm_tabard = bmesh.new()

    # 1. Crossed Studded Dark-Brown Leather X-Straps (Baldric)
    for strap_idx, side_top in enumerate((+1, -1)):
        n_st = 12
        layer_off = 0.0085 + strap_idx * 0.0065
        strap_rings = []
        stud_positions = []
        for k in range(n_st + 1):
            f = k / n_st
            z = lerp(1.835, 1.285, f)
            th = lerp(side_top * 0.92, -side_top * 0.92, f)
            p, nrm = sample_torso_surface(z, th)
            p2, _ = sample_torso_surface(lerp(1.835, 1.285, min(1.0, f + 0.05)), lerp(side_top * 0.92, -side_top * 0.92, min(1.0, f + 0.05)))
            tang = (p2 - p).normalized() if (p2 - p).length > 1e-6 else Vector((0.0, 0.0, -1.0))
            lat = nrm.cross(tang).normalized()
            hw, ht = 0.025, 0.0052
            c = p + nrm * layer_off
            strap_rings.append([c + lat * hw + nrm * ht, c - lat * hw + nrm * ht, c - lat * hw - nrm * ht, c + lat * hw - nrm * ht])
            if k in (2, 4, 6, 8, 10):
                stud_positions.append(c + nrm * (ht + 0.002))
        loft_rings_into_bm(bm_leather, strap_rings, close_u=True, cap_start=True, cap_end=True)
        for sp in stud_positions:
            add_uv_sphere(bm_brass, sp, (0.0085, 0.0085, 0.0085), u_seg=6, v_seg=4)

    p_x, n_x = sample_torso_surface(1.56, 0.0)
    add_uv_sphere(bm_brass, p_x + n_x * 0.022, (0.022, 0.010, 0.022), u_seg=8, v_seg=5)

    # 2. Oversized Studded Viking War Belt (`Z = 1.185..1.315`)
    n_b = 20
    belt_rings = [
        [sample_torso_surface(z, 2.0 * math.pi * i / n_b)[0] + sample_torso_surface(z, 2.0 * math.pi * i / n_b)[1] * rad_add for i in range(n_b)]
        for z, rad_add in ((1.185, 0.015), (1.250, 0.019), (1.315, 0.015))
    ]
    loft_rings_into_bm(bm_leather, belt_rings, close_u=True, cap_start=True, cap_end=True)

    for i in range(14):
        th = 2.0 * math.pi * i / 14
        if abs(math.atan2(math.sin(th), math.cos(th))) < 0.34:
            continue
        for zs in (1.222, 1.280):
            p, nrm = sample_torso_surface(zs, th)
            add_uv_sphere(bm_brass, p + nrm * 0.022, (0.0080, 0.0080, 0.0080), u_seg=5, v_seg=4)

    # 3. Continuous Plush Shaggy Ivory Wolf-Fur Belt Top & Bottom Trims (organic shaggy ring — zero stiff cones!)
    for z_fur, z_dir in ((1.320, +1.0), (1.180, -1.0)):
        f_rings = []
        for dz, rad_add in ((0.0, 0.015), (z_dir * 0.018, 0.036), (z_dir * 0.042, 0.030), (z_dir * 0.056, 0.014)):
            ring = []
            for i in range(22):
                th = 2.0 * math.pi * i / 22
                p, nrm = sample_torso_surface(clamp(z_fur + dz, 1.13, 1.40), th)
                jag = 1.0 + (0.28 * math.sin(i * 4.5) if abs(dz) > 0.02 else 0.08 * math.cos(i * 3.0))
                ring.append(p + nrm * (rad_add * jag) + Vector((0.0, 0.0, dz * (1.0 + 0.25 * abs(math.sin(i * 3.5))))))
            f_rings.append(ring)
        loft_rings_into_bm(bm_fur, f_rings, close_u=True, cap_start=True, cap_end=True)

    # 4. Crowned Nordic Skull / Jolly Roger Antique-Gold Medallion Buckle
    p_bk, n_bk = sample_torso_surface(1.250, 0.0)
    bk_c = p_bk + n_bk * 0.024
    add_uv_sphere(bm_brass, bk_c, (0.078, 0.018, 0.072), u_seg=14, v_seg=6)
    add_torus_link(bm_brass, bk_c + Vector((0.0, -0.010, 0.0)), (math.pi * 0.5, 0.0, 0.0), 0.076, 0.070, 0.010, u_seg=14, v_seg=5)
    add_uv_sphere(bm_brass, bk_c + Vector((0.0, -0.016, 0.006)), (0.036, 0.016, 0.030), u_seg=8, v_seg=5)
    add_uv_sphere(bm_brass, bk_c + Vector((0.0, -0.015, -0.024)), (0.022, 0.012, 0.015), u_seg=7, v_seg=4)
    for cx_p, cz_h in ((-0.022, 0.054), (0.0, 0.062), (0.022, 0.054)):
        add_swept_pointed_lock(bm_brass, [bk_c + Vector((cx_p, -0.015, 0.028)), bk_c + Vector((cx_p * 1.15, -0.018, cz_h))], [0.010, 0.001], [0.008, 0.001], n_seg=4)
    for sx in (-0.014, 0.014):
        add_uv_sphere(bm_leather, bk_c + Vector((sx, -0.030, 0.006)), (0.009, 0.006, 0.009), u_seg=5, v_seg=4)

    # 5. Deep Royal-Purple Studded Viking Waist Tabard (3 overlapping beveled warrior lappets)
    for th_c, hspan, z_bot, roff in ((0.00, 0.34, 0.855, 0.022), (+0.62, 0.32, 0.905, 0.017), (-0.62, 0.32, 0.905, 0.017)):
        n_rows, n_cols = 5, 5
        front_grid, back_grid = [], []
        for r in range(n_rows):
            rf = r / (n_rows - 1)
            z = lerp(1.195, z_bot, rf)
            rad_expand = 0.018 + 0.048 * (rf ** 1.2)
            row_f, row_b = [], []
            for c in range(n_cols):
                cf = lerp(-1.0, 1.0, c / (n_cols - 1))
                th = th_c + cf * hspan * lerp(1.0, 1.12, rf)
                z_pt = z - (0.035 * (1.0 - abs(cf)) * (rf ** 2))
                nrm = Vector((math.sin(th), -math.cos(th), 0.0)).normalized()
                pos = Vector(((0.192 + rad_expand) * math.sin(th), -(0.135 + rad_expand) * math.cos(th), z_pt)) + nrm * roff
                row_f.append(pos + nrm * 0.006)
                row_b.append(pos - nrm * 0.005)
            front_grid.append(row_f)
            back_grid.append(row_b)

        vf = [[bm_tabard.verts.new(p) for p in row] for row in front_grid]
        vb = [[bm_tabard.verts.new(p) for p in row] for row in back_grid]
        for r in range(n_rows - 1):
            for c in range(n_cols - 1):
                bm_tabard.faces.new((vf[r][c], vf[r][c + 1], vf[r + 1][c + 1], vf[r + 1][c]))
                bm_tabard.faces.new((vb[r][c + 1], vb[r][c], vb[r + 1][c], vb[r + 1][c + 1]))
        for c in range(n_cols - 1):
            bm_tabard.faces.new((vf[0][c + 1], vf[0][c], vb[0][c], vb[0][c + 1]))
            bm_tabard.faces.new((vf[-1][c], vf[-1][c + 1], vb[-1][c + 1], vb[-1][c]))
        for r in range(n_rows - 1):
            bm_tabard.faces.new((vf[r][0], vf[r + 1][0], vb[r + 1][0], vb[r][0]))
            bm_tabard.faces.new((vf[r + 1][-1], vf[r][-1], vb[r][-1], vb[r + 1][-1]))

        for r_idx in (2, 3):
            for c_idx in (1, 3):
                add_uv_sphere(bm_brass, front_grid[r_idx][c_idx] + Vector((0.0, -0.005, 0.0)), (0.0082, 0.0062, 0.0082), u_seg=5, v_seg=4)

    def fur_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = 0.82 + 0.18 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
        return (sh * 0.96, sh * 0.97, min(1.0, sh * 1.02), 1.0)

    def tab_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = lerp(0.78, 1.0, clamp((co.z - 0.85) / 0.35, 0.0, 1.0))
        return (sh, sh * 0.92, min(1.0, sh * 1.04), 1.0)

    objs.append(create_mesh_object("Loki_ChestStrapsAndBelt", bm_leather, mats["leather_dark"], smooth=True, shade_angle_deg=50.0))
    objs.append(create_mesh_object("Loki_BeltBuckleAndStuds", bm_brass, mats["brass"], smooth=True, shade_angle_deg=45.0))
    objs.append(create_mesh_object("Loki_BeltWolfFurTrim", bm_fur, mats["fur_silver"], smooth=True, vcol_fn=fur_vcol))
    objs.append(create_mesh_object("Loki_RoyalWaistTabard", bm_tabard, mats["tabard_purple"], smooth=True, shade_angle_deg=55.0, vcol_fn=tab_vcol))
    return objs


def build_fur_mantle_and_royal_cloak(form: str, mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """
    Lush CONTINUOUS Shaggy Silver-Grey Wolf-Fur Pelt Shoulder Mantle seamlessly layered
    over a sculpted Royal-Violet Feathered Fur Under-Tier (NO stiff isolated banana fingers!!),
    flowing into a rich pleated Royal-Violet Viking Cloak with gilded brass trim!
    In Hybrid form: clean split lower-cloak contour around tail root so tail emerges with ZERO clipping!
    """
    objs: list[bpy.types.Object] = []
    is_ragnir = form == "ragnir"
    is_hybrid = form == "hybrid"

    bm_fur_silver = bmesh.new()
    bm_fur_violet = bmesh.new()
    bm_cloak = bmesh.new()
    bm_lining = bmesh.new()
    bm_gold_trim = bmesh.new()

    # 1. CONTINUOUS SCULPTED SHAGGY SILVER-GREY WOLF-FUR SHOULDER PELT (Upper Plush Tier!)
    # Sculpted as a thick organic horseshoe pelt capelet with jagged shaggy layered fur hem!
    def build_pelt_layer(
        bm_target: bmesh.types.BMesh,
        z_top: float,
        z_bot: float,
        rx_top: float,
        rx_bot: float,
        ry_top: float,
        ry_bot: float,
        thick: float,
        jagged_amp: float,
        freq: float,
        theta_open: float,
    ) -> None:
        n_rows = 6
        n_cols = 25
        out_g: list[list[Vector]] = []
        in_g: list[list[Vector]] = []
        for r in range(n_rows):
            rf = r / (n_rows - 1)
            row_o, row_i = [], []
            for c in range(n_cols):
                cf = c / (n_cols - 1)
                th = lerp(theta_open, 2.0 * math.pi - theta_open, cf)
                s, cs = math.sin(th), math.cos(th)
                # Multi-harmonic shaggy fur Silhouette breakup!
                fur_wave = (
                    0.55 * math.sin(cf * math.pi * freq)
                    + 0.30 * math.cos(cf * math.pi * (freq * 1.7 + 1.0))
                    + 0.15 * math.sin(cf * math.pi * (freq * 2.9))
                )
                # Deeper shaggy notches near the bottom edge of the fur pelt!
                shag_z = -jagged_amp * (rf ** 1.45) * (0.5 + 0.5 * fur_wave)
                shag_r = 0.026 * (rf ** 0.9) * fur_wave
                # Higher plush collar curve behind neck, sloping smoothly over broad shoulders!
                neck_lift = 0.068 * max(0.0, -cs) * (1.0 - 0.65 * rf)
                shoulder_puff = 0.045 * (abs(s) ** 1.5) * math.sin(math.pi * rf)
                rx = lerp(rx_top, rx_bot, rf ** 0.72) + shoulder_puff + shag_r
                ry = lerp(ry_top, ry_bot, rf ** 0.80) + (0.045 if cs < 0.0 else 0.0) + shag_r * 0.7
                z = lerp(z_top, z_bot, rf) + neck_lift + shag_z
                x = rx * s
                y = 0.022 - ry * cs + 0.065 * rf * max(0.0, -cs)
                nrm = Vector((s, -cs, 0.30 * (1.0 - rf))).normalized()
                # Thick plush puffiness peaking in mid-pelt, tapering neatly at shaggy tips!
                th_loc = thick * (0.35 + 0.65 * math.sin(math.pi * min(1.0, rf * 0.85 + 0.10)))
                row_o.append(Vector((x, y, z)) + nrm * th_loc)
                row_i.append(Vector((x, y, z)) - nrm * (th_loc * 0.35))
            out_g.append(row_o)
            in_g.append(row_i)

        vo = [[bm_target.verts.new(p) for p in row] for row in out_g]
        vi = [[bm_target.verts.new(p) for p in row] for row in in_g]
        for r in range(n_rows - 1):
            for c in range(n_cols - 1):
                bm_target.faces.new((vo[r][c], vo[r + 1][c], vo[r + 1][c + 1], vo[r][c + 1]))
                bm_target.faces.new((vi[r][c + 1], vi[r + 1][c + 1], vi[r + 1][c], vi[r][c]))
        # Stitch outer/inner perimeter cleanly watertight!
        for c in range(n_cols - 1):
            bm_target.faces.new((vo[0][c], vo[0][c + 1], vi[0][c + 1], vi[0][c]))
            bm_target.faces.new((vo[-1][c + 1], vo[-1][c], vi[-1][c], vi[-1][c + 1]))
        for r in range(n_rows - 1):
            bm_target.faces.new((vo[r + 1][0], vo[r][0], vi[r][0], vi[r + 1][0]))
            bm_target.faces.new((vo[r][-1], vo[r + 1][-1], vi[r + 1][-1], vi[r][-1]))

    # Upper Plush Silver-Grey Wolf-Fur Pelt Mantle (expanded generously over deltoids so ZERO skin/armor pokes through!)
    build_pelt_layer(
        bm_fur_silver,
        z_top=1.940, z_bot=1.670,
        rx_top=0.235, rx_bot=0.515,
        ry_top=0.155, ry_bot=0.278,
        thick=0.056, jagged_amp=0.115, freq=15.0, theta_open=0.56,
    )
    # Second Upper Shaggy Collar Ruff Crest framing behind neck & shoulders!
    build_pelt_layer(
        bm_fur_silver,
        z_top=1.980, z_bot=1.785,
        rx_top=0.205, rx_bot=0.455,
        ry_top=0.145, ry_bot=0.252,
        thick=0.046, jagged_amp=0.082, freq=13.0, theta_open=0.66,
    )
    # Sculpted Organic Shaggy Wolf-Fur Tufts Emerging Smoothly From the Silver Pelt (real fur texture breakup!)
    for ti in range(18):
        f = ti / 17.0
        th = lerp(0.58, 2.0 * math.pi - 0.58, f)
        s, cs = math.sin(th), math.cos(th)
        out_d = Vector((s, -cs, 0.0)).normalized()
        wave = math.sin(ti * 2.1)
        p0 = Vector((0.395 * s, 0.025 - 0.215 * cs, 1.885 + 0.042 * max(0.0, -cs)))
        p1 = p0 + out_d * (0.115 + 0.025 * abs(s)) + Vector((0.0, 0.020, -0.065 + 0.015 * wave))
        p2 = p0 + out_d * (0.165 + 0.032 * abs(s)) + Vector((0.0, 0.048, -0.175 + 0.022 * wave))
        add_swept_pointed_lock(bm_fur_silver, [p0, p1, p2], [0.068, 0.052, 0.005], [0.028, 0.020, 0.002], n_seg=4, up_hint=out_d)

    # Lower Royal-Violet Shaggy Feathered Pelt Skirt transitioning seamlessly into Royal Cloak!
    build_pelt_layer(
        bm_fur_violet,
        z_top=1.745, z_bot=1.475,
        rx_top=0.435, rx_bot=0.555,
        ry_top=0.245, ry_bot=0.325,
        thick=0.036, jagged_amp=0.125, freq=17.0, theta_open=0.62,
    )
    for ti in range(14):
        f = ti / 13.0
        th = lerp(0.66, 2.0 * math.pi - 0.66, f)
        s, cs = math.sin(th), math.cos(th)
        out_d = Vector((s, -cs, 0.0)).normalized()
        p0 = Vector((0.465 * s, 0.040 - 0.255 * cs, 1.675 + 0.030 * max(0.0, -cs)))
        p1 = p0 + out_d * 0.085 + Vector((0.0, 0.035, -0.105))
        p2 = p0 + out_d * 0.125 + Vector((0.0, 0.075, -0.235))
        add_swept_pointed_lock(bm_fur_violet, [p0, p1, p2], [0.066, 0.048, 0.004], [0.022, 0.015, 0.002], n_seg=4, up_hint=out_d)

    # 2. Long Dramatic Deep Royal-Violet Pleated Viking Cloak (`Z = 1.76 -> 0.16`)
    n_rows, n_cols = 11, 19
    billow_mult = 1.18 if is_ragnir else (1.10 if is_hybrid else 1.00)
    outer_grid, inner_grid = [], []

    for r in range(n_rows):
        rf = r / (n_rows - 1)
        z_base = lerp(1.76, 0.16, rf)
        row_o, row_i = [], []
        for c in range(n_cols):
            cf = lerp(-1.0, 1.0, c / (n_cols - 1))
            half_w = lerp(0.39, 0.65 * billow_mult, rf ** 0.82)
            x = cf * half_w
            y_sweep = lerp(0.18, 0.45 * billow_mult, rf ** 1.15)
            y_wrap = -0.14 * (cf ** 2) * (1.0 - 0.55 * rf)
            # 7 bold dramatic vertical pleats catching studio light & shadow!
            pleat = 0.042 * (rf ** 0.75) * math.sin(cf * math.pi * 3.5)
            hem_scallop = 0.048 * (rf ** 3.0) * abs(math.sin(cf * math.pi * 3.0))
            # In Hybrid form, smoothly arch center-lower cloak forward/inward slightly above tail curve
            # while tail sweeps cleanly out BELOW/BEHIND the upper cloak!
            y_tail_clear = -0.075 * gauss(rf, 0.46, 0.16) * gauss(cf, 0.15, 0.30) if is_hybrid else 0.0
            z = z_base + hem_scallop
            y = y_sweep + y_wrap + pleat + y_tail_clear
            pos = Vector((x, y, z))
            nrm = Vector((cf * 0.25, 1.0, 0.0)).normalized()
            row_o.append(pos + nrm * 0.008)
            row_i.append(pos - nrm * 0.007)
        outer_grid.append(row_o)
        inner_grid.append(row_i)

    vo = [[bm_cloak.verts.new(p) for p in row] for row in outer_grid]
    vi = [[bm_lining.verts.new(p) for p in row] for row in inner_grid]
    for r in range(n_rows - 1):
        for c in range(n_cols - 1):
            bm_cloak.faces.new((vo[r][c], vo[r + 1][c], vo[r + 1][c + 1], vo[r][c + 1]))
            bm_lining.faces.new((vi[r][c + 1], vi[r + 1][c + 1], vi[r + 1][c], vi[r][c]))

    # Gilded Antique-Gold Cloak Border Trim
    for edge_pts, rad in (
        ([outer_grid[r][-1] for r in range(n_rows)], 0.012),
        ([outer_grid[r][0] for r in range(n_rows)], 0.012),
        ([outer_grid[-1][c] for c in range(n_cols)], 0.014),
    ):
        add_swept_tube(bm_gold_trim, edge_pts, [rad] * len(edge_pts), [0.010] * len(edge_pts), n_seg=4)

    def fur_silver_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        # Cool arctic silver-slate shadows in fur valleys, bright ivory crests!
        f = clamp((co.z - 1.62) / 0.36, 0.0, 1.0)
        sh = lerp(0.76, 1.02, f) * (0.82 + 0.18 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0))
        return (min(1.0, sh * 0.94), min(1.0, sh * 0.96), min(1.0, sh * 1.04), 1.0)

    def cloak_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        f = clamp((co.z - 0.15) / 1.65, 0.0, 1.0)
        pleat_sh = 0.74 + 0.26 * clamp(nrm.y * 0.5 + 0.5, 0.0, 1.0)
        sh = lerp(0.72, 1.02, f) * pleat_sh
        return (min(1.0, sh), min(1.0, sh * 0.88), min(1.0, sh * 1.06), 1.0)

    objs.append(create_mesh_object("Loki_WolfFurMantleSilver", bm_fur_silver, mats["fur_silver"], smooth=True, vcol_fn=fur_silver_vcol))
    objs.append(create_mesh_object("Loki_WolfFurMantleViolet", bm_fur_violet, mats["fur_violet"], smooth=True, vcol_fn=cloak_vcol))
    objs.append(create_mesh_object("Loki_RoyalVikingCloak", bm_cloak, mats["cloak_purple"], smooth=True, vcol_fn=cloak_vcol))
    objs.append(create_mesh_object("Loki_CloakLining", bm_lining, mats["cloak_lining"], smooth=True))
    objs.append(create_mesh_object("Loki_CloakGoldTrim", bm_gold_trim, mats["brass"], smooth=True))
    return objs


def build_seastone_shackles_and_chains(form: str, mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    joints = get_arm_joints(form)
    is_ragnir = form == "ragnir"
    is_hybrid = form == "hybrid"

    bm_iron = bmesh.new()
    bm_studs = bmesh.new()

    for side_name, side in (("L", +1), ("R", -1)):
        sh = joints[f"sh_{side_name.lower()}"]
        el = joints[f"el_{side_name.lower()}"]
        wr = joints[f"wr_{side_name.lower()}"]
        fore_pts = [eval_arm_spline(sh, el, wr, u) for u in (0.76, 0.84, 0.92, 0.97)]
        frames = compute_parallel_frames(fore_pts, up_hint=Vector((0.0, -1.0, 0.0)))

        cuff_r = [0.070, 0.068, 0.066, 0.068] if not is_hybrid else [0.074, 0.072, 0.070, 0.072]
        add_swept_tube(bm_iron, fore_pts, cuff_r, cuff_r, n_seg=10)
        for idx_f in (0, 3):
            p_fl = fore_pts[idx_f]
            tv = frames[idx_f][0]
            add_swept_tube(bm_iron, [p_fl - tv * 0.012, p_fl + tv * 0.012], [cuff_r[idx_f] + 0.008] * 2, [cuff_r[idx_f] + 0.008] * 2, n_seg=10)

        tv, nv, bv = frames[1]
        c_mid = fore_pts[1]
        for s in range(6):
            a = 2.0 * math.pi * s / 6
            p_rv = c_mid + nv * (math.cos(a) * (cuff_r[1] + 0.006)) + bv * (math.sin(a) * (cuff_r[1] + 0.006))
            add_uv_sphere(bm_studs, p_rv, (0.008, 0.008, 0.008), u_seg=5, v_seg=4)

        # Chunky Forged Interlocking Broken Seastone Chain Links (clearly readable from mid-shot!)
        anchor = fore_pts[2] + Vector((side * 0.072, -0.015, -0.010))
        n_links = 5 if not is_hybrid else 4
        for lk in range(n_links):
            frac = lk / max(1, n_links - 1)
            if is_ragnir:
                pos = anchor + Vector((side * (0.045 + 0.17 * frac), -0.02 * frac + 0.05 * (frac ** 2), -0.046 * lk + 0.07 * (frac ** 2)))
                base_rot_y = side * (0.35 + 0.45 * frac)
            else:
                pos = anchor + Vector((side * (0.022 + 0.045 * frac), -0.015 * frac, -0.058 * lk))
                base_rot_y = side * 0.12
            rot = (0.10, base_rot_y, (math.pi * 0.5) if (lk % 2 == 1) else 0.0)
            add_torus_link(
                bm_iron, pos, rot,
                major_rx=0.024, major_ry=0.040, minor_r=0.0105,
                u_seg=8, v_seg=5, broken_gap=(lk == n_links - 1),
            )

    objs.append(create_mesh_object("Loki_SeastoneShackles", bm_iron, mats["shackle_iron"], smooth=True, shade_angle_deg=45.0))
    objs.append(create_mesh_object("Loki_ShackleRivets", bm_studs, mats["brass"], smooth=True))
    return objs


# ============================================================================
# MONUMENTAL SCULPTED RAGNIR WARHAMMER + ANIME LIGHTNING ARCS
# ============================================================================

def build_ragnir_warhammer(form: str, mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    joints = get_arm_joints(form)
    wr_r, el_r = joints["wr_r"], joints["el_r"]
    fore_dir = (wr_r - el_r).normalized()
    grip_center = wr_r + fore_dir * 0.068

    if form == "ragnir":
        shaft_dir = Vector((-0.58, -0.18, 0.79)).normalized()
        head_offset, pommel_offset = 0.86, -0.58
    elif form == "hybrid":
        shaft_dir = Vector((-0.68, -0.45, 0.58)).normalized()
        head_offset, pommel_offset = 0.88, -0.56
    else:
        shaft_dir = Vector((-0.62, -0.34, 0.71)).normalized()
        head_offset, pommel_offset = 0.86, -0.56

    up_ref = Vector((0.0, 0.0, 1.0)) if abs(shaft_dir.z) < 0.92 else Vector((0.0, -1.0, 0.0))
    x_w = shaft_dir.cross(up_ref).normalized()
    if x_w.y > 0.0:
        x_w = -x_w
    y_w = shaft_dir.cross(x_w).normalized()

    def w2g(lx: float, ly: float, lz: float) -> Vector:
        return grip_center + x_w * lx + y_w * ly + shaft_dir * lz

    bm_iron, bm_brass, bm_wrap, bm_runes = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()

    # Leather-wrapped giant warhammer shaft
    shaft_pts = [w2g(0.0, 0.0, lerp(pommel_offset, head_offset + 0.24, k / 8.0)) for k in range(9)]
    shaft_rs = [lerp(0.028, 0.036, k / 8.0) for k in range(9)]
    add_swept_tube(bm_wrap, shaft_pts, shaft_rs, shaft_rs, n_seg=8)

    for k in range(6):
        zg = lerp(pommel_offset + 0.14, 0.26, k / 5.0)
        add_swept_tube(bm_iron, [w2g(0.0, 0.0, zg - 0.011), w2g(0.0, 0.0, zg + 0.011)], [0.034, 0.034], [0.034, 0.034], n_seg=8)

    # Pommel & Neck Collar
    add_swept_tube(bm_iron, [w2g(0.0, 0.0, pommel_offset - 0.06), w2g(0.0, 0.0, pommel_offset - 0.01), w2g(0.0, 0.0, pommel_offset + 0.05)], [0.036, 0.054, 0.042], [0.036, 0.054, 0.042], n_seg=8)
    add_swept_tube(bm_brass, [w2g(0.0, 0.0, pommel_offset + 0.045), w2g(0.0, 0.0, pommel_offset + 0.085)], [0.045, 0.040], [0.045, 0.040], n_seg=8)
    neck_z = head_offset - 0.17
    add_swept_tube(bm_brass, [w2g(0.0, 0.0, neck_z - 0.06), w2g(0.0, 0.0, neck_z + 0.02)], [0.048, 0.062], [0.048, 0.062], n_seg=8)

    # Monumental Chamfered Forged-Iron Hammerhead
    oct_angles = [(1.0, 0.65), (0.65, 1.0), (-0.65, 1.0), (-1.0, 0.65), (-1.0, -0.65), (-0.65, -1.0), (0.65, -1.0), (1.0, -0.65)]
    h_rings = [
        [w2g(ox * hx, ly, head_offset + oz * hz) for ox, oz in oct_angles]
        for ly, hx, hz in (
            (-0.295, 0.105, 0.112), (-0.255, 0.152, 0.162), (-0.150, 0.146, 0.156),
            (0.000, 0.156, 0.166), (+0.150, 0.146, 0.156), (+0.255, 0.152, 0.162), (+0.295, 0.105, 0.112),
        )
    ]
    loft_rings_into_bm(bm_iron, h_rings, close_u=True, cap_start=True, cap_end=True)

    add_swept_tube(bm_iron, [w2g(0.0, 0.0, head_offset + 0.155), w2g(0.0, 0.0, head_offset + 0.235)], [0.068, 0.052], [0.074, 0.056], n_seg=8, profile="bevel_rect")
    add_swept_tube(bm_brass, [w2g(0.0, 0.0, head_offset + 0.162), w2g(0.0, 0.0, head_offset + 0.190)], [0.075, 0.072], [0.080, 0.076], n_seg=8, profile="bevel_rect")

    for y_band in (-0.215, +0.215):
        b_rings = [[w2g(ox * 0.158, y_band + dy, head_offset + oz * 0.168) for ox, oz in oct_angles] for dy in (-0.022, +0.022)]
        loft_rings_into_bm(bm_brass, b_rings, close_u=True, cap_start=True, cap_end=True)

    # Carved Glowing Ragnarok Nordic Runes
    def add_rune_stroke(p0: Vector, p1: Vector, r: float = 0.0085) -> None:
        add_swept_tube(bm_runes, [p0, p1], [r, r], [r * 0.6, r * 0.6], n_seg=4)

    for face_s in (-1, 1):
        fx = face_s * 0.156
        add_rune_stroke(w2g(fx, 0.0, head_offset - 0.105), w2g(fx, 0.0, head_offset + 0.105))
        add_rune_stroke(w2g(fx, -0.095, head_offset + 0.072), w2g(fx, +0.095, head_offset - 0.072))
        add_rune_stroke(w2g(fx, -0.095, head_offset - 0.068), w2g(fx, +0.055, head_offset + 0.075))
        add_rune_stroke(w2g(fx, -0.055, head_offset + 0.095), w2g(fx, 0.0, head_offset + 0.115))
        add_rune_stroke(w2g(fx, +0.055, head_offset + 0.095), w2g(fx, 0.0, head_offset + 0.115))
        for sy in (-0.145, +0.145):
            add_rune_stroke(w2g(fx, sy, head_offset - 0.065), w2g(fx, sy, head_offset + 0.065), r=0.007)
            add_rune_stroke(w2g(fx, sy, head_offset + 0.065), w2g(fx, sy * 0.72, head_offset + 0.020), r=0.0065)

    for sy_end in (-1, 1):
        fy = sy_end * 0.298
        pts_d = [w2g(0.0, fy, head_offset + 0.072), w2g(0.068, fy, head_offset), w2g(0.0, fy, head_offset - 0.072), w2g(-0.068, fy, head_offset), w2g(0.0, fy, head_offset + 0.072)]
        add_swept_tube(bm_runes, pts_d, [0.0075] * 5, [0.005] * 5, n_seg=4)

    objs.append(create_mesh_object("Loki_RagnirIronHead", bm_iron, mats["ragnir_iron"], smooth=True, shade_angle_deg=38.0))
    objs.append(create_mesh_object("Loki_RagnirBrassTrim", bm_brass, mats["brass"], smooth=True, shade_angle_deg=40.0))
    objs.append(create_mesh_object("Loki_RagnirShaft", bm_wrap, mats["ragnir_wrap"], smooth=True))
    objs.append(create_mesh_object("Loki_RagnirRunesGlow", bm_runes, mats["ragnir_rune"], smooth=True))

    if form in ("ragnir", "hybrid"):
        bm_lt_a, bm_lt_b = bmesh.new(), bmesh.new()

        def add_jagged_bolt(bm_t: bmesh.types.BMesh, ctrl_pts: list[Vector], r0: float = 0.013) -> None:
            m = len(ctrl_pts)
            rads = [r0 * (0.45 + 0.55 * math.sin(math.pi * k / max(1, m - 1))) for k in range(m)]
            rads[-1] = 0.0015
            add_swept_pointed_lock(bm_t, ctrl_pts, rads, [r * 0.85 for r in rads], n_seg=4)

        for bp in (
            [w2g(0.18, -0.26, head_offset + 0.14), w2g(0.24, -0.10, head_offset + 0.24), w2g(0.16, 0.08, head_offset + 0.18), w2g(0.25, 0.24, head_offset + 0.28), w2g(0.14, 0.36, head_offset + 0.16)],
            [w2g(-0.18, -0.28, head_offset - 0.10), w2g(-0.26, -0.06, head_offset - 0.20), w2g(-0.18, 0.14, head_offset - 0.12), w2g(-0.28, 0.32, head_offset - 0.22)],
            [w2g(0.08, -0.34, head_offset + 0.02), w2g(0.22, -0.18, head_offset - 0.14), w2g(0.12, 0.02, head_offset - 0.22), w2g(0.10, 0.06, head_offset - 0.48), w2g(-0.08, -0.04, head_offset - 0.72)],
        ):
            add_jagged_bolt(bm_lt_a, bp, r0=0.014)

        for bp in (
            [w2g(-0.16, 0.28, head_offset + 0.12), w2g(-0.24, 0.08, head_offset + 0.26), w2g(-0.14, -0.12, head_offset + 0.16), w2g(-0.26, -0.32, head_offset + 0.26)],
            [w2g(0.18, 0.22, head_offset - 0.14), w2g(0.28, 0.02, head_offset - 0.26), w2g(0.16, -0.18, head_offset - 0.18), w2g(0.26, -0.36, head_offset - 0.06)],
            [w2g(-0.05, 0.05, head_offset - 0.25), w2g(-0.15, -0.08, head_offset - 0.50), w2g(0.08, 0.10, head_offset - 0.75), w2g(-0.06, -0.06, -0.10)],
        ):
            add_jagged_bolt(bm_lt_b, bp, r0=0.012)

        if form == "ragnir":
            objs.append(create_mesh_object("Loki_RagnirLightningCyanGlow", bm_lt_a, mats["lightning_cyan"], smooth=False))
            objs.append(create_mesh_object("Loki_RagnirLightningVioletGlow", bm_lt_b, mats["lightning_violet"], smooth=False))
        else:
            objs.append(create_mesh_object("Loki_HybridLightningGoldGlow", bm_lt_a, mats["lightning_gold"], smooth=False))
            objs.append(create_mesh_object("Loki_HybridLightningBlackCore", bm_lt_b, mats["lightning_black"], smooth=False))

    return objs


# ============================================================================
# HYBRID NIDHOGGR DRAGON WINGS & SPIKED DRAGON TAIL (ZERO PEACOCK FAN!)
# ============================================================================

def build_hybrid_wings_and_tail(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    objs: list[bpy.types.Object] = []
    bm_bone, bm_mem, bm_tail, bm_spines = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()

    for side in (-1, 1):
        p_root = Vector((side * 0.145, 0.190, 1.725))
        p_elbow = Vector((side * 0.425, 0.350, 1.915))
        p_wrist = Vector((side * 0.735, 0.255, 2.275))

        arm_pts = [p_root, p_root.lerp(p_elbow, 0.5) + Vector((0.0, 0.02, 0.02)), p_elbow, p_elbow.lerp(p_wrist, 0.5) + Vector((0.0, -0.02, 0.04)), p_wrist]
        add_swept_tube(bm_bone, arm_pts, [0.036, 0.032, 0.030, 0.026, 0.025], [0.030, 0.026, 0.025, 0.022, 0.022], n_seg=7)

        # Thumb claw spur
        add_swept_pointed_lock(
            bm_spines,
            [p_wrist, p_wrist + Vector((side * 0.055, -0.065, 0.115)), p_wrist + Vector((side * 0.075, -0.105, 0.205))],
            [0.018, 0.011, 0.001], [0.015, 0.009, 0.001], n_seg=5,
        )

        finger_tips = [
            Vector((side * 1.400, 0.385, 2.355)),
            Vector((side * 1.255, 0.435, 1.890)),
            Vector((side * 0.975, 0.425, 1.445)),
            Vector((side * 0.635, 0.375, 1.225)),
        ]
        p_flank = Vector((side * 0.215, 0.250, 1.365))

        spar_curves: list[list[Vector]] = []
        for idx_s, tip in enumerate(finger_tips):
            mid1 = p_wrist.lerp(tip, 0.36) + Vector((0.0, -0.02, 0.055 if idx_s == 0 else 0.035))
            mid2 = p_wrist.lerp(tip, 0.72) + Vector((0.0, 0.01, 0.025 if idx_s == 0 else 0.012))
            curve = [p_wrist, mid1, mid2, tip]
            spar_curves.append(curve)
            r0 = 0.020 if idx_s == 0 else 0.014
            add_swept_pointed_lock(bm_bone, curve, [r0, r0 * 0.78, r0 * 0.48, 0.003], [r0 * 0.85, r0 * 0.68, r0 * 0.42, 0.002], n_seg=5)

        def add_membrane_panel(c_a: list[Vector], c_b: list[Vector], scallop_in: float = 0.16) -> None:
            nu, nv = 4, 4
            grid_f, grid_b = [], []
            for iu in range(nu):
                uf = iu / (nu - 1)
                pa, pb = c_a[iu], c_b[iu]
                row_f, row_b = [], []
                for iv in range(nv):
                    vf = iv / (nv - 1)
                    p = pa.lerp(pb, vf)
                    arch = math.sin(math.pi * vf)
                    pf = p + (p_wrist - p) * (scallop_in * arch * (uf ** 1.8)) + Vector((0.0, 0.035 * arch * uf, 0.0))
                    row_f.append(pf + Vector((0.0, 0.0035, 0.0)))
                    row_b.append(pf - Vector((0.0, 0.0035, 0.0)))
                grid_f.append(row_f)
                grid_b.append(row_b)
            verts_f = [[bm_mem.verts.new(p) for p in r] for r in grid_f]
            verts_b = [[bm_mem.verts.new(p) for p in r] for r in grid_b]
            for iu in range(nu - 1):
                for iv in range(nv - 1):
                    try:
                        bm_mem.faces.new((verts_f[iu][iv], verts_f[iu + 1][iv], verts_f[iu + 1][iv + 1], verts_f[iu][iv + 1]))
                        bm_mem.faces.new((verts_b[iu][iv + 1], verts_b[iu + 1][iv + 1], verts_b[iu + 1][iv], verts_b[iu][iv]))
                    except ValueError:
                        pass

        for s_i in range(3):
            add_membrane_panel(spar_curves[s_i], spar_curves[s_i + 1], scallop_in=0.16)
        add_membrane_panel(spar_curves[3], [p_wrist, p_elbow, p_root.lerp(p_flank, 0.45), p_flank], scallop_in=0.18)

    # Muscular Spiked Obsidian Dragon Tail dropping cleanly UNDER the cloak hem & sweeping up Loki's left side (ZERO cloth clipping!)
    tail_ctrl = [
        Vector((0.00, 0.14, 1.10)),
        Vector((0.06, 0.18, 0.62)),
        Vector((0.20, 0.30, 0.18)),
        Vector((0.52, 0.58, 0.12)),
        Vector((0.84, 0.48, 0.28)),
        Vector((1.00, 0.22, 0.56)),
        Vector((1.02, -0.02, 0.86)),
        Vector((0.94, -0.10, 1.04)),
    ]
    tail_pts: list[Vector] = []
    n_t = 16
    for k in range(n_t):
        s = (k / (n_t - 1)) * (len(tail_ctrl) - 1)
        i = min(len(tail_ctrl) - 2, int(s))
        f = s - i
        p0, p1, p2, p3 = tail_ctrl[max(0, i - 1)], tail_ctrl[i], tail_ctrl[i + 1], tail_ctrl[min(len(tail_ctrl) - 1, i + 2)]
        tail_pts.append(
            0.5 * ((2.0 * p1) + (-p0 + p2) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * (f ** 2) + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * (f ** 3))
        )
    tail_r = [0.092 * ((1.0 - k / (n_t - 1)) ** 0.72) + 0.012 for k in range(n_t)]
    add_swept_pointed_lock(bm_tail, tail_pts, tail_r, [r * 0.90 for r in tail_r], n_seg=8, up_hint=Vector((0.0, 0.0, 1.0)))

    t_frames = compute_parallel_frames(tail_pts, up_hint=Vector((0.0, 0.0, 1.0)))
    for k in range(4, n_t - 2, 2):
        p = tail_pts[k]
        tv, nv, _ = t_frames[k]
        r = tail_r[k]
        up_v = Vector((0.0, 0.0, 1.0))
        sp_dir = (up_v - tv * up_v.dot(tv))
        sp_dir = sp_dir.normalized() if sp_dir.length > 1e-4 else nv
        sp_len = lerp(0.086, 0.048, k / (n_t - 1))
        add_swept_pointed_lock(
            bm_spines,
            [p + sp_dir * (r * 0.75), p + sp_dir * (r + sp_len * 0.55) - tv * 0.024, p + sp_dir * (r + sp_len) - tv * 0.052],
            [0.015, 0.010, 0.001], [0.009, 0.006, 0.001], n_seg=4,
        )

    tip_p = tail_pts[-1]
    tip_t = (tail_pts[-1] - tail_pts[-2]).normalized()
    tip_lat = tip_t.cross(Vector((0.0, 0.0, 1.0)))
    tip_lat = tip_lat.normalized() if tip_lat.length > 1e-4 else Vector((1.0, 0.0, 0.0))
    add_swept_pointed_lock(
        bm_spines,
        [tip_p - tip_t * 0.06, tip_p + tip_t * 0.02, tip_p + tip_t * 0.14, tip_p + tip_t * 0.24],
        [0.018, 0.060, 0.035, 0.001], [0.012, 0.014, 0.008, 0.001], n_seg=5, up_hint=tip_lat,
    )

    def wing_mem_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = lerp(0.76, 1.04, clamp((abs(co.x) - 0.35) / 1.05, 0.0, 1.0))
        return (min(1.0, sh), min(1.0, sh * 0.85), min(1.0, sh * 1.10), 1.0)

    def scale_vcol(co: Vector, nrm: Vector) -> tuple[float, float, float, float]:
        sh = 0.86 + 0.14 * clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0)
        return (sh, sh * 0.92, min(1.0, sh * 1.08), 1.0)

    objs.append(create_mesh_object("Loki_HybridWingBones", bm_bone, mats["dragon_scale"], smooth=True, vcol_fn=scale_vcol))
    objs.append(create_mesh_object("Loki_HybridWingMembrane", bm_mem, mats["wing_membrane"], smooth=True, vcol_fn=wing_mem_vcol))
    objs.append(create_mesh_object("Loki_HybridDragonTail", bm_tail, mats["dragon_scale"], smooth=True, vcol_fn=scale_vcol))
    objs.append(create_mesh_object("Loki_HybridDragonSpines", bm_spines, mats["dragon_ridge"], smooth=True))
    return objs


# ============================================================================
# ARMATURE RIGGING, ANALYTICAL SKINNING WEIGHTS & 9 COMBAT ANIMATIONS
# ============================================================================

def build_armature(form: str) -> bpy.types.Object:
    is_hybrid = form == "hybrid"
    aj = get_arm_joints(form)
    lj = get_leg_joints()

    arm_data = bpy.data.armatures.new("LokiArmature")
    arm_obj = bpy.data.objects.new("LokiArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name: str, head: Vector, tail: Vector, parent_name: str | None = None) -> None:
        b = eb.new(name)
        b.head = head
        b.tail = tail
        b.use_connect = False
        if parent_name:
            b.parent = eb[parent_name]

    add_bone("Hips", Vector((0.0, 0.0, 1.18)), Vector((0.0, -0.005, 1.34)))
    add_bone("Spine", Vector((0.0, -0.005, 1.34)), Vector((0.0, -0.008, 1.56)), "Hips")
    add_bone("Chest", Vector((0.0, -0.008, 1.56)), Vector((0.0, -0.010, 1.88)), "Spine")
    add_bone("Neck", Vector((0.0, -0.010, 1.88)), Vector((0.0, -0.014, 2.04)), "Chest")
    add_bone("Head", Vector((0.0, -0.014, 2.04)), Vector((0.0, -0.014, 2.40)), "Neck")

    for s_tag, sign in (("L", +1), ("R", -1)):
        k = s_tag.lower()
        sh, el, wr = aj[f"sh_{k}"], aj[f"el_{k}"], aj[f"wr_{k}"]
        add_bone(f"Shoulder_{s_tag}", Vector((sign * 0.12, -0.005, 1.82)), sh, "Chest")
        add_bone(f"UpperArm_{s_tag}", sh, el, f"Shoulder_{s_tag}")
        add_bone(f"LowerArm_{s_tag}", el, wr, f"UpperArm_{s_tag}")
        add_bone(f"Hand_{s_tag}", wr, wr + (wr - el).normalized() * 0.16, f"LowerArm_{s_tag}")

    for s_tag in ("L", "R"):
        k = s_tag.lower()
        add_bone(f"UpperLeg_{s_tag}", lj[f"hip_{k}"], lj[f"knee_{k}"], "Hips")
        add_bone(f"LowerLeg_{s_tag}", lj[f"knee_{k}"], lj[f"ankle_{k}"], f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}", lj[f"ankle_{k}"], lj[f"toe_{k}"], f"LowerLeg_{s_tag}")

    add_bone("Cape_Top", Vector((0.0, 0.22, 1.74)), Vector((0.0, 0.32, 0.98)), "Chest")
    add_bone("Cape_Low", Vector((0.0, 0.32, 0.98)), Vector((0.0, 0.44, 0.22)), "Cape_Top")

    if is_hybrid:
        add_bone("Wing_L", Vector((0.145, 0.190, 1.725)), Vector((0.735, 0.255, 2.275)), "Chest")
        add_bone("Wing_R", Vector((-0.145, 0.190, 1.725)), Vector((-0.735, 0.255, 2.275)), "Chest")
        add_bone("Tail_1", Vector((0.00, 0.14, 1.10)), Vector((0.52, 0.58, 0.12)), "Hips")
        add_bone("Tail_2", Vector((0.52, 0.58, 0.12)), Vector((0.94, -0.10, 1.04)), "Tail_1")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_clean_weights(arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object], form: str) -> None:
    aj = get_arm_joints(form)

    def set_weights(obj: bpy.types.Object, weight_fn: Callable[[Vector], dict[str, float]]) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        vgs: dict[str, bpy.types.VertexGroup] = {}
        for v in obj.data.vertices:
            wmap = weight_fn(v.co)
            tot = sum(wmap.values())
            if tot <= 1e-6:
                wmap, tot = {"Hips": 1.0}, 1.0
            for bname, w in wmap.items():
                wn = w / tot
                if wn < 0.002:
                    continue
                vg = vgs.get(bname)
                if vg is None:
                    vg = obj.vertex_groups.new(name=bname)
                    vgs[bname] = vg
                vg.add([v.index], wn, "REPLACE")

    def seg_proj_t(p: Vector, a: Vector, b: Vector) -> float:
        ab = b - a
        l2 = ab.length_squared
        return 0.0 if l2 < 1e-8 else clamp((p - a).dot(ab) / l2, 0.0, 1.0)

    def torso_weights(p: Vector) -> dict[str, float]:
        z = p.z
        if z < 1.30:
            t = smoothstep(1.18, 1.30, z)
            return {"Hips": 1.0 - 0.35 * t, "Spine": 0.35 * t}
        elif z < 1.56:
            t = smoothstep(1.30, 1.56, z)
            return {"Hips": (1.0 - t) * 0.45, "Spine": 1.0 - 0.55 * t, "Chest": 0.55 * t}
        elif z < 1.88:
            t = smoothstep(1.56, 1.88, z)
            return {"Spine": (1.0 - t) * 0.25, "Chest": 0.75 + 0.25 * t}
        elif z < 2.01:
            t = smoothstep(1.88, 2.01, z)
            return {"Chest": 1.0 - t, "Neck": t}
        else:
            t = smoothstep(2.01, 2.06, z)
            return {"Neck": 1.0 - t, "Head": t}

    def arm_weights(p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= 0.0 else "R"
        k = s_tag.lower()
        sh, el, wr = aj[f"sh_{k}"], aj[f"el_{k}"], aj[f"wr_{k}"]
        t_up = seg_proj_t(p, sh, el)
        t_lo = seg_proj_t(p, el, wr)
        if (p - sh.lerp(el, t_up)).length <= (p - el.lerp(wr, t_lo)).length:
            if t_up < 0.22:
                b = smoothstep(0.0, 0.22, t_up)
                return {"Chest": (1.0 - b) * 0.55, f"Shoulder_{s_tag}": (1.0 - b) * 0.45, f"UpperArm_{s_tag}": b}
            elif t_up > 0.82:
                b = smoothstep(0.82, 1.0, t_up)
                return {f"UpperArm_{s_tag}": 1.0 - 0.48 * b, f"LowerArm_{s_tag}": 0.48 * b}
            return {f"UpperArm_{s_tag}": 1.0}
        else:
            if t_lo < 0.18:
                b = smoothstep(0.0, 0.18, t_lo)
                return {f"UpperArm_{s_tag}": (1.0 - b) * 0.48, f"LowerArm_{s_tag}": 0.52 + 0.48 * b}
            elif t_lo > 0.88:
                b = smoothstep(0.88, 1.0, t_lo)
                return {f"LowerArm_{s_tag}": 1.0 - b, f"Hand_{s_tag}": b}
            return {f"LowerArm_{s_tag}": 1.0}

    def leg_weights(p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= 0.0 else "R"
        z = p.z
        if z > 1.12:
            t = smoothstep(1.12, 1.22, z)
            return {"Hips": 0.40 + 0.60 * t, f"UpperLeg_{s_tag}": 0.60 * (1.0 - t)}
        elif z > 0.64:
            t = smoothstep(0.60, 0.72, z)
            return {f"UpperLeg_{s_tag}": 0.50 + 0.50 * t, f"LowerLeg_{s_tag}": 0.50 * (1.0 - t)}
        elif z > 0.14:
            t = smoothstep(0.11, 0.20, z)
            return {f"LowerLeg_{s_tag}": 0.55 + 0.45 * t, f"Foot_{s_tag}": 0.45 * (1.0 - t)}
        return {f"Foot_{s_tag}": 1.0}

    def hair_weights(p: Vector) -> dict[str, float]:
        if p.z >= 1.92:
            return {"Head": 1.0}
        t = smoothstep(1.52, 1.92, p.z)
        return {"Head": 0.62 + 0.38 * t, "Chest": 0.38 * (1.0 - t)}

    def cloak_weights(p: Vector) -> dict[str, float]:
        z = p.z
        if z > 1.62:
            t = smoothstep(1.62, 1.80, z)
            return {"Chest": 0.45 + 0.55 * t, "Cape_Top": 0.55 * (1.0 - t)}
        elif z > 0.96:
            t = smoothstep(0.96, 1.62, z)
            return {"Cape_Top": 0.65 + 0.35 * t, "Cape_Low": 0.35 * (1.0 - t)}
        t = smoothstep(0.35, 0.96, z)
        return {"Cape_Top": 0.25 * t, "Cape_Low": 1.0 - 0.25 * t}

    def fur_mantle_weights(p: Vector) -> dict[str, float]:
        if abs(p.x) > 0.28:
            s_tag = "L" if p.x >= 0.0 else "R"
            b = smoothstep(0.28, 0.48, abs(p.x))
            return {"Chest": 1.0 - 0.35 * b, f"Shoulder_{s_tag}": 0.35 * b}
        return {"Chest": 1.0}

    def tail_weights(p: Vector) -> dict[str, float]:
        d = (p - Vector((0.0, 0.14, 1.12))).length
        if d < 0.28:
            t = smoothstep(0.0, 0.28, d)
            return {"Hips": 1.0 - t, "Tail_1": t}
        elif d < 0.85:
            t = smoothstep(0.50, 0.85, d)
            return {"Tail_1": 1.0 - t, "Tail_2": t}
        return {"Tail_2": 1.0}

    def wing_weights(p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= 0.0 else "R"
        b = smoothstep(0.14, 0.32, abs(p.x))
        return {"Chest": 1.0 - b, f"Wing_{s_tag}": b}

    for obj in mesh_objs:
        n = obj.name
        if any(k in n for k in ("HeadFace", "Mouth", "Teeth", "Tongue", "Goatee", "Bandage", "Eye", "Helm", "Horn")):
            set_weights(obj, lambda p: {"Head": 1.0})
        elif any(k in n for k in ("Hair", "Braid")):
            set_weights(obj, hair_weights)
        elif any(k in n for k in ("Ragnir", "Lightning")):
            set_weights(obj, lambda p: {"Hand_R": 1.0})
        elif "Hands" in n or "DragonClaws" in n:
            set_weights(obj, lambda p: {("Hand_L" if p.x >= 0.0 else "Hand_R"): 1.0})
        elif "Shackle" in n:
            set_weights(obj, lambda p: {("LowerArm_L" if p.x >= 0.0 else "LowerArm_R"): 1.0})
        elif any(k in n for k in ("Arms", "ArmRidges")):
            set_weights(obj, arm_weights)
        elif "Tattoo" in n:
            set_weights(obj, lambda p: arm_weights(p) if abs(p.x) > 0.275 else torso_weights(p))
        elif any(k in n for k in ("Torso", "ChestStraps")):
            set_weights(obj, torso_weights)
        elif any(k in n for k in ("Belt", "Buckle")):
            set_weights(obj, lambda p: {"Hips": 0.78, "Spine": 0.22})
        elif "Tabard" in n:
            def tabard_w(p: Vector) -> dict[str, float]:
                if p.z > 1.12:
                    return {"Hips": 1.0}
                t = smoothstep(0.86, 1.12, p.z)
                s_tag = "L" if p.x >= 0.0 else "R"
                return {"Hips": 0.55 + 0.45 * t, f"UpperLeg_{s_tag}": 0.45 * (1.0 - t)}
            set_weights(obj, tabard_w)
        elif "WolfFurMantle" in n:
            set_weights(obj, fur_mantle_weights)
        elif "Cloak" in n:
            set_weights(obj, cloak_weights)
        elif any(k in n for k in ("Trousers", "Boot", "Knee")):
            set_weights(obj, leg_weights)
        elif "Wing" in n:
            set_weights(obj, wing_weights)
        elif "Tail" in n or "DragonSpines" in n:
            set_weights(obj, lambda p: wing_weights(p) if p.z > 1.45 else tail_weights(p))
        else:
            set_weights(obj, torso_weights)


def build_combat_animations(arm_obj: bpy.types.Object, form: str) -> None:
    is_hybrid = form == "hybrid"
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose() -> None:
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def set_rot(bname: str, rx: float, ry: float, rz: float) -> None:
        pb = arm_obj.pose.bones.get(bname)
        if pb:
            pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))

    def set_loc(bname: str, x: float, y: float, z: float) -> None:
        pb = arm_obj.pose.bones.get(bname)
        if pb:
            pb.location = (x, y, z)

    def key_all(frame: int) -> None:
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)

    def create_action(name: str, frame_end: int, fn: Callable[[], None]) -> None:
        act = bpy.data.actions.new(name=name)
        if not arm_obj.animation_data:
            arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        reset_pose()
        fn()
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.frame_end = frame_end
        arm_obj.animation_data.action = None

    def anim_idle() -> None:
        for f, phase in ((1, 0.0), (13, 0.5), (25, 1.0), (37, 0.5), (49, 0.0)):
            reset_pose()
            b = math.sin(phase * math.pi)
            set_rot("Spine", 1.5 * b, 0.0, 0.0)
            set_rot("Chest", 2.5 * b, 0.0, 0.0)
            set_rot("Head", -2.0 * b, 0.0, 2.5 * (phase - 0.5))
            set_rot("UpperArm_L", 2.0 * b, 0.0, -2.0 * b)
            set_rot("UpperArm_R", -2.5 * b, 0.0, 2.0 * b)
            set_rot("Cape_Top", 4.0 * b, 0.0, 0.0)
            set_rot("Cape_Low", 7.0 * b, 0.0, 0.0)
            if is_hybrid:
                set_rot("Wing_L", 0.0, 5.0 * b, -3.5 * b)
                set_rot("Wing_R", 0.0, -5.0 * b, 3.5 * b)
                set_rot("Tail_1", 0.0, 0.0, 6.0 * (phase - 0.5))
                set_rot("Tail_2", 0.0, 0.0, 10.0 * (phase - 0.5))
            key_all(f)

    def anim_run() -> None:
        for f, s in ((1, 0.0), (7, 1.0), (13, 0.0), (19, -1.0), (25, 0.0)):
            reset_pose()
            set_loc("Hips", 0.0, 0.0, -0.04 * abs(s))
            set_rot("Spine", 12.0, 0.0, -6.0 * s)
            set_rot("Chest", 8.0, 0.0, -8.0 * s)
            set_rot("Head", -12.0, 0.0, 5.0 * s)
            set_rot("UpperLeg_L", 34.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_L", -38.0 * max(0.0, -s) - 10.0, 0.0, 0.0)
            set_rot("UpperLeg_R", -34.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_R", -38.0 * max(0.0, s) - 10.0, 0.0, 0.0)
            set_rot("UpperArm_L", -26.0 * s, 0.0, 0.0)
            set_rot("UpperArm_R", 16.0 * s, 0.0, 0.0)
            set_rot("Cape_Top", 22.0, 0.0, 0.0)
            set_rot("Cape_Low", 18.0, 0.0, 0.0)
            if is_hybrid:
                set_rot("Wing_L", 0.0, 12.0, -10.0)
                set_rot("Wing_R", 0.0, -12.0, 10.0)
            key_all(f)

    def anim_attack() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", -14.0, 0.0, 22.0); set_rot("Chest", -10.0, 0.0, 18.0)
        set_rot("UpperArm_R", -68.0, -18.0, 18.0); set_rot("LowerArm_R", -28.0, 0.0, 0.0)
        set_rot("UpperArm_L", 18.0, 0.0, -16.0); set_rot("Cape_Top", 14.0, 0.0, 0.0)
        key_all(8)
        reset_pose()
        set_rot("Spine", 22.0, 0.0, -32.0); set_rot("Chest", 16.0, 0.0, -24.0)
        set_rot("UpperArm_R", 64.0, 22.0, -16.0); set_rot("LowerArm_R", 12.0, 0.0, 0.0)
        set_rot("UpperArm_L", -28.0, 0.0, 15.0); set_rot("Cape_Top", 28.0, 0.0, 0.0); set_rot("Cape_Low", 24.0, 0.0, 0.0)
        key_all(15)
        reset_pose(); key_all(25)

    def anim_skill() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", -18.0, 0.0, 14.0); set_rot("UpperArm_R", -82.0, 0.0, 12.0); set_rot("UpperArm_L", -42.0, 0.0, -12.0)
        if is_hybrid:
            set_rot("Wing_L", 0.0, -18.0, 16.0); set_rot("Wing_R", 0.0, 18.0, -16.0)
        key_all(10)
        reset_pose()
        set_loc("Hips", 0.0, 0.0, -0.08); set_rot("Spine", 26.0, 0.0, -22.0)
        set_rot("UpperArm_R", 76.0, 16.0, -12.0); set_rot("UpperArm_L", 22.0, 0.0, -24.0); set_rot("Cape_Top", 34.0, 0.0, 0.0)
        key_all(18)
        reset_pose(); key_all(30)

    def anim_ultimate() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", -22.0, 0.0, 0.0); set_rot("Chest", -16.0, 0.0, 0.0); set_rot("Head", -18.0, 0.0, 0.0)
        set_rot("UpperArm_R", -95.0, -10.0, 14.0); set_rot("UpperArm_L", -68.0, 10.0, -22.0); set_rot("Cape_Top", 28.0, 0.0, 0.0)
        if is_hybrid:
            set_rot("Wing_L", 0.0, -25.0, 22.0); set_rot("Wing_R", 0.0, 25.0, -22.0)
        key_all(14)
        reset_pose()
        set_loc("Hips", 0.0, 0.0, -0.10); set_rot("Spine", 30.0, 0.0, -26.0)
        set_rot("UpperArm_R", 82.0, 18.0, -18.0); set_rot("UpperArm_L", -35.0, 0.0, 18.0); set_rot("Cape_Top", 42.0, 0.0, 0.0)
        key_all(24)
        reset_pose(); key_all(38)

    def anim_dash() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", 24.0, 0.0, 0.0); set_rot("Head", -18.0, 0.0, 0.0)
        set_rot("UpperArm_L", -35.0, 0.0, -12.0); set_rot("UpperArm_R", -28.0, 0.0, 12.0); set_rot("Cape_Top", 40.0, 0.0, 0.0)
        key_all(9)
        reset_pose(); key_all(18)

    def anim_jump() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("UpperLeg_L", 32.0, 0.0, 0.0); set_rot("LowerLeg_L", -46.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 14.0, 0.0, 0.0); set_rot("LowerLeg_R", -26.0, 0.0, 0.0)
        set_rot("UpperArm_L", -28.0, 0.0, -18.0); set_rot("UpperArm_R", -38.0, 0.0, 14.0); set_rot("Cape_Top", 26.0, 0.0, 0.0)
        key_all(11)
        reset_pose(); key_all(22)

    def anim_guard() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", 8.0, 0.0, 14.0); set_rot("UpperArm_R", -42.0, 28.0, -18.0)
        set_rot("LowerArm_R", -46.0, 0.0, 0.0); set_rot("UpperArm_L", -36.0, -24.0, 18.0)
        key_all(10)
        reset_pose(); key_all(20)

    def anim_hit() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", -20.0, 0.0, 8.0); set_rot("Head", -22.0, 0.0, -10.0)
        set_rot("UpperArm_L", -20.0, 0.0, -22.0); set_rot("UpperArm_R", -16.0, 0.0, 22.0)
        key_all(8)
        reset_pose(); key_all(18)

    for nm, fend, fn in (
        ("idle", 49, anim_idle), ("run", 25, anim_run), ("attack", 25, anim_attack),
        ("skill", 30, anim_skill), ("ultimate", 38, anim_ultimate), ("dash", 18, anim_dash),
        ("jump", 22, anim_jump), ("guard", 20, anim_guard), ("hit", 18, anim_hit),
    ):
        create_action(nm, fend, fn)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ============================================================================
# FULL FORM BUILDER + EXPORT
# ============================================================================

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_loki_form(form: str) -> tuple[bpy.types.Object, list[bpy.types.Object], int]:
    clear_scene()
    mats = create_material_library(form)

    meshes: list[bpy.types.Object] = []
    meshes.append(build_torso(mats))
    meshes.extend(build_head_and_face(form, mats))
    meshes.extend(build_viking_helmet_and_horns(mats))
    meshes.extend(build_hair_and_braids(mats))
    meshes.extend(build_arms_and_hands(form, mats))
    meshes.extend(build_legs_and_boots(mats))
    meshes.append(build_crimson_tattoos(form, mats))
    meshes.extend(build_crossed_chest_straps_and_belt(mats))
    meshes.extend(build_fur_mantle_and_royal_cloak(form, mats))
    meshes.extend(build_seastone_shackles_and_chains(form, mats))
    meshes.extend(build_ragnir_warhammer(form, mats))
    if form == "hybrid":
        meshes.extend(build_hybrid_wings_and_tail(mats))

    total_tris = 0
    for obj in meshes:
        obj.data.calc_loop_triangles()
        total_tris += len(obj.data.loop_triangles)

    arm_obj = build_armature(form)
    assign_clean_weights(arm_obj, meshes, form)
    build_combat_animations(arm_obj, form)
    return arm_obj, meshes, total_tris


def export_glb(filepath: Path) -> None:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="MATERIAL",
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_reset_pose_bones=True,
    )


# ============================================================================
# STUDIO CYCLES CONTACT SHEETS (CRISP ANIME MODELING LIGHT — ZERO BLOWOUT!)
# ============================================================================

def setup_studio_render_scene(res_x: int, res_y: int, samples: int = 16) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.035
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.15

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.042, 0.052, 0.085, 1.0)
        bg.inputs["Strength"].default_value = 0.42

    bm_fl = bmesh.new()
    bmesh.ops.create_circle(bm_fl, cap_ends=True, radius=5.0, segments=32)
    fl_mat = make_anime_material("StudioFloor", "#131825", roughness=0.72, metallic=0.05)
    fl_obj = create_mesh_object("StudioFloor", bm_fl, fl_mat, smooth=True)
    fl_obj.location = (0.0, 0.0, -0.002)

    def add_area_light(name: str, loc: tuple[float, float, float], target: tuple[float, float, float], energy: float, size: float, color: tuple[float, float, float]) -> None:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        bpy.context.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    # Directional dramatic 3-point anime studio lighting (sculpts pecs, abs, nose, cheekbones cleanly!)
    add_area_light("KeyLight", (-3.2, -3.4, 3.6), (0.0, 0.0, 1.50), energy=360.0, size=1.8, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (3.6, -2.8, 2.0), (0.0, 0.0, 1.40), energy=150.0, size=2.8, color=(0.78, 0.88, 1.0))
    add_area_light("RimLight", (1.0, 3.6, 3.2), (0.0, 0.0, 1.55), energy=360.0, size=2.0, color=(0.86, 0.78, 1.0))
    add_area_light("BackFill", (-2.6, 3.6, 2.2), (0.0, 0.0, 1.35), energy=190.0, size=2.4, color=(0.84, 0.90, 1.0))


def render_view_to_array(
    cam_loc: tuple[float, float, float], target: tuple[float, float, float], lens: float, tmp_path: Path
) -> np.ndarray:
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("RenderCam")
    cam_data.lens = lens
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("RenderCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    cam_obj.rotation_euler = (Vector(target) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    scene.render.filepath = str(tmp_path)
    bpy.ops.render.render(write_still=True)

    img = bpy.data.images.load(str(tmp_path), check_existing=False)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data)
    return arr


def save_rgba_grid(tiles: list[list[np.ndarray]], out_path: Path, border_px: int = 8) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    n_rows, n_cols = len(tiles), len(tiles[0])
    th, tw, _ = tiles[0][0].shape
    full_w = n_cols * tw + (n_cols + 1) * border_px
    full_h = n_rows * th + (n_rows + 1) * border_px

    canvas = np.zeros((full_h, full_w, 4), dtype=np.float32)
    canvas[:, :, 0], canvas[:, :, 1], canvas[:, :, 2], canvas[:, :, 3] = 0.08, 0.09, 0.14, 1.0

    for r in range(n_rows):
        y0 = full_h - (r + 1) * (th + border_px)
        for c in range(n_cols):
            x0 = border_px + c * (tw + border_px)
            canvas[y0 : y0 + th, x0 : x0 + tw, :] = tiles[r][c]

    out_img = bpy.data.images.new("ContactGrid", width=full_w, height=full_h, alpha=True)
    out_img.pixels.foreach_set(canvas.ravel())
    out_img.filepath_raw = str(out_path)
    out_img.file_format = "PNG"
    out_img.save()
    bpy.data.images.remove(out_img)


def render_contact_sheets(glb_paths: dict[str, Path]) -> None:
    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    tmp_tile = RENDER_DIR / "_tmp_loki_tile.png"

    humanoid_rows: list[list[np.ndarray]] = []
    for form in FORMS:
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=str(glb_paths[form]))
        setup_studio_render_scene(600, 680, samples=14)
        dist = 5.45 if form == "hybrid" else 4.55
        tgt = (0.0, 0.0, 1.38)
        views = [
            ((0.0, -dist, 1.48), tgt, 46.0),
            ((dist * 0.56, -dist * 0.82, 1.54), tgt, 46.0),
            ((0.0, dist, 1.50), tgt, 46.0),
        ]
        humanoid_rows.append([render_view_to_array(loc, t, lens, tmp_tile) for loc, t, lens in views])

    save_rgba_grid(humanoid_rows, CONTACT_HUMANOID, border_px=10)
    print(f"[LokiMaster] Saved humanoid contact sheet: {CONTACT_HUMANOID}", flush=True)

    face_rows: list[list[np.ndarray]] = []
    for form in ("base", "hybrid"):
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=str(glb_paths[form]))
        setup_studio_render_scene(720, 680, samples=18)
        tgt_face = (0.0, -0.02, 2.02)
        views_f = [
            ((0.0, -1.75, 2.06), tgt_face, 56.0),
            ((0.76, -1.55, 2.10), tgt_face, 56.0),
        ]
        face_rows.append([render_view_to_array(loc, t, lens, tmp_tile) for loc, t, lens in views_f])

    save_rgba_grid(face_rows, CONTACT_FACE, border_px=10)
    print(f"[LokiMaster] Saved face close-up contact sheet: {CONTACT_FACE}", flush=True)

    if tmp_tile.exists():
        tmp_tile.unlink()


# ============================================================================
# MAIN ENTRYPOINT
# ============================================================================

def main() -> None:
    t0 = time.time()
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    renders_only = "--renders-only" in argv

    glb_paths = {
        "base": OUT_HEROES / "loki_base.glb",
        "ragnir": OUT_HEROES / "loki_ragnir.glb",
        "hybrid": OUT_HEROES / "loki_hybrid.glb",
    }
    outfit_path = OUT_OUTFITS / "loki_elbaf_prince.glb"

    stats: list[tuple[str, int, float]] = []

    if not renders_only:
        for form in FORMS:
            t_f = time.time()
            _, _, tris = build_loki_form(form)
            out_p = glb_paths[form]
            export_glb(out_p)
            kb = out_p.stat().st_size / 1024.0
            stats.append((str(out_p), tris, kb))
            print(
                f"[LokiMaster] Built {form:6s} -> {out_p.name:18s} | tris={tris:6d} | size={kb:7.1f} KB | {time.time()-t_f:.2f}s",
                flush=True,
            )

        outfit_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(glb_paths["base"], outfit_path)
        kb_out = outfit_path.stat().st_size / 1024.0
        stats.append((str(outfit_path), stats[0][1], kb_out))
        print(
            f"[LokiMaster] Synced outfit -> {outfit_path.name:22s} | tris={stats[0][1]:6d} | size={kb_out:7.1f} KB",
            flush=True,
        )

    render_contact_sheets(glb_paths)

    print("\n" + "=" * 78)
    print("LOKI ANIME MASTER v4.2 BUILD COMPLETE!")
    for p, tr, kb in stats:
        print(f"  - {p}  ({tr:,} tris, {kb:.1f} KB)")
    print(f"  - Contact Sheet 1: {CONTACT_HUMANOID}")
    print(f"  - Contact Sheet 2: {CONTACT_FACE}")
    print(f"Total elapsed: {time.time() - t0:.2f}s")
    print("=" * 78, flush=True)


if __name__ == "__main__":
    main()
