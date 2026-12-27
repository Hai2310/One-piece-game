"""Shared Blender 4.2 Bandai-style Anime Outfit Builder Toolkit.

Rebuilds non-Luffy outfits cleanly on top of each hero's authentic base GLB
(`public/models/heroes/*.glb`) matching the smooth cel-shaded anime style of
`public/models/outfits/sanji_onigashima_suit.glb`:
  - Preserves original head, hair, face, eyes, base skeleton, & all 8 actions
  - Separates/repaints clothing & skin cleanly at 1024-2048px without Tripo resin noise
  - Adds smooth Subsurf/Bevel anime 3D garments skinned to exact anatomical bones
  - Exports Draco L6 + WEBP GLBs and renders Workbench QA sheets & 512x640 portraits
"""

from __future__ import annotations

import colorsys
import json
import math
import os
import subprocess
from dataclasses import dataclass

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.kdtree import KDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERO_DIR = os.path.join(ROOT, "public/models/heroes")
OUTFIT_DIR = os.path.join(ROOT, "public/models/outfits")
PORTRAIT_DIR = os.path.join(ROOT, "public/assets/portraits/outfits")
QA_DIR = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/scratch/outfit_bandai_qa"


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def _clean_env():
    return {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}


def run_pil(code: str) -> None:
    subprocess.run(["/usr/bin/python3", "-c", code], check=True, env=_clean_env())


# ------------------------------------------------------------------ hero loading


@dataclass
class HeroCtx:
    arm: object
    meshes: list
    all_objs: list
    mn: Vector
    mx: Vector
    height: float
    cx: float
    cy: float
    arm_inv: Matrix

    def by_name(self, name: str):
        for o in self.meshes:
            if o.name == name:
                return o
        raise KeyError(f"Mesh {name!r} not found in {[m.name for m in self.meshes]}")

    def find_bone(self, prefix: str):
        for b in self.arm.data.bones:
            if b.name == prefix:
                return b
        for b in self.arm.data.bones:
            if b.name.startswith(prefix + "_"):
                return b
        for b in self.arm.data.bones:
            if b.name.startswith(prefix):
                return b
        raise KeyError(f"Bone prefix {prefix!r} not found")

    def bone_world(self, prefix: str) -> Vector:
        b = self.find_bone(prefix)
        return self.arm.matrix_world @ b.head_local

    def bone_tail_world(self, prefix: str) -> Vector:
        b = self.find_bone(prefix)
        return self.arm.matrix_world @ b.tail_local


def world_bbox(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        eo = o.evaluated_get(dg)
        mw = eo.matrix_world
        step = max(1, len(eo.data.vertices) // 2500)
        for i in range(0, len(eo.data.vertices), step):
            pts.append(mw @ eo.data.vertices[i].co)
    if not pts:
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    return mn, mx


def load_hero(glb_filename: str) -> HeroCtx:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path = os.path.join(HERO_DIR, glb_filename)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    # Put armature in exact REST pose for geometric alignment & fitting
    arm.data.pose_position = "REST"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # Remove unused Sketchfab Icosphere helper if present
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere") and not o.vertex_groups:
            bpy.data.objects.remove(o, do_unlink=True)

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    mn, mx = world_bbox(meshes)
    h = max(1e-4, mx.z - mn.z)
    return HeroCtx(
        arm=arm,
        meshes=meshes,
        all_objs=list(bpy.data.objects),
        mn=mn,
        mx=mx,
        height=h,
        cx=(mn.x + mx.x) * 0.5,
        cy=(mn.y + mx.y) * 0.5,
        arm_inv=arm.matrix_world.inverted(),
    )


# ------------------------------------------------------------------ materials & textures


def get_primary_image(mat):
    if not mat or not mat.use_nodes:
        return None
    for n in mat.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image:
            return n.image
    return None


def image_to_np(img) -> np.ndarray:
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    return arr


def np_to_packed_image(arr: np.ndarray, name: str, size: int | None = None):
    h, w, _ = arr.shape
    tmp_png = f"/tmp/bandai_tex_{name}_{os.getpid()}.png"
    img = bpy.data.images.new(f"_src_{name}", w, h, alpha=True)
    img.pixels[:] = np.clip(arr, 0.0, 1.0).ravel()
    img.filepath_raw = tmp_png
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)

    final_png = tmp_png
    if size and (size != w or size != h):
        final_png = f"/tmp/bandai_tex_{name}_{size}_{os.getpid()}.png"
        run_pil(
            f"from PIL import Image; im=Image.open({tmp_png!r}).convert('RGBA'); "
            f"im.resize(({size},{size}), Image.LANCZOS).save({final_png!r})"
        )
        os.remove(tmp_png)

    loaded = bpy.data.images.load(final_png)
    loaded.name = name
    loaded.pack()
    if os.path.exists(final_png):
        os.remove(final_png)
    return loaded


def clone_bandai_mat_with_image(base_mat, new_name: str, img):
    mat = base_mat.copy()
    mat.name = new_name
    if mat.use_nodes:
        for n in mat.node_tree.nodes:
            if n.type == "TEX_IMAGE":
                n.image = img
    return mat


def make_flat_mat(
    name: str,
    rgba,
    roughness: float = 0.68,
    metallic: float = 0.0,
    em_rgb=None,
    em_strength: float = 0.0,
    unlit: bool = False,
):
    """Creates crisp anime material matching sanji_onigashima_suit style."""
    if unlit:
        # Emission + LightPath identical to Bandai materials so colors are super vivid
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        mix = nt.nodes.new("ShaderNodeMixShader")
        lp = nt.nodes.new("ShaderNodeLightPath")
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
        nt.links.new(em.outputs["Emission"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
        return mat

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    a = rgba[3] if len(rgba) >= 4 else 1.0
    bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15
    if a < 0.99:
        bsdf.inputs["Alpha"].default_value = a
        mat.blend_method = "BLEND"
    if em_rgb is not None and em_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (em_rgb[0], em_rgb[1], em_rgb[2], 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_strength
    return mat


def make_striped_image(name: str, col_a, col_b, size: int = 512, stripes: int = 16, ratio_a: float = 0.55):
    arr = np.ones((size, size, 4), dtype=np.float32)
    xs = np.linspace(0.0, float(stripes), size, endpoint=False) % 1.0
    mask_a = xs < ratio_a
    arr[:, mask_a, :3] = col_a[:3]
    arr[:, ~mask_a, :3] = col_b[:3]
    return np_to_packed_image(arr, name)


def make_textured_mat(name: str, img, roughness: float = 0.65, metallic: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


# ------------------------------------------------------------------ polygon & UV painting


def select_polys(obj, pred_fn, px=None):
    """Return list of polygon indices where pred_fn(world_center, norm, hsv, poly) is True."""
    me = obj.data
    mw = obj.matrix_world
    uv = me.uv_layers.active.data if me.uv_layers.active else None
    h_px, w_px = (px.shape[0], px.shape[1]) if px is not None else (0, 0)
    selected = []
    for p in me.polygons:
        wc = mw @ p.center
        wn = (mw.to_3x3() @ p.normal).normalized()
        hsv = (0.0, 0.0, 0.5)
        if px is not None and uv is not None and len(p.loop_indices) > 0:
            us = sum(uv[li].uv.x % 1.0 for li in p.loop_indices) / len(p.loop_indices)
            vs = sum(uv[li].uv.y % 1.0 for li in p.loop_indices) / len(p.loop_indices)
            ix = min(w_px - 1, max(0, int(us * w_px)))
            iy = min(h_px - 1, max(0, int(vs * h_px)))
            r, g, b = float(px[iy, ix, 0]), float(px[iy, ix, 1]), float(px[iy, ix, 2])
            hsv = colorsys.rgb_to_hsv(r, g, b)
        if pred_fn(wc, wn, hsv, p):
            selected.append(p.index)
    return selected


def poly_uv_mask(obj, poly_indices, w: int, h: int, grow: int = 3) -> np.ndarray:
    """Rasterizes the exact UV triangles of the given polygon indices."""
    out = np.zeros((h, w), dtype=bool)
    me = obj.data
    if not me.uv_layers.active:
        return out
    pset = set(poly_indices)
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    for tri in me.loop_triangles:
        if tri.polygon_index not in pset:
            continue
        p = np.array([(uv[i].uv.x % 1.0 * w, uv[i].uv.y % 1.0 * h) for i in tri.loops])
        x0 = max(0, int(math.floor(p[:, 0].min())) - grow)
        y0 = max(0, int(math.floor(p[:, 1].min())) - grow)
        x1 = min(w - 1, int(math.ceil(p[:, 0].max())) + grow)
        y1 = min(h - 1, int(math.ceil(p[:, 1].max())) + grow)
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        a, b, c = p
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        sgn = 1.0 if area > 0 else -1.0
        inside = np.ones(gx.shape, dtype=bool)
        for s0, s1 in ((a, b), (b, c), (c, a)):
            edge = s1 - s0
            dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / max(math.hypot(*edge), 1e-9)
            inside &= dist > -grow
        out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


def recolor_clean(px: np.ndarray, mask: np.ndarray, target_rgb, keep_shading: float = 0.25) -> np.ndarray:
    """Clean smooth anime flat color replacement preserving soft cel folds without noisy texture grit."""
    if not mask.any():
        return px
    out = px.copy()
    lum = px[..., :3].mean(-1)
    ref = float(np.median(lum[mask]))
    shade = np.clip(lum / max(ref, 1e-3), 0.70, 1.18)
    shade = 1.0 + (shade - 1.0) * keep_shading
    col = np.array(target_rgb[:3], dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out


def paint_world_stripes_on_polys(
    px: np.ndarray,
    obj,
    poly_indices,
    col_a,
    col_b,
    stripe_period: float,
    cx: float,
    ratio_a: float = 0.52,
    keep_shading: float = 0.18,
    grow: int = 3,
    mode: str = "vertical_x",
) -> np.ndarray:
    """Paints razor-sharp 3D world-aligned anime stripes/pinstripes directly into the UV atlas."""
    out = px.copy()
    h, w, _ = out.shape
    me = obj.data
    if not me.uv_layers.active:
        return out
    pset = set(poly_indices)
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    mw = obj.matrix_world

    lum = px[..., :3].mean(-1)
    all_mask = poly_uv_mask(obj, poly_indices, w, h, grow=grow)
    ref = float(np.median(lum[all_mask])) if all_mask.any() else 0.5
    shade_map = 1.0 + (np.clip(lum / max(ref, 1e-3), 0.72, 1.15) - 1.0) * keep_shading

    for tri in me.loop_triangles:
        if tri.polygon_index not in pset:
            continue
        p = np.array([(uv[i].uv.x % 1.0 * w, uv[i].uv.y % 1.0 * h) for i in tri.loops])
        wpts = [mw @ me.vertices[vi].co for vi in tri.vertices]
        x0 = max(0, int(math.floor(p[:, 0].min())) - grow)
        y0 = max(0, int(math.floor(p[:, 1].min())) - grow)
        x1 = min(w - 1, int(math.ceil(p[:, 0].max())) + grow)
        y1 = min(h - 1, int(math.ceil(p[:, 1].max())) + grow)
        if x1 < x0 or y1 < y0:
            continue
        a, b, c = p
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        sgn = 1.0 if area > 0 else -1.0
        inside = np.ones(gx.shape, dtype=bool)
        for s0, s1 in ((a, b), (b, c), (c, a)):
            edge = s1 - s0
            dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * sgn / max(math.hypot(*edge), 1e-9)
            inside &= dist > -grow
        if not inside.any():
            continue

        # Barycentric interpolation of world coordinates
        v0 = b - a
        v1 = c - a
        px_a_x = gx - a[0]
        px_a_y = gy - a[1]
        d00 = v0[0] * v0[0] + v0[1] * v0[1]
        d01 = v0[0] * v1[0] + v0[1] * v1[1]
        d11 = v1[0] * v1[0] + v1[1] * v1[1]
        denom = d00 * d11 - d01 * d01
        if abs(denom) < 1e-9:
            continue
        d20 = px_a_x * v0[0] + px_a_y * v0[1]
        d21 = px_a_x * v1[0] + px_a_y * v1[1]
        bv = (d11 * d20 - d01 * d21) / denom
        bw = (d00 * d21 - d01 * d20) / denom
        bu = 1.0 - bv - bw

        wx = bu * wpts[0].x + bv * wpts[1].x + bw * wpts[2].x
        wz = bu * wpts[0].z + bv * wpts[1].z + bw * wpts[2].z
        if mode == "vertical_x":
            phase = ((wx - cx) / max(stripe_period, 1e-4) + 0.5 * ratio_a) % 1.0
            use_a = phase < ratio_a
        elif mode == "diamonds":
            u_d = ((wx - cx) / max(stripe_period, 1e-4))
            v_d = (wz / max(stripe_period * 1.4, 1e-4))
            p1 = (u_d + v_d) % 1.0
            p2 = (u_d - v_d) % 1.0
            use_a = ((p1 < 0.5) ^ (p2 < 0.5))
        elif mode == "spots":
            u_d = ((wx - cx) / max(stripe_period, 1e-4))
            v_d = (wz / max(stripe_period, 1e-4))
            fx = (u_d % 1.0) - 0.5
            fz = (v_d % 1.0) - 0.5
            use_a = (fx * fx + fz * fz) < (0.28 * 0.28)
        else:
            use_a = np.ones_like(wx, dtype=bool)

        sub_shade = shade_map[y0 : y1 + 1, x0 : x1 + 1]
        c_a = np.array(col_a[:3], dtype=np.float32)
        c_b = np.array(col_b[:3], dtype=np.float32)
        rgb = np.where(use_a[..., None], c_a[None, None, :], c_b[None, None, :]) * sub_shade[..., None]
        region = out[y0 : y1 + 1, x0 : x1 + 1, :3]
        region[inside] = np.clip(rgb[inside], 0.0, 1.0)
    return out


def assign_mat_to_polys(obj, poly_indices, mat):
    """Assigns a Blender material to specific polygon indices on an existing mesh."""
    me = obj.data
    if mat.name not in [m.name for m in me.materials if m]:
        me.materials.append(mat)
    slot_idx = next(i for i, m in enumerate(me.materials) if m and m.name == mat.name)
    for pi in poly_indices:
        me.polygons[pi].material_index = slot_idx


# ------------------------------------------------------------------ smooth garment & skinning


def bm_to_obj(bm, name: str, mat, uv_mode: str = "cyl"):
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    if verts:
        zmin = min(v.z for v in verts)
        zmax = max(v.z for v in verts)
        cx = sum(v.x for v in verts) / len(verts)
        cy = sum(v.y for v in verts) / len(verts)
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                if uv_mode == "cyl":
                    loop[uv].uv = (
                        (math.atan2(co.y - cy, co.x - cx) / (2.0 * math.pi)) % 1.0,
                        (co.z - zmin) / max(zmax - zmin, 1e-4),
                    )
                else:
                    loop[uv].uv = (co.x * 2.0, co.z * 2.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def add_subsurf(obj, levels: int = 1):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_solidify(obj, thickness: float, offset: float = 0.0):
    mod = obj.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = offset
    mod.use_rim = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def skin_by_fn(obj, arm, weight_fn):
    """Transform vertices from world coords into arm-local space and assign smooth weights."""
    arm_inv = arm.matrix_world.inverted()
    for v in obj.data.vertices:
        wco = obj.matrix_world @ v.co
        v.co = arm_inv @ wco
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)

    groups = {}
    for i, v in enumerate(obj.data.vertices):
        wco = arm.matrix_world @ v.co
        wdict = weight_fn(wco, i)
        tot = sum(wdict.values())
        if tot <= 1e-6:
            continue
        for bname, w in wdict.items():
            if w <= 1e-5:
                continue
            vg = groups.get(bname)
            if vg is None:
                vg = obj.vertex_groups.new(name=bname)
                groups[bname] = vg
            vg.add([i], float(w / tot), "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def skin_from_source_meshes(obj, source_meshes, arm, allowed_bones=None, k: int = 3):
    """Copies normalized vertex weights from the nearest vertices of source_meshes."""
    arm_inv = arm.matrix_world.inverted()
    pts = []
    weights = []
    for sm in source_meshes:
        gnames = [g.name for g in sm.vertex_groups]
        mw = sm.matrix_world
        for v in sm.data.vertices:
            wd = {
                gnames[g.group]: g.weight
                for g in v.groups
                if g.weight > 1e-4 and (allowed_bones is None or gnames[g.group] in allowed_bones)
            }
            if not wd:
                continue
            pts.append(mw @ v.co)
            weights.append(wd)

    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()

    def fn(wco, _idx):
        acc = {}
        hits = kd.find_n(wco, k)
        for _loc, idx, d in hits:
            fac = 1.0 / (d + 1e-4)
            for bn, w in weights[idx].items():
                acc[bn] = acc.get(bn, 0.0) + w * fac
        # Keep top 4 weights
        top = sorted(acc.items(), key=lambda x: -x[1])[:4]
        return dict(top)

    skin_by_fn(obj, arm, fn)


def join_objects(objs, name: str):
    if not objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


# ------------------------------------------------------------------ reusable clean anime geometry primitives


def build_ring_loft(name: str, rings_world, radii_xy, mat, closed_caps: bool = False, uv_mode: str = "cyl"):
    """Creates smooth anime tube/skirt/sleeve from centerline points & (rx, ry) pairs."""
    bm = bmesh.new()
    segs = 28
    loops = []
    for p, (rx, ry) in zip(rings_world, radii_xy):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new(Vector((p.x + rx * math.cos(a), p.y + ry * math.sin(a), p.z))))
        loops.append(ring)
    for r0, r1 in zip(loops, loops[1:]):
        for s in range(segs):
            bm.faces.new((r0[s], r0[(s + 1) % segs], r1[(s + 1) % segs], r1[s]))
    if closed_caps and loops:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    return bm_to_obj(bm, name, mat, uv_mode=uv_mode)


def build_obi_sash(
    name: str,
    center: Vector,
    rx: float,
    ry: float,
    height_z: float,
    obi_mat,
    with_bow: bool = True,
    bow_side: float = 1.0,
    bow_mat=None,
):
    """Builds a smooth clean anime kimono/samurai obi waist sash + optional front-side bow & tails."""
    parts = []
    segs = 32
    bm = bmesh.new()
    z_levels = (-0.50, -0.18, 0.18, 0.50)
    r_bulges = (0.97, 1.02, 1.02, 0.98)
    loops = []
    for zf, bf in zip(z_levels, r_bulges):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new(Vector((
                center.x + rx * bf * math.cos(a),
                center.y + ry * bf * math.sin(a),
                center.z + height_z * zf,
            ))))
        loops.append(ring)
    for r0, r1 in zip(loops, loops[1:]):
        for s in range(segs):
            bm.faces.new((r0[s], r0[(s + 1) % segs], r1[(s + 1) % segs], r1[s]))
    parts.append(bm_to_obj(bm, name + "_band", obi_mat))
    add_solidify(parts[-1], height_z * 0.10, offset=1.0)
    add_subsurf(parts[-1], 1)

    if with_bow:
        bm_k = bmesh.new()
        bmat = bow_mat or obi_mat
        knot_pos = Vector((center.x + bow_side * rx * 0.48, center.y - ry * 1.05, center.z))
        bmesh.ops.create_icosphere(bm_k, subdivisions=2, radius=height_z * 0.36)
        for v in bm_k.verts:
            v.co = Vector((knot_pos.x + v.co.x * 1.15, knot_pos.y + v.co.y * 0.72, knot_pos.z + v.co.z * 0.90))
        knot = bm_to_obj(bm_k, name + "_knot", bmat)
        parts.append(knot)

        # Two crisp bow loops & hanging ribbon tails
        for side_s in (-1.0, 1.0):
            bm_l = bmesh.new()
            bmesh.ops.create_icosphere(bm_l, subdivisions=2, radius=height_z * 0.48)
            for v in bm_l.verts:
                lx = v.co.x * 1.35
                ly = v.co.y * 0.52
                lz = v.co.z * 0.65
                v.co = Vector((
                    knot_pos.x + side_s * (height_z * 0.60) + lx,
                    knot_pos.y - height_z * 0.10 + ly,
                    knot_pos.z + side_s * height_z * 0.14 + lz,
                ))
            parts.append(bm_to_obj(bm_l, f"{name}_bow_{int(side_s)}", bmat))

            bm_t = bmesh.new()
            w_t = height_z * 0.34
            len_t = height_z * 1.85
            thick_t = height_z * 0.08
            rows = []
            for k in range(6):
                tk = k / 5.0
                px = knot_pos.x + side_s * height_z * (0.28 + tk * 0.42)
                py = knot_pos.y - height_z * (0.14 + 0.18 * math.sin(tk * math.pi))
                pz = knot_pos.z - len_t * tk
                rows.append([
                    bm_t.verts.new(Vector((px - w_t * 0.5, py, pz))),
                    bm_t.verts.new(Vector((px + w_t * 0.5, py, pz))),
                ])
            for r0, r1 in zip(rows, rows[1:]):
                bm_t.faces.new((r0[0], r1[0], r1[1], r0[1]))
            tail = bm_to_obj(bm_t, f"{name}_tail_{int(side_s)}", bmat)
            add_solidify(tail, thick_t, offset=0.0)
            add_subsurf(tail, 1)
            parts.append(tail)

    return join_objects(parts, name)


def build_kimono_lower_skirt(
    name: str,
    hip_center: Vector,
    rx_top: float,
    ry_top: float,
    z_top: float,
    z_bot: float,
    flare: float,
    mat,
    front_slit_deg: float = 28.0,
):
    """Clean Bandai anime split-front wrap kimono skirt / hakama coat."""
    bm = bmesh.new()
    segs_a = 30
    rows_z = 8
    start_ang = math.radians(-90.0 + front_slit_deg * 0.5)
    end_ang = math.radians(270.0 - front_slit_deg * 0.5)
    grid = []
    for iz in range(rows_z + 1):
        t = iz / rows_z
        z = z_top * (1.0 - t) + z_bot * t
        s = 1.0 + flare * (t ** 1.15)
        row = []
        for ia in range(segs_a + 1):
            a = start_ang + (end_ang - start_ang) * (ia / segs_a)
            # Soft pleated sine ripple on lower edge
            pleat = 1.0 + 0.04 * t * math.sin(a * 6.0)
            row.append(bm.verts.new(Vector((
                hip_center.x + rx_top * s * pleat * math.cos(a),
                hip_center.y + ry_top * s * pleat * math.sin(a),
                z,
            ))))
        grid.append(row)
    for r0, r1 in zip(grid, grid[1:]):
        for ia in range(segs_a):
            bm.faces.new((r0[ia], r1[ia], r1[ia + 1], r0[ia + 1]))
    obj = bm_to_obj(bm, name, mat, uv_mode="cyl")
    add_solidify(obj, (z_top - z_bot) * 0.014, offset=1.0)
    add_subsurf(obj, 1)
    return obj


def build_flared_kimono_sleeve(
    name: str,
    shoulder_pt: Vector,
    wrist_pt: Vector,
    r_arm: float,
    drop_z: float,
    mat,
    trim_mat=None,
):
    """Builds a smooth billowing anime kimono sleeve draped under the upper/forearm."""
    bm = bmesh.new()
    steps = 7
    segs = 20
    arm_dir = (wrist_pt - shoulder_pt)
    span = arm_dir.length
    u_x = arm_dir.normalized()
    # Perpendicular horizontal (Y) and down (-Z)
    loops = []
    for i in range(steps + 1):
        t = i / steps
        c = shoulder_pt.lerp(wrist_pt, t)
        rx_y = r_arm * (1.10 + 0.55 * t)
        # Kimono pouch hangs down from elbow toward wrist
        hang = drop_z * (0.20 + 0.85 * math.sin(min(1.0, t * 1.15) * math.pi * 0.65))
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            py = rx_y * math.cos(a)
            # Upper half hugs arm, lower half drapes deeply
            sa = math.sin(a)
            pz = (r_arm * 1.05 * sa) if sa >= 0 else (hang * sa)
            ring.append(bm.verts.new(Vector((c.x, c.y + py, c.z + pz))))
        loops.append(ring)
    for r0, r1 in zip(loops, loops[1:]):
        for s in range(segs):
            bm.faces.new((r0[s], r0[(s + 1) % segs], r1[(s + 1) % segs], r1[s]))
    # Partially close shoulder end
    bm.faces.new(list(reversed(loops[0])))
    obj = bm_to_obj(bm, name, mat, uv_mode="flat")
    add_solidify(obj, r_arm * 0.14, offset=1.0)
    add_subsurf(obj, 1)
    return obj


def build_geta_sandal(name: str, heel_pt: Vector, toe_pt: Vector, floor_z: float, wood_mat, strap_mat, h_scale: float):
    """Clean anime Japanese wooden geta sandal with 2 wooden teeth & navy Y-strap."""
    cx = (heel_pt.x + toe_pt.x) * 0.5
    cy_heel = heel_pt.y
    cy_toe = toe_pt.y
    if cy_toe > cy_heel:
        cy_toe, cy_heel = cy_heel, cy_toe
    foot_len = max(abs(cy_heel - cy_toe) * 1.25, h_scale * 0.135)
    foot_w = foot_len * 0.44
    cy_mid = (cy_heel + cy_toe) * 0.5
    tooth_h = foot_len * 0.17
    board_h = foot_len * 0.085

    parts = []
    # Main wooden deck
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((
            cx + v.co.x * foot_w,
            cy_mid + v.co.y * foot_len,
            floor_z + tooth_h + (v.co.z + 0.5) * board_h,
        ))
    deck = bm_to_obj(bm, name + "_deck", wood_mat)
    parts.append(deck)

    # Two geta teeth under board
    for ty_off in (-foot_len * 0.24, foot_len * 0.24):
        bm_t = bmesh.new()
        bmesh.ops.create_cube(bm_t, size=1.0)
        for v in bm_t.verts:
            v.co = Vector((
                cx + v.co.x * (foot_w * 0.92),
                cy_mid + ty_off + v.co.y * (foot_len * 0.11),
                floor_z + (v.co.z + 0.5) * tooth_h,
            ))
        parts.append(bm_to_obj(bm_t, name + "_tooth", wood_mat))

    # V-strap across top
    strap_z = floor_z + tooth_h + board_h
    for sx in (-1.0, 1.0):
        bm_s = bmesh.new()
        pts = [
            Vector((cx, cy_mid - foot_len * 0.28, strap_z + foot_len * 0.11)),
            Vector((cx + sx * foot_w * 0.28, cy_mid - foot_len * 0.04, strap_z + foot_len * 0.14)),
            Vector((cx + sx * foot_w * 0.46, cy_mid + foot_len * 0.14, strap_z + foot_len * 0.01)),
        ]
        rings = []
        r = foot_w * 0.09
        for p in pts:
            ring = []
            for k in range(8):
                a = 2.0 * math.pi * k / 8
                ring.append(bm_s.verts.new(p + Vector((r * math.cos(a), 0.0, r * 0.65 * math.sin(a)))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for k in range(8):
                bm_s.faces.new((r0[k], r0[(k + 1) % 8], r1[(k + 1) % 8], r1[k]))
        parts.append(bm_to_obj(bm_s, name + f"_strap{int(sx)}", strap_mat))

    obj = join_objects(parts, name)
    add_subsurf(obj, 1)
    return obj


def build_anime_cape(
    name: str,
    neck_pt: Vector,
    back_y: float,
    z_top: float,
    z_bot: float,
    half_w_top: float,
    half_w_bot: float,
    outer_mat,
    inner_mat=None,
    high_collar: bool = False,
):
    """Smooth billowing anime cape with separate outer/inner material capability & optional high collar."""
    bm = bmesh.new()
    nx = 14
    nz = 10
    grid = []
    for iz in range(nz + 1):
        t = iz / nz
        z = z_top * (1.0 - t) + z_bot * t
        hw = half_w_top * (1.0 - t) + half_w_bot * t
        row = []
        for ix in range(nx + 1):
            u = (ix / nx) * 2.0 - 1.0  # -1..1
            x = neck_pt.x + u * hw
            # Curve slightly around upper back (+Y behind torso) and flare downward
            wrap_y = (1.0 - abs(u) ** 1.6) * (half_w_top * 0.28 * (1.0 - t))
            flutter = (math.cos(u * math.pi * 2.0) * 0.035 + 0.06 * t) * (z_top - z_bot) * 0.14
            y = back_y + wrap_y * 0.25 + t * (half_w_bot * 0.34) + flutter * (1.0 if abs(u) > 0.2 else 0.5)
            row.append(bm.verts.new(Vector((x, y, z))))
        grid.append(row)
    for r0, r1 in zip(grid, grid[1:]):
        for ix in range(nx):
            bm.faces.new((r0[ix], r0[ix + 1], r1[ix + 1], r1[ix]))

    if high_collar:
        collar_h = (z_top - z_bot) * 0.10
        col_rows = [grid[0]]
        for ic in (1, 2):
            tc = ic / 2.0
            crow = []
            for ix in range(nx + 1):
                u = (ix / nx) * 2.0 - 1.0
                base_v = grid[0][ix].co
                crow.append(bm.verts.new(Vector((
                    base_v.x * (1.0 + 0.06 * tc),
                    base_v.y + collar_h * 0.18 * tc - 0.50 * abs(u) * collar_h * 0.30,
                    base_v.z + collar_h * tc * (1.0 - 0.25 * (u * u)),
                ))))
            col_rows.append(crow)
        for r0, r1 in zip(col_rows, col_rows[1:]):
            for ix in range(nx):
                bm.faces.new((r0[ix], r1[ix], r1[ix + 1], r0[ix + 1]))

    cape = bm_to_obj(bm, name, outer_mat, uv_mode="flat")
    solid_t = max(1e-5, (z_top - z_bot) * 0.008)
    mod = cape.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = solid_t
    mod.offset = -1.0
    if inner_mat is not None and inner_mat != outer_mat:
        cape.data.materials.append(inner_mat)
        mod.material_offset = 1
        mod.material_offset_rim = 0
    bpy.context.view_layer.objects.active = cape
    bpy.ops.object.select_all(action="DESELECT")
    cape.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    add_subsurf(cape, 1)
    return cape


def build_fur_tufts(name: str, anchors, radii, mat_a, mat_b=None, seed: int = 7):
    """Creates stylized plush anime fur clumps (Chopper mane, Blackbeard feathered mantle, Nami Elbaf)."""
    import random
    rng = random.Random(seed)
    parts = []
    for i, (pos, rad) in enumerate(zip(anchors, radii)):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        sx = rad * rng.uniform(0.85, 1.18)
        sy = rad * rng.uniform(0.85, 1.18)
        sz = rad * rng.uniform(1.20, 1.85)
        rx = math.radians(rng.uniform(-22, 22))
        rz = math.radians(rng.uniform(0, 360))
        rot = Euler((rx, 0.0, rz), "XYZ").to_matrix()
        for v in bm.verts:
            taper = 1.0 - 0.55 * max(0.0, v.co.z)
            local = Vector((v.co.x * sx * taper, v.co.y * sy * taper, v.co.z * sz))
            v.co = pos + (rot @ local)
        m = mat_a if (mat_b is None or i % 2 == 0) else mat_b
        parts.append(bm_to_obj(bm, f"{name}_{i}", m))
    return join_objects(parts, name)


# ------------------------------------------------------------------ export, QA sheet & portrait


def export_glb(arm, out_path: str, tex_size: int = 1024):
    """Exports the complete hero + rebuilt outfit preserving scale, hierarchy, & 8 animations."""
    arm.data.pose_position = "POSE"
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    # Clamp very large textures only if > tex_size
    for img in bpy.data.images:
        if img.size[0] > tex_size or img.size[1] > tex_size:
            tmp_src = f"/tmp/shrink_{os.getpid()}.png"
            tmp_dst = f"/tmp/shrink_{tex_size}_{os.getpid()}.png"
            img.filepath_raw = tmp_src
            img.file_format = "PNG"
            img.save()
            run_pil(
                f"from PIL import Image; Image.open({tmp_src!r}).convert('RGBA')"
                f".resize(({tex_size},{tex_size}), Image.LANCZOS).save({tmp_dst!r})"
            )
            img.filepath = tmp_dst
            img.reload()
            img.pack()
            for fp in (tmp_src, tmp_dst):
                if os.path.exists(fp):
                    os.remove(fp)

    # Remove cameras/lights if any exist
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=88,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=14,
        export_draco_generic_quantization=12,
    )
    mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"[bandai_outfit] Exported {os.path.basename(out_path)} ({mb:.2f} MB)")


def render_qa_and_portrait(glb_path: str, qa_path: str, portrait_path: str):
    """Fresh disk re-import -> 4-panel Workbench QA sheet + 512x640 skin card portrait."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    arm = arms[0] if arms else None
    meshes = [
        o for o in bpy.context.scene.objects
        if o.type == "MESH" and o.visible_get() and "icosphere" not in o.name.lower()
    ]
    if arm and arm.animation_data:
        arm.animation_data.action = None
    if arm:
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    mn, mx = world_bbox(meshes)
    h = max(1e-4, mx.z - mn.z)
    print(f"[bandai_outfit] Verify re-import {os.path.basename(glb_path)}: bones={len(arm.data.bones) if arm else 0} actions={len(bpy.data.actions)} meshes={len(meshes)} h={h:.3f}")

    sc = bpy.context.scene
    cam = bpy.data.objects.new("QACam", bpy.data.cameras.new("QACam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.clip_start = max(1e-4, h * 0.01)
    cam.data.clip_end = max(20.0, h * 40.0)
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.show_backface_culling = True
    if hasattr(sc.display.shading, "show_specular_highlight"):
        sc.display.shading.show_specular_highlight = False
    sc.render.film_transparent = True

    def aim_cam(target_pt, offset_vec):
        cam.location = Vector(target_pt) + Vector(offset_vec)
        direction = (Vector(target_pt) - cam.location).normalized()
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")

    actions = list(bpy.data.actions)
    idle_act = next((a for a in actions if "idle" in a.name.lower()), actions[0] if actions else None)
    run_act = next(
        (a for a in actions if any(k in a.name.lower() for k in ("run", "attack", "skill"))),
        idle_act,
    )

    if qa_path:
        os.makedirs(os.path.dirname(os.path.abspath(qa_path)), exist_ok=True)
        sc.render.resolution_x = 380
        sc.render.resolution_y = 480
        dist = h * 4.5
        panel_files = []
        shots = [
            ("FRONT REST", None, (0.0, -dist, 0.0)),
            ("BACK REST", None, (0.0, dist, 0.0)),
            ("IDLE MID", idle_act, (dist * 0.35, -dist * 0.92, dist * 0.05)),
            ("RUN/ATK", run_act, (-dist * 0.42, -dist * 0.90, dist * 0.05)),
        ]
        for idx, (label, act, cam_off) in enumerate(shots):
            if arm:
                if act:
                    if not arm.animation_data:
                        arm.animation_data_create()
                    arm.animation_data.action = act
                    f0, f1 = act.frame_range
                    sc.frame_set(int((f0 + f1) / 2))
                else:
                    if arm.animation_data:
                        arm.animation_data.action = None
                    for pb in arm.pose.bones:
                        pb.matrix_basis = Matrix.Identity(4)
                bpy.context.view_layer.update()
            pmn, pmx = world_bbox(meshes)
            ph = max(1e-4, pmx.z - pmn.z)
            pcx = (pmn.x + pmx.x) * 0.5
            pcy = (pmn.y + pmx.y) * 0.5
            cam.data.ortho_scale = max(h, ph) * 1.24
            aim_cam((pcx, pcy, pmn.z + ph * 0.50), cam_off)
            tmp_p = f"/tmp/bqa_p{idx}_{os.getpid()}.png"
            sc.render.filepath = tmp_p
            bpy.ops.render.render(write_still=True)
            panel_files.append((label, tmp_p))

        py_comp = f"""
import os
from PIL import Image, ImageDraw
panels = {json.dumps(panel_files)}
sheet = Image.new("RGBA", (760, 960), (22, 29, 44, 255))
draw = ImageDraw.Draw(sheet)
coords = [(0, 0), (380, 0), (0, 480), (380, 480)]
for (x0, y0), (label, p) in zip(coords, panels):
    im = Image.open(p).convert("RGBA")
    sheet.alpha_composite(im, (x0, y0))
    draw.text((x0 + 12, y0 + 10), label, fill=(250, 204, 21, 255))
    os.remove(p)
draw.line([(380, 0), (380, 960)], fill=(71, 85, 105, 255), width=2)
draw.line([(0, 480), (760, 480)], fill=(71, 85, 105, 255), width=2)
sheet.convert("RGB").save({qa_path!r})
"""
        run_pil(py_comp)
        print(f"[bandai_outfit] QA -> {qa_path}")

    if portrait_path:
        os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)
        if arm and idle_act:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            f0, f1 = idle_act.frame_range
            sc.frame_set(int((f0 + f1) / 2))
            bpy.context.view_layer.update()
        pmn, pmx = world_bbox(meshes)
        ph = max(1e-4, pmx.z - pmn.z)
        pcx = (pmn.x + pmx.x) * 0.5
        pcy = (pmn.y + pmx.y) * 0.5
        sc.render.resolution_x = 512
        sc.render.resolution_y = 640
        cam.data.ortho_scale = ph * 0.68
        dist = ph * 4.5
        aim_cam((pcx, pcy, pmn.z + ph * 0.70), (dist * 0.18, -dist * 0.97, dist * 0.04))
        tmp_port = f"/tmp/bport_{os.getpid()}.png"
        sc.render.filepath = tmp_port
        bpy.ops.render.render(write_still=True)

        py_port = f"""
import os
from PIL import Image, ImageDraw
fg = Image.open({tmp_port!r}).convert("RGBA")
bg = Image.new("RGBA", (512, 640), (12, 18, 36, 255))
bd = ImageDraw.Draw(bg)
for y in range(640):
    t = y / 639.0
    bd.line([(0, y), (511, y)], fill=(int(16 + 22 * (1.0 - t)), int(24 + 34 * (1.0 - t)), int(52 + 48 * (1.0 - t)), 255))
bd.ellipse([(56, 80), (456, 480)], fill=(45, 70, 125, 110))
bg.alpha_composite(fg)
bg.convert("RGB").save({portrait_path!r}, "JPEG", quality=92, optimize=True)
os.remove({tmp_port!r})
"""
        run_pil(py_port)
        print(f"[bandai_outfit] Portrait -> {portrait_path}")
