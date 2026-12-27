"""Build Subagent C canon anime Luffy v3 outfit GLBs + Workbench preview contact sheets.

Outfits:
  - punk_hazard_coat   -> public/models/outfits/luffy_punk_hazard_v3.glb
  - whole_cake_mafia   -> public/models/outfits/luffy_whole_cake_suit_v3.glb
  - strong_world_suit  -> public/models/outfits/luffy_strong_world_suit_v3.glb

Usage:
  blender -b --python scripts/build_luffy_canon_c.py -- --outfit all
"""

import argparse
import math
import os
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.kdtree import KDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_GLB = os.path.join(ROOT, "public/models/heroes/luffy_post_ts.glb")
ONI_GLB = os.path.join(ROOT, "public/models/outfits/luffy_onigashima_cape.glb")
SPIKY_HAIR_GLB = "/tmp/luffy_parts/luffy_spiky_hair.glb"
BACK_HAT_GLB = "/tmp/luffy_parts/luffy_back_straw_hat.glb"
OUT_DIR = os.path.join(ROOT, "public/models/outfits")
PREVIEW_DIR = "/tmp/luffy_v3_previews"

OUTFITS = {
    "punk_hazard_coat": "luffy_punk_hazard_v3.glb",
    "whole_cake_mafia": "luffy_whole_cake_suit_v3.glb",
    "strong_world_suit": "luffy_strong_world_suit_v3.glb",
}


# ------------------------------------------------------------------ math & helpers

def clamp01(x):
    return max(0.0, min(1.0, x))


def find_bone(arm, prefix):
    return next(b.name for b in arm.data.bones if b.name.startswith(prefix))


def bone_map(arm):
    prefixes = (
        "Head_Face", "Head_Neck", "Body_Chest", "Body_Belly", "Body_Pelvis",
        "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Palm",
        "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Palm",
        "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
        "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
    )
    return {p: find_bone(arm, p) for p in prefixes}


def bezier_pts(p0, p1, p2, n):
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / (n - 1) for i in range(n))]


def rgb_to_hsv(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(-1)
    mn = arr.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, d / (mx + 1e-6), 0)
    return h, s, mx


def poly_uv_mask(obj_preds, w, h, grow=3):
    """Exact boolean mask of texture pixels covered by UV triangles matching (obj, pred)."""
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None or not o.data.uv_layers.active:
            continue
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        polys = me.polygons
        for tri in me.loop_triangles:
            poly = polys[tri.polygon_index]
            if pred is not None and not pred(o, poly):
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


def recolor(px, mask, target, keep_shading=0.88, ref_pct=50, shade_lo=0.32, shade_hi=1.55):
    if not mask.any():
        return px
    lum = px[..., :3].mean(-1)
    vals = lum[mask]
    ref = float(np.percentile(vals, ref_pct)) if vals.size else 1.0
    shade = np.clip(lum / max(ref, 1e-3), shade_lo, shade_hi)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = px.copy()
    col = np.array(target, dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out


def fur_noise(shape, seed, scale=1.0):
    rng = np.random.default_rng(seed)
    h, w = shape
    base = rng.random((h // 10 + 1, w // 4 + 1))
    base = np.kron(base, np.ones((10, 4)))[:h, :w]
    streak = rng.random((h, w)) * 0.10
    return np.clip(0.95 + (base - 0.5) * 0.20 * scale + streak - 0.05, 0.72, 1.12)


# ------------------------------------------------------------------ image & material helpers

def upscale_to_2048_pil(img, tag):
    pre_path = "/tmp/luffy_base_2048.png"
    if not os.path.exists(pre_path):
        src_png = f"/tmp/luffy_src_{tag}.png"
        img.filepath_raw = src_png
        img.file_format = "PNG"
        img.save()
        env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
        subprocess.run(
            ["/usr/bin/python3", "-c",
             f"from PIL import Image; im=Image.open('{src_png}').convert('RGBA'); "
             f"im.resize((2048,2048), Image.LANCZOS).save('{pre_path}')"],
            check=True, env=env,
        )
    return bpy.data.images.load(pre_path)


def save_and_reload_jpg(px, tag):
    h, w, _ = px.shape
    tmp_png = f"/tmp/luffy_{tag}_2048.png"
    tmp_jpg = f"/tmp/luffy_{tag}_2048.jpg"
    tmp_img = bpy.data.images.new(f"_tmp_{tag}", w, h, alpha=False)
    tmp_img.pixels[:] = np.clip(px, 0.0, 1.0).ravel()
    tmp_img.filepath_raw = tmp_png
    tmp_img.file_format = "PNG"
    tmp_img.save()
    bpy.data.images.remove(tmp_img)

    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    subprocess.run(
        ["/usr/bin/python3", "-c",
         f"from PIL import Image; Image.open('{tmp_png}').convert('RGB').save('{tmp_jpg}', quality=92, optimize=True)"],
        check=True, env=env,
    )
    final_img = bpy.data.images.load(tmp_jpg)
    final_img.name = f"luffy_{tag}_tex"
    final_img.pack()
    return final_img


def make_solid_mat(name, color, roughness=0.55, metallic=0.0, specular=0.14):
    """Image-backed material so Workbench TEXTURE mode, EEVEE, and glTF/Three.js all match."""
    img_name = f"col_{name}"
    img = bpy.data.images.new(img_name, 8, 8, alpha=False)
    px = np.ones((8, 8, 4), dtype=np.float32)
    px[..., :3] = color
    img.pixels[:] = px.ravel()
    tmp_png = f"/tmp/{img_name}.png"
    img.filepath_raw = tmp_png
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_png)
    reloaded.name = img_name
    reloaded.pack()

    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = reloaded
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular if metallic == 0.0 else 0.5
    return mat


def make_tex_mat(name, img, roughness=0.58, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_fur_img(name, base_col=(0.98, 0.98, 0.99), size=256, seed=21):
    img = bpy.data.images.new(name, size, size)
    n = fur_noise((size, size), seed, scale=1.5)
    px = np.ones((size, size, 4), dtype=np.float32)
    px[..., :3] = np.clip(np.array(base_col)[None, None, :] * n[..., None], 0.0, 1.0)
    img.pixels[:] = px.ravel()
    tmp_jpg = f"/tmp/{name}.jpg"
    img.filepath_raw = tmp_jpg
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_jpg)
    reloaded.pack()
    return reloaded


def make_punk_hazard_5band_img(name="ph_5band_parka_tex", w=1024, h=1024):
    """Exact canon 5-band Punk Hazard parka texture (top -> bottom):
       1) Crimson Red (#dc2626)       v in [0.78, 1.00]
       2) Crisp White (#f8fafc)       v in [0.60, 0.78)
       3) Crimson Red (#dc2626)       v in [0.40, 0.60)
       4) Golden Amber (#eab308)      v in [0.19, 0.40)
       5) Crimson Red (#dc2626)       v in [0.00, 0.19)
    """
    px = np.ones((h, w, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    v = yy / float(h)

    red = np.array([0.863, 0.149, 0.149], dtype=np.float32)     # #dc2626
    white = np.array([0.973, 0.980, 0.988], dtype=np.float32)   # #f8fafc
    yellow = np.array([0.918, 0.702, 0.031], dtype=np.float32)  # #eab308

    col = np.zeros((h, w, 3), dtype=np.float32)
    col[:] = red

    bands = [
        (0.00, 0.19, red),
        (0.19, 0.40, yellow),
        (0.40, 0.60, red),
        (0.60, 0.78, white),
        (0.78, 1.01, red),
    ]
    puff = np.ones((h, w), dtype=np.float32)
    for b0, b1, bcol in bands:
        m = (v >= b0) & (v < b1)
        col[m] = bcol
        t = np.clip((v[m] - b0) / max(b1 - b0, 1e-4), 0.0, 1.0)
        # Subtle quilted seam dark line right at seam & gentle puff highlight in middle
        puff[m] = 0.84 + 0.16 * (np.sin(t * math.pi) ** 0.55)
        seam = m & ((np.abs(v - b0) < 0.004) | (np.abs(v - b1) < 0.004))
        puff[seam] *= 0.72

    px[..., :3] = np.clip(col * puff[..., None], 0.0, 1.0)
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = px.ravel()
    tmp_jpg = f"/tmp/{name}.jpg"
    img.filepath_raw = tmp_jpg
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)
    reloaded = bpy.data.images.load(tmp_jpg)
    reloaded.pack()
    return reloaded


# ------------------------------------------------------------------ geometry & rigging

def bm_to_object(bm, name, mat, uv_mode="cyl"):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min(v.z for v in verts) if verts else 0.0
    zmax = max(v.z for v in verts) if verts else 1.0
    cx = sum(v.x for v in verts) / max(len(verts), 1)
    cy = sum(v.y for v in verts) / max(len(verts), 1)
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            if uv_mode == "cyl":
                loop[uv].uv = (
                    (math.atan2(co.y - cy, co.x - cx) / (2 * math.pi)) % 1.0,
                    (co.z - zmin) / max(zmax - zmin, 1e-4),
                )
            elif uv_mode == "front_z":
                u = 0.5 + (co.x - cx) * 1.1 if co.y <= cy else (0.15 if co.x < cx else 0.85)
                loop[uv].uv = (clamp01(u), clamp01((co.z - zmin) / max(zmax - zmin, 1e-4)))
            else:
                loop[uv].uv = (co.x * 2.0, co.z * 2.0)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def subdivide(obj, levels=1):
    if levels <= 0 or obj is None or len(obj.data.polygons) == 0:
        return obj
    for p in obj.data.polygons:
        p.use_smooth = True
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    mod.uv_smooth = "PRESERVE_BOUNDARIES"
    mod.boundary_smooth = "PRESERVE_CORNERS"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    if len(obj.modifiers) > 1:
        bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def join_objects(objs, name):
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def bind_rigid(obj, arm, bone_name):
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv @ obj.matrix_world)
    obj.matrix_world = arm.matrix_world.copy()
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return obj


def bind_by_weights(obj, arm, weight_fn):
    mw = obj.matrix_world
    for i, v in enumerate(obj.data.vertices):
        wdict = weight_fn(mw @ v.co, i)
        total = sum(w for w in wdict.values() if w > 0)
        if total <= 1e-6:
            continue
        for bname, w in wdict.items():
            if w <= 0:
                continue
            vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
            vg.add([i], w / total, "REPLACE")
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv @ obj.matrix_world)
    obj.matrix_world = arm.matrix_world.copy()
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    return obj


def bind_transfer_kdtree(obj, arm, ref_meshes, k=4):
    pts = []
    for m in ref_meshes:
        if m is None:
            continue
        gnames = [g.name for g in m.vertex_groups]
        mw = m.matrix_world
        for v in m.data.vertices:
            w = {gnames[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
            if w:
                pts.append((mw @ v.co, w))
    kd = KDTree(len(pts))
    for idx, (co, _) in enumerate(pts):
        kd.insert(co, idx)
    kd.balance()

    def wfn(co, _i):
        found = kd.find_n(co, k)
        acc = {}
        for _, idx, dist in found:
            inv_d = 1.0 / (dist + 1e-4)
            for b, w in pts[idx][1].items():
                acc[b] = acc.get(b, 0.0) + w * inv_d
        return acc

    return bind_by_weights(obj, arm, wfn)


def build_tube(points, radii, segments=16, cap=True, mat=None, name="tube", uv_mode="cyl", rx_scale=1.0, ry_scale=1.0):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        t = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        a = t.cross(up).normalized()
        b = t.cross(a).normalized()
        ring = []
        for s in range(segments):
            ang = 2 * math.pi * s / segments
            ring.append(bm.verts.new(p + (a * math.cos(ang) * rx_scale + b * math.sin(ang) * ry_scale) * radii[i]))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(segments):
            bm.faces.new((r0[s], r0[(s + 1) % segments], r1[(s + 1) % segments], r1[s]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm_to_object(bm, name, mat, uv_mode=uv_mode)


def build_fur_torus(center, axis_dir, major_r, minor_r, seg_u=28, seg_v=10, seed=1, amp=0.22, mat=None, name="fur_ring"):
    ax = axis_dir.normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    u_vec = ax.cross(up).normalized()
    v_vec = ax.cross(u_vec).normalized()

    bm = bmesh.new()
    rings = []
    for i in range(seg_u):
        phi = 2 * math.pi * i / seg_u
        c_dir = u_vec * math.cos(phi) + v_vec * math.sin(phi)
        lobe = 1.0 + amp * (0.6 * math.sin(7 * phi + seed) + 0.4 * math.cos(11 * phi - seed * 1.7))
        ring_c = center + c_dir * major_r
        ring = []
        for j in range(seg_v):
            theta = 2 * math.pi * j / seg_v
            r_loc = minor_r * lobe * (1.0 + 0.12 * math.sin(3 * theta + 5 * phi))
            p = ring_c + (c_dir * math.cos(theta) + ax * math.sin(theta)) * r_loc
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(seg_u):
        r0, r1 = rings[i], rings[(i + 1) % seg_u]
        for j in range(seg_v):
            bm.faces.new((r0[j], r1[j], r1[(j + 1) % seg_v], r0[(j + 1) % seg_v]))
    obj = bm_to_object(bm, name, mat, uv_mode="flat")
    subdivide(obj, levels=1)
    return obj


def delete_verts_z_range(obj, z_min, z_max):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    mw = obj.matrix_world
    drop = [v for v in bm.verts if z_min <= (mw @ v.co).z <= z_max]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


# ------------------------------------------------------------------ shared extracted parts

def attach_spiky_hair(arm, by_name, hair_mat, trim_above_z=None):
    """Attach real extracted spiky anime hair (/tmp/luffy_parts/luffy_spiky_hair.glb) to Head_Face_038."""
    # Tuck hidden top forehead skull cap of Object_10 (>2.385) cleanly inside hair/hat
    face_obj = by_name.get("Object_10")
    if face_obj is not None:
        fmw = face_obj.matrix_world
        finv = fmw.inverted()
        for v in face_obj.data.vertices:
            wp = fmw @ v.co
            if wp.z > 2.382:
                v.co = finv @ (wp + Vector((0.0, 0.055, -0.024)))

    before = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=SPIKY_HAIR_GLB)
    hair = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    for o in list(bpy.data.objects):
        if o not in before and o != hair:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.materials):
        if m not in before_mats:
            bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if im not in before_imgs:
            bpy.data.images.remove(im)

    hair.name = "Canon_Spiky_Hair"
    hair.parent = None
    hair.modifiers.clear()
    hair.vertex_groups.clear()
    hair.data.transform(hair.matrix_world)
    hair.matrix_world = Matrix.Identity(4)
    hair.data.transform(Matrix.Translation(Vector((0.044, -0.018, 2.252))))

    if trim_above_z is not None:
        # Cleanly trim crown vertices above trim_above_z so ZERO hair pokes out of fedora crown
        bm = bmesh.new()
        bm.from_mesh(hair.data)
        drop = [v for v in bm.verts if v.co.z > trim_above_z]
        if drop:
            bmesh.ops.delete(bm, geom=drop, context="VERTS")
        bm.to_mesh(hair.data)
        bm.free()

    hair.data.materials.clear()
    hair.data.materials.append(hair_mat)
    for p in hair.data.polygons:
        p.use_smooth = True

    b = bone_map(arm)
    bind_rigid(hair, arm, b["Head_Face"])
    return hair


def attach_back_straw_hat(arm, main_mat, offset_vec, scale=1.0, rot_euler=(0.0, 0.0, 0.0)):
    """Attach real extracted back-slung straw hat (/tmp/luffy_parts/luffy_back_straw_hat.glb) to Body_Chest_07."""
    before = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=BACK_HAT_GLB)
    hat = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    for o in list(bpy.data.objects):
        if o not in before and o != hat:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.materials):
        if m not in before_mats:
            bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if im not in before_imgs:
            bpy.data.images.remove(im)

    hat.name = "Back_Straw_Hat"
    hat.parent = None
    hat.modifiers.clear()
    hat.vertex_groups.clear()
    hat.data.transform(hat.matrix_world)
    hat.matrix_world = Matrix.Identity(4)

    if scale != 1.0 or any(abs(r) > 1e-4 for r in rot_euler):
        rmat = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        smat = Matrix.Scale(scale, 4)
        hat.data.transform(rmat @ smat)
    hat.data.transform(Matrix.Translation(Vector(offset_vec)))

    hat.data.materials.clear()
    hat.data.materials.append(main_mat)
    for p in hat.data.polygons:
        p.use_smooth = True

    b = bone_map(arm)
    bind_rigid(hat, arm, b["Body_Chest"])
    return hat


def import_bandai_coat(arm, main_mat):
    """Import real Bandai coat_pl_luffy_atta01_0 (Object_7) with all 24 coat_* bone weights intact."""
    before_objs = set(bpy.data.objects)
    before_imgs = set(bpy.data.images)
    before_mats = set(bpy.data.materials)
    before_acts = set(bpy.data.actions)

    bpy.ops.import_scene.gltf(filepath=ONI_GLB)
    coat_src = next(
        (o for o in bpy.data.objects if o not in before_objs and o.type == "MESH" and (o.name.startswith("Object_7") or len(o.data.polygons) > 1000)),
        None,
    )
    if coat_src is None:
        raise RuntimeError("Could not find coat_pl_luffy_atta01_0 in luffy_onigashima_cape.glb")

    coat = coat_src.copy()
    coat.data = coat_src.data.copy()
    coat.name = "Bandai_Overcoat"
    bpy.context.scene.collection.objects.link(coat)

    for m in list(coat.modifiers):
        coat.modifiers.remove(m)
    coat.data.transform(coat_src.matrix_world)
    coat.data.transform(arm.matrix_world.inverted())
    coat.parent = arm
    coat.matrix_parent_inverse = Matrix.Identity(4)
    coat.matrix_basis = Matrix.Identity(4)
    mod = coat.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    coat.data.materials.clear()
    coat.data.materials.append(main_mat)
    for p in coat.data.polygons:
        p.use_smooth = True

    # Gently open ONLY the inner front collar tips (|dx| < 0.15, z > 2.07, y < 0.01) smoothly so shoulders stay silky smooth
    cmw = coat.matrix_world
    cinv = cmw.inverted()
    for v in coat.data.vertices:
        wp = cmw @ v.co
        dx = wp.x - 0.044
        if wp.z > 2.07 and wp.y < 0.01 and abs(dx) < 0.15:
            t_col = clamp01((0.15 - abs(dx)) / 0.09) * clamp01((wp.z - 2.07) / 0.08)
            wp.x = 0.044 + dx * (1.0 + 0.25 * t_col)
            wp.y += 0.042 * t_col
            wp.z -= 0.016 * t_col
            v.co = cinv @ wp

    for o in list(bpy.data.objects):
        if o not in before_objs and o != coat:
            bpy.data.objects.remove(o, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_acts:
            bpy.data.actions.remove(act)
    for m in list(bpy.data.materials):
        if m not in before_mats:
            bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if im not in before_imgs:
            bpy.data.images.remove(im)

    return coat


# ------------------------------------------------------------------ shared suit/fedora/shoe builders

def build_fedora(arm, mat_black, mat_ribbon, cx=0.044, add_bow=True):
    """Build sleek black Mafia Fedora with crisp silk ribbon band bound to Head_Face_038."""
    b = bone_map(arm)
    tilt_mat = (
        Matrix.Translation((cx, 0.022, 2.425))
        @ Matrix.Rotation(math.radians(-4.0), 4, "X")
        @ Matrix.Rotation(math.radians(2.5), 4, "Y")
        @ Matrix.Translation((-cx, -0.022, -2.425))
    )

    bm_f = bmesh.new()
    fedora_prof = [
        (0.248, 2.392),  # outer brim edge
        (0.196, 2.412),  # mid brim
        (0.148, 2.410),  # crown base
        (0.144, 2.486),  # mid crown wall
        (0.128, 2.548),  # top crown rim
        (0.082, 2.540),  # top pinch shoulder
        (0.000, 2.518),  # indented crown center
    ]
    f_rings = []
    for idx, (r, z) in enumerate(fedora_prof):
        if r == 0:
            cv = bm_f.verts.new(tilt_mat @ Vector((cx, 0.022, z)))
            f_rings.append([cv])
            continue
        ring = []
        for s in range(32):
            a = 2 * math.pi * s / 32
            ca, sa = math.cos(a), math.sin(a)
            rx = r * 0.96
            ry = r * 1.10
            z_mod = z
            if idx <= 1:
                z_mod += -0.020 * (-sa) if sa < 0 else 0.015 * sa
            elif idx >= 4:
                z_mod -= 0.018 * (1.0 - abs(ca))
                if sa < 0:
                    rx *= 0.88
            ring.append(bm_f.verts.new(tilt_mat @ Vector((cx + ca * rx, 0.022 + sa * ry, z_mod))))
        f_rings.append(ring)

    for idx in range(len(f_rings) - 1):
        r0, r1 = f_rings[idx], f_rings[idx + 1]
        if len(r1) == 1:
            cv = r1[0]
            for s in range(len(r0)):
                bm_f.faces.new((r0[s], r0[(s + 1) % len(r0)], cv))
        else:
            for s in range(len(r0)):
                bm_f.faces.new((r0[s], r0[(s + 1) % len(r0)], r1[(s + 1) % len(r1)], r1[s]))

    fedora = bm_to_object(bm_f, "Mafia_Fedora", mat_black, uv_mode="flat")
    solid_f = fedora.modifiers.new("Solidify", "SOLIDIFY")
    solid_f.thickness = 0.008
    bpy.context.view_layer.objects.active = fedora
    bpy.ops.object.select_all(action="DESELECT")
    fedora.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_f.name)
    subdivide(fedora, levels=1)
    bind_rigid(fedora, arm, b["Head_Face"])

    # Crisp silk ribbon band around fedora crown
    bm_rb = bmesh.new()
    r0, r1 = [], []
    for s in range(32):
        a = 2 * math.pi * s / 32
        ca, sa = math.cos(a), math.sin(a)
        x, y = cx + ca * 0.145, 0.022 + sa * 0.164
        r0.append(bm_rb.verts.new(tilt_mat @ Vector((x, y, 2.411))))
        r1.append(bm_rb.verts.new(tilt_mat @ Vector((x, y, 2.448))))
    for s in range(32):
        bm_rb.faces.new((r0[s], r0[(s + 1) % 32], r1[(s + 1) % 32], r1[s]))
    rib = bm_to_object(bm_rb, "Mafia_Fedora_Ribbon", mat_ribbon, uv_mode="flat")
    solid_r = rib.modifiers.new("Solidify", "SOLIDIFY")
    solid_r.thickness = 0.004
    solid_r.offset = 1.0
    bpy.context.view_layer.objects.active = rib
    bpy.ops.object.select_all(action="DESELECT")
    rib.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_r.name)
    subdivide(rib, levels=1)
    bind_rigid(rib, arm, b["Head_Face"])

    if add_bow:
        # Flat tailored ribbon bow loop on left side of crown (as in Whole Cake Mafia portrait)
        bm_bow = bmesh.new()
        bmesh.ops.create_cube(
            bm_bow, size=1.0,
            matrix=tilt_mat @ Matrix.Translation((cx - 0.142, -0.018, 2.430)) @ Matrix.Diagonal((0.016, 0.044, 0.036, 1.0)),
        )
        bow = bm_to_object(bm_bow, "Mafia_Fedora_Bow", mat_ribbon, uv_mode="flat")
        subdivide(bow, levels=1)
        bind_rigid(bow, arm, b["Head_Face"])


def build_tailored_sleeves(arm, body_obj, mat_suit, mat_cuff=None, cx=0.044):
    """Build smooth full-length tailored suit sleeves from shoulders (dx=0.15) to wrists (dx=0.942)."""
    b = bone_map(arm)
    for side, sign in (("L", 1.0), ("R", -1.0)):
        bm_sl = bmesh.new()
        xs = [0.145, 0.22, 0.34, 0.48, 0.62, 0.76, 0.88, 0.945]
        rads = [0.088, 0.084, 0.072, 0.068, 0.064, 0.060, 0.058, 0.056]
        rings = []
        for dx, rad in zip(xs, rads):
            ring = []
            for s in range(20):
                a = 2 * math.pi * s / 20
                # Slightly flattened top/bottom oval at upper shoulder, round at wrist
                ry = rad * 1.02
                rz = rad * 0.96
                ring.append(bm_sl.verts.new(Vector((cx + sign * dx, 0.085 + math.cos(a) * ry, 2.022 + math.sin(a) * rz))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for s in range(20):
                bm_sl.faces.new((r0[s], r0[(s + 1) % 20], r1[(s + 1) % 20], r1[s]))
        bm_sl.faces.new(list(reversed(rings[0])))
        bm_sl.faces.new(rings[-1])
        sl_obj = bm_to_object(bm_sl, f"Suit_Sleeve_{side}", mat_suit, uv_mode="cyl")
        subdivide(sl_obj, levels=1)

        def sl_w(co, _i, s_side=side):
            dx = abs(co.x - cx)
            if dx < 0.24:
                w_clav = clamp01((0.24 - dx) / 0.10)
                return {b["Body_Chest"]: w_clav * 0.55, b[f"{s_side}Arm_Clavicle"]: w_clav * 0.45, b[f"{s_side}Arm_Upper"]: 1.0 - w_clav}
            elif dx < 0.60:
                t = clamp01((dx - 0.50) / 0.16)
                return {b[f"{s_side}Arm_Upper"]: 1.0 - t, b[f"{s_side}Arm_Fore"]: t}
            else:
                t = clamp01((dx - 0.88) / 0.065)
                return {b[f"{s_side}Arm_Fore"]: 1.0 - t, b[f"{s_side}Hand_Palm"]: t}

        bind_by_weights(sl_obj, arm, sl_w)

        if mat_cuff is not None:
            c_pts = [Vector((cx + sign * 0.935, 0.085, 2.022)), Vector((cx + sign * 0.962, 0.085, 2.022))]
            cuff = build_tube(c_pts, [0.052, 0.050], segments=16, cap=True, mat=mat_cuff, name=f"Suit_ShirtCuff_{side}")
            bind_by_weights(cuff, arm, lambda co, _i, s_side=side: {b[f"{s_side}Arm_Fore"]: 0.4, b[f"{s_side}Hand_Palm"]: 0.6})


def build_tailored_slacks_and_shoes(arm, by_name, mat_slacks, mat_shoe, cx=0.044):
    """Replace bare legs & sandals with full-length tailored dress slacks + glossy black Oxford shoes."""
    b = bone_map(arm)
    # Remove Object_20 / Object_29 bare legs completely so ZERO skin pokes through in any animation!
    for leg_name in ("Object_20", "Object_29"):
        if leg_name in by_name:
            bpy.data.objects.remove(by_name[leg_name], do_unlink=True)

    # Pelvis trouser bridge tucked cleanly INSIDE jacket hem (z = 1.18 .. 1.38) so zero doll-hinge seam!
    bm_pel = bmesh.new()
    pel_rings = []
    for z, rx, ry in ((1.38, 0.168, 0.125), (1.28, 0.184, 0.130), (1.18, 0.172, 0.122)):
        ring = [bm_pel.verts.new(Vector((cx + math.cos(2 * math.pi * s / 28) * rx, 0.044 + math.sin(2 * math.pi * s / 28) * ry, z))) for s in range(28)]
        pel_rings.append(ring)
    for r0, r1 in zip(pel_rings, pel_rings[1:]):
        for s in range(28):
            bm_pel.faces.new((r0[s], r0[(s + 1) % 28], r1[(s + 1) % 28], r1[s]))
    bm_pel.faces.new(list(reversed(pel_rings[0])))
    bm_pel.faces.new(pel_rings[-1])
    pel_pant = bm_to_object(bm_pel, "Suit_Slacks_Pelvis", mat_slacks, uv_mode="flat")
    subdivide(pel_pant, levels=1)
    bind_rigid(pel_pant, arm, b["Body_Pelvis"])

    l_thigh_x = (arm.matrix_world @ arm.data.bones[b["LLeg_Thigh"]].head_local).x
    r_thigh_x = (arm.matrix_world @ arm.data.bones[b["RLeg_Thigh"]].head_local).x
    l_calf_x = (arm.matrix_world @ arm.data.bones[b["LLeg_Calf"]].head_local).x
    r_calf_x = (arm.matrix_world @ arm.data.bones[b["RLeg_Calf"]].head_local).x

    for side, tx_top, cx_bot in (("L", l_thigh_x, l_calf_x), ("R", r_thigh_x, r_calf_x)):
        bm_p = bmesh.new()
        pant_prof = [
            (1.34, 0.114, 0.110, 0.046),
            (1.20, 0.118, 0.112, 0.046),
            (1.02, 0.114, 0.108, 0.048),
            (0.82, 0.102, 0.098, 0.052),
            (0.62, 0.092, 0.088, 0.054),
            (0.40, 0.084, 0.082, 0.058),
            (0.22, 0.078, 0.078, 0.062),
            (0.12, 0.076, 0.078, 0.064),
        ]
        p_rings = []
        for z, rx, ry, cy in pant_prof:
            t = clamp01((z - 0.12) / (1.34 - 0.12))
            lx = cx_bot * (1.0 - t) + tx_top * t
            ring = []
            for s in range(20):
                a = 2 * math.pi * s / 20
                ca, sa = math.cos(a), math.sin(a)
                crease = 1.07 if sa < -0.82 else 1.0
                ring.append(bm_p.verts.new(Vector((lx + ca * rx, cy + sa * ry * crease, z))))
            p_rings.append(ring)
        for r0, r1 in zip(p_rings, p_rings[1:]):
            for s in range(20):
                bm_p.faces.new((r0[s], r0[(s + 1) % 20], r1[(s + 1) % 20], r1[s]))
        slacks = bm_to_object(bm_p, f"Suit_Slacks_{side}", mat_slacks, uv_mode="flat")
        subdivide(slacks, levels=1)
        bind_by_weights(
            slacks, arm,
            lambda co, _i, s=side: (
                lambda w_pelv, w_calf: {
                    b["Body_Pelvis"]: w_pelv,
                    b[f"{s}Leg_Thigh"]: (1.0 - w_pelv) * (1.0 - w_calf),
                    b[f"{s}Leg_Calf"]: (1.0 - w_pelv) * w_calf,
                }
            )(
                clamp01((co.z - 1.18) / 0.18),
                clamp01((0.92 - co.z) / 0.22),
            ),
        )

        # Glossy Black Oxford Dress Shoe grounded cleanly at z = 0.000
        bm_sh = bmesh.new()
        sh_prof = [
            (0.165, 0.062, 0.066, 0.068),
            (0.115, 0.064, 0.076, 0.060),
            (0.062, 0.066, 0.118, 0.005),
            (0.028, 0.062, 0.158, -0.044),
            (0.000, 0.064, 0.162, -0.046),
        ]
        s_rings = []
        for idx, (z, rx, ry, cy) in enumerate(sh_prof):
            ring = []
            for s in range(24):
                a = 2 * math.pi * s / 24
                ca, sa = math.cos(a), math.sin(a)
                yy = sa * ry * (1.32 if sa < 0 else 0.66)
                xx = ca * rx * (0.70 if (sa < -0.45 and idx >= 2) else 1.0)
                ring.append(bm_sh.verts.new(Vector((cx_bot + xx, cy + yy, z))))
            s_rings.append(ring)
        for r0, r1 in zip(s_rings, s_rings[1:]):
            for s in range(24):
                bm_sh.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
        bm_sh.faces.new(list(reversed(s_rings[0])))
        bm_sh.faces.new(s_rings[-1])
        shoe = bm_to_object(bm_sh, f"Suit_Oxford_{side}", mat_shoe, uv_mode="flat")
        subdivide(shoe, levels=1)
        bind_by_weights(
            shoe, arm,
            lambda co, _i, s=side: (
                lambda t_calf, t_toe: {
                    b[f"{s}Leg_Calf"]: t_calf,
                    b[f"{s}Foot_Heel"]: (1.0 - t_calf) * (1.0 - t_toe),
                    b[f"{s}Foot_Toe"]: (1.0 - t_calf) * t_toe,
                }
            )(clamp01((co.z - 0.105) / 0.06), clamp01((-0.02 - co.y) / 0.12)),
        )


def build_suit_jacket_and_shirt(arm, mat_jacket, mat_shirt, mat_tie, mat_gold, mat_btn, cx=0.044,
                                double_breasted=True, btn_rows=2, tie_clip=False):
    """Build crisp tailored double-breasted suit jacket + inner shirt + collar + necktie + buttons."""
    b = bone_map(arm)

    def torso_weights(co, _i):
        return {
            b["Body_Pelvis"]: clamp01((1.54 - co.z) / 0.24),
            b["Body_Belly"]: clamp01(1.0 - abs(co.z - 1.62) / 0.24),
            b["Body_Chest"]: clamp01((co.z - 1.66) / 0.24),
        }

    # 1. Inner Dress Shirt shell (upper chest & neck V-opening, z = 1.72 .. 2.07, tucked cleanly behind tie)
    bm_sh = bmesh.new()
    sh_prof = [
        (1.72, 0.140, 0.098, 0.096, 0.046),
        (1.86, 0.148, 0.102, 0.100, 0.048),
        (1.98, 0.148, 0.096, 0.100, 0.052),
        (2.07, 0.092, 0.072, 0.082, 0.054),
    ]
    sh_rings = []
    for z, rx, ryf, ryb, cy in sh_prof:
        ring = []
        for s in range(24):
            a = 2 * math.pi * s / 24
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            ring.append(bm_sh.verts.new(Vector((cx + ca * rx, cy + sa * ry, z))))
        sh_rings.append(ring)
    for r0, r1 in zip(sh_rings, sh_rings[1:]):
        for s in range(24):
            bm_sh.faces.new((r0[s], r0[(s + 1) % 24], r1[(s + 1) % 24], r1[s]))
    bm_sh.faces.new(list(reversed(sh_rings[0])))
    bm_sh.faces.new(sh_rings[-1])
    shirt_obj = bm_to_object(bm_sh, "Suit_Dress_Shirt", mat_shirt, uv_mode="flat")
    subdivide(shirt_obj, levels=1)
    bind_by_weights(shirt_obj, arm, torso_weights)

    # Folded crisp shirt collar points flanking the tie knot
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        c_pts = bezier_pts(
            Vector((cx + sign * 0.018, -0.052, 2.052)),
            Vector((cx + sign * 0.045, -0.046, 2.082)),
            Vector((cx + sign * 0.064, 0.008, 2.100)),
            6,
        )
        cbm = build_tube(c_pts, [0.013, 0.015, 0.014, 0.012, 0.010, 0.008], segments=8, cap=True, mat=mat_shirt, name=f"Suit_ShirtCollar_{sname}", rx_scale=1.1, ry_scale=0.38)
        subdivide(cbm, levels=1)
        bind_rigid(cbm, arm, b["Body_Chest"])

    # 2. Tailored Double-Breasted Jacket Torso (z = 1.15 .. 2.07, open hem with crisp tailored edge!)
    bm_j = bmesh.new()
    # (z, rx, ry_front, ry_back, cy)
    j_prof = [
        (1.15, 0.228, 0.164, 0.092, 0.036),
        (1.24, 0.220, 0.160, 0.090, 0.036),
        (1.36, 0.206, 0.156, 0.088, 0.036),
        (1.50, 0.194, 0.154, 0.086, 0.036),
        (1.66, 0.192, 0.156, 0.086, 0.036),
        (1.82, 0.196, 0.158, 0.088, 0.038),
        (1.96, 0.200, 0.150, 0.088, 0.042),
        (2.07, 0.165, 0.125, 0.084, 0.048),
    ]
    j_rings = []
    for z, rx, ryf, ryb, cy in j_prof:
        ring = []
        for s in range(32):
            a = 2 * math.pi * s / 32
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            ring.append(bm_j.verts.new(Vector((cx + ca * rx, cy + sa * ry, z))))
        j_rings.append(ring)
    for r0, r1 in zip(j_rings, j_rings[1:]):
        for s in range(32):
            f_pts = (r0[s], r0[(s + 1) % 32], r1[(s + 1) % 32], r1[s])
            c = sum((v.co for v in f_pts), Vector()) / 4.0
            # Carve clean V-opening at upper chest (z > 1.82) to reveal dress shirt & tie!
            if c.y < 0.00 and c.z > 1.82:
                tv = clamp01((c.z - 1.82) / (2.07 - 1.82))
                if abs(c.x - cx) < 0.022 + 0.056 * tv:
                    continue
            bm_j.faces.new(f_pts)
    # Leave bottom hem open before Solidify so jacket gets a crisp tailored coat edge (no dome pillow)!

    jacket = bm_to_object(bm_j, "Suit_Jacket_Torso", mat_jacket, uv_mode="flat")
    solid_j = jacket.modifiers.new("Solidify", "SOLIDIFY")
    solid_j.thickness = 0.007
    solid_j.offset = -1.0
    bpy.context.view_layer.objects.active = jacket
    bpy.ops.object.select_all(action="DESELECT")
    jacket.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid_j.name)
    subdivide(jacket, levels=1)
    bind_by_weights(jacket, arm, torso_weights)

    # Peaked Suit Lapels lying cleanly proud of chest surface
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        lap_pts = bezier_pts(
            Vector((cx + sign * 0.026, -0.115, 1.825)),
            Vector((cx + sign * 0.090, -0.112, 1.930)),
            Vector((cx + sign * 0.082, -0.072, 2.060)),
            7,
        )
        lap = build_tube(lap_pts, [0.011, 0.022, 0.027, 0.026, 0.020, 0.014, 0.009], segments=8, cap=True,
                         mat=mat_jacket, name=f"Suit_Lapel_{sname}", rx_scale=1.55, ry_scale=0.26)
        subdivide(lap, levels=1)
        bind_by_weights(lap, arm, torso_weights)

        # Slanted hip pocket flap trim
        pk_pts = [
            Vector((cx + sign * 0.080, -0.122, 1.38)),
            Vector((cx + sign * 0.152, -0.098, 1.388)),
        ]
        pk = build_tube(pk_pts, [0.011, 0.011], segments=8, cap=True, mat=mat_jacket, name=f"Suit_PocketFlap_{sname}", rx_scale=0.45, ry_scale=1.2)
        bind_by_weights(pk, arm, torso_weights)

    # 3. Crisp Silk Necktie cleanly proud of shirt & jacket chest (no z-fighting!)
    tie_parts = []
    knot_bm = bmesh.new()
    bmesh.ops.create_icosphere(
        knot_bm, subdivisions=2, radius=0.020,
        matrix=Matrix.Translation(Vector((cx, -0.070, 2.055))) @ Matrix.Diagonal((1.0, 0.68, 1.05, 1.0)),
    )
    tie_parts.append(bm_to_object(knot_bm, "Suit_Tie_Knot", mat_tie, uv_mode="flat"))

    tie_pts = bezier_pts(
        Vector((cx, -0.076, 2.042)),
        Vector((cx, -0.098, 1.935)),
        Vector((cx, -0.112, 1.820)),
        8,
    )
    tie_rads = [0.014, 0.019, 0.023, 0.026, 0.027, 0.023, 0.015, 0.005]
    tie_parts.append(build_tube(tie_pts, tie_rads, segments=10, cap=True, mat=mat_tie, name="Suit_Tie_Blade", rx_scale=1.25, ry_scale=0.35))

    if tie_clip:
        clip_bm = bmesh.new()
        bmesh.ops.create_cube(
            clip_bm, size=1.0,
            matrix=Matrix.Translation(Vector((cx + 0.008, -0.106, 1.935))) @ Matrix.Diagonal((0.034, 0.010, 0.007, 1.0)),
        )
        tie_parts.append(bm_to_object(clip_bm, "Suit_Tie_Clip", mat_gold, uv_mode="flat"))

    tie_obj = join_objects(tie_parts, "Suit_Necktie")
    subdivide(tie_obj, levels=1)
    bind_by_weights(tie_obj, arm, torso_weights)

    # 4. Double-Breasted Jacket Buttons (raycast flush onto jacket front!)
    if double_breasted:
        inv_j = jacket.matrix_world.inverted()
        ray_dir = (inv_j.to_3x3() @ Vector((0, 1, 0))).normalized()
        z_list = [1.74, 1.56] if btn_rows == 2 else [1.76, 1.60, 1.44]
        btns = []
        for sign in (1.0, -1.0):
            for zb in z_list:
                probe = Vector((cx + sign * 0.068, -0.25, zb))
                hit, loc, _n, _i = jacket.ray_cast(inv_j @ probe, ray_dir)
                wp = (jacket.matrix_world @ loc) + Vector((0, -0.006, 0)) if hit else Vector((cx + sign * 0.068, -0.116, zb))
                bbm = bmesh.new()
                bmesh.ops.create_uvsphere(
                    bbm, u_segments=12, v_segments=8, radius=0.012,
                    matrix=Matrix.Translation(wp) @ Matrix.Diagonal((1.0, 0.45, 1.0, 1.0)),
                )
                btns.append(bm_to_object(bbm, f"Suit_Btn_{sign}_{zb}", mat_btn, uv_mode="flat"))
        btn_obj = join_objects(btns, "Suit_Buttons")
        bind_by_weights(btn_obj, arm, torso_weights)

    return jacket


# ------------------------------------------------------------------ OUTFIT 1: PUNK HAZARD

def build_punk_hazard(arm, by_name):
    cx = 0.044
    b = bone_map(arm)

    # Remove head straw hat, cardigan, lining, yellow waist sash, and bare forearms
    for n in ("Object_11", "Object_31", "Object_32", "Object_33", "Object_13", "Object_22"):
        if n in by_name:
            bpy.data.objects.remove(by_name[n], do_unlink=True)

    # Remove Object_6 torso verts inside coat (1.335..1.98), keeping neck (>1.98) and shorts (<1.335) intact!
    body = by_name["Object_6"]
    delete_verts_z_range(body, 1.335, 1.98)
    # Tuck upper shoulder skin (>1.98 where |x-cx| > 0.075 or y > 0.03) slightly inward so fur collar cleanly covers shoulders
    mw_b, inv_b = body.matrix_world, body.matrix_world.inverted()
    for v in body.data.vertices:
        p = mw_b @ v.co
        if 1.98 < p.z < 2.13 and (abs(p.x - cx) > 0.072 or p.y > 0.035):
            p.x = cx + (p.x - cx) * 0.65
            p.y = min(p.y, 0.045)
            p.z -= 0.015
            v.co = inv_b @ p

    # Paint 2048px base texture: remove brown hair tint, make shorts classic denim blue + white fur cuffs + RED sandal straps!
    orig_img = bpy.data.images[0]
    up_img = upscale_to_2048_pil(orig_img, "punk_hazard")
    w, h = up_img.size
    px = np.array(up_img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    face_m = poly_uv_mask([(by_name.get("Object_10"), None)], w, h, grow=4)
    hair12_m = poly_uv_mask([(by_name.get("Object_12"), None)], w, h, grow=2) & ~face_m
    body_m = poly_uv_mask([(body, None)], w, h, grow=2) & ~face_m & ~hair12_m
    legs_m = poly_uv_mask([(by_name.get("Object_20"), None), (by_name.get("Object_29"), None)], w, h, grow=2) & ~face_m

    h_ch, s_ch, v_ch = rgb_to_hsv(px[..., :3])
    blue = (h_ch > 0.54) & (h_ch < 0.74) & (s_ch > 0.32) & (v_ch > 0.20)
    fur_w = (s_ch < 0.18) & (v_ch > 0.68)
    red = ((h_ch < 0.04) | (h_ch > 0.93)) & (s_ch > 0.40) & (v_ch > 0.20)

    # Hair Object_12 clean black
    px = recolor(px, hair12_m, (0.022, 0.022, 0.028), keep_shading=0.75)

    # Classic bright royal-blue denim shorts + plush white fur cuffs
    px = recolor(px, body_m & blue, (0.16, 0.35, 0.70), keep_shading=0.90)
    fn = fur_noise((h, w), seed=13, scale=1.2)
    shorts_fur = body_m & fur_w
    px[shorts_fur, :3] = np.clip(np.array([0.97, 0.97, 0.98])[None, :] * fn[shorts_fur][:, None], 0, 1)

    # Bright crimson ribbon on back straw hat (in hat UV region u in 0.50..0.80, v in 0.66..1.00)
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    hat_uv = (u_g >= 0.50) & (u_g <= 0.80) & (v_g >= 0.66)
    px = recolor(px, hat_uv & red, (0.86, 0.13, 0.14), keep_shading=0.65)

    # Red sandal straps on Object_20/Object_29 (strictly v < 0.24 so soles at v > 0.25 & hands/skin untouched!)
    strap_raw = legs_m & (v_g < 0.24) & (v_ch < 0.38) & (s_ch < 0.35)
    # Dilate slightly inside legs_m & (v_g < 0.24) so anti-aliased dark strap edges turn cleanly crimson
    strap_m = strap_raw.copy()
    for _ in range(3):
        n = strap_m.copy()
        n[1:, :] |= strap_m[:-1, :]
        n[:-1, :] |= strap_m[1:, :]
        n[:, 1:] |= strap_m[:, :-1]
        n[:, :-1] |= strap_m[:, 1:]
        strap_m = n & legs_m & (v_g < 0.24)
    px = recolor(px, strap_m, (0.86, 0.13, 0.14), keep_shading=0.68)

    final_img = save_and_reload_jpg(px, "punk_hazard")
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials:
            for mat in o.data.materials:
                if mat and mat.use_nodes:
                    for node in mat.node_tree.nodes:
                        if node.type == "TEX_IMAGE":
                            node.image = final_img
                    bsdf = mat.node_tree.nodes.get("Principled BSDF")
                    if bsdf:
                        bsdf.inputs["Roughness"].default_value = 0.65
    for im in (orig_img, up_img):
        if im and im.users == 0:
            bpy.data.images.remove(im)

    main_mat = body.data.materials[0]
    fur_white_img = make_fur_img("ph_fur_white", (0.98, 0.98, 0.99), seed=17)
    mats = {
        "hair": make_solid_mat("PH_Hair_Black", (0.014, 0.015, 0.019), roughness=0.80, specular=0.10),
        "earmuff_navy": make_solid_mat("PH_Earmuff_Navy", (0.10, 0.18, 0.36), roughness=0.52, specular=0.18),
        "earmuff_pad": make_solid_mat("PH_Earmuff_Pad", (0.04, 0.07, 0.14), roughness=0.78, specular=0.10),
        "cord_dark": make_solid_mat("PH_Hat_Cord", (0.04, 0.04, 0.05), roughness=0.65),
        "fur_white": make_tex_mat("PH_Fur_White", fur_white_img, roughness=0.85),
        "silver": make_solid_mat("PH_Silver_Zipper", (0.80, 0.84, 0.88), metallic=0.85, roughness=0.24),
        "yellow_trim": make_solid_mat("PH_Pocket_Trim", (0.88, 0.66, 0.04), roughness=0.60),
        "parka": make_tex_mat("PH_5Band_Parka", make_punk_hazard_5band_img(), roughness=0.66),
    }

    # 1. Spiky Anime Black Hair + Dark-Blue Winter Earmuffs + Back Straw Hat + Neck Cord
    attach_spiky_hair(arm, by_name, mats["hair"], trim_above_z=None)

    # Dark navy-blue winter earmuffs on Head_Face_038
    hc = Vector((cx, 0.025, 2.305))
    arch_pts = [
        hc + Vector((-0.152 * math.cos(a), 0.004, 0.182 * math.sin(a)))
        for a in [math.radians(t) for t in range(12, 169, 14)]
    ]
    hband = build_tube(arch_pts, [0.012] * len(arch_pts), segments=10, cap=True,
                       mat=mats["earmuff_pad"], name="PH_Earmuff_Band", rx_scale=0.55, ry_scale=1.55)
    subdivide(hband, levels=1)
    bind_rigid(hband, arm, b["Head_Face"])

    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        ear = hc + Vector((sign * 0.152, 0.004, -0.005))
        # Outer domed navy cup + darker inner padded cushion
        cup_bm = bmesh.new()
        bmesh.ops.create_uvsphere(
            cup_bm, u_segments=20, v_segments=12, radius=1.0,
            matrix=Matrix.Translation(ear + Vector((sign * 0.010, 0, 0))) @ Matrix.Diagonal((0.032, 0.056, 0.058, 1.0)),
        )
        cup = bm_to_object(cup_bm, f"PH_Earmuff_Cup_{sname}", mats["earmuff_navy"], uv_mode="flat")
        subdivide(cup, levels=1)
        bind_rigid(cup, arm, b["Head_Face"])

        pad_bm = bmesh.new()
        bmesh.ops.create_uvsphere(
            pad_bm, u_segments=18, v_segments=10, radius=1.0,
            matrix=Matrix.Translation(ear - Vector((sign * 0.006, 0, 0))) @ Matrix.Diagonal((0.022, 0.048, 0.050, 1.0)),
        )
        pad = bm_to_object(pad_bm, f"PH_Earmuff_Pad_{sname}", mats["earmuff_pad"], uv_mode="flat")
        bind_rigid(pad, arm, b["Head_Face"])

    # Back-slung Straw Hat pushed cleanly back to y=0.285, z=2.02 so brim clears puffy coat cleanly!
    attach_back_straw_hat(arm, main_mat, offset_vec=(0.044, 0.285, 2.02))

    # Dark chin cord around neck + tiny knot tie in front (like skin_luffy_punk_hazard.jpg)
    cord_pts = [
        Vector((cx - 0.055, 0.14, 2.13)),
        Vector((cx - 0.068, 0.04, 2.165)),
        Vector((cx - 0.048, -0.052, 2.155)),
        Vector((cx, -0.062, 2.135)),
        Vector((cx + 0.048, -0.052, 2.155)),
        Vector((cx + 0.068, 0.04, 2.165)),
        Vector((cx + 0.055, 0.14, 2.13)),
    ]
    cord = build_tube(cord_pts, [0.0065] * len(cord_pts), segments=8, cap=True, mat=mats["cord_dark"], name="PH_Hat_Cord")
    bind_rigid(cord, arm, b["Body_Chest"])

    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        t_pts = [Vector((cx, -0.063, 2.135)), Vector((cx + sign * 0.018, -0.072, 2.095))]
        tie_end = build_tube(t_pts, [0.006, 0.004], segments=8, cap=True, mat=mats["cord_dark"], name=f"PH_Cord_End_{sname}")
        bind_rigid(tie_end, arm, b["Body_Chest"])

    # 2. Exact Canon 5-Band Quilted Puffer Coat Shell (z = 1.24 .. 2.10)
    # Band seams at v = 0.19, 0.40, 0.60, 0.78 -> z = 1.403, 1.584, 1.756, 1.911
    bm = bmesh.new()
    sections = [
        (1.240, 0.256, 0.196, 0.196, 0.048, 0.95),  # bottom red hem (overlaps shorts waist cleanly!)
        (1.325, 0.262, 0.200, 0.198, 0.048, 1.03),  # red puff mid
        (1.403, 0.248, 0.190, 0.188, 0.046, 0.94),  # seam 5/4
        (1.495, 0.240, 0.184, 0.180, 0.045, 1.03),  # yellow puff mid
        (1.584, 0.222, 0.172, 0.167, 0.045, 0.94),  # seam 4/3
        (1.670, 0.228, 0.176, 0.170, 0.047, 1.03),  # mid red puff
        (1.756, 0.224, 0.172, 0.166, 0.048, 0.95),  # seam 3/2
        (1.835, 0.234, 0.178, 0.170, 0.050, 1.03),  # white puff mid
        (1.911, 0.234, 0.172, 0.168, 0.052, 0.95),  # seam 2/1
        (2.005, 0.230, 0.164, 0.164, 0.054, 1.03),  # top red puff
        (2.100, 0.165, 0.125, 0.132, 0.056, 0.96),  # collar base
    ]
    rings = []
    for z, rx, ryf, ryb, cy, puff in sections:
        ring = []
        for s in range(32):
            a = 2 * math.pi * s / 32
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            ring.append(bm.verts.new(Vector((cx + ca * rx * puff, cy + sa * ry * puff, z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(32):
            bm.faces.new((r0[s], r0[(s + 1) % 32], r1[(s + 1) % 32], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    me = bpy.data.meshes.new("PH_Parka_Torso")
    uv = bm.loops.layers.uv.new()
    zmin, zmax = 1.240, 2.100
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.y - 0.050, co.x - cx)
            u = 0.5 + ((ang + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi) / (2 * math.pi)
            v = clamp01((co.z - zmin) / (zmax - zmin))
            loop[uv].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    parka = bpy.data.objects.new("PH_Parka_Torso", me)
    bpy.context.scene.collection.objects.link(parka)
    me.materials.append(mats["parka"])
    for p in me.polygons:
        p.use_smooth = True
    subdivide(parka, levels=1)

    def parka_weights(co, _i):
        return {
            b["Body_Pelvis"]: clamp01((1.55 - co.z) / 0.25),
            b["Body_Belly"]: clamp01(1.0 - abs(co.z - 1.62) / 0.24),
            b["Body_Chest"]: clamp01((co.z - 1.65) / 0.25),
        }

    bind_by_weights(parka, arm, parka_weights)

    # Full-length 5-band quilted sleeves down to wrists (dx = 0.145 .. 0.945)
    # Map shoulder (t=0) -> v=1.0 (Red), White (0.78..0.60), Red (0.60..0.40), Yellow (0.40..0.19), Wrist cuff (t=1) -> v=0.0 (Red)!
    for side, sign in (("L", 1.0), ("R", -1.0)):
        bm_sl = bmesh.new()
        xs = [0.145, 0.23, 0.32, 0.41, 0.49, 0.57, 0.65, 0.74, 0.82, 0.90, 0.945]
        rads = [0.095, 0.102, 0.090, 0.098, 0.086, 0.092, 0.082, 0.088, 0.078, 0.082, 0.068]
        sl_rings = []
        for idx, (dx, rad) in enumerate(zip(xs, rads)):
            ring = []
            for s in range(20):
                a = 2 * math.pi * s / 20
                ring.append(bm_sl.verts.new(Vector((cx + sign * dx, 0.085 + math.cos(a) * rad, 2.022 + math.sin(a) * rad))))
            sl_rings.append(ring)
        for r0, r1 in zip(sl_rings, sl_rings[1:]):
            for s in range(20):
                bm_sl.faces.new((r0[s], r0[(s + 1) % 20], r1[(s + 1) % 20], r1[s]))
        bm_sl.faces.new(list(reversed(sl_rings[0])))
        bm_sl.faces.new(sl_rings[-1])

        me_sl = bpy.data.meshes.new(f"PH_Parka_Sleeve_{side}")
        uv_sl = bm_sl.loops.layers.uv.new()
        for f in bm_sl.faces:
            for loop in f.loops:
                co = loop.vert.co
                t_arm = clamp01((abs(co.x - cx) - 0.145) / (0.945 - 0.145))
                ang = math.atan2(co.z - 2.022, co.y - 0.085)
                u = (ang / (2 * math.pi)) % 1.0
                # Shoulder = top (v=1.0 -> Red), Wrist = bottom (v=0.0 -> Red)
                loop[uv_sl].uv = (u, 1.0 - t_arm)
        bmesh.ops.recalc_face_normals(bm_sl, faces=bm_sl.faces)
        bm_sl.to_mesh(me_sl)
        bm_sl.free()
        sl_obj = bpy.data.objects.new(f"PH_Parka_Sleeve_{side}", me_sl)
        bpy.context.scene.collection.objects.link(sl_obj)
        me_sl.materials.append(mats["parka"])
        for p in me_sl.polygons:
            p.use_smooth = True
        subdivide(sl_obj, levels=1)

        def sl_w(co, _i, s_side=side):
            dx = abs(co.x - cx)
            if dx < 0.25:
                w_clav = clamp01((0.25 - dx) / 0.10)
                return {b["Body_Chest"]: w_clav * 0.5, b[f"{s_side}Arm_Clavicle"]: w_clav * 0.5, b[f"{s_side}Arm_Upper"]: 1.0 - w_clav}
            elif dx < 0.58:
                t = clamp01((dx - 0.48) / 0.16)
                return {b[f"{s_side}Arm_Upper"]: 1.0 - t, b[f"{s_side}Arm_Fore"]: t}
            else:
                t = clamp01((dx - 0.87) / 0.075)
                return {b[f"{s_side}Arm_Fore"]: 1.0 - t, b[f"{s_side}Hand_Palm"]: t}

        bind_by_weights(sl_obj, arm, sl_w)

    # Clean 3D Silver Vertical Front Zipper + Pull Tab (raycast cleanly onto parka front!)
    inv_p = parka.matrix_world.inverted()
    ray_f = (inv_p.to_3x3() @ Vector((0, 1, 0))).normalized()
    zip_pts = []
    for i in range(18):
        z = 1.245 + (2.060 - 1.245) * (i / 17.0)
        hit, loc, _n, _idx = parka.ray_cast(inv_p @ Vector((cx, -0.35, z)), ray_f)
        wp = (parka.matrix_world @ loc) + Vector((0, -0.005, 0)) if hit else Vector((cx, -0.14, z))
        zip_pts.append(wp)
    zipper = build_tube(zip_pts, [0.0085] * len(zip_pts), segments=8, cap=True, mat=mats["silver"], name="PH_Front_Zipper", rx_scale=1.35, ry_scale=0.50)
    bind_by_weights(zipper, arm, parka_weights)

    pull_bm = bmesh.new()
    bmesh.ops.create_cube(
        pull_bm, size=1.0,
        matrix=Matrix.Translation(zip_pts[-1] + Vector((0, -0.008, -0.012))) @ Matrix.Diagonal((0.016, 0.008, 0.024, 1.0)),
    )
    pull = bm_to_object(pull_bm, "PH_Zipper_Pull", mats["silver"], uv_mode="flat")
    bind_rigid(pull, arm, b["Body_Chest"])

    # Slanted pocket welt trim on Golden Amber Yellow band (band 4: z ~ 1.43 .. 1.57)
    for sign, sname in ((1.0, "L"), (-1.0, "R")):
        pk_pts = []
        for t in (0.0, 0.5, 1.0):
            x = cx + sign * (0.078 + 0.075 * t)
            z = 1.430 + 0.110 * t
            hit, loc, _n, _idx = parka.ray_cast(inv_p @ Vector((x, -0.35, z)), ray_f)
            wp = (parka.matrix_world @ loc) + Vector((0, -0.006, 0)) if hit else Vector((x, -0.13, z))
            pk_pts.append(wp)
        pk = build_tube(pk_pts, [0.011, 0.012, 0.011], segments=8, cap=True, mat=mats["yellow_trim"], name=f"PH_Pocket_Trim_{sname}", rx_scale=1.1, ry_scale=0.55)
        bind_by_weights(pk, arm, parka_weights)

    # Big Plush Snowy-White Fur Hood Collar wrapping around neck/shoulders (small front V opening above zipper)
    collar_pts = []
    collar_rads = []
    steps = 24
    for i in range(steps + 1):
        t = i / steps * 2.0 - 1.0  # -1 (front-right V) .. 0 (back neck) .. +1 (front-left V)
        ang = t * math.pi * 0.85
        x = cx + 0.152 * math.sin(ang)
        y = 0.056 + 0.138 * math.cos(ang)
        z = 2.138 - 0.088 * (abs(t) ** 1.6)
        collar_pts.append(Vector((x, y, z)))
        # Organic multi-lobe fluffiness
        lobe = 1.0 + 0.18 * math.sin(i * 2.1)
        collar_rads.append((0.042 + 0.024 * (1.0 - abs(t) * 0.45)) * lobe)
    fur_collar = build_tube(collar_pts, collar_rads, segments=14, cap=True, mat=mats["fur_white"], name="PH_Fur_Collar", uv_mode="flat")
    subdivide(fur_collar, levels=1)
    bind_rigid(fur_collar, arm, b["Body_Chest"])

    # Lower resting fur hood arc tucked cleanly behind neck (below back straw hat brim)
    hood_pts = [
        Vector((cx - 0.115, 0.095, 2.10)),
        Vector((cx - 0.125, 0.185, 2.09)),
        Vector((cx, 0.225, 2.07)),
        Vector((cx + 0.125, 0.185, 2.09)),
        Vector((cx + 0.115, 0.095, 2.10)),
    ]
    hood = build_tube(hood_pts, [0.038, 0.058, 0.064, 0.058, 0.038], segments=14, cap=True, mat=mats["fur_white"], name="PH_Fur_Hood", uv_mode="flat")
    subdivide(hood, levels=1)
    bind_rigid(hood, arm, b["Body_Chest"])


# ------------------------------------------------------------------ OUTFIT 2: WHOLE CAKE MAFIA

def build_whole_cake_mafia(arm, by_name):
    cx = 0.044
    b = bone_map(arm)

    # Remove head straw hat, cardigan, lining, yellow waist sash, and bare forearms
    for n in ("Object_11", "Object_31", "Object_32", "Object_33", "Object_13", "Object_22"):
        if n in by_name:
            bpy.data.objects.remove(by_name[n], do_unlink=True)

    # Delete Object_6 chest/shorts below z = 2.02 (keep bare neck >2.02 clean!)
    body = by_name["Object_6"]
    delete_verts_z_range(body, -1.0, 2.02)

    # Paint 2048px base texture:
    # - Object_12 hair clean black
    # - BOTH hands (Object_17, Object_26) PURE CRISP WHITE DRESS GLOVES (0.95, 0.95, 0.96)!
    # - Bandai coat UV: rich matte charcoal-black (#18181b) exterior + dark slate lining + muted gold cuff buttons!
    # - Back straw hat red ribbon vivid crimson!
    orig_img = bpy.data.images[0]
    up_img = upscale_to_2048_pil(orig_img, "whole_cake_mafia")
    w, h = up_img.size
    px = np.array(up_img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    face_m = poly_uv_mask([(by_name.get("Object_10"), None)], w, h, grow=4)
    hair12_m = poly_uv_mask([(by_name.get("Object_12"), None)], w, h, grow=2) & ~face_m
    body_m = poly_uv_mask([(body, None)], w, h, grow=3)
    protect = face_m | hair12_m | body_m

    # Hands (Object_17 & Object_26 have zero UV overlap with Object_6/10/12, and Object_13/22/20/29 are removed!)
    hands_m = poly_uv_mask([(by_name.get("Object_17"), None), (by_name.get("Object_26"), None)], w, h, grow=4) & ~protect
    px = recolor(px, hands_m, (0.95, 0.95, 0.96), keep_shading=0.50, ref_pct=60, shade_lo=0.72, shade_hi=1.12)

    # Hair Object_12 clean black
    px = recolor(px, hair12_m, (0.020, 0.020, 0.026), keep_shading=0.75)

    # Back straw hat bright crimson ribbon
    h_ch, s_ch, v_ch = rgb_to_hsv(px[..., :3])
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    hat_uv = (u_g >= 0.50) & (u_g <= 0.80) & (v_g >= 0.66)
    red = ((h_ch < 0.04) | (h_ch > 0.93)) & (s_ch > 0.40) & (v_ch > 0.20)
    px = recolor(px, hat_uv & red, (0.86, 0.13, 0.14), keep_shading=0.65)

    final_img = save_and_reload_jpg(px, "whole_cake_mafia")
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials:
            for mat in o.data.materials:
                if mat and mat.use_nodes:
                    for node in mat.node_tree.nodes:
                        if node.type == "TEX_IMAGE":
                            node.image = final_img
                    bsdf = mat.node_tree.nodes.get("Principled BSDF")
                    if bsdf:
                        bsdf.inputs["Roughness"].default_value = 0.62
    for im in (orig_img, up_img):
        if im and im.users == 0:
            bpy.data.images.remove(im)

    main_mat = body.data.materials[0]

    # Import real 24-bone animated Bandai Mafia Overcoat + paint coat region cleanly!
    coat_mat = make_tex_mat("WCM_Bandai_Coat_Mat", final_img, roughness=0.68)
    coat = import_bandai_coat(arm, coat_mat)

    # Repaint coat UV region into final_img cleanly (now that we have `coat` polygons!)
    px = np.array(final_img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    coat_int_m = poly_uv_mask([(coat, lambda o, p: (
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.122 and
         0.50 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.772)
        or
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.058 and
         0.772 < sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.872)
    ))], w, h, grow=3)
    coat_cuff_m = poly_uv_mask([(coat, lambda o, p: (
        sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.052 and
        0.873 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.908
    ))], w, h, grow=3)
    coat_all_m = poly_uv_mask([(coat, None)], w, h, grow=2) & ~protect
    coat_ext_m = coat_all_m & ~coat_int_m & ~coat_cuff_m

    px = recolor(px, coat_ext_m, (0.065, 0.065, 0.075), keep_shading=0.92)       # matte charcoal-black #18181b
    px = recolor(px, coat_int_m & ~protect, (0.115, 0.120, 0.140), keep_shading=0.85)  # dark slate lining
    px = recolor(px, coat_cuff_m & ~protect, (0.68, 0.54, 0.22), keep_shading=0.75)    # muted gold cuff buttons/trim

    final_img2 = save_and_reload_jpg(px, "whole_cake_mafia_final")
    for mat in bpy.data.materials:
        if mat and mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image == final_img:
                    node.image = final_img2
    bpy.data.images.remove(final_img)

    mats = {
        "hair": make_solid_mat("WCM_Hair_Black", (0.014, 0.015, 0.019), roughness=0.80, specular=0.10),
        "fedora_black": make_solid_mat("WCM_Fedora_Black", (0.045, 0.045, 0.052), roughness=0.72, specular=0.14),
        "white_ribbon": make_solid_mat("WCM_White_Ribbon", (0.97, 0.97, 0.98), roughness=0.38, specular=0.25),
        "burgundy": make_solid_mat("WCM_Burgundy_Suit", (0.36, 0.055, 0.085), roughness=0.64, specular=0.14),
        "charcoal_shirt": make_solid_mat("WCM_Charcoal_Shirt", (0.095, 0.095, 0.105), roughness=0.58, specular=0.16),
        "crimson_tie": make_solid_mat("WCM_Crimson_Tie", (0.76, 0.08, 0.11), roughness=0.40, specular=0.28),
        "rose_red": make_solid_mat("WCM_Rose_Red", (0.82, 0.07, 0.10), roughness=0.45, specular=0.22),
        "leaf_green": make_solid_mat("WCM_Rose_Leaf", (0.10, 0.34, 0.14), roughness=0.55),
        "brass": make_solid_mat("WCM_Dark_Brass", (0.48, 0.38, 0.20), metallic=0.82, roughness=0.32),
        "glove_white": make_solid_mat("WCM_Glove_White", (0.95, 0.95, 0.96), roughness=0.50, specular=0.18),
        "oxford": make_solid_mat("WCM_Oxford_Black", (0.035, 0.035, 0.042), metallic=0.15, roughness=0.18, specular=0.45),
    }

    # 1. Spiky Hair (crown trimmed >2.40 so zero spikes poke through fedora) + Black Fedora with CRISP WHITE SILK RIBBON
    attach_spiky_hair(arm, by_name, mats["hair"], trim_above_z=2.40)
    build_fedora(arm, mats["fedora_black"], mats["white_ribbon"], cx=cx, add_bow=True)

    # Back-slung Straw Hat scaled subtle (0.86) & centered behind upper collar/shoulders
    # so you glimpse the straw hat peeking behind his collar symmetrically just like skin_luffy_whole_cake_suit.jpg!
    attach_back_straw_hat(
        arm, main_mat,
        offset_vec=(0.048, 0.230, 2.135),
        scale=0.86,
        rot_euler=(math.radians(-6), math.radians(-10), 0.0),
    )

    # 2. Deep Crimson-Burgundy Double-Breasted Suit + Full Sleeves + Charcoal Shirt + Crimson Tie + Brass Buttons + Rose
    jacket = build_suit_jacket_and_shirt(
        arm,
        mat_jacket=mats["burgundy"],
        mat_shirt=mats["charcoal_shirt"],
        mat_tie=mats["crimson_tie"],
        mat_gold=mats["brass"],
        mat_btn=mats["brass"],
        cx=cx,
        double_breasted=True,
        btn_rows=2,
        tie_clip=False,
    )
    build_tailored_sleeves(arm, body, mat_suit=mats["burgundy"], mat_cuff=mats["glove_white"], cx=cx)

    # Detailed sculpted crimson rose boutonniere on left chest lapel (Luffy's left = +X)
    inv_j = jacket.matrix_world.inverted()
    ray_f = (inv_j.to_3x3() @ Vector((0, 1, 0))).normalized()
    hit, loc, _n, _i = jacket.ray_cast(inv_j @ Vector((cx + 0.092, -0.35, 1.945)), ray_f)
    rose_c = (jacket.matrix_world @ loc) + Vector((0, -0.018, 0)) if hit else Vector((cx + 0.092, -0.120, 1.945))

    rose_parts = []
    # Central tight rose bud
    bud_bm = bmesh.new()
    bmesh.ops.create_uvsphere(
        bud_bm, u_segments=12, v_segments=8, radius=0.014,
        matrix=Matrix.Translation(rose_c + Vector((0, -0.006, 0))) @ Matrix.Diagonal((1.0, 0.65, 1.0, 1.0)),
    )
    rose_parts.append(bm_to_object(bud_bm, "WCM_Rose_Bud", mats["rose_red"], uv_mode="flat"))
    # 2 concentric rings of curved rose petals
    for ring_r, n_pet, p_rad, y_off in ((0.016, 5, 0.012, -0.003), (0.025, 7, 0.013, 0.001)):
        for k in range(n_pet):
            a = 2 * math.pi * k / n_pet + (0.3 if n_pet == 7 else 0.0)
            p_pos = rose_c + Vector((math.cos(a) * ring_r, y_off, math.sin(a) * ring_r))
            pbm = bmesh.new()
            bmesh.ops.create_icosphere(
                pbm, subdivisions=1, radius=p_rad,
                matrix=Matrix.Translation(p_pos) @ Matrix.Diagonal((1.0, 0.45, 1.0, 1.0)),
            )
            rose_parts.append(bm_to_object(pbm, f"WCM_Rose_P_{n_pet}_{k}", mats["rose_red"], uv_mode="flat"))
    # 2 tiny dark green sepal leaves poking out beneath the rose
    for l_ang in (-0.8, -2.1):
        l_pos = rose_c + Vector((math.cos(l_ang) * 0.029, 0.004, math.sin(l_ang) * 0.029))
        lbm = bmesh.new()
        bmesh.ops.create_icosphere(
            lbm, subdivisions=1, radius=0.013,
            matrix=Matrix.Translation(l_pos) @ Matrix.Diagonal((1.2, 0.35, 0.65, 1.0)),
        )
        rose_parts.append(bm_to_object(lbm, f"WCM_Rose_Leaf_{l_ang:.1f}", mats["leaf_green"], uv_mode="flat"))

    rose_obj = join_objects(rose_parts, "WCM_Rose_Boutonniere")
    bind_rigid(rose_obj, arm, b["Body_Chest"])

    # 3. Tailored Burgundy Dress Slacks + Glossy Black Oxford Shoes (z = 0)
    build_tailored_slacks_and_shoes(arm, by_name, mat_slacks=mats["burgundy"], mat_shoe=mats["oxford"], cx=cx)
    subdivide(coat, levels=1)


# ------------------------------------------------------------------ OUTFIT 3: STRONG WORLD SUIT

def build_strong_world_suit(arm, by_name):
    cx = 0.044
    b = bone_map(arm)

    # Remove head straw hat, cardigan, lining, yellow waist sash, and bare forearms
    for n in ("Object_11", "Object_31", "Object_32", "Object_33", "Object_13", "Object_22"):
        if n in by_name:
            bpy.data.objects.remove(by_name[n], do_unlink=True)

    # Delete Object_6 chest/shorts below z = 2.02 (keep bare neck >2.02 clean!)
    body = by_name["Object_6"]
    delete_verts_z_range(body, -1.0, 2.02)

    # Paint 2048px base texture: clean black Object_12 hair + Bandai overcoat (jet-black exterior + deep crimson lining + gold cuffs)
    orig_img = bpy.data.images[0]
    up_img = upscale_to_2048_pil(orig_img, "strong_world_suit")
    w, h = up_img.size
    px = np.array(up_img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    face_m = poly_uv_mask([(by_name.get("Object_10"), None)], w, h, grow=4)
    hair12_m = poly_uv_mask([(by_name.get("Object_12"), None)], w, h, grow=2) & ~face_m
    body_m = poly_uv_mask([(body, None)], w, h, grow=3)
    hands_m = poly_uv_mask([(by_name.get("Object_17"), None), (by_name.get("Object_26"), None)], w, h, grow=3)
    protect = face_m | hair12_m | body_m | hands_m

    px = recolor(px, hair12_m, (0.020, 0.020, 0.026), keep_shading=0.75)
    final_img = save_and_reload_jpg(px, "strong_world_suit")
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials:
            for mat in o.data.materials:
                if mat and mat.use_nodes:
                    for node in mat.node_tree.nodes:
                        if node.type == "TEX_IMAGE":
                            node.image = final_img
                    bsdf = mat.node_tree.nodes.get("Principled BSDF")
                    if bsdf:
                        bsdf.inputs["Roughness"].default_value = 0.62
    for im in (orig_img, up_img):
        if im and im.users == 0:
            bpy.data.images.remove(im)

    coat_mat = make_tex_mat("SW_Bandai_Coat_Mat", final_img, roughness=0.66)
    coat = import_bandai_coat(arm, coat_mat)

    px = np.array(final_img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    coat_int_m = poly_uv_mask([(coat, lambda o, p: (
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.122 and
         0.50 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.772)
        or
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.058 and
         0.772 < sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.872)
    ))], w, h, grow=3)
    coat_cuff_m = poly_uv_mask([(coat, lambda o, p: (
        sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.052 and
        0.873 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.908
    ))], w, h, grow=3)
    coat_all_m = poly_uv_mask([(coat, None)], w, h, grow=2) & ~protect
    coat_ext_m = coat_all_m & ~coat_int_m & ~coat_cuff_m

    px = recolor(px, coat_ext_m, (0.045, 0.048, 0.060), keep_shading=0.94)       # rich jet-black wool
    px = recolor(px, coat_int_m & ~protect, (0.62, 0.05, 0.07), keep_shading=0.85)  # deep crimson lining
    px = recolor(px, coat_cuff_m & ~protect, (0.88, 0.70, 0.22), keep_shading=0.75) # gold cuff trim

    final_img2 = save_and_reload_jpg(px, "strong_world_suit_final")
    for mat in bpy.data.materials:
        if mat and mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image == final_img:
                    node.image = final_img2
    bpy.data.images.remove(final_img)

    mats = {
        "hair": make_solid_mat("SW_Hair_Black", (0.014, 0.015, 0.019), roughness=0.80, specular=0.10),
        "fedora_black": make_solid_mat("SW_Fedora_Black", (0.040, 0.042, 0.050), roughness=0.72, specular=0.14),
        "crimson_ribbon": make_solid_mat("SW_Crimson_Ribbon", (0.78, 0.07, 0.10), roughness=0.40, specular=0.25),
        "suit_black": make_solid_mat("SW_Suit_Black", (0.048, 0.050, 0.058), roughness=0.68, specular=0.14),
        "white_shirt": make_solid_mat("SW_White_Shirt", (0.97, 0.97, 0.98), roughness=0.48, specular=0.20),
        "crimson_tie": make_solid_mat("SW_Crimson_Tie", (0.78, 0.07, 0.10), roughness=0.38, specular=0.28),
        "gold": make_solid_mat("SW_Gold_Buttons", (0.90, 0.68, 0.18), metallic=0.88, roughness=0.24),
        "oxford": make_solid_mat("SW_Oxford_Black", (0.035, 0.035, 0.042), metallic=0.15, roughness=0.18, specular=0.45),
    }

    # 1. Spiky Hair (crown trimmed >2.40) + Black Mafia Fedora with Crimson Ribbon Band
    attach_spiky_hair(arm, by_name, mats["hair"], trim_above_z=2.40)
    build_fedora(arm, mats["fedora_black"], mats["crimson_ribbon"], cx=cx, add_bow=False)

    # 2. Jet-Black Double-Breasted Mafia Suit + Full Sleeves + Snow-White V-Shirt + Crimson Tie + Gold Tie Clip
    build_suit_jacket_and_shirt(
        arm,
        mat_jacket=mats["suit_black"],
        mat_shirt=mats["white_shirt"],
        mat_tie=mats["crimson_tie"],
        mat_gold=mats["gold"],
        mat_btn=mats["gold"],
        cx=cx,
        double_breasted=True,
        btn_rows=3,
        tie_clip=True,
    )
    build_tailored_sleeves(arm, body, mat_suit=mats["suit_black"], mat_cuff=mats["white_shirt"], cx=cx)

    # 3. Tailored Jet-Black Slacks + Glossy Black Oxford Dress Shoes (z = 0)
    build_tailored_slacks_and_shoes(arm, by_name, mat_slacks=mats["suit_black"], mat_shoe=mats["oxford"], cx=cx)
    subdivide(coat, levels=1)


# ------------------------------------------------------------------ rendering & pipeline

def render_workbench_previews(arm, prefix_path):
    os.makedirs(os.path.dirname(prefix_path), exist_ok=True)
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    h = mx.z - mn.z

    cam = bpy.data.objects.new("prev_cam", bpy.data.cameras.new("prev_cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.18

    bpy.ops.mesh.primitive_plane_add(size=h * 3, location=((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, 0.0))
    floor = bpy.context.active_object
    fmat = bpy.data.materials.new("prev_floor")
    fmat.diffuse_color = (0.48, 0.54, 0.60, 1.0)
    floor.data.materials.append(fmat)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    sc.render.resolution_x = 420
    sc.render.resolution_y = 540
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"

    arm.animation_data_create()
    jobs = [
        ("front", (0, -1), "idle"),
        ("back", (0, 1), "idle"),
        ("front", (0, -1), "run"),
        ("front", (0, -1), "attack"),
        ("front", (0, -1), "skill"),
    ]
    for view, (vx, vy), anim in jobs:
        act = next((a for a in bpy.data.actions if a.name.startswith(anim)), None)
        if not act:
            continue
        arm.animation_data.action = act
        f = 41 if anim == "skill" else int(sum(act.frame_range) / 2)
        sc.frame_set(f)
        bpy.context.view_layer.update()
        cam.location = ((mn.x + mx.x) / 2 + vx * 10.0, (mn.y + mx.y) / 2 + vy * 10.0, mn.z + h * 0.50)
        cam.rotation_euler = (math.radians(90), 0, 0 if vy < 0 else math.pi)
        sc.render.filepath = f"{prefix_path}.{view}.{anim}.png"
        bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(floor, do_unlink=True)


def build_outfit(outfit):
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PREVIEW_DIR, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=BASE_GLB)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.parent != arm:
            bpy.data.objects.remove(o, do_unlink=True)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    by_name = {o.name: o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm}

    if outfit == "punk_hazard_coat":
        build_punk_hazard(arm, by_name)
    elif outfit == "whole_cake_mafia":
        build_whole_cake_mafia(arm, by_name)
    elif outfit == "strong_world_suit":
        build_strong_world_suit(arm, by_name)

    # Reset pose cleanly before exporting
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    total_verts = sum(len(o.data.vertices) for o in meshes)
    total_polys = sum(len(o.data.polygons) for o in meshes)
    for o in meshes:
        o.select_set(True)

    out_glb = os.path.join(OUT_DIR, OUTFITS[outfit])
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="AUTO",
        export_jpeg_quality=88,
    )
    size_mb = os.path.getsize(out_glb) / (1024.0 * 1024.0)
    print(f"[canon_c] EXPORTED {OUTFITS[outfit]}: verts={total_verts}, polys={total_polys}, size={size_mb:.2f} MB")

    render_workbench_previews(arm, os.path.join(PREVIEW_DIR, outfit))
    print(f"[canon_c] PREVIEWS DONE for {outfit}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--outfit", default="all", choices=list(OUTFITS.keys()) + ["all"])
    args = ap.parse_args(argv)

    targets = list(OUTFITS.keys()) if args.outfit == "all" else [args.outfit]
    for target in targets:
        build_outfit(target)


if __name__ == "__main__":
    main()
