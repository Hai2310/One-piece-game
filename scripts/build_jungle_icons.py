"""Renders the three jungle item paintings' raw layers (colour, normals, depth) from small original models.

  blender -b --python-use-system-env --python scripts/build_jungle_icons.py -- OUT_DIR [cleaver|hide|lantern] [--res 1024] [--samples 64]

`scripts/paint_item_icon.py` turns the layers into the painted 256 px icons of `public/assets/moba_items`.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import emblem_kit as kit  # noqa: E402
from emblem_kit import TAU, Part, catmull, sdf_mesh, studio  # noqa: E402


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(deg, axis='Z'):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def S(x, y=None, z=None):
    return Matrix.Diagonal((x, y if y is not None else x, z if z is not None else x, 1))


def horn(part, root, path, r, role='bone', m=None, sides=12):
    """Curved tusk: thick at the root, pointed at the end."""
    pts = catmull([root] + path, 8)
    part.tube(pts, lambda t: r * (1 - t) ** 0.75 + 0.004, role, sides=sides, m=m)


def leaf(part, at, ang, length, width, role, z=0.0, tilt=0.0, bow=0.06):
    n = 9
    centre = [(length * i / (n - 1), math.sin(i / (n - 1) * math.pi) * bow * length) for i in range(n)]
    w = lambda t: width * math.sin(math.pi * min(1, t * 1.02 + 0.02)) ** 0.8 * (1 - 0.35 * t)
    part.blade(centre, w, w, lambda t: 0.035 * (1 - t) + 0.006, lambda t: 0.012, role=role,
               m=T(at[0], at[1], z) @ R(ang) @ R(tilt, 'X'))


# ---------------------------------------------------------------------------------------------- cleaver
def cleaver():
    kit.set_look({
        'steel': dict(color='#4b5468', metal=0.8, rough=0.36), 'edge': dict(color='#e9eef6', metal=0.9, rough=0.2),
        'spine': dict(color='#3a3f4d', metal=0.8, rough=0.45), 'ember': dict(color='#ff8a2a', metal=0, rough=0.4, emit='#ff5a08', power=1.9),
        'bronze': dict(color='#c98a3a', metal=0.9, rough=0.32), 'dark': dict(color='#3a2418', metal=0.2, rough=0.6),
        'leather': dict(color='#7a4326', metal=0, rough=0.7), 'wrap': dict(color='#a8683a', metal=0, rough=0.7),
        'bone': dict(color='#f3e2bd', metal=0, rough=0.45), 'eye': dict(color='#ff9a1e', metal=0, rough=0.12, emit='#ff6a08', power=0.9, coat=1),
        'fur': dict(color='#c65a1e', metal=0, rough=0.85), 'fur2': dict(color='#7c2f12', metal=0, rough=0.85),
    })
    lean = T(-0.06, 0.05, 0) @ S(0.93) @ R(-42) @ T(0, -0.06, 0) @ R(-14, 'Y')
    p = Part()
    belly = catmull([(0.15, -0.36), (0.33, -0.08), (0.53, 0.34), (0.64, 0.80), (0.60, 1.18), (0.44, 1.52)], 7)
    top = catmull([(0.44, 1.52), (0.24, 1.30), (0.00, 1.14), (-0.20, 1.06)], 5)[1:]
    saw = []
    y = 1.06
    for k in range(6):
        saw += [(-0.35, y - 0.030), (-0.215, y - 0.150)]
        y -= 0.158
    out = belly + top + saw + [(-0.19, -0.02), (-0.16, -0.36)]
    p.plate(out, [(0.0, -0.012, 'edge'), (0.0, 0.012, 'edge'), (0.075, 0.062, 'edge'), (0.095, 0.058, 'steel'), (0.12, 0.066, 'steel')], cap='steel')
    # Three claw marks that still glow.
    for i, (x0, y0, x1, y1, w) in enumerate(((0.02, 0.10, 0.32, 0.92, 0.030), (0.16, 0.10, 0.42, 0.78, 0.026), (-0.10, 0.20, 0.17, 0.96, 0.026))):
        n = 12
        line = [(x0 + (x1 - x0) * t + 0.05 * math.sin(t * math.pi), y0 + (y1 - y0) * t) for t in [k / (n - 1) for k in range(n)]]
        ww = lambda t, w=w: w * math.sin(math.pi * (0.04 + 0.92 * t)) ** 0.7
        p.blade(line, ww, ww, lambda t: 0.018, lambda t: 0.02, role='ember', base_z=0.066)
    # Collar with a beast eye, and two tusks for a guard.
    collar = [(-0.27, -0.50), (0.27, -0.50), (0.31, -0.36), (0.20, -0.24), (0, -0.20), (-0.20, -0.24), (-0.31, -0.36)]
    p.plate(collar, [(0, -0.10), (0, 0.09), (0.035, 0.135), (0.07, 0.125, 'dark')], roles='bronze', cap='dark')
    p.sphere(0.085, 'eye', 24, 12, m=T(0, -0.36, 0.12) @ S(1.25, 1, 0.8))
    p.lathe([(0.088, 0.0), (0.118, 0.022), (0.128, 0.0), (0.118, -0.03)], 28, 'bronze', m=T(0, -0.36, 0.13) @ S(1.25, 1, 1))
    for s in (-1, 1):
        horn(p, (s * 0.24, -0.42, 0.02), [(s * 0.46, -0.46, 0.05), (s * 0.62, -0.32, 0.06), (s * 0.64, -0.10, 0.05)], 0.092)
        p.lathe([(0.095, -0.03), (0.112, 0.0), (0.095, 0.03)], 18, 'bronze', m=T(s * 0.31, -0.435, 0.03) @ R(-90 * s, 'Y') @ R(8, 'X'))
    # Grip with wraps, ring pommel, a hanging fang and a tuft of mane.
    grip = [(0.02 * math.sin(t * 5), -0.50 - 0.78 * t, 0) for t in [k / 16 for k in range(17)]]
    p.tube(grip, 0.078, 'leather', sides=16)
    for k in range(7):
        t = 0.07 + k * 0.135
        p.lathe([(0.076, -0.034), (0.096, 0), (0.076, 0.034)], 18, 'wrap', m=T(0.02 * math.sin(t * 5), -0.50 - 0.78 * t, 0) @ R(18, 'Z') @ R(90, 'X'))
    p.lathe([(0.075, -0.05), (0.115, 0), (0.075, 0.05)], 20, 'bronze', m=T(-0.015, -1.29, 0) @ R(90, 'X'))
    p.tube([(0.115 * math.cos(a), -1.42 + 0.115 * math.sin(a), 0) for a in [TAU * k / 28 for k in range(28)]], 0.032, 'bronze', sides=10, closed=True)
    ob = [p.finish('cleaver')]
    f = Part()
    rnd = random.Random(4)
    for k in range(9):
        a = -128 + k * 9.5 + rnd.uniform(-4, 4)
        leaf(f, (-0.02, -1.50), a, rnd.uniform(0.34, 0.52), 0.055, 'fur' if k % 2 else 'fur2', z=rnd.uniform(-0.05, 0.05), bow=rnd.uniform(-0.2, 0.2))
    ob.append(f.finish('tuft'))
    return ob, lean


# ---------------------------------------------------------------------------------------------- sea king hide
def hide():
    kit.set_look({
        'scale': dict(color='#1f9a63', metal=0.25, rough=0.3, coat=0.7), 'scale2': dict(color='#137a55', metal=0.25, rough=0.32, coat=0.7),
        'scale3': dict(color='#43c97b', metal=0.25, rough=0.28, coat=0.7), 'under': dict(color='#0b3d33', metal=0.1, rough=0.6),
        'belly': dict(color='#e6d9a6', metal=0.05, rough=0.4, coat=0.4), 'belly2': dict(color='#c9b479', metal=0.05, rough=0.45),
        'bone': dict(color='#f6ead0', metal=0, rough=0.4, coat=0.3), 'bronze': dict(color='#c9963f', metal=0.9, rough=0.3),
        'fin': dict(color='#26c08a', metal=0.0, rough=0.35, emit='#10a070', power=0.25, coat=0.5), 'cord': dict(color='#5a3420', metal=0, rough=0.7),
        'gem': dict(color='#22d975', metal=0, rough=0.08, emit='#12c060', power=0.8, coat=1), 'gem_hi': dict(color='#a8ffd0', metal=0, rough=0.06, emit='#4dffa0', power=1.1, coat=1),
        'gem_back': dict(color='#1a9a58', metal=0, rough=0.2), 'gem_dark': dict(color='#0c5a36', metal=0, rough=0.2),
    })
    half = [(0, -1.12), (0.22, -1.06), (0.50, -0.88), (0.58, -0.56), (0.56, -0.20), (0.66, 0.10), (0.90, 0.36), (0.86, 0.62), (0.62, 0.80), (0.38, 0.84), (0.27, 0.66), (0.12, 0.52), (0, 0.48)]
    curve = catmull(half, 5)
    curve[0], curve[-1] = (0, curve[0][1]), (0, curve[-1][1])
    out = kit.mirror_outline(curve)
    bulge = lambda x, y: 0.34 * max(0.0, 1 - (x / 0.98) ** 2) ** 0.6 * (0.82 + 0.18 * math.cos((y + 0.1) * 1.8))
    p = Part()
    p.plate(out, [(0, -0.10), (0, 0.02), (0.05, 0.08)], roles='under', cap='under', crown=(0.24, 0.2))

    def inside(x, y, pad=0.0):
        hit, n = False, len(out)
        for i in range(n):
            (x1, y1), (x2, y2) = out[i], out[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                hit = not hit
        return hit
    rnd = random.Random(11)
    sc = Part()
    w, h = 0.150, 0.118
    row = 0
    yy = 0.80
    while yy > -1.12:                                   # overlapping rows, top one covering the next
        for k in range(-7, 8):
            x = (k + (0.5 if row % 2 else 0)) * w
            if abs(x) < 0.17 and yy < 0.46:
                continue
            if not inside(x * 1.03, yy) or not inside(x, yy - 0.045):
                continue
            z = bulge(x, yy) + 0.035
            role = rnd.choice(('scale', 'scale', 'scale2', 'scale3' if yy > 0.2 else 'scale'))
            o = [(-0.5, 0.45), (-0.52, 0.0), (-0.34, -0.42), (0, -0.66), (0.34, -0.42), (0.52, 0.0), (0.5, 0.45), (0, 0.55)]
            o = [(a * w * 1.08, b * h * 1.75) for a, b in o]
            sc.plate(o, [(0, -0.01), (0, 0.012), (0.016, 0.03)], roles=role, crown=(0.026, 0.55),
                     m=T(x, yy, z) @ R(x * 52, 'Y') @ R(-12 - 5 * (yy + 0.2), 'X') @ R(-x * 16))
        yy -= h
        row += 1
    # Pale belly plates down the middle, like a serpent's.
    b = Part()
    for k in range(9):
        y0 = 0.40 - k * 0.162
        ww = 0.205 - 0.013 * max(0, k - 5) ** 1.4
        o = [(-ww, 0.075), (-ww * 0.94, -0.06), (0, -0.105), (ww * 0.94, -0.06), (ww, 0.075), (0, 0.045)]
        b.plate(o, [(0, -0.03), (0, 0.02), (0.018, 0.045)], roles='belly' if k % 2 == 0 else 'belly', crown=(0.03, 0.4), m=T(0, y0, 0.385 - 0.05 * abs(y0 + 0.2)) @ R(-10, 'X'))
    # Spined fins on the shoulders.
    fins = Part()
    for s in (-1, 1):
        root = Vector((s * 0.72, 0.52, 0.10))
        tips = []
        for a, l in ((112, 0.44), (88, 0.70), (62, 0.78), (36, 0.70), (12, 0.50)):
            ang = math.radians(a if s > 0 else 180 - a)
            tips.append(root + Vector((math.cos(ang) * l, math.sin(ang) * l, -0.10)))
        for i, tip in enumerate(tips):
            base = root + Vector((s * (0.10 - 0.05 * i), 0.13 - 0.08 * i, 0.06))
            mid = (base + tip) / 2 + Vector((s * 0.03, 0.05, 0.05))
            fins.tube(catmull([tuple(base), tuple(mid), tuple(tip)], 6), lambda t: 0.036 * (1 - t) + 0.007, 'bone', sides=9)
            if i:
                a0, a1 = prev
                rows = []
                for k in range(8):
                    t = k / 7
                    q0, q1 = a0.lerp(a1, t * 0.93), base.lerp(tip, t * 0.93)
                    c = (q0 + q1) / 2 + Vector((0, 0, 0.03)) - (q0 + q1 - 2 * root) * 0.10 * t
                    rows.append([tuple(q0), tuple(q0.lerp(c, 0.5)), tuple(c), tuple(c.lerp(q1, 0.5)), tuple(q1)])
                fins.grid(rows, 'fin', closed=False)
                fins.grid([[(x, y, z - 0.012) for x, y, z in r_] for r_ in rows], 'fin', closed=False)
            prev = (base, tip)
    # Necklace of fangs with one green stone.
    neck = Part()
    arc = [(-0.50, 0.70, 0.30), (-0.36, 0.42, 0.43), (-0.18, 0.24, 0.49), (0, 0.18, 0.51), (0.18, 0.24, 0.49), (0.36, 0.42, 0.43), (0.50, 0.70, 0.30)]
    cord = catmull(arc, 8)
    neck.tube(cord, 0.032, 'cord', sides=10)
    for i, frac in enumerate((0.07, 0.19, 0.31, 0.69, 0.81, 0.93)):
        c = Vector(cord[int(frac * (len(cord) - 1))])
        big = 0.22 + 0.10 * (1 - abs(frac - 0.5) * 2)
        lean = (frac - 0.5) * 0.18
        horn(neck, tuple(c + Vector((0, 0.01, 0.02))), [tuple(c + Vector((lean * 0.4, -big * 0.5, 0.06))), tuple(c + Vector((lean * 1.6, -big, 0.02)))], 0.055, 'bone')
        neck.lathe([(0.05, -0.022), (0.066, 0), (0.05, 0.022)], 14, 'bronze', m=T(*(c + Vector((0, -0.012, 0.022)))) @ R(90, 'X'))
    neck.gem(8, 0.125, 0.07, 0.07, 0.06, m=T(0, 0.10, 0.55))
    neck.lathe([(0.122, -0.03), (0.15, 0.0), (0.166, 0.012), (0.15, -0.045)], 28, 'bronze', m=T(0, 0.10, 0.57))
    horn(neck, (0, -0.05, 0.56), [(0, -0.18, 0.60), (0, -0.34, 0.55)], 0.06, 'bone')
    return [q.finish(n) for q, n in ((p, 'under'), (sc, 'scales'), (b, 'belly'), (fins, 'fins'), (neck, 'neck'))], T(0, 0.06, 0) @ S(1.02)


# ---------------------------------------------------------------------------------------------- spirit lantern
def lantern():
    kit.set_look({
        'bronze': dict(color='#b98a4a', metal=0.9, rough=0.32), 'iron': dict(color='#4a4260', metal=0.8, rough=0.38), 'dark': dict(color='#2a2338', metal=0.6, rough=0.5),
        'roof': dict(color='#4b2f7a', metal=0.35, rough=0.3, coat=0.8), 'roof2': dict(color='#6a43a6', metal=0.35, rough=0.28, coat=0.8),
        'wood': dict(color='#6b4630', metal=0, rough=0.75), 'glow': dict(color='#5b2bb0', metal=0, rough=0.5, emit='#6a24e0', power=0.75),
        'soul': dict(color='#f4e6ff', metal=0, rough=0.5, emit='#c89aff', power=0.9), 'soul2': dict(color='#e9ccff', metal=0, rough=0.5, emit='#c070ff', power=1.6),
        'face': dict(color='#3a0f6e', metal=0, rough=0.6), 'leaf': dict(color='#4fae6a', metal=0, rough=0.5, coat=0.3), 'leaf2': dict(color='#8f5be0', metal=0, rough=0.45, coat=0.3),
        'bone': dict(color='#efe0c4', metal=0, rough=0.5),
    })
    p = Part()
    turn = R(22, 'Y')
    up = R(-90, 'X')                                    # lathe axis (+Z) to +Y

    def hexa(rad, y):
        return [(rad * math.sin(TAU * i / 6), y, rad * math.cos(TAU * i / 6)) for i in range(6)]
    # Base, posts, roof with lifted corners.
    for r0, y0, r1, y1, role in ((0.20, -0.98, 0.46, -0.86, 'bronze'), (0.46, -0.86, 0.60, -0.78, 'bronze'), (0.60, -0.78, 0.60, -0.68, 'iron'), (0.60, -0.68, 0.50, -0.62, 'bronze')):
        p.grid([hexa(r0, y0), hexa(r1, y1)], role, m=turn, smooth=False, cap1=role if y1 == -0.62 else None)
    p.lathe([(0.0, -1.24), (0.05, -1.18), (0.085, -1.10), (0.05, -1.03), (0.12, -0.99), (0.2, -0.97)], 18, 'bronze', m=R(-90, 'X') @ S(1, 1, 1))
    for i in range(6):
        a = TAU * i / 6
        x, z = 0.50 * math.sin(a), 0.50 * math.cos(a)
        p.tube([(x, -0.64, z), (x * 0.97, 0.0, z * 0.97), (x, 0.32, z)], 0.040, 'iron', sides=10, m=turn)
        for y in (-0.50, 0.20):
            p.sphere(0.060, 'bronze', 12, 8, m=turn @ T(x * 0.99, y, z * 0.99))
        b = a + TAU / 12                                # leaf tracery across each pane
        q = Vector((math.sin(b), 0, math.cos(b))) * 0.445
        side = Vector((math.cos(b), 0, -math.sin(b)))
        for s in (-1, 1):
            path = [q + side * s * 0.21 + Vector((0, -0.60, 0)), q + side * s * 0.10 + Vector((0, -0.42, 0)), q + side * s * 0.19 + Vector((0, -0.26, 0))]
            p.tube(catmull([tuple(v) for v in path], 6), lambda t: 0.020 * (1 - t) + 0.006, 'bronze', sides=8, m=turn)
            path = [q + side * s * 0.21 + Vector((0, 0.28, 0)), q + side * s * 0.09 + Vector((0, 0.16, 0)), q + side * s * 0.17 + Vector((0, 0.04, 0))]
            p.tube(catmull([tuple(v) for v in path], 6), lambda t: 0.020 * (1 - t) + 0.006, 'bronze', sides=8, m=turn)
    roof = Part()
    N = 48
    def eave(r, y, lift, flare):
        ring = []
        for i in range(N):
            a = TAU * i / N
            c = abs(((i / N * 6) % 1) - 0.5) * 2           # 1 at the six corners
            k = c ** 3
            rr = r * (0.92 + 0.08 * c ** 2) + flare * k
            ring.append((rr * math.sin(a), y + lift * k, rr * math.cos(a)))
        return ring
    prof = [(0.60, 0.30, 0.0, 0.0), (0.74, 0.33, 0.15, 0.17), (0.72, 0.39, 0.16, 0.16), (0.56, 0.48, 0.05, 0.05), (0.38, 0.62, 0.0, 0.0), (0.22, 0.80, 0, 0), (0.13, 0.92, 0, 0)]
    roof.grid([eave(*q) for q in prof], lambda k, i: 'bronze' if k < 2 else ('roof2' if (i // 4) % 2 else 'roof'), m=turn, cap0='dark')
    for i in range(6):
        a = TAU * i / 6
        path = [(rr * math.sin(a), yy, rr * math.cos(a)) for rr, yy in ((0.90, 0.56), (0.62, 0.55), (0.40, 0.645), (0.235, 0.82), (0.14, 0.94))]
        roof.tube(catmull(path, 5), lambda t: 0.034 - 0.010 * t, 'bronze', sides=8, m=turn)
        roof.sphere(0.055, 'bronze', 12, 8, m=turn @ T(0.91 * math.sin(a), 0.57, 0.91 * math.cos(a)))
    roof.lathe([(0.13, 0.90), (0.18, 0.95), (0.13, 1.0), (0.07, 1.03), (0.0, 1.06)], 20, 'bronze', m=R(-90, 'X'))
    roof.tube([(0.15 * math.cos(a), 1.19 + 0.15 * math.sin(a), 0) for a in [TAU * k / 30 for k in range(30)]], 0.034, 'bronze', sides=10, closed=True, m=R(10, 'Y'))
    # Antler boughs with leaves grow out of the roof.
    wood = Part()
    for s in (-1, 1):
        main = catmull([(s * 0.12, 0.86, -0.04), (s * 0.46, 0.92, -0.08), (s * 0.76, 1.08, -0.06), (s * 0.92, 1.36, 0.0)], 7)
        wood.tube(main, lambda t: 0.060 * (1 - t) + 0.012, 'wood', sides=10)
        for at, tip in ((8, (s * 0.44, 1.26, 0.02)), (14, (s * 1.02, 1.02, 0.03))):
            a = main[at]
            wood.tube(catmull([a, tuple((Vector(a) + Vector(tip)) / 2 + Vector((s * 0.05, -0.03, 0))), tip], 5), lambda t: 0.036 * (1 - t) + 0.008, 'wood', sides=8)
        for (x, y, ang, l, role) in ((0.44, 1.26, 100, 0.26, 'leaf'), (0.92, 1.36, 60, 0.28, 'leaf2'), (1.02, 1.02, 5, 0.25, 'leaf'), (0.70, 1.02, -55, 0.24, 'leaf2'), (0.90, 1.30, 140, 0.20, 'leaf')):
            leaf(wood, (s * x, y), ang if s > 0 else 180 - ang, l, 0.075, role, z=0.03, bow=0.12 * s)
    # The spirit: a small flame with a sleepy face, in front of a glowing core.
    import numpy as np
    core = Part()
    core.grid([hexa(0.43, -0.62), hexa(0.43, 0.30)], 'glow', m=turn, smooth=False)
    soul = Part()

    def drop(X, Y, Z):
        t = np.clip((Y + 0.40) / 0.66, 0, 1)
        sway = 0.10 * np.sin(t * 4.2) * t
        body = np.sqrt((X - sway) ** 2 + (np.minimum(Y + 0.17, 0) * 1.0) ** 2 + (Z * 1.5) ** 2)
        rad = 0.225 * np.where(Y < -0.17, 1.0, np.clip(1 - ((Y + 0.17) / 0.44), 0.02, 1) ** 0.9)
        return body - rad
    sdf_mesh(soul, drop, (-0.34, -0.46, -0.24), (0.36, 0.36, 0.24), 0.014, 'soul', m=T(0, 0, 0.62), smooth_iter=4)
    for s in (-1, 1):
        soul.sphere(0.034, 'face', 12, 8, m=T(s * 0.082 + 0.01, -0.165, 0.775) @ S(1, 1.5, 0.5))
    soul.tube(catmull([(-0.030, -0.262, 0.772), (0.01, -0.285, 0.778), (0.05, -0.262, 0.772)], 5), 0.011, 'face', sides=8)
    for x, y, r in ((-0.27, -0.42, 0.045), (0.25, 0.10, 0.034), (-0.22, 0.13, 0.028)):
        soul.sphere(r, 'soul2', 14, 8, m=T(x, y, 0.56))
    return [q.finish(n) for q, n in ((p, 'frame'), (roof, 'roof'), (wood, 'boughs'), (core, 'core'), (soul, 'soul'))], T(0, -0.05, 0) @ S(0.93) @ R(7, 'X')


ITEMS = {
    'cleaver': (cleaver, dict(dist=7.4, rim='#ffb070', rim2='#ff6a20', key=430)),
    'hide': (hide, dict(dist=7.0, rim='#8affc8', rim2='#38d0a0', key=400)),
    'lantern': (lantern, dict(dist=7.4, rim='#c9a4ff', rim2='#8f5cff', key=330)),
}


def data_pass(path, build):
    """A second look at the same frame with every surface showing `build(nodes)` as plain light."""
    mat = bpy.data.materials.new('data')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(build(nt), em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    sc = bpy.context.scene
    bpy.context.view_layer.material_override = mat
    keep = (sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform, sc.view_settings.exposure)
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform, sc.view_settings.exposure = 12, False, 'Raw', 0
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform, sc.view_settings.exposure = keep
    bpy.context.view_layer.material_override = None


def normals(nt):
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    to_cam = nt.nodes.new('ShaderNodeVectorTransform')
    to_cam.vector_type, to_cam.convert_from, to_cam.convert_to = 'NORMAL', 'WORLD', 'CAMERA'
    half = nt.nodes.new('ShaderNodeVectorMath')
    half.operation = 'MULTIPLY_ADD'
    half.inputs[1].default_value = half.inputs[2].default_value = (0.5, 0.5, 0.5)
    nt.links.new(geo.outputs['Normal'], to_cam.inputs[0])
    nt.links.new(to_cam.outputs[0], half.inputs[0])
    return half.outputs[0]


def depth(nt):
    cam = nt.nodes.new('ShaderNodeCameraData')
    rng = nt.nodes.new('ShaderNodeMapRange')
    d = bpy.context.scene.camera.location.length
    rng.inputs['From Min'].default_value, rng.inputs['From Max'].default_value = d - 1.4, d + 1.4
    nt.links.new(cam.outputs['View Z Depth'], rng.inputs['Value'])
    return rng.outputs[0]


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    out = args[0]
    opt = lambda k, d: type(d)(args[args.index(k) + 1]) if k in args else d
    names = [a for a in args[1:] if a in ITEMS] or list(ITEMS)
    os.makedirs(out, exist_ok=True)
    for name in names:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.preferences.addon_enable(module='cycles')
        kit.set_prefix(name + '_')
        build, rig = ITEMS[name]
        objects, place = build()
        world = kit.TO_BLENDER @ place @ kit.TO_BLENDER.inverted()
        for ob in objects:
            ob.matrix_world = world @ ob.matrix_world
        studio(res=opt('--res', 1024), samples=opt('--samples', 64), fov=24, **rig)
        sc = bpy.context.scene
        sc.render.filepath = os.path.join(out, name + '_colour.png')
        bpy.ops.render.render(write_still=True)
        data_pass(os.path.join(out, name + '_normal.png'), normals)
        data_pass(os.path.join(out, name + '_depth.png'), depth)
        print('RENDERED', name)


if __name__ == '__main__':
    main()
