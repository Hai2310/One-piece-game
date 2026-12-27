#!/usr/bin/env python3
"""Models the spirits that ride on hero moves: fist, palm, boot, dragon, hound, tiger, bird, hawk, snake, shark, demon, ring, hoof.

Bodies are soft unions of simple shapes turned into a skin; horns, teeth and feathers are added as plain pieces.
All look along +z with +y up and are about two units long.  Run: python3 scripts/fx_lab/spirits.py
Writes public/assets/fx/spirits.bin: u32 length of a JSON table, the table, then for each model
int16 place x/y/z + int16 part, int8 normal x/y/z + int8 side (0 body axis … 127 outer tip of a wing), u16 corners.
"""
import json, struct, sys, os
import numpy as np

BODY, EYE, DARK, BONE, LINE = 0, 1, 2, 3, 4
# A feather tells instead how far out along it a corner lies: 100 at its root … 900 at its tip.
PLUME = 100
V = lambda *a: np.array(a, dtype=np.float64)


# ---- soft shapes: functions of points (n, 3) to a distance
def ball(c, r):
    c, r = V(*c), V(*(r if np.ndim(r) else (r, r, r)))
    def f(p):
        q = (p - c) / r
        l = np.linalg.norm(q, axis=1)
        return (l - 1) * l / np.maximum(np.linalg.norm(q / r, axis=1), 1e-6)
    return f

def rod(a, b, ra, rb=None, flat=(1, 1, 1)):
    a, b, rb, s = V(*a), V(*b), ra if rb is None else rb, V(*flat)
    def f(p):
        pa, ba = (p - a) / s, (b - a) / s
        h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
        return (np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)) * s.min()
    return f

def block(c, half, r):
    c, half = V(*c), V(*half)
    def f(p):
        q = np.abs(p - c) - half + r
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
    return f

def both(shape):
    """The same on the left and on the right."""
    return lambda p: shape(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1))

def melt(k, *shapes):
    def f(p):
        d = shapes[0](p)
        for s in shapes[1:]:
            e = s(p)
            h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
            d = e + (d - e) * h - k * h * (1 - h)
        return d
    return f

def cut(a, b, k=0.03):
    def f(p):
        d, e = a(p), -b(p)
        h = np.clip(0.5 - 0.5 * (e - d) / k, 0, 1)
        return e + (d - e) * h + k * h * (1 - h)
    return f


def skin(f, lo, hi, step, parts=()):
    """Skin of the shape f < 0. `parts`: (shape, part) pairs; a corner inside such a shape gets that part."""
    lo, hi = V(*lo), V(*hi)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), axis=-1)
    d = f(grid.reshape(-1, 3)).reshape(n)
    offs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    take = lambda o: d[o[0]:n[0] - 1 + o[0], o[1]:n[1] - 1 + o[1], o[2]:n[2] - 1 + o[2]]
    corner = {o: take(o) for o in offs}
    total, count = np.zeros((*(n - 1), 3)), np.zeros(n - 1)
    for a in offs:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if i == ax else a[i] for i in range(3))
            da, db = corner[a], corner[b]
            hit = (da < 0) != (db < 0)
            t = np.where(hit, da / np.where(hit, da - db, 1), 0)
            for i in range(3):
                total[..., i] += hit * (a[i] + (t if i == ax else 0))
            count += hit
    used = count > 0
    ids = -np.ones(n - 1, dtype=int)
    ids[used] = np.arange(used.sum())
    base = np.stack(np.nonzero(used), axis=1)
    p = lo + (base + total[used] / count[used][:, None]) * step
    faces = []
    for ax in range(3):
        o1, o2 = [(1, 2), (2, 0), (0, 1)][ax]
        s0 = [slice(1, n[i] - 1) for i in range(3)]
        s0[ax] = slice(0, n[ax] - 1)
        s1 = list(s0)
        s1[ax] = slice(1, n[ax])
        a, b = d[tuple(s0)] < 0, d[tuple(s1)] < 0
        at = np.stack(np.nonzero(a != b), axis=1)
        flip = a[a != b]
        for i in (o1, o2):
            at[:, i] += 1
        def cell(da, db):
            q = at.copy()
            q[:, o1] -= da
            q[:, o2] -= db
            return ids[q[:, 0], q[:, 1], q[:, 2]]
        q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], axis=1)
        q[~flip] = q[~flip][:, ::-1]
        faces.append(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
    e = 0.004
    def slope(p):
        g = np.stack([f(p + e * np.eye(3)[i]) - f(p - e * np.eye(3)[i]) for i in range(3)], axis=1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    for _ in range(3):
        p = p - np.clip(f(p), -step, step)[:, None] * slope(p) * 0.8
    part = np.zeros(len(p), dtype=int)
    for shape, k in parts:
        part[shape(p) < 0] = k
    return p, slope(p), np.concatenate(faces), part, np.zeros(len(p))


def tube(points, radii, part, sides=6):
    pts, out, idx = [V(*p) for p in points], [], []
    nrm = []
    up = V(0.13, 1, 0.21)
    for i, p in enumerate(pts):
        t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        t /= np.linalg.norm(t)
        x = np.cross(t, up); x /= np.linalg.norm(x)
        y = np.cross(x, t)
        for k in range(sides):
            a = 2 * np.pi * k / sides
            q = x * np.cos(a) + y * np.sin(a)
            out.append(p + q * radii[i]); nrm.append(q)
    for i in range(len(pts) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            idx += [(a, b, b + sides), (a, b + sides, a + sides)]
    return np.array(out), np.array(nrm), np.array(idx), np.full(len(out), part), np.zeros(len(out))

def arch(a, b, c, r0, part, steps=6, tip=0.01, sides=6):
    a, b, c = V(*a), V(*b), V(*c)
    t = np.linspace(0, 1, steps)
    return tube([(1 - s) ** 2 * a + 2 * s * (1 - s) * b + s * s * c for s in t], [r0 * (1 - s) ** 0.8 + tip for s in t], part, sides)

def mirror(m):
    p, n, f, part, side = m
    k = V(-1, 1, 1)
    return p * k, n * k, f[:, ::-1], part, side

def join(*ms):
    out, at = [[], [], [], [], []], 0
    for m in ms:
        out[0].append(m[0]); out[1].append(m[1]); out[2].append(m[2] + at); out[3].append(m[3]); out[4].append(m[4])
        at += len(m[0])
    return tuple(np.concatenate(o) for o in out)

def pair(m):
    return join(m, mirror(m))

def blade(a, b, wide, up, part, side0=0.0, side1=0.0, thick=0.035, belly=0.55):
    """A flat leaf from a to b: feather, fin, ear."""
    a, b, up = V(*a), V(*b), V(*up)
    t = b - a
    x = np.cross(t, up); x /= np.linalg.norm(x)
    u = np.cross(x, t); u /= np.linalg.norm(u)
    m, q = a + t * belly, a + t * 0.2
    pts = [a, q + x * wide * 0.7, m + x * wide, b, m - x * wide, q - x * wide * 0.7, m + u * thick, m - u * thick]
    nr = [u, u * 0.6 + x * 0.8, u * 0.6 + x * 0.8, u, u * 0.6 - x * 0.8, u * 0.6 - x * 0.8, u, -u]
    f = []
    for top in (6, 7):
        for i in range(6):
            j = (i + 1) % 6
            f.append((i, j, top) if top == 6 else (j, i, top))
    s = [side0, side0, side1, side1, side1, side0, side1, side1]
    return np.array(pts), np.array(nr), np.array(f), np.full(8, part), np.array(s)

def teeth(points, down, size, part=BONE):
    out = []
    for p in points:
        p = V(*p)
        out.append(tube([p, p + V(*down) * size], [size * 0.3, 0.004], part, 4))
    return join(*out)


# ---- the models
def fist():
    fingers = []
    for i in range(4):
        x, dy = -0.36 + 0.24 * i, [0.0, 0.035, 0.03, -0.02][3 - i]
        fingers += [rod((x, 0.27 + dy, 0.2), (x, -0.16, 0.36), 0.135, 0.125), rod((x, -0.16, 0.36), (x, -0.26, 0.08), 0.122, 0.11), rod((x, 0.27 + dy, 0.2), (x * 0.95, 0.2, -0.3), 0.13, 0.15)]
    hand = melt(0.05, *fingers)
    f = melt(0.09, hand, block((0, 0.0, -0.18), (0.45, 0.33, 0.3), 0.16), rod((0, 0, -0.4), (0, 0, -1.25), 0.3, 0.26))
    thumb = melt(0.04, rod((-0.42, -0.08, -0.12), (-0.38, -0.27, 0.28), 0.15, 0.14), rod((-0.38, -0.27, 0.28), (-0.02, -0.3, 0.44), 0.135, 0.12))
    return skin(melt(0.03, f, thumb), (-0.7, -0.65, -1.6), (0.65, 0.6, 0.65), 0.062)

def palm():
    fingers = []
    for i in range(4):
        x, l = -0.33 + 0.22 * i, [0.6, 0.76, 0.8, 0.68][i]
        a, m = (x, 0.3, 0.0), (x * 1.18, 0.3 + l * 0.52, 0.05)
        fingers += [rod(a, m, 0.118, 0.108), rod(m, (x * 1.32, 0.3 + l, 0.02), 0.108, 0.088)]
    f = melt(0.05, *fingers, block((0, -0.04, -0.02), (0.44, 0.44, 0.15), 0.13))
    f = melt(0.1, f, ball((0.27, -0.24, 0.1), (0.2, 0.26, 0.13)), ball((-0.27, -0.2, 0.08), (0.16, 0.25, 0.1)), rod((0, -0.4, -0.05), (0, -1.1, -0.22), 0.27, 0.23))
    thumb = melt(0.05, rod((0.36, -0.2, 0.08), (0.62, 0.1, 0.16), 0.13, 0.12), rod((0.62, 0.1, 0.16), (0.7, 0.4, 0.13), 0.115, 0.092))
    return skin(melt(0.05, f, thumb), (-0.75, -1.4, -0.55), (0.95, 1.25, 0.4), 0.066)

def boot():
    f = melt(0.08, block((0, 0.1, 0.05), (0.23, 0.62, 0.12), 0.11), ball((0, 0.42, -0.06), (0.22, 0.3, 0.17)), block((0, -0.42, 0.06), (0.2, 0.18, 0.17), 0.08),
             rod((0, -0.32, -0.1), (0, -0.22, -0.55), 0.22, 0.2), rod((0, -0.22, -0.55), (0, -0.12, -1.4), 0.2, 0.27))
    return skin(f, (-0.45, -0.8, -1.8), (0.45, 0.95, 0.4), 0.066)

def dragon():
    skull = melt(0.16, ball((0, 0.16, -0.2), (0.4, 0.33, 0.48)), rod((0, 0.13, 0.05), (0, 0.06, 0.82), 0.27, 0.17, (1.15, 0.85, 1)), ball((0, 0.15, 0.9), (0.2, 0.13, 0.15)),
                 both(rod((0.17, 0.36, 0.3), (0.33, 0.46, -0.3), 0.09, 0.11)), both(ball((0.32, -0.02, -0.16), (0.19, 0.24, 0.3))))
    jaw = melt(0.1, rod((0, -0.24, -0.15), (0, -0.5, 0.62), 0.22, 0.12, (1.2, 0.8, 1)), ball((0, -0.5, 0.64), (0.15, 0.09, 0.13)))
    neck = rod((0, -0.04, -0.4), (0, -0.2, -1.7), 0.42, 0.36)
    throat = rod((0, -0.13, -0.2), (0, -0.25, 1.0), 0.2, 0.12, (1.2, 0.8, 1))
    f = cut(melt(0.12, skull, jaw, neck), throat, 0.04)
    m = skin(f, (-0.75, -0.85, -2.2), (0.75, 0.8, 1.2), 0.078, [(rod((0, -0.13, -0.1), (0, -0.26, 0.8), 0.215, 0.14, (1.2, 0.8, 1)), DARK)])
    s = 0.13
    up = [(sgn * (0.2 - 0.05 * i), -0.01 - 0.005 * i, 0.2 + 0.19 * i) for i in range(4) for sgn in (-1, 1)] + [(0.07, 0.0, 0.98), (-0.07, 0.0, 0.98)]
    lo = [(sgn * (0.19 - 0.035 * i), -0.36 - 0.05 * i, 0.12 + 0.17 * i) for i in range(4) for sgn in (-1, 1)]
    return join(m, teeth(up, (0, -1, 0.1), 0.16), teeth(lo, (0, 1, 0.12), 0.13),
                pair(skin(ball((0.235, 0.3, 0.2), (0.075, 0.07, 0.12)), (0.1, 0.18, 0.02), (0.36, 0.42, 0.38), 0.06, [(lambda p: np.full(len(p), -1.0), EYE)])),
                pair(arch((0.2, 0.4, -0.35), (0.42, 0.85, -0.6), (0.4, 1.0, -1.35), 0.1, BONE, 7)), pair(arch((0.36, 0.1, -0.4), (0.75, 0.2, -0.7), (0.8, 0.42, -1.25), 0.075, BONE, 5)),
                pair(arch((0.33, -0.2, -0.35), (0.62, -0.3, -0.65), (0.66, -0.25, -1.1), 0.06, BONE, 5)),
                pair(arch((0.17, 0.1, 0.92), (0.75, 0.25, 0.8), (0.8, 0.0, -0.3), 0.035, LINE, 8, 0.012, 5)),
                *[blade((0, 0.42 - 0.03 * i, -0.3 - 0.32 * i), (0, 0.78 - 0.06 * i, -0.62 - 0.36 * i), 0.13, (1, 0, 0), BONE) for i in range(4)])

def hound():
    skull = melt(0.13, ball((0, 0.17, -0.16), (0.4, 0.34, 0.4)), rod((0, 0.08, 0.12), (0, 0.0, 0.76), 0.24, 0.145), both(rod((0.13, 0.3, 0.22), (0.31, 0.42, -0.1), 0.075, 0.09)), both(ball((0.3, -0.03, -0.1), (0.2, 0.25, 0.28))))
    jaw = rod((0, -0.27, -0.1), (0, -0.52, 0.54), 0.2, 0.1, (1.05, 0.8, 1))
    neck = rod((0, 0.0, -0.35), (0, -0.1, -1.6), 0.44, 0.38)
    f = cut(melt(0.1, skull, jaw, neck), rod((0, -0.16, -0.12), (0, -0.28, 0.9), 0.19, 0.11, (1.1, 0.85, 1)), 0.04)
    m = skin(f, (-0.75, -0.8, -2.1), (0.75, 0.75, 1.05), 0.075, [(ball((0, 0.07, 0.87), (0.1, 0.08, 0.09)), DARK), (rod((0, -0.16, -0.05), (0, -0.28, 0.72), 0.205, 0.13, (1.1, 0.85, 1)), DARK)])
    up = [(sgn * x, -0.05 - 0.02 * i, z) for i, (x, z) in enumerate([(0.18, 0.3), (0.16, 0.46), (0.135, 0.62), (0.09, 0.78)]) for sgn in (-1, 1)]
    lo = [(sgn * x, y, z) for x, y, z in [(0.16, -0.36, 0.2), (0.13, -0.42, 0.36), (0.09, -0.47, 0.52)] for sgn in (-1, 1)]
    fur = [blade((0.3, y, z), (0.62, y - 0.02 + dy, z - 0.55), 0.13, (0.2, 1, 0), BODY) for y, z, dy in [(0.2, -0.3, 0.12), (0.0, -0.2, 0.0), (-0.2, -0.25, -0.14), (0.05, -0.75, 0.05), (-0.18, -0.8, -0.1)]]
    return join(m, teeth(up, (0, -1, 0.1), 0.17), teeth(lo, (0, 1, 0.1), 0.13), *[pair(x) for x in fur],
                pair(blade((0.2, 0.36, -0.12), (0.38, 0.98, -0.42), 0.17, (0, 0.2, 1), BODY, thick=0.06, belly=0.3)),
                pair(skin(ball((0.2, 0.235, 0.24), (0.075, 0.05, 0.1)), (0.08, 0.14, 0.1), (0.32, 0.33, 0.38), 0.05, [(lambda p: np.full(len(p), -1.0), EYE)])),
                *[blade((0, 0.42 - 0.04 * i, -0.25 - 0.33 * i), (0, 0.72 - 0.06 * i, -0.62 - 0.36 * i), 0.14, (1, 0, 0), BODY) for i in range(4)])

def tiger():
    skull = melt(0.12, ball((0, 0.13, -0.08), (0.5, 0.42, 0.44)), both(ball((0.13, -0.09, 0.38), (0.19, 0.15, 0.22))), rod((0, 0.16, 0.25), (0, 0.05, 0.52), 0.14, 0.09), both(rod((0.13, 0.28, 0.3), (0.36, 0.38, 0.12), 0.075, 0.085)), both(ball((0.36, -0.08, 0.0), (0.2, 0.26, 0.26))))
    jaw = melt(0.08, rod((0, -0.33, -0.05), (0, -0.5, 0.32), 0.24, 0.16, (1.15, 0.75, 1)), ball((0, -0.52, 0.36), (0.15, 0.1, 0.13)))
    neck = rod((0, 0, -0.35), (0, -0.05, -1.6), 0.5, 0.44)
    f = cut(melt(0.1, skull, jaw, neck), rod((0, -0.25, -0.1), (0, -0.31, 0.75), 0.2, 0.17, (1.25, 0.8, 1)), 0.04)
    m = skin(f, (-0.8, -0.85, -2.15), (0.8, 0.75, 0.85), 0.078, [(ball((0, 0.05, 0.59), (0.1, 0.07, 0.08)), DARK), (rod((0, -0.25, -0.05), (0, -0.31, 0.6), 0.215, 0.185, (1.25, 0.8, 1)), DARK)])
    up = [(0.17, -0.2, 0.48), (-0.17, -0.2, 0.48)]
    small = [(sgn * x, -0.2, z) for x, z in [(0.05, 0.56), (0.105, 0.54), (0.25, 0.3)] for sgn in (-1, 1)]
    lo = [(0.12, -0.45, 0.42), (-0.12, -0.45, 0.42)]
    fur = [blade((0.38, y, z), (0.74, y + dy, z - 0.42), 0.13, (0.2, 1, 0), BODY) for y, z, dy in [(0.16, -0.12, 0.12), (-0.04, -0.05, 0.0), (-0.24, -0.08, -0.12), (0.1, -0.6, 0.08), (-0.15, -0.65, -0.1)]]
    stripes = [arch((0.02, 0.55 - 0.02 * i, 0.1 - 0.17 * i), (0.22, 0.58 - 0.02 * i, -0.02 - 0.17 * i), (0.44, 0.36 - 0.03 * i, -0.02 - 0.2 * i), 0.045, DARK, 5) for i in range(3)]
    stripes += [arch((0.5, 0.3 - 0.1 * i, -0.65 - 0.25 * i), (0.56, 0.1 - 0.1 * i, -0.62 - 0.25 * i), (0.5, -0.1 - 0.05 * i, -0.68 - 0.25 * i), 0.045, DARK, 5) for i in range(2)]
    return join(m, teeth(up, (0, -1, 0.08), 0.26), teeth(small, (0, -1, 0.05), 0.09), teeth(lo, (0, 1, 0.05), 0.19), *[pair(x) for x in fur + stripes],
                pair(skin(ball((0.36, 0.52, -0.14), (0.15, 0.16, 0.07)), (0.12, 0.3, -0.3), (0.6, 0.76, 0.02), 0.08, [(ball((0.36, 0.52, -0.05), (0.09, 0.1, 0.06)), DARK)])),
                pair(skin(ball((0.2, 0.2, 0.32), (0.085, 0.055, 0.07)), (0.08, 0.1, 0.2), (0.33, 0.3, 0.44), 0.05, [(lambda p: np.full(len(p), -1.0), EYE)])))

def bird():
    f = melt(0.12, ball((0, 0, 0), (0.2, 0.19, 0.42)), rod((0, 0.06, 0.3), (0, 0.17, 0.66), 0.13, 0.1), ball((0, 0.2, 0.75), (0.12, 0.115, 0.15)), both(rod((0.12, 0.07, 0.18), (0.62, 0.13, 0.26), 0.11, 0.06)), both(rod((0.62, 0.13, 0.26), (1.1, 0.12, 0.08), 0.06, 0.03)), rod((0, 0, -0.3), (0, 0.02, -0.62), 0.13, 0.05))
    m = skin(f, (-1.3, -0.35, -0.8), (1.3, 0.45, 1.0), 0.072)
    m[4][:] = np.clip((np.abs(m[0][:, 0]) - 0.15) / 1.6, 0, 1)
    parts = [m, tube([(0, 0.18, 0.84), (0, 0.17, 0.95), (0, 0.11, 1.06)], [0.055, 0.035, 0.006], BONE, 5)]
    tips = []
    for i in range(9):
        s = i / 8
        root = V(0.2 + 0.9 * s, 0.1, 0.2 - 0.14 * s + 0.1 * np.sin(np.pi * s))
        ang = np.radians(8 + 82 * s ** 1.5)
        l = 0.62 + 0.62 * np.sin(np.pi * (0.18 + 0.62 * s))
        tips.append((root, root + V(np.sin(ang) * l, 0.02 + 0.1 * s, -np.cos(ang) * l), 0.105))
    for i in range(6):
        s = i / 5
        root = V(0.18 + 0.72 * s, 0.14, 0.24 - 0.05 * s)
        ang = np.radians(10 + 50 * s)
        tips.append((root, root + V(np.sin(ang) * 0.46, 0.05, -np.cos(ang) * 0.46), 0.09))
    parts += [pair(blade(a, b, w, (0, 1, 0), BODY, min(1, a[0] / 1.7), min(1, b[0] / 1.7), 0.02)) for a, b, w in tips]
    for x, l in [(0, 1.5), (0.12, 1.3), (0.24, 1.05), (0.34, 0.8)]:
        t = blade((x * 0.3, 0.02, -0.5), (x * 1.7, 0.0, -0.5 - l), 0.09, (0, 1, 0), BODY, 0, 0, 0.02, 0.75)
        parts.append(t if x == 0 else pair(t))
    parts += [arch((0, 0.28, 0.75), (0, 0.5, 0.6), (0, 0.5 - 0.09 * i, 0.3 - 0.1 * i), 0.035, LINE, 5) for i in range(3)]
    parts.append(pair(skin(ball((0.09, 0.225, 0.8), (0.03, 0.03, 0.035)), (0.04, 0.17, 0.74), (0.14, 0.28, 0.86), 0.03, [(lambda p: np.full(len(p), -1.0), EYE)])))
    return join(*parts)

def plume(a, b, wide, up, part, side0=0.0, side1=0.0, lift=0.0, finger=False, quill=0.0, n=5, sweep=0.0):
    """A feather from a to b, a curved leaf. `lift` bends its tip upward, `sweep` backward; `finger`: slim outer half; `quill`: a shaft of light, so thick."""
    a, b, up = V(*a), V(*b), V(*up)
    t = b - a
    x = np.cross(t, up); x /= np.linalg.norm(x)
    u = np.cross(x, t); u /= np.linalg.norm(u)
    s = np.linspace(0, 1, n + 1)
    w = np.interp(s, [0, 0.18, 0.45, 0.62, 0.85, 1], [0.5, 0.95, 1, 0.66, 0.46, 0] if finger else [0.5, 0.85, 1, 1, 0.78, 0]) * wide
    mid = a + s[:, None] * t + (s ** 2)[:, None] * (u * lift + V(0, 0, -sweep))
    pts, nr, sd, f = [], [], [], []
    for i in range(n):
        pts += [mid[i] - x * w[i], mid[i] + u * 0.16 * w[i], mid[i] + x * w[i]]
        nr += [u * 0.5 - x * 0.87, u, u * 0.5 + x * 0.87]
        sd += [side0 + (side1 - side0) * s[i]] * 3
    pts.append(mid[n]); nr.append(u); sd.append(side1)
    for i in range(n - 1):
        k = 3 * i
        for j in (0, 1):
            f += [(k + j, k + j + 1, k + j + 4), (k + j, k + j + 4, k + j + 3)]
    k = 3 * (n - 1)
    f += [(k, k + 1, k + 3), (k + 1, k + 2, k + 3)]
    along = np.append(np.repeat(s[:-1], 3), 1.0)
    leaf = (np.array(pts), np.array(nr), np.array(f), np.round(PLUME + 800 * along).astype(int) if part == PLUME else np.full(len(pts), part), np.array(sd))
    if not quill:
        return leaf
    shaft = tube([mid[i] + u * (0.17 * w[i] + 0.004) for i in range(n + 1)], [quill * (1 - 0.8 * q) for q in s], LINE, 3)
    shaft[4][:] = np.repeat(side0 + (side1 - side0) * s, 3)
    return join(leaf, shaft)

def hawk():
    """A great hawk on the hunt: beak open, talons thrown forward, every feather for itself."""
    span = 2.7
    f = melt(0.1, ball((0, 0, 0.02), (0.235, 0.225, 0.5)), ball((0, -0.05, 0.24), (0.2, 0.2, 0.26)), rod((0, 0.05, 0.36), (0, 0.17, 0.7), 0.175, 0.125), ball((0, 0.215, 0.83), (0.135, 0.12, 0.185)),
             both(rod((0.13, 0.07, 0.2), (0.62, 0.16, 0.38), 0.12, 0.082)), both(rod((0.62, 0.16, 0.38), (1.08, 0.19, 0.36), 0.078, 0.06)), both(rod((1.08, 0.19, 0.36), (1.52, 0.19, 0.16), 0.056, 0.026)),
             both(rod((0.12, -0.12, -0.1), (0.17, -0.33, 0.1), 0.105, 0.06)))
    f = melt(0.025, f, both(rod((0.045, 0.31, 0.985), (0.14, 0.325, 0.76), 0.022, 0.036)), rod((0, 0, -0.35), (0, 0.02, -0.62), 0.12, 0.05, (1.5, 0.6, 1)))
    m = skin(f, (-1.7, -0.5, -0.8), (1.7, 0.5, 1.15), 0.056)
    m[4][:] = np.clip((np.abs(m[0][:, 0]) - 0.2) / span, 0, 1)
    parts = [m]
    out = lambda q: float(np.clip((abs(q[0]) - 0.2) / span, 0, 1))
    def row(roots, angles, longs, wide, rise, **o):
        for i, (r, g, l) in enumerate(zip(roots, np.radians(angles), longs)):
            r = V(*r) + V(0, 0.0025 * i, 0)
            e = r + V(np.sin(g) * l, rise * l, -np.cos(g) * l)
            w = wide[i] if np.ndim(wide) else wide
            parts.append(pair(plume(r, e, w, (0, 1, 0), PLUME, out(r), out(e), **o)))
    line = lambda a, b, n: [V(*a) + (V(*b) - V(*a)) * k for k in np.linspace(0, 1, n)]
    # The fingers of the hand, the broad fan of the arm, and what covers their roots in three rows.
    k = np.linspace(0, 1, 10)
    row(line((0.98, 0.18, 0.3), (1.53, 0.19, 0.17), 10), 14 + 82 * k ** 1.15, 0.94 + 0.42 * np.sin(np.pi * (0.1 + 0.72 * k)), 0.1, 0.05, lift=0.26, finger=True, quill=0.013, n=6)
    k = np.linspace(0, 1, 10)
    row(line((0.2, 0.09, 0.16), (0.98, 0.17, 0.3), 10), 3 + 10 * k, 0.8 + 0.14 * np.sin(np.pi * k), 0.105, 0.03, lift=0.05, quill=0.012)
    row(line((0.24, 0.135, 0.22), (1.5, 0.215, 0.2), 15), 4 + 66 * np.linspace(0, 1, 15) ** 1.9, 0.44 - 0.06 * np.linspace(0, 1, 15), 0.082, 0.04, lift=0.03, quill=0.008, n=4)
    row(line((0.24, 0.17, 0.27), (1.36, 0.235, 0.27), 14), 5 + 52 * np.linspace(0, 1, 14) ** 1.9, 0.28 - 0.04 * np.linspace(0, 1, 14), 0.07, 0.06, lift=0.02, n=4)
    row(line((0.26, 0.2, 0.32), (1.2, 0.25, 0.35), 12), 6 + 36 * np.linspace(0, 1, 12) ** 1.7, 0.18 - 0.02 * np.linspace(0, 1, 12), 0.06, 0.1, n=3)
    # Shoulders, back and breast.
    for z, l in [(0.42, 0.3), (0.26, 0.34), (0.08, 0.38), (-0.1, 0.42), (-0.28, 0.44)]:
        r = 0.24 * np.sqrt(max(0.1, 1 - (z / 0.56) ** 2))
        for g in (0, 32, 62):
            g = np.radians(g)
            for up in (1, -1):
                q = V(np.sin(g) * r, up * np.cos(g) * r + (0.05 if z > 0.3 else 0), z)
                d = V(np.sin(g), up * np.cos(g), 0)
                w = plume(q, q + V(d[0] * 0.09, d[1] * 0.07, -l), 0.075, d, PLUME, 0, 0, n=3)
                parts.append(w if g == 0 else pair(w))
    # The tail, spread like a fan and a little hollow.
    for i in range(6):
        g = np.radians(8.2 * i)
        l = 1.06 - 0.022 * i * i * 0.6
        t = plume((0.028 * i, 0.03 - 0.004 * i, -0.46), (0.028 * i + np.sin(g) * l, 0.0 + 0.012 * i * i * 0.4, -0.46 - np.cos(g) * l), 0.1, (0, 1, 0), PLUME, 0, 0.02 * i, quill=0.012, lift=0.04)
        parts.append(t if i == 0 else pair(t))
    for i in range(4):
        g = np.radians(11 * i)
        t = plume((0.03 * i, 0.075, -0.36), (0.03 * i + np.sin(g) * 0.5, 0.07, -0.36 - np.cos(g) * 0.5), 0.085, (0, 1, 0), PLUME, 0, 0, n=4, quill=0.008)
        parts.append(t if i == 0 else pair(t))
    # Hooked beak, wide open; the crest and the hackles stand up.
    parts.append(tube([(0, 0.225, 0.95), (0, 0.24, 1.06), (0, 0.215, 1.17), (0, 0.14, 1.235), (0, 0.055, 1.225)], [0.088, 0.075, 0.056, 0.034, 0.004], BONE, 8))
    parts.append(tube([(0, 0.13, 0.9), (0, 0.055, 1.02), (0, 0.0, 1.1)], [0.062, 0.042, 0.005], BONE, 6))
    parts.append(tube([(0, 0.17, 0.92), (0, 0.12, 1.04), (0, 0.1, 1.1)], [0.055, 0.035, 0.012], DARK, 6))
    parts.append(pair(tube([(0.05, 0.318, 1.0), (0.105, 0.335, 0.9), (0.15, 0.36, 0.76), (0.17, 0.4, 0.6)], [0.008, 0.021, 0.02, 0.004], LINE, 5)))
    for i in range(4):
        for x in ((0.0,) if i == 0 else (0.035 * i,)):
            t = plume((x, 0.32 - 0.02 * i, 0.8 - 0.03 * i), (x * 2.6, 0.62 - 0.075 * i, 0.3 - 0.02 * i), 0.05, (0, 0.8, 0.6), PLUME, 0, 0, lift=0.1, quill=0.011, n=5)
            parts.append(t if x == 0 else pair(t))
    for g in (20, 55, 90, 125):
        g = np.radians(g)
        d = V(np.sin(g), np.cos(g), 0)
        q = V(d[0] * 0.13, 0.16 + d[1] * 0.12, 0.64)
        parts.append(pair(plume(q, q + V(d[0] * 0.16, d[1] * 0.12, -0.36), 0.06, d, PLUME, 0, 0, n=4, quill=0.007)))
    parts.append(pair(skin(ball((0.112, 0.262, 0.895), (0.034, 0.03, 0.055)), (0.04, 0.2, 0.8), (0.18, 0.33, 0.98), 0.026, [(lambda p: np.full(len(p), -1.0), EYE)])))
    # Feet in front of the breast, four claws each.
    parts.append(pair(tube([(0.17, -0.32, 0.08), (0.185, -0.42, 0.22), (0.19, -0.44, 0.36)], [0.05, 0.036, 0.04], BONE, 6)))
    for dx, dz in [(-0.13, 0.2), (0.0, 0.25), (0.13, 0.2), (0.02, -0.12)]:
        parts.append(pair(arch((0.19, -0.44, 0.36), (0.19 + dx * 0.9, -0.38, 0.36 + dz * 1.0), (0.19 + dx * 1.3, -0.62, 0.36 + dz * 1.25), 0.034, BONE, 6)))
    return join(*parts)

def snake():
    skull = melt(0.12, ball((0, 0.08, -0.05), (0.42, 0.2, 0.42)), rod((0, 0.05, 0.2), (0, 0.0, 0.66), 0.24, 0.15, (1.3, 0.75, 1)), both(rod((0.14, 0.2, 0.36), (0.31, 0.22, 0.0), 0.05, 0.08)))
    jaw = rod((0, -0.17, -0.1), (0, -0.4, 0.52), 0.2, 0.12, (1.45, 0.6, 1))
    neck = rod((0, 0, -0.35), (0, -0.05, -1.8), 0.3, 0.33)
    f = cut(melt(0.1, skull, jaw, neck), rod((0, -0.1, -0.05), (0, -0.2, 0.85), 0.16, 0.12, (1.5, 0.7, 1)), 0.03)
    m = skin(f, (-0.65, -0.65, -2.2), (0.65, 0.45, 0.95), 0.075, [(rod((0, -0.1, 0.0), (0, -0.2, 0.7), 0.175, 0.135, (1.5, 0.7, 1)), DARK)])
    return join(m, teeth([(0.13, -0.04, 0.62), (-0.13, -0.04, 0.62)], (0, -1, -0.12), 0.27), teeth([(0.12, -0.33, 0.5), (-0.12, -0.33, 0.5)], (0, 1, 0), 0.12),
                pair(skin(ball((0.25, 0.17, 0.27), (0.07, 0.065, 0.09)), (0.12, 0.06, 0.14), (0.38, 0.28, 0.4), 0.05, [(lambda p: np.full(len(p), -1.0), EYE)])),
                pair(arch((0.02, -0.2, 0.5), (0.03, -0.24, 0.85), (0.1, -0.12, 1.1), 0.028, LINE, 5, 0.008, 4)))

def shark():
    f = melt(0.12, ball((0, 0, 0), (0.32, 0.34, 0.95)), rod((0, 0.05, 0.6), (0, 0.06, 1.12), 0.22, 0.06), rod((0, 0, -0.7), (0, 0.05, -1.4), 0.17, 0.07))
    f = cut(f, rod((0, -0.2, 0.5), (0, -0.17, 1.2), 0.13, 0.12, (1.6, 0.75, 1)), 0.03)
    m = skin(f, (-0.5, -0.5, -1.65), (0.5, 0.5, 1.35), 0.078, [(rod((0, -0.2, 0.55), (0, -0.17, 1.1), 0.145, 0.135, (1.6, 0.75, 1)), DARK)])
    fin = lambda a, b, w, up, belly=0.35: blade(a, b, w, up, BODY, thick=0.05, belly=belly)
    up = [(sgn * x, -0.08, z) for x, z in [(0.05, 0.92), (0.11, 0.84), (0.15, 0.74)] for sgn in (-1, 1)]
    return join(m, fin((0, 0.25, 0.08), (0, 0.82, -0.36), 0.26, (1, 0, 0)), pair(fin((0.22, -0.12, 0.25), (0.98, -0.3, -0.25), 0.22, (0, 1, 0))), fin((0, 0.05, -1.25), (0, 0.72, -1.85), 0.17, (1, 0, 0)), fin((0, 0.05, -1.25), (0, -0.42, -1.65), 0.13, (1, 0, 0)),
                teeth(up, (0, -1, 0), 0.12), pair(skin(ball((0.23, 0.1, 0.62), (0.04, 0.05, 0.055)), (0.15, 0.02, 0.52), (0.31, 0.18, 0.72), 0.04, [(lambda p: np.full(len(p), -1.0), EYE)])))

def demon():
    f = melt(0.1, ball((0, 0.05, -0.05), (0.5, 0.56, 0.34)), both(rod((0.08, 0.2, 0.33), (0.4, 0.42, 0.18), 0.1, 0.11)), rod((0, 0.16, 0.3), (0, -0.08, 0.42), 0.08, 0.13), both(ball((0.3, -0.12, 0.17), (0.18, 0.17, 0.15))), rod((0, -0.52, 0.0), (0, -0.62, 0.12), 0.24, 0.17), both(ball((0.52, 0.05, -0.1), (0.1, 0.18, 0.08))))
    mouth = rod((-0.2, -0.33, 0.4), (0.2, -0.33, 0.4), 0.15, 0.15, (1, 0.72, 1.3))
    socket = both(rod((0.13, 0.1, 0.42), (0.32, 0.17, 0.32), 0.075, 0.07))
    f = cut(cut(f, mouth, 0.03), socket, 0.03)
    m = skin(f, (-0.8, -0.95, -0.5), (0.8, 0.8, 0.7), 0.066, [(rod((-0.2, -0.33, 0.4), (0.2, -0.33, 0.4), 0.17, 0.17, (1, 0.72, 1.3)), DARK), (both(rod((0.13, 0.1, 0.42), (0.32, 0.17, 0.32), 0.09, 0.085)), EYE)])
    hair = [blade((0.15 * i, 0.42, -0.1), (0.3 * i, 0.55 + 0.2 * (3 - abs(i)) / 3, -0.75), 0.13, (0, 1, 0.4), BODY) for i in range(-3, 4)]
    return join(m, pair(arch((0.24, 0.45, 0.08), (0.5, 0.85, 0.2), (0.34, 1.25, 0.16), 0.1, BONE, 7)), teeth([(0.18, -0.23, 0.4), (-0.18, -0.23, 0.4)], (0, -1, 0.12), 0.2), teeth([(0.13, -0.45, 0.36), (-0.13, -0.45, 0.36)], (0, 1, 0.12), 0.22),
                teeth([(0.06, -0.22, 0.44), (-0.06, -0.22, 0.44)], (0, -1, 0), 0.09), *hair)

def ring():
    a, out, nrm, idx = 0.72, [], [], []
    n, k = 26, 10
    for i in range(n):
        t = 2 * np.pi * i / n
        for j in range(k):
            s = 2 * np.pi * j / k
            q = V(np.cos(t) * np.cos(s), np.sin(t) * np.cos(s), np.sin(s))
            out.append(V(np.cos(t), np.sin(t), 0) * a + q * 0.3); nrm.append(q)
            i1, j1 = (i + 1) % n, (j + 1) % k
            idx += [(i * k + j, i1 * k + j, i1 * k + j1), (i * k + j, i1 * k + j1, i * k + j1)]
    return np.array(out), np.array(nrm), np.array(idx), np.zeros(n * k, dtype=int), np.zeros(n * k)

def hoof():
    f = melt(0.05, both(rod((0.17, -0.05, 0.28), (0.15, 0.1, -0.1), 0.2, 0.24, (0.85, 1.15, 1))), rod((0, 0.08, -0.2), (0, 0.12, -1.3), 0.3, 0.34))
    f = cut(f, block((0, 0, 0.45), (0.025, 0.6, 0.35), 0.02), 0.02)
    return skin(f, (-0.6, -0.5, -1.7), (0.6, 0.65, 0.7), 0.07, [(lambda p: 0.02 - p[:, 2], DARK)])


MODELS = [('fist', fist), ('palm', palm), ('boot', boot), ('dragon', dragon), ('hound', hound), ('tiger', tiger), ('bird', bird), ('hawk', hawk), ('snake', snake), ('shark', shark), ('demon', demon), ('ring', ring), ('hoof', hoof)]
if __name__ == '__main__':
    table, blob = [], b''
    for name, make in MODELS:
        p, n, f, part, side = make()
        big = np.abs(p).max()
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        a = np.concatenate([np.round(p / big * 32000), part[:, None]], axis=1).astype('<i2').tobytes()
        b = np.concatenate([np.round(n * 127), np.round(np.clip(side, 0, 1) * 127)[:, None]], axis=1).astype('i1').tobytes()
        c = f.astype('<u2').tobytes()
        c += b'\0' * (-len(c) % 4)
        table.append(dict(name=name, corners=len(p), index=int(f.size), at=len(blob), big=round(float(big), 4)))
        blob += a + b + c
        print(f'{name:7s} {len(p):5d} corners {len(f):5d} faces')
    head = json.dumps(table, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/fx')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'spirits.bin'), 'wb') as fh:
        fh.write(struct.pack('<I', len(head)) + head + blob)
    print('bytes', 4 + len(head) + len(blob))
