"""Turns the renders of build_card_frames.py into the card frames of the 5v5 entry screen.

  python3 scripts/finish_card_frames.py RENDER_DIR public/assets/ranks public/assets/frames [--height 754]

`look-00.webp` ... `look-37.webp`: the frame with a soft bloom and the emblem of that rank on its top rail.
`glow-0.webp` ... `glow-7.webp`: the light around the card, one for each tier, World King and Sea God.
`dust-*.webp`: what drifts up in front of the card; the picture repeats from top to bottom.
"""
import argparse
import math
import os
import random

import numpy as np
from PIL import Image

from finish_rank_badges import BLOOM, blur, glint, look_of

VIEW, SLANT = (2.44, 2.9, .06), .0684
# Size of the emblem on the rail, in units of the frame, for the plainest and the richest step.
EMBLEM = (.44, .56)
GLOWS = [('#ff9a4a', '#7a3a14'), ('#b8d4ff', '#3a66b8'), ('#ffcf4a', '#ff7a1a'), ('#6ff0ff', '#2a7dff'), ('#c070ff', '#ff3da0'), ('#ffb03a', '#ff2a1a'), ('#fff0b0', '#3f86ff'), ('#6ffff0', '#1a8cff')]


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], 'float32')


def save(path, pre, alpha, size=None, quality=84):
    big = np.dstack([np.minimum(np.clip(pre, 0, 1), alpha[..., None]), alpha]).astype('float32')
    if size:
        big = np.dstack([np.asarray(Image.fromarray(big[..., c]).resize(size, Image.LANCZOS)) for c in range(4)]).clip(0, 1)
    out = big.copy()
    out[..., :3] /= np.maximum(big[..., 3:], 1e-4)
    Image.fromarray((out.clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(path, quality=quality, alpha_quality=86, method=6)
    return os.path.getsize(path)


def over(pre, alpha, top, x, y):
    """Lays an RGBA picture (straight alpha) with its middle at x, y."""
    h, w = top.shape[:2]
    x0, y0 = round(x - w / 2), round(y - h / 2)
    a, b, c, d = max(0, -x0), max(0, -y0), min(w, pre.shape[1] - x0), min(h, pre.shape[0] - y0)
    t = top[b:d, a:c]
    ta = t[..., 3:]
    sl = (slice(y0 + b, y0 + d), slice(x0 + a, x0 + c))
    pre[sl] = t[..., :3] * ta + pre[sl] * (1 - ta)
    alpha[sl] = ta[..., 0] + alpha[sl] * (1 - ta[..., 0])


def frame(src, emblem, dst, tier, step, height):
    im = np.asarray(Image.open(src).convert('RGBA'), 'float32') / 255
    alpha = im[..., 3].copy()
    pre = im[..., :3] * alpha[..., None]
    h, w = alpha.shape
    unit = h / VIEW[1]
    k = step if tier < 5 else 5 if tier > 5 else 3 + step * .4
    hot = np.clip((pre.max(2) - .74) / .26, 0, 1)[..., None] * pre
    glow = np.stack([blur(hot[..., c], unit * .02) * .7 + blur(hot[..., c], unit * .06) * .8 + blur(pre[..., c], unit * .10) * .5 for c in range(3)], 2) * float(np.interp(k, range(6), BLOOM)) * 1.25
    pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - np.clip(glow, 0, 1))
    alpha = np.maximum(alpha, np.clip(glow.max(2) * 1.1, 0, 1))
    size = round(unit * float(np.interp(k, (0, 5), EMBLEM)))
    e = np.asarray(Image.open(emblem).convert('RGBA').resize((size, size), Image.LANCZOS), 'float32') / 255
    x, y = w / 2 + SLANT * unit, h / 2 - (1.03 - VIEW[2]) * unit
    pad = round(size * .3)
    dark = np.pad(e[..., 3], pad)
    dark = np.dstack([np.zeros(dark.shape + (3,), 'float32'), np.clip(blur(dark, size * .05) * .85, 0, 1)])
    over(pre, alpha, dark, x, y + size * .03)
    over(pre, alpha, e, x, y)
    for i in range(int(k >= 2) + int(k >= 4) * 2 + int(tier > 5)):
        spots = [(-.62, .98), (.72, .99), (.66, -.95), (-.72, .10)]
        gx, gy = spots[i]
        g = glint(alpha.shape, w / 2 + (gx + SLANT * gy) * unit, h / 2 - (gy - VIEW[2]) * unit, unit * (.20 if i == 0 else .15)) * .9
        pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - g[..., None])
        alpha = np.maximum(alpha, g)
    return save(dst, pre, alpha, (round(height * VIEW[0] / VIEW[1]), height))


def halo(path, a, b):
    """Light around the leaning card: bright along its edge, gone after a third of a unit."""
    h, w = 260, 220
    yy, xx = np.mgrid[0:h, 0:w].astype('float32')
    u = 2.86 / h
    X, Y = (xx - w / 2) * u, -(yy - h / 2) * u
    X = X - SLANT * Y
    dx, dy = np.abs(X) - .66, np.abs(Y) - .97
    d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0)
    ang = np.arctan2(Y, X)
    lick = 1 + .30 * np.sin(ang * 9 + 1.3) * np.sin(ang * 4) + .18 * np.sin(ang * 17 + .4)
    out = np.exp(-np.maximum(d, 0) / (.105 * lick)) * np.clip(1 + d / .10, 0, 1)
    out *= np.clip((1.40 - np.abs(Y)) / .22, 0, 1) * np.clip((1.18 - np.abs(X)) / .20, 0, 1)
    mix = np.clip(d / .20, 0, 1)[..., None]
    col = rgb(a) * (1 - mix) + rgb(b) * mix
    return save(path, col * out[..., None], out, quality=80)


def dust(path, kind, seed):
    """A strip of sparks, flakes or bubbles that closes on itself."""
    w, h = 200, 400
    rnd = random.Random(seed)
    pre, alpha = np.zeros((h, w, 3), 'float32'), np.zeros((h, w), 'float32')
    yy, xx = np.mgrid[0:h, 0:w].astype('float32')
    tones = {'gold': ('#ffe9a8', '#ffb52e'), 'ice': ('#ffffff', '#6fe6ff'), 'violet': ('#ffd6ff', '#b04bff'), 'ember': ('#ffe08a', '#ff4a14'), 'star': ('#ffffff', '#8fc4ff'), 'bubble': ('#e8fffb', '#38d8e8')}[kind]
    a, b = rgb(tones[0]), rgb(tones[1])
    for i in range(30):
        x, y = rnd.uniform(8, w - 8), rnd.uniform(0, h)
        r = rnd.choice((1.2, 1.5, 2.0, 2.6 if kind != 'bubble' else 4.4, 1.3))
        dy = np.abs(yy - y)
        dy = np.minimum(dy, h - dy)
        dx = np.abs(xx - x)
        d = np.hypot(dx, dy * (.62 if kind == 'ember' else 1))
        if kind == 'bubble':
            m = np.exp(-((d - r) / .9) ** 2) * .85 + np.exp(-(np.hypot(xx - x + r * .4, dy - r * .4) / 1.1) ** 2) * .7
        elif kind in ('star', 'gold') and r > 1.9:
            m = np.exp(-dx / .55) * np.exp(-dy / (r * 2.0)) + np.exp(-dy / .55) * np.exp(-dx / (r * 2.0)) + np.exp(-(d / r) ** 2)
        else:
            m = np.exp(-(d / r) ** 2)
        m = np.clip(m, 0, 1)
        halo_ = np.exp(-d / (r * 2.4)) * .38
        c = a * m[..., None] + b * halo_[..., None]
        pre = 1 - (1 - pre) * (1 - np.clip(c, 0, 1))
        alpha = np.maximum(alpha, np.clip(m + halo_, 0, 1))
    return save(path, pre, alpha, quality=80)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('renders')
    ap.add_argument('emblems')
    ap.add_argument('out')
    ap.add_argument('--height', type=int, default=754)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    total = n = 0
    for tier in range(8):
        for step in range(6):
            src = os.path.join(a.renders, f'f{tier}s{step}.png')
            if not os.path.exists(src):
                continue
            look = look_of(tier, step) if tier < 6 else 30 + tier
            total += frame(src, os.path.join(a.emblems, f'look-{look:02d}.webp'), os.path.join(a.out, f'look-{look:02d}.webp'), tier, step, a.height)
            n += 1
    small = sum(halo(os.path.join(a.out, f'glow-{i}.webp'), *c) for i, c in enumerate(GLOWS))
    small += sum(dust(os.path.join(a.out, f'dust-{k}.webp'), k, 7 + i) for i, k in enumerate(('gold', 'ice', 'violet', 'ember', 'star', 'bubble')))
    print(n, 'frames', total // 1024, 'KB, light and dust', small // 1024, 'KB')


if __name__ == '__main__':
    main()
