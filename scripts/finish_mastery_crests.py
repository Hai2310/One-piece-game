"""Turns the renders of build_mastery_crests.py into the pictures of the game (`look-00.webp` ... `look-59.webp`).

  python3 scripts/finish_mastery_crests.py RENDER_DIR public/assets/mastery [--size 288]

The number of a picture is its look: tier x 6 + step. Light and glints grow with the tier and the step.
"""
import argparse
import os

import numpy as np
from PIL import Image

from finish_rank_badges import blur, glint


def finish(path, tier, step, size):
    im = np.asarray(Image.open(path).convert('RGBA'), 'float32') / 255
    alpha = im[..., 3]
    pre = im[..., :3] * alpha[..., None]
    h, w = alpha.shape
    rich = min(1.0, (tier + step / 5) / 10)
    power = .05 + .27 * rich ** 1.2
    hot = np.clip((pre.max(2) - .70) / .30, 0, 1)[..., None] * pre
    glow = np.stack([blur(hot[..., c], w * .012) * .8 + blur(hot[..., c], w * .035) * .9 + blur(pre[..., c], w * .07) * .30 for c in range(3)], 2) * power
    pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - np.clip(glow, 0, 1))
    alpha = np.maximum(alpha, np.clip(glow.max(2) * 1.15, 0, 1))
    count = int(tier >= 2) + int(tier >= 4 and step >= 3) + int(tier >= 6 and step >= 5) + int(tier >= 8) + int(tier == 9 and step >= 4)
    if count:
        lum = (im[..., :3] @ np.array([.3, .59, .11], 'float32')) * im[..., 3]
        spots = blur((lum > .93).astype('float32'), w * .006)
        spots[int(h * .74):] = 0
        for i in range(count):
            y, x = np.unravel_index(int(spots.argmax()), spots.shape)
            if spots[y, x] < .2:
                break
            g = glint(alpha.shape, x, y, w * (.150 if i == 0 else .100))
            pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - g[..., None])
            alpha = np.maximum(alpha, g)
            yy, xx = np.mgrid[0:h, 0:w]
            spots[(yy - y) ** 2 + (xx - x) ** 2 < (w * .22) ** 2] = 0
    # resize premultiplied, or dark edges appear
    big = np.dstack([np.minimum(pre, alpha[..., None]), alpha])
    small = np.dstack([np.asarray(Image.fromarray(big[..., c]).resize((size, size), Image.LANCZOS)) for c in range(4)]).clip(0, 1)
    small[..., :3] /= np.maximum(small[..., 3:], 1e-4)
    return Image.fromarray((small.clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('renders')
    ap.add_argument('out')
    ap.add_argument('--size', type=int, default=288)
    ap.add_argument('--quality', type=int, default=84)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    total = n = 0
    for tier in range(10):
        for step in range(6):
            src = os.path.join(a.renders, f'm{tier}s{step}.png')
            if not os.path.exists(src):
                continue
            dst = os.path.join(a.out, f'look-{tier * 6 + step:02d}.webp')
            finish(src, tier, step, a.size).save(dst, quality=a.quality, alpha_quality=88, method=6)
            total += os.path.getsize(dst)
            n += 1
    print(n, 'crests', total // 1024, 'KB')


if __name__ == '__main__':
    main()
