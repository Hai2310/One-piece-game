"""Turns the renders of build_rank_emblems.py into the 2D badges (`look-00.webp` ... `look-37.webp`).

  python3 scripts/finish_rank_badges.py RENDER_DIR public/assets/ranks [--size 320]

RENDER_DIR holds `t<tier>s<step>.png`. The number of a badge is its look: tier x 6 + step for bronze to
Legend, 36 for the World King, 37 for the Sea God. Bright spots get a soft bloom that grows with the
step, and the richest steps a few star glints on their highlights.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageFilter

BLOOM = (.0, .05, .10, .17, .25, .34)
GLINTS = (0, 0, 0, 1, 2, 4)


def look_of(tier, step):
    return tier * 6 + step if tier < 6 else 30 + tier


def blur(a, r):
    """Gaussian blur of one float channel (0..1)."""
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), 'float32') / 255


def glint(shape, x, y, size):
    """A four-pointed star of light."""
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype('float32')
    dx, dy = np.abs(xx - x) / size, np.abs(yy - y) / size
    star = np.exp(-dx * 24) * np.exp(-dy * 3.4) + np.exp(-dy * 24) * np.exp(-dx * 3.4)
    return np.clip(star + 1.3 * np.exp(-(dx * dx + dy * dy) * 40) + .25 * np.exp(-np.sqrt(dx * dx + dy * dy) * 6), 0, 1)


def finish(path, tier, step, size):
    im = np.asarray(Image.open(path).convert('RGBA'), 'float32') / 255
    rgb, alpha = im[..., :3], im[..., 3]
    pre = rgb * alpha[..., None]
    h, w = alpha.shape
    k = step if tier < 5 else 5 if tier > 5 else 3 + step * .4
    power = float(np.interp(k, range(6), BLOOM)) * (.7 if tier == 6 else 1)
    if power:
        light = pre.max(2)
        hot = np.clip((light - .72) / .28, 0, 1)[..., None] * pre
        glow = np.stack([blur(hot[..., c], w * .012) * .8 + blur(hot[..., c], w * .035) * .9 + blur(pre[..., c], w * .06) * .22 for c in range(3)], 2) * power
        # light added in front of the emblem, and a halo that carries its own alpha around it
        pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - np.clip(glow, 0, 1))
        alpha = np.maximum(alpha, np.clip(glow.max(2) * 1.15, 0, 1))
    count = int(np.interp(k, range(6), GLINTS) + .5)
    if count:
        lum = (im[..., :3] @ np.array([.3, .59, .11], 'float32')) * im[..., 3]
        spots = blur((lum > .93).astype('float32'), w * .006)
        spots[int(h * .72):] = 0
        for i in range(count):
            y, x = np.unravel_index(int(spots.argmax()), spots.shape)
            if spots[y, x] < .2:
                break
            g = glint(alpha.shape, x, y, w * (.150 if i == 0 else .105))
            pre = 1 - (1 - np.clip(pre, 0, 1)) * (1 - g[..., None])
            alpha = np.maximum(alpha, g)
            yy, xx = np.mgrid[0:h, 0:w]
            spots[(yy - y) ** 2 + (xx - x) ** 2 < (w * .20) ** 2] = 0
    out = np.dstack([np.clip(pre / np.maximum(alpha, 1e-4)[..., None], 0, 1), alpha])
    # resize premultiplied, or dark edges appear
    big = np.dstack([out[..., :3] * out[..., 3:], out[..., 3]])
    small = np.dstack([np.asarray(Image.fromarray(big[..., c]).resize((size, size), Image.LANCZOS)) for c in range(4)]).clip(0, 1)
    small[..., :3] /= np.maximum(small[..., 3:], 1e-4)
    return Image.fromarray((small.clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('renders')
    ap.add_argument('out')
    ap.add_argument('--size', type=int, default=320)
    ap.add_argument('--quality', type=int, default=84)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    total = n = 0
    for tier in range(8):
        for step in range(6):
            src = os.path.join(a.renders, f't{tier}s{step}.png')
            if not os.path.exists(src) or (tier > 5 and step < 5):
                continue
            dst = os.path.join(a.out, f'look-{look_of(tier, step):02d}.webp')
            finish(src, tier, step, a.size).save(dst, quality=a.quality, alpha_quality=88, method=6)
            total += os.path.getsize(dst)
            n += 1
    print(n, 'badges', total // 1024, 'KB')


if __name__ == '__main__':
    main()
