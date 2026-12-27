#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Blender 4.2 Hybrid-Tripo Dragon Engineer
=====================================================================
Prince Loki — Form 3: Full Mythical Zoan Winged Black Dragon Níðhöggr
Input : /home/mhai/One piece game/public/tripo_aa7cd6d9-d7b3-4a35-b5e5-beef8f720de8.glb
Output: /home/mhai/One piece game/public/models/heroes/loki_dragon.glb
Preview: /home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/loki_tripo_dragon_preview.png

Coordinate Convention (matches all GRAND BATTLE GROUDS hero GLBs):
  - Forward : -Y in Blender  (+Z in glTF / Three.js)
  - Left    : +X in Blender  (+X in glTF / Three.js) -> Iconic Bandaged Ancient Giant Horn!
  - Right   : -X in Blender  (-X in glTF / Three.js)
  - Up      : +Z in Blender  (+Y in glTF / Three.js)
  - Ground  : Z = 0.000 (all 4 clawed dragon feet solidly planted on Z = 0.000)

Run headless:
  /home/mhai/.local/opt/blender/blender --background --factory-startup \
    --python "/home/mhai/One piece game/scripts/build_loki_tripo_dragon.py" -- --render-preview
"""

from __future__ import annotations

import math
import sys
import time
from collections import deque
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path("/home/mhai/One piece game")
INPUT_TRIPO_GLB = PROJECT_ROOT / "public/tripo_aa7cd6d9-d7b3-4a35-b5e5-beef8f720de8.glb"
OUTPUT_GLB = PROJECT_ROOT / "public/models/heroes/loki_dragon.glb"
PREVIEW_CONTACT_SHEET = Path(
    "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/loki_tripo_dragon_preview.png"
)

# Transform from raw rotated Tripo space (-Y Front, +X Left, +Z Up) into hero world space:
# Places chest at Z ≈ 1.45m–2.15m, head at Z ≈ 4.05m (horn tip ~4.98m), grounded on 4 legs at Z = 0.000.
TRIPO_SCALE = 4.20
TRIPO_OFFSET = Vector((0.0, -0.95, 2.92))

T0 = time.time()


def log(msg: str) -> None:
    print(f"[{time.time() - T0:6.1f}s] {msg}", flush=True)


# ---------------------------------------------------------------------------
# Math, Spline & Lofting Utilities
# ---------------------------------------------------------------------------
def smoothstep_np(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-8, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-8:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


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
            out.append(max(0.004, val))
    out.append(max(0.004, vals[-1]))
    return out


def compute_frames(
    points: list[Vector], up_hint: Vector = Vector((0.0, 0.0, 1.0))
) -> list[tuple[Vector, Vector, Vector]]:
    """
    Parallel-transport frames (tangent, right, up) along a 3D polyline.
    Guarantees u0 points dorsally (+Z when horizontal along +Y) without ever flipping upside-down
    even when the initial chest segment pitches steeply downward!
    """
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
    if abs(t0.dot(hint)) > 0.92:
        # When pitching down-and-back from upright chest into horizontal +Y spine, dorsal up tilts toward +Y/+Z!
        hint = Vector((0.0, 1.0, 0.25)).normalized()
    # Right vector = t0 x up_hint; Dorsal Up = right.cross(t0) ->Wait: (0,+1,0) x (0,0,+1) = (+1,0,0),
    # and (+1,0,0).cross((0,+1,0)) = (0,0,+1) (+Z UP)! Verify sign explicitly:
    r0 = t0.cross(hint)
    if r0.length < 1e-6:
        r0 = Vector((1.0, 0.0, 0.0))
    r0.normalize()
    u0 = r0.cross(t0).normalized()
    if u0.z < 0.0 and abs(t0.z) < 0.85:
        r0 = -r0
        u0 = -u0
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
    uv_u_scale: float = 1.0,
    uv_v_scale: float = 1.0,
    smooth: bool = True,
) -> tuple[list[list[bmesh.types.BMVert]], list[tuple[Vector, Vector, Vector]], list[float]]:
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
            u0 = (j / float(n_seg)) * uv_u_scale
            u1 = ((j + 1) / float(n_seg)) * uv_u_scale
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.smooth = smooth
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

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

    return rings, frames, arc


def make_dragon_body_profile(
    rx: float,
    rz: float,
    dorsal_keel: float = 0.16,
    ventral_flat: float = 0.22,
    flank_muscle: float = 0.08,
    n_seg: int = 20,
) -> list[tuple[float, float]]:
    prof: list[tuple[float, float]] = []
    for k in range(n_seg):
        theta = (k / float(n_seg)) * math.tau
        sx = math.sin(theta)
        cz = math.cos(theta)
        x = sx * rx
        z = cz * rz

        if cz > 0.50:
            peak = ((cz - 0.50) / 0.50) ** 1.5
            z += rz * dorsal_keel * peak
            x *= 1.0 - 0.18 * peak

        if abs(cz) < 0.45:
            mid = 1.0 - abs(cz) / 0.45
            x *= 1.0 + flank_muscle * mid

        if cz < -0.45:
            bot = ((-cz) - 0.45) / 0.55
            z += rz * ventral_flat * bot
            x *= 1.0 - 0.06 * bot

        prof.append((x, z))
    return prof


def make_limb_profile(
    rx: float,
    rz: float,
    muscle_ridge: float = 0.12,
    n_seg: int = 14,
) -> list[tuple[float, float]]:
    prof: list[tuple[float, float]] = []
    for k in range(n_seg):
        theta = (k / float(n_seg)) * math.tau
        sx = math.sin(theta)
        cz = math.cos(theta)
        facet = 1.0 + muscle_ridge * (0.55 * math.cos(2.0 * theta) + 0.30 * math.cos(3.0 * theta))
        prof.append((sx * rx * facet, cz * rz * facet))
    return prof


def add_curved_spike(
    bm: bmesh.types.BMesh,
    base_pos: Vector,
    forward_dir: Vector,
    up_dir: Vector,
    length: float,
    base_width: float,
    base_thick: float,
    sweep_back: float = 0.34,
    curve_side: float = 0.0,
    segs: int = 5,
    smooth: bool = False,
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
        taper = (1.0 - t) ** 0.76
        w = base_width * taper
        th = base_thick * taper
        rings.append(
            [
                bm.verts.new(pos + f_dir * (w * 0.56)),
                bm.verts.new(pos + r_dir * (th * 0.50)),
                bm.verts.new(pos - f_dir * (w * 0.44)),
                bm.verts.new(pos - r_dir * (th * 0.50)),
            ]
        )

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
            f.smooth = smooth
            f.loops[0][uv_layer].uv = (j * 0.25, v0)
            f.loops[1][uv_layer].uv = ((j + 1) * 0.25, v0)
            f.loops[2][uv_layer].uv = ((j + 1) * 0.25, v1)
            f.loops[3][uv_layer].uv = (j * 0.25, v1)

    for j in range(4):
        jn = (j + 1) % 4
        f = bm.faces.new((rings[-1][j], rings[-1][jn], v_tip))
        f.smooth = smooth
        f.loops[0][uv_layer].uv = (j * 0.25, 0.90)
        f.loops[1][uv_layer].uv = ((j + 1) * 0.25, 0.90)
        f.loops[2][uv_layer].uv = (0.50, 1.00)

    f_base = bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
    f_base.smooth = smooth
    for lp in f_base.loops:
        lp[uv_layer].uv = (0.50, 0.00)


def finalize_bmesh_object(
    bm: bmesh.types.BMesh,
    name: str,
    material: bpy.types.Material,
) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj


# ---------------------------------------------------------------------------
# Image Downscaling & Manga-Matched Procedural Texture Generation
# ---------------------------------------------------------------------------
def make_packed_image(
    name: str, rgba: np.ndarray, colorspace: str = "sRGB", alpha: bool = False
) -> bpy.types.Image:
    h, w, _ = rgba.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=alpha, float_buffer=False)
    img.colorspace_settings.name = colorspace
    flat = np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel()
    img.pixels.foreach_set(flat)
    img.pack()
    return img


def downscale_image_2x(
    src_img: bpy.types.Image, new_name: str, is_normal_map: bool = False
) -> tuple[bpy.types.Image, np.ndarray]:
    """Fast vectorized 2x2 box-filter downscale (4096 -> 2048) + normal re-normalization."""
    w, h = src_img.size
    pix = np.empty(w * h * 4, dtype=np.float32)
    src_img.pixels.foreach_get(pix)
    arr = pix.reshape((h, w, 4))
    nw, nh = w // 2, h // 2
    down = arr.reshape((nh, 2, nw, 2, 4)).mean(axis=(1, 3))

    if is_normal_map:
        nx = down[:, :, 0] * 2.0 - 1.0
        ny = down[:, :, 1] * 2.0 - 1.0
        nz = down[:, :, 2] * 2.0 - 1.0
        inv_l = 1.0 / np.maximum(1e-6, np.sqrt(nx * nx + ny * ny + nz * nz))
        down[:, :, 0] = (nx * inv_l) * 0.5 + 0.5
        down[:, :, 1] = (ny * inv_l) * 0.5 + 0.5
        down[:, :, 2] = (nz * inv_l) * 0.5 + 0.5

    down[:, :, 3] = 1.0
    cs = "Non-Color" if is_normal_map else "sRGB"
    new_img = make_packed_image(new_name, down, colorspace=cs, alpha=False)
    return new_img, down


def build_eye_flame_emissive_from_albedo(
    albedo_2k: np.ndarray,
    me: bpy.types.Mesh,
) -> bpy.types.Image:
    """
    Extracts an exact 1024x1024 golden-flame emissive map directly from Tripo's baked
    albedo ONLY within the UV islands of Níðhöggr's flaming golden eyes & brows!
    Preserves 100% of the crisp manga flame detail without adding z-fighting geometry.
    """
    # Downscale 2048 -> 1024 first
    alb_1k = albedo_2k.reshape((1024, 2, 1024, 2, 4)).mean(axis=(1, 3))
    r = alb_1k[:, :, 0]
    g = alb_1k[:, :, 1]
    b = alb_1k[:, :, 2]

    # Spatial UV mask from vertices located in the head/eye region
    n_verts = len(me.vertices)
    coords = np.empty(n_verts * 3, dtype=np.float32)
    me.vertices.foreach_get("co", coords)
    coords = coords.reshape((-1, 3))

    n_loops = len(me.loops)
    loop_vi = np.empty(n_loops, dtype=np.int32)
    me.loops.foreach_get("vertex_index", loop_vi)
    uv_data = np.empty(n_loops * 2, dtype=np.float32)
    me.uv_layers.active.data.foreach_get("uv", uv_data)
    uv_data = uv_data.reshape((-1, 2))

    # Head/eye bounding box in hero world coords: Y < -1.80, Z in [3.45, 4.35], |X| < 0.72
    l_co = coords[loop_vi]
    eye_region = (
        (l_co[:, 1] < -1.80)
        & (l_co[:, 2] > 3.45)
        & (l_co[:, 2] < 4.35)
        & (np.abs(l_co[:, 0]) < 0.72)
    )
    eye_uvs = uv_data[eye_region]

    uv_mask = np.zeros((1024, 1024), dtype=np.float32)
    if len(eye_uvs) > 0:
        ux = np.clip((eye_uvs[:, 0] % 1.0) * 1024, 0, 1023).astype(np.int32)
        uy = np.clip((eye_uvs[:, 1] % 1.0) * 1024, 0, 1023).astype(np.int32)
        # Splat 17x17 neighborhood around every head/eye UV loop
        for dy in range(-8, 9, 2):
            for dx in range(-8, 9, 2):
                uv_mask[np.clip(uy + dy, 0, 1023), np.clip(ux + dx, 0, 1023)] = 1.0

    # Golden/orange/white flame chroma mask
    warmth = np.clip((r - b - 0.28) / 0.26, 0.0, 1.0) * np.clip((g - 0.25) / 0.30, 0.0, 1.0)
    hot_core = np.clip((r - 0.82) / 0.15, 0.0, 1.0) * np.clip((g - 0.72) / 0.20, 0.0, 1.0)
    flame_mask = np.clip(np.maximum(warmth, hot_core), 0.0, 1.0) * uv_mask

    em = np.zeros((1024, 1024, 4), dtype=np.float32)
    em[:, :, 0] = r * flame_mask * 1.05
    em[:, :, 1] = g * flame_mask * 0.96
    em[:, :, 2] = b * flame_mask * 0.65
    em[:, :, 3] = 1.0
    return make_packed_image("Tex_Nidhoggr_EyeFlame_Emissive", em, colorspace="sRGB", alpha=False)


def generate_manga_dragon_textures() -> dict[str, bpy.types.Image]:
    """
    Generates 1024x1024 manga-inked procedural textures calibrated directly to the
    exact sampled sRGB percentiles of Tripo's Image_0:
      - Pitch-black hexagonal manga scales (#08080c ink grooves, #171820 scale face,
        #363844 crescent manga rim highlight & fine ink crosshatching)
      - Cream-ivory ribbed ventral belly plates (#d4cead face, #111012 crisp manga
        rib grooves, lateral shadow roll-off & fine manga hatch lines)
    """
    tex: dict[str, bpy.types.Image] = {}
    size = 1024
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)

    # --- 1. Manga-Inked Overlapping Hexagonal Obsidian Dragon Scales (1024x1024) ---
    nx, ny = 9.0, 11.0
    u = xx * nx
    v = yy * ny

    # Two staggered overlapping imbricated scale lattices (arch-shaped dragon scales!)
    def scale_cell(uu: np.ndarray, vv: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        fu = (uu % 1.0) - 0.5
        fv = (vv % 1.0) - 0.5
        # Rounded pointed arch dragon scale SDF
        arch_v = fv + 0.24 * (fu * fu * 2.2)
        dist = np.sqrt((fu * 1.16) ** 2 + (arch_v * 1.06) ** 2)
        return dist, fu, fv

    row0 = np.floor(v)
    d0, fu0, fv0 = scale_cell(u + 0.5 * (row0 % 2.0), v)
    row1 = np.floor(v + 0.5)
    d1, fu1, fv1 = scale_cell(u + 0.5 * ((row1 + 1.0) % 2.0), v + 0.5)

    choose0 = d0 <= d1
    d = np.where(choose0, d0, d1)
    fu = np.where(choose0, fu0, fu1)
    fv = np.where(choose0, fv0, fv1)

    # Bold manga ink outline groove at d ≈ 0.46..0.53
    ink_groove = np.clip((0.505 - d) / 0.072, 0.0, 1.0)
    # Crisp manga scale-rim crescent highlight right inside the lower-outer arch (d in [0.34, 0.44])
    rim_band = np.exp(-(((d - 0.395) / 0.045) ** 2)) * np.clip(0.60 - fv * 0.95, 0.0, 1.0)
    # Central longitudinal scale keel ridge
    keel = np.exp(-((fu / 0.11) ** 2)) * np.clip(1.0 - d * 2.1, 0.0, 1.0)
    # Fine diagonal manga ink crosshatching in upper shadow pocket of each scale
    hatch_wave = np.abs(np.sin((xx * nx * 5.0 + yy * ny * 3.0) * math.pi))
    hatch_lines = (1.0 - np.exp(-18.0 * hatch_wave * hatch_wave))
    upper_shadow = np.clip((fv + 0.10) / 0.45, 0.0, 1.0)
    hatch_mult = 1.0 - 0.32 * (1.0 - hatch_lines) * upper_shadow

    # Subtle organic scale-to-scale value variation
    mottle = 0.5 + 0.5 * np.sin(xx * math.tau * 3.0 + np.cos(yy * math.tau * 2.0))

    # Deep pitch-black manga scales (#0b0c12 body with #030306 ink grooves & #282b38 scale-rim highlights!)
    base_r = (0.044 + 0.010 * mottle + 0.118 * rim_band + 0.026 * keel) * hatch_mult
    base_g = (0.046 + 0.010 * mottle + 0.116 * rim_band + 0.025 * keel) * hatch_mult
    base_b = (0.064 + 0.014 * mottle + 0.142 * rim_band + 0.034 * keel) * hatch_mult

    sr = 0.010 * (1.0 - ink_groove) + base_r * ink_groove
    sg = 0.010 * (1.0 - ink_groove) + base_g * ink_groove
    sb = 0.016 * (1.0 - ink_groove) + base_b * ink_groove
    sa = np.ones_like(sr)
    tex["scales_albedo"] = make_packed_image(
        "Tex_Nidhoggr_MangaScales_Albedo", np.stack([sr, sg, sb, sa], axis=-1), "sRGB", alpha=False
    )

    scale_height = ink_groove * (0.65 + 0.22 * keel + 0.13 * (1.0 - d))
    gx = (np.roll(scale_height, -1, axis=1) - np.roll(scale_height, 1, axis=1)) * 2.6
    gy = (np.roll(scale_height, -1, axis=0) - np.roll(scale_height, 1, axis=0)) * 2.6
    nz = np.ones_like(gx)
    inv_l = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    tex["scales_normal"] = make_packed_image(
        "Tex_Nidhoggr_MangaScales_Normal",
        np.stack([(-gx * inv_l) * 0.5 + 0.5, (-gy * inv_l) * 0.5 + 0.5, (nz * inv_l) * 0.5 + 0.5, sa], axis=-1),
        "Non-Color",
        alpha=False,
    )

    # --- 2. Manga-Inked Cream-Ivory Ribbed Ventral Belly Plates (1024x1024) ---
    # U in [0, 1] spans left-to-right across the belly; V tiles along the belly ribs!
    n_ribs = 12.0
    cx = (xx - 0.5) * 2.0  # -1 at lateral edges, 0 at belly centerline
    # Slight natural upward arch of each horizontal belly rib plate
    v_rib = yy * n_ribs - 0.28 * (cx * cx)
    f_rib = v_rib % 1.0

    # Crisp dark manga ink groove between consecutive belly plates
    dist_groove = np.minimum(f_rib, 1.0 - f_rib)
    rib_ink = np.clip((dist_groove - 0.030) / 0.035, 0.0, 1.0)

    # Plate convex cushion shading + lateral manga crosshatch shading toward black scales
    plate_arch = np.sin(np.clip(f_rib, 0.0, 1.0) * math.pi) ** 0.45
    side_shade = 1.0 - 0.26 * (np.abs(cx) ** 1.85)

    # Authentic manga fine ink hatch strokes near rib creases and lateral flanks!
    stroke_freq = np.abs(np.sin((xx * 92.0 + 0.35 * np.sin(yy * n_ribs * math.tau)) * math.pi))
    stroke_line = 1.0 - np.exp(-22.0 * stroke_freq * stroke_freq)
    hatch_zone = (
        np.clip((0.18 - f_rib) / 0.18, 0.0, 1.0) * (0.35 + 0.65 * np.abs(cx))
        + 0.65 * np.clip((np.abs(cx) - 0.58) / 0.36, 0.0, 1.0)
    )
    manga_hatch = 1.0 - 0.42 * np.clip(hatch_zone, 0.0, 1.0) * (1.0 - stroke_line)

    # Crisp dark manga border line along left/right outer rim of ventral plates (|cx| > 0.93)
    outer_border = np.clip((0.955 - np.abs(cx)) / 0.035, 0.0, 1.0)
    total_ink = rib_ink * outer_border

    # Calibrated directly to Tripo cream chest sRGB median (0.833, 0.810, 0.678) & p95 (0.859, 0.835, 0.714)
    cream_lvl = (0.91 + 0.11 * plate_arch) * side_shade * manga_hatch
    br = 0.045 * (1.0 - total_ink) + np.clip(0.832 * cream_lvl, 0.0, 0.90) * total_ink
    bg = 0.042 * (1.0 - total_ink) + np.clip(0.806 * cream_lvl, 0.0, 0.88) * total_ink
    bb = 0.040 * (1.0 - total_ink) + np.clip(0.678 * cream_lvl, 0.0, 0.76) * total_ink
    tex["belly_albedo"] = make_packed_image(
        "Tex_Nidhoggr_MangaBelly_Albedo", np.stack([br, bg, bb, sa], axis=-1), "sRGB", alpha=False
    )

    belly_h = total_ink * (0.55 + 0.45 * plate_arch)
    bgx = (np.roll(belly_h, -1, axis=1) - np.roll(belly_h, 1, axis=1)) * 2.2
    bgy = (np.roll(belly_h, -1, axis=0) - np.roll(belly_h, 1, axis=0)) * 2.4
    bnz = np.ones_like(bgx)
    binv = 1.0 / np.sqrt(bgx * bgx + bgy * bgy + bnz * bnz)
    tex["belly_normal"] = make_packed_image(
        "Tex_Nidhoggr_MangaBelly_Normal",
        np.stack([(-bgx * binv) * 0.5 + 0.5, (-bgy * binv) * 0.5 + 0.5, (bnz * binv) * 0.5 + 0.5, sa], axis=-1),
        "Non-Color",
        alpha=False,
    )

    return tex


def build_completed_materials(tex: dict[str, bpy.types.Image]) -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {}

    def make_mat(
        name: str,
        base_color: tuple[float, float, float, float],
        roughness: float = 0.64,
        metallic: float = 0.04,
        albedo_img: bpy.types.Image | None = None,
        normal_img: bpy.types.Image | None = None,
        normal_strength: float = 0.62,
        double_sided: bool = False,
    ) -> bpy.types.Material:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = not double_sided
        nt = mat.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (420, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (100, 0)
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.32

        if albedo_img:
            img_n = nt.nodes.new("ShaderNodeTexImage")
            img_n.location = (-260, 160)
            img_n.image = albedo_img
            nt.links.new(img_n.outputs["Color"], bsdf.inputs["Base Color"])

        if normal_img:
            n_tex = nt.nodes.new("ShaderNodeTexImage")
            n_tex.location = (-320, -180)
            n_tex.image = normal_img
            n_map = nt.nodes.new("ShaderNodeNormalMap")
            n_map.location = (-60, -180)
            n_map.inputs["Strength"].default_value = normal_strength
            nt.links.new(n_tex.outputs["Color"], n_map.inputs["Color"])
            nt.links.new(n_map.outputs["Normal"], bsdf.inputs["Normal"])

        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    mats["scales"] = make_mat(
        "Nidhoggr_CompletedScales",
        (0.08, 0.08, 0.10, 1.0),
        roughness=0.64,
        metallic=0.04,
        albedo_img=tex["scales_albedo"],
        normal_img=tex["scales_normal"],
        normal_strength=0.68,
    )
    mats["belly"] = make_mat(
        "Nidhoggr_CompletedCreamBelly",
        (0.83, 0.80, 0.68, 1.0),
        roughness=0.66,
        metallic=0.02,
        albedo_img=tex["belly_albedo"],
        normal_img=tex["belly_normal"],
        normal_strength=0.55,
    )
    mats["obsidian_spikes"] = make_mat(
        "Nidhoggr_ObsidianSpikes",
        (0.018, 0.019, 0.026, 1.0),
        roughness=0.46,
        metallic=0.12,
    )
    mats["talons"] = make_mat(
        "Nidhoggr_RazorTalons",
        (0.14, 0.14, 0.18, 1.0),
        roughness=0.28,
        metallic=0.18,
    )
    return mats


# ---------------------------------------------------------------------------
# Step 1: Import, Align, Clean Cloud Puffs & Specks, Flare Wings, Decimate
# ---------------------------------------------------------------------------
def tuck_tripo_left_shoulder_overhang(tripo_obj: bpy.types.Object) -> None:
    """
    Smoothly tucks the slight asymmetrical +X lower-pectoral overhang on Tripo's chest
    (left over from the 2D portrait perspective) so both +X and -X shoulders blend 100%
    symmetrically and seamlessly into the sculpted muscular dragon forelegs.
    """
    me = tripo_obj.data
    nv = len(me.vertices)
    co = np.empty(nv * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    pts = co.reshape((-1, 3))

    vx = pts[:, 0]
    vy = pts[:, 1]
    vz = pts[:, 2]
    # Region strictly below left wing root (Z < 2.24), on +X pectoral cuff (X in [0.60, 1.08], Y in [-1.95, -0.82])
    w_z = 1.0 - smoothstep_np(1.62, 2.24, vz)
    w_y = smoothstep_np(-1.95, -1.68, vy) * (1.0 - smoothstep_np(-1.02, -0.78, vy))
    w_x = smoothstep_np(0.58, 0.76, vx) * (1.0 - smoothstep_np(1.02, 1.16, vx))
    w = w_z * w_y * w_x
    if np.any(w > 1e-4):
        excess_x = np.maximum(0.0, vx - 0.68)
        pts[:, 0] = vx - excess_x * 0.58 * w
        # Also pull the very bottom cuff edge gently inward/upward by 2cm to kiss the deltoid
        cuff_bot = 1.0 - smoothstep_np(1.52, 1.74, vz)
        pts[:, 0] -= 0.05 * w * cuff_bot
        me.vertices.foreach_set("co", pts.astype(np.float32).ravel())
        me.update()
def import_clean_and_prepare_tripo() -> bpy.types.Object:
    cache_path: Path | None = None
    for idx_arg, arg in enumerate(sys.argv):
        if arg == "--tripo-cache" and idx_arg + 1 < len(sys.argv):
            cache_path = Path(sys.argv[idx_arg + 1])

    if cache_path and cache_path.exists():
        log(f"Loading cached cleaned/decimated Tripo upper dragon from {cache_path}...")
        with bpy.data.libraries.load(str(cache_path), link=False) as (data_from, data_to):
            if "Nidhoggr_TripoUpper" in data_from.objects:
                data_to.objects = ["Nidhoggr_TripoUpper"]
        if data_to.objects and data_to.objects[0] is not None:
            cached_obj = data_to.objects[0]
            bpy.context.scene.collection.objects.link(cached_obj)
            tuck_tripo_left_shoulder_overhang(cached_obj)
            log(
                f"Loaded cached Tripo upper dragon: verts={len(cached_obj.data.vertices)} "
                f"tris={len(cached_obj.data.polygons)}"
            )
            return cached_obj

    log(f"Importing Tripo dragon GLB: {INPUT_TRIPO_GLB}")
    bpy.ops.import_scene.gltf(filepath=str(INPUT_TRIPO_GLB))

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("No mesh found in Tripo dragon GLB!")
    tripo_obj = meshes[0]
    tripo_obj.name = "Nidhoggr_TripoUpper"

    # Remove any non-mesh empties/Nodes imported around the mesh after baking world transform
    bpy.context.view_layer.objects.active = tripo_obj
    for o in bpy.data.objects:
        o.select_set(False)
    tripo_obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    for o in list(bpy.data.objects):
        if o != tripo_obj:
            bpy.data.objects.remove(o, do_unlink=True)

    # Rotate -90° around +Z so Níðhöggr faces -Y Front, +X Anatomical Left, +Z Up
    tripo_obj.data.transform(Matrix.Rotation(-math.pi / 2.0, 4, "Z"))
    tripo_obj.data.update()

    log(f"Raw rotated Tripo mesh: verts={len(tripo_obj.data.vertices)} tris={len(tripo_obj.data.polygons)}")

    # Pure vectorized NumPy trim + wing flare + hero-space transform + C foreach_set mesh rebuild (< 0.8s!)
    # Avoids constructing a multi-million-vertex Python BMesh before C++ DECIMATE!
    me_raw = tripo_obj.data
    old_mats = list(me_raw.materials)
    n_raw_v = len(me_raw.vertices)
    n_raw_loops = len(me_raw.loops)

    raw_co = np.empty(n_raw_v * 3, dtype=np.float32)
    me_raw.vertices.foreach_get("co", raw_co)
    raw_co = raw_co.reshape((-1, 3))

    raw_lvi = np.empty(n_raw_loops, dtype=np.int32)
    me_raw.loops.foreach_get("vertex_index", raw_lvi)
    tris = raw_lvi.reshape((-1, 3))

    raw_uv = np.empty(n_raw_loops * 2, dtype=np.float32)
    me_raw.uv_layers.active.data.foreach_get("uv", raw_uv)
    tri_uvs = raw_uv.reshape((-1, 3, 2))

    rx_a = raw_co[:, 0]
    ry_a = raw_co[:, 1]
    rz_a = raw_co[:, 2]

    # 1) Floating black lightning/ink speck next to inner left wing (+X side, audited in 3D Island 1)
    wing_speck = (
        (rx_a > 0.266) & (rx_a < 0.324)
        & (ry_a > -0.036) & (ry_a < -0.008)
        & (rz_a > 0.136) & (rz_a < 0.308)
    )
    # 2) Crooked rear rump/tail-stump carrying the two pale white/grey cloud puffs (0% wing/mane/neck/chest)
    #    plus asymmetrical +X lower-rear flank stub below the left wing (z < -0.175, x > 0.162, y > -0.045)
    rear_cloud_rump = ((rz_a < -0.112) & (ry_a > 0.062)) | (
        (rz_a < -0.175) & (rx_a > 0.162) & (ry_a > -0.045)
    )
    # 3) Symmetrical bottom cloud-crop cap & uneven foreleg stump ends
    z_cut_arr = -0.348 + 1.45 * (rx_a * rx_a) + 0.52 * np.maximum(0.0, ry_a + 0.08)
    bottom_crop_cap = (ry_a <= 0.065) & (rz_a < z_cut_arr)

    del_mask = wing_speck | rear_cloud_rump | bottom_crop_cap
    keep_f = ~(del_mask[tris[:, 0]] | del_mask[tris[:, 1]] | del_mask[tris[:, 2]])
    kept_tris = tris[keep_f]
    kept_uvs = tri_uvs[keep_f]

    # Weld coincident UV-seam vertices in 3D BEFORE DECIMATE via fast NumPy quantization (~1.0s!)
    # Loops retain their exact distinct per-corner UVs while sharing welded 3D vertices, so
    # DECIMATE(delimit={'UV'}) preserves 100% ofhorns, bandage, flaming eyes, tongue & throat as ONE manifold!
    used_v = np.zeros(n_raw_v, dtype=bool)
    used_v[kept_tris.ravel()] = True
    used_coords = raw_co[used_v]
    old_to_used = np.full(n_raw_v, -1, dtype=np.int32)
    old_to_used[used_v] = np.arange(len(used_coords), dtype=np.int32)

    q_used = np.round(used_coords * 100000.0).astype(np.int64)
    q_uview = np.ascontiguousarray(q_used).view(np.dtype((np.void, q_used.dtype.itemsize * 3))).ravel()
    _, uniq_idx, weld_inv = np.unique(q_uview, return_index=True, return_inverse=True)
    new_coords = used_coords[uniq_idx].copy()
    remapped_tri_v = weld_inv[old_to_used[kept_tris]]
    # Drop any degenerate triangles created by seam welding
    non_deg = (
        (remapped_tri_v[:, 0] != remapped_tri_v[:, 1])
        & (remapped_tri_v[:, 1] != remapped_tri_v[:, 2])
        & (remapped_tri_v[:, 2] != remapped_tri_v[:, 0])
    )
    remapped_loops = remapped_tri_v[non_deg].ravel()
    kept_uvs = kept_uvs[non_deg]

    log(
        f"Vectorized trim & 3D seam weld complete: welded verts={len(new_coords)} "
        f"(from {n_raw_v}), kept tris={int(non_deg.sum())} (removed {len(tris) - int(non_deg.sum())})"
    )

    # Smoothly flare the outer bat wings in vectorized NumPy into a majestic ~5.0m dragon wingspan
    vx = new_coords[:, 0]
    vy = new_coords[:, 1]
    vz = new_coords[:, 2]
    ax = np.abs(vx)
    wing_cand = (ax > 0.145) & (vy > -0.24)
    if np.any(wing_cand):
        w_head_guard = smoothstep_np(-0.24, -0.14, vy)
        horn_box = (vz > 0.23) & (vy < -0.13) & (ax < 0.29)
        w_horn_guard = np.where(
            horn_box,
            smoothstep_np(0.24, 0.30, ax) * smoothstep_np(-0.20, -0.11, vy),
            1.0,
        )
        w_wing = np.where(wing_cand, w_head_guard * w_horn_guard * smoothstep_np(0.145, 0.23, ax), 0.0)
        sgn = np.where(vx >= 0.0, 1.0, -1.0)
        excess = np.maximum(0.0, ax - 0.145)
        new_coords[:, 0] = vx + sgn * (excess * 0.62 * w_wing)
        new_coords[:, 1] = vy + (excess * 0.20 * w_wing)
        new_coords[:, 2] = vz + (excess * 0.10 * w_wing)

    # Transform into final hero world coordinates
    new_coords[:, 0] = new_coords[:, 0] * TRIPO_SCALE + TRIPO_OFFSET.x
    new_coords[:, 1] = new_coords[:, 1] * TRIPO_SCALE + TRIPO_OFFSET.y
    new_coords[:, 2] = new_coords[:, 2] * TRIPO_SCALE + TRIPO_OFFSET.z

    n_vk = len(new_coords)
    n_fk = len(kept_uvs)
    n_lk = n_fk * 3

    new_me = bpy.data.meshes.new("Nidhoggr_TripoUpper_trimmed")
    new_me.vertices.add(n_vk)
    new_me.vertices.foreach_set("co", new_coords.astype(np.float32).ravel())
    new_me.loops.add(n_lk)
    new_me.loops.foreach_set("vertex_index", remapped_loops.astype(np.int32))
    new_me.polygons.add(n_fk)
    new_me.polygons.foreach_set("loop_start", np.arange(0, n_lk, 3, dtype=np.int32))
    new_me.polygons.foreach_set("loop_total", np.full(n_fk, 3, dtype=np.int32))
    new_me.polygons.foreach_set("use_smooth", np.ones(n_fk, dtype=bool))
    uv_layer_new = new_me.uv_layers.new(name="UVMap")
    uv_layer_new.data.foreach_set("uv", kept_uvs.astype(np.float32).ravel())
    for mat in old_mats:
        new_me.materials.append(mat)
    new_me.update(calc_edges=True)

    tripo_obj.data = new_me
    bpy.data.meshes.remove(me_raw)

    n_pre_dec = len(tripo_obj.data.polygons)
    target_tris = 25800
    dec_ratio = min(1.0, target_tris / float(max(1, n_pre_dec)))
    log(f"Applying UV-preserving DECIMATE: {n_pre_dec} -> ~{target_tris} tris (ratio={dec_ratio:.5f})...")
    dec = tripo_obj.modifiers.new("UVDecimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = dec_ratio
    dec.delimit = {"UV"}
    bpy.context.view_layer.objects.active = tripo_obj
    bpy.ops.object.modifier_apply(modifier=dec.name)

    # Post-decimation connected-component check: because 3D seams were welded BEFORE DECIMATE,
    # the entire dragon (including horns, bandage, eyes, fangs, tongue, throat & wings!) is ONE connected
    # component (~15k+ verts), and only tiny trim-border crumbs (< 40 verts) are disconnected!
    bm_clean = bmesh.new()
    bm_clean.from_mesh(tripo_obj.data)
    bm_clean.verts.ensure_lookup_table()
    vis_c = bytearray(len(bm_clean.verts))
    comps_c: list[list[bmesh.types.BMVert]] = []
    for idx_c in range(len(bm_clean.verts)):
        if vis_c[idx_c]:
            continue
        cc: list[bmesh.types.BMVert] = []
        qc = deque([bm_clean.verts[idx_c]])
        vis_c[idx_c] = 1
        while qc:
            vc = qc.popleft()
            cc.append(vc)
            for ec in vc.link_edges:
                ovc = ec.other_vert(vc)
                if not vis_c[ovc.index]:
                    vis_c[ovc.index] = 1
                    qc.append(ovc)
        comps_c.append(cc)
    comps_c.sort(key=len, reverse=True)
    log(
        f"Post-decimation welded components: total={len(comps_c)}, "
        f"top3={[len(c) for c in comps_c[:3]]}"
    )
    shards = [vc for cc in comps_c[1:] if len(cc) < 45 for vc in cc]
    if shards:
        log(f"Removed {len(shards)} tiny trim-border crumb verts.")
        bmesh.ops.delete(bm_clean, geom=shards, context="VERTS")
    bmesh.ops.recalc_face_normals(bm_clean, faces=bm_clean.faces)
    bm_clean.to_mesh(tripo_obj.data)
    bm_clean.free()
    tripo_obj.data.update()
    log(
        f"Decimated & welded Tripo upper dragon: verts={len(tripo_obj.data.vertices)} "
        f"tris={len(tripo_obj.data.polygons)}"
    )

    # Downscale Image_0 & Image_1 from 4096x4096 -> 2048x2048, build eye-flame emissive mask,
    # and match Principled BSDF roughness/metallic to our completed manga body shaders!
    old_img0 = bpy.data.images.get("Image_0")
    old_img1 = bpy.data.images.get("Image_1")
    albedo_2k = None
    new_img0 = None
    new_img1 = None
    if old_img0:
        log("Downscaling Image_0 (4096 -> 2048 sRGB)...")
        new_img0, albedo_2k = downscale_image_2x(old_img0, "Tex_Nidhoggr_TripoAlbedo_2K", is_normal_map=False)
    if old_img1:
        log("Downscaling Image_1 (4096 -> 2048 Non-Color Normal)...")
        new_img1, _ = downscale_image_2x(old_img1, "Tex_Nidhoggr_TripoNormal_2K", is_normal_map=True)

    eye_emissive_img = None
    if albedo_2k is not None:
        log("Extracting precision golden-flame eye emissive mask...")
        eye_emissive_img = build_eye_flame_emissive_from_albedo(albedo_2k, tripo_obj.data)

    for mat in tripo_obj.data.materials:
        if not (mat and mat.use_nodes):
            continue
        mat.name = "Nidhoggr_TripoUpper_Mat"
        mat.use_backface_culling = False
        nt = mat.node_tree
        bsdf = None
        for n in nt.nodes:
            if n.type == "BSDF_PRINCIPLED":
                bsdf = n
            elif n.type == "TEX_IMAGE" and n.image:
                if old_img0 and n.image == old_img0 and new_img0:
                    n.image = new_img0
                elif old_img1 and n.image == old_img1 and new_img1:
                    n.image = new_img1
        if bsdf:
            bsdf.inputs["Roughness"].default_value = 0.64
            bsdf.inputs["Metallic"].default_value = 0.04
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.32
            if eye_emissive_img:
                em_node = nt.nodes.new("ShaderNodeTexImage")
                em_node.location = (-340, -420)
                em_node.image = eye_emissive_img
                nt.links.new(em_node.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = 1.45

    # Purge unused 4096x4096 raw images so ONLY the 2048x2048 maps get exported into the GLB!
    if old_img0 and old_img0.users == 0:
        bpy.data.images.remove(old_img0)
    if old_img1 and old_img1.users == 0:
        bpy.data.images.remove(old_img1)

    # Verify zero rear pale cloud pixels remain
    if new_img0 is not None:
        me = tripo_obj.data
        nv = len(me.vertices)
        co = np.empty(nv * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        co = co.reshape((-1, 3))
        rear_low = (co[:, 1] > (-0.95 + 4.20 * 0.08)) & (co[:, 2] < (2.92 - 4.20 * 0.11))
        log(f"Post-trim verification: remaining rear-rump vertices = {int(rear_low.sum())} (target: 0)")

    if cache_path and not cache_path.exists():
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(cache_path), copy=True)
        log(f"Saved cleaned/decimated Tripo upper dragon cache -> {cache_path}")

    tuck_tripo_left_shoulder_overhang(tripo_obj)
    return tripo_obj


# ---------------------------------------------------------------------------
# Step 2: Sculpt Full Mythical Winged Dragon Body, Cream Belly, Dorsal Crest,
#         Barbed Tail Spade, and 4 Muscular Taloned Dragon Limbs (Z = 0.000)
# ---------------------------------------------------------------------------
# Spine spline originates tucked slightly inside Tripo's trimmed lower chest cavity,
# passes flush across the Tripo chest/back rim, arches over muscular ribcage & pelvis,
# and sweeps out into a sinuous S-curved Níðhöggr whip tail!
BODY_CTRL_PTS = [
    Vector((0.01, -1.34, 2.38)),  # 0: Tucked cleanly inside Tripo upright upper chest cavity
    Vector((0.01, -1.20, 2.04)),  # 1: Flush 40°-tilted withers/chest saddle across Tripo rim!
    Vector((0.00, -0.80, 1.88)),  # 2: Muscular draconic shoulder-withers & deep thoracic ribcage
    Vector((0.00, -0.24, 1.84)),  # 3: Powerful arched dragon mid-back
    Vector((0.00, +0.44, 1.78)),  # 4: Athletic tapered dragon waist
    Vector((0.00, +1.18, 1.80)),  # 5: Broad muscular pelvic haunches
    Vector((0.04, +1.78, 1.56)),  # 6: Muscular tail base
    Vector((0.34, +2.56, 1.18)),  # 7: S-tail right sweep
    Vector((0.18, +3.48, 1.02)),  # 8: Low sweeping tail coil
    Vector((-0.34, +4.34, 1.34)), # 9: S-tail left whip rise
    Vector((-0.44, +4.96, 1.88)), # 10: Raised cobra-whip curl
    Vector((-0.14, +5.28, 2.34)), # 11: Barbed Níðhöggr tail spade anchor
]
BODY_RX = [0.56, 0.74, 0.79, 0.74, 0.59, 0.70, 0.48, 0.34, 0.24, 0.165, 0.105, 0.052]
BODY_RZ = [0.52, 0.66, 0.72, 0.67, 0.56, 0.62, 0.45, 0.33, 0.24, 0.168, 0.108, 0.054]


def build_completed_dragon_torso_and_tail(mats: dict[str, bpy.types.Material]):
    pts = sample_spline(BODY_CTRL_PTS, samples_per_seg=4)
    rxs = sample_scalar_spline(BODY_RX, samples_per_seg=4)
    rzs = sample_scalar_spline(BODY_RZ, samples_per_seg=4)
    n_pts = len(pts)

    # 1. Main Muscular Obsidian-Scaled Mid/Hind Torso + Sweeping S-Tail
    bm_body = bmesh.new()
    profs = []
    for i, (rx, rz) in enumerate(zip(rxs, rzs)):
        t = i / float(n_pts - 1)
        keel = 0.15 if t < 0.55 else 0.22
        vflat = 0.22 if t < 0.55 else 0.14
        flank = 0.08 if 0.10 < t < 0.55 else 0.04
        profs.append(
            make_dragon_body_profile(rx, rz, dorsal_keel=keel, ventral_flat=vflat, flank_muscle=flank, n_seg=20)
        )

    _, frames, arc = add_lofted_tube(
        bm_body,
        pts,
        profs,
        up_hint=Vector((0.0, 0.0, 1.0)),
        cap_start=True,
        cap_end=True,
        uv_u_scale=2.4,
        uv_v_scale=5.2,
        smooth=True,
    )
    body_obj = finalize_bmesh_object(bm_body, "Nidhoggr_CompletedTorsoTail", mats["scales"])

    # 2. Continuous Cream-Ivory Ribbed Ventral Belly Plates!
    # Starts right at the bottom-front edge of Tripo's cream ribbed chest (Y ≈ -1.89, Z ≈ 1.44)
    # and sweeps continuously along the underside of the chest, belly, pelvis, and lower tail!
    bm_belly = bmesh.new()
    uv_belly = ensure_uv_layer(bm_belly)

    # Build a dedicated ventral centerline + right/up vectors from the front Tripo chest lip back along the underside
    belly_anchors: list[tuple[Vector, Vector, Vector, float]] = [
        # (center, right_dir, outward_normal, half_width)
        (Vector((0.00, -1.85, 1.56)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -0.82, -0.57)).normalized(), 0.46),
        (Vector((0.00, -1.86, 1.42)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -0.56, -0.83)).normalized(), 0.51),
        (Vector((0.00, -1.56, 1.24)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -0.28, -0.96)).normalized(), 0.52),
        (Vector((0.00, -1.16, 1.17)), Vector((1.0, 0.0, 0.0)), Vector((0.0, -0.10, -0.99)).normalized(), 0.52),
    ]
    # Append underside stations from the main body spline (i = 8 .. 37, i.e., lower chest -> mid-tail!)
    for i in range(8, min(n_pts - 8, 38)):
        t = i / float(n_pts - 1)
        pt = pts[i]
        tang, right, up = frames[i]
        rx, rz = rxs[i], rzs[i]
        # Taper width naturally along belly and under-tail
        taper = 1.0 - smoothstep(0.46, 0.80, t) * 0.78
        hw = max(0.058, rx * 0.66 * taper)
        # Proud segmented dragon ventral scute band clearly readable in both front & side profile!
        v_depth = rz * (0.87 if t < 0.55 else 0.90)
        c_pos = pt - up * v_depth
        out_n = (-up).normalized()
        belly_anchors.append((c_pos, right.normalized(), out_n, hw))

    n_b = len(belly_anchors)
    n_u = 10  # cross-belly subdivisions for smooth cylindrical belly wrap
    b_rings_top: list[list[bmesh.types.BMVert]] = []
    b_rings_bot: list[list[bmesh.types.BMVert]] = []
    b_arc = [0.0]
    for i in range(1, n_b):
        b_arc.append(b_arc[-1] + (belly_anchors[i][0] - belly_anchors[i - 1][0]).length)
    b_total = max(1e-5, b_arc[-1])
    # ~12 ribs per 1.0 V tile -> ~0.165m per rib plate (matches Tripo's chest rib spacing 1:1!)
    v_tile_total = b_total / (12.0 * 0.165)

    for c_pos, r_dir, out_n, hw in belly_anchors:
        in_up = -out_n
        row_top: list[bmesh.types.BMVert] = []
        row_bot: list[bmesh.types.BMVert] = []
        for iu in range(n_u + 1):
            u_frac = iu / float(n_u)
            s = (u_frac - 0.5) * 2.0  # -1 .. +1
            # Curved wrap hugging the cylindrical underside of the torso
            wrap_lift = (s * s) * (hw * 0.34)
            thick = 0.022 * (1.0 - 0.65 * (s * s))
            p_outer = c_pos + r_dir * (s * hw) + in_up * wrap_lift + out_n * thick
            p_inner = c_pos + r_dir * (s * hw * 0.96) + in_up * (wrap_lift + 0.025)
            row_top.append(bm_belly.verts.new(p_outer))
            row_bot.append(bm_belly.verts.new(p_inner))
        b_rings_top.append(row_top)
        b_rings_bot.append(row_bot)

    for i in range(n_b - 1):
        v0 = (b_arc[i] / b_total) * v_tile_total
        v1 = (b_arc[i + 1] / b_total) * v_tile_total
        for iu in range(n_u):
            u0 = iu / float(n_u)
            u1 = (iu + 1) / float(n_u)
            f = bm_belly.faces.new(
                (b_rings_top[i][iu], b_rings_top[i][iu + 1], b_rings_top[i + 1][iu + 1], b_rings_top[i + 1][iu])
            )
            f.smooth = True
            f.loops[0][uv_belly].uv = (u0, v0)
            f.loops[1][uv_belly].uv = (u1, v0)
            f.loops[2][uv_belly].uv = (u1, v1)
            f.loops[3][uv_belly].uv = (u0, v1)

        # Clean side bevel edges tucking into the scaled body so zero paper-thin edges ever show!
        f_l = bm_belly.faces.new((b_rings_bot[i][0], b_rings_top[i][0], b_rings_top[i + 1][0], b_rings_bot[i + 1][0]))
        f_r = bm_belly.faces.new(
            (b_rings_top[i][-1], b_rings_bot[i][-1], b_rings_bot[i + 1][-1], b_rings_top[i + 1][-1])
        )
        for f_side, u_edge in ((f_l, 0.01), (f_r, 0.99)):
            f_side.smooth = True
            f_side.loops[0][uv_belly].uv = (u_edge, v0)
            f_side.loops[1][uv_belly].uv = (u_edge, v0)
            f_side.loops[2][uv_belly].uv = (u_edge, v1)
            f_side.loops[3][uv_belly].uv = (u_edge, v1)

    belly_obj = finalize_bmesh_object(bm_belly, "Nidhoggr_CompletedCreamBelly", mats["belly"])

    # 3. Jagged Pitch-Black Dorsal Spine Crest + Wicked Barbed Obsidian Tail Spade!
    bm_spikes = bmesh.new()
    # Bridge unbroken from the base of Tripo's spiky black neck mane down the withers, spine & tail!
    for wy, wz, wlen, ww in [(-0.84, 2.52, 0.74, 0.30), (-0.64, 2.55, 0.68, 0.28)]:
        add_curved_spike(
            bm_spikes,
            base_pos=Vector((0.01, wy, wz)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((0.0, 0.46, 0.89)),
            length=wlen,
            base_width=ww,
            base_thick=0.095,
            sweep_back=0.38,
            segs=5,
        )
    for i in range(7, n_pts - 2, 2):
        t = i / float(n_pts - 1)
        pt = pts[i]
        tang, right, up = frames[i]
        rz = rzs[i]
        s_len = max(0.20, 0.64 * (1.0 - 0.66 * t))
        s_w = max(0.10, 0.26 * (1.0 - 0.54 * t))
        s_th = max(0.036, 0.088 * (1.0 - 0.54 * t))
        add_curved_spike(
            bm_spikes,
            base_pos=pt + up * (rz * 0.92),
            forward_dir=-tang,
            up_dir=(up * 0.82 + tang * 0.57).normalized(),
            length=s_len,
            base_width=s_w,
            base_thick=s_th,
            sweep_back=0.36,
            segs=4,
        )

    # Wicked Barbed Obsidian Níðhöggr Tail Spade / Spear Tip!
    tip_pt = pts[-1]
    t_tang, t_right, t_up = frames[-1]
    add_curved_spike(
        bm_spikes,
        base_pos=tip_pt - t_tang * 0.12,
        forward_dir=t_up,
        up_dir=t_tang,
        length=0.96,
        base_width=0.26,
        base_thick=0.14,
        sweep_back=0.04,
        segs=4,
    )
    for fside in (-1.0, 1.0):
        # Twin swept-back spade wing-blades
        add_curved_spike(
            bm_spikes,
            base_pos=tip_pt - t_tang * 0.18 + t_right * (fside * 0.04),
            forward_dir=-t_tang,
            up_dir=(t_right * (fside * 0.78) + t_tang * 0.62).normalized(),
            length=0.72,
            base_width=0.32,
            base_thick=0.075,
            sweep_back=0.34,
            segs=4,
        )
        # Secondary forward-hooked barbs ahead of the spade
        add_curved_spike(
            bm_spikes,
            base_pos=tip_pt - t_tang * 0.50 + t_right * (fside * 0.05),
            forward_dir=-t_tang,
            up_dir=(t_right * (fside * 0.82) - t_tang * 0.36).normalized(),
            length=0.40,
            base_width=0.16,
            base_thick=0.055,
            sweep_back=0.20,
            segs=3,
        )

    spikes_obj = finalize_bmesh_object(bm_spikes, "Nidhoggr_DorsalSpikesAndSpade", mats["obsidian_spikes"])
    return body_obj, belly_obj, spikes_obj


def build_four_muscular_dragon_limbs(mats: dict[str, bpy.types.Material]):
    """
    Sculpts 4 powerful obsidian-scaled dragon legs (2 forelegs emerging seamlessly out of
    Tripo's left & right pectoral shoulder cuffs + 2 muscular digitigrade hindlegs at the
    pelvic haunches), complete with elbow/hock spurs and 4 wide toes + curved razor talons
    per foot planted solidly on Z = 0.000!
    """
    bm_limbs = bmesh.new()
    bm_spurs = bmesh.new()
    bm_talons = bmesh.new()

    def add_dragon_foot(paw_center: Vector, side: float, is_hind: bool = False) -> None:
        # Broad cushioned dragon paw pad resting on Z = 0.000
        paw_pts = [
            paw_center + Vector((0.0, +0.20, 0.17)),
            paw_center + Vector((0.0, +0.02, 0.13)),
            paw_center + Vector((0.0, -0.17, 0.10)),
        ]
        w_scale = 0.96 if is_hind else 1.04
        paw_profs = [
            make_dragon_body_profile(0.23 * w_scale, 0.12, dorsal_keel=0.05, ventral_flat=0.45, n_seg=12),
            make_dragon_body_profile(0.28 * w_scale, 0.12, dorsal_keel=0.04, ventral_flat=0.48, n_seg=12),
            make_dragon_body_profile(0.24 * w_scale, 0.10, dorsal_keel=0.04, ventral_flat=0.48, n_seg=12),
        ]
        add_lofted_tube(
            bm_limbs, paw_pts, paw_profs, cap_start=True, cap_end=True, uv_u_scale=1.5, uv_v_scale=1.2, smooth=True
        )

        # 4 wide planted dragon toes (3 splayed forward toes + 1 inner-rear stabilizing hallux)
        toe_specs = [
            (side * 34.0, 0.38, 0.076, 0.34),   # Outer forward toe
            (side * 5.0, 0.46, 0.086, 0.38),    # Long central apex toe
            (-side * 20.0, 0.39, 0.076, 0.34),  # Inner forward toe
            (-side * 125.0, 0.26, 0.064, 0.24), # Rear-inner hallux / dewclaw
        ]
        for yaw_deg, tlen, trad, clen in toe_specs:
            yaw = math.radians(yaw_deg)
            tdir = Vector((math.sin(yaw), -math.cos(yaw), 0.0)).normalized()
            p0 = paw_center + tdir * 0.15 + Vector((0.0, 0.0, 0.105))
            p1 = paw_center + tdir * (0.15 + tlen * 0.52) + Vector((0.0, 0.0, 0.130))
            p2 = paw_center + tdir * (0.15 + tlen) + Vector((0.0, 0.0, 0.062))
            add_lofted_tube(
                bm_limbs,
                [p0, p1, p2],
                [
                    make_limb_profile(trad, trad * 0.85, 0.08, n_seg=10),
                    make_limb_profile(trad * 0.90, trad * 0.82, 0.08, n_seg=10),
                    make_limb_profile(trad * 0.70, trad * 0.66, 0.06, n_seg=10),
                ],
                cap_start=True,
                cap_end=True,
                uv_u_scale=1.0,
                uv_v_scale=1.2,
                smooth=True,
            )

            # Curved razor talon hooking cleanly down to Z = 0.002 (solid ground contact!)
            talon_pts = [
                Vector((p2.x - tdir.x * 0.03, p2.y - tdir.y * 0.03, 0.068)),
                Vector((p2.x + tdir.x * (clen * 0.45), p2.y + tdir.y * (clen * 0.45), 0.082)),
                Vector((p2.x + tdir.x * (clen * 0.82), p2.y + tdir.y * (clen * 0.82), 0.034)),
                Vector((p2.x + tdir.x * clen, p2.y + tdir.y * clen, 0.003)),
            ]
            talon_profs = [
                [(0.0, tr * 1.18), (tr * 0.76, 0.0), (0.0, -tr * 0.85), (-tr * 0.76, 0.0)]
                for tr in (trad * 0.72, trad * 0.56, trad * 0.30, 0.006)
            ]
            add_lofted_tube(bm_talons, talon_pts, talon_profs, cap_start=True, cap_end=True, smooth=False)

    for side in (-1.0, 1.0):
        # --- A. MUSCULAR FORELEG (tucked seamlessly into Tripo's symmetrical pectoral shoulders!) ---
        fl_ctrl = [
            Vector((side * 0.58, -1.28, 2.08)),    # 0: Deep embedded pectoral shoulder root
            Vector((side * 0.81, -1.28, 1.66)),    # 1: Broad muscular deltoid flush with Tripo shoulder!
            Vector((side * 1.08, -1.04, 1.22)),    # 2: Shredded upper arm / triceps
            Vector((side * 1.16, -0.88, 0.98)),    # 3: Angular spurred elbow joint
            Vector((side * 1.14, -1.20, 0.64)),    # 4: Muscular armored forearm
            Vector((side * 1.08, -1.46, 0.28)),    # 5: Strong sinewy wrist
            Vector((side * 1.08, -1.56, 0.11)),    # 6: Grounded fore-paw ankle
        ]
        fl_rx = [0.38, 0.42, 0.31, 0.24, 0.25, 0.18, 0.20]
        fl_rz = [0.44, 0.46, 0.34, 0.27, 0.28, 0.19, 0.18]
        fl_pts = sample_spline(fl_ctrl, samples_per_seg=3)
        fl_rxs = sample_scalar_spline(fl_rx, samples_per_seg=3)
        fl_rzs = sample_scalar_spline(fl_rz, samples_per_seg=3)
        fl_profs = [make_limb_profile(rx, rz, 0.11, n_seg=14) for rx, rz in zip(fl_rxs, fl_rzs)]
        add_lofted_tube(
            bm_limbs,
            fl_pts,
            fl_profs,
            up_hint=Vector((0.0, -1.0, 0.0)),
            cap_start=True,
            cap_end=True,
            uv_u_scale=1.8,
            uv_v_scale=3.2,
            smooth=True,
        )

        # Swept obsidian elbow & forearm spurs
        add_curved_spike(
            bm_spurs,
            base_pos=Vector((side * 1.18, -0.82, 0.99)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.28, 0.88, 0.38)),
            length=0.46,
            base_width=0.16,
            base_thick=0.072,
            sweep_back=0.20,
            segs=4,
        )
        add_curved_spike(
            bm_spurs,
            base_pos=Vector((side * 1.18, -1.08, 0.72)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.34, 0.84, 0.36)),
            length=0.30,
            base_width=0.12,
            base_thick=0.052,
            sweep_back=0.22,
            segs=3,
        )
        add_dragon_foot(Vector((side * 1.08, -1.60, 0.0)), side, is_hind=False)

        # --- B. POWERFUL DIGITIGRADE HINDLEG (anchored into pelvic haunches at Y=+1.18m!) ---
        hl_ctrl = [
            Vector((side * 0.54, +1.18, 1.76)),  # 0: Embedded hip haunch
            Vector((side * 0.96, +0.96, 1.46)),  # 1: Massive muscular dragon thigh
            Vector((side * 1.14, +0.64, 1.08)),  # 2: Forward angular knee
            Vector((side * 1.18, +1.08, 0.82)),  # 3: Sinewy muscular calf
            Vector((side * 1.16, +1.44, 0.62)),  # 4: Digitigrade spurred hock joint
            Vector((side * 1.12, +1.22, 0.28)),  # 5: Taut metatarsal cannon
            Vector((side * 1.12, +1.00, 0.11)),  # 6: Grounded hind-paw ankle
        ]
        hl_rx = [0.40, 0.35, 0.27, 0.23, 0.19, 0.17, 0.20]
        hl_rz = [0.52, 0.44, 0.31, 0.26, 0.22, 0.18, 0.17]
        hl_pts = sample_spline(hl_ctrl, samples_per_seg=3)
        hl_rxs = sample_scalar_spline(hl_rx, samples_per_seg=3)
        hl_rzs = sample_scalar_spline(hl_rz, samples_per_seg=3)
        hl_profs = [make_limb_profile(rx, rz, 0.11, n_seg=14) for rx, rz in zip(hl_rxs, hl_rzs)]
        add_lofted_tube(
            bm_limbs,
            hl_pts,
            hl_profs,
            up_hint=Vector((0.0, -1.0, 0.0)),
            cap_start=True,
            cap_end=True,
            uv_u_scale=1.8,
            uv_v_scale=3.4,
            smooth=True,
        )

        # Obsidian knee & hock spurs
        add_curved_spike(
            bm_spurs,
            base_pos=Vector((side * 1.16, +0.58, 1.10)),
            forward_dir=Vector((0.0, +1.0, 0.0)),
            up_dir=Vector((side * 0.25, -0.82, 0.50)),
            length=0.28,
            base_width=0.13,
            base_thick=0.056,
            sweep_back=0.18,
            segs=3,
        )
        add_curved_spike(
            bm_spurs,
            base_pos=Vector((side * 1.18, +1.48, 0.64)),
            forward_dir=Vector((0.0, -1.0, 0.0)),
            up_dir=Vector((side * 0.20, 0.90, 0.36)),
            length=0.42,
            base_width=0.14,
            base_thick=0.064,
            sweep_back=0.16,
            segs=3,
        )
        add_dragon_foot(Vector((side * 1.12, +0.98, 0.0)), side, is_hind=True)

    limbs_obj = finalize_bmesh_object(bm_limbs, "Nidhoggr_MuscularLimbs", mats["scales"])
    spurs_obj = finalize_bmesh_object(bm_spurs, "Nidhoggr_LimbSpurs", mats["obsidian_spikes"])
    talons_obj = finalize_bmesh_object(bm_talons, "Nidhoggr_RazorTalons", mats["talons"])
    return limbs_obj, spurs_obj, talons_obj


def snap_feet_to_ground(mesh_objs: list[bpy.types.Object]) -> float:
    min_z = 1e9
    for obj in mesh_objs:
        for v in obj.data.vertices:
            wz = (obj.matrix_world @ v.co).z
            if wz < min_z:
                min_z = wz
    dz = -min_z
    if abs(dz) > 1e-6:
        for obj in mesh_objs:
            for v in obj.data.vertices:
                v.co.z += dz
            obj.data.update()
    log(f"Ground alignment: shifted Z by {dz:+.4f}m so lowest foot/talon rests at Z = 0.000m.")
    return dz


# ---------------------------------------------------------------------------
# Step 3: 29-Bone Winged-Dragon Armature + Unified Geodesic/Spatial Skinning
#         + 9 Dragon Combat NLA Animations
# ---------------------------------------------------------------------------
def build_armature_and_skin(mesh_objs: list[bpy.types.Object], z_shift: float = 0.0) -> bpy.types.Object:
    log("Building 29-bone Níðhöggr winged-dragon armature & unified cross-seam skinning...")
    arm_data = bpy.data.armatures.new("NidhoggrArmature_data")
    arm_obj = bpy.data.objects.new("NidhoggrArmature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(
        name: str,
        head: tuple[float, float, float],
        tail: tuple[float, float, float],
        parent_name: str | None = None,
    ):
        b = eb.new(name)
        b.head = Vector((head[0], head[1], head[2] + z_shift))
        b.tail = Vector((tail[0], tail[1], tail[2] + z_shift))
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = False
        return b

    # Core Spine, S-Neck, Roaring Head & Articulated Lower Jaw (7 bones)
    add_bone("Hips", (0.0, 1.18, 1.80), (0.0, 0.42, 1.78), None)
    add_bone("Spine", (0.0, 0.42, 1.78), (0.0, -0.78, 1.88), "Hips")
    add_bone("Chest", (0.0, -0.78, 1.88), (0.0, -1.42, 2.38), "Spine")
    add_bone("Neck", (0.0, -1.42, 2.38), (-0.02, -1.68, 3.16), "Chest")
    add_bone("Neck2", (-0.02, -1.68, 3.16), (-0.05, -2.02, 3.86), "Neck")
    add_bone("Head", (-0.05, -2.02, 3.86), (-0.30, -2.90, 3.55), "Neck2")
    add_bone("Jaw", (-0.06, -2.14, 3.34), (-0.28, -2.76, 2.84), "Head")

    # Majestic Bat Wings aligned directly to Tripo's flared 3D wings (6 bones)
    add_bone("Wing_L", (0.58, -1.08, 2.58), (1.38, -1.32, 3.68), "Chest")
    add_bone("WingArm_L", (1.38, -1.32, 3.68), (1.88, -1.24, 4.74), "Wing_L")
    add_bone("WingTip_L", (1.88, -1.24, 4.74), (2.46, -0.86, 2.98), "WingArm_L")

    add_bone("Wing_R", (-0.56, -1.10, 2.56), (-1.22, -1.42, 3.62), "Chest")
    add_bone("WingArm_R", (-1.22, -1.42, 3.62), (-1.58, -1.38, 4.64), "Wing_R")
    add_bone("WingTip_R", (-1.58, -1.38, 4.64), (-2.46, -1.00, 2.86), "WingArm_R")

    # Forelegs (6 bones)
    for side, sfx in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"UpperArm_{sfx}", (side * 0.74, -1.30, 1.62), (side * 1.16, -0.88, 0.98), "Chest")
        add_bone(f"LowerArm_{sfx}", (side * 1.16, -0.88, 0.98), (side * 1.08, -1.48, 0.24), f"UpperArm_{sfx}")
        add_bone(f"Hand_{sfx}", (side * 1.08, -1.48, 0.24), (side * 1.08, -1.96, 0.04), f"LowerArm_{sfx}")

    # Hindlegs (6 bones)
    for side, sfx in ((1.0, "L"), (-1.0, "R")):
        add_bone(f"UpperLeg_{sfx}", (side * 0.72, 1.10, 1.66), (side * 1.14, 0.64, 1.08), "Hips")
        add_bone(f"LowerLeg_{sfx}", (side * 1.14, 0.64, 1.08), (side * 1.16, 1.44, 0.60), f"UpperLeg_{sfx}")
        add_bone(f"Foot_{sfx}", (side * 1.16, 1.44, 0.60), (side * 1.12, 0.88, 0.04), f"LowerLeg_{sfx}")

    # Sweeping S-Curved Spiked Tail (4 bones)
    add_bone("Tail_1", (0.02, 1.48, 1.72), (0.34, 2.56, 1.18), "Hips")
    add_bone("Tail_2", (0.34, 2.56, 1.18), (0.18, 3.48, 1.02), "Tail_1")
    add_bone("Tail_3", (0.18, 3.48, 1.02), (-0.34, 4.34, 1.34), "Tail_2")
    add_bone("Tail_4", (-0.34, 4.34, 1.34), (-0.08, 5.95, 2.68), "Tail_3")

    bone_segs: dict[str, tuple[Vector, Vector]] = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
    all_bone_names = list(bone_segs.keys())
    bpy.ops.object.mode_set(mode="OBJECT")

    # Vectorized point-to-segment distance computation in NumPy for fast, exact, unified 3D weights!
    seg_a = np.array([bone_segs[bn][0] for bn in all_bone_names], dtype=np.float32)  # (B, 3)
    seg_b = np.array([bone_segs[bn][1] for bn in all_bone_names], dtype=np.float32)  # (B, 3)
    bone_idx = {bn: i for i, bn in enumerate(all_bone_names)}

    def assign_gaussian_weights(
        obj: bpy.types.Object,
        candidate_bones: list[str],
        sigma: float,
        top_k: int = 3,
        vertex_mask: np.ndarray | None = None,
    ) -> None:
        me = obj.data
        nv = len(me.vertices)
        co = np.empty(nv * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        pts = co.reshape((-1, 3))
        if vertex_mask is not None:
            v_indices = np.nonzero(vertex_mask)[0]
            if len(v_indices) == 0:
                return
            pts = pts[v_indices]
        else:
            v_indices = np.arange(nv, dtype=np.int32)

        c_ids = [bone_idx[bn] for bn in candidate_bones]
        a = seg_a[c_ids]  # (C, 3)
        b = seg_b[c_ids]  # (C, 3)
        ab = b - a        # (C, 3)
        ab_l2 = np.maximum(1e-8, np.sum(ab * ab, axis=1))  # (C,)

        # (N, 1, 3) - (1, C, 3)
        ap = pts[:, None, :] - a[None, :, :]
        t = np.clip(np.sum(ap * ab[None, :, :], axis=2) / ab_l2[None, :], 0.0, 1.0)
        closest = a[None, :, :] + t[:, :, None] * ab[None, :, :]
        d2 = np.sum((pts[:, None, :] - closest) ** 2, axis=2)

        w = np.exp(-d2 / (2.0 * sigma * sigma))
        k = min(top_k, len(candidate_bones))
        if len(candidate_bones) > k:
            part = np.argpartition(-w, k - 1, axis=1)[:, :k]
            rows = np.arange(len(pts))[:, None]
            w_top = w[rows, part]
            tot = np.maximum(1e-8, np.sum(w_top, axis=1, keepdims=True))
            w_norm = w_top / tot
            for j_col in range(k):
                b_cols = part[:, j_col]
                vals = w_norm[:, j_col]
                for c_local, bn in enumerate(candidate_bones):
                    sel = (b_cols == c_local) & (vals > 0.008)
                    if np.any(sel):
                        vg = obj.vertex_groups.get(bn) or obj.vertex_groups.new(name=bn)
                        sel_vi = v_indices[sel]
                        sel_w = vals[sel]
                        for vi_single, w_single in zip(sel_vi.tolist(), sel_w.tolist()):
                            vg.add([vi_single], float(w_single), "REPLACE")
        else:
            tot = np.maximum(1e-8, np.sum(w, axis=1, keepdims=True))
            w_norm = w / tot
            for c_local, bn in enumerate(candidate_bones):
                vals = w_norm[:, c_local]
                sel = vals > 0.008
                if np.any(sel):
                    vg = obj.vertex_groups.get(bn) or obj.vertex_groups.new(name=bn)
                    sel_vi = v_indices[sel]
                    sel_w = vals[sel]
                    for vi_single, w_single in zip(sel_vi.tolist(), sel_w.tolist()):
                        vg.add([vi_single], float(w_single), "REPLACE")

    # Identical spine chain & sigma=0.52 shared across Tripo chest AND completed torso/belly/spikes
    # -> guarantees ZERO seam separation across the chest/back junction under every pose!
    shared_torso_chain = ["Hips", "Spine", "Chest", "Neck", "Neck2", "Tail_1", "Tail_2", "Tail_3", "Tail_4"]

    for obj in mesh_objs:
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj

        nm = obj.name
        if nm in ("Nidhoggr_CompletedTorsoTail", "Nidhoggr_CompletedCreamBelly", "Nidhoggr_DorsalSpikesAndSpade"):
            assign_gaussian_weights(obj, shared_torso_chain, sigma=0.52, top_k=3)

        elif nm in ("Nidhoggr_MuscularLimbs", "Nidhoggr_LimbSpurs", "Nidhoggr_RazorTalons"):
            nv = len(obj.data.vertices)
            co = np.empty(nv * 3, dtype=np.float32)
            obj.data.vertices.foreach_get("co", co)
            pts = co.reshape((-1, 3))
            for sgn, sfx in ((1.0, "L"), (-1.0, "R")):
                side_m = (pts[:, 0] >= 0.0) if sgn > 0 else (pts[:, 0] < 0.0)
                fore_m = side_m & (pts[:, 1] < 0.0)
                hind_m = side_m & (pts[:, 1] >= 0.0)
                # Foreleg upper shoulder cuff (Z > 1.48) blends into Chest+Spine to lock flush with Tripo chest!
                fore_shld = fore_m & (pts[:, 2] > 1.45)
                fore_low = fore_m & (pts[:, 2] <= 1.45)
                assign_gaussian_weights(
                    obj, ["Spine", "Chest", f"UpperArm_{sfx}"], sigma=0.44, top_k=3, vertex_mask=fore_shld
                )
                assign_gaussian_weights(
                    obj,
                    [f"UpperArm_{sfx}", f"LowerArm_{sfx}", f"Hand_{sfx}"],
                    sigma=0.30,
                    top_k=2,
                    vertex_mask=fore_low,
                )
                hind_hip = hind_m & (pts[:, 2] > 1.48)
                hind_low = hind_m & (pts[:, 2] <= 1.48)
                assign_gaussian_weights(
                    obj, ["Hips", f"UpperLeg_{sfx}"], sigma=0.40, top_k=2, vertex_mask=hind_hip
                )
                assign_gaussian_weights(
                    obj,
                    [f"UpperLeg_{sfx}", f"LowerLeg_{sfx}", f"Foot_{sfx}"],
                    sigma=0.30,
                    top_k=2,
                    vertex_mask=hind_low,
                )

        elif nm == "Nidhoggr_TripoUpper":
            # Partition Tripo upper dragon cleanly into:
            #  1) Lower torso junction (Z < 2.30, |X| < 0.85) -> EXACT SAME shared_torso_chain (sigma=0.52) as completed body!
            #  2) Left & Right Bat Wings (|X| >= 0.72, Y > -2.05) -> smooth wing + Chest blend
            #  3) Articulated Roaring Head vs Lower Jaw + Tongue (Y < -1.92, Z > 2.55, |X| < 0.88)
            #  4) Mid/Upper Neck & Spiky Mane -> Chest, Neck, Neck2, Head
            nv = len(obj.data.vertices)
            co = np.empty(nv * 3, dtype=np.float32)
            obj.data.vertices.foreach_get("co", co)
            pts = co.reshape((-1, 3))

            x = pts[:, 0]
            y = pts[:, 1]
            z = pts[:, 2]
            ax = np.abs(x)

            # Wing masks (exclude horns: horns sit at y < -1.80, z > 3.85, |x| < 1.25)
            is_horn = (y < -1.72) & (z > 3.82) & (ax < 1.28)
            is_wing_l = (x >= 0.68) & (y > -2.05) & (~is_horn) & (z > 1.72 + z_shift)
            is_wing_r = (x <= -0.66) & (y > -2.05) & (~is_horn) & (z > 1.72 + z_shift)

            # Head & Jaw masks (front of neck y < -1.95, excluding wings)
            in_face = (~is_wing_l) & (~is_wing_r) & (y < -1.94) & (z > (2.52 + z_shift))
            # Mouth cleft plane separating upper skull/snout from lower jaw & hanging tongue!
            cleft_z = (3.30 + z_shift) + 0.34 * (y + 2.18)
            is_jaw = in_face & (y < -2.06) & (z < cleft_z) & (ax < 0.56)
            is_head = in_face & (~is_jaw)

            # Remaining central neck, spiky mane, and lower chest
            is_torso_neck = (~is_wing_l) & (~is_wing_r) & (~is_jaw) & (~is_head)
            is_lower_seam = is_torso_neck & (z < (2.32 + z_shift))
            is_upper_neck = is_torso_neck & (~is_lower_seam)

            assign_gaussian_weights(
                obj, ["Chest", "Wing_L", "WingArm_L", "WingTip_L"], sigma=0.58, top_k=3, vertex_mask=is_wing_l
            )
            assign_gaussian_weights(
                obj, ["Chest", "Wing_R", "WingArm_R", "WingTip_R"], sigma=0.58, top_k=3, vertex_mask=is_wing_r
            )
            assign_gaussian_weights(obj, ["Neck2", "Head", "Jaw"], sigma=0.22, top_k=2, vertex_mask=is_jaw)
            assign_gaussian_weights(obj, ["Neck2", "Head"], sigma=0.34, top_k=2, vertex_mask=is_head)
            assign_gaussian_weights(
                obj, ["Chest", "Neck", "Neck2", "Head"], sigma=0.46, top_k=3, vertex_mask=is_upper_neck
            )
            assign_gaussian_weights(obj, shared_torso_chain, sigma=0.52, top_k=3, vertex_mask=is_lower_seam)

    return arm_obj


def build_animations(arm_obj: bpy.types.Object) -> None:
    log("Authoring 9 dragon combat NLA animations (idle, run, dash, jump, guard, attack, skill, ultimate, hit)...")
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def clear_pose() -> None:
        for b in pb:
            b.location = (0.0, 0.0, 0.0)
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int, bone_list: list[str]) -> None:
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
        "UpperArm_L", "LowerArm_L", "Hand_L", "UpperArm_R", "LowerArm_R", "Hand_R",
        "UpperLeg_L", "LowerLeg_L", "Foot_L", "UpperLeg_R", "LowerLeg_R", "Foot_R",
        "Tail_1", "Tail_2", "Tail_3", "Tail_4",
    ]

    # 1. IDLE: Grounded predatory dragon breathing, ominous jaw pulse, slow wing heave & sinuous S-tail wave
    def pose_idle(p, t: float) -> None:
        s = math.sin(t * math.tau)
        s2 = math.sin(t * math.tau - 0.85)
        p["Chest"].rotation_euler = (0.032 * s, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.042 * s, 0.0, 0.028 * math.sin(t * math.tau))
        p["Neck2"].rotation_euler = (0.030 * s, 0.0, -0.022 * s)
        p["Head"].rotation_euler = (-0.025 * s, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.065 * (0.5 - 0.5 * math.cos(t * math.tau)), 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.07 * s, 0.045 * s)
        p["WingArm_L"].rotation_euler = (0.0, 0.085 * s2, 0.0)
        p["WingTip_L"].rotation_euler = (0.0, 0.065 * s2, 0.0)
        p["Wing_R"].rotation_euler = (0.0, -0.07 * s, -0.045 * s)
        p["WingArm_R"].rotation_euler = (0.0, -0.085 * s2, 0.0)
        p["WingTip_R"].rotation_euler = (0.0, -0.065 * s2, 0.0)
        p["Tail_1"].rotation_euler = (0.0, 0.0, 0.13 * s)
        p["Tail_2"].rotation_euler = (0.03 * s2, 0.0, 0.17 * s2)
        p["Tail_3"].rotation_euler = (-0.04 * s, 0.0, -0.19 * s)
        p["Tail_4"].rotation_euler = (0.05 * s2, 0.0, -0.15 * s2)

    # 2. RUN: Colossal 4-legged dragon gallop with powerful wing-assisted thrusts
    def pose_run(p, t: float) -> None:
        s = math.sin(t * math.tau)
        c = math.cos(t * math.tau)
        p["Hips"].location = (0.0, 0.0, 0.13 * abs(s))
        p["Spine"].rotation_euler = (0.13 * c, 0.0, 0.07 * s)
        p["Chest"].rotation_euler = (-0.11 * c, 0.0, -0.07 * s)
        p["Neck"].rotation_euler = (0.15, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.13, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.10 + 0.06 * abs(s), 0.0, 0.0)
        p["UpperArm_L"].rotation_euler = (0.40 * s, 0.0, 0.0)
        p["LowerArm_L"].rotation_euler = (-0.22 * max(0.0, s), 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (-0.40 * s, 0.0, 0.0)
        p["LowerArm_R"].rotation_euler = (-0.22 * max(0.0, -s), 0.0, 0.0)
        p["UpperLeg_L"].rotation_euler = (-0.38 * s, 0.0, 0.0)
        p["LowerLeg_L"].rotation_euler = (0.20 * max(0.0, -s), 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (0.38 * s, 0.0, 0.0)
        p["LowerLeg_R"].rotation_euler = (0.20 * max(0.0, s), 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.24 * c, -0.14)
        p["WingArm_L"].rotation_euler = (0.0, 0.16 * s, 0.0)
        p["Wing_R"].rotation_euler = (0.0, -0.24 * c, 0.14)
        p["WingArm_R"].rotation_euler = (0.0, -0.16 * s, 0.0)
        p["Tail_1"].rotation_euler = (0.0, 0.0, 0.22 * s)
        p["Tail_2"].rotation_euler = (0.0, 0.0, -0.24 * c)
        p["Tail_3"].rotation_euler = (0.0, 0.0, -0.20 * s)

    # 3. DASH: Low-slung thunder-wyrm aerodynamic rush
    def pose_dash(p, t: float) -> None:
        s = math.sin(t * math.tau)
        arc = math.sin(t * math.pi)
        p["Spine"].rotation_euler = (0.18 * arc, 0.0, 0.0)
        p["Chest"].rotation_euler = (0.14 * arc, 0.0, 0.0)
        p["Neck"].rotation_euler = (0.26 * arc, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.22 * arc, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.14 * arc, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.14 * s, -0.44 * arc)
        p["WingArm_L"].rotation_euler = (0.0, 0.12 * arc, -0.22 * arc)
        p["Wing_R"].rotation_euler = (0.0, -0.14 * s, 0.44 * arc)
        p["WingArm_R"].rotation_euler = (0.0, -0.12 * arc, 0.22 * arc)
        p["Tail_1"].rotation_euler = (-0.12 * arc, 0.0, 0.18 * s)
        p["Tail_2"].rotation_euler = (0.0, 0.0, -0.20 * s)

    # 4. JUMP: Colossal wing-downstroke sky launch
    def pose_jump(p, t: float) -> None:
        arc = math.sin(t * math.pi)
        flap = math.cos(t * math.pi)
        p["Hips"].location = (0.0, 0.0, 0.26 * arc)
        p["Chest"].rotation_euler = (-0.22 * arc, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.16 * arc, 0.0, 0.0)
        p["Head"].rotation_euler = (0.12 * arc, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.46 * flap, 0.20 * arc)
        p["WingArm_L"].rotation_euler = (0.0, -0.28 * flap, 0.0)
        p["WingTip_L"].rotation_euler = (0.0, -0.18 * flap, 0.0)
        p["Wing_R"].rotation_euler = (0.0, 0.46 * flap, -0.20 * arc)
        p["WingArm_R"].rotation_euler = (0.0, 0.28 * flap, 0.0)
        p["WingTip_R"].rotation_euler = (0.0, 0.18 * flap, 0.0)
        p["UpperArm_L"].rotation_euler = (0.24 * arc, 0.0, 0.0)
        p["UpperArm_R"].rotation_euler = (0.24 * arc, 0.0, 0.0)
        p["UpperLeg_L"].rotation_euler = (-0.22 * arc, 0.0, 0.0)
        p["UpperLeg_R"].rotation_euler = (-0.22 * arc, 0.0, 0.0)
        p["Tail_1"].rotation_euler = (0.16 * arc, 0.0, 0.0)

    # 5. GUARD: Impenetrable obsidian bat-wing fortress shield
    def pose_guard(p, t: float) -> None:
        s = math.sin(t * math.tau)
        arc = math.sin(t * math.pi)
        p["Chest"].rotation_euler = (0.12 * arc, 0.0, 0.0)
        p["Neck"].rotation_euler = (0.18 * arc, 0.0, 0.0)
        p["Head"].rotation_euler = (0.10 * arc, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.20 * arc, 0.30 * arc + 0.03 * s, -0.48 * arc)
        p["WingArm_L"].rotation_euler = (0.0, 0.26 * arc, -0.34 * arc)
        p["WingTip_L"].rotation_euler = (0.0, 0.16 * arc, -0.20 * arc)
        p["Wing_R"].rotation_euler = (0.20 * arc, -0.30 * arc - 0.03 * s, 0.48 * arc)
        p["WingArm_R"].rotation_euler = (0.0, -0.26 * arc, 0.34 * arc)
        p["WingTip_R"].rotation_euler = (0.0, -0.16 * arc, 0.20 * arc)

    # 6. ATTACK: Ferocious Níðhöggr fang-snap lunge & foreclaw slash
    def pose_attack(p, t: float) -> None:
        w = math.sin(min(1.0, t / 0.34) * math.pi) if t < 0.34 else 0.0
        st = math.sin(((t - 0.30) / 0.46) * math.pi) if 0.30 <= t <= 0.76 else 0.0
        p["Spine"].rotation_euler = (-0.16 * w + 0.22 * st, 0.0, 0.15 * w - 0.20 * st)
        p["Chest"].rotation_euler = (-0.16 * w + 0.20 * st, 0.0, 0.13 * w - 0.18 * st)
        p["Neck"].rotation_euler = (-0.28 * w + 0.36 * st, 0.0, 0.0)
        p["Neck2"].rotation_euler = (-0.14 * w + 0.20 * st, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.14 * w + 0.18 * st, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.28 * w - 0.16 * st, 0.0, 0.0)
        # Right foreclaw slashes forward during strike while left braces on Z=0
        p["UpperArm_R"].rotation_euler = (-0.36 * w + 0.48 * st, 0.0, -0.18 * st)
        p["LowerArm_R"].rotation_euler = (-0.28 * w + 0.22 * st, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.26 * w + 0.32 * st, 0.20 * st)
        p["Wing_R"].rotation_euler = (0.0, 0.26 * w - 0.32 * st, -0.20 * st)
        p["Tail_1"].rotation_euler = (0.0, 0.0, -0.34 * w + 0.46 * st)
        p["Tail_2"].rotation_euler = (0.0, 0.0, 0.42 * st)
        p["Tail_3"].rotation_euler = (0.0, 0.0, 0.34 * st)

    # 7. SKILL: Ragnarok Thunder Breath Roar (wings flared wide, chest arched, jaws wide!)
    def pose_skill(p, t: float) -> None:
        arc = math.sin(t * math.pi)
        roar = math.sin(max(0.0, (t - 0.22) / 0.78) * math.pi)
        p["Chest"].rotation_euler = (-0.22 * arc + 0.14 * roar, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.30 * arc + 0.28 * roar, 0.0, 0.0)
        p["Neck2"].rotation_euler = (-0.14 * arc + 0.16 * roar, 0.0, 0.0)
        p["Head"].rotation_euler = (-0.16 * roar, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.34 * roar, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, -0.38 * arc, 0.26 * roar)
        p["WingArm_L"].rotation_euler = (0.0, -0.24 * roar, 0.0)
        p["Wing_R"].rotation_euler = (0.0, 0.38 * arc, -0.26 * roar)
        p["WingArm_R"].rotation_euler = (0.0, 0.24 * roar, 0.0)
        p["Tail_1"].rotation_euler = (0.16 * arc, 0.0, 0.28 * math.sin(t * math.tau))
        p["Tail_3"].rotation_euler = (0.22 * roar, 0.0, -0.32 * math.sin(t * math.tau))

    # 8. ULTIMATE: World-Serpent Níðhöggr Cataclysm (rears high on haunches, wings full span, slams & roars!)
    def pose_ultimate(p, t: float) -> None:
        rear_up = math.sin(min(1.0, t / 0.52) * math.pi) if t < 0.52 else 0.0
        slam = math.sin(((t - 0.45) / 0.55) * math.pi) if t >= 0.45 else 0.0
        p["Spine"].rotation_euler = (-0.34 * rear_up + 0.18 * slam, 0.0, 0.0)
        p["Chest"].rotation_euler = (-0.26 * rear_up + 0.20 * slam, 0.0, 0.0)
        p["Neck"].rotation_euler = (-0.22 * rear_up + 0.36 * slam, 0.0, 0.0)
        p["Neck2"].rotation_euler = (0.14 * rear_up + 0.18 * slam, 0.0, 0.0)
        p["Head"].rotation_euler = (0.16 * rear_up - 0.24 * slam, 0.0, 0.0)
        p["Jaw"].rotation_euler = (0.22 * rear_up + 0.38 * slam, 0.0, 0.0)
        p["UpperArm_L"].rotation_euler = (-0.42 * rear_up + 0.16 * slam, 0.0, 0.20 * rear_up)
        p["UpperArm_R"].rotation_euler = (-0.42 * rear_up + 0.16 * slam, 0.0, -0.20 * rear_up)
        p["Wing_L"].rotation_euler = (-0.14 * rear_up, -0.44 * rear_up + 0.30 * slam, 0.32 * rear_up)
        p["WingArm_L"].rotation_euler = (0.0, -0.28 * rear_up + 0.20 * slam, 0.0)
        p["Wing_R"].rotation_euler = (-0.14 * rear_up, 0.44 * rear_up - 0.30 * slam, -0.32 * rear_up)
        p["WingArm_R"].rotation_euler = (0.0, 0.28 * rear_up - 0.20 * slam, 0.0)
        p["Tail_1"].rotation_euler = (0.22 * rear_up, 0.0, 0.38 * slam)
        p["Tail_2"].rotation_euler = (0.16 * rear_up, 0.0, -0.42 * slam)
        p["Tail_4"].rotation_euler = (0.20 * slam, 0.0, 0.36 * slam)

    # 9. HIT: Heavy dragon flinch & wing-brace recoil
    def pose_hit(p, t: float) -> None:
        arc = math.sin(t * math.pi)
        p["Chest"].rotation_euler = (-0.24 * arc, 0.0, 0.12 * arc)
        p["Neck"].rotation_euler = (-0.28 * arc, 0.0, -0.15 * arc)
        p["Head"].rotation_euler = (-0.14 * arc, 0.0, -0.10 * arc)
        p["Jaw"].rotation_euler = (0.24 * arc, 0.0, 0.0)
        p["Wing_L"].rotation_euler = (0.0, 0.18 * arc, -0.16 * arc)
        p["Wing_R"].rotation_euler = (0.0, -0.18 * arc, 0.16 * arc)

    idle_act = make_action("idle", 72, pose_idle, all_anim_bones, step=6)
    make_action("run", 28, pose_run, all_anim_bones, step=4)
    make_action("dash", 20, pose_dash, all_anim_bones, step=4)
    make_action("jump", 24, pose_jump, all_anim_bones, step=4)
    make_action("guard", 32, pose_guard, all_anim_bones, step=8)
    make_action("attack", 24, pose_attack, all_anim_bones, step=3)
    make_action("skill", 36, pose_skill, all_anim_bones, step=4)
    make_action("ultimate", 48, pose_ultimate, all_anim_bones, step=4)
    make_action("hit", 16, pose_hit, all_anim_bones, step=4)

    arm_obj.animation_data.action = idle_act
    bpy.context.scene.frame_set(0)
    clear_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


# ---------------------------------------------------------------------------
# Step 4: Metrics, GLB Export (JPEG q92) & 4-Angle Studio Cycles Contact Sheet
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
            min_co.x = min(min_co.x, wc.x)
            max_co.x = max(max_co.x, wc.x)
            min_co.y = min(min_co.y, wc.y)
            max_co.y = max(max_co.y, wc.y)
            min_co.z = min(min_co.z, wc.z)
            max_co.z = max(max_co.z, wc.z)
    dims = max_co - min_co
    return {
        "meshes": len(mesh_objs),
        "verts": total_verts,
        "tris": total_tris,
        "min": (min_co.x, min_co.y, min_co.z),
        "max": (max_co.x, max_co.y, max_co.z),
        "dims": (dims.x, dims.y, dims.z),
    }


def export_game_glb(arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> float:
    OUTPUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in mesh_objs:
        o.select_set(True)

    rna_props = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    export_kwargs = {
        "filepath": str(OUTPUT_GLB),
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": False,
        "export_yup": True,
        "export_texcoords": True,
        "export_normals": True,
        "export_materials": "EXPORT",
        "export_image_format": "JPEG",
        "export_skins": True,
        "export_all_influences": False,
        "export_animations": True,
        "export_animation_mode": "NLA_TRACKS",
        "export_nla_strips": True,
        "export_def_bones": False,
    }
    if "export_jpeg_quality" in rna_props:
        export_kwargs["export_jpeg_quality"] = 92
    elif "export_image_quality" in rna_props:
        export_kwargs["export_image_quality"] = 92

    filtered_kwargs = {k: v for k, v in export_kwargs.items() if k in rna_props}
    bpy.ops.export_scene.gltf(**filtered_kwargs)
    size_mb = OUTPUT_GLB.stat().st_size / (1024.0 * 1024.0)
    log(f"EXPORTED GLB: {OUTPUT_GLB} ({size_mb:.2f} MB)")
    return size_mb


def render_studio_contact_sheet(output_png: Path) -> None:
    """
    Renders a crisp 2x2 Studio Cycles contact sheet (Front, 3/4 Hero, Side Profile, Back/Top-3/4)
    and composites the 4 panels directly in NumPy -> Blender PNG so zero external image libraries are needed!
    """
    log(f"Rendering 4-angle Studio Cycles contact sheet -> {output_png}")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    panel_w, panel_h = 720, 640
    scene.render.resolution_x = panel_w
    scene.render.resolution_y = panel_h
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("StudioPreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        # Neutral mid-slate studio background so both pitch-black scales AND white cloud checks pop clearly!
        bg.inputs[0].default_value = (0.20, 0.22, 0.27, 1.0)
        bg.inputs[1].default_value = 1.25

    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=6.6, depth=0.05, location=(0.0, 1.1, -0.025))
    floor = bpy.context.active_object
    floor.name = "_StudioFloor"
    fmat = bpy.data.materials.new("_StudioFloorMat")
    fmat.use_nodes = True
    fbsdf = fmat.node_tree.nodes.get("Principled BSDF")
    fbsdf.inputs["Base Color"].default_value = (0.14, 0.15, 0.19, 1.0)
    fbsdf.inputs["Roughness"].default_value = 0.72
    floor.data.materials.append(fmat)

    light_specs = [
        ("_Key", (-7.5, -9.5, 8.8), 4200.0, (1.0, 0.97, 0.92), 2.6),
        ("_Fill", (8.2, -7.2, 5.4), 2400.0, (0.82, 0.88, 1.0), 3.2),
        ("_RimBack", (-1.5, 9.8, 7.6), 3600.0, (0.90, 0.92, 1.0), 2.6),
        ("_SideFill", (9.0, 3.2, 4.0), 2100.0, (0.95, 0.96, 1.0), 2.8),
        ("_BellyBounce", (0.0, -5.5, 1.2), 750.0, (1.0, 0.96, 0.90), 1.8),
    ]
    light_objs = []
    for lname, loc, energy, col, rad in light_specs:
        ld = bpy.data.lights.new(lname, type="POINT")
        ld.energy = energy
        ld.color = col
        ld.shadow_soft_size = rad
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        scene.collection.objects.link(lo)
        light_objs.append(lo)

    cam_data = bpy.data.cameras.new("_StudioCam")
    cam_data.clip_start = 0.05
    cam_data.clip_end = 160.0
    cam_obj = bpy.data.objects.new("_StudioCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim_cam(pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 38.0) -> None:
        cam_data.lens = lens
        cam_obj.location = Vector(pos)
        direction = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    output_png.parent.mkdir(parents=True, exist_ok=True)
    tmp_dir = output_png.parent / "_tmp_dragon_panels"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    views = [
        ("p0_front.png", (0.0, -8.8, 2.85), (0.0, -0.4, 2.55), 39.0),
        ("p1_threeq.png", (-6.6, -7.6, 3.70), (0.0, 0.65, 2.35), 36.0),
        ("p2_side.png", (9.6, 1.30, 2.75), (0.0, 1.30, 2.25), 36.0),
        ("p3_back_top34.png", (6.3, 8.5, 5.30), (0.0, 0.95, 2.20), 36.0),
    ]

    panels: list[np.ndarray] = []
    for fname, pos, tgt, lens in views:
        aim_cam(pos, tgt, lens)
        p_path = tmp_dir / fname
        scene.render.filepath = str(p_path)
        bpy.ops.render.render(write_still=True)
        loaded = bpy.data.images.load(str(p_path))
        buf = np.empty(panel_w * panel_h * 4, dtype=np.float32)
        loaded.pixels.foreach_get(buf)
        panels.append(buf.reshape((panel_h, panel_w, 4)))
        bpy.data.images.remove(loaded)
        try:
            p_path.unlink()
        except OSError:
            pass

    try:
        tmp_dir.rmdir()
    except OSError:
        pass

    # Assemble 2x2 grid (note: Blender image rows run bottom-to-top: row 0 is bottom!)
    # Top row: Front (left), 3/4 (right); Bottom row: Side Profile (left), Back/Top-3/4 (right)
    top_row = np.concatenate([panels[0], panels[1]], axis=1)
    bot_row = np.concatenate([panels[2], panels[3]], axis=1)
    grid = np.concatenate([bot_row, top_row], axis=0)

    # Thin crisp divider lines between the 4 panels
    gh, gw, _ = grid.shape
    grid[panel_h - 2 : panel_h + 2, :, :3] = 0.08
    grid[:, panel_w - 2 : panel_w + 2, :3] = 0.08

    sheet_img = bpy.data.images.new(
        "_ContactSheet", width=gw, height=gh, alpha=True, float_buffer=False
    )
    sheet_img.colorspace_settings.name = "sRGB"
    sheet_img.pixels.foreach_set(grid.astype(np.float32).ravel())
    sheet_img.filepath_raw = str(output_png)
    sheet_img.file_format = "PNG"
    sheet_img.save()
    bpy.data.images.remove(sheet_img)
    log(f"Saved 2x2 contact sheet ({gw}x{gh}): {output_png}")

    for o in [floor, cam_obj] + light_objs:
        bpy.data.objects.remove(o, do_unlink=True)


def main() -> None:
    render_preview = ("--render-preview" in sys.argv) or True

    bpy.ops.wm.read_factory_settings(use_empty=True)

    tripo_obj = import_clean_and_prepare_tripo()
    tex = generate_manga_dragon_textures()
    mats = build_completed_materials(tex)

    body_obj, belly_obj, spikes_obj = build_completed_dragon_torso_and_tail(mats)
    limbs_obj, spurs_obj, talons_obj = build_four_muscular_dragon_limbs(mats)

    mesh_objs = [
        tripo_obj,
        body_obj,
        belly_obj,
        spikes_obj,
        limbs_obj,
        spurs_obj,
        talons_obj,
    ]

    z_shift = snap_feet_to_ground(mesh_objs)
    arm_obj = build_armature_and_skin(mesh_objs, z_shift=z_shift)
    build_animations(arm_obj)

    metrics = measure_scene(mesh_objs)
    log(
        f"BUILT FULL NIDHOGGR: meshes={metrics['meshes']} verts={metrics['verts']} "
        f"tris={metrics['tris']} min={tuple(round(v, 3) for v in metrics['min'])} "
        f"max={tuple(round(v, 3) for v in metrics['max'])} "
        f"dims(X,Y,Z)={tuple(round(v, 3) for v in metrics['dims'])}"
    )

    export_game_glb(arm_obj, mesh_objs)

    if render_preview:
        render_studio_contact_sheet(PREVIEW_CONTACT_SHEET)

    log("ALL COMPLETED SUCCESSFULLY.")


if __name__ == "__main__":
    main()
