"""Original sea lords for the 5v5 river: the Captain Kraken and the Tide Dragon.

    blender -b --python-use-system-env --python scripts/build_sea_lords.py -- OUT_DIR [kraken] [kraken2] [kraken3] [dragon] [dragon2]

Own designs: an octopus whose mantle has grown into a captain's hat, armed with an anchor and a stolen
mast; and a long horned dragon that rises from the river with a pearl in its claw. They are low and wide
because the match camera looks down at them.

They come back stronger as the match goes on: the kraken as an armoured warlord (kraken2) and at last as the
emperor of the deep with a golden ship's wheel behind its head (kraken3), the dragon as a winged storm king (dragon2).
"""
import math
import os
import sys

import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import creature_kit as K  # noqa: E402
from creature_kit import (TAU, Piece, Rig, add, along, body, cells, chain, cone, cut, ease, ell, fbm, flat, frames, hit, lathe, loft,  # noqa: E402
                          mirror, mirrored, mix, noise, placed, ramp, resample, rgb, ring, scales, sheet, smin, snap, step, sweep, unit)

ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGV[0] if ARGV else '/tmp'
WANT = ARGV[1:] or ['kraken', 'dragon']


def at(m, p):
    m = np.array(m)
    return np.asarray(p, float) @ m[:3, :3].T + m[:3, 3]


def turn(m, v):
    return np.asarray(v, float) @ np.array(m)[:3, :3].T


def ink(col, L, colour, deep=0.34, power=1.15, lines=0.55):
    """Occlusion as a coloured shadow, and dark strokes in the folds."""
    c = rgb(colour)
    ao = np.clip(L['ao'][..., 0], 0, 1) ** power
    col = mix(np.broadcast_to(c, col.shape) * 0.55 + col * 0.45 * 0.6, col, deep + (1 - deep) * ao)
    cav = L['cav'][..., 0]
    return mix(col, np.broadcast_to(c * 0.6, col.shape), step(0.52, 0.30, cav) * lines)


def regal(N, soft, fine):
    """Old gold: painted light from above, dark in the turns."""
    k = np.clip(.5 + .5 * (N @ unit((-.30, -.45, .84))) + (fine - .5) * .18 + (soft - .5) * .15, 0, 1)
    return ramp(k, (0, '#451702'), (.30, '#8f4406'), (.56, '#d57f0e'), (.80, '#f7b322'), (.94, '#ffd95a'), (1, '#fff3b0'))


# ================================================================== kraken
SKIN, ARM, SUCKER, TOOTH, EYE, BEAD, GOLD, IRON, WOOD, SAIL, SHELL, ROPE, MAW, TUSK, GEM, PLATE, REGAL = range(1, 18)

KRAKEN_LOOK = {
    1: dict(skin=[(0, '#2b1467'), (.22, '#3f1d92'), (.46, '#6b2fb4'), (.62, '#a93fb6'), (.76, '#ee6f96'), (.9, '#ffb59c'), (1, '#ffd9bd')],
            tips=[(0, '#7a2bb0'), (.5, '#cf49b4'), (1, '#ffc2a6')], blot='#1d0c4f', spot='#59e0f2', ring='#c08cff', stripe='#1f0d55', shine='#d9b6ff',
            rim=('#4a1fa0', '#8f3fc4'), rimtip='#ff8fae', face=('#c0489f', '#f07f9a'), lip=('#7d1f63', '#e0567f'), halo='#241055', bone='#cbb3ff',
            skull=('#cdb8ff', '#fff4ff'), crown=('#e08a1c', '#ffe36b'), wet='#dcbcff', scar='#ffb7c0', ink='#14083a', cloth='#8f1d33',
            sucker=('#d9577f', '#ffd9c2', '#ffe9d6', '#e2688b', '#8d2560'), bead=('#12b7d8', '#45ecff', '#e9ffff'),
            eye=[(0, '#fff6a8'), (.12, '#ffd93b'), (.24, '#ff9a1f'), (.31, '#e2401c'), (.335, '#3a0712'), (.36, '#3a0712'), (.40, '#ffe7d2'), (.62, '#ff9d9d'), (1, '#c24a6a')]),
    2: dict(skin=[(0, '#04163a'), (.22, '#073566'), (.46, '#0b6388'), (.60, '#13969f'), (.68, '#c9483f'), (.80, '#ff7048'), (.92, '#ffae72'), (1, '#ffdcae')],
            tips=[(0, '#0a5f7a'), (.5, '#1cc0bb'), (1, '#ffb98a')], blot='#020c24', spot='#9dfff2', ring='#22ecd9', stripe='#020c24', shine='#a8f7ff',
            rim=('#063a62', '#1294a4'), rimtip='#ff7048', face=('#0e6f90', '#35c2b8'), lip=('#3b0a1e', '#ff6a45'), halo='#020c24', bone='#9ff4ee',
            skull=('#bfeef0', '#f6ffff'), crown=('#c2200f', '#ff8a45'), wet='#b9fbff', scar='#ffd0b0', ink='#010a24', cloth='#0d3a5c',
            sucker=('#b8321f', '#ffd9b8', '#ffe9d6', '#e8613f', '#7a1a14'), bead=('#0a8f7a', '#2dffd0', '#eafff8'),
            eye=[(0, '#fcffe0'), (.12, '#eaff5a'), (.24, '#a8f01f'), (.31, '#2f9a1c'), (.335, '#04140a'), (.36, '#04140a'), (.40, '#ffa07a'), (.62, '#dd4a30'), (1, '#7a1520')]),
    3: dict(skin=[(0, '#0b0514'), (.22, '#1b0a2a'), (.46, '#3a0f3c'), (.60, '#66113a'), (.70, '#b01a30'), (.82, '#ee4a2c'), (.93, '#ffa23d'), (1, '#ffe48f')],
            tips=[(0, '#5a0f2c'), (.5, '#d8332a'), (1, '#ffd77f')], blot='#050108', spot='#ffe08a', ring='#ff7a2a', stripe='#050108', shine='#ffb0a0',
            rim=('#340a24', '#8f1626'), rimtip='#ffb530', face=('#4a0f30', '#a11c36'), lip=('#22030c', '#ffb530'), halo='#0a0208', bone='#ffcf5a',
            skull=('#ffe9a8', '#ffffff'), crown=('#e08a1c', '#ffe36b'), wet='#ffc4a8', scar='#ffd36a', ink='#0c0212', cloth='#8f1d33',
            sucker=('#8a2a0c', '#ffcf6a', '#fff0b8', '#e06a1f', '#5a1008'), bead=('#7a0216', '#f0082c', '#ff8a78'),
            eye=[(0, '#ffffff'), (.12, '#fff2a0'), (.24, '#ffc81f'), (.31, '#ff6210'), (.335, '#3a0505'), (.36, '#3a0505'), (.40, '#ff4a30'), (.62, '#8a0a12'), (1, '#2a0208')]),
}


def kraken(stage=1):
    look = KRAKEN_LOOK[stage]
    rig = Rig()
    tilt = Matrix.Translation((0, 0.1, 3.0)) @ Matrix.Rotation(math.radians(-30), 4, 'X')
    # x, y, z, radius, and where the suckers look
    A = [(1.0, -.9, 1.95, 1.0, 0, 0, -1), (2.6, -2.0, 1.15, .90, 0, 0, -1), (4.2, -2.9, 1.25, .78, 0, -.35, -.93),
         (5.4, -3.35, 2.45, .66, -.25, -.85, -.45), (5.75, -3.45, 4.1, .55, -.5, -.86, 0), (5.3, -3.8, 5.6, .46, -.5, -.75, -.42),
         (4.3, -4.5, 6.4, .44, -.25, -.35, -.9), (3.3, -5.2, 6.2, .36, .1, .25, -.96), (2.75, -5.5, 5.5, .22, .4, .8, -.45), (2.95, -5.2, 4.95, .07, .7, .7, .1)]
    B = [(1.3, -.1, 1.85, 1.0, 0, 0, -1), (3.1, -.5, 1.0, .9, 0, 0, -1), (5.0, -.5, .72, .76, 0, 0, -1), (6.7, -1.1, .62, .62, 0, 0, -1),
         (8.0, -2.3, .7, .5, 0, -.1, -1), (8.35, -3.7, 1.3, .41, 0, -.6, -.8), (7.95, -4.5, 2.3, .33, -.1, -1, -.1),
         (7.2, -4.45, 3.0, .24, -.2, -.5, .85), (6.65, -3.95, 2.9, .15, -.1, .3, .95), (6.55, -3.6, 2.5, .06, 0, .9, .3)]
    C = [(1.2, .9, 1.95, 1.0, 0, 0, -1), (2.9, 2.1, 1.1, .9, 0, 0, -1), (4.7, 3.0, 1.0, .76, .1, 0, -1), (6.2, 3.3, 1.9, .64, .55, -.5, -.66),
         (6.8, 3.1, 3.5, .53, .4, -.9, 0), (6.5, 2.9, 5.0, .43, .1, -.95, .3), (5.6, 2.7, 6.1, .35, -.3, -.7, .65), (4.5, 2.5, 6.4, .26, 0, -1, .1),
         (3.8, 2.3, 5.9, .16, .1, -1, 0), (4.0, 2.3, 5.3, .06, 0, -1, 0)]
    D = [(.6, 1.3, 1.9, 1.0, 0, 0, -1), (1.5, 3.0, 1.0, .88, 0, 0, -1), (2.2, 4.8, .66, .72, 0, 0, -1), (3.5, 6.2, .55, .56, 0, 0, -1),
         (5.1, 6.5, .52, .44, 0, 0, -1), (6.1, 5.7, .6, .34, 0, 0, -1), (5.9, 4.8, .95, .25, -.2, -.2, -.9), (5.2, 4.75, 1.25, .15, 0, 0, -1), (4.9, 5.1, 1.2, .06, 0, 0, -1)]
    arms = dict(A=A, B=B, C=C, D=D)

    rig.bone('root', (0, 0, 0), (0, 0, .8), None)
    rig.bone('body', (0, .2, 1.0), (0, .15, 2.8), 'root')
    rig.bone('head', at(tilt, (0, 0, -.2)), at(tilt, (0, .2, 1.4)), 'body')
    rig.bone('hood', at(tilt, (0, .3, 1.4)), at(tilt, (0, .6, 3.2)), 'head')
    rig.bone('tip', at(tilt, (0, .6, 3.2)), at(tilt, (0, 1.0, 6.0)), 'hood')
    for s, n in ((1, 'l'), (-1, 'r')):
        rig.bone('brim_' + n, at(tilt, (s * 1.4, .5, 2.3)), at(tilt, (s * 4.6, .25, 3.8)), 'hood')
    maw_c = np.array((0, -1.78, -1.05))
    grin = [(-1.26, -1.40, -.62, .09), (-.86, -1.72, -.90, .26), (0, -1.98, -1.12, .38), (.86, -1.72, -.90, .26), (1.26, -1.40, -.62, .09)]
    rig.bone('maw', at(tilt, maw_c + (0, .8, 0)), at(tilt, maw_c + (0, -.2, 0)), 'head', front=(0, 0, 1))
    chains = {}
    for key, rows in arms.items():
        for side, n in ((1, 'l'), (-1, 'r')):
            chains[key + n] = rig.chain(f'{key}{n}', rows if side > 0 else mirror(rows), 6, 'body')

    # ---- body: torso, head, hat-shaped hood, arm roots
    head = add(.55, ell((0, 0, 0), (1.95, 1.8, 1.75)), ell((0, -.85, -.35), (1.5, 1.2, 1.2)))
    hood = add(.5, chain([(0, .3, 1.1, 1.8), (0, .55, 2.5, 2.05), (0, .75, 3.9, 1.55), (0, .95, 5.1, .85), (0, 1.35, 6.05, .22)]),
               *[flat(chain([(s * .9, .55, 2.1, 1.5), (s * 2.6, .45, 2.35, 1.12), (s * 4.1, .3, 3.05, .62), (s * 5.15, .1, 4.15, .1)]), (0, .5, 0), (0, 1, .12), .34) for s in (1, -1)])
    brow = add(.12, *[chain([(s * .16, -1.78, .52, .27), (s * .95, -1.66, .98, .36), (s * 1.62, -1.15, 1.5, .3), (s * 2.0, -.55, 1.75, .16)]) for s in (1, -1)])
    bags = add(.12, *[chain([(s * .42, -1.98, -.28, .13), (s * .95, -1.86, -.44, .17), (s * 1.5, -1.4, -.12, .15)]) for s in (1, -1)])
    curve = K.dense(grin, 8)[::4]
    lips = chain([(x, y + .04, z, r + .17) for x, y, z, r in curve])
    head_all = add(.16, add(.7, head, hood), brow, bags, lips)
    slot = chain([(x, 0, z, r) for x, y, z, r in curve])

    def mouth(P):
        """The grin, cut straight through from the front."""
        return np.maximum(slot(P * (1, 0, 1)), P[:, 1] + 1.02)
    head_all = cut(.10, head_all, *[ell((s * .93, -1.72, .2), (.56, .5, .56)) for s in (1, -1)], mouth)
    roots = []
    for rows in arms.values():
        R, _, g = resample(rows, 60)
        R = R[:16:3]
        for m in (R, mirror(R)):
            roots.append(chain([(p[0], p[1], p[2], p[3] * k) for p, k in zip(m, (1.03, 1.04, 1.03, 1.0, .95, .86))]))
    torso = add(.9, ell((0, .25, 1.95), (2.05, 1.95, 1.4)), flat(ell((0, .3, 1.15), (3.2, 3.2, 1.6)), (0, 0, 1.0), (0, 0, 1), .36))
    skin = add(.42, add(.8, placed(head_all, tilt), torso), *roots)
    b = body(skin, (-6.2, -4.6, -.2), (6.2, 6.6, 9.4), .085, SKIN, 6400, line=.06)
    q = at(tilt.inverted(), b.P)
    ang = np.arctan2(b.P[:, 1] - .2, b.P[:, 0])
    region = np.where(q[:, 2] > 1.5, np.where(np.abs(q[:, 0]) > 1.9, np.where(q[:, 0] > 0, 1, 2), 3), 4)
    region = np.where((b.P[:, 2] < 2.3) & (np.hypot(b.P[:, 0], b.P[:, 1] - .2) > 2.05), 5 + np.floor((ang + math.pi) / TAU * 8).astype(int) % 8, region)
    b.charts = ([turn(tilt, d) for d in ((0, -1, .1), (0, 1, .1), (1, .2, 0), (-1, .2, 0))] + [(0, 0, 1), (0, 0, -1)], region)

    up = step(1.0, 2.6, q[:, 2] + .35 * np.abs(q[:, 0]))
    tip = step(3.0, 4.6, q[:, 2] - .3 * np.abs(q[:, 0]))
    fin = step(1.6, 3.2, np.abs(q[:, 0])) * step(1.2, 1.9, q[:, 2])
    neck = step(1.7, 3.2, b.P[:, 2] + .25 * b.P[:, 1] * 0 + .4 * (q[:, 2] > 1))
    gape = step(1.3, .85, np.hypot(q[:, 0] / 1.35, (q[:, 2] + 1.0) / .62)) * step(-.7, -1.15, q[:, 1])
    w = {'body': 1 - neck, 'head': neck * (1 - up), 'hood': neck * up * (1 - tip) * (1 - fin), 'tip': neck * up * tip * (1 - fin),
         'brim_l': neck * up * fin * (q[:, 0] > 0), 'brim_r': neck * up * fin * (q[:, 0] < 0)}
    b.w = {k: v * (1 - gape) for k, v in w.items()}
    b.w['maw'] = gape
    # Arm roots follow the first arm bone a little, so a raised arm does not tear away from the body.
    pull = {}
    for key, rows in arms.items():
        for side, n in ((1, 'l'), (-1, 'r')):
            R, _, _ = resample(rows if side > 0 else mirror(rows), 60)
            c = R[8:17, :3]
            d = np.min(np.linalg.norm(b.P[:, None] - c[None], axis=2), 1)
            pull[f'{key}{n}0'] = step(1.35, .8, d) * step(1.5, 2.6, np.linalg.norm(b.P[:, :2] - (0, .2), axis=1)) * (b.P[:, 2] < 2.4)
    total = np.minimum(1, sum(pull.values()))
    b.w = {k: v * (1 - total) for k, v in b.w.items()}
    b.w.update({k: v / np.maximum(1, sum(pull.values())) for k, v in pull.items()})
    pieces = [b]

    # ---- arms
    def section(g, a):
        w_ = np.minimum(a, TAU - a)
        # Slimmer at the root, so the arm leaves the body in one clean ring.
        return (1 - .17 * np.exp(-(w_ / .75) ** 2)) * (.88 + .12 * step(.02, .16, g))

    def arm(key, rows, rings, suck_from, every):
        n = chains[key + 'l']
        out = [sweep(rows, 11, rings, ARM, n, section, wide=1.06, tall=.96)]
        R, length, g = resample(rows, 240)
        C_, T, N, B_ = frames(R)
        u, k = suck_from, 0
        while u < .955:
            i = int(u * 239)
            r = R[i, 3]
            a = .40 * (1 if k % 2 else -1) * (1 if u < .85 else .6)
            d = math.cos(a) * N[i] * .96 + math.sin(a) * B_[i] * 1.06
            s = r * .36
            out.append(lathe([(s, -.12 * s), (s * 1.02, .34 * s), (s * .62, .44 * s), (s * .4, .12 * s), (0, .02 * s)], 7, SUCKER,
                             C_[i] + d * r * section(g[i], abs(a)), unit(d), line=0, w=None))
            out[-1].w = {b_: np.full(len(out[-1].P), float(w_[0])) for b_, w_ in along(np.array([u]), n).items()}
            u += r * every / length
            k += 1
        for u in np.linspace(.17, .86, 7):
            i = int(u * 239)
            r = R[i, 3]
            s = max(.055, r * .19)
            out.append(lathe([(0, -s * .3), (s, .02 * s), (s * .72, s * .62), (0, s * .85)], 6, BEAD, C_[i] - N[i] * r * .95, -N[i], line=0, glow=True))
            out[-1].w = {b_: np.full(len(out[-1].P), float(w_[0])) for b_, w_ in along(np.array([u]), n).items()}
        return out

    swap = lambda name: name.replace('l', 'r', 1) if name[0] in 'ABCD' else name.replace('_l', '_r')
    small = {SUCKER: [], BEAD: []}
    halves = []
    for key, rings, start, every in (('A', 26, .16, .98), ('B', 25, .52, 1.0), ('C', 26, .22, 1.05), ('D', 22, .70, 1.1)):
        halves.append(arm(key, arms[key], rings, start, every))
        for p in halves[-1]:
            if p.pid in small:
                small[p.pid].append(p)
    for v in small.values():
        K.same_patch(v)
    for half in halves:
        pieces += half + [mirrored(p, swap) for p in half]

    # ---- stolen gold on the striking arms
    for u, wd, key in ((.40, .26, 'A'), (.455, .12, 'A')) + (((.36, .30, 'B'), (.43, .13, 'B'), (.40, .28, 'C'), (.465, .12, 'C')) if stage == 3 else ()):
        for side, n in ((1, 'l'), (-1, 'r')):
            R, _, g = resample(arms[key] if side > 0 else mirror(arms[key]), 240)
            C_, T, N, B_ = frames(R)
            i = int(u * 239)
            r = R[i, 3] * 1.04
            band = lathe([(r * .9, -wd), (r * 1.1, -wd), (r * 1.2, -wd * .55), (r * 1.13, 0), (r * 1.2, wd * .55), (r * 1.1, wd), (r * .9, wd)], 12, GOLD, C_[i], T[i], line=.045)
            band.w = {b_: np.full(len(band.P), float(w_[0])) for b_, w_ in along(np.array([u]), chains[key + n]).items()}
            pieces.append(band)

    # ---- eyes: u runs from the back of the ball (0) to the pupil (1)
    for s in (1, -1):
        c, gaze = np.array((s * .93, -1.5, .2)), unit((s * .30, -.92, .30))
        r = .6
        ball = lathe([(r * math.sin(t), -r * math.cos(t)) if 0 < t < math.pi else (0, -r * math.cos(t)) for t in np.linspace(0, math.pi, 12)], 18, EYE, at(tilt, c), turn(tilt, gaze), up=turn(tilt, (0, 0, 1)), glow=True, line=0)
        pieces.append(ball.bind('head'))
    # ---- teeth around the maw
    teeth = []
    line_ = np.array(K.dense(grin, 40))
    for row, n in ((1, 11), (-1, 10)):
        for i in range(n):
            x = (i - (n - 1) / 2) / ((n - 1) / 2) * (1.05 if row > 0 else .93)
            m = line_[np.argmin(np.abs(line_[:, 0] - x))]
            fang = (1.75 if abs(abs(x) - .42) < .12 else 1.0) if row > 0 else (1.35 if abs(abs(x) - .62) < .11 else .85)
            fang *= .55 + .45 * (1 - (x / 1.2) ** 2)
            o = m[:3] + (0, .10, row * m[3] * .98)
            d = unit((-x * .10, -.20, -row))
            t = lathe([(.115, -.07), (.10, .09 * fang), (.055, .27 * fang), (0, .40 * fang)], 6, TOOTH, at(tilt, o), turn(tilt, d), line=.022)
            teeth.append(t.bind('maw'))
    pieces += K.same_patch(teeth)
    # ---- barnacles and a broken harpoon on the hood
    hx = placed(head_all, tilt)
    rnd = np.random.default_rng(5)
    shells = []
    for i in range(13):
        o = (rnd.uniform(-1.5, 1.5), .6, rnd.uniform(1.6, 4.6))
        d = unit((rnd.uniform(-1, 1), rnd.uniform(.2, 1), rnd.uniform(-.2, .8)))
        p = hit(hx, at(tilt, o), turn(tilt, d))
        r = rnd.uniform(.12, .27)
        n = K.grad(hx, p[None])[0]
        shells.append(lathe([(r * 1.25, -.08), (r * .95, r * .7), (r * .62, r * 1.05), (r * .42, r * .9), (0, r * .35)], 7, SHELL, p, n, line=.03).bind('hood'))
    pieces += K.same_patch(shells)
    p = hit(hx, at(tilt, (-.7, .5, 3.0)), turn(tilt, (-.65, -.35, .6)))
    d = unit(turn(tilt, (-.75, -.15, .72)))
    e = p + d * 2.1
    pieces.append(sweep([(*(p - d * .3), .075, 0, 0, 1.0), (*(p + d * .9), .075, 0, 0, 1), (*e, .07, 0, 0, 1)], 7, 5, WOOD, None, line=.035).bind('hood'))
    pieces.append(lathe([(.10, 0), (.12, .10), (.10, .2)], 8, IRON, p + d * .05, d, line=.03).bind('hood'))

    # ---- anchor, hanging from the left striking arm
    tipA = np.array(A[-2][:3]) + (0, 0, -.1)
    top = tipA + (.1, .1, -1.0)
    ax = np.array((0.0, 0.0, -1.0))
    sx, sy = np.array((1.0, 0, 0)), np.array((0, 1.0, 0))
    iron = []
    iron.append(sweep([(*(top - ax * 0), .16, 0, 1, 0), (*(top + ax * 1.6), .19, 0, 1, 0), (*(top + ax * 3.1), .24, 0, 1, 0)], 8, 6, IRON, cap0=True, line=.05))
    iron.append(sweep([(*(top + ax * .42 - sy * 1.05), .11, 0, 0, 1), (*(top + ax * .42), .15, 0, 0, 1), (*(top + ax * .42 + sy * 1.05), .11, 0, 0, 1)], 7, 7, WOOD, cap0=True, line=.045))
    bow = [(*(top + ax * z + sx * x), r, 0, 1, 0) for x, z, r in ((-1.45, 1.95, .10), (-1.2, 2.6, .17), (-.65, 3.05, .22), (0, 3.22, .25), (.65, 3.05, .22), (1.2, 2.6, .17), (1.45, 1.95, .10))]
    iron.append(sweep(bow, 8, 17, IRON, cap0=True, line=.05))
    for s in (1, -1):
        o = top + ax * 2.25 + sx * s * 1.42
        P = np.array([o + ax * -.95 + sx * s * .02, o + ax * .30 + sy * .5 - sx * s * .18, o + ax * .30 - sy * .5 - sx * s * .18, o + ax * .1 + sx * s * .2, o + ax * .1 - sx * s * .28])
        F = [(0, 1, 3), (0, 3, 2), (0, 4, 1), (0, 2, 4), (1, 4, 3), (2, 3, 4)]
        iron.append(K.outward(Piece(P, F, IRON, line=.045)))
    a = np.linspace(0, TAU, 15)
    iron.append(sweep([(*(top - ax * .30 + sx * math.cos(t) * .30 + ax * math.sin(t) * -.30), .075, 0, 1, 0) for t in a], 6, 15, IRON, cap1=False, line=.035))
    n = 4
    for i in range(n):
        o = tipA + (top - ax * .5 - tipA) * ((i + .3) / n)
        x_, y_ = (sx, ax) if i % 2 else (sy, ax)
        iron.append(sweep([(*(o + x_ * math.cos(t) * .13 + y_ * math.sin(t) * .20), .05, *(np.cross(x_, y_))) for t in a[::2]], 5, 9, IRON, cap1=False, line=.03))
    pieces += [p.bind('Al5') for p in iron]
    if stage > 1:  # one for each striking arm
        pieces += [mirrored(p, swap) for p in iron]

    # ---- a stolen mast with its torn sail, in the right back arm
    foot, crown = np.array((-6.15, 2.2, 1.0)), np.array((-5.35, 2.75, 8.0))
    m_ = unit(crown - foot)
    side = unit(np.cross(m_, (0, 1, 0)))
    front = np.cross(side, m_)
    front = front if front[1] < 0 else -front
    wood = [sweep([(*foot, .13, 0, 1, 0), (*(foot + m_ * 3.4), .17, 0, 1, 0), (*crown, .10, 0, 1, 0)], 8, 8, WOOD, cap0=True, line=.045)]
    yard = foot + m_ * 6.35 + front * .2
    wood.append(sweep([(*(yard - side * 2.25), .07, 0, 0, 1), (*yard, .12, 0, 0, 1), (*(yard + side * 2.05), .07, 0, 0, 1)], 7, 9, WOOD, cap0=True, line=.04))
    wood.append(lathe([(.16, -.5), (.40, -.42), (.52, .05), (.50, .12), (.42, .02), (0, -.30)], 10, WOOD, foot + m_ * 6.95, m_, line=.04))
    nx, nz = 13, 9
    grid = np.zeros((nz, nx, 3))
    for i in range(nz):
        for j in range(nx):
            x, z = j / (nx - 1) * 2 - 1, i / (nz - 1)
            rag = .22 * math.sin(j * 2.3) + .16 * math.sin(j * 5.1 + 1)
            grid[i, j] = yard + side * x * 1.95 * (1 - .10 * z) - m_ * (.10 + 2.75 * z * (1 + rag * (i == nz - 1))) + front * (.12 + .62 * math.sin(math.pi * min(1, z * 1.05)) * (1 - .45 * x * x))
    holes = {(6, 1), (7, 1), (7, 9), (6, 9), (6, 10), (7, 5), (3, 11), (7, 11)}
    V = np.concatenate([grid.reshape(-1, 3), grid.reshape(-1, 3) - front * .05])
    F, ua = [], []
    for i in range(nz - 1):
        for j in range(nx - 1):
            if (i, j) in holes:
                continue
            q_ = [i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j]
            t = [(i / (nz - 1), j / (nx - 1)), (i / (nz - 1), (j + 1) / (nx - 1)), ((i + 1) / (nz - 1), (j + 1) / (nx - 1)), ((i + 1) / (nz - 1), j / (nx - 1))]
            F += [q_, [v + nx * nz for v in q_[::-1]]]
            ua += [t, t[::-1]]
    sail = Piece(V, F, SAIL, ua, line=0)
    e = [V[F[0][k]] for k in range(3)]
    if np.cross(e[1] - e[0], e[2] - e[0]) @ front < 0:
        sail.F, sail.ua = [f[::-1] for f in sail.F], [f[::-1] for f in sail.ua]
    wood.append(sail)
    if stage < 3:
        pieces += [p.bind('Cr3') for p in wood]

    # ---- what it has grown and taken by the time it comes back
    onto = lambda rows: [(*at(tilt, p_[:3]), p_[3], *turn(tilt, p_[4:])) for p_ in rows]
    same = lambda b_: b_
    ball = lambda r, n=7: [(r * math.sin(t), -r * math.cos(t)) if 0 < t < math.pi else (0, -r * math.cos(t)) for t in np.linspace(0, math.pi, n)]
    if stage > 1:
        grow = 1.0 if stage == 2 else 1.16
        face_ = (0, -1, 0)
        horn = sweep(onto([(1.15, -.35, 1.70, .50 * grow, *face_), (2.05, -1.00, 2.00, .47 * grow, *face_), (3.0, -1.45, 2.85, .39 * grow, *face_), (3.55, -1.50, 4.05, .28 * grow, *face_),
                          (3.5, -1.2, 5.25 * grow, .15 * grow, *face_), (3.2, -.9, 6.1 * grow, .015, *face_)]), 9, 22, TUSK, line=.055).bind('hood')
        pieces += [horn, mirrored(horn, same)]
        # a plate over the brows with a glowing stone
        pieces.append(sweep(onto([(-1.95, -.70, 1.72, .26, -1, -.5, .1), (-1.05, -1.50, 1.36, .36, -.5, -1, .1), (0, -1.86, 1.16, .46, 0, -1, .1), (1.05, -1.50, 1.36, .36, .5, -1, .1),
                                  (1.95, -.70, 1.72, .26, 1, -.5, .1)]), 9, 19, PLATE, wide=1.0, tall=.42, cap0=True, line=.045).bind('head'))
        pieces.append(lathe([(.34, -.10), (.33, .06), (.20, .22), (0, .28)], 8, GEM, at(tilt, (0, -1.98, 1.16)), turn(tilt, (0, -1, .12)), glow=True, line=0).bind('head'))
        # spikes along the backs of the arms
        spikes = []
        for key, us in (('A', np.linspace(.22, .78, 6)), ('B', np.linspace(.24, .80, 6)), ('C', np.linspace(.24, .78, 6)), ('D', np.linspace(.26, .70, 4))):
            R, _, _ = resample(arms[key], 240)
            C_, T, N, B_ = frames(R)
            for u in us:
                i = int(u * 239)
                r = R[i, 3]
                k = r * (1.0 if stage == 2 else 1.2)
                sp = lathe([(k * .40, -.10), (k * .34, k * .22), (k * .16, k * .85), (0, k * 1.45)], 6, PLATE, C_[i] - N[i] * r * .90, unit(-N[i] - T[i] * .30), line=.03)
                sp.w = {b_: np.full(len(sp.P), float(w_[0])) for b_, w_ in along(np.array([u]), chains[key + 'l']).items()}
                spikes.append(sp)
        K.same_patch(spikes)
        pieces += spikes + [mirrored(p_, swap) for p_ in spikes]
    if stage == 3:
        up = unit((0, .10, 1))
        mid = np.array((0, .74, 3.62))
        pieces.append(lathe([(1.66, -.34), (1.94, -.34), (2.06, -.20), (1.94, -.06), (1.94, .30), (2.06, .44), (1.94, .58), (1.66, .58)], 30, REGAL, at(tilt, mid), turn(tilt, up), line=.05).bind('hood'))
        gold, stones, tops = [], [], []
        for i in range(10):
            t = TAU * i / 10 - math.pi / 2
            o = np.array((math.cos(t), math.sin(t), 0))
            tall = 1.75 if i % 2 == 0 else 1.05
            d = unit(o * .30 + up)
            foot_ = mid + o * 1.93 + up * .42
            gold.append(lathe([(.40, -.05), (.33, .25), (.17, tall * .62), (0, tall)], 4, REGAL, at(tilt, foot_), turn(tilt, d), up=turn(tilt, o), line=.035).bind('hood'))
            tops.append(lathe(ball(.17 if i % 2 == 0 else .12), 8, GEM, at(tilt, foot_ + d * (tall + .05)), turn(tilt, d), glow=True, line=0).bind('hood'))
            stones.append(lathe([(.21, -.05), (.20, .06), (.12, .17), (0, .20)], 7, GEM, at(tilt, mid + o * 1.93 + up * .12), turn(tilt, o), glow=True, line=0).bind('hood'))
        pieces += K.same_patch(gold) + K.same_patch(tops) + K.same_patch(stones)
        # the helm of a sunken flagship stands behind its head
        hub, look_ = np.array((0, 2.35, 3.75)), (0, -1, 0)
        spin = lambda t, r_: hub + np.array((math.cos(t) * r_, 0, math.sin(t) * r_))
        for r_, thick in ((4.35, .30), (3.05, .17)):
            pieces.append(sweep(onto([(*spin(TAU * i / 36, r_), thick, *look_) for i in range(37)]), 8, 49, REGAL, cap1=False, line=.05).bind('head'))
        spokes, lamps = [], []
        for i in range(10):
            t = TAU * (i + .5) / 10
            spokes.append(sweep(onto([(*spin(t, r_), w_, *look_) for r_, w_ in ((1.5, .17), (3.0, .15), (4.0, .20), (4.75, .15), (5.05, .24), (5.65, .22), (6.0, .04))]), 7, 13, REGAL, line=.04).bind('head'))
            lamps.append(lathe([(.33, -.06), (.31, .10), (.17, .26), (0, .31)], 8, GEM, at(tilt, spin(t, 4.35) + np.array((0, -.26, 0))), turn(tilt, look_), glow=True, line=0).bind('head'))
        pieces += K.same_patch(spokes) + K.same_patch(lamps)
        # a trident instead of the mast
        rod = [sweep([(*foot, .15, 0, 1, 0), (*(foot + m_ * 3.4), .15, 0, 1, 0), (*(crown - m_ * .6), .15, 0, 1, 0)], 8, 6, REGAL, cap0=True, line=.045)]
        neck_ = crown - m_ * .6
        rod.append(lathe([(.16, -.40), (.34, -.28), (.24, -.05), (.40, .16), (.18, .34)], 10, REGAL, neck_, m_, line=.04))
        for k_ in (-1, 0, 1):
            high = 3.0 if k_ == 0 else 2.35
            rod.append(sweep([(*(neck_ + side * k_ * .1), .15, *front), (*(neck_ + m_ * .35 + side * k_ * 1.0), .17, *front), (*(neck_ + m_ * 1.2 + side * k_ * 1.15), .19, *front),
                              (*(neck_ + m_ * (high - .75) + side * k_ * 1.0), .30, *front), (*(neck_ + m_ * high + side * k_ * .9), .02, *front)], 7, 14, REGAL, wide=1.0, tall=.62, line=.045))
        rod.append(lathe(ball(.36, 9), 10, GEM, neck_ + m_ * .42 + front * .12, front, glow=True, line=0))
        pieces += [p_.bind('Cr3') for p_ in rod]

    # ---------------------------------------------------------------- paint
    inv = np.array(tilt.inverted())

    def paint(L):
        pid = np.round(L['co'][..., 2] * 64).astype(int)
        u, a = L['co'][..., 0], L['co'][..., 1]
        P, N = L['pos'], L['nrm']
        q = P @ inv[:3, :3].T + inv[:3, 3]
        nl = N @ inv[:3, :3].T
        out = np.full(P.shape, .5)
        soft = fbm(P, .9, 3, 1)
        fine = fbm(P, 4.5, 2, 5)
        d1, d2, val = cells(P * (1, 1, 1), .92, 3)
        molten = np.zeros(P.shape[:-1])

        def hide(t, tips, blotch=1.0):
            """t: 0 on the back .. 1 on the belly."""
            c = ramp(t + (soft - .5) * .16, *look['skin'])
            c = mix(c, ramp(t, *look['tips']), tips)
            back = step(.62, .40, t) * blotch
            if stage == 3:  # black hide that has cracked open over molten gold
                gap = d2 - d1 + (fine - .5) * .05
                hot = step(.66, .44, t) * blotch * step(.40, .60, soft + .10 * val)
                crack = step(.070, .030, gap) * hot
                c = mix(c, rgb('#a01c10'), step(.20, .05, gap) * hot * .85)
                c = mix(c, ramp(gap, (.0, '#ffe27a'), (.028, '#ff9a1c'), (.065, '#f0480c')), crack)
                np.maximum(molten, crack * .92, out=molten)
                return c
            ringed = step(.055, .02, np.abs(d1 - .30 - .08 * val)) * (val > .42) * back
            c = mix(c, rgb(look['blot']), step(.40, .34, d1 - .08 * val) * (val > .42) * back * .55)
            c = mix(c, rgb(look['spot']), step(.16, .10, d1) * (val > .42) * back * .85)
            return mix(c, rgb(look['ring']), ringed * .9)

        m = pid == ARM
        t = 1 - np.abs(a - .5) * 2
        t = 1 - t  # 0 on the back ridge, 1 on the sucker side
        arm_ = hide(t, step(.72, 1.0, u) * .8)
        stripe = step(.62, .70, np.sin(u * 62 + 2.5 * np.abs(a - .5) * TAU + (soft - .5) * 2)) * step(.46, .30, t)
        arm_ = mix(arm_, rgb(look['stripe']), stripe * (.55 if stage < 3 else 0))
        shine = step(.020, .008, np.abs(np.abs(a - .5) - .125)) * step(.42, .56, noise(P, .8, 4)) * (a < .5)
        arm_ = mix(arm_, rgb(look['shine']), shine * .8)
        out[m] = arm_[m]
        hot_arm = molten * m
        molten[:] = 0

        m = pid == SKIN
        under = np.arccos(np.clip(N[..., 2], -1, 1)) / math.pi
        lean = np.arccos(np.clip(nl @ unit((0, .55, .83)), -1, 1)) / math.pi
        k = step(2.2, 3.4, P[..., 2])
        t = under * (1 - k) + (lean * .92) * k
        sk = hide(t, np.zeros_like(t))
        # the hat: a paler, scalloped brim
        x = np.abs(q[..., 0])
        rim = step(2.0, 4.6, x) * k
        rays = .5 + .5 * np.sin(np.arctan2(q[..., 2] - 1.2, x + .2) * 34)
        sk = mix(sk, ramp(rays, (0, look['rim'][0]), (1, look['rim'][1])), rim * .55)
        sk = mix(sk, rgb(look['rimtip']), step(4.2, 5.2, x) * k * .8)
        # face: warmer, with war paint under the eyes
        face = step(-1.15, -1.75, q[..., 1]) * step(1.3, .3, np.abs(q[..., 2] + .35)) * k
        sk = mix(sk, ramp(soft, (.3, look['face'][0]), (.7, look['face'][1])), face * .62)
        # mouth: distance to the grin, minus its opening
        near = np.full(q.shape[:-1], 9.0)
        for x_, y_, z_, r_ in K.dense(grin, 7):
            near = np.minimum(near, np.hypot(np.hypot(q[..., 0] - x_, q[..., 2] - z_), .6 * (q[..., 1] - y_)) - r_)
        lip = (q[..., 1] < -.95) * k
        sk = mix(sk, rgb(look['lip'][0]), step(.34, .18, near) * lip * .75)
        sk = mix(sk, rgb(look['lip'][1]), step(.20, .10, near) * step(-.02, .04, near) * lip * .85)
        sk = mix(sk, ramp(-q[..., 1], (.6, '#1a0416'), (1.6, '#5c0d33'), (1.95, '#a32350')), step(.03, -.05, near) * lip)
        # own flag on the hat: a skull with two crossed tentacles behind it
        X, Z = q[..., 0], q[..., 2] - 2.55
        on = step(-.12, -.42, nl[..., 1]) * k * (q[..., 2] > 1.4)
        sk_ = np.hypot(X / .74, (Z - .22) / .66) < 1
        jaw = (np.abs(X) < .40 - .10 * (Z < -.55)) & (Z < -.1) & (Z > -.74)
        bone = np.zeros_like(X, bool)
        for s in (1, -1):
            tt = s * X * .80 + (Z + .05) * .60
            nn = -s * X * .60 + (Z + .05) * .80 + .10 * np.sin(tt * 3.6)
            bone |= (np.abs(nn) < .17 - .055 * np.abs(tt)) & (np.abs(tt) < 1.62)
        socket = (np.hypot((np.abs(X) - .30) / .20, (Z - .14) / .23) < 1) | ((np.abs(X) < .06) & (Z < -.12) & (Z > -.28)) | ((np.abs(np.abs(X) - .13) < .025) & (Z < -.46)) | ((np.abs(X) < .02) & (Z < -.46))
        halo = np.hypot(X / .86, (Z - .20) / .78) < 1
        crown = (np.abs(X) < .46) & (Z > .84) & (Z < 1.02 + .30 * np.abs(((X + .46) / .3067) % 1 - .5) * 2)
        if stage == 3:  # the real crown sits above it
            crown = crown & False
        sk = mix(sk, rgb(look['halo']), (halo | False) * on * .75)
        sk = mix(sk, rgb(look['bone']), bone * ~halo * on * .92)
        sk = mix(sk, ramp(Z, (-.7, look['skull'][0]), (.7, look['skull'][1])), (sk_ | jaw) * on * .96)
        sk = mix(sk, rgb(look['halo']), socket * (sk_ | jaw) * on)
        sk = mix(sk, ramp(Z, (.84, look['crown'][0]), (1.25, look['crown'][1])), crown * on)
        molten *= m * (1 - np.clip((halo | sk_ | jaw | bone) * on + step(.30, .16, near) * lip, 0, 1))
        # painted highlight on the wet hood
        h = nl @ unit((-.45, -.35, .82))
        sk = mix(sk, rgb(look['wet']), step(.90, .915, h) * step(.955, .94, h) * k * (q[..., 2] > 1.2) * step(.40, .5, noise(P, .9, 8)) * .75)
        scar = step(.05, .02, np.abs((q[..., 0] - .95) * .8 + (q[..., 2] - .6) * .35)) * step(1.9, 1.5, q[..., 2]) * (q[..., 2] > -.7) * (q[..., 1] < -.6) * k
        sk = mix(sk, rgb(look['scar']), scar * .9)
        out[m] = sk[m]

        m = pid == SUCKER
        out[m] = ramp(u, *zip((0, .3, .55, .75, 1), look['sucker']))[m]
        m = pid == TOOTH
        out[m] = ramp(u, (0, '#b9835c'), (.35, '#f3e2c0'), (1, '#fffdf2'))[m]
        m = pid == BEAD
        out[m] = ramp(u, *zip((0, .5, 1), look['bead']))[m]
        m = pid == EYE
        r = 1 - u
        ex, ez = r * np.cos(a * TAU), r * np.sin(a * TAU)
        eye = ramp(r, *look['eye'])
        spokes = .5 + .5 * np.sin(a * TAU * 22)
        eye = mix(eye, eye * .72, spokes * step(.31, .27, r) * step(.05, .12, r))
        eye = mix(eye, rgb('#2a0410'), step(1.12, .92, (ex / .235) ** 2 + (ez / .062) ** 2))
        eye = mix(eye, rgb('#ffffff'), step(1.2, .8, ((ex - .12) / .055) ** 2 + ((ez + .09) / .042) ** 2))
        out[m] = eye[m]
        m = pid == GOLD
        out[m] = ramp(np.abs(((u * 6) % 1) - .5) * 2 + (soft - .5) * .3, (0, '#8a4d0c'), (.45, '#e3a126'), (.8, '#ffd960'), (1, '#fff3b8'))[m]
        m = pid == IRON
        rust = step(.50, .66, fbm(P, 2.2, 3, 12))
        out[m] = mix(ramp(fine, (.25, '#39455c'), (.6, '#67778f'), (.85, '#9fb2c6')), ramp(fine, (.2, '#7c3517'), (.8, '#cf6f30')), rust * .8)[m]
        if stage == 3:
            out[m] = regal(N, soft, fine)[m]
        m = pid == WOOD
        grain = .5 + .5 * np.sin(a * TAU * 5 + noise(P * (3, 3, .7), 1.4, 2) * 9)
        out[m] = ramp(grain * .55 + soft * .45, (.15, '#4b2614'), (.5, '#8a4c25'), (.85, '#c07d43'))[m]
        m = pid == SAIL
        x_, z_ = (a - .5) * 2, u
        cloth = ramp(soft * .7 + .3 * fine, (.25, '#b9a583'), (.6, '#e9dcbb'), (.85, '#fbf4dc'))
        cloth = mix(cloth, rgb(look['cloth']), ((np.floor((x_ + 1) * 4.5) % 2) == 0) * .86)
        cloth = mix(cloth, rgb('#5c4630'), step(.84, 1.0, z_) * .55 + step(.05, .0, z_) * .5)
        out[m] = cloth[m]
        m = pid == SHELL
        rib = .5 + .5 * np.sin(a * TAU * 7)
        out[m] = mix(ramp(u, (0, '#8e8aa8'), (.45, '#e9e2ea'), (.7, '#fff6ea'), (.82, '#6b5a7a'), (1, '#2b1c40')), rgb('#a79fc0'), rib * .35 * (u < .6))[m]
        m = pid == TUSK
        groove = .5 + .5 * np.sin(u * 74)
        if stage == 2:
            tusk = ramp(u + (soft - .5) * .1, (0, '#2c1812'), (.25, '#7d4a22'), (.6, '#e2ac4c'), (1, '#fff3cc'))
        else:
            tusk = ramp(u + (soft - .5) * .1, (0, '#1a0610'), (.30, '#5e1018'), (.62, '#ff7a1c'), (.85, '#ffd24a'), (1, '#fffbe0'))
        out[m] = mix(tusk, tusk * .45, step(.72, .9, groove) * step(.85, .5, u) * .8)[m]
        m = pid == PLATE
        if stage == 2:
            steel = ramp(np.clip(.5 + .5 * (N @ unit((-.3, -.4, .85))) + (fine - .5) * .35, 0, 1), (0, '#0e1626'), (.45, '#2c3f58'), (.78, '#61809c'), (.94, '#a9c6d8'), (1, '#e6f4fa'))
            out[m] = steel[m]
        else:
            out[m] = regal(N, soft, fine)[m]
        m = pid == REGAL
        out[m] = regal(N, soft, fine)[m]
        m = pid == GEM
        cut = np.clip(.5 + .5 * (N @ unit((-.35, -.45, .82))) + (u - .5) * .25, 0, 1)
        stone = ((0, '#052f42'), (.42, '#0a94a4'), (.72, '#38ead8'), (.92, '#c9fff4'), (1, '#ffffff')) if stage == 2 else \
            ((0, '#33000e'), (.42, '#8e0424'), (.72, '#e0123a'), (.93, '#ff6a72'), (1, '#ffe6dc'))
        out[m] = ramp(cut, *stone)[m]
        glow = (pid == EYE) | (pid == BEAD) | (pid == GEM)
        # Where the arms leave the body both surfaces run close together: no dirt there.
        root = np.where(pid == ARM, step(.30, .20, u), (pid == SKIN) * step(1.7, 2.3, np.hypot(P[..., 0], P[..., 1] - .2)) * step(2.6, 2.2, P[..., 2]))
        L = dict(L, ao=np.maximum(L['ao'], root[..., None] * .72), cav=np.maximum(L['cav'], root[..., None]))
        done = ink(out, L, look['ink'])
        done = mix(done, out, np.maximum(molten, hot_arm))
        return np.where(glow[..., None], out, np.clip(done * (1 + (fine[..., None] - .5) * .10), 0, 1))

    # ---------------------------------------------------------------- moves
    order = [k + s for k in 'ABCD' for s in 'lr']

    def arm_pose(p, name, curl=0.0, sway=0.0, t=0.0, wave=1.0, speed=1, phase=0.0, lift=0.0, drop=0.0, T_=4.0):
        """curl > 0 bends towards the suckers, lift > 0 raises the whole arm. sway mirrors by itself."""
        s = 1 if name[1] == 'l' else -1
        for j in range(6):
            osc = math.sin(TAU * speed * t / T_ - j * .85 + phase)
            r = curl * (.55 + .13 * j) + wave * osc * (2.0 + 1.5 * j)
            if j == 0:
                r -= lift
            if j == 1:
                r -= lift * .4 - drop
            z = s * (sway * (1.0 if j < 2 else .5) + wave * math.cos(TAU * speed * t / T_ - j * .8 + phase * 1.7) * (1.2 + .8 * j))
            p[f'{name}{j}'] = dict(r=(r, 0, z))

    def gape_(k_):
        return (1 + (k_ - 1) * .12, 1, k_)

    def idle(t, T_=4.0):
        s = math.sin(TAU * t / T_)
        c = math.cos(TAU * t / T_)
        b_ = 1 + .028 * s
        p = {'body': dict(r=(1.2 * c, 0, 0), t=(0, .10 * s, 0)), 'head': dict(r=(2.4 * s, 1.5 * c, 0)), 'hood': dict(r=(2.2 * c, 0, 0), s=(1 / b_ ** .5, b_, 1 / b_ ** .5)),
             'tip': dict(r=(5 * s, 0, 4 * c)), 'brim_l': dict(r=(0, 0, 3.5 * s)), 'brim_r': dict(r=(0, 0, -3.5 * s)), 'maw': dict(s=gape_(.80 + .10 * c))}
        for i, n in enumerate(order):
            arm_pose(p, n, t=t, phase=i * 1.1, T_=T_)
        return p

    def over(base, extra, k):
        """Add rotations of `extra` times k onto a pose."""
        out = {n: dict(v) for n, v in base.items()}
        for n, v in extra.items():
            r0 = out.setdefault(n, {}).get('r', (0, 0, 0))
            out[n]['r'] = tuple(i + j * k for i, j in zip(r0, v.get('r', (0, 0, 0))))
            if 't' in v:
                out[n]['t'] = tuple(i + j * k for i, j in zip(out[n].get('t', (0, 0, 0)), v['t']))
            if 's' in v:
                f = lambda q_: tuple(q_) if hasattr(q_, '__len__') else (q_, q_, q_)
                out[n]['s'] = tuple(i * (1 + (j - 1) * k) for i, j in zip(f(out[n].get('s', 1)), f(v['s'])))
        return out

    # Arm shapes to move between; x > 0 is the anchor side.
    down_, out_ = (0, 0, -1), (0, -1, 0)

    def shape(points, sides):
        return [(*p_, .5, *(sides if np.isscalar(sides[0]) else sides[i_])) for i_, p_ in enumerate(points)]

    def ringed(key, prof, twist, side):
        """A shape around the body axis at the arm's own bearing: (radius, height) with a spiral."""
        base = arms[key]
        th = math.atan2(base[2][1], base[2][0])
        rows = []
        for i_, (r_, z_) in enumerate(prof):
            a_ = th + math.radians(twist) * i_ / (len(prof) - 1)
            c_ = np.array((math.cos(a_), math.sin(a_), 0))
            rows.append((c_[0] * r_, c_[1] * r_ + .2, z_, .5, *(c_ * side[0] + np.array((0, 0, side[1])))))
        return rows

    SHAPES = {
        'raise': {'A': shape([(1.0, -.9, 1.95), (2.4, -1.7, 2.3), (3.5, -1.8, 4.2), (3.9, -1.2, 6.4), (3.7, -.2, 8.4), (3.2, 1.1, 9.9), (2.8, 2.5, 10.6)], [down_, (0, -.6, -.8), out_, out_, (0, -.9, .3), (0, -.7, .7), (0, -.4, .9)])},
        'slam': {'A': shape([(1.0, -.9, 1.95), (2.0, -2.6, 2.3), (2.7, -4.6, 1.8), (3.0, -6.8, .85), (2.9, -9.0, .42), (2.7, -11.0, .38), (2.6, -12.6, .5)], down_)},
        'cock': {'A': shape([(1.0, -.9, 1.95), (2.9, -1.6, 1.7), (4.8, -1.5, 2.9), (5.7, -.7, 4.8), (5.5, .5, 6.6), (4.7, 1.6, 7.6)], [down_, (0, -.5, -.9), out_, out_, (0, -.8, .4), (0, -.5, .8)])},
        'hit': {'A': shape([(1.0, -.9, 1.95), (2.5, -2.3, 1.8), (3.3, -4.2, 1.7), (3.0, -6.1, 1.2), (2.0, -7.7, .8), (.9, -8.9, .6)], down_)},
        'wide': {'A': shape([(1.0, -.9, 1.95), (3.0, -2.0, 1.6), (5.0, -2.7, 2.7), (6.3, -2.8, 4.6), (7.1, -2.7, 6.6), (8.3, -2.9, 8.1)], [down_, (0, -.5, -.8), out_, out_, out_, (0, -1, -.2)]),
                 'C': shape([(1.2, .9, 1.95), (3.2, 2.0, 1.6), (5.0, 2.6, 2.8), (6.2, 2.6, 4.7), (7.0, 2.4, 6.5), (8.2, 2.3, 7.8)], [down_, (0, -.5, -.8), out_, out_, out_, (0, -1, -.2)])},
        'close': {k_: ringed(k_, [(1.5, 1.9), (3.0, 1.7), (3.9, 3.1), (3.8, 5.2), (2.9, 7.0), (1.7, 7.9), (.8, 7.7)], 55, (-1, -.1)) for k_ in 'ABCD'},
        'burst': {k_: ringed(k_, [(1.5, 1.9), (3.4, 1.35), (5.6, .8), (7.8, .5), (9.8, .42), (11.6, .5)], -38, (.05, -1)) for k_ in 'ABCD'},
    }
    TURN = {}
    for sh, per in SHAPES.items():
        for key, rows in per.items():
            for side, n in ((1, 'l'), (-1, 'r')):
                TURN[sh, key + n] = rig.reach(chains[key + n], rows if side > 0 else mirror(rows))
    ZERO = Quaternion()

    def go(p, name, *steps):
        """Move an arm through shapes: steps of (shape, 0..1); later ones win as they grow."""
        for j in range(6):
            q_ = ZERO
            for sh, k_ in steps:
                q_ = q_.slerp(TURN[sh, name][j], k_)
            still = max(k_ for _, k_ in steps)
            e = p[f'{name}{j}']
            e['q'] = q_
            e['r'] = tuple(v * (1 - .75 * still) for v in e['r'])
        return p

    def strike(side):
        def pose(t):
            back = ease(t, .55, .95)
            up_, hit_ = ease(t, 0, .20) * (1 - back), snap(t, .19, .30) * (1 - back)
            p = go(idle(t, .95), 'A' + side, ('cock', up_), ('hit', hit_))
            p = over(p, {'head': dict(r=(-9, 0, 0)), 'body': dict(r=(-5, 0, 0))}, up_ - hit_)
            return over(p, {'head': dict(r=(11, 0, 0)), 'body': dict(r=(7, 0, 0)), 'maw': dict(s=gape_(1.5))}, hit_)
        return pose

    def slam(t):
        """Both striking arms rise, stand still for a moment, and come down at 1.15 s."""
        back = ease(t, 1.6, 2.5)
        up_, hit_ = ease(t, 0, .7) * (1 - back), snap(t, .98, 1.15) * (1 - back)
        shake = math.sin(t * 46) * ease(t, .5, .8) * (1 - ease(t, 1.0, 1.1))
        p = idle(t, 2.5)
        for s in 'lr':
            p = go(p, 'A' + s, ('raise', up_), ('slam', hit_))
        rise = up_ - hit_
        p = over(p, {'body': dict(r=(-8, 0, 0), t=(0, .5, 0)), 'head': dict(r=(-14 + shake, 0, shake)), 'hood': dict(r=(-7, 0, 0)), 'maw': dict(s=gape_(1.8)),
                     'brim_l': dict(r=(0, 0, 14)), 'brim_r': dict(r=(0, 0, -14))}, max(0, rise))
        return over(p, {'body': dict(r=(11, 0, 0), t=(0, -.35, 0)), 'head': dict(r=(13, 0, 0)), 'hood': dict(r=(8, 0, 0)), 'maw': dict(s=gape_(1.3))}, hit_)

    def whirl(t):
        """The arms close like an umbrella and burst open at 1.4 s."""
        back = ease(t, 1.9, 2.8)
        close, burst = ease(t, 0, .95) * (1 - back), snap(t, 1.22, 1.4) * (1 - back)
        p = idle(t, 2.8)
        for n in order:
            p = go(p, n, ('close', close), ('burst', burst))
        spin = 42 * (ease(t, .1, 1.15) - snap(t, 1.2, 1.42))
        held = max(0, close - burst)
        p = over(p, {'body': dict(t=(0, -.4, 0)), 'head': dict(r=(10, 0, 0)), 'hood': dict(s=(1.12, .94, 1.12)), 'maw': dict(s=gape_(.5))}, held)
        p['body']['r'] = (p['body']['r'][0], p['body']['r'][1] - spin, p['body']['r'][2])
        return over(p, {'body': dict(r=(-6, 0, 0), t=(0, .6, 0)), 'head': dict(r=(-14, 0, 0)), 'hood': dict(r=(-6, 0, 0), s=(.94, 1.08, .94)), 'maw': dict(s=gape_(2.0))}, burst)

    def roar(t):
        k = ease(t, 0, .35) * (1 - ease(t, 1.35, 1.9))
        sh = math.sin(t * 52) * k
        p = idle(t, 1.9)
        for s in 'lr':
            p = go(go(p, 'A' + s, ('wide', k)), 'C' + s, ('wide', k * .8))
        return over(p, {'body': dict(r=(-7, 0, 0), t=(0, .45, 0)), 'head': dict(r=(-15, 0, 1.6 * sh)), 'hood': dict(r=(-7, 0, sh)), 'maw': dict(s=gape_(2.1)),
                        'brim_l': dict(r=(0, 0, 16)), 'brim_r': dict(r=(0, 0, -16))}, k)

    clips = [('Idle', 4.0, idle), ('AttackA', .95, strike('l')), ('AttackB', .95, strike('r')), ('Slam', 2.5, slam), ('Whirl', 2.8, whirl), ('Roar', 1.9, roar)]
    return pieces, rig, paint, clips


# ================================================================== dragon
HIDE, FACE, JAW, FIN, MANE, HORN, FANG, CLAW, IRIS, PEARL, TONGUE, LIMB, WHISK, RINGS, RUBY, CRYSTAL = range(20, 36)

DRAGON_LOOK = {
    1: dict(back=[(0, '#0a1f57'), (.30, '#0d4a90'), (.55, '#1287a8'), (.78, '#2fc4b0'), (1, '#a9f0c8')], cream=[(0, '#b87a35'), (.12, '#e8bd72'), (.55, '#fbe6b4'), (.92, '#fff6da'), (1, '#e0ac62')],
            band='#121a5a', line='#071538', muzzle=('#fbe3ab', '#8fe3bd', '#2cb8b0'), war='#ff4a4a', jaw=('#1287a8', '#2fc4b0', '#f3d79a', '#fdf0cb'),
            fin=('#6d0f33', '#b81c3c', '#f2503a', '#ff9a45', '#ffe28c'), ray='#4a0a2c', edge='#ffd98a', mane=('#5e0a2a', '#a5143a', '#e02f3f', '#ff6a3d', '#ffd27a'), sheen='#ffb08a',
            whisk=('#1287a8', '#f2b134', '#ff7a3d', '#ffe28c'), gem=('#b00d2e', '#ff2f4f', '#ffd0d0'), ink='#0a1440'),
    2: dict(back=[(0, '#3d57ad'), (.24, '#83a3ea'), (.50, '#c6dbff'), (.78, '#f2f9ff'), (1, '#ffffff')], cream=[(0, '#a8641a'), (.12, '#f0b848'), (.55, '#ffe59a'), (.92, '#fffbe0'), (1, '#e8a83c')],
            band='#3a5cc6', line='#1a2f78', muzzle=('#fff0c0', '#e6f4ff', '#9cc6ff'), war='#19c8ff', jaw=('#8fb4f0', '#e3efff', '#ffe2a0', '#fff8dc'),
            fin=('#0a1f6e', '#0f4fd0', '#169cff', '#6fe0ff', '#f0ffff'), ray='#071650', edge='#e4fdff', mane=('#0a1f6e', '#0f49c4', '#1f9bff', '#7fe6ff', '#ffffff'), sheen='#f0ffff',
            whisk=('#8fb4f0', '#ffd25a', '#6fe0ff', '#ffffff'), gem=('#0a6fd0', '#2ccbff', '#ecffff'), ink='#1c2a6c'),
}


def dragon(stage=1):
    look = DRAGON_LOOK[stage]
    rig = Rig()
    size = 1.2
    H = Matrix.Translation((0, -2.95, 4.80)) @ Matrix.Rotation(math.radians(16), 4, 'X') @ Matrix.Scale(size, 4)
    belly = (0, -1, 0)
    # x, y, z, radius, and where the belly looks
    NECK = [(1.2, 2.6, -1.2, 1.30, 0, -1, 0), (1.6, 2.9, .5, 1.38, 0, -1, 0), (1.3, 3.0, 2.4, 1.32, -.1, -1, 0), (.3, 2.4, 4.3, 1.18, 0, -.9, -.4),
            (-.2, 1.0, 5.6, 1.05, 0, -.45, -.9), (-.1, -.7, 5.72, .97, 0, .1, -1), (0, -2.1, 5.18, .94, 0, .35, -1)]
    snout = [at(H, (0, .2, 0)), at(H, (0, -2.7, -.05))]
    LOOP = [(-2.0, 3.8, -1.5, 1.22, -1, -.3, 0), (-3.0, 3.7, .7, 1.26, -1, -.3, -.2), (-4.7, 3.0, 2.35, 1.22, 0, 0, -1), (-6.4, 1.9, 1.2, 1.14, 1, .5, -.2), (-7.1, 1.1, -1.4, 1.06, 1, .5, 0)]
    COIL = [(3.4, 4.8, -1.3, 1.04, 1, -.5, 0), (4.1, 4.4, .6, 1.05, 1, -.5, -.2), (5.5, 3.4, 1.65, 1.0, 0, 0, -1), (6.8, 2.2, .7, .94, -1, .6, -.2), (7.3, 1.5, -1.3, .88, -1, .6, 0)]
    TAIL = [(5.7, -.5, -1.2, .82, -.6, -1, 0), (6.1, -.9, .5, .80, -.6, -1, 0), (6.9, -1.2, 2.1, .64, -.7, -1, .2), (7.4, -1.1, 3.6, .44, -.9, -.8, .1), (7.1, -.6, 4.9, .26, -1, -.5, -.3), (6.5, -.1, 5.7, .10, -.8, -.3, -.8)]

    rig.bone('root', (0, 0, -1), (0, 0, 0), None)
    neck = rig.chain('n', NECK, 8, 'root')
    rig.bone('head', snout[0], snout[1], neck[-1], front=(0, .3, -1))
    hinge = np.array((0, .12, -.42))
    rig.bone('jaw', at(H, hinge), at(H, hinge + (0, -2.3, -.75)), 'head', front=(0, 0, -1))
    loop = rig.chain('a', LOOP, 4, 'root')
    coil = rig.chain('b', COIL, 4, 'root')
    tail = rig.chain('t', TAIL, 6, 'root')
    WH = [(.48, -2.55, .12, .10, 0, 0, 1), (1.05, -3.05, .42, .085, 0, 0, 1), (1.9, -2.95, .25, .07, 0, 0, 1), (2.7, -2.2, .75, .055, 0, 0, 1), (3.3, -1.3, .55, .035, 0, 0, 1), (3.9, -.5, .95, .015, 0, 0, 1)]
    WHw = [(*at(H, p_[:3]), p_[3] * size, *p_[4:]) for p_ in WH]
    ARM_ = {'l': [(1.9, 1.95, 3.0, .56, 0, -.3, -1), (3.0, 1.0, 2.35, .50, 0, -.4, -1), (3.5, -.3, 1.75, .40, -.2, -.3, -1), (3.0, -1.7, 2.0, .34, 0, .1, -1), (2.45, -2.55, 2.35, .30, 0, .2, -1)],
            'r': [(-.35, 1.95, 3.15, .56, 0, -.3, -1), (-1.7, 1.2, 2.55, .50, 0, -.4, -1), (-2.6, .0, 1.85, .40, .2, -.3, -1), (-2.5, -1.4, 2.0, .34, 0, .1, -1), (-2.15, -2.2, 2.35, .30, 0, .2, -1)]}
    ears, whisk, limbs = {}, {}, {}
    for s_, n_ in ((1, 'l'), (-1, 'r')):
        rig.bone('ear_' + n_, at(H, (s_ * .85, .45, .2)), at(H, (s_ * 1.9, 1.5, .5)), 'head', front=(0, 0, 1))
        whisk[n_] = rig.chain(f'w{n_}', WHw if s_ > 0 else mirror(WHw), 3, 'head')
        limbs[n_] = rig.chain(f'l{n_}', ARM_[n_], 3, 'n2')

    if stage == 2:
        for s_, n_ in ((1, 'l'), (-1, 'r')):
            rig.bone('wing_' + n_, (s_ * 1.0, 2.9, 3.5), (s_ * 4.2, 3.4, 6.2), 'n2', front=(0, 0, 1))

    pieces = []
    # ---- the long body
    def section(g, a):
        w_ = np.minimum(a, TAU - a)
        return 1 - .10 * np.exp(-(w_ / .8) ** 2) + .05 * np.exp(-((w_ - math.pi) / .5) ** 2)
    for rows, rings, bones in ((NECK, 34, neck), (LOOP, 22, loop), (COIL, 20, coil), (TAIL, 24, tail)):
        length = resample(rows, 100)[1]
        pieces.append(sweep(rows, 18, rings, HIDE, bones, section, extra=length / 64, line=.06, cap1=rows is TAIL))

    # ---- fins along the back: spines with a membrane that dips between them
    def crest(rows, bones, spines, tall, u0=0.0, u1=1.0, lean=.55, soft=.62):
        n = spines * 4 + 1
        R, _, g = resample(rows, 400)
        C_, T, N, B_ = frames(R)
        base, mid, tip_ = [], [], []
        us = np.linspace(u0, u1, n)
        for i, u in enumerate(us):
            k = int(round(u * 399))
            f = (i % 4) / 4
            hgt = tall(u) * (1.0 - (1 - soft) * math.sin(math.pi * f) ** .8 if f else 1.0)
            back = -N[k]
            o = C_[k] + back * R[k, 3] * .97
            base.append(o)
            mid.append(o + back * hgt * .52 - T[k] * hgt * lean * .22)
            tip_.append(o + back * hgt - T[k] * hgt * lean)
        p_ = sheet([base, mid, tip_], FIN, thick=.05, line=.03, extra=spines / 64)
        p_.w = along(np.tile(us, 6), bones)
        return p_
    pieces.append(crest(NECK, neck, 13, lambda u: .55 + .75 * math.sin(math.pi * min(1, .15 + u * .8)), .06, .93))
    pieces.append(crest(LOOP, loop, 9, lambda u: .35 + .75 * math.sin(math.pi * u), .10, .90))
    pieces.append(crest(COIL, coil, 7, lambda u: .30 + .62 * math.sin(math.pi * u), .12, .88))
    pieces.append(crest(TAIL, tail, 8, lambda u: .30 + .40 * math.sin(math.pi * u), .14, .80))
    # tail fan
    e_, d_ = np.array(TAIL[-2][:3]), unit(np.array(TAIL[-1][:3]) - np.array(TAIL[-3][:3]))
    up_ = unit(np.array((.75, .35, .5)) - d_ * (np.array((.75, .35, .5)) @ d_))
    n = 21
    fan = [[], [], []]
    for i in range(n):
        a = math.radians(-82 + 164 * i / (n - 1))
        dirn = d_ * math.cos(a) + up_ * math.sin(a)
        L_ = (1.35 + 1.25 * abs(math.sin(a)) ** 1.3) * (1.0 if i % 4 == 0 else .82)
        for k, q_ in enumerate((.04, .5, 1.0)):
            fan[k].append(e_ - d_ * .55 * abs(math.sin(a)) + dirn * L_ * q_ - d_ * .7 * q_ * q_ * abs(math.sin(a)))
    pieces.append(sheet(fan, FIN, thick=.05, line=.035, extra=5 / 64).bind(tail[-1]))

    # ---- head
    pair = lambda rows: [chain([(s_ * x, y, z, r) for x, y, z, r in rows]) for s_ in (1, -1)]
    skull = add(.42, ell((0, .25, .10), (1.0, 1.15, .90)), flat(chain([(0, -.4, .12, .84), (0, -1.5, .02, .66), (0, -2.35, -.02, .58)]), (0, 0, 0), (0, 0, 1), .80),
                ell((.80, .0, -.24), (.42, .74, .44)), ell((-.80, .0, -.24), (.42, .74, .44)), chain([(0, .5, .02, .88), (0, 1.7, .10, .80)]))
    face = add(.17, skull, ell((0, -2.52, .24), (.50, .40, .32)), *[ell((s_ * .33, -2.60, .38), (.21, .28, .20)) for s_ in (1, -1)],
               chain([(0, -.55, .82, .13), (0, -1.5, .60, .12), (0, -2.25, .50, .10)]),
               *pair([(.24, -1.24, .60, .16), (.71, -.80, .90, .26), (1.08, -.02, 1.12, .18), (1.24, .65, 1.34, .05)]),
               *pair([(.66, -.1, -.44, .19), (.66, -1.25, -.46, .20), (.50, -2.25, -.38, .20), (.0, -2.74, -.26, .18)]),
               *pair([(1.0, .1, -.05, .10), (1.18, .7, .0, .02)]))
    face = cut(.08, face, *[ell((s_ * .84, -.78, .46), (.30, .42, .25)) for s_ in (1, -1)], ell((0, -1.35, -.70), (.47, 1.35, .40)),
               *[ell((s_ * .40, -2.84, .42), (.10, .16, .10)) for s_ in (1, -1)])
    f = body(placed(face, H), at(H, (0, -.6, .3)) - (2.0, 3.3, 2.2), at(H, (0, -.6, .3)) + (2.0, 3.3, 2.2), .055, FACE, 5600, line=.05)
    q = at(H.inverted(), f.P)
    reg = np.where(q[:, 1] < -1.7, 1, np.where(q[:, 1] < -.2, 2, 3)) + 3 * (np.abs(q[:, 0]) > .55)
    dirs = [turn(H, d) for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, -1, 0), (0, 0, -1), (0, 1, 0))]
    f.charts = (dirs, reg)
    pieces.append(f.bind('head'))
    low = add(.14, flat(chain([(0, .15, -.70, .60), (0, -1.1, -.78, .50), (0, -2.05, -.72, .40)]), (0, 0, -.76), (0, 0, 1), .58),
              *pair([(.56, .05, -.52, .14), (.52, -1.2, -.53, .15), (.34, -2.1, -.47, .15), (0, -2.42, -.44, .14)]),
              chain([(0, -2.15, -.85, .20), (0, -2.42, -1.12, .12), (0, -2.55, -1.42, .02)]), *pair([(.5, -.1, -.80, .16), (.72, .5, -1.02, .02)]))
    low = cut(.07, low, ell((0, -1.15, -.36), (.38, 1.12, .26)))
    J = H @ Matrix.Translation(hinge.tolist()) @ Matrix.Rotation(math.radians(19), 4, 'X') @ Matrix.Translation((-hinge).tolist())
    j_ = body(placed(low, J), at(J, (0, -1.0, -.8)) - (1.3, 2.6, 1.3), at(J, (0, -1.0, -.8)) + (1.3, 2.6, 1.3), .05, JAW, 2200, line=.045)
    q = at(J.inverted(), j_.P)
    j_.charts = ([turn(J, d) for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, -1, 0), (0, 0, -1), (0, 1, 0))], np.where(q[:, 1] < -1.2, 1, 2))
    pieces.append(j_.bind('jaw'))
    pieces.append(sweep([(*at(J, (0, -.1, -.50)), .30, *turn(J, (0, 0, 1))), (*at(J, (0, -.9, -.42)), .32, *turn(J, (0, 0, 1))), (*at(J, (0, -1.6, -.40)), .25, *turn(J, (0, 0, 1))), (*at(J, (0, -2.05, -.32)), .10, *turn(J, (0, 0, 1)))],
                        8, 8, TONGUE, None, wide=1.15, tall=.42, line=0).bind('jaw'))
    # teeth
    fangs = []
    up_rim = K.dense([(.64, -.35, -.56, 0), (.66, -1.25, -.62, 0), (.50, -2.2, -.54, 0), (.16, -2.72, -.42, 0)], 30)
    lo_rim = K.dense([(.50, -.45, -.42, 0), (.50, -1.2, -.42, 0), (.34, -2.05, -.36, 0), (.12, -2.38, -.33, 0)], 30)
    for rim_, m_, bone, way, n, big in ((up_rim, H, 'head', -1, 9, {7: 2.1, 2: 1.25, 4: 1.35}), (lo_rim, J, 'jaw', 1, 8, {6: 1.75, 3: 1.2})):
        for i in range(n):
            p_ = rim_[int((i + .5) / n * (len(rim_) - 1))]
            k = big.get(i, .85)
            for s_ in (1, -1):
                o = np.array((s_ * p_[0], p_[1], p_[2]))
                t_ = lathe([(.10 * k ** .6, -.08), (.085 * k ** .6, .10 * k), (.045 * k ** .6, .24 * k), (0, .36 * k)], 6, FANG, at(m_, o), turn(m_, (s_ * .10, .12 if i > 5 else .05, way)), line=.02)
                t_.P = at(Matrix.Identity(4), t_.P)
                fangs.append(t_.bind(bone))
    pieces += K.same_patch(fangs)
    # eyes
    for s_ in (1, -1):
        r = .29 * size
        ball = lathe([(r * math.sin(t), -r * math.cos(t)) if 0 < t < math.pi else (0, -r * math.cos(t)) for t in np.linspace(0, math.pi, 10)], 14, IRIS, at(H, (s_ * .70, -.70, .47)), turn(H, unit((s_ * .72, -.62, .32))),
                     up=turn(H, (0, 0, 1)), glow=True, line=0)
        pieces.append(ball.bind('head'))
    swap = lambda name: {'ear_l': 'ear_r', 'wing_l': 'wing_r'}.get(name, name.replace('wl', 'wr'))
    # antlers
    to = lambda rows: [(*at(H, p_[:3]), p_[3] * size, *turn(H, (0, 0, 1))) for p_ in rows]
    antler = [sweep(to([(.42, .55, .80, .21), (.72, 1.25, 1.55, .20), (1.15, 2.2, 2.05, .165), (1.45, 3.2, 2.35, .125), (1.45, 4.1, 2.95, .07), (1.30, 4.6, 3.5, .015)]), 8, 18, HORN, line=.04),
              sweep(to([(.80, 1.45, 1.66, .13), (1.25, 1.75, 2.15, .11), (1.55, 1.8, 2.75, .07), (1.62, 1.75, 3.2, .012)]), 7, 8, HORN, line=.035),
              sweep(to([(1.33, 2.8, 2.24, .115), (1.85, 3.1, 2.45, .09), (2.25, 3.35, 2.9, .05), (2.4, 3.45, 3.3, .012)]), 7, 8, HORN, line=.035)]
    for a_ in antler:
        a_.bind('head')
    # ear fins
    fan = [[], [], []]
    n = 17
    for i in range(n):
        a = math.radians(-62 + 128 * i / (n - 1))
        L_ = (1.35 + .55 * math.cos(a - .3)) * (1.0 if i % 4 == 0 else .80)
        dirn = unit((math.cos(a) * .80, math.cos(a) * .62, math.sin(a)))
        for k, q_ in enumerate((.10, .55, 1.0)):
            fan[k].append(at(H, np.array((.90, .42, .12)) + dirn * L_ * q_ + np.array((0, .30, .12)) * q_ * q_))
    ear = sheet(fan, FIN, thick=.05, line=.035, extra=4 / 64).bind('ear_l')
    whisker = sweep(WHw, 6, 16, WHISK, whisk['l'], line=.035)
    half = antler + [ear, whisker]
    if stage == 2:
        # more points on the antlers, and a third pair behind the ears
        half += [a_.bind('head') for a_ in (
            sweep(to([(1.12, 2.1, 2.02, .12), (.72, 2.5, 2.7, .10), (.55, 2.75, 3.35, .06), (.52, 2.9, 3.85, .012)]), 7, 8, HORN, line=.035),
            sweep(to([(1.45, 3.7, 2.62, .10), (1.95, 4.15, 3.0, .08), (2.3, 4.5, 3.6, .04), (2.4, 4.65, 4.1, .012)]), 7, 8, HORN, line=.035),
            sweep(to([(.88, .75, .30, .19), (1.55, 1.7, .62, .17), (2.25, 2.7, .72, .12), (2.8, 3.6, 1.25, .06), (3.05, 4.1, 1.8, .012)]), 7, 14, HORN, line=.04))]
        # wings of fin: long spines with a membrane that dips between them
        fan = [[], [], [], []]
        n = 25
        for i in range(n):
            a = math.radians(-34 + 138 * i / (n - 1))
            L_ = (3.6 + 1.9 * math.sin(math.radians(20 + 120 * i / (n - 1)))) * (1.0 if i % 4 == 0 else .80 if i % 4 != 2 else .74)
            dirn = np.array((math.cos(a), 0, math.sin(a)))
            for k, q_ in enumerate((.07, .38, .70, 1.0)):
                fan[k].append(np.array((.95, 2.95, 3.35)) + dirn * L_ * q_ + np.array((.25, .30, .10)) * L_ * q_ * q_)
        half.append(sheet(fan, FIN, thick=.06, line=.045, extra=6 / 64).bind('wing_l'))

    # ---- mane: flat locks that flow back over the neck
    def lock(root, first, flow, length, r, bones_w):
        p0 = np.asarray(root, float)
        d1, d2 = unit(first), unit(flow)
        rows = [(*(p0 - d1 * .12), r * .55), (*(p0 + d1 * length * .26), r), (*(p0 + d1 * length * .40 + d2 * length * .26), r * .86), (*(p0 + d1 * length * .42 + d2 * length * .55 + (0, 0, .05)), r * .52), (*(p0 + d1 * length * .52 + d2 * length * .80 + (0, 0, .12)), .012)]
        nrm = np.cross(np.cross(d1, d2), d2)
        nrm = nrm if np.linalg.norm(nrm) > 1e-3 else np.array((0, 0, 1.0))
        l_ = sweep([(*w_, *unit(nrm)) for w_ in rows], 6, 8, MANE, None, wide=1.25, tall=.55, line=.03)
        l_.w = {b_: np.full(len(l_.P), v) for b_, v in bones_w.items()}
        return l_
    R, _, _ = resample(NECK, 300)
    C_, T, N, B_ = frames(R)
    rnd = np.random.default_rng(3)
    for row, (u, cnt, spread, long_) in enumerate(((.985, 5, 1.0, 1.55), (.93, 5, 1.15, 1.75), (.865, 5, 1.2, 1.8), (.79, 4, 1.1, 1.7), (.71, 3, .9, 1.5))):
        k = int(u * 299)
        for i in range(cnt):
            a = math.pi - (i + .55 + .15 * (row % 2)) / cnt * spread * 1.45
            out_ = N[k] * math.cos(a) + B_[k] * math.sin(a)
            o = C_[k] + out_ * R[k, 3] * .93
            sgn = 1 if B_[k][0] > 0 else -1
            w_ = {b_: float(v[0]) for b_, v in along(np.array([u]), neck).items()}
            if row == 0:
                w_ = {'head': 1.0}
            l_ = lock(o, out_ * .75 - T[k] * .55, -T[k] + out_ * .16 + np.array((0, 0, .06)), long_ * rnd.uniform(.85, 1.12), .27 * rnd.uniform(.9, 1.1), w_)
            if sgn < 0:
                l_ = mirrored(l_, lambda b_: b_)
                l_.twin = None
            half.append(l_)
    for (x, y, z), first, flow, L_ in (((.62, .35, -.62), (.7, .5, -.6), (.15, 1, -.35), 1.35), ((.50, -.35, -1.02), (.5, .2, -.9), (.05, .9, -.6), 1.15), ((.24, -1.15, -1.12), (.2, .1, -1), (0, .8, -.7), 1.0)):
        l_ = lock(at(J, (x, y, z)), turn(J, first), turn(J, flow), L_ * size, .20, {'jaw': 1.0})
        half.append(l_)
    pieces += half
    done = {}
    for p_ in half:
        pieces.append(mirrored(p_, swap))

    # ---- arms, claws and the pearl
    for n_, s_ in (('l', 1), ('r', -1)):
        rows = ARM_[n_]
        length = resample(rows, 60)[1]
        pieces.append(sweep(rows, 10, 16, LIMB, limbs[n_], extra=length / 64, line=.05))
        R2, _, _ = resample(rows, 50)
        c2, t2, n2, b2 = frames(R2)
        w0, d0, up0, sd = c2[-1], t2[-1], -n2[-1], b2[-1]
        hand = limbs[n_][-1]
        pieces.append(lathe([(0, -.30), (.30, -.18), (.40, .06), (.36, .30), (.18, .42), (0, .46)], 10, LIMB, w0, d0, up=up0, line=.045, extra=.02).bind(hand))
        for i, (spread_, dn) in enumerate(((-.62, .1), (-.2, -.12), (.24, -.12), (.62, .06))):
            f0 = w0 + d0 * .24 + sd * spread_ * .48
            f1 = f0 + d0 * .42 + sd * spread_ * .55 + up0 * (.20 - dn)
            f2 = f1 + d0 * .42 + sd * spread_ * .12 - up0 * .22
            pieces.append(sweep([(*f0, .155, *up0), (*f1, .15, *up0), (*f2, .11, *up0)], 7, 7, LIMB, None, line=.035, extra=.02).bind(hand))
            g1 = f2 + d0 * .24 - up0 * .20 - sd * spread_ * .06
            g2 = g1 + d0 * .10 - up0 * .30 - sd * spread_ * .16
            pieces.append(sweep([(*(f2 - d0 * .06), .115, *up0), (*g1, .085, *up0), (*g2, .012, *up0)], 6, 6, CLAW, None, line=.03).bind(hand))
        if n_ == 'r' or stage == 2:
            c0 = w0 + d0 * .72 - up0 * .10 + up0 * .62
            r = .58 if stage == 1 else .72
            pieces.append(lathe([(r * math.sin(t), -r * math.cos(t)) if 0 < t < math.pi else (0, -r * math.cos(t)) for t in np.linspace(0, math.pi, 13)], 18, PEARL, c0, up0, glow=True, line=0).bind(hand))
    # ---- golden collars with rubies
    for rows, u, bones, wd in ((NECK, .47, neck, .34), (TAIL, .42, tail, .2), (LOOP, .5, loop, .26)):
        R2, _, _ = resample(rows, 300)
        c2, t2, n2, b2 = frames(R2)
        k = int(u * 299)
        r = R2[k, 3] * 1.0
        w_ = {b_: v for b_, v in along(np.array([u]), bones).items()}
        band = lathe([(r * .94, -wd), (r * 1.06, -wd), (r * 1.12, -wd * .62), (r * 1.06, -wd * .40), (r * 1.06, wd * .40), (r * 1.12, wd * .62), (r * 1.06, wd), (r * .94, wd)], 20, RINGS, c2[k], t2[k], up=n2[k], line=.04)
        band.w = {b_: np.full(len(band.P), float(v[0])) for b_, v in w_.items()}
        pieces.append(band)
        for a in (np.arange(6) + .5) / 6 * TAU:
            o_ = n2[k] * math.cos(a) + b2[k] * math.sin(a)
            g_ = lathe([(0, -.05), (wd * .42, 0), (wd * .30, wd * .22), (0, wd * .26)], 6, RUBY, c2[k] + o_ * r * 1.05, o_, glow=True, line=0)
            g_.w = {b_: np.full(len(g_.P), float(v[0])) for b_, v in w_.items()}
            pieces.append(g_)
    if stage == 2:
        # crystals charged by the storm, in groups along the back
        shards = []
        for rows, bones, us in ((NECK, neck, (.18, .33, .60, .74)), (LOOP, loop, (.26, .44, .62, .78)), (COIL, coil, (.30, .50, .70)), (TAIL, tail, (.30, .50))):
            R2, _, _ = resample(rows, 300)
            c2, t2, n2, b2 = frames(R2)
            for u in us:
                k = int(u * 299)
                r = R2[k, 3]
                w_ = {b_: float(v[0]) for b_, v in along(np.array([u]), bones).items()}
                for turn_, tall in ((-.62, .95), (.62, .95), (-.30, 1.35), (.30, 1.35)):
                    o_ = unit(-n2[k] * math.cos(turn_) + b2[k] * math.sin(turn_))
                    g_ = lathe([(.02, -.12), (r * .17, 0), (r * .20, tall * .55), (0, tall)], 5, CRYSTAL, c2[k] + o_ * r * .93, unit(o_ - t2[k] * .45), glow=True, line=0)
                    g_.w = {b_: np.full(len(g_.P), v) for b_, v in w_.items()}
                    shards.append(g_)
        pieces += K.same_patch(shards)
        # a golden band over the brow
        pieces.append(sweep([(*at(H, p_[:3]), p_[3] * size, *turn(H, p_[4:])) for p_ in ((-1.02, .55, 1.00, .12, -.6, 0, 1), (-.60, .0, 1.06, .17, -.3, -.3, 1), (0, -.34, 1.10, .24, 0, -.5, 1), (.60, .0, 1.06, .17, .3, -.3, 1),
                                                                                    (1.02, .55, 1.00, .12, .6, 0, 1))], 8, 17, RINGS, wide=1.0, tall=.5, cap0=True, line=.035).bind('head'))
        pieces.append(lathe([(.25, -.06), (.24, .08), (.14, .22), (0, .27)], 8, CRYSTAL, at(H, (0, -.42, 1.20)), turn(H, unit((0, -.6, .8))), glow=True, line=0).bind('head'))
    K.same_patch([p_ for p_ in pieces if p_.pid == RUBY])
    K.same_patch([p_ for p_ in pieces if p_.pid == CLAW])

    # ---------------------------------------------------------------- paint
    Hi, Ji = np.array(H.inverted()), np.array(J.inverted())

    def paint(L):
        pid = np.round(L['co'][..., 2] * 64).astype(int)
        u, a = L['co'][..., 0], L['co'][..., 1]
        ex = L['ex'][..., 0] * 64
        P, N_ = L['pos'], L['nrm']
        out = np.full(P.shape, .5)
        soft = fbm(P, .8, 3, 1)
        fine = fbm(P, 4.2, 2, 5)
        back_, cream, line_ = look['back'], look['cream'], look['line']

        m = pid == HIDE
        t = np.abs(a - .5) * 2  # 0 on the spine, 1 on the belly
        rows = np.maximum(4, np.round(ex / .46))
        sh, ln, val = scales(u, a, rows, 24)
        c = ramp(np.clip(t / .72 + (soft - .5) * .22, 0, 1), *back_)
        band_ = step(.45, .75, np.sin(u * ex * 1.55 + (soft - .5) * 2.5)) * step(.62, .30, t)
        c = mix(c, rgb(look['band']), band_ * .55)
        c = c * (.62 + .52 * sh)[..., None]
        c = mix(c, c * .5 + np.array((.30, .42, .42)), step(.72, .98, sh) * .55)
        c = mix(c, rgb('#ffd267'), (val > .90) * step(.80, .97, sh) * .8)
        c = mix(c, rgb(line_), ln * .72)
        pl = (u * ex / .62) % 1
        plate = ramp(pl, *cream) * (.90 + .16 * soft)[..., None]
        plate = mix(plate, rgb('#8a4a1f'), step(.075, .03, np.minimum(pl, 1 - pl)) * .85)
        on = step(.705, .725, t)
        c = mix(c, plate, on)
        c = mix(c, rgb('#f2b134'), step(.030, .018, np.abs(t - .715)))
        out[m] = c[m]

        def head_skin(q, nl):
            up_ = np.clip(.5 - .5 * (nl[..., 2] * .8 + (q[..., 2] - .1) * .55), 0, 1)
            d1, d2, val_ = cells(q, 4.6, 7)
            c_ = ramp(np.clip(up_ * 1.05 + .06 + (soft - .5) * .2, 0, 1), *back_)
            on_ = step(-2.2, -1.2, q[..., 1])
            c_ = c_ * (1 + (.34 * val_ - .13) * on_)[..., None]
            c_ = mix(c_, c_ * .4 + np.array((.16, .42, .44)), step(.30, .05, d1) * on_ * .45)
            return mix(c_, rgb(line_), step(.13, .05, d2 - d1) * on_ * .72)

        m = pid == FACE
        q = P @ Hi[:3, :3].T + Hi[:3, 3]
        nl = unit(N_ @ Hi[:3, :3].T)
        c = head_skin(q, nl)
        ax_ = np.abs(q[..., 0])
        muzzle = step(-1.0, -2.3, q[..., 1]) * step(.35, -.15, q[..., 2])
        c = mix(c, ramp(q[..., 2], (-.6, look['muzzle'][0]), (-.2, look['muzzle'][1]), (.3, look['muzzle'][2])), muzzle * .75)
        ridge = step(.17, .10, ax_) * step(.42, .52, q[..., 2]) * (q[..., 1] < -.35)
        seg_ = (q[..., 1] * 2.9 + .2) % 1
        gold = ramp(seg_, (0, '#fff0a0'), (.55, '#f2b134'), (1, '#a85a14'))
        c = mix(c, rgb(line_), step(.225, .19, ax_) * step(.40, .46, q[..., 2]) * (q[..., 1] < -.30) * .85)
        c = mix(c, gold, ridge * .97)
        bx = q[..., 0:1] * 0
        brow_ = np.full(ax_.shape, 9.0)
        for x_, y_, z_, r_ in K.dense([(.24, -1.24, .60, .16), (.71, -.80, .90, .26), (1.08, -.02, 1.12, .18), (1.24, .65, 1.34, .05)], 8):
            brow_ = np.minimum(brow_, np.sqrt((ax_ - x_) ** 2 + (q[..., 1] - y_) ** 2 + (q[..., 2] - z_) ** 2) - r_)
        c = mix(c, rgb(line_), step(.13, .085, brow_) * step(-.55, -.2, nl[..., 2]) * .85)
        c = mix(c, ramp(nl[..., 2] * .5 + .5 + (fine - .5) * .15, (.25, '#8f3f10'), (.55, '#e9982a'), (.85, '#ffdf72'), (1, '#fff6c4')), step(.085, .045, brow_) * step(-.55, -.2, nl[..., 2]))
        eye_ = np.hypot(np.hypot(ax_ - .84, (q[..., 1] + .78) * .75), (q[..., 2] - .46) * 1.25)
        c = mix(c, rgb('#0a1238'), step(.50, .34, eye_) * .85)
        c = mix(c, rgb('#ff5a4a'), step(.02, .008, np.abs(eye_ - .52)) * .0)
        war = step(.055, .03, np.abs(q[..., 2] + .02 + .22 * (q[..., 1] + 1.0))) * step(-1.75, -1.55, q[..., 1]) * step(-.55, -.75, q[..., 1]) * (ax_ > .4)
        c = mix(c, rgb(look['war']), war * .9)
        lip = step(-.36, -.48, q[..., 2]) * (q[..., 1] < -.05)
        c = mix(c, rgb('#f7d594'), lip * .85)
        inner = (nl[..., 2] < -.1) & (ax_ < .56) & (q[..., 1] < -.1) & (q[..., 2] < -.22)
        c = mix(c, ramp(fine, (.2, '#8d1238'), (.8, '#d8395a')), inner * 1.0)
        c = mix(c, rgb('#16082a'), step(.17, .10, np.hypot(np.hypot(ax_ - .40, (q[..., 1] + 2.84) * .7), q[..., 2] - .42)))
        out[m] = c[m]

        m = pid == JAW
        q = P @ Ji[:3, :3].T + Ji[:3, 3]
        nl = unit(N_ @ Ji[:3, :3].T)
        c = ramp(np.clip(.5 - .5 * nl[..., 2] + (soft - .5) * .2, 0, 1), *zip((0, .45, .62, 1), look['jaw']))
        seg = (q[..., 1] / .30) % 1
        c = mix(c, rgb('#a8662c'), step(.10, .04, np.minimum(seg, 1 - seg)) * step(-.25, -.6, nl[..., 2]) * .7)
        inner = (nl[..., 2] > .0) & (np.abs(q[..., 0]) < .46) & (q[..., 2] > -.78) & (q[..., 1] < .0) & (q[..., 1] > -2.32)
        c = mix(c, ramp(fine, (.2, '#8d1238'), (.8, '#d8395a')), inner * 1.0)
        c = mix(c, rgb('#ffd267'), (q[..., 1] < -2.15) * step(-.95, -1.05, q[..., 2]))
        out[m] = c[m]

        m = pid == FIN
        f_ = (a * np.maximum(ex, 1)) % 1
        ray = np.minimum(f_, 1 - f_)
        c = ramp(u + (soft - .5) * .25, *zip((0, .25, .55, .82, 1), look['fin']))
        c = mix(c, rgb(look['ray']), step(.10, .045, ray) * .75)
        c = mix(c, rgb(look['edge']), step(.17, .13, ray) * step(.10, .13, ray) * .35)
        c = mix(c, c * .78, step(.5, .7, np.sin(a * np.maximum(ex, 1) * TAU * 3)) * .5)
        out[m] = c[m]

        m = pid == MANE
        st = .5 + .5 * np.sin(a * TAU * 4 + u * 3 + soft * 5)
        c = ramp(u + (st - .5) * .24, *zip((0, .18, .45, .72, 1), look['mane']))
        c = mix(c, rgb(look['sheen']), step(.90, .97, st) * step(.12, .3, u) * .5)
        out[m] = c[m]
        m = pid == HORN
        groove = .5 + .5 * np.sin(u * 60)
        c = ramp(u + (soft - .5) * .1, (0, '#7a3f18'), (.22, '#c9822c'), (.55, '#f6c65a'), (1, '#fff4cf'))
        out[m] = mix(c, rgb('#8a4a1c'), step(.74, .9, groove) * step(.75, .4, u) * .7)[m]
        m = pid == FANG
        out[m] = ramp(u, (0, '#c08a5c'), (.35, '#f7e8c8'), (1, '#fffef6'))[m]
        m = pid == CLAW
        out[m] = ramp(u, (0, '#7a5a3a'), (.3, '#e9d3a4'), (1, '#fffbe9'))[m]
        m = pid == WHISK
        out[m] = ramp(u, *zip((0, .35, .7, 1), look['whisk']))[m]
        m = pid == TONGUE
        out[m] = ramp(u, (0, '#7d1234'), (.6, '#e0486a'), (1, '#ff8fa0'))[m]
        m = pid == LIMB
        t = np.abs(a - .5) * 2
        sh, ln, val = scales(u, a, np.maximum(3, np.round(ex / .34)), 12)
        c = ramp(np.clip(t / .8 + (soft - .5) * .2, 0, 1), *back_) * (.68 + .45 * sh)[..., None]
        c = mix(c, rgb(line_), ln * .6)
        out[m] = mix(c, ramp(soft, (.2, '#e8bd72'), (.8, '#fbe6b4')), step(.80, .86, t) * .9)[m]
        m = pid == RINGS
        c = ramp(np.abs(((u * 4) % 1) - .5) * 2 + (soft - .5) * .3, (0, '#8a4d0c'), (.45, '#e3a126'), (.8, '#ffd960'), (1, '#fff3b8'))
        out[m] = mix(c, rgb('#7a3a08'), step(.75, .9, np.sin(a * TAU * 24)) * step(.12, .06, np.abs(u - .5)) * .6)[m]
        m = pid == RUBY
        out[m] = ramp(u, *zip((0, .5, 1), look['gem']))[m]
        m = pid == CRYSTAL
        out[m] = ramp(u + .12 * np.cos(a * TAU * 5), (0, '#0a4fc0'), (.35, '#17a6ff'), (.7, '#8df0ff'), (1, '#ffffff'))[m]
        m = pid == IRIS
        r = 1 - u
        ex_, ez_ = r * np.cos(a * TAU), r * np.sin(a * TAU)
        eye = ramp(r, (0, '#fff7a0'), (.13, '#ffe02e'), (.30, '#ff9417'), (.42, '#d92f0e'), (.45, '#2a0410'), (.50, '#2a0410'), (.54, '#ffd98f'), (1, '#c4552a'))
        eye = mix(eye, rgb('#1c0410'), step(1.12, .92, (ex_ / .32) ** 2 + (ez_ / .075) ** 2))
        out[m] = mix(eye, rgb('#ffffff'), step(1.2, .8, ((ex_ - .16) / .07) ** 2 + ((ez_ + .12) / .055) ** 2))[m]
        m = pid == PEARL
        sw = .5 + .5 * np.sin(a * TAU * 2 + u * 9 + fbm(P, 1.6, 2, 21) * 5)
        out[m] = ramp(sw, (0, '#0470c4'), (.35, '#12aeea'), (.7, '#5fe2ff'), (1, '#dcffff'))[m]
        glow = (pid == IRIS) | (pid == PEARL) | (pid == RUBY) | (pid == CRYSTAL)
        L = dict(L, ao=np.maximum(L['ao'], .30), cav=np.where((pid == FIN)[..., None] | (pid == MANE)[..., None], np.maximum(L['cav'], .45), L['cav']))
        done_ = ink(out, L, look['ink'])
        return np.where(glow[..., None], out, np.clip(done_ * (1 + (fine[..., None] - .5) * .08), 0, 1))

    # ---------------------------------------------------------------- moves
    spine = neck + ['head']
    S_ = lambda pts, sides: [(*p_, 1, *(sides if np.isscalar(sides[0]) else sides[i_])) for i_, p_ in enumerate(pts)]
    rise = [(0, -1, 0), (0, -1, 0), (0, -1, 0), (0, -.9, -.4), (0, -.5, -.9), (0, .1, -1), (0, .3, -1), (0, .3, -1)]
    base = [(1.2, 2.6, -1.2)]
    TARGET = {
        'rear': (spine, S_(base + [(1.7, 3.3, .6), (1.6, 4.1, 2.6), (.7, 4.2, 4.7), (.1, 3.1, 6.3), (0, 1.5, 6.6), (0, .2, 5.9), (0, -2.6, 4.5)], rise)),
        'blast': (spine, S_(base + [(1.5, 2.7, .5), (1.2, 2.2, 2.4), (.5, .9, 4.0), (.1, -1.0, 4.7), (0, -2.9, 4.3), (0, -4.2, 3.7), (0, -7.0, 2.2)], rise)),
        'bite': (spine, S_(base + [(1.5, 2.6, .5), (1.2, 1.7, 2.1), (.5, 0.0, 3.4), (.1, -2.1, 3.7), (0, -4.2, 3.1), (0, -5.4, 2.4), (0, -8.0, .9)], rise)),
        'tall': (spine, S_(base + [(1.6, 2.9, .6), (1.4, 3.3, 2.8), (.6, 3.0, 5.0), (.1, 1.6, 6.5), (0, -.2, 6.9), (0, -1.4, 6.8), (0, -4.3, 7.4)], rise)),
        'coil': (tail, S_([(5.7, -.5, -1.2), (6.6, .3, .4), (8.0, 1.2, 1.4), (9.2, 2.4, 2.6), (9.4, 3.8, 3.8), (8.8, 4.8, 4.6)], (-.6, -1, .1))),
        'lash': (tail, S_([(5.7, -.5, -1.2), (5.6, -2.3, .5), (4.4, -4.6, .9), (2.2, -6.2, .8), (-.4, -6.9, .7), (-2.8, -6.6, .8)], (0, 0, -1))),
        'lift_r': (limbs['r'], S_([(-.35, 1.95, 3.15), (-1.9, 1.5, 3.2), (-3.0, .4, 3.6), (-2.9, -1.0, 4.4), (-2.4, -1.9, 5.0)], (0, -.2, -1))),
        'claw_up': (limbs['l'], S_([(1.9, 1.95, 3.0), (3.1, 1.7, 3.2), (4.2, .9, 4.0), (4.4, -.4, 5.0), (4.0, -1.4, 5.6)], (0, -.3, -1))),
        'claw_hit': (limbs['l'], S_([(1.9, 1.95, 3.0), (2.8, .5, 2.3), (2.6, -1.6, 1.6), (1.6, -3.2, 1.3), (.4, -4.0, 1.3)], (0, 0, -1))),
    }
    TURN = {k_: (names, rig.reach(names, rows)) for k_, (names, rows) in TARGET.items()}
    TAIL_IN = rig.frame(tail[0]).inverted()

    def add_r(p, bone, r, k_=1.0):
        e = p.setdefault(bone, {})
        e['r'] = tuple(i + j * k_ for i, j in zip(e.get('r', (0, 0, 0)), r))

    def go(p, *steps):
        """steps of (shape, 0..1); for one bone the later shape wins as it grows."""
        for sh, k_ in steps:
            names, qs = TURN[sh]
            for b_, q_ in zip(names, qs):
                e = p.setdefault(b_, {})
                e['q'] = e.get('q', Quaternion()).slerp(q_, k_)
        return p

    def idle(t, T_=4.8):
        w1 = TAU * t / T_
        p = {}
        for i, b_ in enumerate(neck):
            p[b_] = dict(r=(1.6 * math.sin(w1 - i * .55), 0, 2.4 * math.sin(w1 + .6 - i * .5)))
        p['head'] = dict(r=(3.0 * math.sin(w1 - 3.4), 2.4 * math.sin(w1), -4.5 * math.sin(w1 - 2.6)))
        p['jaw'] = dict(r=(-7 + 3.5 * math.sin(2 * w1), 0, 0))
        for i, b_ in enumerate(loop):
            p[b_] = dict(r=(2.2 * math.sin(w1 - i * .8), 0, 1.5 * math.cos(w1 - i * .6)))
        for i, b_ in enumerate(coil):
            p[b_] = dict(r=(2.0 * math.sin(w1 + 2 - i * .8), 0, 1.6 * math.cos(w1 + 1 - i * .6)))
        for i, b_ in enumerate(tail):
            p[b_] = dict(r=((1.5 + 1.3 * i) * math.sin(w1 - i * .7), 0, (1.8 + 1.7 * i) * math.sin(w1 + 1.2 - i * .75)))
        for n_, s_ in (('l', 1), ('r', -1)):
            p['ear_' + n_] = dict(r=(0, 0, s_ * 9 * math.sin(2 * w1 + .5)))
            for i, b_ in enumerate(whisk[n_]):
                p[b_] = dict(r=((5 + 6 * i) * math.sin(w1 * 2 - i * .9 + (s_ < 0)), 0, s_ * (4 + 5 * i) * math.cos(w1 - i * .8)))
            for i, b_ in enumerate(limbs[n_]):
                p[b_] = dict(r=(2.4 * math.sin(w1 - .7 - i * .5), 0, s_ * 1.8 * math.cos(w1 - i * .5)))
        return p

    def bite(t):
        back = ease(t, .5, .95)
        a_, b_ = ease(t, 0, .19) * (1 - back), snap(t, .17, .30) * (1 - back)
        p = go(idle(t, .95), ('rear', a_ * .55), ('bite', b_))
        add_r(p, 'jaw', (1, 0, 0), 26 * ease(t, .05, .24) * (1 - snap(t, .27, .34)) - 11 * ease(t, .3, .36) * (1 - back))
        return p

    def claw(t):
        back = ease(t, .5, .95)
        a_, b_ = ease(t, 0, .20) * (1 - back), snap(t, .18, .30) * (1 - back)
        p = go(idle(t, .95), ('claw_up', a_), ('claw_hit', b_), ('blast', b_ * .45))
        add_r(p, 'jaw', (1, 0, 0), 14 * b_)
        return p

    def breath(t):
        """Rears back and breathes in, then blows from 1.1 s to 1.9 s."""
        back = ease(t, 2.05, 2.9)
        a_, b_ = ease(t, 0, .75) * (1 - back), snap(t, .95, 1.10) * (1 - back)
        shake = math.sin(t * 58) * b_ * (1 - ease(t, 1.8, 2.0))
        p = go(idle(t, 2.9), ('rear', a_), ('lift_r', a_), ('blast', b_))
        add_r(p, 'jaw', (1, 0, 0), -6 * a_ * (1 - b_) + 30 * b_)
        add_r(p, 'head', (1.1 * shake, 0, 1.3 * shake))
        for n_, s_ in (('l', 1), ('r', -1)):
            add_r(p, 'ear_' + n_, (0, 0, s_ * 26), a_)
        for i, n_ in enumerate(neck):
            sw = 1 + .10 * a_ * (1 - b_) * math.exp(-((t - .35 - i * .07) / .16) ** 2)
            p[n_]['s'] = (sw, 1, sw)
        return p

    def sweep_(t):
        """The tail winds up behind and lashes across the front at 1.05 s."""
        back = ease(t, 1.5, 2.4)
        a_, b_ = ease(t, 0, .75) * (1 - back), snap(t, .86, 1.08) * (1 - back)
        p = go(idle(t, 2.4), ('coil', a_), ('tall', a_ * .7), ('lash', b_), ('rear', b_ * .6))
        add_r(p, 'jaw', (1, 0, 0), 18 * a_)
        # The tail surfaces closer to the front and grows with the blow.
        grow = 1 + .12 * a_ + .38 * b_
        p[tail[0]]['s'] = (grow, grow, grow)
        p[tail[0]]['t'] = tuple(TAIL_IN @ Vector((-1.5 * b_, -2.3 * b_, .4 * b_)))
        return p

    def roar(t):
        k_ = ease(t, 0, .4) * (1 - ease(t, 1.45, 2.0))
        sh = math.sin(t * 54) * k_
        p = go(idle(t, 2.0), ('tall', k_), ('claw_up', k_ * .7), ('lift_r', k_ * .7))
        add_r(p, 'jaw', (1, 0, 0), 27 * k_)
        add_r(p, 'head', (sh, 0, 1.6 * sh))
        for n_, s_ in (('l', 1), ('r', -1)):
            add_r(p, 'ear_' + n_, (0, 0, s_ * 24), k_)
        return p

    clips = [('Idle', 4.8, idle), ('AttackA', .95, bite), ('AttackB', .95, claw), ('Breath', 2.9, breath), ('Sweep', 2.4, sweep_), ('Roar', 2.0, roar)]
    if stage == 2:
        # the wings beat slowly, and spread wide with every big move
        def winged(pose, long_, spread):
            def moved(t):
                p = pose(t)
                k = math.sin(math.pi * min(1, max(0, t / long_)))
                for s_, n_ in ((1, 'l'), (-1, 'r')):
                    p['wing_' + n_] = dict(r=(9 * math.sin(TAU * t / long_) - spread * .4 * k, 0, s_ * (4 * math.cos(TAU * t / long_) + spread * .6 * k)))
                return p
            return moved
        wide = {'Breath': 26, 'Sweep': 22, 'Roar': 34}
        clips = [(n_, t_, winged(f_, t_, wide.get(n_, 8 if n_ != 'Idle' else 0))) for n_, t_, f_ in clips]
    return pieces, rig, paint, clips


BUILDERS = {'kraken': kraken, 'kraken2': lambda: kraken(2), 'kraken3': lambda: kraken(3), 'dragon': dragon, 'dragon2': lambda: dragon(2)}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in WANT:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        try:
            bpy.ops.preferences.addon_enable(module='cycles')
        except Exception:
            pass
        pieces, rig, paint, clips = BUILDERS[name]()
        info, atlas = K.assemble(name, pieces, rig, paint, os.path.join(OUT, f'{name}.glb'), clips=clips)
        atlas.filepath_raw = os.path.join(OUT, f'{name}_atlas.png')
        atlas.file_format = 'PNG'
        atlas.save()
        print('BUILT', name, info, round(os.path.getsize(os.path.join(OUT, f'{name}.glb')) / 1024), 'KB')
