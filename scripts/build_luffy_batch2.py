"""Build 4 high-detail anime Luffy Batch 2 outfits on top of luffy_post_ts.glb.

Outfits:
  - wano_yukata        -> public/models/outfits/luffy_wano_yukata_v2.glb
  - onigashima_cape    -> public/models/outfits/luffy_onigashima_cape_v2.glb
  - egghead_astro      -> public/models/outfits/luffy_egghead_astro_v2.glb
  - strong_world_suit  -> public/models/outfits/luffy_strong_world_suit_v2.glb

Usage:
  blender -b --python scripts/build_luffy_batch2.py -- --outfit all --preview /tmp/luffy_v2_previews --portraits public/assets/portraits/outfits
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
CAPE_GLB = os.path.join(ROOT_DIR, "public/models/outfits/luffy_onigashima_cape.glb")

OUT_FILES = {
    "wano_yukata": "public/models/outfits/luffy_wano_yukata_v2.glb",
    "onigashima_cape": "public/models/outfits/luffy_onigashima_cape_v2.glb",
    "egghead_astro": "public/models/outfits/luffy_egghead_astro_v2.glb",
    "strong_world_suit": "public/models/outfits/luffy_strong_world_suit_v2.glb",
}

PORTRAIT_NAMES = {
    "wano_yukata": "skin_luffy_luffytaro_yukata_v2.jpg",
    "onigashima_cape": "skin_luffy_onigashima_cape_v2.jpg",
    "egghead_astro": "skin_luffy_egghead_astro_v2.jpg",
    "strong_world_suit": "skin_luffy_enies_captain_v2.jpg",
}

PORTRAIT_GRADIENTS = {
    "wano_yukata": ((0.58, 0.14, 0.08), (0.18, 0.06, 0.24)),       # Vermilion -> Wano Royal Purple
    "onigashima_cape": ((0.46, 0.05, 0.07), (0.08, 0.04, 0.12)),   # Yonko Crimson -> Obsidian Midnight
    "egghead_astro": ((0.06, 0.28, 0.44), (0.28, 0.07, 0.16)),     # Future Cyan -> SSG Crimson
    "strong_world_suit": ((0.38, 0.06, 0.08), (0.05, 0.06, 0.09)), # Mafia Crimson -> Noir Black
}


# ---------------------------------------------------------------- helpers & math

def clamp01(x):
    return max(0.0, min(1.0, x))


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
    shade = np.clip(lum / max(ref, 1e-3), 0.28, 1.55)
    shade = 1.0 + (shade - 1.0) * keep_shading
    out = px.copy()
    col = np.array(target_rgb, dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0.0, 1.0)
    return out


def poly_uv_mask(obj_preds, w, h, grow=4):
    """Rasterize UV triangles matching (obj, predicate(obj, poly)) into a boolean (h, w) mask."""
    out = np.zeros((h, w), dtype=bool)
    for o, pred in obj_preds:
        if o is None:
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


def dilate_mask(mask, r):
    m = mask.copy()
    for _ in range(r):
        n = m.copy()
        n[1:, :] |= m[:-1, :]
        n[:-1, :] |= m[1:, :]
        n[:, 1:] |= m[:, :-1]
        n[:, :-1] |= m[:, 1:]
        m = n
    return m


# ---------------------------------------------------------------- materials

def make_solid_mat(name, color, metallic=0.0, roughness=0.45, specular=0.35, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def make_tex_mat(name, img, metallic=0.0, roughness=0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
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
            "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Palm",
            "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Palm",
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

        self.cx = (self.l_shoulder.x + self.r_shoulder.x) / 2.0
        self.torso_half_w = abs(self.l_shoulder.x - self.r_shoulder.x) / 2.0

        head_objs = [o for o in meshes if o.name in ("Object_10", "Object_12")]
        pts = [o.matrix_world @ v.co for o in head_objs for v in o.data.vertices]
        self.head_min = Vector([min(p[i] for p in pts) for i in range(3)])
        self.head_max = Vector([max(p[i] for p in pts) for i in range(3)])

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


def import_bandai_coat(arm, main_mat):
    """Import real Bandai coat_pl_luffy_atta01_0 (Object_7) with all 24 coat_* bone weights intact."""
    before_objs = set(bpy.data.objects)
    before_imgs = set(bpy.data.images)
    before_mats = set(bpy.data.materials)
    before_acts = set(bpy.data.actions)

    bpy.ops.import_scene.gltf(filepath=CAPE_GLB)
    coat = None
    for o in list(bpy.data.objects):
        if o in before_objs:
            continue
        if o.type == "MESH" and o.name.startswith("Object_7"):
            coat = o
        elif o.name.startswith("Object_7"):
            pass
    if coat is None:
        # Fallback: find largest poly mesh among new objects that has c_coat_01 vertex group
        for o in bpy.data.objects:
            if o not in before_objs and o.type == "MESH" and "c_coat_01_011" in o.vertex_groups:
                coat = o
                break
    if coat is None:
        raise RuntimeError("Could not find coat mesh Object_7 in luffy_onigashima_cape.glb")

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

    coat.name = "Bandai_Yonko_Coat"
    coat.parent = arm
    coat.matrix_parent_inverse = Matrix.Identity(4)
    coat.matrix_basis = Matrix.Identity(4)
    for mod in list(coat.modifiers):
        if mod.type == "ARMATURE":
            mod.object = arm
    coat.data.materials.clear()
    coat.data.materials.append(main_mat)
    for p in coat.data.polygons:
        p.use_smooth = True
    return coat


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
    uv = bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min(v.z for v in verts)
    zmax = max(v.z for v in verts)
    cx = sum(v.x for v in verts) / max(len(verts), 1)
    cy = sum(v.y for v in verts) / max(len(verts), 1)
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


# ---------------------------------------------------------------- shared anatomical pieces

def build_hair_crown(body, arm, mats, topknot=False):
    """Build smooth spiky anime black hair dome covering head crown when straw hat is removed."""
    # Tuck hidden forehead skull cap of Object_10 (>2.385, above eyebrows) cleanly inside hair_crown
    face_obj = bpy.data.objects.get("Object_10")
    if face_obj is not None:
        fmw = face_obj.matrix_world
        finv = fmw.inverted()
        for v in face_obj.data.vertices:
            wp = fmw @ v.co
            if wp.z > 2.385:
                v.co = finv @ (wp + Vector((0.0, 0.065, -0.028)))

    cx = body.cx
    cy = body.face.y + 0.025
    cz = 2.345

    parts = []
    # Main rounded dome matching Object_12 inner contour & fully covering Object_10 top skull rim
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x * 0.148, v.co.y * 0.165, v.co.z * 0.142
        # Tuck lower front cleanly behind eyes/face, while keeping upper hairline (>=2.39) full
        if y < -0.02 and z < 0.03:
            y *= 0.45
        elif y < -0.03 and z >= 0.03:
            y -= 0.012
        v.co = Vector((cx + x, cy + y, cz + 0.012 + z))
    crown = bm_to_object(bm, "hair_crown", mats["hair"], uv_mode="box")
    parts.append(crown)

    # Smooth anime hair locks sweeping down & around crown seamlessly into Object_12
    locks = [
        # (base_offset, mid_offset, tip_offset, r_base)
        ((0.00, 0.00, 0.125), (0.01, -0.07, 0.145), (0.02, -0.145, 0.075), 0.048),
        ((0.055, 0.00, 0.115), (0.095, -0.06, 0.125), (0.120, -0.115, 0.055), 0.044),
        ((-0.055, 0.00, 0.115), (-0.095, -0.06, 0.125), (-0.120, -0.115, 0.055), 0.044),
        ((0.045, 0.075, 0.095), (0.10, 0.125, 0.085), (0.125, 0.140, 0.010), 0.046),
        ((-0.045, 0.075, 0.095), (-0.10, 0.125, 0.085), (-0.125, 0.140, 0.010), 0.046),
        ((0.00, 0.095, 0.085), (0.00, 0.155, 0.055), (0.00, 0.150, -0.035), 0.052),
        ((0.085, 0.04, 0.070), (0.138, 0.06, 0.035), (0.145, 0.05, -0.035), 0.042),
        ((-0.085, 0.04, 0.070), (-0.138, 0.06, 0.035), (-0.145, 0.05, -0.035), 0.042),
    ]
    for idx, (b_off, m_off, t_off, rb) in enumerate(locks):
        p0 = Vector((cx, cy, cz)) + Vector(b_off)
        p1 = Vector((cx, cy, cz)) + Vector(m_off)
        p2 = Vector((cx, cy, cz)) + Vector(t_off)
        pts = bezier_pts(p0, p1, p2, 7)
        rads = [rb * (1.0 - 0.72 * (i / 6.0)) for i in range(7)]
        sbm = tube_bm(pts, rads, segments=10, cap=True, rx_scale=1.25, ry_scale=0.65)
        parts.append(bm_to_object(sbm, f"hair_lock_{idx}", mats["hair"], uv_mode="cyl"))

    if topknot:
        # Samurai chonmage topknot tied cleanly at crown-back
        knot_base = Vector((cx, cy + 0.045, cz + 0.120))
        ring_pts = [knot_base + Vector((0, 0, z)) for z in (-0.010, 0.008, 0.025)]
        ring_bm = tube_bm(ring_pts, [0.030, 0.024, 0.028], segments=14, cap=True)
        parts.append(bm_to_object(ring_bm, "topknot_tie", mats["white_cloth"], uv_mode="cyl"))
        tail_pts = bezier_pts(
            knot_base + Vector((0, 0, 0.020)),
            knot_base + Vector((0, 0.055, 0.095)),
            knot_base + Vector((0, 0.135, 0.055)),
            10,
        )
        tail_rads = [0.022, 0.032, 0.042, 0.045, 0.043, 0.038, 0.030, 0.022, 0.013, 0.004]
        tbm = tube_bm(tail_pts, tail_rads, segments=12, cap=True, rx_scale=1.25, ry_scale=0.72)
        parts.append(bm_to_object(tbm, "topknot_tail", mats["hair"], uv_mode="cyl"))

    hair_obj = join_objects(parts, "Anime_Hair_Crown")
    subdivide_mesh(hair_obj, levels=1)
    weight_by(hair_obj, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})
    return hair_obj


def build_back_straw_hat(orig_hat, body, arm, mats):
    """Reposition a scaled copy of the real Straw Hat onto Luffy's upper back with smooth red neck cord."""
    hat = orig_hat.copy()
    hat.data = orig_hat.data.copy()
    hat.name = "Back_Straw_Hat"
    bpy.context.scene.collection.objects.link(hat)

    mw = hat.matrix_world.copy()
    hat.parent = None
    for mod in list(hat.modifiers):
        hat.modifiers.remove(mod)
    hat.vertex_groups.clear()
    hat.matrix_world = Matrix.Identity(4)

    pts = [mw @ v.co for v in hat.data.vertices]
    center = sum(pts, Vector()) / len(pts)
    rot = Euler((math.radians(82), math.radians(6), math.radians(-8)), "XYZ").to_matrix()
    target = Vector((body.cx + 0.005, body.back_y + 0.105, 1.885))
    for v in hat.data.vertices:
        p = (mw @ v.co) - center
        p *= 0.84
        v.co = target + (rot @ p)

    # Merge seam doubles before subdividing so no tear triangles appear
    bm = bmesh.new()
    bm.from_mesh(hat.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hat.data)
    bm.free()

    weight_by(hat, arm, lambda co, _i: {body.names["Body_Chest"]: 1.0})
    subdivide_mesh(hat, levels=1)

    # Smooth red neck cord hugging back of neck/shoulders neatly to hat rim
    cx = body.cx
    l_pts = bezier_pts(
        Vector((cx, body.back_y + 0.03, 2.09)),
        Vector((cx + 0.075, body.back_y + 0.04, 2.07)),
        target + Vector((0.055, -0.03, 0.11)),
        7,
    )
    r_pts = bezier_pts(
        Vector((cx, body.back_y + 0.03, 2.09)),
        Vector((cx - 0.075, body.back_y + 0.04, 2.07)),
        target + Vector((-0.055, -0.03, 0.11)),
        7,
    )
    cord_pts = list(reversed(r_pts)) + l_pts[1:]
    cord_bm = tube_bm(cord_pts, [0.006] * len(cord_pts), segments=8, cap=True)
    cord = bm_to_object(cord_bm, "Straw_Hat_Cord", mats["red_cord"], uv_mode="cyl")
    weight_by(cord, arm, lambda co, _i: {body.names["Body_Chest"]: 1.0})
    return hat, cord


def trim_mesh_below_z(obj, z_cut):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    mw = obj.matrix_world
    drop = [v for v in bm.verts if (mw @ v.co).z < z_cut]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


def build_torso_sheath(body, meshes, arm, mat, z_min=1.34, z_max=2.12, offset=0.014,
                       collar_h=0.0, front_open=False, open_half_w=0.065, v_neck=False,
                       shoulder_flare=0.0, back_collar_push=0.0):
    """Build a smooth tailored torso garment (tunic/dress shirt/vest) wrapping chest & belly cleanly."""
    cx = body.cx
    cy = body.chest.y + 0.02
    n_z = 22
    n_a = 32
    bm = bmesh.new()

    torso_src = bpy.data.objects["Object_6"]
    src_pts = [torso_src.matrix_world @ v.co for v in torso_src.data.vertices]
    torso_pts = [p for p in src_pts if z_min - 0.12 <= p.z <= z_max + 0.12]

    rings = []
    for iz in range(n_z):
        tz = iz / (n_z - 1)
        z = z_min + (z_max - z_min) * tz
        ring = []
        for ia in range(n_a):
            ang = 2 * math.pi * ia / n_a - math.pi / 2  # 0 at front (-Y)
            dx = math.sin(ang)
            dy = -math.cos(ang)
            nearby = [p for p in torso_pts if abs(p.z - z) < 0.085]
            if nearby:
                best_r = 0.11
                for p in nearby:
                    vx, vy = p.x - cx, p.y - cy
                    proj = vx * dx + vy * dy
                    perp = abs(vx * (-dy) + vy * dx)
                    if proj > 0 and perp < 0.065:
                        if proj > best_r:
                            best_r = proj
                r = best_r + offset
            else:
                r = 0.13 + offset
            if tz > 0.88:
                t_top = (tz - 0.88) / 0.12
                r = r * (1.0 - 0.36 * t_top)
            x_extra = shoulder_flare * abs(dx) * clamp01((tz - 0.65) / 0.25) * clamp01((1.0 - tz) / 0.12)
            y_back = back_collar_push * clamp01((tz - 0.50) / 0.28) * clamp01(dy)
            p = Vector((cx + dx * (r + x_extra), cy + dy * r + y_back, z))
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for r0, r1 in zip(rings, rings[1:]):
        for ia in range(n_a):
            ia2 = (ia + 1) % n_a
            f_pts = (r0[ia], r0[ia2], r1[ia2], r1[ia])
            if front_open:
                c = sum((v.co for v in f_pts), Vector()) / 4.0
                if v_neck:
                    # Tailored double-breasted vest: closed below z=1.74, narrow V opening above
                    if c.y < cy - 0.02 and c.z > 1.74:
                        t_v = clamp01((c.z - 1.74) / (z_max - 1.74))
                        if abs(c.x - cx) < open_half_w * (0.25 + 0.85 * t_v):
                            continue
                else:
                    if c.y < cy - 0.02 and abs(c.x - cx) < open_half_w * (0.6 + 0.5 * (c.z - z_min) / (z_max - z_min)):
                        continue
            bm.faces.new(f_pts)

    if collar_h > 0:
        top_ring = rings[-1]
        c_ring1 = []
        c_ring2 = []
        for ia, v in enumerate(top_ring):
            ang = 2 * math.pi * ia / n_a - math.pi / 2
            dx = math.sin(ang)
            dy = -math.cos(ang)
            # High popped collar around back & sides, slightly lower at front V
            front_dip = 0.45 if dy < -0.35 else 1.0
            h1 = collar_h * 0.5 * front_dip
            h2 = collar_h * front_dip
            flare = 0.016
            c_ring1.append(bm.verts.new(v.co + Vector((dx * flare * 0.5, dy * flare * 0.5, h1))))
            c_ring2.append(bm.verts.new(v.co + Vector((dx * flare, dy * flare, h2))))
        for r0, r1 in ((top_ring, c_ring1), (c_ring1, c_ring2)):
            for ia in range(n_a):
                ia2 = (ia + 1) % n_a
                f_pts = (r0[ia], r0[ia2], r1[ia2], r1[ia])
                c = sum((v.co for v in f_pts), Vector()) / 4.0
                if c.y < cy - 0.02 and abs(c.x - cx) < 0.032:
                    continue
                bm.faces.new(f_pts)

    # Give thin solid shell look? No, closed clean mesh with backface/front UV works great in GLB
    # Add UVs mapped neatly: u = front-centered (0.5 at front -Y), v = z normalized
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.x - cx, -(co.y - cy))  # 0 at front (-Y), +-pi at back
            u_val = 0.5 + ang / (2 * math.pi)
            v_val = clamp01((co.z - z_min) / max(z_max + collar_h - z_min, 1e-4))
            loop[uv].uv = (u_val, v_val)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Torso_Sheath")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("Torso_Sheath", me)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True

    src_list = [bpy.data.objects.get(n) for n in ("Object_6", "Object_31") if bpy.data.objects.get(n) is not None]
    kdtree_transfer_weights(src_list, obj, arm, k=4)
    return obj


# ---------------------------------------------------------------- OUTFIT 1: WANO YUKATA

def build_wano_yukata(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    # Remove head straw hat & yellow waist tail
    orig_hat = by_name["Object_11"]
    bpy.data.objects.remove(by_name["Object_33"], do_unlink=True)

    # 1. Paint 2048x2048 Wano Luffytaro Yukata texture
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    shirt_m = poly_uv_mask([(by_name["Object_31"], None), (by_name["Object_32"], None)], w, h, grow=3)
    shirt_ura_m = poly_uv_mask([(by_name["Object_32"], None)], w, h, grow=2)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.43)], w, h, grow=3)
    waist_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: 1.43 <= (o.matrix_world @ p.center).z <= 1.59)], w, h, grow=3)
    feet_m = poly_uv_mask([
        (by_name["Object_20"], lambda o, p: (o.matrix_world @ p.center).z < 0.25),
        (by_name["Object_29"], lambda o, p: (o.matrix_world @ p.center).z < 0.25),
    ], w, h, grow=2)
    protect = poly_uv_mask([
        (by_name["Object_10"], None),
        (by_name["Object_12"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
        (by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z > 1.60),
    ], w, h, grow=4)
    # Remove brown straw-hat-shadow tint from Object_12 hair when straw hat is off head
    hair_m = poly_uv_mask([(by_name["Object_12"], None)], w, h, grow=2) & ~poly_uv_mask([(by_name["Object_10"], None)], w, h, grow=3)
    px = recolor_region(px, hair_m, (0.04, 0.04, 0.05), keep_shading=0.8)

    # Vermilion-red yukata with golden-cream traditional Japanese cloud/wave motifs
    shirt_m = shirt_m & ~protect
    px = recolor_region(px, shirt_m, (0.86, 0.15, 0.08), keep_shading=0.88)

    # Paint crisp golden-cream wave/cloud crest pattern across shirt_m
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)
    v = yy / float(h)
    # Traditional seigaiha / cloud crest arcs
    cell_u = (u * 14.0) % 1.0 - 0.5
    cell_v = (v * 14.0) % 1.0 - 0.5
    r_arc = np.hypot(cell_u, cell_v)
    crest = ((np.abs(r_arc - 0.36) < 0.032) | (np.abs(r_arc - 0.22) < 0.025)) & ((np.sin(u * 28.0) * np.cos(v * 28.0)) > -0.25)
    crest_m = shirt_m & ~shirt_ura_m & crest
    px[crest_m, :3] = np.clip(px[crest_m, :3] * 0.22 + np.array([0.96, 0.84, 0.52]) * 0.78, 0, 1)

    # Crisp snow-white folded inner collar trim painted directly onto Object_31 inner front lapel UV!
    lapel_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (
        abs((o.matrix_world @ p.center).x - body.cx) < 0.165 and (o.matrix_world @ p.center).y < 0.02
    ))], w, h, grow=4) & ~protect
    px = recolor_region(px, lapel_m, (0.96, 0.95, 0.93), keep_shading=0.5)

    # Vermilion-red yukata lining on inner back/hem
    px = recolor_region(px, shirt_ura_m & ~protect, (0.80, 0.13, 0.08), keep_shading=0.7)

    # Deep indigo-navy shorts (replace blue & white fur hem)
    px = recolor_region(px, shorts_m & ~protect, (0.07, 0.11, 0.27), keep_shading=0.85)
    # Recolor ONLY waist-sash UV band (v in [0.255, 0.355]) on Object_6 to royal purple (chest/abs/hands protected!)
    hh, ss, vv = rgb_to_hsv(px[..., :3])
    waist_sash_uv = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        1.35 <= (o.matrix_world @ p.center).z <= 1.60 and
        0.255 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.355
    ))], w, h, grow=4)
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    yellow_obj6 = (u_g > 0.72) & (v_g >= 0.260) & (v_g <= 0.355) & (hh > 0.08) & (hh < 0.22) & (ss > 0.28) & (vv > 0.30)
    px = recolor_region(px, (waist_sash_uv | yellow_obj6) & ~protect, (0.35, 0.09, 0.54), keep_shading=0.88)

    # Tabi socks (white) + crimson zori straps + golden woven straw sole using exact UV islands!
    hh, ss, vv = rgb_to_hsv(px[..., :3])
    sole_m = poly_uv_mask([
        (by_name["Object_20"], lambda o, p: (o.matrix_world @ p.center).z < 0.03 and
         sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) > 0.70),
        (by_name["Object_29"], lambda o, p: (o.matrix_world @ p.center).z < 0.03 and
         sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) > 0.70),
    ], w, h, grow=2)
    sandal_strap = feet_m & ~sole_m & (vv < 0.28)
    tabi_sock = feet_m & ~sole_m & ~sandal_strap & (v < 0.135)
    px = recolor_region(px, tabi_sock, (0.95, 0.95, 0.96), keep_shading=0.75)
    px = recolor_region(px, sandal_strap, (0.82, 0.10, 0.08), keep_shading=0.7)
    px = recolor_region(px, sole_m, (0.80, 0.64, 0.30), keep_shading=0.85)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    main_mat = by_name["Object_6"].data.materials[0]
    mats = {
        "hair": make_solid_mat("Wano_Hair", (0.010, 0.010, 0.014), roughness=0.78),
        "white_cloth": make_solid_mat("Wano_White_Trim", (0.95, 0.94, 0.91), roughness=0.55),
        "purple_obi": make_solid_mat("Wano_Purple_Obi", (0.24, 0.04, 0.38), roughness=0.52),
        "gold": make_solid_mat("Wano_Gold", (0.92, 0.72, 0.20), metallic=0.88, roughness=0.24),
        "lacquer_purple": make_solid_mat("Wano_Katana_Saya", (0.22, 0.03, 0.36), metallic=0.12, roughness=0.18),
        "cream_cord": make_solid_mat("Wano_Cream_Cord", (0.92, 0.87, 0.74), roughness=0.60),
        "red_cord": make_solid_mat("Wano_Red_Cord", (0.72, 0.04, 0.04), roughness=0.55),
    }

    # 2. Back straw hat + red neck cord, then remove head hat
    build_back_straw_hat(orig_hat, body, arm, mats)
    bpy.data.objects.remove(orig_hat, do_unlink=True)

    # 3. Hair crown + samurai topknot (chonmage)
    build_hair_crown(body, arm, mats, topknot=True)

    # 4. Sculpted billowing kimono sleeves (tamoto) hanging cleanly from arms
    sleeve_objs = []
    for side in (1, -1):
        # x spans from shoulder_x outward to elbow+
        x_in = body.cx + side * (body.torso_half_w + 0.04)
        x_out = body.cx + side * (body.torso_half_w + 0.42)
        arm_y = body.l_shoulder.y
        arm_z = body.l_shoulder.z
        bm = bmesh.new()
        nx, nz = 10, 8
        grid = []
        for ix in range(nx):
            tx = ix / (nx - 1)
            x = x_in + (x_out - x_in) * tx
            # Kimono sleeve drops further down near elbow/forearm!
            drop = 0.16 + 0.20 * math.sin(math.pi * (0.25 + 0.65 * tx))
            half_thick = 0.072 - 0.014 * tx
            row_f, row_b = [], []
            for iz in range(nz):
                tz = iz / (nz - 1)
                z = (arm_z + 0.045) - drop * tz
                # Rounded billowing curve in Y
                bulge = half_thick * (0.72 + 0.40 * math.sin(math.pi * tz))
                row_f.append(bm.verts.new(Vector((x, arm_y - bulge, z))))
                row_b.append(bm.verts.new(Vector((x, arm_y + bulge, z))))
            grid.append((row_f, row_b))
        for ix in range(nx - 1):
            rf0, rb0 = grid[ix]
            rf1, rb1 = grid[ix + 1]
            for iz in range(nz - 1):
                bm.faces.new((rf0[iz], rf1[iz], rf1[iz + 1], rf0[iz + 1]))
                bm.faces.new((rb0[iz], rb0[iz + 1], rb1[iz + 1], rb1[iz]))
        # Close bottom hem & inner edge, leave outer cuff slightly open/rounded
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

        # Map UVs cleanly onto the vermilion-red yukata shirt region of main atlas!
        uv = bm.loops.layers.uv.new()
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                tx = clamp01(abs(co.x - x_in) / max(abs(x_out - x_in), 1e-4))
                tz = clamp01((arm_z + 0.05 - co.z) / 0.36)
                # Map onto shirt body UV island [0.64..0.94, 0.54..0.76]
                loop[uv].uv = (0.64 + 0.30 * tx, 0.54 + 0.22 * (1.0 - tz))
        obj = bm_to_object(bm, f"Yukata_Sleeve_{'L' if side > 0 else 'R'}", main_mat)
        subdivide_mesh(obj, levels=1)
        # Weight cleanly along arm chain
        upper_b = body.names["LArm_Upper" if side > 0 else "RArm_Upper"]
        fore_b = body.names["LArm_Fore" if side > 0 else "RArm_Fore"]
        chest_b = body.names["Body_Chest"]
        def sleeve_w(co, _i, sx=side, u_b=upper_b, f_b=fore_b, c_b=chest_b):
            dist_sh = (co.x - (body.cx + sx * body.torso_half_w)) * sx
            t_arm = clamp01(dist_sh / 0.38)
            w_chest = max(0.0, 0.25 - t_arm) * 1.4
            w_fore = clamp01((t_arm - 0.55) / 0.45) * 0.75
            w_upper = max(0.05, 1.0 - w_chest - w_fore)
            return {c_b: w_chest, u_b: w_upper, f_b: w_fore}
        weight_by(obj, arm, sleeve_w)
        sleeve_objs.append(obj)

    # 5. Thick Royal-Purple & Gold Obi Waist Sash wrapping cleanly around waist (collar painted cleanly in 2048px tex!)
    cx = body.cx
    obi_parts = []
    bm = bmesh.new()
    n_a, n_z = 36, 12
    rings = []
    for iz in range(n_z):
        tz = iz / (n_z - 1)
        z = 1.37 + 0.21 * tz
        pleat = 0.005 * math.sin(tz * math.pi * 6)
        taper = 1.0 - 0.04 * (abs(tz - 0.5) * 2.0) ** 3
        ring = []
        for ia in range(n_a):
            ang = 2 * math.pi * ia / n_a
            rx = (0.188 + pleat + 0.006 * math.cos(ang * 2)) * taper
            ry = (0.158 + pleat) * taper
            ring.append(bm.verts.new(Vector((cx + rx * math.cos(ang), body.pelvis.y + 0.006 + ry * math.sin(ang), z))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for ia in range(n_a):
            ia2 = (ia + 1) % n_a
            bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    obi_main = bm_to_object(bm, "Wano_Obi_Wrap", mats["purple_obi"])
    subdivide_mesh(obi_main, levels=1)
    obi_parts.append(obi_main)

    for z_band, r_band, m_key, nm in (
        (1.574, 0.007, "gold", "Obi_Trim_Top"),
        (1.376, 0.007, "gold", "Obi_Trim_Bot"),
    ):
        pts = [Vector((cx + 0.190 * math.cos(2 * math.pi * i / 32), body.pelvis.y + 0.006 + 0.160 * math.sin(2 * math.pi * i / 32), z_band)) for i in range(33)]
        tbm = tube_bm(pts, [r_band] * len(pts), segments=8, cap=False)
        obi_parts.append(bm_to_object(tbm, nm, mats[m_key]))

    knot_bm = bmesh.new()
    bmesh.ops.create_icosphere(knot_bm, subdivisions=2, radius=0.056, matrix=Matrix.Translation(Vector((cx - 0.04, body.back_y + 0.075, 1.47))))
    for v in knot_bm.verts:
        v.co.y = body.back_y + 0.075 + (v.co.y - (body.back_y + 0.075)) * 0.55
    obi_parts.append(bm_to_object(knot_bm, "Obi_Back_Knot", mats["purple_obi"]))
    for s_off in (-0.035, 0.035):
        tail_pts = bezier_pts(
            Vector((cx - 0.04 + s_off, body.back_y + 0.08, 1.44)),
            Vector((cx - 0.04 + s_off * 1.6, body.back_y + 0.13, 1.28)),
            Vector((cx - 0.04 + s_off * 2.0, body.back_y + 0.12, 1.12)),
            8,
        )
        tbm = tube_bm(tail_pts, [0.028] * len(tail_pts), segments=8, cap=True, rx_scale=1.3, ry_scale=0.35)
        obi_parts.append(bm_to_object(tbm, "Obi_Tail", mats["purple_obi"]))

    obi_obj = join_objects(obi_parts, "Wano_Obi_Sash")
    kdtree_transfer_weights([by_name["Object_6"]], obi_obj, arm)

    # 7. Signature Nidai Kitetsu Katana cleanly outside left waist (Body_Pelvis_05)
    kat_parts = []
    hip = Vector((cx + 0.215, body.pelvis.y - 0.015, 1.44))
    axis_fwd = Vector((0.18, -0.84, 0.51)).normalized()
    hilt_end = hip + axis_fwd * 0.34
    tsuba_pos = hip + axis_fwd * 0.12
    saya_mid = hip - axis_fwd * 0.36 + Vector((0.02, 0.02, -0.045))
    saya_tip = hip - axis_fwd * 0.80 + Vector((0.04, 0.02, -0.015))

    # Scabbard (saya) curved gently
    saya_pts = bezier_pts(tsuba_pos, saya_mid, saya_tip, 14)
    saya_rads = [0.022 - 0.004 * (i / 13.0) for i in range(14)]
    kat_parts.append(bm_to_object(tube_bm(saya_pts, saya_rads, segments=12, cap=True, rx_scale=0.72, ry_scale=1.28),
                                  "Nidai_Saya", mats["lacquer_purple"]))
    # Gold kojiri cap at scabbard tip
    koj_pts = saya_pts[-3:]
    kat_parts.append(bm_to_object(tube_bm(koj_pts, [0.021, 0.020, 0.018], segments=12, cap=True, rx_scale=0.75, ry_scale=1.3),
                                  "Nidai_Kojiri", mats["gold"]))
    # Cream sageo cord wrap near upper scabbard
    sageo_pts = saya_pts[1:5]
    kat_parts.append(bm_to_object(tube_bm(sageo_pts, [0.026] * len(sageo_pts), segments=12, cap=True, rx_scale=0.78, ry_scale=1.35),
                                  "Nidai_Sageo", mats["cream_cord"]))

    # Ornate golden 4-lobed clover tsuba
    tsuba_bm = bmesh.new()
    for lx, ly in ((0.032, 0), (-0.032, 0), (0, 0.032), (0, -0.032), (0, 0)):
        bmesh.ops.create_icosphere(tsuba_bm, subdivisions=2, radius=0.026, matrix=Matrix.Translation(Vector((lx, ly, 0))))
    for v in tsuba_bm.verts:
        v.co.z *= 0.22
    rot_k = axis_fwd.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(tsuba_bm, matrix=Matrix.Translation(tsuba_pos) @ rot_k, verts=tsuba_bm.verts)
    kat_parts.append(bm_to_object(tsuba_bm, "Nidai_Tsuba", mats["gold"]))

    # Purple hilt (tsuka) + cream diamond ito wrap + gold pommel (kashira)
    hilt_pts = bezier_pts(tsuba_pos, (tsuba_pos + hilt_end) * 0.5, hilt_end, 8)
    kat_parts.append(bm_to_object(tube_bm(hilt_pts, [0.019] * 8, segments=12, cap=True, rx_scale=0.72, ry_scale=1.22),
                                  "Nidai_Tsuka", mats["lacquer_purple"]))
    # Diamond wrap bands along hilt
    for k in range(1, 6):
        p = tsuba_pos.lerp(hilt_end, k / 6.0)
        kat_parts.append(bm_to_object(tube_bm([p - axis_fwd * 0.009, p + axis_fwd * 0.009], [0.021, 0.021], segments=10, cap=True, rx_scale=0.75, ry_scale=1.26),
                                      f"Nidai_Wrap_{k}", mats["cream_cord"]))
    kat_parts.append(bm_to_object(tube_bm([hilt_end - axis_fwd * 0.018, hilt_end + axis_fwd * 0.012], [0.022, 0.018], segments=12, cap=True, rx_scale=0.75, ry_scale=1.25),
                                  "Nidai_Kashira", mats["gold"]))

    katana = join_objects(kat_parts, "Nidai_Kitetsu")
    subdivide_mesh(katana, levels=1)
    weight_by(katana, arm, lambda co, _i: {body.names["Body_Pelvis"]: 1.0})

    # Smooth subdivide base body & garments
    for name in ("Object_6", "Object_31", "Object_32", "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29", "Object_12"):
        subdivide_mesh(by_name.get(name), levels=1)


# ---------------------------------------------------------------- OUTFIT 2: ONIGASHIMA CAPE

def build_onigashima_cape(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    main_mat = by_name["Object_6"].data.materials[0]

    # 1. Import real Bandai animated coat_pl_luffy_atta01_0 (Object_7) with all 24 coat_* bones!
    coat = import_bandai_coat(arm, main_mat)

    # 2. Paint 2048x2048 Obsidian Black Emperor Coat + Crimson Lining + Gold Trim + Scarlet Shirt + Purple/Gold Sash
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    # Classify Object_7 UV regions cleanly!
    # Interior lining island: u=[0.008,0.115], v=[0.507,0.762] + inner collar u=[0.005,0.058], v=[0.77,0.87]
    coat_int_m = poly_uv_mask([(coat, lambda o, p: (
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.122 and
         0.50 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.772)
        or
        (sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.058 and
         0.772 < sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.872)
    ))], w, h, grow=3)

    # Cuffs island: u=[0.008,0.050], v=[0.875,0.905]
    coat_cuff_m = poly_uv_mask([(coat, lambda o, p: (
        sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.052 and
        0.873 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.908
    ))], w, h, grow=3)

    coat_all_m = poly_uv_mask([(coat, None)], w, h, grow=3)
    coat_ext_m = coat_all_m & ~coat_int_m & ~coat_cuff_m

    shirt_m = poly_uv_mask([(by_name["Object_31"], None)], w, h, grow=3)
    shirt_ura_m = poly_uv_mask([(by_name["Object_32"], None)], w, h, grow=2)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.43)], w, h, grow=3)
    waist_m = poly_uv_mask([
        (by_name["Object_6"], lambda o, p: 1.43 <= (o.matrix_world @ p.center).z <= 1.59),
        (by_name["Object_33"], None),
    ], w, h, grow=3)
    protect = poly_uv_mask([
        (by_name["Object_10"], None), (by_name["Object_12"], None), (by_name["Object_11"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
        (by_name["Object_20"], None), (by_name["Object_29"], None),
        (by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z > 1.60),
    ], w, h, grow=4)

    # Coat exterior: obsidian midnight-black with crisp fabric fold contrast
    px = recolor_region(px, coat_ext_m & ~protect, (0.045, 0.048, 0.065), keep_shading=0.95)
    # Coat interior lining: vivid deep crimson silk
    px = recolor_region(px, coat_int_m & ~protect, (0.58, 0.04, 0.06), keep_shading=0.85)
    # Coat cuffs & lapel trim: crisp metallic gold!
    px = recolor_region(px, coat_cuff_m & ~protect, (0.94, 0.75, 0.22), keep_shading=0.75)
    # Also add a crisp gold border band along the coat exterior edge touching interior
    coat_lapel_gold = edge_band(coat_ext_m, 10) & ~coat_cuff_m & ~protect
    px = recolor_region(px, coat_lapel_gold, (0.92, 0.72, 0.20), keep_shading=0.4)

    # Cardigan: bright scarlet red (identify gold buttons purely by UV coords u<0.57 so zero dark blotches!)
    hh, ss, vv = rgb_to_hsv(px[..., :3])
    gold_btns_m = poly_uv_mask([(by_name["Object_31"], lambda o, p: (
        sum(o.data.uv_layers.active.data[i].uv.x for i in p.loop_indices) / len(p.loop_indices) < 0.57
    ))], w, h, grow=3)
    px = recolor_region(px, (shirt_m & ~gold_btns_m) & ~protect, (0.82, 0.08, 0.08), keep_shading=0.9)
    px = recolor_region(px, shirt_ura_m & ~protect, (0.52, 0.05, 0.06), keep_shading=0.8)

    # Shorts: jet-black keeping snow-white fur cuffs!
    fur_cuff = shorts_m & (ss < 0.18) & (vv > 0.65)
    px = recolor_region(px, (shorts_m & ~fur_cuff) & ~protect, (0.055, 0.058, 0.075), keep_shading=0.85)
    px = recolor_region(px, fur_cuff & ~protect, (0.96, 0.96, 0.98), keep_shading=0.7)

    # Recolor ONLY waist-sash UV band (v in [0.255, 0.355]) on Object_6 + full Object_33 to royal purple!
    waist_sash_uv = poly_uv_mask([(by_name["Object_6"], lambda o, p: (
        1.35 <= (o.matrix_world @ p.center).z <= 1.60 and
        0.255 <= sum(o.data.uv_layers.active.data[i].uv.y for i in p.loop_indices) / len(p.loop_indices) <= 0.355
    ))], w, h, grow=4)
    yy, xx = np.mgrid[0:h, 0:w]
    u_g, v_g = xx / float(w), yy / float(h)
    yellow_obj6 = (u_g > 0.72) & (v_g >= 0.260) & (v_g <= 0.355) & (hh > 0.08) & (hh < 0.22) & (ss > 0.28) & (vv > 0.30)
    tail_m = poly_uv_mask([(by_name["Object_33"], None)], w, h, grow=3)
    px = recolor_region(px, (waist_sash_uv | yellow_obj6) & ~protect, (0.36, 0.08, 0.54), keep_shading=0.88)
    px = recolor_region(px, tail_m & ~protect, (0.36, 0.08, 0.54), keep_shading=0.90)
    sash_gold = edge_band(tail_m, 7) & ~protect
    px = recolor_region(px, sash_gold, (0.94, 0.74, 0.22), keep_shading=0.45)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    gold_mat = make_solid_mat("Onigashima_Gold", (0.85, 0.58, 0.10), metallic=0.88, roughness=0.28)
    purple_sash_mat = make_solid_mat("Onigashima_Purple_Sash", (0.22, 0.03, 0.36), roughness=0.55, specular=0.25)

    # Smooth royal-purple & gold waist sash wrap cleanly covering waist
    cx = body.cx
    sash_parts = []
    sbm = bmesh.new()
    s_rings = []
    for iz in range(8):
        tz = iz / 7.0
        z = 1.40 + 0.175 * tz
        ring = []
        for ia in range(32):
            ang = 2 * math.pi * ia / 32
            ring.append(sbm.verts.new(Vector((cx + 0.194 * math.cos(ang), body.pelvis.y + 0.004 + 0.166 * math.sin(ang), z))))
        s_rings.append(ring)
    for r0, r1 in zip(s_rings, s_rings[1:]):
        for ia in range(32):
            ia2 = (ia + 1) % 32
            sbm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    sash_parts.append(bm_to_object(sbm, "Onigashima_Sash_Wrap", purple_sash_mat))
    for z_rim in (1.572, 1.404):
        pts = [Vector((cx + 0.196 * math.cos(2 * math.pi * i / 32), body.pelvis.y + 0.004 + 0.168 * math.sin(2 * math.pi * i / 32), z_rim)) for i in range(33)]
        sash_parts.append(bm_to_object(tube_bm(pts, [0.006] * len(pts), segments=8, cap=False), f"Sash_Gold_{z_rim}", gold_mat))
    sash_obj = join_objects(sash_parts, "Onigashima_Waist_Sash")
    subdivide_mesh(sash_obj, levels=1)
    kdtree_transfer_weights([by_name["Object_6"]], sash_obj, arm, k=4)

    # 3. Sculpted Metallic Gold Shoulder Epaulettes + Fringed Cords + Twin Gold Chest Clasp Chains
    coat_inv = coat.matrix_world.inverted()
    down_local = (coat_inv.to_3x3() @ Vector((0, 0, -1))).normalized()
    for side in (1, -1):
        probe = Vector((cx + side * 0.285, 0.04, 2.35))
        hit, loc, _n, _i = coat.ray_cast(coat_inv @ probe, down_local)
        surf = (coat.matrix_world @ loc) if hit else Vector((cx + side * 0.285, 0.04, 2.04))
        sh_x, sh_y, sh_z = surf.x, surf.y, surf.z + 0.008

        ebm = bmesh.new()
        bmesh.ops.create_icosphere(ebm, subdivisions=2, radius=1.0)
        for v in ebm.verts:
            v.co = Vector((sh_x + v.co.x * 0.075, sh_y + v.co.y * 0.058, sh_z + v.co.z * 0.016))
        ep_obj = bm_to_object(ebm, f"Epaulette_{'L' if side > 0 else 'R'}", gold_mat)

        fringe_parts = [ep_obj]
        for fi in range(7):
            ft = (fi / 6.0) * 2.0 - 1.0
            fp0 = Vector((sh_x + side * 0.068, sh_y + ft * 0.046, sh_z))
            fp1 = fp0 + Vector((side * 0.020, 0.0, -0.044))
            fbm = tube_bm([fp0, fp1], [0.007, 0.005], segments=8, cap=True)
            fringe_parts.append(bm_to_object(fbm, f"Fringe_{side}_{fi}", gold_mat))
        ep_full = join_objects(fringe_parts, f"Onigashima_Epaulette_{'L' if side > 0 else 'R'}")
        kdtree_transfer_weights([coat], ep_full, arm, k=3)

        clasp_pos = Vector((cx + side * 0.142, -0.088, 1.985))
        cbm = bmesh.new()
        bmesh.ops.create_icosphere(cbm, subdivisions=2, radius=0.018, matrix=Matrix.Translation(clasp_pos))
        for v in cbm.verts:
            v.co.y = clasp_pos.y + (v.co.y - clasp_pos.y) * 0.45
        clasp = bm_to_object(cbm, f"Coat_Clasp_{'L' if side > 0 else 'R'}", gold_mat)
        kdtree_transfer_weights([coat], clasp, arm, k=3)

    chain_parts = []
    for z_off, sag in ((1.985, 0.055), (1.945, 0.092)):
        pts = bezier_pts(
            Vector((cx - 0.142, -0.090, z_off)),
            Vector((cx, -0.114, z_off - sag)),
            Vector((cx + 0.142, -0.090, z_off)),
            16,
        )
        rads = [0.0075 + 0.0018 * math.sin(i * math.pi) for i in range(len(pts))]
        chain_parts.append(bm_to_object(tube_bm(pts, rads, segments=10, cap=True), f"Chain_{z_off}", gold_mat))
    chain = join_objects(chain_parts, "Onigashima_Chest_Chains")
    kdtree_transfer_weights([coat], chain, arm, k=4)

    # Smooth subdivide coat & body meshes (~18k-22k quads / ~36k tris)
    subdivide_mesh(coat, levels=1)
    subdivide_mesh(by_name.get("Object_31"), levels=2)
    for name in ("Object_6", "Object_32", "Object_33", "Object_11", "Object_12",
                 "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29"):
        subdivide_mesh(by_name.get(name), levels=1)


# ---------------------------------------------------------------- OUTFIT 3: EGGHEAD ASTRO

def make_egghead_tunic_texture():
    """Create crisp 2048x2048 Vegapunk SSG Jumpsuit texture with yellow racing stripes & SSG badge."""
    size = 2048
    img = bpy.data.images.new("egghead_tunic_tex", size, size)
    px = np.ones((size, size, 4), dtype=np.float32)
    # Rich crimson-orange futuristic fabric base
    px[..., :3] = (0.88, 0.21, 0.07)

    yy, xx = np.mgrid[0:size, 0:size]
    u = xx / float(size)
    v = yy / float(size)

    # Subtle horizontal tech seam shading
    seam = 0.96 + 0.04 * np.sin(v * 24.0 * math.pi)
    px[..., :3] *= seam[..., None]

    # Dark charcoal shoulder armor yoke (top v > 0.72)
    yoke = (v > 0.74) & (v < 0.88)
    px[yoke, :3] = (0.12, 0.13, 0.16)

    # Bright golden-yellow diagonal racing stripes on torso sides & chest
    stripe1 = np.abs((u - 0.5) - (v - 0.5) * 0.35 - 0.13) < 0.022
    stripe2 = np.abs((u - 0.5) + (v - 0.5) * 0.35 + 0.13) < 0.022
    stripes = (stripe1 | stripe2) & (v > 0.10) & (v < 0.76)
    px[stripes, :3] = (0.98, 0.80, 0.10)

    # Waist belt accent band at bottom (v < 0.10)
    px[v < 0.09, :3] = (0.08, 0.09, 0.12)
    px[(v >= 0.085) & (v < 0.105), :3] = (0.12, 0.86, 0.98)  # cyan tech line

    # Popped tech collar trim (v > 0.88)
    px[v > 0.88, :3] = (0.92, 0.24, 0.08)
    px[v > 0.96, :3] = (0.98, 0.80, 0.10)

    # Center metallic silver zipper line at front (u ~ 0.50)
    zip_m = (np.abs(u - 0.50) < 0.011) & (v > 0.09) & (v < 0.89)
    px[zip_m, :3] = (0.78, 0.82, 0.86)
    # Zipper teeth notches
    teeth = (np.abs(u - 0.50) < 0.006) & ((yy // 12) % 2 == 0) & zip_m
    px[teeth, :3] = (0.35, 0.38, 0.42)

    # Crisp "SSG" futuristic badge on left chest (u ~ 0.56..0.63, v ~ 0.56..0.67)
    badge_bg = (u >= 0.545) & (u <= 0.635) & (v >= 0.555) & (v <= 0.665)
    badge_rim = badge_bg & ((u < 0.552) | (u > 0.628) | (v < 0.562) | (v > 0.658))
    px[badge_bg, :3] = (0.08, 0.10, 0.15)
    px[badge_rim, :3] = (0.98, 0.80, 0.10)

    # Draw crisp pixel-block "S S G" letters inside badge!
    def draw_glyph(grid, gx0, gy0, gw, gh):
        rows = len(grid)
        cols = len(grid[0])
        m = np.zeros((size, size), dtype=bool)
        for r_idx, row_str in enumerate(grid):
            for c_idx, ch in enumerate(row_str):
                if ch == "#":
                    u0 = gx0 + (c_idx / cols) * gw
                    u1 = gx0 + ((c_idx + 1) / cols) * gw
                    v1 = gy0 + ((rows - r_idx) / rows) * gh
                    v0 = gy0 + ((rows - r_idx - 1) / rows) * gh
                    m |= (u >= u0) & (u <= u1) & (v >= v0) & (v <= v1)
        return m

    S_GLYPH = ["#####", "#....", "#####", "....#", "#####"]
    G_GLYPH = ["#####", "#....", "#.###", "#...#", "#####"]
    letters = (
        draw_glyph(S_GLYPH, 0.556, 0.580, 0.020, 0.060)
        | draw_glyph(S_GLYPH, 0.580, 0.580, 0.020, 0.060)
        | draw_glyph(G_GLYPH, 0.604, 0.580, 0.021, 0.060)
    )
    px[letters, :3] = (0.99, 0.85, 0.15)

    img.pixels[:] = px.ravel()
    img.update()
    return pack_as_jpeg(img)


def build_egghead_astro(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    orig_hat = by_name["Object_11"]
    bpy.data.objects.remove(by_name["Object_32"], do_unlink=True)
    bpy.data.objects.remove(by_name["Object_33"], do_unlink=True)

    # 1. Paint main 2048x2048 atlas: crimson-orange sleeves with yellow stripes, sleek black tech shorts
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    shirt_m = poly_uv_mask([(by_name["Object_31"], None)], w, h, grow=3)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.43)], w, h, grow=3)
    waist_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: 1.43 <= (o.matrix_world @ p.center).z <= 1.59)], w, h, grow=3)
    protect = poly_uv_mask([
        (by_name["Object_10"], None),
        (by_name["Object_12"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
        (by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z > 1.60),
    ], w, h, grow=4)
    # Remove brown straw-hat-shadow tint from Object_12 hair when straw hat is off head
    hair_m = poly_uv_mask([(by_name["Object_12"], None)], w, h, grow=2) & ~poly_uv_mask([(by_name["Object_10"], None)], w, h, grow=3)
    px = recolor_region(px, hair_m, (0.04, 0.04, 0.05), keep_shading=0.8)

    px = recolor_region(px, shirt_m & ~protect, (0.88, 0.21, 0.07), keep_shading=0.85)
    # Golden-yellow stripe band on sleeves (u in [0.85, 0.96], v > 0.85)
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w)
    v = yy / float(h)
    sleeve_stripe = shirt_m & (v > 0.83) & (np.abs(u - 0.90) < 0.025)
    px[sleeve_stripe, :3] = (0.98, 0.80, 0.10)

    # Sleek jet-black tech shorts with cyan/yellow hem stripe (replacing fur cuff!)
    hh, ss, vv = rgb_to_hsv(px[..., :3])
    hem_cuff = shorts_m & (ss < 0.18) & (vv > 0.65)
    px = recolor_region(px, (shorts_m & ~hem_cuff) & ~protect, (0.05, 0.06, 0.085), keep_shading=0.85)
    px = recolor_region(px, hem_cuff & ~protect, (0.12, 0.85, 0.98), keep_shading=0.5)
    px = recolor_region(px, waist_m & ~protect, (0.06, 0.07, 0.10), keep_shading=0.8)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    tunic_img = make_egghead_tunic_texture()
    mats = {
        "tunic": make_tex_mat("Egghead_Tunic", tunic_img, roughness=0.42),
        "hair": make_solid_mat("Egghead_Hair", (0.010, 0.010, 0.014), roughness=0.78),
        "red_cord": make_solid_mat("Egghead_Hat_Cord", (0.72, 0.04, 0.04), roughness=0.55),
        "boot_white": make_solid_mat("Egghead_Boot_White", (0.94, 0.96, 0.99), metallic=0.18, roughness=0.26),
        "boot_crimson": make_solid_mat("Egghead_Boot_Crimson", (0.85, 0.14, 0.10), roughness=0.35),
        "boot_magenta": make_solid_mat("Egghead_Boot_Magenta", (0.86, 0.12, 0.56), roughness=0.32),
        "cyan_glow": make_solid_mat("Egghead_Cyan_Glow", (0.15, 0.92, 1.0), emission=(0.15, 0.92, 1.0), emission_strength=2.2, roughness=0.2),
        "yellow_glow": make_solid_mat("Egghead_Yellow_Glow", (1.0, 0.82, 0.12), emission=(1.0, 0.82, 0.12), emission_strength=1.5, roughness=0.25),
        "metal_dark": make_solid_mat("Egghead_Metal_Dark", (0.03, 0.035, 0.045), metallic=0.75, roughness=0.28),
        "silver": make_solid_mat("Egghead_Silver", (0.82, 0.85, 0.90), metallic=0.90, roughness=0.20),
        "holo_visor": make_solid_mat("Egghead_Holo_Visor", (0.18, 0.92, 1.0), emission=(0.15, 0.90, 1.0), emission_strength=1.6, roughness=0.1, alpha=0.45),
    }

    # 2. Trim Object_31 torso center & lower flaps, keeping shoulder sleeve roots (>= 0.74*half_w) so zero shoulder gap!
    vest = by_name["Object_31"]
    mw = vest.matrix_world
    bm = bmesh.new()
    bm.from_mesh(vest.data)
    drop_torso = [
        f for f in bm.faces
        if abs((mw @ f.calc_center_median()).x - body.cx) < body.torso_half_w * 0.74
        or (mw @ f.calc_center_median()).z < 1.80
    ]
    if drop_torso:
        bmesh.ops.delete(bm, geom=drop_torso, context="FACES")
    bm.to_mesh(vest.data)
    bm.free()

    tunic = build_torso_sheath(body, meshes, arm, mats["tunic"], z_min=1.39, z_max=2.12, offset=0.017,
                               collar_h=0.075, front_open=False, shoulder_flare=0.042, back_collar_push=0.032)
    subdivide_mesh(tunic, levels=1)

    # Metallic zipper pull tab & futuristic belt buckle
    cx = body.cx
    belt_parts = []
    b_pts = [Vector((cx + 0.184 * math.cos(2 * math.pi * i / 32), body.pelvis.y + 0.010 + 0.154 * math.sin(2 * math.pi * i / 32), 1.40)) for i in range(33)]
    belt_parts.append(bm_to_object(tube_bm(b_pts, [0.022] * len(b_pts), segments=8, cap=False, rx_scale=0.6, ry_scale=1.2), "Tech_Belt", mats["metal_dark"]))
    bk_bm = bmesh.new()
    bmesh.ops.create_cube(bk_bm, size=1.0)
    for v in bk_bm.verts:
        v.co = Vector((cx + v.co.x * 0.095, body.pelvis.y - 0.142 + v.co.y * 0.025, 1.40 + v.co.z * 0.060))
    belt_parts.append(bm_to_object(bk_bm, "Tech_Buckle", mats["silver"]))
    bk_core = bmesh.new()
    bmesh.ops.create_icosphere(bk_core, subdivisions=2, radius=0.020, matrix=Matrix.Translation(Vector((cx, body.pelvis.y - 0.156, 1.40))))
    belt_parts.append(bm_to_object(bk_core, "Tech_Buckle_Glow", mats["cyan_glow"]))
    belt_obj = join_objects(belt_parts, "Egghead_Tech_Belt")
    kdtree_transfer_weights([by_name["Object_6"]], belt_obj, arm)

    # Glowing yellow cyber wrist cuffs on both forearms
    for side, wrist_pos, elbow_pos, bname in (
        (1, body.l_wrist, body.l_elbow, body.names["LArm_Fore"]),
        (-1, body.r_wrist, body.r_elbow, body.names["RArm_Fore"]),
    ):
        c_dir = (wrist_pos - elbow_pos).normalized()
        p0 = wrist_pos - c_dir * 0.075
        p1 = wrist_pos - c_dir * 0.015
        cbm = tube_bm([p0, (p0 + p1) * 0.5, p1], [0.052, 0.056, 0.052], segments=16, cap=True)
        cuff = bm_to_object(cbm, f"Egghead_WristCuff_{'L' if side > 0 else 'R'}", mats["yellow_glow"])
        weight_by(cuff, arm, lambda co, _i, b=bname: {b: 1.0})

    # 3. Back straw hat + hair crown + Vegapunk Holo-Headphones + Translucent Cyan Visor
    build_back_straw_hat(orig_hat, body, arm, mats)
    bpy.data.objects.remove(orig_hat, do_unlink=True)
    build_hair_crown(body, arm, mats, topknot=False)

    # Holo-Headset on Head_Face_038
    hc = Vector((cx, body.face.y + 0.02, 2.31))
    hs_parts = []
    # Headband arch over crown
    arch_pts = [
        hc + Vector((-0.148 * math.cos(a), 0.005, 0.158 * math.sin(a)))
        for a in [math.radians(t) for t in range(10, 171, 16)]
    ]
    hs_parts.append(bm_to_object(tube_bm(arch_pts, [0.016] * len(arch_pts), segments=10, cap=True, rx_scale=0.6, ry_scale=1.5),
                                 "Holo_Headband", mats["metal_dark"]))
    for side in (1, -1):
        ear = hc + Vector((side * 0.155, 0.005, 0.0))
        # Matte-black ear cup housing
        cup_bm = tube_bm([ear - Vector((side * 0.015, 0, 0)), ear + Vector((side * 0.022, 0, 0))], [0.052, 0.044], segments=18, cap=True)
        hs_parts.append(bm_to_object(cup_bm, f"Holo_Cup_{side}", mats["metal_dark"]))
        # Glowing cyan neon ear ring
        ring_pts = [ear + Vector((side * 0.024, 0.036 * math.cos(2 * math.pi * i / 20), 0.036 * math.sin(2 * math.pi * i / 20))) for i in range(21)]
        hs_parts.append(bm_to_object(tube_bm(ring_pts, [0.006] * len(ring_pts), segments=8, cap=False), f"Holo_EarRing_{side}", mats["cyan_glow"]))
        # Antenna boom
        ant_bm = tube_bm([ear + Vector((side * 0.015, 0, 0.03)), ear + Vector((side * 0.025, 0.01, 0.10))], [0.007, 0.004], segments=8, cap=True)
        hs_parts.append(bm_to_object(ant_bm, f"Holo_Ant_{side}", mats["silver"]))

    # Translucent cyan holographic visor curving across front-left eye/cheek from left ear cup
    vbm = bmesh.new()
    v_rows = []
    for iz in range(4):
        tz = iz / 3.0
        z = 2.285 + 0.045 * tz
        row = []
        for ia in range(8):
            ta = ia / 7.0
            ang = math.radians(15 + 65 * ta)  # curves from left cheek around toward front eye
            r = 0.145
            row.append(vbm.verts.new(Vector((cx + r * math.cos(ang), body.face.y + 0.015 - r * math.sin(ang), z))))
        v_rows.append(row)
    for r0, r1 in zip(v_rows, v_rows[1:]):
        for ia in range(7):
            vbm.faces.new((r0[ia], r0[ia + 1], r1[ia + 1], r1[ia]))
    visor = bm_to_object(vbm, "Holo_Visor", mats["holo_visor"])
    hs_parts.append(visor)

    headset = join_objects(hs_parts, "Egghead_Holo_Headset")
    subdivide_mesh(headset, levels=1)
    weight_by(headset, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})

    # 4. Chunky White, Magenta & Cyan DOM Gravity Jet-Boots (trim bare sandals < z=0.22 so zero calf gap!)
    for leg_name in ("Object_20", "Object_29"):
        trim_mesh_below_z(by_name[leg_name], 0.22)

    for side, calf_x, heel_pt, calf_b, heel_b, toe_b in (
        (1, body.l_knee.x, body.l_heel, body.names["LLeg_Calf"], body.names["LFoot_Heel"], body.names["LFoot_Toe"]),
        (-1, body.r_knee.x, body.r_heel, body.names["RLeg_Calf"], body.names["RFoot_Heel"], body.names["RFoot_Toe"]),
    ):
        boot_parts = []
        def make_boot_shell(z_levels, mat_key, nm):
            bm = bmesh.new()
            rings = []
            for z, yc, rx, ry in z_levels:
                ring = []
                for ia in range(20):
                    ang = 2 * math.pi * ia / 20
                    ring.append(bm.verts.new(Vector((calf_x + rx * math.cos(ang), yc + ry * math.sin(ang), z))))
                rings.append(ring)
            for r0, r1 in zip(rings, rings[1:]):
                for ia in range(20):
                    ia2 = (ia + 1) % 20
                    bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
            return bm_to_object(bm, nm, mats[mat_key])

        # Overlapping layers for solid unified DOM space boot
        boot_parts.append(make_boot_shell([
            (0.000, -0.055, 0.098, 0.188),
            (0.025, -0.055, 0.106, 0.196),
            (0.060, -0.050, 0.103, 0.190),
        ], "boot_crimson", f"DOM_Sole_{side}"))

        boot_parts.append(make_boot_shell([
            (0.044, -0.050, 0.108, 0.196),
            (0.084, -0.048, 0.106, 0.194),
        ], "cyan_glow", f"DOM_GlowRing_{side}"))

        # Extend white DOM upper shell down -0.025m to seal cleanly into cyan thruster ring!
        boot_parts.append(make_boot_shell([
            (0.045, -0.048, 0.105, 0.192),
            (0.070, -0.046, 0.103, 0.188),
            (0.115, -0.032, 0.096, 0.170),
            (0.165, 0.015, 0.082, 0.115),
            (0.245, 0.055, 0.078, 0.088),
            (0.365, 0.060, 0.082, 0.090),
        ], "boot_white", f"DOM_Upper_{side}"))

        boot_parts.append(make_boot_shell([
            (0.345, 0.060, 0.088, 0.096),
            (0.398, 0.060, 0.092, 0.100),
            (0.435, 0.060, 0.082, 0.090),
        ], "boot_magenta", f"DOM_Collar_{side}"))

        # Heel thruster pod on back of boot
        pod_bm = bmesh.new()
        bmesh.ops.create_icosphere(pod_bm, subdivisions=2, radius=1.0)
        for v in pod_bm.verts:
            v.co = Vector((calf_x + v.co.x * 0.048, 0.138 + v.co.y * 0.036, 0.135 + v.co.z * 0.048))
        boot_parts.append(bm_to_object(pod_bm, f"DOM_Pod_{side}", mats["boot_magenta"]))

        boot = join_objects(boot_parts, f"Egghead_DOM_Boot_{'L' if side > 0 else 'R'}")
        subdivide_mesh(boot, levels=1)

        def boot_w(co, _i, cb=calf_b, hb=heel_b, tb=toe_b):
            f_toe = clamp01((-0.07 - co.y) / 0.10) * clamp01((0.14 - co.z) / 0.10)
            f_calf = clamp01((co.z - 0.16) / 0.10)
            f_heel = max(0.0, 1.0 - f_toe - f_calf)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        weight_by(boot, arm, boot_w)

    # Smooth subdivide remaining base meshes
    for name in ("Object_6", "Object_31", "Object_12", "Object_13", "Object_22", "Object_17", "Object_26", "Object_20", "Object_29"):
        subdivide_mesh(by_name.get(name), levels=1)


# ---------------------------------------------------------------- OUTFIT 4: STRONG WORLD SUIT

def build_strong_world_suit(arm, meshes, img, body):
    by_name = {o.name: o for o in meshes}
    orig_hat = by_name["Object_11"]
    bpy.data.objects.remove(by_name["Object_33"], do_unlink=True)
    main_mat = by_name["Object_6"].data.materials[0]

    # 1. Import real Bandai animated coat_pl_luffy_atta01_0 (Object_7) with all 24 coat_* bones!
    coat = import_bandai_coat(arm, main_mat)

    # 2. Paint 2048x2048 Mafia Black Double-Breasted Suit & Admiral Overcoat
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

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
    coat_all_m = poly_uv_mask([(coat, None)], w, h, grow=3)
    coat_ext_m = coat_all_m & ~coat_int_m & ~coat_cuff_m

    shirt_m = poly_uv_mask([(by_name["Object_31"], None)], w, h, grow=3)
    shirt_ura_m = poly_uv_mask([(by_name["Object_32"], None)], w, h, grow=2)
    shorts_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z < 1.43)], w, h, grow=3)
    waist_m = poly_uv_mask([(by_name["Object_6"], lambda o, p: 1.43 <= (o.matrix_world @ p.center).z <= 1.59)], w, h, grow=3)
    protect = poly_uv_mask([
        (by_name["Object_10"], None),
        (by_name["Object_12"], None),
        (by_name["Object_13"], None), (by_name["Object_17"], None),
        (by_name["Object_22"], None), (by_name["Object_26"], None),
        (by_name["Object_6"], lambda o, p: (o.matrix_world @ p.center).z > 1.60),
    ], w, h, grow=4)
    # Remove brown straw-hat-shadow tint from Object_12 hair when straw hat is off head
    hair_m = poly_uv_mask([(by_name["Object_12"], None)], w, h, grow=2) & ~poly_uv_mask([(by_name["Object_10"], None)], w, h, grow=3)
    px = recolor_region(px, hair_m, (0.04, 0.04, 0.05), keep_shading=0.8)

    # Coat exterior: jet-black tailored wool overcoat with subtle pinstripe & brass gold cuffs
    px = recolor_region(px, coat_ext_m & ~protect, (0.045, 0.048, 0.062), keep_shading=0.95)
    # Coat interior: deep crimson silk lining
    px = recolor_region(px, coat_int_m & ~protect, (0.62, 0.05, 0.07), keep_shading=0.85)
    # Coat cuffs: brass/gold trim
    px = recolor_region(px, coat_cuff_m & ~protect, (0.88, 0.70, 0.22), keep_shading=0.75)

    # Suit jacket (Object_31): jet-black pinstriped wool + shiny brass buttons
    hh, ss, vv = rgb_to_hsv(px[..., :3])
    gold_btns = shirt_m & (hh > 0.07) & (hh < 0.17) & (ss > 0.45) & (vv > 0.55)
    px = recolor_region(px, (shirt_m & ~gold_btns) & ~protect, (0.055, 0.058, 0.072), keep_shading=0.9)
    px = recolor_region(px, shirt_ura_m & ~protect, (0.08, 0.08, 0.10), keep_shading=0.8)

    # Subtle vertical pinstripe lines on suit jacket & shorts
    yy, xx = np.mgrid[0:h, 0:w]
    pinstripe = (xx % 18 == 0) & ((shirt_m & ~gold_btns) | shorts_m) & ~protect
    px[pinstripe, :3] = np.clip(px[pinstripe, :3] * 1.9 + 0.04, 0, 1)

    # Shorts & waist band: matching jet-black suit fabric (no white fur cuff)
    px = recolor_region(px, (shorts_m | waist_m) & ~protect, (0.05, 0.055, 0.07), keep_shading=0.85)

    img.pixels[:] = px.ravel()
    img.update()
    pack_as_jpeg(img)

    mats = {
        "hair": make_solid_mat("SW_Hair", (0.008, 0.009, 0.012), roughness=0.82, specular=0.12),
        "white_shirt": make_solid_mat("SW_Dress_Shirt", (0.96, 0.96, 0.98), roughness=0.50, specular=0.20),
        "crimson_tie": make_solid_mat("SW_Crimson_Tie", (0.48, 0.012, 0.018), roughness=0.38, specular=0.30),
        "suit_black": make_solid_mat("SW_Suit_Black", (0.007, 0.008, 0.011), roughness=0.84, specular=0.12),
        "gold": make_solid_mat("SW_Brass_Gold", (0.86, 0.62, 0.14), metallic=0.88, roughness=0.26),
        "oxford": make_solid_mat("SW_Oxford_Leather", (0.006, 0.006, 0.009), metallic=0.15, roughness=0.22),
        "fedora_black": make_solid_mat("SW_Fedora_Black", (0.007, 0.008, 0.011), roughness=0.84, specular=0.12),
    }

    # Trim Object_31 cardigan torso & flaps, keeping sleeve roots (>= 0.74*half_w) cleanly
    vest = by_name["Object_31"]
    mw31 = vest.matrix_world
    bm31 = bmesh.new()
    bm31.from_mesh(vest.data)
    drop31 = [
        f for f in bm31.faces
        if abs((mw31 @ f.calc_center_median()).x - body.cx) < body.torso_half_w * 0.74
        or (mw31 @ f.calc_center_median()).z < 1.80
    ]
    if drop31:
        bmesh.ops.delete(bm31, geom=drop31, context="FACES")
    bm31.to_mesh(vest.data)
    bm31.free()

    # 3. Hair crown + Mafia Fedora with Crimson Satin Ribbon (replacing straw hat)
    bpy.data.objects.remove(orig_hat, do_unlink=True)
    build_hair_crown(body, arm, mats, topknot=False)

    cx = body.cx
    cy_h = body.face.y + 0.025
    cz_h = 2.435
    fed_parts = []
    # Brim (smoothly curved oval fedora brim)
    brim_bm = bmesh.new()
    brim_rings = []
    for r_scale, z_off in ((0.68, 0.005), (0.85, 0.000), (1.00, -0.012)):
        ring = []
        for ia in range(32):
            ang = 2 * math.pi * ia / 32
            dx, dy = math.cos(ang), math.sin(ang)
            # Snap brim slightly down in front (-Y) and up in back (+Y)
            brim_tilt = -0.022 * (-dy)
            ring.append(brim_bm.verts.new(Vector((cx + dx * 0.255 * r_scale, cy_h + dy * 0.285 * r_scale, cz_h + z_off + brim_tilt * r_scale))))
        brim_rings.append(ring)
    for r0, r1 in zip(brim_rings, brim_rings[1:]):
        for ia in range(32):
            ia2 = (ia + 1) % 32
            brim_bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    fed_parts.append(bm_to_object(brim_bm, "Fedora_Brim", mats["fedora_black"]))

    # Crown with classic pinched front
    crown_bm = bmesh.new()
    c_rings = []
    for iz in range(6):
        tz = iz / 5.0
        r_s = 1.0 - 0.18 * tz
        z = cz_h + tz * 0.135
        ring = []
        for ia in range(32):
            ang = 2 * math.pi * ia / 32
            dx, dy = math.cos(ang), math.sin(ang)
            pinch = 1.0 - (0.22 * tz if (dy < -0.25 and abs(dx) > 0.2) else 0.0)
            dip = -0.022 * tz if (abs(dx) < 0.35 and tz > 0.75) else 0.0
            ring.append(crown_bm.verts.new(Vector((cx + dx * 0.168 * r_s * pinch, cy_h + dy * 0.192 * r_s, z + dip))))
        c_rings.append(ring)
    for r0, r1 in zip(c_rings, c_rings[1:]):
        for ia in range(32):
            ia2 = (ia + 1) % 32
            crown_bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
    crown_bm.faces.new(c_rings[-1])
    fed_parts.append(bm_to_object(crown_bm, "Fedora_Crown", mats["fedora_black"]))

    # Crimson satin hatband ribbon
    rib_pts = [Vector((cx + 0.172 * math.cos(2 * math.pi * i / 32), cy_h + 0.196 * math.sin(2 * math.pi * i / 32), cz_h + 0.018)) for i in range(33)]
    fed_parts.append(bm_to_object(tube_bm(rib_pts, [0.013] * len(rib_pts), segments=8, cap=False, rx_scale=0.45, ry_scale=1.2),
                                  "Fedora_Ribbon", mats["crimson_tie"]))

    fedora = join_objects(fed_parts, "StrongWorld_Fedora")
    subdivide_mesh(fedora, levels=1)
    weight_by(fedora, arm, lambda co, _i: {body.names["Head_Face"]: 1.0})

    # 4. Crisp White Collared Dress Shirt + Crimson Silk Necktie + Gold Tie Clip + Double-Breasted Vest
    dress_shirt = build_torso_sheath(body, meshes, arm, mats["white_shirt"], z_min=1.65, z_max=2.09, offset=0.011, collar_h=0.0, front_open=False)
    subdivide_mesh(dress_shirt, levels=1)

    suit_vest = build_torso_sheath(body, meshes, arm, mats["suit_black"], z_min=1.35, z_max=2.10, offset=0.025,
                                   collar_h=0.0, front_open=True, open_half_w=0.070, v_neck=True, shoulder_flare=0.042, back_collar_push=0.014)
    subdivide_mesh(suit_vest, levels=1)

    # Crisp folded white shirt collar points flanking the tie knot
    for side in (1, -1):
        col_pts = bezier_pts(
            Vector((cx + side * 0.016, body.front_y - 0.030, 2.055)),
            Vector((cx + side * 0.046, body.front_y - 0.032, 2.075)),
            Vector((cx + side * 0.064, body.front_y - 0.022, 2.095)),
            6,
        )
        cbm = tube_bm(col_pts, [0.016, 0.018, 0.016, 0.014, 0.012, 0.010], segments=8, cap=True, rx_scale=1.1, ry_scale=0.35)
        scol = bm_to_object(cbm, f"DressShirt_Collar_{side}", mats["white_shirt"])
        kdtree_transfer_weights([by_name["Object_6"]], scol, arm)

    # Crimson silk necktie + collar knot + gold tie clip nudged cleanly forward (-Y) proud of shirt
    tie_parts = []
    knot_bm = bmesh.new()
    bmesh.ops.create_icosphere(knot_bm, subdivisions=2, radius=0.022, matrix=Matrix.Translation(Vector((cx, body.front_y - 0.030, 2.045))))
    tie_parts.append(bm_to_object(knot_bm, "Tie_Knot", mats["crimson_tie"]))
    tie_pts = bezier_pts(
        Vector((cx, body.front_y - 0.034, 2.03)),
        Vector((cx, body.front_y - 0.044, 1.82)),
        Vector((cx, body.front_y - 0.038, 1.57)),
        10,
    )
    tie_rads = [0.016, 0.020, 0.024, 0.027, 0.030, 0.032, 0.033, 0.032, 0.020, 0.004]
    tie_parts.append(bm_to_object(tube_bm(tie_pts, tie_rads, segments=10, cap=True, rx_scale=1.25, ry_scale=0.35),
                                  "Tie_Blade", mats["crimson_tie"]))
    clip_bm = bmesh.new()
    bmesh.ops.create_cube(clip_bm, size=1.0)
    for v in clip_bm.verts:
        v.co = Vector((cx + 0.008 + v.co.x * 0.036, body.front_y - 0.048 + v.co.y * 0.008, 1.83 + v.co.z * 0.008))
    tie_parts.append(bm_to_object(clip_bm, "Tie_Clip", mats["gold"]))

    # Double-breasted brass suit buttons on front of vest
    for side in (1, -1):
        for zb in (1.76, 1.63, 1.50):
            bbm = bmesh.new()
            bmesh.ops.create_icosphere(bbm, subdivisions=1, radius=0.012, matrix=Matrix.Translation(Vector((cx + side * 0.082, body.front_y - 0.036, zb))))
            tie_parts.append(bm_to_object(bbm, f"Suit_Btn_{side}_{zb}", mats["gold"]))

    tie_obj = join_objects(tie_parts, "StrongWorld_Tie_And_Buttons")
    kdtree_transfer_weights([by_name["Object_6"]], tie_obj, arm)

    # 5. Tailored Black Suit Trousers (wider calves +0.014m & trim bare shin legs below z=0.88 so ZERO skin pokes through!)
    for side, thigh_x, calf_x, leg_obj, thigh_b, calf_b in (
        (1, body.l_thigh.x, body.l_knee.x, by_name["Object_20"], body.names["LLeg_Thigh"], body.names["LLeg_Calf"]),
        (-1, body.r_thigh.x, body.r_knee.x, by_name["Object_29"], body.names["RLeg_Thigh"], body.names["RLeg_Calf"]),
    ):
        t_bm = bmesh.new()
        rings = []
        n_z = 18
        for iz in range(n_z):
            tz = iz / (n_z - 1)
            z = 0.13 + (1.41 - 0.13) * tz
            hip_merge = clamp01((tz - 0.78) / 0.22)
            lx = (calf_x + (thigh_x - calf_x) * tz) * (1.0 - 0.48 * hip_merge) + cx * (0.48 * hip_merge)
            ly = 0.052 - 0.008 * tz
            rx = 0.088 + 0.056 * (tz ** 0.85) + 0.042 * hip_merge
            ry = 0.092 + 0.054 * (tz ** 0.85) + 0.015 * hip_merge
            ring = []
            for ia in range(20):
                ang = 2 * math.pi * ia / 20
                ring.append(t_bm.verts.new(Vector((lx + rx * math.cos(ang), ly + ry * math.sin(ang), z))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for ia in range(20):
                ia2 = (ia + 1) % 20
                t_bm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
        trouser = bm_to_object(t_bm, f"SW_Trouser_{'L' if side > 0 else 'R'}", mats["suit_black"])
        subdivide_mesh(trouser, levels=1)
        kdtree_transfer_weights([by_name["Object_6"], leg_obj], trouser, arm, k=4)

    # Remove Object_6 shorts below z=1.36 & bare shins/feet below z=0.88 AFTER trouser weight transfer!
    trim_mesh_below_z(by_name["Object_6"], 1.36)
    for leg_name in ("Object_20", "Object_29"):
        trim_mesh_below_z(by_name[leg_name], 0.88)

    for side, calf_x, calf_b, heel_b, toe_b in (
        (1, body.l_knee.x, body.names["LLeg_Calf"], body.names["LFoot_Heel"], body.names["LFoot_Toe"]),
        (-1, body.r_knee.x, body.names["RLeg_Calf"], body.names["RFoot_Heel"], body.names["RFoot_Toe"]),
    ):
        obm = bmesh.new()
        # Sleek tapered dress shoe from z=0.000 to z=0.175 (tucked inside trouser hem!)
        levels = [
            (0.000, -0.058, 0.070, 0.158),
            (0.022, -0.058, 0.074, 0.165),
            (0.055, -0.045, 0.072, 0.155),
            (0.095, -0.010, 0.064, 0.112),
            (0.140, 0.042, 0.058, 0.068),
            (0.175, 0.048, 0.056, 0.064),
        ]
        rings = []
        for z, yc, rx, ry in levels:
            ring = []
            for ia in range(20):
                ang = 2 * math.pi * ia / 20
                # Taper front toe slightly narrower than heel
                taper = 0.78 if math.sin(ang) < -0.2 else 1.0
                ring.append(obm.verts.new(Vector((calf_x + rx * taper * math.cos(ang), yc + ry * math.sin(ang), z))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for ia in range(20):
                ia2 = (ia + 1) % 20
                obm.faces.new((r0[ia], r0[ia2], r1[ia2], r1[ia]))
        obm.faces.new(list(reversed(rings[0])))
        obm.faces.new(rings[-1])
        shoe = bm_to_object(obm, f"SW_Oxford_{'L' if side > 0 else 'R'}", mats["oxford"])
        subdivide_mesh(shoe, levels=1)

        def shoe_w(co, _i, cb=calf_b, hb=heel_b, tb=toe_b):
            f_toe = clamp01((-0.07 - co.y) / 0.10) * clamp01((0.10 - co.z) / 0.08)
            f_calf = clamp01((co.z - 0.12) / 0.06)
            f_heel = max(0.0, 1.0 - f_toe - f_calf)
            return {cb: f_calf, hb: f_heel, tb: f_toe}

        weight_by(shoe, arm, shoe_w)

    # Smooth subdivide coat & body meshes
    subdivide_mesh(coat, levels=1)
    for name in ("Object_6", "Object_31", "Object_32", "Object_12",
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
    cam.data.ortho_scale = h * 1.22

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
    print(f"[batch2] previews saved for {outfit_name} -> {out_dir}")


def render_studio_portrait(arm, out_jpg, outfit_name):
    """Render 896x1200 clean studio portrait JPG in skill pose with 3-point Eevee lighting & gradient backdrop."""
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    sc = bpy.context.scene
    arm.animation_data_create()
    act = next((a for a in bpy.data.actions if a.name.startswith("skill")), None)
    if act:
        arm.animation_data.action = act
        sc.frame_set(int(sum(act.frame_range) / 2))
    bpy.context.view_layer.update()

    # Measure posed character bounds for framing
    deps = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent == arm:
            eo = o.evaluated_get(deps)
            pts.extend(eo.matrix_world @ v.co for v in eo.data.vertices)
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5
    h = mx.z - mn.z
    cz = mn.z + h * 0.48

    cam = bpy.data.objects.new("PortraitCam", bpy.data.cameras.new("PortraitCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 50.0
    # Full-body heroic 3/4 portrait matching skin_luffy_white_fur_jacket.jpg framing with clean headroom
    cam_pos = Vector((cx - 0.88, cy - 4.78, cz + 0.05))
    cam.location = cam_pos
    direction = (Vector((cx, cy, cz)) - cam_pos).normalized()
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # 3-point studio lighting: Key, Fill, Rim
    lights = []
    def add_light(name, ltype, loc, target, energy, color=(1, 1, 1), size=2.0):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == "AREA":
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).normalized().to_track_quat("-Z", "Y").to_euler()
        lights.append(lo)

    add_light("KeyLight", "AREA", (cx - 2.2, cy - 2.8, cz + 1.8), (cx, cy, cz), 320.0, (1.0, 0.97, 0.92), size=2.4)
    add_light("FillLight", "AREA", (cx + 2.5, cy - 2.0, cz + 0.6), (cx, cy, cz), 150.0, (0.82, 0.90, 1.0), size=3.0)
    add_light("RimLight", "AREA", (cx + 1.2, cy + 2.6, cz + 1.5), (cx, cy, cz), 380.0, (1.0, 0.94, 0.86), size=2.0)

    # Gradient studio world background via Window Z coordinate
    world = bpy.data.worlds.new("PortraitWorld")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputWorld")
    bg_n = nt.nodes.new("ShaderNodeBackground")
    bg_n.inputs["Strength"].default_value = 1.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    top_col, bot_col = PORTRAIT_GRADIENTS[outfit_name]
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*bot_col, 1.0)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (*top_col, 1.0)
    nt.links.new(tc.outputs["Window"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg_n.inputs["Color"])
    nt.links.new(bg_n.outputs["Background"], out_n.inputs["Surface"])

    # Eevee render settings
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys() else "BLENDER_EEVEE"
    if hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 16
    sc.render.resolution_x = 896
    sc.render.resolution_y = 1200
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 92
    sc.render.filepath = out_jpg
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)
    print(f"[batch2] portrait saved -> {out_jpg}")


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
    print(f"[batch2] exported {out_path}: verts={tot_v}, polys={tot_p}, size={fsize/1024/1024:.2f} MB")


BUILDERS = {
    "wano_yukata": build_wano_yukata,
    "onigashima_cape": build_onigashima_cape,
    "egghead_astro": build_egghead_astro,
    "strong_world_suit": build_strong_world_suit,
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--outfit", required=True, choices=list(BUILDERS.keys()) + ["all"])
    ap.add_argument("--preview", help="Directory for Workbench previews")
    ap.add_argument("--portraits", help="Directory for 896x1200 studio portraits")
    args = ap.parse_args(argv)

    targets = list(BUILDERS.keys()) if args.outfit == "all" else [args.outfit]
    for name in targets:
        arm, meshes, img, body = load_base()
        img.name = f"luffy_{name}_tex"
        BUILDERS[name](arm, meshes, img, body)
        out_path = os.path.join(ROOT_DIR, OUT_FILES[name])
        export_outfit(arm, out_path)
        if args.preview:
            render_workbench_previews(arm, args.preview, name)
        if args.portraits:
            render_studio_portrait(arm, os.path.join(args.portraits, PORTRAIT_NAMES[name]), name)


if __name__ == "__main__":
    main()
