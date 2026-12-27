"""The five tank items of the 5v5 shop as small original models, in the frame of build_jungle_icons.py.

  blender -b --python-use-system-env --python scripts/build_tank_icons.py -- OUT_DIR [greaves|magma|oath|anchor|heart]
  python3 scripts/paint_item_icon.py OUT_DIR public/assets/moba_items greaves magma oath anchor heart
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_jungle_icons as frame  # noqa: E402
import emblem_kit as kit  # noqa: E402
from build_jungle_icons import R, S, T, leaf  # noqa: E402
from emblem_kit import TAU, Part, catmull, sdf_mesh  # noqa: E402
from mathutils import Vector  # noqa: E402


def ring(part, r, thick, role, m, segs=36, sides=10):
    part.tube([(r * math.cos(a), r * math.sin(a), 0) for a in [TAU * k / segs for k in range(segs)]], thick, role, sides=sides, closed=True, m=m)


def chain(part, path, size, role):
    """Links along a path, every second one turned on its side."""
    for i in range(len(path) - 1):
        a, b = Vector(path[i]), Vector(path[i + 1])
        d = b - a
        ang = math.degrees(math.atan2(d.y, d.x))
        n = 18
        half = d.length * 0.5
        loop = [((half + size * 0.55) * math.cos(TAU * k / n), size * 0.62 * math.sin(TAU * k / n), 0) for k in range(n)]
        c = (a + b) / 2
        part.tube(loop, size * 0.2, role, sides=8, closed=True, m=T(c.x, c.y, c.z) @ R(ang) @ R(0 if i % 2 else 70, 'X'))


# ---------------------------------------------------------------------------------------------- iron greaves
def greaves():
    import numpy as np
    kit.set_look({
        'steel': dict(color='#6c7688', metal=0.85, rough=0.34), 'steel2': dict(color='#474f60', metal=0.85, rough=0.4),
        'gold': dict(color='#e2a33a', metal=0.95, rough=0.26), 'leather': dict(color='#4a2a1c', metal=0, rough=0.65, coat=0.2),
        'strap': dict(color='#8a4b2a', metal=0, rough=0.6), 'sole': dict(color='#2b2020', metal=0, rough=0.8),
        'rune': dict(color='#ffb648', metal=0, rough=0.3, emit='#ff8a10', power=2.2), 'chain': dict(color='#aab3c4', metal=0.95, rough=0.28),
    })

    def capsule(X, Y, Z, a, b, ra, rb, sx=1.0):
        ax, ay, az = a
        bx, by, bz = b
        dx, dy, dz = bx - ax, by - ay, bz - az
        t = np.clip(((X - ax) * dx + (Y - ay) * dy + (Z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1)
        q = np.sqrt(((X - ax - dx * t) * sx) ** 2 + (Y - ay - dy * t) ** 2 + (Z - az - dz * t) ** 2)
        return q - (ra + (rb - ra) * t)

    def boot_body(X, Y, Z, grow=0.0):
        shaft = capsule(X, Y, Z, (0, -0.62, -0.02), (0, 0.70, -0.06), 0.235, 0.315)
        shaft = np.maximum(shaft, Y - 0.72)
        foot = capsule(X, Y, Z, (0, -0.84, -0.10), (0, -0.90, 0.56), 0.215, 0.185, 0.92)
        k = 0.10
        h = np.clip(0.5 + 0.5 * (foot - shaft) / k, 0, 1)
        d = foot * (1 - h) + shaft * h - k * h * (1 - h)
        return np.maximum(d - grow, -1.045 - Y)

    def one(m):
        body = Part()
        sdf_mesh(body, lambda X, Y, Z: boot_body(X, Y, Z), (-0.46, -1.12, -0.52), (0.46, 0.80, 0.90), 0.026, 'leather', m=m)
        sdf_mesh(body, lambda X, Y, Z: np.maximum(np.maximum(boot_body(X, Y, Z, 0.045), Y + 0.965), -1.10 - Y), (-0.5, -1.18, -0.56), (0.5, -0.9, 0.96), 0.026, 'sole', m=m)
        # Steel cap over the toes, heel cup, both cut from the grown foot.
        sdf_mesh(body, lambda X, Y, Z: np.maximum(np.maximum(boot_body(X, Y, Z, 0.050), 0.24 + 0.35 * np.abs(X) - Z), -0.985 - Y), (-0.5, -1.1, 0.1), (0.5, -0.5, 0.98), 0.024, 'steel', m=m)
        sdf_mesh(body, lambda X, Y, Z: np.maximum(np.maximum(boot_body(X, Y, Z, 0.042), Z + 0.10 - 0.25 * (Y + 0.8)), np.maximum(Y + 0.62, -0.985 - Y)), (-0.5, -1.1, -0.6), (0.5, -0.5, 0.2), 0.026, 'steel2', m=m)
        out = [body.finish('boot')]
        p = Part()
        for x, z, l in ((0, 0.70, 0.30), (-0.15, 0.62, 0.22), (0.15, 0.62, 0.22)):        # spikes on the cap
            p.lathe([(0.062, 0), (0.05, 0.06), (0.0, l)], 14, 'gold', m=m @ T(x, -0.80, z) @ R(-52, 'X') @ R(x * 90, 'Y'))
        for y, r in ((0.70, 0.325), (-0.56, 0.255), (0.02, 0.292)):                        # straps and the cuff
            p.lathe([(r, -0.045), (r + 0.030, -0.03), (r + 0.034, 0), (r + 0.030, 0.03), (r, 0.045)], 40, 'gold' if y == 0.70 else 'strap', m=m @ T(0, y, -0.03 if y < 0.5 else -0.06) @ R(-90, 'X'))
        out.append(p.finish('trim'))
        # Shin plate and knee plate, wrapped round the leg.
        for outline, prof, y0, rad, zed in (
                (catmull([(0, 0.60), (0.20, 0.46), (0.30, 0.10), (0.24, -0.34), (0, -0.62)], 5), 0, -0.10, 0.36, -0.04),
                (catmull([(0, 0.50), (0.17, 0.27), (0.33, 0.16), (0.30, -0.10), (0, -0.30)], 5), 1, 0.52, 0.42, -0.06)):
            outline[0], outline[-1] = (0, outline[0][1]), (0, outline[-1][1])
            q = Part()
            q.plate(kit.mirror_outline(outline), [(0, -0.02), (0, 0.035), (0.022, 0.060), (0.052, 0.050), (0.060, 0.030, 'steel')], roles='gold', cap='steel', crown=(0.055, 0.25))
            if prof == 0:
                for s in (-1, 1):
                    q.tube(catmull([(s * 0.05, 0.30, 0.10), (s * 0.13, 0.12, 0.09), (s * 0.05, -0.04, 0.10), (s * 0.11, -0.22, 0.085)], 5), lambda t: 0.021 * math.sin(math.pi * (0.1 + 0.85 * t)) + 0.004, 'rune', sides=8)
            else:
                q.gem(6, 0.085, 0.045, 0.05, 0.03, m=T(0, 0.06, 0.09), role='rune', back_role='gold')
            q.bend(rad)
            q.transform(m @ T(0, y0, zed))
            out.append(q.finish('plate'))
        # A shackle on the ankle whose chain is torn.
        c = Part()
        c.lathe([(0.262, -0.05), (0.312, -0.045), (0.318, 0.0), (0.312, 0.045), (0.262, 0.05)], 36, 'chain', m=m @ T(0, -0.40, -0.02) @ R(-90, 'X'))
        out.append(c.finish('cuff'))
        return out
    left = T(-0.42, 0.10, -0.10) @ R(-24, 'Y') @ S(0.93)
    right = T(0.42, -0.02, 0.16) @ R(18, 'Y') @ S(0.98)
    objects = one(left) + one(right)
    c = Part()
    chain(c, [(-0.80, -0.42, 0.10), (-0.95, -0.56, 0.12), (-1.03, -0.76, 0.14), (-1.05, -0.97, 0.16)], 0.105, 'chain')
    chain(c, [(0.80, -0.46, 0.30), (0.96, -0.58, 0.32), (1.05, -0.77, 0.34)], 0.105, 'chain')
    objects.append(c.finish('chain'))
    return objects, T(0, 0.12, 0) @ S(1.08) @ R(9, 'X')


# ---------------------------------------------------------------------------------------------- magma mail
def cells(sites, box):
    """Voronoi cells of `sites` inside a rectangle, by cutting with every bisector."""
    out = []
    x0, y0, x1, y1 = box
    for i, (sx, sy) in enumerate(sites):
        poly = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for j, (ox, oy) in enumerate(sites):
            if i == j or (sx - ox) ** 2 + (sy - oy) ** 2 > 0.9:
                continue
            nx, ny = ox - sx, oy - sy
            c = (ox * ox + oy * oy - sx * sx - sy * sy) / 2
            new = []
            for k in range(len(poly)):
                a, b = poly[k], poly[(k + 1) % len(poly)]
                da, db = a[0] * nx + a[1] * ny - c, b[0] * nx + b[1] * ny - c
                if da <= 0:
                    new.append(a)
                if (da < 0) != (db < 0):
                    t = da / (da - db)
                    new.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            poly = new
            if len(poly) < 3:
                break
        out.append(poly)
    return out


def magma():
    kit.set_look({
        'rock': dict(color='#3d3236', metal=0.15, rough=0.62), 'rock2': dict(color='#2a2328', metal=0.15, rough=0.66), 'rock3': dict(color='#544247', metal=0.15, rough=0.58),
        'lava': dict(color='#ff7a1a', metal=0, rough=0.5, emit='#ff4a06', power=2.6), 'lava2': dict(color='#ffd27a', metal=0, rough=0.4, emit='#ffa428', power=2.6),
        'iron': dict(color='#8a5a34', metal=0.9, rough=0.36), 'dark': dict(color='#1c171c', metal=0.3, rough=0.7),
        'gem': dict(color='#ff9a30', metal=0, rough=0.1, emit='#ff6a10', power=1.8, coat=1), 'gem_hi': dict(color='#ffe6a0', metal=0, rough=0.1, emit='#ffc050', power=2.2, coat=1),
        'gem_back': dict(color='#c03a08', metal=0, rough=0.3), 'gem_dark': dict(color='#7a1c04', metal=0, rough=0.3),
    })
    half = [(0, -1.10), (0.24, -1.02), (0.52, -0.86), (0.56, -0.52), (0.54, -0.16), (0.68, 0.18), (0.80, 0.50), (0.66, 0.78), (0.42, 0.88), (0.28, 0.70), (0.13, 0.58), (0, 0.55)]
    curve = catmull(half, 5)
    curve[0], curve[-1] = (0, curve[0][1]), (0, curve[-1][1])
    out = kit.mirror_outline(curve)

    def inside(x, y):
        hit, n = False, len(out)
        for i in range(n):
            (x1, y1), (x2, y2) = out[i], out[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                hit = not hit
        return hit
    bulge = lambda x, y: 0.40 * max(0.0, 1 - (x / 0.92) ** 2) ** 0.6 * (0.80 + 0.20 * math.cos((y - 0.15) * 2.0)) + 0.05 * math.exp(-((abs(x) - 0.27) ** 2) / 0.03 - (y - 0.22) ** 2 / 0.05)
    objects = []
    core = Part()                                            # the melt that shows between the stones
    n = 26
    rows = []
    for i in range(n + 1):
        y = -1.08 + 1.94 * i / n
        xs = [k / 60 for k in range(61) if inside(k / 60 * 0.985, y)]
        w = max(xs) if xs else 0.02
        rows.append([(w * (2 * k / 24 - 1), y, bulge(w * (2 * k / 24 - 1), y) - 0.012) for k in range(25)])
    core.grid(rows, lambda k, i: 'lava', closed=False)
    core.plate(out, [(0, -0.14), (0, -0.02), (0.03, 0.0)], roles='dark', cap='dark')
    objects.append(core.finish('core'))
    rnd = random.Random(7)
    sites = []
    guard = 0
    while len(sites) < 34 and guard < 9000:                  # stones, the same on both sides
        guard += 1
        x, y = rnd.uniform(0.09, 0.80), rnd.uniform(-1.04, 0.84)
        if not inside(x * 1.05, y) or any((x - a) ** 2 + (y - b) ** 2 < 0.034 for a, b in sites):
            continue
        sites.append((x, y))
    both = sites + [(-x, y) for x, y in sites]
    stones = Part()
    for (sx, sy), poly in zip(both, cells(both, (-1.0, -1.2, 1.0, 1.0))):
        if len(poly) < 3:
            continue
        cut = []
        for x, y in poly:                                    # pull every corner back inside the mail
            t = 1.0
            while t > 0.05 and not inside(sx + (x - sx) * t, sy + (y - sy) * t):
                t -= 0.03
            cut.append((sx + (x - sx) * t, sy + (y - sy) * t))
        if (sx, sy) != (0, 0) and math.hypot(sx, sy - 0.10) < 0.12:
            continue
        shrink = [(x * 0.90, y * 0.90) for x, y in [(a - sx, b - sy) for a, b in cut]]
        area = sum(shrink[i][0] * shrink[(i + 1) % len(shrink)][1] - shrink[(i + 1) % len(shrink)][0] * shrink[i][1] for i in range(len(shrink))) / 2
        if abs(area) < 0.004:
            continue
        if area < 0:
            shrink.reverse()
        h = rnd.uniform(0.05, 0.085)
        dz = (bulge(sx + 0.03, sy) - bulge(sx - 0.03, sy)) / 0.06
        dy = (bulge(sx, sy + 0.03) - bulge(sx, sy - 0.03)) / 0.06
        stones.plate(shrink, [(0, -0.05), (0, h * 0.55), (0.016, h)], roles=rnd.choice(('rock', 'rock', 'rock2', 'rock3')), crown=(0.016, 0.3),
                     m=T(sx, sy, bulge(sx, sy)) @ R(-math.degrees(math.atan(dz)) * 0.8, 'Y') @ R(math.degrees(math.atan(dy)) * 0.6, 'X'))
    objects.append(stones.finish('stones'))
    trim = Part()                                            # iron collar, belt and the burning core stone
    neck = catmull([(-0.46, 0.92, 0.10), (-0.30, 0.70, 0.30), (0, 0.56, 0.42), (0.30, 0.70, 0.30), (0.46, 0.92, 0.10)], 8)
    trim.tube(neck, 0.052, 'iron', sides=12)
    trim.tube(catmull([(-0.55, -0.62, 0.10), (-0.30, -0.66, 0.36), (0, -0.68, 0.44), (0.30, -0.66, 0.36), (0.55, -0.62, 0.10)], 8), 0.055, 'iron', sides=12, flat=0.6)
    trim.gem(8, 0.17, 0.09, 0.09, 0.07, m=T(0, 0.10, 0.50))
    trim.lathe([(0.165, -0.05), (0.205, 0.0), (0.225, 0.02), (0.205, -0.07)], 30, 'iron', m=T(0, 0.10, 0.50))
    objects.append(trim.finish('trim'))
    for s in (-1, 1):                                        # shoulder rocks with horns of basalt and lava veins
        sh = Part()
        for k, (x, y, r, z) in enumerate(((0.86, 0.60, 0.34, 0.05), (1.00, 0.36, 0.26, 0.08), (1.04, 0.14, 0.20, 0.06))):
            o = [(r * math.cos(TAU * i / 7 + k) * (1 + 0.12 * math.sin(i * 2.4 + k)), r * 0.78 * math.sin(TAU * i / 7 + k)) for i in range(7)]
            sh.plate(o, [(0, -0.10), (0, 0.05), (0.03, 0.10)], roles=('rock3', 'rock', 'rock2')[k], crown=(0.13, 0.3), m=T(s * x, y, z + 0.10 * (2 - k)) @ R(s * 28, 'Y') @ R(-s * 20))
            sh.plate([(a * 1.10, b * 1.10) for a, b in o], [(0, -0.09), (0, -0.01), (0.03, 0.02)], roles='lava', m=T(s * x, y, z + 0.10 * (2 - k) - 0.02) @ R(s * 28, 'Y') @ R(-s * 20))
        for x, y, a, l in ((0.80, 0.84, 78, 0.46), (0.98, 0.76, 55, 0.40), (1.12, 0.58, 30, 0.32)):
            sh.crystal(0.095, l, 0.10, 6, 'rock3', m=T(s * x, y, 0.16) @ R((a - 90) if s > 0 else (90 - a)))
            sh.crystal(0.050, l * 0.62, 0.05, 5, 'lava2', m=T(s * (x + 0.05), y - 0.04, 0.25) @ R((a - 90) if s > 0 else (90 - a)))
        objects.append(sh.finish('shoulder'))
    return objects, T(0, 0.04, 0) @ S(1.06)


# ---------------------------------------------------------------------------------------------- captain's oath shield
def oath():
    kit.set_look({
        'gold': dict(color='#eeb23c', metal=0.95, rough=0.24), 'gold2': dict(color='#b9772a', metal=0.95, rough=0.34),
        'navy': dict(color='#1c3f86', metal=0.35, rough=0.3, coat=0.9), 'navy2': dict(color='#122a5e', metal=0.35, rough=0.34, coat=0.9),
        'white': dict(color='#f2f4fa', metal=0.1, rough=0.35, coat=0.5), 'cloth': dict(color='#c8202c', metal=0, rough=0.7), 'cloth2': dict(color='#8f1220', metal=0, rough=0.7),
        'wood': dict(color='#7a4a2a', metal=0, rough=0.6), 'steel': dict(color='#dfe6f2', metal=0.9, rough=0.22),
        'gem': dict(color='#4fc4ff', metal=0, rough=0.08, emit='#2a9cff', power=0.9, coat=1), 'gem_hi': dict(color='#d0f2ff', metal=0, rough=0.06, emit='#80d8ff', power=1.2, coat=1),
        'gem_back': dict(color='#1a5aa8', metal=0, rough=0.2), 'gem_dark': dict(color='#0c2f66', metal=0, rough=0.2),
    })
    back = Part()                                            # the banner of the crew, flying behind the shield
    lean = T(0.10, 0.10, -0.42) @ R(-20)
    back.tube([(0, -1.62, 0), (0, 1.30, 0)], 0.045, 'wood', sides=12, m=lean)
    back.lathe([(0.0, 0.42), (0.085, 0.10), (0.05, 0.02), (0.07, -0.02), (0.05, -0.08)], 4, 'steel', smooth=False, m=lean @ T(0, 1.30, 0) @ R(-90, 'X'))
    for y in (1.27, 0.12, -1.60):
        back.sphere(0.075, 'gold', 14, 8, m=lean @ T(0, y, 0))
    rows = []
    for k in range(25):
        t = k / 24
        x = 0.04 + 1.42 * t
        wave = 0.13 * math.sin(t * 7.2) * (0.35 + t)
        tail = 0.30 * max(0.0, t - 0.72) / 0.28
        col = []
        for i in range(13):
            v = i / 12
            notch = tail * (1 - abs(2 * v - 1))
            col.append((x - notch * 1.15, 1.10 - 0.86 * v + wave * 0.65 - 0.10 * t, wave * 1.3 + 0.05 * math.sin(v * 5 + t * 6)))
        rows.append(col)
    back.grid(rows, lambda k, i: 'cloth' if 1 <= i <= 10 else 'gold2', closed=False, m=lean)
    objects = [back.finish('banner')]
    p = Part()
    half = catmull([(0, 1.02), (0.34, 0.92), (0.80, 0.98), (0.86, 0.52), (0.80, -0.06), (0.52, -0.66), (0, -1.18)], 6)
    half[0], half[-1] = (0, half[0][1]), (0, half[-1][1])
    out = kit.mirror_outline(half)
    p.plate(out, kit.fillet([(0, -0.14), (0, 0.04), (0.035, 0.115), (0.085, 0.115), (0.115, 0.055), (0.13, 0.055, 'navy')], 0.02), roles='gold', cap='navy', crown=(0.17, 0.35))
    for i in range(0, len(out), 5):                          # rivets on the rim
        x, y = kit.offset(out, 0.060)[i]
        p.sphere(0.030, 'gold2', 12, 7, m=T(x, y, 0.118))
    objects.append(p.finish('shield'))
    e = Part()                                               # ship's wheel round a compass star
    up = 0.27
    m = T(0, 0.10, up)
    ring(e, 0.44, 0.038, 'gold', m, 44)
    ring(e, 0.30, 0.020, 'gold2', m, 36, 8)
    for k in range(8):
        a = TAU * k / 8
        c, s = math.cos(a), math.sin(a)
        e.tube([(0.10 * c, 0.10 * s, 0), (0.44 * c, 0.44 * s, 0), (0.50 * c, 0.50 * s, 0), (0.60 * c, 0.60 * s, 0), (0.655 * c, 0.655 * s, 0)],
               lambda t: (0.026, 0.028, 0.036, 0.040, 0.018)[min(4, int(t * 4 + 0.5))], 'gold', sides=10, m=m)
    e.star(4, 0.36, 0.085, 0.075, 0.02, 'white', 'steel', m=m @ T(0, 0, 0.035))
    e.star(4, 0.22, 0.075, 0.055, 0.02, 'gold', 'gold2', rot=math.pi / 4, m=m @ T(0, 0, 0.022))
    e.gem(8, 0.092, 0.05, 0.05, 0.04, m=m @ T(0, 0, 0.095))
    objects.append(e.finish('wheel'))
    r = Part()                                               # scroll of the oath across the foot of the shield
    xs = [-0.70 + 1.40 * k / 28 for k in range(29)]
    r.ribbon(xs, lambda x: (-0.66 + 0.16 * (x / 0.7) ** 2, 0.30 - 0.12 * (x / 0.7) ** 2), 0.095, 0.03, 'white', 'gold', 0.022)
    for s in (-1, 1):
        r.plate([(0, -0.10), (0.24, -0.16), (0.17, -0.02), (0.25, 0.12), (0, 0.10)] if s > 0 else [(0, 0.10), (-0.25, 0.12), (-0.17, -0.02), (-0.24, -0.16), (0, -0.10)],
                [(0, -0.02), (0, 0.01), (0.015, 0.02)], roles='gold2', cap='cloth', m=T(s * 0.62, -0.47, 0.11) @ R(s * 14))
    objects.append(r.finish('scroll'))
    return objects, T(-0.16, 0.0, 0) @ S(0.88) @ R(-9, 'Y') @ R(5, 'X')


# ---------------------------------------------------------------------------------------------- frost anchor
def anchor():
    kit.set_look({
        'iron': dict(color='#4b6484', metal=0.85, rough=0.34), 'iron2': dict(color='#2f425e', metal=0.85, rough=0.42), 'trim': dict(color='#a9c6e6', metal=0.95, rough=0.22),
        'ice': dict(color='#9fe6ff', metal=0, rough=0.10, emit='#38b8ff', power=0.55, coat=1), 'ice2': dict(color='#e6faff', metal=0, rough=0.12, emit='#90e0ff', power=0.75, coat=1),
        'ice3': dict(color='#4fb6ee', metal=0, rough=0.12, emit='#1a86e0', power=0.5, coat=1), 'chain': dict(color='#b9c8dc', metal=0.95, rough=0.26),
        'gem': dict(color='#7ae4ff', metal=0, rough=0.08, emit='#28c0ff', power=1.5, coat=1), 'gem_hi': dict(color='#f0feff', metal=0, rough=0.06, emit='#a0f0ff', power=1.8, coat=1),
        'gem_back': dict(color='#1a78b8', metal=0, rough=0.2), 'gem_dark': dict(color='#0c4474', metal=0, rough=0.2),
    })
    p = Part()
    shank = lambda y: 0.115 - 0.030 * (y + 0.9) / 1.8
    p.grid([[(shank(y) * c * (1.25 if abs(c) > 0.9 else 1), y, 0.085 * s) for c, s in ((1, 0), (0.7, 1), (-0.7, 1), (-1, 0), (-0.7, -1), (0.7, -1))] for y in (-0.98, -0.5, 0, 0.5, 0.84)], 'iron', smooth=False, cap0='iron', cap1='iron')
    ring(p, 0.185, 0.045, 'trim', T(0, 1.04, 0) @ R(18, 'Y'), 36, 12)
    p.lathe([(0.10, -0.05), (0.145, 0), (0.10, 0.05)], 20, 'trim', m=T(0, 0.82, 0) @ R(-90, 'X'))
    p.tube([(-0.62, 0.62, 0.02), (-0.30, 0.65, 0.02), (0, 0.66, 0.02), (0.30, 0.65, 0.02), (0.62, 0.62, 0.02)], lambda t: 0.066 + 0.022 * (1 - abs(2 * t - 1)), 'iron2', sides=12)
    for s in (-1, 1):
        p.sphere(0.095, 'trim', 16, 10, m=T(s * 0.65, 0.62, 0.02))
    arc = []
    for k in range(29):                                      # the arms: one bow through the foot of the shank
        a = math.radians(-158 + 136 * k / 28)
        arc.append((1.00 * math.cos(a), -0.06 + 0.98 * math.sin(a), 0))
    p.tube(arc, lambda t: 0.060 + 0.090 * math.sin(math.pi * t) ** 0.8, 'iron', sides=14, flat=0.8)
    for s in (-1, 1):                                        # flukes
        fl = [(0, 0.50), (0.17, 0.12), (0.26, -0.16), (0.06, -0.08), (0, -0.14), (-0.06, -0.08), (-0.26, -0.16), (-0.17, 0.12)]
        fl.reverse()
        p.plate(fl, [(0, -0.06), (0, 0.03), (0.022, 0.065), (0.045, 0.055, 'iron')], roles='trim', cap='iron', crown=(0.05, 0.3), m=T(s * 0.95, -0.28, 0.05) @ R(-s * 14))
    p.plate([(0, -0.27), (0.24, 0.02), (0.14, 0.26), (-0.14, 0.26), (-0.24, 0.02)], [(0, -0.12), (0, 0.10), (0.03, 0.15), (0.06, 0.135, 'iron2')], roles='trim', cap='iron2', crown=(0.03, 0.4), m=T(0, -0.98, 0.02))
    p.gem(8, 0.125, 0.07, 0.07, 0.05, m=T(0, -0.93, 0.22))
    objects = [p.finish('anchor')]
    ice = Part()
    rnd = random.Random(5)
    seeds = [(-0.98, -0.42, 118, 0.52), (-0.88, -0.62, 150, 0.40), (-0.70, -0.82, 205, 0.36), (-0.42, -0.98, 238, 0.34), (0.42, -0.98, -58, 0.34), (0.70, -0.82, -25, 0.38), (0.88, -0.62, 30, 0.42), (0.98, -0.42, 62, 0.54),
             (0.0, -1.16, -90, 0.30), (-0.13, 0.30, 146, 0.34), (0.13, 0.12, 36, 0.38), (-0.12, -0.24, 160, 0.30), (0.12, -0.42, 20, 0.32), (-0.50, 0.66, 104, 0.34), (0.44, 0.68, 76, 0.36), (0.60, 0.56, -40, 0.22), (-0.62, 0.55, 220, 0.24)]
    for x, y, a, l in seeds:                                 # clusters of ice break out of the iron
        for k in range(4):
            aa = a + (k - 1.4) * rnd.uniform(17, 27)
            ll = l * (1.0 if k == 1 else rnd.uniform(0.45, 0.75))
            ice.crystal(0.050 + 0.055 * ll, ll, 0.10, 6, rnd.choice(('ice', 'ice2', 'ice3')), m=T(x + rnd.uniform(-.04, .04), y + rnd.uniform(-.04, .04), rnd.uniform(0.02, 0.13)) @ R(aa - 90) @ R(rnd.uniform(-22, 10), 'X'))
    objects.append(ice.finish('ice', weighted=False))
    c = Part()
    links = catmull([(0.02, 1.20, 0.05), (0.36, 1.30, 0.10), (0.64, 1.10, 0.14), (0.62, 0.84, 0.18), (0.34, 0.52, 0.22), (0.02, 0.38, 0.24), (-0.30, 0.22, 0.20), (-0.44, -0.04, 0.12)], 2)
    chain(c, links, 0.092, 'chain')
    objects.append(c.finish('chain'))
    return objects, T(0, 0.06, 0) @ S(0.98) @ R(12) @ R(-10, 'Y')


# ---------------------------------------------------------------------------------------------- heart of the giant
def heart():
    import numpy as np
    kit.set_look({
        'heart': dict(color='#8a0a20', metal=0.0, rough=0.34, emit='#5a0210', power=0.35, coat=0.5), 'vein': dict(color='#ffb060', metal=0, rough=0.3, emit='#ff6a28', power=2.4),
        'bronze': dict(color='#c88a3a', metal=0.95, rough=0.28), 'bronze2': dict(color='#83502a', metal=0.9, rough=0.4), 'bark': dict(color='#5c3a26', metal=0, rough=0.8),
        'leaf': dict(color='#58c454', metal=0, rough=0.45, coat=0.4), 'leaf2': dict(color='#2f8f48', metal=0, rough=0.5, coat=0.4), 'rune': dict(color='#ffe2a0', metal=0, rough=0.3, emit='#ffb040', power=2.0),
        'stone': dict(color='#8c8a94', metal=0.1, rough=0.6),
    })

    def body(X, Y, Z):
        x, y, z = X / 0.92, (Y + 0.06) / 0.88, Z / 0.66
        f = (x * x + 2.0 * z * z * 0.62 + y * y - 1) ** 3 - 1.45 * x * x * y ** 3 - 0.08 * z * z * y ** 3
        g = np.sign(f) * np.abs(f) ** (1 / 3)
        return g * 0.30
    p = Part()
    sdf_mesh(p, body, (-1.15, -1.25, -0.75), (1.15, 1.05, 0.75), 0.030, 'heart', smooth_iter=3)
    objects = [p.finish('heart')]

    def front(x, y):
        """Height of the heart's skin above the point, found by stepping towards the viewer."""
        lo, hi = 0.0, 0.75
        if body(np.array(x), np.array(y), np.array(0.0)) > 0:
            return None
        for _ in range(24):
            mid = (lo + hi) / 2
            if body(np.array(x), np.array(y), np.array(mid)) < 0:
                lo = mid
            else:
                hi = mid
        return lo
    v = Part()                                               # glowing veins on the skin
    for path, w in ((((0.05, 0.36), (0.16, 0.12), (0.06, -0.14), (0.14, -0.42), (0.02, -0.74)), 0.030),
                    (((0.15, 0.10), (0.36, 0.20), (0.52, 0.42), (0.74, 0.46)), 0.022), (((0.10, -0.24), (0.36, -0.20), (0.54, -0.02), (0.80, 0.02)), 0.022),
                    (((0.10, 0.22), (-0.16, 0.16), (-0.38, 0.34), (-0.62, 0.52)), 0.024), (((0.09, -0.06), (-0.18, -0.10), (-0.42, 0.04), (-0.76, 0.12)), 0.022),
                    (((0.12, -0.42), (-0.10, -0.40), (-0.34, -0.24), (-0.60, -0.18)), 0.020), (((0.36, -0.20), (0.42, -0.36), (0.36, -0.54)), 0.016), (((-0.38, 0.34), (-0.34, 0.56), (-0.44, 0.74)), 0.016)):
        pts = [(x, y, (front(x, y) or 0) + 0.004) for x, y in [q[:2] for q in catmull([(a, b, 0) for a, b in path], 7)]]
        v.tube(pts, lambda t, w=w: w * (1 - 0.72 * t) + 0.004, 'vein', sides=8)
    objects.append(v.finish('veins'))
    b = Part()                                               # bronze bands forged round it, with runes
    for tilt, y, r in ((-24, -0.30, 1), (24, -0.30, 1)):
        pts = []
        a = math.radians(tilt)
        for k in range(41):
            s = -1.05 + 2.10 * k / 40
            x, yy = s * math.cos(a), y + s * math.sin(a)
            z = front(x, yy)
            if z is not None:
                pts.append((x, yy, z + 0.022))
        b.tube(pts, 0.078, 'bronze', sides=10, flat=0.34)
        for k in range(4, len(pts) - 3, 6):
            b.sphere(0.036, 'bronze2', 12, 7, m=T(pts[k][0], pts[k][1], pts[k][2] + 0.026))
    z = front(0, -0.30)
    b.plate([(0.25 * math.cos(TAU * k / 8 + TAU / 16), 0.25 * math.sin(TAU * k / 8 + TAU / 16)) for k in range(8)], [(0, -0.04), (0, 0.05), (0.03, 0.095), (0.065, 0.085), (0.075, 0.055, 'stone')], roles='bronze', cap='stone', m=T(0, -0.30, z + 0.03))
    for path in (((-0.07, -0.13), (-0.07, 0.13)), ((-0.07, 0.13), (0.075, 0.03)), ((0.075, 0.03), (-0.07, -0.02)), ((0.0, 0.0), (0.085, -0.13))):
        b.tube([(x, y - 0.30, z + 0.092) for x, y in path], 0.017, 'rune', sides=8)
    objects.append(b.finish('bands'))
    t = Part()                                               # the island's great tree holds it: roots over the skin, two shoots behind
    for path, r in ((((0.0, 0.62), (0.10, 0.36), (0.30, 0.42), (0.52, 0.22), (0.66, -0.08)), 0.070), (((0.0, 0.62), (-0.14, 0.40), (-0.30, 0.10), (-0.56, 0.02), (-0.70, -0.16)), 0.074),
                    (((0.34, 0.41), (0.58, 0.52), (0.80, 0.44)), 0.044), (((-0.20, 0.30), (-0.46, 0.42), (-0.72, 0.42)), 0.046)):
        pts = [(x, y, (front(x, y) or 0.02) + r * 0.45) for x, y in [q[:2] for q in catmull([(a, b, 0) for a, b in path], 8)]]
        t.tube(pts, lambda q, r=r: r * (1 - 0.66 * q), 'bark', sides=10)
    for path, r in ((((0.0, 0.56, -0.02), (-0.10, 0.86, -0.12), (-0.34, 1.10, -0.10)), 0.105), (((0.0, 0.56, -0.02), (0.12, 0.90, -0.12), (0.30, 1.22, -0.08)), 0.088)):
        t.tube(catmull(list(path), 7), lambda q, r=r: r * (1 - 0.55 * q), 'bark', sides=12)
    for x, y, a, l, role in ((-0.33, 1.08, 150, 0.32, 'leaf'), (-0.33, 1.08, 100, 0.28, 'leaf2'), (0.29, 1.20, 96, 0.30, 'leaf'), (0.29, 1.20, 38, 0.32, 'leaf2')):
        leaf(t, (x, y), a, l, 0.075, role, z=-0.02, bow=0.10)
    objects.append(t.finish('tree'))
    return objects, T(0, -0.06, 0) @ S(1.0) @ R(-14, 'Y') @ R(4, 'X')


frame.ITEMS = {
    'greaves': (greaves, dict(dist=7.4, rim='#ffc878', rim2='#ff8a30', key=420)),
    'magma': (magma, dict(dist=7.4, rim='#ff9a58', rim2='#ff4a10', key=430)),
    'oath': (oath, dict(dist=7.6, rim='#ffe0a0', rim2='#7ab0ff', key=400)),
    'anchor': (anchor, dict(dist=7.7, rim='#a8ecff', rim2='#4aa8ff', key=400)),
    'heart': (heart, dict(dist=7.4, rim='#ffb0a0', rim2='#ff5a50', key=400)),
}

if __name__ == '__main__':
    frame.main()
