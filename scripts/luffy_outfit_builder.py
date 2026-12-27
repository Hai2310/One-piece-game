"""Dựng trang phục Luffy theo kiểu anime trên chính model Luffy của game (luffy_post_ts.glb).

Giữ nguyên lưới, bộ xương và 8 animation của model gốc. Mỗi bộ trang phục:
  - vẽ lại texture theo vùng màu (áo, quần, viền lông, đai, da ngực),
  - thêm phụ kiện tự dựng (mũ, sừng, áo choàng, chùy, cổ lông), gắn cứng vào xương đầu/ngực.

Cách chạy:
  blender -b --python scripts/luffy_outfit_builder.py -- --outfit white_fur_jacket --out public/models/outfits/luffy_white_fur_jacket.glb
  blender -b --python scripts/outfit_crop_figure.py -- <tuong_tripo_elbaf.glb> /tmp/elbaf_crop.glb /tmp/crop -0.36 -0.075
  blender -b --python scripts/luffy_outfit_builder.py -- --outfit elbaf_viking --ref /tmp/elbaf_crop.glb --out public/models/outfits/luffy_elbaf_viking_v4.glb
Thêm --preview /tmp/xxx để chụp ảnh kiểm tra 4 animation.
"""

import argparse
import colorsys
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

BASE_GLB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public/models/heroes/luffy_post_ts.glb")


# ---------------------------------------------------------------- texture

def rgb_to_hsv(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(-1)
    mn = arr.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, d / (mx + 1e-6), 0)
    return h, s, mx


def masks(px):
    h, s, v = rgb_to_hsv(px[..., :3])
    red = ((h < 0.03) | (h > 0.95)) & (s > 0.55) & (v > 0.25)
    blue = (h > 0.55) & (h < 0.72) & (s > 0.45) & (v > 0.3)
    yellow = (h > 0.11) & (h < 0.18) & (s > 0.55) & (v > 0.6)
    fur = (s < 0.12) & (v > 0.78)
    return red, blue, yellow, fur


def recolor(px, mask, target, keep_shading=0.85):
    """Đổi màu vùng mask sang màu đích, giữ nếp gấp/bóng đổ của texture gốc."""
    lum = px[..., :3].mean(-1)
    ref = np.median(lum[mask]) if mask.any() else 1.0
    shade = np.clip(lum / max(ref, 1e-3), 0.35, 1.6)
    shade = 1 + (shade - 1) * keep_shading
    out = px.copy()
    col = np.array(target, dtype=np.float32)[None, None, :] * shade[..., None]
    out[mask, :3] = np.clip(col[mask], 0, 1)
    return out


def fur_noise(shape, seed, scale=1.0):
    """Vân lông mềm: nhiễu sọc dọc ngắn, đủ để đọc ra chất lông khi nhìn xa."""
    rng = np.random.default_rng(seed)
    h, w = shape
    base = rng.random((h // 8 + 1, w // 3 + 1))
    base = np.kron(base, np.ones((8, 3)))[:h, :w]
    streak = rng.random((h, w)) * 0.12
    return np.clip(0.94 + (base - 0.5) * 0.22 * scale + streak - 0.06, 0.7, 1.15)


def edge_band(mask, width):
    """Dải sát mép trong của vùng mask (dùng để vẽ viền lông)."""
    inner = mask.copy()
    for _ in range(width):
        shrunk = inner.copy()
        shrunk[1:, :] &= inner[:-1, :]
        shrunk[:-1, :] &= inner[1:, :]
        shrunk[:, 1:] &= inner[:, :-1]
        shrunk[:, :-1] &= inner[:, 1:]
        inner = shrunk
    return mask & ~inner


def uv_mask(objs, w, h, grow=3):
    """Các điểm ảnh texture mà những lưới này đang dùng (để chừa ra khi tô lại)."""
    out = np.zeros((h, w), dtype=bool)
    for o in objs:
        me = o.data
        me.calc_loop_triangles()
        uv = me.uv_layers.active.data
        for tri in me.loop_triangles:
            p = np.array([(uv[i].uv.x % 1.0 * w, uv[i].uv.y % 1.0 * h) for i in tri.loops])
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - grow, 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + grow, (w - 1, h - 1))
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


def paint_texture(img, outfit, protect=None):
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    red, blue, yellow, fur = masks(px)
    if protect is not None:  # tròng trắng mắt và răng cùng tông với viền lông
        blue, yellow, fur = blue & ~protect, yellow & ~protect, fur & ~protect
    shirt = red.copy()
    # Dải đỏ mảnh ở mũ rơm (ruy băng) giữ nguyên: nó nằm trong vùng UV của mũ.
    # Chỉ loại ruy băng đỏ của mũ rơm (dải mảnh ở góc trên, cột 50–80% bề ngang).
    shirt[int(h * 0.9):, int(w * 0.49): int(w * 0.8)] = False

    if outfit == "white_fur_jacket":
        px = recolor(px, shirt, (0.93, 0.91, 0.86), keep_shading=0.9)
        band = edge_band(shirt, 14)
        noise = fur_noise((h, w), 3)
        px[band, :3] = np.clip(np.array([0.98, 0.97, 0.95])[None, :] * noise[band][:, None], 0, 1)
        px = recolor(px, blue, (0.72, 0.08, 0.1), keep_shading=0.9)
        fnoise = fur_noise((h, w), 5)
        px[fur, :3] = np.clip(np.array([0.97, 0.96, 0.94])[None, :] * fnoise[fur][:, None], 0, 1)
    elif outfit == "elbaf_viking":
        noise = fur_noise((h, w), 11, scale=1.6)
        px = recolor(px, shirt, (0.55, 0.06, 0.08), keep_shading=0.6)
        px[shirt, :3] = np.clip(px[shirt, :3] * noise[shirt][:, None], 0, 1)
        band = edge_band(shirt, 10)
        px[band, :3] = np.clip(np.array([0.78, 0.12, 0.12])[None, :] * noise[band][:, None], 0, 1)
        px = recolor(px, blue, (0.28, 0.17, 0.1), keep_shading=1.0)
        fnoise = fur_noise((h, w), 13)
        px[fur, :3] = np.clip(np.array([0.24, 0.15, 0.09])[None, :] * fnoise[fur][:, None], 0, 1)
        px = recolor(px, yellow, (0.78, 0.55, 0.16), keep_shading=1.0)
        # Vạch đen trên đai vàng: đọc ra đai da nạm đồng.
    img.pixels[:] = px.ravel()
    img.update()


def make_texture(name, color, pattern=None, size=256, seed=0):
    img = bpy.data.images.new(name, size, size)
    rng = np.random.default_rng(seed)
    px = np.ones((size, size, 4), dtype=np.float32)
    px[..., :3] = color
    if pattern == "fur":
        n = fur_noise((size, size), seed, scale=1.8)
        px[..., :3] *= n[..., None]
    elif pattern == "metal":
        grad = np.linspace(0.8, 1.2, size)[:, None]
        px[..., :3] *= grad[..., None]
        px[..., :3] *= (0.95 + rng.random((size, size, 1)) * 0.1)
    elif pattern == "wood":
        rings = 0.85 + 0.15 * np.sin(np.linspace(0, 40, size))[None, :] + rng.random((size, size)) * 0.08
        px[..., :3] *= rings[..., None]
    elif pattern == "horn":
        grad = np.linspace(1.15, 0.55, size)[:, None]
        px[..., :3] *= grad[..., None]
    px[..., :3] = np.clip(px[..., :3], 0, 1)
    img.pixels[:] = px.ravel()
    img.pack()
    return img


def material(name, img):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.6
    return mat


# ---------------------------------------------------------------- geometry

def tube(points, radii, segments=16, cap=True):
    """Ống tròn chạy theo đường cong, bán kính đổi dần (sừng, chùy, viền)."""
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
            ring.append(bm.verts.new(p + (a * math.cos(ang) + b * math.sin(ang)) * radii[i]))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(segments):
            bm.faces.new((r0[s], r0[(s + 1) % segments], r1[(s + 1) % segments], r1[s]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    for i, ring in enumerate(rings):
        for s, v in enumerate(ring):
            pass
    return bm


def bm_to_object(bm, name, mat, uv_mode="cyl"):
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.new()
    verts = [v.co for v in bm.verts]
    zmin = min(v.z for v in verts)
    zmax = max(v.z for v in verts)
    cx = sum(v.x for v in verts) / len(verts)
    cy = sum(v.y for v in verts) / len(verts)
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            if uv_mode == "cyl":
                loop[uv].uv = ((math.atan2(co.y - cy, co.x - cx) / (2 * math.pi)) % 1.0, (co.z - zmin) / max(zmax - zmin, 1e-4))
            else:
                loop[uv].uv = (co.x * 2, co.z * 2)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return obj


def bezier(p0, p1, p2, n):
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / (n - 1) for i in range(n))]


def subdivide(obj, levels=1):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def attach_to_bone(obj, arm, bone_name):
    """Gắn cứng phụ kiện vào một xương (trọng số 1), toạ độ theo tư thế nghỉ."""
    inv = arm.matrix_world.inverted()
    for v in obj.data.vertices:
        v.co = inv @ (obj.matrix_world @ v.co)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


# ---------------------------------------------------------------- accessories

class Body:
    def __init__(self, arm, meshes):
        def bone(prefix):
            b = next(b for b in arm.data.bones if b.name.startswith(prefix))
            return b.name, arm.matrix_world @ b.head_local
        self.face_bone, self.face = bone("Head_Face")
        self.neck_bone, self.neck = bone("Head_Neck")
        self.chest_bone, self.chest = bone("Body_Chest")
        _, self.pelvis = bone("Body_Pelvis")
        _, self.l_shoulder = bone("LArm_Upper")
        _, self.r_shoulder = bone("RArm_Upper")
        _, self.l_knee = bone("LLeg_Calf")
        hair = [o for o in meshes if o.name in ("Object_10", "Object_12")]
        pts = [o.matrix_world @ v.co for o in hair for v in o.data.vertices]
        self.head_min = Vector([min(p[i] for p in pts) for i in range(3)])
        self.head_max = Vector([max(p[i] for p in pts) for i in range(3)])
        torso = [o for o in meshes if o.name in ("Object_31", "Object_6")]
        tp = [o.matrix_world @ v.co for o in torso for v in o.data.vertices]
        spine = [p for p in tp if abs(p.x - self.chest.x) < 0.12 and self.pelvis.z < p.z < self.neck.z]
        self.back_y = max(p.y for p in spine)  # model nhìn về -Y, lưng ở phía +Y
        # Nửa bề ngang vai theo khớp vai (không tính hai tay đang dang chữ T).
        self.torso_half_w = abs(self.l_shoulder.x - self.r_shoulder.x) / 2


# ---------------------------------------------------------------- Elbaf: mảnh lấy từ model Tripo

# Toạ độ của tượng Tripo đã tách đế (scripts/outfit_crop_figure.py): mặt nhìn +X, Z hướng lên.
REF_CENTER_Y = -0.0985  # giữa hai vai
REF_CENTER_X = 0.10     # giữa thân (trước-sau)
CLUB_TOP = (-0.185, 0.370)   # (lệch ngang, cao) hai đầu cây chùy
CLUB_BOTTOM = (0.234, -0.098)


def classify_ref_face(u, d, z, hsv):
    """Trả về tên mảnh của một mặt lưới Tripo theo vị trí và màu, hoặc None nếu bỏ."""
    h, sat, val = hsv
    red = (h < 0.035 or h > 0.93) and sat > 0.55 and val > 0.06
    skin = 0.03 <= h <= 0.11 and 0.3 <= sat <= 0.72 and val > 0.38
    gold = 0.09 <= h <= 0.17 and sat > 0.45 and val > 0.3
    if red and z < 0.31:
        return "cape"
    (au, az), (bu, bz) = CLUB_TOP, CLUB_BOTTOM
    t = max(-0.08, min(1.08, ((u - au) * (bu - au) + (z - az) * (bz - az)) / ((bu - au) ** 2 + (bz - az) ** 2)))
    if d < 0.045 and math.hypot(u - au - (bu - au) * t, z - az - (bz - az) * t) < 0.042:
        return "club"
    if z > 0.327 and d > 0.02:
        return "helmet"
    if gold and 0.245 < z <= 0.327 and 0.036 < abs(u) < 0.095 and d > 0.05:
        return "helmet"
    if not red:
        if 0.002 < z < 0.098 and abs(u) < 0.095 and d > 0.025 and (z < 0.065 or not skin):
            return "belt"
        if -0.07 < z <= 0.002 and abs(u) < 0.075 and d > 0.12:
            return "belt"
    if z < -0.222 and not red:
        return "boots"
    return None


def load_ref_parts(ref_path):
    before = set(bpy.data.objects)
    before_images = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=ref_path)
    ref = next(o for o in bpy.data.objects if o not in before and o.type == "MESH")
    bpy.ops.object.select_all(action="DESELECT")
    ref.select_set(True)
    bpy.context.view_layer.objects.active = ref
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    color_img = None
    for node in ref.data.materials[0].node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED" and node.inputs["Base Color"].is_linked:
            color_img = node.inputs["Base Color"].links[0].from_node.image
    for img in set(bpy.data.images) - before_images:
        if img.size[0] > 2048:
            img.scale(2048, 2048)
    w, h = color_img.size
    px = np.array(color_img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    me = ref.data
    uv = me.uv_layers.active.data
    labels = []
    for poly in me.polygons:
        cu = sum(uv[i].uv.x for i in poly.loop_indices) / poly.loop_total
        cv = sum(uv[i].uv.y for i in poly.loop_indices) / poly.loop_total
        rgb = px[int((cv % 1.0) * (h - 1)), int((cu % 1.0) * (w - 1)), :3]
        c = poly.center
        labels.append(classify_ref_face(c.y - REF_CENTER_Y, c.x, c.z, colorsys.rgb_to_hsv(*map(float, rgb))))

    # Vật liệu phẳng kiểu toon cho khớp với model anime.
    mat = material("elbaf_ref", color_img)

    parts = {}
    for name in ("helmet", "cape", "club", "belt", "boots"):
        obj = ref.copy()
        obj.data = ref.data.copy()
        obj.name = f"elbaf_{name}"
        bpy.context.scene.collection.objects.link(obj)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.faces.ensure_lookup_table()
        drop = [f for f, label in zip(bm.faces, labels) if label != name]
        bmesh.ops.delete(bm, geom=drop, context="FACES")
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
        remove_small_islands(bm, 0.03 if name != "belt" else 0.015)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        parts[name] = obj
        print(f"[builder] mảnh {name}: {len(obj.data.polygons)} mặt")
    bpy.data.objects.remove(ref, do_unlink=True)
    return parts


def remove_small_islands(bm, min_ratio):
    """Bỏ các mảnh vụn rời do cắt theo màu."""
    seen, islands = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, island = [v], []
        seen.add(v)
        while stack:
            cur = stack.pop()
            island.append(cur)
            for e in cur.link_edges:
                o = e.other_vert(cur)
                if o not in seen:
                    seen.add(o)
                    stack.append(o)
        islands.append(island)
    if not islands:
        return
    biggest = max(len(i) for i in islands)
    bmesh.ops.delete(bm, geom=[v for i in islands if len(i) < biggest * min_ratio for v in i], context="VERTS")


def place(obj, ref_anchor_z, base_anchor, scale_xy, scale_z):
    """Đổi toạ độ Tripo sang toạ độ model Luffy (xoay -90° quanh Z, thu phóng, dời tới điểm neo)."""
    for v in obj.data.vertices:
        x, y, z = v.co
        v.co = (
            base_anchor.x + (y - REF_CENTER_Y) * scale_xy,
            base_anchor.y - (x - REF_CENTER_X) * scale_xy,
            base_anchor.z + (z - ref_anchor_z) * scale_z,
        )


def weight_by(obj, arm, weights_of):
    """Gán trọng số theo hàm weights_of(toạ độ, chỉ số đỉnh) -> {tên xương: trọng số}."""
    for i, v in enumerate(obj.data.vertices):
        for bone, w in weights_of(v.co, i).items():
            if w <= 0:
                continue
            vg = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
            vg.add([i], w, "REPLACE")
    inv = arm.matrix_world.inverted()
    obj.data.transform(inv)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def clamp01(x):
    return max(0.0, min(1.0, x))


def bone_names(arm):
    def find(prefix):
        return next(b.name for b in arm.data.bones if b.name.startswith(prefix))
    return {k: find(k) for k in ("Head_Face", "Body_Chest", "Body_Pelvis", "LLeg_Calf", "RLeg_Calf", "LFoot_Heel", "RFoot_Heel", "LArm_Upper", "RArm_Upper")}


def dress_elbaf(body, arm, meshes, ref_path, mats):
    names = bone_names(arm)
    by_name = {o.name: o for o in meshes}

    # 1. Bỏ mũ rơm, lót áo, đuôi đai.
    for n in ("Object_11", "Object_32", "Object_33"):
        bpy.data.objects.remove(by_name[n], do_unlink=True)

    # 2. Áo đỏ: bỏ phần thân (để lộ ngực trần), nắn hai ống tay thành bắp tay trần.
    vest = by_name["Object_31"]
    to_world, to_local = vest.matrix_world.copy(), vest.matrix_world.inverted()
    axis_y, axis_z = 0.085, body.l_shoulder.z
    centre_x = (body.l_shoulder.x + body.r_shoulder.x) / 2
    half = abs(body.l_shoulder.x - body.r_shoulder.x) / 2
    bm = bmesh.new()
    bm.from_mesh(vest.data)
    torso = [f for f in bm.faces if abs((to_world @ f.calc_center_median()).x - centre_x) < half * 0.92]
    bmesh.ops.delete(bm, geom=torso, context="FACES")
    for v in bm.verts:
        p = to_world @ v.co
        t = clamp01((abs(p.x - centre_x) - half) / 0.4)
        radius = 0.082 - 0.027 * t + 0.008 * math.sin(math.pi * min(1.0, t * 1.4))
        off = Vector((0, p.y - axis_y, p.z - axis_z))
        if off.length > 1e-5:
            off = off.normalized() * radius
        v.co = to_local @ Vector((p.x, axis_y + off.y, axis_z + off.z))
    bm.to_mesh(vest.data)
    bm.free()
    for n in ("Object_31", "Object_13", "Object_22"):  # bắp tay và cẳng tay cùng một màu da
        by_name[n].data.materials.clear()
        by_name[n].data.materials.append(mats["skin"])

    # 3. Cắt bàn chân dép để nhường chỗ cho ủng.
    for n in ("Object_20", "Object_29"):
        o = by_name[n]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if (o.matrix_world @ v.co).z < 0.3], context="VERTS")
        bm.to_mesh(o.data)
        bm.free()

    # 4. Mũ sừng, áo choàng lông, chùy, đai khố, ủng từ model Tripo.
    parts = load_ref_parts(ref_path)
    head_c = (body.head_min + body.head_max) / 2

    place(parts["helmet"], 0.287, Vector((head_c.x, head_c.y + 0.015, 2.315)), 2.75, 2.65)
    weight_by(parts["helmet"], arm, lambda co, _i: {names["Head_Face"]: 1.0})

    shoulder_anchor = Vector((centre_x, 0.075, 2.05))
    place(parts["cape"], 0.207, shoulder_anchor, 3.15, 3.35)
    weight_by(parts["cape"], arm, lambda co, _i: (lambda p: {names["Body_Chest"]: 1 - p, names["Body_Pelvis"]: p})(clamp01((1.95 - co.z) / 0.75) * 0.8))

    place(parts["club"], 0.207, shoulder_anchor, 3.15, 3.35)
    weight_by(parts["club"], arm, lambda co, _i: {names["Body_Chest"]: 1.0})

    place(parts["belt"], 0.055, Vector((centre_x, 0.045, 1.38)), 2.55, 3.0)
    weight_by(parts["belt"], arm, lambda co, _i: {names["Body_Pelvis"]: 1.0})

    boots = parts["boots"]
    place(boots, -0.356, Vector((centre_x, 0.05, 0.0)), 2.75, 3.35)
    is_left = [v.co.x > centre_x for v in boots.data.vertices]
    # Tượng đứng dạng chân rộng hơn model: kéo từng chiếc ủng về đúng ống chân.
    for sign, leg_x in ((1, body.l_knee.x), (-1, 2 * centre_x - body.l_knee.x)):
        side = [v for v in boots.data.vertices if is_left[v.index] == (sign > 0)]
        if not side:
            continue
        top = [v.co for v in side if v.co.z > 0.32] or [v.co for v in side]
        bottom = [v.co for v in side if v.co.z < 0.1] or [v.co for v in side]
        tx, ty = sum(c.x for c in top) / len(top), sum(c.y for c in top) / len(top)
        bx = sum(c.x for c in bottom) / len(bottom)
        for v in side:
            lean = (bx - tx) * clamp01((0.4 - v.co.z) / 0.35)
            v.co.x += leg_x - tx - lean
            v.co.y += 0.045 - ty
    weight_by(
        boots,
        arm,
        lambda co, i: (
            lambda k, f: {names[("L" if k else "R") + "Leg_Calf"]: 1 - f, names[("L" if k else "R") + "Foot_Heel"]: f}
        )(is_left[i], clamp01((0.17 - co.z) / 0.08)),
    )

    chest_strap(by_name["Object_6"], arm, centre_x, mats)


def chest_strap(torso, arm, centre_x, mats):
    """Dây da chéo ngực + khoá vuông, ôm sát ngực và cử động theo thân."""
    start, end = Vector((centre_x - 0.15, -0.3, 2.07)), Vector((centre_x + 0.17, -0.3, 1.52))
    inv = torso.matrix_world.inverted()
    direction = (inv.to_3x3() @ Vector((0, 1, 0))).normalized()

    def on_chest(p, lift):
        hit, loc, _n, _i = torso.ray_cast(inv @ p, direction)
        world = torso.matrix_world @ loc if hit else Vector((p.x, -0.06, p.z))
        return world + Vector((0, -lift, 0))

    side = (end - start).cross(Vector((0, 1, 0))).normalized()

    def ribbon(name, a, b, half_width, lift, mat, steps):
        bm = bmesh.new()
        rows = []
        for i in range(steps + 1):
            p = a.lerp(b, i / steps)
            rows.append([bm.verts.new(on_chest(p + side * k * half_width, lift)) for k in (-1, -0.33, 0.33, 1)])
        for r0, r1 in zip(rows, rows[1:]):
            for k in range(3):
                bm.faces.new((r0[k], r1[k], r1[k + 1], r0[k + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm_to_object(bm, name, mat, uv_mode="flat")

    strap = ribbon("strap", start, end, 0.032, 0.014, mats["leather"], 20)
    mid_a, mid_b = start.lerp(end, 0.24), start.lerp(end, 0.38)
    buckle = ribbon("buckle", mid_a, mid_b, 0.05, 0.024, mats["gold"], 4)
    hole = ribbon("buckle_inner", start.lerp(end, 0.275), start.lerp(end, 0.345), 0.024, 0.029, mats["leather"], 3)

    beads = []
    for i in range(27):
        t = i / 26 * 2 - 1
        p = on_chest(Vector((centre_x + 0.105 * t, -0.3, 2.025 + 0.085 * t * t)), 0.018)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.016, matrix=Matrix.Translation(p))
        beads.append(bm_to_object(bm, f"necklace_{i}", mats["gold"], uv_mode="flat"))
    bpy.ops.object.select_all(action="DESELECT")
    for bead in beads:
        bead.select_set(True)
    bpy.context.view_layer.objects.active = beads[0]
    bpy.ops.object.join()
    necklace = beads[0]
    necklace.name = "necklace"

    groups = [g.name for g in torso.vertex_groups]
    pts = [(torso.matrix_world @ v.co, {groups[g.group]: g.weight for g in v.groups}) for v in torso.data.vertices]
    for obj in (strap, buckle, hole, necklace):
        weight_by(obj, arm, lambda co, _i: min(pts, key=lambda pw: (pw[0] - co).length_squared)[1])


# ---------------------------------------------------------------- main

def render_preview(arm, path):
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    h = mx.z - mn.z
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.2
    bpy.ops.mesh.primitive_plane_add(size=h * 3, location=((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, 0))
    floor = bpy.context.active_object
    floor.data.materials.append(bpy.data.materials.new("floor"))
    floor.data.materials[0].diffuse_color = (0.55, 0.6, 0.65, 1)
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x = 380
    sc.render.resolution_y = 480
    sc.render.film_transparent = True
    views = (("front", (0, -1)), ("back", (0, 1)))
    for view, (vx, vy) in views:
        for prefix in ("idle", "run", "attack", "skill"):
            act = next((a for a in bpy.data.actions if a.name.startswith(prefix)), None)
            if not act:
                continue
            arm.animation_data.action = act
            sc.frame_set(int(sum(act.frame_range) / 2))
            cam.location = ((mn.x + mx.x) / 2 + vx * 10, (mn.y + mx.y) / 2 + vy * 10, h * 0.5)
            cam.rotation_euler = (math.radians(90), 0, 0 if vy < 0 else math.pi)
            sc.render.filepath = f"{path}.{view}.{prefix}.png"
            bpy.ops.render.render(write_still=True)
    print("[builder] preview xong:", path)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :]
    ap = argparse.ArgumentParser()
    ap.add_argument("--outfit", required=True, choices=["white_fur_jacket", "elbaf_viking"])
    ap.add_argument("--out", required=True)
    ap.add_argument("--preview")
    ap.add_argument("--ref", help="elbaf_viking: tượng Tripo đã tách đế bằng scripts/outfit_crop_figure.py")
    args = ap.parse_args(argv)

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
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    body = Body(arm, meshes)

    img = bpy.data.images[0]
    img.name = f"luffy_{args.outfit}_tex"
    protect = None
    if args.outfit == "elbaf_viking":
        face = [o for o in meshes if o.name in ("Object_10", "Object_12")]
        protect = uv_mask(face, *img.size)
    paint_texture(img, args.outfit, protect)
    img.pack()

    if args.outfit == "elbaf_viking":
        if not args.ref:
            raise SystemExit("elbaf_viking cần --ref (model Tripo đã tách đế)")
        mats = {
            "skin": material("skin", make_texture("skin", (0.86, 0.6, 0.4), seed=1)),
            "gold": material("gold", make_texture("gold", (0.8, 0.6, 0.2), "metal", seed=2)),
            "leather": material("leather", make_texture("leather", (0.3, 0.17, 0.09), "wood", seed=3)),
        }
        dress_elbaf(body, arm, meshes, args.ref, mats)

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent == arm:
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=args.out,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="AUTO",
        export_jpeg_quality=88,
    )
    print("[builder] đã xuất", args.out)
    if args.preview:
        arm.animation_data_create()
        render_preview(arm, args.preview)


main()
