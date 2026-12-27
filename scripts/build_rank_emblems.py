"""Builds the 3D rank emblems (original nautical designs), one GLB per tier, and their 2D badges.

  blender -b --python scripts/build_rank_emblems.py -- --glb public/models/ranks [--tier N]   (e<N>.glb, shared2.glb; --shared writes only the latter)
  blender -b --python scripts/build_rank_emblems.py -- --render OUT_DIR --res 640 --samples 64 [--tier N] [--step S ...] [--yaw DEG]

Tiers 0-4 (bronze ... diamond) have six steps, 0 = VI (plain and worn) to 5 = I (richest).
Tier 5 is Legend: its six steps are looks that grow with the Legend stars. Tier 6 is the World King
and tier 7 the Sea God, one look each.

Object names are `t<tier>_<part>`, material names `t<tier>_<role>`. Every part carries the custom
properties `lo` and `hi` (first and last step at which it is worn) and every material `dull` and
`dullRough` (its worn state). src/components/rank3d reads both, swaps the materials by role and
animates the parts (wings, wheel, crown, gem...).
"""
import argparse
import colorsys
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import emblem_kit as K  # noqa: E402
from emblem_kit import Part, bezier, fillet, mirror_outline, polar  # noqa: E402

T = Matrix.Translation
S = Matrix.Scale
MIRROR = Matrix.Scale(-1, 4, (1, 0, 0))
TOP = 5


def R(deg, axis='Z'):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def aim_z(direction, origin=(0, 0, 0)):
    """Matrix taking +Z to `direction`, then moving to `origin`."""
    q = Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized())
    return T(Vector(origin)) @ q.to_matrix().to_4x4()


class Worn:
    """A part, the steps at which it is worn (0 = VI ... 5 = I) and the point it turns around."""

    def __init__(self, part, lo=0, hi=TOP, pivot=(0, 0, 0)):
        self.part, self.lo, self.hi, self.pivot = part, lo, hi, pivot


LOOKS = [
    dict(metal=dict(color='#d98a45', rough=.24), metal2=dict(color='#6b3517', rough=.42), gold=dict(color='#f4c069', rough=.18),
         enamel=dict(color='#0d5c8f', metal=.25, rough=.2, coat=1), enamel2=dict(color='#1f9bc4', metal=.3, rough=.18, coat=1),
         rope=dict(color='#c89a5b', metal=.55, rough=.38), leaf=dict(color='#e6a653', rough=.2), gem=dict(color='#ffd27a', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#ff9d1c', metal=1, rough=.05, power=0.35, emit='#ff7a00'), gem_dark=dict(color='#a84300', metal=1, rough=.05, power=0.12, emit='#ff7a00')),
    dict(metal=dict(color='#e3e9f0', rough=.16), metal2=dict(color='#66788f', rough=.34), gold=dict(color='#f3f7fb', rough=.1),
         enamel=dict(color='#123f8a', metal=.3, rough=.18, coat=1), enamel2=dict(color='#3f8ff0', metal=.35, rough=.16, coat=1),
         glass=dict(color='#d8f2ff', metal=0, rough=.0, glass=1.25), needle=dict(color='#ff3b3b', metal=.2, rough=.2, power=.6, emit='#ff2020'),
         needle2=dict(color='#ffffff', metal=.2, rough=.2, power=.3), sea=dict(color='#0a4a86', metal=.4, rough=.12, power=.25, emit='#1280ff'),
         gem=dict(color='#b9dcff', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#2f86ff', metal=1, rough=.05, power=0.35, emit='#0b5cff'), gem_dark=dict(color='#0a2f9c', metal=1, rough=.05, power=0.12, emit='#0b5cff')),
    dict(metal=dict(color='#ffc640', rough=.17), metal2=dict(color='#b06a14', rough=.32), gold=dict(color='#ffe08a', rough=.12),
         enamel=dict(color='#b8321a', metal=.3, rough=.2, coat=1), enamel2=dict(color='#e8641c', metal=.35, rough=.18, coat=1),
         blade=dict(color='#eef2f6', rough=.1), grip=dict(color='#5a1c10', metal=.1, rough=.5), leaf=dict(color='#ffd35c', rough=.2),
         gem=dict(color='#ffc48a', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#ff7a1a', metal=1, rough=.05, power=0.4, emit='#ff4a00'), gem_dark=dict(color='#b32a00', metal=1, rough=.05, power=0.14, emit='#ff4a00')),
    dict(metal=dict(color='#f0fbff', rough=.24), metal2=dict(color='#7fb2c6', rough=.3), gold=dict(color='#ffffff', rough=.08),
         enamel=dict(color='#0b2c58', metal=.35, rough=.16, coat=1), enamel2=dict(color='#17b7d8', metal=.4, rough=.14, coat=1),
         gem=dict(color='#c9f8ff', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#26d9ff', metal=1, rough=.05, power=0.45, emit='#00c8ff'), gem_dark=dict(color='#045f9e', metal=1, rough=.05, power=0.16, emit='#00c8ff')),
    dict(metal=dict(color='#cdb2ff', rough=.14), metal2=dict(color='#4a2488', rough=.26), gold=dict(color='#ffd27a', rough=.14),
         enamel=dict(color='#1c0b38', metal=.5, rough=.16, coat=1), enamel2=dict(color='#8b3df0', metal=.45, rough=.14, coat=1),
         horn=dict(color='#2a1548', metal=.7, rough=.2, coat=1),
         gem=dict(color='#f0ccff', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#d27bff', metal=1, rough=.04, power=0.10, emit='#a020ff'), gem_dark=dict(color='#3a0a90', metal=1, rough=.05, power=0.03, emit='#7010ff')),
    dict(metal=dict(color='#ffc93e', rough=.17), metal2=dict(color='#c06a18', rough=.28), gold=dict(color='#ffe79a', rough=.14),
         leaf=dict(color='#ffcb45', rough=.27), enamel=dict(color='#8f0d1c', metal=.4, rough=.14, coat=1), enamel2=dict(color='#e0202f', metal=.4, rough=.14, coat=1),
         blade=dict(color='#fff6e2', rough=.08), grip=dict(color='#3a0a10', metal=.2, rough=.4), bone=dict(color='#ffe7b5', metal=.5, rough=.34), void=dict(color='#1a0206', metal=.2, rough=.6), flame=dict(color='#ff5a14', metal=.3, rough=.2, coat=1, power=.9, emit='#ff3a00'), flame2=dict(color='#ffc02a', metal=.3, rough=.2, coat=1, power=1.0, emit='#ffa000'), tooth=dict(color='#fff3d8', metal=.35, rough=.2),
         pearl=dict(color='#fff8ee', metal=.2, rough=.12, coat=1), velvet=dict(color='#5a0612', metal=0, rough=.8),
         gem=dict(color='#ffb3bf', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55), gem_back=dict(color='#ff2747', metal=1, rough=.05, power=0.55, emit='#ff0a28'), gem_dark=dict(color='#8c0018', metal=1, rough=.05, power=0.19, emit='#ff0a28')),
    # World King: white gold and royal blue, with one stone in the colour of each tier.
    dict(metal=dict(color='#ffd05a', rough=.2), metal2=dict(color='#b0761a', rough=.3), gold=dict(color='#ffe9a6', rough=.17), leaf=dict(color='#ffd65e', rough=.28),
         enamel=dict(color='#123a9c', metal=.45, rough=.12, coat=1), enamel2=dict(color='#2f7dff', metal=.45, rough=.12, coat=1),
         feather=dict(color='#fdfdff', metal=.55, rough=.16, coat=1), blade=dict(color='#ffffff', rough=.07), grip=dict(color='#14205c', metal=.2, rough=.4),
         sea=dict(color='#0d49c8', metal=.2, rough=.24, coat=1, power=.45, emit='#0a4cff'), land=dict(color='#ffcf55', metal=.85, rough=.4),
         pearl=dict(color='#fffaf0', metal=.2, rough=.1, coat=1), velvet=dict(color='#1a2f9e', metal=0, rough=.7),
         q0=dict(color='#ff9a4a', metal=1, rough=.05, power=.5, emit='#ff7a20'), q1=dict(color='#dfeaff', metal=1, rough=.05, power=.45, emit='#a8c8ff'),
         q2=dict(color='#ffd23a', metal=1, rough=.05, power=.5, emit='#ffb400'), q3=dict(color='#3ae6ff', metal=1, rough=.05, power=.5, emit='#00d0ff'),
         q4=dict(color='#c06bff', metal=1, rough=.05, power=.5, emit='#a030ff'), q5=dict(color='#ff3350', metal=1, rough=.05, power=.55, emit='#ff1030'),
         gem=dict(color='#ffffff', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55),
         gem_back=dict(color='#4a9bff', metal=1, rough=.05, power=.5, emit='#1470ff'), gem_dark=dict(color='#0a2ab0', metal=1, rough=.05, power=.2, emit='#1040ff')),
    # Sea God: aquamarine, pearl and warm gold.
    dict(metal=dict(color='#ffb52e', rough=.2), metal2=dict(color='#9a6a1c', rough=.3), gold=dict(color='#ffcb52', rough=.2), shell=dict(color='#ffd9cf', metal=.3, rough=.3, coat=1),
         enamel=dict(color='#04476a', metal=.45, rough=.12, coat=1), enamel2=dict(color='#12c9c4', metal=.45, rough=.12, coat=1),
         wave=dict(color='#17a6d8', metal=.5, rough=.1, coat=1, power=.18, emit='#00b4ff'), foam=dict(color='#eaffff', metal=.35, rough=.12, coat=1),
         coral=dict(color='#ff7f6a', metal=.35, rough=.2, coat=1), pearl=dict(color='#f6e6ec', metal=.3, rough=.16, coat=1),
         gem=dict(color='#ccfff6', metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55),
         gem_back=dict(color='#1ff0d0', metal=1, rough=.05, power=.5, emit='#00e8c8'), gem_dark=dict(color='#04789a', metal=1, rough=.05, power=.2, emit='#00b0d0')),
]

# How far each step is polished (0 = worn and dull, 1 = gleaming), per tier.
POLISH = [
    (.00, .36, .60, .78, .90, 1.0),
    (.04, .40, .62, .80, .91, 1.0),
    (.12, .46, .66, .82, .92, 1.0),
    (.24, .52, .70, .84, .93, 1.0),
    (.34, .58, .74, .86, .94, 1.0),
    (.92, .94, .95, .97, .99, 1.0),
    (1.0,) * 6,
    (1.0,) * 6,
]


def worn_look(role, spec):
    """Colour and roughness of a role that nobody has polished for years."""
    c = spec['color'].lstrip('#')
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    stone = role.startswith(('gem', 'q')) or role == 'glass'
    if stone:
        l, s, rough = l * .42, s * .40, .22
    elif role.startswith(('enamel', 'sea', 'wave')):
        l, s, rough = l * .62 + .04, s * .42, .55
    else:
        l, s, rough = min(.46, l * .52 + .05), s * .46, .58
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return '#%02x%02x%02x' % tuple(round(v * 255) for v in (r, g, b)), rough


# ---------------------------------------------------------------- reusable ornaments
def feather(part, root, ang, length, width, curve, z, role='metal', edge='gold', inlay=None, h=0.034, n=13):
    a = math.radians(ang)
    d, nm = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))

    def line(scale, start=0.0):
        pts = []
        for i in range(n + 1):
            t = start + (scale - start) * i / n
            off = curve * length * t * t
            pts.append((root[0] + d[0] * length * t + nm[0] * off, root[1] + d[1] * length * t + nm[1] * off))
        return pts

    def prof(t):
        rise = 0.45 + 0.55 * min(1.0, t / 0.34) ** 0.8
        fall = 1.0 if t < 0.34 else max(0.0, 1 - ((t - 0.34) / 0.66) ** 2.1)
        return width * rise * fall
    part.blade(line(1.0), lambda t: prof(t) * 0.85, lambda t: prof(t) * 1.05, lambda t: h * (1 - 0.55 * t), lambda t: 0.012,
               role=role, edge_role=edge, lip=0.2, base_z=z)
    if inlay:
        part.blade(line(0.82, 0.12), lambda t: prof(t * .8 + .1) * 0.34, lambda t: prof(t * .8 + .1) * 0.42,
                   lambda t: h * 1.28 * (1 - 0.5 * t), lambda t: 0.0, role=inlay, base_z=z + h * 0.34)


def wing(specs, root, inlay=None, role='metal', edge='gold'):
    """specs: rows of (angle, length, width, curve, z)."""
    p = Part()
    for ang, length, width, curve, z in specs:
        feather(p, root, ang, length, width, curve, z, role=role, edge=edge, inlay=inlay)
    return p


def fan(n, a0, a1, l0, l1, w0, w1, curve, z0, dz, bow=0.0):
    out = []
    for i in range(n):
        t = i / max(1, n - 1)
        out.append((a0 + (a1 - a0) * t, l0 + (l1 - l0) * t + bow * math.sin(math.pi * t), w0 + (w1 - w0) * t, curve, z0 + dz * i))
    return out


def cutlass(part, m, length=1.5, blade='blade', guard='metal', grip='grip', accent='gold', gem=True):
    n = 18
    centre = [(0.17 * (i / n) ** 2.0, length * i / n) for i in range(n + 1)]

    def edge(t):
        return 0.058 + 0.03 * math.sin(math.pi * min(1, t * 1.1)) if t < 0.8 else (0.058 + 0.0145) * (1 - (t - 0.8) / 0.2) ** 0.75
    part.blade(centre, lambda t: 0.036 * (1 - max(0, t - 0.86) / 0.14) ** 0.8 if t > .86 else 0.036, edge,
               lambda t: 0.026 * (1 - 0.3 * t), lambda t: 0.026 * (1 - 0.3 * t), role=blade, edge_role=accent if accent == 'blade' else blade, m=m)
    part.lathe(fillet([(0.0, -.03), (.10, -.03), (.13, 0), (.10, .03), (0, .03)], .012), 24, guard, m=m @ aim_z((0, 1, 0)) @ Matrix.Diagonal((1, .62, 1, 1)))
    bow = bezier((.10, -.01, 0), (.20, -.10, 0), (.17, -.27, 0), (.0, -.33, 0), 14)
    part.tube(bow, lambda t: 0.020 + 0.012 * math.sin(math.pi * t), guard, 8, m=m, flat=.8)
    part.tube(bezier((-.09, 0, 0), (-.16, .02, 0), (-.18, .08, 0), (-.13, .11, 0), 8), lambda t: 0.024 * (1 - .4 * t), guard, 8, m=m)
    prof = []
    for i in range(17):
        t = i / 16
        prof.append((0.038 + 0.006 * math.sin(t * math.pi * 8), -.03 - .27 * t))
    part.lathe([(0.0, -.02)] + prof + [(0.0, -.31)], 12, grip, m=m @ aim_z((0, 1, 0)))
    part.sphere(.052, accent, 14, 8, m=m @ T((0, -.335, 0)))
    if gem:
        part.gem(6, .042, .02, .02, .03, m=m @ T((0, 0, .055)))


def banner(part, y, z, w, hh, sag, face='enamel', rim='metal', back='metal2', tail=0.26, drop=0.05, depth=0.12):
    xs = [w * (-1 + 2 * i / 24) for i in range(25)]
    hh *= 1.12
    part.ribbon(xs, lambda x: (y + sag * (x / w) ** 2, z - depth * (x / w) ** 2), hh, .03, face, rim, border=.026, lip=.018)
    if tail:
        x0, x1 = w - .13, w + tail
        yb = y + sag + drop
        out = [(x0, yb - hh), (x1, yb - hh + .015), (x1 - tail * .42, yb + .005), (x1 + .02, yb + hh + .015), (x0, yb + hh)]
        prof = fillet([(0, -.02, back), (0, .0, rim), (.010, .014, rim), (.022, .014, rim), (.030, .002, back)], .004)
        for mm in (Matrix(), MIRROR):
            part.plate(out, prof, cap=back, m=T((0, 0, z - depth - .10)) @ mm)


def leafy_branch(part, side, a0, a1, r, n, size, z, role='leaf'):
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(a0 + (a1 - a0) * t)
        x, y = polar(r, a)
        for s, k in ((1, 1.0), (-1, .82)):
            ang = math.degrees(a) + (-90 if a1 < a0 else 90) + s * 34
            d = math.radians(ang)
            L = size * k * (1 - .28 * t)
            c = [(x + math.cos(d) * L * q / 8, y + math.sin(d) * L * q / 8) for q in range(9)]
            part.blade(c, lambda q: L * .23 * math.sin(math.pi * min(1, q * .96 + .04)) ** .8, lambda q: L * .23 * math.sin(math.pi * min(1, q * .96 + .04)) ** .8,
                       lambda q: L * .13 * (1 - .5 * q), lambda q: .008, role=role, base_z=z + .01 * s)
    arc = [polar(r, math.radians(a0 + (a1 - a0) * i / 20)) + (z,) for i in range(21)]
    part.tube(arc, lambda t: .017 * (1 - .5 * t), role, 8)


def shield_outline(w=.60, top=.56, bottom=-.80, shoulder=.50, dip=.03):
    right = bezier((0, bottom), (w * .42, bottom + .20), (w * 1.0, -.26), (w * .98, .10), 16, end=False)
    right += bezier((w * .98, .10), (w * .98, .28), (w * .95, .38), (w * 1.02, shoulder), 6, end=False)
    right += bezier((w * 1.02, shoulder), (w * .70, shoulder - dip), (w * .34, shoulder - dip), (0, top), 9)
    return mirror_outline(right)


FRAME = fillet([(0, -.14, 'metal2'), (0, .02, 'metal'), (.022, .055, 'metal'), (.070, .055, 'metal'), (.092, .030, 'metal'), (.108, .030, 'gold'),
                (.122, .044, 'gold'), (.136, .030, 'gold'), (.146, .004, 'metal2')], .008)


def framed_shield(part, outline, face='enamel', dome=.06, frame=FRAME):
    """A framed plate whose face rises to a vertical ridge. `outline` comes from mirror_outline()."""
    part.plate(outline, frame, cap=face)
    edge = K.offset(outline, frame[-1][0])
    n, top = len(edge), len(edge) // 2
    walk = [0.0]
    for i in range(1, top + 1):
        walk.append(walk[-1] + math.dist(edge[i - 1], edge[i]))
    lo, hi = edge[0][1], edge[top][1]
    lo, hi = lo + (hi - lo) * .16, hi - (hi - lo) * .16
    # every edge point slides to its own place on the ridge, in the same order, so the faces never cross
    ridge = [(0.0, lo + (hi - lo) * walk[i if i <= top else n - i] / walk[top]) for i in range(n)]
    z = frame[-1][1] + .002
    rings = []
    for q in (0, .16, .36, .58, .80, 1.0):
        rings.append([(x + (rx - x) * q, y + (ry - y) * q, z + dome * math.sin(q * math.pi / 2)) for (x, y), (rx, ry) in zip(edge, ridge)])
    part.grid(rings, face)


def bezel_gem(part, gem_part, centre, n, rad, table, crown, depth, squash=(1, 1), ring='gold', ring_w=.035, shape=None):
    m = T(Vector(centre)) @ Matrix.Diagonal((squash[0], squash[1], 1, 1))
    part.lathe(fillet([(rad - .004, -.05), (rad + ring_w * .5, -.03), (rad + ring_w, .0), (rad + ring_w * .65, .034), (rad + .003, .034), (rad - .006, .01)], .008), 40, ring, m=m)
    gem_part.gem(n, rad, table, crown, depth, m=m, shape=shape)


def studs(part, pts, r, z, role='gold'):
    for x, y in pts:
        part.lathe(fillet([(r * 1.25, -.01), (r * 1.2, .008), (r, .012), (r * .7, r * .62), (0, r * .85)], .004), 12, role, m=T((x, y, z)))


def merge(dst, src, m=None):
    """Adds the faces of `src` to `dst`, keeping their roles."""
    if m is not None:
        src.transform(m)
    me = bpy.data.meshes.new('merge')
    src.bm.normal_update()
    src.bm.to_mesh(me)
    src.bm.free()
    remap = [dst.slot(r) for r in src.roles]
    start = len(dst.bm.faces)
    dst.bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    dst.bm.faces.ensure_lookup_table()
    for f in list(dst.bm.faces)[start:]:
        f.material_index = remap[f.material_index]


def twin(draw):
    """One part holding what `draw(part)` makes for the right side and its mirror image."""
    out = Part()
    for mm in (Matrix(), MIRROR):
        half = Part()
        draw(half)
        merge(out, half, mm)
    return out


def pair(name, draw, pivot, lo, hi=TOP):
    """{nameR, nameL}: the same ornament on both sides, each turning around its own root."""
    out = {}
    for side, mm in (('R', Matrix()), ('L', MIRROR)):
        p = Part()
        draw(p)
        p.transform(mm)
        out[name + side] = Worn(p, lo, hi, (pivot[0] if side == 'R' else -pivot[0], pivot[1], pivot[2]))
    return out


def plain_plate(y, z, w=.34, hh=.112, sag=.035):
    """The bare name plate of step VI: no tails and no enamel."""
    p = Part()
    banner(p, y, z, w, hh, sag, face='metal2', rim='metal', back='metal2', tail=0, depth=.05)
    return p


def oar(part, m, L=2.6):
    """A rowing oar along +Y with its blade at the top."""
    part.lathe(fillet([(0, .0), (.036, .0), (.050, .03), (.050, .06), (.032, .09), (.030, .20), (.034, .60), (.034, L - .66), (.050, L - .64), (.050, L - .57), (.034, L - .55), (.026, L - .30), (0, L - .28)], .008),
               14, 'metal2', m=m @ aim_z((0, 1, 0)))
    for y in (L - .60, .62, .045):
        part.lathe([(.034, y - .03), (.053, y - .022), (.057, y), (.053, y + .022), (.034, y + .03)], 14, 'gold', m=m @ aim_z((0, 1, 0)))
    c = [(0, L - .60 + .60 * i / 16) for i in range(17)]

    def w(t):
        rise = min(1.0, max(0.0, (t - .10) / .42))
        end = max(0.0, (t - .90) / .10)
        return .030 + .092 * (rise * rise * (3 - 2 * rise)) - .034 * end * end
    part.blade(c, w, w, lambda t: .040 * (1 - .35 * t), lambda t: .022, role='metal', edge_role='gold', lip=.24, m=m)


def scallop(part, m, r=.24, n=7, spread=150, role='metal', edge='gold', h=.055):
    """A sea shell: ribs fanning out from a hinge at the origin."""
    half = math.radians(spread) / (n - 1) / 2
    for i in range(n):
        k = abs(i - (n - 1) / 2) / ((n - 1) / 2)
        a = math.radians(90 + (i - (n - 1) / 2) * spread / (n - 1))
        L = r * (1 - .22 * k * k)
        c = [(math.cos(a) * L * q / 10, math.sin(a) * L * q / 10) for q in range(11)]

        def w(t, L=L):
            tip = max(0.0, (t - .80) / .20)
            return (.010 + L * math.tan(half) * t * 1.12) * (1 - .55 * tip * tip)
        part.blade(c, w, w, lambda t: h * (.35 + .65 * math.sin(math.pi * min(1, t * .86 + .08))), lambda t: .01, role=role, edge_role=edge, lip=.26, base_z=.01 * (1 - k), m=m)
    part.lathe(fillet([(r * .30, -.01), (r * .30, h * .5), (r * .22, h * .95), (0, h * 1.05)], .006), 20, edge, m=m @ T((0, .0, .01)) @ Matrix.Diagonal((1.25, .72, 1, 1)))


def curl(part, m, size=.34, turn=1.45, width=.085, role='metal', edge='gold', h=.05, start=-100):
    """A breaking wave: a tapering band that rolls up into itself."""
    n = 34
    pts = []
    for i in range(n + 1):
        t = i / n
        a = math.radians(start + 360 * turn * t)
        rr = size * (1 - t) ** .85 + size * .10
        pts.append((rr * math.cos(a), rr * math.sin(a)))
    w = lambda t: width * min(1.0, .25 + t * 3.2) * (1 - t) ** .55 + .006
    part.blade(pts, lambda t: w(t) * .55, w, lambda t: h * (1 - .4 * t), lambda t: .012, role=role, edge_role=edge, lip=.24, m=m)


def spike(part, at, ang, L, r, roles=('gem_back', 'gem_dark'), flat=.7, root=.22, n=6):
    """A pointed crystal with facets in two tones; `at` is its root, `ang` its direction."""
    m = T(Vector(at)) @ R(ang - 90) @ Matrix.Diagonal((1, 1, flat, 1))
    ring = [(r * math.cos(K.TAU * i / n), L * root, r * math.sin(K.TAU * i / n)) for i in range(n)]
    verts = [(0, L, 0), (0, -L * .06, 0)] + ring
    up = [[0, 2 + (i + 1) % n, 2 + i] for i in range(n)]
    down = [[1, 2 + i, 2 + (i + 1) % n] for i in range(n)]
    part.poly(verts, up[0::2] + down[1::2], roles[0], m=m)
    part.poly(verts, up[1::2] + down[0::2], roles[1], m=m)


def ring_of(part, r, n, draw, phase=0.0, centre=(0, 0, 0)):
    for i in range(n):
        a = phase + math.tau * i / n
        draw(part, i, a, T(Vector(centre)) @ T((r * math.cos(a), r * math.sin(a), 0)) @ R(math.degrees(a) - 90))


def bead(part, m, r, role='gold', segs=10):
    part.lathe([(r * 1.05, -r * .4), (r, r * .1), (r * .72, r * .66), (0, r * .92)], segs, role, m=m)


def jewel(part, at, r, n=6, squash=1.0, ring='gold', w=None, h=.55, rot=0):
    """A small stone in its setting, both in one part."""
    m = T(Vector(at)) @ R(rot)
    ww = w or r * .36
    part.lathe(fillet([(r - .004, -r * .8), (r + ww, -r * .4), (r + ww, .0), (r + ww * .6, r * .42), (r + .002, r * .42), (r - .005, .0)], .005), 24, ring, m=m @ Matrix.Diagonal((1, squash, 1, 1)))
    part.gem(n, r, r * .54, r * h, r * .7, m=m @ Matrix.Diagonal((1, squash, 1, 1)))


def flame(part, root, ang, length, width, sway, z, role='gem_back', edge='gem_dark', h=.05):
    """A tongue of fire: an S-shaped blade."""
    a = math.radians(ang)
    d, nm = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    n = 16
    c = []
    for i in range(n + 1):
        t = i / n
        off = sway * length * math.sin(t * math.pi * 1.35) * (.35 + .65 * t)
        c.append((root[0] + d[0] * length * t + nm[0] * off, root[1] + d[1] * length * t + nm[1] * off))
    w = lambda t: width * (math.sin(math.pi * min(1, t * .78 + .20)) ** .9) * (1 - max(0, (t - .55) / .45) ** 1.5)
    part.blade(c, w, w, lambda t: h * (1 - .6 * t), lambda t: .01, role=role, edge_role=edge, lip=.34, base_z=z)


def halo_ring(part, r0, r1, z=0.0, role='gold', groove='enamel2', segs=96, h=.05):
    """A flat ring with a coloured groove."""
    d = r1 - r0
    loop = [(r0, .0), (r1, .0), (r1 + d * .18, h * .45), (r1, h), (r1 - d * .28, h), (r1 - d * .36, h * .75), (r0 + d * .36, h * .75), (r0 + d * .28, h), (r0, h), (r0 - d * .18, h * .45)]
    part.lathe([(a, b, groove if 5 <= i <= 6 else role) for i, (a, b) in enumerate(loop)], segs, loop=True, m=T((0, 0, z)))


# ---------------------------------------------------------------- tiers
def tier0():
    """Bronze · East Blue: a worn deck medallion that gains rope, sea enamel, oars, kelp and a sunrise."""
    out = {}
    disc = Part()
    disc.lathe(fillet([(0, -.12), (.84, -.12), (.90, -.06), (.90, .015), (.86, .05), (.685, .05), (.665, .03), (.645, .03), (.63, .055), (.60, .055),
                       (.585, .0, 'metal2'), (.30, -.006, 'metal2'), (0, -.01, 'metal2')], .012), 72, 'metal')
    out['disc'] = Worn(disc)
    band = Part()
    band.lathe(fillet([(.712, .04), (.728, .066), (.822, .066), (.838, .04)], .01), 72, 'metal2')
    ring_of(band, .775, 8, lambda p, i, a, m: bead(p, m @ T((0, 0, .066)), .028, 'metal', 12), math.pi / 8)
    out['band'] = Worn(band, 0, 0)
    field = Part()
    field.lathe(fillet([(.584, .004), (.40, .014), (0, .024)], .004), 64, 'enamel2')
    for i in range(16):
        a = math.pi * i / 15
        c = [polar(.10 + .47 * q / 5, a) for q in range(6)]
        field.blade(c, lambda t: .004 + .020 * t, lambda t: .004 + .020 * t, lambda t: .012, lambda t: .0, role='gold' if i % 2 else 'metal', base_z=.024)
    out['field'] = Worn(field, 2)
    rope = Part()
    N, seg = 24, 24 * 8
    for s in range(3):
        path = []
        for i in range(seg):
            a = math.tau * i / seg
            f = N * a + math.tau * s / 3
            rr = .775 + .031 * math.cos(f)
            path.append((rr * math.cos(a), rr * math.sin(a), .082 + .031 * math.sin(f)))
        rope.tube(path, .034, 'rope', 7, closed=True)
    ring_of(rope, .775, 4, lambda p, i, a, m: p.lathe(fillet([(.085, .0), (.085, .11), (.07, .135), (.045, .135), (.035, .12), (0, .135)], .01), 24, 'metal', m=m @ T((0, 0, .03))), math.pi / 4)
    out['rope'] = Worn(rope, 1)
    sea = Part()

    def wave(y0, amp, k, ph, r):
        top = []
        for i in range(61):
            x = r - 2 * r * i / 60
            u = (x / r) * k + ph
            y = y0 + amp * (1 - abs(math.sin(math.pi * u)) ** .7)
            lim = math.sqrt(max(0, r * r - x * x))
            top.append((x, max(-lim + .002, min(y, lim))))
        a0, a1 = math.atan2(top[-1][1], top[-1][0]), math.atan2(top[0][1], top[0][0])
        a0 = a0 + math.tau if a0 < 0 else a0
        a1 = a1 + math.tau if a1 < 0 else a1
        arc = [polar(r, a0 + (a1 - a0) * i / 40) for i in range(1, 40)]
        return top + arc
    sea.plate(wave(-.10, .10, 2.0, .25, .585), fillet([(0, -.01, 'metal'), (0, .035, 'gold'), (.012, .045, 'gold'), (.022, .045, 'gold'), (.030, .034, 'enamel')], .004), cap='enamel', corner=50, back=False)
    sea.plate(wave(-.26, .10, 2.4, .0, .582), fillet([(0, .02, 'metal'), (0, .075, 'gold'), (.012, .085, 'gold'), (.022, .085, 'gold'), (.030, .072, 'enamel2')], .004), cap='enamel2', corner=50, back=False)
    out['sea'] = Worn(sea, 2)
    anchor = Part()
    z = .16
    line = lambda a, b, n=8: [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
    anchor.blade(line((0, -.52), (0, .44)), lambda t: .062 - .014 * t, lambda t: .062 - .014 * t, lambda t: .075, lambda t: .05, role='gold', edge_role='metal', lip=.24, base_z=z)
    anchor.blade(line((-.29, .30), (.29, .30), 12), lambda t: .038 + .014 * abs(2 * t - 1), lambda t: .038 + .014 * abs(2 * t - 1), lambda t: .062, lambda t: .05, role='gold', edge_role='metal', lip=.24, base_z=z + .01)
    for s in (-1, 1):
        anchor.sphere(.060, 'gold', 16, 9, m=T((.31 * s, .30, z + .012)))
    anchor.tube([(.105 * math.cos(math.tau * i / 32), .555 + .105 * math.sin(math.tau * i / 32), z + .02) for i in range(32)], .032, 'gold', 10, closed=True)
    arms = [(.50 * math.cos(math.radians(198 + 144 * i / 28)), .02 + .50 * math.sin(math.radians(198 + 144 * i / 28))) for i in range(29)]
    anchor.blade(arms, lambda t: .034 + .040 * math.sin(math.pi * t) ** 2, lambda t: .034 + .034 * math.sin(math.pi * t) ** 2, lambda t: .050 + .03 * math.sin(math.pi * t), lambda t: .05, role='gold', edge_role='metal', lip=.24, base_z=z)
    fluke = [(-.115, -.05), (0, -.015), (.115, -.05), (.03, .10), (0, .20), (-.03, .10)]
    for s in (-1, 1):
        anchor.plate(fluke, fillet([(0, -.045), (0, .02), (.014, .038)], .006), 'gold', crown=(.045, .6), m=T((.487 * s, -.12, z)) @ R(-16 * s))
    out['anchor'] = Worn(anchor)
    g = Part()
    bezel_gem(g, g, (0, .30, z + .075), 8, .086, .046, .036, .06, ring='metal', ring_w=.026)
    out['gem'] = Worn(g, 3)
    for side, name in ((1, 'oarR'), (-1, 'oarL')):
        o = Part()
        oar(o, (MIRROR if side < 0 else Matrix()) @ T((-.90, -.98, -.25 if side > 0 else -.33)) @ R(-43), 2.62)
        out[name] = Worn(o, 3, pivot=(0, 0, -.25))
    out['kelp'] = Worn(twin(lambda p: leafy_branch(p, 1, -54, 31, 1.04, 8, .23, -.15, role='leaf')), 4)
    shell = Part()
    scallop(shell, T((0, .80, .06)), .31, 7, 150)
    out['shell'] = Worn(shell, 4, 4, (0, .80, .06))
    crest = Part()
    scallop(crest, T((0, .80, .02)), .43, 9, 168, h=.075)
    jewel(crest, (0, .83, .13), .075, 8, 1.0, 'gold', .028)
    for s in (1, -1):
        curl(crest, (Matrix() if s > 0 else MIRROR) @ T((.40, .83, .0)) @ R(20), .13, 1.2, .05, 'metal', 'gold', .04, -170)
    out['crest'] = Worn(crest, 5, pivot=(0, .80, .06))
    rays = Part()
    rays.star(16, 1.40, .92, .06, .02, 'gold', 'metal2')
    rays.star(16, 1.22, .92, .05, .02, 'enamel2', 'enamel', rot=math.pi / 2 + math.pi / 16, m=T((0, 0, -.02)))
    rays.transform(T((0, 0, -.44)))
    out['rays'] = Worn(rays, 5, pivot=(0, 0, -.44))
    beads = Part()
    ring_of(beads, .905, 40, lambda p, i, a, m: bead(p, m @ T((0, 0, .0)), .027, 'gold'))
    for q in range(4):
        x, y = polar(.775, math.pi / 4 + q * math.pi / 2)
        jewel(beads, (x, y, .165), .045, 6, 1, 'gold', .018)
    out['beads'] = Worn(beads, 5)
    out['plate'] = Worn(plain_plate(-.84, .20), 0, 1)
    b = Part()
    banner(b, -.84, .20, .47, .118, .045, face='metal2', rim='gold', back='metal2', tail=.20)
    out['banner'] = Worn(b, 2, 3)
    b = Part()
    banner(b, -.84, .20, .52, .124, .05, face='enamel', rim='gold', back='metal2', tail=.27)
    out['banner2'] = Worn(b, 4)
    return out, (0, -.835, .235), .92


def tier1():
    """Silver · Grand Line: a bare ship's wheel that gains a compass, waves, wings and a storm of stars."""
    out = {}
    wheel = Part()
    loop = [(.60, -.055), (.76, -.055), (.795, -.02), (.795, .02), (.765, .055), (.735, .055), (.725, .040), (.650, .040), (.640, .055), (.60, .055), (.575, .02), (.575, -.02)]
    wheel.lathe([(a, b, 'metal2' if 6 <= i <= 7 else 'metal') for i, (a, b) in enumerate(loop)], 80, loop=True)
    spoke = [(.0, .10), (.040, .10), (.040, .20), (.056, .225), (.040, .25), (.030, .30), (.046, .38), (.052, .43), (.034, .49), (.034, .53), (.058, .545), (.058, .57), (.038, .59), (.038, .80), (.062, .815),
             (.062, .84), (.036, .86), (.030, .89), (.050, .955), (.056, 1.0), (.044, 1.04), (.0, 1.06)]
    gems = Part()
    for i in range(8):
        a = math.tau * i / 8 + math.tau / 16
        d = (math.cos(a), math.sin(a), 0)
        wheel.lathe([(r, z, 'gold' if (z > .94 or .52 < z < .58 or .805 < z < .85) else 'metal') for r, z in fillet(spoke, .008, 1)], 14, m=aim_z(d))
        x, y = polar(.687, a + math.tau / 16)
        jewel(gems, (x, y, .046), .044, 6, 1, 'metal', .016)
    out['wheel'] = Worn(wheel)
    out['wheelgem'] = Worn(gems, 2)
    hub = Part()
    hub.lathe(fillet([(0, -.06), (.30, -.06), (.35, .0), (.35, .09), (.31, .13), (.20, .13, 'metal2'), (.185, .105, 'metal2'), (.12, .105), (.105, .19), (.07, .205), (0, .205)], .01), 48, 'metal')
    ring_of(hub, .255, 6, lambda p, i, a, m: bead(p, m @ T((0, 0, .13)), .028, 'metal2', 10))
    out['hub'] = Worn(hub, 0, 0)
    base = Part()
    base.lathe(fillet([(.0, .06), (.30, .06), (.33, .09), (.33, .16), (.305, .19), (.275, .19), (.262, .17)], .01), 48, 'metal')
    base.lathe([(.27, .165), (.20, .10), (.10, .07), (0, .065)], 36, 'sea')
    ring_of(base, .318, 4, lambda p, i, a, m: p.sphere(.030, 'gold', 12, 7, m=m @ T((0, 0, .19))), math.pi / 4)
    out['globe_base'] = Worn(base, 1)
    needle = Part()
    needle.poly([(0, .185, 0), (.040, 0, 0), (-.040, 0, 0), (0, 0, .034), (0, 0, -.02)], [[0, 3, 1], [0, 2, 3], [0, 1, 4], [0, 4, 2]], 'needle')
    needle.poly([(0, -.185, 0), (.040, 0, 0), (-.040, 0, 0), (0, 0, .034), (0, 0, -.02)], [[0, 1, 3], [0, 3, 2], [0, 4, 1], [0, 2, 4]], 'needle2')
    needle.sphere(.022, 'gold', 12, 7, m=T((0, 0, .03)))
    needle.transform(T((0, 0, .27)))
    out['needle'] = Worn(needle, 1, pivot=(0, 0, .27))
    glass = Part()
    glass.lathe([(.262 * math.cos(a), .185 + .24 * math.sin(a)) for a in [math.pi / 2 * i / 12 for i in range(13)]], 40, 'glass')
    out['glass'] = Worn(glass, 1)
    rose = Part()
    rose.star(4, .60, .13, .085, .03, 'metal', 'enamel2', rot=math.pi / 4, m=T((0, 0, .06)))
    rose.star(4, .92, .155, .13, .03, 'gold', 'enamel', m=T((0, 0, .085)))
    ring = [(.355, .04), (.425, .04), (.445, .075), (.425, .11), (.40, .11), (.392, .098), (.375, .098), (.367, .11), (.355, .11), (.340, .075)]
    rose.lathe([(a, b, 'metal2' if 5 <= i <= 6 else 'metal') for i, (a, b) in enumerate(ring)], 64, loop=True, m=T((0, 0, .05)))
    ring_of(rose, .385, 24, lambda p, i, a, m: p.lathe([(.011, 0), (.010, .012), (0, .016)], 8, 'gold', m=m @ T((0, 0, .148))))
    out['rose'] = Worn(rose, 2)
    top = Part()
    top.plate(mirror_outline(bezier((0, .70), (.10, .74), (.20, .86), (.17, 1.0), 6, end=False) + bezier((.17, 1.0), (.12, .94), (.05, .98), (0, 1.17), 6)),
              fillet([(0, .0, 'metal2'), (0, .09, 'metal'), (.016, .11, 'metal'), (.032, .11, 'metal'), (.044, .092, 'enamel')], .006), cap='enamel', crown=(.03, .5))
    bezel_gem(top, top, (0, .92, .135), 6, .058, .032, .03, .04, squash=(1, 1.25), ring='gold', ring_w=.02)
    out['crest'] = Worn(top, 3, 4)

    def waves(p):
        curl(p, T((.84, -.60, -.10)) @ R(-2), .23, 1.10, .120, 'enamel2', 'gold', .055, -116)
        curl(p, T((.60, -.68, -.17)) @ R(8), .19, 1.0, .100, 'enamel2', 'metal', .05, -112)
        curl(p, T((1.08, -.76, -.17)) @ R(-10), .155, 1.08, .088, 'enamel2', 'metal', .045, -116)
    out['waves'] = Worn(twin(waves), 3)
    specs = fan(6, 60, -14, .86, .60, .108, .082, .20, -.32, .016, .10)
    out.update(pair('wing', lambda p: [feather(p, (.50, -.02), a, l, w, c, z, inlay='enamel2') for a, l, w, c, z in specs], (.50, -.02, -.2), 4))
    burst = Part()
    burst.star(8, 1.40, .62, .09, .03, 'gold', 'enamel')
    burst.star(16, 1.16, .80, .06, .02, 'metal', 'metal2', rot=math.pi / 2 + math.pi / 16, m=T((0, 0, -.03)))
    burst.transform(T((0, 0, -.50)))
    out['burst'] = Worn(burst, 5, pivot=(0, 0, -.50))
    chain = Part()
    ring_of(chain, .795, 48, lambda p, i, a, m: bead(p, m @ T((0, 0, .025)), .022, 'gold', 8))
    out['chain'] = Worn(chain, 5)
    crown = Part()
    pts = mirror_outline([(0, .72), (.16, .74), (.30, .90), (.25, .905), (.27, 1.10), (.165, .97), (.125, 1.16), (.07, 1.02), (0, 1.36)])
    crown.plate(pts, fillet([(0, .0, 'metal2'), (0, .10, 'metal'), (.014, .124, 'gold'), (.028, .124, 'gold'), (.040, .102, 'enamel')], .005), cap='enamel', crown=(.035, .5))
    bezel_gem(crown, crown, (0, .955, .15), 8, .082, .044, .042, .05, squash=(1, 1.3), ring='gold', ring_w=.024)
    for s in (1, -1):
        bead(crown, T((.27 * s, 1.10, .06)), .034, 'gold', 14)
        jewel(crown, (.165 * s, .86, .118), .030, 6, 1, 'gold', .012)
    out['crown'] = Worn(crown, 5, pivot=(0, .72, .06))
    out['plate'] = Worn(plain_plate(-.86, .24), 0, 1)
    b = Part()
    banner(b, -.86, .24, .52, .122, .05, face='enamel', rim='metal', back='metal2', tail=.24)
    out['banner'] = Worn(b, 2)
    return out, (0, -.855, .275), 1.02


def tier2():
    """Gold · Supernova: a bare shield that gains a fire stone, cutlasses, laurel, a crown and a nova."""
    out = {}
    sh = Part()
    framed_shield(sh, shield_outline(.57, .60, -.76, .50, .05), face='enamel', dome=.07)
    star = [polar(.33 if i % 2 == 0 else .155, math.pi / 2 + math.pi * i / 5) for i in range(10)]
    sh.plate([(x, y + .01) for x, y in star], fillet([(0, .05, 'metal2'), (0, .135, 'gold'), (.018, .155, 'gold'), (.034, .150, 'metal')], .006), cap='metal', crown=(.03, .0))
    studs(sh, [(.45, .40), (-.45, .40), (0, -.62)], .030, .055)
    out['shield'] = Worn(sh)
    boss = Part()
    boss.lathe(fillet([(.115, .14), (.115, .19), (.09, .215), (.05, .215), (0, .225)], .01), 24, 'metal2', m=T((0, .01, 0)))
    out['boss'] = Worn(boss, 0, 0)
    g = Part()
    bezel_gem(g, g, (0, .01, .185), 8, .150, .085, .062, .10, ring='gold', ring_w=.032)
    out['gem'] = Worn(g, 1)
    for side, name in ((1, 'swordR'), (-1, 'swordL')):
        sw = Part()
        cutlass(sw, (MIRROR if side < 0 else Matrix()) @ T((-.70, -.60, -.12 if side > 0 else -.17)) @ R(-41) @ S(1.22, 4), 1.70)
        out[name] = Worn(sw, 2, pivot=(0, 0, -.15))
    out['laurel'] = Worn(twin(lambda p: leafy_branch(p, 1, -74, 32, .82, 8, .26, -.03)), 3)
    crown = Part()
    pts = [(-.24, 0), (.24, 0), (.29, .23), (.145, .105), (.0, .31), (-.145, .105), (-.29, .23)]
    crown.plate([(x, y + .56) for x, y in pts], fillet([(0, .0, 'metal2'), (0, .10, 'metal'), (.014, .122, 'gold'), (.030, .122, 'gold'), (.042, .10, 'metal')], .006), cap='metal', crown=(.03, .5))
    for x, y in ((.29, .80), (0, .885), (-.29, .80)):
        crown.sphere(.036, 'gold', 14, 8, m=T((x, y, .06)))
    jewel(crown, (0, .655, .13), .048, 6, 1.3, 'gold', .016)
    out['crown'] = Worn(crown, 4, 4, (0, .56, .06))
    burst = Part()
    burst.star(12, 1.05, .56, .10, .03, 'gold', 'metal2', m=T((0, .02, -.30)))
    burst.star(12, .90, .50, .09, .03, 'metal', 'metal2', rot=math.pi / 2 + math.pi / 12, m=T((0, .02, -.27)))
    out['burst'] = Worn(burst, 4, pivot=(0, .02, 0))
    nova = Part()
    nova.star(24, 1.42, .84, .05, .02, 'gold', 'metal2', m=T((0, .02, -.50)))
    halo_ring(nova, .96, 1.03, -.43, 'metal', 'enamel2', 96, .05)
    ring_of(nova, .995, 24, lambda p, i, a, m: bead(p, m @ T((0, 0, -.395)), .020, 'gold', 8), centre=(0, .02, 0))
    out['nova'] = Worn(nova, 5, pivot=(0, .02, -.45))
    specs = fan(5, 84, 30, .92, .74, .100, .084, .20, -.22, .018, .06)
    out.update(pair('plume', lambda p: [feather(p, (.24, .34), a, l, w, c, z, inlay='enamel2') for a, l, w, c, z in specs], (.24, .34, -.16), 5))
    crown = Part()
    pts = mirror_outline([(0, .54), (.29, .55), (.40, .88), (.27, .77), (.235, 1.00), (.11, .80), (0, 1.12)])
    crown.plate(pts, fillet([(0, .0, 'metal2'), (0, .12, 'metal'), (.014, .145, 'gold'), (.030, .145, 'gold'), (.044, .120, 'enamel')], .006), cap='enamel', crown=(.04, .5))
    for x, y in ((.40, .885), (.235, 1.01), (0, 1.13), (-.235, 1.01), (-.40, .885)):
        crown.sphere(.038, 'gold', 14, 8, m=T((x, y, .07)))
    jewel(crown, (0, .70, .165), .075, 8, 1.35, 'gold', .022)
    for s in (1, -1):
        jewel(crown, (.17 * s, .665, .14), .040, 6, 1.2, 'gold', .014)
    out['crown2'] = Worn(crown, 5, pivot=(0, .56, .06))
    stones = Part()
    for x, y, r in ((.50, .12, .040), (.455, -.16, .040), (.345, -.40, .040), (.45, .40, .050)):
        for s in (1, -1):
            jewel(stones, (x * s, y, .062), r, 6, 1, 'gold', .014)
    jewel(stones, (0, -.62, .066), .062, 8, 1, 'gold', .018)
    out['stones'] = Worn(stones, 5)
    out['plate'] = Worn(plain_plate(-.84, .22, .40), 0, 0)
    b = Part()
    banner(b, -.84, .22, .55, .128, .06, face='enamel', rim='gold', back='metal2', tail=.28)
    out['banner'] = Worn(b, 1)
    return out, (0, -.835, .26), 1.04


def tier3():
    """Platinum · Warlord: a frost shield that gains the trident, wings, ice and a diadem."""
    out = {}
    sh = Part()
    right = [(0, -.80), (.20, -.62), (.44, -.36), (.52, -.10), (.47, .22), (.56, .52), (.30, .47), (.14, .56), (0, .70)]
    framed_shield(sh, mirror_outline(right), face='enamel', dome=.06)
    for s in (1, -1):
        sh.blade([(.10 * s, -.55), (.24 * s, -.36), (.31 * s, -.08), (.27 * s, .22), (.33 * s, .36)], lambda t: .022, lambda t: .022, lambda t: .03, lambda t: .0, role='enamel2', edge_role='gold', lip=.3, base_z=.05)
    studs(sh, [(.47, .44), (-.47, .44), (0, -.68)], .026, .055)
    out['shield'] = Worn(sh)
    g = Part()
    bezel_gem(g, g, (0, -.02, .12), 6, .215, .12, .095, .16, squash=(1, 1.35), ring='metal', ring_w=.042)
    out['gem'] = Worn(g)
    claws = Part()
    for i in range(6):
        a = math.pi / 2 + math.tau * i / 6
        x, y = .262 * math.cos(a), .262 * 1.35 * math.sin(a) - .02
        claws.blade([(x * .84, (y + .02) * .84 - .02), (x * 1.16, (y + .02) * 1.16 - .02)], lambda t: .030 * (1 - .6 * t), lambda t: .030 * (1 - .6 * t), lambda t: .055 * (1 - .6 * t), lambda t: .02, role='gold', base_z=.13)
    out['claws'] = Worn(claws, 1)
    tri = Part()
    tri.lathe(fillet([(0, -1.02), (.03, -.98), (.036, -.9), (.030, -.5), (.030, .5), (.050, .53), (.062, .57), (.050, .61), (.034, .64), (0, .66)], .01), 14, 'metal', m=T((0, 0, -.16)) @ aim_z((0, 1, 0)))
    ln = [(0, .62 + .70 * i / 12) for i in range(13)]
    tw = lambda t: .070 * (1 - t) ** .5 + .030 * math.exp(-((t - .72) / .13) ** 2)
    tri.blade(ln, tw, tw, lambda t: .05 * (1 - .6 * t), lambda t: .04 * (1 - .6 * t), role='metal', edge_role='gold', lip=.3, base_z=-.16)
    for s in (Matrix(), MIRROR):
        c = bezier((0, .66), (.32, .60), (.36, .82), (.300, 1.20), 16)
        w = lambda t: .046 + .024 * math.exp(-((t - .8) / .1) ** 2) if t < .9 else .054 * (1 - (t - .9) / .1) ** .7
        tri.blade(c, w, w, lambda t: .042 * (1 - .5 * t), lambda t: .034 * (1 - .5 * t), role='metal', edge_role='gold', lip=.3, base_z=-.16, m=s)
    tri.gem(6, .080, .042, .045, .06, m=T((0, .66, -.09)) @ Matrix.Diagonal((1, 1.4, 1, 1)))
    out['trident'] = Worn(tri, 1)
    inner = fan(5, 62, -20, .84, .56, .110, .084, .18, -.13, .018, .08)
    outer = fan(7, 72, -14, 1.16, .74, .122, .090, .20, -.26, .016, .16)

    def wing_in(p):
        for a, l, w, c, z in inner:
            feather(p, (.36, -.06), a, l, w, c, z, inlay='enamel2')
        p.lathe(fillet([(.10, -.04), (.115, .0), (.10, .035), (.075, .045), (.06, .03), (0, .04)], .008), 24, 'metal', m=T((.44, .02, -.02)))
        p.gem(6, .058, .03, .03, .04, m=T((.44, .02, .02)))
    out.update(pair('wing', wing_in, (.36, -.02, -.1), 2))
    out.update(pair('wing2', lambda p: [feather(p, (.36, -.06), a, l, w, c, z, inlay='enamel2') for a, l, w, c, z in outer], (.36, -.02, -.1), 3))
    ice = Part()
    halo_ring(ice, .98, 1.04, -.36, 'gold', 'enamel2', 96, .05)
    ring_of(ice, 1.01, 12, lambda p, i, a, m: spike(p, (.93 * math.cos(a), .93 * math.sin(a), -.36), math.degrees(a), .30 if i % 3 else .40, .046))
    out['ice'] = Worn(ice, 4, pivot=(0, 0, -.36))

    def frost(p):
        for x, y, a, L, r in ((.36, -.52, -38, .46, .070), (.27, -.62, -58, .36, .058), (.44, -.40, -16, .38, .060), (.50, .42, 38, .30, .050), (.47, .50, 62, .24, .042)):
            spike(p, (x, y, -.02), a, L, r)
    out['frost'] = Worn(twin(frost), 4)
    cr = Part()
    cr.crystal(.052, .15, .11, 6, 'gem')
    cr.crystal(.034, .10, .075, 6, 'gem_back')
    out['crystal'] = Worn(cr, 4)
    lower = fan(5, -26, -72, .92, .60, .104, .078, -.16, -.30, .016, .06)
    out.update(pair('wing3', lambda p: [feather(p, (.32, -.24), a, l, w, c, z, inlay='enamel2') for a, l, w, c, z in lower], (.32, -.24, -.24), 5))
    dia = Part()
    pts = mirror_outline([(0, .46), (.24, .50), (.44, .74), (.33, .73), (.30, .96), (.18, .78), (.135, .84), (.10, .80), (0, .92)])
    dia.plate(pts, fillet([(0, .0, 'metal2'), (0, .11, 'metal'), (.013, .134, 'gold'), (.026, .134, 'gold'), (.038, .112, 'enamel')], .005), cap='enamel', crown=(.035, .5))
    bezel_gem(dia, dia, (0, .66, .155), 6, .085, .046, .05, .05, squash=(1, 1.45), ring='gold', ring_w=.022)
    for s in (1, -1):
        spike(dia, (.30 * s, .90, .06), 90 - 8 * s, .24, .036)
        spike(dia, (.42 * s, .72, .06), 90 - 26 * s, .20, .032)
        jewel(dia, (.20 * s, .625, .126), .036, 6, 1.2, 'gold', .013)
    out['crown'] = Worn(dia, 5, pivot=(0, .52, .06))
    rays = Part()
    ring_of(rays, .9, 24, lambda p, i, a, m: spike(p, (.80 * math.cos(a), .80 * math.sin(a), -.52), math.degrees(a), .62 if i % 2 == 0 else .46, .052, ('metal', 'enamel2')))
    out['rays'] = Worn(rays, 5, pivot=(0, 0, -.52))
    out['plate'] = Worn(plain_plate(-.88, .24, .40), 0, 0)
    b = Part()
    banner(b, -.88, .24, .54, .128, .06, face='enamel', rim='metal', back='metal2', tail=.27)
    out['banner'] = Worn(b, 1)
    return out, (0, -.875, .28), 1.12


def tier4():
    """Diamond · Emperor: an obsidian crest gripping a violet brilliant; it gains horns, wings, a crown and a storm of crystal."""
    out = {}
    sh = Part()
    right = [(0, -.84), (.17, -.64), (.27, -.60), (.36, -.44), (.55, -.42), (.50, -.20), (.57, .02), (.50, .20), (.64, .50), (.40, .42), (.26, .50), (.15, .46), (0, .62)]
    framed_shield(sh, mirror_outline(right), face='enamel', dome=.05)
    sh.lathe(fillet([(.335, .0), (.40, .02), (.425, .07), (.40, .115), (.36, .13), (.338, .10)], .01), 56, 'gold', m=T((0, -.03, .04)))
    sh.lathe([(.342, .02), (.30, .02), (.0, .02)], 40, 'enamel2', m=T((0, -.03, .04)))
    out['shield'] = Worn(sh)
    g = Part()
    g.gem(10, .345, .150, .17, .26, m=T((0, -.03, .16)))
    out['gem'] = Worn(g, pivot=(0, -.03, .16))
    claws = Part()
    for i in range(8):
        a = math.tau * i / 8 + math.pi / 8
        path = [(math.cos(a) * .43, math.sin(a) * .43 - .03, .10), (math.cos(a) * .415, math.sin(a) * .415 - .03, .19), (math.cos(a) * .355, math.sin(a) * .355 - .03, .245), (math.cos(a) * .285, math.sin(a) * .285 - .03, .255)]
        claws.tube(K.catmull(path, 5), lambda t: .036 * (1 - t) ** .7 + .003, 'gold', 9)
    out['claws'] = Worn(claws, 1)

    def horn(p):
        path = bezier((.20, .36, -.05), (.74, .38, -.03), (.92, .86, .06), (.54, 1.26, .18), 40)
        rad = lambda t: (.138 * (1 - t) ** .80 + .004) * (1 + .055 * math.sin(t * 62) * (1 - t) * (1 if t > .12 else 0))
        p.tube(path, rad, 'horn', 16)
        for t in (.10, .20, .30):
            i = int(t * 40)
            a, b = Vector(path[i]), Vector(path[i + 1])
            r = .138 * (1 - t) ** .80
            p.lathe([(r * 1.02, -.022), (r * 1.22, -.012), (r * 1.26, .0), (r * 1.22, .012), (r * 1.02, .022)], 24, 'gold', m=aim_z(b - a, a))
    out['horns'] = Worn(twin(horn), 1)
    inner = fan(4, 56, -24, .74, .50, .098, .074, .20, -.12, .016, .10)
    outer = fan(6, 74, -16, 1.06, .68, .104, .080, .22, -.26, .016, .16)
    wing_of = lambda rows: (lambda p: [feather(p, (.34, -.08), a, l, w, c, z, role='metal2', edge='metal', inlay='enamel2') for a, l, w, c, z in rows])
    out.update(pair('wing', wing_of(inner), (.34, -.06, -.12), 2))
    out.update(pair('wing2', wing_of(outer), (.34, -.06, -.14), 3))
    corner = Part()
    for x, y, r in ((.50, .38, .052), (.43, -.33, .044)):
        for s in (1, -1):
            jewel(corner, (x * s, y, .078), r, 6, 1, 'gold', .018)
    jewel(corner, (0, -.66, .075), .056, 6, 1.3, 'gold', .018)
    out['corner'] = Worn(corner, 3)
    tiara = Part()
    pts = mirror_outline([(0, .50), (.20, .53), (.33, .66), (.27, .66), (.235, .92), (.155, .70), (.11, .74), (.075, 1.10), (0, .78)])
    tiara.plate(pts, fillet([(0, .0, 'metal2'), (0, .11, 'gold'), (.012, .13, 'gold'), (.022, .13, 'gold'), (.032, .112, 'metal2')], .005), cap='enamel2', crown=(.03, .5))
    bezel_gem(tiara, tiara, (0, .655, .15), 6, .062, .032, .036, .04, squash=(1, 1.35), ring='gold', ring_w=.018)
    out['crown'] = Worn(tiara, 4, 4, (0, .55, .06))
    ring = Part()
    halo_ring(ring, .99, 1.055, -.42, 'gold', 'enamel2', 96, .05)
    ring_of(ring, 1.02, 16, lambda p, i, a, m: spike(p, (1.00 * math.cos(a), 1.00 * math.sin(a), -.42), math.degrees(a), .26 if i % 2 else .18, .046, ('metal', 'enamel2')), math.pi / 16)
    out['ring'] = Worn(ring, 4, pivot=(0, 0, -.42))
    crown = Part()
    pts = mirror_outline([(0, .48), (.24, .52), (.42, .74), (.33, .73), (.33, 1.00), (.205, .76), (.15, .84), (.085, 1.22), (0, .92)])
    crown.plate(pts, fillet([(0, .0, 'metal2'), (0, .12, 'gold'), (.013, .145, 'gold'), (.026, .145, 'gold'), (.038, .122, 'metal2')], .005), cap='enamel2', crown=(.04, .5))
    spike(crown, (0, .84, .10), 90, .46, .060)
    for s in (1, -1):
        spike(crown, (.33 * s, .90, .07), 90 - 6 * s, .26, .040)
        jewel(crown, (.21 * s, .62, .138), .040, 6, 1.2, 'gold', .014)
    bezel_gem(crown, crown, (0, .675, .17), 8, .088, .046, .05, .05, squash=(1, 1.35), ring='gold', ring_w=.024)
    out['crown2'] = Worn(crown, 5, pivot=(0, .55, .06))
    storm = Part()
    for i in range(21):
        a = -22 + 224 * i / 20
        L = (.92, .56, .74, .56)[i % 4]
        spike(storm, (.62 * math.cos(math.radians(a)), .62 * math.sin(math.radians(a)), -.56 - .02 * (i % 2)), a, L, .084 if i % 2 == 0 else .064, ('metal', 'gem_back') if i % 2 == 0 else ('enamel2', 'gem_back'))
    out['storm'] = Worn(storm, 5, pivot=(0, 0, -.56))

    def tusk(p):
        path = bezier((.28, -.52, -.08), (.74, -.80, -.06), (1.12, -.52, .02), (.98, -.10, .10), 30)
        p.tube(path, lambda t: .092 * (1 - t) ** .75 + .003, 'horn', 14)
        for t in (.12, .24):
            i = int(t * 30)
            a, b = Vector(path[i]), Vector(path[i + 1])
            r = .092 * (1 - t) ** .75
            p.lathe([(r * 1.02, -.018), (r * 1.24, -.010), (r * 1.28, .0), (r * 1.24, .010), (r * 1.02, .018)], 20, 'gold', m=aim_z(b - a, a))
    out['tusks'] = Worn(twin(tusk), 5)
    cr = Part()
    cr.crystal(.050, .15, .11, 6, 'gem')
    cr.crystal(.033, .10, .075, 6, 'gem_back')
    out['crystal'] = Worn(cr, 4)
    out['plate'] = Worn(plain_plate(-.90, .26, .42), 0, 0)
    b = Part()
    banner(b, -.90, .26, .56, .130, .065, face='enamel', rim='gold', back='metal2', tail=.30)
    out['banner'] = Worn(b, 1)
    return out, (0, -.895, .30), 1.2


def skull(part, role, m):
    """Stylised pirate skull from smooth distance fields; eye/nose cavities are tagged `void`."""
    import numpy as np
    xp = np

    def ell(X, Y, Z, c, r, rot=0.0):
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        if rot:
            cs, sn = math.cos(rot), math.sin(rot)
            x, y = cs * x + sn * y, -sn * x + cs * y
        k0 = xp.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
        k1 = xp.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-9
        return k0 * (k0 - 1) / k1

    def box(X, Y, Z, c, h, r):
        q = [xp.abs(a - b) - s + r for a, b, s in zip((X, Y, Z), c, h)]
        return xp.sqrt(sum(xp.maximum(v, 0) ** 2 for v in q)) + xp.minimum(xp.maximum(q[0], xp.maximum(q[1], q[2])), 0) - r

    def smin(a, b, k):
        h = xp.clip(.5 + .5 * (b - a) / k, 0, 1)
        return b + (a - b) * h - k * h * (1 - h)

    def smax(a, b, k):
        return -smin(-a, -b, k)

    EYE = ((.170, -.015, .37), (.128, .100, .24), -.40)
    NOSE = ((.040, -.185, .37), (.044, .088, .17), -.34)

    def field(X, Y, Z):
        ax = xp.abs(X)
        d = ell(X, Y, Z, (0, .18, -.05), (.41, .37, .41))
        d = smin(d, ell(ax, Y, Z, (.155, .098, .285), (.215, .072, .105), -.40), .06)
        d = smin(d, ell(ax, Y, Z, (.262, -.135, .17), (.120, .078, .135), .42), .06)
        d = smin(d, box(X, Y, Z, (0, -.235, .175), (.150, .120, .135), .07), .08)
        d = smin(d, box(X, Y, Z, (0, -.500, .13), (.150, .070, .130), .06), .02)
        d = smin(d, ell(ax, Y, Z, (.205, -.385, .04), (.050, .190, .100), .20), .05)
        d = smax(d, -ell(ax, Y, Z, *EYE), .018)
        d = smax(d, -ell(ax, Y, Z, *NOSE), .012)
        d = smax(d, -ell(ax, Y, Z, (.455, .02, .18), (.095, .16, .18)), .06)
        d = smax(d, -ell(ax, Y, Z, (.275, -.300, .22), (.085, .095, .16)), .05)
        d = smax(d, -box(X, Y, Z, (0, -.402, .30), (.185, .050, .17), .02), .015)
        return d

    def tag(p):
        a = [np.array(abs(p[0])), np.array(p[1]), np.array(p[2])]
        if min(float(ell(*a, *EYE)), float(ell(*a, *NOSE))) < .012:
            return 'void'
        return 'void' if abs(p[0]) < .17 and -.445 < p[1] < -.358 and p[2] > .10 else None
    K.sdf_mesh(part, field, (-.54, -.64, -.54), (.54, .62, .54), .0125, role, m=m, tag=tag, decimate=.42)
    for row, (y, h, k) in enumerate(((-.372, .048, 1.0), (-.436, .040, .92))):
        for i in range(-3, 4):
            a = i * .23
            tooth = Matrix.Diagonal(((.027 - .002 * abs(i)) * k, h * (1 - .05 * abs(i)), .026, 1))
            part.sphere(1.0, 'tooth', 10, 6, m=m @ T((math.sin(a) * .205 * k, y, .105 + math.cos(a) * .205 * k)) @ R(math.degrees(a), 'Y') @ tooth)


def royal_crown(part, m, r=.36, h=.40, n=8, tilt=0):
    """Full 3D crown built flat, then bent into a ring."""
    flat = Part()
    L = math.tau * r
    cols, rings = n * 14, []
    for i in range(cols):
        x = -L / 2 + L * i / cols
        u = abs(((i / 14) % 1) * 2 - 1)
        big = int(i / 14 + .5) % 2 == 0
        spike = (u ** 1.7) * (h if True else h * .8)
        y1 = .135 + spike * (1.0 if not big else .74)
        rings.append([(x, -.02, -.030), (x, -.02, .020), (x, .000, .034), (x, .022, .020), (x, .030, .012), (x, .098, .012), (x, .106, .020), (x, .124, .034), (x, .140, .018), (x, max(.150, y1 * .72), .010),
                      (x, y1 + .02, .0), (x, y1 + .02, -.016), (x, .14, -.030)])
    flat.grid(rings, lambda k, i: 'enamel2' if i == 4 else ('metal' if i in (8, 9) else 'gold'), loop=True, sharp_i=(0, 4, 5))
    for k in range(n):
        x = -L / 2 + L * k / n
        big = k % 2 == 0
        yt = .135 + h * (.74 if big else 1.0) + .045
        flat.sphere(.040 if not big else .032, 'pearl' if not big else 'gold', 14, 8, m=T((x, yt, -.006)))
        flat.gem(6, .036, .018, .022, .02, m=T((x, .064, .016)) @ Matrix.Diagonal((1, 1, 1, 1)))
        x2 = x + L / n / 2
        flat.lathe([(.020, .0), (.018, .014), (.008, .024), (0, .026)], 10, 'pearl', m=T((x2, .064, .010)))
        if not big:
            flat.gem(4, .034, .016, .02, .02, m=T((x, .235, .008)) @ Matrix.Diagonal((.8, 1.5, 1, 1)))
    flat.bend(r)
    for f in (flat,):
        me = bpy.data.meshes.new('crown_tmp')
        f.bm.normal_update()
        f.bm.to_mesh(me)
        remap = [part.slot(x) for x in f.roles]
        start = len(part.bm.faces)
        me.transform(m)
        part.bm.from_mesh(me)
        part.bm.faces.ensure_lookup_table()
        for face in list(part.bm.faces)[start:]:
            face.material_index = remap[face.material_index]
    part.lathe([(r * .97, .06), (r * .80, .12), (r * .45, .20), (0, .22)], 32, 'velvet', m=m @ aim_z((0, 1, 0)))


def tier5():
    """Legend · Pirate King: a crowned skull with ruby eyes; cutlasses, wings, a sun, laurel and fire come with the stars."""
    out = {}
    ring = Part()
    loop = [(.80, .0), (.90, .0), (.92, .03), (.90, .07), (.87, .07), (.862, .055), (.838, .055), (.83, .07), (.80, .07), (.78, .03)]
    ring.lathe([(a, b, 'enamel2' if 5 <= i <= 6 else 'gold') for i, (a, b) in enumerate(loop)], 96, loop=True, m=T((0, 0, .02)))
    ring_of(ring, .85, 32, lambda p, i, a, m: p.lathe([(.016, 0), (.014, .014), (0, .02)], 8, 'gold', m=m @ T((0, 0, .075))))
    ring.transform(T((0, .04, -.42)))
    out['ring'] = Worn(ring, 0, pivot=(0, .04, -.42))
    halo = Part()
    halo.star(16, 1.24, .80, .06, .02, 'gold', 'metal2')
    halo.star(16, 1.08, .78, .06, .02, 'metal', 'metal2', rot=math.pi / 2 + math.pi / 16, m=T((0, 0, .02)))
    halo.transform(T((0, .04, -.45)))
    out['halo'] = Worn(halo, 3, pivot=(0, .04, -.45))
    inner = fan(6, 56, -28, .92, .58, .108, .080, .20, -.20, .015, .10)
    outer = fan(8, 66, -22, 1.24, .78, .116, .088, .22, -.34, .014, .20)
    upper = fan(6, 82, 36, 1.42, 1.16, .120, .098, .20, -.44, .014, .06)
    wing_of = lambda rows, root=(.36, -.10): (lambda p: [feather(p, root, a, l, w, c, z, inlay='enamel2') for a, l, w, c, z in rows])
    out.update(pair('wing', wing_of(inner), (.36, -.08, -.18), 0))
    out.update(pair('wing2', wing_of(outer), (.36, -.08, -.22), 2))
    out.update(pair('wing3', wing_of(upper, (.30, .02)), (.30, .02, -.30), 5))
    for side, name in ((1, 'swordR'), (-1, 'swordL')):
        sw = Part()
        cutlass(sw, (MIRROR if side < 0 else Matrix()) @ T((-.74, -.66, -.07 if side > 0 else -.12)) @ R(-37.5) @ S(1.30, 4), 1.74)
        out[name] = Worn(sw, 1, pivot=(0, 0, -.12))
    sh = Part()
    right = [(0, -.86)] + bezier((0, -.86), (.24, -.70), (.58, -.40), (.58, -.02), 9)[1:-1] + [(.58, -.02), (.54, .20), (.66, .50), (.42, .44), (.24, .50), (0, .58)]
    framed_shield(sh, mirror_outline(right), face='enamel', dome=.05)
    for s in (1, -1):
        sh.blade([(.08 * s, -.66), (.27 * s, -.47), (.40 * s, -.22), (.415 * s, .04), (.40 * s, .24)], lambda t: .020, lambda t: .020, lambda t: .03, lambda t: .0, role='gold', base_z=.045)
    out['shield'] = Worn(sh)
    sk = Part()
    skull(sk, 'bone', T((0, -.03, .20)) @ S(.80, 4))
    out['skull'] = Worn(sk)
    eyes = Part()
    for s in (1, -1):
        eyes.gem(6, .060, .028, .036, .03, m=T((.135 * s, -.042, .385)) @ R(12 * s, 'Y') @ R(-20 * s) @ Matrix.Diagonal((1.15, .85, 1, 1)))
    out['gem'] = Worn(eyes)
    cr = Part()
    royal_crown(cr, T((0, .265, .155)) @ R(9, 'X'), .335, .36, 8)
    out['crown'] = Worn(cr, pivot=(0, .30, .16))
    ruby = Part()
    bezel_gem(sh2 := Part(), ruby, (0, -.585, .10), 8, .085, .045, .045, .06, squash=(1.0, 1.0), ring='gold', ring_w=.026)
    for x, y in ((.53, .40), (-.53, .40)):
        bezel_gem(sh2, ruby, (x, y, .07), 6, .048, .025, .03, .04, ring='gold', ring_w=.018)
    merge(ruby, sh2)
    out['ruby'] = Worn(ruby)
    out['laurel'] = Worn(twin(lambda p: leafy_branch(p, 1, -66, 14, .93, 8, .27, .02, role='leaf')), 4)

    def fire(p):
        for x, y, a, L, w, sw in ((.46, .30, 74, .74, .115, .10), (.60, .16, 54, .66, .105, -.09), (.30, .42, 84, .80, .110, -.08), (.70, -.02, 34, .54, .090, .08)):
            flame(p, (x, y), a, L, w, sw, -.10, 'flame', 'flame2')
            flame(p, (x, y), a, L * .66, w * .55, sw, -.07, 'flame2', 'flame')
    out['fire'] = Worn(twin(fire), 4)
    sun = Part()
    sun.star(32, 1.50, .96, .05, .02, 'gold', 'metal2')
    halo_ring(sun, 1.10, 1.17, .04, 'gold', 'enamel2', 96, .05)
    ring_of(sun, 1.135, 16, lambda p, i, a, m: jewel(p, tuple((m @ T((0, 0, .10))).to_translation()), .040, 6, 1, 'gold', .014), math.pi / 16)
    sun.transform(T((0, .04, -.62)))
    out['sun'] = Worn(sun, 5, pivot=(0, .04, -.62))
    gems = Part()
    for x, y, r in ((.53, .02, .042), (.47, -.24, .042), (.33, -.48, .042)):
        for s in (1, -1):
            jewel(gems, (x * s, y, .06), r, 6, 1, 'gold', .014)
    out['stones'] = Worn(gems, 5)
    b = Part()
    banner(b, -.92, .30, .62, .138, .075, face='enamel', rim='gold', back='enamel', tail=.34)
    out['banner'] = Worn(b)
    return out, (0, -.915, .345), 1.26


def globe(part, m, r, seed=(3.1, 7.7, 1.9)):
    """A little world: golden lands raised over an enamel sea."""
    from mathutils import noise
    cols, rows = 96, 52
    off = Vector(seed)
    coast = .085

    def land(d):
        return noise.fractal(d * 1.45 + off, 1.1, 2.0, 3) + .10 * math.sin(3 * d.y)
    rings, height = [], []
    for k in range(rows + 1):
        v = math.pi * k / rows
        ring, hs = [], []
        for i in range(cols):
            u = K.TAU * i / cols
            d = Vector((math.sin(v) * math.cos(u), -math.cos(v), -math.sin(v) * math.sin(u)))
            h = land(d)
            if 1 < k < rows - 1:
                # corners close to the coast move onto it, so it runs along the edges of the faces
                e1 = d.cross(Vector((0, 1, 0))).normalized()
                e2 = d.cross(e1)
                g1, g2 = ((land((d + e * .01).normalized()) - h) / .01 for e in (e1, e2))
                steep = g1 * g1 + g2 * g2
                if steep > 1e-6:
                    way = (coast - h) / steep
                    move = e1 * (g1 * way) + e2 * (g2 * way)
                    if move.length < .56 * math.pi / rows * max(.5, math.sin(v)):
                        d = (d + move).normalized()
                        h = coast
            lift = max(0.0, min(1.0, (h - coast) / .06))
            hs.append(h)
            p = d * (r + .020 * lift * lift * (3 - 2 * lift))
            ring.append((p.x, p.y, p.z) if 0 < k < rows else (d.x * 1e-4, d.y * r, d.z * 1e-4))
        rings.append(ring)
        height.append(hs)

    def role(k, i):
        j = (i + 1) % cols
        h = (height[k][i] + height[k][j] + height[k + 1][i] + height[k + 1][j]) / 4
        return 'land' if h > coast else 'sea'
    part.grid(rings, role, m=m)


def tier6():
    """World King: the world under one crown, six stones for the six tiers, three pairs of wings and a sun."""
    out = {}
    c = (0, -.12, .16)
    sun = Part()
    sun.star(32, 1.50, 1.02, .05, .02, 'metal', 'metal2')
    sun.star(16, 1.30, 1.00, .06, .02, 'gold', 'metal2', rot=math.pi / 2 + math.pi / 32, m=T((0, 0, .02)))
    halo_ring(sun, 1.02, 1.09, .05, 'gold', 'enamel2', 96, .05)
    ring_of(sun, 1.055, 32, lambda p, i, a, m: bead(p, m @ T((0, 0, .105)), .020, 'pearl', 8))
    sun.transform(T((0, .06, -.66)))
    out['sun'] = Worn(sun, pivot=(0, .06, -.66))
    first = fan(5, 40, -34, .96, .66, .110, .084, .20, -.18, .015, .08)
    second = fan(7, 60, -20, 1.26, .86, .120, .092, .22, -.33, .014, .14)
    third = fan(6, 82, 44, 1.40, 1.22, .122, .104, .20, -.47, .014, .05)
    white = lambda rows, root, inlay='enamel2': (lambda p: [feather(p, root, a, l, w, cv, z, role='feather', edge='gold', inlay=inlay) for a, l, w, cv, z in rows])
    out.update(pair('wing', white(first, (.34, -.14)), (.34, -.12, -.16), 0))
    out.update(pair('wing2', white(second, (.34, -.10)), (.34, -.08, -.24), 0))
    out.update(pair('wing3', white(third, (.28, .04), 'gold'), (.28, .04, -.34), 0))
    base = Part()
    halo_ring(base, .47, .56, .06, 'gold', 'enamel', 80, .09)
    base.transform(T((c[0], c[1], 0)))
    ring_of(base, .515, 24, lambda p, i, a, m: bead(p, m @ T((0, 0, .152)), .020, 'pearl', 8), centre=(c[0], c[1], 0))
    outline = mirror_outline([(0, -.94), (.24, -.80), (.52, -.72), (.62, -.50), (.44, -.52), (.30, -.62), (0, -.68)])
    base.plate(outline, fillet([(0, -.06, 'metal2'), (0, .08, 'metal'), (.02, .11, 'metal'), (.045, .11, 'gold'), (.060, .09, 'enamel')], .006), cap='enamel', crown=(.03, .4))
    out['base'] = Worn(base)
    world = Part()
    globe(world, Matrix(), .44)
    world.transform(T(Vector(c)) @ R(-16) @ R(-14, 'X'))
    out['globe'] = Worn(world, pivot=c)
    hoop = Part()
    band = [(.485, -.030), (.525, -.030), (.535, -.012), (.535, .012), (.525, .030), (.485, .030), (.475, .012), (.475, -.012)]
    hoop.lathe([(a, b, 'gold') for a, b in band], 96, loop=True, m=T(Vector(c)) @ R(-18) @ R(-74, 'X'))
    for i in range(12):
        a = math.tau * i / 12
        jewel_at = T(Vector(c)) @ R(-18) @ R(-74, 'X') @ T((.535 * math.cos(a), .535 * math.sin(a), 0)) @ R(math.degrees(a) + 90) @ R(90, 'X')
        hoop.gem(4, .030, .016, .018, .01, m=jewel_at)
    out['hoop'] = Worn(hoop, pivot=c)
    crown = Part()
    royal_crown(crown, T((0, .335, .12)) @ R(10, 'X'), .345, .42, 8)
    out['crown'] = Worn(crown, pivot=(0, .36, .12))
    arch = Part()
    pts = [polar(1.02, math.radians(14 + 152 * i / 44)) for i in range(45)]
    arch.tube([(x, y, -.06) for x, y in pts], .034, 'gold', 8, flat=.6)
    for i in range(6):
        a = math.radians(150 - 24 * i)
        x, y = polar(1.02, a)
        r = .108 if i in (2, 3) else .098
        arch.lathe(fillet([(r - .004, -.05), (r + .034, -.03), (r + .036, .02), (r + .022, .05), (r + .002, .05), (r - .006, .02)], .006), 28, 'gold', m=T((x, y, -.03)))
        arch.gem(8, r, r * .54, r * .5, r * .5, m=T((x, y, -.01)), role=f'q{i}', back_role=f'q{i}')
    out['arch'] = Worn(arch, pivot=(0, 0, -.05))
    out['laurel'] = Worn(twin(lambda p: leafy_branch(p, 1, -70, 2, .83, 8, .28, .06, role='leaf')), 0)
    b = Part()
    banner(b, -.94, .30, .66, .142, .080, face='enamel', rim='gold', back='enamel', tail=.36)
    out['banner'] = Worn(b)
    return out, (0, -.935, .345), 1.3


def tier7():
    """Sea God: a golden trident in a ring of breaking waves, with shell, pearl, coral and fins."""
    out = {}
    disc = Part()
    disc.lathe(fillet([(0, -.16), (.74, -.16), (.80, -.12), (.80, -.04), (.77, .0), (.70, .0), (.685, -.03, 'enamel'), (.40, -.05, 'enamel'), (0, -.05, 'enamel')], .01), 80, 'gold')
    for i in range(24):
        a = math.tau * i / 24
        cc = [polar(.12 + .53 * q / 5, a) for q in range(6)]
        disc.blade(cc, lambda t: .003 + .022 * t, lambda t: .003 + .022 * t, lambda t: .012, lambda t: .0, role='enamel2', base_z=-.045)
    ring_of(disc, .74, 32, lambda p, i, a, m: bead(p, m @ T((0, 0, .0)), .022, 'pearl', 8))
    out['disc'] = Worn(disc)
    surf = Part()

    def crest(p, i, a, m):
        big = i % 2 == 0
        curl(p, T((0, 0, -.10 - .03 * (i % 2))) @ m @ T((0, .0, 0)) @ R(200), .27 if big else .20, 1.05, .150 if big else .110, 'wave', 'foam', .07, 90)
    ring_of(surf, 1.00, 12, crest)
    out['surf'] = Worn(surf, pivot=(0, 0, -.1))
    sun = Part()
    sun.star(28, 1.50, 1.04, .05, .02, 'metal', 'gold')
    sun.transform(T((0, .04, -.66)))
    out['sun'] = Worn(sun, pivot=(0, .04, -.66))
    fins = fan(7, 76, -14, 1.52, 1.16, .150, .116, .24, -.36, .016, .10)
    out.update(pair('wing', lambda p: [feather(p, (.30, -.06), a, l, w, cv, z, role='enamel2', edge='gold', inlay='wave') for a, l, w, cv, z in fins], (.30, -.06, -.28), 0))
    tri = Part()
    tri.lathe(fillet([(0, -1.16), (.046, -1.10), (.062, -1.0), (.046, -.9), (.046, .30), (.074, .33), (.094, .38), (.074, .43), (.056, .47), (0, .50)], .01), 16, 'metal', m=T((0, 0, .14)) @ aim_z((0, 1, 0)))
    ln = [(0, .42 + 1.06 * i / 14) for i in range(15)]
    tw = lambda t: .120 * (1 - t) ** .5 + .062 * math.exp(-((t - .74) / .12) ** 2)
    tri.blade(ln, tw, tw, lambda t: .07 * (1 - .6 * t), lambda t: .05 * (1 - .6 * t), role='gold', edge_role='metal', lip=.3, base_z=.14)
    for s in (Matrix(), MIRROR):
        cc = bezier((0, .46), (.52, .38), (.56, .76), (.44, 1.22), 20)
        w = lambda t: .088 + .048 * math.exp(-((t - .82) / .09) ** 2) if t < .92 else .098 * (1 - (t - .92) / .08) ** .7
        tri.blade(cc, w, w, lambda t: .060 * (1 - .5 * t), lambda t: .044 * (1 - .5 * t), role='gold', edge_role='metal', lip=.3, base_z=.14, m=s)
        tri.blade(bezier((.40, .60), (.56, .62), (.64, .70), (.66, .84), 8), lambda t: .048 * (1 - t) ** .6, lambda t: .048 * (1 - t) ** .6, lambda t: .03 * (1 - t), lambda t: .02, role='gold', edge_role='metal', lip=.3, base_z=.14, m=s)
    out['trident'] = Worn(tri)
    g = Part()
    bezel_gem(g, g, (0, .50, .22), 8, .140, .076, .07, .07, squash=(1, 1.3), ring='gold', ring_w=.036)
    out['gem'] = Worn(g)
    shell = Part()
    scallop(shell, T((0, -.62, .20)), .56, 9, 166, 'shell', 'gold', .10)
    out['shell'] = Worn(shell, pivot=(0, -.62, .20))
    pearl = Part()
    pearl.sphere(.175, 'pearl', 28, 16, m=T((0, -.36, .40)))
    pearl.lathe(fillet([(.150, -.05), (.215, -.03), (.215, .02), (.190, .045), (.165, .035)], .008), 36, 'gold', m=T((0, -.36, .30)))
    out['pearl'] = Worn(pearl, pivot=(0, -.36, .40))

    def coral(p):
        for pts, r in ((((.34, -.72, .10), (.62, -.60, .12), (.78, -.36, .10), (.80, -.10, .08)), .050), (((.62, -.60, .12), (.86, -.58, .12), (1.00, -.44, .10)), .036), (((.76, -.40, .10), (.92, -.28, .10), (.98, -.12, .08)), .030), (((.70, -.50, .12), (.64, -.36, .16), (.66, -.22, .16)), .030)):
            path = K.catmull(pts, 6)
            p.tube(path, lambda t, r=r: r * (1 - .45 * t), 'coral', 9)
            p.sphere(r * .78, 'coral', 10, 6, m=T(Vector(pts[-1])))
    out['coral'] = Worn(twin(coral))
    b = Part()
    banner(b, -.94, .34, .62, .140, .075, face='enamel', rim='gold', back='enamel', tail=.34)
    out['banner'] = Worn(b)
    return out, (0, -.935, .385), 1.3


def shared_parts():
    """Rating star, empty socket and the I / V numerals, all at unit-ish scale."""
    out = {}
    pts = [polar(1.0 if i % 2 == 0 else .47, math.pi / 2 + math.pi * i / 5) for i in range(10)]
    s = Part()
    s.plate(pts, fillet([(0, -.20, 'star_rim'), (0, .02, 'star_rim'), (.055, .10, 'star_rim'), (.115, .10, 'star_rim'), (.150, .05, 'star')], .02), cap='star')
    inner = K.offset(pts, .150)
    verts = [(0, 0, .40)] + [(x, y, .05) for x, y in inner]
    s.poly(verts, [[0, 1 + i, 1 + (i + 1) % 10] for i in range(0, 10, 2)], 'star')
    s.poly(verts, [[0, 1 + i, 1 + (i + 1) % 10] for i in range(1, 10, 2)], 'star2')
    out['star'] = s
    e = Part()
    e.plate(pts, fillet([(0, -.20, 'socket_rim'), (0, .0, 'socket_rim'), (.05, .06, 'socket_rim'), (.10, .06, 'socket_rim'), (.14, -.04, 'socket')], .02), cap='socket')
    out['socket'] = e
    prof = fillet([(0, -.03, 'num_side'), (0, .02, 'num'), (.011, .034, 'num')], .005)
    i_pts = [(-.052, -.13), (.052, -.13), (.052, -.098), (.029, -.088), (.029, .088), (.052, .098), (.052, .13), (-.052, .13), (-.052, .098), (-.029, .088), (-.029, -.088), (-.052, -.098)]
    p = Part()
    p.plate(i_pts, prof, cap='num')
    out['num_I'] = p
    v_pts = [(-.024, -.13), (.024, -.13), (.098, .098), (.120, .098), (.120, .13), (.030, .13), (.030, .098), (.048, .098), (.004, -.055), (-.046, .098), (-.022, .098), (-.022, .13), (-.120, .13), (-.120, .098), (-.100, .098)]
    p = Part()
    p.plate(v_pts, prof, cap='num')
    out['num_V'] = p
    return out


TIERS = [tier0, tier1, tier2, tier3, tier4, tier5, tier6, tier7]
NUMERALS = ['VI', 'V', 'IV', 'III', 'II', 'I']
SHARED_LOOK = dict(star_rim=dict(color='#ffe07a', rough=.12), star=dict(color='#ffc21f', rough=.14), star2=dict(color='#ff9a12', rough=.16),
                   socket_rim=dict(color='#5b6478', rough=.4), socket=dict(color='#141a28', rough=.6, metal=.4),
                   num=dict(color='#fff1c4', rough=.2, metal=.4, power=.75, emit='#ffe9b0'), num_side=dict(color='#8a5a1a', rough=.3))
FACETED = ('gem', 'ruby', 'crystal', 'frost', 'storm')


def build(i):
    K.set_prefix(f't{i}_')
    K.set_look(LOOKS[i])
    parts, num_at, radius = TIERS[i]()
    root = bpy.data.objects.new(f't{i}', None)
    bpy.context.scene.collection.objects.link(root)
    obs = []
    for name, w in parts.items():
        ob = w.part.finish(f't{i}_{name}', root, w.pivot, weighted=name not in FACETED)
        ob['lo'], ob['hi'] = w.lo, w.hi
        obs.append(ob)
    for role, spec in LOOKS[i].items():
        mat = bpy.data.materials.get(f't{i}_{role}')
        if mat:
            mat['dull'], mat['dullRough'] = worn_look(role, spec)
    e = bpy.data.objects.new(f't{i}_num', None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = root
    e.location = (K.TO_BLENDER @ Vector(num_at).to_4d()).to_3d()
    root['radius'] = radius
    return root, obs, num_at


def build_shared():
    K.set_prefix('s_')
    K.set_look(SHARED_LOOK)
    return {n: p.finish(f's_{n}', None, weighted=n not in ('star',)) for n, p in shared_parts().items()}


def bake_steps(obs):
    """Occlusion of each part as it looks on the step it appears: ornaments that come later cast none."""
    solid = [o for o in obs if not o.name.endswith('_crystal')]
    for o in obs:
        o.hide_render = True
    for lo in sorted({o['lo'] for o in solid}):
        for o in solid:
            o.hide_render = not (o['lo'] <= lo <= o['hi'])
        K.bake_ao([o for o in solid if o['lo'] == lo], .32)
    for o in obs:
        o.hide_render = False


# ---------------------------------------------------------------- preview: one step at a time
class Wear:
    """Lets one material go from worn to polished: patches of tarnish, rough and slightly pitted."""

    def __init__(self, mat, role, spec):
        nt = mat.node_tree
        self.b = b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        self.power = spec.get('power', 0)
        dull, rough = worn_look(role, spec)
        where = nt.nodes.new('ShaderNodeTexCoord')
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 5.5
        noise.inputs['Detail'].default_value = 5
        nt.links.new(where.outputs['Object'], noise.inputs['Vector'])
        self.f = f = nt.nodes.new('ShaderNodeMath')
        f.operation = 'MULTIPLY_ADD'
        f.use_clamp = True
        nt.links.new(noise.outputs[0], f.inputs[0])
        colour = nt.nodes.new('ShaderNodeMix')
        colour.data_type = 'RGBA'
        colour.inputs[6].default_value = b.inputs['Base Color'].default_value
        colour.inputs[7].default_value = K._lin(dull)
        nt.links.new(f.outputs[0], colour.inputs[0])
        nt.links.new(colour.outputs[2], b.inputs['Base Color'])
        soft = nt.nodes.new('ShaderNodeMix')
        soft.data_type = 'FLOAT'
        soft.inputs[2].default_value = b.inputs['Roughness'].default_value
        soft.inputs[3].default_value = rough
        nt.links.new(f.outputs[0], soft.inputs[0])
        nt.links.new(soft.outputs[0], b.inputs['Roughness'])
        pits = nt.nodes.new('ShaderNodeTexNoise')
        pits.inputs['Scale'].default_value = 34
        pits.inputs['Detail'].default_value = 3
        nt.links.new(where.outputs['Object'], pits.inputs['Vector'])
        self.bump = nt.nodes.new('ShaderNodeBump')
        self.bump.inputs['Distance'].default_value = .012
        nt.links.new(pits.outputs[0], self.bump.inputs['Height'])
        if 'glass' not in spec:
            nt.links.new(self.bump.outputs[0], b.inputs['Normal'])

    def set(self, polish, glow=1.0):
        wear = 1 - polish
        spread = min(1.0, wear * 3) * 1.6
        self.f.inputs[1].default_value = spread
        self.f.inputs[2].default_value = wear * 1.12 - spread * .5
        self.bump.inputs['Strength'].default_value = min(1.0, wear * .8)
        self.b.inputs['Emission Strength'].default_value = self.power * polish ** 2 * glow


def glyphs(shared, text, num_at, root):
    """Preview-only numeral (or the Legend's star) on the name plate."""
    out = []
    adv = {'I': .125, 'V': .255}
    x = -sum(adv.get(c, 0) for c in text) / 2
    for c in text:
        star = c == '*'
        o = shared['star' if star else f'num_{c}'].copy()
        bpy.context.scene.collection.objects.link(o)
        k = .135 if star else 1.12
        o.scale = (k,) * 3
        dx = 0 if star else (x + adv[c] / 2) * k
        x += adv.get(c, 0)
        o.location = (K.TO_BLENDER @ Vector((num_at[0] + dx, num_at[1], num_at[2] + (.02 if star else 0))).to_4d()).to_3d()
        o.parent = root
        o.hide_render = False
        out.append(o)
    return out


RIMS = [('#7fb4ff', '#ffb46a'), ('#6fc0ff', '#b9d4ff'), ('#ffd27a', '#ff7a3c'), ('#5fe6ff', '#8fa8ff'), ('#c07bff', '#ff5fae'), ('#ffb84a', '#ff4a4a'), ('#8fc0ff', '#ffd27a'), ('#5ff0ff', '#ffc89a')]


# Half height and centre of the picture, per step: a plain emblem fills its badge too, a rich one just more.
FRAMES = [
    ((1.16, -.05), (1.16, -.05), (1.22, -.05), (1.33, -.02), (1.38, .04), (1.48, .03)),
    ((1.20, -.02), (1.20, -.02), (1.25, -.01), (1.38, .06), (1.43, .06), (1.49, .02)),
    ((1.06, -.17), (1.12, -.17), (1.28, -.02), (1.31, -.02), (1.35, .0), (1.49, .02)),
    ((1.10, -.14), (1.33, .14), (1.38, .14), (1.43, .12), (1.47, .04), (1.51, .02)),
    ((1.10, -.14), (1.33, .12), (1.37, .12), (1.41, .12), (1.45, .05), (1.52, .05)),
    ((1.36, .0), (1.39, .0), (1.45, .04), (1.47, .03), (1.48, .03), (1.57, .04)),
    ((1.57, .03),) * 6,
    ((1.54, .06),) * 6,
]


def render_steps(i, steps, out, res, samples, yaw):
    K.reset()
    root, obs, num_at = build(i)
    shared = build_shared()
    for o in shared.values():
        o.hide_render = True
    root.rotation_euler = (0, 0, math.radians(yaw))
    wear = [Wear(bpy.data.materials[f't{i}_{role}'], role, spec) for role, spec in LOOKS[i].items() if f't{i}_{role}' in bpy.data.materials]
    cam = K.studio(res, samples, fov=24, dist=6.9, centre=(0, .03, 0), rim=RIMS[i][0], rim2=RIMS[i][1])
    card = bpy.data.lights.new('card', 'AREA')
    card.shape, card.size, card.size_y, card.energy = 'RECTANGLE', 9, 5, 95
    card.color = K._lin('#fff3e0')[:3]
    co = bpy.data.objects.new('card', card)
    bpy.context.scene.collection.objects.link(co)
    K.aim(co, (0, 1.6, 9.5), (0, 0, 0))
    lamps = [o.data for o in bpy.data.objects if o.type == 'LIGHT' and o is not co]
    energy = [l.energy for l in lamps]
    bg = next(n for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    letters = []
    for s in steps:
        k = POLISH[i][min(s, len(POLISH[i]) - 1)]
        half, middle = FRAMES[i][s]
        K.aim(cam, (0, middle + .22, half / math.tan(math.radians(12))), (0, middle, 0))
        for w in wear:
            w.set(k, 1 + 1.6 * (s / TOP) ** 2 if i < 5 else 1.6)
        for o in obs:
            o.hide_render = not (o['lo'] <= s <= o['hi']) or o.name.endswith('_crystal')
        # key, strip, rim, rim, under, top
        for l, e, (a, b) in zip(lamps, energy, ((.74, 1.04), (.6, 1.1), (.25, 1.2), (.25, 1.2), (.5, 1.1), (.62, 1.05))):
            l.energy = e * (a + (b - a) * k)
        card.energy = 95 * (.45 + .55 * k)
        bg.inputs['Strength'].default_value = .36 + .12 * k
        for o in letters:
            bpy.data.objects.remove(o)
        letters = glyphs(shared, NUMERALS[s] if i < 5 else '*', num_at, root)
        num = bpy.data.materials['s_num']
        nb = next(n for n in num.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        nb.inputs['Emission Strength'].default_value = .10 + .65 * k
        bpy.context.scene.render.filepath = os.path.join(out, f't{i}s{s}.png')
        bpy.ops.render.render(write_still=True)
        print('RENDERED', i, s, flush=True)


def export(path):
    path = os.path.abspath(path)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_extras=True,
                              export_texcoords=False, export_animations=False, export_vertex_color='ACTIVE', export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_normal_quantization=10,
                              export_draco_color_quantization=8)
    dg = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            me = o.evaluated_get(dg).to_mesh()
            me.calc_loop_triangles()
            tris += len(me.loop_triangles)
    print('GLB', os.path.basename(path), os.path.getsize(path), 'bytes', tris, 'triangles', flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--glb')
    ap.add_argument('--render')
    ap.add_argument('--tier', type=int, action='append')
    ap.add_argument('--step', type=int, action='append', help='0 = VI ... 5 = I; default all')
    ap.add_argument('--shared', action='store_true', help='only write shared2.glb')
    ap.add_argument('--res', type=int, default=640)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--yaw', type=float, default=0)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    tiers = [] if a.shared else a.tier or list(range(len(TIERS)))
    if a.glb:
        os.makedirs(a.glb, exist_ok=True)
        for i in tiers:
            K.reset()
            _, obs, _ = build(i)
            bake_steps(obs)
            export(os.path.join(a.glb, f'e{i}.glb'))
        if not a.tier:
            K.reset()
            build_shared()
            export(os.path.join(a.glb, 'shared2.glb'))
    if a.render:
        os.makedirs(a.render, exist_ok=True)
        for i in tiers:
            render_steps(i, a.step or (range(6) if i < 6 else [TOP]), a.render, a.res, a.samples, a.yaw)


if __name__ == '__main__':
    main()
