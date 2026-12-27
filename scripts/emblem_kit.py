"""Small hard-surface kit shared by the rank emblem and jungle item builders.

Everything is modelled in "emblem space": +X right, +Y up, +Z towards the viewer. `Part.finish`
converts to Blender space, so an exported GLB keeps emblem space in three.js.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


# ---------------------------------------------------------------- 2D / curve helpers
def polar(r, a):
    return (r * math.cos(a), r * math.sin(a))


def bezier(p0, p1, p2, p3, n, end=True):
    out = []
    for i in range(n + (1 if end else 0)):
        t = i / n
        u = 1 - t
        out.append(tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d
                         for a, b, c, d in zip(p0, p1, p2, p3)))
    return out


def catmull(pts, per, closed=False):
    out = []
    n = len(pts)
    for i in range(n if closed else n - 1):
        def at(j):
            return pts[j % n] if closed else pts[max(0, min(n - 1, j))]
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for k in range(per):
            t = k / per
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t
                                    + (3 * q - p - 3 * r + s) * t ** 3)
                             for p, q, r, s in zip(a, b, c, d)))
    if not closed:
        out.append(tuple(pts[-1]))
    return out


def mirror_outline(right):
    """`right` runs from the bottom centre up to the top centre with x >= 0. Returns a CCW loop."""
    return list(right) + [(-x, y) for x, y in reversed(right[1:-1])]


def offset(poly, d):
    """Inset a CCW polygon by d (mitred, vertex count preserved)."""
    n = len(poly)
    out = []
    for i in range(n):
        ax, ay = poly[i - 1]
        bx, by = poly[i]
        cx, cy = poly[(i + 1) % n]
        e1 = Vector((bx - ax, by - ay))
        e2 = Vector((cx - bx, cy - by))
        if e1.length < 1e-7:
            e1 = e2
        if e2.length < 1e-7:
            e2 = e1
        n1 = Vector((-e1.y, e1.x)).normalized()
        n2 = Vector((-e2.y, e2.x)).normalized()
        b = n1 + n2
        b = b.normalized() if b.length > 1e-6 else n1
        m = d / max(0.32, b.dot(n1))
        out.append((bx + b.x * m, by + b.y * m))
    return out


def sharp_corners(poly, deg=26):
    n = len(poly)
    out = set()
    for i in range(n):
        a, b, c = Vector(poly[i - 1]), Vector(poly[i]), Vector(poly[(i + 1) % n])
        e1, e2 = b - a, c - b
        if e1.length > 1e-7 and e2.length > 1e-7 and e1.angle(e2) > math.radians(deg):
            out.add(i)
    return out


def fillet(profile, r=0.008, seg=2):
    """Round the inner corners of an open (inset, z) profile. Entries may carry a role as 3rd item."""
    out = [profile[0]]
    for i in range(1, len(profile) - 1):
        p, q, s = Vector(profile[i - 1][:2]), Vector(profile[i][:2]), Vector(profile[i + 1][:2])
        d1, d2 = p - q, s - q
        rr = min(r, d1.length * 0.45, d2.length * 0.45)
        extra = tuple(profile[i][2:])
        if rr < 1e-5 or d1.angle(d2) > math.radians(168):
            out.append(profile[i])
            continue
        a, b = q + d1.normalized() * rr, q + d2.normalized() * rr
        for k in range(seg + 1):
            t = k / seg
            v = a * (1 - t) ** 2 + q * 2 * t * (1 - t) + b * t * t
            out.append((v.x, v.y) + extra)
    out.append(profile[-1])
    return out


# ---------------------------------------------------------------- mesh under construction
class Part:
    def __init__(self):
        self.bm = bmesh.new()
        self.roles = []

    def slot(self, role):
        if role not in self.roles:
            self.roles.append(role)
        return self.roles.index(role)

    def grid(self, rings, role, closed=True, cap0=None, cap1=None, sharp_i=(), sharp_k=(),
             smooth=True, m=None, loop=False):
        """Quads between consecutive rings (equal lengths). `role` is a name or fn(k, i)."""
        m = m or Matrix()
        vs = [[self.bm.verts.new(m @ Vector(p)) for p in ring] for ring in rings]
        n = len(rings[0])
        pick = role if callable(role) else (lambda k, i: role)
        last = len(rings) if loop else len(rings) - 1
        for k in range(last):
            a, b = vs[k], vs[(k + 1) % len(rings)]
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                quad = [a[i], a[j], b[j], b[i]]
                try:
                    f = self.bm.faces.new(quad)
                except ValueError:
                    continue
                f.material_index = self.slot(pick(k, i))
                f.smooth = smooth
        for cap, ring, flip in ((cap0, vs[0], True), (cap1, vs[-1], False)):
            if cap:
                f = self.bm.faces.new(list(reversed(ring)) if flip else ring)
                f.material_index = self.slot(cap)
                f.smooth = smooth
                for e in f.edges:
                    e.smooth = False
        for i in sharp_i:
            for k in range(last):
                e = self.bm.edges.get((vs[k][i], vs[(k + 1) % len(rings)][i]))
                if e:
                    e.smooth = False
        for k in sharp_k:
            ring = vs[k]
            for i in range(n if closed else n - 1):
                e = self.bm.edges.get((ring[i], ring[(i + 1) % n]))
                if e:
                    e.smooth = False
        return vs

    def poly(self, verts, faces, role, smooth=False, m=None):
        m = m or Matrix()
        vs = [self.bm.verts.new(m @ Vector(p)) for p in verts]
        for f in faces:
            face = self.bm.faces.new([vs[i] for i in f])
            face.material_index = self.slot(role)
            face.smooth = smooth
            if not smooth:
                for e in face.edges:
                    e.smooth = False

    # ---- composed shapes
    def plate(self, outline, profile, roles='metal', cap=None, m=None, crown=None, back=True, corner=26):
        """Loft `outline` through an (inset, z[, role]) profile. `crown` = (height, keel) domes the cap."""
        sharp = sharp_corners(outline, corner)
        rings, tag = [], []
        for p in profile:
            rings.append([(x, y, p[1]) for x, y in offset(outline, p[0])])
            tag.append(p[2] if len(p) > 2 else roles)
        cap = cap or tag[-1]
        base = len(rings)
        if crown:
            h, keel = crown
            last = offset(outline, profile[-1][0])
            z = profile[-1][1]
            cy = sum(y for _, y in last) / len(last)
            for s in (0.25, 0.5, 0.75, 0.97):
                ky = s * (1 - keel)
                rings.append([(x * (1 - s), cy + (y - cy) * (1 - ky), z + h * math.sin(s * math.pi / 2))
                              for x, y in last])
                tag.append(cap)
        role = (lambda k, i: cap if k >= base - 1 else tag[k + 1])
        self.grid(rings, role, cap0=tag[0] if back else None, cap1=cap, sharp_i=sharp, m=m)

    def lathe(self, profile, segs, role='metal', m=None, smooth=True, sharp_k=(), loop=False):
        """Revolve an (r, z[, role]) profile around +Z."""
        rings, tag = [], []
        for p in profile:
            r = max(p[0], 1e-5)
            rings.append([(r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), p[1])
                          for i in range(segs)])
            tag.append(p[2] if len(p) > 2 else role)
        self.grid(rings, lambda k, i: tag[(k + 1) % len(tag)], smooth=smooth, m=m, sharp_k=sharp_k, loop=loop)

    def tube(self, path, radii, role='metal', sides=10, m=None, smooth=True, closed=False, flat=1.0, cap=True):
        """Sweep a circle (optionally flattened) along 3D points."""
        pts = [Vector(p) for p in path]
        n = len(pts)
        rad = radii if callable(radii) else (lambda t: radii)
        rings, normal = [], None
        for i in range(n):
            if closed:
                t = (pts[(i + 1) % n] - pts[i - 1]).normalized()
            else:
                t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            if normal is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                normal = (ref - t * ref.dot(t)).normalized()
            else:
                normal = (normal - t * normal.dot(t)).normalized()
            side = t.cross(normal)
            r = max(1e-4, rad(i / max(1, n - 1)))
            rings.append([pts[i] + normal * (r * flat * math.cos(TAU * k / sides)) + side * (r * math.sin(TAU * k / sides))
                          for k in range(sides)])
        self.grid(rings, role, m=m, smooth=smooth, cap0=role if cap and not closed else None,
                  cap1=role if cap and not closed else None, loop=closed)

    def blade(self, centre, left, right, ridge, back, role='blade', edge_role=None, shift=0.0, m=None, lip=0.0, base_z=0.0):
        """Faceted blade/feather. centre: [(x, y)]; left/right/ridge/back: fn(t) -> size."""
        n = len(centre)
        rings = []
        for i, c in enumerate(centre):
            t = i / (n - 1)
            a = Vector(centre[max(0, i - 1)])
            b = Vector(centre[min(n - 1, i + 1)])
            d = (b - a).normalized()
            nrm = Vector((-d.y, d.x))
            c = Vector(c)
            wl, wr, h, bk = max(left(t), 1e-4), max(right(t), 1e-4), ridge(t), back(t)
            mid = c + nrm * ((wl - wr) * 0.5 + shift * (wl + wr))
            L, R = c + nrm * wl, c - nrm * wr
            Li, Ri = c + nrm * wl * (1 - lip), c - nrm * wr * (1 - lip)
            lz = h * 0.42 if lip else 0.0
            ring = [(R.x, R.y, base_z), (Ri.x, Ri.y, base_z + lz), (mid.x, mid.y, base_z + h),
                    (Li.x, Li.y, base_z + lz), (L.x, L.y, base_z), (mid.x, mid.y, base_z - bk)]
            rings.append(ring)
        er = edge_role or role
        self.grid(rings, lambda k, i: er if i in (0, 3) else role, cap0=role, cap1=role,
                  sharp_i=(0, 1, 2, 3, 4, 5), m=m)

    def star(self, n, R, r, h, back, role='metal', role2=None, rot=math.pi / 2, m=None):
        """Pyramidal star; alternate facets may take role2 for a light/dark split."""
        verts = [(0, 0, h), (0, 0, -back)]
        for i in range(2 * n):
            x, y = polar(R if i % 2 == 0 else r, rot + math.pi * i / n)
            verts.append((x, y, 0))
        front = [[0, 2 + i, 2 + (i + 1) % (2 * n)] for i in range(2 * n)]
        rear = [[1, 2 + (i + 1) % (2 * n), 2 + i] for i in range(2 * n)]
        self.poly(verts, front[0::2] + rear[0::2], role, m=m)
        self.poly(verts, front[1::2] + rear[1::2], role2 or role, m=m)

    def gem(self, n, R, table, crown, depth, m=None, role='gem', back_role='gem_back', shape=None, girdle=0.02):
        """Brilliant cut: table, star, kite and girdle facets, with a faceted pavilion behind."""
        rho = shape or (lambda a: 1.0)
        a_r = (R + table) * 0.56
        half = math.pi / n
        za = crown * (R - a_r * math.cos(half)) / (R - table)
        def P(r, ang, z):
            k = rho(ang)
            return (r * k * math.cos(ang), r * k * math.sin(ang), z)
        off = math.pi / 2
        T = [P(table, off + 2 * half * i, crown + girdle) for i in range(n)]
        A = [P(a_r, off + 2 * half * (i + .5), za + girdle) for i in range(n)]
        G = [P(R, off + 2 * half * i, girdle) for i in range(n)]
        H = [P(R, off + 2 * half * (i + .5), girdle) for i in range(n)]
        verts = T + A + G + H
        t0, a0, g0, h0 = 0, n, 2 * n, 3 * n
        lit, main = [], [list(range(n))]
        for i in range(n):
            j = (i + 1) % n
            p = (i - 1) % n
            main += [[t0 + i, a0 + p, g0 + i, a0 + i], [a0 + i, h0 + i, g0 + j]]
            lit += [[t0 + i, a0 + i, t0 + j], [a0 + i, g0 + i, h0 + i]]
        self.poly(verts, main, role, m=m)
        self.poly(verts, lit, role + '_hi', m=m)
        ring = []
        for i in range(n):
            ring += [G[i], H[i]]
        low = [(x, y, -girdle) for x, y, _ in ring]
        B = [P(R * 0.45, off + 2 * half * (i + .5), -depth * 0.62) for i in range(n)]
        verts = ring + low + B + [(0, 0, -depth)]
        c = len(verts) - 1
        b0 = 4 * n
        light = [[k, 2 * n + k, 2 * n + (k + 1) % (2 * n), (k + 1) % (2 * n)] for k in range(2 * n)]
        dark = []
        for i in range(n):
            g, h, g2, p = 2 * n + 2 * i, 2 * n + 2 * i + 1, 2 * n + (2 * i + 2) % (2 * n), (i - 1) % n
            (light if i % 2 else dark).append([g, b0 + p, c, b0 + i])
            light.append([g, b0 + i, h])
            dark.append([h, b0 + i, g2])
        self.poly(verts, light, back_role, m=m)
        self.poly(verts, dark, 'gem_dark', m=m)

    def crystal(self, R, up, down, n=6, role='gem', m=None):
        verts = [(0, up, 0), (0, -down, 0)] + [(R * math.cos(TAU * i / n), 0.18 * up, R * math.sin(TAU * i / n)) for i in range(n)]
        faces = []
        for i in range(n):
            j = 2 + (i + 1) % n
            faces += [[0, j, 2 + i], [1, 2 + i, j]]
        self.poly(verts, faces, role, m=m)

    def sphere(self, r, role='metal', segs=20, rings=10, m=None, smooth=True, squash=1.0):
        prof = [(r * math.sin(math.pi * k / rings), -r * squash * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
        self.lathe(prof, segs, role, m=m, smooth=smooth)

    def ribbon(self, xs, centre, half_h, thick, face='enamel', rim='gold', border=0.02, lip=0.014, tilt=None, m=None):
        """Flat band along +X. centre(x) -> (y, z)."""
        rings = []
        for x in xs:
            y, z = centre(x)
            hh = half_h(x) if callable(half_h) else half_h
            s = tilt(x) if tilt else 0.0
            sec = [(-hh, -thick), (-hh, lip * .5), (-hh + border * .5, lip), (-hh + border, lip * .4), (-hh + border * 1.3, 0),
                   (hh - border * 1.3, 0), (hh - border, lip * .4), (hh - border * .5, lip), (hh, lip * .5), (hh, -thick)]
            rings.append([(x + s * a, y + a, z + b) for a, b in sec])
        self.grid(rings, lambda k, i: face if i in (4, 9) else rim, cap0=rim, cap1=rim, sharp_i=(0, 9, 4, 5), m=m)

    # ---- finishing
    def bend(self, radius):
        """Wrap the flat X axis around a vertical (Y) cylinder of `radius`."""
        for v in self.bm.verts:
            x, y, z = v.co
            a = x / radius
            v.co = Vector((math.sin(a) * (radius + z), y, math.cos(a) * (radius + z)))

    def transform(self, m):
        self.bm.transform(m)

    def finish(self, name, parent=None, pivot=(0, 0, 0), weld=1e-4, weighted=True, recalc=True):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=weld)
        bmesh.ops.dissolve_degenerate(self.bm, edges=self.bm.edges, dist=1e-6)
        if recalc:
            bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        piv = Vector(pivot)
        self.bm.transform(TO_BLENDER @ Matrix.Translation(-piv))
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for role in self.roles:
            me.materials.append(get_material(role))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = (TO_BLENDER @ piv.to_4d()).to_3d()
        if parent:
            ob.parent = parent
        if weighted:
            w = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
            w.keep_sharp = True
            w.weight = 60
        return ob


# ---------------------------------------------------------------- organic shapes from distance fields
def sdf_mesh(part, field, lo, hi, step, role, m=None, smooth_iter=2, tag=None, decimate=None):
    """`field(X, Y, Z)` -> signed distance (negative inside), sampled with numpy."""
    import numpy as np
    import pyopenvdb as vdb
    dims = [int(round((h - l) / step)) + 1 for l, h in zip(lo, hi)]
    ax = [np.linspace(l, l + step * (d - 1), d) for l, d in zip(lo, dims)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij')
    arr = np.clip(field(X, Y, Z), -3 * step, 3 * step).astype('float32')
    g = vdb.FloatGrid(3 * step)
    g.copyFromArray(arr)
    pts, quads = g.convertToQuads(0.0)
    m = m or Matrix()
    bm = bmesh.new()
    vs = [bm.verts.new(m @ Vector((lo[0] + p[0] * step, lo[1] + p[1] * step, lo[2] + p[2] * step))) for p in pts]
    for q in quads:
        try:
            bm.faces.new([vs[i] for i in q])
        except ValueError:
            pass
    for _ in range(smooth_iter):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new('sdf_tmp')
    bm.to_mesh(me)
    bm.free()
    if decimate:
        ob = bpy.data.objects.new('sdf_tmp', me)
        bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('d', 'DECIMATE')
        md.ratio = decimate
        done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
        me = done
    idx = part.slot(role)
    start = len(part.bm.faces)
    part.bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    part.bm.faces.ensure_lookup_table()
    inv = m.inverted()
    for f in list(part.bm.faces)[start:]:
        other = tag(inv @ f.calc_center_median()) if tag else None
        f.material_index = part.slot(other) if other else idx
        f.smooth = True


# ---------------------------------------------------------------- preview materials
_LOOK = {}


def set_look(look):
    """look: role -> dict(color=hex, metal, rough, emit=hex, power, glass=ior, coat)."""
    _LOOK.clear()
    _LOOK.update(look)


def _lin(hexv):
    hexv = hexv.lstrip('#')
    c = [int(hexv[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1.0]


_PREFIX = ['']


def set_prefix(p):
    _PREFIX[0] = p


def get_material(role):
    name = f'{_PREFIX[0]}{role}'
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    spec = _LOOK.get(role, {})
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = _lin(spec.get('color', '#b0b0b0'))
    b.inputs['Metallic'].default_value = spec.get('metal', 1.0)
    b.inputs['Roughness'].default_value = spec.get('rough', 0.25)
    b.inputs['Coat Weight'].default_value = spec.get('coat', 0.0)
    b.inputs['Coat Roughness'].default_value = 0.06
    if 'glass' in spec:
        b.inputs['Transmission Weight'].default_value = 1.0
        b.inputs['IOR'].default_value = spec['glass']
    if spec.get('power'):
        b.inputs['Emission Color'].default_value = _lin(spec.get('emit', spec.get('color', '#ffffff')))
        b.inputs['Emission Strength'].default_value = spec['power']
    return mat


# ---------------------------------------------------------------- render rig
def studio(res=512, samples=48, fov=24, dist=6.4, centre=(0, 0, 0), rim='#7fb4ff', rim2='#ff9d5c', key=420, exposure=0.0, world=0.45):
    """Transparent-background Cycles rig in emblem space; returns the camera."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'CUDA'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'CUDA'
        sc.cycles.device = 'GPU'
    except Exception:
        sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 8
    sc.cycles.sample_clamp_indirect = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX' if False else 'Standard'
    sc.view_settings.exposure = exposure

    w = bpy.data.worlds.new('studio')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    import os
    hdr = os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world', 'studio.exr')
    if os.path.exists(hdr):
        env = nt.nodes.new('ShaderNodeTexEnvironment')
        env.image = bpy.data.images.load(hdr)
        nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = world

    def area(pos, size, power, color, target=centre):
        l = bpy.data.lights.new('l', 'AREA')
        l.shape = 'RECTANGLE'
        l.size, l.size_y = size
        l.energy = power
        l.color = _lin(color)[:3]
        o = bpy.data.objects.new('l', l)
        sc.collection.objects.link(o)
        p = (TO_BLENDER @ Vector(pos).to_4d()).to_3d()
        q = (TO_BLENDER @ Vector(target).to_4d()).to_3d()
        o.location = p
        o.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler()
        return o
    area((-2.6, 3.4, 4.2), (2.4, 1.4), key, '#fff6e6')
    area((3.0, 1.0, 3.6), (0.5, 3.0), key * 0.42, '#ffffff')
    area((-3.8, -0.6, -1.6), (0.7, 3.4), key * 0.9, rim)
    area((3.8, 0.4, -1.8), (0.7, 3.4), key * 0.9, rim2)
    area((0, -3.4, 2.4), (2.6, 0.5), key * 0.26, rim2)
    area((0, 5.2, 1.2), (5.0, 1.6), key * 0.7, '#ffffff')

    cam = bpy.data.cameras.new('cam')
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    cam.lens_unit = 'FOV'
    cam.angle = math.radians(fov)
    aim(co, (0, 0.25, dist), centre)
    sc.camera = co
    return co


def bake_ao(objects, distance, floor=0.3):
    """Ambient occlusion between all visible parts, stored as a grey vertex colour on each object."""
    import numpy as np
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    if not sc.world:
        sc.world = bpy.data.worlds.new('ao')
    sc.world.light_settings.distance = distance
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        ca = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        o.data.color_attributes.active_color = ca
        o.data.color_attributes.render_color_index = 0
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type='AO')
    for o in objects:
        ca = o.data.color_attributes['ao']
        v = np.empty(len(ca.data) * 4, 'float32')
        ca.data.foreach_get('color', v)
        g = v.reshape(-1, 4)
        k = floor + (1 - floor) * np.clip(g[:, :3].mean(1), 0, 1) ** 0.85
        g[:, :3] = k[:, None]
        g[:, 3] = 1
        ca.data.foreach_set('color', g.ravel())


def aim(cam, pos, target):
    p = (TO_BLENDER @ Vector(pos).to_4d()).to_3d()
    q = (TO_BLENDER @ Vector(target).to_4d()).to_3d()
    cam.location = p
    cam.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler()


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.preferences.addon_enable(module='cycles')
    except Exception:
        pass
