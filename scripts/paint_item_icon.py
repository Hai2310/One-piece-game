"""Paints the raw layers of build_jungle_icons.py into item icons that sit with the other 48:
ink lines, brush-like colour patches, a coloured rim, flames and sparks on near-black navy.

  python3 scripts/paint_item_icon.py RAW_DIR OUT_DIR [name ...]
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

SIZE = 1024
NIGHT = np.array([7, 12, 26], float) / 255
# name: (file, glow, hot core, how much the aura flames upwards, sparks, how deep the colours sit)
ICONS = {
    'cleaver': ('moba_jungle_hunter_cleaver', '#ff6a14', '#ffd27a', 1.0, 26, 0.94),
    'hide': ('moba_jungle_beast_hide', '#18c878', '#b6ffd8', 0.75, 18, 0.74),
    'lantern': ('moba_jungle_spirit_lantern', '#8d3bff', '#ecd2ff', 0.95, 30, 0.96),
    'greaves': ('moba_tank_iron_greaves', '#ff9a1e', '#ffe3a0', 0.55, 20, 0.92),
    'magma': ('moba_tank_magma_mail', '#ff4a10', '#ffc070', 1.0, 28, 0.94),
    'oath': ('moba_tank_oath_banner', '#ffb21e', '#fff0b8', 0.5, 24, 0.92),
    'anchor': ('moba_tank_frost_anchor', '#2ab8ff', '#dff8ff', 0.7, 30, 0.92),
    'heart': ('moba_tank_giant_heart', '#ff3058', '#ffd0b0', 0.8, 24, 0.94),
}


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def blur(a, r):
    im = Image.fromarray(np.clip(a * 65535 / 257, 0, 255).astype('uint8')) if a.ndim == 2 else None
    if im is not None:                                   # two passes keep 8-bit banding out of wide glows
        lo = im.resize((SIZE // 4, SIZE // 4), Image.BOX) if r > 16 else im
        lo = lo.filter(ImageFilter.GaussianBlur(r / 4 if r > 16 else r))
        return np.asarray(lo.resize((SIZE, SIZE), Image.BICUBIC), float) / 255
    return np.dstack([blur(a[..., k], r) for k in range(a.shape[2])])


def box(a, r):
    """Mean over a (r+1)^2 window whose corner is the pixel, for the four quadrants."""
    c = np.cumsum(np.cumsum(np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), mode='edge'), 0), 1)
    n = a.shape[0]
    out = []
    for dy in (0, r):
        for dx in (0, r):
            y0, x0 = np.arange(n) + dy, np.arange(n) + dx
            w = r + 1
            s = (c[np.ix_(y0 + w, x0 + w)] - c[np.ix_(y0, x0 + w)] - c[np.ix_(y0 + w, x0)] + c[np.ix_(y0, x0)])
            out.append(s / (w * w))
    return out


def brush(col, r):
    """Kuwahara filter: every pixel takes the mean of its calmest neighbouring quarter, which reads as paint."""
    means, squares = box(col, r), box((col ** 2).sum(-1), r)
    var = np.stack([sq - (m ** 2).sum(-1) for m, sq in zip(means, squares)])
    w = 1 / (1e-5 + np.clip(var, 0, None)) ** 3
    w /= w.sum(0)
    return sum(m * k[..., None] for m, k in zip(means, w))


def fbm(rng, fx, fy, octaves=4):
    out = np.zeros((SIZE, SIZE))
    amp = 1.0
    for o in range(octaves):
        g = rng.random((int(fy * 2 ** o) + 2, int(fx * 2 ** o) + 2))
        out += amp * np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((SIZE, SIZE), Image.BICUBIC), float) / 255
        amp *= 0.5
    out -= out.min()
    return out / out.max()


def warp(a, dx, dy):
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    return a[np.clip(y + dy, 0, SIZE - 1).astype(int), np.clip(x + dx, 0, SIZE - 1).astype(int)]


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def screen(a, b):
    return 1 - (1 - a) * (1 - np.clip(b, 0, 1))


def load(path):
    return np.asarray(Image.open(path).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS), float) / 255


def paint(raw, name, seed):
    file, glow, hot, lift, sparks, deep = ICONS[name]
    glow, hot = rgb(glow), rgb(hot)
    rng = np.random.default_rng(seed)
    c, n, d = (load(f'{raw}/{name}_{k}.png') for k in ('colour', 'normal', 'depth'))
    alpha = c[..., 3]
    # Colour: fill the outside with the object's own tones so the brush never drags in black.
    fill = blur(c[..., :3] * alpha[..., None], 10) / np.maximum(blur(alpha, 10), 1e-3)[..., None]
    col = c[..., :3] * alpha[..., None] + np.clip(fill, 0, 1) * (1 - alpha[..., None])
    col = 0.82 * brush(col, 7) + 0.18 * col
    lum = col.mean(-1, keepdims=True)
    col = np.clip(lum + (col - lum) * 1.28, 0, 1)
    col = np.clip(col + (step(col, 0, 1) - col) * 0.75, 0, 1) * deep
    # A shade that sinks the lower side into the glow colour, as the other icons have.
    y = np.linspace(0, 1, SIZE)[:, None, None]
    col = col * (1 - 0.30 * step(y, 0.35, 1.0)) + glow * 0.07 * step(y, 0.45, 1)
    # Coloured rim from both sides.
    nx, nz = n[..., 0] * 2 - 1, n[..., 2] * 2 - 1
    rim = step(1 - np.abs(nz), 0.45, 0.95) * step(np.abs(nx), 0.35, 0.9) * alpha
    col = screen(col, (glow * 0.65 + hot * 0.35) * blur(rim, 1.6)[..., None] * 0.75)
    # Ink: creases from the normals, overlaps from the depth, and a firm contour around everything.
    gap = 3
    crease = sum(np.abs(np.roll(n[..., :3], gap, a) - np.roll(n[..., :3], -gap, a)).sum(-1) for a in (0, 1))
    over = sum(np.abs(np.roll(d[..., 0], gap, a) - np.roll(d[..., 0], -gap, a)) for a in (0, 1))
    ink = np.clip(0.80 * step(crease, 0.55, 1.35) + step(over, 0.03, 0.09), 0, 1) * alpha
    ink = blur(ink, 1.5)
    dark = glow * 0.10 + np.array([0.02, 0.015, 0.05])
    col = col * (1 - 0.88 * ink[..., None]) + dark * 0.88 * ink[..., None]
    contour = step(blur(alpha, 5), 0.06, 0.30)

    # Behind it: a soft halo, then flames licking off the outline.
    near, wide = blur(alpha, 26), blur(alpha, 90)
    grain = blur(warp(fbm(rng, 10, 5), (fbm(rng, 4, 6) - 0.5) * 260, (fbm(rng, 5, 5) - 0.5) * 120), 3)
    rise = np.maximum.reduce([warp(near, 0, k * 8 * lift) * (1 - 0.055 * k) for k in range(16)])
    tongue = rise * step(grain, 0.50, 0.80)
    heat = step(tongue, 0.20, 0.75)
    img = NIGHT + glow * (0.30 * wide[..., None] ** 1.2)
    img = screen(img, glow * (0.95 * step(tongue, 0.03, 0.42))[..., None] * 0.72)
    img = screen(img, (glow * 0.4 + hot * 0.6) * heat[..., None] * 0.40)
    wisps = step(1 - np.abs(warp(grain, 40, 0) - 0.52) * 16, 0.2, 1) * step(rise, 0.05, 0.30)
    img = screen(img, hot * wisps[..., None] * 0.26)
    # Object on top.
    img = img * (1 - contour[..., None] * 0.94) + dark * 0.5 * contour[..., None]
    img = img * (1 - alpha[..., None]) + col * alpha[..., None]
    # Its bright parts spill light, and a few sparks fly.
    bright = np.clip(img - 0.72, 0, 1) * alpha[..., None]
    img = screen(img, blur(bright, 14) * 1.5 + blur(bright, 40) * 1.3)
    Y, X = np.mgrid[0:SIZE, 0:SIZE]
    placed = 0
    while placed < sparks:
        px, py = rng.integers(60, SIZE - 60, 2)
        if alpha[py, px] > 0.1 or not 0.03 < near[py, px] + wide[py, px] * 0.35 < 0.5:
            continue
        placed += 1
        r = rng.uniform(2.5, 7.5)
        dx, dy = np.abs(X - px), np.abs(Y - py)
        q = np.hypot(dx, dy)
        s = np.exp(-(q / r) ** 2) + 0.35 * np.exp(-(q / (r * 3.2)) ** 2)
        if placed % 4 == 0:
            s += np.exp(-dx / (r * 2.6) - (dy / (r * 0.32)) ** 2) + np.exp(-dy / (r * 2.6) - (dx / (r * 0.32)) ** 2)
        img = screen(img, (glow * 0.3 + hot * 0.7) * np.clip(s, 0, 1)[..., None])
    out = Image.fromarray((np.clip(img, 0, 1) * 255).astype('uint8')).resize((256, 256), Image.LANCZOS)
    return file, out.filter(ImageFilter.UnsharpMask(1.1, 70, 1))


if __name__ == '__main__':
    raw, dst = sys.argv[1:3]
    for i, name in enumerate(ICONS):
        if len(sys.argv) > 3 and name not in sys.argv[3:]:
            continue
        file, im = paint(raw, name, 20 + i)
        im.save(f'{dst}/{file}.webp', quality=92, method=6)
        print(file, im.size)
