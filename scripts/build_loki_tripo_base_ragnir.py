#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Master Tripo + Procedural Anime Blender 4.2 Builder
=========================================================================
Builds Prince Loki of Elbaf (Form 0: Blindfolded Base & Form 1: Unchained Ragnir)
from the high-resolution Tripo 3D sculpt (`public/tripo_c89409cc-757a-41b9-9de6-43fbcadbc669.glb`):

  1. public/models/heroes/loki_base.glb
     - Form 0: Accursed Prince Loki WITH 4-layer X-crisscrossed white cloth blindfold (`bịt mắt`)
       conforming tightly beneath the Viking helmet rim, leaving nose tip, fanged grin & tongue visible,
       plus seamless standing lower legs, brass-riveted knee guards, plush wolf-fur boot cuffs,
       crisscross-laced Giant Viking boots (`Z = 0.000`), and extended feathered royal cloak.
  2. public/models/outfits/loki_elbaf_prince.glb
     - Exact synced copy of `loki_base.glb`.
  3. public/models/heroes/loki_ragnir.glb
     - Form 1: Unchained Ragnir Loki — fierce uncovered grinning eyes under the horned Viking helmet
       + blazing emissive crimson-black & electric-violet Conqueror's Haki lightning (`Emission = 3.8`)
       surging around Ragnir's hammerhead + completed standing lower legs, boots & feathered cloak.

Coordinate convention (matches UniversalAnimeModelLoader.ts):
  Blender Z-up: -Y = Front, +Y = Back, +Z = Up, +X = Anatomical Left.
  glTF export (`export_yup=True`) maps Blender `-Y` Front -> glTF `+Z` Front, `+Z` Up -> `+Y` Up.
"""

from __future__ import annotations

import math
import shutil
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Sequence

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

# ============================================================================
# PATHS & CONSTANTS
# ============================================================================

REPO_ROOT = Path("/home/mhai/One piece game")
RAW_TRIPO_GLB = REPO_ROOT / "public" / "tripo_c89409cc-757a-41b9-9de6-43fbcadbc669.glb"

OUT_HEROES = REPO_ROOT / "public" / "models" / "heroes"
OUT_OUTFITS = REPO_ROOT / "public" / "models" / "outfits"

OUT_LOKI_BASE = OUT_HEROES / "loki_base.glb"
OUT_LOKI_OUTFIT = OUT_OUTFITS / "loki_elbaf_prince.glb"
OUT_LOKI_RAGNIR = OUT_HEROES / "loki_ragnir.glb"

SCRATCH_DIR = Path("/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch")
PREVIEW_SHEET_PATH = SCRATCH_DIR / "loki_tripo_base_ragnir_preview.png"
FACE_SHEET_PATH = SCRATCH_DIR / "loki_tripo_base_face_closeup.png"
ACTION_POSES_SHEET_PATH = SCRATCH_DIR / "loki_ragnir_lr_poses.png"

# Standing Giant world transform (maps raw rotated Tripo mesh into ~2.85-2.95m Giant proportions)
WORLD_SCALE = 2.25
WORLD_SHIFT = Vector((0.0315, 0.0000, 1.8450))
TARGET_TRIPO_TRIS = 25800
MIN_COMPONENT_TRIS = 150


# ============================================================================
# MATH & GEOMETRY HELPERS
# ============================================================================

def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def srgb_to_linear(c: float) -> float:
    c = clamp(c, 0.0, 1.0)
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_srgb_tuple(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def hex_to_linear_rgb(hex_str: str) -> tuple[float, float, float]:
    r, g, b = hex_to_srgb_tuple(hex_str)
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b))


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    r, g, b = hex_to_linear_rgb(hex_str)
    return (r, g, b, alpha)


def replace_with_packed_image(img: bpy.types.Image, stem: str, colorspace: str = "sRGB") -> bpy.types.Image:
    """Saves an in-memory or scaled Blender image to a temp PNG, reloads as FILE, packs cleanly, and removes old."""
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    tmp_p = SCRATCH_DIR / f"_tmp_pack_{stem}.png"
    orig_name = img.name
    img.filepath_raw = str(tmp_p)
    img.file_format = "PNG"
    img.save()

    new_img = bpy.data.images.load(str(tmp_p), check_existing=False)
    new_img.colorspace_settings.name = colorspace
    new_img.pack()

    for mat in bpy.data.materials:
        if mat and mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image == img:
                    node.image = new_img

    bpy.data.images.remove(img)
    new_img.name = orig_name
    if tmp_p.exists():
        tmp_p.unlink()
    return new_img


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


def loft_uv_rings(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    rings: Sequence[Sequence[Vector]],
    uv_rect: tuple[float, float, float, float],
    close_u: bool = True,
    cap_start: bool = False,
    cap_end: bool = False,
    v_flip: bool = False,
) -> list[bmesh.types.BMFace]:
    """Lofts 3D vertex rings into `bm` and assigns clean UV coordinates inside `uv_rect` (u0, v0, u1, v1)."""
    u0, v0, u1, v1 = uv_rect
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    n_rings = len(bm_rings)
    n_seg = len(bm_rings[0])
    u_count = n_seg if close_u else n_seg - 1
    created: list[bmesh.types.BMFace] = []

    def u_at(idx: int) -> float:
        t = idx / max(1, n_seg if close_u else (n_seg - 1))
        # Symmetric wrap around cylinder so seam at idx=n_seg has zero color jump
        if close_u:
            t_sym = 1.0 - abs(2.0 * t - 1.0)
            return lerp(u0, u1, t_sym)
        return lerp(u0, u1, t)

    def v_at(r_idx: int) -> float:
        t = r_idx / max(1, n_rings - 1)
        if v_flip:
            t = 1.0 - t
        return lerp(v0, v1, t)

    for r in range(n_rings - 1):
        r0_v, r1_v = bm_rings[r], bm_rings[r + 1]
        vr0, vr1 = v_at(r), v_at(r + 1)
        for i in range(u_count):
            j = (i + 1) % n_seg
            ui = u_at(i)
            uj = u_at(i + 1) if close_u else u_at(j)
            try:
                f = bm.faces.new((r0_v[i], r0_v[j], r1_v[j], r1_v[i]))
                uvs = ((ui, vr0), (uj, vr0), (uj, vr1), (ui, vr1))
                for loop, uv_pt in zip(f.loops, uvs):
                    loop[uv_layer].uv = uv_pt
                created.append(f)
            except ValueError:
                pass

    uc = 0.5 * (u0 + u1)
    if cap_start and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[0]), Vector()) / n_seg)
        r0_v = bm_rings[0]
        vr = v_at(0)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                f = bm.faces.new((r0_v[j], r0_v[i], vc))
                for loop in f.loops:
                    loop[uv_layer].uv = (uc, vr)
                created.append(f)
            except ValueError:
                pass

    if cap_end and close_u and n_seg >= 3:
        vc = bm.verts.new(sum((p for p in rings[-1]), Vector()) / n_seg)
        r1_v = bm_rings[-1]
        vr = v_at(n_rings - 1)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                f = bm.faces.new((r1_v[i], r1_v[j], vc))
                for loop in f.loops:
                    loop[uv_layer].uv = (uc, vr)
                created.append(f)
            except ValueError:
                pass

    return created


def add_swept_uv_tube(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    pts: Sequence[Vector],
    radii_n: Sequence[float],
    radii_b: Sequence[float],
    uv_rect: tuple[float, float, float, float],
    n_seg: int = 8,
    profile: str = "circle",
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    cap_start: bool = True,
    cap_end: bool = True,
    taper_tip: bool = False,
) -> None:
    frames = compute_parallel_frames(pts, up_hint=up_hint)
    rings: list[list[Vector]] = []
    m = len(pts)
    limit = m - 1 if taper_tip else m
    for k in range(limit):
        p = pts[k]
        _, nvec, bvec = frames[k]
        rn, rb = radii_n[k], radii_b[k]
        ring: list[Vector] = []
        for s in range(n_seg):
            ang = 2.0 * math.pi * s / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            if profile == "bevel_rect":
                xs = math.copysign(abs(ca) ** 0.45, ca)
                ys = math.copysign(abs(sa) ** 0.45, sa)
            elif profile == "diamond":
                xs = math.copysign(abs(ca) ** 0.80, ca)
                ys = math.copysign(abs(sa) ** 1.25, sa)
            else:
                xs, ys = ca, sa
            ring.append(p + nvec * (xs * rn) + bvec * (ys * rb))
        rings.append(ring)

    if taper_tip:
        tip = pts[-1]
        rings.append([pts[-2].lerp(tip, 0.92) + (v - pts[-2]) * 0.06 for v in rings[-1]])

    loft_uv_rings(
        bm,
        uv_layer,
        rings,
        uv_rect=uv_rect,
        close_u=True,
        cap_start=cap_start,
        cap_end=(cap_end or taper_tip),
    )


def add_uv_dome_stud(
    bm: bmesh.types.BMesh,
    uv_layer: bmesh.types.BMLayerItem,
    center: Vector,
    normal: Vector,
    radius: float,
    height: float,
    uv_rect: tuple[float, float, float, float],
    n_seg: int = 8,
) -> None:
    nrm = normal.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(nrm.z) < 0.9 else Vector((1.0, 0.0, 0.0))
    tx = nrm.cross(ref).normalized()
    ty = nrm.cross(tx).normalized()
    rings = [
        [center - nrm * (height * 0.25) + (tx * math.cos(2 * math.pi * s / n_seg) + ty * math.sin(2 * math.pi * s / n_seg)) * radius for s in range(n_seg)],
        [center + nrm * (height * 0.45) + (tx * math.cos(2 * math.pi * s / n_seg) + ty * math.sin(2 * math.pi * s / n_seg)) * (radius * 0.78) for s in range(n_seg)],
        [center + nrm * (height * 0.92) + (tx * math.cos(2 * math.pi * s / n_seg) + ty * math.sin(2 * math.pi * s / n_seg)) * (radius * 0.28) for s in range(n_seg)],
    ]
    loft_uv_rings(bm, uv_layer, rings, uv_rect=uv_rect, close_u=True, cap_start=True, cap_end=True)


def finalize_bmesh_object(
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
# SAMPLED TRIPO CONTOUR & PALETTE DATA
# ============================================================================

@dataclass
class TripoAnatomyMeasurement:
    z_crop: float
    thigh_l_center: Vector
    thigh_r_center: Vector
    thigh_l_radii: np.ndarray       # 32 angular bins [0..2pi)
    thigh_r_radii: np.ndarray       # 32 angular bins [0..2pi)
    cape_xs: np.ndarray             # X stations along back cape hem
    cape_y_in: np.ndarray           # Inner Y surface of back cape
    cape_y_out: np.ndarray          # Outer Y surface of back cape
    cape_hem_rgb: np.ndarray        # (19, 3) linear RGB sampled across back cape hem!
    trouser_srgb: tuple[float, float, float]
    cape_srgb: tuple[float, float, float]


def prepare_tripo_template_in_scene(
    predecimated_blend: Path | None = None,
) -> tuple[bpy.types.Object, TripoAnatomyMeasurement]:
    """
    Imports raw `tripo_c89409cc` (or opens a pre-welded/decimated blend cache when provided),
    aligns `-Y` Front / `+Z` Up, welds UV seam duplicates via C++ WELD modifier,
    decimates with `delimit={'UV'}` to ~25.8k tris, strips floating dust crumbs (< 150 tris),
    measures exact thigh/cape splice contours & sRGB colors, deletes flat bottom-crop cap faces,
    and optimizes embedded textures to compact WebGL-ready dimensions.
    """
    t0 = time.time()
    if predecimated_blend is not None and predecimated_blend.exists():
        bpy.ops.wm.open_mainfile(filepath=str(predecimated_blend))
        mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
        for o in list(bpy.data.objects):
            if o.type != "MESH":
                bpy.data.objects.remove(o, do_unlink=True)
        obj = mesh_objs[0]
        obj.name = "Loki_TripoUpper"
        bpy.context.view_layer.objects.active = obj
        print(
            f"[TripoPrep] Loaded pre-decimated cache ({len(obj.data.polygons):,} tris) in {time.time() - t0:.2f}s",
            flush=True,
        )
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(RAW_TRIPO_GLB))
        print(f"[TripoPrep] Imported raw GLB in {time.time() - t0:.2f}s", flush=True)

        mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
        for o in mesh_objs:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
        for o in list(bpy.data.objects):
            if o.type != "MESH":
                bpy.data.objects.remove(o, do_unlink=True)

        bpy.context.view_layer.objects.active = mesh_objs[0]
        for o in mesh_objs:
            o.select_set(True)
        if len(mesh_objs) > 1:
            bpy.ops.object.join()

        obj = bpy.context.view_layer.objects.active
        obj.name = "Loki_TripoUpper"
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        # 1. Rotate -90 deg around +Z so Loki faces -Y Front, +X Anatomical Left, +Z Up
        rot_z = Matrix.Rotation(-math.pi / 2.0, 4, "Z")
        obj.data.transform(rot_z)
        obj.data.update()

        # 2. Fast C++ Object-Mode WELD modifier (skips slow EditMode Undo snapshot, preserves per-loop UVs 100%)
        t_w = time.time()
        weld = obj.modifiers.new(name="FastWeld", type="WELD")
        weld.merge_threshold = 1e-5
        bpy.ops.object.modifier_apply(modifier=weld.name)
        print(
            f"[TripoPrep] Welded UV-seam vertices in {time.time() - t_w:.2f}s -> verts={len(obj.data.vertices):,}",
            flush=True,
        )

        # 3. Smart UV-preserving Decimate to ~25,800 triangles
        t_d = time.time()
        dec = obj.modifiers.new(name="SmartDecimate", type="DECIMATE")
        dec.decimate_type = "COLLAPSE"
        dec.ratio = TARGET_TRIPO_TRIS / max(1, len(obj.data.polygons))
        dec.delimit = {"UV"}
        bpy.ops.object.modifier_apply(modifier=dec.name)
        print(
            f"[TripoPrep] UV-delimited Decimate in {time.time() - t_d:.2f}s -> verts={len(obj.data.vertices):,}, tris={len(obj.data.polygons):,}",
            flush=True,
        )

    # 4. Transform into standing Oda Giant world coordinates
    xf = Matrix.Translation(WORLD_SHIFT) @ Matrix.Scale(WORLD_SCALE, 4)
    obj.data.transform(xf)
    obj.data.update()

    # 5. Clean disconnected tiny floating chain/lightning dust crumbs (< 150 tris)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    visited: set[int] = set()
    dust_faces: list[bmesh.types.BMFace] = []
    kept_comps = 0
    removed_comps = 0
    for f in bm.faces:
        if f.index in visited:
            continue
        stack = [f]
        visited.add(f.index)
        comp: list[bmesh.types.BMFace] = []
        while stack:
            cf = stack.pop()
            comp.append(cf)
            for v in cf.verts:
                for lf in v.link_faces:
                    if lf.index not in visited:
                        visited.add(lf.index)
                        stack.append(lf)
        if len(comp) < MIN_COMPONENT_TRIS:
            dust_faces.extend(comp)
            removed_comps += 1
        else:
            kept_comps += 1

    if dust_faces:
        bmesh.ops.delete(bm, geom=dust_faces, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    print(
        f"[TripoPrep] Kept {kept_comps} major components, removed {removed_comps} floating crumbs (<{MIN_COMPONENT_TRIS} tris) -> tris={len(obj.data.polygons):,}",
        flush=True,
    )

    # 6. Measure exact colors & bottom thigh/cape contours from Image_0 + mesh before removing flat bottom caps
    img0 = bpy.data.images.get("Image_0")
    if img0 is None:
        img0 = next((im for im in bpy.data.images if im.size[0] >= 1024), None)

    w0, h0 = img0.size
    px0 = np.array(img0.pixels[:], dtype=np.float32).reshape((h0, w0, 4))
    uv_data = obj.data.uv_layers.active.data

    n_polys = len(obj.data.polygons)
    f_centers = np.zeros((n_polys, 3), dtype=np.float32)
    f_normals = np.zeros((n_polys, 3), dtype=np.float32)
    f_srgb = np.zeros((n_polys, 3), dtype=np.float32)

    for i, poly in enumerate(obj.data.polygons):
        f_centers[i] = poly.center[:]
        f_normals[i] = poly.normal[:]
        li = poly.loop_indices[0]
        uv = uv_data[li].uv
        ix = int(np.clip(uv.x, 0.0, 0.9999) * w0)
        iy = int(np.clip(uv.y, 0.0, 0.9999) * h0)
        f_srgb[i] = px0[iy, ix, :3]

    v_np = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", v_np)
    v_np = v_np.reshape((-1, 3))
    z_crop = float(v_np[:, 2].min())

    # Sample exact trouser & cape sRGB median colors
    tr_mask = (f_centers[:, 2] < z_crop + 0.16) & (np.abs(f_centers[:, 0]) < 0.48) & (f_centers[:, 1] < 0.12) & (f_srgb.max(axis=1) < 0.26)
    trouser_med = np.median(f_srgb[tr_mask], axis=0) if tr_mask.sum() > 10 else np.array([0.12, 0.125, 0.155], dtype=np.float32)

    cp_mask = (f_centers[:, 1] > 0.28) & (f_centers[:, 2] > z_crop + 0.05) & (f_centers[:, 2] < z_crop + 0.80)
    cape_med = np.median(f_srgb[cp_mask], axis=0) if cp_mask.sum() > 10 else np.array([0.30, 0.18, 0.54], dtype=np.float32)

    # Sample exact left & right thigh centroids from flat bottom cap faces
    cap_mask = (f_centers[:, 2] < z_crop + 0.030) & (f_normals[:, 2] < -0.52)
    cap_l = f_centers[cap_mask & (f_centers[:, 0] > 0.04) & (f_centers[:, 0] < 0.56) & (f_centers[:, 1] < 0.18)]
    cap_r = f_centers[cap_mask & (f_centers[:, 0] < -0.04) & (f_centers[:, 0] > -0.58) & (f_centers[:, 1] < 0.18)]

    cx_l = float(cap_l[:, 0].mean()) if len(cap_l) else 0.305
    cy_l = float(cap_l[:, 1].mean()) if len(cap_l) else -0.072
    cx_r = float(cap_r[:, 0].mean()) if len(cap_r) else -0.335
    cy_r = float(cap_r[:, 1].mean()) if len(cap_r) else -0.026

    # Note: Tripo's raw thigh stumps curl inward over the bottom ~4.8cm (`z_crop .. z_crop + 0.048m`),
    # creating a rounded-sausage shadow lip if kept. We measure the true clean vertical thigh tube
    # right ABOVE that lip (`z_thigh_splice = z_crop + 0.048m`) and trim off the rounded thigh lip!
    z_thigh_splice = z_crop + 0.048

    # Recenter thigh centroids at `z_thigh_splice` so alignment is dead-on
    n_bins = 32
    is_purple_face = (f_srgb[:, 2] - f_srgb[:, 1] > 0.07) & (f_srgb[:, 0] > 0.18)
    band_m = (
        (f_centers[:, 2] >= z_thigh_splice - 0.012)
        & (f_centers[:, 2] <= z_thigh_splice + 0.050)
        & (~is_purple_face)
        & (f_normals[:, 2] >= -0.45)
    )

    pts_tl_all = f_centers[band_m & (f_centers[:, 0] > 0.02) & (f_centers[:, 0] < 0.52) & (f_centers[:, 1] < 0.16) & (f_centers[:, 1] > -0.26)]
    pts_tr_all = f_centers[band_m & (f_centers[:, 0] < -0.02) & (f_centers[:, 0] > -0.55) & (f_centers[:, 1] < 0.16) & (f_centers[:, 1] > -0.26)]
    if len(pts_tl_all) >= 12:
        cx_l = float(0.5 * (np.percentile(pts_tl_all[:, 0], 8) + np.percentile(pts_tl_all[:, 0], 92)))
        cy_l = float(0.5 * (np.percentile(pts_tl_all[:, 1], 8) + np.percentile(pts_tl_all[:, 1], 92)))
    if len(pts_tr_all) >= 12:
        cx_r = float(0.5 * (np.percentile(pts_tr_all[:, 0], 8) + np.percentile(pts_tr_all[:, 0], 92)))
        cy_r = float(0.5 * (np.percentile(pts_tr_all[:, 1], 8) + np.percentile(pts_tr_all[:, 1], 92)))

    def measure_polar_radii(cx: float, cy: float, is_left: bool) -> np.ndarray:
        side_m = band_m & ((f_centers[:, 0] > 0.02) if is_left else (f_centers[:, 0] < -0.02)) & (f_centers[:, 1] < 0.175) & (f_centers[:, 1] > -0.26)
        pts = f_centers[side_m]
        radii = np.full(n_bins, 0.172, dtype=np.float32)
        dx = pts[:, 0] - cx
        dy = pts[:, 1] - cy
        angs = np.mod(np.arctan2(dy, dx), 2.0 * math.pi)
        rs = np.hypot(dx, dy)
        valid = rs < 0.240
        angs, rs = angs[valid], rs[valid]
        for b in range(n_bins):
            a0 = 2.0 * math.pi * b / n_bins
            da = np.abs(np.arctan2(np.sin(angs - a0), np.cos(angs - a0)))
            m_b = da < (2.0 * math.pi / n_bins) * 1.45
            if m_b.sum() >= 2:
                radii[b] = float(np.percentile(rs[m_b], 80))
            elif m_b.sum() == 1:
                radii[b] = float(rs[m_b][0])
        pad = np.concatenate([radii[-2:], radii, radii[:2]])
        kernel = np.array([0.12, 0.24, 0.28, 0.24, 0.12], dtype=np.float32)
        smoothed = np.convolve(pad, kernel, mode="valid")
        return np.clip(smoothed, 0.120, 0.225)

    radii_l = measure_polar_radii(cx_l, cy_l, is_left=True)
    radii_r = measure_polar_radii(cx_r, cy_r, is_left=False)

    # Measure back/side purple cape U-curve AND exact horizontal linear-RGB profile at z_crop + 0.024..0.11m
    z_cape_splice = z_crop + 0.024
    cape_band = (f_centers[:, 2] >= z_cape_splice) & (f_centers[:, 2] <= z_crop + 0.095) & (is_purple_face | (f_centers[:, 1] > 0.185))
    c_pts = f_centers[cape_band]
    c_nrms = f_normals[cape_band]
    c_cols = f_srgb[cape_band]
    cape_xs = np.linspace(-0.81, 0.83, 19, dtype=np.float32)
    cape_yin = np.zeros_like(cape_xs)
    cape_yout = np.zeros_like(cape_xs)
    cape_hem_rgb = np.tile(cape_med.astype(np.float32), (len(cape_xs), 1))
    for k, xq in enumerate(cape_xs):
        xm = np.abs(c_pts[:, 0] - xq) < 0.085
        if xm.sum() >= 2:
            ys = c_pts[xm, 1]
            nrms_sub = c_nrms[xm]
            cols_sub = c_cols[xm]
            ys_back = ys[ys > 0.10]
            if len(ys_back) >= 2:
                cape_yin[k] = float(np.percentile(ys_back, 18))
                cape_yout[k] = float(np.percentile(ys_back, 86))
                out_m = (ys > 0.12) & (nrms_sub[:, 1] > 0.15) & (nrms_sub[:, 2] > -0.35)
                if out_m.sum() >= 2:
                    cape_hem_rgb[k] = np.median(cols_sub[out_m], axis=0)
                continue
        u_norm = abs(float(xq)) / 0.83
        ymid = lerp(0.415, 0.195, u_norm ** 1.45)
        cape_yin[k] = ymid - 0.045
        cape_yout[k] = ymid + 0.048

    for arr in (cape_yin, cape_yout):
        p = np.pad(arr, 1, mode="edge")
        arr[:] = 0.25 * p[:-2] + 0.50 * p[1:-1] + 0.25 * p[2:]
    for ch in range(3):
        p_c = np.pad(cape_hem_rgb[:, ch], 1, mode="edge")
        cape_hem_rgb[:, ch] = 0.25 * p_c[:-2] + 0.50 * p_c[1:-1] + 0.25 * p_c[2:]

    # 7. Trim the downward-curling bottom 2.4cm crop lip on the cape AND bottom 4.8cm rounded stump lip on thighs!
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    faces_to_trim: list[bmesh.types.BMFace] = []
    for f in bm.faces:
        fc = f.calc_center_median()
        if fc.z < z_cape_splice and (f.normal.z < -0.38 or fc.y > 0.14 or abs(fc.x) > 0.53):
            # Keep Ragnir's lower pommel (`fc.z > 0.86` anyway, so completely safe!)
            faces_to_trim.append(f)
            continue
        if fc.z < z_thigh_splice and fc.y > -0.28 and fc.y < 0.165 and abs(fc.x) < 0.54:
            d_l = math.hypot(fc.x - cx_l, fc.y - cy_l)
            d_r = math.hypot(fc.x - cx_r, fc.y - cy_r)
            if min(d_l, d_r) < 0.235:
                faces_to_trim.append(f)

    if faces_to_trim:
        bmesh.ops.delete(bm, geom=faces_to_trim, context="FACES")

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()

    # 8. Downscale embedded 4096x4096 textures for fast WebGL load (< 3.5 MB GLB)
    for idx_im, im in enumerate(list(bpy.data.images)):
        if im.size[0] > 2048 or im.size[1] > 2048:
            cspace = im.colorspace_settings.name
            is_base = im == img0
            target_res = 2048 if is_base else 1024
            im.scale(target_res, target_res)
            new_im = replace_with_packed_image(im, f"tripo_tex_{idx_im}", colorspace=cspace)
            print(f"[TripoPrep] Scaled & packed texture {new_im.name} ({cspace}) -> {target_res}x{target_res}", flush=True)

    # Tune Tripo material PBR values for crisp anime rendering & pure opaque JPEG export
    for mat in obj.data.materials:
        if mat and mat.use_nodes:
            mat.blend_method = "OPAQUE"
            nt = mat.node_tree
            for n in nt.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    n.inputs["Roughness"].default_value = 0.72
                    n.inputs["Metallic"].default_value = 0.04
                    if "Specular IOR Level" in n.inputs:
                        n.inputs["Specular IOR Level"].default_value = 0.24
                    # Ensure Alpha socket is disconnected & 1.0 so glTF exporter uses RGB JPEG
                    alpha_sock = n.inputs.get("Alpha")
                    if alpha_sock and alpha_sock.is_linked:
                        for lk in list(alpha_sock.links):
                            nt.links.remove(lk)
                    if alpha_sock:
                        alpha_sock.default_value = 1.0
                elif n.type == "NORMAL_MAP":
                    n.inputs["Strength"].default_value = 0.62

    meas = TripoAnatomyMeasurement(
        z_crop=z_cape_splice,
        thigh_l_center=Vector((cx_l, cy_l, z_thigh_splice)),
        thigh_r_center=Vector((cx_r, cy_r, z_thigh_splice)),
        thigh_l_radii=radii_l,
        thigh_r_radii=radii_r,
        cape_xs=cape_xs,
        cape_y_in=cape_yin,
        cape_y_out=cape_yout,
        cape_hem_rgb=cape_hem_rgb,
        trouser_srgb=(float(trouser_med[0]), float(trouser_med[1]), float(trouser_med[2])),
        cape_srgb=(float(cape_med[0]), float(cape_med[1]), float(cape_med[2])),
    )
    print(
        f"[TripoPrep] Measurements: z_crop={z_crop:.4f}, ThighL=({cx_l:+.3f},{cy_l:+.3f},r_mean={radii_l.mean():.3f}), "
        f"ThighR=({cx_r:+.3f},{cy_r:+.3f},r_mean={radii_r.mean():.3f})",
        flush=True,
    )
    return obj, meas


# ============================================================================
# PROCEDURAL 1024x1024 MANGA-CROSSHATCHED UV TEXTURE ATLAS
# ============================================================================

# Safe padded UV rects (u0, v0, u1, v1) inside 1024x1024 atlas
UV_BLINDFOLD   = (0.03, 0.54, 0.47, 0.96)
UV_TROUSERS    = (0.54, 0.74, 0.96, 0.96)
UV_BOOT_DARK   = (0.54, 0.53, 0.96, 0.71)
UV_CLOAK_EXT   = (0.03, 0.16, 0.47, 0.47)
UV_CLOAK_INNER = (0.03, 0.03, 0.47, 0.13)
UV_WOLF_FUR    = (0.54, 0.27, 0.96, 0.47)
UV_BRASS       = (0.54, 0.04, 0.73, 0.22)
UV_LACES       = (0.77, 0.04, 0.96, 0.22)


def build_manga_atlas_material(meas: TripoAnatomyMeasurement) -> bpy.types.Material:
    """
    Paints a crisp 1024x1024 sRGB procedural manga-crosshatched texture matching the exact
    sampled pixel palette and crosshatch ink aesthetic of `tripo_c89409cc`.
    """
    existing_mat = bpy.data.materials.get("Loki_MangaCompletionMat")
    if existing_mat is not None:
        return existing_mat

    res = 1024
    canvas = np.zeros((res, res, 4), dtype=np.float32)
    canvas[:, :, 3] = 1.0

    yy, xx = np.meshgrid(
        np.linspace(0.0, 1.0, res, endpoint=False),
        np.linspace(0.0, 1.0, res, endpoint=False),
        indexing="ij",
    )

    # 1. Top-Left Quadrant (y: 512..1024, x: 0..512): Woven Ivory Cloth Blindfold (`bịt mắt`)
    q_tl = (yy >= 0.50) & (xx < 0.50)
    u_loc = np.clip((xx - 0.03) / 0.44, 0.0, 1.0)
    v_loc = np.clip((yy - 0.54) / 0.42, 0.0, 1.0)
    weave = 0.022 * np.sin(u_loc * 260.0) + 0.018 * np.cos(v_loc * 190.0)
    edge_dist = np.minimum(v_loc, 1.0 - v_loc)
    edge_ao = 0.76 + 0.24 * np.clip(edge_dist / 0.20, 0.0, 1.0)
    fold_1 = np.exp(-((v_loc - 0.34) / 0.022) ** 2)
    fold_2 = np.exp(-((v_loc - 0.67) / 0.020) ** 2)
    fold_hi = np.exp(-((v_loc - 0.39) / 0.032) ** 2) + np.exp(-((v_loc - 0.72) / 0.028) ** 2)
    hatch = ((np.sin((u_loc * 110.0 + v_loc * 34.0)) > 0.84) & (edge_dist < 0.16)).astype(np.float32)
    ink_border = (edge_dist < 0.048).astype(np.float32)

    base_cloth = np.array(hex_to_linear_rgb("#ebe6da"), dtype=np.float32)
    ink_cloth = np.array(hex_to_linear_rgb("#26221d"), dtype=np.float32)
    crease_col = np.array(hex_to_linear_rgb("#686157"), dtype=np.float32)

    tl_rgb = base_cloth[None, None, :] * (edge_ao + weave + 0.10 * fold_hi)[:, :, None]
    crease_w = np.clip(0.68 * fold_1 + 0.60 * fold_2 + 0.45 * hatch, 0.0, 0.90)[:, :, None]
    tl_rgb = tl_rgb * (1.0 - crease_w) + crease_col[None, None, :] * crease_w
    tl_rgb = tl_rgb * (1.0 - 0.90 * ink_border[:, :, None]) + ink_cloth[None, None, :] * (0.90 * ink_border[:, :, None])
    canvas[q_tl, :3] = np.clip(tl_rgb[q_tl], 0.0, 1.0)

    # 2. Top-Right Quadrant (y: 512..1024, x: 512..1024): Dark Charcoal Trousers & Leather Boots
    # Note: `meas.trouser_srgb` and `meas.cape_srgb` read from `img0.pixels` are already in scene-linear RGB!
    q_tr_top = (yy >= 0.72) & (xx >= 0.50)
    u_t = np.clip((xx - 0.54) / 0.42, 0.0, 1.0)
    v_t = np.clip((yy - 0.74) / 0.22, 0.0, 1.0)
    tr_base = np.array(meas.trouser_srgb, dtype=np.float32)
    # Match Tripo's vertical anime cel-highlight & diagonal crosshatching
    cel_band = 0.42 * np.exp(-((u_t - 0.38) / 0.13) ** 2) + 0.25 * np.exp(-((u_t - 0.72) / 0.10) ** 2)
    tr_hatch = ((np.sin(u_t * 140.0 + v_t * 85.0) > 0.80) | (np.sin(u_t * 130.0 - v_t * 90.0) > 0.87)).astype(np.float32)
    seam_line = (np.abs(u_t - 0.08) < 0.014) | (np.abs(u_t - 0.92) < 0.014)
    tr_rgb = tr_base[None, None, :] * (0.94 + 0.62 * cel_band)[:, :, None]
    tr_rgb *= (1.0 - 0.32 * tr_hatch * (1.0 - cel_band))[:, :, None]
    tr_rgb = np.where(seam_line[:, :, None], tr_base[None, None, :] * 0.42, tr_rgb)
    canvas[q_tr_top, :3] = np.clip(tr_rgb[q_tr_top], 0.0, 1.0)

    # Boot leather sub-tile (y: 512..737, x: 512..1024) — deep charcoal-indigo leather matching Tripo gauntlets
    q_tr_bot = (yy >= 0.50) & (yy < 0.72) & (xx >= 0.50)
    u_b = np.clip((xx - 0.54) / 0.42, 0.0, 1.0)
    v_b = np.clip((yy - 0.53) / 0.18, 0.0, 1.0)
    boot_base = tr_base * 0.82
    boot_hi = tr_base * 1.55 + np.array([0.008, 0.012, 0.022], dtype=np.float32)
    boot_ink = tr_base * 0.28
    b_cel = np.clip(0.68 * np.exp(-((u_b - 0.46) / 0.15) ** 2), 0.0, 1.0)[:, :, None]
    b_stitch = ((np.abs(v_b - 0.06) < 0.022) | (np.abs(v_b - 0.94) < 0.022)).astype(np.float32)[:, :, None]
    b_hatch = ((np.sin(u_b * 150.0 + v_b * 75.0) > 0.83) & (u_b < 0.28)).astype(np.float32)[:, :, None]
    bt_rgb = boot_base[None, None, :] * (1.0 - b_cel) + boot_hi[None, None, :] * b_cel
    bt_rgb = bt_rgb * (1.0 - 0.72 * b_stitch - 0.38 * b_hatch) + boot_ink[None, None, :] * (0.72 * b_stitch + 0.38 * b_hatch)
    canvas[q_tr_bot, :3] = np.clip(bt_rgb[q_tr_bot], 0.0, 1.0)

    # 3. Bottom-Left Quadrant (y: 0..512, x: 0..512): Exact Sampled Horizontal Color Continuation of Tripo Back Cape
    q_bl_outer = (yy >= 0.14) & (yy < 0.50) & (xx < 0.50)
    u_c = np.clip((xx - 0.03) / 0.44, 0.0, 1.0)
    v_c = np.clip((yy - 0.16) / 0.31, 0.0, 1.0)
    cape_base = np.array(meas.cape_srgb, dtype=np.float32)
    # Interpolate exact 19-sample horizontal linear-RGB strip measured right above the back cape splice!
    u_grid = np.linspace(0.0, 1.0, len(meas.cape_hem_rgb))
    hem_strip = np.stack(
        [np.interp(u_c, u_grid, meas.cape_hem_rgb[:, ch]) for ch in range(3)],
        axis=-1,
    ).astype(np.float32)
    # Zero perturbation at `v_c == 1.0` (top seam!) so top edge matches Tripo pixels 1:1, gently shading toward pointed hem!
    dist_from_top = 1.0 - v_c
    soft_pelt = dist_from_top * (
        0.045 * np.sin(u_c * math.pi * 7.0)
        + 0.025 * np.cos(u_c * math.pi * 15.0 + v_c * 2.5)
    )
    hem_grad = 1.0 - 0.10 * (dist_from_top ** 1.35)
    cp_outer = hem_strip * (hem_grad + soft_pelt)[:, :, None]
    canvas[q_bl_outer, :3] = np.clip(cp_outer[q_bl_outer], 0.0, 1.0)

    # Deep dark royal-indigo inner cloak lining (`UV_CLOAK_INNER`) behind the legs!
    q_bl_inner = (yy < 0.14) & (xx < 0.50)
    u_ci = np.clip((xx - 0.03) / 0.44, 0.0, 1.0)
    inner_edge_lift = 0.35 * (np.abs(2.0 * u_ci - 1.0) ** 3.2)
    cp_inner = cape_base[None, None, :] * (0.24 + inner_edge_lift)[:, :, None]
    canvas[q_bl_inner, :3] = np.clip(cp_inner[q_bl_inner], 0.0, 1.0)

    # 4. Bottom-Right Top (y: 256..512, x: 512..1024): Plush Shaggy Silver-Ivory Wolf Fur
    q_fur = (yy >= 0.25) & (yy < 0.50) & (xx >= 0.50)
    u_f = np.clip((xx - 0.54) / 0.42, 0.0, 1.0)
    v_f = np.clip((yy - 0.27) / 0.20, 0.0, 1.0)
    fur_hi = np.array(hex_to_linear_rgb("#dcdad0"), dtype=np.float32)
    fur_mid = np.array(hex_to_linear_rgb("#8e969f"), dtype=np.float32)
    fur_ink = np.array(hex_to_linear_rgb("#262a34"), dtype=np.float32)
    strands = 0.5 + 0.5 * np.sin(u_f * 155.0 + 2.5 * np.sin(v_f * 18.0))
    fur_cleft = (strands < 0.14).astype(np.float32)[:, :, None]
    fur_t = np.clip(0.35 + 0.65 * v_f * (0.45 + 0.55 * strands), 0.0, 1.0)[:, :, None]
    fr_rgb = fur_mid[None, None, :] * (1.0 - fur_t) + fur_hi[None, None, :] * fur_t
    fr_rgb = fr_rgb * (1.0 - 0.76 * fur_cleft) + fur_ink[None, None, :] * (0.76 * fur_cleft)
    canvas[q_fur, :3] = np.clip(fr_rgb[q_fur], 0.0, 1.0)

    # 5. Bottom-Right Bottom-Left (y: 0..256, x: 512..768): Antique Brass Studs
    q_br = (yy < 0.25) & (xx >= 0.50) & (xx < 0.75)
    v_br = np.clip((yy - 0.04) / 0.18, 0.0, 1.0)
    brass_lo = np.array(hex_to_linear_rgb("#685022"), dtype=np.float32)
    brass_hi = np.array(hex_to_linear_rgb("#ddb964"), dtype=np.float32)
    t_br = (v_br ** 0.75)[:, :, None]
    canvas[q_br, :3] = (brass_lo[None, None, :] * (1.0 - t_br) + brass_hi[None, None, :] * t_br)[q_br]

    # 6. Bottom-Right Bottom-Right (y: 0..256, x: 768..1024): Braided Boot Laces
    q_lc = (yy < 0.25) & (xx >= 0.75)
    u_lc = np.clip((xx - 0.77) / 0.19, 0.0, 1.0)
    v_lc = np.clip((yy - 0.04) / 0.18, 0.0, 1.0)
    lace_base = np.array(hex_to_linear_rgb("#cfc5af"), dtype=np.float32)
    lace_ink = np.array(hex_to_linear_rgb("#423b31"), dtype=np.float32)
    twist = (np.sin(v_lc * 90.0 + u_lc * 22.0) > 0.76).astype(np.float32)[:, :, None]
    lc_rgb = lace_base[None, None, :] * (1.0 - 0.68 * twist) + lace_ink[None, None, :] * (0.68 * twist)
    canvas[q_lc, :3] = np.clip(lc_rgb[q_lc], 0.0, 1.0)

    raw_atlas = bpy.data.images.new("Loki_MangaAtlas_Gen", width=res, height=res, alpha=False, float_buffer=False)
    raw_atlas.colorspace_settings.name = "sRGB"
    raw_atlas.pixels.foreach_set(canvas.ravel())
    atlas_img = replace_with_packed_image(raw_atlas, "manga_atlas", colorspace="sRGB")
    atlas_img.name = "Loki_MangaAtlas"

    mat = bpy.data.materials.new(name="Loki_MangaCompletionMat")
    mat.use_nodes = True
    mat.blend_method = "OPAQUE"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (360, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (80, 0)
    bsdf.inputs["Roughness"].default_value = 0.74
    bsdf.inputs["Metallic"].default_value = 0.04
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.22

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.location = (-240, 0)
    tex.image = atlas_img

    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_emissive_haki_material(
    name: str, base_hex: str, emit_hex: str, emit_strength: float = 3.8
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.blend_method = "OPAQUE"
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (320, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (40, 0)
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(base_hex)
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Metallic"].default_value = 0.12
    bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emit_hex)
    bsdf.inputs["Emission Strength"].default_value = emit_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ============================================================================
# SEAMLESS STANDING LOWER LEGS, FUR-CUFFED VIKING BOOTS & CLOAK EXTENSION
# ============================================================================

def get_leg_landmarks(meas: TripoAnatomyMeasurement) -> dict[str, Vector]:
    """Computes anatomically aligned A-stance joint & boot targets from measured Tripo thigh stumps."""
    cl = meas.thigh_l_center
    cr = meas.thigh_r_center
    return {
        "hip_l": Vector((cl.x * 0.72, cl.y * 0.85, 1.120)),
        "splice_l": Vector((cl.x, cl.y, cl.z)),
        "knee_l": Vector((cl.x + 0.022, cl.y - 0.004, 0.555)),
        "ankle_l": Vector((cl.x + 0.044, cl.y + 0.016, 0.140)),
        "toe_l": Vector((cl.x + 0.062, cl.y - 0.185, 0.032)),
        "hip_r": Vector((cr.x * 0.72, cr.y * 0.85, 1.120)),
        "splice_r": Vector((cr.x, cr.y, cr.z)),
        "knee_r": Vector((cr.x - 0.020, cr.y - 0.008, 0.555)),
        "ankle_r": Vector((cr.x - 0.040, cr.y + 0.012, 0.140)),
        "toe_r": Vector((cr.x - 0.058, cr.y - 0.185, 0.032)),
    }


def build_lower_legs_and_viking_boots(
    meas: TripoAnatomyMeasurement, atlas_mat: bpy.types.Material
) -> bpy.types.Object:
    """
    Sculpts seamless lower thighs (matching the exact 32-angle polar contour of the Tripo stumps),
    brass-riveted dark leather knee guards, plush shaggy wolf-fur boot cuffs, and heavy
    crisscross-laced Giant Viking combat boots planted strictly flat on `Z = 0.000`.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    lm = get_leg_landmarks(meas)
    n_seg = 24

    for side_tag, sign, radii_32 in (
        ("l", +1.0, meas.thigh_l_radii),
        ("r", -1.0, meas.thigh_r_radii),
    ):
        sp = lm[f"splice_{side_tag}"]
        kn = lm[f"knee_{side_tag}"]
        an = lm[f"ankle_{side_tag}"]
        to = lm[f"toe_{side_tag}"]

        def sample_stump_r(ang: float) -> float:
            u = (ang % (2.0 * math.pi)) / (2.0 * math.pi) * len(radii_32)
            i0 = int(math.floor(u)) % len(radii_32)
            i1 = (i0 + 1) % len(radii_32)
            return float(lerp(float(radii_32[i0]), float(radii_32[i1]), u - math.floor(u)))

        # 1. Seamless Lower-Thigh to Upper-Calf Trousers
        # Starts 4.2cm UP inside the clean trimmed Tripo thigh cylinder, matches 100% flush at `sp.z`,
        # holds full Viking warrior breech volume down the lower thigh, and gathers smoothly into the knee guard!
        trouser_stations = [
            (sp + Vector((0.0, 0.0, 0.042)), 0.960, 1.00, 0.156, 0.160),
            (sp + Vector((0.0, 0.0, 0.015)), 0.994, 1.00, 0.156, 0.160),
            (sp,                             1.002, 1.00, 0.156, 0.160),
            (sp.lerp(kn, 0.35),              0.975, 0.78, 0.146, 0.150),
            (sp.lerp(kn, 0.68),              0.910, 0.35, 0.128, 0.132),
            (kn,                             1.000, 0.00, 0.112, 0.118),
            (kn.lerp(an, 0.26),              1.000, 0.00, 0.118, 0.124),
            (kn.lerp(an, 0.44),              1.000, 0.00, 0.106, 0.112),
        ]
        t_rings: list[list[Vector]] = []
        for ctr, r_mult, stump_w, rx_a, ry_a in trouser_stations:
            ring: list[Vector] = []
            for s in range(n_seg):
                ang = 2.0 * math.pi * s / n_seg
                ca, sa = math.cos(ang), math.sin(ang)
                r_stump = sample_stump_r(ang) * r_mult
                r_analytic = (rx_a * ry_a) / max(1e-5, math.hypot(ry_a * ca, rx_a * sa))
                r_final = lerp(r_analytic, r_stump, stump_w)
                ring.append(Vector((ctr.x + r_final * ca, ctr.y + r_final * sa, ctr.z)))
            t_rings.append(ring)
        loft_uv_rings(bm, uv_layer, t_rings, uv_rect=UV_TROUSERS, close_u=True, cap_start=True, cap_end=False)

        # Forward foot orientation vector in XY plane
        fwd_xy = Vector((to.x - an.x, to.y - an.y, 0.0)).normalized()
        lat_xy = Vector((-fwd_xy.y, fwd_xy.x, 0.0)).normalized()

        # 2. Brass-Riveted Dark Leather Viking Knee Guard + Wrap Strap
        strap_ring_0: list[Vector] = []
        strap_ring_1: list[Vector] = []
        for s in range(18):
            ang = 2.0 * math.pi * s / 18
            off = lat_xy * (0.115 * math.cos(ang)) + fwd_xy * (0.121 * math.sin(ang))
            strap_ring_0.append(kn + off + Vector((0.0, 0.0, -0.022)))
            strap_ring_1.append(kn + off * 1.01 + Vector((0.0, 0.0, +0.022)))
        loft_uv_rings(bm, uv_layer, [strap_ring_0, strap_ring_1], uv_rect=UV_BOOT_DARK, close_u=True)

        # Sculpted Shield-Shaped Patella Armor Plate
        kp_rings: list[list[Vector]] = []
        for dz, w_s, fwd_push in (
            (-0.068, 0.044, 0.116),
            (-0.025, 0.082, 0.132),
            (+0.022, 0.086, 0.134),
            (+0.064, 0.056, 0.120),
        ):
            c_plate = kn + Vector((0.0, 0.0, dz))
            arc_pts = []
            for k_a in range(7):
                af = lerp(-1.0, 1.0, k_a / 6.0)
                p_out = c_plate + lat_xy * (af * w_s) + fwd_xy * (fwd_push - 0.026 * (af ** 2))
                arc_pts.append(p_out)
            for k_a in range(6, -1, -1):
                af = lerp(-1.0, 1.0, k_a / 6.0)
                p_in = c_plate + lat_xy * (af * w_s * 0.92) + fwd_xy * (fwd_push - 0.016 - 0.024 * (af ** 2))
                arc_pts.append(p_in)
            kp_rings.append(arc_pts)
        loft_uv_rings(bm, uv_layer, kp_rings, uv_rect=UV_BOOT_DARK, close_u=True, cap_start=True, cap_end=True)

        for sx_r, sz_r in ((-0.048, +0.024), (+0.048, +0.024), (-0.042, -0.026), (+0.042, -0.026), (0.0, +0.044)):
            stud_p = kn + lat_xy * sx_r + fwd_xy * (0.133 - 0.15 * abs(sx_r)) + Vector((0.0, 0.0, sz_r))
            add_uv_dome_stud(bm, uv_layer, stud_p, fwd_xy, radius=0.010, height=0.008, uv_rect=UV_BRASS, n_seg=7)

        # 3. Plush Shaggy Multi-Tiered Silver-Ivory Wolf-Fur Boot Cuff (`Z ≈ 0.34 .. 0.47m`)
        cuff_c = kn.lerp(an, 0.36)
        cuff_rings: list[list[Vector]] = []
        for dz, rad_x, rad_y, jag_a in (
            (+0.062, 0.114, 0.120, 0.03),
            (+0.026, 0.146, 0.152, 0.07),
            (-0.018, 0.154, 0.160, 0.11),
            (-0.060, 0.126, 0.132, 0.13),
        ):
            ring = []
            for s in range(20):
                ang = 2.0 * math.pi * s / 20
                jag = 1.0 + jag_a * (0.6 * math.sin(s * 3.0) + 0.4 * math.cos(s * 5.0))
                z_jag = -0.020 * abs(math.sin(s * 3.5)) if dz < -0.02 else 0.0
                off = lat_xy * (rad_x * jag * math.cos(ang)) + fwd_xy * (rad_y * jag * math.sin(ang))
                ring.append(cuff_c + off + Vector((0.0, 0.0, dz + z_jag)))
            cuff_rings.append(ring)
        loft_uv_rings(bm, uv_layer, cuff_rings, uv_rect=UV_WOLF_FUR, close_u=True, cap_start=True, cap_end=True)

        # 14 Sculpted Shaggy Wolf-Fur Tufts around the Boot Cuff Rim
        for ti in range(14):
            ang = 2.0 * math.pi * ti / 14 + 0.15 * sign
            r_dir = (lat_xy * math.cos(ang) + fwd_xy * math.sin(ang)).normalized()
            p0 = cuff_c + r_dir * 0.128 + Vector((0.0, 0.0, 0.020))
            p1 = cuff_c + r_dir * 0.158 + Vector((0.0, 0.0, -0.028))
            p2 = cuff_c + r_dir * 0.142 + Vector((0.0, 0.0, -0.088 - 0.016 * (ti % 2)))
            add_swept_uv_tube(
                bm, uv_layer, [p0, p1, p2],
                [0.036, 0.026, 0.004], [0.022, 0.016, 0.003],
                uv_rect=UV_WOLF_FUR, n_seg=5, profile="diamond", up_hint=r_dir, taper_tip=True,
            )

        # 4. Heavy Laced Giant Viking Boot Shaft (`Z = 0.12 .. 0.42m`)
        shaft_rings: list[list[Vector]] = []
        for frac, rx_b, ry_b in (
            (0.35, 0.120, 0.126),
            (0.54, 0.116, 0.124),
            (0.74, 0.104, 0.116),
            (0.92, 0.098, 0.114),
            (1.00, 0.100, 0.118),
        ):
            cp = kn.lerp(an, frac)
            shaft_rings.append([
                cp + lat_xy * (rx_b * math.cos(2 * math.pi * s / 18)) + fwd_xy * (ry_b * math.sin(2 * math.pi * s / 18))
                for s in range(18)
            ])
        loft_uv_rings(bm, uv_layer, shaft_rings, uv_rect=UV_BOOT_DARK, close_u=True, cap_start=True, cap_end=True)

        # 5. Crisscross Front Leather Boot Laces + Antique Brass Lace Eyelets
        for lk in range(5):
            f0 = 0.45 + lk * 0.10
            f1 = f0 + 0.085
            c0 = kn.lerp(an, f0)
            c1 = kn.lerp(an, f1)
            r_f0 = lerp(0.125, 0.115, (f0 - 0.35) / 0.65)
            r_f1 = lerp(0.125, 0.115, (f1 - 0.35) / 0.65)
            for s_eye in (-1.0, +1.0):
                ep = c0 + lat_xy * (s_eye * 0.044) + fwd_xy * (r_f0 - 0.004)
                add_uv_dome_stud(bm, uv_layer, ep, fwd_xy, radius=0.0075, height=0.005, uv_rect=UV_BRASS, n_seg=6)
                lp_a = c0 + lat_xy * (s_eye * 0.042) + fwd_xy * r_f0
                lp_b = c1 + lat_xy * (-s_eye * 0.042) + fwd_xy * r_f1
                lp_m = lp_a.lerp(lp_b, 0.5) + fwd_xy * (0.008 if s_eye > 0 else 0.004)
                add_swept_uv_tube(
                    bm, uv_layer, [lp_a, lp_m, lp_b],
                    [0.0068, 0.0072, 0.0068], [0.0048, 0.0052, 0.0048],
                    uv_rect=UV_LACES, n_seg=5, up_hint=fwd_xy,
                )

        # 6. Heavy Grounded Viking Boot Foot & Flat Lugged Sole (`Z = 0.0000` strictly!)
        heel_xy = Vector((an.x, an.y, 0.0)) - fwd_xy * 0.102
        toe_xy = Vector((to.x, to.y, 0.0)) + fwd_xy * 0.092

        foot_rings: list[list[Vector]] = []
        for frac, half_w, z_top, z_bot in (
            (0.00, 0.082, 0.148, 0.000),
            (0.20, 0.100, 0.162, 0.000),
            (0.48, 0.106, 0.136, 0.000),
            (0.74, 0.112, 0.106, 0.000),
            (0.91, 0.094, 0.082, 0.000),
            (1.00, 0.056, 0.052, 0.004),
        ):
            b_xy = heel_xy.lerp(toe_xy, frac)
            ring = []
            for s in range(14):
                ang = 2.0 * math.pi * s / 14
                ca, sa = math.cos(ang), math.sin(ang)
                lat_d = math.copysign(abs(ca) ** 0.65, ca) * half_w
                if sa >= 0.0:
                    zv = lerp(z_bot + 0.028, z_top, sa ** 0.76)
                else:
                    # Strictly flat bottom sole at Z = z_bot (0.000) across the tread!
                    zv = z_bot if abs(ca) < 0.86 else lerp(z_bot, z_bot + 0.026, (abs(ca) - 0.86) / 0.14)
                ring.append(b_xy + lat_xy * lat_d + Vector((0.0, 0.0, zv)))
            foot_rings.append(ring)
        loft_uv_rings(bm, uv_layer, foot_rings, uv_rect=UV_BOOT_DARK, close_u=True, cap_start=True, cap_end=True)

        # Brass Toe-Cap Trim Rivets
        for af in (-0.65, 0.0, +0.65):
            tp = heel_xy.lerp(toe_xy, 0.83) + lat_xy * (af * 0.082) + Vector((0.0, 0.0, 0.084 - 0.015 * abs(af)))
            add_uv_dome_stud(bm, uv_layer, tp, Vector((0.0, 0.0, 1.0)) * 0.6 + fwd_xy * 0.8, 0.0075, 0.005, UV_BRASS, 6)

    return finalize_bmesh_object("Loki_VikingLegsAndBoots", bm, atlas_mat, smooth=True, shade_angle_deg=52.0)


def build_feathered_cloak_extension(
    meas: TripoAnatomyMeasurement, atlas_mat: bpy.types.Material
) -> bpy.types.Object:
    """
    Extends the bottom-sliced purple feathered cloak seamlessly from `z_crop` (`~0.74m`)
    down to `Z ≈ 0.17m`, terminating in dramatic layered pointed anime feather/pelt locks.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    xs = meas.cape_xs
    yin = meas.cape_y_in
    yout = meas.cape_y_out
    n_cols = len(xs)
    n_rows = 8

    outer_grid: list[list[Vector]] = []
    inner_grid: list[list[Vector]] = []

    for r in range(n_rows):
        rf = r / (n_rows - 1)
        row_o: list[Vector] = []
        row_i: list[Vector] = []
        for c in range(n_cols):
            cf = lerp(-1.0, 1.0, c / (n_cols - 1))
            x0 = float(xs[c])
            yi0 = float(yin[c])
            yo0 = float(yout[c])
            ymid0 = 0.5 * (yi0 + yo0)
            half_th0 = max(0.022, 0.5 * (yo0 - yi0))

            # Row 0 tucks 4.5cm UP and slightly inside the open Tripo cape shell;
            # Row 1 matches z_crop flush; lower rows flare gracefully into 9 pointed feathered tails!
            if r == 0:
                z = meas.z_crop + 0.055
                flare = 0.985
                th_scale = 0.68
                pleat = 0.0
                jag_z = 0.0
            elif r == 1:
                z = meas.z_crop + 0.006
                flare = 1.000
                th_scale = 0.98
                pleat = 0.0
                jag_z = 0.0
            else:
                tf = (r - 1) / (n_rows - 2)
                flare = 1.0 + 0.09 * (tf ** 1.15)
                th_scale = lerp(0.95, 0.22, tf ** 1.25)
                # Subtle natural broad fur drape (not mechanical accordion stripes!)
                pleat = 0.014 * (tf ** 0.95) * math.sin(cf * math.pi * 3.5)
                feather_tooth = abs(math.cos(cf * math.pi * 4.5))
                jag_z = -0.135 * (tf ** 2.2) * feather_tooth
                z = lerp(meas.z_crop + 0.006, 0.275, tf) + jag_z

            x = x0 * flare
            y_drift = 0.045 * (max(0.0, rf - 0.15) ** 1.2) * (1.0 - 0.35 * (cf ** 2))
            ymid = ymid0 + y_drift + pleat
            nrm = Vector((cf * 0.32, 1.0, 0.0)).normalized()
            row_o.append(Vector((x, ymid, z)) + nrm * (half_th0 * th_scale))
            row_i.append(Vector((x, ymid, z)) - nrm * (half_th0 * th_scale))
        outer_grid.append(row_o)
        inner_grid.append(row_i)

    vo = [[bm.verts.new(p) for p in row] for row in outer_grid]
    vi = [[bm.verts.new(p) for p in row] for row in inner_grid]

    def set_quad_uv(
        face: bmesh.types.BMFace, c0: int, c1: int, r0: int, r1: int, rect: tuple[float, float, float, float]
    ) -> None:
        ru0, rv0, ru1, rv1 = rect
        ua = lerp(ru0, ru1, c0 / (n_cols - 1))
        ub = lerp(ru0, ru1, c1 / (n_cols - 1))
        va = lerp(rv1, rv0, r0 / (n_rows - 1))
        vb = lerp(rv1, rv0, r1 / (n_rows - 1))
        for lp, uv_p in zip(face.loops, ((ua, va), (ub, va), (ub, vb), (ua, vb))):
            lp[uv_layer].uv = uv_p

    for r in range(n_rows - 1):
        for c in range(n_cols - 1):
            f_out = bm.faces.new((vo[r][c], vo[r][c + 1], vo[r + 1][c + 1], vo[r + 1][c]))
            set_quad_uv(f_out, c, c + 1, r, r + 1, UV_CLOAK_EXT)
            f_in = bm.faces.new((vi[r][c + 1], vi[r][c], vi[r + 1][c], vi[r + 1][c + 1]))
            set_quad_uv(f_in, c + 1, c, r, r + 1, UV_CLOAK_INNER)

    # Stitch outer/inner perimeter watertight
    for c in range(n_cols - 1):
        f_top = bm.faces.new((vo[0][c + 1], vo[0][c], vi[0][c], vi[0][c + 1]))
        set_quad_uv(f_top, c + 1, c, 0, 0, UV_CLOAK_INNER)
        f_bot = bm.faces.new((vo[-1][c], vo[-1][c + 1], vi[-1][c + 1], vi[-1][c]))
        set_quad_uv(f_bot, c, c + 1, n_rows - 1, n_rows - 1, UV_CLOAK_EXT)
    for r in range(n_rows - 1):
        f_l = bm.faces.new((vo[r][0], vo[r + 1][0], vi[r + 1][0], vi[r][0]))
        set_quad_uv(f_l, 0, 0, r, r + 1, UV_CLOAK_EXT)
        f_r = bm.faces.new((vo[r + 1][-1], vo[r][-1], vi[r][-1], vi[r + 1][-1]))
        set_quad_uv(f_r, n_cols - 1, n_cols - 1, r + 1, r, UV_CLOAK_EXT)

    # Sculpted shaggy feathered fur locks ONLY along the left & right side margins (`c = 0, 1` and `n_cols-2, n_cols-1`)
    # continuing the exact side-feather silhouette of Tripo's upper cloak without breaking the smooth back pelt!
    for side_c, side_sign in ((0, -1.0), (n_cols - 1, +1.0)):
        for tier_r in (1, 3, 5):
            p_root = outer_grid[tier_r][side_c] + Vector((-side_sign * 0.018, -0.010, 0.035))
            out_d = Vector((side_sign * 0.92, 0.38, 0.0)).normalized()
            p_mid = p_root + out_d * 0.042 + Vector((0.0, 0.0, -0.095))
            p_tip = p_root + out_d * 0.064 + Vector((0.0, 0.010, -0.205))
            add_swept_uv_tube(
                bm, uv_layer, [p_root, p_mid, p_tip],
                [0.044, 0.032, 0.004], [0.020, 0.014, 0.003],
                uv_rect=UV_CLOAK_EXT, n_seg=5, profile="diamond", up_hint=out_d, taper_tip=True,
            )

    return finalize_bmesh_object("Loki_FeatheredCloakExt", bm, atlas_mat, smooth=True, shade_angle_deg=62.0)


# ============================================================================
# FORM 0 EXCLUSIVE: 4-LAYER X-CRISSCROSS WHITE CLOTH BLINDFOLD (`bịt mắt`)
# ============================================================================

def build_crisscross_blindfold(
    tripo_obj: bpy.types.Object, atlas_mat: bpy.types.Material
) -> bpy.types.Object:
    """
    Raycasts the exact 3D face & brow contour of `tripo_obj` beneath the Viking helmet rim
    and builds 4 overlapping X-crisscrossed white/ivory cloth bandage wraps (`bịt mắt`) +
    two fluttering temple tie tails — matching `loki_elbaf.jpg` 1:1 while keeping Loki's
    protruding nose tip, wide fanged grin, tongue, pink braids, and helmet 100% uncovered!
    """
    deps = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(tripo_obj, deps)

    # Head center axis in standing Giant world space
    cx_h, cy_h = 0.000, 0.011

    def sample_conformal_head_point(theta_rad: float, z: float, extra_offset: float) -> tuple[Vector, Vector]:
        """
        Returns `(surface_pos, outward_normal)` conforming tightly to Loki's face/brow/nose-bridge
        across `|theta| <= 38°`, and tucking smoothly behind his pink sidelocks against his temples
        for `|theta| > 38°`.
        """
        st, ct = math.sin(theta_rad), -math.cos(theta_rad)
        ray_dir = Vector((-st, -ct, 0.0))
        out_dir = Vector((st, ct, 0.0))

        # Baseline taut anatomical head-band envelope bridging cleanly over concave eye sockets,
        # tapering cleanly INSIDE the pink sidelocks & helmet sides (`|deg| > 38°`) so ZERO cloth
        # ever pokes out through the outer pink hair or horn base!
        deg_abs = abs(math.degrees(theta_rad))
        nose_bump = 0.0135 * math.exp(-((deg_abs / 13.0) ** 2)) * smoothstep(2.352, 2.378, z)
        brow_arch = 0.0045 * smoothstep(2.382, 2.402, z) * math.cos(clamp(theta_rad * 1.4, -1.5, 1.5))
        r_oval = lerp(0.1085, 0.0820, smoothstep(32.0, 72.0, deg_abs)) + nose_bump + brow_arch

        r_surf = r_oval
        if deg_abs <= 40.0:
            # Raycast inward from r=0.130m (inside horns & Ragnir, outside face, below helmet rim overhang)
            z_probe = min(z, 2.393)
            orig = Vector((cx_h + st * 0.130, cy_h + ct * 0.130, z_probe))
            loc, _, _, _ = bvh.ray_cast(orig, ray_dir, 0.065)
            if loc is not None:
                r_hit = math.hypot(loc.x - cx_h, loc.y - cy_h)
                # Blend away near ±36..40° so we tuck cleanly INSIDE the pink braids rather than riding over them
                w_bvh = 1.0 - smoothstep(31.0, 39.0, deg_abs)
                r_clamped = clamp(r_hit, r_oval - 0.003, 0.1235)
                r_surf = lerp(r_oval, max(r_oval, r_clamped), w_bvh)

        r_final = r_surf + extra_offset
        return Vector((cx_h + st * r_final, cy_h + ct * r_final, z)), out_dir

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    def add_bandage_wrap_strip(
        theta_start_deg: float,
        theta_end_deg: float,
        z_center_fn: Callable[[float], float],
        half_width_fn: Callable[[float], float],
        offset_mm: float,
        thickness_mm: float = 2.0,
        n_len: int = 34,
        n_wid: int = 5,
    ) -> None:
        rings: list[list[Vector]] = []
        off = offset_mm * 0.001
        thk = thickness_mm * 0.001

        for i in range(n_len):
            u = i / (n_len - 1)
            th = math.radians(lerp(theta_start_deg, theta_end_deg, u))
            zc = z_center_fn(th)
            hw = half_width_fn(th)

            # Build closed 2*(n_wid) cross-section ring (outer cloth face + beveled inner cloth face)
            outer_pts: list[Vector] = []
            inner_pts: list[Vector] = []
            for j in range(n_wid):
                vf = lerp(-1.0, 1.0, j / (n_wid - 1))
                z_pt = zc + vf * hw
                crown = math.sqrt(max(0.0, 1.0 - (vf ** 2) * 0.75))
                p_base, nrm = sample_conformal_head_point(th, z_pt, off)
                outer_pts.append(p_base + nrm * (thk * crown))
                inner_pts.append(p_base - nrm * (thk * 0.45))
            rings.append(outer_pts + list(reversed(inner_pts)))

        # Map outer & inner strip faces cleanly across UV_BLINDFOLD so dark manga ink borders sit on strap edges!
        u0, v0, u1, v1 = UV_BLINDFOLD
        bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
        ring_len = len(bm_rings[0])
        # V coordinate peaks at bottom/top edges (0.0 and 1.0 of UV_BLINDFOLD) for crisp ink outlines!
        v_profile: list[float] = []
        for j in range(n_wid):
            v_profile.append(lerp(v0, v1, j / (n_wid - 1)))
        for j in range(n_wid):
            v_profile.append(lerp(v1, v0, j / (n_wid - 1)))

        for i in range(n_len - 1):
            ua = lerp(u0, u1, i / (n_len - 1))
            ub = lerp(u0, u1, (i + 1) / (n_len - 1))
            r0_v, r1_v = bm_rings[i], bm_rings[i + 1]
            for k in range(ring_len):
                kn = (k + 1) % ring_len
                va, vb = v_profile[k], v_profile[kn]
                try:
                    f = bm.faces.new((r0_v[k], r0_v[kn], r1_v[kn], r1_v[k]))
                    for lp, uv_p in zip(f.loops, ((ua, va), (ua, vb), (ub, vb), (ub, va))):
                        lp[uv_layer].uv = uv_p
                except ValueError:
                    pass

    # Layer 1: Upper Brow Foundation Wrap (tucks snugly right under the brass Viking helmet rim at Z=2.402m)
    add_bandage_wrap_strip(
        theta_start_deg=-78.0,
        theta_end_deg=+78.0,
        z_center_fn=lambda th: 2.389 - 0.006 * (1.0 - math.cos(clamp(th, -1.6, 1.6))),
        half_width_fn=lambda th: 0.0135,
        offset_mm=1.6,
        thickness_mm=1.8,
        n_len=32,
    )

    # Layer 2: Lower Eye-Socket Wrap (arches cleanly +10mm ABOVE nose tip at Z=2.356m while sealing lower eyes & cheekbones!)
    add_bandage_wrap_strip(
        theta_start_deg=-76.0,
        theta_end_deg=+76.0,
        z_center_fn=lambda th: 2.362 + 0.0155 * math.exp(-((math.degrees(th) / 18.0) ** 2)),
        half_width_fn=lambda th: 0.0130 - 0.0020 * math.exp(-((math.degrees(th) / 15.0) ** 2)),
        offset_mm=2.4,
        thickness_mm=1.9,
        n_len=32,
    )

    # Layer 3: Iconic X-Crisscross Strap A (High Right Brow -> Upper Nose Bridge -> Lower Left Cheekbone)
    add_bandage_wrap_strip(
        theta_start_deg=-74.0,
        theta_end_deg=+74.0,
        z_center_fn=lambda th: 2.377 - 0.019 * math.sin(clamp(th * 1.45, -1.35, 1.35)) + 0.004 * math.exp(-((math.degrees(th) / 16.0) ** 2)),
        half_width_fn=lambda th: 0.0128,
        offset_mm=3.5,
        thickness_mm=2.0,
        n_len=32,
    )

    # Layer 4: Iconic X-Crisscross Strap B (High Left Brow -> Upper Nose Bridge -> Lower Right Cheekbone, crossing OVER Strap A!)
    add_bandage_wrap_strip(
        theta_start_deg=-74.0,
        theta_end_deg=+74.0,
        z_center_fn=lambda th: 2.378 + 0.019 * math.sin(clamp(th * 1.45, -1.35, 1.35)) + 0.004 * math.exp(-((math.degrees(th) / 16.0) ** 2)),
        half_width_fn=lambda th: 0.0128,
        offset_mm=4.9,
        thickness_mm=2.1,
        n_len=32,
    )

    # Layer 5: Subtle High Diagonal Brow Fold right under left-center helmet rim (matches 4-fold weave in loki_elbaf.jpg!)
    add_bandage_wrap_strip(
        theta_start_deg=-46.0,
        theta_end_deg=+56.0,
        z_center_fn=lambda th: 2.392 - 0.008 * math.sin(clamp(th * 1.6, -1.2, 1.2)),
        half_width_fn=lambda th: 0.0095 * math.cos(clamp((th - 0.15) * 1.3, -1.3, 1.3)),
        offset_mm=5.8,
        thickness_mm=1.6,
        n_len=20,
    )

    return finalize_bmesh_object("Loki_CrisscrossBlindfold", bm, atlas_mat, smooth=True, shade_angle_deg=58.0)


# ============================================================================
# FORM 1 EXCLUSIVE: BLAZING CONQUEROR'S HAKI LIGHTNING ON RAGNIR (`Emission=3.8`)
# ============================================================================

def build_unchained_ragnir_haki_lightning() -> list[bpy.types.Object]:
    """
    Sculpts jagged branching crimson-scarlet, obsidian-black, and electric-violet
    Conqueror's Haki lightning bolts (`Emission Strength = 3.8`) surging around Ragnir's
    massive stone hammerhead (`C_hammer ≈ (+0.64, +0.03, 2.54)`).
    """
    mat_crimson = make_emissive_haki_material("Loki_HakiCrimsonLightning", "#ff1744", "#ff1e56", emit_strength=3.8)
    mat_violet = make_emissive_haki_material("Loki_HakiVioletLightning", "#d946ef", "#a855f7", emit_strength=3.8)
    mat_core = make_emissive_haki_material("Loki_HakiObsidianCore", "#0c0206", "#be123c", emit_strength=1.4)

    bm_crim = bmesh.new()
    uv_c = bm_crim.loops.layers.uv.new("UVMap")
    bm_viol = bmesh.new()
    uv_v = bm_viol.loops.layers.uv.new("UVMap")
    bm_core = bmesh.new()
    uv_k = bm_core.loops.layers.uv.new("UVMap")

    def add_bolt(
        bm_t: bmesh.types.BMesh,
        uv_t: bmesh.types.BMLayerItem,
        pts_raw: Sequence[tuple[float, float, float]],
        r_base: float,
    ) -> None:
        pts = [Vector(p) for p in pts_raw]
        m = len(pts)
        rads = [r_base * (0.42 + 0.65 * math.sin(math.pi * k / max(1, m - 1))) for k in range(m)]
        rads[0] = r_base * 0.65
        rads[-1] = 0.002
        add_swept_uv_tube(
            bm_t, uv_t, pts, rads, [r * 0.72 for r in rads],
            uv_rect=(0.0, 0.0, 1.0, 1.0), n_seg=4, profile="diamond", taper_tip=True,
        )

    # Primary Blazing Crimson-Scarlet Conqueror's Haki Arcs hugging Ragnir's stone hammerhead
    # (strictly above Hand_L at Z >= 2.33m and clear of the left horn at X >= 0.44m!)
    crimson_arcs = [
        # Front-center stone face jagged Haki crackle -> top crest
        [(0.52, -0.20, 2.34), (0.58, -0.24, 2.44), (0.53, -0.21, 2.55), (0.63, -0.25, 2.68), (0.59, -0.16, 2.81), (0.69, -0.09, 2.94)],
        # Outer striking face sweeping crown bolt
        [(0.80, -0.19, 2.33), (0.93, -0.23, 2.45), (0.87, -0.13, 2.59), (0.99, -0.07, 2.74), (0.89, +0.06, 2.90)],
        # Upper-inner bevel corner -> top crown surge
        [(0.46, -0.14, 2.46), (0.43, -0.19, 2.57), (0.50, -0.17, 2.70), (0.46, -0.08, 2.83), (0.57, +0.02, 2.95)],
        # Back stone face -> upper thunder tail
        [(0.55, +0.25, 2.36), (0.65, +0.32, 2.50), (0.59, +0.28, 2.66), (0.73, +0.34, 2.81), (0.84, +0.21, 2.93)],
        # Outer-back lower corner -> upper-right rim burst
        [(0.85, +0.16, 2.29), (0.96, +0.23, 2.43), (0.91, +0.15, 2.57), (1.01, +0.19, 2.71)],
    ]
    for arc in crimson_arcs:
        add_bolt(bm_crim, uv_c, arc, r_base=0.0155)
        core_arc = [(x + 0.004, y - 0.005, z + 0.003) for (x, y, z) in arc]
        add_bolt(bm_core, uv_k, core_arc, r_base=0.0095)

    # Secondary Electric-Violet Haki Forking Sparks (matches violet rim lightning in loki_ragnir_unchained.jpg!)
    violet_arcs = [
        [(0.58, -0.23, 2.44), (0.69, -0.28, 2.50), (0.77, -0.23, 2.60), (0.85, -0.27, 2.70)],
        [(0.87, -0.13, 2.59), (0.99, -0.18, 2.65), (1.05, -0.11, 2.78)],
        [(0.46, -0.08, 2.83), (0.42, -0.14, 2.91), (0.51, -0.10, 3.00)],
        [(0.65, +0.31, 2.50), (0.51, +0.35, 2.60), (0.47, +0.27, 2.74)],
        [(0.69, -0.05, 2.84), (0.77, -0.13, 2.94), (0.71, -0.03, 3.02)],
    ]
    for arc in violet_arcs:
        add_bolt(bm_viol, uv_v, arc, r_base=0.0115)

    return [
        finalize_bmesh_object("Loki_RagnirHakiLightningCrimson", bm_crim, mat_crimson, smooth=False),
        finalize_bmesh_object("Loki_RagnirHakiLightningViolet", bm_viol, mat_violet, smooth=False),
        finalize_bmesh_object("Loki_RagnirHakiLightningCore", bm_core, mat_core, smooth=False),
    ]


# ============================================================================
# 21-BONE `LokiArmature`, COHERENT TWO-HANDED SKINNING & 9 NLA ANIMATIONS
# ============================================================================

def build_loki_armature(meas: TripoAnatomyMeasurement) -> bpy.types.Object:
    lm = get_leg_landmarks(meas)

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

    # Spine & Head Chain (5 bones)
    add_bone("Hips",  Vector((0.000, -0.020, 1.140)), Vector((0.000, -0.025, 1.350)))
    add_bone("Spine", Vector((0.000, -0.025, 1.350)), Vector((0.000, -0.030, 1.650)), "Hips")
    add_bone("Chest", Vector((0.000, -0.030, 1.650)), Vector((0.000, -0.020, 2.080)), "Spine")
    add_bone("Neck",  Vector((0.000, -0.020, 2.080)), Vector((0.000, -0.020, 2.235)), "Chest")
    add_bone("Head",  Vector((0.000, -0.020, 2.235)), Vector((0.000, -0.020, 2.560)), "Neck")

    # Left Arm Chain gripping upper Ragnir shaft (4 bones)
    add_bone("Shoulder_L", Vector((+0.130, +0.000, 2.040)), Vector((+0.335, +0.010, 2.050)), "Chest")
    add_bone("UpperArm_L", Vector((+0.335, +0.010, 2.050)), Vector((+0.555, -0.025, 1.825)), "Shoulder_L")
    add_bone("LowerArm_L", Vector((+0.555, -0.025, 1.825)), Vector((+0.415, -0.180, 2.085)), "UpperArm_L")
    add_bone("Hand_L",     Vector((+0.415, -0.180, 2.085)), Vector((+0.375, -0.215, 2.185)), "LowerArm_L")

    # Right Arm Chain gripping lower Ragnir shaft (4 bones)
    add_bone("Shoulder_R", Vector((-0.130, +0.000, 2.040)), Vector((-0.345, +0.010, 2.040)), "Chest")
    add_bone("UpperArm_R", Vector((-0.345, +0.010, 2.040)), Vector((-0.555, -0.075, 1.695)), "Shoulder_R")
    add_bone("LowerArm_R", Vector((-0.555, -0.075, 1.695)), Vector((-0.340, -0.315, 1.475)), "UpperArm_R")
    add_bone("Hand_R",     Vector((-0.340, -0.315, 1.475)), Vector((-0.275, -0.375, 1.395)), "LowerArm_R")

    # Left & Right A-Stance Giant Legs (6 bones)
    for s_tag in ("L", "R"):
        k = s_tag.lower()
        add_bone(f"UpperLeg_{s_tag}", lm[f"hip_{k}"], lm[f"knee_{k}"], "Hips")
        add_bone(f"LowerLeg_{s_tag}", lm[f"knee_{k}"], lm[f"ankle_{k}"], f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}",     lm[f"ankle_{k}"], lm[f"toe_{k}"], f"LowerLeg_{s_tag}")

    # Royal Feathered Cloak Chain (2 bones)
    add_bone("Cape_Top", Vector((0.000, +0.250, 1.940)), Vector((0.000, +0.350, 1.040)), "Chest")
    add_bone("Cape_Low", Vector((0.000, +0.350, 1.040)), Vector((0.000, +0.450, 0.220)), "Cape_Top")

    # Dedicated Dynamic Ragnir Warhammer Grip Bone (22nd bone, parented to Chest)
    # Centered on Ragnir's diagonal two-handed grip in front of Loki's chest so the entire
    # warhammer + both gloved hands + Haki lightning swing dynamically as one rigid weapon!
    add_bone("Ragnir_Grip", Vector((+0.040, -0.285, 1.720)), Vector((+0.040, -0.285, 2.070)), "Chest")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def _seg_dist_and_t(p: Vector, a: Vector, b: Vector) -> tuple[float, float]:
    ab = b - a
    l2 = ab.length_squared
    if l2 < 1e-8:
        return (p - a).length, 0.0
    t = clamp((p - a).dot(ab) / l2, 0.0, 1.0)
    return (p - (a + ab * t)).length, t


def assign_harmonious_weights(
    arm_obj: bpy.types.Object, mesh_objs: Sequence[bpy.types.Object]
) -> None:
    """
    Assigns smooth, distortion-free skinning weights across the Tripo upper mesh,
    sculpted lower legs/boots, feathered cloak extension, blindfold, and Haki lightning.

    Dynamic Two-Handed Ragnir Rigging Rule:
      - Exact topological flood-fill from Ragnir's hammerhead (stopping cleanly at the two wrist
        cut bands) isolates 100% of Ragnir (hammerhead, neck, diagonal shaft, pommel) + BOTH
        gloved hands -> weighted strictly 1.0 to `Ragnir_Grip` (ZERO chest/horn/cloak leak,
        ZERO rubber shaft bending, ZERO hand detachment!).
      - Both forearms (`LowerArm_L/R`) and upper arms (`UpperArm_L/R`) smoothly blend by exact
        geodesic distance from the wrist (`1.0 Ragnir_Grip` -> `0.60` mid-forearm -> `0.25` elbow
        -> `0.0` deltoid) into `UpperArm_L/R` & `Chest`, so both arms & gauntlets follow Ragnir
        fluidly like real two-handed warhammer IK!
    """
    import heapq
    from collections import deque

    def apply_weight_fn(obj: bpy.types.Object, fn: Callable[[int, Vector], dict[str, float]]) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        vgs: dict[str, bpy.types.VertexGroup] = {}
        for v in obj.data.vertices:
            wmap = fn(v.index, v.co)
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

    def leg_weights(_idx: int, p: Vector) -> dict[str, float]:
        s_tag = "L" if p.x >= 0.0 else "R"
        z = p.z
        if z > 1.04:
            t = smoothstep(1.04, 1.18, z)
            return {"Hips": 0.45 + 0.55 * t, f"UpperLeg_{s_tag}": 0.55 * (1.0 - t)}
        if z > 0.49:
            t = smoothstep(0.49, 0.62, z)
            return {f"UpperLeg_{s_tag}": t, f"LowerLeg_{s_tag}": 1.0 - t}
        if z > 0.10:
            t = smoothstep(0.10, 0.19, z)
            return {f"LowerLeg_{s_tag}": t, f"Foot_{s_tag}": 1.0 - t}
        return {f"Foot_{s_tag}": 1.0}

    def cloak_weights(_idx: int, p: Vector) -> dict[str, float]:
        z = p.z
        if z > 1.72:
            t = smoothstep(1.72, 2.02, z)
            return {"Chest": 0.40 + 0.60 * t, "Cape_Top": 0.60 * (1.0 - t)}
        if z > 0.96:
            t = smoothstep(0.96, 1.72, z)
            return {"Cape_Top": 0.45 + 0.55 * t, "Cape_Low": 0.55 * (1.0 - t)}
        t = smoothstep(0.32, 0.96, z)
        return {"Cape_Top": 0.25 * t, "Cape_Low": 1.0 - 0.25 * t}

    def compute_tripo_ragnir_topology(obj: bpy.types.Object) -> tuple[set[int], dict[int, float], dict[int, float]]:
        """
        Builds vertex adjacency on the welded Tripo upper mesh to cleanly isolate:
          - `ragnir_set`: 100% of Ragnir hammerhead, shaft, pommel, and both gripping gloved hands
          - `geo_l`, `geo_r`: geodesic surface distances (in meters) from Left/Right wrist cuffs
            along each forearm -> elbow -> bicep -> deltoid.
        """
        verts = obj.data.vertices
        n_v = len(verts)
        adj: list[list[tuple[int, float]]] = [[] for _ in range(n_v)]
        for e in obj.data.edges:
            a, b = e.vertices[0], e.vertices[1]
            elen = (verts[a].co - verts[b].co).length
            adj[a].append((b, elen))
            adj[b].append((a, elen))

        el_l, wr_l = Vector((+0.555, -0.025, 1.825)), Vector((+0.415, -0.180, 2.085))
        el_r, wr_r = Vector((-0.555, -0.075, 1.695)), Vector((-0.340, -0.315, 1.475))

        def is_wrist_l(p: Vector) -> bool:
            dl, tl = _seg_dist_and_t(p, el_l, wr_l)
            return dl < 0.16 and 0.45 < tl < 0.85

        def is_wrist_r(p: Vector) -> bool:
            dr, tr = _seg_dist_and_t(p, el_r, wr_r)
            return dr < 0.16 and 0.45 < tr < 0.85

        # 1. Flood-fill Ragnir + both gloved hands from hammerhead crown seed
        seeds = [v.index for v in verts if v.co.x > 0.70 and v.co.z > 2.50]
        ragnir_set: set[int] = set(seeds)
        border_l: set[int] = set()
        border_r: set[int] = set()
        q: deque[int] = deque(seeds)
        while q:
            cur = q.popleft()
            for nb, _ in adj[cur]:
                if nb in ragnir_set:
                    continue
                p_nb = verts[nb].co
                if is_wrist_l(p_nb):
                    border_l.add(nb)
                    continue
                if is_wrist_r(p_nb):
                    border_r.add(nb)
                    continue
                ragnir_set.add(nb)
                q.append(nb)

        # 2. Exact Dijkstra geodesic distance from each wrist border back up the arm
        def run_dijkstra(border: set[int], max_dist: float) -> dict[int, float]:
            dist_map: dict[int, float] = {i: 0.0 for i in border}
            heap: list[tuple[float, int]] = [(0.0, i) for i in border]
            heapq.heapify(heap)
            while heap:
                cd, ci = heapq.heappop(heap)
                if cd > dist_map.get(ci, 1e9) + 1e-6 or cd > max_dist:
                    continue
                for nb, elen in adj[ci]:
                    if nb in ragnir_set:
                        continue
                    nd = cd + elen
                    if nd < max_dist and nd < dist_map.get(nb, 1e9):
                        dist_map[nb] = nd
                        heapq.heappush(heap, (nd, nb))
            return dist_map

        geo_l = run_dijkstra(border_l, max_dist=0.62)
        geo_r = run_dijkstra(border_r, max_dist=0.68)
        print(
            f"[RagnirRig] Topology isolated: Ragnir+Hands={len(ragnir_set):,} verts | "
            f"ArmL={len(geo_l):,} | ArmR={len(geo_r):,} (border L={len(border_l)}, R={len(border_r)})",
            flush=True,
        )
        return ragnir_set, geo_l, geo_r

    def make_tripo_upper_weight_fn(obj: bpy.types.Object) -> Callable[[int, Vector], dict[str, float]]:
        ragnir_set, geo_l, geo_r = compute_tripo_ragnir_topology(obj)

        def tripo_upper_weights(vi: int, p: Vector) -> dict[str, float]:
            x, y, z = p.x, p.y, p.z

            # 1. 100% Rigid Ragnir Warhammer (hammerhead, shaft, pommel) + BOTH Gloved Hands!
            if vi in ragnir_set:
                return {"Ragnir_Grip": 1.0}

            # 2. Head, Face, Viking Helmet & Twin Horns (`z > 2.16, |x| < 0.255, y < 0.175`)
            if z > 2.16 and abs(x) < 0.255 and y < 0.175:
                if z < 2.26:
                    t = smoothstep(2.16, 2.26, z)
                    return {"Chest": (1.0 - t) * 0.45, "Neck": 0.55 * (1.0 - t) + 0.30 * t, "Head": 0.70 * t}
                return {"Head": 1.0}

            # 3. Flowing Back Pink Hair & Royal Feathered Cloak (`y > 0.185` or wide lower cloak sides)
            if (y > 0.185 and z < 2.12) or (abs(x) > 0.52 and z < 1.38 and y > -0.12):
                w_cloak = smoothstep(0.16, 0.25, y) if abs(x) <= 0.52 else 1.0
                cw = cloak_weights(vi, p)
                if w_cloak >= 0.98:
                    return cw
                out: dict[str, float] = {"Chest": (1.0 - w_cloak) * 0.7, "Spine": (1.0 - w_cloak) * 0.3}
                for k_b, v_b in cw.items():
                    out[k_b] = out.get(k_b, 0.0) + w_cloak * v_b
                return out

            # 4. Left & Right Elastic IK-Style Forearms & Upper Arms following `Ragnir_Grip` smoothly!
            #    Wrist (geo=0) -> 1.0 Ragnir_Grip; Mid-Forearm (0.14) -> ~0.62 Ragnir + 0.38 UpperArm;
            #    Elbow (0.26) -> ~0.25 Ragnir + 0.55 UpperArm + 0.20 Chest; Deltoid (0.50+) -> 1.0 Chest!
            dl = geo_l.get(vi)
            if dl is not None and x > 0.24 and y < 0.14 and z > 1.60:
                lat_guard = smoothstep(0.24, 0.38, x) * smoothstep(0.10, -0.02, y)
                w_grip = (1.0 - smoothstep(0.01, 0.34, dl)) * (1.0 if dl < 0.13 else lat_guard)
                w_uarm = smoothstep(0.03, 0.20, dl) * (1.0 - smoothstep(0.30, 0.50, dl)) * lat_guard * 0.85
                if w_grip + w_uarm > 0.01:
                    w_tot_arm = min(1.0, w_grip + w_uarm)
                    if w_grip + w_uarm > 1.0:
                        s_norm = 1.0 / (w_grip + w_uarm)
                        w_grip *= s_norm
                        w_uarm *= s_norm
                    w_chest = max(0.0, 1.0 - w_tot_arm)
                    return {"Ragnir_Grip": w_grip, "UpperArm_L": w_uarm, "Chest": w_chest}

            dr = geo_r.get(vi)
            if dr is not None and x < -0.24 and y < 0.14 and z > 1.25:
                lat_guard = smoothstep(0.24, 0.38, -x) * smoothstep(0.10, -0.02, y)
                w_grip = (1.0 - smoothstep(0.01, 0.38, dr)) * (1.0 if dr < 0.15 else lat_guard)
                w_uarm = smoothstep(0.03, 0.22, dr) * (1.0 - smoothstep(0.36, 0.56, dr)) * lat_guard * 0.85
                if w_grip + w_uarm > 0.01:
                    w_tot_arm = min(1.0, w_grip + w_uarm)
                    if w_grip + w_uarm > 1.0:
                        s_norm = 1.0 / (w_grip + w_uarm)
                        w_grip *= s_norm
                        w_uarm *= s_norm
                    w_chest = max(0.0, 1.0 - w_tot_arm)
                    return {"Ragnir_Grip": w_grip, "UpperArm_R": w_uarm, "Chest": w_chest}

            # 5. Upper Thighs & Purple Waist Kilt (`z < 1.15, |x| <= 0.52`)
            if z < 1.15:
                s_tag = "L" if x >= 0.0 else "R"
                kilt_hip_bias = (1.0 - smoothstep(0.08, 0.20, abs(x))) * smoothstep(0.92, 1.06, z)
                t_hip = clamp(smoothstep(0.92, 1.15, z) + 0.55 * kilt_hip_bias, 0.0, 1.0)
                return {"Hips": t_hip, f"UpperLeg_{s_tag}": 1.0 - t_hip}

            # 6. Waist, Belt, Abs & Upper Torso (`Chest` / `Spine` / `Hips`)
            if z < 1.36:
                t = smoothstep(1.15, 1.36, z)
                return {"Hips": 1.0 - 0.65 * t, "Spine": 0.65 * t}
            if z < 1.66:
                t = smoothstep(1.36, 1.66, z)
                w_chest = clamp(0.65 * t, 0.0, 0.90)
                return {"Spine": 1.0 - w_chest, "Chest": w_chest}

            # Outer deltoid shoulder cap smooth blend
            if abs(x) > 0.36 and y > -0.20 and z < 2.22:
                s_tag = "L" if x >= 0.0 else "R"
                b_arm = smoothstep(0.36, 0.52, abs(x)) * 0.42
                return {"Chest": 1.0 - b_arm, f"UpperArm_{s_tag}": b_arm}

            return {"Chest": 1.0}

        return tripo_upper_weights

    for obj in mesh_objs:
        nm = obj.name
        if "CrisscrossBlindfold" in nm:
            apply_weight_fn(obj, lambda _i, _p: {"Head": 1.0})
        elif "HakiLightning" in nm:
            # Conqueror's Haki lightning stays 100% locked onto Ragnir's swinging hammerhead!
            apply_weight_fn(obj, lambda _i, _p: {"Ragnir_Grip": 1.0})
        elif "VikingLegsAndBoots" in nm:
            apply_weight_fn(obj, leg_weights)
        elif "FeatheredCloakExt" in nm:
            apply_weight_fn(obj, cloak_weights)
        else:
            apply_weight_fn(obj, make_tripo_upper_weight_fn(obj))


def build_combat_animations(arm_obj: bpy.types.Object) -> None:
    """
    Creates 13 explosive, fluid, full-body multi-directional combat NLA animations:
      `idle`, `run`, `attack` (L->R cleave), `attack_rl` (R->L backhand sweep),
      `attack_up` (Low->High golf uppercut), `attack_slam` (overhead meteor smash),
      `attack_spin` (alternating L->R->L flurry), `skill`, `ultimate`, `dash`,
      `jump`, `guard`, `hit`
    powered by the dedicated `Ragnir_Grip` bone + synchronized `UpperArm_L/R`,
    `Spine`, `Chest`, `Head`, `Hips`, legs, and billowing `Cape_Top/Low`.

    Character world-space convention for helpers (`set_loc`, `set_rot`):
      - `+X` = Anatomical Left | `-Y` = Front (toward opponent) | `+Z` = Up
      - `rx > 0` pitches FORWARD (slam down) | `rx < 0` hoists BACK/UP (overhead windup)
      - `ry > 0` rolls top toward `+X` (Left) | `ry < 0` rolls top toward `-X` (Right / vertical overhead)
      - `rz > 0` yaws Front toward `+X` (coil Left) | `rz < 0` yaws Front toward `-X` (cleave across Right)
    """
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    # Precompute armature-space rest basis for exact world-aligned pose helpers
    rest_mat3: dict[str, Matrix] = {
        b.name: b.matrix_local.to_3x3().copy() for b in arm_obj.data.bones
    }
    rest_inv3: dict[str, Matrix] = {
        nm: m.inverted() for nm, m in rest_mat3.items()
    }

    def reset_pose() -> None:
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def set_rot(bname: str, rx: float, ry: float, rz: float) -> None:
        """Sets pose bone rotation using intuitive character-space Euler (pitch_fwd+, roll_front, yaw_up)."""
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            return
        # Convert character world-space XYZ Euler -> exact bone-local XYZ Euler!
        r_world = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "XYZ").to_matrix()
        r_local = rest_inv3[bname] @ r_world @ rest_mat3[bname]
        pb.rotation_euler = r_local.to_euler("XYZ")

    def set_loc(bname: str, wx: float, wy: float, wz: float) -> None:
        """Sets pose bone translation in exact character world space (+X Left, -Y Forward, +Z Up)."""
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            return
        v_local = rest_inv3[bname] @ Vector((wx, wy, wz))
        pb.location = v_local

    def key_all(frame: int) -> None:
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name in ("Hips", "Ragnir_Grip"):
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
        # Powerful Giant breathing + visible heavy metallic Ragnir bob & combat sway + billowing royal cloak!
        for f, phase in ((1, 0.0), (13, 0.25), (25, 0.50), (37, 0.75), (49, 1.0)):
            reset_pose()
            b = math.sin(phase * 2.0 * math.pi)
            heave = 0.5 - 0.5 * math.cos(phase * 2.0 * math.pi)
            sway = math.sin(phase * 2.0 * math.pi)
            set_loc("Hips", 0.0, 0.0, -0.020 * heave)
            set_rot("Spine", 3.0 * heave, 1.2 * sway, 3.8 * sway)
            set_rot("Chest", 4.0 * heave, -1.5 * sway, -4.5 * sway)
            set_rot("Head", -3.5 * heave, 0.0, 7.5 * sway)
            # Ragnir visibly heaves & tilts with weighty iron warhammer momentum!
            set_loc("Ragnir_Grip", 0.014 * sway, -0.020 * heave, 0.044 * heave)
            set_rot("Ragnir_Grip", -5.0 * heave + 3.0 * b, -4.0 * heave, 8.5 * sway)
            set_rot("UpperArm_L", -3.5 * heave, -2.0 * sway, 4.0 * sway)
            set_rot("UpperArm_R", -3.5 * heave, 2.0 * sway, 4.0 * sway)
            set_rot("UpperLeg_L", 4.0 * heave, 0.0, 0.0)
            set_rot("LowerLeg_L", -6.0 * heave, 0.0, 0.0)
            set_rot("UpperLeg_R", 4.0 * heave, 0.0, 0.0)
            set_rot("LowerLeg_R", -6.0 * heave, 0.0, 0.0)
            set_rot("Cape_Top", 8.0 + 8.0 * heave, 0.0, 4.0 * sway)
            set_rot("Cape_Low", 10.0 + 12.0 * heave, 0.0, 6.5 * sway)
            key_all(f)

    def anim_run() -> None:
        # Heavy charging Giant Warrior sprint — Ragnir pumping & sweeping rhythmically with every stride!
        for f, s in ((1, 0.0), (7, 1.0), (13, 0.0), (19, -1.0), (25, 0.0)):
            reset_pose()
            bounce = abs(s)
            set_loc("Hips", 0.0, 0.0, 0.055 * bounce - 0.025)
            set_rot("Spine", 18.0 + 3.0 * bounce, 2.0 * s, -14.0 * s)
            set_rot("Chest", 12.0, -3.0 * s, -12.0 * s)
            set_rot("Head", -20.0, 0.0, 14.0 * s)
            set_loc("Ragnir_Grip", -0.025 * s, -0.05 - 0.02 * bounce, -0.02 + 0.04 * bounce)
            set_rot("Ragnir_Grip", 14.0 + 4.0 * bounce, 5.0 * s, -16.0 * s)
            set_rot("UpperArm_L", 10.0, 0.0, -10.0 * s)
            set_rot("UpperArm_R", 10.0, 0.0, -10.0 * s)
            set_rot("UpperLeg_L", 38.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_L", -48.0 * max(0.0, -s) - 8.0, 0.0, 0.0)
            set_rot("Foot_L", -14.0 * s, 0.0, 0.0)
            set_rot("UpperLeg_R", -38.0 * s, 0.0, 0.0)
            set_rot("LowerLeg_R", -48.0 * max(0.0, s) - 8.0, 0.0, 0.0)
            set_rot("Foot_R", 14.0 * s, 0.0, 0.0)
            # Counter-balance Spine+Chest forward pitch so cape streams cleanly behind Loki!
            set_rot("Cape_Top", 4.0 + 4.0 * bounce, 0.0, 7.0 * s)
            set_rot("Cape_Low", 14.0 + 4.0 * bounce, 0.0, 10.0 * s)
            key_all(f)

    def anim_attack() -> None:
        # Left->Right Forehand Elbaf Cleave — deep coiled backswing -> blistering full-body whip across Right!
        reset_pose(); key_all(1)
        # f7: Deep coiled windup over Left shoulder with hips loaded!
        reset_pose()
        set_loc("Hips", 0.0, 0.03, -0.03)
        set_rot("Hips", 0.0, 0.0, +12.0)
        set_rot("Spine", -14.0, +4.0, +32.0)
        set_rot("Chest", -12.0, +6.0, +28.0)
        set_rot("Head", +12.0, 0.0, -44.0)
        set_loc("Ragnir_Grip", +0.03, -0.02, +0.14)
        set_rot("Ragnir_Grip", -4.0, -26.0, +22.0)
        set_rot("UpperArm_L", -12.0, -8.0, +16.0)
        set_rot("UpperArm_R", -10.0, +6.0, +14.0)
        set_rot("UpperLeg_L", 16.0, 0.0, 0.0); set_rot("LowerLeg_L", -20.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -10.0, 0.0, 0.0); set_rot("LowerLeg_R", -12.0, 0.0, 0.0)
        set_rot("Cape_Top", 22.0, 0.0, -14.0); set_rot("Cape_Low", 18.0, 0.0, -16.0)
        key_all(7)
        # f13: Explosive whip across Right with lead foot stepping forward!
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.06)
        set_rot("Hips", +4.0, 0.0, -14.0)
        set_rot("Spine", +22.0, -6.0, -38.0)
        set_rot("Chest", +20.0, -8.0, -32.0)
        set_rot("Head", -24.0, 0.0, +52.0)
        set_loc("Ragnir_Grip", -0.04, -0.04, -0.02)
        set_rot("Ragnir_Grip", +24.0, +15.0, -26.0)
        set_rot("UpperArm_L", +18.0, +10.0, -22.0)
        set_rot("UpperArm_R", +14.0, +6.0, -16.0)
        set_rot("UpperLeg_L", 28.0, 0.0, 0.0); set_rot("LowerLeg_L", -32.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -20.0, 0.0, 0.0); set_rot("LowerLeg_R", -14.0, 0.0, 0.0)
        set_rot("Cape_Top", -10.0, 0.0, +18.0); set_rot("Cape_Low", 8.0, 0.0, +22.0)
        key_all(13)
        # f18: Weighty recoil follow-through before settling
        reset_pose()
        set_loc("Hips", 0.0, -0.03, -0.02)
        set_rot("Hips", +2.0, 0.0, -6.0)
        set_rot("Spine", +10.0, -3.0, -16.0)
        set_rot("Chest", +9.0, -3.0, -14.0)
        set_rot("Head", -10.0, 0.0, +22.0)
        set_loc("Ragnir_Grip", -0.03, -0.03, -0.01)
        set_rot("Ragnir_Grip", +12.0, +8.0, -13.0)
        set_rot("UpperArm_L", +7.0, +3.0, -8.0)
        set_rot("UpperArm_R", +6.0, +3.0, -7.0)
        set_rot("UpperLeg_L", 12.0, 0.0, 0.0); set_rot("LowerLeg_L", -14.0, 0.0, 0.0)
        set_rot("Cape_Top", 6.0, 0.0, +10.0); set_rot("Cape_Low", 12.0, 0.0, +12.0)
        key_all(18)
        reset_pose(); key_all(24)

    def anim_attack_rl() -> None:
        # Right->Left Backhand Warhammer Sweep — TRUE mirror-direction horizontal/rising cleave!
        reset_pose(); key_all(1)
        # f6: Right-low coiled stance ready to rip across from Right to Left
        reset_pose()
        set_loc("Hips", 0.0, -0.02, -0.05)
        set_rot("Hips", +4.0, 0.0, -16.0)
        set_rot("Spine", +10.0, -5.0, -34.0)
        set_rot("Chest", +8.0, -6.0, -30.0)
        set_rot("Head", -10.0, 0.0, +38.0)
        set_loc("Ragnir_Grip", -0.07, -0.04, -0.05)
        set_rot("Ragnir_Grip", +18.0, +22.0, -30.0)
        set_rot("UpperArm_L", +12.0, +6.0, -16.0)
        set_rot("UpperArm_R", +10.0, +6.0, -14.0)
        set_rot("UpperLeg_L", -10.0, 0.0, 0.0); set_rot("LowerLeg_L", -12.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 22.0, 0.0, 0.0); set_rot("LowerLeg_R", -26.0, 0.0, 0.0)
        set_rot("Cape_Top", 4.0, 0.0, +16.0); set_rot("Cape_Low", 10.0, 0.0, +20.0)
        key_all(6)
        # f13: Explosive Right-to-Left horizontal/slightly rising backhand cleave!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.03)
        set_rot("Hips", -2.0, 0.0, +16.0)
        set_rot("Spine", -6.0, +6.0, +38.0)
        set_rot("Chest", -4.0, +8.0, +32.0)
        set_rot("Head", +6.0, 0.0, -42.0)
        set_loc("Ragnir_Grip", +0.07, -0.05, +0.06)
        set_rot("Ragnir_Grip", +8.0, -10.0, +30.0)
        set_rot("UpperArm_L", -6.0, -6.0, +18.0)
        set_rot("UpperArm_R", -4.0, +8.0, +18.0)
        set_rot("UpperLeg_L", 24.0, 0.0, 0.0); set_rot("LowerLeg_L", -28.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -18.0, 0.0, 0.0); set_rot("LowerLeg_R", -14.0, 0.0, 0.0)
        set_rot("Cape_Top", 18.0, 0.0, -20.0); set_rot("Cape_Low", 22.0, 0.0, -24.0)
        key_all(13)
        # f18: Weighty high-left backhand follow-through
        reset_pose()
        set_loc("Hips", 0.0, -0.02, -0.01)
        set_rot("Hips", -1.0, 0.0, +7.0)
        set_rot("Spine", -3.0, +3.0, +17.0)
        set_rot("Chest", -2.0, +4.0, +14.0)
        set_rot("Head", +3.0, 0.0, -18.0)
        set_loc("Ragnir_Grip", +0.03, -0.03, +0.05)
        set_rot("Ragnir_Grip", -1.0, -11.0, +12.0)
        set_rot("UpperArm_L", -5.0, -4.0, +7.0)
        set_rot("UpperArm_R", -4.0, +4.0, +7.0)
        set_rot("UpperLeg_L", 10.0, 0.0, 0.0); set_rot("LowerLeg_L", -12.0, 0.0, 0.0)
        set_rot("Cape_Top", 12.0, 0.0, -10.0); set_rot("Cape_Low", 14.0, 0.0, -12.0)
        key_all(18)
        reset_pose(); key_all(24)

    def anim_attack_up() -> None:
        # Low-to-High Ragnarok Golf Uppercut / Sky Launcher!
        reset_pose(); key_all(1)
        # f7: Deep athletic low dip on Right side
        reset_pose()
        set_loc("Hips", 0.0, +0.02, -0.10)
        set_rot("Hips", +6.0, 0.0, -14.0)
        set_rot("Spine", +22.0, -4.0, -24.0)
        set_rot("Chest", +18.0, -4.0, -20.0)
        set_rot("Head", -22.0, 0.0, +34.0)
        set_loc("Ragnir_Grip", -0.05, -0.05, -0.08)
        set_rot("Ragnir_Grip", +28.0, +16.0, -22.0)
        set_rot("UpperArm_L", +14.0, +6.0, -12.0)
        set_rot("UpperArm_R", +14.0, +6.0, -10.0)
        set_rot("UpperLeg_L", 30.0, 0.0, 0.0); set_rot("LowerLeg_L", -42.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 24.0, 0.0, 0.0); set_rot("LowerLeg_R", -34.0, 0.0, 0.0)
        set_rot("Cape_Top", -4.0, 0.0, +12.0); set_rot("Cape_Low", 10.0, 0.0, +16.0)
        key_all(7)
        # f14: Violent upward diagonal golf-bat launch skyward across to High-Left!
        reset_pose()
        set_loc("Hips", 0.0, -0.04, +0.08)
        set_rot("Hips", -4.0, 0.0, +14.0)
        set_rot("Spine", -18.0, +4.0, +32.0)
        set_rot("Chest", -16.0, +6.0, +26.0)
        set_rot("Head", -14.0, 0.0, -38.0)
        set_loc("Ragnir_Grip", +0.04, -0.07, +0.20)
        set_rot("Ragnir_Grip", -12.0, -32.0, +22.0)
        set_rot("UpperArm_L", -18.0, -12.0, +14.0)
        set_rot("UpperArm_R", -16.0, +10.0, +14.0)
        set_rot("UpperLeg_L", -6.0, 0.0, 0.0); set_rot("LowerLeg_L", -6.0, 0.0, 0.0); set_rot("Foot_L", -14.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -12.0, 0.0, 0.0); set_rot("LowerLeg_R", -10.0, 0.0, 0.0); set_rot("Foot_R", -16.0, 0.0, 0.0)
        set_rot("Cape_Top", 28.0, 0.0, -16.0); set_rot("Cape_Low", 24.0, 0.0, -20.0)
        key_all(14)
        # f19: High recoil before landing back to neutral
        reset_pose()
        set_loc("Hips", 0.0, -0.02, +0.02)
        set_rot("Hips", -2.0, 0.0, +6.0)
        set_rot("Spine", -8.0, +2.0, +14.0)
        set_rot("Chest", -7.0, +3.0, +11.0)
        set_rot("Head", -6.0, 0.0, -16.0)
        set_loc("Ragnir_Grip", +0.02, -0.03, +0.09)
        set_rot("Ragnir_Grip", -5.0, -14.0, +10.0)
        set_rot("UpperArm_L", -8.0, -5.0, +6.0)
        set_rot("UpperArm_R", -7.0, +4.0, +6.0)
        set_rot("Cape_Top", 16.0, 0.0, -8.0); set_rot("Cape_Low", 16.0, 0.0, -10.0)
        key_all(19)
        reset_pose(); key_all(25)

    def anim_attack_slam() -> None:
        # Colossal Overhead Two-Handed Meteor Smash — sky hoist -> earth-shatter crater slam!
        reset_pose(); key_all(1)
        # f9: Massive high vertical hoist behind Viking horns
        reset_pose()
        set_loc("Hips", 0.0, +0.03, +0.08)
        set_rot("Hips", -4.0, 0.0, +4.0)
        set_rot("Spine", -18.0, 0.0, +6.0)
        set_rot("Chest", -14.0, 0.0, +4.0)
        set_rot("Head", -12.0, 0.0, -6.0)
        set_loc("Ragnir_Grip", -0.04, -0.08, +0.21)
        set_rot("Ragnir_Grip", +6.0, -34.0, +8.0)
        set_rot("UpperArm_L", -18.0, -14.0, +8.0)
        set_rot("UpperArm_R", -16.0, +10.0, +10.0)
        set_rot("UpperLeg_L", 14.0, 0.0, 0.0); set_rot("LowerLeg_L", -20.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -6.0, 0.0, 0.0); set_rot("LowerLeg_R", -12.0, 0.0, 0.0)
        set_rot("Cape_Top", 26.0, 0.0, -6.0); set_rot("Cape_Low", 18.0, 0.0, -8.0)
        key_all(9)
        # f17: Seismic vertical downward earth-shatter slam into deep crater stance!
        reset_pose()
        set_loc("Hips", 0.0, -0.07, -0.11)
        set_rot("Hips", +6.0, 0.0, -6.0)
        set_rot("Spine", +32.0, -4.0, -14.0)
        set_rot("Chest", +26.0, -4.0, -12.0)
        set_rot("Head", -28.0, 0.0, +16.0)
        set_loc("Ragnir_Grip", -0.03, -0.06, -0.05)
        set_rot("Ragnir_Grip", +32.0, +14.0, -12.0)
        set_rot("UpperArm_L", +18.0, +8.0, -10.0)
        set_rot("UpperArm_R", +16.0, +6.0, -10.0)
        set_rot("UpperLeg_L", 34.0, 0.0, 0.0); set_rot("LowerLeg_L", -44.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 24.0, 0.0, 0.0); set_rot("LowerLeg_R", -34.0, 0.0, 0.0)
        set_rot("Cape_Top", -12.0, 0.0, +10.0); set_rot("Cape_Low", 8.0, 0.0, +14.0)
        key_all(17)
        # f22: Heavy crater hold before giant pull-up
        reset_pose()
        set_loc("Hips", 0.0, -0.04, -0.07)
        set_rot("Hips", +3.0, 0.0, -3.0)
        set_rot("Spine", +18.0, -2.0, -8.0)
        set_rot("Chest", +15.0, -2.0, -7.0)
        set_rot("Head", -16.0, 0.0, +9.0)
        set_loc("Ragnir_Grip", -0.02, -0.03, -0.03)
        set_rot("Ragnir_Grip", +18.0, +8.0, -7.0)
        set_rot("UpperArm_L", +10.0, +4.0, -6.0)
        set_rot("UpperArm_R", +9.0, +3.0, -6.0)
        set_rot("UpperLeg_L", 20.0, 0.0, 0.0); set_rot("LowerLeg_L", -26.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 14.0, 0.0, 0.0); set_rot("LowerLeg_R", -20.0, 0.0, 0.0)
        set_rot("Cape_Top", 6.0, 0.0, +6.0); set_rot("Cape_Low", 14.0, 0.0, +8.0)
        key_all(22)
        reset_pose(); key_all(30)

    def anim_attack_spin() -> None:
        # Blistering Alternating Left->Right->Left Double Warhammer Flurry (32 frames)!
        reset_pose(); key_all(1)
        # f6: Coil High-Left
        reset_pose()
        set_loc("Hips", 0.0, +0.02, -0.03)
        set_rot("Hips", 0.0, 0.0, +10.0)
        set_rot("Spine", -10.0, +4.0, +28.0)
        set_rot("Chest", -8.0, +5.0, +24.0)
        set_rot("Head", +8.0, 0.0, -36.0)
        set_loc("Ragnir_Grip", +0.03, -0.02, +0.12)
        set_rot("Ragnir_Grip", -2.0, -22.0, +20.0)
        set_rot("UpperArm_L", -10.0, -8.0, +14.0)
        set_rot("UpperArm_R", -8.0, +6.0, +12.0)
        set_rot("UpperLeg_L", 16.0, 0.0, 0.0); set_rot("LowerLeg_L", -20.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -8.0, 0.0, 0.0); set_rot("LowerLeg_R", -12.0, 0.0, 0.0)
        set_rot("Cape_Top", 18.0, 0.0, -14.0); set_rot("Cape_Low", 16.0, 0.0, -16.0)
        key_all(6)
        # f12: BLAST across Right!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.05)
        set_rot("Hips", +4.0, 0.0, -14.0)
        set_rot("Spine", +18.0, -6.0, -36.0)
        set_rot("Chest", +16.0, -6.0, -30.0)
        set_rot("Head", -18.0, 0.0, +48.0)
        set_loc("Ragnir_Grip", -0.04, -0.04, -0.02)
        set_rot("Ragnir_Grip", +22.0, +15.0, -25.0)
        set_rot("UpperArm_L", +16.0, +8.0, -20.0)
        set_rot("UpperArm_R", +12.0, +6.0, -14.0)
        set_rot("UpperLeg_L", 24.0, 0.0, 0.0); set_rot("LowerLeg_L", -28.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -18.0, 0.0, 0.0); set_rot("LowerLeg_R", -14.0, 0.0, 0.0)
        set_rot("Cape_Top", -8.0, 0.0, +20.0); set_rot("Cape_Low", 8.0, 0.0, +24.0)
        key_all(12)
        # f19: WHIP BACK across Left — cloak snapping hard opposite!
        reset_pose()
        set_loc("Hips", 0.0, -0.05, -0.02)
        set_rot("Hips", -2.0, 0.0, +16.0)
        set_rot("Spine", -6.0, +6.0, +38.0)
        set_rot("Chest", -4.0, +8.0, +32.0)
        set_rot("Head", +6.0, 0.0, -46.0)
        set_loc("Ragnir_Grip", +0.06, -0.05, +0.06)
        set_rot("Ragnir_Grip", +6.0, -12.0, +28.0)
        set_rot("UpperArm_L", -6.0, -6.0, +18.0)
        set_rot("UpperArm_R", -4.0, +8.0, +18.0)
        set_rot("UpperLeg_L", -14.0, 0.0, 0.0); set_rot("LowerLeg_L", -16.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 26.0, 0.0, 0.0); set_rot("LowerLeg_R", -30.0, 0.0, 0.0)
        set_rot("Cape_Top", 18.0, 0.0, -22.0); set_rot("Cape_Low", 22.0, 0.0, -26.0)
        key_all(19)
        # f25: CRUSHING forward-center cleave finisher!
        reset_pose()
        set_loc("Hips", 0.0, -0.07, -0.07)
        set_rot("Hips", +5.0, 0.0, -8.0)
        set_rot("Spine", +24.0, -4.0, -16.0)
        set_rot("Chest", +20.0, -4.0, -14.0)
        set_rot("Head", -22.0, 0.0, +24.0)
        set_loc("Ragnir_Grip", -0.04, -0.06, -0.04)
        set_rot("Ragnir_Grip", +24.0, +14.0, -10.0)
        set_rot("UpperArm_L", +15.0, +6.0, -12.0)
        set_rot("UpperArm_R", +13.0, +5.0, -10.0)
        set_rot("UpperLeg_L", 28.0, 0.0, 0.0); set_rot("LowerLeg_L", -36.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 16.0, 0.0, 0.0); set_rot("LowerLeg_R", -24.0, 0.0, 0.0)
        set_rot("Cape_Top", -10.0, 0.0, +12.0); set_rot("Cape_Low", 8.0, 0.0, +16.0)
        key_all(25)
        reset_pose(); key_all(32)

    def anim_skill() -> None:
        # Overhead Elbaf Earth-Shatter Slam!
        reset_pose(); key_all(1)
        # f9: Massive vertical overhead hoist — Ragnir towering SKY-HIGH directly above Loki's Viking horns!
        reset_pose()
        set_loc("Hips", 0.0, 0.02, +0.06)
        set_rot("Spine", -14.0, 0.0, 8.0)
        set_rot("Chest", -12.0, 0.0, 6.0)
        set_rot("Head", -10.0, 0.0, -8.0)
        set_loc("Ragnir_Grip", -0.04, -0.08, +0.18)
        set_rot("Ragnir_Grip", +8.0, -32.0, +8.0)
        set_rot("UpperArm_L", -16.0, -12.0, +8.0)
        set_rot("UpperArm_R", -14.0, +8.0, +10.0)
        set_rot("UpperLeg_L", 10.0, 0.0, 0.0); set_rot("LowerLeg_L", -14.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -6.0, 0.0, 0.0); set_rot("LowerLeg_R", -10.0, 0.0, 0.0)
        set_rot("Cape_Top", 22.0, 0.0, -6.0); set_rot("Cape_Low", 14.0, 0.0, -8.0)
        key_all(9)
        # f17: Crushing two-handed meteor slam downward straight in front of Loki!
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.09)
        set_rot("Spine", 28.0, -4.0, -18.0)
        set_rot("Chest", 24.0, -6.0, -16.0)
        set_rot("Head", -26.0, 0.0, 20.0)
        set_loc("Ragnir_Grip", -0.04, -0.05, -0.03)
        set_rot("Ragnir_Grip", +28.0, +14.0, -16.0)
        set_rot("UpperArm_L", +16.0, +6.0, -12.0)
        set_rot("UpperArm_R", +14.0, +5.0, -10.0)
        set_rot("UpperLeg_L", 28.0, 0.0, 0.0); set_rot("LowerLeg_L", -36.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 18.0, 0.0, 0.0); set_rot("LowerLeg_R", -26.0, 0.0, 0.0)
        set_rot("Cape_Top", -10.0, 0.0, 10.0); set_rot("Cape_Low", 8.0, 0.0, 12.0)
        key_all(17)
        # f22: Heavy crater impact rebound
        reset_pose()
        set_loc("Hips", 0.0, -0.03, -0.05)
        set_rot("Spine", 14.0, -2.0, -9.0)
        set_rot("Chest", 12.0, -3.0, -8.0)
        set_rot("Head", -12.0, 0.0, 10.0)
        set_loc("Ragnir_Grip", -0.02, -0.03, -0.01)
        set_rot("Ragnir_Grip", +14.0, +7.0, -8.0)
        set_rot("UpperArm_L", +8.0, +3.0, -6.0)
        set_rot("UpperArm_R", +7.0, +3.0, -5.0)
        set_rot("UpperLeg_L", 14.0, 0.0, 0.0); set_rot("LowerLeg_L", -18.0, 0.0, 0.0)
        set_rot("Cape_Top", 6.0, 0.0, 6.0); set_rot("Cape_Low", 14.0, 0.0, 8.0)
        key_all(22)
        reset_pose(); key_all(30)

    def anim_ultimate() -> None:
        # Ragnarok Sky Judgment — airborne lightning summon -> cataclysmic full-body Ragnarok smash!
        reset_pose(); key_all(1)
        # f13: Airborne leap & thunderous skyward roar — Ragnir thrust SKY-HIGH (Z=3.11m!) above helmet!
        reset_pose()
        set_loc("Hips", 0.0, 0.02, +0.22)
        set_rot("Spine", -16.0, 0.0, 10.0)
        set_rot("Chest", -14.0, 0.0, 8.0)
        set_rot("Head", -20.0, 0.0, -10.0)
        set_loc("Ragnir_Grip", -0.04, -0.10, +0.22)
        set_rot("Ragnir_Grip", +10.0, -34.0, +10.0)
        set_rot("UpperArm_L", -18.0, -14.0, +10.0)
        set_rot("UpperArm_R", -16.0, +10.0, +12.0)
        set_rot("UpperLeg_L", 32.0, 0.0, 0.0); set_rot("LowerLeg_L", -46.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 16.0, 0.0, 0.0); set_rot("LowerLeg_R", -28.0, 0.0, 0.0)
        set_rot("Cape_Top", 28.0, 0.0, -8.0); set_rot("Cape_Low", 18.0, 0.0, -10.0)
        key_all(13)
        # f23: Maximum full-body Ragnarok Cataclysm Smash!
        reset_pose()
        set_loc("Hips", 0.0, -0.07, -0.10)
        set_rot("Spine", 30.0, -6.0, -24.0)
        set_rot("Chest", 26.0, -8.0, -22.0)
        set_rot("Head", -26.0, 0.0, 28.0)
        set_loc("Ragnir_Grip", -0.04, -0.05, -0.03)
        set_rot("Ragnir_Grip", +30.0, +16.0, -22.0)
        set_rot("UpperArm_L", +18.0, +8.0, -16.0)
        set_rot("UpperArm_R", +16.0, +6.0, -14.0)
        set_rot("UpperLeg_L", 30.0, 0.0, 0.0); set_rot("LowerLeg_L", -38.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -14.0, 0.0, 0.0); set_rot("LowerLeg_R", -18.0, 0.0, 0.0)
        set_rot("Cape_Top", -12.0, 0.0, 14.0); set_rot("Cape_Low", 8.0, 0.0, 18.0)
        key_all(23)
        # f29: Aftershock crater hold before giant pull-up
        reset_pose()
        set_loc("Hips", 0.0, -0.04, -0.05)
        set_rot("Spine", 16.0, -3.0, -12.0)
        set_rot("Chest", 14.0, -4.0, -11.0)
        set_rot("Head", -14.0, 0.0, 14.0)
        set_loc("Ragnir_Grip", -0.02, -0.03, -0.02)
        set_rot("Ragnir_Grip", +15.0, +8.0, -11.0)
        set_rot("UpperArm_L", +9.0, +4.0, -8.0)
        set_rot("UpperArm_R", +8.0, +3.0, -7.0)
        set_rot("UpperLeg_L", 16.0, 0.0, 0.0); set_rot("LowerLeg_L", -20.0, 0.0, 0.0)
        set_rot("Cape_Top", 6.0, 0.0, 8.0); set_rot("Cape_Low", 14.0, 0.0, 10.0)
        key_all(29)
        reset_pose(); key_all(38)

    def anim_dash() -> None:
        # Forward bull-rush leaning 26 deg with Ragnir angled forward like a thunder battering ram!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, -0.06, -0.04)
        set_rot("Spine", 24.0, 0.0, -10.0)
        set_rot("Chest", 18.0, 0.0, -12.0)
        set_rot("Head", -26.0, 0.0, 14.0)
        set_loc("Ragnir_Grip", -0.02, -0.05, -0.02)
        set_rot("Ragnir_Grip", +20.0, +10.0, -14.0)
        set_rot("UpperArm_L", +12.0, +5.0, -10.0)
        set_rot("UpperArm_R", +10.0, +4.0, -10.0)
        set_rot("UpperLeg_L", 30.0, 0.0, 0.0); set_rot("LowerLeg_L", -36.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -26.0, 0.0, 0.0); set_rot("LowerLeg_R", -16.0, 0.0, 0.0)
        set_rot("Cape_Top", -4.0, 0.0, 0.0); set_rot("Cape_Low", 14.0, 0.0, 0.0)
        key_all(9)
        reset_pose(); key_all(18)

    def anim_jump() -> None:
        # Athletic airborne vault — Ragnir lifted high overhead ready to smash down!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.0, +0.22)
        set_rot("Spine", -10.0, 0.0, 6.0)
        set_rot("Chest", -10.0, 0.0, 6.0)
        set_rot("Head", 8.0, 0.0, -6.0)
        set_loc("Ragnir_Grip", -0.03, -0.06, +0.16)
        set_rot("Ragnir_Grip", +6.0, -24.0, +8.0)
        set_rot("UpperArm_L", -12.0, -8.0, +6.0)
        set_rot("UpperArm_R", -10.0, +6.0, +8.0)
        set_rot("UpperLeg_L", 36.0, 0.0, 0.0); set_rot("LowerLeg_L", -52.0, 0.0, 0.0)
        set_rot("UpperLeg_R", 20.0, 0.0, 0.0); set_rot("LowerLeg_R", -34.0, 0.0, 0.0)
        set_rot("Cape_Top", 24.0, 0.0, 0.0); set_rot("Cape_Low", 20.0, 0.0, 0.0)
        key_all(11)
        reset_pose(); key_all(22)

    def anim_guard() -> None:
        # Heavy defensive brace pushing Ragnir forward across his body like an iron thunder shield!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.02, -0.05)
        set_rot("Spine", 10.0, -4.0, 16.0)
        set_rot("Chest", 10.0, -6.0, 18.0)
        set_rot("Head", -10.0, 0.0, -18.0)
        set_loc("Ragnir_Grip", 0.0, -0.08, +0.04)
        set_rot("Ragnir_Grip", +10.0, -18.0, +20.0)
        set_rot("UpperArm_L", +6.0, -10.0, +12.0)
        set_rot("UpperArm_R", +8.0, -8.0, +14.0)
        set_rot("UpperLeg_L", 16.0, 0.0, 0.0); set_rot("LowerLeg_L", -20.0, 0.0, 0.0)
        set_rot("UpperLeg_R", -10.0, 0.0, 0.0); set_rot("LowerLeg_R", -12.0, 0.0, 0.0)
        set_rot("Cape_Top", 4.0, 0.0, -8.0); set_rot("Cape_Low", 12.0, 0.0, -10.0)
        key_all(10)
        reset_pose(); key_all(20)

    def anim_hit() -> None:
        # Dramatic stagger backward with Ragnir knocked back/up!
        reset_pose(); key_all(1)
        reset_pose()
        set_loc("Hips", 0.0, 0.05, -0.04)
        set_rot("Spine", -20.0, 6.0, 14.0)
        set_rot("Chest", -16.0, 8.0, 12.0)
        set_rot("Head", -24.0, 0.0, -16.0)
        set_loc("Ragnir_Grip", +0.02, +0.02, +0.09)
        set_rot("Ragnir_Grip", -6.0, -14.0, +14.0)
        set_rot("UpperArm_L", -10.0, -5.0, +8.0)
        set_rot("UpperArm_R", -10.0, +5.0, +8.0)
        set_rot("Cape_Top", 24.0, 0.0, 10.0); set_rot("Cape_Low", 18.0, 0.0, 12.0)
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
# FORM ASSEMBLY & COMPACT GLB EXPORT (`1.5 MB - 3.5 MB`)
# ============================================================================

def count_scene_mesh_tris(objs: Sequence[bpy.types.Object]) -> int:
    total = 0
    for o in objs:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
    return total


def export_compact_glb(filepath: Path, objs_to_export: Sequence[bpy.types.Object]) -> None:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs_to_export:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs_to_export[0]

    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=90,
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_reset_pose_bones=True,
    )


def build_and_export_all_forms(predecimated_blend: Path | None = None) -> list[tuple[Path, int, float]]:
    """
    Prepares the Tripo upper template once, then cleanly assembles and exports:
      - Form 0 (`loki_base.glb` + synced `loki_elbaf_prince.glb`): with X-crisscross blindfold
      - Form 1 (`loki_ragnir.glb`): uncovered grinning eyes + blazing Ragnir Haki lightning
    """
    template_upper, meas = prepare_tripo_template_in_scene(predecimated_blend=predecimated_blend)
    atlas_mat = build_manga_atlas_material(meas)

    # Keep clean unrigged template meshes hidden from selection while cloning per form
    template_legs = build_lower_legs_and_viking_boots(meas, atlas_mat)
    template_cloak = build_feathered_cloak_extension(meas, atlas_mat)

    def clone_mesh_obj(src: bpy.types.Object, new_name: str) -> bpy.types.Object:
        dup_mesh = src.data.copy()
        dup_obj = bpy.data.objects.new(new_name, dup_mesh)
        bpy.context.collection.objects.link(dup_obj)
        return dup_obj

    stats: list[tuple[Path, int, float]] = []

    for form, out_path in (("base", OUT_LOKI_BASE), ("ragnir", OUT_LOKI_RAGNIR)):
        t_f = time.time()
        upper_obj = clone_mesh_obj(template_upper, "Loki_TripoUpperBody")
        legs_obj = clone_mesh_obj(template_legs, "Loki_VikingLegsAndBoots")
        cloak_obj = clone_mesh_obj(template_cloak, "Loki_FeatheredCloakExt")

        form_meshes: list[bpy.types.Object] = [upper_obj, legs_obj, cloak_obj]
        if form == "base":
            blindfold_obj = build_crisscross_blindfold(upper_obj, atlas_mat)
            form_meshes.append(blindfold_obj)
        else:
            haki_objs = build_unchained_ragnir_haki_lightning()
            form_meshes.extend(haki_objs)

        arm_obj = build_loki_armature(meas)
        assign_harmonious_weights(arm_obj, form_meshes)
        build_combat_animations(arm_obj)

        tris = count_scene_mesh_tris(form_meshes)
        export_objs = [arm_obj] + form_meshes
        export_compact_glb(out_path, export_objs)

        mb = out_path.stat().st_size / (1024.0 * 1024.0)
        stats.append((out_path, tris, mb))
        print(
            f"[LokiBuilder] Exported {form:6s} -> {out_path.name:18s} | tris={tris:6,d} | size={mb:.2f} MB | {time.time() - t_f:.2f}s",
            flush=True,
        )

        # Clean temporary form objects & actions before building next form
        for o in form_meshes:
            m_data = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.meshes.remove(m_data)
        arm_data = arm_obj.data
        bpy.data.objects.remove(arm_obj, do_unlink=True)
        bpy.data.armatures.remove(arm_data)
        for act in list(bpy.data.actions):
            bpy.data.actions.remove(act)

    # Copy Form 0 `loki_base.glb` -> `public/models/outfits/loki_elbaf_prince.glb`
    OUT_LOKI_OUTFIT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(OUT_LOKI_BASE, OUT_LOKI_OUTFIT)
    mb_outfit = OUT_LOKI_OUTFIT.stat().st_size / (1024.0 * 1024.0)
    stats.append((OUT_LOKI_OUTFIT, stats[0][1], mb_outfit))
    print(
        f"[LokiBuilder] Synced outfit -> {OUT_LOKI_OUTFIT.name:22s} | tris={stats[0][1]:6,d} | size={mb_outfit:.2f} MB",
        flush=True,
    )
    return stats


# ============================================================================
# STUDIO CYCLES CONTACT SHEET RENDERING
# ============================================================================

def setup_studio_cycles_scene(res_x: int, res_y: int, samples: int = 20, closeup: bool = False) -> None:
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

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.055, 0.068, 0.105, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    if not closeup:
        bm_fl = bmesh.new()
        bmesh.ops.create_circle(bm_fl, cap_ends=True, radius=5.5, segments=40)
        fl_mat = bpy.data.materials.new("StudioFloorMat")
        fl_mat.use_nodes = True
        bsdf = fl_mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#161c2b")
            bsdf.inputs["Roughness"].default_value = 0.72
        fl_obj = finalize_bmesh_object("StudioFloor", bm_fl, fl_mat, smooth=True)
        fl_obj.location = (0.0, 0.0, -0.002)

    def add_area_light(
        name: str,
        loc: tuple[float, float, float],
        target: tuple[float, float, float],
        energy: float,
        size: float,
        color: tuple[float, float, float],
    ) -> None:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        bpy.context.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    if closeup:
        # Eye-level + slight low-fill studio lighting so under-brim blindfold & grinning eyes are crisp!
        add_area_light("FaceKey", (-1.35, -2.10, 2.55), (0.0, -0.06, 2.36), energy=145.0, size=1.2, color=(1.0, 0.97, 0.93))
        add_area_light("FaceUnderFill", (0.85, -2.05, 2.02), (0.0, -0.06, 2.38), energy=95.0, size=1.4, color=(0.88, 0.93, 1.0))
        add_area_light("FaceRim", (0.75, 2.20, 2.85), (0.0, 0.0, 2.40), energy=160.0, size=1.4, color=(0.90, 0.82, 1.0))
    else:
        add_area_light("KeyLight", (-3.4, -3.8, 3.8), (0.0, 0.0, 1.55), energy=420.0, size=2.2, color=(1.0, 0.97, 0.92))
        add_area_light("FillLight", (3.8, -3.2, 1.9), (0.0, 0.0, 1.45), energy=220.0, size=3.0, color=(0.82, 0.90, 1.0))
        add_area_light("RimLight", (1.2, 4.0, 3.5), (0.0, 0.0, 1.60), energy=390.0, size=2.2, color=(0.88, 0.80, 1.0))
        add_area_light("BackKey", (-2.8, 4.0, 2.4), (0.0, 0.0, 1.40), energy=280.0, size=2.6, color=(0.92, 0.94, 1.0))


def render_camera_tile(
    cam_loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float,
    tmp_path: Path,
) -> np.ndarray:
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = lens
    cam_data.clip_start = 0.04
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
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


def save_contact_grid(tiles: list[list[np.ndarray]], out_path: Path, border_px: int = 10) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    n_rows, n_cols = len(tiles), len(tiles[0])
    th, tw, _ = tiles[0][0].shape
    full_w = n_cols * tw + (n_cols + 1) * border_px
    full_h = n_rows * th + (n_rows + 1) * border_px

    canvas = np.zeros((full_h, full_w, 4), dtype=np.float32)
    canvas[:, :, 0], canvas[:, :, 1], canvas[:, :, 2], canvas[:, :, 3] = 0.08, 0.095, 0.145, 1.0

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


def render_verification_sheets() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    tmp_tile = SCRATCH_DIR / "_tmp_loki_tripo_tile.png"

    # 1. Full-Body Contact Sheet (Row 1: loki_base.glb Front, 3/4, Back; Row 2: loki_ragnir.glb Front, 3/4, Back)
    preview_rows: list[list[np.ndarray]] = []
    for glb_p in (OUT_LOKI_BASE, OUT_LOKI_RAGNIR):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(glb_p))
        setup_studio_cycles_scene(640, 780, samples=18, closeup=False)
        dist = 5.15
        tgt = (0.04, 0.0, 1.48)
        views = [
            ((0.04, -dist, 1.54), tgt, 48.0),                        # Front
            ((dist * 0.58, -dist * 0.82, 1.62), tgt, 48.0),          # 3/4 Heroic
            ((0.04, +dist, 1.54), tgt, 48.0),                        # Back
        ]
        preview_rows.append([render_camera_tile(loc, t, lens, tmp_tile) for loc, t, lens in views])

    save_contact_grid(preview_rows, PREVIEW_SHEET_PATH, border_px=10)
    print(f"[LokiBuilder] Saved full-body contact sheet -> {PREVIEW_SHEET_PATH}", flush=True)

    # 2. Side-by-Side Face Close-Up Sheet (Left col: loki_base.glb blindfolded; Right col: loki_ragnir.glb unchained!)
    # Row 1: Front Close-Up (Base vs Ragnir) | Row 2: 3/4 Close-Up showing blindfold weave/ties & Ragnir Haki lightning!
    imported_tiles_front: list[np.ndarray] = []
    imported_tiles_threeq: list[np.ndarray] = []
    for glb_p in (OUT_LOKI_BASE, OUT_LOKI_RAGNIR):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(glb_p))
        setup_studio_cycles_scene(760, 720, samples=22, closeup=True)
        tgt_front = (0.00, -0.06, 2.37)
        tgt_3q = (0.14, -0.04, 2.42)
        imported_tiles_front.append(render_camera_tile((0.00, -1.32, 2.38), tgt_front, 64.0, tmp_tile))
        imported_tiles_threeq.append(render_camera_tile((0.88, -1.52, 2.46), tgt_3q, 54.0, tmp_tile))

    save_contact_grid([imported_tiles_front, imported_tiles_threeq], FACE_SHEET_PATH, border_px=10)
    print(f"[LokiBuilder] Saved side-by-side face close-up sheet -> {FACE_SHEET_PATH}", flush=True)

    if tmp_tile.exists():
        tmp_tile.unlink()


# ============================================================================
# MAIN ENTRYPOINT
# ============================================================================

def render_action_pose_contact_sheet() -> None:
    """
    Renders a 2x2 Action-Pose Verification Contact Sheet of the exported `loki_ragnir.glb`
    in 4 dynamic combat keyframes (`idle` ready, `attack` cleave peak, `skill` overhead slam windup,
    `ultimate` Ragnarok smash) to verify zero mesh tearing and dramatic hammer motion!
    """
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    tmp_tile = SCRATCH_DIR / "_tmp_loki_action_tile.png"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(OUT_LOKI_RAGNIR))
    setup_studio_cycles_scene(640, 720, samples=16, closeup=False)

    arm_obj = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm_obj is None or not arm_obj.animation_data:
        raise RuntimeError("Imported loki_ragnir.glb has no armature or animation_data!")

    # Map NLA track / action names cleanly
    actions_by_name: dict[str, bpy.types.Action] = {}
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True
        for st in tr.strips:
            if st.action:
                actions_by_name[tr.name.lower()] = st.action
                actions_by_name[st.action.name.lower()] = st.action
    for act in bpy.data.actions:
        actions_by_name.setdefault(act.name.lower(), act)

    poses = [
        ("attack", 13),       # Top-Left: Left->Right forehand cleave impact
        ("attack_rl", 13),    # Top-Right: Right->Left backhand sweep impact
        ("attack_up", 14),    # Bottom-Left: Low-to-High Ragnarok golf uppercut peak
        ("attack_slam", 17),  # Bottom-Right: Colossal overhead meteor slam impact
    ]
    cam_loc = (1.55, -5.35, 1.78)
    tgt = (0.04, -0.06, 1.56)

    rendered_tiles: list[np.ndarray] = []
    for clip_name, frame_num in poses:
        act = actions_by_name.get(clip_name)
        if act is None:
            raise RuntimeError(f"Action '{clip_name}' not found in loki_ragnir.glb! Available: {list(actions_by_name.keys())}")
        arm_obj.animation_data.action = act
        bpy.context.scene.frame_set(frame_num)
        bpy.context.view_layer.update()
        rendered_tiles.append(render_camera_tile(cam_loc, tgt, 44.0, tmp_tile))
        print(f"[ActionSheet] Rendered {clip_name} @ frame {frame_num}", flush=True)

    save_contact_grid(
        [[rendered_tiles[0], rendered_tiles[1]], [rendered_tiles[2], rendered_tiles[3]]],
        ACTION_POSES_SHEET_PATH,
        border_px=10,
    )
    print(f"[ActionSheet] Saved 4-pose dynamic verification sheet -> {ACTION_POSES_SHEET_PATH}", flush=True)
    if tmp_tile.exists():
        tmp_tile.unlink()


def main() -> None:
    t0 = time.time()
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    renders_only = "--renders-only" in argv
    action_sheet_only = "--action-sheet-only" in argv
    skip_static_sheets = "--skip-static-sheets" in argv
    predec_path: Path | None = None
    if "--predecimated-blend" in argv:
        idx = argv.index("--predecimated-blend")
        if idx + 1 < len(argv):
            predec_path = Path(argv[idx + 1])

    stats: list[tuple[Path, int, float]] = []
    if not renders_only and not action_sheet_only:
        stats = build_and_export_all_forms(predecimated_blend=predec_path)

    if not action_sheet_only and not skip_static_sheets:
        render_verification_sheets()

    render_action_pose_contact_sheet()

    print("\n" + "=" * 78)
    print("LOKI TRIPO BASE (BLINDFOLDED) & UNCHAINED RAGNIR BUILD COMPLETE!")
    for p, tris, mb in stats:
        print(f"  - {p}  ({tris:,} tris, {mb:.2f} MB)")
    print(f"  - Action Poses  : {ACTION_POSES_SHEET_PATH}")
    print(f"Total elapsed: {time.time() - t0:.2f}s")
    print("=" * 78, flush=True)


if __name__ == "__main__":
    main()
