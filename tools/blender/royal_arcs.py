"""Run with blender -b --factory-startup -P tools/blender/royal_arcs.py.
Local Z follows the strike. Bake a branching ribbon with a red rim, dark
spine and a thin incandescent edge into a single indexed vertex-colour mesh.
"""
import bpy
import math
import json
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
scene = bpy.data.scenes.new("Royal arcs")
points, faces, colors = [], [], []
palette = [0x480015, 0xff0026, 0xffb269, 0x1b020d, 0xff1537]
def ribbon(nodes, angle, width):
    radial = Vector((math.cos(angle), math.sin(angle), 0))
    normal = Vector((-radial.y, radial.x, .18)).normalized()
    line = [radial*r + normal*s + Vector((0,0,z)) for r,s,z in nodes]
    for i, p in enumerate(line):
        d = (line[min(len(line)-1,i+1)]-line[max(0,i-1)]).normalized()
        side = normal.cross(d).normalized()
        w = width*(1-i/(len(line)-1))**.68
        start = len(points)
        for shift, col in [(-1,0),(-.81,1),(-.51,2),(-.35,1),(-.24,3),(.39,3),(.62,4),(1,0)]:
            points.append(p + w*(side*shift + normal*(1-abs(shift))*.36))
            colors.append(col)
        if i:
            for j in range(start,start+7):
                faces.append((j-8,j-7,j+1,j))
for n in range(4):
    a=n*math.pi/2+.3
    f=[1,.74,1.1,.85][n]
    ribbon([(.23,0,.19),(.48,0,.05),(.62,.09,-.36*f),(.85,.16,-.22*f),
            (.77,.16,-.54*f),(1.04,.08,-.98*f),(.9,.12,-.92*f),(1.42,.29,-1.68*f)],a,.076)
    ribbon([(.62,.09,-.36*f),(.57,-.24,-.57*f),(.69,-.35,-.55*f),(.47,-.59,-1.13*f)],a,.042)
mesh=bpy.data.meshes.new("Forked discharge")
mesh.from_pydata(points,[],faces)
mesh.update()
attr=mesh.color_attributes.new(name="Heat",type="BYTE_COLOR",domain="POINT")
for v,c in zip(attr.data,colors):
    v.color_srgb=tuple(((palette[c]>>k)&255)/255 for k in (16,8,0))+(1,)
obj=bpy.data.objects.new("Knuckle arcs",mesh)
scene.collection.objects.link(obj)
bpy.context.window.scene=scene
scene.display.shading.color_type='VERTEX'
mesh.calc_loop_triangles()
data=dict(p=[round(x*4096) for v in mesh.vertices for x in v.co],c=colors,
          i=[i for t in mesh.loop_triangles if t.area>1e-8 for i in t.vertices],palette=palette)
out=root/'src/game/vfx/anime/royalArcs.json'
out.write_text(json.dumps(data,separators=(',',':'))+'\n')
print(out,len(data['i'])//3,'triangles')
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_suffix('.blend')),compress=True)
