"""Renders the crests of hero mastery ("Thông Thạo"): ten tiers with six steps each, all original designs.

  blender -b --python scripts/build_mastery_crests.py -- --out DIR [--tier N ...] [--step S ...] [--res 480] [--samples 48]
  python3 scripts/finish_mastery_crests.py DIR public/assets/mastery

A crest is a compass with a stone in it over a crescent of six small lights, one for every step of the tier.
What is worn around it grows with the tier: rope and oars, a compass rose, wings, blades, a crown, sails, horns,
fire, crystal and at last a halo with a stone of every colour. Files are `m<tier>s<step>.png`, step 0 = VI ... 5 = I.
"""
import argparse
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import emblem_kit as K  # noqa: E402
from emblem_kit import Part, bezier, fillet, mirror_outline  # noqa: E402
from build_rank_emblems import (  # noqa: E402
    MIRROR, R, S, T, aim_z, bezel_gem, curl, cutlass, fan, feather, flame, halo_ring, jewel, leafy_branch, oar,
    ring_of, royal_crown, spike, studs, twin)

LAST = 5
CY = .10  # height of the compass centre


def glassy(tint, back, dark, glow, power=.45):
    return dict(gem=dict(color=tint, metal=0, rough=.0, glass=1.45), gem_hi=dict(color='#ffffff', metal=0, rough=.0, glass=1.55),
                gem_back=dict(color=back, metal=1, rough=.05, power=power, emit=glow), gem_dark=dict(color=dark, metal=1, rough=.05, power=power * .4, emit=glow),
                lit=dict(color=tint, metal=.1, rough=.08, coat=1, power=1.15, emit=back), lit2=dict(color=back, metal=.2, rough=.08, coat=1, power=.8, emit=glow))


def look(metal, metal2, gold, enamel, enamel2, stone, rough=.18, **more):
    out = dict(metal=dict(color=metal, rough=rough), metal2=dict(color=metal2, rough=rough + .14), gold=dict(color=gold, rough=max(.1, rough - .04)),
               enamel=dict(color=enamel, metal=.35, rough=.2, coat=1), enamel2=dict(color=enamel2, metal=.4, rough=.16, coat=1),
               socket=dict(color='#0a0d16', metal=.3, rough=.5), pearl=dict(color='#fff8ee', metal=.2, rough=.12, coat=1), velvet=dict(color='#2a0a12', metal=0, rough=.8))
    out.update(stone)
    out.update(more)
    return out


LOOKS = [
    look('#a3adbb', '#49525f', '#c9d2de', '#1d2530', '#3c4a5c', glassy('#e6eef8', '#8fa6c4', '#3a4a62', '#7f9cc4', .3), rough=.34),
    look('#d5803e', '#6b3517', '#f4b26a', '#123a5c', '#1f78a4', glassy('#ffe0b0', '#ff9a3c', '#8a3d10', '#ff7a18', .4), rough=.24, rope=dict(color='#d9ab6c', metal=.35, rough=.42)),
    look('#e3b65a', '#7a5a1e', '#ffdf92', '#06464a', '#14b8a6', glassy('#d2fff4', '#2ee6c6', '#067a72', '#00dcb4'), leaf=dict(color='#2fd0b4', metal=.7, rough=.2, coat=1)),
    look('#d3deec', '#41618f', '#f4f8ff', '#0d2a66', '#2f7bf0', glassy('#cfe4ff', '#3d8bff', '#0a2f96', '#1464ff'), blade=dict(color='#f3f7fc', rough=.09), grip=dict(color='#16295c', metal=.2, rough=.45)),
    look('#ffc640', '#a8611a', '#ffe59a', '#8a0f1e', '#d8243a', glassy('#ffc2c6', '#ff2f45', '#8a0014', '#ff1030', .5), blade=dict(color='#fff4e0', rough=.09), grip=dict(color='#4a0c14', metal=.2, rough=.45), leaf=dict(color='#ffcf52', rough=.2), velvet=dict(color='#8a0f1e', metal=0, rough=.8)),
    look('#f2d27a', '#7d5a1c', '#fff0b8', '#04462e', '#12b46e', glassy('#ccffe2', '#1fe08a', '#04703e', '#00d870', .5), sail=dict(color='#eafff4', metal=.35, rough=.2, coat=1), sail2=dict(color='#1ec583', metal=.5, rough=.16, coat=1)),
    look('#cdb2ff', '#3d1d78', '#ffd27a', '#180a32', '#8b3df0', glassy('#efd0ff', '#c462ff', '#5a10b4', '#a020ff', .5), horn=dict(color='#241040', metal=.75, rough=.18, coat=1)),
    look('#ff9a3a', '#7a1c10', '#ffd98a', '#4a0508', '#e2301a', glassy('#ffd6a8', '#ff5a1c', '#9a1200', '#ff3a08', .65), blade=dict(color='#ffe6cc', metal=.55, rough=.26, coat=1), grip=dict(color='#2a0606', metal=.2, rough=.4),
         fire=dict(color='#ff5a14', metal=.3, rough=.2, power=.9, emit='#ff3600'), fire2=dict(color='#ffc23a', metal=.3, rough=.2, power=1.1, emit='#ff9a10')),
    look('#ffeef8', '#a05a92', '#ffe2a6', '#4a0a3c', '#ff5fc0', glassy('#ffe0f6', '#ff62cc', '#a0127e', '#ff2ab4', .5), ice=dict(color='#ffd2f2', metal=.55, rough=.06, coat=1, power=.18, emit='#ff6ad5'), ice2=dict(color='#ff7ad2', metal=.7, rough=.08, coat=1, power=.3, emit='#ff2ab4')),
    look('#ffcf5e', '#b07a1e', '#ffe39a', '#10308c', '#4f8dff', glassy('#ffffff', '#d6f0ff', '#5a90f0', '#a8d8ff', 1.1), wing=dict(color='#ffffff', metal=.5, rough=.14, coat=1), rough=.15,
         q0=dict(color='#ff4f5e', metal=1, rough=.05, power=.6, emit='#ff2038'), q1=dict(color='#ffb02e', metal=1, rough=.05, power=.6, emit='#ff9000'),
         q2=dict(color='#48e08a', metal=1, rough=.05, power=.55, emit='#10d060'), q3=dict(color='#3fc4ff', metal=1, rough=.05, power=.6, emit='#00a8ff'),
         q4=dict(color='#c46bff', metal=1, rough=.05, power=.6, emit='#a030ff'), velvet=dict(color='#1a2f9e', metal=0, rough=.7),
         q0d=dict(color='#a80f24', metal=1, rough=.08, power=.25, emit='#ff2038'), q1d=dict(color='#b05a00', metal=1, rough=.08, power=.25, emit='#ff9000'),
         q2d=dict(color='#0c8a44', metal=1, rough=.08, power=.25, emit='#10d060'), q3d=dict(color='#0a62b8', metal=1, rough=.08, power=.25, emit='#00a8ff'),
         q4d=dict(color='#5c1cb0', metal=1, rough=.08, power=.25, emit='#a030ff'),
         q5=dict(color='#ff7ad4', metal=1, rough=.05, power=.6, emit='#ff38b4')),
]
RIMS = [('#9fc0ff', '#ffd9a8'), ('#7fb4ff', '#ffb46a'), ('#5fe6d0', '#ffd27a'), ('#6fb0ff', '#c9dcff'), ('#ffd27a', '#ff5a4a'), ('#5fffb4', '#ffd98a'), ('#c07bff', '#ff5fae'),
        ('#ffb84a', '#ff3a1a'), ('#ff8fdc', '#ffe0a0'), ('#8fc8ff', '#ffd98a')]


class Kit(dict):
    """name -> (part, first step, last step)"""

    def wear(self, name, part, lo=0, hi=LAST):
        self[name] = (part, lo, hi)


# ---------------------------------------------------------------- shared pieces
def arc_band(part, rm, half, a0, a1, z, rim='metal', face='enamel', n=48):
    """A crescent: a band along an arc that tapers to a point at both ends."""
    rings = []
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        w = half * (math.sin(math.pi * (.03 + .94 * t)) ** .55)
        b = w * .30
        sec = [(-w, -.05), (-w, .02), (-w + b * .5, .05), (-w + b, .025), (w - b, .025), (w - b * .5, .05), (w, .02), (w, -.05)]
        rings.append([((rm + q) * math.cos(a), (rm + q) * math.sin(a), z + h) for q, h in sec])
    part.grid(rings, lambda k, i: face if i == 3 else rim, cap0=rim, cap1=rim, sharp_i=(0, 7))


def crescent(out, rim='metal', face='enamel', r=.80, half=.135, z=.20, span=62, ring=.56, colours=False):
    """Six sockets on a crescent under the compass; one more light burns with every step."""
    band = Part()
    arc_band(band, r, half, 270 - span, 270 + span, z, rim, face)
    for s in (1, -1):
        a = math.radians(270 + s * span)
        x, y = r * math.cos(a), r * math.sin(a)
        band.sphere(.040, 'gold', 14, 8, m=T((x, y, z + .01)))
    out.wear('band', band)
    for i in range(LAST + 1):
        a = math.radians(270 + (i - LAST / 2) * (span * .305))
        big = 1.0 if i in (2, 3) else .90
        at = T((r * math.cos(a), r * math.sin(a), z + .035)) @ R(math.degrees(a) + 90)
        sock = Part()
        sock.star(2, .118 * big, .086 * big, .012, .01, 'gold', 'gold', m=at)
        sock.star(2, .094 * big, .066 * big, .016, .01, 'socket', 'socket', m=at @ T((0, 0, .006)))
        out.wear(f'socket{i}', sock)
        light = Part()
        light.star(2, .096 * big, .068 * big, .055, .01, f'q{i}' if colours else 'lit', f'q{i}' if colours else 'lit2', m=at @ T((0, 0, .012)))
        out.wear(f'light{i}', light, i)
    # the step in the middle of the tier: four stones on the rim of the compass and one on each end of the crescent
    gems = Part()
    for s in (1, -1):
        a = math.radians(270 + s * span)
        jewel(gems, (r * math.cos(a), r * math.sin(a), z + .060), .048, 6, 1.0, 'gold', .016)
    ring_of(gems, ring, 4, lambda p, i, a, m: jewel(p, (ring * math.cos(a), CY + ring * math.sin(a), .085), .056, 6, 1, 'gold', .020), math.pi / 4)
    out.wear('gems', gems, 3)


def compass_ring(part, r0, r1, z=0.0, rim='metal', groove='enamel2', face='enamel', ticks=24):
    halo_ring(part, r0, r1, z, rim, groove, 80, .07)
    part.lathe([(r0 + .01, .012), (0, .012)], 56, face, m=T((0, CY - CY, z)))
    for i in range(ticks):
        a = math.tau * i / ticks
        L = .050 if i % 3 == 0 else .030
        part.poly([(r0 - .012, -.006, .018), (r0 - .012, .006, .018), (r0 - .012 - L, .005, .018), (r0 - .012 - L, -.005, .018)], [[0, 1, 2, 3]], 'gold', m=T((0, 0, z)) @ R(math.degrees(a)))


def rose(part, R1, r1, z, a='gold', b='metal2', R2=0.0, h=.10):
    """Compass rose: four long points, and four shorter ones between them."""
    if R2:
        part.star(4, R2, r1 * .92, h * .72, .01, b, a, rot=math.pi / 4, m=T((0, 0, z)))
    part.star(4, R1, r1, h, .01, a, b, m=T((0, 0, z + .012)))


def at_core(part):
    part.transform(T((0, CY, 0)))
    return part


def star_frame(w, top, bottom, waist=.36):
    """A four-pointed star with hollow sides, the outline of the compass from First Mate on."""
    right = bezier((0, -bottom), (.05, -waist), (waist * .60, -.12), (w, 0), 14, end=False)
    right += bezier((w, 0), (waist * .60, .12), (.05, waist), (0, top), 14)
    return mirror_outline(right)


STAR_RIM = fillet([(0, -.08, 'metal2'), (0, .02, 'metal'), (.018, .055, 'metal'), (.045, .055, 'metal'), (.060, .030, 'gold'), (.074, .042, 'gold'), (.086, .018, 'metal2')], .006)


def star_plate(part, w=.70, top=.78, bottom=.70, z=0.0, cap='enamel'):
    part.plate(star_frame(w, top, bottom), STAR_RIM, cap=cap, m=T((0, 0, z)), crown=(.03, 0))


def wings(rows, root, role='metal', edge='gold', inlay='enamel2', h=.036):
    def draw(p):
        for a, l, w, c, z in rows:
            feather(p, root, a, l, w, c, z, role=role, edge=edge, inlay=inlay, h=h)
    return twin(draw)


def rope_ring(part, r, thick, z, n=44, role='rope'):
    """A rope laid around the compass: short strands that lean over each other."""
    for i in range(n):
        a = math.tau * i / n
        pts = []
        for k in range(7):
            t = k / 6 - .5
            aa = a + t * math.tau / n * 2.3
            rr = r + thick * .85 * math.sin(t * math.pi)
            pts.append((rr * math.cos(aa), rr * math.sin(aa), z + thick * .9 * math.cos(t * math.pi)))
        part.tube(pts, lambda t: thick * .52 * (.55 + .45 * math.sin(math.pi * t)), role, 7)


# ---------------------------------------------------------------- the ten tiers
def novice():
    out = Kit()
    body = Part()
    halo_ring(body, .43, .56, 0, 'metal', 'metal2', 64, .07)
    body.lathe([(.44, .01), (0, .01)], 48, 'enamel')
    out.wear('body', at_core(body))
    st = Part()
    rose(st, .47, .115, .02, 'metal', 'metal2')
    out.wear('rose', at_core(st))
    nails = Part()
    ring_of(nails, .495, 8, lambda p, i, a, m: studs(p, [tuple(m.to_translation())[:2]], .030, .045, 'gold'), math.pi / 8)
    out.wear('nails', at_core(nails), 1)
    pts = Part()
    ring_of(pts, .56, 4, lambda p, i, a, m: spike(p, (.55 * math.cos(a), .55 * math.sin(a), .02), math.degrees(a), .20, .060, ('metal', 'metal2')))
    out.wear('points', at_core(pts), 2)
    st2 = Part()
    st2.star(4, .33, .11, .055, .01, 'metal2', 'metal', rot=math.pi / 4, m=T((0, 0, .015)))
    out.wear('rose2', at_core(st2), 4)
    g = Part()
    bezel_gem(g, g, (0, 0, .11), 8, .085, .045, .045, .05, ring='gold', ring_w=.028)
    out.wear('stone', at_core(g), 5)
    crescent(out, 'metal', 'metal2', r=.76, half=.115)
    return out, 1.02, -.06


def sailor():
    out = Kit()
    body = Part()
    halo_ring(body, .40, .47, .02, 'metal', 'gold', 64, .07)
    body.lathe([(.41, .02), (0, .02)], 48, 'enamel')
    body.lathe([(.60, -.04), (.60, .0), (.46, .0)], 64, 'metal2')
    rope_ring(body, .545, .058, .0)
    out.wear('body', at_core(body))
    st = Part()
    rose(st, .42, .11, .035, 'gold', 'metal')
    out.wear('rose', at_core(st))
    bind = Part()

    def cuff(p, i, a, m):
        q = m @ R(90, 'Y')
        p.lathe(fillet([(.078, -.052), (.092, -.044), (.092, .044), (.078, .052)], .008), 18, 'gold', m=T((.545 * math.cos(a), .545 * math.sin(a), .02)) @ R(math.degrees(a) + 90) @ R(90, 'Y'))
    ring_of(bind, .545, 4, cuff, math.pi / 4)
    out.wear('cuffs', at_core(bind), 1)
    ob = Part()
    for s in (1, -1):
        oar(ob, T((-.80 * s, -.62, -.14 - .03 * s)) @ R(-45 * s) @ S(.80, 4), 2.6)
    ob.transform(T((0, .04, 0)))
    out.wear('oars', ob, 2)
    st2 = Part()
    st2.star(4, .32, .105, .07, .01, 'metal', 'enamel2', rot=math.pi / 4, m=T((0, 0, .03)))
    out.wear('rose2', at_core(st2), 4)
    g = Part()
    bezel_gem(g, g, (0, 0, .13), 8, .100, .055, .05, .06, ring='gold', ring_w=.030)
    ring_of(g, .62, 4, lambda p, i, a, m: spike(p, (.62 * math.cos(a), .62 * math.sin(a), -.02), math.degrees(a), .24, .064, ('gold', 'metal')))
    out.wear('stone', at_core(g), 5)
    crescent(out, 'metal', 'enamel', r=.80, half=.122)
    return out, 1.10, -.04


def navigator():
    out = Kit()
    body = Part()
    compass_ring(body, .44, .55, 0)
    out.wear('body', at_core(body))
    st = Part()
    rose(st, .66, .125, .04, 'gold', 'metal2', .47)
    out.wear('rose', at_core(st))
    g = Part()
    bezel_gem(g, g, (0, 0, .15), 8, .125, .068, .06, .08, ring='gold', ring_w=.034)
    out.wear('stone', at_core(g))
    tip = Part()
    tip.plate(mirror_outline([(0, .60), (.10, .66), (.16, .80), (.075, .80), (0, 1.02)]), fillet([(0, -.03, 'metal2'), (0, .06, 'metal'), (.012, .08, 'gold'), (.026, .08, 'gold'), (.036, .06, 'enamel2')], .004), cap='enamel2')
    jewel(tip, (0, .72, .09), .040, 6, 1.4, 'gold', .014)
    out.wear('tip', at_core(tip), 1)
    out.wear('wing', wings(fan(3, 44, -8, .66, .46, .105, .085, .22, -.10, .018), (.44, .06)), 2)
    halo = Part()
    halo_ring(halo, .74, .785, -.16, 'gold', 'enamel2', 88, .05)
    ring_of(halo, .78, 8, lambda p, i, a, m: spike(p, (.77 * math.cos(a), .77 * math.sin(a), -.14), math.degrees(a), .17, .046, ('gold', 'metal')), math.pi / 8)
    out.wear('halo', at_core(halo), 4)
    out.wear('wing2', wings(fan(4, 62, -18, .92, .60, .115, .090, .22, -.24, .018, .08), (.40, .04)), 5)
    crescent(out)
    return out, 1.16, .02


def first_mate():
    out = Kit()
    body = Part()
    compass_ring(body, .42, .52, -.02, 'metal', 'enamel2')
    star_plate(body, .74, .80, .70, .05)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .17), 6, .165, .090, .08, .10, squash=(1, 1.22), ring='gold', ring_w=.038)
    out.wear('stone', at_core(g))
    out.wear('wing', wings(fan(4, 40, -20, .74, .50, .112, .088, .20, -.12, .018, .04), (.42, .06)))
    small = Part()
    for x, y in ((.36, .36), (-.36, .36), (.36, -.36), (-.36, -.36)):
        jewel(small, (x, y, .07), .046, 6, 1, 'gold', .018)
    out.wear('corners', at_core(small), 1)
    sw = Part()
    for s in (1, -1):
        cutlass(sw, (MIRROR if s < 0 else Matrix()) @ T((-.66, -.52, -.18 - .04 * s)) @ R(-40) @ S(1.12, 4), 1.62)
    out.wear('blades', at_core(sw), 2)
    top = Part()
    top.plate(mirror_outline([(0, .62), (.16, .66), (.34, .86), (.22, .84), (.13, .96), (.09, .88), (0, 1.12)]), fillet([(0, .0, 'metal2'), (0, .09, 'metal'), (.012, .11, 'gold'), (.024, .11, 'gold'), (.034, .09, 'enamel2')], .005), cap='enamel2')
    jewel(top, (0, .79, .12), .050, 6, 1.4, 'gold', .016)
    out.wear('top', at_core(top), 4)
    out.wear('wing2', wings(fan(6, 66, -26, 1.06, .66, .118, .090, .20, -.28, .016, .10), (.40, .04)), 5)
    crescent(out)
    return out, 1.24, .06


def captain():
    out = Kit()
    body = Part()
    compass_ring(body, .45, .55, -.02, 'gold', 'enamel2')
    star_plate(body, .76, .74, .72, .05)
    ring_of(body, .50, 16, lambda p, i, a, m: p.sphere(.020, 'pearl', 10, 6, m=m @ T((0, 0, .055))), math.pi / 16)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .17), 10, .195, .105, .10, .13, ring='gold', ring_w=.044)
    out.wear('stone', at_core(g))
    out.wear('wing', wings(fan(5, 46, -24, .84, .54, .118, .090, .20, -.14, .016, .06), (.42, .04)))
    cr = Part()
    royal_crown(cr, T((0, .60, .06)) @ R(9, 'X'), .235, .27, 8)
    out.wear('crown', at_core(cr), 1)
    out.wear('laurel', at_core(twin(lambda p: leafy_branch(p, 1, -52, 34, .76, 8, .24, -.02, role='leaf'))), 2)
    out.wear('wing2', wings(fan(7, 70, -26, 1.14, .70, .122, .092, .20, -.30, .015, .14), (.40, .02)), 4)
    sun = Part()
    sun.star(20, 1.06, .66, .06, .02, 'gold', 'metal2', m=T((0, 0, -.50)))
    halo_ring(sun, .78, .83, -.44, 'gold', 'enamel2', 88, .05)
    out.wear('sun', at_core(sun), 5)
    crescent(out)
    return out, 1.30, .10


def lateen(p, root, ang, L, w, z):
    """A slanted sail full of wind on its yard, set like the feather of a wing."""
    a = math.radians(ang)
    d, nm = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    n, rows = 18, []
    for i in range(n + 1):
        t = i / n
        half = w * (math.sin(math.pi * (.10 + .82 * t)) ** .75) * (1 - .30 * t)
        bend = .16 * L * t * t
        row = []
        for k in range(9):
            v = k / 8
            q = -half * .22 + half * 1.22 * v
            row.append((root[0] + d[0] * L * t + nm[0] * (bend - q), root[1] + d[1] * L * t + nm[1] * (bend - q), z + .13 * math.sin(math.pi * v) * math.sin(math.pi * (.12 + .80 * t))))
        rows.append(row)
    p.grid(rows, lambda k, i: 'sail2' if i in (2, 5) else 'sail', closed=False)
    p.tube([r[0] for r in rows], lambda t: .026 * (1 - .55 * t), 'gold', 8)
    p.tube([r[-1] for r in rows], lambda t: .013, 'gold', 6)
    p.sphere(.034, 'gold', 10, 6, m=T(Vector(rows[-1][0])))


def commander():
    out = Kit()
    body = Part()
    compass_ring(body, .46, .56, -.02, 'gold', 'enamel2')
    star_plate(body, .72, .70, .72, .05)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .17), 8, .205, .120, .09, .13, squash=(.86, 1.18), ring='gold', ring_w=.044)
    out.wear('stone', at_core(g))
    out.wear('sails', twin(lambda p: [lateen(p, (.40, .02), a, L, w, z) for a, L, w, z in ((52, .92, .30, -.20), (24, .88, .28, -.12), (-2, .74, .24, -.05))]))
    mast = Part()
    mast.tube([(0, .60, -.10), (0, 1.22, -.10)], .030, 'gold', 10)
    mast.plate(mirror_outline([(0, .62), (.17, .66), (.33, .84), (.21, .83), (.12, .96), (.08, .88), (0, 1.04)]), fillet([(0, .0, 'metal2'), (0, .09, 'metal'), (.012, .11, 'gold'), (.024, .11, 'gold'), (.034, .09, 'enamel2')], .005), cap='enamel2')
    jewel(mast, (0, .79, .12), .050, 6, 1.4, 'gold', .016)
    mast.sphere(.048, 'gold', 14, 8, m=T((0, 1.24, -.10)))
    out.wear('mast', at_core(mast), 1)
    waves = twin(lambda p: [curl(p, T((.70, -.44, -.02)) @ R(-14), .24, 1.35, .080, 'enamel2', 'gold', .05), curl(p, T((1.04, -.30, -.08)) @ R(4), .18, 1.3, .064, 'metal', 'gold', .045)])
    out.wear('waves', waves, 2)
    out.wear('sails2', twin(lambda p: [lateen(p, (.36, .06), a, L, w, z) for a, L, w, z in ((74, 1.16, .32, -.46), (46, 1.28, .33, -.40), (19, 1.24, .30, -.34), (-6, 1.04, .26, -.28))]), 4)
    small = Part()
    for x, y in ((.36, .36), (-.36, .36), (.36, -.36), (-.36, -.36)):
        jewel(small, (x, y + CY, .07), .048, 6, 1, 'gold', .018)
    out.wear('corners', small, 4)
    sun = Part()
    halo_ring(sun, .96, 1.02, -.58, 'gold', 'enamel2', 96, .05)
    ring_of(sun, 1.0, 24, lambda p, i, a, m: spike(p, (1.0 * math.cos(a), 1.0 * math.sin(a), -.60), math.degrees(a), .44 if i % 3 == 0 else .28, .054, ('gold', 'enamel2')))
    out.wear('sun', at_core(sun), 5)
    crescent(out)
    return out, 1.36, .14


def horn(p, path, r0, n=40):
    pts = bezier(*path, n)
    p.tube(pts, lambda t: (r0 * (1 - t) ** .80 + .004) * (1 + .055 * math.sin(t * 62) * (1 - t) * (1 if t > .12 else 0)), 'horn', 16)
    for t in (.10, .20, .30):
        i = int(t * n)
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        r = r0 * (1 - t) ** .80
        p.lathe([(r * 1.02, -.020), (r * 1.22, -.011), (r * 1.26, .0), (r * 1.22, .011), (r * 1.02, .020)], 22, 'gold', m=aim_z(b - a, a))


def overlord():
    out = Kit()
    body = Part()
    compass_ring(body, .47, .57, -.02, 'gold', 'enamel2')
    star_plate(body, .80, .74, .76, .05)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .18), 10, .235, .120, .12, .17, ring='gold', ring_w=.046)
    out.wear('stone', at_core(g))
    out.wear('horns', twin(lambda p: horn(p, ((.22, .44, -.05), (.74, .42, -.03), (.96, .90, .06), (.60, 1.32, .18)), .128)))
    out.wear('wing', wings(fan(5, 38, -30, .92, .58, .118, .088, .20, -.16, .016, .08), (.42, .02), 'metal2', 'metal'), 1)
    cr = Part()
    cr.plate(mirror_outline([(0, .54), (.22, .57), (.38, .78), (.28, .77), (.25, .98), (.16, .80), (.10, .86), (0, 1.20)]), fillet([(0, .0, 'metal2'), (0, .11, 'gold'), (.012, .13, 'gold'), (.024, .13, 'gold'), (.036, .11, 'metal2')], .005), cap='enamel2', crown=(.03, .5))
    jewel(cr, (0, .74, .15), .060, 8, 1.35, 'gold', .020)
    out.wear('crown', at_core(cr), 2)
    out.wear('wing2', wings(fan(7, 60, -32, 1.24, .74, .124, .092, .20, -.32, .015, .14), (.40, .0), 'metal2', 'metal'), 4)
    st = Part()
    for i in range(19):
        a = -8 + 196 * i / 18
        spike(st, (.62 * math.cos(math.radians(a)), .62 * math.sin(math.radians(a)), -.52 - .02 * (i % 2)), a, (.84, .52, .68, .52)[i % 4], .078 if i % 2 == 0 else .058, ('metal', 'gem_back') if i % 2 == 0 else ('enamel2', 'gem_back'))
    out.wear('storm', at_core(st), 5)
    crescent(out, 'gold', 'enamel')
    return out, 1.42, .16


def great_sword(part, m, L=1.5, w=.112):
    """A straight blade with a flared guard, point up."""
    c = [(0, .16 + (L - .16) * i / 16) for i in range(17)]
    prof = lambda t: w * (1 - .16 * t) if t < .84 else w * (1 - .16 * .84) * max(0.0, 1 - (t - .84) / .16) ** .8
    part.blade(c, prof, prof, lambda t: .040 * (1 - .4 * t), lambda t: .030 * (1 - .4 * t), role='blade', edge_role='gold', lip=.30, m=m)
    part.plate(mirror_outline([(0, .06), (.10, .08), (.24, .02), (.30, .12), (.20, .16), (.10, .20), (0, .23)]), fillet([(0, -.03, 'metal2'), (0, .04, 'gold'), (.014, .055, 'gold')], .004), cap='gold', m=m)
    part.tube([(0, .06, .0), (0, -.20, .0)], .034, 'grip', 10, m=m)
    part.sphere(.050, 'gold', 12, 8, m=m @ T((0, -.23, 0)))


def war_god():
    out = Kit()
    body = Part()
    compass_ring(body, .47, .58, -.02, 'gold', 'enamel2')
    star_plate(body, .80, .80, .78, .05)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .18), 8, .240, .120, .13, .17, ring='gold', ring_w=.048)
    out.wear('stone', at_core(g))

    def fan_of(rows, z):
        p = Part()
        for a, L, k in rows:
            great_sword(p, T((0, CY, z)) @ R(a) @ T((0, .34, 0)) @ S(k, 4), L)
        return p
    out.wear('swords', fan_of(((0, 1.06, 1.0), (34, .98, .95), (-34, .98, .95)), -.18))
    out.wear('wing', wings(fan(5, 30, -34, .94, .60, .122, .090, .18, -.16, .016, .08), (.42, .0), 'metal', 'gold', 'enamel2'), 1)
    out.wear('swords2', fan_of(((66, .94, .92), (-66, .94, .92)), -.24), 2)

    def fire(rows):
        def draw(p):
            for x, y, a, L, w, sw, z in rows:
                flame(p, (x, y), a, L, w, sw, z, 'fire', 'fire2')
                flame(p, (x, y), a, L * .62, w * .55, sw, z + .03, 'fire2', 'fire')
        return twin(draw)
    out.wear('fire', fire(((.22, .50, 78, .62, .10, .10, -.30), (.44, .36, 58, .66, .105, -.09, -.30), (.60, .12, 34, .62, .10, .08, -.30))), 4)
    sun = Part()
    sun.star(28, 1.24, .78, .06, .02, 'gold', 'metal2', m=T((0, 0, -.60)))
    halo_ring(sun, .88, .94, -.54, 'gold', 'enamel2', 96, .05)
    out.wear('sun', at_core(sun), 5)
    out.wear('fire2', fire(((.10, .62, 88, .74, .11, -.08, -.38), (.72, -.10, 12, .64, .10, -.08, -.38), (.52, .28, 46, .92, .12, .10, -.42))), 5)
    crescent(out, 'gold', 'enamel')
    return out, 1.46, .18


def mythic():
    out = Kit()
    body = Part()
    compass_ring(body, .48, .58, -.02, 'gold', 'enamel2')
    star_plate(body, .84, .82, .80, .05)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .18), 12, .255, .130, .13, .18, ring='gold', ring_w=.048)
    ring_of(g, .335, 6, lambda p, i, a, m: jewel(p, (.345 * math.cos(a), .345 * math.sin(a), .12), .034, 6, 1, 'gold', .012), math.pi / 6)
    out.wear('stone', at_core(g))

    def shards(rows, z, r):
        def draw(p):
            for i, (a, L) in enumerate(rows):
                x, y = .40 + .10 * math.cos(math.radians(a)), .06 + .14 * math.sin(math.radians(a))
                spike(p, (x, y, z - .014 * i), a, L, r * (1 - .05 * i), ('ice', 'ice2'), flat=.6, root=.30)
        return twin(draw)
    out.wear('shard', shards(((52, .92), (34, .96), (17, .90), (0, .78), (-17, .62)), -.12, .105))
    out.wear('ribbon', twin(lambda p: [curl(p, T((.66, -.46, -.02)) @ R(-20), .24, 1.4, .070, 'metal', 'gold', .05), curl(p, T((.98, -.22, -.08)) @ R(12), .18, 1.35, .058, 'enamel2', 'gold', .045)]), 1)
    dia = Part()
    dia.plate(mirror_outline([(0, .56), (.24, .60), (.44, .84), (.32, .82), (.29, 1.06), (.17, .85), (.10, .92), (0, 1.22)]), fillet([(0, .0, 'metal2'), (0, .11, 'gold'), (.012, .13, 'gold'), (.024, .13, 'gold'), (.036, .11, 'metal')], .005), cap='enamel2', crown=(.03, .5))
    jewel(dia, (0, .77, .15), .064, 8, 1.4, 'gold', .020)
    for s in (1, -1):
        spike(dia, (.30 * s, .98, .06), 90 - 9 * s, .26, .040, ('ice', 'ice2'))
        spike(dia, (.43 * s, .80, .05), 90 - 28 * s, .22, .034, ('ice', 'ice2'))
    out.wear('diadem', at_core(dia), 2)
    out.wear('shard2', shards(((72, 1.10), (57, 1.24), (42, 1.30), (27, 1.24), (12, 1.10), (-4, .94), (-20, .78)), -.32, .112), 4)
    halo = Part()
    halo_ring(halo, .98, 1.035, -.52, 'gold', 'enamel2', 96, .05)
    halo_ring(halo, 1.10, 1.13, -.54, 'gold', 'gold', 96, .04)
    ring_of(halo, 1.13, 20, lambda p, i, a, m: spike(p, (1.12 * math.cos(a), 1.12 * math.sin(a), -.54), math.degrees(a), .34 if i % 2 == 0 else .22, .052, ('ice', 'ice2')), math.pi / 20)
    out.wear('halo', at_core(halo), 5)
    crescent(out, 'gold', 'enamel')
    return out, 1.50, .16


def peerless():
    out = Kit()
    body = Part()
    compass_ring(body, .48, .59, -.02, 'gold', 'enamel2')
    star_plate(body, .88, .86, .84, .05)
    ring_of(body, .535, 20, lambda p, i, a, m: p.sphere(.020, 'pearl', 10, 6, m=m @ T((0, 0, .055))), math.pi / 20)
    out.wear('body', at_core(body))
    g = Part()
    bezel_gem(g, g, (0, 0, .19), 12, .275, .140, .15, .20, ring='gold', ring_w=.050)
    out.wear('stone', at_core(g))
    mid = fan(6, 40, -26, 1.10, .68, .124, .092, .20, -.16, .015, .10)
    low = fan(4, -30, -62, .84, .58, .108, .082, -.16, -.20, .015, .05)
    top = fan(4, 58, 40, 1.20, 1.16, .122, .104, .16, -.36, .014, .03)
    out.wear('wing', wings(mid, (.42, .06), 'wing', 'gold', 'enamel2'))
    out.wear('wing_low', wings(low, (.38, -.08), 'wing', 'gold', 'enamel2'))
    cr = Part()
    cr.plate(mirror_outline([(0, .54), (.26, .59), (.42, .70), (.50, .98), (.34, .86), (.27, 1.12), (.16, .90), (.10, .96), (0, 1.30)]),
             fillet([(0, .0, 'metal2'), (0, .13, 'gold'), (.014, .155, 'gold'), (.028, .155, 'gold'), (.040, .13, 'metal')], .005), cap='enamel', crown=(.035, .5))
    for i, (x, y, r) in enumerate(((-.50, 1.00, .046), (-.27, 1.14, .050), (0, 1.33, .060), (.27, 1.14, .050), (.50, 1.00, .046))):
        cr.sphere(r * .74, 'gold', 14, 8, m=T((x, y - r * .9, .08)))
        cr.star(4, r * 1.25, r * 1.0, r * 1.1, r * .8, f'q{i}', f'q{i}d', m=T((x, y, .10)))
    jewel(cr, (0, .76, .175), .078, 8, 1.35, 'gold', .024)
    for s in (1, -1):
        jewel(cr, (.23 * s, .73, .165), .044, 6, 1.1, 'gold', .016)
    out.wear('crown', at_core(cr))

    def rainbow(n, r, L, w, z, a0=-14, a1=194):
        """Crystals in the five colours, red on the left to violet on the right."""
        p = Part()
        for i in range(n):
            t = i / (n - 1)
            a = a1 + (a0 - a1) * t
            q = f'q{min(4, int(t * 5))}'
            spike(p, (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z - .02 * (i % 2)), a, L * (1.0 if i % 2 == 0 else .72), w, (q, q + 'd'))
        return p
    out.wear('wing_top', wings(top, (.34, .14), 'wing', 'gold', 'enamel2'), 1)
    halo = Part()
    halo_ring(halo, .98, 1.045, -.50, 'gold', 'enamel2', 96, .05)
    out.wear('halo', at_core(halo), 2)
    out.wear('shard_a', at_core(rainbow(15, .98, .56, .090, -.56)), 2)

    def ribbon(p):
        curl(p, T((.72, -.52, -.04)) @ R(-22), .25, 1.4, .074, 'wing', 'gold', .05)
        curl(p, T((1.08, -.34, -.10)) @ R(8), .19, 1.35, .060, 'enamel2', 'gold', .045)
    out.wear('ribbon', twin(ribbon), 4)
    out.wear('shard_b', at_core(rainbow(21, 1.08, .82, .096, -.66, -26, 206)), 5)
    sun = Part()
    sun.star(30, 1.52, 1.02, .05, .02, 'gold', 'metal2', m=T((0, 0, -.86)))
    out.wear('sun', at_core(sun), 5)
    crescent(out, 'gold', 'enamel', half=.150, colours=True)
    return out, 1.62, .18


TIERS = [novice, sailor, navigator, first_mate, captain, commander, overlord, war_god, mythic, peerless]
# Half height and middle of the picture for step VI and step I of each tier; the steps between lie on the way.
FRAMES = [((.86, -.05), (.96, -.03)), ((.90, -.05), (1.12, .00)), ((.92, .00), (1.20, .10)), ((1.02, .00), (1.32, .10)), ((1.08, .04), (1.34, .14)),
          ((1.27, .08), (1.50, .20)), ((1.24, .18), (1.50, .20)), ((1.36, .28), (1.54, .24)), ((1.20, .10), (1.56, .14)), ((1.46, .20), (1.86, .20))]


def render(i, steps, out, res, samples):
    K.reset()
    K.set_prefix(f'm{i}_')
    K.set_look(LOOKS[i])
    parts, _, _ = TIERS[i]()
    root = bpy.data.objects.new('root', None)
    bpy.context.scene.collection.objects.link(root)
    obs = [(p.finish(f'm{i}_{n}', root, weighted=not n.startswith(('stone', 'light', 'storm', 'shard'))), lo, hi) for n, (p, lo, hi) in parts.items()]
    cam = K.studio(res, samples, fov=24, dist=7, centre=(0, .1, 0), rim=RIMS[i][0], rim2=RIMS[i][1])
    card = bpy.data.lights.new('card', 'AREA')
    card.shape, card.size, card.size_y = 'RECTANGLE', 9, 5
    card.color = K._lin('#fff3e0')[:3]
    co = bpy.data.objects.new('card', card)
    bpy.context.scene.collection.objects.link(co)
    K.aim(co, (0, 1.6, 9.5), (0, 0, 0))
    lamps = [o.data for o in bpy.data.objects if o.type == 'LIGHT' and o is not co]
    energy = [l.energy for l in lamps]
    for s in steps:
        k = s / LAST
        (h0, c0), (h1, c1) = FRAMES[i]
        half, mid = h0 + (h1 - h0) * k, c0 + (c1 - c0) * k
        K.aim(cam, (0, mid + .22, half / math.tan(math.radians(12))), (0, mid, 0))
        for o, lo, hi in obs:
            o.hide_render = not lo <= s <= hi
        shine = min(1.0, .45 + .06 * i + .12 * k)
        for l, e in zip(lamps, energy):
            l.energy = e * (.55 + .6 * shine)
        card.energy = 95 * (.55 + .5 * shine)
        bpy.context.scene.render.filepath = os.path.join(out, f'm{i}s{s}.png')
        bpy.ops.render.render(write_still=True)
        print('RENDERED', i, s, flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--tier', type=int, nargs='*')
    ap.add_argument('--step', type=int, nargs='*', help='0 = VI ... 5 = I; default all')
    ap.add_argument('--res', type=int, default=480)
    ap.add_argument('--samples', type=int, default=48)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    for i in a.tier if a.tier else range(len(TIERS)):
        render(i, a.step if a.step else range(LAST + 1), a.out, a.res, a.samples)


main()
