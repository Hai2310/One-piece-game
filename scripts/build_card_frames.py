"""Renders the card frames of the 5v5 entry screen, one for every look of the rank ladder (original designs).

  blender -b --python scripts/build_card_frames.py -- --out DIR [--tier N ...] [--step S ...] [--res 948] [--samples 40]
  python3 scripts/finish_card_frames.py DIR public/assets/ranks public/assets/frames

Tiers and steps are those of build_rank_emblems.py: 0-4 bronze to diamond with six steps (0 = VI, plain and worn ... 5 = I),
5 = Legend, whose six steps grow with its stars, 6 = World King, 7 = Sea God. Files are `f<tier>s<step>.png`.

The card is 1.52 wide and 2 high and leans to the right by 9 % of its width; everything is built upright and sheared at
the end. The picture shows 2.0 x 2.6 units around the point (0, .05): rift-entry.css places it by the same numbers.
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
    LOOKS, MIRROR, POLISH, R, RIMS, S, T, TOP, Wear, banner, bead, curl, cutlass, fan, feather, flame, jewel, leafy_branch,
    merge, plain_plate, ring_of, scallop, spike, studs, twin)

HW, HH, SLANT = .6916, 1.0, .0684
SHEAR = Matrix(((1, SLANT, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
VIEW = (2.44, 2.9, .06)


class Kit(dict):
    """name -> (part, first step, last step)"""

    def wear(self, name, part, lo=0, hi=TOP):
        self[name] = (part, lo, hi)


def four(draw):
    """What `draw` makes for the upper right corner, on all four corners."""
    out = Part()
    for sx in (1, -1):
        for sy in (1, -1):
            p = Part()
            draw(p)
            merge(out, p, Matrix.Diagonal((sx, sy, 1, 1)))
    return out


def rail(role='metal', edge='metal2', groove='enamel', bead_role='gold', d0=-.034, d1=.064, h=.065):
    w = d1 - d0
    loop = [(0, -.07, edge), (0, .02, role), (.10, h, role), (.30, h, role), (.38, h * .5, role), (.64, h * .5, groove), (.72, h * .92, bead_role), (.88, h * .92, bead_role), (1, .01, edge), (1, -.07, edge)]
    box = [(HW, -HH), (HW, HH), (-HW, HH), (-HW, -HH)]
    p = Part()
    p.grid([[(x, y, z) for x, y in K.offset(box, d0 + w * q)] for q, z, _ in loop], lambda k, i: loop[(k + 1) % len(loop)][2], loop=True, sharp_i=(0, 1, 2, 3))
    return p


def gusset(p, a=.27, out=.052, inn=.082, cap='metal', rim='metal', edge='gold', h=.115, tip=.0):
    """An angle plate over a corner of the rail; `tip` draws its outer corner to a point."""
    X, Y = HW, HH
    pts = [(X + out, Y - a), (X + out * 1.05, Y - a * .42), (X + out + tip, Y + out + tip), (X - a * .42, Y + out * 1.05), (X - a, Y + out),
           (X - a * .86, Y - inn * .72), (X - inn * 1.45, Y - inn), (X - inn, Y - inn * 1.45), (X - inn * .72, Y - a * .86)]
    p.plate(pts, fillet([(0, -.05, 'metal2'), (0, h - .02, rim), (.012, h, rim), (.026, h, edge), (.036, h - .018, cap)], .005), cap=cap, corner=20)


def side_stone(p, y, r=.050, squash=1.5, ring='gold'):
    """A stone set into the upright of the frame."""
    X = HW - .012
    p.plate([(X + .075, y), (X, y + r * 3.4), (X - .075, y), (X, y - r * 3.4)], fillet([(0, -.05, 'metal2'), (0, .085, 'metal'), (.010, .10, ring), (.022, .10, ring), (.030, .085, 'metal2')], .004), cap='metal2')
    jewel(p, (X, y, .125), r, 6, squash, ring, .014)


def seat(p, w=.30, cap='metal2', rim='metal'):
    """The raised middle of the top rail; the emblem of the rank sits on it."""
    pts = mirror_outline([(0, .885), (w * .55, .905), (w, .955), (w * 1.22, 1.0), (w, 1.05), (w * .60, 1.10), (0, 1.14)])
    p.plate(pts, fillet([(0, -.06, 'metal2'), (0, .075, rim), (.014, .095, rim), (.030, .095, 'gold'), (.042, .078, cap)], .006), cap=cap)


def top_wings(rows, root=(.13, .99), role='metal', edge='gold', inlay='enamel2', h=.034):
    return twin(lambda p: [feather(p, root, a, l, w, c, z, role=role, edge=edge, inlay=inlay, h=h) for a, l, w, c, z in rows])


def name_plate(out, face='enamel', rim='metal', tail=.17, w=.40, first=1):
    """The plate at the foot of the card that carries the name of the rank."""
    if first:
        out.wear('plate', plain_plate(-1.0, .16, w, .080, .0), 0, first - 1)
    b = Part()
    banner(b, -1.0, .17, w, .083, .012, face=face, rim=rim, back='metal2', tail=tail, drop=-.02, depth=.05)
    out.wear('banner', b, first)


def along(p, draw, ys):
    for y in ys:
        for s in (1, -1):
            draw(p, HW * s - .012 * s, y, s)


# ---------------------------------------------------------------- the eight frames
def bronze():
    """Ship's fittings: riveted angles, rope around the uprights, small anchors, spear tips."""
    out = Kit()
    out.wear('rail', rail(groove='metal2'))
    out.wear('corner', four(lambda p: gusset(p, .26, cap='metal2')))
    p = Part()
    seat(p)
    out.wear('seat', p)
    nails = four(lambda p: studs(p, [(HW - .012, HH - .012), (HW - .17, HH - .004), (HW - .004, HH - .17)], .024, .105, 'gold'))
    out.wear('nails', nails, 0)
    p = Part()
    along(p, lambda q, x, y, s: studs(q, [(x, y)], .026, .06, 'gold'), [-.62, -.31, 0, .31, .62])
    out.wear('row', p, 1, 1)

    def coil(p):
        for y0 in (-.52, .52):
            for i in range(11):
                y = y0 + (i - 5) * .034
                pts = [(HW - .012 + .066 * math.cos(math.pi * t / 6), y + .030 * (t / 6 - .5) * 2, .010 + .085 * math.sin(math.pi * t / 6)) for t in range(7)]
                p.tube(pts, .021, 'rope', 7)
    out.wear('rope', twin(coil), 2)
    out.wear('wing', top_wings(fan(3, 18, -6, .42, .36, .064, .052, .10, -.02, .016)), 3)

    def anchor(p):
        m = T((HW - .012, 0, .09)) @ S(.92, 4)
        p.tube([(0, .19, 0), (0, -.17, 0)], .022, 'gold', 8, m=m)
        p.tube([(-.075, .115, 0), (.075, .115, 0)], .018, 'gold', 8, m=m)
        p.tube([(.038 * math.cos(a * math.pi / 6), .225 + .038 * math.sin(a * math.pi / 6), 0) for a in range(12)], .014, 'gold', 7, m=m, closed=True)
        p.tube([(-.125, -.055, 0), (-.085, -.135, 0), (0, -.175, 0), (.085, -.135, 0), (.125, -.055, 0)], lambda t: .024 - .012 * abs(t - .5) * 2, 'gold', 8, m=m)
    out.wear('anchor', twin(anchor), 3)
    out.wear('spears', four(lambda p: [spike(p, (HW + .02, HH + .02, .02), a, L, .042, ('gold', 'metal')) for a, L in ((45, .24), (12, .17), (78, .17))]), 4)
    out.wear('wing2', top_wings(fan(4, 30, 4, .54, .46, .070, .056, .08, -.10, .016)), 5)
    p = Part()
    for s in (1, -1):
        jewel(p, (.33 * s, 1.0, .12), .036, 6, 1, 'gold', .014)
    p = merged(p, four(lambda q: jewel(q, (HW - .012, HH - .012, .13), .046, 8, 1, 'gold', .016)))
    out.wear('stones', p, 5)
    name_plate(out)
    return out


def merged(a, b):
    merge(a, b)
    return a


def wheel(p, x, y, r=.105, z=.09):
    """A little ship's wheel."""
    m = T((x, y, z))
    p.lathe([(r * .80, 0), (r, .0), (r * 1.04, .018), (r, .036), (r * .80, .036), (r * .76, .018)], 36, 'metal', loop=True, m=m)
    ring_of(p, 0, 8, lambda q, i, a, mm: q.tube([(0, r * .22, .016), (0, r * 1.42, .016)], lambda t: .013 + .008 * math.exp(-((t - .86) / .12) ** 2), 'metal', 7, m=m @ mm))
    p.lathe(fillet([(r * .36, -.01), (r * .36, .036), (r * .22, .052), (0, .054)], .006), 20, 'gold', m=m)


def silver():
    """Blue-lined steel with a ship's wheel on every corner, wings and compass points."""
    out = Kit()
    out.wear('rail', rail(groove='metal2'))
    out.wear('corner', four(lambda p: gusset(p, .25, cap='metal2')))
    out.wear('wheel', four(lambda p: wheel(p, HW - .015, HH - .015)), 1)
    p = Part()
    seat(p, cap='enamel')
    out.wear('seat', p)
    out.wear('wing', top_wings(fan(3, 18, -6, .44, .38, .066, .054, .10, -.02, .016)), 2)
    out.wear('side', twin(lambda p: side_stone(p, 0, .046)), 3)
    p = Part()
    along(p, lambda q, x, y, s: q.star(4, .070, .024, .035, .01, 'gold', 'metal2', m=T((x, y, .062))), [-.45, .45])
    out.wear('rose', p, 2)
    out.wear('wing2', top_wings(fan(5, 30, 2, .58, .48, .072, .056, .08, -.10, .016)), 4)
    out.wear('points', four(lambda p: [spike(p, (HW - .01, HH - .01, .0), a, L, .042, ('gold', 'enamel2')) for a, L in ((45, .34), (14, .25), (76, .25))]), 4)
    p = twin(lambda q: [spike(q, (HW + .03, y, .0), a, L, .036, ('gold', 'enamel2')) for y, a, L in ((.0, 0, .17), (.12, 22, .13), (-.12, -22, .13))])
    out.wear('fins', merged(p, twin(lambda q: [feather(q, (.34, -1.0), a, .30, .050, -.14, -.02 - .012 * i, inlay='enamel2') for i, a in enumerate((-12, -30, -50))])), 5)
    name_plate(out)
    return out


def gold():
    """Red enamel and stars, laurel around the foot, wings and crossed cutlasses at the head."""
    out = Kit()
    out.wear('rail', rail(groove='gold'))
    out.wear('corner', four(lambda p: gusset(p, .28, cap='gold', tip=.02)))

    def starry(p):
        m = T((HW - .02, HH - .02, .105))
        p.lathe(fillet([(.112, -.03), (.120, .0), (.108, .020), (.092, .020), (.086, .006, 'enamel'), (0, .006, 'enamel')], .004), 30, 'gold', m=m)
        p.star(5, .088, .040, .045, .01, 'gold', 'metal2', m=m @ T((0, 0, .012)))
    out.wear('star', four(starry), 1)
    p = Part()
    seat(p, cap='enamel')
    out.wear('seat', p)
    out.wear('wing', top_wings(fan(4, 20, -8, .50, .40, .070, .056, .10, -.02, .016)), 2)

    def laurel(p):
        for i in range(8):
            y = -.80 + i * .125
            for s, k in ((1, 1.0), (-1, .86)):
                a = math.radians(90 - 36 * s)
                L = .150 * k * (1 - .05 * i)
                x0 = HW - .012
                p.blade([(x0 + math.cos(a) * L * q / 7, y + math.sin(a) * L * q / 7) for q in range(8)], lambda t: L * .27 * math.sin(math.pi * min(1, t * .95 + .05)) ** .8, lambda t: L * .27 * math.sin(math.pi * min(1, t * .95 + .05)) ** .8,
                        lambda t: .030 * (1 - .5 * t), lambda t: .01, role='leaf', base_z=.062 + .008 * s)
    out.wear('laurel', twin(laurel), 3)
    out.wear('side', twin(lambda p: side_stone(p, .42, .046)), 3)
    p = Part()
    for s in (1, -1):
        cutlass(p, (MIRROR if s < 0 else Matrix()) @ T((-.30, .86, -.10 - .03 * s)) @ R(-66) @ S(.62, 4), 1.5)
    out.wear('blades', p, 4)
    out.wear('wing2', top_wings(fan(6, 31, 0, .66, .52, .076, .058, .08, -.16, .015)), 5)
    p = Part()
    p.star(18, .325, .25, .04, .01, 'gold', 'metal2', m=T((0, 1.0, -.10)))
    p = merged(p, four(lambda q: [spike(q, (HW, HH, -.02), a, L, .040, ('gold', 'metal2')) for a, L in ((45, .33), (18, .26), (72, .26), (0, .20), (90, .20))]))
    out.wear('sun', p, 5)
    name_plate(out)
    return out


def ice_corner(rows, r=.052, roles=('gem_back', 'gem_dark')):
    return four(lambda p: [spike(p, (HW - .02 + dx, HH - .02 + dy, z), a, L, r * k, roles) for a, L, k, dx, dy, z in rows])


def platinum():
    """A frame that freezes over: more and longer ice with every step."""
    out = Kit()
    out.wear('rail', rail(groove='enamel2'))
    out.wear('corner', four(lambda p: gusset(p, .28, cap='enamel', tip=.03)))
    out.wear('stone', four(lambda p: jewel(p, (HW - .02, HH - .02, .13), .056, 6, 1, 'gold', .018)))
    out.wear('ice', ice_corner(((45, .30, 1.0, 0, 0, .0), (20, .22, .85, .0, -.04, .0), (70, .22, .85, -.04, .0, .0))), 1)
    p = Part()
    seat(p, cap='enamel')
    out.wear('seat', p)
    out.wear('wing', top_wings(fan(4, 20, -8, .52, .40, .070, .056, .10, -.02, .016)), 2)
    out.wear('side', twin(lambda p: side_stone(p, 0, .050)), 2)
    out.wear('ice2', ice_corner(((34, .30, .9, .05, -.10, -.03), (56, .30, .9, -.10, .05, -.03), (6, .19, .75, .02, -.18, -.01), (84, .19, .75, -.18, .02, -.01))), 3)
    out.wear('shard', twin(lambda p: [spike(p, (HW + .015, y, -.01), a, L, .040, ('gem_back', 'gem_dark')) for y, a, L in ((.10, 28, .20), (.0, 4, .24), (-.10, -22, .18), (.52, 24, .15), (-.52, -16, .15))]), 4)
    out.wear('crown', twin(lambda p: [spike(p, (x, 1.04, -.06), a, L, .046, ('gem_back', 'gem_dark')) for x, a, L in ((.22, 78, .25), (.32, 68, .23), (.42, 58, .20), (.51, 50, .16))]), 4)
    out.wear('wing2', top_wings(fan(6, 31, 0, .70, .54, .078, .060, .08, -.18, .015)), 5)
    p = twin(lambda q: [spike(q, (x, -1.02, -.02), a, L, .042, ('gem_back', 'gem_dark')) for x, a, L in ((.44, -74, .17), (.54, -62, .21))])
    out.wear('root', merged(p, ice_corner(((45, .46, .8, .0, .0, -.08),), .052, ('metal', 'enamel2'))), 5)
    name_plate(out)
    return out


def claw(p, path, r0, role='horn', n=26):
    pts = bezier(*path, n)
    p.tube(pts, lambda t: r0 * (1 - t) ** .75 + .003, role, 12)
    a, b = Vector(pts[3]), Vector(pts[4])
    q = Vector((0, 0, 1)).rotation_difference((b - a).normalized()).to_matrix().to_4x4()
    p.lathe([(r0 * .95, -.016), (r0 * 1.16, -.008), (r0 * 1.16, .008), (r0 * .95, .016)], 18, 'gold', m=T(a) @ q)


def diamond():
    """Obsidian and amethyst gripped by horns, with a storm of crystal at the top step."""
    out = Kit()
    out.wear('rail', rail('metal2', 'horn', 'enamel2', 'metal'))
    out.wear('corner', four(lambda p: gusset(p, .30, cap='enamel', rim='metal', tip=.03)))
    out.wear('stone', four(lambda p: jewel(p, (HW - .02, HH - .02, .135), .062, 8, 1, 'gold', .020)))
    p = Part()
    seat(p, cap='enamel', rim='gold')
    out.wear('seat', p)

    def claws(p):
        claw(p, ((HW - .02, HH - .30, .05), (HW + .16, HH - .22, .06), (HW + .16, HH + .02, .05), (HW + .06, HH + .15, .03)), .046)
        claw(p, ((HW - .30, HH - .02, .05), (HW - .22, HH + .14, .06), (HW - .04, HH + .17, .05), (HW + .10, HH + .10, .02)), .040)
    out.wear('claws', four(claws), 1)
    out.wear('horns', twin(lambda p: claw(p, ((.22, 1.02, .04), (.46, 1.00, .05), (.56, 1.12, .06), (.46, 1.30, .05)), .062)), 2)
    out.wear('side', twin(lambda p: side_stone(p, 0, .054)), 2)
    out.wear('wing', top_wings(fan(5, 26, -6, .62, .46, .076, .058, .09, -.08, .015), role='metal2', edge='metal'), 3)
    out.wear('thorn', twin(lambda p: [spike(p, (HW + .01, y, -.01), a, L, .040, ('gem_back', 'enamel2')) for y, a, L in ((.12, 30, .19), (-.12, -30, .19), (.50, 26, .16), (-.50, -26, .16))]), 4)
    out.wear('ice', ice_corner(((45, .40, 1.1, .0, .0, -.06), (24, .32, .9, .03, -.06, -.07), (66, .32, .9, -.06, .03, -.07)), .054, ('metal', 'gem_back')), 4)
    out.wear('storm', twin(lambda p: [spike(p, (x, 1.03, -.12), a, L, .054, ('metal', 'gem_back') if i % 2 == 0 else ('enamel2', 'gem_back')) for i, (x, a, L) in enumerate(((.20, 80, .26), (.28, 72, .24), (.36, 64, .24), (.44, 56, .20), (.52, 48, .19)))]), 5)
    out.wear('foot', twin(lambda p: claw(p, ((.50, -1.0, .04), (.52, -1.17, .05), (.36, -1.22, .05), (.24, -1.13, .04)), .048)), 5)
    name_plate(out, rim='gold')
    return out


def legend():
    """Crimson and gold on fire; laurel, rubies, wings and flames come with the stars."""
    out = Kit()
    out.wear('rail', rail(groove='enamel2', d0=-.040, d1=.070))
    out.wear('corner', four(lambda p: gusset(p, .32, cap='enamel', tip=.035)))
    out.wear('ruby', four(lambda p: jewel(p, (HW - .02, HH - .02, .135), .068, 8, 1, 'gold', .022)))
    p = Part()
    seat(p, .34, cap='enamel')
    out.wear('seat', p)
    out.wear('wing', top_wings(fan(6, 24, -10, .68, .48, .082, .062, .09, -.06, .015), (.14, .98)))
    out.wear('side', twin(lambda p: side_stone(p, 0, .058)))

    def tongues(rows, z=-.05):
        def draw(p):
            for x, y, a, L, w, sw in rows:
                flame(p, (x, y), a, L, w, sw, z, 'flame', 'flame2')
                flame(p, (x, y), a, L * .62, w * .55, sw, z + .025, 'flame2', 'flame')
        return draw
    X = HW - .01
    out.wear('fire', four(tongues(((X, HH, 48, .34, .058, .10), (X + .01, HH - .13, 28, .26, .048, -.09), (X - .13, HH + .01, 70, .26, .048, .09)))), 1)

    def laurel(p):
        for i in range(6):
            y = -.80 + i * .125
            for s in (1, -1):
                a = math.radians(90 - 38 * s)
                L = .160 * (1 - .05 * i)
                p.blade([(X + math.cos(a) * L * q / 7, y + math.sin(a) * L * q / 7) for q in range(8)], lambda t: L * .27 * math.sin(math.pi * min(1, t * .95 + .05)) ** .8, lambda t: L * .27 * math.sin(math.pi * min(1, t * .95 + .05)) ** .8,
                        lambda t: .030 * (1 - .5 * t), lambda t: .01, role='leaf', base_z=.066 + .008 * s)
    out.wear('laurel', twin(laurel), 2)
    out.wear('fire2', twin(tongues(((X + .02, .14, 38, .26, .050, .10), (X + .02, .0, 12, .28, .052, -.09), (X + .02, .30, 50, .22, .044, .09), (X + .02, .52, 44, .22, .044, -.09)))), 3)
    out.wear('wing2', top_wings(fan(7, 23, -6, .80, .64, .090, .068, .05, -.20, .014), (.12, .98)), 4)
    p = Part()
    p.star(24, .345, .27, .04, .01, 'gold', 'metal2', m=T((0, 1.0, -.10)))
    out.wear('sun', p, 5)
    out.wear('fire3', twin(tongues(((.22, 1.03, 80, .27, .056, .10), (.33, 1.03, 70, .26, .054, -.10), (.44, 1.03, 60, .24, .050, .10), (X + .02, -.18, -6, .24, .046, .10), (X + .02, -.40, 26, .22, .044, -.09)), -.12)), 5)
    name_plate(out, rim='gold', tail=.22, w=.42, first=0)
    return out


def world_king():
    """White wings, royal blue and a stone in the colour of every tier."""
    out = Kit()
    out.wear('rail', rail(groove='enamel2', d0=-.042, d1=.072))
    out.wear('corner', four(lambda p: gusset(p, .34, cap='enamel', tip=.04)))
    p = Part()
    seat(p, .36, cap='enamel')
    out.wear('seat', p)
    white = dict(role='feather', edge='gold', inlay='enamel2')
    out.wear('wing', top_wings(fan(6, 17, -14, .70, .52, .088, .066, .07, -.05, .015), (.14, .98), **white))
    out.wear('wing2', top_wings(fan(7, 21, -8, .84, .68, .094, .070, .05, -.20, .014), (.12, .98), **white))
    out.wear('cornerwing', four(lambda p: [feather(p, (HW - .06, HH - .06), a, L, .050, c, -.03 - .012 * i, **white) for i, (a, L, c) in enumerate(((45, .42, .0), (24, .36, .10), (66, .36, -.10), (6, .30, .14), (84, .30, -.14)))]))
    stones = Part()
    for i, (x, y) in enumerate(((-HW, .52), (-HW, .0), (-HW, -.52), (HW, .52), (HW, .0), (HW, -.52))):
        X = x - math.copysign(.012, x)
        stones.plate([(X + .080, y), (X, y + .17), (X - .080, y), (X, y - .17)], fillet([(0, -.05, 'metal2'), (0, .09, 'metal'), (.010, .105, 'gold'), (.024, .105, 'gold'), (.032, .09, 'metal2')], .004), cap='metal2')
        stones.lathe(fillet([(.050, -.02), (.072, .0), (.070, .02), (.056, .032), (.050, .02)], .005), 24, 'gold', m=T((X, y, .115)))
        stones.star(4, .056, .050, .050, .02, f'q{i}', f'q{i}', m=T((X, y, .12)))
    for sx in (1, -1):
        for sy in (1, -1):
            stones.lathe(fillet([(.058, -.02), (.082, .0), (.080, .02), (.064, .034), (.058, .02)], .005), 26, 'gold', m=T(((HW - .02) * sx, (HH - .02) * sy, .125)))
            stones.star(4, .066, .058, .055, .02, 'gem_back', 'gem_dark', m=T(((HW - .02) * sx, (HH - .02) * sy, .13)))
    out.wear('stones', stones)
    out.wear('sidewing', twin(lambda p: [feather(p, (HW + .01, y), a, L, .042, .12, -.03 - .012 * i, **white) for y in (.26, -.26) for i, (a, L) in enumerate(((62, .24), (38, .22), (14, .18)))]))
    p = Part()
    p.star(28, .350, .28, .04, .01, 'gold', 'metal2', m=T((0, 1.0, -.10)))
    out.wear('sun', p)
    out.wear('laurel', twin(lambda p: leafy_branch(p, 1, -80, -28, 1.10, 5, .20, .02, role='leaf')) if False else twin(lambda p: [feather(p, (.46, -1.0), a, .34, .054, -.14, -.02 - .012 * i, **white) for i, a in enumerate((-10, -28, -48))]))
    name_plate(out, rim='gold', tail=.24, w=.44, first=0)
    return out


def sea_god():
    """Breaking waves on the corners, pearls along the rails, coral, fins and a shell at the foot."""
    out = Kit()
    out.wear('rail', rail(groove='enamel2', d0=-.042, d1=.072))
    out.wear('corner', four(lambda p: gusset(p, .30, cap='enamel', tip=.02)))
    p = Part()
    seat(p, .36, cap='enamel')
    out.wear('seat', p)

    def surf(p):
        curl(p, T((HW + .02, HH + .03, .0)) @ R(-50), .165, 1.25, .080, 'wave', 'foam', .06)
        curl(p, T((HW + .05, HH - .24, -.02)) @ R(-96), .110, 1.2, .056, 'enamel2', 'foam', .05)
        curl(p, T((HW - .26, HH + .07, -.02)) @ R(-8), .110, 1.2, .056, 'enamel2', 'foam', .05)
        p.sphere(.056, 'pearl', 20, 12, m=T((HW - .02, HH - .02, .13)))
        p.lathe(fillet([(.050, -.02), (.076, .0), (.074, .02), (.060, .03), (.050, .02)], .005), 24, 'gold', m=T((HW - .02, HH - .02, .105)))
    out.wear('surf', four(surf))
    fins = fan(7, 21, -14, .84, .60, .100, .074, .06, -.10, .015)
    out.wear('wing', top_wings(fins, (.13, .98), 'enamel2', 'gold', 'wave'))
    p = Part()
    along(p, lambda q, x, y, s: q.sphere(.030, 'pearl', 14, 8, m=T((x, y, .068))), [i * .125 for i in range(-5, 6) if abs(i) > 1])
    out.wear('pearls', p)
    out.wear('side', twin(lambda p: side_stone(p, 0, .056)))

    def coral(p):
        for pts, r in ((((HW + .02, -.74, .04), (HW + .10, -.60, .06), (HW + .07, -.42, .06), (HW + .14, -.26, .05)), .030), (((HW + .10, -.60, .06), (HW + .19, -.54, .06), (HW + .21, -.44, .05)), .024), (((HW + .08, -.46, .06), (HW + .02, -.38, .07), (HW + .03, -.28, .07)), .022)):
            p.tube(K.catmull(pts, 6), lambda t, r=r: r * (1 - .4 * t), 'coral', 9)
            p.sphere(r * .8, 'coral', 10, 6, m=T(Vector(pts[-1])))
    out.wear('coral', twin(coral))
    p = Part()
    p.star(26, .350, .28, .04, .01, 'gold', 'metal2', m=T((0, 1.0, -.10)))
    scallop(p, T((0, -1.05, .02)) @ R(180), .20, 7, 150, 'shell', 'gold', .06)
    out.wear('sun', p)
    out.wear('foot', twin(lambda p: curl(p, T((.52, -1.06, .02)) @ R(150), .130, 1.25, .062, 'wave', 'foam', .05)))
    name_plate(out, rim='gold', tail=.22, w=.44, first=0)
    return out


TIERS = [bronze, silver, gold, platinum, diamond, legend, world_king, sea_god]


def render(i, steps, out, res, samples):
    K.reset()
    K.set_prefix(f'f{i}_')
    K.set_look(LOOKS[i])
    obs = []
    root = bpy.data.objects.new('root', None)
    bpy.context.scene.collection.objects.link(root)
    for n, (p, lo, hi) in TIERS[i]().items():
        p.transform(SHEAR)
        obs.append((p.finish(f'f{i}_{n}', root, weighted=n not in ('ice', 'ice2', 'shard', 'crown', 'storm', 'thorn', 'root')), lo, hi))
    wear = [Wear(bpy.data.materials[f'f{i}_{role}'], role, spec) for role, spec in LOOKS[i].items() if f'f{i}_{role}' in bpy.data.materials]
    cam = K.studio(res, samples, fov=24, dist=9, centre=(0, VIEW[2], 0), rim=RIMS[i][0], rim2=RIMS[i][1])
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = round(res * VIEW[0] / VIEW[1]), res
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = VIEW[1]
    K.aim(cam, (0, VIEW[2], 9), (0, VIEW[2], 0))
    card = bpy.data.lights.new('card', 'AREA')
    card.shape, card.size, card.size_y = 'RECTANGLE', 9, 5
    card.color = K._lin('#fff3e0')[:3]
    co = bpy.data.objects.new('card', card)
    sc.collection.objects.link(co)
    K.aim(co, (0, 2.6, 9.5), (0, 0, 0))
    lamps = [o.data for o in bpy.data.objects if o.type == 'LIGHT' and o is not co]
    energy = [l.energy for l in lamps]
    for s in steps:
        k = POLISH[i][min(s, len(POLISH[i]) - 1)]
        for w in wear:
            w.set(k, 1 + 1.6 * (s / TOP) ** 2 if i < 5 else 1.6)
        for o, lo, hi in obs:
            o.hide_render = not lo <= s <= hi
        for l, e in zip(lamps, energy):
            l.energy = e * (.75 + .45 * k)
        card.energy = 95 * (.6 + .55 * k)
        sc.render.filepath = os.path.join(out, f'f{i}s{s}.png')
        bpy.ops.render.render(write_still=True)
        print('RENDERED', i, s, flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--tier', type=int, nargs='*')
    ap.add_argument('--step', type=int, nargs='*')
    ap.add_argument('--res', type=int, default=948)
    ap.add_argument('--samples', type=int, default=40)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    for i in a.tier if a.tier else range(len(TIERS)):
        render(i, a.step if a.step else range(TOP + 1) if i < 6 else [TOP], a.out, a.res, a.samples)


main()
