"""Biến một model trang phục tĩnh (Tripo, chưa có xương) thành trang phục chơi được trong game.

Lấy bộ xương + 8 animation (idle, run, attack, ...) của model tướng gốc, rồi:
  1. Xoay, căn chỉnh và thu phóng model mới cho khớp với tướng gốc.
  2. Tự dò tư thế tay/chân của model mới (tay buông, chữ A, ...) bằng cách xoay xương tướng gốc cho khớp.
  3. Chép trọng số xương từ thân tướng gốc sang model mới.
  4. Đưa model mới về đúng tư thế chữ T của bộ xương, để mọi animation cũ chạy đúng.
  5. Giảm đa giác, nén ảnh, xuất GLB.

Cách chạy:
  blender -b --python scripts/outfit_pipeline.py -- \
      --base public/models/heroes/luffy_post_ts.glb \
      --outfit /mnt/e/model_glb/xxx.glb \
      --out public/models/outfits/luffy_xxx.glb \
      --preview /tmp/luffy_xxx.png
Tùy chọn: --rotz (độ; nên đặt rõ, thường là -90 với model Tripo nhìn về +X),
          --height (mét theo tướng gốc, mặc định tự tính), --max-faces (mặc định 40000),
          --tex (mặc định 2048), --drop-below (cắt phần dưới, theo tỉ lệ chiều cao),
          --cape (áo choàng/váy dài: phần vải sau chân bám ngực, không bị chân kéo rách).
Model dạng tượng có đế/đồ trang trí: tách nhân vật trước bằng scripts/outfit_crop_figure.py.
"""

import argparse
import math
import sys

import bpy
import mathutils
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

ARM_CHAINS = {
    # bone tay trên, bone cẳng tay, dấu xoay để hạ tay xuống
    "L": ("LArm_Upper", "LArm_Fore", -1.0),
    "R": ("RArm_Upper", "RArm_Fore", 1.0),
}
LEG_BONES = {"L": ("LLeg_Thigh", -1.0), "R": ("RLeg_Thigh", 1.0)}
MAX_INFLUENCES = 4


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True)
    p.add_argument("--outfit", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--preview")
    p.add_argument("--rotz", type=float)
    p.add_argument("--height", type=float)
    p.add_argument("--max-faces", type=int, default=40000)
    p.add_argument("--tex", type=int, default=2048)
    p.add_argument("--drop-below", type=float, default=0.0)
    p.add_argument("--cape", action="store_true", help="trang phục có áo choàng/váy dài chạm đất")
    return p.parse_args(argv)


def find_bone(arm, prefix):
    for b in arm.pose.bones:
        if b.name.startswith(prefix):
            return b
    raise RuntimeError(f"Không tìm thấy xương {prefix}")


def world_bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    return mn, mx


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def apply_transform(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def join_meshes(meshes):
    for o in meshes:
        o.parent = None
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
        o.matrix_world = o.matrix_world.copy()
    bpy.context.view_layer.objects.active = meshes[0]
    for o in meshes:
        apply_transform(o)
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
    return meshes[0]


def posed_base_samples(arm, base_meshes):
    """Đỉnh của thân tướng gốc ở tư thế hiện tại (đã áp xương), toạ độ thế giới."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, tris, weights = [], [], []
    for o in base_meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        offset = len(verts)
        names = [g.name for g in o.vertex_groups]
        for v_src, v_ev in zip(o.data.vertices, me.vertices):
            verts.append(o.matrix_world @ v_ev.co)
            weights.append({names[g.group]: g.weight for g in v_src.groups if g.weight > 1e-4})
        me.calc_loop_triangles()
        for t in me.loop_triangles:
            tris.append(tuple(offset + i for i in t.vertices))
        ev.to_mesh_clear()
    return verts, tris, weights


def chamfer(sample_pts, sample_kd, base_verts):
    kd = KDTree(len(base_verts))
    for i, v in enumerate(base_verts):
        kd.insert(v, i)
    kd.balance()
    a = sum(kd.find(p)[2] for p in sample_pts) / len(sample_pts)
    step = max(1, len(base_verts) // 1500)
    pts = base_verts[::step]
    b = sum(sample_kd.find(p)[2] for p in pts) / len(pts)
    return a + b


def rotate_bone_world(arm, pbone, axis_world, angle):
    """Xoay xương quanh khớp của nó, theo trục trong không gian thế giới."""
    axis_arm = (arm.matrix_world.to_3x3().inverted() @ axis_world).normalized()
    head = pbone.matrix.to_translation()
    rot = Matrix.Rotation(angle, 4, axis_arm)
    pbone.matrix = Matrix.Translation(head) @ rot @ Matrix.Translation(-head) @ pbone.matrix
    bpy.context.view_layer.update()


def fit_pose(arm, base_meshes, outfit_pts):
    """Dò góc hạ tay / gập khuỷu / dạng chân sao cho thân gốc khớp model mới nhất."""
    skd = KDTree(len(outfit_pts))
    for i, p in enumerate(outfit_pts):
        skd.insert(p, i)
    skd.balance()
    forward = Vector((0, 1, 0))  # hạ tay = xoay quanh trục trước-sau

    def score():
        verts, _, _ = posed_base_samples(arm, base_meshes)
        return chamfer(outfit_pts, skd, verts)

    best = {"arm": 0.0, "fore": 0.0, "leg": 0.0}

    def apply(params):
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()
        for side, (upper, fore, sign) in ARM_CHAINS.items():
            rotate_bone_world(arm, find_bone(arm, upper), forward, sign * math.radians(params["arm"]))
            rotate_bone_world(arm, find_bone(arm, fore), forward, sign * math.radians(params["fore"]))
        for side, (thigh, sign) in LEG_BONES.items():
            rotate_bone_world(arm, find_bone(arm, thigh), forward, -sign * math.radians(params["leg"]))

    best_score = None
    for key, grid in (
        ("arm", range(0, 100, 5)),
        ("fore", range(-10, 60, 5)),
        ("leg", range(-4, 16, 2)),
        ("arm", [best["arm"] + d for d in (-4, -2, 0, 2, 4)]),
    ):
        for val in grid:
            trial = dict(best, **{key: val})
            apply(trial)
            s = score()
            if best_score is None or s < best_score:
                best_score, best = s, trial
    apply(best)
    print(f"[pipeline] tư thế khớp nhất: {best}, sai số {best_score:.4f}")
    return best


MAJOR_PREFIXES = (
    "Body_Pelvis", "Body_Belly", "Body_Chest", "Head_Neck", "Head_Face",
    "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Palm",
    "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Palm",
    "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
    "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
)


def major_of(bone):
    """Xương chính gần nhất (chính nó hoặc tổ tiên) của một xương phụ như tóc, áo choàng."""
    while bone:
        if bone.name.startswith(MAJOR_PREFIXES):
            return bone.name
        bone = bone.parent
    return None


def build_regions(arm):
    majors = [b for b in arm.data.bones if b.name.startswith(MAJOR_PREFIXES)]
    mw = arm.matrix_world
    segs, allowed = {}, {}
    for b in majors:
        pb = arm.pose.bones[b.name]
        head = mw @ pb.matrix.to_translation()
        kids = [c for c in majors if major_of(c.parent) == b.name]
        if kids:
            tail = sum((mw @ arm.pose.bones[k.name].matrix.to_translation() for k in kids), Vector()) / len(kids)
        else:
            tail = mw @ (pb.matrix @ Vector((0, b.length, 0)))
        segs[b.name] = (head, tail)
        near = {b.name}
        parent_major = major_of(b.parent)
        if parent_major:
            near.add(parent_major)
        near.update(k.name for k in kids)
        allowed[b.name] = near
    return segs, allowed


def seg_dist(p, a, b):
    ab = b - a
    t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length


def transfer_weights(outfit, arm, base_verts, base_weights, cape=False):
    segs, allowed = build_regions(arm)
    bone_major = {b.name: major_of(b) for b in arm.data.bones}
    neck_z = segs[next(n for n in segs if n.startswith("Head_Neck"))][0].z
    head_names = {n for n in segs if n.startswith(("Head_Neck", "Head_Face"))}
    torso_names = [n for n in segs if n.startswith(("Body_Pelvis", "Body_Belly", "Body_Chest"))]
    feet_z = min(v.z for v in base_verts)
    height = max(v.z for v in base_verts) - feet_z
    # Bán kính tối đa quanh xương tay/chân; xa hơn thì coi là vải rời (áo choàng, váy).
    # Không áp cho bàn tay, bàn chân (dép, găng nằm sát xương ngắn nên dễ bị tính nhầm là vải rời).
    limb_radius = {}
    for n in segs:
        if n[0] in "LR":
            kind = n[1:].split("_")[0] + "_" + n[1:].split("_")[1]
            if kind in ("Arm_Upper", "Arm_Fore"):
                limb_radius[n[1:]] = 0.07 * height
            elif kind in ("Leg_Thigh", "Leg_Calf"):
                limb_radius[n[1:]] = 0.06 * height
    forced = set()
    chest_name = next(n for n in segs if n.startswith("Body_Chest"))

    def dominant_major(w):
        if not w:
            return None
        return bone_major.get(max(w.items(), key=lambda kv: kv[1])[0])

    # Một KDTree cho mỗi vùng, chỉ chứa đỉnh gốc thuộc các xương được phép của vùng đó.
    base_major = [dominant_major(w) for w in base_weights]
    trees = {}
    for region, ok in allowed.items():
        idx = [i for i, m in enumerate(base_major) if m in ok]
        if not idx:
            continue
        kd = KDTree(len(idx))
        for j, i in enumerate(idx):
            kd.insert(base_verts[i], j)
        kd.balance()
        trees[region] = (kd, idx)

    mw = outfit.matrix_world
    raw = []
    for v in outfit.data.vertices:
        p = mw @ v.co
        candidates = head_names if p.z > neck_z else segs.keys()
        region = min(candidates, key=lambda n: seg_dist(p, *segs[n]))
        # Áo choàng, váy, vạt áo ở xa tay chân thì đi theo thân, không bị chân/tay kéo rách.
        limit = limb_radius.get(region[1:]) if region[0] in "LR" else None
        if limit:
            a, b = segs[region]
            ab = b - a
            t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            closest = a + ab * t
            behind_leg = cape and region[1:4] == "Leg" and (p.y - closest.y) > 0.035 * height
            if (p - closest).length > limit or behind_leg:
                # Bám ngực: ngực ít xoay hơn hông khi ngồi thấp, nên áo choàng không bị hất loe ra.
                nearest_torso = min(torso_names, key=lambda n: seg_dist(p, *segs[n]))
                region = chest_name if cape and p.z < segs[chest_name][0].z else nearest_torso
                forced.add(len(raw))
        mix = {}
        if region in trees:
            kd, idx = trees[region]
            for _co, j, d in kd.find_n(p, 6):
                wd = 1.0 / max(d, 1e-4) ** 2
                for g, w in base_weights[idx[j]].items():
                    if bone_major.get(g) in allowed[region]:
                        mix[g] = mix.get(g, 0.0) + w * wd
        if not mix:
            mix = {region: 1.0}
        total = sum(mix.values())
        raw.append({g: w / total for g, w in mix.items()})

    # Làm mượt trọng số theo cạnh lưới để chỗ nối giữa các vùng không bị gãy.
    # Đỉnh trùng vị trí (đường may UV của Tripo) phải nhận cùng trọng số, nếu không lưới sẽ rách khi cử động.
    cluster_of, clusters = [], {}
    for v in outfit.data.vertices:
        key = (round(v.co.x, 5), round(v.co.y, 5), round(v.co.z, 5))
        cluster_of.append(clusters.setdefault(key, len(clusters)))
    members = [[] for _ in range(len(clusters))]
    for i, c in enumerate(cluster_of):
        members[c].append(i)
    neighbors = [set() for _ in outfit.data.vertices]
    for e in outfit.data.edges:
        a, b = e.vertices
        for x in members[cluster_of[a]]:
            neighbors[x].add(b)
        for x in members[cluster_of[b]]:
            neighbors[x].add(a)
    for _ in range(6 if cape else 3):
        smoothed = []
        for i, w in enumerate(raw):
            acc = dict((g, x * 2.0) for g, x in w.items())
            for n in neighbors[i]:
                if cape and i in forced and n not in forced:
                    continue  # vải bám thân giữ cứng, không nhận trọng số chân
                for g, x in raw[n].items():
                    acc[g] = acc.get(g, 0.0) + x
            total = sum(acc.values())
            smoothed.append({g: x / total for g, x in acc.items()})
        raw = smoothed
    for group in members:
        if len(group) > 1:
            acc = {}
            for i in group:
                for g, x in raw[i].items():
                    acc[g] = acc.get(g, 0.0) + x / len(group)
            for i in group:
                raw[i] = acc

    per_vertex = []
    for w in raw:
        top = sorted(w.items(), key=lambda kv: -kv[1])[:MAX_INFLUENCES]
        total = sum(x for _, x in top) or 1.0
        per_vertex.append([(g, x / total) for g, x in top])
    for v_idx, infl in enumerate(per_vertex):
        for g, w in infl:
            vg = outfit.vertex_groups.get(g) or outfit.vertex_groups.new(name=g)
            vg.add([v_idx], w, "REPLACE")
    return per_vertex


def unpose_to_rest(arm, outfit, per_vertex):
    """Đưa model (đang ở tư thế đã dò) về tư thế nghỉ chữ T của bộ xương."""
    arm_inv = arm.matrix_world.inverted()
    skin = {}
    for pb in arm.pose.bones:
        skin[pb.name] = pb.matrix @ pb.bone.matrix_local.inverted()
    mw = outfit.matrix_world
    for v, infl in zip(outfit.data.vertices, per_vertex):
        p_arm = arm_inv @ (mw @ v.co)
        m = Matrix(((0, 0, 0, 0),) * 4)
        for g, w in infl:
            m = m + skin[g] * w if g in skin else m + Matrix.Identity(4) * w
        try:
            v.co = m.inverted() @ p_arm
        except ValueError:
            v.co = p_arm
    outfit.parent = arm
    outfit.matrix_parent_inverse = Matrix.Identity(4)
    outfit.matrix_basis = Matrix.Identity(4)
    mod = outfit.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def shrink_images(tex_size):
    for img in bpy.data.images:
        if img.size[0] > tex_size or img.size[1] > tex_size:
            scale = tex_size / max(img.size)
            img.scale(max(1, int(img.size[0] * scale)), max(1, int(img.size[1] * scale)))


def render_preview(arm, outfit, path):
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    mn, mx = world_bbox([outfit])
    h = mx.z - mn.z
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.25
    cam.location = ((mn.x + mx.x) / 2, mn.y - 10, mn.z + h / 2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x = 360
    sc.render.resolution_y = 480
    sc.render.film_transparent = True
    bpy.ops.mesh.primitive_plane_add(size=h * 3, location=((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    floor = bpy.context.active_object
    floor.data.materials.append(bpy.data.materials.new("floor"))
    floor.data.materials[0].diffuse_color = (0.55, 0.6, 0.65, 1)
    cam.data.ortho_scale = h * 1.45
    cam.location.z += h * 0.12
    cam.rotation_euler = (math.radians(84), 0, 0)
    frames = []
    for action_prefix in ("idle", "run", "attack", "skill"):
        act = next((a for a in bpy.data.actions if a.name.startswith(action_prefix)), None)
        if not act:
            continue
        arm.animation_data_create()
        arm.animation_data.action = act
        f0, f1 = act.frame_range
        sc.frame_set(int((f0 + f1) / 2))
        out = f"{path}.{action_prefix}.png"
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
        frames.append(out)
    print("[pipeline] preview:", " ".join(frames))


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    base_objs = import_glb(args.base)
    arm = next(o for o in base_objs if o.type == "ARMATURE")
    base_meshes = [o for o in base_objs if o.type == "MESH" and o.parent == arm and o.vertex_groups]
    for o in base_objs:
        if o.type == "MESH" and o not in base_meshes:
            bpy.data.objects.remove(o, do_unlink=True)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    bmn, bmx = world_bbox(base_meshes)

    outfit_objs = import_glb(args.outfit)
    outfit_meshes = [o for o in outfit_objs if o.type == "MESH"]
    outfit = join_meshes(outfit_meshes)
    for o in outfit_objs:
        if o.name in bpy.data.objects and o != outfit and o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)

    # Cắt đế tượng (nếu có) trước khi đo chiều cao.
    if args.drop_below > 0:
        omn, omx = world_bbox([outfit])
        cut = omn.z + (omx.z - omn.z) * args.drop_below
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        for v in outfit.data.vertices:
            v.select = v.co.z < cut
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.delete(type="VERT")
        bpy.ops.object.mode_set(mode="OBJECT")

    # Giảm đa giác sớm để các bước sau nhanh.
    if len(outfit.data.polygons) > args.max_faces:
        dec = outfit.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = args.max_faces / len(outfit.data.polygons)
        bpy.context.view_layer.objects.active = outfit
        bpy.ops.object.modifier_apply(modifier=dec.name)

    target_h = args.height or (bmx.z - bmn.z)
    pelvis = arm.matrix_world @ find_bone(arm, "Body_Pelvis").bone.head_local

    def place(rotz_deg):
        outfit.matrix_world = Matrix.Identity(4)
        outfit.rotation_mode = "XYZ"
        outfit.rotation_euler = (0, 0, math.radians(rotz_deg))
        bpy.context.view_layer.update()
        omn, omx = world_bbox([outfit])
        s = target_h / (omx.z - omn.z)
        outfit.scale = (s, s, s)
        bpy.context.view_layer.update()
        omn, omx = world_bbox([outfit])
        outfit.location = (
            outfit.location.x + pelvis.x - (omn.x + omx.x) / 2,
            outfit.location.y + pelvis.y - (omn.y + omx.y) / 2,
            outfit.location.z + bmn.z - omn.z,
        )
        bpy.context.view_layer.update()

    def sample_points():
        mw = outfit.matrix_world
        step = max(1, len(outfit.data.vertices) // 3000)
        return [mw @ outfit.data.vertices[i].co for i in range(0, len(outfit.data.vertices), step)]

    if args.rotz is None:
        # Tự dò hướng: chọn góc mà vai nằm ngang theo trục X giống tướng gốc.
        best = None
        for rz in (0, 90, 180, 270):
            place(rz)
            pts = sample_points()
            kd = KDTree(len(pts))
            for i, p in enumerate(pts):
                kd.insert(p, i)
            kd.balance()
            verts, _, _ = posed_base_samples(arm, base_meshes)
            s = chamfer(pts, kd, verts)
            if best is None or s < best[0]:
                best = (s, rz)
        rotz = best[1]
        print(f"[pipeline] hướng tự dò: xoay {rotz}°")
    else:
        rotz = args.rotz
    place(rotz)
    apply_transform(outfit)

    fit_pose(arm, base_meshes, sample_points())
    base_verts, _base_tris, base_weights = posed_base_samples(arm, base_meshes)
    per_vertex = transfer_weights(outfit, arm, base_verts, base_weights, cape=args.cape)
    unpose_to_rest(arm, outfit, per_vertex)

    for o in base_meshes:
        bpy.data.objects.remove(o, do_unlink=True)
    outfit.name = "outfit_body"
    shrink_images(args.tex)

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    outfit.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=args.out,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_skins=True,
        export_image_format="JPEG",
        export_jpeg_quality=88,
        export_apply=False,
    )
    print(f"[pipeline] đã xuất {args.out}: {len(outfit.data.vertices)} đỉnh")
    if args.preview:
        render_preview(arm, outfit, args.preview)


main()
