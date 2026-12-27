import bpy, sys, math, mathutils
a=sys.argv[sys.argv.index('--')+1:]; f,out,png=a[0],a[1],a[2]
zmin=float(a[3]); xmin=float(a[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f)
o=[x for x in bpy.data.objects if x.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for v in o.data.vertices: v.select = v.co.z < zmin or v.co.x < xmin
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
parts=sorted([x for x in bpy.data.objects if x.type=='MESH'],key=lambda x:-len(x.data.vertices))
keep=parts[0]
for x in parts[1:]:
    if len(x.data.vertices) < 0.02*len(keep.data.vertices): bpy.data.objects.remove(x,do_unlink=True)
print('KEPT',[len(x.data.vertices) for x in bpy.data.objects if x.type=='MESH'][:8])
ms=[x for x in bpy.data.objects if x.type=='MESH']
bpy.ops.object.select_all(action='DESELECT')
for x in ms: x.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
if len(ms)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active
d=o.modifiers.new('d','DECIMATE'); d.ratio=60000/len(o.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
pts=[mathutils.Vector(c) for c in o.bound_box]
mn=mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); mx=mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
print('BBOX',[round(v,3) for v in mn],[round(v,3) for v in mx], 'faces',len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_image_format='JPEG')
sc=bpy.context.scene; h=mx.z-mn.z; c=(mn+mx)/2
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=h*1.15
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'; sc.render.resolution_x=380; sc.render.resolution_y=480; sc.render.film_transparent=True
for name,loc,rot in (('front',(c.x+3,c.y,c.z),(math.pi/2,0,math.pi/2)),('side',(c.x,c.y-3,c.z),(math.pi/2,0,0)),('back',(c.x-3,c.y,c.z),(math.pi/2,0,-math.pi/2))):
    cam.location=loc; cam.rotation_euler=rot; sc.render.filepath=f'{png}.{name}.png'; bpy.ops.render.render(write_still=True)
