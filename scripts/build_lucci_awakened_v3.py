#!/usr/bin/env python3
"""
Rob Lucci · Awakened Leopard — v3 (compact black cloud collar, clean rosettes, Haki forearms as in key art, no hip boards)
Outputs:
  - public/models/heroes/lucci_awakened.glb            (Draco L6 + WebP, <= 2.2 MB, 9 NLA clips)
  - public/assets/portraits/forms/lucci_awakened.jpg   (512x640 epic Egghead anime portrait, <= 130 KB)
  - QA 4-view Cycles contact sheet from re-imported GLB

Run with Blender 4.2:
  /home/mhai/.local/bin/blender --background --python scripts/build_lucci_awakened_v2.py
"""

from __future__ import annotations

import json
import math
import os
import random
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable, Sequence

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = Path(os.environ.get("LUCCI_OUT_GLB", str(REPO_ROOT / "public" / "models" / "heroes" / "lucci_awakened.glb")))
OUT_PORTRAIT = Path(os.environ.get("LUCCI_OUT_PORTRAIT", str(REPO_ROOT / "public" / "assets" / "portraits" / "forms" / "lucci_awakened.jpg")))
DEFAULT_QA_OUT = Path(os.environ.get("LUCCI_WORK_DIR", "/tmp/lucci_awakened_v3_build")) / "lucci_awakened_v3_qa.png"
MIRROR_QA_OUT = DEFAULT_QA_OUT.with_name("lucci_awakened_v3_qa_copy.png")
WORK_DIR = Path(os.environ.get("LUCCI_WORK_DIR", "/tmp/lucci_awakened_v3_build"))
TEX_DIR = WORK_DIR / "textures"
MESH_DIR = WORK_DIR / "mesh_bake"
RAW_DIR = WORK_DIR / "raw_renders"


def _get_arg_value(prefix: str, default: str | None = None) -> str | None:
    for a in sys.argv[1:]:
        if a.startswith(prefix):
            return a[len(prefix):]
    return default


# ============================================================================
# PART A — SYSTEM PYTHON HELPERS (NumPy + PIL: 3D-Space Painting, Oda Scrolls, QA & Portrait)
# ============================================================================

def _np_smoothstep(e0, e1, x):
    """Proper smoothstep supporting BOTH ascending (e0 < e1) and descending (e0 > e1) edges!"""
    import numpy as np
    denom = e1 - e0
    if np.ndim(denom) == 0:
        if abs(float(denom)) < 1e-7:
            return np.zeros_like(x, dtype=np.float32)
        t = np.clip((x - e0) / float(denom), 0.0, 1.0)
    else:
        safe = np.where(np.abs(denom) < 1e-7, 1e-7, denom)
        t = np.clip(np.where(np.abs(denom) < 1e-7, 0.0, (x - e0) / safe), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _rasterize_mesh_3d(npz_path: Path, size: int) -> tuple:
    """
    Rasterize interpolated world-space (pos[H,W,3], nrm[H,W,3], valid[H,W])
    from a smart-UV-projected mesh's exported triangles.
    Blender UV convention: u in [0,1] left->right, v in [0,1] bottom->top.
    PIL array convention: row 0 is top -> row = (1 - v) * (H - 1).
    """
    import numpy as np
    data = np.load(str(npz_path))
    tri_uv = data["tri_uv"].astype(np.float32)      # (N, 3, 2)
    tri_pos = data["tri_pos"].astype(np.float32)    # (N, 3, 3)
    tri_nrm = data["tri_nrm"].astype(np.float32)    # (N, 3, 3)

    H = W = size
    pos_buf = np.zeros((H, W, 3), dtype=np.float32)
    nrm_buf = np.zeros((H, W, 3), dtype=np.float32)
    valid = np.zeros((H, W), dtype=bool)

    sx = tri_uv[:, :, 0] * (W - 1)
    sy = (1.0 - tri_uv[:, :, 1]) * (H - 1)

    n_tris = tri_uv.shape[0]
    for i in range(n_tris):
        x0, x1, x2 = float(sx[i, 0]), float(sx[i, 1]), float(sx[i, 2])
        y0, y1, y2 = float(sy[i, 0]), float(sy[i, 1]), float(sy[i, 2])
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-6:
            continue
        ix0 = max(0, int(math.floor(min(x0, x1, x2))))
        ix1 = min(W - 1, int(math.ceil(max(x0, x1, x2))))
        iy0 = max(0, int(math.floor(min(y0, y1, y2))))
        iy1 = min(H - 1, int(math.ceil(max(y0, y1, y2))))
        if ix1 < ix0 or iy1 < iy0:
            continue

        px = np.arange(ix0, ix1 + 1, dtype=np.float32)[None, :] + 0.0
        py = np.arange(iy0, iy1 + 1, dtype=np.float32)[:, None] + 0.0

        inv_d = 1.0 / denom
        w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) * inv_d
        w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) * inv_d
        w2 = 1.0 - w0 - w1

        eps = -0.015
        m = (w0 >= eps) & (w1 >= eps) & (w2 >= eps)
        if not np.any(m):
            continue

        wc0 = np.clip(w0[m], 0.0, 1.0)
        wc1 = np.clip(w1[m], 0.0, 1.0)
        wc2 = np.clip(w2[m], 0.0, 1.0)
        ws = np.maximum(1e-6, wc0 + wc1 + wc2)
        wc0 /= ws
        wc1 /= ws
        wc2 /= ws

        p = tri_pos[i]
        n = tri_nrm[i]
        interp_p = wc0[:, None] * p[0] + wc1[:, None] * p[1] + wc2[:, None] * p[2]
        interp_n = wc0[:, None] * n[0] + wc1[:, None] * n[1] + wc2[:, None] * n[2]
        nl = np.linalg.norm(interp_n, axis=1, keepdims=True)
        interp_n /= np.maximum(1e-6, nl)

        sub_pos = pos_buf[iy0:iy1 + 1, ix0:ix1 + 1]
        sub_nrm = nrm_buf[iy0:iy1 + 1, ix0:ix1 + 1]
        sub_val = valid[iy0:iy1 + 1, ix0:ix1 + 1]
        sub_pos[m] = interp_p
        sub_nrm[m] = interp_n
        sub_val[m] = True

    return pos_buf, nrm_buf, valid


def _dilate_rgb(rgb, valid, iters: int = 12):
    """Expand valid UV island pixels outward across gutters to eliminate seam bleeding & mipmap lines."""
    import numpy as np
    out = rgb.copy()
    mask = valid.copy()
    for _ in range(iters):
        inv = ~mask
        if not np.any(inv):
            break
        acc = np.zeros_like(out)
        cnt = np.zeros(mask.shape, dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            w = 1.0 if (dy == 0 or dx == 0) else 0.55
            sy0 = max(0, -dy)
            sy1 = mask.shape[0] - max(0, dy)
            sx0 = max(0, -dx)
            sx1 = mask.shape[1] - max(0, dx)
            ty0 = max(0, dy)
            ty1 = mask.shape[0] - max(0, -dy)
            tx0 = max(0, dx)
            tx1 = mask.shape[1] - max(0, -dx)
            sm = mask[sy0:sy1, sx0:sx1]
            acc[ty0:ty1, tx0:tx1] += out[sy0:sy1, sx0:sx1] * (sm[:, :, None] * w)
            cnt[ty0:ty1, tx0:tx1] += sm * w
        fill = inv & (cnt > 0.0)
        if not np.any(fill):
            break
        out[fill] = acc[fill] / cnt[fill, None]
        mask[fill] = True
    return out


def _generate_3d_rosette_centers(seed: int, pts: "np.ndarray", min_dist: float, count: int) -> list[tuple]:
    """Poisson-disk sample rosette centers directly on valid 3D mesh surface points."""
    import numpy as np
    rng = random.Random(seed)
    n = len(pts)
    if n == 0:
        return []
    chosen = []
    min_d2 = min_dist * min_dist
    order = [rng.randrange(n) for _ in range(min(n * 2, count * 28))]
    for idx in order:
        p = pts[idx]
        ok = True
        for cp, _rad, _ang, _kind, _nrm in chosen:
            dx = float(p[0] - cp[0])
            dy = float(p[1] - cp[1])
            dz = float(p[2] - cp[2])
            if dx * dx + dy * dy + dz * dz < min_d2:
                ok = False
                break
        if ok:
            rad = rng.uniform(min_dist * 0.34, min_dist * 0.50)
            ang = rng.uniform(0.0, math.tau)
            kind = 0 if rng.random() < 0.72 else 1  # 0 = broken-C leopard rosette, 1 = solid spot
            chosen.append((p[:3].copy(), rad, ang, kind, p[3:6].copy()))
            if len(chosen) >= count:
                break
    return chosen


def _apply_3d_rosettes(rgb, pos, nrm, valid_mask, centers, outer_col, inner_col, fur_dir_hint=None):
    """
    Paint razor-crisp, zero-stretch organic Oda/anime leopard rosettes directly in 3D tangent planes!
    Each rosette consists of 2-3 curved dark-obsidian crescent blotches enclosing a warm burnt-sienna center.
    """
    import numpy as np
    idx_y, idx_x = np.where(valid_mask)
    if len(idx_y) == 0 or len(centers) == 0:
        return
    vp = pos[idx_y, idx_x]     # (M, 3)
    vn = nrm[idx_y, idx_x]     # (M, 3)
    col = rgb[idx_y, idx_x]    # (M, 3)

    outer = np.array(outer_col, dtype=np.float32)
    inner = np.array(inner_col, dtype=np.float32)

    for cp, rad, ang, kind, cn in centers:
        rmax = rad * 1.65
        d = vp - cp[None, :]
        # Quick box reject
        bm = (np.abs(d[:, 0]) < rmax) & (np.abs(d[:, 1]) < rmax) & (np.abs(d[:, 2]) < rmax)
        if not np.any(bm):
            continue
        sub_d = d[bm]
        sub_n = vn[bm]
        # Avoid bleeding through opposite thin sides
        dot_n = sub_d[:, 0] * 0.0 + (sub_n[:, 0] * cn[0] + sub_n[:, 1] * cn[1] + sub_n[:, 2] * cn[2])
        front_ok = dot_n > 0.18
        if not np.any(front_ok):
            continue
        sel = np.where(bm)[0][front_ok]
        sd = d[sel]

        # Build deterministic tangent frame around surface normal cn
        up = np.array([0.0, 0.0, 1.0], dtype=np.float32)
        if abs(float(cn[2])) > 0.88:
            up = np.array([1.0, 0.0, 0.0], dtype=np.float32)
        t1 = np.cross(up, cn)
        t1_len = np.linalg.norm(t1)
        if t1_len < 1e-5:
            continue
        t1 /= t1_len
        t2 = np.cross(cn, t1)

        ca, sa = math.cos(ang), math.sin(ang)
        u0 = sd @ t1
        v0 = sd @ t2
        u = u0 * ca - v0 * sa
        v = u0 * sa + v0 * ca
        # Gentle organic feline ellipse elongation
        u *= 0.90
        v *= 1.14
        r_dist = np.sqrt(u * u + v * v)
        theta = np.arctan2(v, u)

        # Ignore points too far in normal direction
        nd = np.abs(sd @ cn)
        nd_fade = 1.0 - _np_smoothstep(rad * 0.72, rad * 1.30, nd)

        if kind == 1:
            # Crisp organic small solid leopard spot
            wob = 1.0 + 0.16 * np.sin(theta * 3.0 + ang) + 0.09 * np.cos(theta * 2.0 - ang)
            rr = r_dist / (rad * 0.56 * wob)
            a_out = (1.0 - _np_smoothstep(0.76, 1.04, rr)) * nd_fade
            col[sel] = col[sel] * (1.0 - a_out[:, None]) + outer[None, :] * a_out[:, None]
        else:
            # Classic leopard rosette: warm burnt-sienna core + broken 3-arc black ink ring!
            wob = 1.0 + 0.15 * np.sin(theta * 2.0 + 0.7) + 0.11 * np.cos(theta * 3.0 - 0.4)
            rn = r_dist / (rad * wob)
            a_in = (1.0 - _np_smoothstep(0.46, 0.78, rn)) * nd_fade * 0.90
            col[sel] = col[sel] * (1.0 - a_in[:, None]) + inner[None, :] * a_in[:, None]

            # Broken C-ring petals (2 or 3 thick crescent bars)
            petal = np.sin(theta * 3.0 + 0.4) + 0.35 * np.cos(theta * 2.0 - 0.9)
            ang_mask = _np_smoothstep(-0.36, 0.14, petal)
            ring_in = _np_smoothstep(0.36, 0.54, rn)
            ring_out = 1.0 - _np_smoothstep(0.86, 1.10, rn)
            a_ring = ring_in * ring_out * ang_mask * nd_fade
            col[sel] = col[sel] * (1.0 - a_ring[:, None]) + outer[None, :] * a_ring[:, None]

    rgb[idx_y, idx_x] = col


def _draw_tapered_bezier(draw, pts_xy, color, w0: float, w_mid: float, w1: float, steps: int = 28):
    """Draw a smooth anti-aliased calligraphy variable-width cubic/quadratic bezier polyline."""
    n = len(pts_xy)
    if n < 2:
        return
    sampled = []
    for i in range(steps + 1):
        t = i / steps
        # De Casteljau evaluation
        work = [p for p in pts_xy]
        while len(work) > 1:
            work = [
                (work[k][0] * (1.0 - t) + work[k + 1][0] * t,
                 work[k][1] * (1.0 - t) + work[k + 1][1] * t)
                for k in range(len(work) - 1)
            ]
        sampled.append(work[0])
    for i in range(steps):
        t = (i + 0.5) / steps
        if t < 0.5:
            kt = t * 2.0
            w = w0 + (w_mid - w0) * (kt * kt * (3 - 2 * kt))
        else:
            kt = (t - 0.5) * 2.0
            w = w_mid + (w1 - w_mid) * (kt * kt * (3 - 2 * kt))
        p0, p1 = sampled[i], sampled[i + 1]
        draw.line([p0, p1], fill=color, width=max(1, int(round(w))))
        r = w * 0.48
        if r >= 1.0:
            draw.ellipse([p0[0] - r, p0[1] - r, p0[0] + r, p0[1] + r], fill=color)


def _paint_upper_body_3d(npz_path: Path, joints_json: dict, out_path: Path) -> None:
    """
    Paint 1024x1024 seamless 3D-space texture for Lucci_AwakUpperBody
    (Torso + Traps + Neck + Deltoids + Biceps + Forearms = ZERO shoulder seams!).
    """
    import numpy as np
    from PIL import Image

    S = 1408  # Supersampled raster -> LANCZOS downsample to 1024x1024
    pos, nrm, valid = _rasterize_mesh_3d(npz_path, S)
    x, y, z = pos[:, :, 0], pos[:, :, 1], pos[:, :, 2]
    nx, ny, nz = nrm[:, :, 0], nrm[:, :, 1], nrm[:, :, 2]

    sh_l = np.array(joints_json["sh_l"], dtype=np.float32)
    el_l = np.array(joints_json["el_l"], dtype=np.float32)
    wr_l = np.array(joints_json["wr_l"], dtype=np.float32)
    chest = np.array(joints_json["chest"], dtype=np.float32)
    hips = np.array(joints_json["hips"], dtype=np.float32)
    neck = np.array(joints_json["neck"], dtype=np.float32)

    # Rich smoked golden-bronze base fur (#CC8222 -> #B56A18 shadow/flanks, subtle highlight #DA9432)
    fur_hi = np.array([216.0, 146.0, 48.0], dtype=np.float32)
    fur_mid = np.array([196.0, 122.0, 32.0], dtype=np.float32)
    fur_sh = np.array([154.0, 86.0, 19.0], dtype=np.float32)

    # Fine directional fur grain (subtle anime texture, never noisy)
    grain = (
        np.sin(x * 165.0 + z * 42.0 + np.sin(y * 110.0) * 1.4) * 0.5
        + np.cos(y * 145.0 - z * 58.0) * 0.5
    ) * 4.2

    up_fac = _np_smoothstep(-0.55, 0.72, nz - 0.18 * ny)
    rgb = fur_sh[None, None, :] * (1.0 - up_fac[:, :, None]) + fur_hi[None, None, :] * up_fac[:, :, None]
    rgb = rgb * 0.58 + fur_mid[None, None, :] * 0.42 + grain[:, :, None]

    # Classify torso vs arm cleanly using distance from spine centerline & shoulder plane
    ax = np.abs(x)
    # Approximate torso half-width profile along z
    zt = np.clip((z - 1.06) / (1.82 - 1.06), 0.0, 1.0)
    torso_hw = 0.165 + 0.115 * _np_smoothstep(0.18, 0.76, zt) * (1.0 - 0.52 * _np_smoothstep(0.80, 1.0, zt))
    is_torso = (ax < torso_hw + 0.015) & (z < 1.98)

    # Compute parametric arm coordinates symmetrically using abs(x)
    p_sym = np.stack([ax, y, z], axis=-1)
    v_up = el_l - sh_l
    v_lo = wr_l - el_l
    t_up = np.sum((p_sym - sh_l) * v_up, axis=-1) / max(1e-6, float(np.dot(v_up, v_up)))
    t_lo = np.sum((p_sym - el_l) * v_lo, axis=-1) / max(1e-6, float(np.dot(v_lo, v_lo)))
    c_up = sh_l + np.clip(t_up, 0.0, 1.0)[:, :, None] * v_up
    c_lo = el_l + np.clip(t_lo, 0.0, 1.0)[:, :, None] * v_lo
    d_up = np.linalg.norm(p_sym - c_up, axis=-1)
    d_lo = np.linalg.norm(p_sym - c_lo, axis=-1)
    on_arm = ((ax > torso_hw - 0.012) | (d_lo < 0.095)) & (np.minimum(d_up, d_lo) < 0.135) & (z < 1.80)

    # Local angle around arm tube (for razor-sharp flame band waves)
    rel_up = p_sym - c_up
    arm_ang_up = np.arctan2(rel_up[:, :, 1], rel_up[:, :, 2] + rel_up[:, :, 0] * 0.45)
    rel_lo = p_sym - c_lo
    arm_ang_lo = np.arctan2(rel_lo[:, :, 1], rel_lo[:, :, 0] * 0.7 - rel_lo[:, :, 2] * 0.5)

    # ------------------------------------------------------------------
    # 1. Warm Pale-Champagne Chest & Belly Panel (#EFE0BC) with feathered fur-tuft border!
    # ------------------------------------------------------------------
    cream_hi = np.array([242.0, 228.0, 194.0], dtype=np.float32)
    cream_mid = np.array([229.0, 210.0, 170.0], dtype=np.float32)
    cream_sh = np.array([184.0, 152.0, 108.0], dtype=np.float32)
    ink_dark = np.array([72.0, 42.0, 19.0], dtype=np.float32)
    ink_soft = np.array([124.0, 82.0, 42.0], dtype=np.float32)

    # Chest-belly width tapers elegantly from broad pecs to lean 6-pack abs!
    panel_w = (
        0.102
        + 0.096 * np.exp(-((z - 1.615) / 0.115) ** 2)
        - 0.012 * _np_smoothstep(1.26, 1.08, z)
    )
    # Organic serrated fur tuft edge along side of cream panel
    tuft_edge = 0.014 * np.sin(z * 118.0 + 0.5) + 0.008 * np.cos(z * 215.0)
    top_edge = 1.725 + 0.020 * np.cos(ax * 22.0) + 0.010 * np.sin(ax * 68.0)
    cream_x = 1.0 - _np_smoothstep(panel_w + tuft_edge - 0.012, panel_w + tuft_edge + 0.010, ax)
    cream_z = (1.0 - _np_smoothstep(top_edge - 0.018, top_edge + 0.014, z)) * _np_smoothstep(1.02, 1.08, z)
    cream_front = _np_smoothstep(0.08, -0.34, ny) * _np_smoothstep(0.02, -0.05, y)
    # Also extend thin warm cream band subtly down front throat
    throat_m = (
        (1.0 - _np_smoothstep(0.044, 0.066, ax))
        * _np_smoothstep(1.74, 1.81, z)
        * (1.0 - _np_smoothstep(1.94, 1.99, z))
        * _np_smoothstep(-0.08, -0.50, ny)
    )
    cream_mask = np.clip(cream_x * cream_z * cream_front + throat_m * 0.72, 0.0, 1.0) * (1.0 - _np_smoothstep(0.24, 0.28, ax))

    c_shade = _np_smoothstep(-0.42, 0.55, nz)
    cream_col = cream_sh[None, None, :] * (1.0 - c_shade[:, :, None]) + cream_hi[None, None, :] * c_shade[:, :, None]
    cream_col = cream_col * 0.65 + cream_mid[None, None, :] * 0.35 + (grain * 0.55)[:, :, None]
    rgb = rgb * (1.0 - cream_mask[:, :, None]) + cream_col * cream_mask[:, :, None]

    # ------------------------------------------------------------------
    # 2. Crisp Anime Cel-Ink Muscle Definition (Pecs, Clavicles, 6-Pack Abs, Serratus, Back Spine!)
    # ------------------------------------------------------------------
    front_f = _np_smoothstep(0.05, -0.45, ny) * (1.0 - _np_smoothstep(0.23, 0.28, ax))
    # Center linea alba & sternum cleft
    sternum_line = np.exp(-(ax / 0.0046) ** 2) * _np_smoothstep(1.13, 1.20, z) * (1.0 - _np_smoothstep(1.68, 1.74, z)) * front_f
    sternum_deep = np.exp(-(ax / 0.0085) ** 2) * _np_smoothstep(1.50, 1.56, z) * (1.0 - _np_smoothstep(1.66, 1.72, z)) * front_f
    # Carved lower pectoral shelf curve (dramatic V-angled Egghead anime pecs!)
    pec_z = 1.525 - 0.016 * np.sin(np.clip(ax / 0.165, 0.0, 1.0) * math.pi) + 0.068 * _np_smoothstep(0.115, 0.215, ax)
    pec_dist = np.abs(z - pec_z)
    pec_span = _np_smoothstep(0.004, 0.018, ax) * (1.0 - _np_smoothstep(0.190, 0.225, ax)) * front_f
    pec_line = np.exp(-(pec_dist / 0.0052) ** 2) * pec_span
    pec_undershade = _np_smoothstep(pec_z - 0.036, pec_z - 0.004, z) * (1.0 - _np_smoothstep(pec_z - 0.002, pec_z + 0.006, z)) * pec_span

    # Razor-cut 6-pack abs & outer rectus border
    ab_outer_x = 0.088 - 0.014 * _np_smoothstep(1.42, 1.15, z)
    ab_outer = np.exp(-((ax - ab_outer_x) / 0.0055) ** 2) * _np_smoothstep(1.13, 1.20, z) * (1.0 - _np_smoothstep(1.47, 1.52, z)) * front_f
    ab_outer_sh = np.exp(-((ax - ab_outer_x - 0.006) / 0.015) ** 2) * _np_smoothstep(1.14, 1.20, z) * (1.0 - _np_smoothstep(1.46, 1.52, z)) * front_f
    ab_rows = np.zeros_like(z)
    ab_rows_sh = np.zeros_like(z)
    for rz, rx_max in ((1.435, 0.084), (1.340, 0.080), (1.245, 0.072)):
        cz = rz - 0.012 * np.sin(np.clip(ax / rx_max, 0.0, 1.0) * math.pi * 0.88)
        span = _np_smoothstep(0.006, 0.018, ax) * (1.0 - _np_smoothstep(rx_max - 0.012, rx_max + 0.008, ax)) * front_f
        ab_rows = np.maximum(ab_rows, np.exp(-((z - cz) / 0.0044) ** 2) * span)
        ab_rows_sh = np.maximum(ab_rows_sh, np.exp(-((z - (cz - 0.012)) / 0.014) ** 2) * span)

    # Diagonal V-cut iliac obliques above belt
    vcut_z = 1.145 + (ax - 0.055) * 0.72
    vcut = np.exp(-((z - vcut_z) / 0.0046) ** 2) * _np_smoothstep(0.055, 0.075, ax) * (1.0 - _np_smoothstep(0.138, 0.162, ax)) * front_f

    # Subtle clavicle ink ridge + neck sternocleidomastoid tendons
    clav_z = 1.720 + (ax - 0.02) * 0.24
    clav_ln = np.exp(-((z - clav_z) / 0.0042) ** 2) * _np_smoothstep(0.022, 0.042, ax) * (1.0 - _np_smoothstep(0.165, 0.200, ax)) * front_f
    scm_x = 0.016 + (z - 1.75) * 0.34
    scm_ln = np.exp(-((ax - scm_x) / 0.0040) ** 2) * _np_smoothstep(1.755, 1.79, z) * (1.0 - _np_smoothstep(1.89, 1.93, z)) * front_f

    # Rib serratus anterior notches along sides of ribcage
    serr_area = _np_smoothstep(0.098, 0.125, ax) * (1.0 - _np_smoothstep(0.205, 0.235, ax)) * _np_smoothstep(1.34, 1.39, z) * (1.0 - _np_smoothstep(1.50, 1.54, z)) * _np_smoothstep(0.35, -0.25, ny)
    serr_wave = np.exp(-((np.sin((z + ax * 0.42) * 78.0)) / 0.32) ** 2) * serr_area * 0.55

    # Back dorsal spine groove & shoulderblade contour
    back_f = _np_smoothstep(-0.05, 0.50, ny) * (1.0 - _np_smoothstep(0.22, 0.28, ax))
    spine_groove = np.exp(-(ax / 0.008) ** 2) * _np_smoothstep(1.16, 1.26, z) * (1.0 - _np_smoothstep(1.74, 1.80, z)) * back_f * 0.55
    # Normal-derived concavity darkening on pec underside, abs & deltoid-pec groove!
    dp_x = 0.205 + (z - 1.56) * 0.28
    deltopec_sh = np.exp(-((ax - dp_x) / 0.014) ** 2) * _np_smoothstep(1.54, 1.60, z) * (1.0 - _np_smoothstep(1.72, 1.76, z)) * _np_smoothstep(0.10, -0.45, ny) * 0.32

    shade_amt = np.clip(pec_undershade * 0.58 + ab_rows_sh * 0.36 + ab_outer_sh * 0.34 + sternum_deep * 0.42 + deltopec_sh, 0.0, 0.72)
    rgb = rgb * (1.0 - shade_amt[:, :, None]) + cream_sh[None, None, :] * (shade_amt * cream_mask)[:, :, None] + fur_sh[None, None, :] * (shade_amt * (1.0 - cream_mask))[:, :, None]

    soft_amt = np.clip(sternum_line * 0.55 + ab_outer * 0.58 + serr_wave + spine_groove + scm_ln * 0.42 + vcut * 0.48, 0.0, 0.78)
    rgb = rgb * (1.0 - soft_amt[:, :, None]) + ink_soft[None, None, :] * soft_amt[:, :, None]

    hard_amt = np.clip(pec_line * 0.78 + ab_rows * 0.62 + clav_ln * 0.52, 0.0, 0.85)
    rgb = rgb * (1.0 - hard_amt[:, :, None]) + ink_dark[None, None, :] * hard_amt[:, :, None]

    # ------------------------------------------------------------------
    # 3. TRUE 3D ZERO-STRETCH LEOPARD ROSETTES (Torso flanks, Back, Traps, Shoulders, Arms!)
    # ------------------------------------------------------------------
    scar_center = np.array([0.0, 0.145, 1.545], dtype=np.float32)
    dist_scar = np.sqrt(x * x + (z - 1.545) ** 2)
    in_scar_zone = (y > 0.05) & (dist_scar < 0.115)

    rosette_ok = valid & (cream_mask < 0.22) & (~in_scar_zone) & (z > 1.07) & (z < 1.90)
    # Exclude lower forearm where glossy Haki wrist flames completely coat arm
    rosette_ok &= ~((on_arm) & (t_lo > 0.52))

    # Sample separate density pools: torso/back (bigger bold rosettes) & arms (sleek medium rosettes)
    torso_cand = np.where(rosette_ok & (~on_arm))
    arm_cand_l = np.where(rosette_ok & on_arm & (x > 0.0))
    arm_cand_r = np.where(rosette_ok & on_arm & (x < 0.0))

    def _pack_pts(cand_tuple, stride=7):
        cy, cx = cand_tuple[0][::stride], cand_tuple[1][::stride]
        return np.concatenate([pos[cy, cx], nrm[cy, cx]], axis=1)

    c_torso = _generate_3d_rosette_centers(4101, _pack_pts(torso_cand, 9), min_dist=0.080, count=78)
    c_arml = _generate_3d_rosette_centers(4102, _pack_pts(arm_cand_l, 7), min_dist=0.062, count=48)
    c_armr = _generate_3d_rosette_centers(4103, _pack_pts(arm_cand_r, 7), min_dist=0.062, count=48)

    _apply_3d_rosettes(rgb, pos, nrm, rosette_ok, c_torso + c_arml + c_armr,
                       outer_col=(18.0, 11.0, 18.0), inner_col=(136.0, 68.0, 18.0))

    # ------------------------------------------------------------------
    # 4. Canon 5-Dot World Government Back Scar (Clean '+' formation on upper-mid back!)
    # ------------------------------------------------------------------
    back_scar_mask = (y > 0.06) & (ny > 0.25)
    scar_rim = np.array([76.0, 20.0, 28.0], dtype=np.float32)
    scar_core = np.array([152.0, 52.0, 62.0], dtype=np.float32)
    scar_hi = np.array([186.0, 82.0, 88.0], dtype=np.float32)
    for sx_o, sz_o in ((0.0, 0.0), (-0.056, 0.0), (0.056, 0.0), (0.0, -0.056), (0.0, 0.056)):
        sd = np.sqrt((x - sx_o) ** 2 + (z - (1.545 + sz_o)) ** 2)
        m_rim = (1.0 - _np_smoothstep(0.017, 0.022, sd)) * back_scar_mask
        m_in = (1.0 - _np_smoothstep(0.011, 0.016, sd)) * back_scar_mask
        m_hl = (1.0 - _np_smoothstep(0.004, 0.009, np.sqrt((x - sx_o + 0.003) ** 2 + (z - (1.549 + sz_o)) ** 2))) * back_scar_mask
        rgb = rgb * (1.0 - m_rim[:, :, None]) + scar_rim[None, None, :] * m_rim[:, :, None]
        rgb = rgb * (1.0 - m_in[:, :, None]) + scar_core[None, None, :] * m_in[:, :, None]
        rgb = rgb * (1.0 - (m_hl * 0.45)[:, :, None]) + scar_hi[None, None, :] * (m_hl * 0.45)[:, :, None]

    # ------------------------------------------------------------------
    # 5. ICONIC EGGHEAD EP. 1100 JAGGED BLACK-FLAME AWAKENING MARKINGS!
    #    Razor-sharp pointed-cusp flame tongues (NOT soft sinusoidal caterpillar blobs!)
    #    Wrapping seamlessly across collarbone/upper-chest -> shoulders,
    #    diagonal flank flame stripes, biceps/elbows, and rising up wrists into Haki hands!
    # ------------------------------------------------------------------
    flame_col = np.array([10.0, 7.0, 17.0], dtype=np.float32)
    flame_edge = np.array([62.0, 22.0, 78.0], dtype=np.float32)  # crisp dark violet-plum ink rim

    def _sharp_flame_cusps(theta, freq: float, phase: float, sharp: float = 2.6):
        # Produces genuine razor-sharp pointed Oda flame spikes with smooth concave valleys!
        return (1.0 - np.abs(np.sin(theta * freq * 0.5 + phase))) ** sharp

    torso_ang = np.arctan2(y, x)
    # Skew flame cusps slightly outward/backward away from front sternum for roaring kinetic flow!
    skew_ang = torso_ang + np.sign(x) * 0.16 * np.clip(1.78 - z, 0.0, 0.22) * 4.5

    # A) Upper chest / collarbone / trapezius razor-jagged black-flame collar wrapping continuously onto shoulders!
    #    Dramatic central twin-flame chevron plunging toward sternum + sharp forked tips licking over pec tops!
    front_v = np.exp(-(ax / 0.048) ** 2) * _np_smoothstep(0.05, -0.45, ny) * 0.058
    pec_lick = np.exp(-((ax - 0.135) / 0.036) ** 2) * _np_smoothstep(0.05, -0.40, ny) * 0.048
    back_v = np.exp(-(ax / 0.058) ** 2) * _np_smoothstep(-0.05, 0.45, ny) * 0.055
    collar_wave_lo = (
        0.058 * _sharp_flame_cusps(skew_ang, 10.0, 0.25, sharp=2.4)
        + 0.034 * _sharp_flame_cusps(skew_ang, 18.0, 1.15, sharp=3.0)
        + front_v + pec_lick + back_v
    )
    collar_wave_hi = (
        0.038 * _sharp_flame_cusps(skew_ang, 12.0, 0.85, sharp=2.6)
        + 0.024 * _sharp_flame_cusps(skew_ang, 20.0, 2.1, sharp=3.1)
    )
    z_col_base = 1.742 - 0.046 * _np_smoothstep(0.18, 0.36, ax)
    col_sdf = np.maximum((z_col_base - 0.016 - collar_wave_lo) - z, z - (z_col_base + 0.016 + collar_wave_hi))
    collar_valid = (ax < 0.385) & (z > 1.54) & (z < 1.86)
    col_sdf = np.where(collar_valid, col_sdf, 1.0)

    # B) Sharp calligraphic diagonal flame-tongue stripes sweeping across flanks/obliques into cream waist edge!
    flank_sdf = np.ones_like(z)
    for fz, reach_in, thick in ((1.490, 0.118, 0.016), (1.390, 0.106, 0.018), (1.292, 0.096, 0.016), (1.198, 0.090, 0.013)):
        # Sweeps diagonally forward & upward into a razor needle tip at the belly edge!
        arch_z = fz + 0.032 * np.sin((y + 0.04) * 14.0) - 0.022 * (ax - 0.15)
        len_env = _np_smoothstep(reach_in - 0.004, reach_in + 0.068, ax) * (1.0 - _np_smoothstep(0.068, 0.130, y)) * (1.0 - _np_smoothstep(0.245, 0.280, ax))
        flame_t = thick * (len_env ** 1.15) * (0.72 + 0.55 * _sharp_flame_cusps(y * 18.0 + fz * 11.0, 4.0, 0.4, 2.2))
        d_strip = np.abs(z - arch_z) - flame_t
        flank_sdf = np.minimum(flank_sdf, np.where(len_env > 0.01, d_strip, 1.0))

    # C) Upper-arm bicep razor-jagged black-flame band (sharp licking points both up & down!)
    bic_ang = arm_ang_up + 0.45 * (t_up - 0.42)
    bic_wave_u = 0.145 * _sharp_flame_cusps(bic_ang, 6.0, 0.35, 2.4) + 0.070 * _sharp_flame_cusps(bic_ang, 10.0, 1.6, 3.0)
    bic_wave_d = 0.130 * _sharp_flame_cusps(bic_ang, 6.0, 1.85, 2.4) + 0.060 * _sharp_flame_cusps(bic_ang, 10.0, 0.5, 3.0)
    bic_sdf = np.maximum((0.39 - bic_wave_u) - t_up, t_up - (0.46 + bic_wave_d)) * 0.35
    bic_sdf = np.where(on_arm & (d_up < 0.128) & (t_up > 0.04) & (t_up < 0.88), bic_sdf, 1.0)

    # D) Elbow jagged black-flame band
    elb_ang = arm_ang_up - 0.35 * (t_up - 0.96)
    elb_wave = 0.155 * _sharp_flame_cusps(elb_ang, 6.0, 1.0, 2.3) + 0.075 * _sharp_flame_cusps(elb_ang, 12.0, 0.2, 3.0)
    elb_sdf = (np.abs(t_up - 0.96) - (0.045 + elb_wave)) * 0.34
    elb_sdf = np.where(on_arm & (np.minimum(d_up, d_lo) < 0.118) & (t_up > 0.66) & (t_lo < 0.32), elb_sdf, 1.0)

    # E) Iconic glossy Busoshoku Haki rising razor-flame coating climbing up wrists & forearms!
    hk_ang = arm_ang_lo + 0.55 * (0.56 - t_lo)
    haki_wave = (
        0.220 * _sharp_flame_cusps(hk_ang, 5.0, 0.25, 2.2)
        + 0.115 * _sharp_flame_cusps(hk_ang, 9.0, 1.45, 2.8)
    )
    haki_edge_t = 0.56 - haki_wave
    haki_sdf = (haki_edge_t - t_lo) * 0.35
    haki_sdf = np.where(on_arm & (d_lo < 0.108) & (t_lo > 0.10), haki_sdf, 1.0)

    # F) Subtle feline throat fur bands under jaw for seamless head-neck transition
    neck_band = np.exp(-((np.sin(z * 115.0)) / 0.28) ** 2) * _np_smoothstep(1.80, 1.84, z) * (1.0 - _np_smoothstep(1.93, 1.96, z)) * _np_smoothstep(0.025, 0.055, ax) * (1.0 - _np_smoothstep(0.085, 0.105, ax)) * 0.38
    rgb = rgb * (1.0 - neck_band[:, :, None]) + ink_dark[None, None, :] * neck_band[:, :, None]

    # v3: no tiger-like flank/bicep/elbow bands — black cloud-collar + Haki forearms only (as in key art)
    all_flame_sdf = np.minimum(col_sdf, haki_sdf)
    m_f_rim = 1.0 - _np_smoothstep(-0.0005, 0.0032, all_flame_sdf)
    m_f_core = 1.0 - _np_smoothstep(-0.0018, 0.0006, all_flame_sdf)

    rgb = rgb * (1.0 - m_f_rim[:, :, None]) + flame_edge[None, None, :] * m_f_rim[:, :, None]
    rgb = rgb * (1.0 - m_f_core[:, :, None]) + flame_col[None, None, :] * m_f_core[:, :, None]

    # Subtle glossy dark-violet specular tint near wrist Haki transition
    wrist_sheen = (1.0 - _np_smoothstep(-0.002, 0.0015, haki_sdf)) * _np_smoothstep(0.58, 0.96, t_lo)
    haki_tint = np.array([26.0, 12.0, 42.0], dtype=np.float32)
    rgb = rgb * (1.0 - (wrist_sheen * 0.62)[:, :, None]) + haki_tint[None, None, :] * (wrist_sheen * 0.62)[:, :, None]

    # Soft jaw shadow under chin
    jaw_ao = _np_smoothstep(1.89, 1.97, z) * 0.32
    rgb *= (1.0 - jaw_ao[:, :, None])

    rgb = _dilate_rgb(rgb, valid, iters=16)
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    img = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    img.save(out_path)
    print(f"[PAINT 3D] Saved {out_path.name} (1024x1024)")


def _paint_head_3d(npz_path: Path, head_meta: dict, out_path: Path) -> None:
    """
    Paint 1024x1024 seamless 3D-space texture for Lucci_AwakHead
    (Contoured dark-amber snout + smooth blended cream lip bridge — ZERO peanut balls!
     Fierce brow stripes, whisker dots, leopard spots, black ear tips, deep eye/mouth AO).
    """
    import numpy as np
    from PIL import Image

    S = 1280
    pos, nrm, valid = _rasterize_mesh_3d(npz_path, S)
    hc = np.array(head_meta["hc"], dtype=np.float32)
    pitch = float(head_meta["pitch"])
    scale = float(head_meta["scale"])

    # Convert world position back into head-local unpitched frame (so symmetric & clean!)
    rel = pos - hc[None, None, :]
    cp, sp = math.cos(-pitch), math.sin(-pitch)
    lx = rel[:, :, 0] / scale
    ly = (rel[:, :, 1] * cp - rel[:, :, 2] * sp) / scale
    lz = (rel[:, :, 1] * sp + rel[:, :, 2] * cp) / scale
    ax = np.abs(lx)

    nx = nrm[:, :, 0]
    ny = nrm[:, :, 1] * cp - nrm[:, :, 2] * sp
    nz = nrm[:, :, 1] * sp + nrm[:, :, 2] * cp

    # Smoked golden-bronze feline head fur (#CC8222 -> #B06316)
    fur_hi = np.array([218.0, 148.0, 50.0], dtype=np.float32)
    fur_mid = np.array([196.0, 122.0, 32.0], dtype=np.float32)
    fur_sh = np.array([148.0, 82.0, 18.0], dtype=np.float32)
    snout_dark = np.array([164.0, 92.0, 21.0], dtype=np.float32)
    cream_lip = np.array([232.0, 206.0, 162.0], dtype=np.float32)
    ink_blk = np.array([14.0, 9.0, 20.0], dtype=np.float32)
    brow_ink = np.array([22.0, 13.0, 24.0], dtype=np.float32)

    grain = (np.sin(lx * 240.0 + lz * 90.0) * 0.5 + np.cos(ly * 210.0 - lz * 120.0) * 0.5) * 3.5
    up_f = _np_smoothstep(-0.55, 0.72, nz - 0.20 * ny)
    rgb = fur_sh[None, None, :] * (1.0 - up_f[:, :, None]) + fur_hi[None, None, :] * up_f[:, :, None]
    rgb = rgb * 0.55 + fur_mid[None, None, :] * 0.45 + grain[:, :, None]

    # Darker sleek contoured nasal bridge along top of snout (adds razor fierce feline contrast!)
    bridge_m = (
        (1.0 - _np_smoothstep(0.022, 0.044, ax))
        * _np_smoothstep(-0.070, -0.115, ly)
        * (1.0 - _np_smoothstep(-0.188, -0.215, ly))
        * _np_smoothstep(-0.022, 0.008, lz)
        * (1.0 - _np_smoothstep(0.032, 0.056, lz))
    )
    rgb = rgb * (1.0 - (bridge_m * 0.62)[:, :, None]) + snout_dark[None, None, :] * (bridge_m * 0.62)[:, :, None]

    # Smooth seamlessly blended warm-champagne lower muzzle / feline upper lip bridge & chin (NO white peanut balls!)
    smirk_lift = np.where(lx > 0.0, 0.008, 0.0)
    lip_m = (
        (1.0 - _np_smoothstep(0.042, 0.068, ax))
        * _np_smoothstep(-0.115, -0.156, ly)
        * (1.0 - _np_smoothstep(-0.024 + smirk_lift, -0.006 + smirk_lift, lz))
        * _np_smoothstep(-0.068, -0.044, lz)
    )
    chin_m = (
        (1.0 - _np_smoothstep(0.030, 0.052, ax))
        * _np_smoothstep(-0.118, -0.155, ly)
        * (1.0 - _np_smoothstep(-0.072, -0.052, lz))
        * _np_smoothstep(-0.125, -0.095, lz)
    )
    muz_blend = np.clip(lip_m * 0.54 + chin_m * 0.48, 0.0, 0.60)
    rgb = rgb * (1.0 - muz_blend[:, :, None]) + cream_lip[None, None, :] * muz_blend[:, :, None]

    # Subtle dark lip edge lining the snarling mouth opening (defines crisp predator grin!)
    mouth_rim_u = np.exp(-((lz - (-0.046 + smirk_lift + 0.008 * (ax / 0.06))) / 0.0052) ** 2) * (1.0 - _np_smoothstep(0.052, 0.072, ax)) * _np_smoothstep(-0.100, -0.135, ly)
    mouth_rim_l = np.exp(-((lz - (-0.088 + 0.015 * (ax / 0.055))) / 0.0055) ** 2) * (1.0 - _np_smoothstep(0.048, 0.068, ax)) * _np_smoothstep(-0.095, -0.130, ly)
    mouth_cavity = _np_smoothstep(-0.092, -0.076, lz) * (1.0 - _np_smoothstep(-0.052, -0.038, lz)) * (1.0 - _np_smoothstep(0.046, 0.064, ax)) * _np_smoothstep(-0.06, -0.145, ly) * _np_smoothstep(0.3, -0.3, ny)
    rgb = rgb * (1.0 - np.clip(mouth_rim_u * 0.78 + mouth_rim_l * 0.72, 0.0, 0.85)[:, :, None]) + ink_blk[None, None, :] * np.clip(mouth_rim_u * 0.78 + mouth_rim_l * 0.72, 0.0, 0.85)[:, :, None]
    oral_col = np.array([34.0, 6.0, 14.0], dtype=np.float32)
    rgb = rgb * (1.0 - (mouth_cavity * 0.65)[:, :, None]) + oral_col[None, None, :] * (mouth_cavity * 0.65)[:, :, None]

    # Crisp dark feline philtrum cleft line below triangular nose
    phil = np.exp(-(ax / 0.0032) ** 2) * _np_smoothstep(-0.048, -0.040, lz) * (1.0 - _np_smoothstep(-0.020, -0.014, lz)) * _np_smoothstep(-0.165, -0.185, ly)
    rgb = rgb * (1.0 - (phil * 0.88)[:, :, None]) + ink_blk[None, None, :] * (phil * 0.88)[:, :, None]

    # Delicate symmetric feline whisker dots (3 neat curved rows on each side of snout)
    for row_i, (rz_off, ry_off) in enumerate(((-0.028, -0.172), (-0.036, -0.166), (-0.043, -0.158))):
        for col_j, rx_off in enumerate((0.022, 0.034, 0.046)):
            sm_z = np.where(lx > 0.0, 0.006, 0.0)
            dd = np.sqrt((ax - rx_off) ** 2 + (ly - (ry_off + col_j * 0.006)) ** 2 + (lz - (rz_off + sm_z - col_j * 0.0015)) ** 2)
            dot_m = 1.0 - _np_smoothstep(0.0022, 0.0038, dd)
            rgb = rgb * (1.0 - (dot_m * 0.82)[:, :, None]) + ink_blk[None, None, :] * (dot_m * 0.82)[:, :, None]

    # Deep smoky predatory eye-socket shadow + iconic cheetah/leopard inner tear-track stripe!
    sock_d = np.sqrt(((ax - 0.049) / 0.034) ** 2 + ((lz - 0.024) / 0.022) ** 2)
    sock_m = (1.0 - _np_smoothstep(0.55, 1.18, sock_d)) * _np_smoothstep(-0.06, -0.105, ly) * 0.58
    sock_col = np.array([38.0, 18.0, 24.0], dtype=np.float32)
    rgb = rgb * (1.0 - sock_m[:, :, None]) + sock_col[None, None, :] * sock_m[:, :, None]

    # Fierce dark tear-line curving from inner eye down toward upper snout flank
    tear_x = 0.028 + (-0.008 - lz) * 0.42
    tear_m = np.exp(-((ax - tear_x) / 0.0042) ** 2) * _np_smoothstep(-0.026, -0.012, lz) * (1.0 - _np_smoothstep(0.014, 0.024, lz)) * _np_smoothstep(-0.095, -0.125, ly)
    rgb = rgb * (1.0 - (tear_m * 0.72)[:, :, None]) + brow_ink[None, None, :] * (tear_m * 0.72)[:, :, None]

    # Fierce V-furrowed forehead & brow battle stripes sweeping up into black flame hair!
    for bx0, slope, zw in ((0.000, 0.0, 0.0055), (0.022, 0.34, 0.0050), (0.046, 0.52, 0.0055)):
        bx = bx0 + np.maximum(0.0, lz - 0.030) * slope
        st_m = np.exp(-((ax - bx) / zw) ** 2) * _np_smoothstep(0.032, 0.046, lz) * (1.0 - _np_smoothstep(0.102, 0.118, lz)) * _np_smoothstep(-0.01, -0.075, ly)
        rgb = rgb * (1.0 - (st_m * 0.85)[:, :, None]) + brow_ink[None, None, :] * (st_m * 0.85)[:, :, None]

    # Sweeping dark cheek/temple battle stripes (Egghead Ep. 1100 feline intensity!)
    for cz0, cslope in ((0.002, 0.18), (-0.022, 0.22), (-0.046, 0.16)):
        cz = cz0 + (ly + 0.095) * cslope
        cm = np.exp(-((lz - cz) / 0.0046) ** 2) * _np_smoothstep(0.068, 0.088, ax) * _np_smoothstep(-0.110, -0.075, ly) * (1.0 - _np_smoothstep(0.020, 0.055, ly))
        rgb = rgb * (1.0 - (cm * 0.78)[:, :, None]) + brow_ink[None, None, :] * (cm * 0.78)[:, :, None]

    # Crisp dark forehead hairline flame crown blending seamlessly into the black flame mane!
    hair_z = 0.092 - 0.028 * np.exp(-(ax / 0.032) ** 2) - 0.016 * np.abs(np.sin(ax * 95.0))
    back_hair = _np_smoothstep(-0.005, 0.042, ly) * _np_smoothstep(-0.115, -0.025, lz)
    top_hair = _np_smoothstep(hair_z - 0.010, hair_z + 0.010, lz) * (ax < 0.095)
    # Exclude ears from scalp blackening!
    on_ear = (lz > 0.096) & (ax > 0.072)
    scalp_m = np.clip(np.maximum(top_hair, back_hair), 0.0, 1.0) * (~on_ear)
    rgb = rgb * (1.0 - scalp_m[:, :, None]) + ink_blk[None, None, :] * scalp_m[:, :, None]

    # Aggressive leopard ear shading: soft dusty terracotta inner hollow + crisp black outer ear tips!
    ear_tip_m = on_ear * _np_smoothstep(0.176, 0.202, lz) * (1.0 - _np_smoothstep(0.110, 0.132, ax) * 0.0)
    rgb = rgb * (1.0 - (ear_tip_m * 0.94)[:, :, None]) + ink_blk[None, None, :] * (ear_tip_m * 0.94)[:, :, None]
    ear_back_band = on_ear * _np_smoothstep(0.135, 0.165, lz) * _np_smoothstep(0.05, 0.45, ny)
    rgb = rgb * (1.0 - (ear_back_band * 0.85)[:, :, None]) + ink_blk[None, None, :] * (ear_back_band * 0.85)[:, :, None]

    # Small crisp organic leopard spots across forehead flanks, temples, lower jaw & outer ear bases
    spot_ok = valid & (~on_ear) & (scalp_m < 0.25) & (muz_blend < 0.20) & (sock_m < 0.15) & (bridge_m < 0.25) & (ly < 0.035)
    cand = np.where(spot_ok)
    if len(cand[0]) > 0:
        cy, cx = cand[0][::8], cand[1][::8]
        pts = np.concatenate([pos[cy, cx], nrm[cy, cx]], axis=1)
        head_spots = _generate_3d_rosette_centers(4207, pts, min_dist=0.022, count=62)
        # Force smaller neat dots on face so face stays super readable and badass!
        tuned_spots = [(p, r * 0.68, a, 1 if i % 3 != 0 else 0, n) for i, (p, r, a, _k, n) in enumerate(head_spots)]
        _apply_3d_rosettes(rgb, pos, nrm, spot_ok, tuned_spots,
                           outer_col=(18.0, 11.0, 18.0), inner_col=(138.0, 70.0, 20.0))

    rgb = _dilate_rgb(rgb, valid, iters=16)
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    img = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    img.save(out_path)
    print(f"[PAINT 3D] Saved {out_path.name} (1024x1024)")


def _paint_shins_3d(npz_path: Path, joints_json: dict, out_path: Path) -> None:
    """
    Paint 1024x1024 seamless 3D-space texture for Lucci_AwakShinsFeet
    (Smoked amber calves, organic leopard rosettes, sharp jagged black-flame ankle/calf bands, dark Haki-tipped paws!).
    """
    import numpy as np
    from PIL import Image

    S = 1024
    pos, nrm, valid = _rasterize_mesh_3d(npz_path, S)
    x, y, z = pos[:, :, 0], pos[:, :, 1], pos[:, :, 2]
    nz = nrm[:, :, 2]
    ny = nrm[:, :, 1]

    ankle_l = np.array(joints_json["ankle_l"], dtype=np.float32)
    ax = np.abs(x)

    fur_hi = np.array([214.0, 142.0, 44.0], dtype=np.float32)
    fur_mid = np.array([192.0, 118.0, 30.0], dtype=np.float32)
    fur_sh = np.array([146.0, 80.0, 18.0], dtype=np.float32)
    up_f = _np_smoothstep(-0.5, 0.75, nz - 0.15 * ny)
    rgb = fur_sh[None, None, :] * (1.0 - up_f[:, :, None]) + fur_hi[None, None, :] * up_f[:, :, None]
    rgb = rgb * 0.56 + fur_mid[None, None, :] * 0.44

    # 3D leopard rosettes on exposed upper calves
    spot_ok = valid & (z > 0.16) & (z < 0.48)
    cand = np.where(spot_ok)
    if len(cand[0]) > 0:
        cy, cx = cand[0][::7], cand[1][::7]
        pts = np.concatenate([pos[cy, cx], nrm[cy, cx]], axis=1)
        spots = _generate_3d_rosette_centers(4309, pts, min_dist=0.042, count=58)
        _apply_3d_rosettes(rgb, pos, nrm, spot_ok, spots,
                           outer_col=(18.0, 11.0, 18.0), inner_col=(136.0, 68.0, 18.0))

    # Jagged black-flame band wrapping cleanly around lower calves + rising dark Haki ankle/paw edge!
    ang = np.arctan2(y - ankle_l[1], ax - ankle_l[0])
    wave_calf = 0.048 * (1.0 - np.abs(np.sin(ang * 3.0 + 0.5))) ** 2.3 + 0.026 * (1.0 - np.abs(np.cos(ang * 5.0 - 0.7))) ** 2.8
    calf_band = (np.abs(z - 0.245) - (0.022 + wave_calf))
    wave_foot = 0.036 * (1.0 - np.abs(np.sin(ang * 4.0 - 0.4))) ** 2.3
    foot_dark = z - (0.088 + wave_foot)  # dark clawed feline feet with jagged ankle flame edge!
    toe_dark = y - (-0.105 + 0.022 * np.sin(ax * 55.0))
    sdf = np.minimum(calf_band, np.maximum(foot_dark, np.minimum(z - 0.062, toe_dark)))

    flame_col = np.array([15.0, 9.0, 24.0], dtype=np.float32)
    flame_rim = np.array([62.0, 22.0, 76.0], dtype=np.float32)
    m_rim = 1.0 - _np_smoothstep(-0.002, 0.0045, sdf)
    m_core = 1.0 - _np_smoothstep(-0.004, 0.001, sdf)
    rgb = rgb * (1.0 - m_rim[:, :, None]) + flame_rim[None, None, :] * m_rim[:, :, None]
    rgb = rgb * (1.0 - m_core[:, :, None]) + flame_col[None, None, :] * m_core[:, :, None]

    # Subtle ground-contact AO on very bottom of soles
    sole_ao = (1.0 - _np_smoothstep(0.0, 0.018, z)) * 0.45
    rgb *= (1.0 - sole_ao[:, :, None])

    rgb = _dilate_rgb(rgb, valid, iters=14)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").save(out_path)
    print(f"[PAINT 3D] Saved {out_path.name} (1024x1024)")


def _paint_trousers_3d(npz_path: Path, out_path: Path) -> None:
    """
    Paint 1024x1024 crisp pure-white CP0 tailored battle trousers (#F3F5FA)
    with cool crisp slate-blue anime fold shadows (ZERO muddy pink tint!).
    """
    import numpy as np
    from PIL import Image

    S = 1024
    pos, nrm, valid = _rasterize_mesh_3d(npz_path, S)
    x, y, z = pos[:, :, 0], pos[:, :, 1], pos[:, :, 2]
    nx, ny, nz = nrm[:, :, 0], nrm[:, :, 1], nrm[:, :, 2]
    ax = np.abs(x)

    base_w = np.array([244.0, 246.0, 252.0], dtype=np.float32)  # #F4F6FC pure crisp anime white!
    cool_sh = np.array([204.0, 213.0, 231.0], dtype=np.float32) # crisp cool slate-blue fold shadow
    ink_ln = np.array([138.0, 150.0, 174.0], dtype=np.float32)  # tailored anime crease ink line

    # Subtle woven suit drape shading from actual 3D normals
    n_sh = _np_smoothstep(0.45, -0.55, nz) * 0.42
    # Inseam / crotch natural cool shadow
    crotch_sh = (1.0 - _np_smoothstep(0.02, 0.11, ax)) * _np_smoothstep(0.84, 0.96, z) * (1.0 - _np_smoothstep(1.04, 1.12, z)) * 0.58
    # Behind-knee compression fold shadows
    knee_sh = np.exp(-((z - 0.585) / 0.068) ** 2) * _np_smoothstep(-0.05, 0.55, ny) * 0.55
    knee_creases = (
        np.exp(-((np.sin((z - 0.585) * 95.0 + ax * 22.0)) / 0.25) ** 2)
        * np.exp(-((z - 0.585) / 0.052) ** 2)
        * _np_smoothstep(0.05, 0.55, ny)
        * 0.55
    )
    # Crisp tailored vertical pressed front pleat down center of each thigh!
    leg_cx = 0.130 + (1.08 - z) * 0.072
    pleat_f = np.exp(-((ax - leg_cx) / 0.0045) ** 2) * _np_smoothstep(-0.35, -0.78, ny) * _np_smoothstep(0.35, 0.48, z) * (1.0 - _np_smoothstep(1.08, 1.18, z))
    pleat_b = np.exp(-((ax - leg_cx) / 0.0045) ** 2) * _np_smoothstep(0.35, 0.78, ny) * _np_smoothstep(0.35, 0.48, z) * (1.0 - _np_smoothstep(1.06, 1.16, z))
    # Subtle side seam
    side_seam = np.exp(-((y - (-0.015 - 0.035 * np.exp(-((z - 0.59) / 0.22) ** 2))) / 0.0038) ** 2) * _np_smoothstep(0.68, 0.92, np.abs(nx)) * _np_smoothstep(0.34, 0.42, z)

    # Diagonal tension pleats fanning out from hip/belt & fly line
    hip_fold = (
        np.exp(-((np.sin((z - 1.02 - ax * 0.65) * 58.0)) / 0.28) ** 2)
        * np.exp(-((z - 0.99) / 0.085) ** 2)
        * _np_smoothstep(0.0, -0.55, ny)
        * _np_smoothstep(0.03, 0.08, ax)
        * 0.42
    )
    fly_ln = np.exp(-(ax / 0.0035) ** 2) * _np_smoothstep(0.95, 1.00, z) * (1.0 - _np_smoothstep(1.13, 1.17, z)) * _np_smoothstep(-0.3, -0.75, ny) * 0.52

    # Crisp belt-under shadow
    belt_ao = _np_smoothstep(1.10, 1.18, z) * 0.48
    # Light cool battle-scuff gradient on extreme torn bottom cuff tatters
    cuff_scuff = (1.0 - _np_smoothstep(0.24, 0.36, z)) * (0.28 + 0.16 * np.sin(x * 75.0 + y * 65.0))

    sh_amt = np.clip(n_sh + crotch_sh + knee_sh + belt_ao + cuff_scuff, 0.0, 0.76)
    rgb = base_w[None, None, :] * (1.0 - sh_amt[:, :, None]) + cool_sh[None, None, :] * sh_amt[:, :, None]

    ln_amt = np.clip(pleat_f * 0.46 + pleat_b * 0.34 + side_seam * 0.42 + hip_fold + knee_creases + fly_ln, 0.0, 0.68)
    rgb = rgb * (1.0 - ln_amt[:, :, None]) + ink_ln[None, None, :] * ln_amt[:, :, None]

    rgb = _dilate_rgb(rgb, valid, iters=14)
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").save(out_path)
    print(f"[PAINT 3D] Saved {out_path.name} (1024x1024)")


def _paint_oda_hagoromo_textures(out_dir: Path) -> None:
    """
    Paint SEAMLESSLY V-TILEABLE 1024x1024 AUTHENTIC ODA BLACK-FLAME HAGOROMO CLOUD-SCROLL (UZUMAKI)!
    Tiled uv_v_range=(0.0, 4.0) along the ~3.2m ribbon -> 1 tile = ~0.80m long x ~0.46m wrap
    so EVERY SINGLE Oda spiral curl renders 1:1 ROUND, RAZOR-CRISP, and UNSTRETCHED!
    - Velvety pitch-black obsidian core (#0B0812)
    - Layered dark charcoal-indigo billowing smoke folds (#2A1E3D)
    - Crisp hand-inked tight Oda spiral curls (uzumaki) traced with electric pale-violet (#7C3AED)
      & subtle crimson (#BE123C) whisper highlights along undulating outer flame edges!
    """
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    W = H = 1024
    u = np.linspace(0.0, 1.0, W, endpoint=False)[None, :]
    v = np.linspace(0.0, 1.0, H, endpoint=False)[:, None]

    # Distance to closest ribbon edge (u=0.0, 0.5, 1.0)
    edge_d = np.minimum(np.minimum(u, np.abs(u - 0.5)), 1.0 - u) * 4.0  # 0 at edge, 1 at center of face
    edge_wisp = np.exp(-((edge_d) / 0.24) ** 1.65)

    # Periodic V-tileable undulating billowing Japanese ink-smoke folds!
    w1 = np.sin(v * math.tau * 3.0 + np.sin(u * math.tau * 2.0) * 1.45)
    w2 = np.cos(v * math.tau * 6.0 - u * math.tau * 4.0 + w1 * 0.75)
    billow = _np_smoothstep(-0.30, 0.72, w1 * 0.65 + w2 * 0.35)
    ridge = _np_smoothstep(0.68, 0.94, np.sin(v * math.tau * 4.0 + w1 * 1.15 + u * math.tau * 2.0))

    # Albedo: #0B0812 velvety pitch-black core + #2A1E3D charcoal-indigo smoke clouds
    alb = np.zeros((H, W, 3), dtype=np.float32)
    alb[:, :, 0] = 10.0 + billow * 24.0 + ridge * 16.0 + edge_wisp * 30.0
    alb[:, :, 1] = 7.0  + billow * 16.0 + ridge * 10.0 + edge_wisp * 7.0
    alb[:, :, 2] = 17.0 + billow * 38.0 + ridge * 30.0 + edge_wisp * 36.0

    # Emissive: pitch-black obsidian core + crisp subtle electric violet/crimson edge & curl whisper!
    emi = np.zeros((H, W, 3), dtype=np.float32)
    emi[:, :, 0] = edge_wisp * 72.0 + ridge * 10.0
    emi[:, :, 1] = edge_wisp * 9.0  + ridge * 5.0
    emi[:, :, 2] = edge_wisp * 58.0 + ridge * 24.0

    img_alb = Image.fromarray(np.clip(alb, 0, 255).astype(np.uint8), "RGB")
    img_emi = Image.fromarray(np.clip(emi, 0, 255).astype(np.uint8), "RGB")

    # 2x supersampled calligraphy layer (strictly wrapped in Y for seamless V tiling!)
    SS = 2
    WS, HS = W * SS, H * SS
    ov_a = Image.new("RGBA", (WS, HS), (0, 0, 0, 0))
    ov_e = Image.new("RGBA", (WS, HS), (0, 0, 0, 0))
    da = ImageDraw.Draw(ov_a)
    de = ImageDraw.Draw(ov_e)

    # Physical aspect compensation: 1 V-tile (~0.78m) vs 1 U-wrap (~0.46m) -> ry = rx * 0.58 to look 1:1 round in 3D!
    ASPECT_Y = 0.58

    def draw_uzumaki(cx: float, cy: float, rx_max: float, turns: float, flip: float, crimson_mix: float):
        for wy in (-HS, 0, HS):
            cy_w = cy + wy
            if cy_w + rx_max * 1.4 < 0 or cy_w - rx_max * 1.4 > HS:
                continue
            pts = []
            n_s = 56
            for s in range(n_s):
                t = s / (n_s - 1)
                ang = flip * (t * math.tau * turns) + (0.35 if flip > 0 else 2.8)
                rr = rx_max * (0.07 + 0.93 * (t ** 1.06))
                px = cx + math.cos(ang) * rr
                py = cy_w + math.sin(ang) * (rr * ASPECT_Y)
                pts.append((px, py))

            # Sweeping S-wave tail bridging cleanly into the next cloud scroll!
            last, prev = pts[-1], pts[-2]
            tx, ty = last[0] - prev[0], last[1] - prev[1]
            tl = max(1e-4, math.hypot(tx, ty))
            tx, ty = tx / tl, ty / tl
            tail_pts = [
                last,
                (last[0] + tx * rx_max * 0.52, last[1] + ty * rx_max * 0.42),
                (last[0] - flip * rx_max * 0.32, last[1] + math.copysign(rx_max * 0.72, ty if abs(ty) > 0.15 else flip)),
            ]
            # Layered charcoal-indigo cloud body (#2F2149) + crisp pale-violet (#8B5CF6) / crimson (#BE123C) highlight!
            c_body = (56, 38, 86, 238)
            c_hi = (
                int(138 * (1.0 - crimson_mix) + 206 * crimson_mix),
                int(82 * (1.0 - crimson_mix) + 28 * crimson_mix),
                int(246 * (1.0 - crimson_mix) + 84 * crimson_mix),
                240,
            )
            c_em = (
                int(108 * (1.0 - crimson_mix) + 186 * crimson_mix),
                int(48 * (1.0 - crimson_mix) + 18 * crimson_mix),
                int(224 * (1.0 - crimson_mix) + 74 * crimson_mix),
                215,
            )
            # Soft dark ink inner recess outline under the curl so it feels sculpted in relief!
            sc = rx_max / 185.0
            for k in range(len(pts) - 1):
                t = k / (len(pts) - 2)
                w_env = math.sin(t * math.pi) ** 0.62
                w_dk = max(4, int(round((14.0 + 34.0 * w_env) * sc)))
                w_bd = max(3, int(round((8.0 + 22.0 * w_env) * sc)))
                w_ln = max(2, int(round((3.0 + 7.5 * w_env) * sc)))
                da.line([pts[k], pts[k + 1]], fill=(9, 6, 15, 220), width=w_dk)
                da.line([pts[k], pts[k + 1]], fill=c_body, width=w_bd)
                da.line([pts[k], pts[k + 1]], fill=c_hi, width=w_ln)
                de.line([pts[k], pts[k + 1]], fill=c_em, width=max(2, int(round(w_ln * 0.85))))
            _draw_tapered_bezier(da, tail_pts, c_body, 19.0 * sc, 11.0 * sc, 2.5, steps=18)
            _draw_tapered_bezier(da, tail_pts, c_hi, 6.5 * sc, 3.8 * sc, 1.2, steps=18)
            _draw_tapered_bezier(de, tail_pts, c_em, 5.2 * sc, 3.0 * sc, 0.8, steps=18)

    # Stamp bold interlocking Oda uzumaki spirals on BOTH broad faces (u=0.25 front, u=0.75 back)
    # 5 bold main scrolls + 5 paired tight eddy curls per tile * 4 tiles = 40 unmistakable Oda spirals along scarf!
    n_main = 5
    for face_u in (0.25, 0.75):
        for k in range(n_main):
            vf = (k + 0.5) / n_main
            flip = 1.0 if (k % 2 == 0) else -1.0
            cx = (face_u + flip * 0.036) * WS
            cy = vf * HS
            cmix = 0.25 if (k % 2 == 0) else 0.62
            draw_uzumaki(cx, cy, rx_max=192.0, turns=1.85, flip=flip, crimson_mix=cmix)
            # Paired crisp tight counter-spiral tucked cleanly on the opposite ribbon shoulder!
            cx2 = (face_u - flip * 0.115) * WS
            cy2 = (vf + 0.09) * HS
            draw_uzumaki(cx2, cy2, rx_max=104.0, turns=1.55, flip=-flip, crimson_mix=0.72 - cmix * 0.4)

    # Undulating hand-inked wispy crimson-violet flame contours tracing the ribbon borders (u=0.0, 0.5, 1.0)
    for eu in (0.0, 0.5, 1.0):
        epts = []
        for s in range(181):
            vf = s / 180.0
            wob = 0.028 * math.sin(vf * math.tau * 4.0 + eu * math.pi) + 0.014 * math.cos(vf * math.tau * 8.0)
            epts.append(((eu + wob) * WS, vf * HS))
        da.line(epts, fill=(190, 28, 86, 225), width=8)
        de.line(epts, fill=(210, 26, 82, 230), width=6)

    ov_a_ds = ov_a.resize((W, H), Image.Resampling.LANCZOS)
    ov_e_ds = ov_e.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(radius=0.7))

    img_alb = Image.alpha_composite(img_alb.convert("RGBA"), ov_a_ds).convert("RGB")
    img_emi = Image.alpha_composite(img_emi.convert("RGBA"), ov_e_ds).convert("RGB")

    img_alb.save(out_dir / "lucci_hagoromo_albedo.png")
    img_emi.save(out_dir / "lucci_hagoromo_emissive.png")
    print("[PAINT] Saved 1:1 round V-tileable Oda uzumaki lucci_hagoromo_albedo/emissive.png (1024x1024)")


def _paint_tail_texture(out_path: Path) -> None:
    """Paint 512x1024 smoked-amber spotted leopard tail with jagged black-flame distal rings & black tip."""
    import numpy as np
    from PIL import Image, ImageDraw

    W, H = 512, 1024
    u = np.linspace(0.0, 1.0, W, endpoint=False)[None, :]
    v = np.linspace(0.0, 1.0, H, endpoint=False)[:, None]  # v=0 root, v=1 flame tip (flipped for PIL!)
    # Note: in add_loft_tube uv_v_range=(0,1), row 0 is v=1 (tip), row H-1 is v=0 (root)!
    vt = 1.0 - v

    rgb = np.zeros((H, W, 3), dtype=np.float32)
    rgb[:, :, 0] = 196.0 - 18.0 * np.cos(u * math.tau)
    rgb[:, :, 1] = 122.0 - 14.0 * np.cos(u * math.tau)
    rgb[:, :, 2] = 32.0 - 6.0 * np.cos(u * math.tau)

    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(img)
    rng = random.Random(6611)
    # Organic wrapped leopard rosettes along root->mid tail (vt in [0.02, 0.72])
    placed = []
    for _ in range(420):
        px = rng.uniform(0, W)
        py = rng.uniform(int(H * 0.28), int(H * 0.98))
        rad = rng.uniform(16, 28)
        ok = True
        for ox, oy, orad in placed:
            dx = min(abs(px - ox), W - abs(px - ox))
            if dx * dx + (py - oy) ** 2 < ((rad + orad) * 0.92) ** 2:
                ok = False
                break
        if not ok:
            continue
        placed.append((px, py, rad))
        for wx in (-W, 0, W):
            cx = px + wx
            if cx + rad * 1.4 < 0 or cx - rad * 1.4 > W:
                continue
            if rng.random() < 0.70:
                draw.ellipse([cx - rad * 0.65, py - rad * 0.72, cx + rad * 0.65, py + rad * 0.72], fill=(138, 68, 18))
                a0 = rng.uniform(0, 360)
                for seg in range(3):
                    sa = a0 + seg * 120 + rng.uniform(-10, 10)
                    ea = sa + rng.uniform(68, 92)
                    draw.arc([cx - rad, py - rad * 1.08, cx + rad, py + rad * 1.08], sa, ea, fill=(18, 11, 18), width=max(5, int(rad * 0.34)))
            else:
                r2 = rad * 0.48
                draw.ellipse([cx - r2, py - r2 * 1.15, cx + r2, py + r2 * 1.15], fill=(18, 11, 18))
        if len(placed) >= 58:
            break

    arr = np.array(img, dtype=np.float32)
    ang = u * math.tau
    w1 = 0.035 * np.abs(np.sin(ang * 3.0 + 0.3)) ** 0.65
    w2 = 0.042 * np.abs(np.cos(ang * 3.0 - 0.6)) ** 0.65
    b1 = np.abs(vt - 0.60) - (0.025 + w1)
    b2 = np.abs(vt - 0.73) - (0.032 + w2)
    tip = (0.81 - 0.052 * np.abs(np.sin(ang * 4.0 + 1.1)) ** 0.6) - vt
    sdf = np.minimum(np.minimum(b1, b2), tip)
    m_rim = 1.0 - _np_smoothstep(-0.004, 0.008, sdf)
    m_core = 1.0 - _np_smoothstep(-0.008, 0.002, sdf)
    rim_c = np.array([128.0, 26.0, 74.0], dtype=np.float32)
    blk_c = np.array([11.0, 7.0, 18.0], dtype=np.float32)
    arr = arr * (1.0 - m_rim[:, :, None]) + rim_c[None, None, :] * m_rim[:, :, None]
    arr = arr * (1.0 - m_core[:, :, None]) + blk_c[None, None, :] * m_core[:, :, None]
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save(out_path)
    print(f"[PAINT] Saved {out_path.name} (512x1024)")


def _paint_hair_and_eye_textures(out_dir: Path) -> None:
    """Paint subtle dark charcoal-indigo anime hair-flame sheen + piercing radial demon-gold iris texture."""
    import numpy as np
    from PIL import Image

    # 1. Hair flame blade sheen (v=0 root -> v=1 razor tip) — crisp cool midnight-indigo anime specular band!
    W = H = 512
    u = np.linspace(0.0, 1.0, W)[None, :]
    v = 1.0 - np.linspace(0.0, 1.0, H)[:, None]
    ridge = np.exp(-(((u * 2.0) % 1.0 - 0.5) / 0.18) ** 2)
    mid_band = np.exp(-((v - 0.44) / 0.18) ** 2)
    hi_band = np.exp(-((v - 0.38) / 0.06) ** 2) * ridge
    hr = np.zeros((H, W, 3), dtype=np.float32)
    hr[:, :, 0] = 9.0  + mid_band * ridge * 26.0 + hi_band * 28.0
    hr[:, :, 1] = 8.0  + mid_band * ridge * 22.0 + hi_band * 26.0
    hr[:, :, 2] = 16.0 + mid_band * ridge * 48.0 + hi_band * 52.0
    Image.fromarray(np.clip(hr, 0, 255).astype(np.uint8), "RGB").save(out_dir / "lucci_hair_flame.png")

    # 1b. Cheek fur strand subtle warm-amber gradient (darker base -> golden tip with crisp tiny dark edge)
    cf = np.zeros((256, 256, 3), dtype=np.float32)
    vc = 1.0 - np.linspace(0.0, 1.0, 256)[:, None]
    cf[:, :, 0] = 186.0 + 30.0 * vc - 60.0 * _np_smoothstep(0.84, 1.0, vc)
    cf[:, :, 1] = 114.0 + 28.0 * vc - 45.0 * _np_smoothstep(0.84, 1.0, vc)
    cf[:, :, 2] = 28.0  + 14.0 * vc - 12.0 * _np_smoothstep(0.84, 1.0, vc)
    Image.fromarray(np.clip(cf, 0, 255).astype(np.uint8), "RGB").save(out_dir / "lucci_cheek_fur.png")

    # 2. Piercing golden-yellow / fiery amber-orange radial feline eye iris
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx / (S - 1)) * 2.0 - 1.0
    dy = (yy / (S - 1)) * 2.0 - 1.0
    rr = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    rays = 0.5 + 0.5 * np.sin(ang * 24.0 + np.sin(rr * 10.0) * 1.4)
    iris = np.zeros((S, S, 3), dtype=np.float32)
    # Bright luminous lemon-gold core -> fiery amber -> crimson-scarlet outer ring!
    t_out = _np_smoothstep(0.35, 0.92, rr)
    iris[:, :, 0] = 255.0
    iris[:, :, 1] = 236.0 * (1.0 - t_out) + 128.0 * t_out - rays * 18.0 * t_out
    iris[:, :, 2] = 72.0 * (1.0 - t_out) + 14.0 * t_out
    # Crisp crimson outer limbal flare
    limb = _np_smoothstep(0.78, 0.98, rr)
    iris[:, :, 0] = iris[:, :, 0] * (1.0 - limb) + 215.0 * limb
    iris[:, :, 1] = iris[:, :, 1] * (1.0 - limb) + 22.0 * limb
    iris[:, :, 2] = iris[:, :, 2] * (1.0 - limb) + 64.0 * limb
    Image.fromarray(np.clip(iris, 0, 255).astype(np.uint8), "RGB").save(out_dir / "lucci_eye_iris.png")
    print("[PAINT] Saved hair & eye textures (512x512)")


def _run_paint_textures_mode() -> None:
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    meta = json.loads((MESH_DIR / "meta.json").read_text())
    _paint_oda_hagoromo_textures(TEX_DIR)
    _paint_tail_texture(TEX_DIR / "lucci_awakened_tail.png")
    _paint_hair_and_eye_textures(TEX_DIR)
    _paint_upper_body_3d(MESH_DIR / "upper_body.npz", meta["joints"], TEX_DIR / "lucci_awakened_upper.png")
    _paint_head_3d(MESH_DIR / "head.npz", meta["head"], TEX_DIR / "lucci_awakened_head.png")
    _paint_shins_3d(MESH_DIR / "shins.npz", meta["joints"], TEX_DIR / "lucci_awakened_shins.png")
    _paint_trousers_3d(MESH_DIR / "trousers.npz", TEX_DIR / "lucci_awakened_trousers.png")


def _compose_qa_sheet(raw_dir: Path, out_path: Path, stats_json: Path) -> None:
    """Assemble crisp 4-panel labeled Cycles QA contact sheet (Front, 3/4 Hero, Back+Hagoromo+Tail, Bust Close-up)."""
    from PIL import Image, ImageDraw, ImageFont

    stats = json.loads(stats_json.read_text()) if stats_json.exists() else {}
    W, H = 2048, 1280
    canvas = Image.new("RGB", (W, H), (14, 16, 24))
    draw = ImageDraw.Draw(canvas)

    try:
        f_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 28)
        f_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
        f_lbl = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
    except Exception:
        f_title = f_sub = f_lbl = ImageFont.load_default()

    # Header bar
    draw.rectangle([0, 0, W, 86], fill=(10, 10, 18))
    draw.rectangle([0, 83, W, 86], fill=(168, 85, 247))
    draw.text((28, 16), "ROB LUCCI  ·  AWAKENED LEOPARD v2  (EGGHEAD EP. 1100  —  RE-IMPORTED GLB CYCLES QA)", fill=(246, 244, 255), font=f_title)
    sub = (
        f"GLB: {stats.get('size_mb', 0):.2f} MB ({stats.get('size_kb', 0):.0f} KB)   |   "
        f"Tris: {stats.get('tris', 0):,} (body {stats.get('body_tris', 0):,} + outline {stats.get('outline_tris', 0):,})   |   "
        f"Bones: {stats.get('bones', 0)}   |   Clips: {stats.get('clips', 9)}   |   "
        f"Height: {stats.get('height', 0):.3f} m   |   MinZ: {stats.get('min_z', 0):.4f} m"
    )
    draw.text((28, 52), sub, fill=(198, 182, 224), font=f_sub)

    panels = [
        ("qa_front.png", "1. FRONT  ·  Z=0.000", (168, 85, 247)),
        ("qa_34.png", "2. 3/4 PREDATOR HERO", (244, 63, 94)),
        ("qa_back.png", "3. BACK · 5-DOT SCAR · TAIL", (139, 92, 246)),
        ("qa_bust.png", "4. BUST CLOSE-UP · UZUMAKI", (245, 158, 11)),
    ]
    pad = 18
    pw = (W - pad * 5) // 4
    ph = H - 86 - pad * 2
    for idx, (fname, label, accent) in enumerate(panels):
        x0 = pad + idx * (pw + pad)
        y0 = 86 + pad
        draw.rectangle([x0 - 2, y0 - 2, x0 + pw + 2, y0 + ph + 2], fill=(38, 42, 60))
        draw.rectangle([x0, y0, x0 + pw, y0 + ph], fill=(22, 26, 38))
        pfile = raw_dir / fname
        if pfile.exists():
            im = Image.open(pfile).convert("RGB")
            iw, ih = im.size
            avail_h = ph - 42
            sc = min(pw / iw, avail_h / ih)
            nw, nh = max(1, int(round(iw * sc))), max(1, int(round(ih * sc)))
            im_r = im.resize((nw, nh), Image.Resampling.LANCZOS)
            canvas.paste(im_r, (x0 + (pw - nw) // 2, y0 + 42 + (avail_h - nh) // 2))
        draw.rectangle([x0, y0, x0 + pw, y0 + 42], fill=(16, 16, 28))
        draw.rectangle([x0, y0, x0 + pw, y0 + 4], fill=accent)
        draw.text((x0 + 12, y0 + 11), label, fill=(242, 240, 252), font=f_lbl)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, optimize=True)
    if MIRROR_QA_OUT != out_path:
        try:
            MIRROR_QA_OUT.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(out_path, MIRROR_QA_OUT)
        except Exception as e:
            print(f"[QA] Mirror copy skipped: {e}")
    print(f"[QA] Saved 4-view sheet -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def _compose_epic_portrait(raw_rgba: Path, out_jpg: Path) -> None:
    """
    Composite cinema-grade Egghead Episode 1100 anime portrait (512x640 JPEG <= 130 KB)
    from 1024x1280 2x supersampled transparent Cycles render!
    Features:
      - Deep obsidian-violet & crimson-magenta atmospheric nebula
      - Crisp anti-aliased radial & diagonal anime speedlines
      - Smooth tapered multi-layer bloom Conqueror's/Awakening Haki lightning arcs
      - Subtle glowing rim aura hugging Lucci's silhouette
      - Billowing dark foreground ink smoke wisps & glowing crimson/violet sparks
    """
    import numpy as np
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

    W, H = 1024, 1280
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cx, cy = W * 0.50, H * 0.44
    dx = (xx - cx) / (W * 0.55)
    dy = (yy - cy) / (H * 0.52)
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)

    # 1. Deep cinematic Egghead obsidian-violet & crimson-magenta radial atmosphere
    bg = np.zeros((H, W, 3), dtype=np.float32)
    core = np.exp(-(r / 0.56) ** 1.65)
    mid_halo = np.exp(-(r / 1.02) ** 1.9)
    neb = (
        0.5
        + 0.30 * np.sin(dx * 3.8 + np.cos(dy * 3.2) * 1.4)
        + 0.20 * np.cos(dx * 6.5 - dy * 5.2)
    )
    bg[:, :, 0] = 6.0  + mid_halo * (28.0 + neb * 22.0) + core * 94.0
    bg[:, :, 1] = 3.0  + mid_halo * (6.0  + neb * 6.0)  + core * 11.0
    bg[:, :, 2] = 12.0 + mid_halo * (52.0 + neb * 32.0) + core * 68.0

    # 2. Refined Egghead anime radial speedlines (high contrast obsidian/crimson/violet!)
    s1 = np.clip(np.sin(ang * 24.0 + 0.4), 0.0, 1.0) ** 7.0
    s2 = np.clip(np.cos(ang * 54.0 - 1.2 + np.sin(ang * 9.0) * 0.25), 0.0, 1.0) ** 11.0
    s3 = np.clip(np.sin(ang * 92.0 + 2.1), 0.0, 1.0) ** 16.0
    radial_fade = _np_smoothstep(0.16, 0.78, r) * (1.0 - _np_smoothstep(1.30, 1.85, r))
    bg[:, :, 0] += (s1 * 48.0 + s2 * 76.0 + s3 * 52.0) * radial_fade
    bg[:, :, 1] += (s1 * 8.0  + s2 * 14.0 + s3 * 20.0) * radial_fade
    bg[:, :, 2] += (s1 * 64.0 + s2 * 88.0 + s3 * 72.0) * radial_fade

    # Crisp dark ink radial thrust lines framing the outer edges
    dark_rays = (np.clip(np.sin(ang * 38.0 - 0.7), 0.0, 1.0) ** 8.0) * _np_smoothstep(0.45, 1.02, r)
    bg *= (1.0 - dark_rays[:, :, None] * 0.78)

    # Subtle diagonal crimson kinetic slash glow
    diag = (dx * 0.62 + dy * 0.78)
    d_streak = (np.exp(-((diag - 0.14) / 0.016) ** 2) + np.exp(-((diag + 0.30) / 0.022) ** 2)) * 0.24
    bg[:, :, 0] += d_streak * 210.0
    bg[:, :, 1] += d_streak * 28.0
    bg[:, :, 2] += d_streak * 118.0

    canvas = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # 3. Bold Iconic One Piece BLACK-AND-CRIMSON / VIOLET Haki Lightning Arcs!
    def make_bolt_pts(p0, p1, rng, depth=4, disp=68.0):
        pts = [p0, p1]
        d = disp
        for _ in range(depth):
            nxt = [pts[0]]
            for i in range(len(pts) - 1):
                ax_, ay_ = pts[i]
                bx_, by_ = pts[i + 1]
                mx, my = (ax_ + bx_) * 0.5, (ay_ + by_) * 0.5
                vx, vy = bx_ - ax_, by_ - ay_
                vl = max(1e-4, math.hypot(vx, vy))
                nx_, ny_ = -vy / vl, vx / vl
                off = rng.uniform(-d, d)
                nxt.append((mx + nx_ * off, my + ny_ * off))
                nxt.append((bx_, by_))
            pts = nxt
            d *= 0.56
        return pts

    def draw_haki_lightning(layer_glow, layer_core, p0, p1, seed, base_w=12.0, col_glow=(244, 32, 96), col_core=(255, 198, 224), disp=64.0):
        rng = random.Random(seed)
        pts = make_bolt_pts(p0, p1, rng, depth=4, disp=disp)
        dg = ImageDraw.Draw(layer_glow)
        dc = ImageDraw.Draw(layer_core)
        n = len(pts) - 1
        for i in range(n):
            t = i / max(1, n - 1)
            taper = math.sin(t * math.pi) ** 0.50
            wg = max(4, int(round(base_w * 2.8 * taper + 4)))
            wb = max(3, int(round(base_w * 1.35 * taper + 2)))
            wc = max(2, int(round(base_w * 0.52 * taper + 1)))
            dg.line([pts[i], pts[i + 1]], fill=(*col_glow, 235), width=wg, joint="curve")
            dc.line([pts[i], pts[i + 1]], fill=(*col_glow, 245), width=wb + 4, joint="curve")
            dc.line([pts[i], pts[i + 1]], fill=(10, 3, 14, 240), width=wb, joint="curve")
            dc.line([pts[i], pts[i + 1]], fill=(*col_core, 240), width=wc, joint="curve")
            if i in (n // 3, (2 * n) // 3) and rng.random() < 0.9:
                ang_b = math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) + rng.choice((-1, 1)) * rng.uniform(0.42, 0.88)
                blen = rng.uniform(110, 210) * taper
                bp1 = (pts[i][0] + math.cos(ang_b) * blen, pts[i][1] + math.sin(ang_b) * blen)
                bpts = make_bolt_pts(pts[i], bp1, rng, depth=3, disp=26.0)
                for j in range(len(bpts) - 1):
                    bt = 1.0 - j / len(bpts)
                    dg.line([bpts[j], bpts[j + 1]], fill=(*col_glow, int(210 * bt)), width=max(2, int(wg * 0.55 * bt)))
                    dc.line([bpts[j], bpts[j + 1]], fill=(12, 3, 16, int(220 * bt)), width=max(2, int(wb * 0.55 * bt)))
                    dc.line([bpts[j], bpts[j + 1]], fill=(*col_core, int(235 * bt)), width=max(1, int(wc * 0.55 * bt)))

    lg_back = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lc_back = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_haki_lightning(lg_back, lc_back, (W * 0.02, H * 0.14), (W * 0.44, H * 0.44), 8101, 11.5, (244, 30, 96), (255, 210, 232), 56.0)
    draw_haki_lightning(lg_back, lc_back, (W * 0.99, H * 0.12), (W * 0.56, H * 0.38), 8102, 12.2, (244, 34, 102), (255, 216, 236), 60.0)
    draw_haki_lightning(lg_back, lc_back, (W * 0.01, H * 0.68), (W * 0.34, H * 0.52), 8103, 9.6, (164, 62, 248), (236, 212, 255), 48.0)
    draw_haki_lightning(lg_back, lc_back, (W * 0.99, H * 0.62), (W * 0.66, H * 0.48), 8104, 10.2, (168, 66, 248), (238, 214, 255), 50.0)
    draw_haki_lightning(lg_back, lc_back, (W * 0.18, H * 0.00), (W * 0.42, H * 0.25), 8105, 8.2, (236, 28, 96), (255, 208, 230), 36.0)
    draw_haki_lightning(lg_back, lc_back, (W * 0.84, H * 0.00), (W * 0.62, H * 0.24), 8106, 8.4, (176, 62, 246), (238, 214, 255), 38.0)

    canvas = Image.alpha_composite(canvas, lg_back.filter(ImageFilter.GaussianBlur(radius=18)))
    canvas = Image.alpha_composite(canvas, lg_back.filter(ImageFilter.GaussianBlur(radius=6)))
    canvas = Image.alpha_composite(canvas, lc_back)

    # 4. Character hero render + luminous dual-tint rim glow hugging silhouette!
    hero = Image.open(raw_rgba).convert("RGBA")
    if hero.size != (W, H):
        hero = hero.resize((W, H), Image.Resampling.LANCZOS)
    h_rgb = hero.convert("RGB")
    h_rgb = ImageEnhance.Contrast(h_rgb).enhance(1.06)
    h_rgb = ImageEnhance.Color(h_rgb).enhance(1.08)
    h_alpha = hero.split()[3]
    hero = Image.merge("RGBA", (*h_rgb.split(), h_alpha))

    a_np = np.array(h_alpha, dtype=np.float32) / 255.0
    halo_big = Image.fromarray((a_np * 195).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=28))
    halo_tight = Image.fromarray((a_np * 215).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=8))
    hb_rgba = Image.new("RGBA", (W, H), (140, 46, 230, 0))
    hb_rgba.putalpha(halo_big)
    ht_rgba = Image.new("RGBA", (W, H), (226, 30, 92, 0))
    ht_rgba.putalpha(halo_tight)
    canvas = Image.alpha_composite(canvas, hb_rgba)
    canvas = Image.alpha_composite(canvas, ht_rgba)

    # Soft ambient radial-glowing crimson/violet embers placed BEHIND hero so zero lint over Lucci's fur!
    sp_glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dsg = ImageDraw.Draw(sp_glow)
    rng_s = random.Random(9012)
    for _ in range(36):
        sx = rng_s.uniform(24, W - 24)
        sy = rng_s.uniform(24, H - 24)
        sr = rng_s.uniform(4.0, 11.0)
        col = rng_s.choice(((248, 42, 108), (176, 78, 255), (255, 178, 68)))
        dsg.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(*col, 195))
    canvas = Image.alpha_composite(canvas, sp_glow.filter(ImageFilter.GaussianBlur(radius=8)))
    canvas = Image.alpha_composite(canvas, sp_glow.filter(ImageFilter.GaussianBlur(radius=2)))

    canvas = Image.alpha_composite(canvas, hero)

    # 5. Sleek dramatic foreground Haki crackles radiating off the glossy Busoshoku Haki claws & outer arms (chest stays 100% unobstructed!)
    lg_fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lc_fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_haki_lightning(lg_fg, lc_fg, (W * 0.98, H * 0.94), (W * 0.72, H * 0.84), 8202, 6.2, (244, 34, 102), (255, 224, 240), 22.0)
    draw_haki_lightning(lg_fg, lc_fg, (W * 0.03, H * 0.95), (W * 0.21, H * 0.82), 8201, 5.2, (172, 68, 250), (242, 224, 255), 22.0)
    canvas = Image.alpha_composite(canvas, lg_fg.filter(ImageFilter.GaussianBlur(radius=10)))
    canvas = Image.alpha_composite(canvas, lc_fg)

    # Crisp dark vignette & lower atmospheric depth gradient
    c_np = np.array(canvas.convert("RGB"), dtype=np.float32)
    vig = _np_smoothstep(0.92, 1.62, r) * 0.52
    bot_fade = _np_smoothstep(0.76, 1.0, yy / H) * 0.42
    c_np *= (1.0 - np.clip(vig + bot_fade, 0.0, 0.72))[:, :, None]

    # Subtle sharp top/bottom editorial frame sheen
    final_full = Image.fromarray(np.clip(c_np, 0, 255).astype(np.uint8), "RGB")
    final_512 = final_full.resize((512, 640), Image.Resampling.LANCZOS)
    final_512 = final_512.filter(ImageFilter.UnsharpMask(radius=0.8, percent=55, threshold=3))

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    # Save crisp progressive JPEG strictly <= 130 KB
    for q in (93, 91, 89, 86, 83, 80, 76):
        final_512.save(out_jpg, format="JPEG", quality=q, optimize=True, progressive=True, subsampling=1)
        sz = out_jpg.stat().st_size
        if sz <= 128 * 1024:
            print(f"[PORTRAIT] Saved {out_jpg} (512x640, q={q}, {sz / 1024.0:.1f} KB)")
            return
    print(f"[PORTRAIT] Saved {out_jpg} ({out_jpg.stat().st_size / 1024.0:.1f} KB)")


# Early dispatch when executed under system python3 (no bpy needed!)
_mode = _get_arg_value("--mode=")
if _mode == "paint_textures":
    _run_paint_textures_mode()
    sys.exit(0)
elif _mode == "compose_qa":
    _out = Path(_get_arg_value("--out=", str(DEFAULT_QA_OUT)))
    _compose_qa_sheet(RAW_DIR, _out, WORK_DIR / "stats.json")
    sys.exit(0)
elif _mode == "compose_portrait":
    _out = Path(_get_arg_value("--out=", str(OUT_PORTRAIT)))
    _compose_epic_portrait(RAW_DIR / "portrait_raw.png", _out)
    sys.exit(0)


# ============================================================================
# PART B — BLENDER 4.2 SCULPTING, VOXEL REMESH, RIGGING, ANIMATION & QA RENDER
# ============================================================================

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector


def run_sys_python(args: list[str]) -> None:
    cmd = ["python3", str(Path(__file__).resolve()), *args]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.stdout:
        print(res.stdout.strip())
    if res.returncode != 0:
        print(res.stderr)
        raise RuntimeError(f"System python helper failed: {cmd}")


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(e0: float, e1: float, x: float) -> float:
    if abs(e1 - e0) < 1e-8:
        return 0.0
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


def load_packed_image(filepath: Path, name: str, colorspace: str = "sRGB") -> bpy.types.Image:
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.load(str(filepath), check_existing=False)
    img.name = name
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_mat(
    name: str,
    hex_col: str = "#ffffff",
    roughness: float = 0.62,
    metallic: float = 0.0,
    specular: float = 0.24,
    coat: float = 0.0,
    coat_roughness: float = 0.14,
    albedo_img: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
    emissive_img: bpy.types.Image | None = None,
    emissive_strength: float = 0.0,
    backface_culling: bool = True,
) -> bpy.types.Material:
    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = backface_culling
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness

    if albedo_img is not None:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.location = (-260, 140)
        tn.image = albedo_img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_img is not None and emissive_strength > 0.0:
        en = nt.nodes.new("ShaderNodeTexImage")
        en.location = (-260, -140)
        en.image = emissive_img
        nt.links.new(en.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
    elif emissive_hex is not None and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emissive_hex)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_outline_mat(name: str, hex_col: str) -> bpy.types.Material:
    return make_mat(name, hex_col=hex_col, roughness=1.0, metallic=0.0, specular=0.0, backface_culling=True)


def create_obj_from_bm(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material | None = None,
    smooth: bool = True,
    recalc_normals: bool = True,
) -> bpy.types.Object:
    if recalc_normals and len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    if mat is not None:
        me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def sample_catmull_rom(ctrl: Sequence[Vector], samples_per_seg: int = 8) -> list[Vector]:
    pts = [Vector(p) for p in ctrl]
    if len(pts) < 2:
        return pts
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out: list[Vector] = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        n_s = samples_per_seg if i < len(pts) - 2 else samples_per_seg + 1
        for s in range(n_s):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            q = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(q)
    return out


def build_curve_frames(
    pts: Sequence[Vector],
    rxs: Sequence[float],
    rys: Sequence[float] | None = None,
    up_hint: Vector = Vector((0.0, 1.0, 0.0)),
) -> list[tuple[Vector, Vector, Vector, float, float]]:
    """Parallel-transport Bishop frames along a 3D curve (zero sudden twists!)."""
    if rys is None:
        rys = rxs
    n = len(pts)
    frames = []
    prev_t: Vector | None = None
    prev_n: Vector | None = None
    for i in range(n):
        if i == 0:
            t = (pts[1] - pts[0])
        elif i == n - 1:
            t = (pts[-1] - pts[-2])
        else:
            t = (pts[i + 1] - pts[i - 1])
        t = t.normalized() if t.length > 1e-7 else Vector((0, 0, 1))
        if prev_n is None:
            ref = up_hint.normalized()
            if abs(t.dot(ref)) > 0.94:
                ref = Vector((1, 0, 0)) if abs(t.x) < 0.8 else Vector((0, 0, 1))
            ax = ref.cross(t).normalized()
        else:
            rot_q = prev_t.rotation_difference(t)
            ax = (rot_q @ prev_n)
            ax = (ax - t * ax.dot(t))
            ax = ax.normalized() if ax.length > 1e-7 else prev_n
        ay = t.cross(ax).normalized()
        frames.append((pts[i], ax, ay, float(rxs[i]), float(rys[i])))
        prev_t, prev_n = t, ax
    return frames


def add_loft_tube(
    bm: bmesh.types.BMesh,
    rings_spec: Sequence[tuple[Vector, Vector, Vector, float, float]],
    segs: int = 20,
    cap_start: bool = True,
    cap_end: bool = True,
    profile_fn: Callable[[float, float], tuple[float, float]] | None = None,
    uv_u_scale: float = 1.0,
    uv_v_range: tuple[float, float] = (0.0, 1.0),
    u_offset: float = 0.0,
) -> list[list[bmesh.types.BMVert]]:
    uv_layer = bm.loops.layers.uv.verify()
    n_r = len(rings_spec)
    rings: list[list[bmesh.types.BMVert]] = []
    for ri, (c, ax, ay, rx, ry) in enumerate(rings_spec):
        vt = ri / max(1, n_r - 1)
        ring = []
        for si in range(segs):
            th = (si / segs) * math.tau
            sx, sy = profile_fn(vt, th) if profile_fn else (1.0, 1.0)
            p = c + ax * (math.cos(th) * rx * sx) + ay * (math.sin(th) * ry * sy)
            ring.append(bm.verts.new(p))
        rings.append(ring)

    v0, v1 = uv_v_range
    for ri in range(n_r - 1):
        va = lerp(v0, v1, ri / max(1, n_r - 1))
        vb = lerp(v0, v1, (ri + 1) / max(1, n_r - 1))
        ra, rb = rings[ri], rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            ua = ((si / segs) * uv_u_scale + u_offset)
            ub = (((si + 1) / segs) * uv_u_scale + u_offset)
            try:
                f = bm.faces.new((ra[si], ra[sn], rb[sn], rb[si]))
                f.smooth = True
                for lp, uv in zip(f.loops, ((ua, va), (ub, va), (ub, vb), (ua, vb))):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    if cap_start and len(rings[0]) >= 3:
        cc = bm.verts.new(rings_spec[0][0])
        r0 = rings[0]
        for si in range(segs):
            sn = (si + 1) % segs
            try:
                f = bm.faces.new((r0[sn], r0[si], cc))
                f.smooth = True
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, v0)
            except ValueError:
                pass

    if cap_end and len(rings[-1]) >= 3:
        cc = bm.verts.new(rings_spec[-1][0])
        rl = rings[-1]
        for si in range(segs):
            sn = (si + 1) % segs
            try:
                f = bm.faces.new((rl[si], rl[sn], cc))
                f.smooth = True
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, v1)
            except ValueError:
                pass
    return rings


def add_ellipsoid(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: Vector,
    segs_u: int = 18,
    segs_v: int = 12,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    deform_fn: Callable[[Vector], Vector] | None = None,
) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    rm = Euler(rot_euler, "XYZ").to_matrix()

    def pt_at(u_ang: float, v_ang: float) -> Vector:
        sv = math.sin(v_ang)
        lp = Vector((math.cos(u_ang) * sv * radii.x, math.sin(u_ang) * sv * radii.y, math.cos(v_ang) * radii.z))
        if deform_fn is not None:
            lp = deform_fn(lp)
        return center + rm @ lp

    top = bm.verts.new(pt_at(0.0, 0.0))
    bot = bm.verts.new(pt_at(0.0, math.pi))
    rings = []
    for iv in range(1, segs_v):
        va = (iv / segs_v) * math.pi
        ring = [bm.verts.new(pt_at((iu / segs_u) * math.tau, va)) for iu in range(segs_u)]
        rings.append(ring)

    for iu in range(segs_u):
        inxt = (iu + 1) % segs_u
        try:
            f = bm.faces.new((top, rings[0][iu], rings[0][inxt]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (iu / segs_u, 1.0)
        except ValueError:
            pass
    for iv in range(len(rings) - 1):
        ra, rb = rings[iv], rings[iv + 1]
        va_uv = 1.0 - (iv + 1) / segs_v
        vb_uv = 1.0 - (iv + 2) / segs_v
        for iu in range(segs_u):
            inxt = (iu + 1) % segs_u
            try:
                f = bm.faces.new((ra[iu], rb[iu], rb[inxt], ra[inxt]))
                f.smooth = True
                for lp, uv in zip(f.loops, ((iu / segs_u, va_uv), (iu / segs_u, vb_uv), ((iu + 1) / segs_u, vb_uv), ((iu + 1) / segs_u, va_uv))):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass
    for iu in range(segs_u):
        inxt = (iu + 1) % segs_u
        try:
            f = bm.faces.new((rings[-1][iu], bot, rings[-1][inxt]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (iu / segs_u, 0.0)
        except ValueError:
            pass


def add_capsule(bm: bmesh.types.BMesh, p0: Vector, p1: Vector, r0: float, r1: float | None = None, segs: int = 16, r_mid_scale: float = 1.0) -> None:
    """Smooth rounded-end anatomical muscle capsule (great for seamless voxel-remesh sculpting!)."""
    if r1 is None:
        r1 = r0
    d = p1 - p0
    ln = d.length
    if ln < 1e-5:
        add_ellipsoid(bm, p0, Vector((r0, r0, r0)), segs_u=segs, segs_v=10)
        return
    u = d / ln
    pts = [
        p0 - u * (r0 * 0.62),
        p0 - u * (r0 * 0.25),
        p0,
        p0.lerp(p1, 0.30),
        p0.lerp(p1, 0.52),
        p0.lerp(p1, 0.76),
        p1,
        p1 + u * (r1 * 0.25),
        p1 + u * (r1 * 0.62),
    ]
    rm = (r0 + r1) * 0.5 * r_mid_scale
    rad = [
        r0 * 0.28,
        r0 * 0.78,
        r0,
        lerp(r0, rm, 0.85),
        rm,
        lerp(rm, r1, 0.68),
        r1,
        r1 * 0.78,
        r1 * 0.28,
    ]
    add_loft_tube(bm, build_curve_frames(pts, rad, rad), segs=segs, cap_start=True, cap_end=True)


def add_anime_blade_strand(
    bm: bmesh.types.BMesh,
    pts: Sequence[Vector],
    w_base: float,
    t_base: float,
    w_mid_scale: float = 0.88,
    segs: int = 6,
    twist_rad: float = 0.0,
    up_hint: Vector = Vector((0.0, -1.0, 0.0)),
    root_taper: float = 0.88,
) -> None:
    """
    Build a razor-sharp flat diamond-ridge anime hair/flame blade strand (NOT a chunky cone!).
    """
    n = len(pts)
    if n < 2:
        return
    rxs, rys = [], []
    for i in range(n):
        vt = i / (n - 1)
        # Full sleek anime ribbon belly early, tapering sharply to needle point at vt=1!
        env = lerp(root_taper, w_mid_scale, smoothstep(0.0, 0.28, vt)) * ((1.0 - vt) ** 0.86)
        env = max(env, 0.025 if i == n - 1 else 0.04)
        rxs.append(w_base * env)
        rys.append(t_base * env * (1.0 - 0.25 * vt))

    frames = build_curve_frames(pts, rxs, rys, up_hint=up_hint)
    if abs(twist_rad) > 1e-4:
        twisted = []
        for i, (c, ax, ay, rx, ry) in enumerate(frames):
            a = twist_rad * (i / max(1, n - 1))
            ca, sa = math.cos(a), math.sin(a)
            twisted.append((c, ax * ca + ay * sa, -ax * sa + ay * ca, rx, ry))
        frames = twisted

    def blade_prof(vt: float, th: float) -> tuple[float, float]:
        # Sharp flat anime diamond cross-section (crisp edges at cos=+-1, subtle central ridge at sin=+-1)
        ca, sa = abs(math.cos(th)), abs(math.sin(th))
        sharp = 1.0 + 0.14 * (ca ** 4) - 0.12 * ((ca * sa) ** 0.9)
        return (sharp, 0.92 + 0.24 * (sa ** 3))

    add_loft_tube(bm, frames, segs=segs, profile_fn=blade_prof, cap_start=True, cap_end=True, uv_v_range=(0.0, 1.0))


def add_claw_or_fang(
    bm: bmesh.types.BMesh,
    base: Vector,
    fwd: Vector,
    curl_dir: Vector,
    length: float,
    radius: float,
    segs: int = 8,
    steps: int = 6,
    curl_amt: float = 0.30,
) -> None:
    f = fwd.normalized()
    cd = (curl_dir - f * curl_dir.dot(f))
    cd = cd.normalized() if cd.length > 1e-6 else Vector((0, 0, -1))
    side = f.cross(cd).normalized()
    frames = []
    for i in range(steps + 1):
        t = i / steps
        p = base + f * (length * t) + cd * (length * curl_amt * (t ** 2.05))
        r = radius * ((1.0 - t) ** 0.92)
        if i == steps:
            r = max(0.0005, radius * 0.03)
        frames.append((p, side, cd, r * 0.78, r * 1.15))
    add_loft_tube(bm, frames, segs=segs, cap_start=True, cap_end=True)


def add_thick_sheet(bm: bmesh.types.BMesh, grid: Sequence[Sequence[Vector]], thickness: float = 0.010) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    nr = len(grid)
    nc = len(grid[0])
    front_v: list[list[bmesh.types.BMVert]] = []
    back_v: list[list[bmesh.types.BMVert]] = []
    half = thickness * 0.5
    for r in range(nr):
        fr, br = [], []
        for c in range(nc):
            p = grid[r][c]
            pr = grid[min(nr - 1, r + 1)][c] - grid[max(0, r - 1)][c]
            pc = grid[r][min(nc - 1, c + 1)] - grid[r][max(0, c - 1)]
            n = pr.cross(pc)
            n = n.normalized() if n.length > 1e-7 else Vector((0, -1, 0))
            fr.append(bm.verts.new(p + n * half))
            br.append(bm.verts.new(p - n * half))
        front_v.append(fr)
        back_v.append(br)

    for r in range(nr - 1):
        va, vb = r / (nr - 1), (r + 1) / (nr - 1)
        for c in range(nc - 1):
            ua, ub = c / (nc - 1), (c + 1) / (nc - 1)
            f1 = bm.faces.new((front_v[r][c], front_v[r][c + 1], front_v[r + 1][c + 1], front_v[r + 1][c]))
            f1.smooth = True
            for lp, uv in zip(f1.loops, ((ua, va), (ub, va), (ub, vb), (ua, vb))):
                lp[uv_layer].uv = uv
            f2 = bm.faces.new((back_v[r][c + 1], back_v[r][c], back_v[r + 1][c], back_v[r + 1][c + 1]))
            f2.smooth = True
            for lp, uv in zip(f2.loops, ((ub, va), (ua, va), (ua, vb), (ub, vb))):
                lp[uv_layer].uv = uv

    # Stitch all 4 borders cleanly
    for c in range(nc - 1):
        bm.faces.new((back_v[0][c], back_v[0][c + 1], front_v[0][c + 1], front_v[0][c])).smooth = True
        bm.faces.new((front_v[-1][c], front_v[-1][c + 1], back_v[-1][c + 1], back_v[-1][c])).smooth = True
    for r in range(nr - 1):
        bm.faces.new((front_v[r][0], front_v[r + 1][0], back_v[r + 1][0], back_v[r][0])).smooth = True
        bm.faces.new((back_v[r][-1], back_v[r + 1][-1], front_v[r + 1][-1], front_v[r][-1])).smooth = True


def voxel_remesh_and_clean(
    obj: bpy.types.Object,
    voxel_size: float,
    smooth_factor: float = 0.56,
    smooth_iters: int = 8,
    target_tris: int = 6000,
    clamp_min_z: float | None = None,
    use_corrective_smooth: bool = False,
) -> bpy.types.Object:
    """
    Fuse overlapping anatomical primitives into ONE 100% seamless organic anime mesh
    with ZERO ball-joint seams, crisp carved muscle valleys, and clean decimation!
    """
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    m_rem = obj.modifiers.new("VoxelFuse", type="REMESH")
    m_rem.mode = "VOXEL"
    m_rem.voxel_size = voxel_size
    m_rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=m_rem.name)

    if smooth_iters > 0:
        if use_corrective_smooth:
            m_sm = obj.modifiers.new("OrgSmooth", type="CORRECTIVE_SMOOTH")
            m_sm.factor = smooth_factor
            m_sm.iterations = smooth_iters
            m_sm.smooth_type = "LENGTH_WEIGHTED"
            bpy.ops.object.modifier_apply(modifier=m_sm.name)
        else:
            m_sm = obj.modifiers.new("OrgSmooth", type="SMOOTH")
            m_sm.factor = smooth_factor
            m_sm.iterations = smooth_iters
            bpy.ops.object.modifier_apply(modifier=m_sm.name)

    cur_polys = len(obj.data.polygons)
    # Voxel remesh produces quads (~2 tris per quad)
    cur_est_tris = cur_polys * 2
    if cur_est_tris > target_tris:
        ratio = max(0.03, min(0.98, float(target_tris) / float(cur_est_tris)))
        m_dec = obj.modifiers.new("CleanDecimate", type="DECIMATE")
        m_dec.decimate_type = "COLLAPSE"
        m_dec.ratio = ratio
        m_dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m_dec.name)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    if clamp_min_z is not None:
        for v in bm.verts:
            if v.co.z < clamp_min_z:
                v.co.z = clamp_min_z
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    print(f"[REMESH] {obj.name}: {len(obj.data.polygons):,} tris (voxel={voxel_size})")
    return obj


def smart_uv_and_export_npz(obj: bpy.types.Object, npz_path: Path, margin: float = 0.014) -> None:
    """Run clean non-overlapping Smart UV Project and dump triangle 3D pos/nrm/UV for NumPy 3D painting."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(66.0),
        margin_method="SCALED",
        island_margin=margin,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=False,
    )
    bpy.ops.object.mode_set(mode="OBJECT")

    me = obj.data
    me.calc_loop_triangles()
    uv_data = me.uv_layers.active.data
    verts = me.vertices
    loops = me.loops
    n = len(me.loop_triangles)
    tri_uv = np.empty((n, 3, 2), dtype=np.float32)
    tri_pos = np.empty((n, 3, 3), dtype=np.float32)
    tri_nrm = np.empty((n, 3, 3), dtype=np.float32)
    for i, lt in enumerate(me.loop_triangles):
        for k in range(3):
            li = lt.loops[k]
            vi = loops[li].vertex_index
            uv = uv_data[li].uv
            v = verts[vi]
            tri_uv[i, k, 0] = uv.x
            tri_uv[i, k, 1] = uv.y
            tri_pos[i, k, 0] = v.co.x
            tri_pos[i, k, 1] = v.co.y
            tri_pos[i, k, 2] = v.co.z
            tri_nrm[i, k, 0] = v.normal.x
            tri_nrm[i, k, 1] = v.normal.y
            tri_nrm[i, k, 2] = v.normal.z
    npz_path.parent.mkdir(parents=True, exist_ok=True)
    np.savez(str(npz_path), tri_uv=tri_uv, tri_pos=tri_pos, tri_nrm=tri_nrm)


def add_inverted_hull_outline(
    src_obj: bpy.types.Object,
    thickness: float,
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Create crisp inverted-hull manga ink shell (same vertex order for exact skin-weight copy!)."""
    bm = bmesh.new()
    bm.from_mesh(src_obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(src_obj.name + "_Outline_Mesh")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(outline_mat)
    out_obj = bpy.data.objects.new(src_obj.name + "_Outline", me)
    bpy.context.scene.collection.objects.link(out_obj)
    return out_obj


# ============================================================================
# SECTION 1 — SEAMLESS SCULPTED ANATOMY BUILDERS
# ============================================================================

def build_seamless_upper_body(joints: dict[str, Vector]) -> bpy.types.Object:
    """
    Sculpt ONE 100% continuous seamless muscular upper body:
      Torso + Clavicles + Sweeping Traps + Neck + Sternocleidomastoids +
      Carved Pecs + Deep Rib Serratus + Razor V-Taper Lats + 6-Pack Abs + Obliques +
      3-Headed Striated Deltoids + Biceps/Triceps + Long Whip-Strong Forearms!
    ZERO shoulder ball-joint seams!
    """
    bm = bmesh.new()
    ax_x, ax_y = Vector((1, 0, 0)), Vector((0, 1, 0))

    # 1. Core V-taper torso ribcage-to-pelvis loft (sleek predatory forward crouch!)
    t_rings = [
        (Vector((0.0, -0.104, 1.84)), ax_x, ax_y, 0.118, 0.104),  # Upper traps / neck root
        (Vector((0.0, -0.078, 1.75)), ax_x, ax_y, 0.232, 0.136),  # Clavicle / trap flare
        (Vector((0.0, -0.058, 1.65)), ax_x, ax_y, 0.268, 0.156),  # Broad athletic shoulder line
        (Vector((0.0, -0.045, 1.54)), ax_x, ax_y, 0.244, 0.150),  # Lower pec / sweeping lats
        (Vector((0.0, -0.025, 1.41)), ax_x, ax_y, 0.184, 0.126),  # Tight shredded ribs
        (Vector((0.0, -0.004, 1.28)), ax_x, ax_y, 0.148, 0.112),  # Razor-cut panther waist!
        (Vector((0.0, 0.012, 1.17)), ax_x, ax_y, 0.146, 0.110),   # Belt line
        (Vector((0.0, 0.024, 1.07)), ax_x, ax_y, 0.166, 0.122),   # Tucked neatly inside trousers
    ]

    def torso_prof(vt: float, th: float) -> tuple[float, float]:
        fx, fy = math.cos(th), math.sin(th)
        front, back = max(0.0, -fy), max(0.0, fy)
        sternum_dip = math.exp(-((vt - 0.34) / 0.14) ** 2) * math.exp(-(fx / 0.10) ** 2) * (front ** 2.2)
        spine_dip = math.exp(-(fx / 0.12) ** 2) * (back ** 2.0) * 0.105
        return (1.0, 1.0 - 0.095 * sternum_dip - spine_dip)

    add_loft_tube(bm, t_rings, segs=36, profile_fn=torso_prof)

    # 2. Forward-stalking athletic neck + sternocleidomastoid tendons!
    nk_pts = [
        Vector((0.0, -0.094, 1.78)),
        Vector((0.0, -0.128, 1.88)),
        Vector((0.0, -0.158, 1.985)),
    ]
    add_loft_tube(bm, build_curve_frames(nk_pts, [0.088, 0.072, 0.068], [0.086, 0.076, 0.072]), segs=20)
    for side in (-1.0, 1.0):
        # Sweeping trapezius ramp connecting neck directly into acromion (kills boxy shoulder step!)
        add_capsule(
            bm,
            Vector((side * 0.048, -0.088, 1.875)),
            Vector((side * 0.258, -0.046, 1.740)),
            r0=0.048, r1=0.056, segs=14, r_mid_scale=1.10,
        )
        # Posterior upper trapezius hood
        add_capsule(
            bm,
            Vector((side * 0.042, -0.042, 1.885)),
            Vector((side * 0.185, 0.036, 1.725)),
            r0=0.046, r1=0.062, segs=14,
        )
        # Sternocleidomastoid neck cable
        add_capsule(
            bm,
            Vector((side * 0.016, -0.158, 1.765)),
            Vector((side * 0.054, -0.132, 1.930)),
            r0=0.019, r1=0.022, segs=10,
        )
        # Prominent sleek collarbone / clavicle ridge
        add_capsule(
            bm,
            Vector((side * 0.022, -0.165, 1.755)),
            Vector((side * 0.238, -0.078, 1.742)),
            r0=0.022, r1=0.026, segs=12,
        )

        # 3. Bold sculpted angular pectoral plates (sharp lower shelf + sweeping tendon into deltoid!)
        add_ellipsoid(
            bm,
            Vector((side * 0.106, -0.158, 1.615)),
            Vector((0.106, 0.064, 0.086)),
            segs_u=18, segs_v=12,
            rot_euler=(math.radians(-12), side * math.radians(8), side * math.radians(-18)),
        )
        # Pectoral insertion ribbon sweeping seamlessly straight INTO front shoulder/bicep!
        add_capsule(
            bm,
            Vector((side * 0.135, -0.162, 1.622)),
            Vector((side * 0.305, -0.072, 1.685)),
            r0=0.048, r1=0.054, segs=14, r_mid_scale=1.08,
        )

        # 4. Razor-cut V-taper Latissimus Dorsi wings & Scapulae (flowing smoothly into armpit/back!)
        add_capsule(
            bm,
            Vector((side * 0.118, 0.045, 1.385)),
            Vector((side * 0.238, 0.020, 1.625)),
            r0=0.048, r1=0.076, segs=14, r_mid_scale=1.12,
        )
        add_ellipsoid(
            bm,
            Vector((side * 0.115, 0.072, 1.635)),
            Vector((0.082, 0.048, 0.095)),
            segs_u=14, segs_v=10,
            rot_euler=(math.radians(8), 0.0, side * math.radians(16)),
        )
        # Posterior dorsal erector spinae twin columns
        add_capsule(
            bm,
            Vector((side * 0.048, 0.082, 1.195)),
            Vector((side * 0.058, 0.078, 1.565)),
            r0=0.042, r1=0.052, segs=12,
        )

        # 5. Sculpted 3D 6-Pack Abdominal Bricks + Serratus Rib Fingers + Obliques!
        for rz, rw, rh, ry_off in (
            (1.472, 0.044, 0.036, -0.138),
            (1.385, 0.043, 0.036, -0.125),
            (1.298, 0.040, 0.038, -0.112),
            (1.210, 0.036, 0.042, -0.098),
        ):
            add_ellipsoid(
                bm,
                Vector((side * 0.044, ry_off, rz)),
                Vector((rw, 0.032, rh)),
                segs_u=12, segs_v=8,
                rot_euler=(math.radians(-6), 0.0, side * math.radians(-10)),
            )
        # Lean external oblique flank V-cut
        add_capsule(
            bm,
            Vector((side * 0.138, -0.042, 1.365)),
            Vector((side * 0.112, -0.074, 1.195)),
            r0=0.040, r1=0.036, segs=12,
        )
        # 3 crisp serrated rib serratus fingers
        for si_k, sz_k in enumerate((1.495, 1.445, 1.395)):
            add_capsule(
                bm,
                Vector((side * 0.188 - side * si_k * 0.012, -0.025, sz_k + 0.014)),
                Vector((side * 0.112 - side * si_k * 0.008, -0.115, sz_k - 0.014)),
                r0=0.018, r1=0.014, segs=8,
            )

        # 6. SEAMLESS 3-Headed Striated Deltoids + Sculpted Bicep/Tricep + Long Whip-Strong Forearms!
        sh = joints[f"sh_{'l' if side > 0 else 'r'}"]
        el = joints[f"el_{'l' if side > 0 else 'r'}"]
        wr = joints[f"wr_{'l' if side > 0 else 'r'}"]
        arm_up_dir = (el - sh).normalized()
        arm_lo_dir = (wr - el).normalized()

        # Anterior, lateral, and posterior deltoid teardrop heads wrapping cleanly down into humerus!
        add_capsule(bm, sh + Vector((-side * 0.048, -0.042, 0.046)), sh + arm_up_dir * 0.145 + Vector((0, -0.018, 0)), 0.056, 0.042, segs=14, r_mid_scale=1.14)
        add_capsule(bm, sh + Vector((-side * 0.025, 0.002, 0.056)), sh + arm_up_dir * 0.155 + Vector((side * 0.014, 0.0, 0)), 0.062, 0.044, segs=14, r_mid_scale=1.16)
        add_capsule(bm, sh + Vector((-side * 0.055, 0.046, 0.038)), sh + arm_up_dir * 0.135 + Vector((0, 0.024, 0)), 0.054, 0.040, segs=14, r_mid_scale=1.12)
        # Shoulder bridge filling smoothly into upper lat & armpit (guarantees zero pinch hole!)
        add_capsule(bm, Vector((side * 0.195, -0.022, 1.655)), sh + arm_up_dir * 0.055, 0.072, 0.066, segs=14)

        # Core sleek upper arm + forearm bone shaft
        a_pts = [
            sh,
            sh.lerp(el, 0.30),
            sh.lerp(el, 0.65),
            el,
            el.lerp(wr, 0.28),
            el.lerp(wr, 0.64),
            wr + arm_lo_dir * 0.024,  # slight tuck inside Haki hand wrist cuff!
        ]
        a_rad = [0.068, 0.064, 0.066, 0.056, 0.064, 0.052, 0.041]
        add_loft_tube(bm, build_curve_frames(a_pts, a_rad, a_rad, up_hint=Vector((0, -1, 0))), segs=18)

        # Sculpted peak bicep belly (anterior) & triceps horseshoe (posterior)
        add_capsule(bm, sh.lerp(el, 0.22) + Vector((0, -0.024, 0)), sh.lerp(el, 0.80) + Vector((0, -0.020, 0)), 0.034, 0.030, segs=12, r_mid_scale=1.34)
        add_capsule(bm, sh.lerp(el, 0.18) + Vector((side * 0.016, 0.026, 0)), sh.lerp(el, 0.78) + Vector((side * 0.010, 0.022, 0)), 0.038, 0.030, segs=12, r_mid_scale=1.28)
        # Crisp angular olecranon elbow ridge
        add_ellipsoid(bm, el + Vector((side * 0.012, 0.024, -0.008)), Vector((0.034, 0.036, 0.038)), segs_u=12, segs_v=8)
        # Long athletic whip-strong forearm: brachioradialis peak + flexor belly!
        add_capsule(bm, el.lerp(wr, 0.04) + Vector((side * 0.020, -0.014, 0)), el.lerp(wr, 0.66) + Vector((side * 0.010, -0.012, 0)), 0.038, 0.024, segs=12, r_mid_scale=1.26)
        add_capsule(bm, el.lerp(wr, 0.08) + Vector((-side * 0.016, 0.012, 0)), el.lerp(wr, 0.72) + Vector((-side * 0.008, 0.008, 0)), 0.036, 0.024, segs=12, r_mid_scale=1.20)

    obj = create_obj_from_bm("Lucci_AwakUpperBody", bm)
    voxel_remesh_and_clean(obj, voxel_size=0.0072, smooth_factor=0.52, smooth_iters=7, target_tris=7200)
    return obj


def build_seamless_feline_head(
    hc: Vector,
    scale: float,
    pitch_deg: float,
    mats: dict[str, bpy.types.Material],
) -> tuple[bpy.types.Object, list[bpy.types.Object], list[tuple[bpy.types.Object, float]], dict]:
    """
    Sculpt an iconic, fierce, Egghead Ep. 1100 Awakened Leopard head:
      - ONE seamless voxel-remeshed cranium + furrowed brow ridge + cheekbones +
        contoured dark-amber snout + smooth continuous feline upper lip arch (ZERO peanut balls!) +
        snarling lower jaw + swept-back pointed leopard ears!
      - Layered razor-tapered cheek fur blade tufts
      - Wide sadistic predator grin with gleaming curved ivory fangs & premolars
      - Piercing glowing golden-yellow / crimson-rimmed eyes with vertical black slit pupils
      - Wild upward-swept black-flame spiky anime hair mane (34 layered flat S-curved blade strands!)
      - Sharp split pointed jet-black goatee
    """
    pitch = math.radians(pitch_deg)
    rm = Euler((pitch, 0.0, 0.0), "XYZ").to_matrix()
    s = scale

    def hp(x: float, y: float, z: float) -> Vector:
        return hc + rm @ (Vector((x, y, z)) * s)

    # ------------------------------------------------------------------
    # 1. SEAMLESS VOXEL-REMESHED SKULL + CONTOURED SNOUT + SMOOTH LIP BRIDGE + JAW + EARS
    # ------------------------------------------------------------------
    bm_head = bmesh.new()

    def skull_deform(lp: Vector) -> Vector:
        x, y, z = lp.x, lp.y, lp.z
        # Sleek narrow predatory feline skull (NOT a puffy teddy-bear ball!)
        x *= 0.88
        zn = z / (0.128 * s)
        if zn < 0.0:
            k = clamp(-zn, 0.0, 1.0)
            x *= lerp(1.04, 0.54, k ** 1.18)
        if y < -0.015 * s:
            # Deep carved eye sockets so glowing eyes sit menacingly UNDER angry V-brows!
            sock_l = math.exp(-((abs(x) - 0.048 * s) / (0.025 * s)) ** 2) * math.exp(-((z - 0.022 * s) / (0.019 * s)) ** 2)
            y += 0.020 * s * sock_l
            # Sharp zygomatic cheek flare
            cheek = math.exp(-((abs(x) - 0.080 * s) / (0.030 * s)) ** 2) * math.exp(-((z + 0.008 * s) / (0.026 * s)) ** 2)
            x += math.copysign(0.018 * s * cheek, x) if abs(x) > 1e-4 else 0.0
            y -= 0.010 * s * cheek
        return Vector((x, y, z))

    add_ellipsoid(bm_head, hc, Vector((0.120 * s, 0.126 * s, 0.126 * s)), segs_u=28, segs_v=20, rot_euler=(pitch, 0.0, 0.0), deform_fn=skull_deform)

    # Fierce V-angled overhanging sculpted brow ridges (glaring upward menace!)
    for side in (-1.0, 1.0):
        add_capsule(bm_head, hp(side * 0.012, -0.118, 0.042), hp(side * 0.082, -0.092, 0.068), 0.020 * s, 0.022 * s, segs=12)
        # Sleek high cheekbone ridge sweeping seamlessly back toward ear base
        add_capsule(bm_head, hp(side * 0.056, -0.122, -0.008), hp(side * 0.104, -0.028, 0.006), 0.026 * s, 0.028 * s, segs=12)
        # Strong lean jawbone ramus connecting cheek down into snarling chin
        add_capsule(bm_head, hp(side * 0.078, -0.042, -0.048), hp(side * 0.038, -0.156, -0.096), 0.024 * s, 0.017 * s, segs=12)

    # Smooth continuous contoured sloped nasal bridge & upper feline muzzle (ZERO stuck-on balls!)
    sn_pts = [
        hp(0.0, -0.088, 0.022),
        hp(0.0, -0.132, 0.006),
        hp(0.0, -0.172, -0.008),
        hp(0.0, -0.200, -0.016),
    ]
    sn_rx = [0.044 * s, 0.040 * s, 0.036 * s, 0.026 * s]
    sn_ry = [0.028 * s, 0.027 * s, 0.025 * s, 0.018 * s]
    add_loft_tube(bm_head, build_curve_frames(sn_pts, sn_rx, sn_ry, up_hint=rm @ Vector((0, 0, 1))), segs=18)

    # Continuous swept upper feline lip bridge arcing back along the snarl (integrated into voxel remesh!)
    for side in (-1.0, 1.0):
        smirk_z = 0.009 if side > 0 else -0.001
        lip_pts = [
            hp(side * 0.008, -0.194, -0.028),
            hp(side * 0.030, -0.180, -0.031 + smirk_z * 0.7),
            hp(side * 0.054, -0.146, -0.034 + smirk_z),
            hp(side * 0.068, -0.104, -0.044 + smirk_z * 0.4),
        ]
        lip_r = [0.017 * s, 0.021 * s, 0.020 * s, 0.022 * s]
        add_loft_tube(bm_head, build_curve_frames(lip_pts, lip_r, [r * 0.85 for r in lip_r], up_hint=rm @ Vector((0, 0, 1))), segs=12)
        # Smooth cheek-to-muzzle transition filler (eliminates any crease under eye!)
        add_capsule(bm_head, hp(side * 0.028, -0.155, -0.018), hp(side * 0.062, -0.112, -0.018), 0.026 * s, 0.028 * s, segs=12)

    # Open snarling lower feline jaw & strong sculpted chin (wide sadistic Egghead grin!)
    jaw_pts = [
        hp(0.0, -0.068, -0.068),
        hp(0.0, -0.116, -0.088),
        hp(0.0, -0.160, -0.098),
        hp(0.0, -0.184, -0.093),
    ]
    jaw_rx = [0.062 * s, 0.050 * s, 0.036 * s, 0.024 * s]
    jaw_ry = [0.022 * s, 0.019 * s, 0.017 * s, 0.014 * s]
    add_loft_tube(bm_head, build_curve_frames(jaw_pts, jaw_rx, jaw_ry, up_hint=rm @ Vector((0, 0, 1))), segs=16)
    # Upper neck core extending slightly down so jawline/throat meets UpperBody cleanly!
    add_capsule(bm_head, hp(0.0, 0.008, -0.032), hp(0.0, 0.024, -0.105), 0.068 * s, 0.064 * s, segs=16)

    # Aggressive swept-back & flared-out pointed leopard ears (NOT straight-up bunny ears!)
    for side in (-1.0, 1.0):
        ear_pts = [
            hp(side * 0.076, 0.002, 0.092),
            hp(side * 0.122, 0.034, 0.140),
            hp(side * 0.156, 0.068, 0.184),
            hp(side * 0.172, 0.090, 0.214),
        ]
        ear_rx = [0.042 * s, 0.038 * s, 0.025 * s, 0.008 * s]
        ear_ry = [0.022 * s, 0.016 * s, 0.011 * s, 0.005 * s]
        add_loft_tube(bm_head, build_curve_frames(ear_pts, ear_rx, ear_ry, up_hint=rm @ Vector((0, -1, 0.35))), segs=14)

    obj_head = create_obj_from_bm("Lucci_AwakHead", bm_head)
    voxel_remesh_and_clean(obj_head, voxel_size=0.0038, smooth_factor=0.50, smooth_iters=6, target_tris=4400)

    detail_objs: list[bpy.types.Object] = []
    outlines: list[tuple[bpy.types.Object, float]] = [(obj_head, 0.0036 * s)]

    # Soft dusty-terracotta inner ear concave pads + wispy dark ear-base tuft
    bm_ear_in = bmesh.new()
    for side in (-1.0, 1.0):
        ei_pts = [
            hp(side * 0.086, -0.010, 0.102),
            hp(side * 0.124, 0.020, 0.142),
            hp(side * 0.152, 0.052, 0.180),
        ]
        add_loft_tube(bm_ear_in, build_curve_frames(ei_pts, [0.022 * s, 0.020 * s, 0.006 * s], [0.007 * s, 0.005 * s, 0.002 * s], up_hint=rm @ Vector((0, -1, 0.35))), segs=8)
    detail_objs.append(create_obj_from_bm("Lucci_EarInner", bm_ear_in, mats["ear_inner"]))

    # ------------------------------------------------------------------
    # 2. Fierce Swept-Back Layered Cheek Fur Blade Spikes (sleek anime silhouette!)
    # ------------------------------------------------------------------
    bm_cf = bmesh.new()
    for side in (-1.0, 1.0):
        cheek_specs = [
            (0.018, -0.014, 0.172, 0.036, 0.004, 0.024),
            (-0.008, -0.024, 0.198, 0.038, -0.024, 0.029),
            (-0.036, -0.028, 0.186, 0.034, -0.054, 0.027),
            (-0.062, -0.022, 0.152, 0.028, -0.082, 0.021),
        ]
        for z0, y0, x2, y2, z2, wb in cheek_specs:
            ctrl = [
                hp(side * 0.080, y0, z0),
                hp(side * lerp(0.080, x2, 0.56), lerp(y0, y2, 0.42), lerp(z0, z2, 0.38)),
                hp(side * x2, y2, z2),
            ]
            add_anime_blade_strand(bm_cf, sample_catmull_rom(ctrl, 3), w_base=wb * s, t_base=wb * 0.42 * s, segs=6, up_hint=rm @ Vector((0, -1, 0)))
    obj_cf = create_obj_from_bm("Lucci_BeastCheekFur", bm_cf, mats["fur_clean"])
    detail_objs.append(obj_cf)
    outlines.append((obj_cf, 0.0032 * s))

    # ------------------------------------------------------------------
    # 3. Sleek Sculpted Dark Feline Triangular Nose (flat wide bridge, tapered point!)
    # ------------------------------------------------------------------
    bm_nose = bmesh.new()

    def nose_tri(lp: Vector) -> Vector:
        t = clamp((-lp.z) / (0.016 * s), 0.0, 1.0)
        # Subtle dip down vertical septum center
        dip = math.exp(-(lp.x / (0.005 * s)) ** 2) * 0.0022 * s * t
        return Vector((lp.x * lerp(1.16, 0.36, t ** 1.08), lp.y + dip, lp.z))

    add_ellipsoid(
        bm_nose, hp(0.0, -0.204, -0.014), Vector((0.025 * s, 0.014 * s, 0.0155 * s)),
        segs_u=16, segs_v=10, rot_euler=(pitch - 0.16, 0.0, 0.0), deform_fn=nose_tri,
    )
    detail_objs.append(create_obj_from_bm("Lucci_FelineNose", bm_nose, mats["nose_dark"]))

    # ------------------------------------------------------------------
    # 4. Wide Sadistic Predator Grin / Snarl (Deep Dark Mouth + Tongue + Gleaming Curved Fangs!)
    # ------------------------------------------------------------------
    bm_mouth = bmesh.new()
    # Recessed dark oral vault filling neatly between upper lip & lower jaw
    add_ellipsoid(bm_mouth, hp(0.0, -0.118, -0.064), Vector((0.056 * s, 0.056 * s, 0.030 * s)), segs_u=16, segs_v=10, rot_euler=(pitch, 0.0, 0.0))
    detail_objs.append(create_obj_from_bm("Lucci_MouthInner", bm_mouth, mats["mouth_dark"]))

    bm_tongue = bmesh.new()
    tg_pts = [hp(0.0, -0.105, -0.080), hp(0.0, -0.140, -0.084), hp(0.0, -0.162, -0.087)]
    add_loft_tube(bm_tongue, build_curve_frames(tg_pts, [0.028 * s, 0.024 * s, 0.015 * s], [0.008 * s, 0.007 * s, 0.004 * s], up_hint=rm @ Vector((0, 0, 1))), segs=10)
    detail_objs.append(create_obj_from_bm("Lucci_Tongue", bm_tongue, mats["tongue_crimson"]))

    bm_teeth = bmesh.new()
    for side in (-1.0, 1.0):
        smirk_z = 0.008 if side > 0 else 0.0
        # Bold razor-curved upper canine fang
        add_claw_or_fang(
            bm_teeth, hp(side * 0.032, -0.178, -0.041 + smirk_z * 0.8),
            rm @ Vector((side * 0.06, -0.06, -1.0)), rm @ Vector((0, 1, 0)),
            length=0.042 * s, radius=0.0082 * s, segs=8, steps=5, curl_amt=0.18,
        )
        # Sharp lower canine fang slightly inside upper
        add_claw_or_fang(
            bm_teeth, hp(side * 0.026, -0.169, -0.086),
            rm @ Vector((side * 0.05, -0.08, 1.0)), rm @ Vector((0, 1, 0)),
            length=0.032 * s, radius=0.0068 * s, segs=8, steps=5, curl_amt=0.16,
        )
        # Jagged interlocking feline premolars sweeping wide into the sadistic grin!
        for ky, kx, kz, fl, fr in (
            (-0.156, 0.045, -0.042, 0.022, 0.0062),
            (-0.136, 0.054, -0.045, 0.020, 0.0060),
            (-0.116, 0.060, -0.050, 0.017, 0.0054),
        ):
            add_claw_or_fang(
                bm_teeth, hp(side * kx, ky, kz + smirk_z * 0.65),
                rm @ Vector((side * 0.04, 0, -1)), rm @ Vector((0, 1, 0)),
                length=fl * s, radius=fr * s, segs=6, steps=3, curl_amt=0.06,
            )
            add_claw_or_fang(
                bm_teeth, hp(side * (kx - 0.005), ky + 0.004, -0.083 + (kx - 0.045) * 0.35),
                rm @ Vector((0, 0, 1)), rm @ Vector((0, 1, 0)),
                length=(fl * 0.78) * s, radius=(fr * 0.85) * s, segs=6, steps=3, curl_amt=0.04,
            )
    # 6 sharp compact feline incisors across front arch
    for ix in (-0.021, -0.0125, -0.0042, 0.0042, 0.0125, 0.021):
        arch_y = -0.186 + abs(ix) * 0.25
        add_claw_or_fang(bm_teeth, hp(ix, arch_y, -0.041), rm @ Vector((0, -0.06, -1)), rm @ Vector((0, 1, 0)), 0.0135 * s, 0.0044 * s, segs=6, steps=2, curl_amt=0.04)
        add_claw_or_fang(bm_teeth, hp(ix, arch_y + 0.009, -0.087), rm @ Vector((0, -0.06, 1)), rm @ Vector((0, 1, 0)), 0.0115 * s, 0.0040 * s, segs=6, steps=2, curl_amt=0.04)
    detail_objs.append(create_obj_from_bm("Lucci_FangsTeeth", bm_teeth, mats["teeth_white"]))

    # ------------------------------------------------------------------
    # 5. Glowing Golden-Yellow / Crimson-Rimmed Demon Eyes + Vertical Slit Pupils!
    # ------------------------------------------------------------------
    bm_eyering = bmesh.new()
    bm_eyeglow = bmesh.new()
    bm_eyedark = bmesh.new()
    bm_eyehl = bmesh.new()
    for side in (-1.0, 1.0):
        ex = side * 0.049
        ey = -0.106
        ez = 0.025
        # Sharp aggressive slanted almond orientation
        e_rot = (pitch - 0.05, side * -0.20, side * 0.28)
        # Glowing crimson outer sclera edge / battle-lust rim!
        add_ellipsoid(bm_eyering, hp(ex, ey + 0.0008, ez), Vector((0.0335 * s, 0.0105 * s, 0.0172 * s)), segs_u=18, segs_v=10, rot_euler=e_rot)
        # Piercing radial golden-amber glowing iris (projected flat front UVs!)
        bm_tmp = bmesh.new()
        add_ellipsoid(bm_tmp, Vector((0, 0, 0)), Vector((0.0262 * s, 0.0100 * s, 0.0148 * s)), segs_u=18, segs_v=10)
        uvl = bm_tmp.loops.layers.uv.verify()
        for f in bm_tmp.faces:
            for lp in f.loops:
                vc = lp.vert.co
                lp[uvl].uv = (0.5 + vc.x / (0.0524 * s), 0.5 + vc.z / (0.0296 * s))
        erm = Euler(e_rot, "XYZ").to_matrix()
        ec = hp(ex, ey - 0.0034, ez)
        for v in bm_tmp.verts:
            v.co = ec + erm @ v.co
        # Copy into bm_eyeglow
        tmp_me = bpy.data.meshes.new("_tmp_eye")
        bm_tmp.to_mesh(tmp_me)
        bm_tmp.free()
        bm_eyeglow.from_mesh(tmp_me)
        bpy.data.meshes.remove(tmp_me)

        # Razor-sharp vertical black feline slit pupil (slightly wider at midpoint, needle tips!)
        def slit_def(lp: Vector) -> Vector:
            kt = clamp(abs(lp.z) / (0.0150 * s), 0.0, 1.0)
            return Vector((lp.x * (1.0 - kt ** 1.42), lp.y, lp.z))

        add_ellipsoid(bm_eyedark, hp(ex - side * 0.002, ey - 0.0098, ez), Vector((0.0048 * s, 0.0058 * s, 0.0150 * s)), segs_u=10, segs_v=8, rot_euler=e_rot, deform_fn=slit_def)
        # Dual crisp anime eye catchlight sparks
        add_ellipsoid(bm_eyehl, hp(ex - side * 0.0088, ey - 0.0124, ez + 0.0044), Vector((0.0038 * s, 0.0026 * s, 0.0034 * s)), segs_u=8, segs_v=6)
        add_ellipsoid(bm_eyehl, hp(ex + side * 0.0075, ey - 0.0118, ez - 0.0036), Vector((0.0020 * s, 0.0020 * s, 0.0020 * s)), segs_u=6, segs_v=5)

        # Bold sweeping winged jet-black anime upper eyelid / eyeliner (sharp feline cat-eye tilt!)
        uliner = sample_catmull_rom([
            hp(side * 0.019, -0.123, ez - 0.007),
            hp(side * 0.048, -0.121, ez + 0.012),
            hp(side * 0.079, -0.104, ez + 0.021),
            hp(side * 0.106, -0.080, ez + 0.036),
        ], 4)
        ul_r = [(0.0020 + 0.0056 * math.sin(math.pi * (i / max(1, len(uliner) - 1)) ** 0.72)) * s for i in range(len(uliner))]
        add_loft_tube(bm_eyedark, build_curve_frames(uliner, ul_r, [r * 0.72 for r in ul_r]), segs=8)

        # Crisp lower eyelid liner
        lliner = sample_catmull_rom([
            hp(side * 0.022, -0.122, ez - 0.011),
            hp(side * 0.052, -0.118, ez - 0.013),
            hp(side * 0.081, -0.102, ez + 0.004),
        ], 3)
        add_loft_tube(bm_eyedark, build_curve_frames(lliner, [0.0024 * s] * len(lliner)), segs=6)

        # Fierce heavy furrowed V-angled jet-black eyebrows slashing upward!
        brow = sample_catmull_rom([
            hp(side * 0.010, -0.130, ez + 0.012),
            hp(side * 0.046, -0.128, ez + 0.031),
            hp(side * 0.088, -0.104, ez + 0.052),
            hp(side * 0.108, -0.084, ez + 0.062),
        ], 4)
        br_r = [lerp(0.0085, 0.0018, (i / max(1, len(brow) - 1)) ** 1.15) * s for i in range(len(brow))]
        add_loft_tube(bm_eyedark, build_curve_frames(brow, br_r, [r * 0.65 for r in br_r]), segs=8)

    detail_objs.append(create_obj_from_bm("Lucci_BeastEyeCrimson", bm_eyering, mats["eye_crimson"]))
    detail_objs.append(create_obj_from_bm("Lucci_BeastEyeGlow", bm_eyeglow, mats["eye_glow"]))
    detail_objs.append(create_obj_from_bm("Lucci_BeastEyeDark", bm_eyedark, mats["hair"]))
    detail_objs.append(create_obj_from_bm("Lucci_BeastEyeHL", bm_eyehl, mats["teeth_white"]))

    # ------------------------------------------------------------------
    # 6. Sharp Sleek Split Pointed Jet-Black Goatee (Iconic Egghead Lucci — tight, NOT pitchforked!)
    # ------------------------------------------------------------------
    bm_goatee = bmesh.new()
    goatee_specs = [
        (0.000, -0.168, -0.098, 0.000, -0.175, -0.176, 0.000, -0.158, -0.252, 0.026),
        (-0.013, -0.162, -0.096, -0.020, -0.167, -0.162, -0.025, -0.149, -0.214, 0.019),
        (0.013, -0.162, -0.096, 0.020, -0.167, -0.162, 0.025, -0.149, -0.214, 0.019),
        (-0.022, -0.148, -0.094, -0.030, -0.150, -0.136, -0.034, -0.134, -0.168, 0.012),
        (0.022, -0.148, -0.094, 0.030, -0.150, -0.136, 0.034, -0.134, -0.168, 0.012),
    ]
    for x0, y0, z0, x1, y1, z1, x2, y2, z2, wb in goatee_specs:
        add_anime_blade_strand(
            bm_goatee,
            sample_catmull_rom([hp(x0, y0, z0), hp(x1, y1, z1), hp(x2, y2, z2)], 3),
            w_base=wb * s, t_base=wb * 0.48 * s, segs=6, up_hint=rm @ Vector((0, -1, 0)),
        )
    obj_gt = create_obj_from_bm("Lucci_BeastGoatee", bm_goatee, mats["hair"])
    detail_objs.append(obj_gt)
    outlines.append((obj_gt, 0.0026 * s))

    # ------------------------------------------------------------------
    # 7. WILD UPWARD-SWEPT BLACK-FLAME SPIKY MANE (Layered Flat S-Curved Anime Blades!)
    #    No stiff radial cones! Sweeps dramatically UP & BACK like blazing black fire (~2.45m peak)!
    # ------------------------------------------------------------------
    bm_mane = bmesh.new()
    # Sleek fitted scalp & rear-occiput base (extends neatly down nape so zero bald amber gap from Back!)
    add_ellipsoid(bm_mane, hp(0.0, 0.024, 0.056), Vector((0.106 * s, 0.122 * s, 0.092 * s)), segs_u=18, segs_v=12, rot_euler=(pitch, 0.0, 0.0))
    add_ellipsoid(bm_mane, hp(0.0, 0.056, -0.008), Vector((0.096 * s, 0.088 * s, 0.078 * s)), segs_u=14, segs_v=10, rot_euler=(pitch, 0.0, 0.0))

    # Tier 1: Razor-sharp roaring central flame bangs & towering upward crown spires (roots tucked cleanly!)
    front_crown = [
        ((0.000, -0.068, 0.094), (0.008, -0.044, 0.198), (-0.010, 0.028, 0.288), (0.012, 0.112, 0.365), 0.032, 0.22),
        ((-0.028, -0.062, 0.092), (-0.054, -0.030, 0.186), (-0.080, 0.042, 0.264), (-0.064, 0.125, 0.330), 0.026, -0.32),
        ((0.028, -0.062, 0.092), (0.056, -0.030, 0.184), (0.082, 0.040, 0.260), (0.068, 0.122, 0.326), 0.026, 0.32),
        ((-0.052, -0.048, 0.090), (-0.092, -0.004, 0.168), (-0.124, 0.068, 0.232), (-0.116, 0.148, 0.288), 0.024, -0.38),
        ((0.052, -0.048, 0.090), (0.092, -0.004, 0.168), (0.124, 0.068, 0.232), (0.116, 0.148, 0.288), 0.024, 0.38),
    ]
    for p0, p1, p2, p3, wb, tw in front_crown:
        ctrl = [hp(*p0), hp(*p1), hp(*p2), hp(*p3)]
        add_anime_blade_strand(bm_mane, sample_catmull_rom(ctrl, 3), wb * s, wb * 0.36 * s, w_mid_scale=0.95, segs=6, twist_rad=tw, up_hint=rm @ Vector((0, -1, 0)))

    # Tier 2: High surging mid-crown flame crest sweeping dramatically up & back (sets ~2.45m bullseye height!)
    mid_crown = [
        ((0.000, -0.010, 0.106), (-0.014, 0.064, 0.244), (0.015, 0.162, 0.328), (-0.008, 0.242, 0.385), 0.046, 0.16),
        ((-0.040, -0.004, 0.102), (-0.090, 0.068, 0.228), (-0.138, 0.158, 0.304), (-0.120, 0.238, 0.358), 0.040, -0.30),
        ((0.040, -0.004, 0.102), (0.092, 0.068, 0.226), (0.142, 0.156, 0.300), (0.124, 0.236, 0.354), 0.040, 0.30),
        ((-0.076, 0.012, 0.094), (-0.148, 0.090, 0.194), (-0.202, 0.180, 0.258), (-0.190, 0.260, 0.308), 0.035, -0.42),
        ((0.076, 0.012, 0.094), (0.150, 0.090, 0.192), (0.205, 0.178, 0.254), (0.192, 0.258, 0.305), 0.035, 0.42),
        ((-0.020, 0.018, 0.108), (-0.052, 0.108, 0.252), (-0.034, 0.206, 0.322), (-0.058, 0.282, 0.368), 0.026, -0.46),
        ((0.020, 0.018, 0.108), (0.054, 0.108, 0.250), (0.036, 0.204, 0.318), (0.060, 0.280, 0.364), 0.026, 0.46),
    ]
    for p0, p1, p2, p3, wb, tw in mid_crown:
        ctrl = [hp(*p0), hp(*p1), hp(*p2), hp(*p3)]
        add_anime_blade_strand(bm_mane, sample_catmull_rom(ctrl, 3), wb * s, wb * 0.38 * s, w_mid_scale=0.94, segs=6, twist_rad=tw, up_hint=rm @ Vector((0, -1, 0.2)))

    # Tier 3: Lush sweeping back-flowing rear-crown flame locks (cohesive billowing upward sweep!)
    for k in range(9):
        uc = (k / 8.0) * 2.0 - 1.0
        ang = uc * math.radians(68.0)
        wave = math.sin(k * 1.9) * 0.024
        lift = lerp(0.22, 0.06, abs(uc) ** 1.1)
        ctrl = [
            hp(math.sin(ang) * 0.078, 0.048 + math.cos(ang) * 0.062, 0.074 - abs(uc) * 0.026),
            hp(math.sin(ang) * 0.132 + wave, 0.148 + math.cos(ang) * 0.076, 0.124 + lift * 0.35),
            hp(math.sin(ang) * 0.180 - wave * 0.5, 0.242 + math.cos(ang) * 0.078, 0.172 + lift * 0.72),
            hp(math.sin(ang) * 0.192 + wave * 0.4, 0.305 + math.cos(ang) * 0.066, 0.220 + lift),
        ]
        wb = lerp(0.044, 0.030, abs(uc) * 0.65)
        add_anime_blade_strand(bm_mane, sample_catmull_rom(ctrl, 3), wb * s, wb * 0.38 * s, w_mid_scale=0.92, segs=6, twist_rad=uc * 0.42, up_hint=rm @ Vector((0, 0, 1)))

    # Tier 4: Full layered swept nape flame locks covering entire back of skull & upper neck cleanly!
    for k in range(9):
        uc = (k / 8.0) * 2.0 - 1.0
        ctrl = [
            hp(uc * 0.078, 0.072, 0.012),
            hp(uc * 0.115, 0.138, -0.042 + abs(uc) * 0.018),
            hp(uc * 0.142, 0.192, -0.106 + abs(uc) * 0.034),
            hp(uc * 0.128, 0.224, -0.178 + abs(uc) * 0.052),
        ]
        add_anime_blade_strand(bm_mane, sample_catmull_rom(ctrl, 2), 0.034 * s, 0.014 * s, w_mid_scale=0.90, segs=6, twist_rad=uc * 0.28, up_hint=rm @ Vector((0, -1, 0)))

    obj_mane = create_obj_from_bm("Lucci_HairMane", bm_mane, mats["hair"])
    detail_objs.append(obj_mane)
    outlines.append((obj_mane, 0.0032 * s))

    head_meta = {"hc": [hc.x, hc.y, hc.z], "pitch": pitch, "scale": s}
    return obj_head, detail_objs, outlines, head_meta


def build_authentic_oda_hagoromo(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """
    THE SHOWSTOPPER — Authentic Egghead Ep. 1100 ODA BLACK-FLAME HAGOROMO CLOUD SCARF!
    NOT chunky round purple beads or sausage links!
    Sculpts:
      1. A sleek, graceful, wide-flattened billowing S-ribbon arch rising behind Lucci's neck/mane,
         cresting cleanly over both shoulders with generous breathing room around the head,
         draping elegantly behind & past both elbows in a sinuous fluid wave,
         and tapering out into soaring backward-curling tails!
      2. Subtle elongated tangential smoke-crest billows hugging the ribbon body (smooth waves, zero balls!).
      3. Razor-sharp, curling, FORKED black-ink flame tongues peeling off the crest, shoulders, and dissolving ends!
      4. Delicate floating obsidian ink-flame ember droplets drifting past the trailing tips!
    Framed with a crisp luminous dark-crimson/violet inverted-hull rim outline (#6E164A)!
    """
    # Continuous symmetric 3D celestial ribbon path — graceful horizontal-arch Egghead silhouette!
    ctrl_half_left = [
        Vector((0.000, 0.240, 2.120)),  # 0: cloud collar behind nape / lower skull (anime: scarf of clouds around neck)
        Vector((0.190, 0.225, 2.100)),  # 1
        Vector((0.360, 0.165, 2.000)),  # 2: over the trapezius
        Vector((0.455, 0.070, 1.840)),  # 3: outside the deltoid
        Vector((0.470, -0.030, 1.640)), # 4: shoulder drape
        Vector((0.545, 0.060, 1.470)),  # 5: past upper arm
        Vector((0.560, 0.200, 1.400)),  # 6: billow behind elbow
        Vector((0.520, 0.330, 1.480)),  # 7: tuck behind back
        Vector((0.585, 0.380, 1.650)),  # 8: curl up
        Vector((0.640, 0.330, 1.810)),  # 9
        Vector((0.600, 0.270, 1.930)),  # 10: tail tip
    ]
    ctrl_full = [Vector((-p.x, p.y, p.z)) for p in reversed(ctrl_half_left[1:])] + ctrl_half_left
    path = sample_catmull_rom(ctrl_full, samples_per_seg=6)
    n = len(path)

    bm = bmesh.new()

    # Build ribbon frames oriented cleanly so BROAD FACE faces Front (-Y) and Back (+Y)
    # -> EVERY Oda uzumaki spiral curl reads razor-sharp from Front, 3/4, Back & Bust Close-up!
    frames = []
    for i in range(n):
        u = i / max(1, n - 1)  # 0 = R tip, 0.5 = center arch, 1 = L tip
        dist_end = min(u, 1.0 - u) * 2.0
        taper = smoothstep(0.0, 0.30, dist_end) ** 0.72
        halo_w = 1.0 + 0.20 * math.exp(-((u - 0.5) / 0.22) ** 2)
        # Soft graceful billowing wave (ZERO pinched round beads!)
        wave = 0.90 + 0.14 * math.sin(u * math.pi * 11.0 + 0.2) + 0.05 * math.cos(u * math.pi * 17.0)
        half_width = lerp(0.005, 0.114, taper) * halo_w * wave
        half_thick = lerp(0.003, 0.036, taper) * (0.92 + 0.10 * math.cos(u * math.pi * 9.0))

        t = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        face_n = Vector((path[i].x * 0.18, -0.97, 0.14)).normalized()
        twist = math.sin((u - 0.5) * math.pi * 2.6) * 0.18
        ax = face_n.cross(t)
        ax = ax.normalized() if ax.length > 1e-6 else Vector((0, 0, 1))
        ay = t.cross(ax).normalized()
        ca, sa = math.cos(twist), math.sin(twist)
        frames.append((path[i], ax * ca + ay * sa, -ax * sa + ay * ca, half_width, half_thick))

    def oda_ribbon_prof(vt: float, th: float) -> tuple[float, float]:
        # Smooth sculpted anime cloud-ribbon cross-section:
        #   cos(th) = +-1 -> softly scalloped outer/inner wave edges (u = 0.0, 0.5, 1.0)
        #   sin(th) = +-1 -> broad velvety front/back faces showcasing round Oda uzumaki spirals!
        ct, st = math.cos(th), math.sin(th)
        edge_hi = 1.0 + 0.14 * math.sin(vt * math.tau * 8.0) + 0.06 * math.cos(vt * math.tau * 14.0)
        edge_lo = 1.0 + 0.12 * math.cos(vt * math.tau * 7.0 + 1.0)
        sx = edge_hi if ct >= 0.0 else edge_lo
        sy = 0.84 + 0.26 * (abs(st) ** 0.72) + 0.08 * math.sin(vt * math.tau * 9.0)
        return (sx, sy)

    # Tile V x 4.0 along arc length -> 1:1 round unstretched Oda uzumaki cloud scrolls everywhere!
    add_loft_tube(bm, frames, segs=18, profile_fn=oda_ribbon_prof, cap_start=True, cap_end=True, uv_u_scale=1.0, uv_v_range=(0.0, 4.0))

    # 2. RAZOR-SHARP CURLING FORKED BLACK-INK FLAME TONGUES peeling smoothly off outer crest & dissolving ends!
    bm_tongues = bmesh.new()

    def add_flame_tongue(p_start: Vector, tangent: Vector, lift_dir: Vector, length: float, width: float, curl_back: float = 0.45, fork: bool = True):
        t_dir = tangent.normalized()
        l_dir = lift_dir.normalized()
        p0 = p_start
        p1 = p0 + (t_dir * 0.80 + l_dir * 0.44).normalized() * (length * 0.38)
        p2 = p1 + (t_dir * 0.46 + l_dir * 0.84).normalized() * (length * 0.36)
        p3 = p2 + (-t_dir * curl_back + l_dir * 0.90).normalized() * (length * 0.32)
        add_anime_blade_strand(bm_tongues, sample_catmull_rom([p0, p1, p2, p3], 3),
                               w_base=width, t_base=width * 0.30, w_mid_scale=0.88, segs=6, twist_rad=0.28, up_hint=Vector((0, -1, 0)))
        if fork:
            fp0 = p1
            fp1 = fp0 + (t_dir * 0.94 + l_dir * 0.22).normalized() * (length * 0.28)
            fp2 = fp1 + (t_dir * 0.65 + l_dir * 0.72).normalized() * (length * 0.26)
            add_anime_blade_strand(bm_tongues, sample_catmull_rom([fp0, fp1, fp2], 2),
                                   w_base=width * 0.56, t_base=width * 0.22, w_mid_scale=0.82, segs=6, up_hint=Vector((0, -1, 0)))

    tongue_stations = [
        (0.60, 0.22, 0.052, 0.40, True),   # Graceful shoulder-arch upper lick
        (0.75, 0.24, 0.048, 0.46, True),   # Outside elbow billowing flame fork
        (0.84, 0.27, 0.046, 0.54, True),   # Lower rebound surging ink fork
        (0.92, 0.25, 0.038, 0.56, True),   # Dissolving tail razor fork!
    ]
    for u_val, flen, fw, cback, do_fork in tongue_stations:
        for uu in (u_val, 1.0 - u_val):
            idx = int(clamp(round(uu * (n - 1)), 2, n - 3))
            c, ax, ay, rx, ry = frames[idx]
            tang = (path[idx + 1] - path[idx - 1]).normalized()
            flow = tang * (1.0 if uu >= 0.5 else -1.0)
            lift = Vector((math.copysign(0.54, c.x), 0.18, 0.82)).normalized()
            p_base = c + lift * (rx * 0.36)
            add_flame_tongue(p_base, flow, lift, flen, fw, curl_back=cback, fork=do_fork)

    # Extra lower trailing forked ribbons dissolving gracefully downward & backward from elbows!
    for side in (-1.0, 1.0):
        idx_e = int(round((0.79 if side > 0 else 0.21) * (n - 1)))
        ce = path[idx_e]
        low_ctrl = [
            ce + Vector((side * 0.01, 0.02, -0.02)),
            ce + Vector((side * 0.06, 0.09, -0.10)),
            ce + Vector((side * 0.11, 0.16, -0.15)),
            ce + Vector((side * 0.15, 0.20, -0.09)),
        ]
        add_anime_blade_strand(bm_tongues, sample_catmull_rom(low_ctrl, 3), w_base=0.046, t_base=0.015, w_mid_scale=0.88, segs=6, twist_rad=side * 0.35, up_hint=Vector((0, -1, 0)))

        # Two crisp sleek floating obsidian ember curls drifting off each soaring tail tip!
        tip_p = Vector((side * 0.600, 0.270, 1.930))
        for off_v, d_v, wl, ww in (
            (Vector((side * 0.045, -0.01, 0.068)), Vector((-side * 0.32, -0.10, 0.94)), 0.095, 0.020),
            (Vector((side * 0.100, 0.03, 0.010)), Vector((side * 0.20, -0.08, 0.97)), 0.068, 0.015),
        ):
            wp0 = tip_p + off_v
            wp1 = wp0 + d_v.normalized() * (wl * 0.55)
            wp2 = wp1 + (d_v + Vector((-side * 0.28, 0.0, 0.52))).normalized() * (wl * 0.48)
            add_anime_blade_strand(bm_tongues, [wp0, wp1, wp2], w_base=ww, t_base=ww * 0.42, w_mid_scale=0.90, segs=5, root_taper=0.35)

    # Map forked tongue UVs cleanly into velvety obsidian edge zone (u in [0.0, 0.10]) so they read as solid black ink flames!
    uv_t = bm_tongues.loops.layers.uv.verify()
    for f in bm_tongues.faces:
        for lp in f.loops:
            uu, vv = lp[uv_t].uv
            lp[uv_t].uv = (0.04 + 0.06 * abs(math.sin(uu * math.pi)), vv)
    tmp_t = bpy.data.meshes.new("_tmp_tongues")
    bm_tongues.to_mesh(tmp_t)
    bm_tongues.free()
    bm.from_mesh(tmp_t)
    bpy.data.meshes.remove(tmp_t)

    obj_hag = create_obj_from_bm("Lucci_HagoromoCloud", bm, mats["hagoromo"])
    print(f"[HAGOROMO] Built sleek Oda ribbon (4x V-tiled uzumaki) + forked ink-flame tongues: {len(obj_hag.data.polygons):,} polys")
    return [obj_hag]


def build_haki_hand(
    bm_hand: bmesh.types.BMesh,
    bm_claw: bmesh.types.BMesh,
    wrist: Vector,
    dir_vec: Vector,
    side_sign: float,
    scale: float = 1.18,
    claw_len: float = 0.082,
    curl: float = 0.58,
) -> None:
    """Build sleek, predatory, glossy jet-black Busoshoku Haki clawed hand (long articulated fingers + razor hooked claws!)."""
    fwd = dir_vec.normalized()
    palm_in = Vector((-side_sign * 0.82, -0.56, -0.08)).normalized()
    palm_w_ax = fwd.cross(palm_in).normalized()
    palm_in = palm_w_ax.cross(fwd).normalized()
    if palm_w_ax.y > 0:
        palm_w_ax = -palm_w_ax

    palm_len = 0.096 * scale
    palm_w = 0.044 * scale
    palm_t = 0.021 * scale
    # Sleek tapered cuff overlapping wrist cleanly (zero seam!)
    p_frames = [
        (wrist - fwd * (0.018 * scale), palm_w_ax, palm_in, palm_w * 0.78, palm_t * 1.12),
        (wrist + fwd * (palm_len * 0.05), palm_w_ax, palm_in, palm_w * 0.80, palm_t * 0.96),
        (wrist + fwd * (palm_len * 0.42), palm_w_ax, palm_in, palm_w * 0.98, palm_t * 1.00),
        (wrist + fwd * (palm_len * 0.82), palm_w_ax, palm_in, palm_w * 1.10, palm_t * 0.94),
        (wrist + fwd * (palm_len * 1.00), palm_w_ax, palm_in, palm_w * 1.04, palm_t * 0.76),
    ]
    add_loft_tube(bm_hand, p_frames, segs=12, cap_start=True, cap_end=True)

    # 4 splayed razor-agile fingers (menacing predatory hook curl!)
    specs = [
        (0.84, 0.082, 0.0108, curl * 0.82, 0.24),
        (0.28, 0.092, 0.0114, curl * 0.92, 0.08),
        (-0.28, 0.085, 0.0108, curl * 1.02, -0.08),
        (-0.82, 0.068, 0.0094, curl * 1.14, -0.24),
    ]
    for off_u, flen, frad, fcurl, splay in specs:
        flen *= scale
        frad *= scale
        kn = wrist + fwd * (palm_len * 0.96) + palm_w_ax * (palm_w * off_u)
        add_ellipsoid(bm_hand, kn, Vector((frad * 1.18, frad * 1.18, frad * 1.05)), segs_u=8, segs_v=6)
        d0 = (fwd * 0.90 + palm_w_ax * splay + palm_in * (0.20 * fcurl)).normalized()
        p1 = kn + d0 * (flen * 0.44)
        d1 = (d0 + palm_in * (0.70 * fcurl)).normalized()
        p2 = p1 + d1 * (flen * 0.34)
        d2 = (d1 + palm_in * (0.68 * fcurl)).normalized()
        p3 = p2 + d2 * (flen * 0.25)
        add_loft_tube(bm_hand, build_curve_frames([kn, p1, p2, p3], [frad, frad * 0.88, frad * 0.74, frad * 0.56], up_hint=palm_w_ax), segs=8)
        add_claw_or_fang(
            bm_claw, p3 - d2 * (frad * 0.35), d2, palm_in,
            length=claw_len * scale * (0.86 if off_u < -0.5 else 1.04),
            radius=frad * 0.66, segs=7, steps=6, curl_amt=0.38,
        )

    # Opposable thumb + heavy curved thumb claw
    tb = wrist + fwd * (palm_len * 0.34) + palm_w_ax * (palm_w * 0.96) + palm_in * (palm_t * 0.42)
    td0 = (fwd * 0.54 + palm_w_ax * 0.68 + palm_in * 0.48).normalized()
    tp1 = tb + td0 * (0.048 * scale)
    td1 = (fwd * 0.62 + palm_w_ax * 0.20 + palm_in * 0.76).normalized()
    tp2 = tp1 + td1 * (0.040 * scale)
    add_loft_tube(bm_hand, build_curve_frames([tb, tp1, tp2], [0.015 * scale, 0.0125 * scale, 0.0092 * scale], up_hint=fwd), segs=8)
    add_claw_or_fang(bm_claw, tp2 - td1 * (0.004 * scale), td1, palm_in, length=claw_len * scale * 0.92, radius=0.0085 * scale, segs=7, steps=5, curl_amt=0.34)


def build_seamless_cp0_trousers(joints: dict[str, Vector], mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, list[bpy.types.Object], list[tuple[bpy.types.Object, float]]]:
    """
    Build immaculate pure-white CP0 tailored battle trousers:
      - Seamless voxel-remeshed pelvis + muscular thighs + upper calves (ZERO crotch seam!)
      - Crisp sculpted jagged torn ankle cuffs peeling slightly away from spotted calves
      - Bold dark leather belt + belt loops + polished gold oval buckle (with recessed frame!)
      - Two dynamic fluttering long white waist sash ribbons sweeping back beside hips!
    """
    bm_tr = bmesh.new()
    hips = joints["hips"]
    ax_x, ax_y = Vector((1, 0, 0)), Vector((0, 1, 0))

    # Tailored pelvis block (tucked cleanly INSIDE dark leather belt so zero white rim pokes over belt!)
    p_rings = [
        (hips + Vector((0, -0.008, 0.088)), ax_x, ax_y, 0.156, 0.118),
        (hips + Vector((0, -0.002, 0.030)), ax_x, ax_y, 0.176, 0.134),
        (hips + Vector((0, 0.004, -0.048)), ax_x, ax_y, 0.194, 0.145),
        (hips + Vector((0, 0.006, -0.125)), ax_x, ax_y, 0.168, 0.128),
    ]
    add_loft_tube(bm_tr, p_rings, segs=28)

    cuff_t = 0.56  # Exposes sleek spotted lower calves with bold black-flame ankle bands!
    cuff_positions = {}
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        hip, knee, ankle = joints[f"hip_{s_tag}"], joints[f"knee_{s_tag}"], joints[f"ankle_{s_tag}"]
        cuff_p = knee.lerp(ankle, cuff_t)
        cuff_positions[s_tag] = cuff_p
        l_pts = [
            hip + Vector((0, 0.0, 0.068)),
            hip.lerp(knee, 0.24),
            hip.lerp(knee, 0.58),
            knee,
            knee.lerp(cuff_p, 0.52),
            cuff_p,
        ]
        l_rx = [0.106, 0.112, 0.096, 0.082, 0.086, 0.088]
        l_ry = [0.114, 0.122, 0.104, 0.088, 0.092, 0.092]

        def pleat_prof(vt: float, th: float) -> tuple[float, float]:
            # Crisp sharp front & back tailored trouser crease!
            sy_p = 1.0 + 0.065 * (abs(math.sin(th)) ** 8.0) * smoothstep(0.08, 0.25, vt)
            return (1.0, sy_p)

        add_loft_tube(bm_tr, build_curve_frames(l_pts, l_rx, l_ry, up_hint=Vector((0, -1, 0))), segs=22, profile_fn=pleat_prof)

    obj_tr = create_obj_from_bm("Lucci_AwakTrousers", bm_tr)
    voxel_remesh_and_clean(obj_tr, voxel_size=0.0085, smooth_factor=0.52, smooth_iters=6, target_tris=3200)

    # Append organic, asymmetrical layered torn white cloth tatters (NOT uniform sawtooth triangles!)
    bm_shred = bmesh.new()
    rng = random.Random(1108)
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        cuff_p = cuff_positions[s_tag]
        # Asymmetric varied widths & lengths of overlapping torn suit flaps!
        flap_specs = [
            (0.00, 0.88, 0.115, 0.018, 0.12),
            (0.72, 0.62, 0.068, 0.012, -0.16),
            (1.24, 1.02, 0.138, 0.026, 0.18),
            (2.12, 0.72, 0.082, 0.016, -0.10),
            (2.74, 0.96, 0.128, 0.022, 0.14),
            (3.58, 0.64, 0.064, 0.014, -0.14),
            (4.12, 1.08, 0.145, 0.028, 0.16),
            (5.06, 0.78, 0.092, 0.018, -0.12),
            (5.68, 0.68, 0.076, 0.015, 0.10),
        ]
        for k, (th0, span, sh_len, flare, curl_ang) in enumerate(flap_specs):
            th0_s = th0 if sign > 0 else (math.pi - th0 - span)
            rad_c = 0.082 + (0.004 if k % 2 == 0 else -0.002)
            skew = rng.uniform(-0.22, 0.22)
            grid = []
            for r in range(5):
                vt = r / 4.0
                row = []
                # Broad cloth strip keeping body down 55%, then tearing sharply into a skewed cloth point!
                w_sc = (1.0 - smoothstep(0.28, 1.0, vt) * 0.88)
                for c in range(4):
                    uc = (c / 3.0) - 0.5
                    ang = th0_s + span * (0.5 + uc * w_sc + skew * (vt ** 1.4)) + curl_ang * (vt ** 1.7)
                    rad = rad_c + flare * (vt ** 1.35) + 0.004 * math.sin(vt * math.pi * 2.0 + k)
                    p = cuff_p + Vector((math.cos(ang) * rad, math.sin(ang) * rad * 1.04, 0.030 - sh_len * vt))
                    row.append(p)
                grid.append(row)
            add_thick_sheet(bm_shred, grid, thickness=0.009)
    obj_shred = create_obj_from_bm("Lucci_AwakTrousersCuffs", bm_shred, mats["sash_white"])

    extras = [obj_shred]
    outlines = [(obj_tr, 0.0038), (obj_shred, 0.0032)]

    # Dynamic fluttering long white CP0 waist sash ribbons sweeping backward beside hips!
    bm_sash = bmesh.new()
    # Sculpted crisp tied sash waistband wrap + subtle side knots
    add_loft_tube(bm_sash, [
        (hips + Vector((0, -0.004, 0.072)), ax_x, ax_y, 0.172, 0.134),
        (hips + Vector((0, 0.000, 0.028)), ax_x, ax_y, 0.180, 0.140),
    ], segs=26)
    for side in (-1.0, 1.0):
        # Tied cloth knot tuck at hip
        add_ellipsoid(bm_sash, hips + Vector((side * 0.168, -0.042, 0.052)), Vector((0.036, 0.032, 0.028)), segs_u=12, segs_v=8)
        # Main long fluttering white ribbon sweeping wide & back with silky S-undulation!
        for r_idx, (len_m, spread, drop, w0, w1, ph) in enumerate((
            # v3: no hanging ribbons (read as stiff boards in-game) — waistband + knots only
        )):
            sg = []
            for r in range(14):
                vt = r / 13.0
                cx = side * (0.162 + spread * (vt ** 0.86) + 0.042 * math.sin(vt * math.pi * 2.4 + ph))
                cy = lerp(-0.042, 0.44 * len_m, vt ** 1.05) + 0.036 * math.cos(vt * math.pi * 2.8 + ph)
                cz = lerp(hips.z + 0.050, hips.z + 0.050 - drop, vt ** 0.92) + 0.038 * math.sin(vt * math.pi * 1.9 + ph)
                w = lerp(w0, w1, smoothstep(0.0, 0.72, vt)) * (1.0 - 0.62 * smoothstep(0.84, 1.0, vt))
                twist = side * (0.28 + 0.42 * math.sin(vt * math.pi * 1.8 + ph))
                row = []
                for c in range(5):
                    uc = (c / 4.0) * 2.0 - 1.0
                    # Gentle concave silk flutter fold across ribbon width
                    cup = 0.008 * (1.0 - uc * uc)
                    dx_r = uc * w * math.cos(twist) * 0.55
                    dy_r = uc * w * math.sin(twist) * 0.45 + cup
                    dz_r = uc * w * 0.72
                    row.append(Vector((cx + dx_r, cy + dy_r, cz + dz_r)))
                sg.append(row)
            add_thick_sheet(bm_sash, sg, thickness=0.010)
    obj_sash = create_obj_from_bm("Lucci_AwakSashRibbons", bm_sash, mats["sash_white"])
    extras.append(obj_sash)
    outlines.append((obj_sash, 0.0032))

    # Bold dark leather CP0 belt (proud clearance over trouser waist so ZERO white rim pokes through!) + crisp belt loops!
    bm_belt = bmesh.new()
    add_loft_tube(bm_belt, [
        (hips + Vector((0, -0.007, 0.120)), ax_x, ax_y, 0.178, 0.140),
        (hips + Vector((0, -0.003, 0.058)), ax_x, ax_y, 0.185, 0.146),
    ], segs=28)
    for ang_deg in (-52, 52, -135, 135):
        a = math.radians(ang_deg)
        lx, ly = math.sin(a) * 0.184, -math.cos(a) * 0.145
        add_capsule(bm_belt, hips + Vector((lx, ly, 0.124)), hips + Vector((lx, ly, 0.054)), 0.011, 0.011, segs=8)
    obj_belt = create_obj_from_bm("Lucci_AwakBelt", bm_belt, mats["belt_dark"])
    extras.append(obj_belt)
    outlines.append((obj_belt, 0.0028))

    # Polished gold oval buckle with crisp raised torus rim!
    bm_bkl = bmesh.new()
    bc = hips + Vector((0.0, -0.148, 0.089))
    add_ellipsoid(bm_bkl, bc, Vector((0.052, 0.016, 0.039)), segs_u=18, segs_v=10)
    ring_pts = [bc + Vector((math.cos(i / 20 * math.tau) * 0.050, -0.011, math.sin(i / 20 * math.tau) * 0.036)) for i in range(21)]
    add_loft_tube(bm_bkl, build_curve_frames(ring_pts, [0.0090] * len(ring_pts)), segs=8, cap_start=False, cap_end=False)
    obj_bkl = create_obj_from_bm("Lucci_AwakBuckle", bm_bkl, mats["gold"])
    extras.append(obj_bkl)
    outlines.append((obj_bkl, 0.0024))

    return obj_tr, extras, outlines


def build_seamless_shins_and_feet(joints: dict[str, Vector], bm_claws: bmesh.types.BMesh) -> bpy.types.Object:
    """
    Build sleek, powerful spotted lower calves + articulated 4-toed dark-clawed leopard feet
    planted squarely and flat at Z = 0.000!
    """
    bm = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        knee = joints[f"knee_{s_tag}"]
        ankle = joints[f"ankle_{s_tag}"]
        toe = joints[f"toe_{s_tag}"]

        # Sculpted gastrocnemius calf + slender Achilles tendon into ankle
        s_pts = [knee.lerp(ankle, 0.25), knee.lerp(ankle, 0.48), knee.lerp(ankle, 0.74), ankle]
        s_rx = [0.068, 0.072, 0.052, 0.044]
        s_ry = [0.074, 0.080, 0.058, 0.048]
        add_loft_tube(bm, build_curve_frames(s_pts, s_rx, s_ry, up_hint=Vector((0, -1, 0))), segs=18)
        # Twin sculpted calf heads
        add_capsule(bm, knee.lerp(ankle, 0.22) + Vector((side_x := sign * 0.020, 0.032, 0)), knee.lerp(ankle, 0.62) + Vector((side_x * 0.4, 0.022, 0)), 0.042, 0.022, segs=10)
        add_capsule(bm, knee.lerp(ankle, 0.24) + Vector((-side_x, 0.030, 0)), knee.lerp(ankle, 0.60) + Vector((-side_x * 0.4, 0.020, 0)), 0.040, 0.022, segs=10)

        # Powerful planted feline foot (flat grounded at Z=0.000!)
        fwd = Vector((toe.x - ankle.x, toe.y - ankle.y, 0.0)).normalized()
        right = Vector((-fwd.y, fwd.x, 0.0)).normalized()
        heel = Vector((ankle.x, ankle.y, 0.0)) - fwd * 0.056
        ball = Vector((toe.x, toe.y, 0.0)) - fwd * 0.052

        f_pts = [
            heel + Vector((0, 0, 0.036)),
            Vector((ankle.x, ankle.y, 0.066)),
            heel.lerp(ball, 0.62) + Vector((0, 0, 0.046)),
            ball + Vector((0, 0, 0.032)),
        ]
        add_loft_tube(bm, build_curve_frames(f_pts, [0.044, 0.050, 0.058, 0.064], [0.036, 0.052, 0.042, 0.030], up_hint=Vector((0, 0, 1))), segs=14)

        # 4 muscular splayed leopard toes + curved jet-black Haki claws!
        for off, tlen, tr in ((-0.044, 0.062, 0.017), (-0.015, 0.076, 0.019), (0.015, 0.076, 0.019), (0.044, 0.060, 0.017)):
            tb = ball + right * off + Vector((0, 0, 0.023))
            tdir = (fwd + right * (off * 2.0)).normalized()
            tm = tb + tdir * (tlen * 0.52) + Vector((0, 0, 0.006))
            te = tb + tdir * tlen - Vector((0, 0, 0.005))
            add_loft_tube(bm, build_curve_frames([tb, tm, te], [tr, tr * 0.94, tr * 0.74]), segs=10)
            add_claw_or_fang(
                bm_claws,
                te - tdir * 0.005 + Vector((0, 0, 0.006)),
                (tdir + Vector((0, 0, -0.10))).normalized(),
                Vector((0, 0, -1)),
                length=0.054,
                radius=tr * 0.52,
                segs=7,
                steps=5,
                curl_amt=0.26,
            )

    obj = create_obj_from_bm("Lucci_AwakShinsFeet", bm)
    voxel_remesh_and_clean(obj, voxel_size=0.0068, smooth_factor=0.46, smooth_iters=5, target_tris=3200, clamp_min_z=0.0)
    return obj


def build_tail_and_flame_tuft(tail_ctrl: list[Vector], mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Long dynamic spotted leopard tail ending in a multi-layered flickering black-flame brush tuft!"""
    bm_tail = bmesh.new()
    t_pts = sample_catmull_rom(tail_ctrl, samples_per_seg=7)
    n = len(t_pts)
    t_r = []
    for i in range(n):
        u = i / max(1, n - 1)
        r = lerp(0.046, 0.026, u ** 0.72) + 0.015 * math.exp(-((u - 0.88) / 0.09) ** 2)
        if u > 0.93:
            r *= lerp(1.0, 0.24, (u - 0.93) / 0.07)
        t_r.append(r)
    add_loft_tube(bm_tail, build_curve_frames(t_pts, t_r, t_r, up_hint=Vector((0, 0, 1))), segs=16, uv_v_range=(0.0, 1.0))
    obj_tail = create_obj_from_bm("Lucci_AwakTail", bm_tail, mats["tail_fur"])

    # Sculpted flickering black-flame tail tuft (9 sweeping razor ink-flame blades!)
    bm_tf = bmesh.new()
    tip_b = t_pts[-7]
    tip_e = t_pts[-1]
    td = (tip_e - tip_b).normalized()
    up_r = Vector((0, 0, 1))
    s1 = td.cross(up_r)
    s1 = s1.normalized() if s1.length > 1e-4 else Vector((1, 0, 0))
    s2 = td.cross(s1).normalized()

    # Central roaring spear-flame
    c_ctrl = [
        tip_b.lerp(tip_e, 0.45),
        tip_e + td * 0.11 + Vector((0.02, -0.02, 0.06)),
        tip_e + td * 0.22 + Vector((-0.02, 0.02, 0.15)),
        tip_e + td * 0.30 + Vector((0.01, -0.01, 0.24)),
    ]
    add_anime_blade_strand(bm_tf, sample_catmull_rom(c_ctrl, 4), w_base=0.048, t_base=0.020, w_mid_scale=0.92, segs=6, twist_rad=0.45)
    for k in range(8):
        ang = math.tau * k / 8.0
        lat = (s1 * math.cos(ang) + s2 * math.sin(ang)).normalized()
        lng = 0.20 + 0.08 * (k % 2)
        p0 = tip_b.lerp(tip_e, 0.22 + 0.18 * (k % 3))
        p1 = p0 + td * (lng * 0.48) + lat * 0.056
        p2 = p1 + td * (lng * 0.42) + lat * 0.032 + Vector((0, 0, 0.08))
        p3 = p2 + td * (lng * 0.28) - lat * 0.018 + Vector((0, 0, 0.10))
        add_anime_blade_strand(bm_tf, sample_catmull_rom([p0, p1, p2, p3], 3), w_base=0.034, t_base=0.013, w_mid_scale=0.88, segs=6, twist_rad=0.32 * (1 if k % 2 == 0 else -1))
    obj_tf = create_obj_from_bm("Lucci_AwakTailFlame", bm_tf, mats["hagoromo"])
    return obj_tail, obj_tf


# ============================================================================
# SECTION 2 — ARMATURE, SMOOTH CAPSULE WEIGHTING & 9 DYNAMIC NLA CLIPS
# ============================================================================

def build_armature(joints: dict[str, Vector]) -> bpy.types.Object:
    """Build exact 29-bone humanoid + secondary motion armature matching UniversalAnimeModelLoader.ts."""
    arm_data = bpy.data.armatures.new("Lucci_Awakened_Armature")
    arm_obj = bpy.data.objects.new("Lucci_Awakened_Armature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name: str, head: Vector, tail: Vector, parent: str | None = None) -> None:
        b = eb.new(name)
        b.head = head
        b.tail = tail if (tail - head).length > 1e-4 else head + Vector((0, 0, 0.05))
        b.use_connect = False
        if parent:
            b.parent = eb[parent]

    add_bone("Hips", joints["hips"], joints["spine"])
    add_bone("Spine", joints["spine"], joints["chest"], "Hips")
    add_bone("Chest", joints["chest"], joints["neck"], "Spine")
    add_bone("Neck", joints["neck"], joints["head"], "Chest")
    add_bone("Head", joints["head"], joints["head_top"], "Neck")

    for s_tag, sign in (("L", 1.0), ("R", -1.0)):
        k = s_tag.lower()
        sh, el, wr = joints[f"sh_{k}"], joints[f"el_{k}"], joints[f"wr_{k}"]
        clav = Vector((sign * 0.08, joints["chest"].y, lerp(joints["chest"].z, joints["neck"].z, 0.56)))
        add_bone(f"Shoulder_{s_tag}", clav, sh, "Chest")
        add_bone(f"UpperArm_{s_tag}", sh, el, f"Shoulder_{s_tag}")
        add_bone(f"LowerArm_{s_tag}", el, wr, f"UpperArm_{s_tag}")
        add_bone(f"Hand_{s_tag}", wr, wr + (wr - el).normalized() * 0.14, f"LowerArm_{s_tag}")

        hip, knee, ankle, toe = joints[f"hip_{k}"], joints[f"knee_{k}"], joints[f"ankle_{k}"], joints[f"toe_{k}"]
        add_bone(f"UpperLeg_{s_tag}", hip, knee, "Hips")
        add_bone(f"LowerLeg_{s_tag}", knee, ankle, f"UpperLeg_{s_tag}")
        add_bone(f"Foot_{s_tag}", ankle, toe, f"LowerLeg_{s_tag}")

    # Secondary motion bones (tail, black-flame hagoromo, white waist sash ribbons, roaring hair!)
    add_bone("Tail_1", joints["tail_1"], joints["tail_2"], "Hips")
    add_bone("Tail_2", joints["tail_2"], joints["tail_3"], "Tail_1")
    add_bone("Tail_3", joints["tail_3"], joints["tail_4"], "Tail_2")
    add_bone("Tail_4", joints["tail_4"], joints["tail_end"], "Tail_3")
    add_bone("Hagoromo_Center", joints["chest"] + Vector((0, 0.24, 0.42)), joints["hagoromo_center"], "Chest")
    add_bone("Hagoromo_L", joints["hagoromo_center"] + Vector((0.36, -0.05, -0.05)), joints["hagoromo_l"], "Hagoromo_Center")
    add_bone("Hagoromo_R", joints["hagoromo_center"] + Vector((-0.36, -0.05, -0.05)), joints["hagoromo_r"], "Hagoromo_Center")
    add_bone("Sash_L", joints["sash_l"], joints["sash_l"] + Vector((0.22, 0.34, -0.48)), "Hips")
    add_bone("Sash_R", joints["sash_r"], joints["sash_r"] + Vector((-0.22, 0.34, -0.48)), "Hips")
    add_bone("Hair_Back_1", joints["head"] + Vector((0, 0.12, 0.10)), joints["head"] + Vector((0, 0.32, 0.24)), "Head")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_weights(
    arm_obj: bpy.types.Object,
    body_meshes: list[bpy.types.Object],
    outline_pairs: list[tuple[bpy.types.Object, bpy.types.Object]],
    joints: dict[str, Vector],
) -> None:
    """Assign smooth, zero-pinch analytical capsule weights (strictly top-4 normalized) & mirror identically to outlines!"""
    z_hip = joints["hips"].z
    z_sp = joints["spine"].z
    z_ch = joints["chest"].z
    z_nk = joints["neck"].z
    z_hd = joints["head"].z
    z_kn = joints["knee_l"].z
    z_an = joints["ankle_l"].z

    def seg_dist_t(p: Vector, a: Vector, b: Vector) -> tuple[float, float]:
        ab = b - a
        t = clamp((p - a).dot(ab) / max(1e-6, ab.length_squared), 0.0, 1.0)
        return ((p - (a + ab * t)).length, t)

    def bind_fn(obj: bpy.types.Object, fn: Callable[[Vector], dict[str, float]]) -> None:
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vgs: dict[str, bpy.types.VertexGroup] = {}
        for v in obj.data.vertices:
            wm = fn(v.co)
            items = sorted(((k, w) for k, w in wm.items() if w > 0.002), key=lambda kv: -kv[1])[:4]
            tot = sum(w for _, w in items)
            if tot <= 1e-6:
                items, tot = [("Hips", 1.0)], 1.0
            for bn, w in items:
                vg = vgs.get(bn)
                if vg is None:
                    vg = obj.vertex_groups.get(bn) or obj.vertex_groups.new(name=bn)
                    vgs[bn] = vg
                vg.add([v.index], w / tot, "REPLACE")

    def upper_body_w(p: Vector) -> dict[str, float]:
        # Smooth seamless transition between torso spine chain and left/right shoulder->arm->wrist chain!
        ax = abs(p.x)
        s = "L" if p.x >= 0 else "R"
        k = s.lower()
        sh, el, wr = joints[f"sh_{k}"], joints[f"el_{k}"], joints[f"wr_{k}"]

        # Base spine-chain weight
        z = p.z
        if z < z_sp:
            t = smoothstep(z_hip, z_sp, z)
            tw = {"Hips": 1.0 - t, "Spine": t}
        elif z < z_ch:
            t = smoothstep(z_sp, z_ch, z)
            tw = {"Spine": 1.0 - t, "Chest": t}
        elif z < z_nk:
            t = smoothstep(lerp(z_ch, z_nk, 0.50), z_nk, z)
            tw = {"Chest": 1.0 - t * 0.55, "Neck": t * 0.55}
        else:
            t = smoothstep(z_nk, z_hd, z)
            tw = {"Neck": 1.0 - t * 0.85, "Head": t * 0.85}

        # Arm-chain weight via distance to humerus & forearm bones
        d_up, t_up = seg_dist_t(p, sh, el)
        d_lo, t_lo = seg_dist_t(p, el, wr)
        d_arm = min(d_up, d_lo)

        # Decide smooth arm influence (avoid pulling ribcage or waist when arm hangs near!)
        zt = clamp((z - 1.08) / (1.84 - 1.08), 0.0, 1.0)
        torso_hw = 0.162 + 0.100 * smoothstep(0.22, 0.72, zt) * (1.0 - 0.50 * smoothstep(0.82, 1.0, zt))
        in_forearm = d_lo < 0.092 and ax > torso_hw + 0.02
        arm_blend = smoothstep(torso_hw - 0.065, torso_hw + 0.055, ax) * (1.0 - smoothstep(0.11, 0.18, d_arm))
        if in_forearm:
            arm_blend = 1.0
        if z < 1.46 and ax < 0.255:
            arm_blend = 0.0
        if z > 1.80 and ax < 0.165:
            arm_blend = 0.0

        if arm_blend <= 0.002:
            return tw

        # Compute local arm bone split: Shoulder -> UpperArm -> LowerArm -> Hand (wide smooth elbow blend!)
        v_lo = wr - el
        s_lo = (p - el).dot(v_lo) / max(1e-6, v_lo.length_squared)
        if d_lo < d_up and s_lo > 0.22:
            if s_lo > 0.86:
                bh = smoothstep(0.86, 1.04, s_lo)
                aw = {f"LowerArm_{s}": 1.0 - bh, f"Hand_{s}": bh}
            else:
                aw = {f"LowerArm_{s}": 1.0}
        elif s_lo > -0.24 and min(d_lo, d_up) < 0.105:
            be = smoothstep(-0.24, 0.22, s_lo)
            aw = {f"UpperArm_{s}": 1.0 - be, f"LowerArm_{s}": be}
        else:
            # Smooth deltoid-clavicle hinge around shoulder joint!
            bs = smoothstep(abs(sh.x) - 0.090, abs(sh.x) + 0.050, ax)
            aw = {f"Shoulder_{s}": 1.0 - bs, f"UpperArm_{s}": bs}

        out: dict[str, float] = {}
        for bn, w in tw.items():
            out[bn] = out.get(bn, 0.0) + w * (1.0 - arm_blend)
        for bn, w in aw.items():
            out[bn] = out.get(bn, 0.0) + w * arm_blend
        return out

    def leg_w(p: Vector) -> dict[str, float]:
        s = "L" if p.x >= 0 else "R"
        z = p.z
        if z > z_hip - 0.02:
            t = smoothstep(z_hip - 0.02, z_hip + 0.08, z)
            return {f"UpperLeg_{s}": 1.0 - t, "Hips": t}
        if z > z_kn + 0.08:
            # Soft inner-crotch blend near midline so trousers don't crack!
            if z > z_hip - 0.14 and abs(p.x) < 0.055:
                hc_t = 1.0 - smoothstep(0.0, 0.055, abs(p.x))
                return {"Hips": 0.65 * hc_t, f"UpperLeg_{s}": 1.0 - 0.65 * hc_t}
            return {f"UpperLeg_{s}": 1.0}
        if z > z_kn - 0.08:
            t = smoothstep(z_kn - 0.08, z_kn + 0.08, z)
            return {f"LowerLeg_{s}": 1.0 - t, f"UpperLeg_{s}": t}
        if z > z_an + 0.04:
            return {f"LowerLeg_{s}": 1.0}
        t = smoothstep(z_an - 0.03, z_an + 0.04, z)
        return {f"Foot_{s}": 1.0 - t, f"LowerLeg_{s}": t}

    def tail_w(p: Vector) -> dict[str, float]:
        pts = [joints["tail_1"], joints["tail_2"], joints["tail_3"], joints["tail_4"], joints["tail_end"]]
        best_u, best_d = 0.0, 1e9
        for i in range(4):
            d, t = seg_dist_t(p, pts[i], pts[i + 1])
            if d < best_d:
                best_d, best_u = d, (i + t) / 4.0
        if best_u < 0.10:
            t = best_u / 0.10
            return {"Hips": 1.0 - t, "Tail_1": t}
        if best_u < 0.36:
            t = smoothstep(0.18, 0.36, best_u)
            return {"Tail_1": 1.0 - t, "Tail_2": t}
        if best_u < 0.66:
            t = smoothstep(0.48, 0.66, best_u)
            return {"Tail_2": 1.0 - t, "Tail_3": t}
        t = smoothstep(0.76, 0.92, best_u)
        return {"Tail_3": 1.0 - t, "Tail_4": t}

    def hagoromo_w(p: Vector) -> dict[str, float]:
        if abs(p.x) < 0.30:
            return {"Hagoromo_Center": 1.0}
        s = "L" if p.x >= 0 else "R"
        t = smoothstep(0.30, 0.54, abs(p.x))
        return {"Hagoromo_Center": 1.0 - t, f"Hagoromo_{s}": t}

    def hair_w(p: Vector) -> dict[str, float]:
        if p.y > 0.04:
            t = smoothstep(0.04, 0.24, p.y)
            return {"Head": 1.0 - t * 0.55, "Hair_Back_1": t * 0.55}
        return {"Head": 1.0}

    for obj in body_meshes:
        n = obj.name
        if n == "Lucci_AwakUpperBody":
            bind_fn(obj, upper_body_w)
        elif any(k in n for k in ("AwakHead", "CheekFur", "EarInner", "Nose", "Mouth", "Tongue", "Fangs", "Eye", "Goatee")):
            bind_fn(obj, lambda p: {"Head": 1.0} if p.z > z_nk + 0.04 else {"Neck": 0.45, "Head": 0.55})
        elif "Hair" in n:
            bind_fn(obj, hair_w)
        elif "Hagoromo" in n:
            bind_fn(obj, hagoromo_w)
        elif "Sash" in n:
            bind_fn(obj, lambda p: {
                ("Sash_L" if p.x >= 0 else "Sash_R"): smoothstep(z_hip + 0.03, z_hip - 0.14, p.z) * smoothstep(0.14, 0.22, abs(p.x)),
                "Hips": 1.0 - smoothstep(z_hip + 0.03, z_hip - 0.14, p.z) * smoothstep(0.14, 0.22, abs(p.x)),
            })
        elif "Tail" in n:
            bind_fn(obj, tail_w)
        elif "Hands" in n:
            bind_fn(obj, lambda p: {("Hand_L" if p.x >= 0 else "Hand_R"): 1.0})
        elif "Claws" in n:
            bind_fn(obj, lambda p: {("Foot_L" if p.x >= 0 else "Foot_R"): 1.0} if p.z < 0.35 else {("Hand_L" if p.x >= 0 else "Hand_R"): 1.0})
        elif "Belt" in n or "Buckle" in n:
            bind_fn(obj, lambda p: {"Hips": 0.82, "Spine": 0.18})
        elif "Trousers" in n or "ShinsFeet" in n:
            bind_fn(obj, leg_w)
        else:
            bind_fn(obj, upper_body_w)

    # Copy EXACT vertex weights from each body mesh to its inverted-hull outline (zero animation breakout!)
    for src_o, out_o in outline_pairs:
        out_o.parent = arm_obj
        mod = out_o.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        vg_map = {vg.index: out_o.vertex_groups.new(name=vg.name) for vg in src_o.vertex_groups}
        for v in src_o.data.vertices:
            for g in v.groups:
                if g.weight > 0.001:
                    vg_map[g.group].add([v.index], g.weight, "REPLACE")


def build_9_nla_clips(arm_obj: bpy.types.Object) -> list[str]:
    """Author 9 grounded, fluid, dynamic Egghead Ep. 1100 combat NLA clips!"""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def zero_all():
        for pb in arm_obj.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)

    def r(name: str, rx: float, ry: float, rz: float):
        pb = arm_obj.pose.bones.get(name)
        if pb:
            pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))

    def loc(name: str, dx: float, dy: float, dz: float):
        pb = arm_obj.pose.bones.get(name)
        if pb:
            pb.location = (dx, dy, dz)

    def key_all(fr: int):
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=fr)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=fr)

    clip_names = []

    def make_clip(name: str, total_frames: int, poses: list[tuple[int, Callable[[], None]]]):
        clip_names.append(name)
        act = bpy.data.actions.new(name=f"{name}_Lucci_Awakened")
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for fr, fn in poses:
            zero_all()
            fn()
            key_all(fr)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        tr = arm_obj.animation_data.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 1, act)
        st.action_frame_end = total_frames
        tr.mute = True

    # 1. idle — Wicked agile Egghead predator breathing crouch + drifting Hagoromo & hypnotic tail whip!
    def idle_a():
        loc("Hips", 0, 0.01, -0.055)
        r("Spine", 10, 0, -3)
        r("Chest", 7, 0, 3)
        r("Neck", -6, 0, 0)
        r("Head", -6, 0, 0)
        r("UpperLeg_L", -14, 0, -4)
        r("LowerLeg_L", 24, 0, 0)
        r("Foot_L", -10, 0, 0)
        r("UpperLeg_R", -12, 0, 4)
        r("LowerLeg_R", 22, 0, 0)
        r("Foot_R", -10, 0, 0)
        r("UpperArm_L", -12, 0, -8)
        r("LowerArm_L", -24, 0, 8)
        r("UpperArm_R", -16, 0, 8)
        r("LowerArm_R", -28, 0, -8)
        r("Tail_1", 0, 0, 8)
        r("Tail_2", 4, 0, 12)
        r("Tail_3", -4, 0, 10)
        r("Hagoromo_Center", 3, 0, 0)
        r("Hagoromo_L", 4, 0, 5)
        r("Hagoromo_R", 4, 0, -5)
        r("Sash_L", 5, 0, 4)
        r("Sash_R", 3, 0, -4)

    def idle_b():
        loc("Hips", 0, 0.02, -0.095)
        r("Spine", 13, 0, 3)
        r("Chest", 4, 0, -3)
        r("Neck", -5, 0, 0)
        r("Head", -4, 0, 0)
        r("UpperLeg_L", -20, 0, -5)
        r("LowerLeg_L", 34, 0, 0)
        r("Foot_L", -14, 0, 0)
        r("UpperLeg_R", -18, 0, 5)
        r("LowerLeg_R", 32, 0, 0)
        r("Foot_R", -14, 0, 0)
        r("UpperArm_L", -18, 0, -12)
        r("LowerArm_L", -32, 0, 10)
        r("UpperArm_R", -20, 0, 12)
        r("LowerArm_R", -34, 0, -10)
        r("Tail_1", 0, 0, -10)
        r("Tail_2", -4, 0, -14)
        r("Tail_3", 6, 0, -12)
        r("Hagoromo_Center", -5, 0, 0)
        r("Hagoromo_L", -6, 0, -6)
        r("Hagoromo_R", -6, 0, 6)
        r("Sash_L", 10, 0, 8)
        r("Sash_R", 8, 0, -8)

    make_clip("idle", 48, [(1, idle_a), (24, idle_b), (48, idle_a)])

    # 2. run — Blistering low-slung Soru leopard sprint!
    make_clip("run", 24, [
        (1, lambda: (loc("Hips", 0, 0, -0.09), r("Spine", 22, 0, 0), r("Chest", 12, 0, -10), r("Head", -18, 0, 0),
                     r("UpperLeg_L", -40, 0, 0), r("LowerLeg_L", 22, 0, 0),
                     r("UpperLeg_R", 34, 0, 0), r("LowerLeg_R", 42, 0, 0),
                     r("UpperArm_L", 32, 0, -12), r("LowerArm_L", -38, 0, 0),
                     r("UpperArm_R", -36, 0, 12), r("LowerArm_R", -46, 0, 0),
                     r("Tail_1", -16, 0, 14), r("Hagoromo_Center", 14, 0, 0), r("Sash_L", 28, 0, 0), r("Sash_R", 22, 0, 0))),
        (12, lambda: (loc("Hips", 0, 0, -0.09), r("Spine", 22, 0, 0), r("Chest", 12, 0, 10), r("Head", -18, 0, 0),
                      r("UpperLeg_L", 34, 0, 0), r("LowerLeg_L", 42, 0, 0),
                      r("UpperLeg_R", -40, 0, 0), r("LowerLeg_R", 22, 0, 0),
                      r("UpperArm_L", -36, 0, -12), r("LowerArm_L", -46, 0, 0),
                      r("UpperArm_R", 32, 0, 12), r("LowerArm_R", -38, 0, 0),
                      r("Tail_1", -16, 0, -14), r("Hagoromo_Center", 18, 0, 0), r("Sash_L", 22, 0, 0), r("Sash_R", 28, 0, 0))),
        (24, lambda: (loc("Hips", 0, 0, -0.09), r("Spine", 22, 0, 0), r("Chest", 12, 0, -10), r("Head", -18, 0, 0),
                      r("UpperLeg_L", -40, 0, 0), r("LowerLeg_L", 22, 0, 0),
                      r("UpperLeg_R", 34, 0, 0), r("LowerLeg_R", 42, 0, 0),
                      r("UpperArm_L", 32, 0, -12), r("LowerArm_L", -38, 0, 0),
                      r("UpperArm_R", -36, 0, 12), r("LowerArm_R", -46, 0, 0),
                      r("Tail_1", -16, 0, 14), r("Hagoromo_Center", 14, 0, 0), r("Sash_L", 28, 0, 0), r("Sash_R", 22, 0, 0))),
    ])

    # 3. attack — Razor Busoshoku Haki Shugan Claw Slash!
    make_clip("attack", 20, [
        (1, lambda: (loc("Hips", 0, 0.02, -0.06), r("Spine", 8, 0, -16), r("Chest", 6, 0, -24),
                     r("UpperArm_R", 26, 0, 28), r("LowerArm_R", -52, 0, 0), r("UpperArm_L", -20, 0, -18))),
        (8, lambda: (loc("Hips", 0, -0.08, -0.07), r("Spine", 18, 0, 24), r("Chest", 12, 0, 22),
                     r("UpperArm_R", -82, 0, -18), r("LowerArm_R", -10, 0, 0),
                     r("UpperArm_L", 28, 0, -24), r("Hagoromo_Center", -10, 0, 14), r("Tail_1", 0, 0, -18))),
        (20, idle_a),
    ])

    # 4. skill — Shugan: Madara twin Haki cross-claw burst!
    make_clip("skill", 26, [
        (1, lambda: (loc("Hips", 0, 0.04, -0.08), r("Spine", -10, 0, 0),
                     r("UpperArm_L", -28, 0, -28), r("UpperArm_R", -28, 0, 28),
                     r("LowerArm_L", -56, 0, 0), r("LowerArm_R", -56, 0, 0))),
        (11, lambda: (loc("Hips", 0, -0.10, -0.07), r("Spine", 20, 0, 0), r("Chest", 10, 0, 0),
                      r("UpperArm_L", -78, 0, 30), r("UpperArm_R", -78, 0, -30),
                      r("LowerArm_L", -16, 0, 0), r("LowerArm_R", -16, 0, 0),
                      r("Hagoromo_Center", -16, 0, 0), r("Hagoromo_L", -12, 0, -14), r("Hagoromo_R", -12, 0, 14))),
        (26, idle_a),
    ])

    # 5. ultimate — Awakened Sai Dai Rin: Rokuogan shockwave!
    make_clip("ultimate", 36, [
        (1, lambda: (loc("Hips", 0, 0.05, -0.11), r("Spine", -14, 0, 0), r("Head", 8, 0, 0),
                     r("UpperArm_L", 32, 0, 16), r("UpperArm_R", 32, 0, -16),
                     r("LowerArm_L", -76, 0, 0), r("LowerArm_R", -76, 0, 0), r("Hagoromo_Center", 16, 0, 0))),
        (14, lambda: (loc("Hips", 0, -0.12, -0.08), r("Spine", 22, 0, 0), r("Chest", 12, 0, 0), r("Head", -16, 0, 0),
                      r("UpperArm_L", -88, 0, 26), r("UpperArm_R", -88, 0, -26),
                      r("LowerArm_L", -6, 0, 0), r("LowerArm_R", -6, 0, 0),
                      r("Hagoromo_Center", -22, 0, 0), r("Sash_L", 32, 0, 12), r("Sash_R", 32, 0, -12))),
        (36, idle_a),
    ])

    # 6. dash — Soru high-velocity phantom blitz!
    def dash_p():
        loc("Hips", 0, -0.04, -0.12)
        r("Spine", 34, 0, 0)
        r("Head", -24, 0, 0)
        r("UpperArm_L", 48, 0, -16)
        r("UpperArm_R", 48, 0, 16)
        r("LowerArm_L", -18, 0, 0)
        r("LowerArm_R", -18, 0, 0)
        r("Hagoromo_Center", 26, 0, 0)
        r("Tail_1", -24, 0, 0)
        r("Sash_L", 42, 0, 0)
        r("Sash_R", 42, 0, 0)

    make_clip("dash", 16, [(1, dash_p), (16, dash_p)])

    # 7. jump — Geppo sky-walk agile leopard knee tuck!
    make_clip("jump", 20, [
        (1, lambda: (r("Spine", 12, 0, 0), r("UpperLeg_L", -42, 0, 0), r("LowerLeg_L", 58, 0, 0),
                     r("UpperLeg_R", 14, 0, 0), r("LowerLeg_R", 28, 0, 0),
                     r("UpperArm_L", -30, 0, -26), r("UpperArm_R", -30, 0, 26), r("Hagoromo_Center", 16, 0, 0))),
        (20, lambda: (r("UpperLeg_L", -18, 0, 0), r("LowerLeg_L", 30, 0, 0),
                      r("UpperLeg_R", -12, 0, 0), r("LowerLeg_R", 22, 0, 0), r("Hagoromo_Center", 8, 0, 0))),
    ])

    # 8. hit — Recoil stagger
    make_clip("hit", 14, [
        (1, lambda: (r("Spine", -20, 0, 8), r("Head", -18, 0, 0),
                     r("UpperArm_L", -16, 0, -30), r("UpperArm_R", -16, 0, 30), r("Hagoromo_Center", -14, 0, 0))),
        (14, idle_a),
    ])

    # 9. guard — Tekkai crossed Haki-claw iron defense!
    def guard_p():
        loc("Hips", 0, 0.02, -0.07)
        r("Spine", 12, 0, 0)
        r("UpperArm_L", -60, 0, 34)
        r("LowerArm_L", -68, 0, 0)
        r("UpperArm_R", -60, 0, -34)
        r("LowerArm_R", -68, 0, 0)
        r("UpperLeg_L", -16, 0, 0)
        r("LowerLeg_L", 28, 0, 0)
        r("UpperLeg_R", -16, 0, 0)
        r("LowerLeg_R", 28, 0, 0)

    make_clip("guard", 16, [(1, guard_p), (16, guard_p)])

    zero_all()
    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")
    return clip_names


# ============================================================================
# SECTION 3 — MASTER BUILD, EXPORT & CYCLES QA / PORTRAIT RENDERING
# ============================================================================

def build_and_export_lucci_awakened() -> dict:
    reset_scene()
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    MESH_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    # Tall, ultra-sleek, lean Egghead Ep. 1100 demonic leopard skeleton (~2.45m height to flame hair peak!)
    joints: dict[str, Vector] = {
        "hips": Vector((0.0, 0.024, 1.135)),
        "spine": Vector((0.0, -0.008, 1.345)),
        "chest": Vector((0.0, -0.056, 1.615)),
        "neck": Vector((0.0, -0.108, 1.840)),
        "head": Vector((0.0, -0.156, 1.975)),
        "head_top": Vector((0.0, -0.156, 2.260)),
        # Agile long predator arms (seamless sweeping broad V-taper shoulders -> slender coiled forearms!)
        "sh_l": Vector((0.298, -0.044, 1.705)),
        "el_l": Vector((0.498, -0.015, 1.375)),
        "wr_l": Vector((0.588, -0.185, 1.060)),
        "sh_r": Vector((-0.298, -0.044, 1.705)),
        "el_r": Vector((-0.498, -0.015, 1.375)),
        "wr_r": Vector((-0.588, -0.185, 1.060)),
        # Sleek athletic stalking panther legs (gentle natural crouch, wide grounded stance!)
        "hip_l": Vector((0.122, 0.022, 1.095)),
        "knee_l": Vector((0.168, -0.062, 0.590)),
        "ankle_l": Vector((0.188, 0.018, 0.105)),
        "toe_l": Vector((0.214, -0.222, 0.016)),
        "hip_r": Vector((-0.122, 0.022, 1.095)),
        "knee_r": Vector((-0.168, -0.062, 0.590)),
        "ankle_r": Vector((-0.188, 0.018, 0.105)),
        "toe_r": Vector((-0.214, -0.222, 0.016)),
        # Secondary motion anchors
        "hagoromo_center": Vector((0.0, 0.240, 2.120)),
        "hagoromo_l": Vector((0.560, 0.200, 1.400)),
        "hagoromo_r": Vector((-0.560, 0.200, 1.400)),
        "sash_l": Vector((0.180, 0.005, 1.155)),
        "sash_r": Vector((-0.180, 0.005, 1.155)),
    }

    tail_ctrl = [
        Vector((0.00, 0.125, 1.188)),  # Emerges cleanly from lower back just above the dark CP0 belt!
        Vector((-0.13, 0.365, 0.955)),
        Vector((-0.34, 0.545, 0.760)),
        Vector((-0.55, 0.585, 0.930)),
        Vector((-0.65, 0.475, 1.250)),
        Vector((-0.53, 0.355, 1.565)),
        Vector((-0.44, 0.395, 1.815)),
    ]
    joints["tail_1"] = tail_ctrl[0]
    joints["tail_2"] = tail_ctrl[2]
    joints["tail_3"] = tail_ctrl[4]
    joints["tail_4"] = tail_ctrl[5]
    joints["tail_end"] = tail_ctrl[6]

    # Placeholder materials for secondary objects (textures loaded right after 3D painting!)
    tmp_mat = make_mat("_tmp_placeholder", "#c47a20")
    mats_stub = {k: tmp_mat for k in (
        "ear_inner", "fur_clean", "nose_dark", "mouth_dark", "tongue_crimson",
        "teeth_white", "eye_crimson", "eye_glow", "hair", "hagoromo",
        "sash_white", "belt_dark", "gold", "tail_fur", "haki_black",
    )}

    # 1. Build ALL voxel-remeshed seamless core meshes FIRST so we can Smart-UV + 3D-paint them!
    obj_upper = build_seamless_upper_body(joints)
    head_center = Vector((0.0, -0.158, 2.042))
    obj_head, head_details, head_outlines, head_meta = build_seamless_feline_head(
        head_center, scale=1.06, pitch_deg=-11.5, mats=mats_stub,
    )
    obj_trousers, trouser_extras, trouser_outlines = build_seamless_cp0_trousers(joints, mats_stub)

    bm_hands = bmesh.new()
    bm_claws = bmesh.new()
    for s_tag, sign in (("l", 1.0), ("r", -1.0)):
        el, wr = joints[f"el_{s_tag}"], joints[f"wr_{s_tag}"]
        h_dir = (wr - el).normalized() * 0.78 + Vector((-sign * 0.18, -0.44, -0.18))
        build_haki_hand(bm_hands, bm_claws, wr, h_dir, sign, scale=1.20, claw_len=0.086, curl=0.58)
    obj_shins = build_seamless_shins_and_feet(joints, bm_claws)
    obj_hands = create_obj_from_bm("Lucci_AwakHakiHands", bm_hands, tmp_mat)
    obj_claws = create_obj_from_bm("Lucci_AwakHakiClaws", bm_claws, tmp_mat)

    obj_tail, obj_tflame = build_tail_and_flame_tuft(tail_ctrl, mats_stub)
    hag_objs = build_authentic_oda_hagoromo(mats_stub)

    # Smart-UV and export 3D pos/normal buffers for ZERO-STRETCH 3D texture painting!
    smart_uv_and_export_npz(obj_upper, MESH_DIR / "upper_body.npz", margin=0.013)
    smart_uv_and_export_npz(obj_head, MESH_DIR / "head.npz", margin=0.014)
    smart_uv_and_export_npz(obj_shins, MESH_DIR / "shins.npz", margin=0.014)
    smart_uv_and_export_npz(obj_trousers, MESH_DIR / "trousers.npz", margin=0.014)

    meta_payload = {
        "joints": {k: [v.x, v.y, v.z] for k, v in joints.items()},
        "head": head_meta,
    }
    (MESH_DIR / "meta.json").write_text(json.dumps(meta_payload))

    # Invoke system python3 (PIL + NumPy) to paint all razor-crisp textures!
    run_sys_python(["--mode=paint_textures"])

    # Load and pack all generated textures into real PBR/anime materials!
    img_upper = load_packed_image(TEX_DIR / "lucci_awakened_upper.png", "LucciAwakUpperTex")
    img_head = load_packed_image(TEX_DIR / "lucci_awakened_head.png", "LucciAwakHeadTex")
    img_shins = load_packed_image(TEX_DIR / "lucci_awakened_shins.png", "LucciAwakShinsTex")
    img_trousers = load_packed_image(TEX_DIR / "lucci_awakened_trousers.png", "LucciAwakTrousersTex")
    img_tail = load_packed_image(TEX_DIR / "lucci_awakened_tail.png", "LucciAwakTailTex")
    img_hag_a = load_packed_image(TEX_DIR / "lucci_hagoromo_albedo.png", "LucciHagoromoAlbTex")
    img_hag_e = load_packed_image(TEX_DIR / "lucci_hagoromo_emissive.png", "LucciHagoromoEmiTex")
    img_hair = load_packed_image(TEX_DIR / "lucci_hair_flame.png", "LucciHairFlameTex")
    img_cheek = load_packed_image(TEX_DIR / "lucci_cheek_fur.png", "LucciCheekFurTex")
    img_eye = load_packed_image(TEX_DIR / "lucci_eye_iris.png", "LucciEyeIrisTex")

    mats = {
        "upper": make_mat("Lucci_Awak_UpperFur", "#c47a20", roughness=0.90, specular=0.06, albedo_img=img_upper),
        "head": make_mat("Lucci_Awak_HeadFur", "#c47a20", roughness=0.90, specular=0.06, albedo_img=img_head),
        "shins": make_mat("Lucci_Awak_ShinsFur", "#c0761e", roughness=0.90, specular=0.06, albedo_img=img_shins),
        "fur_clean": make_mat("Lucci_Awak_CheekFur", "#c47a20", roughness=0.90, specular=0.06, albedo_img=img_cheek),
        "tail_fur": make_mat("Lucci_Awak_TailFur", "#c47a20", roughness=0.90, specular=0.06, albedo_img=img_tail),
        "ear_inner": make_mat("Lucci_Awak_EarInner", "#bc7b68", roughness=0.88, specular=0.05),
        "nose_dark": make_mat("Lucci_Awak_Nose", "#1b0e14", roughness=0.28, specular=0.56),
        "mouth_dark": make_mat("Lucci_Awak_MouthDark", "#28050e", roughness=0.72, specular=0.12),
        "tongue_crimson": make_mat("Lucci_Awak_Tongue", "#881d34", roughness=0.52, specular=0.28),
        "teeth_white": make_mat("Lucci_Awak_Teeth", "#fcfaf5", roughness=0.20, specular=0.58),
        "eye_glow": make_mat("Lucci_Awak_EyeGold", "#ffd22e", roughness=0.08, albedo_img=img_eye, emissive_img=img_eye, emissive_strength=2.75),
        "eye_crimson": make_mat("Lucci_Awak_EyeCrimson", "#e11d48", roughness=0.10, emissive_hex="#e11d48", emissive_strength=2.30),
        "hair": make_mat("Lucci_Awak_HairFlame", "#0b0812", roughness=0.52, specular=0.32, albedo_img=img_hair),
        # Glossy jet-black Busoshoku Haki hands & curved razor claws!
        "haki_black": make_mat("Lucci_Awak_HakiObsidian", "#140b20", roughness=0.13, metallic=0.58, specular=0.92,
                               coat=0.95, coat_roughness=0.09, emissive_hex="#5c133d", emissive_strength=0.20),
        # AUTHENTIC ODA BLACK-FLAME HAGOROMO (velvety pitch-black core + crisp 1:1 round uzumaki spiral gleams!)
        "hagoromo": make_mat("Lucci_Awak_Hagoromo", "#0b0812", roughness=0.74, specular=0.16,
                             albedo_img=img_hag_a, emissive_img=img_hag_e, emissive_strength=0.88),
        # Luminous dark-crimson/violet inverted-hull rim outline (#6E164A -> r+g+b = 0.232 << 1.35 in linear!)
        "hagoromo_rim": make_outline_mat("Lucci_HagoromoRim_Outline", "#6E164A"),
        "hair_rim": make_outline_mat("Lucci_HairInk_Outline", "#1d102c"),
        "haki_rim": make_outline_mat("Lucci_HakiRim_Outline", "#621544"),
        "trousers": make_mat("Lucci_Awak_TrousersWhite", "#f3f5fa", roughness=0.58, specular=0.18, albedo_img=img_trousers),
        "sash_white": make_mat("Lucci_Awak_SashWhite", "#f3f5fa", roughness=0.56, specular=0.20),
        "belt_dark": make_mat("Lucci_Awak_Belt", "#16121e", roughness=0.38, specular=0.46),
        "gold": make_mat("Lucci_Awak_Gold", "#ecc242", roughness=0.19, metallic=0.92, specular=0.76),
        "outline": make_outline_mat("Lucci_Awak_Outline", "#100918"),
    }

    def set_mat(o: bpy.types.Object, m: bpy.types.Material):
        o.data.materials.clear()
        o.data.materials.append(m)

    set_mat(obj_upper, mats["upper"])
    set_mat(obj_head, mats["head"])
    set_mat(obj_shins, mats["shins"])
    set_mat(obj_trousers, mats["trousers"])
    # v3: leopard-fur paws + ivory claws (anime awakened form), no permanent haki coat
    # v3: Haki hands as in key art — deep ink-violet, satin (not chrome-metal), crimson-edged claws
    mats["hand_fur"] = make_mat("Lucci_Awak_HakiHand", "#160c1e", roughness=0.34, metallic=0.12, specular=0.55,
                                coat=0.7, coat_roughness=0.16, emissive_hex="#3a0a24", emissive_strength=0.25)
    mats["claw_ivory"] = make_mat("Lucci_Awak_HakiClaw", "#24101c", roughness=0.22, metallic=0.10, specular=0.7,
                                  coat=0.8, coat_roughness=0.1, emissive_hex="#8a1030", emissive_strength=0.55)
    mats["paw_rim"] = make_outline_mat("Lucci_PawInk_Outline", "#5a1030")
    set_mat(obj_hands, mats["hand_fur"])
    set_mat(obj_claws, mats["claw_ivory"])
    set_mat(obj_tail, mats["tail_fur"])
    set_mat(obj_tflame, mats["hagoromo"])
    for ho in hag_objs:
        set_mat(ho, mats["hagoromo"])

    name_to_mat = {
        "Lucci_EarInner": mats["ear_inner"],
        "Lucci_BeastCheekFur": mats["fur_clean"],
        "Lucci_FelineNose": mats["nose_dark"],
        "Lucci_MouthInner": mats["mouth_dark"],
        "Lucci_Tongue": mats["tongue_crimson"],
        "Lucci_FangsTeeth": mats["teeth_white"],
        "Lucci_BeastEyeCrimson": mats["eye_crimson"],
        "Lucci_BeastEyeGlow": mats["eye_glow"],
        "Lucci_BeastEyeDark": mats["hair"],
        "Lucci_BeastEyeHL": mats["teeth_white"],
        "Lucci_BeastGoatee": mats["hair"],
        "Lucci_HairMane": mats["hair"],
        "Lucci_AwakTrousersCuffs": mats["sash_white"],
        "Lucci_AwakSashRibbons": mats["sash_white"],
        "Lucci_AwakBelt": mats["belt_dark"],
        "Lucci_AwakBuckle": mats["gold"],
    }
    for o in head_details + trouser_extras:
        if o.name in name_to_mat:
            set_mat(o, name_to_mat[o.name])

    bpy.data.materials.remove(tmp_mat)

    body_meshes = [
        obj_upper, obj_head, *head_details,
        obj_trousers, *trouser_extras,
        obj_shins, obj_hands, obj_claws,
        obj_tail, obj_tflame, *hag_objs,
    ]

    # Clamp feet/claws cleanly so sole is grounded flat at Z = 0.000, then check height (~2.45m!)
    min_z = min(v.co.z for o in body_meshes for v in o.data.vertices)
    if abs(min_z) > 1e-6:
        for o in body_meshes:
            for v in o.data.vertices:
                v.co.z -= min_z
            o.data.update()
        for k in list(joints.keys()):
            joints[k] = joints[k] - Vector((0, 0, min_z))

    # Build clean inverted-hull *Outline* meshes (0.0038m ink / #6E164A Hagoromo rim!)
    outline_specs: list[tuple[bpy.types.Object, float, bpy.types.Material]] = [
        (obj_upper, 0.0038, mats["outline"]),
        (obj_shins, 0.0038, mats["outline"]),
        (obj_tail, 0.0036, mats["outline"]),
        (obj_hands, 0.0028, mats["paw_rim"]),
        (obj_claws, 0.0018, mats["paw_rim"]),
        (obj_tflame, 0.0040, mats["hagoromo_rim"]),
    ]
    for o, th in head_outlines + trouser_outlines:
        outline_specs.append((o, th, mats["hair_rim"] if o.name == "Lucci_HairMane" else mats["outline"]))
    for ho in hag_objs:
        outline_specs.append((ho, 0.0046, mats["hagoromo_rim"]))

    outline_pairs: list[tuple[bpy.types.Object, bpy.types.Object]] = []
    outline_objs: list[bpy.types.Object] = []
    for src_o, thick, omat in outline_specs:
        oo = add_inverted_hull_outline(src_o, thick, omat)
        outline_pairs.append((src_o, oo))
        outline_objs.append(oo)

    all_meshes = body_meshes + outline_objs

    # Build armature, assign smooth normalized weights, author 9 NLA clips
    arm_obj = build_armature(joints)
    assign_weights(arm_obj, body_meshes, outline_pairs, joints)
    clip_names = build_9_nla_clips(arm_obj)

    # Export Draco L6 + WebP GLB!
    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in all_meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=84,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_reset_pose_bones=True,
        export_def_bones=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )

    total_tris = outline_tris = 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in all_meshes:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total_tris += t
        if "Outline" in o.name:
            outline_tris += t
            continue
        for v in o.data.vertices:
            mn.x, mn.y, mn.z = min(mn.x, v.co.x), min(mn.y, v.co.y), min(mn.z, v.co.z)
            mx.x, mx.y, mx.z = max(mx.x, v.co.x), max(mx.y, v.co.y), max(mx.z, v.co.z)

    sz_kb = OUT_GLB.stat().st_size / 1024.0
    stats = {
        "path": str(OUT_GLB),
        "size_kb": sz_kb,
        "size_mb": sz_kb / 1024.0,
        "tris": total_tris,
        "body_tris": total_tris - outline_tris,
        "outline_tris": outline_tris,
        "bones": len(arm_obj.data.bones),
        "clips": len(clip_names),
        "clip_names": clip_names,
        "meshes": len(all_meshes),
        "height": mx.z - mn.z,
        "min_z": mn.z,
        "max_z": mx.z,
        "width": mx.x - mn.x,
    }
    (WORK_DIR / "stats.json").write_text(json.dumps(stats, indent=2))
    print(
        f"[EXPORT] {OUT_GLB.name}: {sz_kb:.1f} KB ({stats['size_mb']:.2f} MB) | "
        f"tris={total_tris:,} (body={stats['body_tris']:,} + outline={outline_tris:,}) | "
        f"bones={stats['bones']} | clips={clip_names} | "
        f"height={stats['height']:.3f}m (z=[{mn.z:.4f}, {mx.z:.3f}])"
    )
    return stats


def _fix_cycles_outlines() -> None:
    """Configure inverted-hull *Outline* materials for accurate backface-culled manga ink rendering in Cycles."""
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "Outline" in obj.name:
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False
    for mat in bpy.data.materials:
        if "Outline" not in mat.name or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.015, 0.010, 0.024, 1.0)
        is_rim = ("HagoromoRim" in mat.name) or ("HakiRim" in mat.name)
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.45 if "HagoromoRim" in mat.name else (1.15 if is_rim else 1.0)
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def _setup_cycles(res_x: int, res_y: int, samples: int = 28, transparent_bg: bool = False,
                  bg_hex: str = "#1c2233", rim_hex: str = "#d094ff", rim2_hex: str = "#ff6b9d") -> bpy.types.Object:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 10
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent_bg else "RGB"
    scene.render.film_transparent = transparent_bg
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.15

    world = bpy.data.worlds.new("QAWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_linear(bg_hex)
        bg.inputs["Strength"].default_value = 0.45

    def add_area(name, loc, target, energy, size, col_hex):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        ld.color = hex_to_linear(col_hex)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    # Balanced crisp anime hero lighting (pure white trousers stay pure cool white — zero blowout or pink tint!)
    add_area("Key", (2.7, -4.3, 3.6), (0.0, 0.0, 1.30), 335.0, 2.8, "#fff9f0")
    add_area("Fill", (-3.5, -2.8, 2.2), (0.0, 0.0, 1.25), 170.0, 3.8, "#d4e6ff")
    add_area("RimL", (-2.2, 3.8, 3.2), (0.0, 0.0, 1.45), 310.0, 2.2, rim_hex)
    add_area("RimR", (2.4, 3.6, 2.5), (0.0, 0.0, 1.35), 240.0, 2.4, rim2_hex)

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 58.0
    cd.clip_start = 0.05
    cd.clip_end = 100.0
    co = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(co)
    scene.camera = co
    return co


def _aim(cam, loc, target, lens=58.0):
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def _verify_reimported_glb() -> bpy.types.Object | None:
    """Re-import exported GLB from scratch, clear any auto-bound NLA preview pose, and verify exact grounding."""
    bpy.ops.import_scene.gltf(filepath=str(OUT_GLB))
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None:
        if arm.animation_data:
            arm.animation_data.action = None
            for t in arm.animation_data.nla_tracks:
                t.mute = True
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
        bpy.ops.object.mode_set(mode="OBJECT")
        bpy.context.view_layer.update()
    mn_z, mx_z = 1e9, -1e9
    deps = bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith("Lucci_") and "Outline" not in o.name:
            me = o.evaluated_get(deps).to_mesh()
            for v in me.vertices:
                wp = o.matrix_world @ v.co
                mn_z = min(mn_z, wp.z)
                mx_z = max(mx_z, wp.z)
            o.evaluated_get(deps).to_mesh_clear()
    acts = [a.name for a in bpy.data.actions]
    print(f"[REIMPORT CHECK] z=[{mn_z:.4f}, {mx_z:.3f}] (h={mx_z - mn_z:.3f}m) | bones={len(arm.data.bones) if arm else 0} | actions={len(acts)}: {acts}")
    return arm


def render_qa_and_portrait() -> None:
    # --- 1. 4-View Cycles QA Sheet from RE-IMPORTED GLB ---
    reset_scene()
    arm = _verify_reimported_glb()
    _fix_cycles_outlines()

    # Clean matte neutral studio floor so white trousers & grounded Z=0 soles read unmistakably
    bm_fl = bmesh.new()
    bmesh.ops.create_circle(bm_fl, cap_ends=True, radius=10.0, segments=48)
    fl_mat = make_mat("QAFloor", "#252c3f", roughness=0.80, specular=0.14)
    fl_obj = create_obj_from_bm("QAFloor", bm_fl, fl_mat, smooth=False)
    fl_obj.location.z = -0.001

    cam = _setup_cycles(580, 1120, samples=22, transparent_bg=False, bg_hex="#1c2233", rim_hex="#b8d6ff", rim2_hex="#d4e4ff")

    # View 1: Front (full body rest stance)
    _aim(cam, (0.0, -4.80, 1.24), (0.0, 0.0, 1.23), lens=54.0)
    bpy.context.scene.render.filepath = str(RAW_DIR / "qa_front.png")
    bpy.ops.render.render(write_still=True)

    # View 3: Back + Hagoromo + 5-Dot WG Scar + Tail (render before posing!)
    _aim(cam, (0.0, 4.80, 1.26), (0.0, 0.04, 1.23), lens=52.0)
    bpy.context.scene.render.filepath = str(RAW_DIR / "qa_back.png")
    bpy.ops.render.render(write_still=True)

    # View 2: 3/4 Predator Hero (agile predator stance verifying seamless shoulder/elbow deformation & Haki claws!)
    if arm is not None:
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)

        def pr(bn, rx, ry, rz):
            pb = arm.pose.bones.get(bn)
            if pb:
                pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))

        arm.pose.bones["Hips"].location = (0, 0, -0.045)
        pr("Spine", 10, 0, -6)
        pr("Chest", 7, 0, 8)
        pr("Head", -6, 0, -10)
        pr("UpperLeg_L", -14, 0, -4)
        pr("LowerLeg_L", 22, 0, 0)
        pr("Foot_L", -8, 0, 0)
        pr("UpperLeg_R", -10, 0, 4)
        pr("LowerLeg_R", 18, 0, 0)
        pr("Foot_R", -8, 0, 0)
        pr("UpperArm_L", -18, 0, -10)
        pr("LowerArm_L", -28, 0, 8)
        pr("UpperArm_R", -28, 0, 12)
        pr("LowerArm_R", -34, 0, -10)
        bpy.ops.object.mode_set(mode="OBJECT")

    _aim(cam, (-2.28, -4.05, 1.38), (0.0, -0.02, 1.22), lens=54.0)
    bpy.context.scene.render.filepath = str(RAW_DIR / "qa_34.png")
    bpy.ops.render.render(write_still=True)

    # View 4: Bust Close-up (showcasing seamless shoulders, champagne pecs, snout, fangs, hair & round uzumaki!)
    if arm is not None:
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
        arm.pose.bones["Head"].rotation_euler = (math.radians(-3), 0.0, math.radians(-5))
        arm.pose.bones["Chest"].rotation_euler = (math.radians(4), 0.0, math.radians(5))
        bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.scene.render.resolution_x = 700
    bpy.context.scene.render.resolution_y = 1120
    bpy.context.scene.cycles.samples = 28
    _aim(cam, (-0.58, -1.98, 1.96), (0.0, -0.04, 1.85), lens=60.0)
    bpy.context.scene.render.filepath = str(RAW_DIR / "qa_bust.png")
    bpy.ops.render.render(write_still=True)

    run_sys_python(["--mode=compose_qa", f"--out={DEFAULT_QA_OUT}"])

    # --- 2. Epic Egghead Ep. 1100 Anime Portrait (2x supersampled 1024x1280 RGBA -> 512x640 JPG <= 130 KB) ---
    reset_scene()
    arm_p = _verify_reimported_glb()
    _fix_cycles_outlines()

    cam_p = _setup_cycles(1024, 1280, samples=32, transparent_bg=True, bg_hex="#0d0618", rim_hex="#b666ff", rim2_hex="#ff3d7f")
    bpy.context.scene.view_settings.exposure = -0.10

    if arm_p is not None:
        bpy.context.view_layer.objects.active = arm_p
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm_p.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)

        def pp(bn, rx, ry, rz):
            pb = arm_p.pose.bones.get(bn)
            if pb:
                pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))

        # Wicked dynamic Egghead Ep. 1100 confrontation pose:
        # Coiled forward predator lean, menacing eyes glaring straight at viewer,
        # Right glossy jet-black Haki clawed hand raised cleanly across lower-right foreground (smooth elbow!)
        pp("Spine", 7, 0, -8)
        pp("Chest", 7, -3, 12)
        pp("Neck", -4, 0, -3)
        pp("Head", -5, 4, -10)
        pp("Shoulder_R", 0, 0, 10)
        pp("UpperArm_R", -42, -16, 16)
        pp("LowerArm_R", -42, 14, -18)
        pp("Hand_R", 10, -24, 16)
        pp("UpperArm_L", -14, 0, -12)
        pp("LowerArm_L", -26, 0, 8)
        pp("Hagoromo_Center", -3, 0, 0)
        pp("Hagoromo_L", 4, 0, 6)
        pp("Hagoromo_R", -4, 0, -6)
        bpy.ops.object.mode_set(mode="OBJECT")

    _aim(cam_p, (-0.56, -2.26, 1.96), (0.01, -0.04, 1.84), lens=57.0)
    bpy.context.scene.render.filepath = str(RAW_DIR / "portrait_raw.png")
    bpy.ops.render.render(write_still=True)

    run_sys_python(["--mode=compose_portrait", f"--out={OUT_PORTRAIT}"])


def main() -> None:
    stats = build_and_export_lucci_awakened()
    if stats["size_mb"] > 2.2:
        print(f"[WARN] GLB size {stats['size_mb']:.2f} MB exceeds 2.2 MB limit!")
    render_qa_and_portrait()
    print("[DONE] Lucci Awakened v2 build + QA sheet + portrait complete!")


if __name__ == "__main__":
    main()
