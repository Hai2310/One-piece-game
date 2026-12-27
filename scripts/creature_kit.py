"""Kit for painted, skinned sea creatures.

Bodies come from distance fields, limbs from swept splines that bring their own bone weights. Everything
shares one atlas: Blender bakes position / normal / occlusion / pattern coordinates, numpy paints them.
A finished creature is three meshes on one skeleton (skin, glow, outline), so it costs three draw calls.

Blender space: +Z up, the creature looks towards -Y (which becomes +Z in three.js).
"""
import hashlib
import math
import os
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

TAU = math.tau
DRAFT = bool(os.environ.get('CREATURE_DRAFT'))  # quick look: half-size bake, few samples
CACHE = os.environ.get('CREATURE_CACHE')  # folder for finished distance-field meshes
_t0 = time.time()


def tick(what):
    print(f'TIME {time.time() - _t0:6.1f}s {what}', flush=True)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ---------------------------------------------------------------- distance fields, P is (N, 3)
def ell(c, r, rot=None):
    c, r = np.asarray(c, float), np.asarray(r, float)

    def f(P):
        q = P - c
        if rot is not None:
            q = q @ rot
        a = np.linalg.norm(q / r, axis=1)
        b = np.linalg.norm(q / (r * r), axis=1)
        return a * (a - 1) / np.maximum(b, 1e-9)
    return f


def cone(a, b, ra, rb):
    """Capsule whose radius runs from ra to rb."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    l2 = max(float(ba @ ba), 1e-9)
    rr = ra - rb
    a2 = l2 - rr * rr

    def f(P):
        pa = P - a
        y = pa @ ba
        z = y - l2
        d = pa * l2 - ba * y[:, None]
        x2 = (d * d).sum(1)
        y2, z2 = y * y * l2, z * z * l2
        k = math.copysign(1, rr) * rr * rr * x2
        out = (np.sqrt(np.maximum(x2 * a2 / l2, 0)) + y * rr) / l2 - ra
        out = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) / l2 - ra, out)
        return np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) / l2 - rb, out)
    return f


def chain(rows):
    """Rows of (x, y, z, r)."""
    parts = [cone(p[:3], q[:3], p[3], q[3]) for p, q in zip(rows, rows[1:])]

    def f(P):
        d = parts[0](P)
        for g in parts[1:]:
            d = np.minimum(d, g(P))
        return d
    return f


def ring(c, axis, R, r):
    c, axis = np.asarray(c, float), unit(axis)

    def f(P):
        q = P - c
        h = q @ axis
        flat = np.linalg.norm(q - h[:, None] * axis, axis=1)
        return np.hypot(flat - R, h) - r
    return f


def flat(f, origin, normal, k):
    """Squash a field along `normal` to the fraction k of its thickness."""
    origin, normal = np.asarray(origin, float), unit(normal)

    def g(P):
        h = (P - origin) @ normal
        return f(P + (h * (1 / k - 1))[:, None] * normal) * k
    return g


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def add(k, *fs):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = smin(d, g(P), k)
        return d
    return f


def cut(k, f, *holes):
    def g(P):
        d = f(P)
        for h in holes:
            d = -smin(-d, h(P), k)
        return d
    return g


def placed(f, m):
    """The field `f` moved by the 4x4 matrix m (rotation, translation, even scale)."""
    inv = np.array(Matrix(m).inverted())
    size = abs(np.linalg.det(np.array(m)[:3, :3])) ** (1 / 3)

    def g(P):
        return f(P @ inv[:3, :3].T + inv[:3, 3]) * size
    return g


def sample(f, P, step=200000):
    return np.concatenate([f(P[i:i + step]) for i in range(0, len(P), step)])


# ---------------------------------------------------------------- splines
def dense(rows, per=26):
    R = np.asarray(rows, float)
    E = np.vstack([2 * R[0] - R[1], R, 2 * R[-1] - R[-2]])
    out = []
    for i in range(1, len(R)):
        a, b, c, d = E[i - 1], E[i], E[i + 1], E[i + 2]
        t = np.linspace(0, 1, per, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [R[-1:]])


def resample(rows, n, bias=None):
    """Even steps along the curve; further columns (radius, side vector) follow. -> rows, length, u"""
    D = dense(rows)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D[:, :3], axis=0), axis=1))]
    g = np.linspace(0, 1, n)
    if bias:
        g = bias(g)
    return np.stack([np.interp(g * s[-1], s, D[:, k]) for k in range(D.shape[1])], 1), s[-1], g


def frames(R):
    """Tangent, side (where the 5th-7th column points) and cross direction for resampled rows."""
    C = R[:, :3]
    T = unit(np.gradient(C, axis=0))
    S = R[:, 4:7]
    N = unit(S - T * (S * T).sum(1, keepdims=True))
    return C, T, N, np.cross(T, N)


def mirror(rows):
    R = np.array(rows, float)
    R[:, 0] *= -1
    if R.shape[1] > 4:
        R[:, 4] *= -1
    return R


# ---------------------------------------------------------------- pieces
def mirrored(p, rename):
    """Copy across x = 0; `rename(bone)` gives the bone on the other side."""
    q = Piece(p.P * (-1, 1, 1), [f[::-1] for f in p.F], p.pid, [f[::-1] for f in p.ua] if p.ua else None,
              [f[::-1] for f in p.uv] if p.uv else None, {rename(b): w for b, w in p.w.items()}, p.extra, p.glow, p.line)
    src, flip = p.twin or (p, False)
    q.twin = (src, not flip)
    return q


def same_patch(pieces):
    """Small repeated parts (suckers, teeth) share the first one's patch of the atlas."""
    for p in pieces[1:]:
        p.twin = (pieces[0], False)
    return pieces


def hit(field, origin, direction, reach=12.0):
    """First surface point met when looking at `origin` from outside along -direction."""
    d = unit(direction)
    q = np.asarray(origin, float) + d * reach
    for _ in range(80):
        s = float(field(q[None])[0])
        if s < 1e-3:
            break
        q = q - d * s * 0.8
    return q


class Piece:
    """Verts, faces (tuples), per-corner pattern coordinates (u, a) and UVs, bone weights per vertex."""

    def __init__(self, P, F, pid, ua=None, uv=None, w=None, extra=0.0, glow=False, line=0.055):
        self.P = np.asarray(P, float)
        self.F = [tuple(int(i) for i in f) for f in F]
        self.pid, self.ua, self.uv, self.w = pid, ua, uv, w or {}
        self.extra, self.glow, self.line = extra, glow, line
        self.twin = None  # (piece, flipped): paint from the same patch of the atlas as that piece
        self.charts = None  # (directions, region per vertex) for unwrapping a distance-field body

    def bind(self, bone, k=1.0):
        self.w = {bone: np.full(len(self.P), k)}
        return self

    def move(self, m):
        m = np.array(Matrix(m))
        self.P = self.P @ m[:3, :3].T + m[:3, 3]
        return self


def along(u, bones):
    """Smooth weights for vertices at 0..1 of a bone chain."""
    n = len(bones)
    x = np.clip(np.asarray(u, float) * n - 0.5, 0, n - 1)
    i = np.minimum(np.floor(x).astype(int), n - 1)
    f = x - i
    w = {}
    for k, b in enumerate(bones):
        a = np.where(i == k, 1 - f, 0) + np.where(i == k - 1, f, 0)
        if a.max() > 0:
            w[b] = a
    return w


def sweep(rows, sides, rings, pid, bones=None, section=None, wide=1.0, tall=1.0, bias=None, cap0=False, cap1=True,
          glow=False, line=0.055, extra=0.0, u0=0.0, u1=1.0):
    R, length, g = resample(rows, rings, bias)
    C, T, N, B = frames(R)
    a = np.arange(sides) / sides * TAU
    r = np.maximum(R[:, 3], 0.004)[:, None] * (np.ones((1, sides)) if section is None else section(g[:, None], a[None]))
    P = C[:, None] + r[..., None] * (tall * np.cos(a)[None, :, None] * N[:, None] + wide * np.sin(a)[None, :, None] * B[:, None])
    F, ua, uv = [], [], []
    girth = TAU * R[:, 3] * (tall + wide) / 2
    for k in range(rings - 1):
        for i in range(sides):
            j = (i + 1) % sides
            F.append((k * sides + i, k * sides + j, (k + 1) * sides + j, (k + 1) * sides + i))
            a0, a1 = i / sides, (i + 1) / sides
            ua.append(((g[k], a0), (g[k], a1), (g[k + 1], a1), (g[k + 1], a0)))
            uv.append((((a0 - .5) * girth[k], g[k] * length), ((a1 - .5) * girth[k], g[k] * length),
                       ((a1 - .5) * girth[k + 1], g[k + 1] * length), ((a0 - .5) * girth[k + 1], g[k + 1] * length)))
    V = list(P.reshape(-1, 3))
    U = np.repeat(g, sides)
    for on, k, side in ((cap0, 0, -1), (cap1, rings - 1, 1)):
        if not on:
            continue
        c = len(V)
        V.append(C[k] + T[k] * side * R[k, 3] * 0.6)
        U = np.r_[U, g[k]]
        for i in range(sides):
            j = (i + 1) % sides
            f = (k * sides + i, k * sides + j, c) if side > 0 else (k * sides + j, k * sides + i, c)
            F.append(f)
            ua.append(((g[k], i / sides),) * 3)
            y = g[k] * length
            uv.append((((i / sides - .5) * girth[k], y), ((j / sides - .5) * girth[k] if j else .5 * girth[k], y),
                       (((i + .5) / sides - .5) * girth[k], y + side * R[k, 3] * .6)))
    return Piece(V, F, pid, ua, uv, along(u0 + U * (u1 - u0), bones) if bones else None, glow=glow, line=line, extra=extra)


def loft(rings_, pid, closed=True, **kw):
    """Quads between equal rings of points (or an open sheet)."""
    n = len(rings_[0])
    V = [p for r in rings_ for p in r]
    F, ua = [], []
    m = len(rings_)
    for k in range(m - 1):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            F.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
            q, s = n if closed else n - 1, m - 1
            ua.append(((k / s, i / q), (k / s, (i + 1) / q), ((k + 1) / s, (i + 1) / q), ((k + 1) / s, i / q)))
    return Piece(V, F, pid, ua, **kw)


def sheet(rows_, pid, thick=0.03, **kw):
    """A thin membrane between rows of points, with a face on both sides."""
    G = np.asarray(rows_, float)
    m, n = G.shape[:2]
    du, dv = np.gradient(G, axis=0), np.gradient(G, axis=1)
    N = unit(np.cross(du, dv))
    V = np.concatenate([(G + N * thick / 2).reshape(-1, 3), (G - N * thick / 2).reshape(-1, 3)])
    F, ua = [], []
    for k in range(m - 1):
        for i in range(n - 1):
            q = [k * n + i, (k + 1) * n + i, (k + 1) * n + i + 1, k * n + i + 1]
            t = [(k / (m - 1), i / (n - 1)), ((k + 1) / (m - 1), i / (n - 1)), ((k + 1) / (m - 1), (i + 1) / (n - 1)), (k / (m - 1), (i + 1) / (n - 1))]
            F += [q, [v + m * n for v in q[::-1]]]
            ua += [t, t[::-1]]
    # Both sides use one flat patch: rows across, columns along.
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[0], axis=0), axis=1))]
    tall = np.linalg.norm(G[-1] - G[0], axis=1)
    flat_ = np.stack([np.broadcast_to(run, (m, n)), np.linspace(0, 1, m)[:, None] * np.broadcast_to(tall, (m, n))], -1).reshape(-1, 2)
    uv = [[tuple(flat_[v % (m * n)]) for v in f] for f in F]
    return Piece(V, F, pid, ua, uv, **kw)


def lathe(profile, sides, pid, origin=(0, 0, 0), axis=(0, 0, 1), up=None, **kw):
    """(r, h) profile around `axis`; a zero radius closes the end. a = 0 points to `up`."""
    axis = unit(axis)
    x = unit(np.cross(axis, (0.31, 0.95, 0.05) if abs(axis[1]) < 0.9 else (1, 0, 0)))
    if up is not None:
        x = unit(np.asarray(up, float) - axis * (np.asarray(up, float) @ axis))
    y = np.cross(axis, x)
    a = np.arange(sides) / sides * TAU
    V, F, ua, uv, rows = [], [], [], [], []
    run = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(profile, profile[1:])])]
    wide = TAU * max(r for r, _ in profile)
    for r, h in profile:
        c = np.asarray(origin, float) + axis * h
        if r < 1e-6:
            rows.append([len(V)] * sides)
            V.append(c)
        else:
            rows.append(list(range(len(V), len(V) + sides)))
            V += list(c + r * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y))
    m = len(profile) - 1
    for k in range(m):
        for i in range(sides):
            j = (i + 1) % sides
            q = [rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]]
            t = [(k / m, i / sides), (k / m, (i + 1) / sides), ((k + 1) / m, (i + 1) / sides), ((k + 1) / m, i / sides)]
            keep = [n for n in range(4) if q[n] not in q[:n]]
            F.append([q[n] for n in keep])
            ua.append([t[n] for n in keep])
            uv.append([(t[n][1] * wide, run[k + (n > 1)]) for n in keep])
    return Piece(V, F, pid, ua, uv, **kw)


def body(field, lo, hi, step, pid, faces, glow=False, line=0.055, extra=0.0, smooth=2):
    """Mesh of a distance field, reduced to about `faces` triangles and pulled back onto the surface."""
    import pyopenvdb as vdb
    probe = np.random.default_rng(1).uniform(lo, hi, (4000, 3))
    key = hashlib.md5(np.round(field(probe), 4).tobytes() + repr((lo, hi, step, faces, smooth)).encode()).hexdigest()
    store = CACHE and os.path.join(CACHE, f'body_{key}.npz')
    if store and os.path.exists(store):
        z = np.load(store)
        return Piece(z['P'], z['F'].tolist(), pid, glow=glow, line=line, extra=extra)
    ax = [np.arange(l, h + step, step) for l, h in zip(lo, hi)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    d = np.clip(sample(field, G), -3 * step, 3 * step).reshape([len(a) for a in ax]).astype('float32')
    g = vdb.FloatGrid(3 * step)
    g.copyFromArray(d)
    pts, tris, quads = g.convertToPolygons(0.0, 0.0)
    pts = np.asarray(pts) * step + np.asarray(lo)
    me = bpy.data.meshes.new('field')
    me.from_pydata(pts.tolist(), [], [t.tolist() for t in tris] + [q.tolist() for q in quads])
    ob = bpy.data.objects.new('field', me)
    bpy.context.scene.collection.objects.link(ob)
    if smooth:
        s = ob.modifiers.new('s', 'SMOOTH')
        s.iterations = smooth
        s.factor = 0.5
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1.0, faces / n)
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    P = np.empty(len(done.vertices) * 3)
    done.vertices.foreach_get('co', P)
    P = P.reshape(-1, 3)
    F = [tuple(p.vertices) for p in done.polygons]
    bpy.data.objects.remove(ob)
    for _ in range(3):
        P = P - grad(field, P) * field(P)[:, None] * 0.9
    # VDB winds its faces the other way round from Blender.
    e = P[[f[0] for f in F[:400]]], P[[f[1] for f in F[:400]]], P[[f[2] for f in F[:400]]]
    out = np.cross(e[1] - e[0], e[2] - e[0])
    if (out * grad(field, sum(e) / 3)).sum() < 0:
        F = [f[::-1] for f in F]
    if store and all(len(f) == 3 for f in F):
        np.savez(store, P=P, F=np.array(F))
    tick(f'body {len(F)} faces')
    return Piece(P, F, pid, glow=glow, line=line, extra=extra)


def grad(field, P, h=0.012):
    return unit(np.stack([field(P + d) - field(P - d) for d in np.eye(3) * h], 1))


def outward(p):
    """Turn the faces of a small convex piece outwards."""
    c = p.P.mean(0)
    F = []
    for f in p.F:
        a, b, d = p.P[f[0]], p.P[f[1]], p.P[f[2]]
        F.append(f if np.cross(b - a, d - a) @ (a - c) > 0 else f[::-1])
    p.F = F
    return p


def from_bmesh(bm, pid_of, m=None, **kw):
    """One piece per material slot of a bmesh made with emblem_kit.Part."""
    m = np.array(Matrix(m) if m is not None else Matrix())
    bm.verts.ensure_lookup_table()
    P = np.array([v.co for v in bm.verts]) @ m[:3, :3].T + m[:3, 3]
    out = []
    for slot in sorted({f.material_index for f in bm.faces}):
        F = [[v.index for v in f.verts] for f in bm.faces if f.material_index == slot]
        used = sorted({i for f in F for i in f})
        at = {v: i for i, v in enumerate(used)}
        out.append(Piece(P[used], [[at[i] for i in f] for f in F], pid_of(slot), **kw))
    return out


# ---------------------------------------------------------------- skeleton
def basis(y, z):
    y = Vector(unit(y))
    z = Vector(np.asarray(z, float))
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed()


class Rig:
    """Bones as name -> (head, tail, parent, front). `front` is where the bone's local Z points."""

    def __init__(self):
        self.bones = {}

    def bone(self, name, head, tail, parent=None, front=(0, -1, 0)):
        self.bones[name] = (np.asarray(head, float), np.asarray(tail, float), parent, np.asarray(front, float))
        return name

    def chain(self, name, rows, n, parent, end=1.0):
        """n bones along a spline; local Z points to the spline's side vector, so +X rotation curls to it."""
        R, _, _ = resample(rows, 160)
        C, _, N, _ = frames(R)
        k = np.linspace(0, 159 * end, n + 1).astype(int)
        names = []
        for i in range(n):
            mid = (k[i] + k[i + 1]) // 2
            names.append(self.bone(f'{name}{i}', C[k[i]], C[k[i + 1]], parent if i == 0 else names[-1], N[mid]))
        return names

    def frame(self, name):
        """Rest orientation: Y along the bone, Z towards `front`."""
        h, t, _, front = self.bones[name]
        return basis(t - h, front)

    def reach(self, names, rows):
        """Local rotations that lay a bone chain along another spline."""
        R, _, _ = resample(rows, 160)
        C, _, N, _ = frames(R)
        run = np.cumsum([0] + [np.linalg.norm(self.bones[b][1] - self.bones[b][0]) for b in names])
        k = np.round(run / run[-1] * 159).astype(int)
        out, before = [], None
        parent = self.frame(self.bones[names[0]][2])
        rest_parent = parent
        for i, b in enumerate(names):
            want = basis(C[k[i + 1]] - C[k[i]], N[(k[i] + k[i + 1]) // 2])
            rest = self.frame(b)
            out.append((rest_parent.inverted() @ rest).inverted() @ (parent.inverted() @ want))
            parent, rest_parent = want, rest
        return [m.to_quaternion() for m in out]

    def build(self):
        arm = bpy.data.armatures.new('Rig')
        ob = bpy.data.objects.new('Rig', arm)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT')
        for name, (h, t, parent, front) in self.bones.items():
            b = arm.edit_bones.new(name)
            b.head, b.tail = Vector(h), Vector(t)
            b.align_roll(Vector(front))
            if parent:
                b.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for p in ob.pose.bones:
            p.rotation_mode = 'QUATERNION'
        return ob


def clip(arm, name, seconds, pose, fps=24, step=2):
    """`pose(t)` -> {bone: dict(q=quaternion, r=(x, y, z) degrees, t=(x, y, z), s=scale)}. Stored as an NLA track."""
    act = bpy.data.actions.new(name)
    arm.animation_data_create()
    last = int(round(seconds * fps))
    frames_ = list(range(0, last + 1, step))
    if frames_[-1] != last:
        frames_.append(last)
    keys = {}
    for f in frames_:
        for bone, p in pose(f / fps).items():
            e = p.get('r', (0, 0, 0))
            q = Quaternion((1, 0, 0), math.radians(e[0])) @ Quaternion((0, 0, 1), math.radians(e[2])) @ Quaternion((0, 1, 0), math.radians(e[1]))
            if 'q' in p:
                q = p['q'] @ q
            rows = keys.setdefault(bone, {})
            turns = rows.setdefault('rotation_quaternion', [])
            if turns and sum(i * j for i, j in zip(turns[-1][1], q)) < 0:
                q = -q
            turns.append((f, tuple(q)))
            if 't' in p:
                rows.setdefault('location', []).append((f, tuple(p['t'])))
            if 's' in p:
                s = p['s']
                rows.setdefault('scale', []).append((f, tuple(s) if hasattr(s, '__len__') else (s, s, s)))
    for bone, rows in keys.items():
        for prop, ks in rows.items():
            for i in range(len(ks[0][1])):
                fc = act.fcurves.new(f'pose.bones["{bone}"].{prop}', index=i, action_group=bone)
                fc.keyframe_points.add(len(ks))
                fc.keyframe_points.foreach_set('co', [c for f, v in ks for c in (f, v[i])])
                fc.update()
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    st.name = name
    tr.mute = True
    return act


def ease(x, a, b):
    """0 before a, 1 after b, smooth in between."""
    t = min(1.0, max(0.0, (x - a) / max(1e-6, b - a)))
    return t * t * (3 - 2 * t)


def snap(x, a, b):
    """Like ease, but fast at the end: for blows."""
    t = min(1.0, max(0.0, (x - a) / max(1e-6, b - a)))
    return t * t * t


# ---------------------------------------------------------------- Blender objects
def to_object(p, name):
    me = bpy.data.meshes.new(name)
    me.from_pydata(p.P.tolist(), [], p.F)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    uv = me.uv_layers.new(name='uv')
    if p.uv:
        uv.data.foreach_set('uv', [c for f in p.uv for v in f for c in v])
    else:
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        shrink = chart_seams(me, *p.charts) if p.charts is not None else None
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        if p.charts is not None:
            bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.001)
        else:
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.3)
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
        if shrink is not None:
            bpy.ops.object.mode_set(mode='OBJECT')
            uv = me.uv_layers['uv'].data
            for f in me.polygons:
                if shrink[f.index]:
                    for i in f.loop_indices:
                        uv[i].uv = uv[i].uv * 0.3
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=False, margin=0.002, shape_method='CONCAVE')
        bpy.ops.object.mode_set(mode='OBJECT')
        # From the unit square to metres, like the swept pieces.
        uv = me.uv_layers['uv']
        a = np.empty(len(me.loops) * 2)
        uv.data.foreach_get('uv', a)
        area = sum(abs(sum(a[2 * i] * a[2 * j + 1] - a[2 * j] * a[2 * i + 1] for i, j in zip(f.loop_indices, [*f.loop_indices[1:], f.loop_indices[0]]))) / 2 for f in me.polygons)
        real = sum(f.area * (0.09 if shrink is not None and shrink[f.index] else 1) for f in me.polygons)
        uv.data.foreach_set('uv', a * math.sqrt(real / max(area, 1e-9)))
    co = me.color_attributes.new('co', 'FLOAT_COLOR', 'CORNER')
    flat_ = np.zeros((len(me.loops), 4), 'float32')
    if p.ua:
        flat_[:, :2] = [v for f in p.ua for v in f]
    flat_[:, 2] = p.pid / 64
    flat_[:, 3] = p.extra if np.isscalar(p.extra) else np.asarray(p.extra)[[v for f in p.F for v in f]]
    # The alpha channel is not baked; keep `extra` in a second layer.
    ex = me.color_attributes.new('ex', 'FLOAT_COLOR', 'CORNER')
    two = np.zeros_like(flat_)
    two[:, 0] = flat_[:, 3]
    flat_[:, 3] = 1
    two[:, 3] = 1
    co.data.foreach_set('color', flat_.ravel())
    ex.data.foreach_set('color', two.ravel())
    for bone, w in p.w.items():
        g = ob.vertex_groups.new(name=bone)
        for i in np.nonzero(w > 0.004)[0]:
            g.add([int(i)], float(w[i]), 'REPLACE')
    return ob


def chart_seams(me, dirs, region, smallest=30):
    """Cut a closed body into simple charts, one per region and main direction, and mark their borders as seams.
    Returns which faces look along the last direction: nobody sees those, so they get little of the atlas."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    near = [[g.index for e in f.edges for g in e.link_faces if g is not f] for f in bm.faces]
    n = np.array([f.normal for f in bm.faces])
    for _ in range(6):
        n = unit(n + np.array([n[k].sum(0) if k else (0, 0, 0) for k in near]))
    region = np.asarray(region, int)
    label = (n @ unit(np.asarray(dirs, float)).T).argmax(1)
    label += len(dirs) * np.array([np.bincount(region[[v.index for v in f.verts]]).argmax() for f in bm.faces])
    for _ in range(12):  # majority vote, for smooth borders
        for i, k in enumerate(near):
            if k:
                v = np.bincount(label[k])
                if v.max() > 1 and (label[i] >= len(v) or v[label[i]] < v.max()):
                    label[i] = v.argmax()
    for _ in range(20):  # islets join what surrounds them
        seen = np.full(len(label), -1)
        small = False
        for i in range(len(label)):
            if seen[i] >= 0:
                continue
            todo, group = [i], []
            seen[i] = i
            while todo:
                a = todo.pop()
                group.append(a)
                for b in near[a]:
                    if seen[b] < 0 and label[b] == label[a]:
                        seen[b] = i
                        todo.append(b)
            if len(group) < smallest:
                rim = [label[b] for a in group for b in near[a] if label[b] != label[a]]
                if rim:
                    label[group] = np.bincount(rim).argmax()
                    small = True
        if not small:
            break
    for e in bm.edges:
        f = e.link_faces
        e.seam = len(f) != 2 or label[f[0].index] != label[f[1].index]
    bm.to_mesh(me)
    bm.free()
    return label % len(dirs) == len(dirs) - 1


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = name
    return ob


def pack(obs, margin=0.003):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
        for l in o.data.uv_layers:
            l.active = True
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=margin, shape_method='CONCAVE', merge_overlap=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def shell(pieces, name):
    """Inside-out copy pushed out along the normals: the ink line around the creature."""
    obs = []
    for i, p in enumerate(pieces):
        if not p.line:
            continue
        me = bpy.data.meshes.new('tmp')
        me.from_pydata(p.P.tolist(), [], p.F)
        me.update()
        n = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('normal', n)
        q = Piece(p.P + n.reshape(-1, 3) * p.line, [f[::-1] for f in p.F], 0, w=p.w)
        q.uv = [[(0, 0)] * len(f) for f in q.F]
        bpy.data.meshes.remove(me)
        obs.append(to_object(q, f'{name}{i}'))
    ob = join(obs, name)
    for a in ('co', 'ex'):
        ob.data.color_attributes.remove(ob.data.color_attributes[a])
    return ob


def cycles(samples=24, gpu=True):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'CUDA'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'CUDA'
        sc.cycles.device = 'GPU' if gpu else 'CPU'
    except Exception:
        sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    return sc


def bake(obs, res, ao=2.4, cavity=0.3, samples=40):
    """-> dict of (H, W, 3) arrays: pos, nrm, co (u, a, id), ex, ao, cav, and the coverage mask."""
    sc = cycles(1)
    sc.render.bake.margin = 6
    sc.render.bake.margin_type = 'EXTEND'
    P = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in obs])
    lo, hi = P.min(0) - 0.1, P.max(0) + 0.1
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.02))
    ground = bpy.context.active_object
    mat = bpy.data.materials.new('bake')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    geo = nt.nodes.new('ShaderNodeNewGeometry')

    def remap(src, a, b):
        n = nt.nodes.new('ShaderNodeMapRange')
        n.data_type = 'FLOAT_VECTOR'
        n.clamp = True
        nt.links.new(src, n.inputs['Vector'])
        n.inputs[7].default_value, n.inputs[8].default_value = a, b
        return n.outputs['Vector']

    def attr(name):
        n = nt.nodes.new('ShaderNodeAttribute')
        n.attribute_name = name
        return n.outputs['Color']

    def occ(dist):
        n = nt.nodes.new('ShaderNodeAmbientOcclusion')
        n.samples = 8
        n.inputs['Distance'].default_value = dist
        return n.outputs['AO']

    src = {'pos': remap(geo.outputs['Position'], lo, hi), 'nrm': remap(geo.outputs['Normal'], (-1, -1, -1), (1, 1, 1)),
           'co': attr('co'), 'ex': attr('ex'), 'ao': occ(ao), 'cav': occ(cavity)}
    one = nt.nodes.new('ShaderNodeRGB')
    one.outputs[0].default_value = (1, 1, 1, 1)
    src['mask'] = one.outputs[0]
    tex = nt.nodes.new('ShaderNodeTexImage')
    nt.nodes.active = tex
    for o in obs:
        o.data.materials.clear()
        o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    layers = {}
    for name, sock in src.items():
        img = bpy.data.images.new('b_' + name, res, res, float_buffer=True, alpha=False)
        img.colorspace_settings.name = 'Non-Color'
        img.generated_color = (0, 0, 0, 1)
        tex.image = img
        nt.links.new(sock, em.inputs['Color'])
        sc.cycles.samples = samples if name in ('ao', 'cav') else 1
        sc.render.bake.margin = 0 if name == 'mask' else 6
        bpy.ops.object.bake(type='EMIT', use_clear=False)
        a = np.empty(res * res * 4, 'float32')
        img.pixels.foreach_get(a)
        layers[name] = a.reshape(res, res, 4)[:, :, :3].astype('float64')
        bpy.data.images.remove(img)
    layers['pos'] = layers['pos'] * (hi - lo) + lo
    layers['nrm'] = layers['nrm'] * 2 - 1
    bpy.data.objects.remove(ground)
    return layers


# ---------------------------------------------------------------- painting (numpy, sRGB 0..1)
def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    """Blend colours by a per-texel amount."""
    return a + (b - a) * np.asarray(t)[..., None]


def ramp(t, *stops):
    """stops: (position, hex)"""
    t = np.asarray(t, float)
    xs = [s[0] for s in stops]
    cs = np.array([rgb(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, k]) for k in range(3)], -1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


_rng = np.random.default_rng(7)
_table = _rng.random(1 << 16)


def _hash(ix, iy, iz, k=0):
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791) ^ (k * 2654435761)
    return _table[(h ^ (h >> 13)) & 65535]


def noise(P, scale, seed=0):
    q = P * scale + 100 + seed * 7.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return out


def fbm(P, scale, octaves=3, seed=0):
    return sum(noise(P, scale * 2 ** o, seed + o) * 0.5 ** o for o in range(octaves)) / sum(0.5 ** o for o in range(octaves))


def cells(P, scale, seed=0, jitter=0.85):
    """Worley noise -> distance to the nearest centre, to the second, and a random value per cell."""
    q = P * scale + 100
    i = np.floor(q).astype(np.int64)
    d1 = np.full(q.shape[:-1], 9.0)
    d2 = d1.copy()
    val = np.zeros_like(d1)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = i + (dx, dy, dz)
                o = np.stack([_hash(c[..., 0], c[..., 1], c[..., 2], seed + k) for k in (1, 2, 3)], -1)
                d = np.linalg.norm(c + 0.5 + (o - 0.5) * jitter - q, axis=-1)
                near = d < d1
                d2 = np.where(near, d1, np.minimum(d2, d))
                val = np.where(near, _hash(c[..., 0], c[..., 1], c[..., 2], seed + 9), val)
                d1 = np.where(near, d, d1)
    return d1, d2, val


def scales(u, a, rows, cols):
    """Overlapping fish scales. -> shade (0 under the previous row .. 1 at the free edge), line (1 on the rim), value"""
    s, t = u * rows, a * cols
    row = np.floor(s)
    fs = s - row
    off = 0.5 * (row % 2)
    ct = np.floor(t + off)
    dt = (t + off - ct - 0.5) * 2
    arc = 0.30 + 0.70 * np.sqrt(np.maximum(0, 1 - dt * dt))
    top = fs < arc
    # Behind the arc the next row shows.
    off2 = 0.5 * ((row + 1) % 2)
    ct2 = np.floor(t + off2)
    shade = np.where(top, 0.35 + 0.65 * fs / np.maximum(arc, 1e-3), 0.30 * (fs - arc) + 0.05)
    line = step(0.13, 0.03, np.abs(fs - arc))
    ci = np.where(top, ct, ct2).astype(np.int64)
    ri = np.where(top, row, row + 1).astype(np.int64)
    return shade, line, _hash(ci % int(cols), ri, ri * 0, 3)


def save_atlas(name, img, res):
    """img (H, W, 3) sRGB; box-filtered to `res`."""
    k = img.shape[0] // res
    small = img.reshape(res, k, res, k, 3).mean((1, 3))
    im = bpy.data.images.new(name, res, res, alpha=False)
    px = np.ones((res, res, 4), 'float32')
    px[:, :, :3] = np.clip(small, 0, 1)
    im.pixels.foreach_set(px.ravel())
    im.pack()
    return im


def bleed(img, mask, n=10):
    """Spread painted colour over the unpainted gaps, so mip maps do not pull in black."""
    m = mask.astype(float)
    out = img * m[..., None]
    for _ in range(n):
        a = sum(np.roll(m, s, ax) for s in (1, -1) for ax in (0, 1))
        b = sum(np.roll(out, s, ax) for s in (1, -1) for ax in (0, 1))
        fill = (m == 0) & (a > 0)
        out[fill] = b[fill] / a[fill][:, None]
        m[fill] = 1
    out[m == 0] = img[mask].mean(0)
    return out


def materials(skin, glow, line, image, power=1.0):
    def mat(name):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.use_backface_culling = True
        return m, m.node_tree, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    a, nt, b = mat('skin')
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = image
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6
    skin.data.materials.clear()
    skin.data.materials.append(a)
    if glow:
        g, nt, b = mat('glow')
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = power
        glow.data.materials.clear()
        glow.data.materials.append(g)
    o, nt, b = mat('outline')
    b.inputs['Base Color'].default_value = (0.004, 0.003, 0.012, 1)
    line.data.materials.clear()
    line.data.materials.append(o)


def attach(ob, arm):
    ob.parent = arm
    m = ob.modifiers.new('rig', 'ARMATURE')
    m.object = arm
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)


def export(path, arm, obs):
    for t in arm.animation_data.nla_tracks:
        t.mute = False
    bpy.ops.object.select_all(action='DESELECT')
    for o in [arm, *obs]:
        o.select_set(True)
    for o in obs:
        while len(o.data.color_attributes):
            o.data.color_attributes.remove(o.data.color_attributes[0])
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
        export_image_format='WEBP', export_image_quality=88, export_skins=True, export_all_influences=False,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_frame_step=2, export_def_bones=False,
        export_optimize_animation_size=True, export_vertex_color='NONE',
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12, export_draco_generic_quantization=12)


def assemble(name, pieces, rig, paint, path, atlas=1024, over=2, power=1.0, clips=None):
    """Pieces + rig + `paint(layers) -> image` -> GLB. Returns triangle counts."""
    made = {}

    def build(p, tag):
        # Keep unrelated islands apart, so that only twins lie on top of each other when packing.
        ob = to_object(p, tag)
        src = made.get(id(p.twin[0])) if p.twin else None
        uv = ob.data.uv_layers['uv'].data
        a = np.empty(len(uv) * 2, 'float32')
        if src is not None:
            a = twin_uv(p, src) if p.twin[1] else src
        else:
            uv.foreach_get('uv', a)
            a = a + np.tile((100.0 * (len(made) + 1), 0), len(uv)).astype('float32')
            made[id(p)] = a
        uv.foreach_set('uv', a)
        return ob

    def twin_uv(p, src):
        out, i = [], 0
        for f in p.F:
            out.append(src[i:i + 2 * len(f)].reshape(-1, 2)[::-1])
            i += 2 * len(f)
        return np.concatenate(out).ravel()

    skin = [p for p in pieces if not p.glow]
    glow = [p for p in pieces if p.glow]
    a = join([build(p, f's{i}') for i, p in enumerate(skin)], 'skin')
    b = join([build(p, f'g{i}') for i, p in enumerate(glow)], 'glow') if glow else None
    obs = [o for o in (a, b) if o]
    tick('built')
    pack(obs)
    tick('packed')
    L = bake(obs, atlas * (1 if DRAFT else over), samples=6 if DRAFT else 40)
    tick('baked')
    mask = L['mask'][..., 0] > 0.5
    on = L['co'][..., 2] > 0.008
    # Paint only covered texels, as one long row.
    img = np.zeros(on.shape + (3,))
    img[on] = paint({k: v[on][None] for k, v in L.items()})[0]
    tick('painted')
    image = save_atlas(name, bleed(img, on), atlas)
    line = shell(pieces, 'outline')
    materials(a, b, line, image, power)
    arm = rig.build()
    for o in obs + [line]:
        attach(o, arm)
    for args in clips or []:
        clip(arm, *args)
    export(path, arm, obs + [line])
    tick('exported')
    count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    return dict(skin=count(a), glow=count(b) if b else 0, outline=count(line), bones=len(rig.bones), fill=round(float(mask.mean()), 3)), image
