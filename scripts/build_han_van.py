"""Han Van: an original snow-leopard monk fighter (own name, silhouette, palette and outfit).

Run: blender -b --python scripts/build_han_van.py -- <out.glb> <qa.png>
Pipeline: blobs -> voxel remesh -> painted high mesh -> baked low mesh -> rig, weights, clips -> GLB.
"""
import math, random, sys
import bmesh, bpy
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

OUT, QA = sys.argv[sys.argv.index('--') + 1:][:2]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
V = Vector

def link(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); return ob

def apply(ob, kind, **kw):
    m = ob.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=m.name)

def ball(bm, c, r, seg=20):
    r = r if hasattr(r, '__len__') else (r, r, r)
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1,
                              matrix=Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))

def limb(bm, pts, step=.02):
    """pts: [(point, radius), ...] swept with overlapping spheres."""
    for (a, ra), (b, rb) in zip(pts, pts[1:]):
        a, b = V(a), V(b); n = max(2, int((b - a).length / step))
        for i in range(n + 1):
            t = i / n; ball(bm, a.lerp(b, t), ra + (rb - ra) * t, 14)

def spike(bm, a, b, r, seg=8):
    a, b = V(a), V(b); d = b - a
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r * .06, depth=d.length,
                          matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())

J = {'hips': (0, .02, .98), 'waist': (0, 0, 1.14), 'chest': (0, -.01, 1.36), 'neck': (0, -.01, 1.58), 'head': (0, -.05, 1.70), 'top': (0, -.05, 2.0),
     'sh': (.27, 0, 1.50), 'el': (.45, .04, 1.21), 'wr': (.585, -.05, .97), 'hand': (.65, -.10, .82),
     'hip': (.135, .0, .95), 'knee': (.20, -.09, .56), 'hock': (.19, .11, .25), 'ball': (.20, -.08, .06), 'toe': (.21, -.23, .04)}
TAIL = [((0, .14, .98), .06), ((0, .36, .80), .066), ((.02, .64, .74), .078), ((.06, .90, .88), .092), ((.10, 1.04, 1.13), .1), ((.08, 1.0, 1.36), .07)]
mir = lambda p, s: (p[0] * s, p[1], p[2])

# ---------------------------------------------------------------- body
bm = bmesh.new()
ball(bm, (0, .02, .97), (.185, .15, .13)); ball(bm, (0, 0, 1.13), (.165, .135, .15)); ball(bm, (0, -.005, 1.37), (.27, .185, .19))
ball(bm, (0, .05, 1.50), (.21, .13, .10)); limb(bm, [((0, .01, 1.52), .115), ((0, -.02, 1.68), .105)])
ball(bm, (0, -.03, 1.80), (.172, .16, .155)); ball(bm, (0, -.155, 1.80), (.047, .085, .042)); [ball(bm, (s * .036, -.192, 1.742), (.052, .062, .043)) for s in (1, -1)]
ball(bm, (0, -.15, 1.695), (.052, .075, .032))
for s in (1, -1):
    ball(bm, (s * .085, -.105, 1.35), (.125, .085, .085)); ball(bm, (s * .105, -.045, 1.735), (.07, .085, .07))
    ball(bm, (s * .128, .005, 1.935), (.058, .026, .058)); ball(bm, (s * .062, -.15, 1.855), (.055, .04, .02))
    limb(bm, [(mir(J['sh'], s), .118), (mir((.36, .02, 1.36), s), .098), (mir(J['el'], s), .074), (mir((.52, -.01, 1.09), s), .083), (mir(J['wr'], s), .058)])
    ball(bm, mir((.625, -.075, .885), s), (.062, .066, .07))
    for k, off in enumerate([(-.035, -.055), (.005, -.075), (.045, -.055)]):
        limb(bm, [(mir((.63 + off[0], -.09, .86), s), .026), (mir((.645 + off[0], -.09 + off[1] * .5, .80), s), .023), (mir((.64 + off[0], -.10 + off[1], .755), s), .019)], .012)
    limb(bm, [(mir((.585, -.11, .90), s), .025), (mir((.565, -.165, .84), s), .02)], .012)
    limb(bm, [(mir(J['hip'], s), .135), (mir((.18, -.05, .76), s), .122), (mir(J['knee'], s), .088), (mir((.195, .03, .40), s), .073), (mir(J['hock'], s), .064), (mir(J['ball'], s), .07)])
    for off in (-.052, 0, .052): limb(bm, [(mir((.20 + off * .7, -.08, .055), s), .046), (mir((.205 + off * 1.25, -.20, .04), s), .037)])
limb(bm, TAIL)
high = link('high', bm)
apply(high, 'REMESH', mode='VOXEL', voxel_size=.0085); apply(high, 'SMOOTH', factor=.5, iterations=9)
bm = bmesh.new(); bm.from_mesh(high.data)
low_z = min(v.co.z for v in bm.verts)
for v in bm.verts: v.co.z -= low_z
bm.to_mesh(high.data); bm.free()
for p in high.data.polygons: p.use_smooth = True
lift = -low_z

# ---------------------------------------------------------------- paint
def rgb(h): return V([(((int(h[i:i + 2], 16) / 255) + .055) / 1.055) ** 2.4 for i in (0, 2, 4)])
SILVER, SLATE, CREAM, INDIGO, CORE, _ = map(rgb, ('d4deec', '7e95ba', 'fbf6ea', '232a5c', '93a3c9', '4b3a63'))
cut = high.copy(); cut.data = high.data.copy(); scene.collection.objects.link(cut)      # coarser copy for cutting cloth
apply(high, 'SUBSURF', subdivision_type='SIMPLE', levels=1)
me = high.data
spots = []
order = list(range(len(me.vertices))); random.shuffle(order)
for i in order:
    v = me.vertices[i]; c = v.co
    if v.normal.y < -.45 and c.z > .9 and abs(c.x) < .2 or c.z < .14: continue        # pale front, plain feet
    if c.y < -.10 and 1.62 < c.z < 1.92 and abs(c.x) < .11: continue                  # clean face
    r = .024 if c.z > 1.64 or abs(c.x) > .5 or c.z < .4 else .042
    if all((c - q).length > (r + s) * 1.08 for q, s, _ in spots): spots.append((c.copy(), r, random.uniform(0, 6.28)))
kd = KDTree(len(spots)); [kd.insert(s[0], i) for i, s in enumerate(spots)]; kd.balance()
col = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
smooth = lambda a, b, x: max(0, min(1, (x - a) / (b - a)))
for v in me.vertices:
    c, n = v.co, v.normal
    base = SILVER.lerp(SLATE, .75 * smooth(-.1, .8, n.y) + .2 * smooth(.3, 1, n.z))
    if c.z > .85 and abs(c.x) < .24 and c.y < .1: base = base.lerp(CREAM, smooth(.25, .75, -n.y))
    if c.y < -.12 and 1.66 < c.z < 1.80: base = base.lerp(CREAM, .85)
    if c.y > .5: base = base.lerp(INDIGO, .92 if math.sin((c.y * .6 + c.z) * 21) > .45 or c.z > 1.32 else 0)
    else:
        q, i, d = kd.find(c); r, phase = spots[i][1:]
        if d < r:
            axis = n.cross(V((0, 0, 1))); axis = axis.normalized() if axis.length > .1 else V((1, 0, 0))
            a = math.atan2((c - q).dot(n.cross(axis)), (c - q).dot(axis)) + phase
            if r < .03: base = INDIGO if d < r * .72 else base
            elif d > r * .52: base = INDIGO if math.sin(a * 2) > -.72 else base
            else: base = CORE
    if c.y < -.12 and abs(c.x) < .004 and 1.725 < c.z < 1.755: base = INDIGO
    for s in (1, -1):                                                                   # two brush strokes under each eye
        if c.y < -.07 and abs(c.x * s - (.088 + (1.79 - c.z) * .28)) < .0085 and 1.70 < c.z < 1.79: base = INDIGO
    col.data[v.index].color = (*base, 1)

def mat(name, h, rough=.85, metal=0, glow=0, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb(h), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow: b.inputs['Emission Color'].default_value = (*rgb(h), 1); b.inputs['Emission Strength'].default_value = glow
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = image; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    return m

# ---------------------------------------------------------------- low mesh + bake
body = cut.copy(); body.data = cut.data.copy(); body.name = 'HanVan_Body'; scene.collection.objects.link(body)
apply(body, 'DECIMATE', ratio=min(1, 17000 / (len(body.data.polygons) * 2)))
bpy.context.view_layer.objects.active = body
for o in scene.objects: o.select_set(o == body)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('han_van_fur', 2048, 2048)
body.data.materials.clear(); body.data.materials.append(mat('Fur', 'ffffff', image=img))
nt = body.data.materials[0].node_tree; nt.nodes.active = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
pm = bpy.data.materials.new('paint'); pm.use_nodes = True; pm.node_tree.nodes.clear()
at = pm.node_tree.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'paint'
em = pm.node_tree.nodes.new('ShaderNodeEmission'); ou = pm.node_tree.nodes.new('ShaderNodeOutputMaterial')
pm.node_tree.links.new(at.outputs[0], em.inputs[0]); pm.node_tree.links.new(em.outputs[0], ou.inputs[0])
high.data.materials.clear(); high.data.materials.append(pm)
scene.render.engine = 'CYCLES'; scene.cycles.samples = 1; scene.cycles.device = 'CPU'
high.select_set(True); body.select_set(True)
bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.015, max_ray_distance=.04, margin=8)
img.file_format = 'JPEG'; img.pack()

# ---------------------------------------------------------------- outfit: cut from the body, so it always fits
def shell(name, material, cuts, keep, push, thick, tris):
    bm = bmesh.new(); bm.from_mesh(cut.data)
    for co, no in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=V(no).normalized(), clear_inner=True)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    bm.normal_update()
    for v, n in [(v, v.normal.copy()) for v in bm.verts]: v.co += n * push(v.co)
    ob = link(name, bm)
    ob.data.materials.clear(); ob.data.materials.append(material)
    apply(ob, 'SMOOTH', factor=.5, iterations=4)
    apply(ob, 'DECIMATE', ratio=min(1, tris / max(1, len(ob.data.polygons) * 2))); apply(ob, 'SOLIDIFY', thickness=thick, offset=1)
    for p in ob.data.polygons: p.use_smooth = True
    return ob
TEAL, PLUM, COPPER, IVORY = mat('Teal cloth', '0f6f78'), mat('Plum cloth', '43284f'), mat('Copper', 'c8743a', .38, .75), mat('Ivory wrap', 'efe3c8')
FUR = mat('Cheek fur', 'dfe6f0')
JADE, INK, HORN, CREST, TIP = mat('Jade glow', '4ff0b4', .3, 0, 1.6), mat('Ink', '14162e'), mat('Horn', 'f7f1dd', .4), mat('Crest', '118a86'), mat('Crest tip', 'c9fff0')
z = lambda h: h + lift
parts = [
    shell('Trousers', PLUM, [((0, 0, z(.50)), (0, 0, 1)), ((0, 0, z(1.07)), (0, 0, -1))], lambda c: abs(c.x) < .40 and c.y < .19,
          lambda c: .014 + .05 * smooth(z(1.0), z(.62), c.z), .008, 3000),
    shell('Robe', TEAL, [((0, 0, z(1.05)), (0, 0, 1)), ((.02, 0, z(1.40)), (.62, 0, -.55)), ((.36, 0, z(1.36)), (-.86, 0, .5))],
          lambda c: c.z < z(1.60) and c.y < .3, lambda c: .014, .009, 2600),
    shell('Ankle wraps', IVORY, [((0, 0, z(.24)), (0, 0, 1)), ((0, 0, z(.36)), (0, 0, -1))], lambda c: abs(c.x) < .4 and c.y < .3, lambda c: .008, .006, 900)]
for s in (1, -1):
    a, b = V(mir(J['el'], s)), V(mir(J['wr'], s)); d = (b - a).normalized(); up = V((0, 0, lift))
    parts.append(shell(f'Bracer_{s}', COPPER, [(a.lerp(b, .30) + up, d), (a.lerp(b, .95) + up, -d)], lambda c, s=s: c.x * s > .40, lambda c: .010, .010, 900))
    parts.append(shell(f'Bracer_band_{s}', JADE, [(a.lerp(b, .58) + up, d), (a.lerp(b, .66) + up, -d)], lambda c, s=s: c.x * s > .40, lambda c: .019, .005, 300))

# rigid bits: (object, bone)
rigid = []
def bit(name, material, bone, make):
    bm = bmesh.new(); make(bm); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, lift)); ob = link(name, bm)
    ob.data.materials.append(material); [setattr(p, 'use_smooth', True) for p in ob.data.polygons]; rigid.append((ob, bone)); return ob
def torus(bm, c, R, r, sx=1, sy=1, seg=36):
    ring = [[bm.verts.new((c[0] + (R + r * math.cos(b)) * math.cos(a) * sx, c[1] + (R + r * math.cos(b)) * math.sin(a) * sy, c[2] + r * math.sin(b)))
             for b in [k * math.tau / 8 for k in range(8)]] for a in [k * math.tau / seg for k in range(seg)]]
    for i in range(seg):
        for k in range(8): bm.faces.new((ring[i][k], ring[(i + 1) % seg][k], ring[(i + 1) % seg][(k + 1) % 8], ring[i][(k + 1) % 8]))
bit('Rope belt', IVORY, 'hips', lambda bm: [torus(bm, (0, .01, 1.055 + o), .185, .017, 1, .84) for o in (0, .03)])
bit('Nose', PLUM, 'head', lambda bm: [ball(bm, (0, -.232, 1.788), (.027, .018, .015)), ball(bm, (0, -.238, 1.775), (.012, .014, .013))])
bit('Moon buckle', JADE, 'hips', lambda bm: ball(bm, (0, -.17, 1.07), (.042, .014, .042)))
bit('Prayer beads', COPPER, 'chest', lambda bm: [ball(bm, (.165 * math.cos(a), -.03 + .165 * math.sin(a) * 1.02, 1.545 - .085 * max(0, -math.sin(a))), .023, 10) for a in [k * math.tau / 22 for k in range(22)]])
for s in (1, -1):
    bit(f'Eye_{s}', INK, 'head', lambda bm: ball(bm, (s * .070, -.168, 1.818), (.040, .024, .024)))
    bit(f'Iris_{s}', JADE, 'head', lambda bm: ball(bm, (s * .064, -.184, 1.817), (.021, .012, .020)))
    bit(f'Pupil_{s}', INK, 'head', lambda bm: ball(bm, (s * .062, -.195, 1.817), (.0055, .004, .015)))
    bit(f'Brow_{s}', INK, 'head', lambda bm: limb(bm, [((s * .028, -.196, 1.842), .007), ((s * .078, -.180, 1.866), .010), ((s * .135, -.115, 1.884), .004)], .004))
    bit(f'Fang_{s}', HORN, 'head', lambda bm: spike(bm, (s * .034, -.222, 1.722), (s * .035, -.226, 1.688), .009))
    bit(f'Cheek fur_{s}', FUR, 'head', lambda bm: [spike(bm, (s * (.115 + .012 * k), -.035 + .02 * k, 1.765 - .028 * k), (s * (.232 - .012 * k), .02 + .02 * k, 1.735 - .052 * k), .036 - .003 * k) for k in range(4)])
    bit(f'Inner ear_{s}', PLUM, 'head', lambda bm: ball(bm, (s * .128, -.017, 1.937), (.036, .010, .037)))
    sd = 'L' if s > 0 else 'R'
    bit(f'Claws_{s}', HORN, f'hand.{sd}', lambda bm: [spike(bm, mir((.64 + o, y, .757), s), mir((.638 + o, y - .022, .715), s), .012) for o, y in [(-.035, -.155), (.005, -.175), (.045, -.155)]])
    bit(f'Toe claws_{s}', HORN, f'foot.{sd}', lambda bm: [spike(bm, mir((.205 + o * 1.25, -.228, .042), s), mir((.206 + o * 1.35, -.275, .018), s), .014) for o in (-.052, 0, .052)])
def crest(bm, scale):
    for i in range(9):
        t = i / 8; base = V((0, -.135 + .27 * t, 1.925 + .035 * math.sin(t * 3.1) - .10 * t * t)); d = V((0, .10 + .13 * t, .175 - .13 * t)) * scale
        for side in (-1, 0, 1): spike(bm, base + V((side * .024, 0, -.012 * abs(side))), base + d * (1 if side == 0 else .74) + V((side * .062, 0, 0)), .030, 7)
bit('Crest', CREST, 'head', lambda bm: crest(bm, 1)); bit('Crest tips', TIP, 'head', lambda bm: crest(bm, 1.16)).scale = (.86, 1, 1)

# ---------------------------------------------------------------- rig
arm = bpy.data.objects.new('HanVan_Rig', bpy.data.armatures.new('HanVan_Rig')); scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, a, b, parent=None):
    e = arm.data.edit_bones.new(name); e.head = V(a) + V((0, 0, lift)); e.tail = V(b) + V((0, 0, lift)); e.parent = arm.data.edit_bones.get(parent) if parent else None
bone('hips', J['hips'], J['waist']); bone('spine', J['waist'], J['chest'], 'hips'); bone('chest', J['chest'], J['neck'], 'spine'); bone('neck', J['neck'], J['head'], 'chest'); bone('head', J['head'], J['top'], 'neck')
for sd, s in (('L', 1), ('R', -1)):
    p = lambda k: mir(J[k], s)
    bone(f'clavicle.{sd}', (s * .05, 0, 1.49), p('sh'), 'chest'); bone(f'upperarm.{sd}', p('sh'), p('el'), f'clavicle.{sd}'); bone(f'forearm.{sd}', p('el'), p('wr'), f'upperarm.{sd}'); bone(f'hand.{sd}', p('wr'), p('hand'), f'forearm.{sd}')
    bone(f'thigh.{sd}', p('hip'), p('knee'), 'hips'); bone(f'shin.{sd}', p('knee'), p('hock'), f'thigh.{sd}'); bone(f'hock.{sd}', p('hock'), p('ball'), f'shin.{sd}'); bone(f'foot.{sd}', p('ball'), p('toe'), f'hock.{sd}')
for i in range(5): bone(f'tail.{i}', TAIL[i][0], TAIL[i + 1][0], f'tail.{i - 1}' if i else 'hips')
bpy.ops.object.mode_set(mode='OBJECT')
for o in scene.objects: o.select_set(o in (body, arm))
bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names = [g.name for g in body.vertex_groups]
loose = [v.index for v in body.data.vertices if not v.groups]
print('unweighted body verts:', len(loose))
kd = KDTree(len(body.data.vertices)); [kd.insert(v.co, v.index) for v in body.data.vertices if v.groups]; kd.balance()
def bind(ob, source=None, only=None):
    groups = {n: ob.vertex_groups.new(name=n) for n in (names if only is None else [only])}
    for v in ob.data.vertices:
        if only: groups[only].add([v.index], 1, 'REPLACE'); continue
        for _, i, d in kd.find_n(v.co, 3):
            for g in body.data.vertices[i].groups: groups[names[g.group]].add([v.index], g.weight / (3 * 1.0), 'ADD')
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
for ob in parts: bind(ob)
for ob, b in rigid:
    ob.data.transform(ob.matrix_basis); ob.matrix_basis = Matrix(); bind(ob, only=b)

# ink outline: flipped hull of the body
hull = body.copy(); hull.data = body.data.copy(); hull.name = 'HanVan_Outline'; scene.collection.objects.link(hull)
bm = bmesh.new(); bm.from_mesh(hull.data); bm.normal_update()
for v, n in [(v, v.normal.copy()) for v in bm.verts]: v.co += n * .0055
bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(hull.data); bm.free()
hull.data.materials.clear(); hull.data.materials.append(INK); INK.use_backface_culling = True
bpy.data.objects.remove(high); bpy.data.objects.remove(cut)

# ---------------------------------------------------------------- clips
scene.render.fps = 30
P = arm.pose.bones
for b in P: b.rotation_mode = 'XYZ'
rest = {b.name: b.bone.matrix_local.to_3x3() for b in P}
def turn(name, x=0, y=0, z=0):
    """World-axis rotation in degrees (x: pitch, y: roll, z: yaw), converted to the bone's own axes."""
    r = rest[name]; m = Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')
    P[name].rotation_euler = (r.inverted() @ m @ r).to_euler('XYZ')
def clip(name, frames, pose):
    arm.animation_data_create(); act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
    for f in range(0, frames + 1, 3):
        for b in P: b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0)
        pose(f / frames)
        for b in P: b.keyframe_insert('rotation_euler', frame=f); b.keyframe_insert('location', frame=f)
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act); tr.mute = True; arm.animation_data.action = None
def guard(k=0):
    """Low open-palm stance: left hand forward, right hand by the ribs."""
    turn('spine', 6, 0, 10); turn('chest', 4, 0, 6); turn('head', -4, 0, -14)
    turn('upperarm.L', -42 + k, 8, 0); turn('forearm.L', -62, 0, -18); turn('upperarm.R', 12 + k, -6, 0); turn('forearm.R', -88, 0, 14)
    turn('thigh.L', -20, 0, 0); turn('shin.L', 18); turn('thigh.R', 14); turn('shin.R', 14); turn('hock.R', -14)
def tail(p, amp=9):
    for i in range(5): turn(f'tail.{i}', 0, 0, amp * math.sin(p - i * .7))
def idle(t):
    w = math.tau * t; guard(2.5 * math.sin(w)); turn('chest', 4 + 2 * math.sin(w), 0, 6); P['hips'].location = (0, .008 * math.sin(w), 0); tail(w)
def run(t):
    w = math.tau * t; s = math.sin(w); turn('spine', 16); turn('head', -14); tail(w, 13); P['hips'].location = (0, .03 * abs(math.cos(w)), 0)
    for sd, k in (('L', 1), ('R', -1)):
        turn(f'thigh.{sd}', -46 * s * k); turn(f'shin.{sd}', 30 + 26 * max(0, -math.cos(w) * k)); turn(f'hock.{sd}', -16)
        turn(f'upperarm.{sd}', 44 * s * k); turn(f'forearm.{sd}', -66)
def palm(t):
    k = math.sin(math.pi * min(1, t * 1.5)) ** 2; guard(); tail(t * 6, 14)
    turn('spine', 6 + 8 * k, 0, 10 + 34 * k); turn('chest', 4, 0, 6 + 24 * k); turn('head', -4, 0, -14 - 48 * k)
    turn('upperarm.R', 12 - 92 * k, -6, 0); turn('forearm.R', -88 + 78 * k, 0, 14 * (1 - k)); turn('hand.R', -46 * k); turn('upperarm.L', -42 + 60 * k, 8, 0)
clip('Idle', 60, idle); clip('Run', 18, run); clip('MoonPalm', 24, palm)

# ---------------------------------------------------------------- export + QA sheet
for o in scene.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=88)
deps = bpy.context.evaluated_depsgraph_get()
print('TRIS', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scene.objects if o.type == 'MESH'))
hull.hide_render = True
idle(.1)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .68, .80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.rotation_euler = (.75, .2, .55); scene.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = 'ORTHO'; scene.cycles.samples = 8; scene.render.resolution_x, scene.render.resolution_y = 440, 520; scene.view_settings.view_transform = 'Standard'
for tag, yaw, pitch, size, tz in (('front', 0, 4, 2.45, 1.08), ('three', 38, 8, 2.45, 1.08), ('back', 200, 6, 2.6, 1.08), ('face', 18, 2, .74, 1.80)):
    a = math.radians(yaw); e = math.radians(pitch); d = V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    t = V((0, .1 if tag != 'face' else -.05, tz)); cam.location = t + d * 6; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.data.ortho_scale = size
    scene.render.filepath = QA.replace('.png', f'_{tag}.png'); bpy.ops.render.render(write_still=True)
