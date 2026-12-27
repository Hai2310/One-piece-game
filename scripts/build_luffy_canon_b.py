"""Build Canon Anime Egghead SSG (v3) & Wano Luffytaro (v3) on top of luffy_post_ts.glb.

Outputs:
  - public/models/outfits/luffy_egghead_astro_v3.glb
  - public/models/outfits/luffy_wano_yukata_v3.glb
  - Previews in /tmp/luffy_v3_previews/ (egghead_astro.* and wano_yukata.*)

Usage:
  blender -b --python scripts/build_luffy_canon_b.py -- --outfit all --preview /tmp/luffy_v3_previews
"""

import argparse
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.kdtree import KDTree

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_GLB = os.path.join(ROOT_DIR, "public/models/heroes/luffy_post_ts.glb")
SPIKY_HAIR_GLB = "/tmp/luffy_parts/luffy_spiky_hair.glb"
BACK_HAT_GLB = "/tmp/luffy_parts/luffy_back_straw_hat.glb"

OUT_FILES = {
    "egghead_astro": "public/models/outfits/luffy_egghead_astro_v3.glb",
    "wano_yukata": "public/models/outfits/luffy_wano_yukata_v3.glb",
}


# ---------------------------------------------------------------- color & math helpers

def clamp01(x):
    return max(0.0, min(1.0, x))


def hex_srgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb):
    out = []
    for c in rgb:
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def hex_linear(h):
    return srgb_to_linear(hex_srgb(h))


def rgb_to_hsv(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(-1)
    mn = arr.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, d / (mx + 1e-6), 0)
    return h, s, mx


def recolor_region(px, mask, target_rgb, keep_shading=0.85, ref_percentile=55):
    """Recolor masked pixels preserving anime fold shading and highlights."""
    if not mask.any():
        return px
    lum = px[..., :3].mean(-1)
    vals = lum[mask]
    ref = float(np.percentile(vals, ref_percentile)) if vals.size else 1.0
    shade = np.clip(lum / max(ref, 1e-3), 0.30, 1.45)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = px.copy()
    col = np.array(target_rgb, dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out


def poly_uv_mask(obj_preds, w, h, grow=4):
    """Rasterize UV triangles matching (obj, predicate(obj, poly)) into a boolean (h, w) mask."""
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None or o.data.uv_layers.active is None:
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
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a, b, c = p
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-9:
                continue
            inside = np.ones(gx.shape, dtype=bool)
            for s0, s1 in ((a, b), (b, c), (c, a)):
                edge = s1 - s0
                dist = ((gy - s0[1]) * edge[0] - (gx - s0[0]) * edge[1]) * np.sign(area) / max(np.hypot(*edge), 1e-9)
                inside &= dist > -grow
            out[y0 : y1 + 1, x0 : x1 + 1] |= inside
    return out


def edge_band(mask, width):
    inner = mask.copy()
    for _ in range(width):
        shrunk = inner.copy()
        shrunk[1:, :] &= inner[:-1, :]
        shrunk[:-1, :] &= inner[1:, :]
        shrunk[:, 1:] &= inner[:, :-1]
        shrunk[:, :-1] &= inner[:, 1:]
        inner = shrunk
    return mask & ~inner


# ---------------------------------------------------------------- materials

def make_solid_mat(name, color_linear, metallic=0.0, roughness=0.45, specular=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color_linear, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color_linear, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(name, img, metallic=0.0, roughness=0.58, specular=0.22):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    return mat


# ---------------------------------------------------------------- rig & geometry helpers

class BodyInfo:
    def __init__(self, arm, meshes):
        def bone(prefix):
            b = next(b for b in arm.data.bones if b.name.startswith(prefix))
            return b.name, arm.matrix_world @ b.head_local

        self.names = {}
        for k in (
            "Head_Face", "Head_Neck", "Body_Chest", "Body_Belly", "Body_Pelvis",
            "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Fore_sup", "LHand_Palm",
            "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Fore_sup", "RHand_Palm",
            "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
            "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
        ):
            self.names[k], _ = bone(k)

        _, self.face = bone("Head_Face")
        _, self.neck = bone("Head_Neck")
        _, self.chest = bone("Body_Chest")
        _, self.belly = bone("Body_Belly")
        _, self.pelvis = bone("Body_Pelvis")
        _, self.l_shoulder = bone("LArm_Upper")
        _, self.r_shoulder = bone("RArm_Upper")
        _, self.l_elbow = bone("LArm_Fore")
        _, self.r_elbow = bone("RArm_Fore")
        _, self.l_wrist = bone("LHand_Palm")
        _, self.r_wrist = bone("RHand_Palm")
        _, self.l_thigh = bone("LLeg_Thigh")
        _, self.r_thigh = bone("RLeg_Thigh")
        _, self.l_knee = bone("LLeg_Calf")
        _, self.r_knee = bone("RLeg_Calf")
        _, self.l_heel = bone("LFoot_Heel")
        _, self.r_heel = bone("RFoot_Heel")
        _, self.l_toe = bone("LFoot_Toe")
        _, self.r_toe = bone("RFoot_Toe")

        self.cx = (self.l_shoulder.x + self.r_shoulder.x) / 2.0
        self.torso_half_w = abs(self.l_shoulder.x - self.r_shoulder.x) / 2.0

        torso = [o for o in meshes if o.name in ("Object_31", "Object_6")]
        tp = [o.matrix_world @ v.co for o in torso for v in o.data.vertices]
        spine = [p for p in tp if abs(p.x - self.chest.x) < 0.14 and self.pelvis.z < p.z < self.neck.z]
        self.back_y = max(p.y for p in spine)
        self.front_y = min(p.y for p in spine)


def load_base():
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
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    img = bpy.data.images[0]
    if img.size[0] < 2048:
        img.scale(2048, 2048)
    for m in bpy.data.materials:
        if m.use_nodes and "Principled BSDF" in m.node_tree.nodes:
            m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.65
    return arm, meshes, img, BodyInfo(arm, meshes)


def pack_as_jpeg(img, quality=92):
    """Save modified pixels as RGB JPEG and load/pack cleanly so glTF AUTO exports compact JPEG."""
    tmp_jpg = f"/tmp/{img.name}.jpg"
    img_name = img.name
    sc = bpy.context.scene
    prev_fmt = sc.render.image_settings.file_format
    prev_q = sc.render.image_settings.quality
    prev_cm = sc.render.image_settings.color_mode
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = quality
    sc.render.image_settings.color_mode = "RGB"
    img.filepath_raw = tmp_jpg
    img.file_format = "JPEG"
    img.save()
    sc.render.image_settings.file_format = prev_fmt
    sc.render.image_settings.quality = prev_q
    sc.render.image_settings.color_mode = prev_cm

    loaded = bpy.data.images.load(tmp_jpg, check_existing=False)
    loaded.pack()
    for mat in bpy.data.materials:
        if mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image == img:
                    node.image = loaded
    bpy.data.images.remove(img)
    loaded.name = img_name
    return loaded


def subdivide_mesh(obj, levels=1):
    if levels <= 0 or obj is None or len(obj.data.polygons) == 0:
        return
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


def bm_to_object(bm, name, mat, uv_mode="cyl"):
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.active or bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min((v.z for v in verts), default=0.0)
    zmax = max((v.z for v in verts), default=1.0)
    cx = sum(v.x for v in verts) / max(len(verts), 1)
    cy = sum(v.y for v in verts) / max(len(verts), 1)
    if uv_mode != "keep":
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                if uv_mode == "cyl":
                    loop[uv].uv = ((math.atan2(co.y - cy, co.x - cx) / (2 * math.pi)) % 1.0, (co.z - zmin) / max(zmax - zmin, 1e-4))
                elif uv_mode == "box":
                    loop[uv].uv = ((co.x + co.y) * 1.8 % 1.0, (co.z - zmin) / max(zmax - zmin, 1e-4))
                elif isinstance(uv_mode, tuple):
                    loop[uv].uv = uv_mode
                else:
                    loop[uv].uv = (co.x * 2.0, co.z * 2.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def weight_by(obj, arm, weights_of):
    for i, v in enumerate(obj.data.vertices):
        wmap = weights_of(obj.matrix_world @ v.co, i)
        tot = sum(w for w in wmap.values() if w > 0)
        if tot <= 1e-6:
            continue
        for bone, w in wmap.items():
            if w <= 0:
                continue
            vg = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
            vg.add([i], w / tot, "REPLACE")
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv @ obj.matrix_world)
    obj.matrix_world = arm.matrix_world.copy()
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def kdtree_transfer_weights(src_objs, dst_obj, arm, k=4):
    """Transfer bone weights from nearest vertices of src_objs in world space."""
    entries = []
    for src in src_objs:
        if src is None:
            continue
        gnames = [g.name for g in src.vertex_groups]
        mw = src.matrix_world
        for v in src.data.vertices:
            w = {gnames[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
            if w:
                entries.append((mw @ v.co, w))
    kd = KDTree(len(entries))
    for i, (co, _) in enumerate(entries):
        kd.insert(co, i)
    kd.balance()

    def w_fn(world_co, _idx):
        hits = kd.find_n(world_co, k)
        acc = {}
        for _co, idx, dist in hits:
            wt = 1.0 / max(dist * dist, 1e-6)
            for b, bw in entries[idx][1].items():
                acc[b] = acc.get(b, 0.0) + bw * wt
        return acc

    weight_by(dst_obj, arm, w_fn)


def tube_bm(points, radii, segments=16, cap=True, rx_scale=1.0, ry_scale=1.0):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        p0 = points[max(i - 1, 0)]
        p1 = points[min(i + 1, len(points) - 1)]
        t = (p1 - p0).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        a = t.cross(up).normalized()
        b = t.cross(a).normalized()
        ring = []
        r = radii[i]
        for s in range(segments):
            ang = 2 * math.pi * s / segments
            off = a * (math.cos(ang) * r * rx_scale) + b * (math.sin(ang) * r * ry_scale)
            ring.append(bm.verts.new(p + off))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(segments):
            bm.faces.new((r0[s], r0[(s + 1) % segments], r1[(s + 1) % segments], r1[s]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm


def bezier_pts(p0, p1, p2, n):
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / (n - 1) for i in range(n))]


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


def trim_mesh_below_z(obj, z_cut):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    mw = obj.matrix_world
    drop = [v for v in bm.verts if (mw @ v.co).z < z_cut]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


# ---------------------------------------------------------------- reusable canon hair + back straw hat

def import_glb_mesh(filepath, name):
    before_objs = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    before_acts = set(bpy.data.actions)

    bpy.ops.import_scene.gltf(filepath=filepath)
    imported = [o for o in bpy.data.objects if o not in before_objs and o.type == "MESH"]
    if not imported:
        raise RuntimeError(f"No mesh imported from {filepath}")
    obj = imported[0]
    for o in list(bpy.data.objects):
        if o not in before_objs and o != obj:
            bpy.data.objects.remove(o, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_acts:
            bpy.data.actions.remove(act)
    # Clean parenting/transforms
    mw = obj.matrix_world.copy()
    obj.parent = None
    for mod in list(obj.modifiers):
        obj.modifiers.remove(mod)
    obj.vertex_groups.clear()
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(mw)
    obj.name = name
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj, before_mats, before_imgs


def attach_spiky_hair_and_clean_head(arm, by_name, body, hair_mat):
    """Keep Object_12, tuck Object_10 forehead cap, attach real spiky hair (+Vector((0.044, -0.018, 2.252)))."""
    face_obj = by_name.get("Object_10")
    if face_obj is not None:
        fmw = face_obj.matrix_world
        finv = fmw.inverted()
        for v in face_obj.data.vertices:
            wp = fmw @ v.co
            if wp.z > 2.385:
                v.co = finv @ (wp + Vector((0.0, 0.065, -0.028)))

    hair, _bm, _bi = import_glb_mesh(SPIKY_HAIR_GLB, "Luffy_Spiky_Hair")
    hair.data.transform(Matrix.Translation(Vector((0.044, -0.018, 2.252))))
    hair.data.materials.clear()
    hair.data.materials.append(hair_mat)
    weight_by(hair, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})
    return hair


def attach_back_straw_hat_and_cord(arm, by_name, body, main_mat, cord_mat, with_bow=False):
    """Remove Object_11, attach /tmp/luffy_parts/luffy_back_straw_hat.glb (+Vector((0.044, 0.255, 2.02))) + white neck cord."""
    orig_hat = by_name.get("Object_11")
    if orig_hat is not None:
        bpy.data.objects.remove(orig_hat, do_unlink=True)

    hat, before_mats, before_imgs = import_glb_mesh(BACK_HAT_GLB, "Back_Straw_Hat")
    hat.data.transform(Matrix.Translation(Vector((0.044, 0.255, 2.02))))
    hat.data.materials.clear()
    hat.data.materials.append(main_mat)
    for m in list(bpy.data.materials):
        if m not in before_mats and m != main_mat:
            bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if im not in before_imgs:
            bpy.data.images.remove(im)
    weight_by(hat, arm, lambda co, _i: {body.names["Body_Chest"]: 1.0})

    # Thin white neck cord curving across collarbone back toward hat
    cx = body.cx
    l_pts = bezier_pts(
        Vector((cx, body.front_y - 0.010, 2.065)),
        Vector((cx + 0.072, 0.020, 2.115)),
        Vector((cx + 0.065, 0.140, 2.075)),
        8,
    )
    r_pts = bezier_pts(
        Vector((cx, body.front_y - 0.010, 2.065)),
        Vector((cx - 0.072, 0.020, 2.115)),
        Vector((cx - 0.065, 0.140, 2.075)),
        8,
    )
    cord_parts = []
    cord_parts.append(bm_to_object(tube_bm(list(reversed(r_pts)) + l_pts[1:], [0.0055] * (len(l_pts) + len(r_pts) - 1), segments=8, cap=True), "Neck_Cord_Loop", cord_mat))

    # Small knot & dangling white cord ends at front collarbone
    knot_pos = Vector((cx, body.front_y - 0.013, 2.062))
    kbm = bmesh.new()
    bmesh.ops.create_icosphere(kbm, subdivisions=1, radius=0.009, matrix=Matrix.Translation(knot_pos))
    cord_parts.append(bm_to_object(kbm, "Neck_Cord_Knot", cord_mat))
    for side in (1, -1):
        end_pts = bezier_pts(
            knot_pos,
            knot_pos + Vector((side * 0.012, -0.008, -0.025)),
            knot_pos + Vector((side * 0.018, -0.004, -0.052)),
            5,
        )
        cord_parts.append(bm_to_object(tube_bm(end_pts, [0.0045] * 5, segments=6, cap=True), f"Neck_Cord_End_{side}", cord_mat))
        if with_bow:
            bow_pts = bezier_pts(
                knot_pos,
                knot_pos + Vector((side * 0.024, -0.010, 0.012)),
                knot_pos + Vector((side * 0.005, -0.005, -0.004)),
                6,
            )
            cord_parts.append(bm_to_object(tube_bm(bow_pts, [0.0045] * 6, segments=6, cap=True), f"Neck_Cord_Bow_{side}", cord_mat))

    cord = join_objects(cord_parts, "Straw_Hat_White_Cord")
    weight_by(cord, arm, lambda co, _i: {body.names["Body_Chest"]: 0.85, body.names["Head_Neck"]: 0.15})
    return hat, cord


def flatten_shorts_fur_cuff(shorts_obj, body):
    """Flatten & smooth bumpy white fur hem cuffs on Object_6 (z < 1.02) into sleek shorts hem."""
    mw = shorts_obj.matrix_world
    inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(shorts_obj.data)
    cuff_verts = []
    for v in bm.verts:
        wp = mw @ v.co
        if wp.z < 1.02:
            cuff_verts.append(v)
            axis_x = body.l_thigh.x if wp.x > body.cx else body.r_thigh.x
            axis_y = 0.055
            dx = wp.x - axis_x
            dy = wp.y - axis_y
            rad = math.hypot(dx, dy)
            if rad > 1e-4:
                target_r = min(rad, 0.118)
                scale = (rad * 0.25 + target_r * 0.75) / rad
                wp.x = axis_x + dx * scale
                wp.y = axis_y + dy * scale
            v.co = inv @ wp
    if cuff_verts:
        bmesh.ops.smooth_vert(bm, verts=cuff_verts, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm.to_mesh(shorts_obj.data)
    bm.free()


# ---------------------------------------------------------------- OUTFIT 1: EGGHEAD SSG (v3)

def build_egghead_astro(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    # Keep Object_31 & Object_32 open in front; remove Object_33 waist sash tail
    bpy.data.objects.remove(by_name["Object_33"], do_unlink=True)

    # Flatten shorts fur hem to sleek matte black tech shorts shape
    flatten_shorts_fur_cuff(by_name["Object_6"], body)

    # 1. Paint 2048x2048 Egghead SSG texture
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    shirt_m = poly_uv_mask([(by_name["Object_31"], None)], w, h, grow=3)
    shirt_ura_m = poly_uv_mask([(by_name["Object_32"], None)], w, h, grow=2)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.42)], w, h, grow=3)
    waist_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        1.38 <= (o.matrix_world @ p.center).z <= 1.60 and
        sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) >= 0.214
    ))], w, h, grow=3)
    # Protect Object_6 skin ONLY (v <= 0.212 on Object_6 chest/abs), never the yellow waist sash!
    o6_skin_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        (o.matrix_world @ p.center).z > 1.44 and
        sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) < 0.214
    ))], w, h, grow=3)
    protect = poly_uv_mask([
        (by_name["Object_10"], None),
        (by_name["Object_12"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
        (by_name["Object_20"], None), (by_name["Object_29"], None),
    ], w, h, grow=4) | o6_skin_m

    # Clean Object_12 brown hat shadow to pure black hair
    hair_m = poly_uv_mask([(by_name["Object_12"], None)], w, h, grow=2) & ~poly_uv_mask([(by_name["Object_10"], None)], w, h, grow=3)
    px = recolor_region(px, hair_m, hex_srgb("#0d0e12"), keep_shading=0.8)

    # Repaint Object_31 & Object_32 bright vivid Vegapunk orange-red #ef4422 (covering gold buttons!)
    orange_red = hex_srgb("#ef4422")
    golden_yellow = hex_srgb("#facc15")
    dark_ink = hex_srgb("#18191e")
    px = recolor_region(px, shirt_m & ~protect, orange_red, keep_shading=0.82)
    px = recolor_region(px, shirt_ura_m & ~protect, hex_srgb("#d13619"), keep_shading=0.75)

    # Golden-yellow front opening trim & bottom hem trim on Object_31
    front_lapel_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (
        (o.matrix_world @ p.center).y < -0.045 and
        1.42 <= (o.matrix_world @ p.center).z <= 2.08 and
        abs((o.matrix_world @ p.center).x - body.cx) < 0.145
    ))], w, h, grow=2)
    hem_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (o.matrix_world @ p.center).z < 1.47)], w, h, grow=2)
    # Also pocket diagonal yellow trim on lower front hips (left/right)
    pocket_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (
        (o.matrix_world @ p.center).y < -0.02 and
        1.48 <= (o.matrix_world @ p.center).z <= 1.62 and
        0.135 <= abs((o.matrix_world @ p.center).x - body.cx) <= 0.195
    ))], w, h, grow=1)
    yellow_trim = (edge_band(shirt_m, 8) | (front_lapel_m & edge_band(front_lapel_m, 7)) | (hem_m & edge_band(hem_m, 8))) & shirt_m & ~protect
    px = recolor_region(px, yellow_trim, golden_yellow, keep_shading=0.35)

    # Pocket trim stripe in UV on lower front hips
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    pocket_line = pocket_m & (np.abs((v_g - 0.725) + 0.4 * (u_g - 0.62)) < 0.008)
    pocket_line2 = pocket_m & (np.abs((v_g - 0.725) - 0.4 * (u_g - 0.94)) < 0.008)
    px = recolor_region(px, (pocket_line | pocket_line2) & ~protect, golden_yellow, keep_shading=0.3)

    # Circular yellow-and-red Vegapunk badge painted on left chest UV (u~0.594, v~0.618)
    du = u_g - 0.594
    dv = v_g - 0.618
    r_b = np.hypot(du, dv)
    badge_outer = (r_b < 0.016) & shirt_m & ~protect
    badge_mid = (r_b < 0.013) & shirt_m & ~protect
    badge_core = (r_b < 0.008) & (dv > -0.002) & shirt_m & ~protect
    px = recolor_region(px, badge_outer, dark_ink, keep_shading=0.2)
    px = recolor_region(px, badge_mid, golden_yellow, keep_shading=0.2)
    px = recolor_region(px, badge_core, orange_red, keep_shading=0.2)

    # Matte-black tech shorts & waist sash area (NO cyan cuffs, NO yellow sash!)
    yy2, xx2 = np.mgrid[0:h, 0:w]
    v2 = yy2 / float(h)
    u2 = xx2 / float(w)
    waist_uv_extra = (u2 > 0.735) & (v2 >= 0.222) & (v2 <= 0.290)
    px = recolor_region(px, (shorts_m | waist_m | waist_uv_extra) & ~protect, hex_srgb("#151820"), keep_shading=0.82)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    main_mat = by_name["Object_6"].data.materials[0]
    mats = {
        "hair": make_solid_mat("Egghead_Hair", hex_linear("#121318"), roughness=0.78, specular=0.14),
        "cord_white": make_solid_mat("Egghead_Cord_White", hex_linear("#f1f5f9"), roughness=0.50),
        "hoodie_red": make_solid_mat("Egghead_Hoodie_OrangeRed", hex_linear("#ef4422"), roughness=0.52, specular=0.20),
        "hoodie_yellow": make_solid_mat("Egghead_Hoodie_Yellow", hex_linear("#facc15"), roughness=0.40, specular=0.28),
        "ink": make_solid_mat("Egghead_Dark_Ink", hex_linear("#181a20"), roughness=0.45, specular=0.25),
        "belt_white": make_solid_mat("Egghead_Belt_White", hex_linear("#f1f5f9"), roughness=0.36, specular=0.35),
        "silver": make_solid_mat("Egghead_Silver", hex_linear("#cbd5e1"), metallic=0.88, roughness=0.22),
        "boot_white": make_solid_mat("Egghead_Boot_White", hex_linear("#f1f5f9"), metallic=0.08, roughness=0.28, specular=0.38),
        "boot_pink": make_solid_mat("Egghead_Boot_Pink", hex_linear("#ec4899"), roughness=0.32, specular=0.35),
        "pink_glow": make_solid_mat("Egghead_Pink_Glow", hex_linear("#f43f8e"), emission=hex_linear("#f43f8e"), emission_strength=1.4, roughness=0.25),
    }

    # 2. Spiky Hair + Back Straw Hat + Neck Cord
    attach_spiky_hair_and_clean_head(arm, by_name, body, mats["hair"])
    attach_back_straw_hat_and_cord(arm, by_name, body, main_mat, mats["cord_white"], with_bow=False)

    # 3. Vegapunk Comms Headphones (Head_Face_038)
    cx = body.cx
    hc = Vector((cx, body.face.y + 0.015, 2.315))
    hs_parts = []
    # Matte-black arched headband hugging crown cleanly
    arch_pts = [
        hc + Vector((-0.162 * math.cos(a), 0.006, 0.195 * math.sin(a)))
        for a in [math.radians(t) for t in range(5, 176, 15)]
    ]
    hs_parts.append(bm_to_object(tube_bm(arch_pts, [0.016] * len(arch_pts), segments=10, cap=True, rx_scale=0.55, ry_scale=1.55),
                                 "Vegapunk_Headband", mats["ink"]))
    for side in (1, -1):
        ear = hc + Vector((side * 0.165, 0.006, 0.0))
        # Matte-black cylindrical ear cup
        cup_bm = tube_bm([ear - Vector((side * 0.018, 0, 0)), ear + Vector((side * 0.022, 0, 0))],
                         [0.056, 0.048], segments=20, cap=True)
        hs_parts.append(bm_to_object(cup_bm, f"Vegapunk_EarCup_{side}", mats["ink"]))
        # Bright-yellow centered inner disc cap
        ycap_bm = tube_bm([ear + Vector((side * 0.018, 0, 0)), ear + Vector((side * 0.028, 0, 0))],
                          [0.041, 0.037], segments=18, cap=True)
        hs_parts.append(bm_to_object(ycap_bm, f"Vegapunk_EarYellow_{side}", mats["hoodie_yellow"]))
        # Twin angled yellow-and-black tech antenna fins sticking diagonally upward from each ear!
        fin_base = ear + Vector((side * 0.016, 0.010, 0.028))
        fin_mid = fin_base + Vector((side * 0.034, 0.008, 0.056))
        fin_tip = fin_base + Vector((side * 0.048, 0.012, 0.115))
        hs_parts.append(bm_to_object(tube_bm([fin_base, fin_mid, fin_tip], [0.018, 0.015, 0.006], segments=8, cap=True, rx_scale=0.55, ry_scale=1.35),
                                     f"Vegapunk_FinBlack_{side}", mats["ink"]))
        # Yellow stripe along outer/front face of antenna fin
        yfin_base = fin_base + Vector((side * 0.008, -0.007, 0.010))
        yfin_mid = fin_mid + Vector((side * 0.008, -0.006, 0.006))
        yfin_tip = fin_tip + Vector((side * 0.005, -0.004, -0.012))
        hs_parts.append(bm_to_object(tube_bm([yfin_base, yfin_mid, yfin_tip], [0.010, 0.009, 0.004], segments=8, cap=True, rx_scale=0.45, ry_scale=1.0),
                                     f"Vegapunk_FinYellow_{side}", mats["hoodie_yellow"]))

    headset = join_objects(hs_parts, "Egghead_Vegapunk_Headphones")
    subdivide_mesh(headset, levels=1)
    weight_by(headset, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})

    # 4. Sculpted Puffy Orange-Red Hoodie Hood/Collar + Left-Chest Vegapunk Badge + Full-Length Sleeves
    # Hood/collar draping around neck/upper back (open at front throat so collarbone & cord show!)
    hood_parts = []
    h_angles = [math.radians(a) for a in range(-150, 151, 15)]  # 0 at back (+Y), open at front (-Y)
    # Build rolled collar tube curving from front-right collarbone around back neck to front-left collarbone
    collar_pts = []
    collar_rads = []
    for i, ang in enumerate(h_angles):
        # ang=0 -> back (+Y), ang=+-150 -> front-sides (-Y)
        t_back = math.cos(ang) * 0.5 + 0.5
        rx = 0.135 + 0.045 * math.sin(abs(ang))
        ry = 0.115
        x = cx + rx * math.sin(ang)
        y = body.neck.y + 0.010 + ry * math.cos(ang) + 0.035 * max(0.0, math.cos(ang))
        z = 2.065 + 0.045 * t_back
        collar_pts.append(Vector((x, y, z)))
        collar_rads.append(0.042 + 0.022 * t_back)
    hood_parts.append(bm_to_object(tube_bm(collar_pts, collar_rads, segments=14, cap=True, rx_scale=1.1, ry_scale=0.85),
                                   "Hoodie_Collar_Roll", mats["hoodie_red"]))

    # Golden-yellow rim along front/upper lip of hood collar
    rim_pts = [p + Vector((0, -0.016, 0.018)) for p in collar_pts]
    hood_parts.append(bm_to_object(tube_bm(rim_pts, [0.008] * len(rim_pts), segments=8, cap=True),
                                   "Hoodie_Collar_YellowTrim", mats["hoodie_yellow"]))

    # Draped flat back hood flap resting on upper back (below back straw hat y=0.08..0.39)
    hbm = bmesh.new()
    bmesh.ops.create_icosphere(hbm, subdivisions=2, radius=1.0)
    for v in hbm.verts:
        v.co = Vector((cx + v.co.x * 0.145, body.back_y + 0.025 + v.co.y * 0.040, 1.975 + v.co.z * 0.085))
    hood_parts.append(bm_to_object(hbm, "Hoodie_Back_Flap", mats["hoodie_red"]))

    hood_obj = join_objects(hood_parts, "Egghead_Hoodie_Hood")
    subdivide_mesh(hood_obj, levels=1)
    weight_by(hood_obj, arm, lambda co, _i: {body.names["Body_Chest"]: 0.90, body.names["Head_Neck"]: 0.10})

    # Crisp 3D left-chest circular Vegapunk badge snapped flush onto Object_31 surface
    o31 = by_name["Object_31"]
    inv31 = o31.matrix_world.inverted()
    hit, loc, norm, _f = o31.ray_cast(inv31 @ Vector((cx + 0.150, -0.40, 1.885)), (inv31.to_3x3() @ Vector((0, 1, 0))).normalized())
    if hit:
        badge_pos = (o31.matrix_world @ loc) + Vector((0.0, -0.004, 0.0))
        badge_rot = (o31.matrix_world.to_3x3() @ norm).normalized().to_track_quat("Z", "Y").to_matrix()
    else:
        badge_pos = Vector((cx + 0.150, body.front_y - 0.012, 1.885))
        badge_rot = Euler((math.radians(85), 0, math.radians(-16)), "XYZ").to_matrix()
    badge_parts = []
    for rad, thick, mkey, nm in (
        (0.030, 0.005, "ink", "VP_Badge_Rim"),
        (0.025, 0.007, "hoodie_yellow", "VP_Badge_Yellow"),
        (0.015, 0.009, "hoodie_red", "VP_Badge_Core"),
    ):
        bbm = bmesh.new()
        bmesh.ops.create_cone(bbm, cap_ends=True, cap_tris=False, segments=20, radius1=rad, radius2=rad, depth=thick)
        bmesh.ops.rotate(bbm, cent=Vector(), matrix=badge_rot, verts=bbm.verts)
        bmesh.ops.translate(bbm, vec=badge_pos, verts=bbm.verts)
        badge_parts.append(bm_to_object(bbm, nm, mats[mkey]))
    badge_obj = join_objects(badge_parts, "Egghead_Vegapunk_Badge")
    kdtree_transfer_weights([o31], badge_obj, arm, k=1)

    # Full-length puffed orange-red hoodie sleeves covering forearms down to wrists
    for side, arm_name, x_start, x_end, u_b, f_b, s_b in (
        (1, "Object_13", 0.625, 0.946, body.names["LArm_Upper"], body.names["LArm_Fore"], body.names["LHand_Fore_sup"]),
        (-1, "Object_22", -0.537, -0.858, body.names["RArm_Upper"], body.names["RArm_Fore"], body.names["RHand_Fore_sup"]),
    ):
        arm_obj = by_name[arm_name]
        # Slightly tuck bare forearm skin inward so zero skin pokes through sleeve during extreme bends
        amw = arm_obj.matrix_world
        ainv = amw.inverted()
        for v in arm_obj.data.vertices:
            wp = amw @ v.co
            if abs(wp.x - body.cx) > 0.56 and abs(wp.x - body.cx) < 0.88:
                wp.y = 0.085 + (wp.y - 0.085) * 0.72
                wp.z = 2.022 + (wp.z - 2.022) * 0.72
                v.co = ainv @ wp

        n_x = 12
        pts = [Vector((x_start + (x_end - x_start) * (i / (n_x - 1)), 0.085, 2.022)) for i in range(n_x)]
        rads = []
        for i in range(n_x):
            t = i / (n_x - 1)
            if t < 0.78:
                r = 0.076 + 0.016 * math.sin(math.pi * (t / 0.78))
            elif t < 0.88:
                r = 0.078 - 0.018 * ((t - 0.78) / 0.10)
            else:
                r = 0.058
            rads.append(r)
        slv_bm = tube_bm(pts, rads, segments=18, cap=True, rx_scale=1.02, ry_scale=1.02)
        slv = bm_to_object(slv_bm, f"Egghead_Sleeve_{'L' if side > 0 else 'R'}", mats["hoodie_red"])
        # Add clean golden-yellow thin wrist cuff ring
        cuff_pts = [Vector((x_end - side * 0.018, 0.085, 2.022)), Vector((x_end, 0.085, 2.022))]
        cuff = bm_to_object(tube_bm(cuff_pts, [0.060, 0.057], segments=18, cap=True), f"Egghead_Cuff_{'L' if side > 0 else 'R'}", mats["hoodie_yellow"])
        full_slv = join_objects([slv, cuff], f"Egghead_Hoodie_Sleeve_{'L' if side > 0 else 'R'}")
        subdivide_mesh(full_slv, levels=1)
        kdtree_transfer_weights([by_name["Object_31"], arm_obj], full_slv, arm, k=4)

    # 5. Crisp WHITE futuristic utility belt + silver rectangular buckle + left-hip white tech pouch (Body_Pelvis_05)
    belt_parts = []
    # White main belt ring wrapping cleanly proud around waist (covering shorts-to-abs transition)
    bm_belt = bmesh.new()
    rings = []
    for iz in range(5):
        tz = iz / 4.0
        z = 1.415 + 0.098 * tz
        bulge = 0.005 * math.sin(math.pi * tz)
        ring = []
        for ia in range(32):
            ang = 2 * math.pi * ia / 32
            ring.append(bm_belt.verts.new(Vector((cx + (0.194 + bulge) * math.cos(ang), body.pelvis.y + 0.008 + (0.168 + bulge) * math.sin(ang), z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for ia in range(32):
            ia2 = (ia + 1) % 32
            bm_belt.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    belt_parts.append(bm_to_object(bm_belt, "White_Utility_Belt", mats["belt_white"]))

    # Thin crisp dark belt loops / panel lines flush on white belt
    for ia in range(8):
        ang = 2 * math.pi * (ia + 0.5) / 8
        lx = cx + 0.197 * math.cos(ang)
        ly = body.pelvis.y + 0.008 + 0.171 * math.sin(ang)
        if ly < -0.11 and abs(lx - cx) < 0.08:
            continue
        lbm = bmesh.new()
        bmesh.ops.create_cube(lbm, size=1.0)
        for v in lbm.verts:
            v.co = Vector((lx + v.co.x * 0.010, ly + v.co.y * 0.010, 1.464 + v.co.z * 0.100))
        belt_parts.append(bm_to_object(lbm, f"Belt_Loop_{ia}", mats["ink"]))

    # Silver rectangular center buckle
    bk_bm = bmesh.new()
    bmesh.ops.create_cube(bk_bm, size=1.0)
    for v in bk_bm.verts:
        v.co = Vector((cx + v.co.x * 0.104, body.pelvis.y - 0.162 + v.co.y * 0.026, 1.464 + v.co.z * 0.082))
    belt_parts.append(bm_to_object(bk_bm, "Belt_Silver_Buckle", mats["silver"]))
    bk_in = bmesh.new()
    bmesh.ops.create_cube(bk_in, size=1.0)
    for v in bk_in.verts:
        v.co = Vector((cx + v.co.x * 0.042, body.pelvis.y - 0.174 + v.co.y * 0.008, 1.464 + v.co.z * 0.036))
    belt_parts.append(bm_to_object(bk_in, "Belt_Buckle_Slot", mats["ink"]))

    # White twin-compartment tech pouch clearly visible on outer left hip (+X side)
    for px_off, py_off, pw, ph, nm in (
        (0.232, -0.028, 0.064, 0.130, "Pouch_Main"),
        (0.224, 0.056, 0.054, 0.102, "Pouch_Sub"),
    ):
        pbm = bmesh.new()
        bmesh.ops.create_cube(pbm, size=1.0)
        for v in pbm.verts:
            v.co = Vector((cx + px_off + v.co.x * 0.054, body.pelvis.y + py_off + v.co.y * pw, 1.355 + v.co.z * ph))
        bmesh.ops.bevel(pbm, geom=list(pbm.edges), offset=0.006, segments=2, affect="EDGES")
        belt_parts.append(bm_to_object(pbm, nm, mats["belt_white"]))
        fbm = bmesh.new()
        bmesh.ops.create_cube(fbm, size=1.0)
        for v in fbm.verts:
            v.co = Vector((cx + px_off + 0.006 + v.co.x * 0.058, body.pelvis.y + py_off + v.co.y * (pw + 0.004), 1.402 + v.co.z * 0.038))
        belt_parts.append(bm_to_object(fbm, nm + "_Flap", mats["belt_white"]))
        clm = bmesh.new()
        bmesh.ops.create_cube(clm, size=1.0)
        for v in clm.verts:
            v.co = Vector((cx + px_off + 0.035 + v.co.x * 0.010, body.pelvis.y + py_off + v.co.y * 0.016, 1.380 + v.co.z * 0.020))
        belt_parts.append(bm_to_object(clm, nm + "_Clasp", mats["silver"]))

    # Right-hip angled white strap loop
    rstrap_pts = bezier_pts(
        Vector((cx - 0.11, body.pelvis.y - 0.145, 1.40)),
        Vector((cx - 0.18, body.pelvis.y - 0.095, 1.32)),
        Vector((cx - 0.195, body.pelvis.y + 0.020, 1.36)),
        8,
    )
    belt_parts.append(bm_to_object(tube_bm(rstrap_pts, [0.012] * 8, segments=8, cap=True, rx_scale=0.45, ry_scale=1.3),
                                   "Belt_Right_Strap", mats["belt_white"]))

    belt_obj = join_objects(belt_parts, "Egghead_White_Utility_Belt")
    subdivide_mesh(belt_obj, levels=1)
    weight_by(belt_obj, arm, lambda co, _i: {body.names["Body_Pelvis"]: 1.0})

    # 6. Iconic Chunky White & Hot-Pink DOM Boots (trim bare sandals/ankles cleanly below z = 0.36)
    for leg_name in ("Object_20", "Object_29"):
        trim_mesh_below_z(by_name[leg_name], 0.36)

    for side, calf_x, calf_b, heel_b, toe_b in (
        (1, body.l_knee.x, body.names["LLeg_Calf"], body.names["LFoot_Heel"], body.names["LFoot_Toe"]),
        (-1, body.r_knee.x, body.names["RLeg_Calf"], body.names["RFoot_Heel"], body.names["RFoot_Toe"]),
    ):
        boot_parts = []

        def make_boot_shell(z_levels, mat_key, nm):
            bm = bmesh.new()
            rings = []
            for z, yc, rx, ry in z_levels:
                ring = []
                for ia in range(24):
                    ang = 2 * math.pi * ia / 24
                    ring.append(bm.verts.new(Vector((calf_x + rx * math.cos(ang), yc + ry * math.sin(ang), z))))
                rings.append(ring)
            for r0, r1 in zip(rings, rings[1:]):
                for ia in range(24):
                    ia2 = (ia + 1) % 24
                    bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
            return bm_to_object(bm, nm, mats[mat_key])

        # Sculpted HOT-PINK treaded rubber sole touching z=0.000 + clean beveled tread lugs
        boot_parts.append(make_boot_shell([
            (0.000, -0.055, 0.100, 0.192),
            (0.024, -0.058, 0.107, 0.200),
            (0.068, -0.052, 0.104, 0.194),
        ], "boot_pink", f"DOM_PinkSole_{side}"))

        # Contoured beveled tread lug blocks tucked cleanly around sole perimeter
        for iy, w_lug in ((-0.205, 0.145), (-0.135, 0.192), (-0.055, 0.205), (0.025, 0.198), (0.095, 0.165)):
            lbm = bmesh.new()
            bmesh.ops.create_cube(lbm, size=1.0)
            for v in lbm.verts:
                v.co = Vector((calf_x + v.co.x * w_lug, iy + v.co.y * 0.042, 0.018 + v.co.z * 0.036))
            bmesh.ops.bevel(lbm, geom=list(lbm.edges), offset=0.008, segments=2, affect="EDGES")
            boot_parts.append(bm_to_object(lbm, f"DOM_Tread_{side}_{iy}", mats["boot_pink"]))

        # Upturned hot-pink front toe bumper cap
        toe_bm = bmesh.new()
        bmesh.ops.create_icosphere(toe_bm, subdivisions=2, radius=1.0)
        for v in toe_bm.verts:
            v.co = Vector((calf_x + v.co.x * 0.088, -0.222 + v.co.y * 0.048, 0.052 + v.co.z * 0.042))
        boot_parts.append(bm_to_object(toe_bm, f"DOM_ToeBumper_{side}", mats["boot_pink"]))

        # Snow-white futuristic tall mecha boot shell reaching mid-shin (z ~ 0.42)
        boot_parts.append(make_boot_shell([
            (0.050, -0.048, 0.100, 0.184),
            (0.085, -0.045, 0.098, 0.178),
            (0.135, -0.025, 0.092, 0.155),
            (0.195, 0.025, 0.082, 0.108),
            (0.280, 0.055, 0.080, 0.092),
            (0.395, 0.058, 0.086, 0.096),
            (0.425, 0.058, 0.080, 0.090),
        ], "boot_white", f"DOM_WhiteShell_{side}"))

        # Upper boot cuff collar in white + hot-pink rim
        boot_parts.append(make_boot_shell([
            (0.388, 0.058, 0.092, 0.102),
            (0.428, 0.058, 0.094, 0.104),
            (0.442, 0.058, 0.082, 0.092),
        ], "boot_pink", f"DOM_PinkCuff_{side}"))

        # Two crisp HOT-PINK buckled horizontal straps across front instep & shin
        # 1) Instep strap
        s1_pts = [
            Vector((calf_x + 0.096 * math.cos(a), -0.075 - 0.112 * math.sin(a), 0.135 + 0.040 * math.sin(a)))
            for a in [math.radians(t) for t in range(0, 181, 18)]
        ]
        boot_parts.append(bm_to_object(tube_bm(s1_pts, [0.018] * len(s1_pts), segments=10, cap=True, rx_scale=0.65, ry_scale=1.35),
                                       f"DOM_InstepStrap_{side}", mats["boot_pink"]))
        # 2) Upper shin strap + buckle tab
        s2_pts = [
            Vector((calf_x + 0.092 * math.cos(a), 0.055 - 0.102 * math.sin(a), 0.340))
            for a in [math.radians(t) for t in range(-20, 201, 20)]
        ]
        boot_parts.append(bm_to_object(tube_bm(s2_pts, [0.018] * len(s2_pts), segments=10, cap=True, rx_scale=0.55, ry_scale=1.45),
                                       f"DOM_ShinStrap_{side}", mats["boot_pink"]))
        sbk = bmesh.new()
        bmesh.ops.create_cube(sbk, size=1.0)
        for v in sbk.verts:
            v.co = Vector((calf_x + side * 0.025 + v.co.x * 0.036, -0.048 + v.co.y * 0.018, 0.340 + v.co.z * 0.038))
        boot_parts.append(bm_to_object(sbk, f"DOM_ShinBuckle_{side}", mats["boot_white"]))

        # Round glowing HOT-PINK side ankle thruster pods (white outer ring + glowing pink core)
        pod_c = Vector((calf_x + side * 0.098, 0.052, 0.172))
        pod_out = tube_bm([pod_c - Vector((side * 0.018, 0, 0)), pod_c + Vector((side * 0.025, 0, 0))],
                          [0.058, 0.052], segments=22, cap=True)
        boot_parts.append(bm_to_object(pod_out, f"DOM_PodRing_{side}", mats["boot_white"]))
        pod_core = tube_bm([pod_c + Vector((side * 0.020, 0, 0)), pod_c + Vector((side * 0.030, 0, 0))],
                           [0.038, 0.034], segments=22, cap=True)
        boot_parts.append(bm_to_object(pod_core, f"DOM_PodGlow_{side}", mats["pink_glow"]))

        boot = join_objects(boot_parts, f"Egghead_DOM_Boot_{'L' if side > 0 else 'R'}")
        subdivide_mesh(boot, levels=1)

        def boot_w(co, _i, cb=calf_b, hb=heel_b, tb=toe_b):
            f_toe = clamp01((-0.07 - co.y) / 0.10) * clamp01((0.14 - co.z) / 0.10)
            f_calf = clamp01((co.z - 0.18) / 0.12)
            f_heel = max(0.0, 1.0 - f_toe - f_calf)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        weight_by(boot, arm, boot_w)

    # Smooth subdivide base body & garments
    for name in ("Object_6", "Object_31", "Object_32", "Object_12", "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29"):
        subdivide_mesh(by_name.get(name), levels=1)


# ---------------------------------------------------------------- OUTFIT 2: WANO LUFFYTARO (v3)

def draw_wano_patch_on_array(px, u_g, v_g, mask, patches, stitch_color=(0.08, 0.10, 0.14),
                              sky_color=hex_srgb("#78bfe3"), dark_blue=hex_srgb("#255a88")):
    """Draw hand-stitched sky-blue square patches containing a dark-blue circle on an sRGB image array."""
    for u0, v0, half_u, half_v, rot_deg in patches:
        ang = math.radians(rot_deg)
        ca, sa = math.cos(ang), math.sin(ang)
        du = (u_g - u0) / max(half_u, 1e-4)
        dv = (v_g - v0) / max(half_v, 1e-4)
        ru = du * ca + dv * sa
        rv = -du * sa + dv * ca

        box = (np.abs(ru) <= 1.0) & (np.abs(rv) <= 1.0) & mask
        if not box.any():
            continue
        px[box, :3] = sky_color

        # Inner dark-blue circle
        r_circ = np.hypot(ru, rv)
        circ = (r_circ <= 0.44) & box
        px[circ, :3] = dark_blue

        # Dark hand-stitched dashes along circle border
        theta = np.arctan2(rv, ru)
        circ_ring = (np.abs(r_circ - 0.45) < 0.045) & (np.sin(theta * 14.0) > 0.1) & box
        px[circ_ring, :3] = stitch_color

        # Dark hand-stitched perpendicular ticks along all 4 square edges
        edge_x = (np.abs(np.abs(ru) - 0.90) < 0.07) & (np.abs(rv) <= 0.95) & (np.sin(rv * 22.0) > 0.25)
        edge_y = (np.abs(np.abs(rv) - 0.90) < 0.07) & (np.abs(ru) <= 0.95) & (np.sin(ru * 22.0) > 0.25)
        outer_rim = ((np.abs(ru) > 0.96) | (np.abs(rv) > 0.96)) & box
        px[(edge_x | edge_y | outer_rim) & box, :3] = stitch_color


def make_wano_fabric_texture():
    """Create 2048x2048 vermilion-red kimono fabric texture with sky-blue stitched circle patches."""
    size = 2048
    img = bpy.data.images.new("wano_kimono_fabric", size, size)
    px = np.ones((size, size, 4), dtype=np.float32)
    red_base = np.array(hex_srgb("#cc241d"), dtype=np.float32)
    px[..., :3] = red_base

    yy, xx = np.mgrid[0:size, 0:size]
    u = xx / float(size)
    v = yy / float(size)

    # Subtle woven kimono fabric fold shading
    weave = 0.95 + 0.05 * np.sin(u * 40.0 * math.pi) * np.cos(v * 24.0 * math.pi)
    px[..., :3] *= weave[..., None]

    # Place sky-blue stitched circle patches cleanly for:
    # - Skirt front-right lower shin (u~0.37, v~0.28)
    # - Skirt front-left mid-thigh (u~0.61, v~0.58)
    # - Skirt back-right & back-left (u~0.14, v~0.50 & u~0.86, v~0.35)
    # - Sleeve cuff patches (v~0.88..0.98)
    all_true = np.ones((size, size), dtype=bool)
    patches = [
        (0.36, 0.28, 0.075, 0.140, -6.0),
        (0.62, 0.58, 0.075, 0.140, 5.0),
        (0.14, 0.50, 0.075, 0.140, -4.0),
        (0.86, 0.36, 0.075, 0.140, 6.0),
        (0.25, 0.91, 0.100, 0.080, 0.0),
        (0.75, 0.91, 0.100, 0.080, 0.0),
    ]
    draw_wano_patch_on_array(px, u, v, all_true, patches)

    img.pixels[:] = px.ravel()
    img.update()
    return pack_as_jpeg(img)


def build_wano_yukata(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    main_mat = by_name["Object_6"].data.materials[0]

    # Flatten shorts fur hem & trim shorts below z=1.24 so ZERO shorts poke through kimono skirt sides!
    flatten_shorts_fur_cuff(by_name["Object_6"], body)
    trim_mesh_below_z(by_name["Object_6"], 1.24)
    o6 = by_name["Object_6"]
    mw6 = o6.matrix_world
    inv6 = mw6.inverted()
    for v in o6.data.vertices:
        wp = mw6 @ v.co
        if wp.z < 1.38:
            dx, dy = wp.x - body.cx, wp.y - (body.pelvis.y + 0.006)
            r = math.hypot(dx, dy)
            if r > 0.165:
                s = 0.165 / r
                wp.x = body.cx + dx * s
                wp.y = body.pelvis.y + 0.006 + dy * s
            v.co = inv6 @ wp

    # Tuck Object_31 & Object_32 lower hem cleanly inside the wrapped Obi sash (z < 1.58) so zero jagged flaps stick out!
    for o_name in ("Object_31", "Object_32"):
        ko = by_name[o_name]
        kmw = ko.matrix_world
        kinv = kmw.inverted()
        for v in ko.data.vertices:
            wp = kmw @ v.co
            if abs(wp.x - body.cx) < 0.28 and wp.z < 1.58:
                wp.z = max(1.38, wp.z)
                dx, dy = wp.x - body.cx, wp.y - (body.pelvis.y + 0.006)
                r = math.hypot(dx, dy)
                if r > 0.158:
                    s = 0.158 / r
                    wp.x = body.cx + dx * s
                    wp.y = body.pelvis.y + 0.006 + dy * s
                v.co = kinv @ wp

    # 1. Paint 2048x2048 Wano Luffytaro texture
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    shirt_m = poly_uv_mask([(by_name["Object_31"], None)], w, h, grow=3)
    shirt_ura_m = poly_uv_mask([(by_name["Object_32"], None)], w, h, grow=2)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.40)], w, h, grow=3)
    waist_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        1.38 <= (o.matrix_world @ p.center).z <= 1.60 and
        sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) >= 0.214
    ))], w, h, grow=3)
    tail_m = poly_uv_mask([(by_name["Object_33"], None)], w, h, grow=6)
    feet_m = poly_uv_mask([
        (by_name["Object_20"], lambda o, p: (o.matrix_world @ p.center).z < 0.32),
        (by_name["Object_29"], lambda o, p: (o.matrix_world @ p.center).z < 0.32),
    ], w, h, grow=3)

    # Protect Object_6 skin ONLY (v < 0.214 on Object_6 chest/abs), never the yellow waist sash!
    o6_skin_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        (o.matrix_world @ p.center).z > 1.44 and
        sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) < 0.214
    ))], w, h, grow=3)
    protect = poly_uv_mask([
        (by_name["Object_10"], None),
        (by_name["Object_12"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
    ], w, h, grow=4) | o6_skin_m

    # Clean Object_12 brown hat shadow to pure black hair
    hair_m = poly_uv_mask([(by_name["Object_12"], None)], w, h, grow=2) & ~poly_uv_mask([(by_name["Object_10"], None)], w, h, grow=3)
    px = recolor_region(px, hair_m, hex_srgb("#0d0e12"), keep_shading=0.8)

    # Vermilion-red kimono base on Object_31 & Object_32 (covering gold cardigan buttons completely!)
    vermilion = hex_srgb("#cc241d")
    px = recolor_region(px, shirt_m & ~protect, vermilion, keep_shading=0.85)
    px = recolor_region(px, shirt_ura_m & ~protect, hex_srgb("#a81c16"), keep_shading=0.75)

    # Crisp dark inner seam line along front lapel edge (NO white collar sticks!)
    front_edge_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (
        (o.matrix_world @ p.center).y < -0.045 and
        1.45 <= (o.matrix_world @ p.center).z <= 2.08 and
        abs((o.matrix_world @ p.center).x - body.cx) < 0.145
    ))], w, h, grow=1)
    seam_line = front_edge_m & edge_band(shirt_m, 4) & ~protect
    px = recolor_region(px, seam_line, hex_srgb("#3b0c09"), keep_shading=0.3)

    # Sky-blue stitched circle patches on Object_31 (right shoulder sleeve, left lower rib, and back!)
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    torso_patches = [
        # Right upper shoulder/sleeve (u~0.848, v~0.950)
        (0.848, 0.950, 0.036, 0.036, -8.0),
        # Left lower rib above obi (u~0.605, v~0.708)
        (0.605, 0.708, 0.040, 0.044, 8.0),
        # Back center-right shoulder blade (u~0.76, v~0.61)
        (0.760, 0.610, 0.048, 0.052, -6.0),
    ]
    draw_wano_patch_on_array(px, u_g, v_g, shirt_m & ~protect, torso_patches)

    # Dark charcoal shorts beneath skirt so nothing bright ever peeks
    px = recolor_region(px, shorts_m & ~protect, hex_srgb("#181920"), keep_shading=0.8)

    # Solid pleated royal purple (#6b21a8) on BOTH Object_33 AND the entire waist sash UV region (ZERO beige/tan/yellow!)
    royal_purple = hex_srgb("#6b21a8")
    waist_uv_box = (u_g > 0.72) & (v_g >= 0.190) & (v_g <= 0.300)
    tail_uv_box = (u_g >= 0.495) & (u_g <= 0.675) & (v_g <= 0.220)
    all_sash_m = (waist_m | waist_uv_box | tail_m | tail_uv_box) & ~protect
    px = recolor_region(px, all_sash_m, royal_purple, keep_shading=0.75)

    # Dark charcoal-black tabi socks on Object_20 & Object_29 feet/ankles
    px = recolor_region(px, feet_m & ~protect, hex_srgb("#1d1f24"), keep_shading=0.65)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    kimono_img = make_wano_fabric_texture()
    mats = {
        "kimono": make_tex_mat("Wano_Kimono_Fabric", kimono_img, roughness=0.62, specular=0.18),
        "hair": make_solid_mat("Wano_Hair", hex_linear("#121318"), roughness=0.78, specular=0.14),
        "white_cloth": make_solid_mat("Wano_White_Cloth", hex_linear("#f8fafc"), roughness=0.52),
        "purple_obi": make_solid_mat("Wano_Royal_Purple_Obi", hex_linear("#6b21a8"), roughness=0.54, specular=0.22),
        "gold": make_solid_mat("Wano_Gold", hex_linear("#eab308"), metallic=0.88, roughness=0.24),
        "lacquer_purple": make_solid_mat("Wano_Katana_Saya", hex_linear("#581c87"), metallic=0.12, roughness=0.20),
        "cream_cord": make_solid_mat("Wano_Cream_Cord", hex_linear("#d8ccb4"), roughness=0.58),
        "tabi_charcoal": make_solid_mat("Wano_Tabi_Charcoal", hex_linear("#1e2026"), roughness=0.68, specular=0.15),
        "geta_wood": make_solid_mat("Wano_Geta_Wood", hex_linear("#c89f62"), roughness=0.65, specular=0.20),
    }

    # 2. Spiky Hair + Samurai Topknot (Chonmage) + White Hair Tie + Back Straw Hat + White Cord with Bow
    attach_spiky_hair_and_clean_head(arm, by_name, body, mats["hair"])

    cx = body.cx
    # Samurai chonmage topknot slanted cleanly on crown
    knot_base = Vector((cx - 0.010, body.face.y + 0.045, 2.505))
    knot_parts = []
    # Crisp white hair tie band
    tie_pts = [knot_base + Vector((0, 0, z)) for z in (-0.012, 0.005, 0.022)]
    knot_parts.append(bm_to_object(tube_bm(tie_pts, [0.028, 0.024, 0.028], segments=14, cap=True), "Chonmage_Tie", mats["white_cloth"]))
    # Slanted rounded topknot hair bundle
    tail_pts = bezier_pts(
        knot_base + Vector((0, 0, 0.018)),
        knot_base + Vector((-0.022, 0.045, 0.095)),
        knot_base + Vector((-0.045, 0.110, 0.125)),
        10,
    )
    tail_rads = [0.022, 0.032, 0.040, 0.044, 0.043, 0.040, 0.036, 0.030, 0.022, 0.012]
    knot_parts.append(bm_to_object(tube_bm(tail_pts, tail_rads, segments=14, cap=True, rx_scale=1.15, ry_scale=0.85),
                                   "Chonmage_Bundle", mats["hair"]))
    topknot_obj = join_objects(knot_parts, "Wano_Samurai_Chonmage")
    subdivide_mesh(topknot_obj, levels=1)
    weight_by(topknot_obj, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})

    attach_back_straw_hat_and_cord(arm, by_name, body, main_mat, mats["white_cloth"], with_bow=True)

    # 3. Sculpted Wide Draping Kimono Sleeves (tamoto) textured with vermilion red + sky-blue stitched cuff patches
    for side in (1, -1):
        x_in = body.cx + side * (body.torso_half_w + 0.03)
        x_out = body.cx + side * (body.torso_half_w + 0.44)
        arm_y = body.l_shoulder.y
        arm_z = body.l_shoulder.z
        bm = bmesh.new()
        nx, nz = 12, 10
        grid = []
        for ix in range(nx):
            tx = ix / (nx - 1)
            x = x_in + (x_out - x_in) * tx
            # Wide draping rectangular kimono sleeve pocket dropping downward
            drop = 0.22 + 0.16 * math.sin(math.pi * (0.20 + 0.70 * tx))
            half_thick = 0.078 - 0.012 * tx
            row_f, row_b = [], []
            for iz in range(nz):
                tz = iz / (nz - 1)
                z = (arm_z + 0.052) - drop * tz
                bulge = half_thick * (0.76 + 0.36 * math.sin(math.pi * tz))
                row_f.append(bm.verts.new(Vector((x, arm_y - bulge, z))))
                row_b.append(bm.verts.new(Vector((x, arm_y + bulge, z))))
            grid.append((row_f, row_b))
        for ix in range(nx - 1):
            rf0, rb0 = grid[ix]
            rf1, rb1 = grid[ix + 1]
            for iz in range(nz - 1):
                bm.faces.new((rf0[iz], rf1[iz], rf1[iz + 1], rf0[iz + 1]))
                bm.faces.new((rb0[iz], rb0[iz + 1], rb1[iz + 1], rb1[iz]))
        for ix in range(nx - 1):
            rf0, rb0 = grid[ix]
            rf1, rb1 = grid[ix + 1]
            bm.faces.new((rf0[-1], rf1[-1], rb1[-1], rb0[-1]))
            bm.faces.new((rb0[0], rb1[0], rf1[0], rf0[0]))
        for iz in range(nz - 1):
            rf0, rb0 = grid[0]
            rf1, rb1 = grid[-1]
            bm.faces.new((rb0[iz], rf0[iz], rf0[iz + 1], rb0[iz + 1]))
            bm.faces.new((rf1[iz], rb1[iz], rb1[iz + 1], rf1[iz + 1]))

        uv = bm.loops.layers.uv.new()
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                tx = clamp01(abs(co.x - x_in) / max(abs(x_out - x_in), 1e-4))
                tz = clamp01((arm_z + 0.055 - co.z) / 0.38)
                # Map bottom cuff onto [0.15..0.85, 0.80..0.99] where sleeve cuff patches live, rest onto solid red!
                if tz > 0.65 and tx > 0.55:
                    u_val = (0.15 + 0.22 * (1.0 - tx)) if side < 0 else (0.63 + 0.22 * tx)
                    v_val = 0.82 + 0.16 * ((tz - 0.65) / 0.35)
                else:
                    u_val = 0.05 + 0.05 * tx
                    v_val = 0.05 + 0.15 * tz
                loop[uv].uv = (u_val, v_val)

        slv = bm_to_object(bm, f"Wano_Kimono_Sleeve_{'L' if side > 0 else 'R'}", mats["kimono"], uv_mode="keep")
        subdivide_mesh(slv, levels=1)
        upper_b = body.names["LArm_Upper" if side > 0 else "RArm_Upper"]
        fore_b = body.names["LArm_Fore" if side > 0 else "RArm_Fore"]
        chest_b = body.names["Body_Chest"]

        def ksleeve_w(co, _i, sx=side, u_b=upper_b, f_b=fore_b, c_b=chest_b):
            dist_sh = (co.x - (body.cx + sx * body.torso_half_w)) * sx
            t_arm = clamp01(dist_sh / 0.40)
            w_chest = max(0.0, 0.22 - t_arm) * 1.4
            w_fore = clamp01((t_arm - 0.50) / 0.50) * 0.78
            w_upper = max(0.05, 1.0 - w_chest - w_fore)
            return {c_b: w_chest, u_b: w_upper, f_b: w_fore}

        weight_by(slv, arm, ksleeve_w)

    # 4. Sculpted Flowing Red Kimono Lower Skirt Flaps (z ~ 0.64..1.38) with sky-blue stitched circle patches!
    bm_sk = bmesh.new()
    n_z = 14
    n_a = 36
    sk_rings = []
    z_top, z_bot = 1.38, 0.64
    for iz in range(n_z):
        tz = iz / (n_z - 1)  # 0 at top waist, 1 at bottom hem
        z = z_top - (z_top - z_bot) * tz
        rx = (0.192 if tz < 0.08 else 0.212) + 0.118 * (tz ** 0.85)
        ry = (0.160 if tz < 0.08 else 0.178) + 0.102 * (tz ** 0.85)
        ring = []
        for ia in range(n_a):
            ang = -math.pi + 2.0 * math.pi * ia / (n_a - 1)  # -pi at front, 0 at back, +pi at front
            if tz > 0.22:
                slit_w = 0.18 * ((tz - 0.22) / 0.78)
                ang = (-math.pi + slit_w) + 2.0 * (math.pi - slit_w) * (ia / (n_a - 1))
            pleat = 0.008 * math.sin(ang * 7.0) * tz
            x = cx + (rx + pleat) * math.sin(ang)
            y = body.pelvis.y + 0.010 + (ry + pleat) * math.cos(ang)
            ring.append(bm_sk.verts.new(Vector((x, y, z))))
        sk_rings.append(ring)

    for r0, r1 in zip(sk_rings, sk_rings[1:]):
        for ia in range(n_a - 1):
            bm_sk.faces.new((r0[ia], r1[ia], r1[ia + 1], r0[ia + 1]))

    # Give skirt clean subtle thickness on inner hem or double-sided? In glTF double-sided or solidify!
    # Adding a slight inward hem cuff / solidify gives clean shading from underneath too
    uv_sk = bm_sk.loops.layers.uv.new()
    for f in bm_sk.faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.x - cx, co.y - (body.pelvis.y + 0.010))  # 0 at back (+Y), +-pi at front (-Y)
            # Map u cleanly so front-right is ~0.35, front-left is ~0.62, back is ~0.12/0.88
            if ang >= 0:
                u_val = 0.88 - 0.36 * (ang / math.pi)
            else:
                u_val = 0.12 + 0.36 * (-ang / math.pi)
            v_val = 0.10 + 0.65 * clamp01((co.z - z_bot) / (z_top - z_bot))
            loop[uv_sk].uv = (u_val, v_val)

    skirt = bm_to_object(bm_sk, "Wano_Kimono_Skirt", mats["kimono"], uv_mode="keep")
    # Solidify thin 0.008m inward so inner skirt lining is visible without backface culling
    sol = skirt.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.008
    sol.offset = -1.0
    bpy.context.view_layer.objects.active = skirt
    bpy.ops.object.select_all(action="DESELECT")
    skirt.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sol.name)
    subdivide_mesh(skirt, levels=1)

    def skirt_w(co, _i):
        tz = clamp01((1.38 - co.z) / 0.74)
        w_pelvis = max(0.08, 1.0 - tz * 1.15)
        # Smooth left/right thigh split across center X
        side_t = clamp01((co.x - cx + 0.08) / 0.16)  # 0 = R (-X), 1 = L (+X)
        w_leg_total = 1.0 - w_pelvis
        w_l = w_leg_total * side_t
        w_r = w_leg_total * (1.0 - side_t)
        calf_frac = clamp01((tz - 0.55) / 0.45) * 0.45
        return {
            body.names["Body_Pelvis"]: w_pelvis,
            body.names["LLeg_Thigh"]: w_l * (1.0 - calf_frac),
            body.names["LLeg_Calf"]: w_l * calf_frac,
            body.names["RLeg_Thigh"]: w_r * (1.0 - calf_frac),
            body.names["RLeg_Calf"]: w_r * calf_frac,
        }

    weight_by(skirt, arm, skirt_w)

    # 5. Tuck Object_33 cleanly inside the obi & wrap crisp purple pleated Obi sash belt (z ~ 1.32..1.48, Body_Pelvis_05)
    o33 = by_name["Object_33"]
    mw33 = o33.matrix_world
    inv33 = mw33.inverted()
    for v in o33.data.vertices:
        wp = mw33 @ v.co
        # Pull lower dangling tail & outer corners smoothly inside the wrapped Obi so ZERO weird corner triangles stick out!
        wp.z = max(1.335, min(1.465, wp.z))
        dx, dy = wp.x - cx, wp.y - (body.pelvis.y + 0.005)
        r = math.hypot(dx, dy)
        if r > 0.155:
            s = 0.155 / r
            wp.x = cx + dx * s
            wp.y = body.pelvis.y + 0.005 + dy * s
        v.co = inv33 @ wp

    bm_obi = bmesh.new()
    n_a_o, n_z_o = 36, 14
    obi_rings = []
    for iz in range(n_z_o):
        tz = iz / (n_z_o - 1)
        z = 1.345 + 0.195 * tz
        pleat = 0.0045 * math.sin(tz * math.pi * 8.0)
        taper = 1.0 - 0.03 * (abs(tz - 0.5) * 2.0) ** 2
        ring = []
        for ia in range(n_a_o):
            ang = 2 * math.pi * ia / n_a_o
            rx = (0.212 + pleat) * taper
            ry = (0.178 + pleat) * taper
            ring.append(bm_obi.verts.new(Vector((cx + rx * math.cos(ang), body.pelvis.y + 0.006 + ry * math.sin(ang), z))))
        obi_rings.append(ring)
    for r0, r1 in zip(obi_rings, obi_rings[1:]):
        for ia in range(n_a_o):
            ia2 = (ia + 1) % n_a_o
            bm_obi.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    obi_obj = bm_to_object(bm_obi, "Wano_Pleated_Obi", mats["purple_obi"])
    subdivide_mesh(obi_obj, levels=1)
    weight_by(obi_obj, arm, lambda co, _i: {body.names["Body_Pelvis"]: 1.0})

    # 6. Detailed Nidai Kitetsu Katana tucked diagonally into left waist obi (Body_Pelvis_05)
    kat_parts = []
    hip = Vector((cx + 0.135, body.pelvis.y - 0.135, 1.40))
    # Hilt points diagonally forward-up-right across belly (-X, -Y, +Z); scabbard extends down-back-left (+X, +Y, -Z)
    axis_fwd = Vector((-0.66, -0.48, 0.58)).normalized()
    hilt_end = hip + axis_fwd * 0.34
    tsuba_pos = hip + axis_fwd * 0.08
    saya_mid = hip - axis_fwd * 0.36 + Vector((0.02, 0.02, -0.04))
    saya_tip = hip - axis_fwd * 0.78 + Vector((0.04, 0.04, -0.02))

    saya_pts = bezier_pts(tsuba_pos, saya_mid, saya_tip, 14)
    saya_rads = [0.021 - 0.004 * (i / 13.0) for i in range(14)]
    kat_parts.append(bm_to_object(tube_bm(saya_pts, saya_rads, segments=12, cap=True, rx_scale=0.72, ry_scale=1.28),
                                  "Nidai_Saya", mats["lacquer_purple"]))
    kat_parts.append(bm_to_object(tube_bm(saya_pts[-3:], [0.020, 0.019, 0.017], segments=12, cap=True, rx_scale=0.75, ry_scale=1.3),
                                  "Nidai_Kojiri", mats["gold"]))
    kat_parts.append(bm_to_object(tube_bm(saya_pts[1:5], [0.025] * 4, segments=12, cap=True, rx_scale=0.78, ry_scale=1.35),
                                  "Nidai_Sageo", mats["purple_obi"]))

    # Ornate golden 4-lobed clover tsuba
    tsuba_bm = bmesh.new()
    for lx, ly in ((0.032, 0), (-0.032, 0), (0, 0.032), (0, -0.032), (0, 0)):
        bmesh.ops.create_icosphere(tsuba_bm, subdivisions=2, radius=0.026, matrix=Matrix.Translation(Vector((lx, ly, 0))))
    for v in tsuba_bm.verts:
        v.co.z *= 0.22
    rot_k = axis_fwd.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(tsuba_bm, matrix=Matrix.Translation(tsuba_pos) @ rot_k, verts=tsuba_bm.verts)
    kat_parts.append(bm_to_object(tsuba_bm, "Nidai_Tsuba", mats["gold"]))

    # Purple hilt (tsuka) + diamond wrap bands + gold pommel
    hilt_pts = bezier_pts(tsuba_pos, (tsuba_pos + hilt_end) * 0.5, hilt_end, 8)
    kat_parts.append(bm_to_object(tube_bm(hilt_pts, [0.019] * 8, segments=12, cap=True, rx_scale=0.72, ry_scale=1.22),
                                  "Nidai_Tsuka", mats["lacquer_purple"]))
    for k in range(1, 6):
        p = tsuba_pos.lerp(hilt_end, k / 6.0)
        kat_parts.append(bm_to_object(tube_bm([p - axis_fwd * 0.008, p + axis_fwd * 0.008], [0.021, 0.021], segments=10, cap=True, rx_scale=0.75, ry_scale=1.26),
                                      f"Nidai_Wrap_{k}", mats["cream_cord"]))
    kat_parts.append(bm_to_object(tube_bm([hilt_end - axis_fwd * 0.018, hilt_end + axis_fwd * 0.012], [0.022, 0.018], segments=12, cap=True, rx_scale=0.75, ry_scale=1.25),
                                  "Nidai_Kashira", mats["gold"]))

    katana = join_objects(kat_parts, "Nidai_Kitetsu")
    subdivide_mesh(katana, levels=1)
    weight_by(katana, arm, lambda co, _i: {body.names["Body_Pelvis"]: 1.0})

    # 7. Dark Charcoal Tabi Socks (z=0.068..0.72 tucked cleanly inside skirt!) + Japanese Wooden Geta Sandals grounded at z = 0
    for leg_name, calf_x_ref in (("Object_20", body.l_knee.x), ("Object_29", body.r_knee.x)):
        trim_mesh_below_z(by_name[leg_name], 0.45)
        lo = by_name[leg_name]
        lmw = lo.matrix_world
        linv = lmw.inverted()
        for v in lo.data.vertices:
            wp = lmw @ v.co
            if wp.z < 0.72:
                wp.x = calf_x_ref + (wp.x - calf_x_ref) * 0.72
                wp.y = 0.052 + (wp.y - 0.052) * 0.72
                v.co = linv @ wp

    for side, calf_x, calf_b, heel_b, toe_b in (
        (1, body.l_knee.x, body.names["LLeg_Calf"], body.names["LFoot_Heel"], body.names["LFoot_Toe"]),
        (-1, body.r_knee.x, body.names["RLeg_Calf"], body.names["RFoot_Heel"], body.names["RFoot_Toe"]),
    ):
        foot_parts = []
        # Dark charcoal tabi sock wrapping ankle/calf cleanly from z=0.72 down onto geta footbed (z=0.068)
        bm_tabi = bmesh.new()
        t_levels = [
            (0.068, -0.055, 0.056, 0.135),
            (0.095, -0.052, 0.058, 0.138),
            (0.130, -0.022, 0.055, 0.105),
            (0.180, 0.036, 0.052, 0.064),
            (0.320, 0.056, 0.054, 0.058),
            (0.500, 0.052, 0.068, 0.070),
            (0.720, 0.048, 0.078, 0.078),
        ]
        t_rings = []
        for z, yc, rx, ry in t_levels:
            ring = []
            for ia in range(20):
                ang = 2 * math.pi * ia / 20
                ring.append(bm_tabi.verts.new(Vector((calf_x + rx * math.cos(ang), yc + ry * math.sin(ang), z))))
            t_rings.append(ring)
        for r0, r1 in zip(t_rings, t_rings[1:]):
            for ia in range(20):
                ia2 = (ia + 1) % 20
                bm_tabi.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
        bm_tabi.faces.new(list(reversed(t_rings[0])))
        bm_tabi.faces.new(t_rings[-1])
        foot_parts.append(bm_to_object(bm_tabi, f"Wano_Tabi_{side}", mats["tabi_charcoal"]))

        # Wooden geta sandal platform (dai) + twin transverse wooden teeth (ha) grounded at z=0.000
        dai_bm = bmesh.new()
        bmesh.ops.create_cube(dai_bm, size=1.0)
        for v in dai_bm.verts:
            v.co = Vector((calf_x + v.co.x * 0.128, -0.048 + v.co.y * 0.280, 0.056 + v.co.z * 0.030))
        bmesh.ops.bevel(dai_bm, geom=list(dai_bm.edges), offset=0.006, segments=2, affect="EDGES")
        foot_parts.append(bm_to_object(dai_bm, f"Geta_Dai_{side}", mats["geta_wood"]))

        for y_ha, nm in ((-0.120, "Front"), (0.040, "Back")):
            ha_bm = bmesh.new()
            bmesh.ops.create_cube(ha_bm, size=1.0)
            for v in ha_bm.verts:
                v.co = Vector((calf_x + v.co.x * 0.118, y_ha + v.co.y * 0.036, 0.021 + v.co.z * 0.042))
            foot_parts.append(bm_to_object(ha_bm, f"Geta_Ha_{nm}_{side}", mats["geta_wood"]))

        # Dark Y-shaped cloth thong straps (hanao)
        for s_x in (-1, 1):
            strap_pts = bezier_pts(
                Vector((calf_x, -0.155, 0.072)),
                Vector((calf_x + s_x * 0.032, -0.105, 0.128)),
                Vector((calf_x + s_x * 0.056, -0.025, 0.072)),
                8,
            )
            foot_parts.append(bm_to_object(tube_bm(strap_pts, [0.011] * 8, segments=8, cap=True, rx_scale=1.2, ry_scale=0.65),
                                           f"Geta_Hanao_{side}_{s_x}", mats["tabi_charcoal"]))

        geta_obj = join_objects(foot_parts, f"Wano_Tabi_Geta_{'L' if side > 0 else 'R'}")
        subdivide_mesh(geta_obj, levels=1)

        def foot_w(co, _i, cb=calf_b, hb=heel_b, tb=toe_b):
            f_toe = clamp01((-0.07 - co.y) / 0.10) * clamp01((0.14 - co.z) / 0.10)
            f_calf = clamp01((co.z - 0.16) / 0.12)
            f_heel = max(0.0, 1.0 - f_toe - f_calf)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        weight_by(geta_obj, arm, foot_w)

    # Smooth subdivide base body & garments
    for name in ("Object_6", "Object_31", "Object_32", "Object_33", "Object_12",
                 "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29"):
        subdivide_mesh(by_name.get(name), levels=1)


# ---------------------------------------------------------------- rendering & export

def render_workbench_previews(arm, out_dir, outfit_name):
    os.makedirs(out_dir, exist_ok=True)
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    h = mx.z - mn.z

    cam = bpy.data.objects.new("PreviewCam", bpy.data.cameras.new("PreviewCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.24

    bpy.ops.mesh.primitive_plane_add(size=h * 3, location=((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, 0))
    floor = bpy.context.active_object
    floor.data.materials.append(bpy.data.materials.new("PreviewFloor"))
    floor.data.materials[0].diffuse_color = (0.48, 0.54, 0.60, 1.0)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x = 420
    sc.render.resolution_y = 540
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"

    arm.animation_data_create()
    for view, (vx, vy) in (("front", (0, -1)), ("back", (0, 1))):
        for prefix in ("idle", "run", "attack", "skill"):
            if view == "back" and prefix != "idle":
                continue
            act = next((a for a in bpy.data.actions if a.name.startswith(prefix)), None)
            if not act:
                continue
            arm.animation_data.action = act
            sc.frame_set(int(sum(act.frame_range) / 2))
            cam.location = ((mn.x + mx.x) / 2 + vx * 10, (mn.y + mx.y) / 2 + vy * 10, h * 0.50)
            cam.rotation_euler = (math.radians(90), 0, 0 if vy < 0 else math.pi)
            sc.render.filepath = os.path.join(out_dir, f"{outfit_name}.{view}.{prefix}.png")
            bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(floor, do_unlink=True)
    print(f"[canon_b] previews saved for {outfit_name} -> {out_dir}")


def export_outfit(arm, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    tot_v, tot_p = 0, 0
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent == arm:
            o.select_set(True)
            tot_v += len(o.data.vertices)
            tot_p += len(o.data.polygons)

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="AUTO",
        export_jpeg_quality=88,
    )
    fsize = os.path.getsize(out_path)
    print(f"[canon_b] exported {out_path}: verts={tot_v}, polys={tot_p}, size={fsize/1024/1024:.2f} MB")


BUILDERS = {
    "egghead_astro": build_egghead_astro,
    "wano_yukata": build_wano_yukata,
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--outfit", required=True, choices=list(BUILDERS.keys()) + ["all"])
    ap.add_argument("--preview", help="Directory for Workbench previews")
    args = ap.parse_args(argv)

    targets = list(BUILDERS.keys()) if args.outfit == "all" else [args.outfit]
    for name in targets:
        arm, meshes, img, body = load_base()
        img.name = f"luffy_{name}_v3_tex"
        BUILDERS[name](arm, meshes, img, body)
        out_path = os.path.join(ROOT_DIR, OUT_FILES[name])
        export_outfit(arm, out_path)
        if args.preview:
            render_workbench_previews(arm, args.preview, name)


if __name__ == "__main__":
    main()
