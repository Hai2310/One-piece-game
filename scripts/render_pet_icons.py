# blender -b --python scripts/render_pet_icons.py   (renders public/models/pets/*.glb -> public/assets/pets/<name>.jpg)
import bpy, glob, os, math
from mathutils import Vector
root = os.getcwd()
for glb in sorted(glob.glob(os.path.join(root, 'public/models/pets/*.glb'))):
    name = os.path.splitext(os.path.basename(glb))[0]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb)
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (mn + mx) / 2
    size = max((mx - mn).length, 0.01)
    cam_d = bpy.data.cameras.new('c'); cam_d.lens = 70
    cam = bpy.data.objects.new('c', cam_d); bpy.context.scene.collection.objects.link(cam)
    cam.location = ctr + Vector((0.55, -1.0, 0.35)).normalized() * size * 1.0
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam
    for loc, e in (((3, -3, 4), 900), ((-3, -2, 2), 350)):
        ld = bpy.data.lights.new('l', 'AREA'); ld.energy = e; ld.size = 4
        lo = bpy.data.objects.new('l', ld); lo.location = ctr + Vector(loc) * size / 2
        bpy.context.scene.collection.objects.link(lo)
    w = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.13, 0.16, 0.24, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.2
    s = bpy.context.scene
    for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'CYCLES'):
        try: s.render.engine = eng; break
        except TypeError: pass
    if s.render.engine == 'CYCLES': s.cycles.samples = 24; s.cycles.device = 'CPU'
    s.render.resolution_x = s.render.resolution_y = 256
    s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 82
    s.render.filepath = os.path.join(root, 'public/assets/pets', name + '.jpg')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)
