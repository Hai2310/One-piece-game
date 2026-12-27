#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Blender 4.2 Tripo Hybrid Sculptor & Rigger for Prince Loki
=======================================================================================
Completes, optimizes, rigs, and animates Prince Loki's Hybrid Zoan Níðhöggr form from
`public/tripo_6efd8843-e1d0-4cc5-a195-05a60ca8cfec.glb`, producing:
  1. public/models/heroes/loki_hybrid.glb          (Form 2: Hybrid Zoan Níðhöggr Prince Loki)
  2. public/models/outfits/loki_golden_jotun.glb   (Mythic Golden Jotun Skin Variant)
  3. Studio Cycles 6-view verification contact sheet (`loki_tripo_hybrid_preview.png`)

Coordinate convention (matches UniversalAnimeModelLoader.ts & rebuild_loki_anime_master.py):
  Blender Z-up: -Y = Front, +Y = Back, +Z = Up, +X = Anatomical Left (Viewer Right).
  glTF export (export_yup=True) maps Blender (X, Y, Z) -> glTF (X, Z, -Y), so Front becomes +Z.
"""

from __future__ import annotations

import json
import math
import struct
import sys
import time
from pathlib import Path
from typing import Callable, Sequence

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

# ============================================================================
# PATHS & WORLD-TRANSFORM CONSTANTS
# ============================================================================

REPO_ROOT = Path("/home/mhai/One piece game")
RAW_TRIPO_GLB = REPO_ROOT / "public" / "tripo_6efd8843-e1d0-4cc5-a195-05a60ca8cfec.glb"
OUT_HYBRID_GLB = REPO_ROOT / "public" / "models" / "heroes" / "loki_hybrid.glb"
OUT_GOLDEN_JOTUN_GLB = REPO_ROOT / "public" / "models" / "outfits" / "loki_golden_jotun.glb"

PREVIEW_DIR = Path("/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch")
PREVIEW_CONTACT_SHEET = PREVIEW_DIR / "loki_tripo_hybrid_preview.png"

# Exact calibration mapping raw rotated Tripo coordinates -> standing Giant hero meters (Z=0.000 at boot soles)
TRIPO_SCALE = 2.45
TRIPO_OFFSET = Vector((0.04, 0.04, 1.575))
TARGET_BODY_TRIS = 23500


def raw_to_world(rx: float, ry: float, rz: float) -> Vector:
    return Vector((rx * TRIPO_SCALE + TRIPO_OFFSET.x, ry * TRIPO_SCALE + TRIPO_OFFSET.y, rz * TRIPO_SCALE + TRIPO_OFFSET.z))


# ============================================================================
# MEASURED ANATOMICAL JOINT LANDMARKS (SUB-MILLIMETER CALIBRATED)
# ============================================================================

JOINTS = {
    "hips_head": Vector((-0.010, 0.040, 1.230)),
    "hips_tail": Vector((-0.025, 0.020, 1.420)),
    "spine_tail": Vector((-0.055, 0.000, 1.660)),
    "chest_tail": Vector((-0.105, -0.040, 1.960)),
    "neck_tail": Vector((-0.155, -0.115, 2.095)),
    "head_tail": Vector((-0.185, -0.180, 2.450)),
    # Left Arm (+X)
    "clav_l": Vector((0.120, -0.010, 1.890)),
    "sh_l": raw_to_world(0.235, 0.010, 0.105),     # (0.616, 0.065, 1.832)
    "el_l": raw_to_world(0.325, 0.038, -0.005),    # (0.836, 0.133, 1.563)
    "wr_l": raw_to_world(0.390, 0.025, -0.114),    # (0.996, 0.101, 1.296)
    "hand_dir_l": Vector((0.64, -0.42, -0.64)).normalized(),
    # Right Arm (-X)
    "clav_r": Vector((-0.180, -0.020, 1.890)),
    "sh_r": raw_to_world(-0.245, -0.005, 0.085),   # (-0.560, 0.028, 1.783)
    "el_r": raw_to_world(-0.325, -0.032, -0.022),  # (-0.756, -0.038, 1.521)
    "wr_r": raw_to_world(-0.382, -0.080, -0.068),  # (-0.896, -0.156, 1.408)
    "hand_dir_r": Vector((-0.52, -0.74, -0.42)).normalized(),
    # Left Leg (+X, lunging forward-left power stance, grounded at Z = 0.000)
    "hip_l": raw_to_world(0.110, -0.035, -0.155),   # (0.310, -0.046, 1.195)
    "knee_l": raw_to_world(0.158, -0.212, -0.358),  # (0.427, -0.479, 0.698)
    "ankle_l": Vector((0.456, -0.432, 0.145)),
    "toe_l": Vector((0.516, -0.672, 0.024)),
    # Right Leg (-X, wide planted back-right power stance, grounded at Z = 0.000)
    "hip_r": raw_to_world(-0.125, 0.010, -0.155),   # (-0.266, 0.065, 1.195)
    "knee_r": raw_to_world(-0.238, -0.048, -0.362), # (-0.543, -0.078, 0.688)
    "ankle_r": Vector((-0.566, -0.042, 0.145)),
    "toe_r": Vector((-0.630, -0.278, 0.024)),
    # Exact Mask Visor Eye Openings (each eye aligned to its own 3D concave visor socket & outward normal!)
    "eye_l": raw_to_world(-0.0960, -0.1202, 0.2555),
    "eye_r": raw_to_world(-0.1425, -0.0922, 0.2515),
    "eye_fwd_l": Vector((0.22, -0.96, -0.14)).normalized(),
    "eye_fwd_r": Vector((-0.78, -0.60, -0.14)).normalized(),
    # Cape, Wings, and Dragon Tail
    "cape_top_head": Vector((-0.02, 0.48, 1.82)),
    "cape_top_tail": Vector((0.00, 0.72, 1.08)),
    "cape_low_tail": Vector((0.00, 0.86, 0.39)),
    "wing_l_head": Vector((0.20, 0.56, 1.84)),
    "wing_l_tail": Vector((0.92, 0.72, 2.46)),
    "wing_r_head": Vector((-0.24, 0.56, 1.84)),
    "wing_r_tail": Vector((-0.96, 0.72, 2.46)),
    "tail_1_head": Vector((-0.02, 0.18, 1.16)),
    "tail_1_tail": Vector((0.56, 0.82, 0.18)),
    "tail_2_tail": Vector((1.16, -0.14, 1.32)),
}


# ============================================================================
# MATH, COLOR & BMESH SCULPTING PRIMITIVES
# ============================================================================

def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def srgb_to_linear_np(arr: np.ndarray) -> np.ndarray:
    return np.where(arr <= 0.04045, arr / 12.92, np.power(np.maximum((arr + 0.055) / 1.055, 0.0), 2.4))


def linear_to_srgb_np(arr: np.ndarray) -> np.ndarray:
    return np.where(arr <= 0.0031308, arr * 12.92, 1.055 * np.power(np.maximum(arr, 0.0), 1.0 / 2.4) - 0.055)


def srgb_hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    rgb = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return (lin[0], lin[1], lin[2], 1.0)


def hex_to_srgb_tuple(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def compute_parallel_frames(
    pts: Sequence[Vector], up_hint: Vector = Vector((0.0, 0.0, 1.0))
) -> list[tuple[Vector, Vector, Vector]]:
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
            ni = (Quaternion(axis.normalized(), angle) @ prev_n).normalized()
        else:
            ni = prev_n.copy()
        ni = ni - ti * ni.dot(ti)
        ni = ni.normalized() if ni.length > 1e-6 else prev_n.copy()
        bi = ti.cross(ni).normalized()
        frames.append((ti, ni, bi))
        prev_t, prev_n = ti, ni
    return frames


def loft_rings_uv(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    rings: list[list[Vector]],
    u_range: tuple[float, float],
    v_range: tuple[float, float],
    close_u: bool = True,
    cap_start: bool = True,
    cap_end: bool = True,
    u_offset: float = 0.0,
) -> None:
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    n_rings = len(bm_rings)
    n_seg = len(bm_rings[0])
    u_count = n_seg if close_u else n_seg - 1
    u0, u1 = u_range
    v0, v1 = v_range

    def eval_u(frac: float) -> float:
        # Triangle-wave wrap around u_range so closed cylinders have zero ugly UV seam stretch
        f = (frac + u_offset) % 1.0
        tri = 1.0 - abs(2.0 * f - 1.0)
        return lerp(u0, u1, tri)

    for r in range(n_rings - 1):
        vf0 = lerp(v0, v1, r / max(1, n_rings - 1))
        vf1 = lerp(v0, v1, (r + 1) / max(1, n_rings - 1))
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(u_count):
            j = (i + 1) % n_seg
            uf0 = eval_u(i / n_seg)
            uf1 = eval_u((i + 1) / n_seg)
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                f.loops[0][uv_layer].uv = (uf0, vf0)
                f.loops[1][uv_layer].uv = (uf1, vf0)
                f.loops[2][uv_layer].uv = (uf1, vf1)
                f.loops[3][uv_layer].uv = (uf0, vf1)
            except ValueError:
                pass

    uc = 0.5 * (u0 + u1)
    if cap_start and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[0]), Vector()) / n_seg)
        r0 = bm_rings[0]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                f = bm.faces.new((r0[j], r0[i], vc))
                f.loops[0][uv_layer].uv = (uc, v0)
                f.loops[1][uv_layer].uv = (uc, v0)
                f.loops[2][uv_layer].uv = (uc, v0)
            except ValueError:
                pass

    if cap_end and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[-1]), Vector()) / n_seg)
        r1 = bm_rings[-1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                f = bm.faces.new((r1[i], r1[j], vc))
                f.loops[0][uv_layer].uv = (uc, v1)
                f.loops[1][uv_layer].uv = (uc, v1)
                f.loops[2][uv_layer].uv = (uc, v1)
            except ValueError:
                pass


def add_swept_tube_uv(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    pts: Sequence[Vector],
    radii_n: Sequence[float],
    radii_b: Sequence[float] | None,
    u_range: tuple[float, float],
    v_range: tuple[float, float],
    n_seg: int = 8,
    up_hint: Vector = Vector((0.0, -1.0, 0.0)),
    cap_start: bool = True,
    cap_end: bool = True,
    profile: str = "circle",
) -> None:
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
                xs = math.copysign(abs(ca) ** 0.50, ca)
                ys = math.copysign(abs(sa) ** 0.50, sa)
                ring.append(p + nvec * (xs * rn) + bvec * (ys * rb))
            else:
                ring.append(p + nvec * (ca * rn) + bvec * (sa * rb))
        rings.append(ring)
    loft_rings_uv(bm, uv_layer, rings, u_range, v_range, close_u=True, cap_start=cap_start, cap_end=cap_end)


def add_pointed_claw_uv(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    pts: Sequence[Vector],
    widths: Sequence[float],
    thicknesses: Sequence[float],
    u_range: tuple[float, float],
    v_range: tuple[float, float],
    n_seg: int = 6,
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
) -> None:
    frames = compute_parallel_frames(pts, up_hint=up_hint)
    bm_rings: list[list[bmesh.types.BMVert]] = []
    m = len(pts)
    u0, u1 = u_range
    v0, v1 = v_range
    uc = 0.5 * (u0 + u1)

    for k in range(m - 1):
        p = pts[k]
        _, nvec, bvec = frames[k]
        w, th = widths[k], thicknesses[k]
        ring_v: list[bmesh.types.BMVert] = []
        for s in range(n_seg):
            ang = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            xs = math.copysign(abs(ca) ** 0.80, ca)
            ys = math.copysign(abs(sa) ** 1.22, sa)
            ring_v.append(bm.verts.new(p + nvec * (xs * w) + bvec * (ys * th)))
        bm_rings.append(ring_v)

    root_c = bm.verts.new(pts[0])
    for i in range(n_seg):
        j = (i + 1) % n_seg
        try:
            f = bm.faces.new((bm_rings[0][j], bm_rings[0][i], root_c))
            for lp in f.loops:
                lp[uv_layer].uv = (uc, v0)
        except ValueError:
            pass

    for r in range(len(bm_rings) - 1):
        vf0 = lerp(v0, v1, r / max(1, m - 1))
        vf1 = lerp(v0, v1, (r + 1) / max(1, m - 1))
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            uf0 = lerp(u0, u1, 1.0 - abs(2.0 * (i / n_seg) - 1.0))
            uf1 = lerp(u0, u1, 1.0 - abs(2.0 * (((i + 1) % n_seg) / n_seg) - 1.0))
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                f.loops[0][uv_layer].uv = (uf0, vf0)
                f.loops[1][uv_layer].uv = (uf1, vf0)
                f.loops[2][uv_layer].uv = (uf1, vf1)
                f.loops[3][uv_layer].uv = (uf0, vf1)
            except ValueError:
                pass

    tip_v = bm.verts.new(pts[-1])
    last_r = bm_rings[-1]
    vf_last = lerp(v0, v1, (m - 2) / max(1, m - 1))
    for i in range(n_seg):
        j = (i + 1) % n_seg
        try:
            f = bm.faces.new((last_r[i], last_r[j], tip_v))
            f.loops[0][uv_layer].uv = (uc, vf_last)
            f.loops[1][uv_layer].uv = (uc, vf_last)
            f.loops[2][uv_layer].uv = (uc, v1)
        except ValueError:
            pass


def create_mesh_object(
    name: str,
    bm: bmesh.types.BMesh,
    material: bpy.types.Material,
    smooth: bool = True,
    shade_angle_deg: float | None = None,
) -> bpy.types.Object:
    if len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(material)
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))

    if shade_angle_deg is not None:
        bm2 = bmesh.new()
        bm2.from_mesh(mesh)
        thresh = math.radians(shade_angle_deg)
        for e in bm2.edges:
            if len(e.link_faces) == 2:
                e.smooth = e.calc_face_angle(0.0) <= thresh
        bm2.to_mesh(mesh)
        bm2.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ============================================================================
# PROCEDURAL 1024x1024 ODA MANGA CROSSHATCHED UV TEXTURE ATLAS + BODY PALETTE
# ============================================================================

def generate_manga_parts_atlas_pixels(variant: str, size: int = 1024) -> np.ndarray:
    """
    Generates a crisp 1024x1024 RGBA (Blender linear float32) manga-inked texture atlas:
      - Q1 [U: 0.0..0.5, V: 0.5..1.0]: Stitched dark-indigo trousers + cream vertical bone-stitching (U=0.25)
      - Q2 [U: 0.5..1.0, V: 0.5..1.0]: Obsidian-scaled Níðhöggr dragon hide (gauntlets, boots, wing bones, tail)
      - Q3 [U: 0.0..0.5, V: 0.0..0.5]: Leathery bat-dragon wing membrane with manga vein striations
      - Q4_top [U: 0.5..1.0, V: 0.25..0.5]: Shaggy ivory wolf-fur cuff with manga tuft shadows
      - Q4_bot [U: 0.5..1.0, V: 0.00..0.25]: Burnished dark-gold / Jotun-gold dragon talons & rivets
    """
    is_golden = variant == "golden_jotun"
    half = size // 2
    qtr = size // 4

    srgb = np.zeros((size, size, 3), dtype=np.float32)

    # --- Q1: Stitched Trousers (Rows half..size, Cols 0..half) ---
    uu = np.linspace(0.0, 1.0, half, dtype=np.float32)[None, :]  # 0 at front-center, 1 at back (via triangle UV wrap!)
    vv = np.linspace(0.0, 1.0, half, dtype=np.float32)[:, None]

    if not is_golden:
        c_base = np.array(hex_to_srgb_tuple("#211d34"), dtype=np.float32)
        c_hi = np.array(hex_to_srgb_tuple("#3b3556"), dtype=np.float32)
        c_sh = np.array(hex_to_srgb_tuple("#100e1c"), dtype=np.float32)
        c_stitch = np.array(hex_to_srgb_tuple("#eae7dc"), dtype=np.float32)
    else:
        c_base = np.array(hex_to_srgb_tuple("#2a1e17"), dtype=np.float32)
        c_hi = np.array(hex_to_srgb_tuple("#573e24"), dtype=np.float32)
        c_sh = np.array(hex_to_srgb_tuple("#140d09"), dtype=np.float32)
        c_stitch = np.array(hex_to_srgb_tuple("#fbe08a"), dtype=np.float32)

    # Smooth cel-shaded highlight near front-side + manga diagonal crosshatching in side/back shadows
    hi_band = np.exp(-((uu - 0.24) ** 2) / (2.0 * 0.11 ** 2))[:, :, None]
    sh_band = np.clip((uu - 0.52) / 0.35, 0.0, 1.0)[:, :, None]
    q1 = c_base[None, None, :] * (1.0 - 0.45 * hi_band) + c_hi[None, None, :] * (0.45 * hi_band)
    q1 = q1 * (1.0 - 0.55 * sh_band) + c_sh[None, None, :] * (0.55 * sh_band)

    # Manga pen crosshatching along shadow flank
    hatch1 = np.abs(np.sin((uu * 46.0 + vv * 62.0) * math.pi)) < 0.14
    hatch2 = np.abs(np.sin((uu * 42.0 - vv * 58.0) * math.pi)) < 0.11
    hatch_mask = ((hatch1 & (uu > 0.45)) | (hatch2 & (uu > 0.62)))[:, :, None]
    q1 = np.where(hatch_mask, q1 * 0.52, q1)

    # Iconic vertical bone-stitching along front centerline (uu near 0.0..0.09 in folded U -> U_atlas near 0.0..0.045)
    # Wait: loft_rings_uv maps i=0 (front-center!) to tri=0 -> u0! And i=n_seg/2 (back) to tri=1 -> u1!
    # So putting the vertical bone-stitching centered at uu = 0.0 (wrapping cleanly because tri mirrors around i=0!)
    # puts the bone-stitch seam DEAD CENTER down the front of the shin!
    # Iconic Oda single central vertical seam + organic tapered bone-stitch cross-ticks (matches Tripo thigh 1:1!)
    wobble = 0.004 * np.sin(vv * 19.0 * math.pi)
    u_adj = np.abs(uu + wobble)
    center_cord = (u_adj < 0.014)[:, :, None]
    cord_ink = ((u_adj >= 0.014) & (u_adj < 0.022))[:, :, None]
    tick_idx = np.floor(vv * 22.0)
    tick_phase = (vv * 22.0) % 1.0
    tick_len = 0.066 + 0.016 * np.sin(tick_idx * 2.7)
    # Pointed bone-stitch cross-tick tapering sharply at its outer tip!
    tick_half_h = 0.16 * np.clip(1.0 - (u_adj / np.maximum(tick_len, 1e-4)) ** 1.4, 0.0, 1.0)
    in_tick = (np.abs(tick_phase - 0.50) < tick_half_h) & (u_adj < tick_len)
    in_tick_ink = (np.abs(tick_phase - 0.50) < (tick_half_h + 0.08)) & (u_adj < (tick_len + 0.010)) & (~in_tick)

    q1 = np.where(in_tick_ink[:, :, None] | cord_ink, c_sh[None, None, :] * 0.45, q1)
    q1 = np.where(in_tick[:, :, None] | center_cord, c_stitch[None, None, :], q1)
    srgb[half:size, 0:half, :] = q1

    # --- Q2: Obsidian-Scaled Níðhöggr Dragon Hide (Rows half..size, Cols half..size) ---
    if not is_golden:
        sc_dark = np.array(hex_to_srgb_tuple("#151126"), dtype=np.float32)
        sc_mid = np.array(hex_to_srgb_tuple("#2a2045"), dtype=np.float32)
        sc_rim = np.array(hex_to_srgb_tuple("#4b3975"), dtype=np.float32)
    else:
        sc_dark = np.array(hex_to_srgb_tuple("#33220d"), dtype=np.float32)
        sc_mid = np.array(hex_to_srgb_tuple("#8a611c"), dtype=np.float32)
        sc_rim = np.array(hex_to_srgb_tuple("#eab308"), dtype=np.float32)

    su = uu * 14.0
    sv = vv * 18.0
    row_id = np.floor(sv)
    su_off = su + 0.5 * (row_id % 2.0)
    fu = (su_off % 1.0) - 0.5
    fv = (sv % 1.0) - 0.5
    # Overlapping pointed dragon scale distance field
    d_scale = np.sqrt((fu * 1.15) ** 2 + ((fv + 0.12) * 1.05) ** 2) + 0.22 * np.abs(fu)
    edge_ink = (d_scale > 0.46) & (d_scale <= 0.56)
    ridge_hi = (np.abs(fu) < 0.08) & (fv > -0.22) & (fv < 0.28)
    grad = np.clip(1.0 - d_scale * 1.35, 0.0, 1.0)[:, :, None]
    q2 = sc_dark[None, None, :] * (1.0 - grad) + sc_mid[None, None, :] * grad
    q2 = np.where(ridge_hi[:, :, None], q2 * 0.55 + sc_rim[None, None, :] * 0.45, q2)
    q2 = np.where(edge_ink[:, :, None], sc_dark[None, None, :] * 0.38, q2)
    srgb[half:size, half:size, :] = q2

    # --- Q3: Leathery Bat-Dragon Wing Membrane (Rows 0..half, Cols 0..half) ---
    if not is_golden:
        wm_lo = np.array(hex_to_srgb_tuple("#1e0f36"), dtype=np.float32)
        wm_hi = np.array(hex_to_srgb_tuple("#492678"), dtype=np.float32)
    else:
        wm_lo = np.array(hex_to_srgb_tuple("#4a0e1c"), dtype=np.float32)
        wm_hi = np.array(hex_to_srgb_tuple("#a63c14"), dtype=np.float32)

    fold = (0.5 + 0.5 * np.sin(uu * math.pi * 3.0)) * (0.35 + 0.65 * vv)
    q3 = wm_lo[None, None, :] * (1.0 - fold[:, :, None]) + wm_hi[None, None, :] * fold[:, :, None]
    vein = np.abs(np.sin((uu * 11.0 + 0.35 * np.sin(vv * 16.0)) * math.pi)) < 0.07
    hatch_m = np.abs(np.sin((uu * 38.0 - vv * 28.0) * math.pi)) < 0.10
    q3 = np.where(vein[:, :, None], wm_lo[None, None, :] * 0.48, q3)
    q3 = np.where((hatch_m & (fold < 0.48))[:, :, None], q3 * 0.72, q3)
    srgb[0:half, 0:half, :] = q3

    # --- Q4_top: Shaggy Wolf-Fur Cuff (Rows qtr..half, Cols half..size) ---
    vv_q = np.linspace(0.0, 1.0, qtr, dtype=np.float32)[:, None]
    fur_hi = np.array(hex_to_srgb_tuple("#f2efe6" if not is_golden else "#fbf5e4"), dtype=np.float32)
    fur_sh = np.array(hex_to_srgb_tuple("#a39db8" if not is_golden else "#c9a86a"), dtype=np.float32)
    fur_ink = np.array(hex_to_srgb_tuple("#2b263d" if not is_golden else "#3d2910"), dtype=np.float32)
    tuft_w = 0.5 + 0.5 * np.sin((uu * 26.0 + 0.25 * np.sin(vv_q * 9.0)) * math.pi)
    q4_top = fur_sh[None, None, :] * (1.0 - tuft_w[:, :, None]) + fur_hi[None, None, :] * tuft_w[:, :, None]
    fur_stroke = (np.abs(np.sin((uu * 26.0) * math.pi)) < 0.08) & (vv_q < 0.72)
    q4_top = np.where(fur_stroke[:, :, None], fur_ink[None, None, :], q4_top)
    srgb[qtr:half, half:size, :] = q4_top

    # --- Q4_bot: Burnished Dragon Talon / Viking Gold Gradient (Rows 0..qtr, Cols half..size) ---
    cl_root = np.array(hex_to_srgb_tuple("#191422" if not is_golden else "#422a0b"), dtype=np.float32)
    cl_mid = np.array(hex_to_srgb_tuple("#b98c32" if not is_golden else "#eab308"), dtype=np.float32)
    cl_tip = np.array(hex_to_srgb_tuple("#f7d774" if not is_golden else "#fef08a"), dtype=np.float32)
    g1 = np.clip(vv_q * 1.45, 0.0, 1.0)[:, :, None]
    g2 = np.clip((vv_q - 0.50) * 2.0, 0.0, 1.0)[:, :, None]
    q4_bot = cl_root[None, None, :] * (1.0 - g1) + cl_mid[None, None, :] * g1
    q4_bot = q4_bot * (1.0 - g2) + cl_tip[None, None, :] * g2
    claw_striation = np.abs(np.sin(uu * 32.0 * math.pi)) < 0.09
    q4_bot = np.where(claw_striation[:, :, None], q4_bot * 0.78, q4_bot)
    srgb[0:qtr, half:size, :] = q4_bot

    srgb_clamped = np.clip(srgb, 0.0, 1.0)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = srgb_clamped
    return rgba


def transform_body_albedo_to_golden_jotun(srgb_2k: np.ndarray) -> np.ndarray:
    """
    Transforms the 2048x2048 sRGB float32 Tripo body texture into the Mythic Golden Jotun palette
    while keeping skin warm & heroic, ivory fur/teeth crisp, and black manga ink lines razor-sharp!
    """
    srgb = np.clip(srgb_2k[:, :, :3], 0.0, 1.0)
    r, g, b = srgb[:, :, 0], srgb[:, :, 1], srgb[:, :, 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1e-4)

    out = srgb.copy()

    # 1. Lavender / Purple feathered mantle & royal cloak (B > G + 0.04, purple/violet family)
    #    Outer bright lavender feathers -> Radiant Royal Jotun Gold (#f59e0b / #fde047)
    #    Inner deep violet cloak -> Regal Jotun Crimson-Burgundy (#7f1d1d / #b91c1c) with gold sheen
    purple_score = np.clip((b - g - 0.02) * 4.5, 0.0, 1.0) * np.clip((sat - 0.10) * 4.5, 0.0, 1.0)
    # Exclude warm pink hair (where R > B * 1.06)
    not_pink_hair = np.clip((b * 1.06 - r) * 6.0 + 0.5, 0.0, 1.0)
    p_mask = purple_score * not_pink_hair

    bright_t = np.clip((mx - 0.36) / 0.42, 0.0, 1.0)
    gold_outer = np.stack([
        np.clip(mx * 1.18 + 0.06, 0.0, 1.0),
        np.clip(mx * 0.88 + 0.02, 0.0, 1.0),
        np.clip(mx * 0.26, 0.0, 1.0),
    ], axis=-1)
    crimson_inner = np.stack([
        np.clip(mx * 1.35 + 0.05, 0.0, 1.0),
        np.clip(mx * 0.32, 0.0, 1.0),
        np.clip(mx * 0.36, 0.0, 1.0),
    ], axis=-1)
    jotun_cloak = crimson_inner * (1.0 - bright_t[:, :, None]) + gold_outer * bright_t[:, :, None]
    out = out * (1.0 - p_mask[:, :, None]) + jotun_cloak * p_mask[:, :, None]

    # 2. Dark indigo/gunmetal mask, horns, bracers & stitched thighs (dark cool blue-slate: mx in [0.10, 0.48], B >= R * 0.95)
    dark_cool = (
        np.clip((mx - 0.09) / 0.07, 0.0, 1.0)
        * np.clip((0.52 - mx) / 0.14, 0.0, 1.0)
        * np.clip((b - g + 0.01) * 8.0, 0.0, 1.0)
        * (1.0 - p_mask)
    )
    bronze_gold = np.stack([
        np.clip(mx * 1.32 + 0.03, 0.0, 1.0),
        np.clip(mx * 1.02 + 0.01, 0.0, 1.0),
        np.clip(mx * 0.52, 0.0, 1.0),
    ], axis=-1)
    out = out * (1.0 - 0.85 * dark_cool[:, :, None]) + bronze_gold * (0.85 * dark_cool[:, :, None])

    # 3. Pink hair/braids -> Shimmering Jotun Champagne Rose-Gold (keeps Loki recognizable while regal!)
    pink_mask = (
        np.clip((r - b - 0.03) * 5.0, 0.0, 1.0)
        * np.clip((b - g - 0.01) * 6.0, 0.0, 1.0)
        * np.clip((mx - 0.30) / 0.20, 0.0, 1.0)
    )
    rose_gold = np.stack([
        np.clip(r * 1.06, 0.0, 1.0),
        np.clip(g * 1.18 + 0.06, 0.0, 1.0),
        np.clip(b * 0.82, 0.0, 1.0),
    ], axis=-1)
    out = out * (1.0 - 0.65 * pink_mask[:, :, None]) + rose_gold * (0.65 * pink_mask[:, :, None])

    out_rgba = np.ones_like(srgb_2k)
    out_rgba[:, :, :3] = np.clip(out, 0.0, 1.0)
    return out_rgba


def make_bpy_image_from_rgba(name: str, rgba: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    """Creates a clean JPEG-backed Blender image (quality 92) so glTF embeds compact JPEGs (< 3.5 MB GLB)."""
    h, w, _ = rgba.shape
    for existing in list(bpy.data.images):
        if existing.name.startswith(name):
            bpy.data.images.remove(existing)

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    jpg_path = PREVIEW_DIR / f"_tmp_{name}.jpg"

    tmp_img = bpy.data.images.new(name=f"_gen_{name}", width=w, height=h, alpha=False)
    tmp_img.colorspace_settings.name = colorspace
    tmp_img.pixels.foreach_set(rgba.ravel())
    tmp_img.update()

    scene = bpy.context.scene
    prev_fmt = scene.render.image_settings.file_format
    prev_q = scene.render.image_settings.quality
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 92
    tmp_img.filepath_raw = str(jpg_path)
    tmp_img.file_format = "JPEG"
    tmp_img.save()
    scene.render.image_settings.file_format = prev_fmt
    scene.render.image_settings.quality = prev_q
    bpy.data.images.remove(tmp_img)

    loaded = bpy.data.images.load(str(jpg_path), check_existing=False)
    loaded.name = name
    loaded.colorspace_settings.name = colorspace
    loaded.pack()
    if jpg_path.exists():
        jpg_path.unlink()
    return loaded


# ============================================================================
# MATERIAL LIBRARY (TEXTURED ATLAS + EMISSIVE SERPENT EYES & HAKI LIGHTNING)
# ============================================================================

def make_atlas_material(
    name: str,
    atlas_img: bpy.types.Image,
    roughness: float = 0.56,
    metallic: float = 0.08,
    specular: float = 0.38,
    coat_weight: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (380, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (80, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = 0.24

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.location = (-260, 0)
    tex.image = atlas_img

    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_solid_material(
    name: str,
    hex_color: str,
    roughness: float = 0.40,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (340, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (60, 0)
    bsdf.inputs["Base Color"].default_value = srgb_hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb_hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_completion_materials(atlas_img: bpy.types.Image) -> dict[str, bpy.types.Material]:
    return {
        "cloth_fur": make_atlas_material("Loki_HybridClothFur_Mat", atlas_img, roughness=0.72, metallic=0.04, specular=0.25),
        "dragon_scale": make_atlas_material("Loki_NidhoggrScale_Mat", atlas_img, roughness=0.34, metallic=0.38, specular=0.55, coat_weight=0.30),
        "claw_brass": make_atlas_material("Loki_DragonClawGold_Mat", atlas_img, roughness=0.26, metallic=0.78, specular=0.65),
        "wing_mem": make_atlas_material("Loki_WingMembrane_Mat", atlas_img, roughness=0.58, metallic=0.06, specular=0.32),
        "eye_gold": make_solid_material("Loki_EyeGoldSerpentGlow", "#facc15", roughness=0.14, metallic=0.08, emission_hex="#facc15", emission_strength=3.6),
        "eye_slit": make_solid_material("Loki_EyeSlitPupil", "#040307", roughness=0.10, metallic=0.0),
        "haki_black": make_solid_material("Loki_LightningBlackCore", "#090512", roughness=0.18, emission_hex="#6d28d9", emission_strength=1.8),
        "haki_violet": make_solid_material("Loki_LightningVioletGlow", "#c084fc", roughness=0.15, emission_hex="#a855f7", emission_strength=5.2),
        "haki_gold": make_solid_material("Loki_LightningGoldGlow", "#fde047", roughness=0.15, emission_hex="#facc15", emission_strength=5.6),
    }


# ============================================================================
# STEP 1: IMPORT, ALIGN, SURGICALLY CLEAN & UV-PRESERVE DECIMATE TRIPO BODY
# ============================================================================

def import_clean_and_decimate_tripo_body() -> tuple[bpy.types.Object, np.ndarray, bpy.types.Image, bpy.types.Image]:
    """
    Reads raw `tripo_6efd8843.glb` binary buffers directly in NumPy (~220 MB RAM, ~3.5s instead of 5.5 GB Python glTF import!),
    performs cloak-safe surgical knee/calf/bracer artifact removal, 5mm UV-seam-preserving pre-clustering, and Blender QEM UV-Decimate.
    """
    t0 = time.time()
    with open(RAW_TRIPO_GLB, "rb") as f:
        magic, _ver, _total = struct.unpack("<III", f.read(12))
        if magic != 0x46546C67:
            raise RuntimeError(f"Invalid GLB magic in {RAW_TRIPO_GLB}")
        jlen, _jtype = struct.unpack("<II", f.read(8))
        gltf = json.loads(f.read(jlen).decode("utf-8"))
        blen, _btype = struct.unpack("<II", f.read(8))
        bin_buf = f.read(blen)

    prim = gltf["meshes"][0]["primitives"][0]
    acc_pos = gltf["accessors"][prim["attributes"]["POSITION"]]
    acc_uv = gltf["accessors"][prim["attributes"]["TEXCOORD_0"]]
    acc_idx = gltf["accessors"][prim["indices"]]
    bvs = gltf["bufferViews"]

    n_v = acc_pos["count"]
    n_idx = acc_idx["count"]
    bv_pos = bvs[acc_pos["bufferView"]]
    bv_uv = bvs[acc_uv["bufferView"]]
    bv_idx = bvs[acc_idx["bufferView"]]

    pos_g = np.frombuffer(bin_buf, dtype=np.float32, count=n_v * 3, offset=bv_pos.get("byteOffset", 0)).reshape((-1, 3))
    uv_g = np.frombuffer(bin_buf, dtype=np.float32, count=n_v * 2, offset=bv_uv.get("byteOffset", 0)).reshape((-1, 2))
    idx_dtype = np.uint32 if acc_idx["componentType"] == 5125 else np.uint16
    tris = np.frombuffer(bin_buf, dtype=idx_dtype, count=n_idx, offset=bv_idx.get("byteOffset", 0)).astype(np.int32).reshape((-1, 3))

    # Exact glTF (+Y up, +Z front) -> Blender (+Z up, -Y front) + rot_z(-90 deg) mapping (det = +1, winding preserved!)
    coords = np.empty_like(pos_g)
    coords[:, 0] = -pos_g[:, 2]  # +X = Anatomical Left
    coords[:, 1] = -pos_g[:, 0]  # -Y = Front, +Y = Back
    coords[:, 2] = pos_g[:, 1]   # +Z = Up

    # Blender bottom-left UV convention: v_blender = 1.0 - v_gltf
    v_uv_bl = np.empty_like(uv_g)
    v_uv_bl[:, 0] = uv_g[:, 0]
    v_uv_bl[:, 1] = 1.0 - uv_g[:, 1]

    # Decode embedded Image_0 (BaseColor) & Image_1 (Normal) PNG slices -> 2048x2048 arrays
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    images_meta = gltf.get("images", [])

    def load_embedded_image_2k(img_idx: int, cs: str) -> np.ndarray:
        bv_im = bvs[images_meta[img_idx]["bufferView"]]
        off = bv_im.get("byteOffset", 0)
        ln = bv_im["byteLength"]
        ext = ".png" if "png" in images_meta[img_idx].get("mimeType", "png") else ".jpg"
        tmp_p = PREVIEW_DIR / f"_tmp_tripo_raw_{img_idx}{ext}"
        tmp_p.write_bytes(bin_buf[off : off + ln])
        im = bpy.data.images.load(str(tmp_p), check_existing=False)
        im.colorspace_settings.name = cs
        w_i, h_i = im.size
        buf = np.empty(w_i * h_i * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        bpy.data.images.remove(im)
        if tmp_p.exists():
            tmp_p.unlink()
        buf = buf.reshape((h_i, w_i, 4))
        return buf.reshape((2048, h_i // 2048, 2048, w_i // 2048, 4)).mean(axis=(1, 3)).astype(np.float32)

    albedo_2k_arr = load_embedded_image_2k(0, "sRGB")
    if len(images_meta) > 1:
        nrm_2k_arr = load_embedded_image_2k(1, "Non-Color")
        nvec = nrm_2k_arr[:, :, :3] * 2.0 - 1.0
        nlen = np.maximum(np.linalg.norm(nvec, axis=-1, keepdims=True), 1e-6)
        nrm_2k_arr[:, :, :3] = (nvec / nlen) * 0.5 + 0.5
        nrm_2k_arr[:, :, 3] = 1.0
    else:
        nrm_2k_arr = np.ones((2048, 2048, 4), dtype=np.float32)
        nrm_2k_arr[:, :, 0], nrm_2k_arr[:, :, 1], nrm_2k_arr[:, :, 2] = 0.5, 0.5, 1.0

    # Sample sRGB per vertex (row 0 = bottom in Blender Image.pixels, matching v_uv_bl[:, 1]!)
    ix = np.clip((v_uv_bl[:, 0] * 2048).astype(np.int32), 0, 2047)
    iy = np.clip((v_uv_bl[:, 1] * 2048).astype(np.int32), 0, 2047)
    v_srgb = albedo_2k_arr[iy, ix, :3].copy()

    x, y, z = coords[:, 0], coords[:, 1], coords[:, 2]

    # Clean pale blue-white 2D snow background bleed along the bottom border of the back cape in albedo_2k_arr!
    cape_lower_verts = (y > 0.12) & (z < -0.32)
    if np.any(cape_lower_verts):
        c_iy = iy[cape_lower_verts]
        c_ix = ix[cape_lower_verts]
        # Expand 3x3 neighborhood around lower-cape UVs to catch entire snow-fringed texel rim
        for dy_t in (-2, -1, 0, 1, 2):
            for dx_t in (-2, -1, 0, 1, 2):
                yy = np.clip(c_iy + dy_t, 0, 2047)
                xx = np.clip(c_ix + dx_t, 0, 2047)
                px_sub = albedo_2k_arr[yy, xx, :3]
                mx_p = px_sub.max(axis=1)
                mn_p = px_sub.min(axis=1)
                # Pale snowy grey-blue pixels have high brightness & low-moderate cyan/grey saturation (not vibrant purple where B >> G!)
                snow_bleed = (mx_p > 0.46) & ((px_sub[:, 2] - px_sub[:, 1]) < 0.14) & ((mx_p - mn_p) < 0.25)
                if np.any(snow_bleed):
                    # Recolor snow bleed smoothly to rich shaded manga lavender-violet matching the cape!
                    lum_s = px_sub[snow_bleed].mean(axis=1, keepdims=True)
                    lavender_fix = np.hstack([lum_s * 0.62, lum_s * 0.43, np.clip(lum_s * 0.88, 0.0, 0.85)])
                    albedo_2k_arr[yy[snow_bleed], xx[snow_bleed], :3] = lavender_fix

    # Cloak protection mask: NEVER trim the sweeping lavender/purple feathered cape (except its flat snow-cut bottom border!)
    is_lavender_cloak = (
        ((y > 0.212) | ((x < -0.255) & (y > 0.165)) | ((x > 0.275) & (y > 0.130)))
        | ((v_srgb[:, 2] > 0.26) & ((v_srgb[:, 2] - v_srgb[:, 1]) > 0.055) & (y > 0.145))
    )

    # Surgical Trim 0: Carve natural feathered V-scallops along the flat-cropped bottom border of the back cape
    z_cape_scallop = -0.448 + 0.026 * np.abs(np.sin(x * 22.0 + 0.5))
    trim_cape_flat_border = (y > 0.135) & (z < z_cape_scallop)

    # Surgical Trim 1: Dangling left-knee lightning-bolt spike (including front kneecap root nubs!) + tucked kneeling left calf wedge
    t_left = np.clip((y - (-0.185)) / 0.085, 0.0, 1.0)
    z_limit_left = -0.376 + 0.068 * t_left
    trim_left_spike_root = (x > 0.035) & (x < 0.265) & (y < -0.274) & (z < -0.335)
    trim_left_leg = ((x > 0.015) & (x < 0.275) & (y < 0.095) & (z < z_limit_left) | trim_left_spike_root) & (~is_lavender_cloak)

    # Surgical Trim 2: Tucked kneeling right calf wedge + cramped mini-foot tip under right knee
    t_right = np.clip((y - (-0.022)) / 0.075, 0.0, 1.0)
    z_limit_right = -0.382 + 0.105 * t_right
    trim_right_leg = (x < -0.020) & (x > -0.345) & (y < 0.210) & (z < z_limit_right) & (~is_lavender_cloak)

    # Surgical Trim 3: Stray 2D upward lightning barb on top of right bracer
    trim_right_bracer_barb = (
        (x < -0.322) & (y < -0.015) & (z > 0.008) & (z < 0.068) & (v_srgb.mean(axis=1) < 0.24)
    )

    del_vert_mask = trim_cape_flat_border | trim_left_leg | trim_right_leg | trim_right_bracer_barb
    print(f"[TripoHybrid] Pre-decimate surgical trim marked {int(del_vert_mask.sum()):,} artifact vertices", flush=True)

    # Stage 1: Blazing-fast vectorized NumPy surgical triangle filter + 5.0mm UV-seam-preserving pre-clustering
    keep_tri = ~(del_vert_mask[tris[:, 0]] | del_vert_mask[tris[:, 1]] | del_vert_mask[tris[:, 2]])
    tris = tris[keep_tri]
    tri_uvs = v_uv_bl[tris]  # (F_clean, 3, 2)

    cell_h = 0.0048  # ~290k manifold UV-welded triangles -> Stage-2 QEM DECIMATE finishes in ~2.5s!
    c_min = coords.min(axis=0)
    q3d = np.floor((coords - c_min) / cell_h).astype(np.int64)
    key3d = (q3d[:, 0] << 32) | (q3d[:, 1] << 16) | q3d[:, 2]
    uniq_3d, vert_to_new = np.unique(key3d, return_inverse=True)
    n_new_v = len(uniq_3d)

    v_counts = np.maximum(np.bincount(vert_to_new, minlength=n_new_v).astype(np.float32), 1.0)[:, None]
    new_coords = np.column_stack([
        np.bincount(vert_to_new, weights=coords[:, ax], minlength=n_new_v) for ax in range(3)
    ]).astype(np.float32) / v_counts

    new_tris = vert_to_new[tris]
    non_deg = (
        (new_tris[:, 0] != new_tris[:, 1])
        & (new_tris[:, 1] != new_tris[:, 2])
        & (new_tris[:, 2] != new_tris[:, 0])
    )
    new_tris = new_tris[non_deg]
    new_uvs = tri_uvs[non_deg]

    s_tris = np.sort(new_tris, axis=1).astype(np.int64)
    tri_hash = (s_tris[:, 0] << 40) | (s_tris[:, 1] << 20) | s_tris[:, 2]
    _, first_idx = np.unique(tri_hash, return_index=True)
    first_idx.sort()
    new_tris = new_tris[first_idx].astype(np.int32)
    new_uvs = new_uvs[first_idx]

    flat_v = new_tris.ravel().astype(np.int64)
    flat_uv = new_uvs.reshape((-1, 2))
    uv_min = np.full((n_new_v, 2), 1e9, dtype=np.float32)
    uv_max = np.full((n_new_v, 2), -1e9, dtype=np.float32)
    np.minimum.at(uv_min, flat_v, flat_uv)
    np.maximum.at(uv_max, flat_v, flat_uv)
    is_seam_v = np.max(uv_max - uv_min, axis=1) >= 0.024

    rel_uv = np.where(
        is_seam_v[flat_v][:, None],
        np.floor((flat_uv - uv_min[flat_v] + 0.006) / 0.024).astype(np.int64),
        0,
    )
    rel_uv = np.clip(rel_uv, 0, 127)
    loop_key = (flat_v << 16) | (rel_uv[:, 0] << 8) | rel_uv[:, 1]
    uniq_lk, lk_inv = np.unique(loop_key, return_inverse=True)
    n_lk = len(uniq_lk)
    lk_cnt = np.maximum(np.bincount(lk_inv, minlength=n_lk).astype(np.float32), 1.0)[:, None]
    lk_uv_mean = np.column_stack([
        np.bincount(lk_inv, weights=flat_uv[:, 0], minlength=n_lk),
        np.bincount(lk_inv, weights=flat_uv[:, 1], minlength=n_lk),
    ]).astype(np.float32) / lk_cnt
    welded_uvs = lk_uv_mean[lk_inv]

    n_F = len(new_tris)
    me = bpy.data.meshes.new("Loki_HybridBody_Mesh")
    me.vertices.add(n_new_v)
    me.vertices.foreach_set("co", new_coords.ravel())
    me.loops.add(n_F * 3)
    me.loops.foreach_set("vertex_index", new_tris.ravel())
    me.polygons.add(n_F)
    me.polygons.foreach_set("loop_start", np.arange(0, n_F * 3, 3, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(n_F, 3, dtype=np.int32))
    uv_lay = me.uv_layers.new(name="UVMap")
    uv_lay.data.foreach_set("uv", welded_uvs.ravel())
    me.update()
    me.validate(clean_customdata=False)

    body_obj = bpy.data.objects.new("Loki_HybridBody", me)
    bpy.context.collection.objects.link(body_obj)
    print(f"[TripoHybrid] Stage-1 direct binary GLB + pre-cluster -> verts={len(me.vertices):,}, tris={len(me.polygons):,} in {time.time()-t0:.1f}s", flush=True)

    # Transform body mesh to calibrated Giant Hero World Space (S = 2.45, soles at Z = 0.000)
    world_mat = Matrix.Translation(TRIPO_OFFSET) @ Matrix.Scale(TRIPO_SCALE, 4)
    me.transform(world_mat)
    me.update()

    # Stitch any micro-grid boundary seams (7mm in 2.45m Giant space) so QEM DECIMATE reaches exact ~24,500-tri target!
    bm_w = bmesh.new()
    bm_w.from_mesh(me)
    bmesh.ops.remove_doubles(bm_w, verts=list(bm_w.verts), dist=0.007)
    bm_w.to_mesh(me)
    bm_w.free()
    me.validate(clean_customdata=False)
    me.update()

    # Stage 2A: Smart UV-delimited QEM Decimation first, followed by Stage 2B target-budget QEM collapse (~24,500 crisp tris -> ~2.5 MB GLB!)
    bpy.context.view_layer.objects.active = body_obj
    body_obj.select_set(True)
    n_polys_pre = len(me.polygons)
    dec = body_obj.modifiers.new(name="UVDecimate", type="DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = clamp(TARGET_BODY_TRIS / max(1, n_polys_pre), 0.005, 1.0)
    dec.use_collapse_triangulate = True
    dec.delimit = {"UV"}
    bpy.ops.object.modifier_apply(modifier=dec.name)

    if len(me.polygons) > TARGET_BODY_TRIS + 2000:
        dec2 = body_obj.modifiers.new(name="BudgetDecimate", type="DECIMATE")
        dec2.decimate_type = "COLLAPSE"
        dec2.ratio = clamp(TARGET_BODY_TRIS / max(1, len(me.polygons)), 0.05, 1.0)
        dec2.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec2.name)

    # Post-decimate cleanup: remove any tiny disconnected floating crumbs & tuck knee cut rims inward slightly
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()

    visited: set[int] = set()
    islands: list[list[bmesh.types.BMVert]] = []
    for v in bm.verts:
        if v.index in visited:
            continue
        comp: list[bmesh.types.BMVert] = []
        stack = [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                nb = e.other_vert(cur)
                if nb.index not in visited:
                    visited.add(nb.index)
                    stack.append(nb)
        islands.append(comp)

    islands.sort(key=len, reverse=True)
    main_count = len(islands[0]) if islands else 0
    crumb_verts = [v for comp in islands[1:] if len(comp) < max(350, int(main_count * 0.015)) for v in comp]
    if crumb_verts:
        print(f"[TripoHybrid] Removed {len(crumb_verts)} detached crumb vertices across {len(islands)-1} small islands", flush=True)
        bmesh.ops.delete(bm, geom=crumb_verts, context="VERTS")

    # Gently tuck open boundary edges along the knee cut ~12mm inward toward knee joint centers so zero lip protrudes
    knee_l_c = JOINTS["knee_l"]
    knee_r_c = JOINTS["knee_r"]
    boundary_set: set[bmesh.types.BMVert] = set()
    for e in bm.edges:
        if e.is_boundary:
            for v in e.verts:
                if v.co.z < 0.96 and v.co.y < 0.48:
                    boundary_set.add(v)
    ring2_set: set[bmesh.types.BMVert] = set()
    for v in boundary_set:
        for e in v.link_edges:
            nb = e.other_vert(v)
            if nb not in boundary_set and nb.co.z < 0.98 and nb.co.y < 0.48:
                ring2_set.add(nb)

    for v in boundary_set:
        kc = knee_l_c if v.co.x >= 0.0 else knee_r_c
        d_xy = Vector((kc.x - v.co.x, kc.y - v.co.y, 0.0))
        if d_xy.length > 1e-4:
            v.co += d_xy * 0.16 + Vector((0.0, 0.0, 0.014))
    for v in ring2_set:
        kc = knee_l_c if v.co.x >= 0.0 else knee_r_c
        d_xy = Vector((kc.x - v.co.x, kc.y - v.co.y, 0.0))
        if d_xy.length > 1e-4:
            v.co += d_xy * 0.07 + Vector((0.0, 0.0, 0.005))

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.validate(clean_customdata=False)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()

    # Replace packed 4096x4096 images with fresh 2048x2048 images & calibrate anime PBR (Metallic=0.06, Roughness=0.64)
    albedo_img = make_bpy_image_from_rgba("LokiHybrid_Body_Albedo", albedo_2k_arr, colorspace="sRGB")
    normal_img = make_bpy_image_from_rgba("LokiHybrid_Body_Normal", nrm_2k_arr, colorspace="Non-Color")

    for old_nm in ("Image_0", "Image_1"):
        old_im = bpy.data.images.get(old_nm)
        if old_im is not None:
            bpy.data.images.remove(old_im)

    body_mat = bpy.data.materials.new(name="Loki_HybridBody_Mat")
    body_mat.use_nodes = True
    nt = body_mat.node_tree
    nt.nodes.clear()
    out_nd = nt.nodes.new("ShaderNodeOutputMaterial")
    out_nd.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (110, 0)
    bsdf.inputs["Roughness"].default_value = 0.64
    bsdf.inputs["Metallic"].default_value = 0.06
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.32

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.name = "BodyAlbedoTex"
    tex_alb.location = (-320, 140)
    tex_alb.image = albedo_img

    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.name = "BodyNormalTex"
    tex_nrm.location = (-480, -160)
    tex_nrm.image = normal_img

    nrm_map = nt.nodes.new("ShaderNodeNormalMap")
    nrm_map.location = (-180, -160)
    nrm_map.inputs["Strength"].default_value = 0.85

    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_nrm.outputs["Color"], nrm_map.inputs["Color"])
    nt.links.new(nrm_map.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out_nd.inputs["Surface"])

    me.materials.clear()
    me.materials.append(body_mat)

    print(
        f"[TripoHybrid] Body ready: verts={len(me.vertices):,}, tris={len(me.polygons):,} in {time.time()-t0:.1f}s",
        flush=True,
    )
    return body_obj, albedo_2k_arr, albedo_img, normal_img


# ============================================================================
# STEP 2A: FIERCE CLAWED HYBRID GAUNTLET HANDS + CONQUEROR'S HAKI LIGHTNING
# ============================================================================

def build_hybrid_clawed_hands_and_lightning(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    bm_scale = bmesh.new()
    uv_scale = bm_scale.loops.layers.uv.new("UVMap")
    bm_claws = bmesh.new()
    uv_claws = bm_claws.loops.layers.uv.new("UVMap")

    bm_lt_black = bmesh.new()
    uv_lt_b = bm_lt_black.loops.layers.uv.new("UVMap")
    bm_lt_violet = bmesh.new()
    uv_lt_v = bm_lt_violet.loops.layers.uv.new("UVMap")
    bm_lt_gold = bmesh.new()
    uv_lt_g = bm_lt_gold.loops.layers.uv.new("UVMap")

    u_scale, v_scale = (0.53, 0.97), (0.53, 0.97)
    u_claw, v_claw = (0.54, 0.96), (0.02, 0.23)

    for side_tag, side in (("L", +1), ("R", -1)):
        k = side_tag.lower()
        wr = JOINTS[f"wr_{k}"]
        el = JOINTS[f"el_{k}"]
        h_dir = JOINTS[f"hand_dir_{k}"]
        fore_dir = (wr - el).normalized()

        # Local hand basis: h_dir = finger extension, palm_in = curl direction toward front/center, palm_lat = across knuckles
        palm_in_raw = Vector((-side * 0.62, -0.58, -0.20)) if side == 1 else Vector((0.55, -0.35, -0.68))
        palm_in = (palm_in_raw - h_dir * palm_in_raw.dot(h_dir)).normalized()
        palm_lat = h_dir.cross(palm_in).normalized()

        # 1. Gauntlet Cuff Seal & Scaled Bracer Socket overlapping 7.5cm INSIDE the Tripo wrist stump (ZERO seam!)
        cuff_pts = [
            wr - fore_dir * 0.085,
            wr - fore_dir * 0.032,
            wr + h_dir * 0.015,
            wr + h_dir * 0.048,
        ]
        cuff_rn = [0.118, 0.132, 0.122, 0.095] if side == 1 else [0.112, 0.126, 0.116, 0.092]
        cuff_rb = [0.105, 0.118, 0.108, 0.078]
        add_swept_tube_uv(bm_scale, uv_scale, cuff_pts, cuff_rn, cuff_rb, u_scale, v_scale, n_seg=12, up_hint=palm_lat)

        # Gilded brass gauntlet rim band + dorsal dragon fin spike on wrist cuff
        rim_pts = [wr - fore_dir * 0.008, wr + h_dir * 0.016]
        add_swept_tube_uv(bm_claws, uv_claws, rim_pts, [0.130, 0.126], [0.116, 0.112], u_claw, v_claw, n_seg=12, up_hint=palm_lat)

        # Dorsal obsidian dragon ridge spikes along back of gauntlet/hand
        dorsal_out = -palm_in
        for sp_off, sp_len in ((-0.02, 0.085), (0.045, 0.072)):
            sp_base = wr + h_dir * sp_off + dorsal_out * 0.088
            add_pointed_claw_uv(
                bm_scale, uv_scale,
                [sp_base, sp_base + dorsal_out * (sp_len * 0.55) - h_dir * 0.025, sp_base + dorsal_out * sp_len - h_dir * 0.060],
                [0.024, 0.015, 0.002], [0.013, 0.008, 0.002],
                u_scale, v_scale, n_seg=5, up_hint=palm_lat,
            )

        # 2. Broad Muscular Scaled Hybrid Dragon Palm
        palm_rings = []
        for pf, pw, pt in ((0.00, 0.092, 0.066), (0.45, 0.114, 0.064), (0.85, 0.118, 0.056), (1.05, 0.106, 0.046)):
            pc = wr + h_dir * (0.025 + 0.145 * pf)
            ring = []
            for s in range(10):
                a = 2.0 * math.pi * s / 10
                ca, sa = math.cos(a), math.sin(a)
                xs = math.copysign(abs(ca) ** 0.62, ca) * pw
                ys = math.copysign(abs(sa) ** 0.68, sa) * pt
                ring.append(pc + palm_lat * xs + palm_in * ys)
            palm_rings.append(ring)
        loft_rings_uv(bm_scale, uv_scale, palm_rings, u_scale, v_scale, close_u=True, cap_start=True, cap_end=True)

        # 3. Four Fierce Articulated Scaled Fingers + Curved Razor-Sharp Níðhöggr Dragon Talons
        curl = 0.82 if side == -1 else 0.72
        finger_specs = [
            (-0.082, 0.155, 0.027, -0.14),  # Index
            (-0.026, 0.172, 0.029, -0.04),  # Middle
            (+0.030, 0.160, 0.027, +0.06),  # Ring
            (+0.080, 0.136, 0.023, +0.16),  # Pinky
        ]
        for lat_off, f_len, f_rad, splay in finger_specs:
            f_axis = (h_dir + palm_lat * splay).normalized()
            knuckle = wr + h_dir * 0.165 + palm_lat * lat_off - palm_in * 0.008
            p1 = knuckle + (f_axis * 0.86 + palm_in * (0.34 * curl)).normalized() * (f_len * 0.46)
            p2 = p1 + (f_axis * 0.52 + palm_in * (0.78 * curl)).normalized() * (f_len * 0.34)
            p3 = p2 + (f_axis * 0.12 + palm_in * (0.98 * curl)).normalized() * (f_len * 0.25)

            add_swept_tube_uv(
                bm_scale, uv_scale,
                [knuckle - f_axis * 0.015, p1, p2, p3],
                [f_rad * 1.08, f_rad * 0.96, f_rad * 0.84, f_rad * 0.68],
                [f_rad * 1.00, f_rad * 0.90, f_rad * 0.78, f_rad * 0.64],
                u_scale, v_scale, n_seg=7, up_hint=palm_lat,
            )

            # Curved razor-sharp dark-gold/obsidian dragon talon emerging from fingertip!
            c_dir1 = (p3 - p2).normalized()
            c_dir2 = (c_dir1 * 0.62 + palm_in * 0.78).normalized()
            claw_pts = [
                p3 - c_dir1 * 0.014,
                p3 + c_dir1 * 0.036,
                p3 + c_dir1 * 0.065 + c_dir2 * 0.035,
                p3 + c_dir1 * 0.075 + c_dir2 * 0.082,
            ]
            add_pointed_claw_uv(
                bm_claws, uv_claws, claw_pts,
                [f_rad * 0.68, f_rad * 0.56, f_rad * 0.32, 0.002],
                [f_rad * 0.78, f_rad * 0.64, f_rad * 0.38, 0.002],
                u_claw, v_claw, n_seg=6, up_hint=palm_lat,
            )

        # 4. Opposable Clawed Dragon Thumb
        th_root = wr + h_dir * 0.072 - palm_lat * 0.094 + palm_in * 0.022
        th_p1 = th_root + (h_dir * 0.68 - palm_lat * 0.48 + palm_in * 0.52).normalized() * 0.088
        th_p2 = th_p1 + (h_dir * 0.52 - palm_lat * 0.12 + palm_in * 0.82).normalized() * 0.068
        add_swept_tube_uv(
            bm_scale, uv_scale, [th_root, th_p1, th_p2],
            [0.034, 0.029, 0.022], [0.031, 0.027, 0.020],
            u_scale, v_scale, n_seg=7, up_hint=palm_in,
        )
        tc_dir = (th_p2 - th_p1).normalized()
        tc_hook = (tc_dir * 0.58 + palm_in * 0.72 + palm_lat * 0.35).normalized()
        add_pointed_claw_uv(
            bm_claws, uv_claws,
            [th_p2 - tc_dir * 0.012, th_p2 + tc_dir * 0.034, th_p2 + tc_dir * 0.055 + tc_hook * 0.055],
            [0.021, 0.014, 0.002], [0.023, 0.016, 0.002],
            u_claw, v_claw, n_seg=6, up_hint=palm_in,
        )

        # 5. Crackling Conqueror's Haki Black-Purple & Golden Lightning Arcs Wreathing Gauntlets
        bolt_recipes = [
            (
                bm_lt_black, uv_lt_b, 0.017,
                [
                    wr - fore_dir * 0.12 + dorsal_out * 0.11,
                    wr - fore_dir * 0.02 + dorsal_out * 0.16 + palm_lat * 0.08,
                    wr + h_dir * 0.09 + dorsal_out * 0.13 - palm_lat * 0.05,
                    wr + h_dir * 0.20 + dorsal_out * 0.18 + palm_lat * 0.09,
                    wr + h_dir * 0.31 + dorsal_out * 0.14,
                ],
            ),
            (
                bm_lt_violet, uv_lt_v, 0.013,
                [
                    wr - fore_dir * 0.09 - palm_lat * 0.13,
                    wr + h_dir * 0.02 - palm_lat * 0.18 + dorsal_out * 0.07,
                    wr + h_dir * 0.13 - palm_lat * 0.14 - dorsal_out * 0.05,
                    wr + h_dir * 0.25 - palm_lat * 0.19 + dorsal_out * 0.08,
                ],
            ),
            (
                bm_lt_gold, uv_lt_g, 0.011,
                [
                    wr - fore_dir * 0.05 + palm_lat * 0.13,
                    wr + h_dir * 0.06 + palm_lat * 0.17 + dorsal_out * 0.09,
                    wr + h_dir * 0.16 + palm_lat * 0.11 + dorsal_out * 0.15,
                    wr + h_dir * 0.27 + palm_lat * 0.16 + dorsal_out * 0.08,
                ],
            ),
        ]
        for bm_t, uv_t, r0, bpts in bolt_recipes:
            m_b = len(bpts)
            rads = [r0 * (0.45 + 0.55 * math.sin(math.pi * idx / max(1, m_b - 1))) for idx in range(m_b)]
            add_pointed_claw_uv(bm_t, uv_t, bpts, rads, [r * 0.85 for r in rads], (0.55, 0.95), (0.05, 0.20), n_seg=4, up_hint=palm_lat)

    return [
        create_mesh_object("Loki_HybridDragonHands", bm_scale, mats["dragon_scale"], smooth=True),
        create_mesh_object("Loki_HybridDragonClaws", bm_claws, mats["claw_brass"], smooth=True, shade_angle_deg=48.0),
        create_mesh_object("Loki_HybridLightningBlackCore", bm_lt_black, mats["haki_black"], smooth=False),
        create_mesh_object("Loki_HybridLightningVioletGlow", bm_lt_violet, mats["haki_violet"], smooth=False),
        create_mesh_object("Loki_HybridLightningGoldGlow", bm_lt_gold, mats["haki_gold"], smooth=False),
    ]


# ============================================================================
# STEP 2B: STITCHED STANDING SHINS, WOLF-FUR CUFFS & CLAWED VIKING BOOTS (Z=0)
# ============================================================================

def build_standing_legs_and_clawed_boots(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    bm_cloth = bmesh.new()
    uv_cloth = bm_cloth.loops.layers.uv.new("UVMap")
    bm_boots = bmesh.new()
    uv_boots = bm_boots.loops.layers.uv.new("UVMap")
    bm_brass = bmesh.new()
    uv_brass = bm_brass.loops.layers.uv.new("UVMap")

    u_pants, v_pants = (0.002, 0.49), (0.52, 0.98)
    u_fur, v_fur = (0.52, 0.98), (0.26, 0.49)
    u_scale, v_scale = (0.52, 0.98), (0.52, 0.98)
    u_claw, v_claw = (0.53, 0.97), (0.02, 0.23)

    for side_tag, side in (("L", +1), ("R", -1)):
        k = side_tag.lower()
        hip = JOINTS[f"hip_{k}"]
        knee = JOINTS[f"knee_{k}"]
        ankle = JOINTS[f"ankle_{k}"]
        toe = JOINTS[f"toe_{k}"]

        foot_fwd = Vector((toe.x - ankle.x, toe.y - ankle.y, 0.0)).normalized()
        foot_lat = Vector((-foot_fwd.y, foot_fwd.x, 0.0)).normalized()
        if foot_lat.x < 0.0:
            foot_lat = -foot_lat  # +X direction

        # Align UV ring index 0 strictly along the thigh/knee's front bone-stitching direction!
        stitch_fwd = Vector((0.06, -0.99, 0.0)).normalized() if side == 1 else Vector((-0.44, -0.89, 0.0)).normalized()
        stitch_lat = Vector((-stitch_fwd.y, stitch_fwd.x, 0.0)).normalized()

        # 1. Muscular Stitched Lower Shin matching Oda Giant thigh bulk seamlessly (ZERO knee-pouch overhang!)
        thigh_dir = (knee - hip).normalized()
        rx_k = 0.204 if side == 1 else 0.196
        ry_k = 0.222 if side == 1 else 0.198
        shin_specs = [
            (knee - thigh_dir * 0.18 + Vector((0.0, 0.015, 0.03)), rx_k * 0.90, ry_k * 0.88),  # Deep inside thigh/knee
            (knee + Vector((0.0, -0.008, 0.025)), rx_k, ry_k),                                  # Flush muscular knee contour
            (knee.lerp(ankle, 0.16), rx_k * 0.94, ry_k * 0.92),
            (knee.lerp(ankle, 0.34), rx_k * 0.92, ry_k * 0.90),                                 # Muscular gastrocnemius calf
            (knee.lerp(ankle, 0.50), 0.156, 0.164),
            (knee.lerp(ankle, 0.65), 0.128, 0.136),
        ]
        n_seg_shin = 16
        shin_rings: list[list[Vector]] = []
        for pc, rx, ry in shin_specs:
            ring: list[Vector] = []
            for s in range(n_seg_shin):
                # s = 0 -> straight along stitch_fwd (front bone-stitch centerline -> maps to u0 in Q1!)
                ang = 2.0 * math.pi * s / n_seg_shin
                ca, sa = math.cos(ang), math.sin(ang)
                # Subtle calf muscle contour bulge in back (ca < 0) & crisp shin crest in front (ca > 0)
                calf_b = 1.08 if ca < -0.2 else 1.0
                p_ring = pc + stitch_fwd * (ca * ry * calf_b) + stitch_lat * (sa * rx)
                ring.append(p_ring)
            shin_rings.append(ring)
        loft_rings_uv(bm_cloth, uv_cloth, shin_rings, u_pants, v_pants, close_u=True, cap_start=True, cap_end=True)

        # 2. Shaggy Ivory Wolf-Fur Boot Cuff (Z ~ 0.31m .. 0.44m)
        cuff_center = knee.lerp(ankle, 0.56)
        fur_rings: list[list[Vector]] = []
        for dz, rad_x, rad_y in ((0.065, 0.142, 0.150), (0.022, 0.176, 0.184), (-0.026, 0.182, 0.190), (-0.068, 0.150, 0.158)):
            ring = []
            for s in range(16):
                ang = 2.0 * math.pi * s / 16
                jag = 1.0 + (0.10 * math.sin(s * 3.0) if dz < 0.0 else 0.04 * math.cos(s * 2.0))
                drop = -0.022 * abs(math.sin(s * 3.5)) if dz < -0.04 else 0.0
                ring.append(
                    cuff_center
                    + Vector((0.0, 0.0, dz + drop))
                    + stitch_fwd * (math.cos(ang) * rad_y * jag)
                    + stitch_lat * (math.sin(ang) * rad_x * jag)
                )
            fur_rings.append(ring)
        loft_rings_uv(bm_cloth, uv_cloth, fur_rings, u_fur, v_fur, close_u=True, cap_start=True, cap_end=True)

        # 3. Heavy Obsidian-Scaled Giant Viking Boot Shaft & Flat Grounded Sole (Strictly Z = 0.000!)
        boot_shaft_rings: list[list[Vector]] = []
        for frac, rx, ry in ((0.56, 0.144, 0.152), (0.74, 0.132, 0.142), (0.90, 0.118, 0.132), (1.00, 0.114, 0.130)):
            pc = knee.lerp(ankle, frac)
            boot_shaft_rings.append([
                pc + foot_fwd * (math.cos(2.0 * math.pi * s / 14) * ry) + foot_lat * (math.sin(2.0 * math.pi * s / 14) * rx)
                for s in range(14)
            ])
        loft_rings_uv(bm_boots, uv_boots, boot_shaft_rings, u_scale, v_scale, close_u=True, cap_start=True, cap_end=True)

        # Canon Gold/Brass Riveted Viking Ankle Ring (seen in bottom-left of loki_nidhoggr_hybrid.jpg!)
        strap_c = knee.lerp(ankle, 0.86)
        strap_rings: list[list[Vector]] = []
        for dz_s, r_add in ((0.028, 0.008), (0.000, 0.014), (-0.028, 0.008)):
            strap_rings.append([
                strap_c + Vector((0.0, 0.0, dz_s))
                + foot_fwd * (math.cos(2.0 * math.pi * s / 14) * (0.134 + r_add))
                + foot_lat * (math.sin(2.0 * math.pi * s / 14) * (0.120 + r_add))
                for s in range(14)
            ])
        loft_rings_uv(bm_brass, uv_brass, strap_rings, u_claw, v_claw, close_u=True, cap_start=True, cap_end=True)

        # Raised brass studs around the Viking ankle strap
        for s_riv in range(8):
            ang = 2.0 * math.pi * s_riv / 8
            p_in = strap_c + foot_fwd * (math.cos(ang) * 0.138) + foot_lat * (math.sin(ang) * 0.124)
            n_out = (foot_fwd * math.cos(ang) + foot_lat * math.sin(ang)).normalized()
            add_pointed_claw_uv(
                bm_brass, uv_brass,
                [p_in, p_in + n_out * 0.014, p_in + n_out * 0.024],
                [0.016, 0.012, 0.003], [0.016, 0.012, 0.003],
                u_claw, v_claw, n_seg=6, up_hint=Vector((0.0, 0.0, 1.0)),
            )

        # Grounded Foot Body (flat sole strictly on Z = 0.000!)
        heel_xy = Vector((ankle.x, ankle.y, 0.0)) - foot_fwd * 0.115
        toe_xy = Vector((toe.x, toe.y, 0.0)) + foot_fwd * 0.055
        foot_rings: list[list[Vector]] = []
        for frac, fw, z_top in (
            (0.00, 0.102, 0.165),
            (0.24, 0.118, 0.178),
            (0.54, 0.128, 0.145),
            (0.80, 0.134, 0.112),
            (0.95, 0.112, 0.082),
            (1.00, 0.082, 0.058),
        ):
            base_p = heel_xy.lerp(toe_xy, frac)
            ring = []
            for s in range(12):
                a = 2.0 * math.pi * s / 12
                ca, sa = math.cos(a), math.sin(a)
                lat_d = math.copysign(abs(ca) ** 0.65, ca) * fw
                if sa >= 0.0:
                    zv = lerp(0.022, z_top, sa ** 0.78)
                else:
                    # Strictly flat Z = 0.000 sole across underside!
                    zv = 0.000 if abs(ca) < 0.86 else lerp(0.000, 0.022, (abs(ca) - 0.86) / 0.14)
                ring.append(base_p + foot_lat * lat_d + Vector((0.0, 0.0, zv)))
            foot_rings.append(ring)
        loft_rings_uv(bm_boots, uv_boots, foot_rings, u_scale, v_scale, close_u=True, cap_start=True, cap_end=True)

        # 4. Fierce Hybrid Dragon Boot Talons (4 front talons + 1 rear heel spur, strictly >= Z=0.002!)
        for lat_f, claw_len, splay in ((-0.082, 0.095, -0.18), (-0.028, 0.112, -0.05), (0.028, 0.108, 0.06), (0.082, 0.090, 0.18)):
            c_fwd = (foot_fwd + foot_lat * splay).normalized()
            c_root = toe_xy + foot_lat * lat_f - foot_fwd * 0.022 + Vector((0.0, 0.0, 0.044))
            c_mid = c_root + c_fwd * (claw_len * 0.55) + Vector((0.0, 0.0, 0.004))
            c_tip = c_root + c_fwd * claw_len - Vector((0.0, 0.0, 0.038))  # Z = 0.006 (hovers cleanly on floor!)
            add_pointed_claw_uv(
                bm_brass, uv_brass, [c_root, c_mid, c_tip],
                [0.025, 0.017, 0.002], [0.026, 0.018, 0.002],
                u_claw, v_claw, n_seg=6, up_hint=Vector((0.0, 0.0, 1.0)),
            )

        # Rear dragon heel spur
        spur_root = heel_xy + foot_fwd * 0.018 + Vector((0.0, 0.0, 0.055))
        add_pointed_claw_uv(
            bm_brass, uv_brass,
            [spur_root, spur_root - foot_fwd * 0.042 + Vector((0.0, 0.0, -0.012)), spur_root - foot_fwd * 0.078 + Vector((0.0, 0.0, -0.042))],
            [0.022, 0.014, 0.002], [0.022, 0.014, 0.002],
            u_claw, v_claw, n_seg=5, up_hint=Vector((0.0, 0.0, 1.0)),
        )

    return [
        create_mesh_object("Loki_HybridLowerLegs", bm_cloth, mats["cloth_fur"], smooth=True),
        create_mesh_object("Loki_HybridVikingBoots", bm_boots, mats["dragon_scale"], smooth=True, shade_angle_deg=52.0),
        create_mesh_object("Loki_HybridBootClawsAndStraps", bm_brass, mats["claw_brass"], smooth=True, shade_angle_deg=48.0),
    ]


# ============================================================================
# STEP 2C: GLOWING GOLDEN NÍÐHÖGGR VERTICAL-SLIT SERPENT EYES
# ============================================================================

def build_glowing_serpent_eyes(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    bm_gold = bmesh.new()
    uv_g = bm_gold.loops.layers.uv.new("UVMap")
    bm_slit = bmesh.new()
    uv_s = bm_slit.loops.layers.uv.new("UVMap")

    up_v = Vector((0.0, 0.0, 1.0))

    for side_tag, slant in (("l", -0.28), ("r", +0.28)):
        fwd = JOINTS[f"eye_fwd_{side_tag}"]
        lat_v = fwd.cross(up_v).normalized()
        eye_up = lat_v.cross(fwd).normalized()

        ec = JOINTS[f"eye_{side_tag}"] + fwd * 0.0035  # Seated flush inside each concave mask eye aperture!
        ax_w = (lat_v * math.cos(slant) + eye_up * math.sin(slant)).normalized()
        ax_h = (-lat_v * math.sin(slant) + eye_up * math.cos(slant)).normalized()

        # Fierce scowling almond dragon iris disc (glowing #facc15)
        iris_pts = [
            ec - ax_w * 0.0145,
            ec - ax_w * 0.0048 + fwd * 0.0020,
            ec + ax_w * 0.0048 + fwd * 0.0020,
            ec + ax_w * 0.0145,
        ]
        add_pointed_claw_uv(
            bm_gold, uv_g, iris_pts,
            [0.0012, 0.0064, 0.0064, 0.0012],
            [0.0012, 0.0028, 0.0028, 0.0012],
            (0.6, 0.9), (0.05, 0.20), n_seg=6, up_hint=ax_h,
        )

        # Razor-sharp vertical black Níðhöggr serpent slit pupil slightly forward (+1.8mm) of golden iris
        slit_c = ec + fwd * 0.0026
        slit_pts = [
            slit_c - eye_up * 0.0068,
            slit_c,
            slit_c + eye_up * 0.0068,
        ]
        add_pointed_claw_uv(
            bm_slit, uv_s, slit_pts,
            [0.0005, 0.0017, 0.0005],
            [0.0005, 0.0015, 0.0005],
            (0.6, 0.9), (0.05, 0.20), n_seg=4, up_hint=lat_v,
        )

    return [
        create_mesh_object("Loki_HybridSerpentEyesGlow", bm_gold, mats["eye_gold"], smooth=True),
        create_mesh_object("Loki_HybridSerpentPupilSlits", bm_slit, mats["eye_slit"], smooth=True),
    ]


# ============================================================================
# STEP 2D: SWEEPING NÍÐHÖGGR BAT-DRAGON WINGS & SPIKED OBSIDIAN DRAGON TAIL
# ============================================================================

def build_nidhoggr_wings_and_tail(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    bm_bones = bmesh.new()
    uv_bones = bm_bones.loops.layers.uv.new("UVMap")
    bm_mem = bmesh.new()
    uv_mem = bm_mem.loops.layers.uv.new("UVMap")
    bm_claws = bmesh.new()
    uv_claws = bm_claws.loops.layers.uv.new("UVMap")

    u_scale, v_scale = (0.52, 0.98), (0.52, 0.98)
    u_mem, v_mem = (0.02, 0.48), (0.02, 0.48)
    u_claw, v_claw = (0.53, 0.97), (0.02, 0.23)

    # 1. Pair of Sweeping Níðhöggr Bat-Dragon Wings (clearing cleanly behind the spiky black mane & lavender mantle!)
    for side_tag, side in (("l", +1), ("r", -1)):
        p_root = JOINTS[f"wing_{side_tag}_head"]
        p_elbow = Vector((side * 0.54, 0.80, 2.02))
        p_wrist = JOINTS[f"wing_{side_tag}_tail"]

        arm_pts = [
            p_root,
            p_root.lerp(p_elbow, 0.50) + Vector((0.0, 0.05, 0.03)),
            p_elbow,
            p_elbow.lerp(p_wrist, 0.50) + Vector((side * 0.03, -0.02, 0.05)),
            p_wrist,
        ]
        add_swept_tube_uv(
            bm_bones, uv_bones, arm_pts,
            [0.054, 0.048, 0.044, 0.038, 0.036],
            [0.046, 0.040, 0.038, 0.033, 0.032],
            u_scale, v_scale, n_seg=8, up_hint=Vector((0.0, 0.0, 1.0)),
        )

        # Wicked curved wing-wrist thumb talon spur + elbow spike
        add_pointed_claw_uv(
            bm_claws, uv_claws,
            [p_wrist - Vector((0.0, 0.0, 0.01)), p_wrist + Vector((side * 0.06, -0.07, 0.13)), p_wrist + Vector((side * 0.09, -0.12, 0.25))],
            [0.028, 0.018, 0.002], [0.024, 0.015, 0.002],
            u_claw, v_claw, n_seg=6, up_hint=Vector((0.0, 1.0, 0.0)),
        )
        add_pointed_claw_uv(
            bm_claws, uv_claws,
            [p_elbow, p_elbow + Vector((-side * 0.03, 0.06, -0.06)), p_elbow + Vector((-side * 0.05, 0.11, -0.13))],
            [0.020, 0.012, 0.002], [0.018, 0.010, 0.002],
            u_claw, v_claw, n_seg=5, up_hint=Vector((1.0, 0.0, 0.0)),
        )

        finger_tips = [
            Vector((side * 1.74, 0.82, 2.58)),  # Primary outer wingtip (majestic 3.48m wingspan!)
            Vector((side * 1.58, 0.90, 2.02)),
            Vector((side * 1.24, 0.92, 1.50)),
            Vector((side * 0.84, 0.88, 1.22)),
        ]
        p_flank = Vector((side * 0.34, 0.74, 1.44))

        spar_curves: list[list[Vector]] = []
        for idx_s, tip in enumerate(finger_tips):
            m1 = p_wrist.lerp(tip, 0.34) + Vector((side * 0.03, -0.02, 0.075 if idx_s == 0 else 0.045))
            m2 = p_wrist.lerp(tip, 0.68) + Vector((side * 0.02, 0.02, 0.035 if idx_s == 0 else 0.018))
            curve = [p_wrist, m1, m2, tip]
            spar_curves.append(curve)
            r0 = 0.028 if idx_s == 0 else 0.020
            add_pointed_claw_uv(
                bm_bones, uv_bones, curve,
                [r0, r0 * 0.78, r0 * 0.48, 0.004],
                [r0 * 0.86, r0 * 0.68, r0 * 0.42, 0.003],
                u_scale, v_scale, n_seg=6, up_hint=Vector((0.0, 1.0, 0.0)),
            )
            # Sharp claw tip on each wing spar
            sp_dir = (tip - m2).normalized()
            add_pointed_claw_uv(
                bm_claws, uv_claws,
                [tip - sp_dir * 0.015, tip + sp_dir * 0.035, tip + sp_dir * 0.075],
                [0.009, 0.006, 0.001], [0.008, 0.005, 0.001],
                u_claw, v_claw, n_seg=4, up_hint=Vector((0.0, 1.0, 0.0)),
            )

        # Double-sided scalloped leathery bat-dragon membrane panels with proper UVs
        def add_wing_membrane_panel(c_a: list[Vector], c_b: list[Vector], scallop_in: float = 0.18) -> None:
            nu, nv = 4, 5
            grid_f, grid_b = [], []
            for iu in range(nu):
                uf = iu / (nu - 1)
                pa, pb = c_a[iu], c_b[iu]
                row_f, row_b = [], []
                for iv in range(nv):
                    vf = iv / (nv - 1)
                    p = pa.lerp(pb, vf)
                    arch = math.sin(math.pi * vf)
                    pf = p + (p_wrist - p) * (scallop_in * arch * (uf ** 1.75)) + Vector((0.0, 0.045 * arch * uf, 0.0))
                    row_f.append(pf - Vector((0.0, 0.0045, 0.0)))
                    row_b.append(pf + Vector((0.0, 0.0045, 0.0)))
                grid_f.append(row_f)
                grid_b.append(row_b)

            vf_bm = [[bm_mem.verts.new(p) for p in r] for r in grid_f]
            vb_bm = [[bm_mem.verts.new(p) for p in r] for r in grid_b]
            for iu in range(nu - 1):
                u_a = lerp(u_mem[0], u_mem[1], iu / (nu - 1))
                u_b = lerp(u_mem[0], u_mem[1], (iu + 1) / (nu - 1))
                for iv in range(nv - 1):
                    v_a = lerp(v_mem[0], v_mem[1], iv / (nv - 1))
                    v_b = lerp(v_mem[0], v_mem[1], (iv + 1) / (nv - 1))
                    try:
                        ff = bm_mem.faces.new((vf_bm[iu][iv], vf_bm[iu + 1][iv], vf_bm[iu + 1][iv + 1], vf_bm[iu][iv + 1]))
                        ff.loops[0][uv_mem].uv = (u_a, v_a)
                        ff.loops[1][uv_mem].uv = (u_b, v_a)
                        ff.loops[2][uv_mem].uv = (u_b, v_b)
                        ff.loops[3][uv_mem].uv = (u_a, v_b)

                        fb = bm_mem.faces.new((vb_bm[iu][iv + 1], vb_bm[iu + 1][iv + 1], vb_bm[iu + 1][iv], vb_bm[iu][iv]))
                        fb.loops[0][uv_mem].uv = (u_a, v_b)
                        fb.loops[1][uv_mem].uv = (u_b, v_b)
                        fb.loops[2][uv_mem].uv = (u_b, v_a)
                        fb.loops[3][uv_mem].uv = (u_a, v_a)
                    except ValueError:
                        pass

        for s_i in range(3):
            add_wing_membrane_panel(spar_curves[s_i], spar_curves[s_i + 1], scallop_in=0.17)
        add_wing_membrane_panel(spar_curves[3], [p_wrist, p_elbow, p_root.lerp(p_flank, 0.50), p_flank], scallop_in=0.19)

    # 2. Muscular Spiked Obsidian Dragon Tail (routing cleanly UNDER the cloak hem Z=0.38m and curving up Loki's left flank!)
    tail_ctrl = [
        JOINTS["tail_1_head"],             # (-0.02, 0.18, 1.16) inside lower spine hollow
        Vector((0.06, 0.34, 0.66)),        # Dropping inside cloak cavity well behind legs
        Vector((0.22, 0.58, 0.24)),        # Passing cleanly BELOW cloak hem (Z_hem = 0.375m)
        JOINTS["tail_1_tail"],             # (0.56, 0.82, 0.18) sweeping out behind left heel
        Vector((0.96, 0.68, 0.36)),
        Vector((1.22, 0.36, 0.70)),
        Vector((1.28, 0.04, 1.04)),
        JOINTS["tail_2_tail"],             # (1.16, -0.14, 1.32) poised menacingly beside left flank!
    ]
    tail_pts: list[Vector] = []
    n_t = 18
    for k in range(n_t):
        s = (k / (n_t - 1)) * (len(tail_ctrl) - 1)
        i = min(len(tail_ctrl) - 2, int(s))
        f = s - i
        p0, p1 = tail_ctrl[max(0, i - 1)], tail_ctrl[i]
        p2, p3 = tail_ctrl[i + 1], tail_ctrl[min(len(tail_ctrl) - 1, i + 2)]
        tail_pts.append(
            0.5 * ((2.0 * p1) + (-p0 + p2) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * (f ** 2) + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * (f ** 3))
        )
    tail_r = [0.118 * ((1.0 - k / (n_t - 1)) ** 0.74) + 0.016 for k in range(n_t)]
    add_swept_tube_uv(
        bm_bones, uv_bones, tail_pts, tail_r, [r * 0.90 for r in tail_r],
        u_scale, v_scale, n_seg=9, up_hint=Vector((0.0, 0.0, 1.0)),
    )

    # Dorsal dragon ridge blades along exposed tail curve (k >= 4 so zero blades touch cloak interior)
    t_frames = compute_parallel_frames(tail_pts, up_hint=Vector((0.0, 0.0, 1.0)))
    for k in range(4, n_t - 1, 2):
        p = tail_pts[k]
        tv, nv, _ = t_frames[k]
        r = tail_r[k]
        up_v = Vector((0.0, 0.0, 1.0))
        sp_dir = up_v - tv * up_v.dot(tv)
        sp_dir = sp_dir.normalized() if sp_dir.length > 1e-4 else nv
        sp_len = lerp(0.115, 0.062, k / (n_t - 1))
        add_pointed_claw_uv(
            bm_claws, uv_claws,
            [p + sp_dir * (r * 0.72), p + sp_dir * (r + sp_len * 0.55) - tv * 0.030, p + sp_dir * (r + sp_len) - tv * 0.068],
            [0.022, 0.015, 0.002], [0.011, 0.008, 0.001],
            u_claw, v_claw, n_seg=5, up_hint=tv,
        )

    # Wicked Barbed Níðhöggr Spade-Blade Tail Tip
    tip_p = tail_pts[-1]
    tip_t = (tail_pts[-1] - tail_pts[-2]).normalized()
    tip_lat = tip_t.cross(Vector((0.0, 0.0, 1.0)))
    tip_lat = tip_lat.normalized() if tip_lat.length > 1e-4 else Vector((1.0, 0.0, 0.0))
    add_pointed_claw_uv(
        bm_claws, uv_claws,
        [tip_p - tip_t * 0.07, tip_p + tip_t * 0.03, tip_p + tip_t * 0.16, tip_p + tip_t * 0.29],
        [0.024, 0.082, 0.048, 0.002], [0.014, 0.018, 0.010, 0.002],
        u_claw, v_claw, n_seg=6, up_hint=tip_lat,
    )

    return [
        create_mesh_object("Loki_HybridWingAndTailScales", bm_bones, mats["dragon_scale"], smooth=True),
        create_mesh_object("Loki_HybridWingMembrane", bm_mem, mats["wing_mem"], smooth=True),
        create_mesh_object("Loki_HybridWingAndTailSpines", bm_claws, mats["claw_brass"], smooth=True, shade_angle_deg=48.0),
    ]


# ============================================================================
# STEP 3: 25-BONE `LokiArmature` + CONTINUOUS 3D SKINNING + 9 COMBAT NLA CLIPS
# ============================================================================

def build_25_bone_armature() -> bpy.types.Object:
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

    # 1..5: Torso & Head chain
    add_bone("Hips", JOINTS["hips_head"], JOINTS["hips_tail"])
    add_bone("Spine", JOINTS["hips_tail"], JOINTS["spine_tail"], "Hips")
    add_bone("Chest", JOINTS["spine_tail"], JOINTS["chest_tail"], "Spine")
    add_bone("Neck", JOINTS["chest_tail"], JOINTS["neck_tail"], "Chest")
    add_bone("Head", JOINTS["neck_tail"], JOINTS["head_tail"], "Neck")

    # 6..13: Left & Right Arm chains
    for s_tag in ("L", "R"):
        k = s_tag.lower()
        clav, sh, el, wr = JOINTS[f"clav_{k}"], JOINTS[f"sh_{k}"], JOINTS[f"el_{k}"], JOINTS[f"wr_{k}"]
        h_dir = JOINTS[f"hand_dir_{k}"]
        add_bone(f"Shoulder_{s_tag}", clav, sh, "Chest")
        add_bone(f"UpperArm_{s_tag}", sh, el, f"Shoulder_{s_tag}")
        add_bone(f"LowerArm_{s_tag}", el, wr, f"UpperArm_{s_tag}")
        add_bone(f"Hand_{s_tag}", wr, wr + h_dir * 0.24, f"LowerArm_{s_tag}")

    # 14..19: Left & Right Leg chains
    for s_tag in ("L", "R"):
        k = s_tag.lower()
        add_bone(f"UpperLeg_{s_tag}", JOINTS[f"hip_{k}"], JOINTS[f"knee_{k}"], "Hips")
        add_bone(f"LowerLeg_{s_tag}", JOINTS[f"knee_{k}"], JOINTS[f"ankle_{k}"], f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}", JOINTS[f"ankle_{k}"], JOINTS[f"toe_{k}"], f"LowerLeg_{s_tag}")

    # 20..21: Royal Feathered Cape chain
    add_bone("Cape_Top", JOINTS["cape_top_head"], JOINTS["cape_top_tail"], "Chest")
    add_bone("Cape_Low", JOINTS["cape_top_tail"], JOINTS["cape_low_tail"], "Cape_Top")

    # 22..23: Níðhöggr Bat-Dragon Wings
    add_bone("Wing_L", JOINTS["wing_l_head"], JOINTS["wing_l_tail"], "Chest")
    add_bone("Wing_R", JOINTS["wing_r_head"], JOINTS["wing_r_tail"], "Chest")

    # 24..25: Spiked Obsidian Dragon Tail
    add_bone("Tail_1", JOINTS["tail_1_head"], JOINTS["tail_1_tail"], "Hips")
    add_bone("Tail_2", JOINTS["tail_1_tail"], JOINTS["tail_2_tail"], "Tail_1")

    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"[TripoHybrid] Created LokiArmature with {len(arm_data.bones)} bones", flush=True)
    return arm_obj


def seg_dist_and_t(p: Vector, a: Vector, b: Vector) -> tuple[float, float]:
    ab = b - a
    l2 = ab.length_squared
    if l2 < 1e-8:
        return (p - a).length, 0.0
    t = clamp((p - a).dot(ab) / l2, 0.0, 1.0)
    return (p - (a + ab * t)).length, t


def assign_smooth_hybrid_weights(arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> None:
    sh_l, el_l, wr_l = JOINTS["sh_l"], JOINTS["el_l"], JOINTS["wr_l"]
    sh_r, el_r, wr_r = JOINTS["sh_r"], JOINTS["el_r"], JOINTS["wr_r"]
    hip_l, knee_l, ankle_l = JOINTS["hip_l"], JOINTS["knee_l"], JOINTS["ankle_l"]
    hip_r, knee_r, ankle_r = JOINTS["hip_r"], JOINTS["knee_r"], JOINTS["ankle_r"]

    def apply_weight_fn(obj: bpy.types.Object, weight_fn: Callable[[Vector], dict[str, float]]) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        vgs: dict[str, bpy.types.VertexGroup] = {}
        for v in obj.data.vertices:
            wmap = weight_fn(v.co)
            # Keep strictly at most 4 highest joint influences per vertex for zero glTF skinning truncation warnings!
            top4 = sorted(((bn, w) for bn, w in wmap.items() if w > 1e-4), key=lambda kv: kv[1], reverse=True)[:4]
            tot = sum(w for _, w in top4)
            if tot <= 1e-6:
                top4, tot = [("Hips", 1.0)], 1.0
            for bname, w in top4:
                wn = w / tot
                if wn < 0.003:
                    continue
                vg = vgs.get(bname)
                if vg is None:
                    vg = obj.vertex_groups.new(name=bname)
                    vgs[bname] = vg
                vg.add([v.index], wn, "REPLACE")

    def leg_chain_weights(p: Vector, s_tag: str) -> dict[str, float]:
        hip = hip_l if s_tag == "L" else hip_r
        knee = knee_l if s_tag == "L" else knee_r
        if p.z > 1.15:
            t = smoothstep(1.15, 1.32, p.z)
            return {"Hips": 0.45 + 0.55 * t, f"UpperLeg_{s_tag}": 0.55 * (1.0 - t)}
        # Continuous 3D blend around knee joint so Tripo knee & sculpted lower shin deform as ONE skin!
        _, t_thigh = seg_dist_and_t(p, hip, knee)
        if p.z > knee.z - 0.10 and t_thigh < 0.96 and p.z > 0.72:
            b = smoothstep(0.76, 0.98, t_thigh)
            return {f"UpperLeg_{s_tag}": 1.0 - 0.48 * b, f"LowerLeg_{s_tag}": 0.48 * b}
        if p.z > 0.54:
            t = smoothstep(0.54, 0.76, p.z)
            return {f"UpperLeg_{s_tag}": 0.52 * t, f"LowerLeg_{s_tag}": 1.0 - 0.52 * t}
        if p.z > 0.17:
            t = smoothstep(0.12, 0.24, p.z)
            return {f"LowerLeg_{s_tag}": 0.55 + 0.45 * t, f"Foot_{s_tag}": 0.45 * (1.0 - t)}
        return {f"Foot_{s_tag}": 1.0}

    def arm_chain_weights(p: Vector, s_tag: str) -> dict[str, float]:
        sh, el, wr = (sh_l, el_l, wr_l) if s_tag == "L" else (sh_r, el_r, wr_r)
        d_up, t_up = seg_dist_and_t(p, sh, el)
        d_lo, t_lo = seg_dist_and_t(p, el, wr)
        if d_up <= d_lo:
            if t_up < 0.25:
                b = smoothstep(0.0, 0.25, t_up)
                return {"Chest": (1.0 - b) * 0.50, f"Shoulder_{s_tag}": (1.0 - b) * 0.50, f"UpperArm_{s_tag}": b}
            if t_up > 0.80:
                b = smoothstep(0.80, 1.0, t_up)
                return {f"UpperArm_{s_tag}": 1.0 - 0.48 * b, f"LowerArm_{s_tag}": 0.48 * b}
            return {f"UpperArm_{s_tag}": 1.0}
        if t_lo < 0.20:
            b = smoothstep(0.0, 0.20, t_lo)
            return {f"UpperArm_{s_tag}": (1.0 - b) * 0.48, f"LowerArm_{s_tag}": 0.52 + 0.48 * b}
        if t_lo > 0.85:
            b = smoothstep(0.85, 1.0, t_lo)
            return {f"LowerArm_{s_tag}": 1.0 - 0.75 * b, f"Hand_{s_tag}": 0.75 * b}
        return {f"LowerArm_{s_tag}": 1.0}

    def cloak_weights(p: Vector) -> dict[str, float]:
        if p.z > 1.66:
            t = smoothstep(1.66, 1.88, p.z)
            return {"Chest": 0.45 + 0.55 * t, "Cape_Top": 0.55 * (1.0 - t)}
        if p.z > 1.04:
            t = smoothstep(1.04, 1.66, p.z)
            return {"Cape_Top": 0.65 + 0.35 * t, "Cape_Low": 0.35 * (1.0 - t)}
        t = smoothstep(0.38, 1.04, p.z)
        return {"Cape_Top": 0.25 * t, "Cape_Low": 1.0 - 0.25 * t}

    def spine_head_weights(p: Vector) -> dict[str, float]:
        z = p.z
        if z >= 2.08:
            return {"Head": 1.0}
        if z >= 1.95:
            t = smoothstep(1.95, 2.08, z)
            return {"Chest": (1.0 - t) * 0.35, "Neck": (1.0 - t) * 0.65, "Head": t}
        if z >= 1.64:
            t = smoothstep(1.64, 1.95, z)
            return {"Spine": (1.0 - t) * 0.28, "Chest": 0.72 + 0.28 * t}
        if z >= 1.36:
            t = smoothstep(1.36, 1.64, z)
            return {"Hips": (1.0 - t) * 0.42, "Spine": 0.58 + 0.14 * (1.0 - abs(2.0 * t - 1.0)), "Chest": 0.42 * t}
        t = smoothstep(1.18, 1.36, z)
        return {"Hips": 1.0 - 0.35 * t, "Spine": 0.35 * t}

    def unified_tripo_body_weights(p: Vector) -> dict[str, float]:
        # 1. Helmet, Giant Curved Horns, Face & Upper Black Mane strictly follow Head/Neck
        if p.z >= 2.08:
            return {"Head": 1.0}
        if p.z >= 1.96 and p.y < 0.42 and abs(p.x + 0.14) < 0.52:
            t = smoothstep(1.96, 2.08, p.z)
            return {"Neck": 1.0 - t, "Head": t}

        # 2. Check proximity to Left & Right Arm Capsules (excluding back cloak y > 0.34)
        if p.y < 0.34 and 1.12 < p.z < 1.98:
            if p.x > 0.46:
                d_u, _ = seg_dist_and_t(p, sh_l, el_l)
                d_l, _ = seg_dist_and_t(p, el_l, wr_l)
                d_arm = min(d_u, d_l)
                if d_arm < 0.24:
                    aw = arm_chain_weights(p, "L")
                    if d_arm > 0.18:
                        b = smoothstep(0.24, 0.18, d_arm)
                        sw = spine_head_weights(p)
                        return {k: aw.get(k, 0.0) * b + sw.get(k, 0.0) * (1.0 - b) for k in set(aw) | set(sw)}
                    return aw
            elif p.x < -0.44:
                d_u, _ = seg_dist_and_t(p, sh_r, el_r)
                d_l, _ = seg_dist_and_t(p, el_r, wr_r)
                d_arm = min(d_u, d_l)
                if d_arm < 0.24:
                    aw = arm_chain_weights(p, "R")
                    if d_arm > 0.18:
                        b = smoothstep(0.24, 0.18, d_arm)
                        sw = spine_head_weights(p)
                        return {k: aw.get(k, 0.0) * b + sw.get(k, 0.0) * (1.0 - b) for k in set(aw) | set(sw)}
                    return aw

        # 3. Sweeping Back Lavender Feathered Cloak (isolated from legs so cape never tears during stride!)
        if p.z < 1.86 and (p.y > 0.38 or (abs(p.x) > 0.68 and p.y > 0.22 and p.z < 1.24)):
            cw = cloak_weights(p)
            if p.y < 0.46 and abs(p.x) <= 0.68:
                b = smoothstep(0.38, 0.46, p.y)
                sw = spine_head_weights(p)
                return {k: cw.get(k, 0.0) * b + sw.get(k, 0.0) * (1.0 - b) for k in set(cw) | set(sw)}
            return cw

        # 4. Stitched Thighs & Front Loincloth Tabard
        if p.z < 1.32 and p.y <= 0.38:
            if abs(p.x - 0.02) < 0.14 and p.z > 0.92 and p.y < 0.14:
                s_tag = "L" if p.x >= 0.02 else "R"
                t = smoothstep(0.92, 1.26, p.z)
                return {"Hips": 0.62 + 0.38 * t, f"UpperLeg_{s_tag}": 0.38 * (1.0 - t)}
            s_tag = "L" if p.x >= 0.02 else "R"
            return leg_chain_weights(p, s_tag)

        # 5. Shoulder Fur Mantle & Torso/Braids
        if 1.65 < p.z < 2.02 and abs(p.x) > 0.42:
            s_tag = "L" if p.x >= 0.0 else "R"
            b = smoothstep(0.42, 0.68, abs(p.x))
            return {"Chest": 1.0 - 0.35 * b, f"Shoulder_{s_tag}": 0.35 * b}
        return spine_head_weights(p)

    def hand_completion_weights(p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= 0.0 else "R"
        wr = wr_l if s_tag == "L" else wr_r
        el = el_l if s_tag == "L" else el_r
        fore = (wr - el).normalized()
        proj = (p - wr).dot(fore)
        if proj < 0.02:
            b = smoothstep(-0.08, 0.03, proj)
            return {f"LowerArm_{s_tag}": 1.0 - 0.78 * b, f"Hand_{s_tag}": 0.78 * b}
        return {f"Hand_{s_tag}": 1.0}

    def wing_weights(p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= -0.02 else "R"
        root = JOINTS["wing_l_head"] if s_tag == "L" else JOINTS["wing_r_head"]
        b = smoothstep(0.06, 0.28, (p - root).length)
        return {"Chest": 1.0 - b, f"Wing_{s_tag}": b}

    def tail_weights(p: Vector) -> dict[str, float]:
        d_root = (p - JOINTS["tail_1_head"]).length
        if d_root < 0.36 and p.z > 0.62:
            t = smoothstep(0.05, 0.36, d_root)
            return {"Hips": 1.0 - t, "Tail_1": t}
        _, t2 = seg_dist_and_t(p, JOINTS["tail_1_tail"], JOINTS["tail_2_tail"])
        d1, _ = seg_dist_and_t(p, JOINTS["tail_1_head"], JOINTS["tail_1_tail"])
        d2, _ = seg_dist_and_t(p, JOINTS["tail_1_tail"], JOINTS["tail_2_tail"])
        if d1 < d2 and t2 < 0.15:
            return {"Tail_1": 1.0}
        b = smoothstep(0.0, 0.32, t2)
        return {"Tail_1": 1.0 - b, "Tail_2": b}

    for obj in mesh_objs:
        nm = obj.name
        if nm == "Loki_HybridBody":
            apply_weight_fn(obj, unified_tripo_body_weights)
        elif "Serpent" in nm:
            apply_weight_fn(obj, lambda _p: {"Head": 1.0})
        elif any(k in nm for k in ("DragonHands", "DragonClaws", "BracerFur", "Lightning")):
            apply_weight_fn(obj, hand_completion_weights)
        elif any(k in nm for k in ("LowerLegs", "VikingBoots", "BootClaws")):
            apply_weight_fn(obj, lambda p: leg_chain_weights(p, "L" if p.x >= 0.0 else "R"))
        elif "WingMembrane" in nm:
            apply_weight_fn(obj, wing_weights)
        elif "WingAndTail" in nm:
            # Shared object holds wing bones/spurs (high Z >= 1.18 with Y > 0.50 & |X| symmetry) and tail (dropping < 1.18 or X > 0.5 & Y < 0.72)
            def wing_or_tail_w(p: Vector) -> dict[str, float]:
                # Wing geometry starts at wing_l/r_head (Z >= 1.20, Y >= 0.54) except tail tip which is at X > 0.95, Y < 0.50, Z <= 1.62
                if p.z > 1.48 and p.y > 0.50:
                    return wing_weights(p)
                if p.x < -0.10 and p.z > 1.15:
                    return wing_weights(p)
                if p.z > 1.20 and p.y > 0.70 and abs(p.x) > 0.30:
                    return wing_weights(p)
                return tail_weights(p)
            apply_weight_fn(obj, wing_or_tail_w)
        else:
            apply_weight_fn(obj, spine_head_weights)


def build_9_combat_nla_animations(arm_obj: bpy.types.Object) -> None:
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

    hips_inv3 = arm_obj.data.bones["Hips"].matrix_local.to_3x3().inverted()

    def set_loc(bname: str, x: float, y: float, z: float) -> None:
        pb = arm_obj.pose.bones.get(bname)
        if pb:
            if bname == "Hips":
                pb.location = hips_inv3 @ Vector((x, y, z))
            else:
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
        # Menacing Níðhöggr Hybrid Giant breathing + flexing dragon claws + rhythmic wing flare + tail lash!
        for f, phase in ((1, 0.0), (13, 0.25), (25, 0.50), (37, 0.75), (49, 1.0)):
            reset_pose()
            heave = 0.5 - 0.5 * math.cos(phase * 2.0 * math.pi)
            sw = math.sin(phase * 2.0 * math.pi)
            set_loc("Hips", 0.0, 0.0, -0.025 * heave)
            set_rot("Spine", 4.5 * heave, 0.0, 4.0 * sw)
            set_rot("Chest", 6.5 * heave, 0.0, -4.5 * sw)
            set_rot("Head", -5.0 * heave, 0.0, 7.5 * sw)
            set_rot("UpperArm_L", 7.5 * heave, 0.0, -8.0 * heave)
            set_rot("LowerArm_L", -10.0 * heave, 0.0, 0.0)
            set_rot("Hand_L", 14.0 * heave, 0.0, 0.0)
            set_rot("UpperArm_R", -8.0 * heave, 0.0, 8.0 * heave)
            set_rot("LowerArm_R", -10.0 * heave, 0.0, 0.0)
            set_rot("Hand_R", 16.0 * heave, 0.0, 0.0)
            set_rot("Cape_Top", 8.0 + 9.0 * heave, 0.0, 4.0 * sw)
            set_rot("Cape_Low", 12.0 + 13.0 * heave, 0.0, 7.0 * sw)
            set_rot("Wing_L", -3.0 * heave, 16.0 * heave, -12.0 * heave)
            set_rot("Wing_R", -3.0 * heave, -16.0 * heave, 12.0 * heave)
            set_rot("Tail_1", 4.0 * heave, 0.0, 18.0 * sw)
            set_rot("Tail_2", 7.0 * heave, 0.0, 28.0 * sw)
            key_all(f)

    def anim_run() -> None:
        # Predator Giant sprint — pumping clawed arms, sweeping bat-dragon wings, snapping tail!
        for f, s in ((1, 0.0), (7, 1.0), (13, 0.0), (19, -1.0), (25, 0.0)):
            reset_pose()
            bounce = abs(s)
            set_loc("Hips", 0.0, 0.0, 0.055 * bounce - 0.02)
            set_rot("Spine", 16.0, 0.0, -10.0 * s)
            set_rot("Chest", 12.0, 0.0, -12.0 * s)
            set_rot("Head", -16.0, 0.0, 10.0 * s)
            set_rot("UpperLeg_L", 34.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_L", -42.0 * max(0.0, -s) - 6.0, 0.0, 0.0)
            set_rot("UpperLeg_R", -34.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_R", -42.0 * max(0.0, s) - 6.0, 0.0, 0.0)
            set_rot("UpperArm_L", -34.0 * s, 0.0, -8.0)
            set_rot("LowerArm_L", -24.0, 0.0, 0.0)
            set_rot("UpperArm_R", 34.0 * s, 0.0, 8.0)
            set_rot("LowerArm_R", -24.0, 0.0, 0.0)
            set_rot("Cape_Top", 30.0 + 4.0 * bounce, 0.0, 6.0 * s)
            set_rot("Cape_Low", 32.0 + 5.0 * bounce, 0.0, 10.0 * s)
            set_rot("Wing_L", 6.0 * bounce, 22.0 + 6.0 * bounce, -16.0 - 4.0 * bounce)
            set_rot("Wing_R", 6.0 * bounce, -22.0 - 6.0 * bounce, 16.0 + 4.0 * bounce)
            set_rot("Tail_1", -10.0, 0.0, -20.0 * s)
            set_rot("Tail_2", -6.0, 0.0, -30.0 * s)
            key_all(f)

    def anim_attack() -> None:
        # Ferocious Hybrid Níðhöggr right-claw rend + full-body torque + explosive wing flare + tail whip!
        reset_pose(); key_all(1)
        reset_pose()
        set_rot("Spine", -18.0, 0.0, 32.0); set_rot("Chest", -16.0, 0.0, 26.0)
        set_rot("Head", 12.0, 0.0, -26.0)
        set_rot("UpperArm_R", -64.0, -26.0, 28.0); set_rot("LowerArm_R", -36.0, 0.0, 0.0); set_rot("Hand_R", -28.0, 0.0, 0.0)
        set_rot("UpperArm_L", 24.0, 0.0, -20.0); set_rot("LowerArm_L", -22.0, 0.0, 0.0)
        set_rot("Wing_L", -6.0, -24.0, 20.0); set_rot("Wing_R", -6.0, 24.0, -20.0)
        set_rot("Tail_1", 6.0, 0.0, 30.0); set_rot("Tail_2", 10.0, 0.0, 42.0)
        set_rot("Cape_Top", 16.0, 0.0, -14.0); set_rot("Cape_Low", 20.0, 0.0, -18.0)
        key_all(7)
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.04)
        set_rot("Spine", 26.0, 0.0, -40.0); set_rot("Chest", 22.0, 0.0, -34.0)
        set_rot("Head", -18.0, 0.0, 34.0)
        set_rot("UpperArm_R", 62.0, 32.0, -26.0); set_rot("LowerArm_R", 20.0, 0.0, 0.0); set_rot("Hand_R", 34.0, 0.0, 0.0)
        set_rot("UpperArm_L", -34.0, 0.0, 22.0); set_rot("LowerArm_L", -18.0, 0.0, 0.0)
        set_rot("Cape_Top", 36.0, 0.0, 18.0); set_rot("Cape_Low", 34.0, 0.0, 22.0)
        set_rot("Wing_L", 10.0, 26.0, -22.0); set_rot("Wing_R", 10.0, -26.0, 22.0)
        set_rot("Tail_1", -6.0, 0.0, -34.0); set_rot("Tail_2", -10.0, 0.0, -46.0)
        key_all(13)
        reset_pose(); key_all(24)

    def anim_attack_rl() -> None:
        # Ferocious Left Dragon Claw Cross-Rend — mirror-direction slash across with wing flare & tail whip!
        reset_pose(); key_all(1)
        # f6: Coiled windup loading Left Dragon Claw
        reset_pose()
        set_loc("Hips", 0.0, 0.03, -0.04)
        set_rot("Hips", 0.0, 0.0, -14.0)
        set_rot("Spine", -16.0, 0.0, -30.0); set_rot("Chest", -14.0, 0.0, -26.0)
        set_rot("Head", 10.0, 0.0, 28.0)
        set_rot("UpperArm_L", -66.0, 28.0, -30.0); set_rot("LowerArm_L", -36.0, 0.0, 0.0); set_rot("Hand_L", -28.0, 0.0, 0.0)
        set_rot("UpperArm_R", 24.0, 0.0, 20.0); set_rot("LowerArm_R", -22.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 18.0, 0.0, 0.0); set_rot("LowerLeg_R", -24.0, 0.0, 0.0)
        set_rot("Wing_L", -8.0, -28.0, 24.0); set_rot("Wing_R", -4.0, 22.0, -18.0)
        set_rot("Tail_1", 6.0, 0.0, -32.0); set_rot("Tail_2", 10.0, 0.0, -44.0)
        set_rot("Cape_Top", 16.0, 0.0, 16.0); set_rot("Cape_Low", 20.0, 0.0, 20.0)
        key_all(6)
        # f13: Explosive Left-Claw cross-rend ripping across from Left to Right!
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.05)
        set_rot("Hips", 0.0, 0.0, 16.0)
        set_rot("Spine", 26.0, 0.0, 42.0); set_rot("Chest", 22.0, 0.0, 36.0)
        set_rot("Head", -18.0, 0.0, -38.0)
        set_rot("UpperArm_L", 66.0, -36.0, 30.0); set_rot("LowerArm_L", 20.0, 0.0, 0.0); set_rot("Hand_L", 36.0, 0.0, 0.0)
        set_rot("UpperArm_R", -36.0, 0.0, -24.0); set_rot("LowerArm_R", -18.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 26.0, 0.0, 0.0); set_rot("LowerLeg_L", -30.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -16.0, 0.0, 0.0)
        set_rot("Wing_L", 12.0, 30.0, -26.0); set_rot("Wing_R", 8.0, -26.0, 22.0)
        set_rot("Tail_1", -8.0, 0.0, 36.0); set_rot("Tail_2", -12.0, 0.0, 48.0)
        set_rot("Cape_Top", 36.0, 0.0, -20.0); set_rot("Cape_Low", 34.0, 0.0, -24.0)
        key_all(13)
        # f18: Follow-through recoil
        reset_pose()
        set_loc("Hips", 0.0, -0.03, -0.02)
        set_rot("Hips", 0.0, 0.0, 7.0)
        set_rot("Spine", 11.0, 0.0, 18.0); set_rot("Chest", 9.0, 0.0, 15.0)
        set_rot("Head", -8.0, 0.0, -16.0)
        set_rot("UpperArm_L", 28.0, -16.0, 13.0); set_rot("LowerArm_L", 8.0, 0.0, 0.0); set_rot("Hand_L", 14.0, 0.0, 0.0)
        set_rot("Wing_L", 6.0, 14.0, -12.0); set_rot("Wing_R", 4.0, -12.0, 10.0)
        set_rot("Tail_1", -4.0, 0.0, 16.0); set_rot("Tail_2", -6.0, 0.0, 22.0)
        set_rot("Cape_Top", 20.0, 0.0, -10.0); set_rot("Cape_Low", 20.0, 0.0, -12.0)
        key_all(18)
        reset_pose(); key_all(24)

    def anim_attack_up() -> None:
        # Crouched Low -> Explosive Rising Twin Dragon Claw Uppercut Skyward + Wings Flaring Wide!
        reset_pose(); key_all(1)
        # f7: Deep predatory crouch loading both dragon claws low
        reset_pose()
        set_loc("Hips", 0.0, 0.02, -0.14)
        set_rot("Spine", 28.0, 0.0, 0.0); set_rot("Chest", 22.0, 0.0, 0.0)
        set_rot("Head", -24.0, 0.0, 0.0)
        set_rot("UpperArm_L", 42.0, -20.0, 24.0); set_rot("LowerArm_L", -34.0, 0.0, 0.0); set_rot("Hand_L", 24.0, 0.0, 0.0)
        set_rot("UpperArm_R", 42.0, 20.0, -24.0); set_rot("LowerArm_R", -34.0, 0.0, 0.0); set_rot("Hand_R", 24.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 32.0, 0.0, 0.0); set_rot("LowerLeg_L", -44.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 28.0, 0.0, 0.0); set_rot("LowerLeg_R", -40.0, 0.0, 0.0)
        set_rot("Wing_L", 14.0, -28.0, 28.0); set_rot("Wing_R", 14.0, 28.0, -28.0)
        set_rot("Tail_1", 14.0, 0.0, 22.0); set_rot("Tail_2", 18.0, 0.0, 32.0)
        set_rot("Cape_Top", 12.0, 0.0, 0.0); set_rot("Cape_Low", 18.0, 0.0, 0.0)
        key_all(7)
        # f14: Explosive skyward twin-claw uppercut + wings flaring wide upward!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, 0.16)
        set_rot("Spine", -26.0, 0.0, 0.0); set_rot("Chest", -22.0, 0.0, 0.0)
        set_rot("Head", -22.0, 0.0, 0.0)
        set_rot("UpperArm_L", -78.0, 26.0, -30.0); set_rot("LowerArm_L", -14.0, 0.0, 0.0); set_rot("Hand_L", -30.0, 0.0, 0.0)
        set_rot("UpperArm_R", -78.0, -26.0, 30.0); set_rot("LowerArm_R", -14.0, 0.0, 0.0); set_rot("Hand_R", -30.0, 0.0, 0.0)
        set_rot("UpperLeg_L", -10.0, 0.0, 0.0); set_rot("LowerLeg_L", -12.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -14.0, 0.0, 0.0); set_rot("LowerLeg_R", -16.0, 0.0, 0.0)
        set_rot("Wing_L", -16.0, 40.0, -34.0); set_rot("Wing_R", -16.0, -40.0, 34.0)
        set_rot("Tail_1", -14.0, 0.0, -26.0); set_rot("Tail_2", -20.0, 0.0, -38.0)
        set_rot("Cape_Top", 42.0, 0.0, 0.0); set_rot("Cape_Low", 46.0, 0.0, 0.0)
        key_all(14)
        # f19: High airborne recoil before landing
        reset_pose()
        set_loc("Hips", 0.0, -0.02, 0.05)
        set_rot("Spine", -11.0, 0.0, 0.0); set_rot("Chest", -9.0, 0.0, 0.0)
        set_rot("Head", -10.0, 0.0, 0.0)
        set_rot("UpperArm_L", -32.0, 12.0, -14.0); set_rot("UpperArm_R", -32.0, -12.0, 14.0)
        set_rot("Wing_L", -6.0, 18.0, -16.0); set_rot("Wing_R", -6.0, -18.0, 16.0)
        set_rot("Cape_Top", 24.0, 0.0, 0.0); set_rot("Cape_Low", 26.0, 0.0, 0.0)
        key_all(19)
        reset_pose(); key_all(25)

    def anim_attack_slam() -> None:
        # Airborne Leap + Both Clawed Arms Hoisted High -> Crushing Downward Twin-Claw Crater Smash!
        reset_pose(); key_all(1)
        # f9: Airborne leap & sky-high twin-claw hoist
        reset_pose()
        set_loc("Hips", 0.0, 0.02, 0.24)
        set_rot("Spine", -26.0, 0.0, 0.0); set_rot("Chest", -22.0, 0.0, 0.0)
        set_rot("Head", -20.0, 0.0, 0.0)
        set_rot("UpperArm_L", -84.0, 22.0, -34.0); set_rot("LowerArm_L", -28.0, 0.0, 0.0); set_rot("Hand_L", -24.0, 0.0, 0.0)
        set_rot("UpperArm_R", -84.0, -22.0, 34.0); set_rot("LowerArm_R", -28.0, 0.0, 0.0); set_rot("Hand_R", -24.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 34.0, 0.0, 0.0); set_rot("LowerLeg_L", -48.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 20.0, 0.0, 0.0); set_rot("LowerLeg_R", -34.0, 0.0, 0.0)
        set_rot("Wing_L", -14.0, -42.0, 36.0); set_rot("Wing_R", -14.0, 42.0, -36.0)
        set_rot("Tail_1", 16.0, 0.0, 32.0); set_rot("Tail_2", 22.0, 0.0, 44.0)
        set_rot("Cape_Top", 32.0, 0.0, 0.0); set_rot("Cape_Low", 36.0, 0.0, 0.0)
        key_all(9)
        # f17: Crushing downward twin-claw crater smash!
        reset_pose()
        set_loc("Hips", 0.0, -0.08, -0.14)
        set_rot("Spine", 38.0, 0.0, 0.0); set_rot("Chest", 30.0, 0.0, 0.0)
        set_rot("Head", -28.0, 0.0, 0.0)
        set_rot("UpperArm_L", 72.0, -34.0, 28.0); set_rot("LowerArm_L", 18.0, 0.0, 0.0); set_rot("Hand_L", 36.0, 0.0, 0.0)
        set_rot("UpperArm_R", 72.0, 34.0, -28.0); set_rot("LowerArm_R", 18.0, 0.0, 0.0); set_rot("Hand_R", 36.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 36.0, 0.0, 0.0); set_rot("LowerLeg_L", -48.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 28.0, 0.0, 0.0); set_rot("LowerLeg_R", -38.0, 0.0, 0.0)
        set_rot("Wing_L", 20.0, 40.0, -34.0); set_rot("Wing_R", 20.0, -40.0, 34.0)
        set_rot("Tail_1", -14.0, 0.0, -36.0); set_rot("Tail_2", -20.0, 0.0, -48.0)
        set_rot("Cape_Top", 52.0, 0.0, 0.0); set_rot("Cape_Low", 50.0, 0.0, 0.0)
        key_all(17)
        # f22: Crater hold before recovery
        reset_pose()
        set_loc("Hips", 0.0, -0.04, -0.08)
        set_rot("Spine", 20.0, 0.0, 0.0); set_rot("Chest", 16.0, 0.0, 0.0)
        set_rot("Head", -14.0, 0.0, 0.0)
        set_rot("UpperArm_L", 38.0, -18.0, 14.0); set_rot("UpperArm_R", 38.0, 18.0, -14.0)
        set_rot("UpperLeg_L", 20.0, 0.0, 0.0); set_rot("LowerLeg_L", -26.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 16.0, 0.0, 0.0); set_rot("LowerLeg_R", -22.0, 0.0, 0.0)
        set_rot("Wing_L", 10.0, 20.0, -18.0); set_rot("Wing_R", 10.0, -20.0, 18.0)
        set_rot("Cape_Top", 28.0, 0.0, 0.0); set_rot("Cape_Low", 28.0, 0.0, 0.0)
        key_all(22)
        reset_pose(); key_all(30)

    def anim_attack_spin() -> None:
        # Blistering 32-frame Alternating Right-Claw -> Left-Claw -> Twin-Cross Flurry with Tail Whip & Wing Gusts!
        reset_pose(); key_all(1)
        # f6: Coil Right-Claw
        reset_pose()
        set_loc("Hips", 0.0, 0.02, -0.03)
        set_rot("Hips", 0.0, 0.0, 12.0)
        set_rot("Spine", -14.0, 0.0, 28.0); set_rot("Chest", -12.0, 0.0, 24.0)
        set_rot("Head", 10.0, 0.0, -24.0)
        set_rot("UpperArm_R", -60.0, -24.0, 28.0); set_rot("LowerArm_R", -32.0, 0.0, 0.0); set_rot("Hand_R", -24.0, 0.0, 0.0)
        set_rot("UpperArm_L", 20.0, 0.0, -18.0); set_rot("LowerArm_L", -20.0, 0.0, 0.0)
        set_rot("Wing_L", -6.0, -24.0, 20.0); set_rot("Wing_R", -6.0, 24.0, -20.0)
        set_rot("Tail_1", 6.0, 0.0, 28.0); set_rot("Tail_2", 10.0, 0.0, 38.0)
        set_rot("Cape_Top", 16.0, 0.0, -14.0); set_rot("Cape_Low", 18.0, 0.0, -18.0)
        key_all(6)
        # f12: BLAST Right-Claw across Left while cocking Left-Claw!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.04)
        set_rot("Hips", 0.0, 0.0, -14.0)
        set_rot("Spine", 22.0, 0.0, -38.0); set_rot("Chest", 18.0, 0.0, -32.0)
        set_rot("Head", -16.0, 0.0, 36.0)
        set_rot("UpperArm_R", 64.0, 34.0, -28.0); set_rot("LowerArm_R", 18.0, 0.0, 0.0); set_rot("Hand_R", 34.0, 0.0, 0.0)
        set_rot("UpperArm_L", -56.0, 24.0, -26.0); set_rot("LowerArm_L", -30.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 22.0, 0.0, 0.0); set_rot("LowerLeg_L", -26.0, 0.0, 0.0)
        set_rot("Wing_L", 10.0, 28.0, -24.0); set_rot("Wing_R", 10.0, -28.0, 24.0)
        set_rot("Tail_1", -8.0, 0.0, -34.0); set_rot("Tail_2", -12.0, 0.0, -46.0)
        set_rot("Cape_Top", 34.0, 0.0, 20.0); set_rot("Cape_Low", 34.0, 0.0, 24.0)
        key_all(12)
        # f19: WHIP Left-Claw across Right — tail & cape snapping hard opposite!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.04)
        set_rot("Hips", 0.0, 0.0, 16.0)
        set_rot("Spine", 20.0, 0.0, 40.0); set_rot("Chest", 18.0, 0.0, 34.0)
        set_rot("Head", -16.0, 0.0, -38.0)
        set_rot("UpperArm_L", 66.0, -36.0, 30.0); set_rot("LowerArm_L", 18.0, 0.0, 0.0); set_rot("Hand_L", 34.0, 0.0, 0.0)
        set_rot("UpperArm_R", -48.0, -20.0, 24.0); set_rot("LowerArm_R", -26.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 24.0, 0.0, 0.0); set_rot("LowerLeg_R", -28.0, 0.0, 0.0)
        set_rot("Wing_L", 12.0, -30.0, 26.0); set_rot("Wing_R", 12.0, 30.0, -26.0)
        set_rot("Tail_1", -8.0, 0.0, 36.0); set_rot("Tail_2", -12.0, 0.0, 48.0)
        set_rot("Cape_Top", 36.0, 0.0, -22.0); set_rot("Cape_Low", 36.0, 0.0, -26.0)
        key_all(19)
        # f25: CRUSHING Twin-Cross Finisher with full wing gust!
        reset_pose()
        set_loc("Hips", 0.0, -0.08, -0.09)
        set_rot("Spine", 32.0, 0.0, 0.0); set_rot("Chest", 26.0, 0.0, 0.0)
        set_rot("Head", -24.0, 0.0, 0.0)
        set_rot("UpperArm_R", 68.0, 36.0, -30.0); set_rot("LowerArm_R", 16.0, 0.0, 0.0); set_rot("Hand_R", 34.0, 0.0, 0.0)
        set_rot("UpperArm_L", 68.0, -36.0, 30.0); set_rot("LowerArm_L", 16.0, 0.0, 0.0); set_rot("Hand_L", 34.0, 0.0, 0.0)
        set_rot("UpperLeg_L", 28.0, 0.0, 0.0); set_rot("LowerLeg_L", -36.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 22.0, 0.0, 0.0); set_rot("LowerLeg_R", -30.0, 0.0, 0.0)
        set_rot("Wing_L", 16.0, 36.0, -30.0); set_rot("Wing_R", 16.0, -36.0, 30.0)
        set_rot("Tail_1", -12.0, 0.0, -30.0); set_rot("Tail_2", -16.0, 0.0, -42.0)
        set_rot("Cape_Top", 48.0, 0.0, 0.0); set_rot("Cape_Low", 46.0, 0.0, 0.0)
        key_all(25)
        reset_pose(); key_all(32)

    def anim_skill() -> None:
        # Twin Conqueror's Haki Dragon Claw Cross-Slash with full bat-wing gust & tail counter-whip!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.04, 0.04)
        set_rot("Spine", -24.0, 0.0, 0.0); set_rot("Chest", -20.0, 0.0, 0.0)
        set_rot("Head", -14.0, 0.0, 0.0)
        set_rot("UpperArm_R", -70.0, -24.0, 32.0); set_rot("LowerArm_R", -34.0, 0.0, 0.0)
        set_rot("UpperArm_L", -70.0, 24.0, -32.0); set_rot("LowerArm_L", -34.0, 0.0, 0.0)
        set_rot("Wing_L", -8.0, -34.0, 28.0); set_rot("Wing_R", -8.0, 34.0, -28.0)
        set_rot("Tail_1", 12.0, 0.0, 28.0); set_rot("Tail_2", 18.0, 0.0, 38.0)
        key_all(9)
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.07)
        set_rot("Spine", 32.0, 0.0, 0.0); set_rot("Chest", 26.0, 0.0, 0.0)
        set_rot("Head", -24.0, 0.0, 0.0)
        set_rot("UpperArm_R", 62.0, 36.0, -30.0); set_rot("LowerArm_R", 16.0, 0.0, 0.0); set_rot("Hand_R", 32.0, 0.0, 0.0)
        set_rot("UpperArm_L", 62.0, -36.0, 30.0); set_rot("LowerArm_L", 16.0, 0.0, 0.0); set_rot("Hand_L", 32.0, 0.0, 0.0)
        set_rot("Cape_Top", 44.0, 0.0, 0.0); set_rot("Cape_Low", 42.0, 0.0, 0.0)
        set_rot("Wing_L", 14.0, 32.0, -26.0); set_rot("Wing_R", 14.0, -32.0, 26.0)
        set_rot("Tail_1", -10.0, 0.0, -32.0); set_rot("Tail_2", -14.0, 0.0, -44.0)
        key_all(17)
        reset_pose(); key_all(30)

    def anim_ultimate() -> None:
        # Níðhöggr Ragnarok Roar & Cataclysmic Storm Slam!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.02, 0.16)
        set_rot("Spine", -28.0, 0.0, 0.0); set_rot("Chest", -24.0, 0.0, 0.0); set_rot("Head", -26.0, 0.0, 0.0)
        set_rot("UpperArm_R", -82.0, -20.0, 32.0); set_rot("LowerArm_R", -28.0, 0.0, 0.0)
        set_rot("UpperArm_L", -82.0, 20.0, -32.0); set_rot("LowerArm_L", -28.0, 0.0, 0.0)
        set_rot("Wing_L", -12.0, -42.0, 36.0); set_rot("Wing_R", -12.0, 42.0, -36.0)
        set_rot("Cape_Top", 34.0, 0.0, 0.0); set_rot("Cape_Low", 38.0, 0.0, 0.0)
        set_rot("Tail_1", 16.0, 0.0, 36.0); set_rot("Tail_2", 22.0, 0.0, 48.0)
        key_all(13)
        reset_pose()
        set_loc("Hips", 0.0, -0.08, -0.08)
        set_rot("Spine", 36.0, 0.0, -22.0); set_rot("Chest", 28.0, 0.0, -18.0); set_rot("Head", -26.0, 0.0, 20.0)
        set_rot("UpperArm_R", 74.0, 28.0, -26.0); set_rot("LowerArm_R", 18.0, 0.0, 0.0); set_rot("Hand_R", 34.0, 0.0, 0.0)
        set_rot("UpperArm_L", 58.0, -22.0, 24.0); set_rot("LowerArm_L", 14.0, 0.0, 0.0); set_rot("Hand_L", 28.0, 0.0, 0.0)
        set_rot("Wing_L", 18.0, 38.0, -32.0); set_rot("Wing_R", 18.0, -38.0, 32.0)
        set_rot("Cape_Top", 50.0, 0.0, 14.0); set_rot("Cape_Low", 48.0, 0.0, 18.0)
        set_rot("Tail_1", -14.0, 0.0, -40.0); set_rot("Tail_2", -20.0, 0.0, -52.0)
        key_all(23)
        reset_pose(); key_all(38)

    def anim_dash() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.03)
        set_rot("Spine", 28.0, 0.0, 0.0); set_rot("Head", -22.0, 0.0, 0.0)
        set_rot("UpperArm_L", -38.0, 0.0, -18.0); set_rot("UpperArm_R", -38.0, 0.0, 18.0)
        set_rot("Cape_Top", 44.0, 0.0, 0.0); set_rot("Cape_Low", 38.0, 0.0, 0.0)
        set_rot("Wing_L", 14.0, 32.0, -26.0); set_rot("Wing_R", 14.0, -32.0, 26.0)
        set_rot("Tail_1", -18.0, 0.0, 0.0); set_rot("Tail_2", -14.0, 0.0, 0.0)
        key_all(9)
        reset_pose(); key_all(18)

    def anim_jump() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.0, 0.20)
        set_rot("UpperLeg_L", 30.0, 0.0, 0.0); set_rot("LowerLeg_L", -44.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 18.0, 0.0, 0.0); set_rot("LowerLeg_R", -30.0, 0.0, 0.0)
        set_rot("UpperArm_L", -36.0, 0.0, -24.0); set_rot("UpperArm_R", -42.0, 0.0, 22.0)
        set_rot("Wing_L", -12.0, -36.0, 30.0); set_rot("Wing_R", -12.0, 36.0, -30.0)
        set_rot("Tail_1", 10.0, 0.0, -16.0); set_rot("Tail_2", 16.0, 0.0, -24.0)
        set_rot("Cape_Top", 30.0, 0.0, 0.0)
        key_all(11)
        reset_pose(); key_all(22)

    def anim_guard() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.02, -0.04)
        set_rot("Spine", 12.0, 0.0, 14.0)
        set_rot("UpperArm_R", -44.0, 30.0, -22.0); set_rot("LowerArm_R", -42.0, 0.0, 0.0)
        set_rot("UpperArm_L", -42.0, -28.0, 22.0); set_rot("LowerArm_L", -38.0, 0.0, 0.0)
        set_rot("Wing_L", 16.0, -26.0, 30.0); set_rot("Wing_R", 16.0, 26.0, -30.0)
        set_rot("Tail_1", 6.0, 0.0, 18.0); set_rot("Tail_2", 10.0, 0.0, 24.0)
        key_all(10)
        reset_pose(); key_all(20)

    def anim_hit() -> None:
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.05, -0.03)
        set_rot("Spine", -24.0, 0.0, 12.0); set_rot("Head", -24.0, 0.0, -14.0)
        set_rot("UpperArm_L", -26.0, 0.0, -26.0); set_rot("UpperArm_R", -24.0, 0.0, 26.0)
        set_rot("Wing_L", -10.0, 22.0, -18.0); set_rot("Wing_R", -10.0, -22.0, 18.0)
        set_rot("Tail_1", -8.0, 0.0, -20.0)
        key_all(8)
        reset_pose(); key_all(18)

    for nm, fend, fn in (
        ("idle", 49, anim_idle),
        ("run", 25, anim_run),
        ("attack", 24, anim_attack),
        ("attack_rl", 24, anim_attack_rl),
        ("attack_up", 25, anim_attack_up),
        ("attack_slam", 30, anim_attack_slam),
        ("attack_spin", 32, anim_attack_spin),
        ("skill", 30, anim_skill),
        ("ultimate", 38, anim_ultimate),
        ("dash", 18, anim_dash),
        ("jump", 22, anim_jump),
        ("guard", 20, anim_guard),
        ("hit", 18, anim_hit),
    ):
        create_action(nm, fend, fn)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ============================================================================
# GLB EXPORT (JPEG QUALITY 92 FOR < 4.5 MB GAME-READY FOOTPRINT)
# ============================================================================

def export_game_glb(filepath: Path) -> None:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")

    supported = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    kwargs: dict[str, object] = {
        "filepath": str(filepath),
        "export_format": "GLB",
        "export_yup": True,
        "export_apply": False,
        "export_normals": True,
        "export_materials": "EXPORT",
        "export_skins": True,
        "export_animations": True,
        "export_animation_mode": "NLA_TRACKS",
        "export_nla_strips": True,
        "export_force_sampling": True,
        "export_reset_pose_bones": True,
        "export_image_format": "AUTO",
    }
    if "export_jpeg_quality" in supported:
        kwargs["export_jpeg_quality"] = 92
    if "export_image_quality" in supported:
        kwargs["export_image_quality"] = 92

    filtered_kwargs = {k: v for k, v in kwargs.items() if k in supported}
    bpy.ops.export_scene.gltf(**filtered_kwargs)


def apply_golden_jotun_variant_in_place(
    body_obj: bpy.types.Object,
    base_albedo_2k: np.ndarray,
    mats: dict[str, bpy.types.Material],
) -> None:
    """Swaps textures & material accents in-place to export Mythic Golden Jotun (`loki_golden_jotun.glb`)."""
    golden_body_arr = transform_body_albedo_to_golden_jotun(base_albedo_2k)
    golden_body_img = make_bpy_image_from_rgba("LokiGoldenJotun_Body_Albedo", golden_body_arr, colorspace="sRGB")

    body_mat = body_obj.data.materials[0]
    body_mat.name = "Loki_GoldenJotunBody_Mat"
    for nd in body_mat.node_tree.nodes:
        if nd.name == "BodyAlbedoTex":
            nd.image = golden_body_img
        elif nd.type == "BSDF_PRINCIPLED":
            nd.inputs["Metallic"].default_value = 0.24
            nd.inputs["Roughness"].default_value = 0.44

    golden_atlas_arr = generate_manga_parts_atlas_pixels("golden_jotun", size=1024)
    golden_atlas_img = make_bpy_image_from_rgba("LokiGoldenJotun_Parts_Atlas", golden_atlas_arr, colorspace="sRGB")

    for mat_key in ("cloth_fur", "dragon_scale", "claw_brass", "wing_mem"):
        m = mats[mat_key]
        for nd in m.node_tree.nodes:
            if nd.type == "TEX_IMAGE":
                nd.image = golden_atlas_img
            elif nd.type == "BSDF_PRINCIPLED" and mat_key == "dragon_scale":
                nd.inputs["Metallic"].default_value = 0.72
                nd.inputs["Roughness"].default_value = 0.28

    # Shift Haki lightning to radiant Golden Jotun Bifrost aura
    for m_key, col_hex, em_str in (
        ("haki_black", "#78350f", 2.4),
        ("haki_violet", "#f59e0b", 5.8),
        ("haki_gold", "#fef08a", 6.4),
    ):
        bsdf = next(nd for nd in mats[m_key].node_tree.nodes if nd.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = srgb_hex_to_linear(col_hex)
        bsdf.inputs["Emission Color"].default_value = srgb_hex_to_linear(col_hex)
        bsdf.inputs["Emission Strength"].default_value = em_str


# ============================================================================
# STEP 4: STUDIO CYCLES 6-PANEL CONTACT SHEET PREVIEW RENDERER
# ============================================================================

def setup_studio_cycles(res_x: int, res_y: int, samples: int = 18) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.use_denoising = False

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.05

    world = bpy.data.worlds.new("HybridStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.055, 0.065, 0.105, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    bm_fl = bmesh.new()
    bmesh.ops.create_circle(bm_fl, cap_ends=True, radius=6.0, segments=40)
    fl_mat = make_solid_material("StudioFloor", "#151a28", roughness=0.72, metallic=0.06)
    fl_obj = create_mesh_object("StudioFloor", bm_fl, fl_mat, smooth=True)
    fl_obj.location = (0.0, 0.0, -0.002)

    def add_light(name: str, loc: tuple[float, float, float], tgt: tuple[float, float, float], energy: float, sz: float, col: tuple[float, float, float]) -> None:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = sz
        ld.color = col
        lo = bpy.data.objects.new(name=name, object_data=ld)
        bpy.context.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("KeyLight", (-3.4, -3.8, 3.6), (0.0, 0.0, 1.45), 420.0, 2.2, (1.0, 0.97, 0.92))
    add_light("FillLight", (3.8, -3.2, 2.2), (0.0, 0.0, 1.35), 210.0, 3.0, (0.82, 0.90, 1.0))
    add_light("RimLight", (1.2, 4.2, 3.4), (0.0, 0.0, 1.55), 400.0, 2.4, (0.88, 0.80, 1.0))
    add_light("BackFill", (-2.8, 4.0, 2.2), (0.0, 0.0, 1.30), 240.0, 2.8, (0.86, 0.92, 1.0))


def render_cam_tile(cam_loc: tuple[float, float, float], target: tuple[float, float, float], lens: float, tmp_png: Path) -> np.ndarray:
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("TileCam")
    cam_data.lens = lens
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("TileCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    cam_obj.rotation_euler = (Vector(target) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    scene.render.filepath = str(tmp_png)
    bpy.ops.render.render(write_still=True)

    img = bpy.data.images.load(str(tmp_png), check_existing=False)
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((h, w, 4))
    bpy.data.images.remove(img)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data)
    return arr


def render_verification_contact_sheet() -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    tmp_tile = PREVIEW_DIR / "_tmp_loki_hybrid_tile.png"
    tile_w, tile_h = 640, 680

    # Import actual exported loki_hybrid.glb to verify real glTF round-trip fidelity!
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(OUT_HYBRID_GLB))
    setup_studio_cycles(tile_w, tile_h, samples=16)

    tgt_full = (0.05, 0.05, 1.36)
    t_front = render_cam_tile((0.05, -5.35, 1.48), tgt_full, 45.0, tmp_tile)
    t_threeq = render_cam_tile((-3.35, -4.25, 1.56), tgt_full, 45.0, tmp_tile)
    t_side = render_cam_tile((5.25, -0.15, 1.42), (0.0, 0.08, 1.32), 46.0, tmp_tile)
    t_back = render_cam_tile((0.05, 5.55, 1.52), (0.05, 0.15, 1.40), 45.0, tmp_tile)
    # Close-up framing BOTH the 3/4 mask visor glowing golden vertical-slit eyes AND the right clawed dragon gauntlet!
    t_closeup = render_cam_tile((-1.25, -1.92, 1.92), (-0.42, -0.22, 1.82), 54.0, tmp_tile)

    # Panel 6: Import exported loki_golden_jotun.glb to verify Mythic Golden Jotun variant!
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(OUT_GOLDEN_JOTUN_GLB))
    setup_studio_cycles(tile_w, tile_h, samples=16)
    t_golden = render_cam_tile((-3.20, -4.35, 1.54), tgt_full, 45.0, tmp_tile)

    if tmp_tile.exists():
        tmp_tile.unlink()

    grid = [[t_front, t_threeq, t_side], [t_back, t_closeup, t_golden]]
    border = 10
    full_w = 3 * tile_w + 4 * border
    full_h = 2 * tile_h + 3 * border
    canvas = np.zeros((full_h, full_w, 4), dtype=np.float32)
    canvas[:, :, 0], canvas[:, :, 1], canvas[:, :, 2], canvas[:, :, 3] = 0.08, 0.09, 0.14, 1.0

    for r in range(2):
        y0 = full_h - (r + 1) * (tile_h + border)
        for c in range(3):
            x0 = border + c * (tile_w + border)
            canvas[y0 : y0 + tile_h, x0 : x0 + tile_w, :] = grid[r][c]

    out_img = bpy.data.images.new("HybridContactSheet", width=full_w, height=full_h, alpha=True)
    out_img.pixels.foreach_set(canvas.ravel())
    out_img.filepath_raw = str(PREVIEW_CONTACT_SHEET)
    out_img.file_format = "PNG"
    out_img.save()
    bpy.data.images.remove(out_img)
    print(f"[TripoHybrid] Saved 6-panel Cycles contact sheet: {PREVIEW_CONTACT_SHEET}", flush=True)


# ============================================================================
# MAIN BUILD PIPELINE
# ============================================================================

def main() -> None:
    t_start = time.time()
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    renders_only = "--renders-only" in argv
    skip_renders = "--skip-renders" in argv

    if not renders_only:
        bpy.ops.wm.read_factory_settings(use_empty=True)

        # 1. Import, clean knee spike & tucked calf wedges, transform to standing scale, and UV-decimate
        body_obj, base_albedo_2k, _, _ = import_clean_and_decimate_tripo_body()

        # 2. Generate 1024x1024 Oda manga crosshatched UV atlas & PBR materials
        hybrid_atlas_arr = generate_manga_parts_atlas_pixels("hybrid", size=1024)
        hybrid_atlas_img = make_bpy_image_from_rgba("LokiHybrid_Parts_Atlas", hybrid_atlas_arr, colorspace="sRGB")
        mats = create_completion_materials(hybrid_atlas_img)

        # 3. Sculpt all missing Hybrid Zoan Níðhöggr anatomy
        all_meshes: list[bpy.types.Object] = [body_obj]
        all_meshes.extend(build_hybrid_clawed_hands_and_lightning(mats))
        all_meshes.extend(build_standing_legs_and_clawed_boots(mats))
        all_meshes.extend(build_glowing_serpent_eyes(mats))
        all_meshes.extend(build_nidhoggr_wings_and_tail(mats))

        total_tris = 0
        min_z = 999.0
        max_z = -999.0
        for mo in all_meshes:
            mo.data.calc_loop_triangles()
            total_tris += len(mo.data.loop_triangles)
            pts = np.empty(len(mo.data.vertices) * 3, dtype=np.float32)
            mo.data.vertices.foreach_get("co", pts)
            pts = pts.reshape((-1, 3))
            min_z = min(min_z, float(pts[:, 2].min()))
            max_z = max(max_z, float(pts[:, 2].max()))

        # 4. Build 25-bone LokiArmature, smooth continuous skinning weights, and 9 combat NLA clips
        arm_obj = build_25_bone_armature()
        assign_smooth_hybrid_weights(arm_obj, all_meshes)
        build_9_combat_nla_animations(arm_obj)

        # 5. Export Form 2: loki_hybrid.glb
        export_game_glb(OUT_HYBRID_GLB)
        mb_hybrid = OUT_HYBRID_GLB.stat().st_size / (1024.0 * 1024.0)
        print(
            f"[TripoHybrid] Exported {OUT_HYBRID_GLB} | tris={total_tris:,} | Z=[{min_z:.4f}, {max_z:.4f}] | size={mb_hybrid:.2f} MB",
            flush=True,
        )

        # 6. Transform in-place & export Mythic Golden Jotun outfit variant: loki_golden_jotun.glb
        apply_golden_jotun_variant_in_place(body_obj, base_albedo_2k, mats)
        export_game_glb(OUT_GOLDEN_JOTUN_GLB)
        mb_golden = OUT_GOLDEN_JOTUN_GLB.stat().st_size / (1024.0 * 1024.0)
        print(
            f"[TripoHybrid] Exported {OUT_GOLDEN_JOTUN_GLB} | tris={total_tris:,} | size={mb_golden:.2f} MB",
            flush=True,
        )

    # 7. Render Studio Cycles 6-view verification contact sheet
    if not skip_renders:
        render_verification_contact_sheet()
    print(f"[TripoHybrid] COMPLETE in {time.time() - t_start:.1f}s!", flush=True)


if __name__ == "__main__":
    main()
