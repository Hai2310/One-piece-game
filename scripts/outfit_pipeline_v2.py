"""Multi-Rig Anime Outfit Converter & Style-Sync Pipeline (Blender 4.2 + PIL).

Converts static Tripo `.glb` models into rigged, game-ready, anime-styled `.glb`
outfits matching existing game heroes across all 3 rig schemas (`BANDAI`,
`RIGIFY_SIMPLE`, `BIP001`), with:
  - Fast pre-decimation (>150k polys -> 120k), pedestal/part/diorama cleanup
  - Auto orientation + pose fitting + scale-safe weight transfer + unpose-to-rest
  - Matte anime diffuse normalization + subtle inverted-hull manga ink outline
  - Draco L6 + WebP (max 1024px) GLB export + fresh re-import verification
  - 4-panel QA sheet (`--qa`) and 512x640 JPEG skin card portrait (`--portrait`)
  - Optional raw GLB orientation/stand scout thumbnail mode (`--scout`)
"""

from __future__ import annotations

import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

MAX_INFLUENCES = 4

RIG_SCHEMAS = {
    "BANDAI": {
        "pelvis": "Body_Pelvis",
        "torso": ("Body_Pelvis", "Body_Belly", "Body_Chest"),
        "chest": "Body_Chest",
        "neck": "Head_Neck",
        "head": ("Head_Neck", "Head_Face"),
        "arm_L": ("LArm_Upper", "LArm_Fore", -1.0),
        "arm_R": ("RArm_Upper", "RArm_Fore", 1.0),
        "leg_L": ("LLeg_Thigh", -1.0),
        "leg_R": ("RLeg_Thigh", 1.0),
        "calf_prefixes": ("LLeg_Calf", "RLeg_Calf"),
        "majors": (
            "Body_Pelvis", "Body_Belly", "Body_Chest",
            "Head_Neck", "Head_Face",
            "LArm_Clavicle", "LArm_Upper", "LArm_Fore", "LHand_Palm",
            "RArm_Clavicle", "RArm_Upper", "RArm_Fore", "RHand_Palm",
            "LLeg_Thigh", "LLeg_Calf", "LFoot_Heel", "LFoot_Toe",
            "RLeg_Thigh", "RLeg_Calf", "RFoot_Heel", "RFoot_Toe",
        ),
    },
    "RIGIFY_SIMPLE": {
        "pelvis": "hips",
        "torso": ("hips", "spine", "chest"),
        "chest": "chest",
        "neck": "head",
        "head": ("head",),
        "arm_L": ("upper_arm.L", "forearm.L", -1.0),
        "arm_R": ("upper_arm.R", "forearm.R", 1.0),
        "leg_L": ("thigh.L", -1.0),
        "leg_R": ("thigh.R", 1.0),
        "calf_prefixes": ("shin.L", "shin.R"),
        "majors": (
            "hips", "spine", "chest", "head",
            "upper_arm.L", "forearm.L", "hand.L",
            "upper_arm.R", "forearm.R", "hand.R",
            "thigh.L", "shin.L", "foot.L",
            "thigh.R", "shin.R", "foot.R",
        ),
    },
    "BIP001": {
        "pelvis": "Bip001 Pelvis",
        "torso": ("Bip001 Pelvis", "Bip001 Spine", "Bip001 Spine1"),
        "chest": "Bip001 Spine1",
        "neck": "Bip001 Neck",
        "head": ("Bip001 Neck", "Bip001 Head"),
        "arm_L": ("Bip001 L UpperArm", "Bip001 L Forearm", -1.0),
        "arm_R": ("Bip001 R UpperArm", "Bip001 R Forearm", 1.0),
        "leg_L": ("Bip001 L Thigh", -1.0),
        "leg_R": ("Bip001 R Thigh", 1.0),
        "calf_prefixes": ("Bip001 L Calf", "Bip001 R Calf"),
        "majors": (
            "Bip001 Pelvis", "Bip001 Spine", "Bip001 Spine1",
            "Bip001 Neck", "Bip001 Head",
            "Bip001 L Clavicle", "Bip001 L UpperArm", "Bip001 L Forearm", "Bip001 L Hand",
            "Bip001 R Clavicle", "Bip001 R UpperArm", "Bip001 R Forearm", "Bip001 R Hand",
            "Bip001 L Thigh", "Bip001 L Calf", "Bip001 L Foot", "Bip001 L Toe0",
            "Bip001 R Thigh", "Bip001 R Calf", "Bip001 R Foot", "Bip001 R Toe0",
        ),
    },
}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--base", help="Base hero GLB path")
    p.add_argument("--outfit", required=True, help="Raw Tripo outfit GLB path")
    p.add_argument("--out", help="Output rigged GLB path")
    p.add_argument("--qa", help="Output 4-panel QA PNG path")
    p.add_argument("--portrait", help="Output 512x640 JPG portrait path")
    p.add_argument("--scout", help="Scout mode: output prefix for front/back/side raw views")
    p.add_argument("--rotz", type=float, default=None)
    p.add_argument("--height", type=float, default=None)
    p.add_argument("--max-faces", type=int, default=32000)
    p.add_argument("--tex", type=int, default=1024)
    p.add_argument("--drop-parts", default="", help="Comma-separated mesh names to remove before joining")
    p.add_argument("--crop-axis", default="", help="Normalized axis crop e.g. x:0.0:0.52 or y:0.48:1.0")
    p.add_argument("--drop-below", type=float, default=0.0, help="Drop vertices below normalized Z fraction")
    p.add_argument("--keep-largest-island", action="store_true")
    p.add_argument("--cape", action="store_true", help="Keep trailing cape/skirt/coat attached to chest/torso")
    p.add_argument("--outline-scale", type=float, default=0.0014)
    p.add_argument("--no-outline", action="store_true")
    p.add_argument("--no-fit", action="store_true", help="Bind outfit directly to base rest pose without fit_pose")
    return p.parse_args(argv)


def detect_rig_schema(arm):
    names = {b.name for b in arm.data.bones}
    if any(n.startswith("Body_Pelvis") for n in names):
        return "BANDAI", RIG_SCHEMAS["BANDAI"]
    if "hips" in names and "upper_arm.L" in names:
        return "RIGIFY_SIMPLE", RIG_SCHEMAS["RIGIFY_SIMPLE"]
    if any(n.startswith("Bip001 Pelvis") for n in names):
        return "BIP001", RIG_SCHEMAS["BIP001"]
    raise RuntimeError(f"Unsupported rig schema. Sample bones: {sorted(names)[:12]}")


def find_bone(arm, prefix):
    # Exact match first, then prefix + '_' (so Bip001 Spine never matches Bip001 Spine1), then prefix
    for b in arm.pose.bones:
        if b.name == prefix:
            return b
    for b in arm.pose.bones:
        if b.name.startswith(prefix + "_"):
            return b
    for b in arm.pose.bones:
        if b.name.startswith(prefix):
            return b
    raise RuntimeError(f"Bone not found for prefix {prefix!r}")


def matches_prefix(name, prefix):
    if name == prefix or name.startswith(prefix + "_"):
        return True
    # Only allow open prefix when not shadowed (e.g. Head_Face_06 matches Head_Face)
    return name.startswith(prefix) and (
        len(name) == len(prefix) or not name[len(prefix)].isdigit()
    )


def world_bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    return mn, mx


def evaluated_world_bbox(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        eo = o.evaluated_get(dg)
        mw = eo.matrix_world
        step = max(1, len(eo.data.vertices) // 1500)
        for i in range(0, len(eo.data.vertices), step):
            pts.append(mw @ eo.data.vertices[i].co)
    if not pts:
        return world_bbox(objs)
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
    for o in meshes:
        o.matrix_world = o.matrix_world.copy()
        apply_transform(o)
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
    return meshes[0]


def decimate_obj(obj, target_faces):
    n = len(obj.data.polygons)
    if n <= target_faces:
        return
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.ratio = max(0.005, float(target_faces) / float(n))
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def crop_and_clean_outfit(outfit, crop_axis, drop_below, keep_largest):
    if not crop_axis and drop_below <= 0.0 and not keep_largest:
        return outfit

    # Pre-decimate ultra-dense Tripo meshes before Python vertex loops
    if len(outfit.data.polygons) > 150000:
        decimate_obj(outfit, 120000)

    apply_transform(outfit)
    omn, omx = world_bbox([outfit])

    do_delete = False
    axis_idx, min_v, max_v = None, None, None
    if crop_axis:
        ax_s, lo_s, hi_s = crop_axis.split(":")
        axis_idx = {"x": 0, "y": 1, "z": 2}[ax_s.lower()]
        span = omx[axis_idx] - omn[axis_idx]
        min_v = omn[axis_idx] + span * float(lo_s)
        max_v = omn[axis_idx] + span * float(hi_s)
        do_delete = True

    z_cut = None
    if drop_below > 0.0:
        z_cut = omn.z + (omx.z - omn.z) * drop_below
        do_delete = True

    if do_delete:
        bpy.context.view_layer.objects.active = outfit
        bpy.ops.object.select_all(action="DESELECT")
        outfit.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        for v in outfit.data.vertices:
            sel = False
            if axis_idx is not None and (v.co[axis_idx] < min_v or v.co[axis_idx] > max_v):
                sel = True
            if z_cut is not None and v.co.z < z_cut:
                sel = True
            v.select = sel
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.delete(type="VERT")
        bpy.ops.object.mode_set(mode="OBJECT")

    if keep_largest or crop_axis or drop_below > 0.0:
        bpy.context.view_layer.objects.active = outfit
        bpy.ops.object.select_all(action="DESELECT")
        outfit.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.separate(type="LOOSE")
        bpy.ops.object.mode_set(mode="OBJECT")
        parts = sorted(
            [o for o in bpy.context.selected_objects if o.type == "MESH"] or [outfit],
            key=lambda x: -len(x.data.vertices),
        )
        largest_n = len(parts[0].data.vertices)
        kept = [parts[0]]
        for p in parts[1:]:
            if len(p.data.vertices) < 0.025 * largest_n:
                bpy.data.objects.remove(p, do_unlink=True)
            else:
                kept.append(p)
        outfit = join_meshes(kept)

    return outfit


def posed_base_samples(arm, base_meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    verts, weights = [], []
    for o in base_meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        names = [g.name for g in o.vertex_groups]
        for v_src, v_ev in zip(o.data.vertices, me.vertices):
            verts.append(o.matrix_world @ v_ev.co)
            weights.append({names[g.group]: g.weight for g in v_src.groups if g.weight > 1e-4})
        ev.to_mesh_clear()
    return verts, weights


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
    axis_arm = (arm.matrix_world.to_3x3().inverted() @ axis_world).normalized()
    head = pbone.matrix.to_translation()
    rot = Matrix.Rotation(angle, 4, axis_arm)
    pbone.matrix = Matrix.Translation(head) @ rot @ Matrix.Translation(-head) @ pbone.matrix
    bpy.context.view_layer.update()


def fit_pose(arm, schema, base_meshes, outfit_pts):
    skd = KDTree(len(outfit_pts))
    for i, p in enumerate(outfit_pts):
        skd.insert(p, i)
    skd.balance()
    forward = Vector((0, 1, 0))

    arm_l = schema["arm_L"]
    arm_r = schema["arm_R"]
    leg_l = schema["leg_L"]
    leg_r = schema["leg_R"]

    def score():
        verts, _ = posed_base_samples(arm, base_meshes)
        return chamfer(outfit_pts, skd, verts)

    best = {"arm": 0.0, "fore": 0.0, "leg": 0.0}

    def apply_p(params):
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()
        for upper, fore, sign in (arm_l, arm_r):
            rotate_bone_world(arm, find_bone(arm, upper), forward, sign * math.radians(params["arm"]))
            rotate_bone_world(arm, find_bone(arm, fore), forward, sign * math.radians(params["fore"]))
        for thigh, sign in (leg_l, leg_r):
            rotate_bone_world(arm, find_bone(arm, thigh), forward, -sign * math.radians(params["leg"]))

    best_score = None
    for key, grid in (
        ("arm", range(0, 100, 5)),
        ("fore", range(-10, 60, 5)),
        ("leg", range(-4, 16, 2)),
        ("arm", [best["arm"] + d for d in (-4, -2, 0, 2, 4)]),
    ):
        if key == "arm" and best_score is not None and grid == [0]:
            pass
        vals = [best["arm"] + d for d in (-4, -2, 0, 2, 4)] if (key == "arm" and best_score is not None) else grid
        for val in vals:
            trial = dict(best, **{key: val})
            apply_p(trial)
            s = score()
            if best_score is None or s < best_score:
                best_score, best = s, trial
    apply_p(best)
    print(f"[pipeline_v2] fit_pose: {best}, chamfer={best_score:.5f}")
    return best


def build_major_lookup(schema):
    # Longest prefixes first so 'Bip001 Spine1' precedes 'Bip001 Spine'
    return sorted(schema["majors"], key=lambda s: -len(s))


def major_of(bone, ordered_majors):
    while bone:
        for pref in ordered_majors:
            if matches_prefix(bone.name, pref):
                return bone.name
        bone = bone.parent
    return None


def build_regions(arm, schema):
    ordered = build_major_lookup(schema)
    majors = []
    for b in arm.data.bones:
        if any(matches_prefix(b.name, pref) for pref in ordered):
            majors.append(b)
    mw = arm.matrix_world
    segs, allowed = {}, {}
    for b in majors:
        pb = arm.pose.bones[b.name]
        head = mw @ pb.matrix.to_translation()
        kids = [c for c in majors if major_of(c.parent, ordered) == b.name]
        if kids:
            tail = sum((mw @ arm.pose.bones[k.name].matrix.to_translation() for k in kids), Vector()) / len(kids)
        else:
            tail = mw @ (pb.matrix @ Vector((0, b.length, 0)))
        segs[b.name] = (head, tail)
        near = {b.name}
        parent_major = major_of(b.parent, ordered)
        if parent_major:
            near.add(parent_major)
        near.update(k.name for k in kids)
        allowed[b.name] = near
    return segs, allowed, ordered


def seg_dist(p, a, b):
    ab = b - a
    t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length


def transfer_weights(outfit, arm, schema, base_verts, base_weights, cape=False):
    segs, allowed, ordered = build_regions(arm, schema)
    bone_major = {b.name: major_of(b, ordered) for b in arm.data.bones}

    neck_name = find_bone(arm, schema["neck"]).name
    neck_z = segs[neck_name][0].z
    head_names = {n for n in segs if any(matches_prefix(n, hp) for hp in schema["head"])}
    torso_names = [n for n in segs if any(matches_prefix(n, tp) for tp in schema["torso"])]
    pelvis_name = find_bone(arm, schema["pelvis"]).name
    chest_name = find_bone(arm, schema["chest"]).name

    feet_z = min(v.z for v in base_verts)
    height = max(1e-4, max(v.z for v in base_verts) - feet_z)
    d_floor = max(1e-6, height * 1e-4)

    arm_prefixes = (schema["arm_L"][0], schema["arm_L"][1], schema["arm_R"][0], schema["arm_R"][1])
    leg_prefixes = (schema["leg_L"][0], schema["leg_R"][0]) + tuple(schema["calf_prefixes"])
    limb_radius = {}
    leg_region_names = set()
    for n in segs:
        if any(matches_prefix(n, ap) for ap in arm_prefixes):
            limb_radius[n] = 0.07 * height
        elif any(matches_prefix(n, lp) for lp in leg_prefixes):
            limb_radius[n] = 0.06 * height
            leg_region_names.add(n)

    def dominant_major(w):
        if not w:
            return None
        return bone_major.get(max(w.items(), key=lambda kv: kv[1])[0])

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
    forced = set()
    raw = []
    for v in outfit.data.vertices:
        p = mw @ v.co
        candidates = head_names if p.z > neck_z else segs.keys()
        region = min(candidates, key=lambda n: seg_dist(p, *segs[n]))
        limit = limb_radius.get(region)
        if limit:
            a, b = segs[region]
            ab = b - a
            t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            closest = a + ab * t
            behind_leg = cape and (region in leg_region_names) and (p.y - closest.y) > 0.030 * height
            if (p - closest).length > limit or behind_leg:
                nearest_torso = min(torso_names, key=lambda n: seg_dist(p, *segs[n]))
                if cape and (region in leg_region_names) and p.z < segs[pelvis_name][0].z:
                    region = pelvis_name
                elif cape and p.z < segs[chest_name][0].z:
                    region = nearest_torso
                else:
                    region = nearest_torso
                forced.add(len(raw))
        mix = {}
        if region in trees:
            kd, idx = trees[region]
            for _co, j, d in kd.find_n(p, 6):
                wd = 1.0 / (max(d, d_floor) ** 2)
                for g, w in base_weights[idx[j]].items():
                    maj = bone_major.get(g)
                    if maj in allowed[region]:
                        mix[maj] = mix.get(maj, 0.0) + w * wd
        if not mix:
            mix = {region: 1.0}
        total = sum(mix.values())
        raw.append({g: w / total for g, w in mix.items()})

    # Scale-safe weld clustering for Tripo UV seams so limbs never split along seams
    cluster_of, clusters = [], {}
    for v in outfit.data.vertices:
        key = (round(v.co.x / d_floor), round(v.co.y / d_floor), round(v.co.z / d_floor))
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
    for _ in range(10 if cape else 4):
        smoothed = []
        for i, w in enumerate(raw):
            acc = {g: x * 2.0 for g, x in w.items()}
            for n in neighbors[i]:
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
    arm_inv = arm.matrix_world.inverted()
    skin_inv = {}
    for pb in arm.pose.bones:
        m = pb.matrix @ pb.bone.matrix_local.inverted()
        try:
            skin_inv[pb.name] = m.inverted()
        except ValueError:
            skin_inv[pb.name] = Matrix.Identity(4)
    mw = outfit.matrix_world
    ident = Matrix.Identity(4)
    for v, infl in zip(outfit.data.vertices, per_vertex):
        p_arm = arm_inv @ (mw @ v.co)
        rest_pt = Vector((0.0, 0.0, 0.0))
        for g, w in infl:
            rest_pt += (skin_inv.get(g, ident) @ p_arm) * w
        v.co = rest_pt
    outfit.parent = arm
    outfit.matrix_parent_inverse = Matrix.Identity(4)
    outfit.matrix_basis = Matrix.Identity(4)
    mod = outfit.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def sync_anime_materials(outfit):
    """Strip oily Tripo PBR specular/roughness maps; apply crisp matte anime shading."""
    for mat in outfit.data.materials:
        if not mat or not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        for inp_name, default_val in (
            ("Metallic", 0.0),
            ("Roughness", 0.80),
            ("Specular IOR Level", 0.14),
            ("Coat Weight", 0.0),
        ):
            inp = bsdf.inputs.get(inp_name)
            if inp is not None:
                for lk in list(inp.links):
                    nt.links.remove(lk)
                inp.default_value = default_val
        for node in nt.nodes:
            if node.type == "NORMAL_MAP":
                str_in = node.inputs.get("Strength")
                if str_in is not None and not str_in.is_linked:
                    str_in.default_value = min(float(str_in.default_value), 0.35)


def add_anime_outline_shell(arm, outfit, outline_scale=0.0014):
    if outline_scale <= 0.0:
        return None
    # Measure mesh height in outfit local space (so armature 0.01 scale is respected!)
    zs = [v.co.z for v in outfit.data.vertices]
    local_h = max(1e-4, max(zs) - min(zs))
    thickness = local_h * outline_scale

    ink_mat = bpy.data.materials.new("Outfit_Anime_Outline")
    ink_mat.use_nodes = True
    bsdf = next(n for n in ink_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.016, 0.012, 0.032, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Metallic"].default_value = 0.0
    ink_mat.use_backface_culling = True

    dup = outfit.copy()
    dup.data = outfit.data.copy()
    dup.name = outfit.name + "_Outline"
    bpy.context.collection.objects.link(dup)
    dup.parent = arm
    dup.matrix_parent_inverse = outfit.matrix_parent_inverse.copy()
    dup.matrix_basis = outfit.matrix_basis.copy()
    dup.data.materials.clear()
    dup.data.materials.append(ink_mat)

    bm = bmesh.new()
    bm.from_mesh(dup.data)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(dup.data)
    bm.free()
    return dup


def shrink_images(tex_size):
    for img in bpy.data.images:
        if img.size[0] > 0 and max(img.size) > tex_size:
            scale = tex_size / float(max(img.size))
            img.scale(max(1, int(round(img.size[0] * scale))), max(1, int(round(img.size[1] * scale))))
            img.pack()
        elif img.packed_file is None and img.has_data:
            try:
                img.pack()
            except RuntimeError:
                pass


def render_qa_and_portrait(out_glb, qa_path, portrait_path):
    """Re-import the final Draco GLB and render 4-panel QA + 512x640 anime portrait."""
    import json
    import subprocess

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=out_glb)
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    arm = arms[0] if arms else None
    body_meshes = [o for o in meshes if "outline" not in o.name.lower()] or meshes

    if arm and arm.animation_data:
        arm.animation_data.action = None
    if arm:
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    mn, mx = world_bbox(body_meshes)
    h = max(0.01, mx.z - mn.z)
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5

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

    def aim_cam(cam_obj, target_pt, offset_vec):
        cam_obj.location = Vector(target_pt) + Vector(offset_vec)
        direction = (Vector(target_pt) - cam_obj.location).normalized()
        cam_obj.rotation_mode = "QUATERNION"
        cam_obj.rotation_quaternion = direction.to_track_quat("-Z", "Y")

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
            ("IDLE MID", idle_act, (dist * 0.40, -dist * 0.90, dist * 0.05)),
            ("RUN/ATK", run_act, (-dist * 0.45, -dist * 0.88, dist * 0.05)),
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
            pmn, pmx = evaluated_world_bbox(body_meshes)
            ph = max(0.01, pmx.z - pmn.z)
            pcx = (pmn.x + pmx.x) * 0.5
            pcy = (pmn.y + pmx.y) * 0.5
            cam.data.ortho_scale = max(h, ph) * 1.24
            aim_cam(cam, (pcx, pcy, pmn.z + ph * 0.50), cam_off)
            tmp_p = f"/tmp/outfit_qa_p{idx}_{os.getpid()}.png"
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
        subprocess.run(["python3", "-c", py_comp], check=True)
        print(f"[pipeline_v2] QA sheet -> {qa_path}")

    if portrait_path:
        os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)
        if arm and idle_act:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            f0, f1 = idle_act.frame_range
            sc.frame_set(int((f0 + f1) / 2))
            bpy.context.view_layer.update()
        pmn, pmx = evaluated_world_bbox(body_meshes)
        ph = max(0.01, pmx.z - pmn.z)
        pcx = (pmn.x + pmx.x) * 0.5
        pcy = (pmn.y + pmx.y) * 0.5
        sc.render.resolution_x = 512
        sc.render.resolution_y = 640
        cam.data.ortho_scale = ph * 0.68
        dist = ph * 4.5
        aim_cam(cam, (pcx, pcy, pmn.z + ph * 0.70), (dist * 0.22, -dist * 0.96, dist * 0.04))
        tmp_port = f"/tmp/outfit_port_{os.getpid()}.png"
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
bg.convert("RGB").save({portrait_path!r}, "JPEG", quality=91, optimize=True)
os.remove({tmp_port!r})
"""
        subprocess.run(["python3", "-c", py_port], check=True)
        print(f"[pipeline_v2] Portrait -> {portrait_path}")


def run_scout(outfit_path, out_prefix):
    """Fast raw Tripo orientation & stand height scout."""
    import json
    import subprocess

    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = import_glb(outfit_path)
    meshes = [o for o in objs if o.type == "MESH"]
    mesh_names = [o.name for o in meshes]
    mn, mx = world_bbox(meshes)
    h = max(0.01, mx.z - mn.z)
    c = (mn + mx) * 0.5

    sc = bpy.context.scene
    cam = bpy.data.objects.new("ScoutCam", bpy.data.cameras.new("ScoutCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    scale_span = max(h, mx.x - mn.x, mx.y - mn.y) * 1.15
    cam.data.ortho_scale = scale_span
    cam.data.clip_start = 0.001
    cam.data.clip_end = 50.0
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x = 240
    sc.render.resolution_y = 320
    sc.render.film_transparent = True

    os.makedirs(os.path.dirname(os.path.abspath(out_prefix)), exist_ok=True)
    views = []
    for label, loc, rot in (
        ("cam_negY(rotz=0)", (c.x, c.y - 3.5, c.z), (math.pi / 2, 0.0, 0.0)),
        ("cam_posX(rotz=-90)", (c.x + 3.5, c.y, c.z), (math.pi / 2, 0.0, math.pi / 2)),
        ("cam_posY(rotz=180)", (c.x, c.y + 3.5, c.z), (math.pi / 2, 0.0, math.pi)),
        ("cam_negX(rotz=90)", (c.x - 3.5, c.y, c.z), (math.pi / 2, 0.0, -math.pi / 2)),
    ):
        cam.location = loc
        cam.rotation_euler = rot
        tmp = f"{out_prefix}.{label.split('(')[0]}.png"
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        views.append((label, tmp))

    out_png = f"{out_prefix}.png"
    py_scout = f"""
import os
from PIL import Image, ImageDraw
views = {json.dumps(views)}
h = {h!r}
scale_span = {scale_span!r}
comp = Image.new("RGBA", (960, 320), (18, 24, 38, 255))
d = ImageDraw.Draw(comp)
for i, (lbl, p) in enumerate(views):
    x0 = i * 240
    im = Image.open(p).convert("RGBA")
    comp.alpha_composite(im, (x0, 0))
    os.remove(p)
    d.text((x0 + 8, 8), lbl, fill=(250, 204, 21, 255))
    z_bot_px = 160 + (h * 0.5 / scale_span) * 320
    z_top_px = 160 - (h * 0.5 / scale_span) * 320
    for pct, col in ((0.06, (34, 211, 238, 200)), (0.12, (244, 63, 94, 200)), (0.18, (250, 204, 21, 200))):
        yy = int(z_bot_px - (z_bot_px - z_top_px) * pct)
        d.line([(x0, yy), (x0 + 239, yy)], fill=col, width=1)
comp.convert("RGB").save({out_png!r})
"""
    subprocess.run(["python3", "-c", py_scout], check=True)
    print(f"[scout] {os.path.basename(outfit_path)} parts={len(mesh_names)} bbox=({mx.x-mn.x:.3f},{mx.y-mn.y:.3f},{h:.3f}) -> {out_png}")


def main():
    args = parse_args()
    if args.scout:
        run_scout(args.outfit, args.scout)
        return

    if not args.base or not args.out:
        raise SystemExit("--base and --out are required unless --scout is set")

    bpy.ops.wm.read_factory_settings(use_empty=True)

    base_objs = import_glb(args.base)
    arm = next(o for o in base_objs if o.type == "ARMATURE")
    schema_name, schema = detect_rig_schema(arm)
    print(f"[pipeline_v2] Base={os.path.basename(args.base)} schema={schema_name} bones={len(arm.data.bones)}")

    all_rigged = [o for o in base_objs if o.type == "MESH" and o.parent == arm and o.vertex_groups]
    skip_kw = ("weapon", "sword", "blade", "sheath", "saya", "asura", "effect", "vfx", "aura")
    base_meshes = [
        o for o in all_rigged
        if not any(k in o.name.lower() or k in o.data.name.lower() for k in skip_kw)
    ] or all_rigged
    for o in list(base_objs):
        if o.type == "MESH" and o not in base_meshes:
            bpy.data.objects.remove(o, do_unlink=True)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    bmn, bmx = world_bbox(base_meshes)

    outfit_objs = import_glb(args.outfit)
    drop_set = {s.strip() for s in args.drop_parts.split(",") if s.strip()}
    for o in list(outfit_objs):
        if o.name in drop_set or (o.type == "MESH" and o.name.split(".")[0] in drop_set):
            print(f"[pipeline_v2] Dropping part: {o.name}")
            bpy.data.objects.remove(o, do_unlink=True)
            outfit_objs.remove(o)

    for o in [x for x in outfit_objs if x.type != "MESH"]:
        bpy.data.objects.remove(o, do_unlink=True)
    outfit_meshes = [o for o in outfit_objs if o.type == "MESH"]
    outfit = join_meshes(outfit_meshes)

    outfit = crop_and_clean_outfit(outfit, args.crop_axis, args.drop_below, args.keep_largest_island)
    decimate_obj(outfit, args.max_faces)

    target_h = args.height or (bmx.z - bmn.z)
    pelvis = arm.matrix_world @ find_bone(arm, schema["pelvis"]).bone.head_local

    def place(rotz_deg):
        outfit.matrix_world = Matrix.Identity(4)
        outfit.rotation_mode = "XYZ"
        outfit.rotation_euler = (0, 0, math.radians(rotz_deg))
        bpy.context.view_layer.update()
        omn, omx = world_bbox([outfit])
        s = target_h / max(1e-4, omx.z - omn.z)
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
        best = None
        for rz in (0, 90, 180, 270):
            place(rz)
            pts = sample_points()
            kd = KDTree(len(pts))
            for i, p in enumerate(pts):
                kd.insert(p, i)
            kd.balance()
            verts, _ = posed_base_samples(arm, base_meshes)
            s = chamfer(pts, kd, verts)
            if best is None or s < best[0]:
                best = (s, rz)
        rotz = best[1]
        print(f"[pipeline_v2] Auto rotz={rotz}")
    else:
        rotz = args.rotz
    place(rotz)
    apply_transform(outfit)

    if not args.no_fit:
        fit_pose(arm, schema, base_meshes, sample_points())
    else:
        print("[pipeline_v2] fit_pose skipped (--no-fit)")
    base_verts, base_weights = posed_base_samples(arm, base_meshes)
    per_vertex = transfer_weights(outfit, arm, schema, base_verts, base_weights, cape=args.cape)
    unpose_to_rest(arm, outfit, per_vertex)

    for o in list(bpy.data.objects):
        if o not in (arm, outfit):
            bpy.data.objects.remove(o, do_unlink=True)
    outfit.name = "outfit_body"
    sync_anime_materials(outfit)
    shrink_images(args.tex)

    outline_obj = None if args.no_outline else add_anime_outline_shell(arm, outfit, args.outline_scale)

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    outfit.select_set(True)
    if outline_obj is not None:
        outline_obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=args.out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=14,
        export_draco_generic_quantization=12,
    )
    fsize = os.path.getsize(args.out)
    print(f"[pipeline_v2] Exported {args.out}: verts={len(outfit.data.vertices)} size={fsize/1024/1024:.2f}MB")

    # Fresh disk re-import stats check
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=args.out)
    re_arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    re_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if re_arms and re_arms[0].animation_data:
        re_arms[0].animation_data.action = None
    if re_arms:
        for pb in re_arms[0].pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    re_outfit_meshes = [o for o in re_meshes if "outfit" in o.name.lower()] or re_meshes
    re_mn, re_mx = world_bbox(re_outfit_meshes)
    print(
        f"[pipeline_v2] Re-import check: bones={len(re_arms[0].data.bones)} "
        f"actions={len(bpy.data.actions)} meshes={len(re_meshes)} "
        f"verts={sum(len(m.data.vertices) for m in re_meshes)} "
        f"z=[{re_mn.z:.4f}, {re_mx.z:.4f}]"
    )

    if args.qa or args.portrait:
        render_qa_and_portrait(args.out, args.qa, args.portrait)


if __name__ == "__main__":
    main()
